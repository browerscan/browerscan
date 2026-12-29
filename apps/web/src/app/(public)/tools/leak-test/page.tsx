'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight, Globe2, Network, RadioTower, RefreshCw, type LucideIcon } from 'lucide-react';
import type { DnsResolver, DnsTestResult } from '@browserscan/types';
import { publicAddress } from '@/lib/connection';
import { describeDns, runDnsTest } from '@/lib/dns-test';
import { gatherWebRTC } from '@/lib/fingerprint/webrtc';
import { requestTool } from '@/lib/tool-request';
import { assessWebRTC, type WebRTCVerdict } from '@/lib/webrtc-verdict';

type Reading = { status: 'pending' | 'testing' | 'unknown'; detail: string };
type RtcResult = (Reading | WebRTCVerdict) & { localIps: string[]; publicIps: string[] };
type DnsResult = Omit<DnsTestResult, 'status'> & { status: DnsTestResult['status'] | 'pending' | 'testing'; detail: string; label: string };
type IpResult = { status: Reading['status'] | 'detected' | 'not-detected'; address?: string; detail: string };
type Status = RtcResult['status'] | DnsResult['status'] | IpResult['status'];

const relationLabels: Record<DnsResolver['relation'], string> = {
  'same-network': 'Same network as this connection',
  'public-service': 'Public DNS service',
  'other-network': 'Another network than this connection',
  unknown: 'Network not identified'
};

const badges = {
  pending: ['Pending', 'text-slate-400'],
  testing: ['Testing', 'text-sky-300'],
  safe: ['Match', 'text-[#5de4bf]'],
  leak: ['Different network', 'text-rose-300'],
  'same-network': ['Same network', 'text-sky-300'],
  'public-service': ['Public DNS', 'text-sky-300'],
  review: ['Other network', 'text-amber-200'],
  'likely-leak': ['Likely leak', 'text-rose-300'],
  detected: ['IPv6 detected', 'text-sky-300'],
  'not-detected': ['Not observed', 'text-slate-300'],
  unknown: ['Not measured', 'text-amber-200']
} satisfies Record<Status, [string, string]>;

const initialRtc: RtcResult = { status: 'pending', localIps: [], publicIps: [], detail: 'Waiting to collect WebRTC addresses.' };
const initialDns: DnsResult = { status: 'pending', resolvers: [], more: 0, label: 'Pending', detail: 'Waiting for DNS checks.' };
const initialIpv6: IpResult = { status: 'pending', detail: 'Waiting to check IPv6 reachability.' };

async function requestIp(signal: AbortSignal) {
  try {
    const result = await requestTool<{ data?: { ip?: string } }>('/api/tools/ip-lookup', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}'
    }, { signal, timeoutMs: 8000 });
    return result.ok ? publicAddress(result.data?.data?.ip ?? '') ?? null : null;
  } catch {
    return null;
  }
}

async function checkIpv6(signal: AbortSignal): Promise<IpResult> {
  try {
    const reply = await requestTool<{ ip?: string }>('https://api6.ipify.org?format=json', { cache: 'no-store' }, { signal, timeoutMs: 7000 });
    if (!reply.ok) throw new Error();
    const address = publicAddress(reply.data?.ip ?? '');
    return address?.includes(':')
      ? { status: 'detected', address, detail: 'IPv6 is reachable. Connectivity alone does not prove a VPN bypass.' }
      : { status: 'unknown', detail: 'The service did not return a valid public IPv6 address.' };
  } catch {
    return { status: 'not-detected', detail: 'No IPv6 connection was observed. This does not prove VPN leak protection.' };
  }
}

function ResultPanel({ id, title, name, icon: Icon, result, children }: {
  id: 'webrtc' | 'dns' | 'ipv6';
  title: string;
  name: string;
  icon: LucideIcon;
  result: { status: Status; detail: string; label?: string };
  children: ReactNode;
}) {
  const [label, tone] = badges[result.status];
  return (
    <section
      id={id}
      role="region"
      aria-label={name}
      data-state={result.status}
      className="scroll-mt-20 space-y-3 rounded-2xl border border-[#252e3b] bg-[#101620] p-4 [overflow-wrap:anywhere] target:border-emerald-300/60 sm:p-5 lg:scroll-mt-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-100">
          <Icon size={19} aria-hidden className="text-[#5de4bf]" />{title}
        </h2>
        <span className={`inline-flex items-center gap-2 rounded-full bg-black/25 px-3 py-1.5 text-xs font-medium ${tone}`}>
          <span aria-hidden className="size-1.5 rounded-full bg-current" />{result.label ?? label}
        </span>
      </div>
      <p className="text-sm leading-relaxed text-slate-300">{result.detail}</p>
      {children}
    </section>
  );
}

function Addresses({ label, ips, flagged }: { label: string; ips: string[]; flagged?: string[] }) {
  return (
    <div className="min-w-0 space-y-1 rounded-lg bg-black/25 p-3">
      <p className="text-xs text-slate-400">{label}</p>
      {ips.map(ip => (
        <p key={ip} className="font-mono text-sm text-slate-100">
          {ip}
          {flagged?.includes(ip) && <span className="block font-sans text-xs text-rose-300">Different network</span>}
        </p>
      ))}
    </div>
  );
}

export default function LeakTestPage() {
  const [rtc, setRtc] = useState<RtcResult>(initialRtc);
  const [dns, setDns] = useState<DnsResult>(initialDns);
  const [ipv6, setIpv6] = useState<IpResult>(initialIpv6);
  const [ip, setIp] = useState<string | null>(null);
  const active = useRef<AbortController | null>(null);
  const finished = [rtc, dns, ipv6].filter(check => !['pending', 'testing'].includes(check.status)).length;

  const runTests = useCallback(() => {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    setIp(null);
    setRtc({ ...initialRtc, status: 'testing', detail: 'Comparing the connection IP with WebRTC candidates…' });
    setDns({ ...initialDns, status: 'testing', label: 'Testing', detail: 'Looking up names created for this test…' });
    setIpv6({ status: 'testing', detail: 'Contacting an IPv6-only endpoint…' });

    // Each result can settle independently. Never combine responses from different attempts.
    const baseline = requestIp(signal).then(address => {
      if (!signal.aborted) setIp(address);
      return address;
    });
    const rtcCheck = Promise.all([baseline, gatherWebRTC(undefined, signal)]).then(async ([address, reading]) => {
      if (signal.aborted) return;
      const verdict = await assessWebRTC(address, reading);
      if (!signal.aborted) setRtc({
        ...verdict,
        publicIps: reading.ips.filter(ip => publicAddress(ip)),
        localIps: reading.ips.filter(ip => !publicAddress(ip))
      });
    }).catch(() => {
      if (!signal.aborted) setRtc({ ...initialRtc, status: 'unknown', detail: 'WebRTC candidate collection was blocked or unavailable.' });
    });
    const dnsCheck = runDnsTest().then(result => {
      if (!signal.aborted) setDns({
        status: result?.status ?? 'unknown', ...describeDns(result),
        resolvers: result?.resolvers ?? [], more: result?.more ?? 0
      });
    }).catch(() => {
      if (!signal.aborted) setDns({ ...initialDns, status: 'unknown', ...describeDns(undefined) });
    });
    const ipv6Check = checkIpv6(signal).then(result => { if (!signal.aborted) setIpv6(result); });

    // A late DNS observation or provider lookup cannot hold the other results or the retry button.
    const deadline = window.setTimeout(() => {
      controller.abort();
      const detail = 'Timed out. Run the checks again to collect fresh evidence.';
      setRtc(prev => prev.status === 'testing' ? { ...initialRtc, status: 'unknown', detail } : prev);
      setDns(prev => prev.status === 'testing' ? { ...initialDns, status: 'unknown', label: 'Not measured', detail } : prev);
      setIpv6(prev => prev.status === 'testing' ? { status: 'unknown', detail } : prev);
    }, 25_000);
    const release = () => window.clearTimeout(deadline);
    signal.addEventListener('abort', release, { once: true });
    void Promise.allSettled([rtcCheck, dnsCheck, ipv6Check]).then(release);
  }, []);

  useEffect(() => {
    const start = window.setTimeout(runTests, 0);
    return () => {
      window.clearTimeout(start);
      active.current?.abort();
    };
  }, [runTests]);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-4 pb-10 pt-4 sm:px-6">
      <Link href="/tools" className="inline-flex min-h-11 items-center gap-2 text-sm text-slate-300 hover:text-[#5de4bf]">
        <ArrowLeft aria-hidden size={16} />Back to Tools
      </Link>
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-50">WebRTC &amp; DNS Leak Test</h1>
        <p className="max-w-3xl text-sm leading-relaxed text-slate-300">
          All three checks start when you open this page. They contact Google and Cloudflare STUN servers and ipify.
          BrowserScan and an IP lookup provider receive public IP and resolver addresses. No report is saved.
        </p>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#252e3b] bg-[#101620] p-4 sm:px-5">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Connection IP</p>
          <p className="font-mono text-base text-slate-100 [overflow-wrap:anywhere]">{ip ?? (rtc.status === 'testing' || rtc.status === 'pending' ? 'Checking…' : 'Unavailable')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <p role="status" className="text-xs tabular-nums text-slate-300">{finished} of 3 finished</p>
          <button type="button" onClick={runTests} disabled={finished < 3} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#5de4bf] px-4 text-sm font-semibold text-slate-950 hover:bg-emerald-200 disabled:bg-slate-800 disabled:text-slate-300">
            <RefreshCw aria-hidden size={16} className={finished < 3 ? 'motion-safe:animate-spin' : ''} />
            {finished < 3 ? 'Running tests…' : 'Run Tests Again'}
          </button>
        </div>
      </div>

      <nav aria-label="Jump to result" className="flex flex-wrap gap-2 text-sm">
        {['WebRTC', 'DNS', 'IPv6'].map(label => (
          <a key={label} href={'#' + label.toLowerCase()} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#252e3b] px-3 text-slate-200 hover:border-emerald-300/60">
            {label}
          </a>
        ))}
      </nav>

      <ResultPanel id="webrtc" title="WebRTC Leak Test" name="WebRTC leak result" icon={RadioTower} result={rtc}>
        {(rtc.publicIps.length > 0 || rtc.localIps.length > 0) && (
          <div className="grid gap-3 sm:grid-cols-2">
            {rtc.publicIps.length > 0 && <Addresses label="Public IPs via WebRTC" ips={rtc.publicIps} flagged={'flagged' in rtc ? rtc.flagged : []} />}
            {rtc.localIps.length > 0 && <Addresses label="Local or non-public candidates" ips={rtc.localIps} />}
          </div>
        )}
      </ResultPanel>

      <ResultPanel id="dns" title="DNS Leak Test" name="DNS leak result" icon={Network} result={dns}>
        {dns.resolvers.length > 0 && (
          <ul className="divide-y divide-[#252e3b] rounded-lg bg-black/25 px-3 text-sm">
            {dns.resolvers.map(({ ip, operator, country, relation }) => (
              <li key={ip} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5">
                <span className="font-mono text-slate-100">{ip}</span>
                <span className="text-slate-300">{[operator, country].filter(Boolean).join(' · ') || 'Operator unknown'}</span>
                <span className={`basis-full text-xs ${relation === 'other-network' ? 'text-amber-200' : 'text-slate-400'}`}>{relationLabels[relation]}</span>
              </li>
            ))}
            {dns.more > 0 && <li className="py-2.5 text-slate-400">{dns.more} more addresses were seen and not looked up.</li>}
          </ul>
        )}
        <a href="https://one.one.one.one/help/" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 text-sm text-sky-300 hover:underline">
          Check Cloudflare secure DNS configuration <ArrowUpRight size={15} aria-hidden />
        </a>
      </ResultPanel>

      <ResultPanel id="ipv6" title="IPv6 Reachability" name="IPv6 connectivity result" icon={Globe2} result={ipv6}>
        {ipv6.address && <Addresses label="Address reported by ipify" ips={[ipv6.address]} />}
      </ResultPanel>

      <p className="text-sm leading-relaxed text-slate-400">
        Using a VPN? Compare the networks above with your expected exit. After switching connections, run the checks again.
        A public DNS service may be intentional. These results do not affect your scan score.
      </p>
    </div>
  );
}
