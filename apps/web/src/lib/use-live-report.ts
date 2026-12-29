'use client';

import { skipToken, useQuery, useMutation, useIsMutating, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import type { ScanStage } from './fingerprint';
import { requestTool } from './tool-request';
import type { ScanReport } from '@browserscan/types';
import { isReportId } from './report-link';
import { PUBLIC_WORKER_ORIGIN } from './env.client';

const workerOrigin = typeof window !== 'undefined' ? PUBLIC_WORKER_ORIGIN : '';

/**
 * Fetch a specific scan by ID
 */
async function fetchScan(scanId: string, signal: AbortSignal): Promise<ScanReport> {
  const endpoint = workerOrigin ? `${workerOrigin}/api/scan/${scanId}` : `/api/scan/${scanId}`;
  const res = await requestTool<{ data?: unknown }>(endpoint, { cache: 'no-store' }, { signal });
  if (!res.ok) throw new Error('Scan not found');
  const report = completeReport(res.data?.data);
  if (report.meta.scan_id !== scanId) throw new Error('The requested report could not be verified.');
  return report;
}

type Reading = import('./fingerprint').BrowserFingerprint;

function completeReport(value: unknown): ScanReport {
  const report = value as ScanReport | undefined;
  if (!report || !isReportId(report.meta?.scan_id) || !report.identity || !report.network ||
      !report.fingerprint || !report.consistency || !Number.isFinite(report.score?.total)) {
    throw new Error('The scan service returned an incomplete report.');
  }
  return report;
}

/** One finished scan. Report and readings always belong together, and `run` tells scans apart. */
type Session = {
  run: string;
  completedAt: number;
  report: ScanReport;
  reading: Reading;
  previous?: ScanReport;
  history: ScanReport[];
};
const SESSION = ['scan-session'];
const SAVE = ['save-report'];

/** The scan completed in this tab. Memory only. A shared IP cannot identify a visitor. */
export function useScanSession() {
  return useQuery<Session>({ queryKey: SESSION, queryFn: skipToken, gcTime: Infinity });
}

const currentReport = (session: Session) => session.report;

export function useLiveReport() {
  return useQuery<Session, Error, ScanReport>({ queryKey: SESSION, queryFn: skipToken, gcTime: Infinity, select: currentReport });
}

export function useScanTrigger() {
  const queryClient = useQueryClient();
  const saving = useIsMutating({ mutationKey: SAVE }) > 0;
  const active = useRef<AbortController | null>(null);
  const [scanStage, setScanStage] = useState<ScanStage | null>(null);
  const [scanStopped, setScanStopped] = useState(false);

  useEffect(() => () => {
    active.current?.abort();
    active.current = null;
  }, []);

  const mutation = useMutation({
    networkMode: 'always',
    gcTime: 0,
    retry: false,
    mutationFn: async (controller: AbortController) => {
      const { performScan } = await import('./fingerprint');
      const { report, reading } = await performScan(workerOrigin, setScanStage, controller.signal);
      controller.signal.throwIfAborted();
      return { report: completeReport(report), reading };
    },
    onSuccess: ({ report, reading }, controller) => {
      if (controller.signal.aborted || active.current !== controller) return;
      // Only the latest result retains its readings for an explicit link request.
      queryClient.setQueryData<Session>(SESSION, before => ({
        run: crypto.randomUUID(), completedAt: Date.now(), report, reading, previous: before?.report,
        history: before ? [before.report, ...(before.history ?? [])].slice(0, 4) : []
      }));
    },
    onSettled: (_data, _error, controller) => {
      if (active.current !== controller) return;
      active.current = null;
      setScanStage(null);
    }
  });

  function mutate(_variables?: void, options?: { onSuccess?: () => void }) {
    if (active.current || queryClient.isMutating({ mutationKey: SAVE })) return;
    const controller = new AbortController();
    active.current = controller;
    setScanStopped(false);
    setScanStage('prepare');
    mutation.mutate(controller, {
      onSuccess: () => { if (!controller.signal.aborted) options?.onSuccess?.(); }
    });
  }

  function reset() {
    active.current?.abort();
    active.current = null;
    mutation.reset();
    setScanStage(null);
  }

  function stopScan() {
    if (!active.current) return;
    reset();
    setScanStopped(true);
  }

  function clearScans() {
    if (queryClient.isMutating({ mutationKey: SAVE })) return;
    reset();
    setScanStopped(false);
    // Reset the mounted query as well as its cache. No report is read or deleted remotely.
    void queryClient.resetQueries({ queryKey: SESSION, exact: true });
  }

  return {
    mutate, stopScan, clearScans, scanStage, scanStopped, saving,
    isPending: mutation.isPending, isError: mutation.isError, error: mutation.error
  };
}

/** Store the scan in this tab as a shareable report, then show exactly the stored copy. */
export function useSaveReport(reportId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: SAVE,
    gcTime: 0,
    networkMode: 'always',
    retry: false,
    mutationFn: async () => {
      const session = queryClient.getQueryData<Session>(SESSION);
      if (!session || session.report.meta.saved !== false || (reportId && reportId !== session.report.meta.scan_id)) {
        throw new Error('Select the current scan before creating a link');
      }
      const { saveScan, ScanServiceError } = await import('./fingerprint');
      if (queryClient.getQueryData<Session>(SESSION)?.run !== session.run) {
        throw new Error('The current scan changed before saving');
      }
      const saved = await saveScan(workerOrigin, session.reading, session.report.identity.ip);
      try {
        const report = completeReport(saved);
        if (report.meta.saved === false || report.meta.scan_id === session.report.meta.scan_id) {
          throw new Error('Invalid saved report');
        }
        return { run: session.run, report };
      } catch {
        throw new ScanServiceError('The saved copy could not be verified', false);
      }
    },
    // A scan finished in the meantime stays on screen.
    onSuccess: ({ run, report }) => queryClient.setQueryData<Session>(SESSION, now => now?.run === run ? { ...now, report } : now)
  });
}

/**
 * Hook to fetch a specific scan by ID
 */
export function useScanById(scanId: string | null) {
  return useQuery({
    queryKey: ['scan', scanId],
    queryFn: ({ signal }) => isReportId(scanId) ? fetchScan(scanId, signal) : Promise.reject(new Error('No scan ID')),
    enabled: isReportId(scanId),
    retry: false
  });
}
