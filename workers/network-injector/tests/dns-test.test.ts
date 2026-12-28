import { createHmac } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { issueToken, tokenMac, validReport, validToken } from '../src/services/dns-session';
import { judgeDns } from '../src/services/dns-verdict';
import type { IpIntelResult } from '../src/services/ip-intel';

const requireTool = createRequire(createRequire(import.meta.url).resolve('wrangler'));
const { Miniflare } = requireTool('miniflare');
const { buildSync } = requireTool('esbuild');
const KEY = '0123456789abcdef'.repeat(2);

describe('test names', () => {
  it('matches the observer', async () => {
    // Same vector as TestTokenVector in services/dns-observer.
    expect(await tokenMac(KEY, 'abcdefghijabcd')).toBe('pprxm4g6js');
  });

  it('accepts only fresh names issued with this key', async () => {
    const now = Date.now();
    const token = await issueToken(KEY, now);
    expect(token).toMatch(/^[a-z2-7]{24}$/);
    expect(await validToken(KEY, token, now + 9 * 60_000)).toBe(true);
    expect(await validToken(KEY, token, now + 12 * 60_000)).toBe(false);
    expect(await validToken(KEY.replace('0', 'x'), token, now)).toBe(false);
    for (const bad of ['', token.slice(1), 'a' + token.slice(1, 23) + '1', token.slice(0, 14) + 'a'.repeat(10)]) {
      expect(await validToken(KEY, bad, now)).toBe(false);
    }
  });

  it('signs reports like the observer', async () => {
    // Same vector as TestReportVector in services/dns-observer.
    const signature = 'ce59728657e349440b0e0e9a977a' +
      'c2b44ad189a5513c744d54ff7242' +
      '152d373c';
    expect(await validReport(KEY, '1700000000', '{}', signature, 1_700_000_000_000)).toBe(true);
  });

  it('rejects changed or old reports', async () => {
    const at = String(Math.floor(Date.now() / 1000));
    const sign = (time: string, body: string) => createHmac('sha256', KEY).update(`dns-report-v1|${time}|${body}`).digest('hex');
    expect(await validReport(KEY, at, 'body', sign(at, 'body'))).toBe(true);
    expect(await validReport(KEY, at, 'other', sign(at, 'body'))).toBe(false);
    expect(await validReport(KEY, '1700000000', 'body', sign('1700000000', 'body'))).toBe(false);
    expect(await validReport(KEY, at, 'body', '')).toBe(false);
  });
});

const network = (asn: string, countryCode: string, extra: Partial<IpIntelResult> = {}): IpIntelResult => ({
  ip: '192.0.2.1', asn, org: `${asn} Example`, country: countryCode, countryCode, region: '', city: '', timezone: '',
  isProxy: false, isVpn: false, isTor: false, isHosting: false, fraudScore: 0, ...extra
});

describe('judgeDns', () => {
  const home = network('AS4134', 'CN');
  const vpn = network('AS9009', 'US', { isVpn: true });
  const google = network('AS15169', 'US');

  it('calls it a likely leak only for a hidden connection and an ordinary provider abroad', () => {
    expect(judgeDns(vpn, [home]).status).toBe('likely-leak');
    expect(judgeDns(vpn, [google, home]).status).toBe('likely-leak');
    // No VPN, same country, a hosted resolver or a public service are not enough.
    expect(judgeDns(network('AS4837', 'CN'), [home]).status).toBe('review');
    expect(judgeDns(vpn, [network('AS7922', 'US')]).status).toBe('review');
    expect(judgeDns(vpn, [network('AS24940', 'DE', { isHosting: true })]).status).toBe('review');
    expect(judgeDns(vpn, [google]).status).toBe('public-service');
  });

  it('describes the ordinary and the missing cases', () => {
    expect(judgeDns(home, [home])).toMatchObject({ status: 'same-network', resolvers: [{ operator: 'Example', relation: 'same-network' }] });
    expect(judgeDns(home, [google]).resolvers[0]).toMatchObject({ operator: 'Google', relation: 'public-service' });
    expect(judgeDns(home, [])).toEqual({ status: 'unknown', resolvers: [], more: 0 });
    expect(judgeDns(home, [network('UNKNOWN', 'XX', { org: 'Unknown' })])).toMatchObject({ status: 'review', resolvers: [{ relation: 'unknown', operator: undefined }] });
  });
});

it('connects a signed report with the right test, in a real Worker', async () => {
  const { outputFiles } = buildSync({
    entryPoints: [fileURLToPath(new URL('../src/worker.ts', import.meta.url))],
    bundle: true, write: false, format: 'esm', platform: 'browser'
  });
  const runtime = (bindings: object) => new Miniflare({
    modules: true, script: outputFiles[0].text, cf: false, compatibilityDate: '2024-11-27',
    durableObjects: { DNS_SESSIONS: { className: 'DnsSession', useSQLite: true } }, kvNamespaces: ['IPINFO_CACHE_KV'], bindings,
    outboundService: { network: { allow: ['127.0.0.1/32'] } }
  });
  const worker = runtime({ DNS_TEST_ZONE: 't.example.org', DNS_OBSERVER_KEY: KEY });
  const off = runtime({});
  try {
    const cache = await worker.getKVNamespace('IPINFO_CACHE_KV');
    await cache.put('ipinfo:192.0.2.8', JSON.stringify(network('AS9009', 'US', { ip: '192.0.2.8', isVpn: true })));
    await cache.put('ipinfo:198.51.100.53', JSON.stringify(network('AS4134', 'CN', { ip: '198.51.100.53' })));
    await Promise.all(Array.from({ length: 12 }, (_, n) =>
      cache.put(`ipinfo:203.0.113.${n}`, JSON.stringify(network('AS4134', 'CN', { ip: `203.0.113.${n}` })))));
    const call = (target: typeof worker, path: string, init: object = {}) =>
      target.dispatchFetch('http://localhost' + path, { headers: { 'cf-connecting-ip': '192.0.2.8' }, ...init });
    const report = (observations: object[], key = KEY) => {
      const body = JSON.stringify({ observations });
      const at = String(Math.floor(Date.now() / 1000));
      const signature = createHmac('sha256', key).update(`dns-report-v1|${at}|${body}`).digest('hex');
      return call(worker, '/api/internal/dns-observations', { method: 'POST', body, headers: { 'x-observer-time': at, 'x-observer-signature': signature } });
    };

    expect((await call(off, '/api/tools/dns-test', { method: 'POST' })).status).toBe(503);
    const started = await call(worker, '/api/tools/dns-test', { method: 'POST' });
    expect(started.headers.get('cache-control')).toBe('no-store');
    const { data: { token, hosts } } = await started.json();
    expect(hosts).toHaveLength(6);
    expect(hosts[5]).toBe(`${token}5.t.example.org`);
    const read = async (id = token) => (await call(worker, '/api/tools/dns-test/' + id)).json();
    expect((await read()).data).toEqual({ status: 'unknown', resolvers: [], more: 0 });

    expect((await report([{ token, resolver: '198.51.100.53' }], 'x'.repeat(32))).status).toBe(404);
    expect((await read()).data.resolvers).toEqual([]);
    expect((await report([{ token, resolver: '198.51.100.53' }, { token, resolver: '198.51.100.53' }])).status).toBe(200);
    expect((await read()).data).toMatchObject({ status: 'likely-leak', resolvers: [{ ip: '198.51.100.53', country: 'CN' }], more: 0 });

    // A valid name that was never opened stays unknown, and a session lists a bounded number of resolvers.
    const other = await issueToken(KEY);
    await report([{ token: other, resolver: '198.51.100.53' }]);
    expect((await call(worker, '/api/tools/dns-test/' + other)).status).toBe(404);
    await report(Array.from({ length: 12 }, (_, n) => ({ token, resolver: `203.0.113.${n}` })));
    const full = (await read()).data;
    expect([full.resolvers.length, full.more]).toEqual([8, 5]);
    for (let i = 0; i < 6; i++) await read();
    expect((await call(worker, '/api/tools/dns-test/' + token)).status).toBe(404);
  } finally {
    await Promise.all([worker.dispose(), off.dispose()]);
  }
}, 30_000);
