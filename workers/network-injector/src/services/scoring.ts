import { SCORING_RULES, gradeBandFor } from '@browserscan/types';
import type { ScoreCard, ScoreDeduction, ScoringRuleCode, NetworkSection, ConsistencySection } from '@browserscan/types';

/** Points and grade bands live only in SCORING_RULES and GRADE_BANDS, which the public pages also read. */
function deduction(code: ScoringRuleCode, desc: string): ScoreDeduction {
  return { code, score: SCORING_RULES[code].score, desc };
}

function toScoreCard(deductions: ScoreDeduction[]): ScoreCard {
  const total = Math.max(0, deductions.reduce((sum, item) => sum + item.score, 100));
  const { grade, verdict } = gradeBandFor(total);
  return { total, grade, verdict, deductions: [...deductions].sort((a, b) => a.score - b.score) };
}

export function calculateScore(
  network?: Partial<NetworkSection>,
  consistency?: Partial<ConsistencySection>,
  openPorts?: number[]
): ScoreCard {
  const deductions: ScoreDeduction[] = [];

  // IP Risk
  if (network?.risk) {
    const { fraud_score, is_proxy, is_vpn, is_tor } = network.risk;
    if (fraud_score > 75 || is_proxy || is_tor) {
      deductions.push(deduction('IP_RISK', is_tor
          ? 'Tor exit node detected'
          : is_proxy
          ? 'Proxy/datacenter IP detected'
          : `High fraud score (${fraud_score})`));
    } else if (is_vpn) {
      deductions.push(deduction('VPN_DETECTED', 'VPN connection detected'));
    }
  }

  // WebRTC Leak
  if (network?.leaks?.webrtc?.status === 'LEAK') {
    deductions.push(deduction('WEBRTC_LEAK', `WebRTC shows an address on another network (${network.leaks.webrtc.ip})`));
  }

  // DNS Leak
  if (network?.leaks?.dns?.status === 'LEAK') {
    deductions.push(deduction('DNS_LEAK', 'DNS requests not using secure resolver'));
  }

  // Timezone Mismatch
  if (consistency?.timezone_check?.status === 'FAIL') {
    deductions.push(deduction('TZ_MISMATCH', consistency.timezone_check.evidence || 'System timezone differs from IP location'));
  }

  // OS Consistency
  if (consistency?.os_check?.status === 'FAIL') {
    deductions.push(deduction('OS_MISMATCH', consistency.os_check.evidence || 'OS fingerprints inconsistent across sources'));
  }

  // Language Mismatch
  if (consistency?.language_check?.status === 'FAIL') {
    deductions.push(deduction('LANG_MISMATCH', consistency.language_check.evidence || 'Browser language inconsistent with IP country'));
  } else if (consistency?.language_check?.status === 'WARN') {
    deductions.push(deduction('LANG_WARN', consistency.language_check.evidence || 'Language settings may indicate spoofing'));
  }

  // Open Critical Ports
  if (openPorts && openPorts.length > 0) {
    const criticalPorts = [22, 3389, 5900]; // SSH, RDP, VNC
    const openCritical = openPorts.filter(p => criticalPorts.includes(p));
    if (openCritical.length > 0) {
      deductions.push(deduction('OPEN_PORTS', `Critical ports open: ${openCritical.join(', ')}`));
    }
  }

  return toScoreCard(deductions);
}

/** Automation markers are found by the client collector, so this is applied after the other rules. */
export function addBotDeduction(scoreCard: ScoreCard, evidence: string): ScoreCard {
  return toScoreCard([...scoreCard.deductions, deduction('BOT_DETECTED', evidence || 'Automated browser detected')]);
}
