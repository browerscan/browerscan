'use client';

import { useRef, useState } from 'react';
import { ChevronDown, History } from 'lucide-react';
import type { ScanReport } from '@browserscan/types';
import { ConnectionReadings, DeviceReadings } from './readings';
import { IdentityPanel } from './identity-panel';
import { FindingsPanel } from './findings-panel';
import { PrintReportButton } from './print-report-button';

type Props = {
  current: ScanReport;
  history: ScanReport[];
  disabled: boolean;
  onCompare: (report: ScanReport) => void;
  onClear: () => void;
};

const button = 'inline-flex min-h-11 items-center rounded px-2 text-sm font-medium text-emerald-300 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:opacity-50';

/** These snapshots never resolve a saved link, write to storage or replace the shareable reading. */
export function RecentChecks({ current, history, disabled, onCompare, onClear }: Props) {
  const list = useRef<HTMLDetailsElement>(null);
  const [selected, setSelected] = useState<ScanReport | null>(null);
  const scans = [current, ...history];

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 px-3 sm:px-4">
      <details ref={list} className="group">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded text-sm text-zinc-100 focus-visible:ring-2 focus-visible:ring-emerald-400 [&::-webkit-details-marker]:hidden">
          <History size={16} aria-hidden="true" className="text-emerald-300" />
          Recent checks ({scans.length})
          <span className="ml-auto text-xs text-zinc-400">This tab</span>
          <ChevronDown size={16} aria-hidden="true" className="group-open:rotate-180" />
        </summary>
        <ol className="divide-y divide-zinc-800 border-y border-zinc-800">
          {scans.map((report, index) => (
            <li key={report.meta.scan_id} className="py-1">
              <div className="flex flex-wrap items-center justify-between gap-x-3">
                <div className="py-1 text-xs leading-5 text-zinc-300">
                  <p>{new Date(report.meta.timestamp * 1000).toLocaleString()}</p>
                  <p className="text-zinc-400">{index ? `${index} ${index === 1 ? 'scan' : 'scans'} ago` : 'On screen'} · Score {report.score.total}/100</p>
                </div>
                {index > 0 && (
                  <div className="flex gap-2">
                    <button type="button" className={button} aria-expanded={selected === report}
                      onClick={() => setSelected(selected === report ? null : report)}>
                      {selected === report ? 'Close' : 'Open'}
                    </button>
                    <button type="button" disabled={disabled} className={button}
                      onClick={() => {
                        if (list.current) list.current.open = false;
                        setSelected(null);
                        onCompare(report);
                      }}>Compare</button>
                  </div>
                )}
              </div>
              {selected === report && (
                <section aria-label="Earlier check" className="space-y-3 py-3 [overflow-wrap:anywhere]">
                  <PrintReportButton report={report} className={button}>Print this check</PrintReportButton>
                  <FindingsPanel report={report} headingId="earlier-findings" />
                  <IdentityPanel identity={report.identity} />
                  <ConnectionReadings report={report} />
                  <DeviceReadings report={report} />
                </section>
              )}
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap items-center justify-between gap-x-3 py-2">
          <p className="text-xs text-zinc-400">Reloading clears this list. Saved links still work.</p>
          <button type="button" className={button} disabled={disabled} onClick={onClear}>Clear recent checks</button>
        </div>
      </details>
    </div>
  );
}
