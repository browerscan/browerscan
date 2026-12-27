'use client';

import { useState } from 'react';
import { isReportId } from '@/lib/report-link';

export function ReportSharing({ scanId, timestamp }: { scanId: string; timestamp: number }) {
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [manualLink, setManualLink] = useState('');
  const valid = isReportId(scanId);

  function reset() {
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
        disabled={!valid}
        className="flex w-full items-center justify-between rounded-xl border border-white/5 px-4 py-3 text-sm font-medium text-zinc-200 hover:border-sky-500/40 disabled:opacity-50"
      >
        Share Link <span aria-hidden="true">{open ? '−' : '+'}</span>
      </button>
      {open && valid && (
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
