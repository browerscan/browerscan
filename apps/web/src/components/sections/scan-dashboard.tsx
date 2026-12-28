'use client';

import { useState } from 'react';
import { BookOpen, Fingerprint, FileText } from 'lucide-react';
import {
  ActionPanel,
  ConsistencyMatrix,
  HardwarePanel,
  HealthRing,
  IdentityPanel,
  LeakPanels,
  NetworkProtocols,
  RiskBoard,
  ScanNotice,
  ScoreSummary,
  SoftwarePanel
} from '@/components/sections';
import { ChatWidget } from '@/components/chat/chat-widget';
import { ConnectionSummary } from './connection-summary';
import { PublicIp } from './public-ip';
import { demoNotice } from '@/lib/scan-guide';
import { publicAddress } from '@/lib/connection';
import { useConnection } from '@/lib/use-connection';
import { sampleReport } from '@/lib/sample-report';
import { useLiveReport, useScanTrigger } from '@/lib/use-live-report';

export function ScanDashboard() {
  const connection = useConnection();
  const { state, value } = connection.reading;
  const [isDemo, setDemo] = useState(false);
  const [hidden, setHidden] = useState(false);
  const scan = useScanTrigger();
  const { data: current } = useLiveReport();
  const report = isDemo ? sampleReport : current;
  const isScanning = scan.isPending;
  const online = state !== 'idle' && state !== 'offline';
  const saved = current && publicAddress(current.identity.ip);
  const changed = saved && value && saved !== publicAddress(value.ip);
  const consoleState = state === 'offline' ? 'offline' : isScanning ? 'scanning'
    : scan.isError ? 'error' : current ? 'complete' : 'idle';

  function rescan() {
    if (!navigator.onLine || isScanning) return;
    setDemo(false);
    scan.mutate();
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
          <ConnectionSummary connection={value} state={consoleState} report={hidden ? undefined : current} />
          {!current && (
            <div className="grid items-center gap-2 border-t border-zinc-800 bg-zinc-900/60 px-4 py-3 sm:px-6 sm:py-5 lg:grid-cols-[1fr_auto] lg:gap-8">
              <ScanNotice />
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                  <button type="button" disabled={!online || isScanning} onClick={rescan}
                    className="inline-flex min-h-11 grow items-center justify-center gap-2 rounded-lg bg-emerald-400 px-2 text-sm font-semibold text-zinc-950 hover:bg-emerald-300 disabled:opacity-60 sm:px-4">
                    <Fingerprint size={17} aria-hidden className="hidden min-[370px]:block" />
                    {isScanning ? 'Scanning…' : 'Start live scan'}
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
        </div>
      )}
      {scan.isError && !isDemo && (
        <p role="alert" className="rounded-xl border border-rose-500/40 p-4 text-rose-200">
          Live scan unavailable. A record may already exist. Wait before trying again. {current ? 'Your previous result is still shown.' : 'You can also use the demo.'}
        </p>
      )}
      {current && !isDemo && (
        <section className="space-y-2 text-sm text-zinc-300">
          <h2 className="text-lg font-semibold text-zinc-100">{isScanning || scan.isError ? 'Previous scan' : 'Saved scan'} · {new Date(current.meta.timestamp * 1000).toLocaleString()}</h2>
          <p>This snapshot does not update when your connection changes.</p>
          {changed && <p className="text-amber-200">The network exit differs from the saved IP. Choose Re-Scan for a new report.</p>}
          {hidden && <p>Show IP to view saved details that can contain addresses.</p>}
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
        <div key={report.meta.scan_id} className="grid min-w-0 grid-cols-1 gap-4 [overflow-wrap:anywhere] md:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-800/80 bg-gradient-to-br from-zinc-950/80 to-zinc-900/60 p-5 md:col-span-2 lg:row-span-2">
            <HealthRing score={report.score.total} grade={report.score.grade} verdict={report.score.verdict} />
          </div>
          <IdentityPanel identity={report.identity} />
          <RiskBoard report={report} className="md:col-span-2" />
          <ScoreSummary score={report.score} />
          <NetworkProtocols report={report} />
          <ActionPanel report={report} onRescan={online ? rescan : undefined} isScanning={isScanning} />
          <div className="md:col-span-2"><LeakPanels report={report} /></div>
          <ConsistencyMatrix consistency={report.consistency} />
          <HardwarePanel report={report} />
          <SoftwarePanel report={report} />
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
