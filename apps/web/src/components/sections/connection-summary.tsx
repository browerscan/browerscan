'use client';

import { useState } from 'react';
import {
  AppWindow, Boxes, Clock3, Cpu, Database, Download, Globe2, Languages, LockKeyhole,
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

  function download() {
    try {
      const profile = Object.fromEntries(facts.map(([name, , value]) => [name, value || null]));
      const scope = isDemo ? 'demo' : report ? 'scan' : 'local';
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
    <section className="overflow-hidden rounded-2xl border border-white/10 bg-[linear-gradient(120deg,#0d111b,#0a0e16)] shadow-[inset_0_1px_0_#ffffff06]" aria-labelledby="profile-title">
      <div className="flex flex-wrap items-center justify-between gap-x-2 border-b border-white/[.065] px-4 py-2.5 sm:px-5">
        <h2 id="profile-title" className="flex items-center gap-2 text-sm font-semibold text-slate-100 sm:text-[15px]">
          <Globe2 size={17} aria-hidden className="text-cyan-300" />Browser profile
        </h2>
        <button type="button" onClick={download} disabled={!report && !settings}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[.03] px-3 text-xs font-medium text-slate-300 hover:text-white focus-visible:ring-2 focus-visible:ring-emerald-300">
          <Download size={14} aria-hidden />Export JSON
        </button>
      </div>
      <dl className="grid grid-cols-2 gap-x-5 gap-y-3.5 px-4 py-4 sm:px-5 md:grid-cols-3 xl:gap-x-9">
        {facts.map(([label, Icon, value]) => (
          <div key={label} className="flex min-w-0 flex-col gap-1 min-[1280px]:grid min-[1280px]:grid-cols-[6.8rem_minmax(0,1fr)] min-[1280px]:items-baseline">
            <dt className="flex items-center gap-2 text-xs text-[#a3b1c5]"><Icon size={14} aria-hidden className="shrink-0 text-[#8292aa]" />{label}</dt>
            <dd data-private="fact" className={`min-w-0 text-[13px] font-semibold leading-5 tabular-nums [overflow-wrap:anywhere] ${value ? 'text-slate-100' : 'text-slate-400'}`}>
              {value || (report ? 'Not measured' : 'Unavailable')}
            </dd>
          </div>
        ))}
      </dl>
      <p className="border-t border-white/[.065] px-4 py-2.5 text-xs leading-5 text-slate-400 sm:px-5">
        {isDemo ? 'Example profile. These are sample values.' : report ? 'Recorded during this scan. Run again to update the readings.' : 'Browser settings are read locally. Protocol details come from the IP check.'}
        <span role="status" className="ml-2 text-emerald-200">{feedback}</span>
      </p>
    </section>
  );
}
