import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { BEHAVIOR_HISTORY_PATH, BEHAVIOR_PATH } from '@browserscan/types';
import { hashIp } from '../src/services/simulation';
import app from '../src/worker';

const requireTool = createRequire(createRequire(import.meta.url).resolve('wrangler'));
const { Miniflare } = requireTool('miniflare');
const { buildSync } = requireTool('esbuild');

it('keeps a current analysis but never reads or exposes a shared-address history', async () => {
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
    outboundService: { network: { allow: ['127.0.0.1/32'] } }
  });
  try {
    const db = await runtime.getD1Database('DB');
    const sql = readFileSync(new URL('../../../drizzle/schema.sql', import.meta.url), 'utf8');
    const table = sql.match(/CREATE TABLE IF NOT EXISTS behavior_sessions [^;]+;/)?.[0];
    if (!table) throw new Error('Behavior table definition missing');
    await db.prepare(table).run();

    const ip = '192.0.2.8';
    const headers = { 'cf-connecting-ip': ip, 'Content-Type': 'application/json' };
    const events = Array.from({ length: 8 }, (_, i) => ({
      type: 'mouse', timestamp: 10000 + i * 150, x: i * 4, y: i * i
    }));
    const response = await runtime.dispatchFetch('http://localhost' + BEHAVIOR_PATH, {
      method: 'POST', headers, body: JSON.stringify({ events })
    });
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result.status).toBe('ok');
    expect(result.data.verdict).toBeTruthy();
    expect(result.data.human_probability).toEqual(expect.any(Number));
    const count = () => db.prepare('SELECT count(*) AS n FROM behavior_sessions WHERE ip_hash = ?')
      .bind(hashIp(ip, 'behavior-salt')).first('n');
    expect(await count()).toBe(1);

    // Instrument capability access, not the database. Reading the binding itself fails the budget.
    let dbAccesses = 0;
    const env = {
      ENVIRONMENT: 'test',
      get DB() { dbAccesses++; return db; }
    };
    for (const input of [headers, headers, {}]) {
      const history = await app.request(BEHAVIOR_HISTORY_PATH, { headers: input }, env);
      expect(history.status).toBe(200);
      expect(await history.json()).toEqual({ status: 'ok', data: [] });
      expect(history.headers.get('Cache-Control')).toBe('private, no-store');
      expect(history.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
    }
    expect(dbAccesses).toBe(0);
    expect(await count()).toBe(1);
    expect((await runtime.dispatchFetch('http://localhost/api/health')).status).toBe(200);
  } finally {
    await runtime.dispose();
  }
}, 30000);
