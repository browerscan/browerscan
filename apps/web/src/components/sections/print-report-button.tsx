'use client';

import { useState, type ReactNode } from 'react';
import { createPrintDocument } from '@browserscan/ui';
import type { ScanReport } from '@browserscan/types';

type Props = {
  report: ScanReport;
  children: ReactNode;
  className: string;
  describedBy?: string;
};

/** Only user-initiated prints of the report already in this tab. No report URL or fetch. */
export function PrintReportButton({ report, children, className, describedBy }: Props) {
  const [error, setError] = useState('');
  const enabled = !!report.meta.scan_id && report.meta.scan_id !== 'demo-scan-id';

  function openPrintView() {
    if (!enabled) return;
    setError('');
    const tab = window.open('about:blank', '_blank');
    if (!tab) {
      setError('Allow a new tab for this site, then try printing again.');
      return;
    }
    try {
      tab.opener = null;
      const { html } = createPrintDocument(report);
      const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
      // Let the new tab load before releasing the temporary in-memory URL.
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      tab.location.replace(url);
    } catch {
      tab.close();
      setError('This report could not be prepared for printing.');
    }
  }

  return (
    <>
      <button type="button" className={className} aria-describedby={describedBy} disabled={!enabled} onClick={openPrintView}>
        {children}
      </button>
      {error && <p role="alert" className="text-sm text-rose-200">{error}</p>}
    </>
  );
}
