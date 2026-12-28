import type { DnsTestResult } from '@browserscan/types';
import { PUBLIC_WORKER_ORIGIN } from './env.client';

/** Undefined when the test could not run. That is different from a finished test that saw no resolver. */
export type DnsOutcome = DnsTestResult | undefined;

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Look up names that exist only for this test. They have no address, so the browser connects nowhere.
 * The server then reports which resolvers asked for them.
 */
export async function runDnsTest(waits = [700, 1500, 2500]): Promise<DnsOutcome> {
  const api = PUBLIC_WORKER_ORIGIN + '/api/tools/dns-test';
  try {
    const started = await fetch(api, { method: 'POST', cache: 'no-store' });
    if (!started.ok) return;
    const { data } = await started.json() as { data: { token: string; hosts: string[] } };
    await Promise.allSettled(data.hosts.map(host => fetch(`https://${host}/`, {
      mode: 'no-cors', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(4000)
    })));

    let result: DnsOutcome;
    for (const wait of waits) {
      await pause(wait);
      const response = await fetch(`${api}/${data.token}`, { cache: 'no-store' });
      if (!response.ok) return result;
      const next = (await response.json() as { data: DnsTestResult }).data;
      // Resolvers can answer at different speeds. Stop when a second read adds nothing.
      if (result?.resolvers.length && next.resolvers.length === result.resolvers.length) return next;
      result = next;
    }
    return result;
  } catch {
    return;
  }
}

export function describeDns(result: DnsOutcome): { label: string; detail: string } {
  const names = [...new Set(result?.resolvers.map(({ operator }) => operator).filter(Boolean))].join(' and ');
  switch (result?.status) {
    case 'same-network':
      return { label: 'Same network', detail: 'Your DNS servers belong to the same network as this connection.' };
    case 'public-service':
      return { label: 'Public DNS', detail: `${names || 'A public service'} answers your DNS queries. This is expected if you chose it or your browser uses secure DNS. With a VPN, it means the VPN’s own DNS servers are not in use.` };
    case 'review':
      return { label: 'Other network', detail: 'At least one DNS server is on another network than this connection. Check whether you know the operators below.' };
    case 'likely-leak':
      return { label: 'Likely leak', detail: 'This connection leaves through a VPN, proxy or data center, but an ordinary provider in another country answers your DNS queries. That provider can see which sites you look up.' };
    default:
      return { label: 'Not measured', detail: result ? 'Resolver path not observed. No DNS server asked for the test names. A blocker or a cached failure can cause this.' : 'Resolver path not observed. The DNS test is not available right now. This is not a safe result.' };
  }
}
