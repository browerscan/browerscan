'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { isReportId } from '@/lib/report-link';

/** Never mix a supplied link with the result currently held in the tab. */
export function ReportLinkView({ children }: { children: ReactNode }) {
  const ids = useSearchParams().getAll('id');
  if (!ids.length) return children;
  const id = ids[0];
  const valid = ids.length === 1 && isReportId(id);

  return (
    <section id="saved-report" className="mx-auto max-w-2xl scroll-mt-20 space-y-4 px-4 py-10">
      <h1 className="text-3xl font-semibold">{valid ? 'Saved report link' : 'Invalid report link'}</h1>
      {valid ? (
        <>
          <p>This link points to a saved scan. It does not measure this browser or replace your current result.</p>
          <p className="text-zinc-300">
            Only open it with permission. Anyone with the link can read the report, including the IP
            address, location and browser fingerprint. Keep the link private.
          </p>
          <a
            href={`/api/scan/${id}/pdf`}
            rel="noopener noreferrer nofollow"
            target="_blank"
            referrerPolicy="no-referrer"
            className="inline-flex min-h-11 items-center rounded-lg bg-emerald-300 px-4 font-semibold text-zinc-950"
          >
            Open saved report in a new tab
          </a>
          <p className="text-sm text-zinc-400">
            This opens the existing read-only print view. An unavailable report does not prove expiry or deletion.
          </p>
        </>
      ) : (
        <p role="alert">
          {id === 'demo-scan-id' ? 'A demo has no saved report.' : 'Check that the link is complete and contains only one report ID.'}
          {' '}No report was requested.
        </p>
      )}
      <div className="flex flex-wrap gap-5">
        <Link href="/report" replace className="text-emerald-300 underline">Use this tab’s report</Link>
        <Link href="/" className="text-emerald-300 underline">Go to Dashboard</Link>
      </div>
    </section>
  );
}
