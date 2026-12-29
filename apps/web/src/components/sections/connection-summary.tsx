'use client';

import { useRef, useState } from 'react';
import {
  AppWindow, Boxes, Clock3, Copy, Cpu, Database, Download, Globe2, Languages, LockKeyhole,
  Monitor, MousePointer2, Network, PanelsTopLeft, Ratio, type LucideIcon
} from 'lucide-react';
import type { ScanReport } from '@browserscan/types';
import type { Connection } from '@/lib/connection';
import { useLocalSettings } from '@/lib/use-local-settings';
import { present, presentJoined } from '@/lib/present';

type Fact = [string, LucideIcon, string | null | undefined];
const units = (value: number | undefined, unit: string) => value && value > 0 ? value + unit : null;

export function ConnectionSummary({ connection, report, isDemo }: {
  connection?: Connection;
  report?: ScanReport;
  isDemo: boolean;
}) {
  const settings = useLocalSettings();
  const [feedback, setFeedback] = useState('');
  const [manualCopy, setManualCopy] = useState(false);
  const [copying, setCopying] = useState(false);
  const copyButton = useRef<HTMLButtonElement>(null);
  const local = report ? undefined : settings;
  const hw = report?.fingerprint.hardware;
  const sw = report?.fingerprint.software;
  const ext = report?.fingerprint.extended;
  const protocols = report?.network.protocols;
  const touch = report ? ext?.touch_points : local?.touch;
  const facts: Fact[] = [
    ['Browser', AppWindow, report ? presentJoined(report.identity.browser) : local?.browser ?? connection?.browser],
    ['Platform', Boxes, report ? presentJoined(report.identity.os) : local?.platform ?? connection?.platform],
    ['Display', Monitor, hw ? present(hw.screen)?.replace(/(\d)x(\d)/, '$1 × $2') : local?.screen],
    ['Time zone', Clock3, sw ? present(sw.timezone_name) : local?.timezone],
    ['Languages', Languages, sw ? sw.languages.map(present).filter(Boolean).join(', ') : local?.languages],
    ['Touch input', MousePointer2, touch === undefined ? null : touch > 0 ? `${touch} touch points` : 'None reported'],
    ['CPU threads', Cpu, present(hw?.concurrency ?? local?.threads)],
    ['Memory', Database, units(hw?.memory ?? local?.memory, ' GB')],
    ['Pixel ratio', Ratio, units(ext?.pixel_ratio ?? local?.pixelRatio, '×')],
    ['Color depth', PanelsTopLeft, units(ext?.color_depth ?? local?.colorDepth, ' bit')],
    ['Protocol', Network, protocols ? present(protocols.http_version) : connection?.http],
    ['Encryption', LockKeyhole, protocols ? present(protocols.tls_version) : connection?.tls]
  ];

  const scope = isDemo ? 'demo' : report ? 'scan' : 'local';
  const missing = report ? 'Not measured' : 'Unavailable';
  const profileText = [
    `Browser profile (${scope})`,
    ...facts.map(([label, , value]) => `${label}: ${value || missing}`)
  ].join('\n');

  async function copyProfile() {
    if (copying) return;
    setCopying(true);
    setFeedback('Copying profile…');
    try {
      await navigator.clipboard.writeText(profileText);
      setManualCopy(false);
      setFeedback('Profile copied. Review before sharing.');
    } catch {
      setManualCopy(true);
      setFeedback('Clipboard unavailable. Copy the text manually below.');
    } finally {
      setCopying(false);
    }
  }

  function download() {
    try {
      const profile = Object.fromEntries(facts.map(([name, , value]) => [name, value || null]));
      const file = new Blob([JSON.stringify({ scope, profile }, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = `browserscan-${scope}-profile.json`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setFeedback('Download requested. Includes the fields shown here only.');
    } catch {
      setFeedback('This browser could not download the profile.');
    }
  }

  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-white/10 bg-[linear-gradient(120deg,#0d111b,#0a0e16)] shadow-[inset_0_1px_0_#ffffff06]" aria-labelledby="profile-title">
      <div className="border-b border-white/[.065] px-3 py-2.5 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <h2 id="profile-title" className="flex items-center gap-2 text-sm font-semibold text-slate-100 sm:text-[15px]">
            <Globe2 size={17} aria-hidden className="shrink-0 text-cyan-300" />Browser profile
          </h2>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <button type="button" onClick={download} disabled={!report && !settings}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-white/10 bg-white/[.03] px-2.5 text-xs font-medium text-slate-300 hover:text-white focus-visible:ring-2 focus-visible:ring-cyan-300 disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-9 sm:flex-none">
              <Download size={14} aria-hidden className="shrink-0" />Export JSON
            </button>
            <button ref={copyButton} type="button" onClick={copyProfile} disabled={!report && !settings} aria-disabled={copying || undefined}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-cyan-300/20 bg-cyan-300/[.06] px-2.5 text-xs font-medium text-cyan-100 hover:bg-cyan-300/10 focus-visible:ring-2 focus-visible:ring-cyan-300 disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:opacity-50 sm:min-h-9 sm:flex-none">
              <Copy size={14} aria-hidden className="shrink-0" />Copy profile
            </button>
          </div>
        </div>
        <p role="status" className={`text-xs leading-5 text-cyan-200 ${feedback ? 'mt-2' : ''}`}>{feedback}</p>
      </div>
      {manualCopy && (
        <div className="mx-3 mt-3 min-w-0 rounded-lg border border-white/10 bg-black/20 p-3 sm:mx-5">
          <label className="block text-xs font-medium text-slate-200">
            Profile text
            <span className="mt-1 block font-normal leading-5 text-slate-400">Select and copy using your keyboard or phone. Review before sharing.</span>
            <textarea readOnly data-private="fact" value={profileText} rows={6} spellCheck={false}
              className="mt-2 block w-full min-w-0 resize-y rounded-md border border-white/15 bg-[#090d15] p-2.5 font-mono text-base leading-6 text-slate-100 focus-visible:ring-2 focus-visible:ring-cyan-300 sm:text-xs"
              onFocus={event => event.currentTarget.select()} />
          </label>
          <button type="button" className="mt-1 min-h-11 rounded-md px-2 text-xs font-medium text-slate-300 underline underline-offset-4 hover:text-white focus-visible:ring-2 focus-visible:ring-cyan-300 sm:min-h-9"
            onClick={() => { setManualCopy(false); setFeedback('Manual copy closed.'); copyButton.current?.focus(); }}>
            Close manual copy
          </button>
        </div>
      )}
      <dl className="grid grid-cols-2 gap-x-3 gap-y-3 px-3 py-3.5 sm:gap-x-5 sm:gap-y-3.5 sm:px-5 sm:py-4 md:grid-cols-3 xl:gap-x-9">
        {facts.map(([label, Icon, value]) => (
          <div key={label} className="flex min-w-0 flex-col gap-1 min-[1280px]:grid min-[1280px]:grid-cols-[6.8rem_minmax(0,1fr)] min-[1280px]:items-baseline">
            <dt className="flex min-w-0 items-center gap-1.5 text-xs text-[#a3b1c5] sm:gap-2"><Icon size={14} aria-hidden className="shrink-0 text-[#8292aa]" />{label}</dt>
            <dd data-private="fact" className={`min-w-0 text-[13px] font-semibold leading-5 tabular-nums [overflow-wrap:anywhere] ${value ? 'text-slate-100' : 'text-slate-400'}`}>
              {value || missing}
            </dd>
          </div>
        ))}
      </dl>
      <p className="border-t border-white/[.065] px-3 py-2.5 text-xs leading-5 text-slate-400 sm:px-5">
        {isDemo ? 'Example profile. These are sample values.' : report ? 'Recorded during this scan. Run again to update the readings.' : 'Browser settings are read locally. Protocol details come from the IP check.'}
      </p>
    </section>
  );
}
