import type { NextRequest } from 'next/server';
import { printHeaders as reportHeaders } from '@browserscan/ui';
import { WORKER_ORIGIN, HAS_WORKER_ORIGIN } from '@/lib/env.server';
import { isReportId } from '@/lib/report-link';

function failure(status: number, message: string) {
  return Response.json({ status: 'error', message }, { status, headers: reportHeaders });
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isReportId(id)) return failure(404, 'Scan not found');
  if (!HAS_WORKER_ORIGIN) return failure(503, 'Scan service is not configured');

  try {
    const response = await fetch(`${WORKER_ORIGIN}/api/scan/${id}`, { cache: 'no-store', redirect: 'error' });
    if (!response.ok) {
      return failure(response.status, response.status === 404 ? 'Scan not found' : 'Failed to fetch scan');
    }
    const payload = await response.json() as { status?: string; data?: { meta?: { scan_id?: string } } };
    if (payload?.status !== 'ok' || payload.data?.meta?.scan_id !== id) {
      return failure(502, 'Scan service returned an invalid response');
    }
    return Response.json(payload, { status: response.status, headers: reportHeaders });
  } catch {
    return failure(502, 'Scan service is temporarily unavailable');
  }
}
