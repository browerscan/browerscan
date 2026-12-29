export class ToolRequestError extends Error {
  constructor(public readonly kind: 'cancelled' | 'timeout' | 'network', message: string) {
    super(message);
    this.name = 'ToolRequestError';
  }
}

/** Bounds both the request and body read, and releases listeners after every outcome. */
export async function requestTool<T>(
  url: string,
  init: RequestInit = {},
  options: { signal?: AbortSignal; timeoutMs?: number; format?: 'json' | 'text' } = {}
): Promise<{ ok: boolean; status: number; data: T | null; contentType: string }> {
  const controller = new AbortController();
  const external = options.signal ?? init.signal;
  let timedOut = false;
  const abort = () => controller.abort();
  if (external?.aborted) abort();
  else external?.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, options.timeoutMs ?? 12_000);

  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    let data: T | null;
    if (options.format === 'text') {
      data = await response.text() as T;
    } else {
      try {
        data = await response.json() as T;
      } catch (error) {
        if (error instanceof SyntaxError && !controller.signal.aborted) data = null;
        else throw error;
      }
    }
    return { ok: response.ok, status: response.status, data, contentType: response.headers.get('content-type') ?? '' };
  } catch (error) {
    if (controller.signal.aborted) {
      throw new ToolRequestError(timedOut ? 'timeout' : 'cancelled', timedOut
        ? 'The request timed out. Try again when your connection is ready.'
        : 'The request was cancelled.');
    }
    throw new ToolRequestError('network', error instanceof Error && error.message
      ? 'The service could not be reached. Check your connection and try again.'
      : 'The request could not be completed. Try again.');
  } finally {
    clearTimeout(timer);
    external?.removeEventListener('abort', abort);
  }
}
