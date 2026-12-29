import type { ConsistencyCheck, NetworkRisk, ScanReport } from '@browserscan/types';
import { publicAddress } from './connection';
import { webRtcStatus } from './network-evidence';
import { present, presentJoined } from './present';

export type SignalRow = {
  key: string;
  group: 'Network' | 'Browser' | 'Fingerprint';
  label: string;
  value: string;
  status: 'attention' | 'match' | 'unknown' | 'observed';
  detail: string;
  href?: string;
};

const network = '/report/network';
const software = '/report/software';
const hardware = '/report/hardware';

function observation(
  key: string, group: SignalRow['group'], label: string, value: string | null | undefined,
  detail: string, href: string
): SignalRow {
  return {
    key, group, label, value: value || 'Not measured', status: value ? 'observed' : 'unknown',
    detail: value ? detail : 'No usable reading was recorded for this signal.', href
  };
}

function listing(risk: NetworkRisk, key: 'vpn' | 'proxy' | 'tor', label: string): SignalRow {
  const field = `is_${key}` as const;
  const listed = risk[field];
  // Older reports preserve positives but can use false as the default for an unanswered field.
  const covered = risk.measured ? risk.measured[field] === true : listed === true;
  const known = risk.checked !== false && covered && typeof listed === 'boolean';
  return {
    key, group: 'Network', label, href: network,
    value: !known ? 'Not measured' : listed ? 'Listed' : 'Not listed',
    status: !known ? 'unknown' : listed ? 'attention' : 'observed',
    detail: !known ? 'This report has no confirmed classification for this address.'
      : listed ? 'The provider listed this exit address. Check whether you chose this route.'
      : 'The provider did not list this address. Other services may classify it differently.'
  };
}

function webRTC(report: ScanReport, ip: string | undefined): SignalRow {
  const { leaks } = report.network;
  const verdict = webRtcStatus(leaks);
  const candidate = publicAddress(leaks.webrtc.ip);
  const base = { key: 'webrtc', group: 'Network', label: 'WebRTC', href: '/tools/leak-test#webrtc' } as const;
  if (ip && candidate === ip && verdict === 'Match') {
    return { ...base, status: 'match', value: 'Same IP', detail: 'The public address seen over WebRTC matched the request IP.' };
  }
  if (ip && candidate && candidate !== ip && verdict === 'Different IP') {
    return {
      ...base, status: 'attention', value: 'Different IP',
      detail: 'WebRTC showed a second public address. Check whether both exits belong to your intended network.'
    };
  }
  if (ip && candidate && candidate !== ip && verdict === 'Same network') {
    return {
      ...base, status: 'attention', value: 'Same network',
      detail: 'A second address used the same network. This can happen when both IPv4 and IPv6 are available.'
    };
  }
  return {
    ...base, status: 'unknown', value: 'Inconclusive',
    detail: 'The scan could not confirm the public address comparison. Run the dedicated WebRTC check.'
  };
}

function consistency(
  key: string, label: string, check: ConsistencyCheck, hasInput: boolean, detail: string
): SignalRow {
  const base = { key, group: 'Browser', label, href: '/report/consistency' } as const;
  if (hasInput) {
    if (check.status === 'PASS') return { ...base, status: 'match', value: 'Match', detail };
    if (check.status === 'WARN') return { ...base, status: 'attention', value: 'Review', detail };
    if (check.status === 'FAIL') return { ...base, status: 'attention', value: 'Mismatch', detail };
  }
  return { ...base, status: 'unknown', value: 'Not measured', detail: 'The scan lacked enough evidence for this comparison.' };
}

/** Present existing observations only. Count matches separately from readable values and unavailable checks. */
export function signalRows(report: ScanReport): SignalRow[] {
  const { identity, network: { risk, protocols }, consistency: checks } = report;
  const { hardware: device, software: browser } = report.fingerprint;
  const ip = publicAddress(identity.ip);
  const os = presentJoined(identity.os);
  const renderer = present(device.webgl_renderer);
  const timeZone = present(browser.timezone_name);
  const language = present(browser.languages[0]);
  const protocol = [protocols.http_version, protocols.tls_version].map(present).filter(Boolean).join(' · ');
  const bot = report.score.deductions.some(item => item.code === 'BOT_DETECTED');
  const score = risk.fraud_score;
  const scored = risk.checked !== false && (risk.measured ? risk.measured.fraud_score === true : score > 0)
    && Number.isFinite(score) && score >= 0 && score <= 100;

  return [
    observation('ip', 'Network', 'Public IP', ip, 'This address reached BrowserScan when the scan ran.', network),
    observation('asn', 'Network', 'Network operator', presentJoined(identity.asn),
      'The network associated with this IP can belong to an internet provider or a VPN exit.', network),
    listing(risk, 'vpn', 'VPN'),
    listing(risk, 'proxy', 'Proxy'),
    listing(risk, 'tor', 'Tor exit'),
    {
      key: 'risk', group: 'Network', label: 'IP risk score', href: network,
      value: scored ? `${score}/100` : 'Not measured',
      status: !scored ? 'unknown' : score > 75 ? 'attention' : 'observed',
      detail: scored ? 'Higher values indicate more risk for this IP. The overall browser score uses a separate scale.'
        : 'This report has no confirmed risk score for the address.'
    },
    webRTC(report, ip),
    {
      key: 'dns', group: 'Network', label: 'DNS resolver', value: 'Separate test', status: 'unknown',
      detail: 'Run the DNS test to see which resolvers answer. Its results stay separate from this scan.',
      href: '/tools/leak-test#dns'
    },
    observation('protocol', 'Network', 'HTTP and TLS', protocol, 'These versions describe the connection to the edge server.', network),
    observation('browser', 'Browser', 'Browser', presentJoined(identity.browser), 'The request identified this browser family and version.', software),
    observation('os', 'Browser', 'Operating system', os, 'The scan estimated the platform from browser signals.', software),
    consistency('timezone', 'Time zone vs IP', checks.timezone_check, !!ip && !!timeZone,
      `The scan compared ${timeZone} with the estimated time zone of your exit address.`),
    consistency('language', 'Language vs IP', checks.language_check, !!ip && !!language,
      `The scan compared your preferred language (${language}) with languages common in the exit country.`),
    consistency('graphics-os', 'Graphics vs OS', checks.os_check, !!os && !!renderer,
      `The scan checked whether the WebGL renderer fits the reported system (${os}).`),
    {
      key: 'automation', group: 'Browser', label: 'Automation signals', href: network,
      value: bot ? 'Flagged' : 'No deduction', status: bot ? 'attention' : 'observed',
      detail: bot ? 'The scan recorded a browser automation marker. Test drivers can set these markers.'
        : 'The score includes no automation penalty. This alone cannot prove a human is browsing.'
    },
    observation('canvas', 'Fingerprint', 'Canvas', present(device.canvas_hash) && 'Readable',
      'A page can measure differences in how this browser draws images and text.', hardware),
    observation('webgl', 'Fingerprint', 'WebGL renderer', renderer && 'Readable',
      'The browser can expose information about the graphics processor and driver.', hardware),
    observation('fonts', 'Fingerprint', 'Font measurements', present(browser.fonts_hash) && 'Readable',
      'How fonts affect text width can help distinguish browser setups.', software),
    observation('screen', 'Fingerprint', 'Screen size', present(device.screen),
      'The browser reports screen dimensions in CSS pixels.', hardware),
    observation('threads', 'Fingerprint', 'CPU threads', present(device.concurrency),
      'The browser can limit how many logical processors it reports.', hardware),
    observation('memory', 'Fingerprint', 'Device memory', present(device.memory) && `${device.memory} GB`,
      'Browsers that expose memory can round or cap this estimate.', hardware)
  ];
}
