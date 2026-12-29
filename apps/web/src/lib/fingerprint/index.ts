/**
 * Browser Fingerprint Collection Service
 * Only collect the signals used by the report after an explicit scan.
 */

import { requestTool } from '../tool-request';
import { getCanvasFingerprint } from './canvas';
import { getWebGLFingerprint } from './webgl';
import { getAudioFingerprint } from './audio';
import { getFontsFingerprint } from './fonts';
import { gatherWebRTC } from './webrtc';
import { getExtendedFingerprint } from './extended';
import type { ExtendedFingerprint } from '@browserscan/types';

export interface BrowserFingerprint {
  canvas_hash: string;
  webgl_vendor: string;
  webgl_renderer: string;
  screen: string;
  concurrency: number;
  memory: number;
  fonts_hash: string;
  timezone: string;
  languages: string[];
  webrtc_ips: string[];
  webrtc_complete: boolean;
  dns_servers: string[];
  audio_hash: string;
  is_webdriver: boolean;
  is_headless: boolean;
  extended: ExtendedFingerprint;
}

/**
 * Collect all browser fingerprints
 */
export async function collectFingerprint(signal?: AbortSignal): Promise<BrowserFingerprint> {
  signal?.throwIfAborted();
  // Collect custom fingerprints in parallel
  const [canvas, webgl, audio, fonts, webrtc, extended] = await Promise.all([
    getCanvasFingerprint(),
    getWebGLFingerprint(),
    getAudioFingerprint(signal),
    getFontsFingerprint(),
    gatherWebRTC(undefined, signal),
    getExtendedFingerprint()
  ]);

  signal?.throwIfAborted();

  // Get navigator data
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    webdriver?: boolean;
  };

  return {
    canvas_hash: canvas,
    webgl_vendor: webgl.vendor,
    webgl_renderer: webgl.renderer,
    screen: `${screen.width}x${screen.height}`,
    concurrency: nav.hardwareConcurrency || 0,
    memory: nav.deviceMemory || 0,
    fonts_hash: fonts,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    languages: Array.from(nav.languages || [nav.language]).filter(Boolean),
    webrtc_ips: webrtc.ips,
    webrtc_complete: webrtc.complete,
    dns_servers: [], // DNS detection requires external service
    audio_hash: audio,
    is_webdriver: detectWebdriver(),
    is_headless: detectHeadless(),
    extended
  };
}

/**
 * Detect WebDriver (automation)
 */
function detectWebdriver(): boolean {
  const nav = navigator as Navigator & { webdriver?: boolean };

  // Check navigator.webdriver
  if (nav.webdriver === true) return true;

  // Check for automation properties
  const win = window as Window & {
    __webdriver_evaluate?: unknown;
    __selenium_evaluate?: unknown;
    __webdriver_script_function?: unknown;
    __webdriver_script_func?: unknown;
    __webdriver_script_fn?: unknown;
    __fxdriver_evaluate?: unknown;
    __driver_unwrapped?: unknown;
    __webdriver_unwrapped?: unknown;
    __driver_evaluate?: unknown;
    __selenium_unwrapped?: unknown;
    __fxdriver_unwrapped?: unknown;
    _phantom?: unknown;
    __nightmare?: unknown;
    _selenium?: unknown;
    callPhantom?: unknown;
    callSelenium?: unknown;
    domAutomation?: unknown;
    domAutomationController?: unknown;
  };

  const automationProps = [
    '__webdriver_evaluate',
    '__selenium_evaluate',
    '__webdriver_script_function',
    '__webdriver_script_func',
    '__webdriver_script_fn',
    '__fxdriver_evaluate',
    '__driver_unwrapped',
    '__webdriver_unwrapped',
    '__driver_evaluate',
    '__selenium_unwrapped',
    '__fxdriver_unwrapped',
    '_phantom',
    '__nightmare',
    '_selenium',
    'callPhantom',
    'callSelenium',
    'domAutomation',
    'domAutomationController'
  ];

  for (const prop of automationProps) {
    if (prop in win) return true;
  }

  // Check document for webdriver attribute
  if (document.documentElement.getAttribute('webdriver')) return true;

  return false;
}

/**
 * Detect headless browser
 */
function detectHeadless(): boolean {
  // Check for missing languages
  if (!navigator.languages || navigator.languages.length === 0) return true;

  // Check for Chrome headless specific
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes('headlesschrome')) return true;

  // Check for PhantomJS
  if ('callPhantom' in window || '_phantom' in window) return true;

  // Check for zero screen dimensions
  if (screen.width === 0 || screen.height === 0) return true;

  // Check for unusual screen properties
  if (window.outerWidth === 0 && window.outerHeight === 0) return true;

  // Chrome-specific: check for missing chrome object
  if (ua.includes('chrome') && !('chrome' in window)) return true;

  return false;
}

export type ScanStage = 'prepare' | 'collect' | 'analyze';

// Some browser APIs (e.g. enumerateDevices in a hidden tab) cannot be aborted.
// Bound the wait and close the cancellable collectors before returning.
async function collectWithDeadline(signal: AbortSignal) {
  signal.throwIfAborted();
  const collection = new AbortController();
  const cancel = () => collection.abort(signal.reason);
  signal.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(() => collection.abort(new Error('Browser collection timed out.')), 10_000);
  try {
    return await Promise.race([
      collectFingerprint(collection.signal),
      new Promise<never>((_, reject) => {
        collection.signal.addEventListener('abort', () => reject(collection.signal.reason), { once: true });
      })
    ]);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', cancel);
    collection.abort();
  }
}

/** Measure this browser and return the result without storing a report. */
export async function performScan(
  apiBase = '',
  onStage?: (stage: ScanStage) => void,
  signal = new AbortController().signal
): Promise<{ report: unknown; reading: BrowserFingerprint }> {
  signal.throwIfAborted();
  onStage?.('collect');
  const reading = await collectWithDeadline(signal);
  signal.throwIfAborted();
  onStage?.('analyze');
  const report = await collect(apiBase, reading, { save: false }, signal);
  signal.throwIfAborted();
  return { reading, report };
}

/** Store the readings of a finished scan as a new report. Only call this when the visitor asks for a link. */
export async function saveScan(apiBase: string, reading: BrowserFingerprint, ip: string): Promise<unknown> {
  return collect(apiBase, reading, { save: 'link', expected_ip: ip });
}

async function collect(
  apiBase: string,
  reading: BrowserFingerprint,
  mode: { save: false } | { save: 'link'; expected_ip: string },
  signal?: AbortSignal
): Promise<unknown> {
  // A tab can still hold readings from an earlier client version.
  const { visitor_id: _visitor, plugins: _plugins, ...signals } = reading as BrowserFingerprint & {
    visitor_id?: unknown;
    plugins?: unknown;
  };
  // A lost response can hide a completed save. Never replay a request automatically.
  const response = await requestTool<{ data?: unknown; message?: string }>(`${apiBase}/api/scan/collect`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...signals, ...mode, scan_id: crypto.randomUUID() })
  }, { timeoutMs: 20_000, signal }).catch(() => {
    throw new ScanServiceError('The connection to the scan service failed', false);
  });
  if (!response.ok || !response.data?.data) {
    throw new ScanServiceError(response.data?.message || 'The scan service did not answer', response.status >= 400 && response.status < 500);
  }
  return response.data.data;
}

export class ScanServiceError extends Error {
  constructor(message: string, readonly refused: boolean) {
    super(message);
  }
}
