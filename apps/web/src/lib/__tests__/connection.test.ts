import { describe, expect, it } from 'vitest';
import { dashboardAddress, parseConnection, publicAddress } from '../connection';
import { riskItems, webRtcStatus } from '../network-evidence';
import { sampleReport } from '../sample-report';

const host = 'example.org';
const parse = (body: string) => parseConnection(body, host);
const record = 'h=example.org\nip=1.1.1.1';

describe('Current connection', () => {
  it('projects only the observed fields and discards diagnostics and header text', () => {
    const result = parse(record + '\r\nloc=DE\r\nhttp=http/3\r\ntls=TLSv1.3\r\nuag=Mozilla (Android) Chrome/123\r\ncolo=X\r\ntrace=private');
    expect(result).toEqual({ ip: '1.1.1.1', family: 'IPv4', country: 'Germany', http: 'HTTP/3',
      tls: 'TLS 1.3', browser: 'Chromium family', platform: 'Android', seen: expect.any(Number) });
  });
  it('keeps IPv6 spelling for copy but normalizes addresses for comparisons', () => {
    const ip = '2606:4700:4700:0000:0000:0000:0000:1111';
    expect(parse('ip=' + ip + '\nh=' + host)).toMatchObject({ ip, family: 'IPv6' });
    expect(publicAddress(ip)).toBe(publicAddress('2606:4700:4700::1111'));
  });
  it('does not substitute unknown network or user agent fields', () => {
    const reading = parse(record + '\nloc=XX\nhttp=unknown\ntls=other\nuag=unrecognized');
    expect(reading).toMatchObject({ family: 'IPv4', http: undefined, tls: undefined, country: undefined,
      browser: undefined, platform: undefined });
  });
  it('rejects ambiguous, HTML, oversized or wrong origin records', () => {
    for (const body of ['', 'ip=1.1.1.1', 'h=example.org', record + '\nh=' + host,
      record.replace(host, 'unrelated.example'), record + '\nip=1.1.1.1', record + '\nIP=1.1.1.1',
      record + '\n<html>', record + '\nx=' + 'a'.repeat(8200)]) expect(parse(body)).toBeUndefined();
  });
  it('rejects malformed, local, shared, special-purpose and documentation addresses', () => {
    for (const ip of ['', '1.2.3', '010.0.0.1', '1.1.1.1:80', '8.8.8.8 ', '1.1.1.300', '0.0.0.0',
      '10.0.0.1', '127.0.0.1', '100.100.1.1', '169.254.0.1', '172.17.1.1', '192.168.0.1',
      '192.0.2.1', '198.18.0.1', '198.51.100.1', '203.0.113.1', '224.0.0.1', '255.255.255.255',
      '::', '::1', '::ffff:127.0.0.1', 'fe80::5%eth0', 'fc00::1', 'ff01::1', '2001:db8::1',
      '2001:2::1', '3fff::2', '2002::1', '2606:::1', '2606:aa:aa:bb:cc:ee:ff:11:22']) {
      expect(publicAddress(ip), ip).toBeUndefined();
    }
  });
});

describe('Dashboard address', () => {
  const trace = { ip: '1.1.1.1', family: 'IPv4' as const, seen: 1000 };
  const scanIp = '8.8.8.8';

  it('prefers a valid scan over an older, simultaneous or absent trace', () => {
    for (const connection of [trace, { ...trace, seen: 999 }, undefined]) {
      expect(dashboardAddress(scanIp, 1000, connection)).toEqual({ ip: scanIp, fromScan: true, changed: false });
    }
    expect(dashboardAddress(scanIp, undefined, undefined)).toEqual({ ip: scanIp, fromScan: true, changed: false });
  });
  it('prefers a newer trace and reports only a confirmed difference', () => {
    const newer = { ...trace, seen: 1001 };
    expect(dashboardAddress(scanIp, 1000, newer)).toEqual({ ip: trace.ip, fromScan: false, changed: true });
    expect(dashboardAddress(trace.ip, 1000, newer)).toEqual({ ip: trace.ip, fromScan: false, changed: false });
    expect(dashboardAddress(scanIp, undefined, newer)).toEqual({ ip: trace.ip, fromScan: false, changed: false });
  });
  it('ignores missing or invalid addresses regardless of timing', () => {
    const invalidTrace = { ...trace, ip: '192.168.1.1', seen: 1001 };
    expect(dashboardAddress(scanIp, 1000, invalidTrace)).toEqual({ ip: scanIp, fromScan: true, changed: false });
    for (const invalidScan of [undefined, '', 'invalid', '10.0.0.1']) {
      expect(dashboardAddress(invalidScan, 1000, trace)).toEqual({ ip: trace.ip, fromScan: false, changed: false });
      expect(dashboardAddress(invalidScan, 1000, { ...trace, seen: 1001 })).toEqual({ ip: trace.ip, fromScan: false, changed: false });
      expect(dashboardAddress(invalidScan, 1000, invalidTrace)).toEqual({ ip: undefined, fromScan: false, changed: false });
      expect(dashboardAddress(invalidScan, 1000, undefined)).toEqual({ ip: undefined, fromScan: false, changed: false });
    }
  });
  it('compares canonical IPv6 addresses while preserving the selected spelling', () => {
    const expanded = '2606:4700:4700:0000:0000:0000:0000:1111';
    const compressed = '2606:4700:4700::1111';
    const ipv6Trace = { ip: expanded, family: 'IPv6' as const, seen: 1001 };
    expect(dashboardAddress(compressed, 1000, ipv6Trace)).toEqual({ ip: expanded, fromScan: false, changed: false });
    expect(dashboardAddress(expanded, 1001, { ...ipv6Trace, ip: compressed })).toEqual({ ip: expanded, fromScan: true, changed: false });
    expect(dashboardAddress('2606:4700:4700::1001', 1000, ipv6Trace)).toEqual({ ip: expanded, fromScan: false, changed: true });
  });
});

describe('Saved network evidence', () => {
  it('requires a public observation before calling WebRTC a match', () => {
    const leaks = sampleReport.network.leaks;
    expect(webRtcStatus(leaks)).toBe('Different IP');
    for (const ip of ['', '192.168.0.1', 'Unavailable']) {
      expect(webRtcStatus({ ...leaks, webrtc: { status: 'SAFE', ip, region: '' } })).toBe('Unknown');
    }
    expect(webRtcStatus({ ...leaks, webrtc: { ...leaks.webrtc, status: 'UNKNOWN' } })).toBe('Unknown');
  });
  it('does not infer human behavior from a missing Tor flag', () => {
    expect(riskItems(sampleReport)[3].status).toBe('No deduction');
    const score = { ...sampleReport.score, deductions: [{ code: 'BOT_DETECTED', score: -1, desc: '' }] };
    expect(riskItems({ ...sampleReport, score })[3].status).toBe('Flagged');
  });
});
