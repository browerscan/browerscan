'use client';

import { skipToken, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ScanReport } from '@browserscan/types';
import { isReportId } from './report-link';
import { PUBLIC_WORKER_ORIGIN } from './env.client';

const workerOrigin = typeof window !== 'undefined' ? PUBLIC_WORKER_ORIGIN : '';

/**
 * Fetch a specific scan by ID
 */
async function fetchScan(scanId: string): Promise<ScanReport> {
  const endpoint = workerOrigin ? `${workerOrigin}/api/scan/${scanId}` : `/api/scan/${scanId}`;
  const res = await fetch(endpoint, { cache: 'no-store' });
  if (!res.ok) throw new Error('Scan not found');
  const json = await res.json() as { data: ScanReport };
  return json.data;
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
type Session = { run: string; report: ScanReport; reading: Reading; previous?: ScanReport };
const SESSION = ['scan-session'];

async function performNewScan() {
  // Dynamically import fingerprint module (client-side only)
  const { performScan } = await import('./fingerprint');
  const { report, reading } = await performScan(workerOrigin);
  return { report: completeReport(report), reading };
}

/** The scan completed in this tab. Memory only. A shared IP cannot identify a visitor. */
export function useScanSession() {
  return useQuery<Session>({ queryKey: SESSION, queryFn: skipToken, gcTime: Infinity });
}

const currentReport = (session: Session) => session.report;

export function useLiveReport() {
  return useQuery<Session, Error, ScanReport>({ queryKey: SESSION, queryFn: skipToken, gcTime: Infinity, select: currentReport });
}

/**
 * Hook to manually trigger a new scan
 */
export function useScanTrigger() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: performNewScan,
    onSuccess: ({ report, reading }) => {
      queryClient.setQueryData<Session>(SESSION, before => ({
        run: crypto.randomUUID(), report, reading, previous: before?.report
      }));
    }
  });
}

/** Store the scan in this tab as a shareable report, then show exactly the stored copy. */
export function useSaveReport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const session = queryClient.getQueryData<Session>(SESSION);
      if (!session) throw new Error('Scan again before creating a link');
      const { saveScan } = await import('./fingerprint');
      const report = completeReport(await saveScan(workerOrigin, session.reading, session.report.identity.ip));
      return { run: session.run, report };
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
    queryFn: () => scanId ? fetchScan(scanId) : Promise.reject('No scan ID'),
    enabled: !!scanId,
    retry: false
  });
}
