'use client';

import { useState } from 'react';
import type { ScanReport } from '@browserscan/types';
import { RecentChecks } from './recent-checks';
import { BookOpen, Fingerprint, FileText } from 'lucide-react';
import {
  ActionPanel,
  CompareStrip,
  ConnectionReadings,
  DeviceReadings,
  FindingsPanel,
  HealthRing,
  IdentityPanel,
  ScanNotice
} from '@/components/sections';
import { ChatWidget } from '@/components/chat/chat-widget';
import { ConnectionSummary } from './connection-summary';
import { PublicIp } from './public-ip';
import { demoNotice } from '@/lib/scan-guide';
import { publicAddress } from '@/lib/connection';
import { useConnection } from '@/lib/use-connection';
import { sampleReport } from '@/lib/sample-report';
import { otherChecks } from '@/lib/findings';
import { useScanSession, useScanTrigger } from '@/lib/use-live-report';

const modes = [
  ['current', 'Current check'], ['vpn', 'VPN before/after'], ['settings', 'Settings change']
] as const;
type Mode = typeof modes[number][0];

function focusResults() {
  const heading = document.getElementById('scan-result');
  heading?.focus({ preventScroll: true });
  heading?.scrollIntoView({ block: 'start' });
}

export function ScanDashboard() {
  const connection = useConnection();
  const { state, value } = connection.reading;
  const [isDemo, setDemo] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [mode, setMode] = useState<Mode>('current');
  const [baseline, setBaseline] = useState<ScanReport | null>(null);
  const [cleared, setCleared] = useState(false);
  const scan = useScanTrigger();
  const { data: session } = useScanSession();
  const { report: current, previous, run } = session ?? {};
  const report = isDemo ? sampleReport : current;
  const before = baseline ?? (mode === 'current' ? previous : undefined);
  const guided = mode !== 'current';
  const change = mode === 'vpn' ? 'switch your VPN' : 'change one browser setting';
  const isScanning = scan.isPending;
  const online = state !== 'idle' && state !== 'offline';
  const saved = current && publicAddress(current.identity.ip);
  const changed = saved && value && saved !== publicAddress(value.ip);
  const consoleState = state === 'offline' ? 'offline' : isScanning ? 'scanning'
    : scan.scanStopped ? 'stopped' : scan.isError ? 'error' : current ? 'complete' : 'idle';

  function rescan() {
    if (!navigator.onLine || isScanning) return;
    setDemo(false);
    setCleared(false);
    scan.mutate(undefined, {
      onSuccess: () => {
        if (guided && current && !baseline) setBaseline(current);
        requestAnimationFrame(focusResults);
      }
    });
  }

  function clear() {
    setBaseline(null);
    scan.clearScans();
    setCleared(true);
    document.getElementById('main-content')?.focus();
  }

  function switchDemo(show: boolean) {
    setDemo(show);
    document.getElementById('main-content')?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  return (
    <>
      {!isDemo && <PublicIp {...connection} hidden={hidden} toggle={() => setHidden(!hidden)} hasReport={!!current} />}
      {state === 'offline' && (
        <p role="status" className="rounded-xl border border-amber-400/40 bg-amber-400/5 p-4 text-amber-100">
          You are offline. Live scans need a connection. {report ? 'You can still read this result.' : 'You can still explore the demo and guide.'}
        </p>
      )}
      {!isDemo && (
        <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#101013]">
          <ConnectionSummary connection={value} state={consoleState} stage={scan.scanStage} report={hidden ? undefined : current} />
          {!current && (
            <div className="grid items-center gap-2 border-t border-zinc-800 bg-zinc-900/60 px-4 py-3 sm:px-6 sm:py-5 lg:grid-cols-[1fr_auto] lg:gap-8">
              <ScanNotice />
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                  <button type="button" disabled={!online && !isScanning} onClick={isScanning ? scan.stopScan : rescan}
                    className="inline-flex min-h-11 grow items-center justify-center gap-2 rounded-lg bg-emerald-400 px-2 text-sm font-semibold text-zinc-950 hover:bg-emerald-300 disabled:opacity-60 sm:px-4">
                    <Fingerprint size={17} aria-hidden className="hidden min-[370px]:block" />
                    {isScanning ? 'Stop scan' : guided ? 'Scan baseline' : 'Start live scan'}
                  </button>
                  <button type="button" disabled={state === 'idle' || isScanning} onClick={() => switchDemo(true)}
                    className="inline-flex min-h-11 grow items-center justify-center gap-2 rounded-lg border border-zinc-600 px-2 text-sm font-medium text-zinc-100 hover:bg-zinc-800 sm:px-4">
                    <FileText size={16} aria-hidden className="hidden min-[370px]:block" />
                    View labeled demo
                  </button>
                </div>
                <p className="text-xs leading-4 text-zinc-400">{demoNotice}</p>
              </div>
            </div>
          )}
          {!hidden && (
            <fieldset disabled={isScanning} className="space-y-2 border-t border-zinc-800 px-3 py-3 sm:px-6">
              <legend className="sr-only">What are you checking?</legend>
              <div className="grid max-w-xl grid-cols-3 gap-2">
                {modes.map(([id, label]) => (
                  <label key={id} className="min-w-0 cursor-pointer">
                    <input type="radio" name="mode" className="peer sr-only" checked={mode === id}
                      onChange={() => { setMode(id); setBaseline(null); }} />
                    <span className="flex min-h-11 items-center justify-center rounded-lg border border-zinc-700 px-1 text-center text-xs text-zinc-300 peer-checked:border-emerald-400/50 peer-checked:bg-emerald-400/10 peer-checked:text-emerald-200 peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-400 peer-disabled:opacity-60 sm:text-sm">{label}</span>
                  </label>
                ))}
              </div>
              {guided && <p aria-live="polite" className="text-sm text-zinc-300">{!current
                ? `Scan once before you ${change}. Keep this tab open.`
                : !baseline ? `This scan is your baseline. Now ${change} and choose Re-Scan.`
                : 'Each new scan is compared with the selected baseline.'}</p>}
            </fieldset>
          )}
        </div>
      )}
      {cleared && !current && !isDemo && <p role="status" className="text-sm text-zinc-300">Checks cleared from this tab. Saved report links still work.</p>}
      {scan.scanStopped && !isDemo && <p role="status" className="text-sm text-zinc-300">Scan stopped. No report was saved.{current && ' Your previous result is still shown.'}</p>}
      {scan.isError && !isDemo && (
        <p role="alert" className="rounded-xl border border-rose-500/40 p-4 text-rose-200">
          Live scan unavailable. No report was saved. Wait a moment and try again. {current ? 'Your previous result is still shown.' : 'You can also use the demo.'}
        </p>
      )}
      {current && !isDemo && (
        <section className="space-y-2 text-sm text-zinc-300">
          <h2 id="scan-result" tabIndex={-1} className="scroll-mt-24 text-lg font-semibold text-zinc-100 focus:outline-none">{isScanning || scan.isError ? 'Previous scan' : 'Your scan'} · {new Date(current.meta.timestamp * 1000).toLocaleString()}</h2>
          <p>{current.meta.saved === false ? 'This result is only in this tab. It does not update when your connection changes.' : 'This is the copy you saved with a link. It does not update when your connection changes.'}</p>
          {changed && <p className="text-amber-200">Your public IP is now different from the one in this scan. Choose Re-Scan to compare.</p>}
          {hidden && <p>Show IP to view details that can contain addresses.</p>}
          {hidden && isScanning && <button type="button" className="min-h-11 text-emerald-300 underline" onClick={scan.stopScan}>Stop scan</button>}
        </section>
      )}
      {isDemo && (
        <div role="status" aria-label="Demo report" className="sticky top-[69px] z-30 flex flex-wrap items-center justify-between gap-x-3 rounded-xl border border-amber-500/40 bg-zinc-950 px-4 py-2 text-sm text-amber-200">
          <h1 className="font-semibold">DEMO DATA</h1>
          <p className="order-last basis-full sm:order-none sm:basis-auto">These sample values do not describe your browser.</p>
          <button type="button" className="min-h-11 underline" onClick={() => switchDemo(false)}>Close demo</button>
        </div>
      )}
      {report && (isDemo || !hidden) && (
        <div key={isDemo ? 'demo' : run} className="min-w-0 space-y-4 [overflow-wrap:anywhere]">
          {!isDemo && session && (
            <RecentChecks current={report} history={session.history} disabled={isScanning || scan.saving} onClear={clear}
              onCompare={selected => { setBaseline(selected); requestAnimationFrame(focusResults); }} />
          )}
          {!isDemo && baseline && <button type="button" disabled={isScanning} className="min-h-11 text-sm text-emerald-300 underline" onClick={() => setBaseline(null)}>
            {guided ? 'Use current scan as baseline' : 'Compare with previous scan'}
          </button>}
          {!isDemo && before && <CompareStrip key={before.meta.scan_id} before={before} after={report} pinned={!!baseline} />}
          <div className="grid items-start gap-4 lg:grid-cols-[19rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
            <HealthRing score={report.score.total} grade={report.score.grade} verdict={report.score.verdict} gaps={otherChecks(report).missing.filter(note => note.key !== 'dns').length} />
            <FindingsPanel report={report} />
            <ActionPanel report={report} onRescan={online && !scan.saving ? rescan : undefined} isScanning={isScanning} onStop={scan.stopScan} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <IdentityPanel identity={report.identity} />
            <ConnectionReadings report={report} />
          </div>
          <DeviceReadings report={report} />
          <ChatWidget />
        </div>
      )}
      {!report && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 text-xs text-zinc-400 sm:text-sm">
          <p>Checking your IP creates no report.</p>
          <a href="#guide" className="inline-flex min-h-9 items-center gap-1.5 text-emerald-300 hover:underline"><BookOpen size={15} aria-hidden />Read guide</a>
        </div>
      )}
    </>
  );
}
