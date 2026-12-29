import Link from 'next/link';
import { ArrowUpRight, Globe2, Monitor } from 'lucide-react';
import type { ScanReport } from '@browserscan/types';
import type { ScanStage } from '@/lib/fingerprint';
import type { Connection } from '@/lib/connection';
import { useLocalSettings } from '@/lib/use-local-settings';
import { ScanConsole, type ScanConsoleState } from './scan-console';

const shortcut = 'inline-flex min-h-8 items-center gap-1 text-sm font-medium text-emerald-300 hover:underline';
const heading = 'flex items-center gap-2 text-base font-semibold text-zinc-100 sm:text-lg';
const section = 'min-w-0 space-y-1.5 px-4 py-2.5 sm:space-y-4 sm:px-6 sm:py-5';

function Fact({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2 text-sm">
      <dt className="shrink-0 text-zinc-400">{label}</dt>
      <dd data-private="fact" className="text-right font-mono text-zinc-100 [overflow-wrap:anywhere]">{value || 'Unavailable'}</dd>
    </div>
  );
}

export function ConnectionSummary({ connection, state, report, stage }: {
  connection?: Connection;
  state: ScanConsoleState;
  stage?: ScanStage | null;
  report?: ScanReport;
}) {
  const settings = useLocalSettings();
  return (
    <div className="grid divide-y divide-zinc-800 md:grid-cols-2 md:divide-x md:divide-y-0">
      <section className={section}>
        <div className="flex items-center justify-between gap-2">
          <h2 className={heading}><Globe2 size={19} aria-hidden className="text-emerald-400" />Connection</h2>
          <Link href="/tools/ip-lookup" className={shortcut}>IP Lookup <ArrowUpRight size={15} aria-hidden /></Link>
        </div>
        <dl className="space-y-1 sm:space-y-3">
          <Fact label="Exit country" value={connection?.country} />
          <Fact label="Protocol" value={[connection?.http, connection?.tls].filter(Boolean).join(' · ')} />
        </dl>
        <p className="text-xs leading-5 text-zinc-400 sm:text-sm">This can be your VPN’s location.</p>
      </section>
      <section className={section}>
        <div className="flex flex-wrap items-center justify-between gap-x-2">
          <h2 className={heading}><Monitor size={19} aria-hidden className="text-sky-300" />Browser &amp; checks</h2>
          <Link href="/tools/leak-test" prefetch={false} className={shortcut}>Leak test <ArrowUpRight size={15} aria-hidden /></Link>
        </div>
        <dl className="space-y-1 sm:space-y-3">
          <Fact label="Browser" value={[connection?.browser, connection?.platform].filter(Boolean).join(' · ')} />
          <Fact label="Time zone" value={settings?.timezone} />
          <Fact label="Languages" value={settings?.languages} />
        </dl>
        <ScanConsole state={state} stage={stage} />
        {report && (
          <div className="flex flex-wrap items-center gap-x-4">
            <Link href="/report/network" className={shortcut}>Network report <ArrowUpRight size={15} aria-hidden /></Link>
            <Link href="/report/software" className={shortcut}>Browser details <ArrowUpRight size={15} aria-hidden /></Link>
          </div>
        )}
      </section>
    </div>
  );
}
