import type { LeakTelemetry } from '@browserscan/types';
import { isLocalIpAddress, normalizeIpAddress } from './ip-address';
import type { IpIntelResult } from './ip-intel';

type Lookup = (ip: string) => Promise<IpIntelResult>;
export type WebRTCComparison = LeakTelemetry['webrtc'] & { confirmed: string[]; local: string[] };

/** A browser rarely shows more than two public addresses. This bounds the lookups per request. */
const MAX_LOOKUPS = 3;

const known = (value: string | undefined) => !!value && !/^(unknown|xx)$/i.test(value);
const asnOf = (value: string | undefined) => value?.match(/^(?:AS)?(\d+)$/i)?.[1];
const countryOf = (value: string | undefined) => {
  const code = value?.toUpperCase() ?? '';
  return /^[A-Z]{2}$/.test(code) && !['XX', 'ZZ'].includes(code) ? code : undefined;
};

/** Undefined when the providers did not return enough to decide. */
export function sameNetwork(a: IpIntelResult, b: IpIntelResult): boolean | undefined {
  const [asnA, asnB, countryA, countryB] = [asnOf(a.asn), asnOf(b.asn), countryOf(a.countryCode), countryOf(b.countryCode)];
  if ((asnA && asnB && asnA !== asnB) || (countryA && countryB && countryA !== countryB)) return false;
  return asnA && asnB && countryA && countryB ? true : undefined;
}

/**
 * Compare WebRTC candidates with the address that made the request.
 *
 * A second address is normal on dual-stack and carrier networks, so it only counts as a leak when it
 * belongs to another network or country. Matching addresses need no lookup.
 */
export async function compareWebRTC(
  requestIp: string,
  candidates: string[],
  lookup: Lookup,
  complete = true
): Promise<WebRTCComparison> {
  const own = normalizeIpAddress(requestIp);
  const valid = [...new Set((candidates ?? []).map(normalizeIpAddress).filter(ip => ip !== null))];
  const local = valid.filter(isLocalIpAddress);
  const open = valid.filter(ip => !isLocalIpAddress(ip));
  const unknown = (reason: string, ip = '') => ({ status: 'UNKNOWN' as const, ip, region: '', reason, confirmed: [], local });

  if (open.length === 0) {
    return unknown(complete
      ? 'WebRTC showed no public address. The browser or an extension may hide it.'
      : 'The WebRTC check did not finish.');
  }
  if (!own || isLocalIpAddress(own)) return unknown('The request address is not available to compare.');

  const differing = open.filter(ip => ip !== own);
  if (differing.length === 0) {
    return complete
      ? { status: 'SAFE', ip: own, region: '', confirmed: [], local }
      : unknown('The address matched, but the WebRTC check did not finish.', own);
  }

  const checked = differing.slice(0, MAX_LOOKUPS);
  const [request, ...others] = await Promise.all([own, ...checked].map(lookup));
  const verdicts = others.map(other => sameNetwork(request, other));
  const place = (index: number) => [others[index].city, others[index].country, others[index].org].filter(known).join(', ');

  const outside = verdicts.indexOf(false);
  if (outside >= 0) {
    return {
      status: 'LEAK', ip: checked[outside], region: place(outside),
      reason: 'WebRTC used an address on another network or in another country.',
      confirmed: checked.filter((_, index) => verdicts[index] === false), local
    };
  }
  if (differing.length === checked.length && verdicts.every(Boolean)) {
    return {
      status: 'WARN', ip: checked[0], region: place(0),
      reason: 'WebRTC used another address on the same network. This is normal when a connection has both IPv4 and IPv6.',
      confirmed: [], local
    };
  }
  return unknown('WebRTC used another address, but its network could not be checked.', checked[Math.max(0, verdicts.indexOf(undefined))]);
}
