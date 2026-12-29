'use client';

import { ScanNotice } from './scan-notice';
import { Printer, RefreshCw } from 'lucide-react';
import { CopySummary } from './copy-summary';
import { ReportSharing } from './report-sharing';
import { PrintReportButton } from './print-report-button';
import type { ScanReport } from '@browserscan/types';

interface ActionPanelProps {
  report: ScanReport;
  onRescan?: () => void;
  isScanning?: boolean;
  onStop?: () => void;
}

export function ActionPanel({ report, onRescan, isScanning, onStop }: ActionPanelProps) {
  const { scan_id: scanId } = report.meta;
  const isDemo = !scanId || scanId === 'demo-scan-id';
  const handleRescan = () => {
    if (onRescan && !isScanning) {
      onRescan();
    }
  };

  const actionLabel = !isDemo ? 'Re-Scan' : 'Start Scan';

  const secondary = 'flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-zinc-700 px-4 text-sm font-medium text-zinc-100 hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400';
  return (
    <section aria-label="Report actions" className="flex flex-col gap-4 rounded-2xl border border-zinc-800 bg-[#101013] p-4 sm:p-6 lg:flex-col-reverse lg:p-5">
      <div className="space-y-2">
        <h3 className="font-semibold text-zinc-50">{isDemo ? 'Check your own browser' : 'Changed a setting or switched VPN?'}</h3>
        {isDemo
          ? <p className="text-sm text-amber-200">This is a sample. Start Scan measures this browser and replaces the sample.</p>
          : <p className="text-sm text-zinc-300">Scan again in this tab to see only what changed.</p>}
        <ScanNotice />
      </div>
      <div className="space-y-2">
        <button
          type="button"
          onClick={isScanning ? onStop : handleRescan}
          disabled={isScanning ? !onStop : !onRescan}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-400 px-4 text-sm font-semibold text-zinc-950 hover:bg-emerald-300 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200"
        >
          <RefreshCw size={16} aria-hidden className={isScanning ? 'motion-safe:animate-spin' : ''} />
          {isScanning ? 'Stop scan' : actionLabel}
        </button>
        {isScanning ? (
          <p role="status" className="text-sm text-amber-200">The previous result is still visible. Wait for the new scan before sharing or printing.</p>
        ) : (
          <div className="grid items-start gap-2 sm:grid-cols-3 lg:grid-cols-1">
            <PrintReportButton report={report} className={secondary}>
              Export PDF
              <Printer size={16} aria-hidden className="text-zinc-400" />
            </PrintReportButton>
            <ReportSharing report={report} />
            {!isDemo && <CopySummary report={report} className={secondary} />}
          </div>
        )}
      </div>
    </section>
  );
}
