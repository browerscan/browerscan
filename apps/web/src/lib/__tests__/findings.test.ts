import { describe, expect, it } from 'vitest';
import type { ScanReport } from '@browserscan/types';
import { createPrintDocument } from '@browserscan/ui';
import { findings, otherChecks } from '../findings';
import { compareReports } from '../report-compare';
import { sampleReport } from '../sample-report';
import { supportSummary } from '../support-summary';

const report = (patch: (r: ScanReport) => void) => {
  const copy = structuredClone(sampleReport);
  patch(copy);
  return copy;
};

const deductions = [
  { code: 'LANG_WARN', score: -2, desc: 'a' },
  { code: 'WEBRTC_LEAK', score: -25, desc: 'b' },
  { code: 'TZ_MISMATCH', score: -15, desc: 'c' }
];

describe('findings', () => {
  it('lists every saved deduction, largest first, with the readings and a fix', () => {
    const items = findings(report(r => { r.score.deductions = deductions; }));
    expect(items.map(i => [i.code, i.points, i.severity])).toEqual([
      ['WEBRTC_LEAK', -25, 'high'], ['TZ_MISMATCH', -15, 'medium'], ['LANG_WARN', -2, 'low']
    ]);
    expect(items[0].seen.map(s => s.label)).toEqual(['This page sees', 'WebRTC sees']);
    for (const item of items) expect(item.fix.length).toBeGreaterThan(0);
  });

  it('keeps an unknown future code readable', () => {
    const [item] = findings(report(r => { r.score.deductions = [{ code: 'NEW_RULE', score: -4, desc: 'Something new' }]; }));
    expect(item.title).toBe('Something new');
    expect(item.seen).toEqual([{ label: 'Recorded', value: 'Something new' }]);
  });
});

describe('otherChecks', () => {
  it('never lists missing evidence as a match', () => {
    const { matched, observed, missing } = otherChecks(report(r => {
      r.score.deductions = [];
      r.network.leaks.webrtc = { status: 'SAFE', ip: '', region: '' };
      r.consistency.timezone_check = { status: 'UNKNOWN', evidence: 'No data' };
      r.consistency.language_check = { status: 'UNKNOWN', evidence: 'No data' };
      r.consistency.os_check = { status: 'UNKNOWN', evidence: 'Hidden' };
    }));
    expect(matched).toEqual([]);
    expect(observed.map(n => n.key)).toEqual(['automation']);
    expect(missing.map(n => n.key)).toEqual(['webrtc', 'timezone_check', 'language_check', 'os_check', 'dns']);
  });

  it('does not repeat a finding as a check', () => {
    const { matched, review, observed, missing } = otherChecks(report(r => { r.score.deductions = deductions; }));
    expect(matched.map(n => n.key)).toEqual(['os_check']);
    expect(observed.map(n => n.key)).toEqual(['automation']);
    expect(missing.map(n => n.key)).toEqual(['dns']);
    expect(review.map(n => n.key)).toEqual(['vpn']);
  });

  it('separates unscored warnings from matches and shares only the review labels', () => {
    const scan = report(r => {
      r.score = { total: 100, grade: 'A+', verdict: 'Low Risk', deductions: [] };
      r.network.risk.is_vpn = false;
      r.network.leaks.webrtc = { status: 'WARN', ip: '8.8.8.8', region: '', reason: 'Same network' };
      r.consistency.timezone_check = { status: 'WARN', evidence: 'Private timezone detail' };
      r.consistency.os_check = { status: 'WARN', evidence: 'Private graphics detail' };
    });
    const { matched, review, observed } = otherChecks(scan);
    expect(matched.map(n => n.key)).toEqual(['language_check']);
    expect(review.map(n => n.key)).toEqual(['webrtc', 'timezone_check', 'os_check']);
    expect(observed.map(n => n.key)).toEqual(['automation']);
    expect(findings(scan)).toEqual([]);
    const summary = supportSummary(scan);
    expect(summary).toContain('Review without deduction: WebRTC; Time zone vs IP; Graphics vs OS');
    expect(summary).toContain('Matched: Language vs IP');
    expect(summary).not.toMatch(/8\.8\.8\.8|Private timezone detail|Private graphics detail|Automation signals/);
  });

  it('requires supporting readings even when an older scan says SAFE or PASS', () => {
    const scan = report(r => {
      r.score.deductions = [];
      r.network.leaks.webrtc = { status: 'SAFE', ip: '8.8.8.8', region: '' };
      r.fingerprint.hardware.webgl_renderer = 'unsupported';
      r.fingerprint.software.languages = [];
    });
    const { matched, missing } = otherChecks(scan);
    expect(matched).toEqual([]);
    expect(missing.map(n => n.key)).toEqual(expect.arrayContaining(['webrtc', 'language_check', 'os_check']));
  });
});

describe('compareReports', () => {
  it('keeps the original address spelling while comparing canonical endpoints', () => {
    const before = report(r => {
      r.identity.ip = '2606:4700:4700:0000:0000:0000:0000:1111';
      r.network.leaks.webrtc.ip = '::ffff:0808:0808';
    });
    const after = report(r => {
      r.identity.ip = '2606:4700:4700::1111';
      r.network.leaks.webrtc.ip = '8.8.8.8';
    });
    const result = compareReports(before, after);
    expect(result.changes).toEqual([]);
    expect(result.rows.find(row => row.label === 'IP address')).toMatchObject({
      before: before.identity.ip, after: after.identity.ip, result: 'Same'
    });
    expect(result.rows.find(row => row.label === 'WebRTC address')?.result).toBe('Same');
    after.network.leaks.webrtc.ip = '1.1.1.1';
    expect(compareReports(before, after).changes).toEqual([
      { label: 'WebRTC address', before: '::ffff:0808:0808', after: '1.1.1.1' }
    ]);
  });

  it('distinguishes valid VPN, proxy and Tor labels and puts changes first', () => {
    const after = report(r => {
      r.network.risk.is_vpn = false;
      r.network.risk.is_tor = true;
    });
    const { changes, rows } = compareReports(sampleReport, after);
    expect(changes).toEqual([
      { label: 'VPN', before: 'Listed', after: 'Not listed' },
      { label: 'Tor exit', before: 'Not listed', after: 'Listed' }
    ]);
    expect(rows.slice(0, 2).map(row => row.label)).toEqual(['VPN', 'Tor exit']);
    expect(rows.find(row => row.label === 'Proxy')?.result).toBe('Same');
  });

  it('labels absent, private and unmeasured data as not comparable', () => {
    const incomplete = report(r => {
      r.network.risk.checked = false;
      r.identity.ip = '::ffff:10.0.0.1';
      r.network.leaks.webrtc = { status: 'SAFE', ip: '', region: '' };
      r.fingerprint.software.languages = ['unknown', ' '];
    });
    const { rows, unavailable, same } = compareReports(incomplete, incomplete);
    expect(unavailable).toBe(7);
    expect(same + unavailable).toBe(rows.length);
    for (const label of ['IP address', 'WebRTC address', 'WebRTC result', 'Languages', 'VPN', 'Proxy', 'Tor exit']) {
      expect(rows.find(row => row.label === label)?.result).toBe('Not comparable');
    }
  });

  it('does not call a provider outage an improvement', () => {
    const before = report(r => { r.score.deductions = [{ code: 'VPN_DETECTED', score: -10, desc: '' }]; });
    const after = report(r => { r.score.deductions = []; r.network.risk = { is_proxy: false, is_vpn: false, is_tor: false, fraud_score: 0, checked: false }; });
    expect(compareReports(before, after)).toMatchObject({ solved: [], unverified: ['VPN_DETECTED'] });
    expect(otherChecks(after).missing.map(n => n.key)).toContain('reputation');
  });

  it('returns only changed values and the findings that went away', () => {
    const before = report(r => { r.score.total = 58; r.score.deductions = deductions; });
    const after = report(r => {
      r.score.total = 83;
      r.score.deductions = deductions.filter(d => d.code !== 'WEBRTC_LEAK');
      r.network.leaks.webrtc = { status: 'UNKNOWN', ip: '', region: '' };
    });
    const result = compareReports(before, after);
    expect(result.changes).toEqual([
      { label: 'WebRTC address', before: before.network.leaks.webrtc.ip, after: 'Not measured' },
      { label: 'WebRTC result', before: 'Different IP', after: 'Not measured' }
    ]);
    expect(result.rows.slice(0, 2).map(row => row.result)).toEqual(['Not comparable', 'Not comparable']);
    // The second scan could not repeat the check, so the finding is not reported as gone.
    expect([result.points, result.solved, result.unverified, result.added]).toEqual([25, [], ['WEBRTC_LEAK'], []]);
    after.network.leaks.webrtc = { status: 'SAFE', ip: after.identity.ip, region: '' };
    expect(compareReports(before, after)).toMatchObject({ solved: ['WEBRTC_LEAK'], unverified: [] });
  });

  it('does not count a value missing on both sides as the same', () => {
    const blank = report(r => { r.fingerprint.hardware.canvas_hash = 'unknown'; });
    expect(compareReports(blank, blank).same).toBe(compareReports(sampleReport, sampleReport).same - 1);
  });
});

it('writes a support summary without addresses, hashes or IDs', () => {
  const text = supportSummary(sampleReport);
  const { identity, network, fingerprint, meta } = sampleReport;
  for (const secret of [identity.ip, network.leaks.webrtc.ip, fingerprint.hardware.canvas_hash, fingerprint.software.fonts_hash, meta.scan_id, identity.location]) {
    expect(text).not.toContain(secret);
  }
  expect(text).toContain('WebRTC shows a different IP address (-25)');
});

it('prints missing evidence as not measured, also for older reports', () => {
  const gaps = report(r => {
    r.score = { total: 100, grade: 'A+', verdict: 'Low Risk', deductions: [] };
    r.network.risk = { is_proxy: false, is_vpn: false, is_tor: false, fraud_score: 0, checked: false };
    r.network.leaks.webrtc = { status: 'SAFE', ip: '', region: '' };
  });
  const { html } = createPrintDocument(gaps);
  expect(html).toContain('Incomplete result');
  expect(html).toContain('2 checks not completed');
  expect(html.match(/>NOT MEASURED</g)).toHaveLength(6);
  expect(createPrintDocument(report(r => { r.network.leaks.webrtc = { status: 'SAFE', ip: r.identity.ip, region: '' }; })).html).toContain('>MATCH<');
});

it('does not turn a score-only reply into a resolved VPN finding', () => {
  const before = report(r => {
    r.network.risk.is_vpn = true;
    r.score.deductions = [{ code: 'VPN_DETECTED', score: -10, desc: 'VPN' }];
  });
  const after = report(r => {
    r.score.deductions = [];
    r.network.risk = {
      is_proxy: false, is_vpn: false, is_tor: false, fraud_score: 12,
      measured: { is_proxy: false, is_vpn: false, is_tor: false, fraud_score: true }
    };
  });
  const diff = compareReports(before, after);
  expect(diff.unverified).toContain('VPN_DETECTED');
  expect(diff.solved).toEqual([]);
  expect(diff.rows.find(row => row.label === 'VPN')?.result).toBe('Not comparable');
  expect(otherChecks(after).missing.map(n => n.key)).toContain('reputation');
  expect(createPrintDocument(after).html).toContain('12/100');
});
