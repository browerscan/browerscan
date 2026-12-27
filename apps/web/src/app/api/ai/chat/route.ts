import { NextResponse } from 'next/server';
import { PUBLIC_WORKER_ORIGIN, HAS_PUBLIC_WORKER } from '@/lib/env.server';

// OpenNext bundles this proxy in its main Worker with the default runtime.
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null) as { message?: string; history?: unknown } | null;

    // Validate required fields
    if (typeof body?.message !== 'string' || !body.message.trim()) {
      return NextResponse.json({
        status: 'error',
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Message is required'
        }
      }, { status: 400 });
    }

    if (!HAS_PUBLIC_WORKER) {
      return NextResponse.json({
        status: 'error',
        error: {
          code: 'SERVICE_UNAVAILABLE',
          message: 'AI chat service not configured'
        }
      }, { status: 503 });
    }

    // Forward to worker
    const response = await fetch(`${PUBLIC_WORKER_ORIGIN}/api/ai/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      // Older clients can still send a report ID or context. Never relay either.
      body: JSON.stringify({ message: body.message, history: body.history },
        ['message', 'history', 'role', 'content', 'timestamp']),
    });

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({
      status: 'error',
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to process chat request'
      }
    }, { status: 500 });
  }
}
