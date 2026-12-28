import { describe, expect, it, vi } from 'vitest';
import { sampleReport } from '../../../apps/web/src/lib/sample-report';
import { buildConsistencySection } from '../src/services/fingerprint';
import { extractCloudflareData, lookupIpInfo, withEdgeFallback, type IpIntelResult } from '../src/services/ip-intel';
import { calculateScore } from '../src/services/scoring';
import { performLeakTest } from '../src/services/leak-detector';
import { lookupIP } from '../src/services/ipbot';
import { compareWebRTC, sameNetwork } from '../src/services/webrtc-compare';

const network = (asn: string, countryCode: string): IpIntelResult => ({
  ip: '', asn, org: asn + ' Example', country: countryCode, countryCode, region: '', city: 'City', timezone: '',
  isProxy: false, isVpn: false, isTor: false, isHosting: false, fraudScore: 0
});
const known: Record<string, IpIntelResult> = {
  '8.8.4.4': network('AS100', 'US'),
  '2001:4860:4860::8844': network('AS100', 'US'),
  '1.0.0.1': network('AS200', 'DE')
};
const compare = (candidates: string[], request = '8.8.4.4') => {
  const lookup = vi.fn(async (ip: string) => known[ip] ?? { ...network('UNKNOWN', 'XX'), riskUnknown: true });
  return compareWebRTC(request, candidates, lookup).then(result => ({ result, lookups: lookup.mock.calls.length }));
};

describe('compareWebRTC', () => {
  it('does not report a second address on the same network as a leak', async () => {
    const { result } = await compare(['2001:4860:4860:0:0:0:0:8844', '192.168.1.4']);
    expect(result).toMatchObject({ status: 'WARN', ip: '2001:4860:4860::8844', local: ['192.168.1.4'] });
    const { total } = calculateScore({ leaks: { webrtc: result, dns: { status: 'UNKNOWN', servers: [] } } });
    expect(total).toBe(100);
  });

  it('reports an address on another network and names it', async () => {
    const { result } = await compare(['1.0.0.1']);
    expect(result).toMatchObject({ status: 'LEAK', ip: '1.0.0.1', region: 'City, DE, AS200 Example' });
  });

  it('needs no lookup when the address matches or none is visible', async () => {
    expect(await compare(['8.8.4.4'])).toMatchObject({ result: { status: 'SAFE' }, lookups: 0 });
    for (const hidden of [[], ['10.0.0.2'], ['fd12::1', 'fe80::1', '100.64.0.9'], ['not-an-ip']]) {
      expect(await compare(hidden)).toMatchObject({ result: { status: 'UNKNOWN' }, lookups: 0 });
    }
  });

  it('gives one verdict in any order and lists only confirmed addresses', async () => {
    const mixed = ['2001:4860:4860::8844', '9.9.9.10', '1.0.0.1'];
    for (const candidates of [mixed, [...mixed].reverse()]) {
      expect((await compare(candidates)).result).toMatchObject({ status: 'LEAK', ip: '1.0.0.1', confirmed: ['1.0.0.1'] });
    }
  });

  it('does not guess when the network cannot be checked', async () => {
    expect((await compare(['9.9.9.10'])).result).toMatchObject({ status: 'UNKNOWN', ip: '9.9.9.10', confirmed: [] });
    expect((await compare(['2001:4860:4860::8844', '9.9.9.10'])).result.status).toBe('UNKNOWN');
  });

  it('does not call an unfinished check or a missing baseline a match', async () => {
    const lookup = async () => known['8.8.4.4'];
    expect((await compareWebRTC('8.8.4.4', ['8.8.4.4'], lookup, false)).status).toBe('UNKNOWN');
    expect((await compareWebRTC('0.0.0.0', ['8.8.4.4'], lookup)).status).toBe('UNKNOWN');
  });

  it('compares provider formats, not raw text', () => {
    const base = network('AS100', 'US');
    expect(sameNetwork(base, network('as100', 'us'))).toBe(true);
    expect(sameNetwork(base, network('100', 'ZZ'))).toBeUndefined();
    expect(sameNetwork(base, network('UNKNOWN', 'US'))).toBeUndefined();
    expect(sameNetwork(base, network('AS101', 'US'))).toBe(false);
  });
});

describe('provider outage', () => {
  const request = (cf: object) => Object.assign(new Request('https://example.test', { headers: { 'cf-connecting-ip': '8.8.4.4' } }), { cf });

  it('keeps a clean score with edge data, and without any location data', async () => {
    const failing = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const intel = await lookupIpInfo('8.8.4.4', '');
      expect(intel.riskUnknown).toBe(true);
      const edges = [{ timezone: 'Asia/Shanghai', country: 'CN', asn: 4134, asOrganization: 'Chinanet' }, {}];
      const results = edges.map(cf => {
        const data = withEdgeFallback(intel, extractCloudflareData(request(cf)));
        const checks = buildConsistencySection(data.timezone, 'Asia/Shanghai', data.countryCode, ['zh-CN'], 'macOS', 'Apple M4');
        return [data.asn, checks.timezone_check.status, checks.language_check.status, calculateScore({}, checks).total];
      });
      expect(results).toEqual([['AS4134', 'PASS', 'PASS', 100], ['UNKNOWN', 'UNKNOWN', 'UNKNOWN', 100]]);
    } finally {
      failing.mockRestore();
      quiet.mockRestore();
    }
  });
});

describe('partial provider answers', () => {
  it('keeps a missing time zone and missing risk data unknown', async () => {
    const answers = vi.spyOn(globalThis, 'fetch');
    const env = { IPBOT_API_ORIGIN: 'https://intel.test', IPBOT_API_KEY: 'test' };
    try {
      answers.mockResolvedValueOnce(Response.json({ ip: '8.8.4.4', location: { country_code: 'CN' } }));
      expect(await lookupIP('8.8.4.4', env)).toMatchObject({ timezone: '', riskUnknown: true });
      answers.mockResolvedValueOnce(Response.json({ ip: '8.8.4.4', classification: { is_vpn: false } }));
      expect((await lookupIP('8.8.4.4', env))?.riskUnknown).toBeUndefined();
      answers.mockResolvedValueOnce(Response.json({ ip: '8.8.4.4', org: 'AS4134 Chinanet', country: 'CN' }));
      expect(await lookupIpInfo('8.8.4.4', '')).toMatchObject({ timezone: '', riskUnknown: true });
    } finally {
      answers.mockRestore();
    }
  });
});

it('reports IPv6 beside a VPN as a bypass only when it uses another network', async () => {
  const lookup = async (ip: string) => ({ ...known[ip === '2606:4700::1111' ? '1.0.0.1' : '8.8.4.4'], isVpn: true });
  const status = async (ipv6: string) => (await performLeakTest('8.8.4.4', [], [], ipv6, lookup)).ipv6.status;
  expect(await status('2001:4860:4860::8844')).toBe('UNKNOWN');
  expect(await status('2606:4700::1111')).toBe('LEAK');
  for (const invalid of ['8.8.8.8', 'not-an-address']) expect(await status(invalid)).toBe('UNKNOWN');
});

it('shows a demo score that the real rules produce', () => {
  const { network: input, consistency, score } = sampleReport;
  expect(calculateScore(input, consistency)).toEqual(score);
});
