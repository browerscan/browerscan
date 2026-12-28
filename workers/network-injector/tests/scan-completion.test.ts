import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

// Use the project's Wrangler toolchain and an ephemeral D1 database. Allow loopback only.
const requireTool = createRequire(createRequire(import.meta.url).resolve('wrangler'));
const { Miniflare } = requireTool('miniflare');
const { buildSync } = requireTool('esbuild');

it('counts only the first completion and keeps replay, recovery and printing read-only', async () => {
  const { outputFiles } = buildSync({
    entryPoints: [fileURLToPath(new URL('../src/worker.ts', import.meta.url))],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'browser'
  });
  const runtime = new Miniflare({
    modules: true,
    script: outputFiles[0].text,
    cf: false,
    d1Databases: ['DB'],
    kvNamespaces: ['IPINFO_CACHE_KV'],
    outboundService: { network: { allow: ['127.0.0.1/32'] } }
  });
  try {
    const db = await runtime.getD1Database('DB');
    const sql = readFileSync(new URL('../../../drizzle/schema.sql', import.meta.url), 'utf8');
    const table = sql.match(/CREATE TABLE IF NOT EXISTS scans [^;]+;/)?.[0];
    if (!table) throw new Error('Scan table definition missing');
    await db.prepare(table).run();
    const cache = await runtime.getKVNamespace('IPINFO_CACHE_KV');
    const ip = '192.0.2.8';
    await cache.put('ipinfo:' + ip, JSON.stringify({
      ip, countryCode: 'GB', country: 'United Kingdom', city: 'London', timezone: 'Europe/London',
      asn: '', org: '', isProxy: false, isVpn: false, isTor: false, fraudScore: 0
    }));
    const request = (path: string, data?: unknown) => runtime.dispatchFetch('http://localhost/api/scan/' + path, {
      headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': ip },
      method: data ? 'POST' : 'GET',
      body: data ? JSON.stringify(data) : undefined
    });
    const count = () => db.prepare('SELECT count(*) AS n FROM scans WHERE report_blob IS NOT NULL').first('n');
    const start = await request('start', {});
    expect(start.status).toBe(200);
    const { data: { scan_id } } = await start.json();
    expect((await request('collect', { scan_id, concurrency: -1 })).status).toBe(400);
    expect((await request('collect', { scan_id: crypto.randomUUID() })).status).toBe(409);
    const expired = crypto.randomUUID();
    await db.prepare('INSERT INTO scans (id, created_at) VALUES (?, ?)').bind(expired, Math.floor(Date.now() / 1000) - 601).run();
    expect((await request('collect', { scan_id: expired })).status).toBe(409);
    expect(await count()).toBe(0);

    // A result without storage, and a link that stores one new row under a server-chosen ID.
    const rows = () => db.prepare('SELECT count(*) AS n FROM scans').first('n');
    const before = await rows();
    const local = await (await request('collect', { scan_id, save: false })).json();
    expect(local.data.meta).toMatchObject({ scan_id, saved: false });
    expect([await rows(), await count()]).toEqual([before, 0]);
    expect((await request(scan_id)).status).toBe(404);
    expect((await request('collect', { scan_id, save: 'link', expected_ip: '192.0.2.99' })).status).toBe(409);
    expect((await request('collect', { scan_id, save: 'link' })).status).toBe(409);
    expect(await rows()).toBe(before);
    const link = await (await request('collect', { scan_id, save: 'link', expected_ip: ip })).json();
    expect(link.data.meta.scan_id).not.toBe(scan_id);
    expect(link.data.meta.saved).toBeUndefined();
    expect((await request(link.data.meta.scan_id)).status).toBe(200);
    await db.prepare('DELETE FROM scans WHERE id = ?').bind(link.data.meta.scan_id).run();

    const responses = await Promise.all([2, 4].map(concurrency => request('collect', {
      scan_id,
      concurrency,
      screen: '<b>untrusted screen</b>'
    })));
    expect(responses.map(r => r.status).sort()).toEqual([200, 409]);
    // Simulate a lost success response by recovering through a fresh read.
    // The second client shares the first client's address, but not its report link.
    const latest = await request('latest');
    expect(latest.status).toBe(404);
    expect(await latest.json()).toEqual({ status: 'error', message: 'Latest scan not found' });
    const unknown = await request(crypto.randomUUID());
    expect(unknown.status).toBe(404);
    const saved = await request(scan_id);
    for (const res of [start, ...responses, latest, unknown, saved]) {
      expect(res.headers.get('Cache-Control')).toBe('private, no-store');
      expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
      expect(res.headers.get('Referrer-Policy')).toBe('no-referrer');
      expect(res.headers.get('ETag')).toBeNull();
    }
    expect(saved.status).toBe(200);
    const snapshot = await saved.text();
    expect(JSON.parse(snapshot).data.meta.scan_id === scan_id).toBe(true);
    expect((await request('collect', { scan_id, concurrency: 8 })).status).toBe(409);
    expect(await (await request(scan_id)).text() === snapshot).toBe(true);
    // No R2 binding is present. A required write would fail this real Worker request.
    const missing = await request(expired + '/pdf', {});
    expect(missing.status).toBe(404);
    expect(missing.headers.get('Cache-Control')).toBe('private, no-store');
    const original = await db.prepare('SELECT * FROM scans WHERE id = ?').bind(scan_id).first();
    for (let i = 0; i < 2; i++) {
      const print = await request(scan_id + '/pdf', {});
      expect(print.status).toBe(200);
      expect(print.headers.get('Cache-Control')).toBe('private, no-store');
      expect(print.headers.get('Content-Type')).toContain('text/html');
      expect(print.headers.get('Content-Disposition')).toBe('inline; filename="browserscan-report.html"');
      expect(print.headers.get('Referrer-Policy')).toBe('no-referrer');
      const body = await print.text();
      const nonce = body.match(/<script nonce="([a-f0-9]+)">/)?.[1];
      expect(nonce).toBeTruthy();
      expect(print.headers.get('Content-Security-Policy')).toContain("script-src 'nonce-" + nonce + "'");
      expect(body.includes('&lt;b&gt;untrusted screen&lt;/b&gt;')).toBe(true);
      expect(body.includes('<b>untrusted screen</b>')).toBe(false);
      expect(body.includes(scan_id)).toBe(false);
      expect(body.includes('window.print()')).toBe(true);
      expect(body.includes('onclick=')).toBe(false);
    }
    const after = await db.prepare('SELECT * FROM scans WHERE id = ?').bind(scan_id).first();
    expect(JSON.stringify(after) === JSON.stringify(original)).toBe(true);
    expect(await count()).toBe(1);
  } finally {
    await runtime.dispose();
  }
}, 30000);
