'use client';

import { useEffect, useRef, useState } from 'react';
import { AudioLines, Box, Check, Copy, Fingerprint, Palette, Play, RotateCw, Type } from 'lucide-react';
import type { ScanReport } from '@browserscan/types';
import { getAudioFingerprint } from '@/lib/fingerprint/audio';
import { getCanvasFingerprint } from '@/lib/fingerprint/canvas';
import { getFontsFingerprint } from '@/lib/fingerprint/fonts';
import { getWebGLFingerprint } from '@/lib/fingerprint/webgl';
import { present } from '@/lib/present';
import { cn } from '@/lib/utils';
import { groups, GroupHeading, groupAction, groupBox, groupRows } from './diagnostic-group';

type Props = {
  report?: ScanReport;
  isDemo: boolean;
  busy: boolean;
  audioHash?: string;
};

const tests = [
  { id: 'canvas', Icon: Palette, label: 'Canvas', title: 'Canvas hash', read: getCanvasFingerprint },
  { id: 'webgl', Icon: Box, label: 'WebGL', title: 'WebGL renderer', read: async () => (await getWebGLFingerprint()).renderer },
  { id: 'audio', Icon: AudioLines, label: 'Audio', title: 'Audio hash', read: getAudioFingerprint },
  { id: 'fonts', Icon: Type, label: 'Fonts', title: 'Font hash', read: getFontsFingerprint }
] as const;
type Test = typeof tests[number];
type Readings = Partial<Record<Test['id'], string | null>>;

const action = 'inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-[#5de4bf] hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#5de4bf] aria-disabled:opacity-50';

function CopyValue({ value }: { value: string }) {
  const [feedback, setFeedback] = useState<'copied' | 'manual'>();
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setFeedback('copied');
    } catch {
      setFeedback('manual');
    }
  }
  return (
    <>
      <button type="button" onClick={copy} className={action}>
        {feedback === 'copied' ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
        <span aria-live="polite">{feedback === 'copied' ? 'Copied' : 'Copy value'}</span>
      </button>
      {feedback === 'manual' && <span role="status" className="text-xs text-slate-300">Select the value to copy it manually.</span>}
    </>
  );
}

export function FingerprintStrip({ report, isDemo, busy, audioHash }: Props) {
  const [local, setLocal] = useState<Readings>({});
  const [selected, setSelected] = useState<Test | null>(null);
  const [running, setRunning] = useState<Test['id'] | null>(null);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  const snapshot = isDemo || !!report;
  const readings: Readings = snapshot ? {
    canvas: present(report?.fingerprint.hardware.canvas_hash),
    webgl: present(report?.fingerprint.hardware.webgl_renderer),
    audio: present(isDemo ? undefined : audioHash),
    fonts: present(report?.fingerprint.software.fonts_hash)
  } : local;
  const value = selected && readings[selected.id];

  async function measure(test: Test) {
    if (snapshot || busy || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setRunning(test.id);
    try {
      const reading = present(await test.read(controller.signal));
      if (!controller.signal.aborted) setLocal(prev => ({ ...prev, [test.id]: reading }));
    } catch {
      if (!controller.signal.aborted) setLocal(prev => ({ ...prev, [test.id]: null }));
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setRunning(null);
    }
  }

  function select(test: Test) {
    if (!snapshot && (busy || pending.current)) return;
    setSelected(selected === test ? null : test);
    if (readings[test.id] === undefined) void measure(test);
  }

  return (
    <section id="fingerprints" aria-label="Fingerprint tests"
      className={cn('scroll-mt-32', snapshot ? 'overflow-hidden rounded-xl border border-[#1d2230] bg-[#0d111b]' : [groupBox, groups[1].panel])}>
      <div className={snapshot ? 'grid md:grid-cols-[11.5rem_minmax(0,1fr)]' : undefined}>
        {snapshot ? (
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-4 py-3 md:block">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Fingerprint aria-hidden size={17} className="text-amber-300" /> Fingerprint tests
            </h2>
            <p className="text-xs text-slate-400 md:mt-1">{isDemo ? 'Demo readings only' : 'From this scan'}</p>
          </div>
        ) : <GroupHeading group={groups[1]} label="Fingerprint tests" caption="Run locally on click" />}
        <div className={snapshot
          ? 'grid min-w-0 grid-cols-2 gap-px border-t border-[#1d2230] bg-[#1d2230] sm:grid-cols-4 md:border-l md:border-t-0'
          : groupRows}>
          {tests.map(test => {
            const reading = readings[test.id];
            const expanded = selected === test;
            return (
              <button key={test.id} id={test.id} type="button" aria-label={test.label}
                aria-expanded={expanded} aria-controls={expanded ? 'fingerprint-reading' : undefined}
                aria-disabled={!snapshot && (busy || !!running)} onClick={() => select(test)}
                className={cn(
                  snapshot ? 'flex min-h-12 min-w-0 scroll-mt-32 flex-wrap items-center justify-center gap-x-2 gap-y-1 bg-[#0d111b] px-2 py-2 text-[13px] font-medium text-slate-200 transition-colors hover:bg-[#1b2434] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#5de4bf] aria-disabled:opacity-60 target:ring-1 target:ring-inset target:ring-violet-300'
                    : [groupAction, 'scroll-mt-24 aria-disabled:opacity-60 target:ring-1 target:ring-inset target:ring-amber-300'],
                  expanded && 'bg-amber-400/10 text-amber-200'
                )}>
                {!snapshot && <test.Icon size={15} className="shrink-0 text-amber-300/80" aria-hidden />}
                {test.label}
                {!snapshot ? (
                  <span aria-hidden className="ml-auto shrink-0">
                    {running === test.id ? <RotateCw size={14} className="motion-safe:animate-spin" />
                      : reading === undefined ? <Play size={13} className="text-amber-300" />
                      : reading ? <Check size={15} className="text-emerald-300" />
                      : <RotateCw size={14} className="text-slate-400" />}
                  </span>
                ) : reading ? <span className="max-w-full truncate font-mono text-xs text-[#5de4bf]">{reading}</span>
                  : <span className="text-xs text-slate-400">Not measured</span>}
              </button>
            );
          })}
        </div>
      </div>
      {selected && (
        <div id="fingerprint-reading" className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-[#1d2230] px-4 py-2">
          <div className="min-w-0 flex-[1_1_16rem] py-1" role="status">
            <p className="text-xs text-slate-400">{selected.title}</p>
            {running === selected.id ? <p className="text-sm text-slate-300">Reading locally…</p>
              : value ? <p data-private="fingerprint" className="mt-1 select-all font-mono text-sm text-slate-100 [overflow-wrap:anywhere]">{value}</p>
              : <p className="mt-1 text-sm text-slate-300">{snapshot
                ? 'This reading was not recorded.'
                : 'This browser did not return a value. The feature may be blocked or unavailable.'}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {value && !running && <CopyValue key={selected.id} value={value} />}
            {!snapshot && <button type="button" className={action} aria-disabled={busy || !!running} onClick={() => void measure(selected)}>
              <RotateCw size={14} aria-hidden /> Run again
            </button>}
          </div>
        </div>
      )}
    </section>
  );
}
