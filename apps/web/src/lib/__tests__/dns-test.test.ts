import { afterEach, expect, it, vi } from 'vitest';
import { describeDns, runDnsTest } from '../dns-test';

afterEach(() => vi.unstubAllGlobals());

const resolver = { ip: '192.0.2.53', operator: 'Example', country: 'US', relation: 'same-network' as const };

it('looks up every name, then reads until the answer is stable', async () => {
  const reads = [[], [resolver], [resolver]];
  const probes: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === 'POST') return Response.json({ data: { token: 'abc', hosts: ['abc0.t.test', 'abc1.t.test'] } });
    if (url.startsWith('https://abc')) {
      probes.push(url);
      expect(init).toMatchObject({ mode: 'no-cors', credentials: 'omit', referrerPolicy: 'no-referrer' });
      throw new TypeError('no address');
    }
    const resolvers = reads.shift() ?? [];
    return Response.json({ data: { status: resolvers.length ? 'same-network' : 'unknown', resolvers, more: 0 } });
  }));
  expect(await runDnsTest([0, 0, 0, 0])).toEqual({ status: 'same-network', resolvers: [resolver], more: 0 });
  expect(probes).toEqual(['https://abc0.t.test/', 'https://abc1.t.test/']);
  expect(reads).toHaveLength(0);
});

it('keeps an unavailable service apart from a finished test', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 503 })));
  expect(await runDnsTest([0])).toBeUndefined();
  expect(describeDns(undefined)).toMatchObject({ label: 'Not measured', detail: expect.stringContaining('not a safe result') });
  expect(describeDns({ status: 'unknown', resolvers: [], more: 0 }).label).toBe('Not measured');
});
