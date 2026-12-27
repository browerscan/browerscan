'use client';

import { ScanNotice } from '@/components/sections/scan-notice';
import Link from 'next/link';
import { Card, CardTitle } from '@/components/ui/card';
import { ReportSharing } from './report-sharing';
import { PrintReportButton } from './print-report-button';
import type { ScanReport } from '@browserscan/types';

interface ActionPanelProps {
  report: ScanReport;
  onRescan?: () => void;
  isScanning?: boolean;
}

export function ActionPanel({ report, onRescan, isScanning }: ActionPanelProps) {
  const { scan_id: scanId, server: serverMeta } = report.meta;
  const isDemo = !scanId || scanId === 'demo-scan-id';
  const handleRescan = () => {
    if (onRescan && !isScanning) {
      onRescan();
    }
  };

  const actionLabel = !isDemo ? 'Re-Scan' : 'Start Scan';

  return (
    <Card className="col-span-1">
      <CardTitle>Actions</CardTitle>
      {serverMeta && (
        <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs text-emerald-100">
          <p className="font-semibold text-emerald-300">Edge Path</p>
          <div className="mt-2 grid grid-cols-2 gap-2 text-emerald-100/80">
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-emerald-400">Colo</p>
              <p className="font-mono">{serverMeta.colo ?? '—'}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-emerald-400">HTTP</p>
              <p className="font-mono">{serverMeta.http_protocol ?? '—'}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-emerald-400">TLS</p>
              <p className="font-mono">{serverMeta.tls_version ?? '—'}</p>
            </div>
            {serverMeta.ray_id && (
              <div className="col-span-2">
                <p className="text-[10px] uppercase tracking-[0.2em] text-emerald-400">Ray ID</p>
                <p className="font-mono break-all">{serverMeta.ray_id}</p>
              </div>
            )}
          </div>
        </div>
      )}
      <div className="mt-4 space-y-3">
        {isScanning ? (
          <p role="status" className="text-sm text-amber-200">The previous result is still visible. Wait for the new scan before sharing or printing.</p>
        ) : (
          <>
            <PrintReportButton
              report={report}
              className="flex w-full items-center justify-between rounded-xl border border-white/5 px-4 py-3 text-sm text-zinc-200 transition hover:border-emerald-500/40 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900"
            >
              Export PDF
              <span className="text-emerald-400" aria-hidden="true">→</span>
            </PrintReportButton>

            <ReportSharing key={scanId} scanId={scanId} timestamp={report.meta.timestamp} />
          </>
        )}

        {isDemo && <p className="text-sm text-amber-200">This is a sample. Start Scan measures this browser and saves a new report.</p>}
        <ScanNotice />
        {/* Re-Scan */}
        <button
          type="button"
          onClick={handleRescan}
          disabled={!onRescan || isScanning}
          className="flex w-full items-center justify-between rounded-xl border border-white/5 px-4 py-3 text-sm text-zinc-200 transition hover:border-amber-500/40 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900"
        >
          {isScanning ? 'Scanning…' : actionLabel}
          <span className="text-amber-400" aria-hidden="true">{isScanning ? '⟳' : '→'}</span>
        </button>

        {/* Link to Tools */}
        <Link
          href="/tools"
          className="flex w-full items-center justify-between rounded-xl border border-white/5 px-4 py-3 text-sm text-zinc-200 transition hover:border-zinc-500/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-500 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900"
        >
          More Tools
          <span className="text-zinc-400" aria-hidden="true">→</span>
        </Link>
      </div>
    </Card>
  );
}
