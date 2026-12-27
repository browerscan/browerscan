"use client";

import { useState, useSyncExternalStore } from 'react';
import { Fingerprint, FileText } from 'lucide-react';
import dynamic from 'next/dynamic';
import {
  ActionPanel,
  ConsistencyMatrix,
  HealthRing,
  IdentityPanel,
  RiskBoard,
  ScanNotice,
  ScoreSummary,
  SoftwarePanel
} from '@/components/sections';
import { ChatWidget } from '@/components/chat/chat-widget';
import { demoNotice } from '@/lib/scan-guide';
import { sampleReport } from '@/lib/sample-report';
import { useLiveReport, useScanTrigger } from '@/lib/use-live-report';

const LeakPanels = dynamic(() => import('@/components/sections/leak-panels').then(m => m.LeakPanels), {
  loading: () => <SkeletonCard className="h-40" />
});

const HardwarePanel = dynamic(() => import('@/components/sections/hardware-panel').then(m => m.HardwarePanel), {
  loading: () => <SkeletonCard className="h-48" />
});

const NetworkProtocols = dynamic(() => import('@/components/sections/network-protocols').then(m => m.NetworkProtocols), {
  loading: () => <SkeletonCard className="h-40" />
});

function SkeletonCard({ className }: { className?: string }) {
  return (
    <div className={`animate-pulse rounded-2xl border border-zinc-800/60 bg-zinc-900/30 ${className ?? 'h-24'}`} />
  );
}

const subscribe = () => () => {};

export function ScanDashboard() {
  // Leave actions disabled on the server. The public guide works with scripts off.
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const [isDemo, setDemo] = useState(false);
  const scan = useScanTrigger();
  const { data: current } = useLiveReport();
  const report = isDemo ? sampleReport : current;
  const isScanning = scan.isPending;
  const rescan = () => {
    setDemo(false);
    scan.mutate();
  };

  return (
    <>
      {!report && (
        <div className="grid gap-4 md:grid-cols-[3fr_2fr]">
          <section className="flex flex-col items-start rounded-2xl border border-emerald-500/40 bg-emerald-500/5 p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-xl font-semibold">
              <Fingerprint aria-hidden="true" className="text-emerald-400" /> Scan this browser
            </h2>
            <ScanNotice />
            <button type="button" disabled={!ready || isScanning} onClick={rescan}
              className="mt-auto min-h-11 rounded-lg bg-emerald-400 px-5 py-2 font-semibold text-zinc-950 hover:bg-emerald-300 disabled:cursor-wait">
              {isScanning ? 'Scanning…' : 'Start live scan'}
            </button>
          </section>
          <section className="flex flex-col items-start rounded-2xl border border-zinc-700 bg-zinc-900/50 p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-xl font-semibold">
              <FileText aria-hidden="true" className="text-sky-300" /> Preview a sample
            </h2>
            <p className="my-3 text-sm leading-relaxed text-zinc-300">{demoNotice}</p>
            <button type="button" disabled={!ready || isScanning} onClick={() => setDemo(true)}
              className="mt-auto min-h-11 rounded-lg border border-sky-400/60 px-5 py-2 font-semibold text-sky-200 hover:bg-sky-400/10">
              View labeled demo
            </button>
          </section>
        </div>
      )}
      {isScanning && <p role="status">Checking this browser. Please keep this page open.</p>}
      {scan.isError && !isDemo && (
        <p role="alert" className="rounded-xl border border-rose-500/40 p-4 text-rose-200">
          Live scan unavailable. A record may already exist. Wait before trying again. {current ? 'Your previous result is still shown.' : 'You can also use the demo.'}
        </p>
      )}
      {isDemo && (
        <div role="status" aria-label="Demo report" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-sm text-amber-200">
          <p><strong>DEMO DATA</strong> · These sample values do not describe your browser.</p>
          <button type="button" className="min-h-11 underline" onClick={() => setDemo(false)}>Close demo</button>
        </div>
      )}
      {report && (
        <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-3 lg:grid-cols-4">
          <div className="col-span-1 md:col-span-2 row-span-2 rounded-2xl border border-zinc-800/80 bg-gradient-to-br from-zinc-950/80 to-zinc-900/60 backdrop-blur-sm p-6">
            <HealthRing
              score={report.score.total}
              grade={report.score.grade}
              verdict={report.score.verdict}
              isLoading={isScanning}
            />
          </div>

          <IdentityPanel identity={report.identity} />

          <RiskBoard report={report} className="col-span-1 md:col-span-2" />

          <ScoreSummary score={report.score} />

          <NetworkProtocols report={report} />

          <ActionPanel
            scanId={report.meta.scan_id}
            onRescan={rescan}
            isScanning={isScanning}
            serverMeta={report.meta.server}
          />

          <div className="col-span-1 md:col-span-2">
            <LeakPanels report={report} />
          </div>

          <ConsistencyMatrix consistency={report.consistency} />

          <HardwarePanel report={report} />

          <SoftwarePanel report={report} />
        </div>
      )}

      {report && <ChatWidget />}
    </>
  );
}
