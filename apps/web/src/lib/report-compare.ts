import { hasRiskReading, type ScanReport } from '@browserscan/types';
import { publicAddress } from './connection';
import { webRtcStatus } from './network-evidence';
import { present, presentJoined } from './present';

export type Change = { label: string; before: string; after: string };

type Address = { text: string; canonical: string };
type Row = Change & { result: 'Changed' | 'Same' | 'Not comparable' };

/** Keep original spellings for inspection and compare only public endpoints. */
function address(value: string): Address | null {
  const canonical = publicAddress(value);
  if (canonical) return { text: value, canonical };
  // The connection parser intentionally accepts only native addresses. Older
  // reports can contain a public IPv4 address in mapped IPv6 notation.
  if (!value || value.length > 45 || !/^[a-f0-9:.]+$/i.test(value) || !value.includes(':')) return null;
  try {
    const mapped = new URL('https://[' + value + ']').hostname.match(/^\[::ffff:([a-f0-9]+):([a-f0-9]+)\]$/);
    if (!mapped) return null;
    const high = parseInt(mapped[1], 16);
    const low = parseInt(mapped[2], 16);
    const ip = publicAddress([high >> 8, high & 255, low >> 8, low & 255].join('.'));
    return ip ? { text: value, canonical: ip } : null;
  } catch {
    return null;
  }
}

function rtcResult({ network: { leaks } }: ScanReport) {
  const ip = address(leaks.webrtc.ip)?.canonical;
  return ip ? present(webRtcStatus({ ...leaks, webrtc: { ...leaks.webrtc, ip } })) : null;
}

function listing({ network: { risk } }: ScanReport, flag: 'is_proxy' | 'is_vpn' | 'is_tor') {
  if (!hasRiskReading(risk, flag) || typeof risk[flag] !== 'boolean') return null;
  return risk[flag] ? 'Listed' : 'Not listed';
}

const FIELDS: Array<[string, (r: ScanReport) => string | Address | null]> = [
  ['IP address', r => address(r.identity.ip)],
  ['Location', r => presentJoined(r.identity.location)],
  ['Network', r => presentJoined(r.identity.asn)],
  ['VPN', r => listing(r, 'is_vpn')],
  ['Proxy', r => listing(r, 'is_proxy')],
  ['Tor exit', r => listing(r, 'is_tor')],
  ['WebRTC address', r => address(r.network.leaks.webrtc.ip)],
  ['WebRTC result', rtcResult],
  ['Time zone', r => present(r.fingerprint.software.timezone_name)],
  ['Languages', r => r.fingerprint.software.languages.map(present).filter(Boolean).join(', ') || null],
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
    case 'WEBRTC_LEAK': return !!address(network.leaks.webrtc.ip) && ['SAFE', 'WARN'].includes(network.leaks.webrtc.status);
    case 'TZ_MISMATCH': return answered(consistency.timezone_check.status);
    case 'LANG_MISMATCH': case 'LANG_WARN': return answered(consistency.language_check.status);
    case 'OS_MISMATCH': return answered(consistency.os_check.status);
    case 'VPN_DETECTED': return hasRiskReading(network.risk, 'is_vpn') && network.risk.is_vpn === false;
    case 'IP_RISK': return (['is_proxy', 'is_tor', 'fraud_score'] as const).every(key => hasRiskReading(network.risk, key));
    case 'BOT_DETECTED': return true;
    default: return false;
  }
}

/** Recorded values that differ between two scans in this tab. Missing readings stay visible. */
export function compareReports(before: ScanReport, after: ScanReport) {
  const changes: Change[] = [];
  const changed: Row[] = [];
  const other: Row[] = [];
  let same = 0;
  let unavailable = 0;
  for (const [label, read] of FIELDS) {
    const [a, b] = [read(before), read(after)];
    const left = typeof a === 'string' ? a : a?.canonical;
    const right = typeof b === 'string' ? b : b?.canonical;
    const pair = {
      label,
      before: typeof a === 'string' ? a : a?.text ?? 'Not measured',
      after: typeof b === 'string' ? b : b?.text ?? 'Not measured'
    };
    const result = a === null || b === null ? 'Not comparable' : left === right ? 'Same' : 'Changed';
    if (result === 'Same') same++;
    if (result === 'Not comparable') unavailable++;
    // Preserve changes in measurement availability without treating them as matches.
    if (left !== right) {
      changes.push(pair);
      changed.push({ ...pair, result });
    } else {
      other.push({ ...pair, result });
    }
  }
  const codes = (r: ScanReport) => new Set(r.score.deductions.map(d => d.code));
  const [old, now] = [codes(before), codes(after)];
  const missing = [...old].filter(code => !now.has(code));
  return {
    changes,
    rows: [...changed, ...other],
    same,
    unavailable,
    points: after.score.total - before.score.total,
    solved: missing.filter(code => checkedAgain(code, after)),
    unverified: missing.filter(code => !checkedAgain(code, after)),
    added: [...now].filter(code => !old.has(code))
  };
}
