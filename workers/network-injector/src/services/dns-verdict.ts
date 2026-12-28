import type { DnsResolver, DnsTestResult } from '@browserscan/types';
import type { IpIntelResult } from './ip-intel';
import { sameNetwork } from './webrtc-compare';

/** Operators people choose on purpose. Seeing one is not a leak, but it can bypass a VPN's own DNS. */
const PUBLIC_RESOLVERS: Record<string, string> = {
  AS13335: 'Cloudflare', AS15169: 'Google', AS19281: 'Quad9', AS36692: 'OpenDNS', AS34939: 'NextDNS',
  AS212772: 'AdGuard'
};

const text = (value: string | undefined) => (value && !/^(unknown|xx)$/i.test(value) ? value : undefined);

export function describeResolver(connection: IpIntelResult, resolver: IpIntelResult): DnsResolver {
  const service = PUBLIC_RESOLVERS[resolver.asn.toUpperCase()];
  const same = sameNetwork(connection, resolver);
  return {
    ip: resolver.ip,
    operator: service || text(resolver.org)?.replace(/^AS\d+\s+/, ''),
    country: text(resolver.country),
    relation: same === true ? 'same-network' : service ? 'public-service' : same === false ? 'other-network' : 'unknown'
  };
}

/**
 * A leak needs two facts: the connection leaves through a VPN, proxy or data center, and an ordinary
 * provider in another country answers the DNS queries. Anything weaker is described, not judged.
 */
export function judgeDns(connection: IpIntelResult, resolvers: IpIntelResult[], more = 0): DnsTestResult {
  const list = resolvers.map(resolver => describeResolver(connection, resolver));
  const hidden = connection.isVpn || connection.isProxy || connection.isTor || connection.isHosting;
  const outside = resolvers.filter((resolver, index) =>
    list[index].relation === 'other-network' && !resolver.isHosting && !resolver.isVpn &&
    text(connection.countryCode) && text(resolver.countryCode) && connection.countryCode !== resolver.countryCode);

  const status = list.length === 0 ? 'unknown'
    : hidden && outside.length > 0 ? 'likely-leak'
    : list.every(({ relation }) => relation === 'same-network') ? 'same-network'
    : list.some(({ relation }) => relation === 'other-network' || relation === 'unknown') ? 'review'
    : 'public-service';
  return { status, resolvers: list, more };
}
