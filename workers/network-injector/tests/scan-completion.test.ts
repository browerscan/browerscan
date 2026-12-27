import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

// Use the project's Wrangler toolchain and an ephemeral D1 database. Allow loopback only.
const requireTool = createRequire(createRequire(import.meta.url).resolve('wrangler'));
const { Miniflare } = requireTool('miniflare');
const { buildSync } = requireTool('esbuild');

it('counts only the first completion and never changes it on recovery or replay', async () => {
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

    const responses = await Promise.all([2, 4].map(concurrency => request('collect', { scan_id, concurrency })));
    expect(responses.map(r => r.status).sort()).toEqual([200, 409]);
    // Simulate a lost success response by recovering through a fresh read.
    const saved = await request(scan_id);
    expect(saved.status).toBe(200);
    const snapshot = await saved.text();
    expect((await request('collect', { scan_id, concurrency: 8 })).status).toBe(409);
    expect(await (await request(scan_id)).text() === snapshot).toBe(true);
    expect(await count()).toBe(1);
  } finally {
    await runtime.dispose();
  }
}, 30000);
