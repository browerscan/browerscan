'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { readConnection, type Connection } from './connection';

type Reading = { state: 'idle' | 'pending' | 'unavailable' | 'offline' | 'reconnected' | 'timeout'; value?: never }
  | { state: 'ready'; value: Connection };

export function useConnection() {
  const [reading, setReading] = useState<Reading>({ state: 'idle' });
  const request = useRef<AbortController | null>(null);

  const refresh = useCallback(() => {
    request.current?.abort();
    if (!navigator.onLine) {
      setReading({ state: 'offline' });
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setReading({ state: 'pending' });
    const deadline = window.setTimeout(() => {
      controller.abort();
      setReading({ state: 'timeout' });
    }, 6000);
    controller.signal.addEventListener('abort', () => window.clearTimeout(deadline), { once: true });
    void readConnection(controller.signal).catch(() => undefined).then(value => {
      window.clearTimeout(deadline);
      if (controller.signal.aborted) return;
      setReading(value ? { state: 'ready', value } : { state: 'unavailable' });
    });
  }, []);

  useEffect(() => {
    function offline() {
      request.current?.abort();
      setReading({ state: 'offline' });
    }
    function online() {
      setReading({ state: 'reconnected' });
    }
    function restore(event: PageTransitionEvent) {
      if (event.persisted) navigator.onLine ? online() : offline();
    }
    // Avoid dispatching twice during the development effect setup/cleanup cycle.
    const start = window.setTimeout(refresh, 0);
    window.addEventListener('offline', offline);
    window.addEventListener('online', online);
    window.addEventListener('pageshow', restore);
    return () => {
      window.clearTimeout(start);
      request.current?.abort();
      window.removeEventListener('offline', offline);
      window.removeEventListener('online', online);
      window.removeEventListener('pageshow', restore);
    };
  }, [refresh]);

  return { reading, refresh };
}
