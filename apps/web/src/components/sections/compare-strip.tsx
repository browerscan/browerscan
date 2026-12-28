import { ArrowRight } from 'lucide-react';
import type { ScanReport } from '@browserscan/types';
import { compareReports } from '@/lib/report-compare';
import { findings } from '@/lib/findings';

/** Shows only what changed since the previous scan in this tab. Nothing is stored or requested. */
export function CompareStrip({ before, after }: { before: ScanReport; after: ScanReport }) {
  const { changes, same, points, solved, unverified, added } = compareReports(before, after);
  const titles = new Map([...findings(before), ...findings(after)].map(item => [item.code, item.title]));
  const time = (r: ScanReport) => new Date(r.meta.timestamp * 1000).toLocaleTimeString();
  return (
    <section aria-labelledby="compare-heading" className="space-y-4 rounded-2xl border border-sky-500/30 bg-sky-500/5 p-4 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="compare-heading" className="text-lg font-semibold text-zinc-50">
          {changes.length > 0
            ? `${changes.length} ${changes.length === 1 ? 'value' : 'values'} changed since your last scan`
            : solved.length + unverified.length + added.length > 0
              ? 'Your findings changed since your last scan'
              : 'No compared value changed since your last scan'}
        </h3>
        <p className="text-sm text-zinc-300">
          {time(before)} → {time(after)} · Score {before.score.total} → {after.score.total}{points !== 0 && ` (${points > 0 ? '+' : ''}${points})`}
        </p>
      </div>
      {solved.length + unverified.length + added.length > 0 && (
        <ul className="space-y-1 text-sm">
          {solved.map(code => <li key={code} className="text-emerald-200"><span className="font-semibold">Gone:</span> {titles.get(code)}</li>)}
          {unverified.map(code => <li key={code} className="text-amber-200"><span className="font-semibold">Not measured this time:</span> {titles.get(code)}. It may still be there.</li>)}
          {added.map(code => <li key={code} className="text-amber-200"><span className="font-semibold">New:</span> {titles.get(code)}</li>)}
        </ul>
      )}
      {changes.length > 0 && (
        <dl className="divide-y divide-zinc-800 text-sm">
          {changes.map(({ label, before: from, after: to }) => (
            <div key={label} className="grid gap-x-4 gap-y-1 py-2.5 sm:grid-cols-[9rem_1fr]">
              <dt className="text-zinc-400">{label}</dt>
              <dd className="flex min-w-0 flex-wrap items-center gap-x-2 font-mono text-zinc-100 [overflow-wrap:anywhere]">
                <span className="text-zinc-400"><span className="sr-only">Before </span>{from}</span>
                <ArrowRight size={14} aria-hidden className="shrink-0 text-zinc-500" />
                <span><span className="sr-only">Now </span>{to}</span>
              </dd>
            </div>
          ))}
        </dl>
      )}
      <p className="text-sm text-zinc-400">{same} other {same === 1 ? 'value is' : 'values are'} the same. The earlier result stays in this tab until you reload.</p>
    </section>
  );
}
