import type { NextRequest } from 'next/server';
import { WORKER_ORIGIN, HAS_WORKER_ORIGIN } from '@/lib/env.server';

const headers = { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' };

function unavailable(status: number) {
  const message = status === 404
    ? 'This report is unavailable. Check that you opened the correct report.'
    : status === 429
      ? 'Too many requests. Wait a minute before opening the printable report again.'
      : 'The printable report could not be opened. Return to your scan and try again later.';
  return new Response(message, { status, headers: { ...headers, 'Content-Type': 'text/plain; charset=utf-8' } });
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) return unavailable(404);
  if (!HAS_WORKER_ORIGIN) return unavailable(503);

  try {
    const response = await fetch(`${WORKER_ORIGIN}/api/scan/${id}/pdf`, {
      method: 'POST',
      cache: 'no-store'
    });
    if (!response.ok) return unavailable(response.status);
    if (!/^text\/html\b/i.test(response.headers.get('content-type') ?? '')) return unavailable(502);
    const html = await response.text();
    if (!html.trim()) return unavailable(502);
    return new Response(html, { headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' } });
  } catch {
    return unavailable(502);
  }
}
