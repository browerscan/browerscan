import { expect, test, type Page } from '@playwright/test';

async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
}

test('browser and system tools', async ({ page }, info) => {
  let apiRequests = 0;
  page.on('request', request => {
    if (new URL(request.url()).pathname.startsWith('/api/')) apiRequests++;
  });
  const tools = [
    ['javascript', 'JavaScript', 'Running'],
    ['client-hints', 'Client Hints API', /^(Exposed|Not exposed)$/],
    ['features', 'WebAssembly', /^(Exposed|Not exposed)$/],
    ['do-not-track', 'Global Privacy Control', /^(Asserted \(true\)|Not asserted \(false\)|Not exposed)$/],
    ['timezone', 'UTC offset', /^UTC[+-]\d{2}:\d{2}$/]
  ] as const;
  const main = page.getByRole('main');
  for (const [path, field, value] of tools) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/tools/system/' + path);
    await expect(main.getByText('Local snapshot', { exact: true })).toBeVisible();
    const row = main.locator('dl > div').filter({ has: page.getByText(field, { exact: true }) });
    await expect(row.locator('dd').first()).toHaveText(value);
    await fits(page);
    await page.setViewportSize({ width: 320, height: 740 });
    await expect(row).toBeVisible();
    await fits(page);
    if (path === 'timezone') {
      await page.screenshot({
        path: info.outputPath('timezone-320.png'),
        mask: [main.locator('dd:first-of-type')],
        scale: 'css'
      });
    }
  }
  expect(apiRequests).toBe(0);
});

test('header privacy', async ({ page }) => {
  const path = '/api/tools/request-headers';
  const allowed = new Set([
    'accept', 'accept-language', 'user-agent', 'sec-ch-ua', 'sec-ch-ua-mobile',
    'sec-fetch-site', 'sec-fetch-mode', 'sec-fetch-dest', 'dnt', 'sec-gpc'
  ]);
  let requests = 0;
  page.on('request', request => {
    if (new URL(request.url()).pathname === path) requests++;
  });
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/tools/headers');
  const main = page.getByRole('main');
  const inspect = main.getByRole('button', { name: 'Inspect request headers', exact: true });
  const results = main.getByRole('region', { name: 'Request header results' });
  await expect(inspect).toBeEnabled();
  await expect(results).toHaveCount(0);
  expect(requests).toBe(0);
  const pending = page.waitForResponse(response =>
    response.request().method() === 'GET' && new URL(response.url()).pathname === path);
  await inspect.click();
  const response = await pending;
  expect(response.status()).toBe(200);
  expect(new URL(response.url()).origin).toBe(new URL(page.url()).origin);
  const policy = response.headers()['cache-control'];
  expect(policy).toMatch(/\bprivate\b/i);
  expect(policy).toMatch(/\bno-store\b/i);
  const data = (await response.json()).data;
  // Keep actual header values out of assertion messages and screenshots.
  expect(Object.keys(data).sort()).toEqual(['headers', 'omitted']);
  expect(Object.keys(data.headers).every(name => allowed.has(name))).toBe(true);
  expect(data.omitted.every((name: string) => allowed.has(name))).toBe(true);
  expect(Boolean(data.headers['user-agent'])).toBe(true);
  await expect(results).toBeVisible();
  await fits(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await fits(page);
  await main.getByRole('button', { name: 'Clear results' }).click();
  await expect(results).toHaveCount(0);
  await expect(inspect).toBeEnabled();
  expect(requests).toBe(1);
});

test('score trend', async ({ page, baseURL }, info) => {
  test.skip(process.env.CHECK_PRODUCTION === '1' || !baseURL || new URL(baseURL).hostname !== '127.0.0.1',
    'Only exercise repeated real scans in the loopback stack.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const trend = page.getByRole('region', { name: 'Scan trend', exact: true });
  const bars = trend.getByRole('listitem');
  const main = page.getByRole('main');
  await expect(trend.getByRole('list')).toBeVisible();
  await expect(bars).toHaveCount(0);
  const scores: number[] = [];
  for (const name of ['Start live scan', 'Re-Scan']) {
    const pending = page.waitForResponse(response =>
      response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/scan/collect');
    await main.getByRole('button', { name, exact: true }).click();
    const response = await pending;
    expect(new URL(response.url()).hostname).toBe('127.0.0.1');
    expect(response.request().postDataJSON().save).toBe(false);
    expect(response.ok()).toBe(true);
    const report = (await response.json()).data;
    expect(report.meta.saved).toBe(false);
    scores.push(report.score.total);
    await expect(bars).toHaveCount(scores.length);
    for (const [index, score] of scores.entries()) {
      await expect(bars.nth(index)).toHaveAccessibleName(new RegExp('score ' + score + ' out of 100'));
    }
  }
  const delta = scores[1] - scores[0];
  await expect(trend).toContainText((delta > 0 ? '+' : '') + delta + ' pts');
  await trend.screenshot({ path: info.outputPath('score-trend.png'), scale: 'css' });
  await main.getByText(/Recent checks \(2\)/).click();
  await main.getByRole('button', { name: 'Clear recent checks' }).click();
  await expect(bars).toHaveCount(0);
  await expect(trend.getByRole('list')).toBeVisible();
});

test('instrument panels keep coverage independent of filters and open a reading by segment', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.goto('/');
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'View labeled demo' }).click();
  const summary = main.getByRole('region', { name: 'Signal summary' });
  const coverage = summary.getByText(/^\d+%$/);
  await expect(coverage).toHaveCount(3);
  const ratios = await summary.getByText(/^\d+\/\d+ available$/).allTextContents();
  const percentages = ratios.map(text => {
    const [measured, total] = text.split(' ')[0].split('/').map(Number);
    return Math.round(measured / total * 100) + '%';
  });
  expect(await coverage.allTextContents()).toEqual(percentages);
  await expect(summary.getByRole('button', { name: /^Open reading/ })).toHaveCount(21);
  await expect(page.getByRole('region', { name: 'Scan trend' }).getByRole('listitem')).toHaveCount(0);
  await summary.evaluate(node => node.scrollIntoView({ block: 'start' }));
  await page.screenshot({ path: info.outputPath('panels-desktop.png'), scale: 'css' });
  await summary.getByRole('button', { name: /^Review/ }).click();
  expect(await coverage.allTextContents()).toEqual(percentages);
  const segment = summary.getByRole('button', { name: /^Open reading: Public IP/ });
  await segment.click();
  await expect(summary.getByRole('button', { name: /^All/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(summary.locator('details[open] summary')).toContainText('Public IP');
  await expect(summary.locator('details[open] summary')).toBeFocused();
  await page.setViewportSize({ width: 390, height: 844 });
  await fits(page);
  await summary.evaluate(node => node.scrollIntoView({ block: 'start' }));
  await page.screenshot({ path: info.outputPath('panels-mobile.png'), scale: 'css' });
  await page.setViewportSize({ width: 320, height: 740 });
  await fits(page);
  const chat = summary.getByRole('button', { name: 'Open AI chat assistant' });
  await chat.click();
  const dialog = page.getByRole('dialog', { name: 'AI Assistant' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('textbox').press('Escape');
  await expect(chat).toBeFocused();
  await summary.getByRole('region', { name: 'Fingerprint signals' }).evaluate(el => el.scrollIntoView({ block: 'center' }));
  await expect(chat).not.toBeInViewport();
  await page.screenshot({ path: info.outputPath('fingerprint-320.png'), scale: 'css' });
});
