'use client';

import { FileText, Printer, RefreshCw, ScanLine, Square } from 'lucide-react';
import { demoNotice } from '@/lib/scan-guide';
import { CopySummary } from './copy-summary';
import { ReportSharing } from './report-sharing';
import { PrintReportButton } from './print-report-button';
import type { ScanReport } from '@browserscan/types';

type Props = {
  report?: ScanReport;
  onRescan?: () => void;
  onStop: () => void;
  onDemo?: () => void;
  isScanning: boolean;
  guided: boolean;
  addressChanged: boolean;
};

const primary = 'scan-primary inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#5de4bf] px-2 text-sm font-semibold text-[#06221e] transition-colors hover:bg-emerald-200 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-white';
const secondary = 'inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[.035] px-2 text-[13px] font-medium text-slate-100 hover:bg-[#1b2c3c] disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-emerald-300';

export function ActionPanel({ report, onRescan, onStop, isScanning, onDemo, guided, addressChanged }: Props) {
  const demo = report?.meta.scan_id === 'demo-scan-id';
  const label = isScanning ? 'Stop scan' : demo ? 'Start Scan' : report ? 'Re-Scan' : guided ? 'Scan baseline' : 'Start live scan';
  const Icon = isScanning ? Square : report && !demo ? RefreshCw : ScanLine;
  return (
    <section aria-label={report ? 'Report actions' : 'Scan actions'} className="min-w-0 space-y-2">
      <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:grid-cols-1">
        <button type="button" disabled={!isScanning && !onRescan} onClick={isScanning ? onStop : onRescan} className={primary}>
          <Icon size={16} aria-hidden />{label}
        </button>
        {!report && <button type="button" className={secondary} onClick={onDemo} disabled={!onDemo || isScanning}>
          <FileText size={15} aria-hidden />View labeled demo
        </button>}
        {report && !isScanning && <PrintReportButton report={report} className={secondary}>
          <Printer size={16} aria-hidden className="text-sky-300" />Export PDF
        </PrintReportButton>}
      </div>
      {!report && <p className="text-xs leading-5 text-slate-400">{demoNotice}</p>}
      {demo && <p className="text-xs leading-5 text-amber-200">Start Scan measures this browser and replaces the sample.</p>}
      {report && (isScanning ? (
        <p role="status" className="text-xs text-amber-200">Showing the previous scan until this check finishes.</p>
      ) : (
        <div className="grid grid-cols-1 gap-2">
          {addressChanged && report.meta.saved === false
            ? <p className="text-xs leading-5 text-amber-200">Re-scan this IP before creating a share link.</p>
            : <ReportSharing report={report} />}
          {!demo && <CopySummary report={report} className={secondary} />}
        </div>
      ))}
    </section>
  );
}
