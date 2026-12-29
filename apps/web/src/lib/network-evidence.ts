import type { LeakTelemetry, ScanReport } from '@browserscan/types';
import { publicAddress } from './connection';

export function webRtcStatus({ webrtc }: LeakTelemetry) {
  if (!publicAddress(webrtc.ip) || webrtc.status === 'UNKNOWN') return 'Unknown';
  if (webrtc.status === 'LEAK') return 'Different IP';
  if (webrtc.status === 'SAFE') return 'Match';
  return webrtc.status === 'WARN' ? 'Same network' : 'Inconclusive';
}

export function riskItems(report: ScanReport) {
  const { leaks, risk } = report.network;
  const rtc = webRtcStatus(leaks);
  const flags = [risk.is_proxy && 'Proxy', risk.is_vpn && 'VPN', risk.is_tor && 'Tor'].filter(Boolean);
  const incomplete = risk.measured && !(risk.measured.is_proxy && risk.measured.is_vpn && risk.measured.is_tor);
  const timezone = report.consistency.timezone_check;
  const automation = report.score.deductions.some(d => d.code === 'BOT_DETECTED');
  return [
    {
      label: 'WebRTC', status: rtc,
      description: rtc === 'Different IP' ? 'A WebRTC address differed from the scan IP.'
        : rtc === 'Match' ? 'The observed address matched the scan IP.' : leaks.webrtc.reason ?? 'No conclusive address comparison.',
      tone: rtc === 'Different IP' ? 'risk' : rtc === 'Match' ? 'safe' : 'info'
    },
    {
      label: 'Network flags', status: risk.checked === false ? 'Not measured' : flags.join(', ') || (incomplete ? 'Incomplete' : 'None reported'),
      description: incomplete ? 'Some network labels were unavailable.' : 'Proxy, VPN and Tor indicators reported at scan time.',
      tone: flags.length ? 'warn' : 'info'
    },
    {
      label: 'Timezone consistency', description: timezone.evidence, status: timezone.status,
      tone: timezone.status === 'FAIL' ? 'risk' : timezone.status === 'PASS' ? 'safe' : 'info'
    },
    {
      label: 'Automation', description: 'Based on the automation deduction in this score.',
      status: automation ? 'Flagged' : 'No deduction', tone: automation ? 'warn' : 'info'
    }
  ] as const;
}
