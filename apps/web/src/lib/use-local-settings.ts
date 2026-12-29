'use client';

import { useSyncExternalStore } from 'react';
import { requestInfo } from './connection';

function read() {
  let timezone: string | undefined;
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    // Intl may be disabled by privacy settings.
  }
  const languages = (navigator.languages ?? [navigator.language]).filter(Boolean).slice(0, 3).join(', ');
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return {
    ...requestInfo(navigator.userAgent),
    timezone: timezone?.replace(/_/g, ' '),
    languages,
    screen: screen.width && screen.height ? `${screen.width} × ${screen.height}` : undefined,
    threads: navigator.hardwareConcurrency || undefined,
    memory,
    touch: navigator.maxTouchPoints,
    colorDepth: screen.colorDepth,
    pixelRatio: window.devicePixelRatio
  };
}

let cached: ReturnType<typeof read> | undefined;
const snapshot = () => cached ??= read();
function subscribe(onChange: () => void) {
  const update = () => { cached = undefined; onChange(); };
  window.addEventListener('resize', update);
  window.addEventListener('focus', update);
  window.addEventListener('languagechange', update);
  return () => {
    window.removeEventListener('resize', update);
    window.removeEventListener('focus', update);
    window.removeEventListener('languagechange', update);
  };
}

/** Passive browser settings for local display. No network, storage or rendering tests. */
export function useLocalSettings() {
  return useSyncExternalStore(subscribe, snapshot, () => undefined);
}
