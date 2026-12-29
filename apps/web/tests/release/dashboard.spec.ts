import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const live = process.env.CHECK_PRODUCTION === '1';
const main = (page: Page) => page.getByRole('main');
const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test('local checks and filtered demo expose evidence without starting any report', async ({ page }, info) => {
  const api: string[] = [];
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.name));
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/api/')) api.push(path);
  });
  await page.setViewportSize({ width: 1440, height: 920 });
  await page.goto('/');
  const area = main(page);
  const profile = area.getByRole('region', { name: 'Browser profile', exact: true });
  await expect(profile).toContainText('1440 × 920');
  if (live) await expect(area.getByRole('button', { name: 'Copy IP' })).toBeEnabled();
  const download = page.waitForEvent('download');
  await profile.getByRole('button', { name: 'Export JSON' }).click();
  const json = JSON.parse(await readFile(await (await download).path(), 'utf8'));
  expect(json.scope).toBe('local');
  expect(json.profile.Display).toBe('1440 × 920');
  expect(Object.keys(json.profile).join(' ')).not.toMatch(/\bIP\b|hash|scan_id/i);
  const strip = area.getByRole('region', { name: 'Fingerprint tests' });
  for (const label of ['Canvas', 'WebGL', 'Audio', 'Fonts']) {
    await strip.getByRole('button', { name: label, exact: true }).click();
    await expect(strip.getByText('Reading locally…')).toHaveCount(0);
    await expect(strip.getByRole('button', { name: 'Run again' })).toBeVisible();
  }
  await strip.getByRole('button', { name: 'Fonts', exact: true }).click();
  await area.getByRole('button', { name: 'View labeled demo' }).click();
  await expect(area.getByRole('status', { name: 'Demo report' })).toBeVisible();
  await expect(area.getByRole('img', { name: /Trust score: 50 out of 100/ })).toBeVisible();
  const signals = area.getByRole('region', { name: 'Signal summary' });
  await expect(signals.locator('details')).toHaveCount(21);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath('demo-desktop.png'), scale: 'css' });
  await signals.getByRole('button', { name: /^Review/ }).click();
  await expect(signals.getByRole('button', { name: /^Review/ })).toHaveAttribute('aria-pressed', 'true');
  const filtered = await signals.locator('details').count();
  expect(filtered).toBeGreaterThan(0);
  expect(filtered).toBeLessThan(21);
  await signals.locator('summary').first().click();
  await expect(signals.locator('details[open]')).toHaveCount(1);
  await expect(signals.getByRole('link')).toHaveCount(0);
  await signals.getByRole('button', { name: /^All/ }).click();
  await page.setViewportSize({ width: 320, height: 740 });
  await fits(page);
  await signals.evaluate(element => element.scrollIntoView({ block: 'start' }));
  await page.screenshot({ path: info.outputPath('signals-mobile.png'), scale: 'css' });
  await area.getByRole('button', { name: 'Close demo' }).click();
  await expect(area.getByRole('region', { name: 'Signal summary' })).toHaveCount(0);
  await expect(profile).toContainText('320 × 740');
  expect(api).toEqual([]);
  expect(errors).toEqual([]);
});

test('search, mobile menu and tool links lead to real checks', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 920 });
  await page.goto('/');
  await expect(main(page).getByRole('button', { name: 'Start live scan' })).toBeEnabled();
  await page.keyboard.press('/');
  const search = page.getByRole('searchbox', { name: 'Search tests' });
  await expect(search).toBeFocused();
  await search.fill('does-not-exist');
  await expect(page.getByText(/No matches/)).toBeVisible();
  await search.fill('canvas');
  await search.press('Enter');
  await expect(page).toHaveURL(/\/#canvas$/);
  await expect(main(page).locator('#canvas')).toBeInViewport();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Search tests' }).click();
  await expect(search).toBeFocused();
  await search.fill('dns');
  const nav = page.getByRole('navigation', { name: 'Browser tests' });
  await expect(nav.getByRole('link', { name: 'DNS leak test' })).toHaveAttribute('href', '/tools/leak-test#dns');
  await search.press('Escape');
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeFocused();
  await page.goto('/tools');
  const directory = main(page).getByRole('navigation', { name: 'Security tools' });
  await expect(directory.getByRole('link', { name: 'IP Intelligence', exact: true })).toHaveAccessibleDescription(/geolocation, ASN/);
  await expect(directory.getByRole('link', { name: 'WebRTC & DNS Leak Test', exact: true })).toHaveAccessibleDescription(/WebRTC IP evidence/);
  await fits(page);
  if (!live) await page.screenshot({ path: info.outputPath('tools-mobile.png'), scale: 'css' });
  await directory.locator('a[href="/tools/leak-test#dns"]').click();
  await expect(page).toHaveURL(/\/tools\/leak-test#dns$/);
  await expect(main(page).getByRole('region', { name: 'DNS leak result' })).toBeInViewport();
  await expect(main(page).getByText('3 of 3 finished')).toBeVisible({ timeout: 35_000 });
  await fits(page);
  await page.setViewportSize({ width: 1440, height: 920 });
  await fits(page);
});

test('printable guidance stays consistent across the dashboard and public guides', async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/knowledge/privacy');
  const date = await main(page).locator('time').getAttribute('datetime');
  expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  await expect(main(page).getByText(/Selecting Canvas/)).toBeVisible();
  await fits(page);
  for (const path of ['/llms.txt', '/index.md']) {
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    expect(await response.text()).toContain('Updated ' + date);
  }
  await page.goto('/tools/pdf-gen');
  await expect(main(page).locator('time')).toHaveAttribute('datetime', date!);
  await expect(main(page)).toContainText('No live report in this tab');
});
