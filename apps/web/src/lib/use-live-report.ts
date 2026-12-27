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

/**
 * Start a new scan and collect fingerprints
 */
async function performNewScan(): Promise<ScanReport> {
  // Dynamically import fingerprint module (client-side only)
  const { performScan } = await import('./fingerprint');
  const result = await performScan(workerOrigin);
  const report = result.report as ScanReport | undefined;
  if (!report || !isReportId(report.meta?.scan_id) || report.meta.scan_id !== result.scan_id ||
      !report.identity || !report.network || !report.fingerprint || !report.consistency ||
      !Number.isFinite(report.score?.total)) {
    throw new Error('The scan service returned an incomplete report.');
  }
  return report;
}

/** Observe only scans completed in this page session. A shared IP cannot identify a visitor. */
export function useLiveReport() {
  return useQuery<ScanReport>({ queryKey: ['scan-report'], queryFn: skipToken });
}

/**
 * Hook to manually trigger a new scan
 */
export function useScanTrigger() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: performNewScan,
    onSuccess: (data) => {
      queryClient.setQueryData(['scan-report'], data);
    }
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
