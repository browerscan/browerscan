import { test, expect, type Page } from '@playwright/test';
import type { ScanReport } from '@browserscan/types';
import { sampleReport } from '../../src/lib/sample-report';

/** Isolated answers for the scan service, so no real report is created. */
async function scanService(page: Page) {
  const calls: Array<{ save: unknown; expected?: string }> = [];
  const starts: string[] = [];
  await page.route('**/api/scan/start', route => { starts.push(route.request().method()); return route.abort(); });
  await page.route('**/api/scan/collect', async route => {
    const body = route.request().postDataJSON() as { save: unknown; expected_ip?: string };
    calls.push({ save: body.save, expected: body.expected_ip });
    const report: ScanReport = structuredClone(sampleReport);
    report.meta = { ...report.meta, scan_id: crypto.randomUUID(), timestamp: 1_790_000_000 + calls.length * 60, ...(body.save === false ? { saved: false as const } : {}) };
    if (calls.length > 1) {
      report.score = { ...report.score, total: 75, grade: 'B', verdict: 'Moderate Risk', deductions: report.score.deductions.filter(d => d.code !== 'WEBRTC_LEAK') };
      report.network.leaks.webrtc = { status: 'UNKNOWN', ip: '', region: '', reason: 'WebRTC showed no public address.' };
    }
    await route.fulfill({ json: { status: 'ok', data: report } });
  });
  return { calls, starts };
}

test('a scan stays in the tab, explains each finding and compares a second run', async ({ page }) => {
  test.setTimeout(60_000);
  const { calls, starts } = await scanService(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Start live scan' }).click();
  await expect(page.getByRole('heading', { name: '3 things to look at' })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/This result is only in this tab/)).toBeVisible();
  await expect(page.getByText('What you can do').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: /changed since your last scan/ })).toHaveCount(0);

  await page.getByRole('button', { name: 'Re-Scan' }).click();
  await expect(page.getByRole('heading', { name: '2 values changed since your last scan' })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/^Not measured this time:/)).toBeVisible();
  await expect(page.getByText(/^Gone:/)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: '2 things to look at' })).toBeVisible();
  expect(calls.map(c => c.save)).toEqual([false, false]);
  expect(starts).toEqual([]);
});

test('a report is stored only after the visitor confirms a share link', async ({ page }) => {
  test.setTimeout(60_000);
  const { calls } = await scanService(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Start live scan' }).click();
  await page.getByRole('button', { name: 'Share Link' }).click({ timeout: 20_000 });
  await expect(page.getByText(/automatic deletion is unconfirmed/i).first()).toBeVisible();
  expect(calls).toHaveLength(1);
  await page.getByRole('button', { name: 'Save and create link' }).click();
  await expect(page.getByRole('button', { name: 'Copy report link' })).toBeVisible();
  expect(calls[1]).toEqual({ save: 'link', expected: sampleReport.identity.ip });
  // The stored copy differs in this fixture. The page must show what the link opens.
  await expect(page.getByText(/This is the copy you saved with a link/)).toBeVisible();
  await expect(page.getByRole('img', { name: /Trust score: 75 out of 100/ })).toBeVisible();
});
