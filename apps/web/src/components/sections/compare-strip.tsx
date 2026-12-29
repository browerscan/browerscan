'use client';

import { useState } from 'react';
import type { ScanReport } from '@browserscan/types';
import { compareReports } from '@/lib/report-compare';
import { findings } from '@/lib/findings';

type Props = { before: ScanReport; after: ScanReport; pinned?: boolean };

/** Compare the tab's readings locally. No report fetch or storage is needed. */
export function CompareStrip({ before, after, pinned = false }: Props) {
  const [changesOnly, setChangesOnly] = useState(true);
  const { rows, changes, same, unavailable, points, solved, unverified, added } = compareReports(before, after);
  const visible = changesOnly ? rows.slice(0, changes.length) : rows;
  const titles = new Map([...findings(before), ...findings(after)].map(item => [item.code, item.title]));
  const time = (r: ScanReport) => new Date(r.meta.timestamp * 1000).toLocaleTimeString();
  const baseline = pinned ? 'your selected baseline' : 'your last scan';
  const beforeLabel = pinned ? 'Baseline' : 'Previous';
  const hasFindings = solved.length + unverified.length + added.length > 0;
  const measuredChanges = rows.length - same - unavailable;

  return (
    <section aria-labelledby="compare-heading" className="min-w-0 space-y-3 rounded-2xl border border-sky-500/30 bg-sky-500/5 p-4 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="compare-heading" className="text-lg font-semibold text-zinc-50">
          {changes.length > 0
            ? `${changes.length} ${changes.length === 1 ? 'value' : 'values'} changed since ${baseline}`
            : hasFindings
              ? `Your findings changed since ${baseline}`
              : `No compared value changed since ${baseline}`}
        </h3>
        <p className="text-sm text-zinc-300">
          {time(before)} → {time(after)} · Score {before.score.total} → {after.score.total}{points !== 0 && ` (${points > 0 ? '+' : ''}${points})`}
        </p>
      </div>
      {hasFindings && (
        <ul className="space-y-1 text-sm">
          {solved.map(code => <li key={code} className="text-emerald-200"><span className="font-semibold">Gone:</span> {titles.get(code)}</li>)}
          {unverified.map(code => <li key={code} className="text-amber-200"><span className="font-semibold">Not measured this time:</span> {titles.get(code)}. It may still be there.</li>)}
          {added.map(code => <li key={code} className="text-amber-200"><span className="font-semibold">New:</span> {titles.get(code)}</li>)}
        </ul>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-4 text-sm">
        <p className="text-zinc-300">{measuredChanges} measured {measuredChanges === 1 ? 'change' : 'changes'} · {same} same · {unavailable} not comparable</p>
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-zinc-100">
          <input type="checkbox" checked={changesOnly} onChange={event => setChangesOnly(event.target.checked)} className="h-4 w-4 accent-emerald-400" />
          Changes only
        </label>
      </div>
      {changes.length > measuredChanges && (
        <p className="text-xs text-zinc-300">The list includes readings that appeared or went missing. Only values measured in both scans can be compared.</p>
      )}
      {visible.length > 0 && (
        <table role="table" className="block w-full table-fixed text-left text-sm sm:table">
          <caption className="sr-only">Browser scan comparison</caption>
          <thead role="rowgroup" className="sr-only text-zinc-400 sm:not-sr-only">
            <tr role="row">
              <th scope="col" className="py-2 pr-3 font-medium">Field</th>
              <th scope="col" className="py-2 pr-3 font-medium">{beforeLabel}</th>
              <th scope="col" className="py-2 pr-3 font-medium">Now</th>
              <th scope="col" className="py-2 font-medium">Result</th>
            </tr>
          </thead>
          <tbody role="rowgroup" className="block divide-y divide-zinc-800 sm:table-row-group">
            {visible.map(row => (
              <tr key={row.label} role="row" className="grid grid-cols-[minmax(0,1fr)_auto] gap-y-2 py-3 align-top sm:table-row">
                <th role="rowheader" scope="row" className="pr-3 font-medium text-zinc-100 sm:py-3">{row.label}</th>
                {(['before', 'after'] as const).map(side => (
                  <td key={side} role="cell" className="col-span-2 grid min-w-0 grid-cols-[4.5rem_minmax(0,1fr)] sm:table-cell sm:py-3 sm:pr-3">
                    <span aria-hidden="true" className="text-zinc-400 sm:hidden">{side === 'before' ? beforeLabel : 'Now'}</span>
                    <span className="font-mono text-zinc-200 [overflow-wrap:anywhere]">{row[side]}</span>
                  </td>
                ))}
                <td role="cell" className="col-start-2 row-start-1 text-right sm:py-3 sm:text-left">
                  <span className={row.result === 'Changed' ? 'font-semibold text-amber-200' : 'text-zinc-400'}>{row.result}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="text-xs leading-relaxed text-zinc-400">VPN, proxy and Tor labels come from IP providers. A label alone cannot confirm how your traffic was routed.</p>
    </section>
  );
}
