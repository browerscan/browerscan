'use client';

import { useState } from 'react';
import type { ScanReport } from '@browserscan/types';
import { isReportId } from '@/lib/report-link';
import { useSaveReport } from '@/lib/use-live-report';

export function ReportSharing({ report }: { report: ScanReport }) {
  const { scan_id: scanId, timestamp, saved } = report.meta;
  const save = useSaveReport(scanId);
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [manualLink, setManualLink] = useState('');
  const valid = isReportId(scanId);

  function reset() {
    save.reset();
    setFeedback('');
    setManualLink('');
    setOpen(false);
  }

  async function share(mode: 'share' | 'copy') {
    if (!open || !valid) return;
    const url = new URL('/report', window.location.origin);
    url.searchParams.set('id', scanId);
    setManualLink('');
    setFeedback('');
    if (mode === 'share') {
      try {
        await navigator.share({ title: 'BrowserScan Report', url: url.href });
        reset();
      } catch {
        // A cancelled share must not silently write the URL to the clipboard.
        setFeedback('Sharing did not finish. Nothing was copied.');
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(url.href);
      setFeedback('Report link copied. Keep it private.');
    } catch {
      setFeedback('Clipboard access is unavailable. Select the link to copy it manually.');
      setManualLink(url.href);
    }
  }

  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => open ? reset() : setOpen(true)}
        disabled={!valid || save.isPending}
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-zinc-700 px-4 text-sm font-medium text-zinc-100 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
      >
        Share Link <span aria-hidden="true">{open ? '−' : '+'}</span>
      </button>
      {open && valid && saved === false && (
        <section aria-label="Create a report link" className="space-y-2 text-sm text-zinc-300">
          <p>
            This result is only in your tab. A link needs a saved copy on our server with your IP address,
            location and browser fingerprint. Anyone with the link can read it.
          </p>
          <p>You cannot delete it yourself, and automatic deletion is unconfirmed. To keep a private copy, use Export PDF.</p>
          <div className="flex flex-wrap gap-x-4">
            <button className="min-h-11 text-sky-300 underline disabled:opacity-60" type="button" disabled={save.isPending} onClick={() => save.mutate()}>
              {save.isPending ? 'Saving…' : 'Save and create link'}
            </button>
            <button className="min-h-11 underline disabled:opacity-60" type="button" disabled={save.isPending} onClick={reset}>Cancel</button>
          </div>
          {save.isError && (
            <p role="alert" className="text-rose-200">
              {save.error.message}.{' '}
              {'refused' in save.error && !save.error.refused
                ? 'We cannot confirm whether a copy was saved. Trying again can create a second one.'
                : 'Nothing was saved. Scan again to share your current connection.'}
            </p>
          )}
        </section>
      )}
      {open && valid && saved !== false && (
        <section aria-label="Review report access" className="space-y-2 text-sm text-zinc-300">
          <p>Saved scan from {new Date(timestamp * 1000).toLocaleString()}.</p>
          <p>Anyone with this link can read your full report, including your IP address, location and fingerprint. You cannot revoke it here.</p>
          <div className="flex flex-wrap gap-2">
            {typeof navigator.share === 'function' && (
              <button className="min-h-11 text-sky-300 underline" type="button" onClick={() => void share('share')}>Share full report</button>
            )}
            <button className="min-h-11 text-sky-300 underline" type="button" onClick={() => void share('copy')}>Copy report link</button>
            <button className="min-h-11 underline" type="button" onClick={reset}>Cancel</button>
          </div>
          <p role="status">{feedback}</p>
          {manualLink && <input type="text" aria-label="Report link" className="w-full bg-black p-2" value={manualLink} readOnly onFocus={e => e.target.select()} />}
        </section>
      )}
    </>
  );
}
