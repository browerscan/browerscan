'use client';

import { useEffect, useState } from 'react';
import { Braces, Clock, Fingerprint, Layers, Shield, ShieldCheck } from 'lucide-react';

type Section = 'javascript' | 'client-hints' | 'features' | 'do-not-track' | 'timezone';
type Row = { label: string; value: string; detail?: string };
type BrowserNavigator = Navigator & {
  userAgentData?: {
    brands?: ReadonlyArray<{ brand: string; version: string }>;
    mobile?: boolean;
    platform?: string;
  };
  globalPrivacyControl?: boolean;
  msDoNotTrack?: string | null;
};

const sections = {
  javascript: {
    title: 'JavaScript environment', icon: Braces,
    description: 'Settings and values exposed to scripts by your browser.',
    note: 'Reported platform, processor count and other values may be reduced or modified by the browser. They are not verified hardware specifications.'
  },
  'client-hints': {
    title: 'UA Client Hints', icon: Fingerprint,
    description: 'Low-entropy identity values exposed to JavaScript.',
    note: 'These are the basic JavaScript Client Hints, not HTTP request headers. Brand lists may contain deliberately synthetic entries. No high-entropy hints are requested.'
  },
  features: {
    title: 'Browser capabilities', icon: Layers,
    description: 'Which browser APIs are exposed in this page context.',
    note: 'API exposure does not guarantee working hardware, granted permissions or successful operations. No devices, connections or permission states are probed.'
  },
  'do-not-track': {
    title: 'Tracking preferences', icon: Shield,
    description: 'Privacy signals currently exposed by your browser.',
    note: 'Do Not Track is a legacy preference; Global Privacy Control is a separate signal. An absent or false signal is not consent to tracking, and a signal alone cannot prove that a site honors it.'
  },
  timezone: {
    title: 'Local time & time zone', icon: Clock,
    description: 'Clock settings observed from this browser at page load.',
    note: 'The UTC offset reflects the sampled instant and can change with daylight saving time. These settings do not establish your physical location.'
  }
} satisfies Record<Section, { title: string; icon: typeof Clock; description: string; note: string }>;

function reading(label: string, get: () => string | number | null | undefined, detail?: string): Row {
  try {
    const value = get();
    return { label, value: value == null || value === '' ? 'Not reported' : String(value), detail };
  } catch {
    return { label, value: 'Unavailable (read failed)', detail };
  }
}

function exposed(test: boolean) {
  return test ? 'Exposed' : 'Not exposed';
}

function booleanHint(value: boolean | undefined, yes: string, no: string) {
  return value === true ? yes : value === false ? no : 'Not exposed';
}

function dnt(value: string | null | undefined) {
  if (value === undefined) return 'Not exposed';
  if (value === null || value === '' || value === 'unspecified') return 'No preference reported';
  if (value === '1' || value === 'yes') return 'Do not track requested (' + value + ')';
  if (value === '0' || value === 'no') return 'Prefers allowing tracking (' + value + ')';
  return 'Unrecognized value: ' + value;
}

function formatOffset(minutes: number) {
  if (!Number.isFinite(minutes)) return 'Not reported';
  const absolute = Math.abs(minutes);
  const hours = String(Math.floor(absolute / 60)).padStart(2, '0');
  const remainder = String(absolute % 60).padStart(2, '0');
  return 'UTC' + (minutes < 0 ? '-' : '+') + hours + ':' + remainder;
}

function collect(section: Section): Row[] {
  const nav = navigator as BrowserNavigator;
  switch (section) {
    case 'javascript':
      return [
        reading('JavaScript', () => 'Running'),
        reading('User agent', () => nav.userAgent, 'Browser-reported identity string'),
        reading('Platform', () => nav.platform),
        reading('Browser vendor', () => nav.vendor),
        reading('Preferred language', () => nav.language),
        reading('Languages', () => nav.languages?.join(', ')),
        reading('Logical processors', () => nav.hardwareConcurrency),
        reading('Maximum touch points', () => nav.maxTouchPoints),
        reading('Cookies enabled', () => booleanHint(nav.cookieEnabled, 'Reported enabled', 'Reported disabled'), 'Browser flag, not a storage test'),
        reading('Secure context', () => booleanHint(window.isSecureContext, 'Yes', 'No'))
      ];
    case 'client-hints':
      return [
        reading('Client Hints API', () => exposed(nav.userAgentData != null)),
        reading('Brands & versions', () => {
          const data = nav.userAgentData;
          if (!data) return 'Not exposed';
          return data.brands?.map(({ brand, version }) => brand + ' ' + version).join(' · ');
        }, 'Low-entropy brand list'),
        reading('Platform', () => nav.userAgentData ? nav.userAgentData.platform : 'Not exposed'),
        reading('Mobile hint', () => booleanHint(nav.userAgentData?.mobile, 'True', 'False'), 'Reported mobile preference, not a device classification')
      ];
    case 'features':
      return [
        reading('WebAssembly', () => exposed(typeof WebAssembly === 'object')),
        reading('WebGL', () => exposed(typeof window.WebGLRenderingContext === 'function'), 'Interface only'),
        reading('WebGL 2', () => exposed(typeof window.WebGL2RenderingContext === 'function'), 'Interface only'),
        reading('WebRTC', () => exposed(typeof window.RTCPeerConnection === 'function')),
        reading('Web Workers', () => exposed(typeof window.Worker === 'function')),
        reading('Service Workers', () => exposed(nav.serviceWorker != null)),
        reading('Web Crypto (SubtleCrypto)', () => exposed(window.crypto?.subtle != null)),
        reading('Clipboard API', () => exposed(nav.clipboard != null)),
        reading('WebSocket', () => exposed(typeof window.WebSocket === 'function')),
        reading('Web Notifications', () => exposed(typeof window.Notification === 'function')),
        reading('Pointer Events', () => exposed(typeof window.PointerEvent === 'function')),
        reading('CSS Grid', () => typeof CSS !== 'undefined' && typeof CSS.supports === 'function'
          ? (CSS.supports('display', 'grid') ? 'Supported' : 'Not supported')
          : 'Support check unavailable')
      ];
    case 'do-not-track':
      return [
        reading('Do Not Track', () => dnt(nav.doNotTrack), 'navigator.doNotTrack'),
        reading('Global Privacy Control', () => booleanHint(nav.globalPrivacyControl, 'Asserted (true)', 'Not asserted (false)'), 'navigator.globalPrivacyControl'),
        reading('Legacy window DNT', () => dnt((window as Window & { doNotTrack?: string | null }).doNotTrack), 'window.doNotTrack'),
        reading('Legacy Microsoft DNT', () => dnt(nav.msDoNotTrack), 'navigator.msDoNotTrack')
      ];
    case 'timezone': {
      const now = new Date();
      return [
        reading('IANA time zone', () => Intl.DateTimeFormat().resolvedOptions().timeZone),
        reading('UTC offset', () => formatOffset(-now.getTimezoneOffset()), 'Local time relative to UTC'),
        reading('Local date & time', () => now.toLocaleString(), 'Browser-formatted snapshot'),
        reading('UTC date & time', () => now.toISOString(), 'ISO 8601 snapshot'),
        reading('Local zone name', () => new Intl.DateTimeFormat(undefined, { timeZoneName: 'long' })
          .formatToParts(now).find((part) => part.type === 'timeZoneName')?.value)
      ];
    }
  }
}

export function SystemInspector({ section }: { section: Section }) {
  return <InspectorPanel key={section} section={section} />;
}

function InspectorPanel({ section }: { section: Section }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => {
    // Read once after hydration; cancel if the tool is left before sampling.
    const timer = window.setTimeout(() => setRows(collect(section)), 0);
    return () => window.clearTimeout(timer);
  }, [section]);

  const meta = sections[section];
  const Icon = meta.icon;
  return (
    <section aria-label={meta.title} className="min-w-0 overflow-hidden rounded-2xl border border-[#293044] bg-[#0d111b] shadow-[0_18px_45px_-28px_rgba(0,0,0,0.8)]">
      <div className="border-b border-[#262b3b] bg-gradient-to-br from-[#1c172b] via-[#121522] to-[#0d111b] px-3 py-4 sm:px-6 sm:py-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl border border-[#b698ff]/20 bg-[#b698ff]/10 text-[#b698ff]">
              <Icon aria-hidden="true" className="h-[18px] w-[18px]" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-[#b698ff]">Local inspection</p>
              <h2 className="text-base font-semibold leading-snug text-[#f5f2ee] sm:text-lg">{meta.title}</h2>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#353249] bg-[#151825] px-2.5 py-1 text-xs text-[#bfc0d0]">
            <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 text-[#b698ff]" />
            On-device only
          </span>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">{meta.description}</p>
      </div>
      <div className="px-3 py-4 sm:px-6 sm:py-5">
        <div role="status" className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
          <span className="inline-flex items-center gap-2">
            <span aria-hidden="true" className={'h-1.5 w-1.5 rounded-full ' + (rows ? 'bg-[#b698ff]' : 'bg-slate-500')} />
            {rows ? 'Local snapshot' : 'Waiting for browser readings'}
          </span>
          {rows && <span className="font-mono tabular-nums">{rows.length} readings</span>}
        </div>
        {rows ? (
          <dl className="grid min-w-0 gap-px overflow-hidden rounded-xl border border-[#262b3b] bg-[#262b3b] md:grid-cols-2">
            {rows.map(({ label, value, detail }) => (
              <div key={label} className={'min-w-0 bg-[#101520] px-3 py-3 sm:px-4 ' +
                (label === 'User agent' || label === 'Brands & versions' ? 'md:col-span-2' : '')}>
                <dt className="text-[13px] font-medium leading-5 text-slate-400">{label}</dt>
                <dd className="mt-1 select-text break-words font-mono text-sm leading-5 text-[#f5f2ee] [overflow-wrap:anywhere]">{value}</dd>
                {detail && <dd className="mt-1 break-words text-xs leading-relaxed text-slate-400">{detail}</dd>}
              </div>
            ))}
          </dl>
        ) : (
          <div className="rounded-xl border border-[#262b3b] bg-[#101520] p-4 text-sm text-slate-400">
            Readings appear here once JavaScript runs in your browser.
          </div>
        )}
        <p className="mt-4 text-[13px] leading-relaxed text-slate-400">{meta.note}</p>
      </div>
      <div className="flex items-start gap-2 border-t border-[#262b3b] px-3 py-3 text-xs leading-relaxed text-slate-400 sm:px-6">
        <ShieldCheck aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#b698ff]" />
        <p>This inspector reads values locally. It does not send or store these readings.</p>
      </div>
    </section>
  );
}
