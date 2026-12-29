'use client';

import Link from 'next/link';
import { Activity, ArrowRight, ChevronDown, Minus, TrendingDown, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import { useScanSession } from '@/lib/use-live-report';

export function ScanTrend({ onNavigate }: { onNavigate: () => void }) {
  const { data } = useScanSession();
  const [collapsed, setCollapsed] = useState(false);
  const scans = data ? [...data.history].reverse().concat(data.report) : [];
  const latest = scans.at(-1)?.score.total;
  const prior = scans.at(-2)?.score.total;
  const change = latest !== undefined && prior !== undefined ? latest - prior : null;
  const Trend = change === null || change === 0 ? Minus : change > 0 ? TrendingUp : TrendingDown;

  return (
    <section aria-label="Scan trend" className="scan-trend mx-3 mb-3 mt-2 shrink-0 rounded-[16px] border border-violet-300/15 bg-[linear-gradient(145deg,#161322,#0b0e18_85%)] px-3.5 shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]">
      <button type="button" aria-expanded={!collapsed} aria-controls="trend-chart" onClick={() => setCollapsed(!collapsed)}
        className="flex min-h-11 w-full items-center gap-2.5 rounded-lg text-left text-[13px] font-semibold text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
        <Activity size={16} className="text-violet-300" aria-hidden />
        Scan trend
        <ChevronDown aria-hidden size={15} className={`ml-auto text-slate-400 ${collapsed ? '-rotate-90' : ''}`} />
      </button>
      <div hidden={collapsed} id="trend-chart" className="pb-3">
        {latest === undefined ? (
          <Link href="/#dashboard" aria-label="Go to scan controls" prefetch={false} onClick={onNavigate}
            className="flex min-h-11 items-center justify-between gap-2 rounded-lg text-xs text-violet-200 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
            <span>Run a scan to see your trend.<span className="block font-medium text-violet-300">Go to scan controls</span></span>
            <ArrowRight aria-hidden size={15} className="shrink-0" />
          </Link>
        ) : (
          <>
            <p className="text-[11px] font-medium uppercase tracking-[.1em] text-[#a89bc9]">This tab · Last 5 scans</p>
            <div className="mt-2 flex min-h-8 items-baseline justify-between gap-2">
              <strong className="text-2xl font-semibold leading-tight tabular-nums text-cyan-300">{latest}<span className="text-xs font-normal text-slate-400"> / 100</span></strong>
              {change !== null && <span className={`flex items-center gap-1 text-xs tabular-nums ${change > 0 ? 'text-emerald-300' : change < 0 ? 'text-rose-300' : 'text-slate-400'}`}>
                <Trend size={13} aria-hidden />{change > 0 ? '+' : ''}{change} pts
              </span>}
            </div>
          </>
        )}
        <ol role="list" className="mt-1 flex gap-2" aria-label="Trust scores, oldest first">
          {Array.from({ length: 5 }, (_, i) => {
            const scan = scans[i];
            if (!scans.length) return <li key={i} aria-hidden="true" className="h-1 flex-1 rounded-full bg-violet-300/15" />;
            const current = i === scans.length - 1;
            const time = scan && new Date(scan.meta.timestamp * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            return (
              <li key={i} aria-label={scan ? `${time}, score ${scan.score.total} out of 100` : undefined} aria-hidden={!scan} title={scan ? `${time} · ${scan.score.total}/100` : undefined}
                className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                <div className="relative h-12 w-full overflow-hidden rounded-t-md border-b border-violet-300/25 bg-violet-300/[0.055]">
                  {scan && <div className={`absolute inset-x-0 bottom-0 rounded-t-md ${current ? 'bg-gradient-to-t from-violet-600 via-indigo-400 to-cyan-300' : 'bg-gradient-to-t from-violet-900 to-violet-400'}`}
                    style={{ height: scan.score.total + '%' }} />}
                </div>
                <span className="font-mono text-xs tabular-nums text-slate-400">{scan ? scan.score.total : '–'}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
