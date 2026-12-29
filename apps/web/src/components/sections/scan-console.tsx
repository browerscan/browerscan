'use client';

import { useEffect, useState } from 'react';
import { Activity } from 'lucide-react';
import type { ScanStage } from '@/lib/fingerprint';

const messages = {
  idle: 'Not checked',
  scanning: 'Checking this browser',
  complete: 'Result in this tab',
  stopped: 'Scan stopped',
  error: 'Scan interrupted. No report was saved.',
  offline: 'Offline · Scan unavailable'
};

const stages: Record<ScanStage, string> = {
  prepare: 'Preparing scan',
  collect: 'Reading browser and WebRTC signals',
  analyze: 'Checking IP and preparing results'
};

export type ScanConsoleState = keyof typeof messages;

function Elapsed() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const timer = setInterval(() => setSeconds(Math.floor((performance.now() - start) / 1000)), 1000);
    return () => clearInterval(timer);
  }, []);
  return <span aria-hidden="true" className="shrink-0 tabular-nums text-zinc-400">{seconds}s</span>;
}

export function ScanConsole({ state, stage }: { state: ScanConsoleState; stage?: ScanStage | null }) {
  const tone = state === 'error' || state === 'offline' ? 'text-amber-300'
    : state === 'stopped' || state === 'idle' ? 'text-zinc-300' : 'text-emerald-300';
  return (
    <div role="region" aria-label="Scan console" aria-live="polite"
      className="flex flex-wrap items-center justify-end gap-x-1.5 gap-y-1 text-xs font-medium sm:gap-2 sm:text-[13px]">
      <Activity size={16} className={tone} aria-hidden />
      <span className="hidden shrink-0 text-slate-400 sm:inline">Full scan</span>
      <span className={`text-right ${tone}`}>{state === 'scanning' ? stages[stage ?? 'prepare'] : messages[state]}</span>
      {state === 'scanning' && <Elapsed />}
    </div>
  );
}
