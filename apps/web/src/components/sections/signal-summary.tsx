'use client';

import Link from 'next/link';
import { ChatWidget } from '@/components/chat/chat-widget';
import { useEffect, useId, useImperativeHandle, useRef, useState, type KeyboardEvent, type Ref } from 'react';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { groups } from './diagnostic-group';
import type { SignalRow } from '@/lib/signal-rows';

const presentation = {
  attention: { label: 'Review', color: 'text-amber-300', dot: 'bg-amber-300' },
  match: { label: 'Matched', color: 'text-[#5de4bf]', dot: 'bg-[#5de4bf]' },
  observed: { label: 'Read', color: 'text-sky-300', dot: 'bg-sky-300' },
  unknown: { label: 'Unverified', color: 'text-slate-400', dot: 'border border-slate-400' }
};

export type SignalFilter = 'all' | SignalRow['status'];
export type SignalControls = { show: (filter: SignalFilter) => void };
const filters: SignalFilter[] = ['all', 'attention', 'match', 'observed', 'unknown'];

function revealReading(detail: HTMLDetailsElement | undefined) {
  if (!detail) return;
  detail.open = true;
  detail.querySelector('summary')?.focus({ preventScroll: true });
  detail.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function moveAcross(event: KeyboardEvent<HTMLDivElement>) {
  if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  const buttons = Array.from(event.currentTarget.querySelectorAll('button'));
  const index = buttons.findIndex(node => node === event.target);
  if (index < 0) return;
  event.preventDefault();
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
    : (index + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
  buttons[next].focus();
}

function jumpToGroup(id: string) {
  const card = document.getElementById(id);
  card?.focus({ preventScroll: true });
  card?.scrollIntoView({ block: 'start' });
}

export function SignalSummary({ rows, isDemo, ref }: {
  rows: SignalRow[]; isDemo: boolean; ref: Ref<SignalControls>;
}) {
  const [filter, select] = useState<SignalFilter>('all');
  const readingId = useId();
  const [stops, setStops] = useState<Record<string, number>>({});
  const detailsByKey = useRef(new Map<string, HTMLDetailsElement>());
  const pendingReading = useRef<string | null>(null);
  const root = useRef<HTMLElement>(null);
  useImperativeHandle(ref, () => ({
    show(key) {
      pendingReading.current = null;
      select(key);
      const section = root.current;
      section?.querySelector<HTMLButtonElement>(`[data-filter="${key}"]`)?.focus({ preventScroll: true });
      section?.scrollIntoView({ block: 'start' });
    }
  }), []);
  const visible = rows.filter(row => filter === 'all' || row.status === filter);

  useEffect(() => {
    const key = pendingReading.current;
    if (filter === 'all' && key !== null) {
      pendingReading.current = null;
      revealReading(detailsByKey.current.get(key));
    }
  }, [filter]);

  function openReading(row: SignalRow) {
    if (filter === 'all' || filter === row.status) {
      revealReading(detailsByKey.current.get(row.key));
    } else {
      // The segment represents a real reading even when the list is filtered.
      pendingReading.current = row.key;
      select('all');
    }
  }

  return (
    <section ref={root} aria-labelledby="signals-title" id="signals" className={isDemo ? "scroll-mt-32 space-y-3 lg:scroll-mt-20" : "scroll-mt-20 space-y-3 lg:scroll-mt-5"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-x-3 sm:justify-start">
            <h2 id="signals-title" className="text-lg font-semibold tracking-tight">Signal summary</h2>
            <ChatWidget />
          </div>
          <p className="mt-1 text-xs leading-5 text-slate-400">Coverage counts available readings. Select a segment to see the evidence.</p>
        </div>
        <div role="group" aria-label="Filter signals" onKeyDown={moveAcross} className="flex w-full justify-between gap-0.5 rounded-xl border border-white/[.07] bg-white/[.02] p-1 sm:w-auto">
          {filters.map(key => {
            const count = key === 'all' ? rows.length : rows.filter(row => row.status === key).length;
            return (
              <button key={key} data-filter={key} type="button" aria-pressed={key === filter} onClick={() => {
                pendingReading.current = null;
                select(key);
              }}
                className={`inline-flex min-h-11 flex-auto flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 text-[11px] font-medium min-[360px]:text-xs sm:min-h-10 sm:flex-row sm:gap-1.5 sm:px-2.5 focus-visible:ring-2 focus-visible:ring-emerald-300 ${key === filter ? 'bg-[#1b3033] text-emerald-100 ring-1 ring-inset ring-emerald-300/40' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}>
                {key === 'all' ? 'All' : presentation[key].label}
                <span className={`text-[13px] tabular-nums ${key === 'all' ? 'text-slate-200' : presentation[key].color}`}>{count}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div role="group" aria-label="Jump to signal group" className="flex justify-between gap-1 min-[1160px]:hidden">
        {groups.map(({ name, icon: Icon, tile }) => (
          <button key={name} type="button" onClick={() => jumpToGroup(readingId + name)}
            aria-controls={readingId + name}
            className={`inline-flex min-h-11 flex-auto items-center justify-center gap-1.5 rounded-xl border px-1 text-xs font-medium ${tile}`}>
            <Icon aria-hidden size={15} className="hidden min-[360px]:inline" />{name}
          </button>
        ))}
      </div>
      <p id={readingId + '-keys'} className="sr-only">Use the left and right arrows to choose a reading. Press Enter to open it.</p>
      <p className="sr-only" role="status">Showing {visible.length} of {rows.length} signals.</p>
      {!visible.length && <p className="rounded-xl border border-slate-700 p-4 text-sm text-slate-300">No signals in this category. Select All to see every reading.</p>}
      <div className="grid items-start gap-4 min-[1160px]:grid-cols-3">
        {groups.map(({ name, icon: GroupIcon, tile, panel, edge, shade }) => {
          const readings = rows.filter(row => row.group === name);
          if (!readings.length) return null;
          const available = readings.filter(row => row.status !== 'unknown').length;
          const coverage = Math.round(available / readings.length * 100);
          const items = readings.map((row, index) => ({ row, index })).filter(({ row }) => filter === 'all' || row.status === filter);
          return (
            <section key={name} id={readingId + name} tabIndex={-1} aria-label={name + ' signals'}
              className={`relative min-w-0 scroll-mt-32 overflow-hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-300 lg:scroll-mt-20 rounded-[18px] border bg-gradient-to-b ${panel}`}>
              <div aria-hidden className={`pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent ${edge} to-transparent`} />
              <div className="border-b border-white/[.07] px-3 pt-4 sm:px-4">
                <div className="flex items-center gap-2.5">
                  <span className={`flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[13px] border shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] ${tile}`}>
                    <GroupIcon aria-hidden size={20} strokeWidth={1.65} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[15px] font-semibold tracking-tight text-slate-100">{name}</h3>
                    <p className="mt-0.5 text-xs tabular-nums text-slate-400">{available}/{readings.length} available</p>
                  </div>
                  <div className="flex shrink-0 flex-col-reverse text-right">
                    <p className="mt-1 text-[10px] font-medium uppercase tracking-[.14em] text-slate-400">Coverage</p>
                    <p className="text-[30px] font-semibold leading-none tracking-[-.045em] tabular-nums text-slate-100">{coverage}%</p>
                  </div>
                </div>
                <div role="group" aria-describedby={readingId + '-keys'} onKeyDown={moveAcross} aria-label={name + ' reading segments'} className="mt-1 flex gap-1">
                  {readings.map((row, index) => {
                    const { label } = presentation[row.status];
                    const shown = filter === 'all' || row.status === filter;
                    const description = `Open reading: ${row.label} · ${label}${shown ? '' : ' (clears filter)'}`;
                    return (
                      <button key={row.key} type="button" aria-label={description} title={description}
                        tabIndex={(stops[name] ?? 0) === index ? 0 : -1}
                        onFocus={() => setStops(previous => ({ ...previous, [name]: index }))}
                        aria-controls={shown ? `${readingId}-${row.key}` : undefined}
                        onClick={() => openReading(row)}
                        className="group/segment flex min-h-11 min-w-0 flex-1 items-center rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-slate-200">
                        <span aria-hidden className={`relative h-3.5 w-full rounded-full ${shade} ${row.status === 'unknown' ? 'opacity-20' : ''} ${row.status === 'attention' ? "after:absolute after:left-1/2 after:top-1/2 after:size-1 after:-translate-x-1/2 after:-translate-y-1/2 after:rounded-full after:bg-black" : ''} group-hover/segment:brightness-125 group-focus-visible/segment:brightness-125`} />
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="divide-y divide-white/[.06] min-[1160px]:max-h-[19rem] min-[1160px]:overflow-y-auto min-[1160px]:overscroll-contain min-[1160px]:[scrollbar-width:thin] min-[1160px]:[scrollbar-color:#334155_transparent]">
                {!items.length && <p className="px-4 py-5 text-xs leading-5 text-slate-400">No readings match this filter.</p>}
                {items.map(({ row, index }) => {
                  const { color, label, dot } = presentation[row.status];
                  const href = row.href && !isDemo ? row.href : null;
                  return (
                    <details key={row.key} id={`${readingId}-${row.key}`} ref={detail => {
                      if (detail) detailsByKey.current.set(row.key, detail);
                      else detailsByKey.current.delete(row.key);
                    }} className="group scroll-mt-32 lg:scroll-mt-20">
                      <summary className="flex min-h-[50px] cursor-pointer list-none items-center gap-2 px-3 py-2 text-xs hover:bg-white/[.035] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-300 group-open:bg-white/[.035] [&::-webkit-details-marker]:hidden">
                        <span aria-hidden className="shrink-0 font-mono text-[11px] tabular-nums text-slate-400">{String(index + 1).padStart(2, '0')}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13px] font-medium leading-4 text-slate-100 [overflow-wrap:anywhere]">{row.label}</span>
                          <span className={`mt-1 flex items-center gap-1.5 text-[11px] leading-3 ${color}`}>
                            <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />{label}
                          </span>
                        </span>
                        <span className="min-w-0 max-w-[42%] truncate text-right font-mono text-xs tabular-nums text-slate-200">{row.value}</span>
                        <ChevronDown size={13} className="shrink-0 text-slate-400 group-open:rotate-180" aria-hidden />
                      </summary>
                      <div className="space-y-1 bg-black/[.12] px-4 pb-3 pt-2 text-xs leading-5 text-slate-300">
                        <p className="font-mono text-slate-100 [overflow-wrap:anywhere]">{row.value}</p>
                        <p className="[overflow-wrap:anywhere]">{row.detail}</p>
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
