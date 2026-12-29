'use client';

import { useEffect, useState } from 'react';
import { Terminal } from 'lucide-react';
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
    : state === 'stopped' ? 'text-zinc-300' : 'text-emerald-300';
  return (
    <div role="region" aria-label="Scan console" aria-live="polite"
      className="flex min-h-9 items-center gap-2 rounded-lg border border-emerald-500/20 bg-black/50 px-3 py-2 font-mono text-xs sm:text-sm">
      <Terminal size={16} className={tone} aria-hidden />
      <span className="shrink-0 whitespace-nowrap text-zinc-400">Full scan</span>
      <span className={`ml-auto text-right ${tone}`}>{state === 'scanning' ? stages[stage ?? 'prepare'] : messages[state]}</span>
      {state === 'scanning' && <Elapsed />}
    </div>
  );
}
