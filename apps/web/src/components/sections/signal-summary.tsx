'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowUpRight, CheckCircle2, ChevronDown, CircleAlert, CircleDashed, Eye, Fingerprint, Globe2, Monitor } from 'lucide-react';
import type { SignalRow } from '@/lib/signal-rows';

const presentation = {
  attention: { label: 'Review', icon: CircleAlert, color: 'text-amber-300' },
  match: { label: 'Matched', icon: CheckCircle2, color: 'text-[#5de4bf]' },
  observed: { label: 'Read', icon: Eye, color: 'text-sky-300' },
  unknown: { label: 'Unverified', icon: CircleDashed, color: 'text-slate-400' }
};
const groups = [
  { name: 'Network', icon: Globe2, tone: 'text-sky-300' },
  { name: 'Browser', icon: Monitor, tone: 'text-[#5de4bf]' },
  { name: 'Fingerprint', icon: Fingerprint, tone: 'text-violet-300' }
] as const;

type Filter = 'all' | SignalRow['status'];
const filters: Filter[] = ['all', 'attention', 'match', 'observed', 'unknown'];

export function SignalSummary({ rows, isDemo }: { rows: SignalRow[]; isDemo: boolean }) {
  const [filter, select] = useState<Filter>('all');
  const visible = rows.filter(row => filter === 'all' || row.status === filter);
  return (
    <section aria-labelledby="signals-title" id="signals" className={isDemo ? "scroll-mt-32 space-y-3 lg:scroll-mt-20" : "scroll-mt-20 space-y-3 lg:scroll-mt-5"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="signals-title" className="text-lg font-semibold tracking-tight">Signal summary</h2>
        <div role="group" aria-label="Filter signals" className="flex flex-wrap gap-1">
          {filters.map(key => {
            const count = key === 'all' ? rows.length : rows.filter(row => row.status === key).length;
            return (
              <button key={key} type="button" aria-pressed={key === filter} onClick={() => select(key)}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium focus-visible:ring-2 focus-visible:ring-emerald-300 ${key === filter ? 'bg-[#243447] text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}>
                {key === 'all' ? 'All' : presentation[key].label}
                <span className={key === 'all' ? 'text-slate-200' : presentation[key].color}>{count}</span>
              </button>
            );
          })}
        </div>
      </div>
      <p className="sr-only" role="status">Showing {visible.length} of {rows.length} signals.</p>
      {!visible.length && <p className="rounded-xl border border-slate-700 p-4 text-sm text-slate-300">No signals in this category. Select All to see every reading.</p>}
      <div className="grid items-start gap-3 min-[1250px]:grid-cols-3">
        {groups.map(({ name, icon: GroupIcon, tone }) => {
          const items = visible.filter(row => row.group === name);
          if (!items.length) return null;
          return (
            <section key={name} aria-label={name + ' signals'} className="min-w-0 rounded-xl border border-[#252e3b] bg-[#101620]">
              <h3 className="flex items-center gap-2 border-b border-[#252e3b] px-4 py-3 text-sm font-semibold">
                <GroupIcon aria-hidden size={16} className={tone} />{name}
                <span className="ml-auto text-xs font-medium tabular-nums text-slate-400">{items.length}</span>
              </h3>
              <div className="divide-y divide-[#202a39]">
                {items.map(row => {
                  const { color, label, icon: Icon } = presentation[row.status];
                  const href = row.href && !isDemo ? row.href : null;
                  return (
                    <details key={row.key} className="group">
                      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-3 py-2 text-xs text-slate-200 hover:bg-white/[.035] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-300 [&::-webkit-details-marker]:hidden">
                        <Icon size={15} className={`shrink-0 ${color}`} aria-hidden />
                        <span className="min-w-0 flex-1 font-medium">{row.label}<span className="sr-only"> · {label}</span></span>
                        <span className={`max-w-[48%] truncate text-right ${color}`}>{row.value}</span>
                        <ChevronDown size={13} className="shrink-0 text-slate-400 group-open:rotate-180" aria-hidden />
                      </summary>
                      <div className="space-y-1 px-4 pb-3 text-xs leading-5 text-slate-300">
                        <p className="font-mono text-slate-100 [overflow-wrap:anywhere]">{row.value}</p>
                        <p>{row.detail}</p>
                        {href && <Link href={href} prefetch={false} className="inline-flex min-h-9 items-center gap-1 text-emerald-300 hover:underline">
                          {href.startsWith('/tools') ? 'Run separate test' : 'Open details'}<ArrowUpRight size={13} aria-hidden />
                        </Link>}
                      </div>
                    </details>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </section>
  );
}
