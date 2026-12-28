/**
 * Leak Detector Service
 * Server-side analysis of WebRTC, DNS, and IPv6 leak data
 */

import type { IpIntelResult } from './ip-intel';
import { isLocalIpAddress, normalizeIpAddress } from './ip-address';
import { compareWebRTC, sameNetwork } from './webrtc-compare';

// ============================================
// Types
// ============================================

export type LeakStatus = 'SAFE' | 'LEAK' | 'WARN' | 'UNKNOWN';

export interface WebRTCLeakResult {
  status: LeakStatus;
  public_ip: string;
  leaked_ips: string[];
  local_ips: string[];
  risk_level: 'none' | 'low' | 'medium' | 'high';
  explanation: string;
}

export interface DNSLeakResult {
  status: LeakStatus;
  detected_servers: string[];
  server_locations: string[];
  resolver_type: 'public' | 'private_or_isp' | 'mixed' | 'unknown';
  transport: 'unknown';
  is_public_resolver: boolean;
  /** @deprecated Resolver identity cannot prove encrypted DNS transport. */
  is_secure_dns: boolean;
  /** @deprecated Requires IP-intel enrichment; false means unverified. */
  is_isp_dns: boolean;
  risk_level: 'none' | 'low' | 'medium' | 'high';
  explanation: string;
}

export interface IPv6LeakResult {
  status: LeakStatus;
  ipv4_address: string;
  ipv6_address: string | null;
  ipv6_leaked: boolean;
  risk_level: 'none' | 'low' | 'medium' | 'high';
  explanation: string;
}

export interface LeakTestResult {
  timestamp: number;
  webrtc: WebRTCLeakResult;
  dns: DNSLeakResult;
  ipv6: IPv6LeakResult;
  overall_status: LeakStatus;
  overall_risk: 'none' | 'low' | 'medium' | 'high';
  recommendations: string[];
}

// ============================================
// Secure DNS Server Detection
// ============================================

const KNOWN_PUBLIC_DNS_RESOLVERS = new Set([
  // Cloudflare
  '1.1.1.1', '1.0.0.1',
  '2606:4700:4700::1111', '2606:4700:4700::1001',
  // Google
  '8.8.8.8', '8.8.4.4',
  '2001:4860:4860::8888', '2001:4860:4860::8844',
  // Quad9
  '9.9.9.9', '149.112.112.112',
  '2620:fe::fe', '2620:fe::9',
  // OpenDNS
  '208.67.222.222', '208.67.220.220',
  // NextDNS
  '45.90.28.0', '45.90.30.0',
  // AdGuard
  '94.140.14.14', '94.140.15.15',
]);

function isKnownPublicResolver(server: string): boolean {
  return KNOWN_PUBLIC_DNS_RESOLVERS.has(server);
}

// ============================================
// WebRTC Leak Analysis
// ============================================

const RISK = { LEAK: 'high', WARN: 'low', SAFE: 'none', UNKNOWN: 'none' } as const;

export async function analyzeWebRTCLeak(
  publicIp: string,
  webrtcIps: string[],
  lookup: (ip: string) => Promise<IpIntelResult>,
  complete?: boolean
): Promise<WebRTCLeakResult> {
  const { status, reason, confirmed, local } = await compareWebRTC(publicIp, webrtcIps, lookup, complete);
  return {
    status,
    public_ip: publicIp,
    leaked_ips: confirmed,
    local_ips: local,
    risk_level: RISK[status],
    explanation: reason ?? 'WebRTC shows the same address as this connection'
  };
}

// ============================================
// DNS Leak Analysis
// ============================================

export function analyzeDNSLeak(
  dnsServers: string[]
): DNSLeakResult {
  if (!dnsServers || dnsServers.length === 0) {
    return {
      status: 'UNKNOWN',
      detected_servers: [],
      server_locations: [],
      resolver_type: 'unknown',
      transport: 'unknown',
      is_public_resolver: false,
      is_secure_dns: false,
      is_isp_dns: false,
      risk_level: 'none',
      explanation: 'DNS resolver path was not observed; no safety claim was made'
    };
  }

  const uniqueServers = Array.from(new Set(dnsServers));
  const publicCount = uniqueServers.filter(isKnownPublicResolver).length;
  const resolverType = publicCount === uniqueServers.length
    ? 'public'
    : publicCount === 0
      ? 'private_or_isp'
      : 'mixed';

  return {
    status: 'UNKNOWN',
    detected_servers: uniqueServers,
    server_locations: [
      resolverType === 'public'
        ? 'Known public resolver address'
        : resolverType === 'mixed'
          ? 'Mixed resolver addresses'
          : 'Resolver operator not verified'
    ],
    resolver_type: resolverType,
    transport: 'unknown',
    is_public_resolver: publicCount > 0,
    is_secure_dns: false,
    is_isp_dns: false,
    risk_level: 'none',
    explanation: 'Resolver addresses do not reveal whether DNS used UDP, DoH, or DoT; no leak verdict was issued'
  };
}

// ============================================
// IPv6 Leak Analysis
// ============================================

const isPublicIPv6 = (ip: string | null): ip is string =>
  !!ip && !!normalizeIpAddress(ip)?.includes(':') && !isLocalIpAddress(ip);

export function analyzeIPv6Leak(
  ipv4Address: string,
  ipv6Address: string | null,
  /** True only when a VPN is listed for the IPv4 address and IPv6 leaves through another network. */
  bypassesVpn = false
): IPv6LeakResult {
  if (!ipv6Address || !(isPublicIPv6(ipv6Address) || isLocalIpAddress(ipv6Address))) {
    return {
      status: 'UNKNOWN',
      ipv4_address: ipv4Address,
      ipv6_address: null,
      ipv6_leaked: false,
      risk_level: 'none',
      explanation: 'No IPv6 connection was observed; this does not prove VPN leak protection'
    };
  }

  if (isLocalIpAddress(ipv6Address)) {
    return {
      status: 'SAFE',
      ipv4_address: ipv4Address,
      ipv6_address: ipv6Address,
      ipv6_leaked: false,
      risk_level: 'none',
      explanation: 'Only link-local IPv6 detected - not a privacy concern'
    };
  }

  if (bypassesVpn) {
    return {
      status: 'LEAK',
      ipv4_address: ipv4Address,
      ipv6_address: ipv6Address,
      ipv6_leaked: true,
      risk_level: 'high',
      explanation: 'IPv6 uses another network than the VPN address. Your VPN may not cover IPv6'
    };
  }

  return {
    status: 'UNKNOWN',
    ipv4_address: ipv4Address,
    ipv6_address: ipv6Address,
    ipv6_leaked: false,
    risk_level: 'none',
    explanation: 'IPv6 is reachable. No VPN context or different network was found, so a bypass is not established'
  };
}

// ============================================
// Combined Leak Test
// ============================================

export async function performLeakTest(
  publicIp: string,
  webrtcIps: string[],
  dnsServers: string[],
  ipv6Address: string | null,
  lookup: (ip: string) => Promise<IpIntelResult>,
  webrtcComplete?: boolean
): Promise<LeakTestResult> {
  const ipIntel = await lookup(publicIp);
  const isVpnActive = ipIntel.isVpn || ipIntel.isProxy;

  // Run all leak analyses
  const webrtc = await analyzeWebRTCLeak(publicIp, webrtcIps, lookup, webrtcComplete);
  const dns = analyzeDNSLeak(dnsServers);
  const ipv6Intel = isVpnActive && isPublicIPv6(ipv6Address) ? await lookup(ipv6Address) : undefined;
  const ipv6 = analyzeIPv6Leak(publicIp, ipv6Address, ipv6Intel && sameNetwork(ipIntel, ipv6Intel) === false);

  // Determine overall status
  const statuses = [webrtc.status, dns.status, ipv6.status];
  let overallStatus: LeakStatus = 'SAFE';
  if (statuses.includes('LEAK')) {
    overallStatus = 'LEAK';
  } else if (statuses.includes('WARN')) {
    overallStatus = 'WARN';
  } else if (statuses.includes('UNKNOWN')) {
    overallStatus = 'UNKNOWN';
  }

  // Determine overall risk
  const risks = [webrtc.risk_level, dns.risk_level, ipv6.risk_level];
  let overallRisk: LeakTestResult['overall_risk'] = 'none';
  if (risks.includes('high')) {
    overallRisk = 'high';
  } else if (risks.includes('medium')) {
    overallRisk = 'medium';
  } else if (risks.includes('low')) {
    overallRisk = 'low';
  }

  // Generate recommendations
  const recommendations: string[] = [];

  if (webrtc.status === 'LEAK') {
    recommendations.push('Disable WebRTC in your browser or use a browser extension to block WebRTC leaks');
    recommendations.push('Consider using Firefox with media.peerconnection.enabled set to false');
  }

  if (dns.status === 'UNKNOWN') {
    recommendations.push('Verify DNS transport with your resolver or VPN provider; resolver identity alone cannot prove encryption');
  }

  if (ipv6.ipv6_leaked) {
    recommendations.push('Disable IPv6 in your network settings or ensure your VPN supports IPv6');
    recommendations.push('Check if your VPN has IPv6 leak protection enabled');
  }

  if (recommendations.length === 0) {
    recommendations.push('Your privacy protection is working well. Continue using secure practices.');
  }

  return {
    timestamp: Math.floor(Date.now() / 1000),
    webrtc,
    dns,
    ipv6,
    overall_status: overallStatus,
    overall_risk: overallRisk,
    recommendations
  };
}
