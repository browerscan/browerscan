import type { ScanReport } from '@browserscan/types';
import { present, presentJoined } from './present';

export type Reading = { label: string; value: string };

export type Finding = {
  code: string;
  title: string;
  points: number;
  severity: 'high' | 'medium' | 'low';
  /** The readings that produced this finding, shown side by side. */
  seen: Reading[];
  why: string;
  fix: string[];
  /** When the finding is expected and needs no action. */
  fine: string;
};

export type Note = { key: string; label: string; detail: string };

type Advice = Pick<Finding, 'title' | 'why' | 'fix' | 'fine'>;

const ADVICE: Record<string, Advice> = {
  WEBRTC_LEAK: {
    title: 'WebRTC shows a different IP address',
    why: 'Any page can ask WebRTC for this address without permission. If you use a VPN or proxy, it can point back to your own connection.',
    fix: [
      'VPN app: turn on its WebRTC or IPv6 leak protection, then reconnect.',
      'Firefox: open about:config and set media.peerconnection.enabled to false. Video calls stop working until you change it back.',
      'Brave: Settings → Privacy and security → WebRTC IP handling policy → Disable non-proxied UDP.',
      'Chrome and Edge have no built-in switch. Use your VPN’s browser extension if it controls WebRTC.'
    ],
    fine: 'You are not using a VPN or proxy, for example because your office or phone uses two providers. It can also be a second exit of the same VPN.'
  },
  DNS_LEAK: {
    title: 'DNS requests use a different network',
    why: 'The operator of that resolver can see which sites you look up.',
    fix: ['Use the DNS servers provided by your VPN.', 'Turn off “use local DNS” or split tunnelling for the browser.'],
    fine: 'You chose this resolver yourself.'
  },
  IP_RISK: {
    title: 'Your IP address looks like a proxy or has a poor reputation',
    why: 'Sites that check IP reputation may show more CAPTCHAs, ask for extra verification or block sign-ups.',
    fix: [
      'VPN or proxy: switch to another server, or to a residential or dedicated address.',
      'Home or mobile connection: restart the router or toggle airplane mode to request a new address.',
      'Office network: ask whether traffic leaves through a shared gateway.'
    ],
    fine: 'You use a proxy, VPN or Tor on purpose and the sites you need still work.'
  },
  VPN_DETECTED: {
    title: 'Your IP address is listed as a VPN',
    why: 'Sites can tell that this address belongs to a VPN. Streaming and banking sites may react to it. The listing does not prove that your VPN covers all traffic.',
    fix: ['If a site blocks you, try another server or a dedicated IP from your provider.'],
    fine: 'You want to use a VPN and do not mind that sites can see it.'
  },
  TZ_MISMATCH: {
    title: 'Your clock and your IP address are in different places',
    why: 'A page can read your time zone without permission. A mismatch is a common sign of a VPN or a remote location.',
    fix: [
      'Choose an exit location in your own time zone.',
      'Or set the time zone of your system or browser profile to match the exit location, then restart the browser.'
    ],
    fine: 'You are travelling, or you use a VPN and do not need to hide it.'
  },
  OS_MISMATCH: {
    title: 'Your graphics card does not fit the system you report',
    why: 'The User-Agent names one operating system and the graphics driver points to another. Detection scripts treat this as a changed identity.',
    fix: [
      'Turn off User-Agent switcher extensions and device emulation in developer tools.',
      'In an antidetect profile, choose a User-Agent and WebGL renderer from the same operating system.'
    ],
    fine: 'You run the browser in a virtual machine or over remote desktop.'
  },
  LANG_MISMATCH: {
    title: 'Your browser language is unusual for this IP country',
    why: 'Sites receive your language list with every request. On its own this is a weak signal.',
    fix: ['Move a language of the exit country to the top of your browser’s language settings if you need the two to match.'],
    fine: 'You simply prefer this language. Most people should leave it alone.'
  },
  BOT_DETECTED: {
    title: 'This browser looks automated',
    why: 'Automation tools set markers that scripts can read, such as navigator.webdriver. Sites may block or challenge the session.',
    fix: [
      'Close the browser and start it normally, without a test driver or remote debugging tool.',
      'Disable automation and testing extensions, then scan again.'
    ],
    fine: 'You are testing your own automation.'
  }
};
ADVICE.LANG_WARN = ADVICE.LANG_MISMATCH;

function severity(points: number): Finding['severity'] {
  return points <= -20 ? 'high' : points <= -10 ? 'medium' : 'low';
}

function reading(label: string, value: string | null | undefined): Reading[] {
  return value ? [{ label, value }] : [];
}

function evidence(code: string, report: ScanReport): Reading[] {
  const { identity, network, fingerprint, consistency } = report;
  const place = presentJoined(identity.location);
  switch (code) {
    case 'WEBRTC_LEAK':
      return [
        ...reading('This page sees', present(identity.ip)),
        ...reading('WebRTC sees', [present(network.leaks.webrtc.ip), present(network.leaks.webrtc.region)].filter(Boolean).join(' · '))
      ];
    case 'TZ_MISMATCH':
      return [...reading('IP location', place), ...reading('Browser time zone', present(fingerprint.software.timezone_name))];
    case 'LANG_MISMATCH':
    case 'LANG_WARN':
      return [...reading('IP location', place), ...reading('Browser languages', fingerprint.software.languages.join(', '))];
    case 'OS_MISMATCH':
      return [...reading('Reported system', presentJoined(identity.os)), ...reading('Graphics', present(fingerprint.hardware.webgl_renderer))];
    case 'IP_RISK':
    case 'VPN_DETECTED': {
      const flags = [network.risk.is_proxy && 'Proxy', network.risk.is_vpn && 'VPN', network.risk.is_tor && 'Tor'].filter(Boolean);
      return [
        ...reading('Network', presentJoined(identity.asn)),
        ...reading('Listed as', flags.join(', ') || `Risk score ${network.risk.fraud_score}`)
      ];
    }
    default:
      return [];
  }
}

/** Every deduction in the saved score, largest first. No new rule or weight is introduced here. */
export function findings(report: ScanReport): Finding[] {
  return [...report.score.deductions]
    .sort((a, b) => a.score - b.score)
    .map(({ code, score, desc }) => {
      const advice = ADVICE[code];
      const seen = evidence(code, report);
      return {
        code,
        points: score,
        severity: severity(score),
        title: advice?.title ?? desc,
        why: advice?.why ?? 'This signal lowered the score.',
        fix: advice?.fix ?? [],
        fine: advice?.fine ?? '',
        seen: seen.length ? seen : [{ label: 'Recorded', value: desc }]
      };
    });
}

const CHECKS = [
  { key: 'timezone_check', label: 'Time zone fits the IP location', codes: ['TZ_MISMATCH'] },
  { key: 'language_check', label: 'Language fits the IP country', codes: ['LANG_MISMATCH', 'LANG_WARN'] },
  { key: 'os_check', label: 'Graphics fit the reported system', codes: ['OS_MISMATCH'] }
] as const;

/** Checks with a positive reading, and checks that produced no usable evidence. A gap is never a pass. */
export function otherChecks(report: ScanReport): { matched: Note[]; missing: Note[] } {
  const matched: Note[] = [];
  const missing: Note[] = [];
  const codes = new Set(report.score.deductions.map(d => d.code));
  const { webrtc } = report.network.leaks;

  if (!codes.has('WEBRTC_LEAK')) {
    if (webrtc.status === 'SAFE' && present(webrtc.ip)) {
      matched.push({ key: 'webrtc', label: 'WebRTC shows the same address', detail: webrtc.ip });
    } else if (webrtc.status === 'WARN') {
      matched.push({ key: 'webrtc', label: 'WebRTC uses the same network', detail: webrtc.reason ?? webrtc.ip });
    } else {
      missing.push({ key: 'webrtc', label: 'WebRTC address', detail: webrtc.reason ?? 'No conclusive public address was seen. Your browser or an extension may hide it.' });
    }
  }
  for (const { key, label, codes: own } of CHECKS) {
    if (own.some(code => codes.has(code))) continue;
    const { status, evidence: detail } = report.consistency[key];
    if (status === 'PASS') matched.push({ key, label, detail });
    else if (status === 'WARN') matched.push({ key, label: `${label}, roughly`, detail });
    else missing.push({ key, label, detail });
  }
  if (!codes.has('BOT_DETECTED')) {
    matched.push({ key: 'automation', label: 'No automation markers found', detail: 'This cannot prove that a person is using the browser.' });
  }
  if (report.network.risk.checked === false) {
    missing.push({ key: 'reputation', label: 'IP reputation', detail: 'The lookup service did not answer. Proxy, VPN and Tor listings are unknown.' });
  } else if (report.network.risk.measured && Object.values(report.network.risk.measured).includes(false)) {
    missing.push({ key: 'reputation', label: 'Partial IP reputation', detail: 'Some provider fields were missing. Only confirmed labels count as evidence.' });
  }
  missing.push({ key: 'dns', label: 'DNS resolver', detail: 'A scan does not test DNS. The leak test shows which DNS servers answer for you.' });
  return { matched, missing };
}
