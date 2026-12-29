'use client';

import { useState } from 'react';
import type { ScanReport } from '@browserscan/types';
import { RecentChecks } from './recent-checks';
import Link from 'next/link';
import { Activity, ArrowUpRight, ChevronRight, Fingerprint, Radio, Shield, ShieldCheck } from 'lucide-react';
import { FingerprintStrip } from './fingerprint-strip';
import { SignalSummary } from './signal-summary';
import { QuickChecks } from './quick-checks';
import { ScanConsole } from './scan-console';
import { signalRows } from '@/lib/signal-rows';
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
import { publicAddress } from '@/lib/connection';
import { useConnection } from '@/lib/use-connection';
import { sampleReport } from '@/lib/sample-report';
import { useScanSession, useScanTrigger } from '@/lib/use-live-report';

const sections = [
  { label: 'Browser', detail: 'System & privacy', href: '/tools#system', Icon: Shield, color: 'text-rose-400', icon: 'bg-rose-400/10 ring-rose-400/20' },
  { label: 'Fingerprint', detail: '4 local checks', href: '#fingerprints', Icon: Fingerprint, color: 'text-amber-400', icon: 'bg-amber-400/10 ring-amber-400/20' },
  { label: 'Network', detail: 'Headers & requests', href: '/tools/headers', Icon: Radio, color: 'text-cyan-400', icon: 'bg-cyan-400/10 ring-cyan-400/20' }
] as const;

const modes = [
  ['current', 'Current check'], ['vpn', 'VPN before/after'], ['settings', 'Settings change']
] as const;
type Mode = typeof modes[number][0];

function focusResults(showScore = false) {
  const heading = document.getElementById('scan-result');
  heading?.focus({ preventScroll: true });
  const target = showScore ? document.getElementById('dashboard') : heading;
  target?.scrollIntoView({ block: 'start' });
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
  const visible = isDemo || !hidden;
  const rows = report && visible ? signalRows(report) : [];
  const review = rows.filter(row => row.status === 'attention').length;
  const gaps = rows.filter(row => row.status === 'unknown' && row.key !== 'dns').length;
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
        requestAnimationFrame(() => focusResults(!current));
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
    if (!show) setCleared(false);
    document.getElementById('main-content')?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <ShieldCheck size={20} className="text-violet-300" aria-hidden />
          <span className="hidden sm:inline">BrowserScan</span><ChevronRight size={14} aria-hidden className="hidden sm:inline" />
          <span className="text-base font-semibold tracking-tight text-slate-100 sm:text-xl">{isDemo ? 'Sample report' : 'Privacy dashboard'}</span>
        </div>
        {!isDemo && <ScanConsole state={consoleState} stage={scan.scanStage} />}
      </div>
      {state === 'offline' && (
        <p role="status" className="rounded-xl border border-amber-400/40 bg-amber-400/5 p-4 text-amber-100">
          You are offline. Live scans need a connection. {report ? 'You can still read this result.' : 'You can still explore the demo and guide.'}
        </p>
      )}
      {isDemo && (
        <div role="status" aria-label="Demo report" className="sticky top-[60px] z-30 flex flex-wrap items-center justify-between gap-x-3 rounded-xl border border-amber-400/30 bg-[#231e18] px-4 py-1 text-sm text-amber-200 lg:top-1">
          <strong>DEMO DATA</strong>
          <span className="sr-only sm:not-sr-only">These sample values do not describe your browser.</span>
          <button type="button" className="min-h-11 underline" onClick={() => switchDemo(false)}>Close demo</button>
        </div>
      )}
      <div id="dashboard" data-hidden-address={hidden} className="instrument scroll-mt-20 overflow-hidden rounded-[22px] lg:scroll-mt-5">
        <div className="grid min-w-0 gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_190px] sm:items-center sm:gap-x-6 sm:p-5 xl:grid-cols-[minmax(0,1fr)_215px] xl:px-7 xl:py-6">
          <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1 sm:flex sm:gap-5 xl:gap-8">
            <div className="flex shrink-0 flex-col items-center gap-1">
              <HealthRing score={visible ? report?.score : undefined} scanning={isScanning} gaps={gaps} />
              <p className="text-center text-xs font-semibold tracking-wide text-slate-300">{report && visible ? (gaps && report.score.total >= 85 ? 'Incomplete' : report.score.verdict) : 'Not scored'}</p>
            </div>
            <PublicIp {...connection} hidden={hidden && !isDemo} toggle={() => setHidden(!hidden)} report={report} isDemo={isDemo} />
          </div>
          <div className="sm:col-start-1">
            <ScanNotice />
          </div>
          <div className="min-w-0 sm:col-start-2 sm:row-span-2 sm:row-start-1">
            <ActionPanel key={isDemo ? 'demo' : run ?? 'idle'} report={visible ? report : undefined}
              onRescan={online && !scan.saving ? rescan : undefined} isScanning={isScanning} onStop={scan.stopScan}
              guided={guided} onDemo={state === 'idle' || current ? undefined : () => switchDemo(true)} />
          </div>
        </div>
          {!isDemo && !hidden && (
            <fieldset disabled={isScanning} className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/[.075] bg-black/15 px-3 py-2.5 sm:px-5">
              <legend className="sr-only">What are you checking?</legend>
              <div className="grid w-full max-w-md grid-cols-3 gap-1 rounded-xl border border-white/[.05] bg-black/25 p-1">
                {modes.map(([id, label]) => (
                  <label key={id} className="min-w-0 cursor-pointer">
                    <input type="radio" name="mode" className="peer sr-only" checked={mode === id}
                      onChange={() => { setMode(id); setBaseline(null); }} />
                    <span className="flex min-h-10 items-center justify-center rounded-md border border-transparent px-1 text-center text-xs text-slate-300 peer-checked:border-violet-300/25 peer-checked:bg-violet-400/15 peer-checked:text-slate-50 peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-400 peer-disabled:opacity-60">{label}</span>
                  </label>
                ))}
              </div>
              {guided && <p aria-live="polite" className="max-w-sm flex-1 basis-56 text-xs leading-5 text-slate-300">{!current
                ? `Scan once before you ${change}. Keep this tab open.`
                : !baseline ? `This scan is your baseline. Now ${change} and choose Re-Scan.`
                : 'Each new scan is compared with the selected baseline.'}</p>}
            </fieldset>
          )}
        {report && visible && (
          <a href="#signals" className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#283647] bg-[#090c14] px-4 py-3 text-xs hover:bg-[#192635] sm:px-6">
            <span className="inline-flex items-center gap-2 text-slate-200"><Activity size={15} aria-hidden />{rows.length} signals</span>
            <span className="text-amber-300">{review} to review</span>
            <span className="text-sky-300">{rows.filter(row => row.status === 'unknown').length} unverified</span>
            <span className="ml-auto inline-flex items-center gap-1 text-emerald-300">See all <ChevronRight size={14} aria-hidden /></span>
          </a>
        )}
      </div>
      {!report && visible && (
        <nav aria-label="Explore diagnostics" className="grid grid-cols-3 gap-2 sm:gap-4">
          {sections.map(({ label, detail, href, Icon, color, icon }) => (
            <Link key={label} href={href} prefetch={false} className="group flex min-w-0 flex-col items-center gap-2 rounded-[15px] border border-white/10 bg-gradient-to-b from-[#11141d] to-[#0b0e16] p-3 shadow-[inset_0_1px_0_#ffffff08] transition-colors hover:border-violet-300/35 sm:flex-row sm:gap-3 sm:px-4 sm:py-3.5">
              <span className={`grid size-9 shrink-0 place-items-center rounded-xl ring-1 ring-inset ${icon} ${color}`}><Icon aria-hidden size={18} /></span>
              <span className="min-w-0 text-xs font-semibold text-slate-100 sm:text-sm">
                {label}<span className="mt-0.5 hidden text-xs font-normal text-slate-400 sm:block">{detail}</span>
              </span>
              <ArrowUpRight size={16} aria-hidden className="ml-auto hidden text-slate-500 group-hover:text-white sm:block" />
            </Link>
          ))}
        </nav>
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
        </section>
      )}
      {report && (isDemo || !hidden) && (
        <div key={isDemo ? 'demo' : run} className="min-w-0 space-y-4 [overflow-wrap:anywhere]">
          {!isDemo && session && (
            <RecentChecks current={report} history={session.history} disabled={isScanning || scan.saving} onClear={clear}
              onCompare={selected => { setBaseline(selected); requestAnimationFrame(() => focusResults()); }} />
          )}
          {!isDemo && baseline && <button type="button" disabled={isScanning} className="min-h-11 text-sm text-emerald-300 underline" onClick={() => setBaseline(null)}>
            {guided ? 'Use current scan as baseline' : 'Compare with previous scan'}
          </button>}
          {!isDemo && before && <CompareStrip key={before.meta.scan_id} before={before} after={report} pinned={!!baseline} />}
        </div>
      )}
      {visible && (
        <>
          {report && <SignalSummary key={isDemo ? 'demo-signals' : `signals-${run}`} rows={rows} isDemo={isDemo} />}
          <ConnectionSummary key={isDemo ? 'demo-profile' : `profile-${run ?? "local"}`} connection={value} report={report} isDemo={isDemo} />
          <FingerprintStrip key={isDemo ? 'demo' : run ?? 'local'} report={report} isDemo={isDemo} busy={isScanning} audioHash={isDemo ? undefined : session?.reading.audio_hash} />
        </>
      )}
      {report && visible && (
        <div key={isDemo ? 'demo-content' : `result-${run}`} className="min-w-0 space-y-5 [overflow-wrap:anywhere]">
          <FindingsPanel report={report} />
          <div className="grid gap-4 lg:grid-cols-2">
            <IdentityPanel identity={report.identity} />
            <ConnectionReadings report={report} />
          </div>
          <DeviceReadings report={report} />
          <ChatWidget />
        </div>
      )}
      {!report && <QuickChecks />}
    </>
  );
}
