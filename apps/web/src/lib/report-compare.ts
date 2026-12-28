import type { ScanReport } from '@browserscan/types';
import { riskItems, webRtcStatus } from './network-evidence';
import { present, presentJoined } from './present';

export type Change = { label: string; before: string; after: string };

const FIELDS: Array<[string, (r: ScanReport) => string | null]> = [
  ['IP address', r => present(r.identity.ip)],
  ['Location', r => presentJoined(r.identity.location)],
  ['Network', r => presentJoined(r.identity.asn)],
  ['Proxy, VPN or Tor', r => present(riskItems(r)[1].status)],
  ['WebRTC address', r => present(r.network.leaks.webrtc.ip)],
  ['WebRTC result', r => present(webRtcStatus(r.network.leaks))],
  ['Time zone', r => present(r.fingerprint.software.timezone_name)],
  ['Languages', r => r.fingerprint.software.languages.join(', ') || null],
  ['Browser', r => presentJoined(r.identity.browser)],
  ['System', r => presentJoined(r.identity.os)],
  ['Screen', r => present(r.fingerprint.hardware.screen)],
  ['Graphics', r => present(r.fingerprint.hardware.webgl_renderer)],
  ['Canvas hash', r => present(r.fingerprint.hardware.canvas_hash)],
  ['Font hash', r => present(r.fingerprint.software.fonts_hash)]
];

/** A finding is only gone when the same check ran again and returned a usable answer. */
function checkedAgain(code: string, { consistency, network }: ScanReport): boolean {
  const answered = (status: string) => status === 'PASS' || status === 'WARN';
  switch (code) {
    case 'WEBRTC_LEAK': return ['SAFE', 'WARN'].includes(network.leaks.webrtc.status);
    case 'TZ_MISMATCH': return answered(consistency.timezone_check.status);
    case 'LANG_MISMATCH': case 'LANG_WARN': return answered(consistency.language_check.status);
    case 'OS_MISMATCH': return answered(consistency.os_check.status);
    case 'IP_RISK': case 'VPN_DETECTED': return network.risk.checked !== false;
    case 'BOT_DETECTED': return true;
    default: return false;
  }
}

/** Recorded values that differ between two scans in this tab. Missing readings stay visible. */
export function compareReports(before: ScanReport, after: ScanReport) {
  const changes: Change[] = [];
  let same = 0;
  for (const [label, read] of FIELDS) {
    const [a, b] = [read(before), read(after)];
    if (a === b) {
      if (a) same++;
    } else {
      changes.push({ label, before: a ?? 'Not measured', after: b ?? 'Not measured' });
    }
  }
  const codes = (r: ScanReport) => new Set(r.score.deductions.map(d => d.code));
  const [old, now] = [codes(before), codes(after)];
  const missing = [...old].filter(code => !now.has(code));
  return {
    changes,
    same,
    points: after.score.total - before.score.total,
    solved: missing.filter(code => checkedAgain(code, after)),
    unverified: missing.filter(code => !checkedAgain(code, after)),
    added: [...now].filter(code => !old.has(code))
  };
}
