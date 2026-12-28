'use client';

import { useSyncExternalStore } from 'react';

let cached: { timezone?: string; languages?: string } | undefined;

function read() {
  if (cached) return cached;
  let timezone: string | undefined;
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    // Leave it unavailable.
  }
  const languages = (navigator.languages ?? [navigator.language]).filter(Boolean).slice(0, 3).join(', ');
  return (cached = { timezone: timezone?.replace(/_/g, ' '), languages });
}

const subscribe = () => () => {};

/** Two settings every page can read without a request. Undefined before hydration. */
export function useLocalSettings() {
  return useSyncExternalStore(subscribe, read, () => undefined);
}
