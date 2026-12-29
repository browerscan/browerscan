import { expect, test, type Page } from '@playwright/test';

const live = process.env.CHECK_PRODUCTION === '1';
const start = (page: Page) => page.getByRole('button', { name: 'Start live scan', exact: true });
const rescan = (page: Page) => page.getByRole('button', { name: 'Re-Scan', exact: true });

async function measure(page: Page, button: ReturnType<typeof start>) {
  const result = page.waitForResponse(response => response.request().method() === 'POST' &&
    new URL(response.url()).pathname === '/api/scan/collect', { timeout: 35_000 });
  await button.click();
  const response = await result;
  const input = response.request().postDataJSON();
  expect(input.save).toBe(false);
  expect(Object.hasOwn(input, 'plugins')).toBe(false);
  expect(Object.hasOwn(input, 'visitor_id')).toBe(false);
  expect(response.ok()).toBe(true);
  const data = (await response.json()).data;
  expect(data.meta.saved).toBe(false);
  await expect(page.locator('#scan-result')).toBeVisible();
  await expect(rescan(page)).toBeEnabled();
  await expect(page.getByText(/This result is only in this tab/)).toBeVisible();
}

async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

test('canonical dashboard and explicit scan work on desktop and phone', async ({ browser, page }, info) => {
  const writes: string[] = [];
  page.on('request', req => {
    if (req.method() === 'POST' && req.url().includes('/api/scan/')) writes.push(new URL(req.url()).pathname);
  });
  for (const width of [1440, 390]) {
    const viewport = { width, height: width === 390 ? 844 : 900 };
    const staticPage = await browser.newPage({ baseURL: info.project.use.baseURL, viewport, javaScriptEnabled: false });
    const response = await staticPage.goto('/');
    expect(response?.status()).toBe(200);
    expect(await response!.text()).toContain('VPN before/after');
    await expect(staticPage.getByRole('heading', { name: 'Your public IP address' })).toBeVisible();
    await expect(start(staticPage)).toBeDisabled();
    const first = await start(staticPage).boundingBox();
    await staticPage.close();

    await page.setViewportSize(viewport);
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('radio', { name: 'Current check' })).toBeChecked();
    await expect(start(page)).toBeEnabled();
    await expect(start(page)).toBeInViewport();
    await expect(page.getByText('View labeled demo', { exact: true })).toBeInViewport();
    await fits(page);
    expect(writes).toHaveLength(0);
    const settled = await start(page).boundingBox();
    expect(first?.width).toBeCloseTo(settled!.width, 0);
    if (!live) await page.screenshot({ path: info.outputPath(`home-${width}.png`), scale: 'css' });
  }
  await measure(page, start(page));
  expect(writes).toEqual(['/api/scan/collect']);
  await expect(page.getByText(/Recent checks \(1\)/)).toBeVisible();
  await fits(page);
  const popup = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Export PDF', exact: true }).click();
  const print = await popup;
  await expect(print).toHaveURL(/^blob:/);
  await expect(print.locator('body')).toContainText('BrowserScan');
  await print.close();
  await page.goto('/knowledge/privacy');
  await expect(page.getByText(/The scan sends no plugin list/)).toBeVisible();
  await fits(page);
  await page.goto('/tools/leak-test');
  await expect(page.getByText(/DNS/i).first()).toBeVisible();
});

test('tab-only history and pinned comparisons use real readings', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByText('Settings change', { exact: true }).click();
  await measure(page, page.getByRole('button', { name: 'Scan baseline' }));
  for (const width of [365, 320]) {
    await page.setViewportSize({ width, height: 740 });
    await measure(page, rescan(page));
    await expect(page.locator('#compare-heading')).toContainText('selected baseline');
    const row = page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: 'Screen', exact: true }) });
    await expect(row).toContainText('390x844');
    await expect(row).toContainText(width + 'x740');
    await fits(page);
  }
  const changes = page.getByRole('checkbox', { name: 'Changes only' });
  await changes.uncheck();
  await expect(page.getByRole('rowheader', { name: 'VPN', exact: true })).toBeVisible();
  await changes.check();
  const history = page.getByText(/Recent checks \(3\)/);
  await history.click();
  const panel = page.locator('details').filter({ has: history }).first();
  await panel.getByRole('button', { name: 'Open', exact: true }).first().click();
  await expect(page.getByRole('region', { name: 'Earlier check' })).toBeVisible();
  await panel.getByRole('button', { name: 'Close', exact: true }).click();
  await fits(page);
  await history.scrollIntoViewIfNeeded();
  if (!live) await page.screenshot({ path: info.outputPath('history-320.png'), scale: 'css' });
  await panel.getByRole('button', { name: 'Compare', exact: true }).first().click();
  await expect(page.getByRole('table', { name: 'Browser scan comparison' })).toContainText('365x740');
  await history.click();
  await page.getByRole('button', { name: 'Clear recent checks' }).click();
  await expect(page.locator('#scan-result')).toHaveCount(0);
  await expect(page.getByText(/Checks cleared from this tab/)).toBeVisible();
});

test('stop a pending rescan, keep the result and block report data in chat', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 510 });
  await page.goto('/');
  await measure(page, start(page));
  let resume!: () => void;
  const pending = new Promise<void>(resolve => { resume = resolve; });
  await page.route('**/api/scan/collect', async route => {
    if (route.request().method() === 'POST') await pending;
    await route.continue();
  });
  try {
    const sending = page.waitForRequest(req => req.method() === 'POST' && req.url().endsWith('/api/scan/collect'));
    await rescan(page).click();
    await sending;
    await page.getByRole('button', { name: 'Stop scan' }).click();
    await expect(page.getByText(/Scan stopped. No report was saved/)).toBeVisible();
  } finally {
    resume();
    await page.unrouteAll({ behavior: 'wait' });
  }
  await expect(page.getByText(/Recent checks \(1\)/)).toBeVisible();
  let chats = 0;
  page.on('request', req => { if (req.url().includes('/api/ai/chat')) chats++; });
  const chat = page.getByRole('button', { name: 'Open AI chat assistant' });
  await chat.click();
  const dialog = page.getByRole('dialog', { name: 'AI Assistant' });
  const input = dialog.getByRole('textbox');
  const message = '/report?id=' + crypto.randomUUID();
  await input.fill(message);
  await dialog.getByRole('button', { name: 'Send message' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Remove report links');
  await expect(input).toHaveValue(message);
  expect(chats).toBe(0);
  await input.press('Escape');
  await expect(chat).toBeFocused();
});

test('a saved link stays private until a deliberate read', async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 480 });
  const id = crypto.randomUUID();
  const reads: string[] = [];
  page.on('request', req => { if (req.url().includes('/api/scan/')) reads.push(req.method()); });
  await page.goto('/report?id=' + id);
  await expect(page.getByRole('heading', { name: 'Saved report link' })).toBeVisible();
  const header = page.getByRole('banner').first();
  await header.getByRole('button', { name: 'Open menu' }).click();
  await expect(header.getByRole('link', { name: /Export/ })).toHaveAttribute('href', '/report?id=' + id + '#saved-report');
  await page.keyboard.press('Escape');
  await expect(header.getByRole('button', { name: 'Open menu' })).toBeFocused();
  const response = await page.goto('/tools/pdf-gen?id=');
  expect(response!.headers()['referrer-policy']).toContain('no-referrer');
  await expect(page.getByRole('heading', { name: 'Invalid report link' })).toBeVisible();
  expect(reads).toEqual([]);
});
