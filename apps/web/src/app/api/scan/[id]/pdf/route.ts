import type { NextRequest } from 'next/server';
import type { ScanReport } from '@browserscan/types';
import { printHeaders, printResponse } from '@browserscan/ui';
import { isReportId } from '@/lib/report-link';
import { WORKER_ORIGIN, HAS_WORKER_ORIGIN } from '@/lib/env.server';

function unavailable(status: number) {
  const message = status === 404
    ? 'This report is unavailable. Check that you opened the correct report.'
    : status === 429
      ? 'Too many requests. Wait a minute before opening the printable report again.'
      : 'The printable report could not be opened. Return to your scan and try again later.';
  return new Response(message, { status, headers: { ...printHeaders, 'Content-Type': 'text/plain; charset=utf-8' } });
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isReportId(id)) return unavailable(404);
  if (!HAS_WORKER_ORIGIN) return unavailable(503);

  try {
    // Keep legacy print links read-only even if the upstream print handler is older.
    const response = await fetch(`${WORKER_ORIGIN}/api/scan/${id}`, {
      cache: 'no-store',
      redirect: 'error'
    });
    if (!response.ok) return unavailable(response.status);
    const result = await response.json() as { status?: string; data?: ScanReport };
    if (result.status !== 'ok' || result.data?.meta?.scan_id !== id) return unavailable(502);
    return printResponse(result.data);
  } catch {
    return unavailable(502);
  }
}
