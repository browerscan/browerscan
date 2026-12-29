'use client';

import { useRef, useState } from 'react';
import { ArrowUpRight, Check, Copy, Eye, EyeOff, MapPin, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import type { dashboardAddress } from '@/lib/connection';
import type { useConnection } from '@/lib/use-connection';
import type { ScanReport } from '@browserscan/types';
import { presentJoined } from '@/lib/present';

type Props = ReturnType<typeof useConnection> & {
  address: ReturnType<typeof dashboardAddress>;
  hidden: boolean;
  toggle: () => void;
  report?: ScanReport;
  isDemo: boolean;
};

const messages = {
  idle: 'Waiting for browser',
  pending: 'Checking connection…',
  unavailable: 'IP unavailable',
  timeout: 'IP check timed out',
  offline: 'IP unavailable offline',
  reconnected: 'Refresh to check your IP'
};
const tool = 'inline-flex min-h-10 items-center gap-1.5 rounded text-xs font-medium text-[#bac8d9] hover:text-white focus-visible:ring-2 focus-visible:ring-emerald-300 disabled:opacity-50 sm:text-[13px]';
const shortcut = 'inline-flex min-h-10 items-center gap-1 text-xs font-medium text-[#67e7c6] hover:underline sm:text-[13px]';

export function PublicIp({ reading, refresh, address: source, hidden, toggle, report, isDemo }: Props) {
  const { value, state } = reading;
  const [feedback, setFeedback] = useState<'copied' | 'manual'>();
  const address = useRef<HTMLSpanElement>(null);
  const ip = isDemo ? report?.identity.ip : hidden ? undefined : source.ip;
  const visible = !!ip && !isDemo;
  const ipv6 = ip?.includes(':');
  const location = isDemo || source.fromScan ? presentJoined(report?.identity.location) : value?.country;
  const asn = !hidden && report && report.identity.ip === ip ? presentJoined(report.identity.asn) : null;

  async function copy() {
    const node = address.current;
    if (!visible || !ip || !node) return;
    try {
      await navigator.clipboard.writeText(ip);
      if (address.current === node) setFeedback('copied');
    } catch {
      if (address.current !== node) return;
      window.getSelection()?.selectAllChildren(node);
      setFeedback('manual');
    }
  }

  return (
    <div className="contents sm:block sm:min-w-0 sm:flex-1">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h1 id="ip-heading" className="text-xs font-semibold tracking-wide text-[#bbc6d7] sm:text-sm">
            {isDemo ? 'Demo IP address' : source.fromScan ? 'IP at scan time' : 'Your public IP address'}
          </h1>
          {ip && <span className="rounded border border-emerald-300/20 bg-emerald-300/5 px-1.5 py-0.5 font-mono text-xs text-[#76ebca]">{ipv6 ? 'IPv6' : 'IPv4'}</span>}
        </div>
        <div aria-live="polite" aria-atomic="true" className="mt-1 flex min-h-9 items-center gap-2 sm:min-h-12">
          {ip ? (
            <span data-private="ip" ref={address} dir="ltr"
              className={`select-all font-mono font-semibold leading-tight tracking-[-0.045em] text-[#f2f7ff] [overflow-wrap:anywhere] ${ipv6 ? 'text-[17px] sm:text-[22px] xl:text-[26px]' : 'text-[clamp(17px,4.6vw,28px)] sm:text-[clamp(22px,2.4vw,38px)]'}`}>
              {ip}
            </span>
          ) : <span className="text-xl font-semibold leading-tight tracking-tight text-slate-200 sm:text-3xl">{hidden ? 'IP hidden' : state === 'ready' ? messages.unavailable : messages[state]}</span>}
        </div>
        <p className="mt-1 flex min-w-0 items-start gap-1.5 text-xs leading-5 text-[#a3b5c9] sm:text-sm">
          <MapPin className="mt-0.5 shrink-0" size={15} aria-hidden="true" />
          <span className="[overflow-wrap:anywhere]">{hidden ? 'Address hidden' : location || 'Location unavailable'}{asn && <span> · {asn}</span>}</span>
        </p>
      </div>
      {!isDemo && (
        <div className="col-span-2 flex flex-wrap items-center justify-between gap-x-2 sm:mt-1 sm:justify-start sm:gap-x-5">
          <button type="button" className={tool} disabled={!visible} onClick={copy} aria-label="Copy IP">
            {feedback === 'copied' && visible ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
            {feedback === 'copied' && visible ? 'IP copied' : 'Copy IP'}
          </button>
          <button type="button" className={tool} aria-label={hidden ? 'Show IP' : 'Hide IP'} disabled={!hidden && !value && !report} onClick={() => { setFeedback(undefined); toggle(); }}>
            {hidden ? <Eye size={15} aria-hidden /> : <EyeOff size={15} aria-hidden />}
            {hidden ? 'Show' : 'Hide'}<span className="hidden sm:inline">IP</span>
          </button>
          <button type="button" className={tool} aria-label="Refresh IP" disabled={state === 'idle' || state === 'offline'} onClick={() => { setFeedback(undefined); refresh(); }}>
            <RefreshCw size={14} aria-hidden className={state === 'pending' ? 'motion-safe:animate-spin' : ''} />Refresh<span className="hidden sm:inline">IP</span>
          </button>
          <Link href="/tools/ip-lookup" className={shortcut}>IP Lookup <ArrowUpRight size={14} className="hidden sm:inline" aria-hidden /></Link>
          <Link href="/tools/leak-test" prefetch={false} className={shortcut}>Leak test <ArrowUpRight size={14} className="hidden sm:inline" aria-hidden /></Link>
        </div>
      )}
      {!isDemo && source.fromScan && !hidden && state !== 'ready' && state !== 'idle' && (
        <p role="status" className="col-span-2 text-xs text-slate-400">Current connection · {messages[state]}</p>
      )}
      {visible && feedback === 'manual' && <p role="status" className="col-span-2 text-xs text-emerald-200">Clipboard unavailable. Select the address and choose Copy.</p>}
    </div>
  );
}
