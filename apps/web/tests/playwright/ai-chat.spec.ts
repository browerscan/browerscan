import { test, expect } from '@playwright/test';

test.describe('AI Chat Widget', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'View labeled demo' }).click();
    await expect(page.getByText('DEMO DATA', { exact: true })).toBeVisible();
  });

  test('chat button appears with the demo', async ({ page }) => {
    // Button should be visible
    const button = page.locator('button[aria-label="Open AI chat assistant"]');
    await expect(button).toBeVisible();

    // Should have fingerprint icon
    await expect(button.locator('svg')).toBeVisible();
  });

  test('chat stays beside the signal title and clear of readings on a narrow phone', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    const summary = page.getByRole('region', { name: 'Signal summary' });
    const launcher = summary.getByRole('button', { name: 'Open AI chat assistant' });
    await launcher.scrollIntoViewIfNeeded();
    await expect(launcher).toBeInViewport({ ratio: 1 });
    const title = await summary.getByRole('heading', { name: 'Signal summary' }).boundingBox();
    const button = await launcher.boundingBox();
    expect(button!.x).toBeGreaterThanOrEqual(title!.x + title!.width);
    expect(button!.y).toBeLessThan(title!.y + title!.height);
    await summary.getByRole('region', { name: 'Network signals' }).evaluate(el => el.scrollIntoView());
    await expect(launcher).not.toBeInViewport();
  });

  test('opens chat window on click', async ({ page }) => {
    const button = page.locator('button[aria-label="Open AI chat assistant"]');
    await button.click();

    // Chat window should appear
    await expect(page.locator('text=AI Assistant')).toBeVisible();
    await expect(page.locator('text=Get started with a question:')).toBeVisible();

    // Button should be hidden
    await expect(button).not.toBeVisible();
  });

  test('quick-start questions are displayed', async ({ page }) => {
    const button = page.locator('button[aria-label="Open AI chat assistant"]');
    await button.click();

    // All four quick-start questions should be visible
    await expect(page.locator('text=How do I read a fingerprint report?')).toBeVisible();
    await expect(page.locator('text=What makes a fingerprint unique?')).toBeVisible();
    await expect(page.locator('text=What are the biggest privacy risks?')).toBeVisible();
    await expect(page.locator('text=How can I improve my privacy?')).toBeVisible();
  });

  test('keeps report identifiers and links out of chat', async ({ page }) => {
    await page.getByRole('button', { name: 'Open AI chat assistant' }).click();
    await expect(page.locator('form').getByText(/OpenRouter and its model provider/)).toBeVisible();
    const requests: string[] = [];
    page.on('request', request => {
      if (request.url().endsWith('/api/ai/chat')) requests.push(request.method());
    });
    const input = page.getByPlaceholder('Ask about your fingerprint...');
    await input.fill('/report?id=' + crypto.randomUUID());
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByText(/Remove report links/)).toBeVisible();
    expect(requests).toEqual([]);
  });

  test('sends only the chosen question and recent text', async ({ page }) => {
    await page.getByRole('button', { name: 'Open AI chat assistant' }).click();
    const panel = page.locator('div.fixed').filter({ hasText: 'General guidance.' });
    await expect(panel).toHaveCSS('opacity', '1');
    await panel.screenshot({ path: test.info().outputPath('chat.png') });
    const question = 'How do I read a fingerprint report?';
    const request = page.waitForRequest('**/api/ai/chat');
    await page.getByRole('button', { name: question }).click();
    const sent = await request;
    expect(sent.postDataJSON()).toEqual({ message: question, history: [] });
    // Chromium can expose an omitted Referer as an empty string.
    expect((await sent.headerValue('referer')) ?? '').toBe('');
  });

  test('allows custom questions without attaching a report', async ({ page }) => {
    await page.getByRole('button', { name: 'Open AI chat assistant' }).click();
    const message = 'How does WebRTC work?';
    await page.getByPlaceholder('Ask about your fingerprint...').fill(message);
    const request = page.waitForRequest('**/api/ai/chat');
    await page.getByRole('button', { name: 'Send message' }).click();
    expect((await request).postDataJSON()).toEqual({ message, history: [] });
  });

  test('closes chat window on close button click', async ({ page }) => {
    const button = page.locator('button[aria-label="Open AI chat assistant"]');
    await button.click();

    // Chat window should be open
    await expect(page.locator('text=AI Assistant')).toBeVisible();

    // Click close button
    const closeButton = page.locator('button[aria-label="Close chat"]');
    await closeButton.click();

    // Chat window should be closed
    await expect(page.locator('text=AI Assistant')).not.toBeVisible();

    // Button should be visible again
    await expect(button).toBeVisible();
  });

  test('input has max length validation', async ({ page }) => {
    const button = page.locator('button[aria-label="Open AI chat assistant"]');
    await button.click();

    const input = page.locator('input[placeholder="Ask about your fingerprint..."]');

    // Check maxLength attribute
    await expect(input).toHaveAttribute('maxLength', '2000');
  });

  test('send button is disabled when input is empty', async ({ page }) => {
    const button = page.locator('button[aria-label="Open AI chat assistant"]');
    await button.click();

    const input = page.locator('input[placeholder="Ask about your fingerprint..."]');
    const sendButton = page.locator('button[aria-label="Send message"]');

    // Empty input - send button disabled
    await expect(sendButton).toBeDisabled();

    // Type something
    await input.fill('test');
    await expect(sendButton).toBeEnabled();

    // Clear input
    await input.clear();
    await expect(sendButton).toBeDisabled();
  });
});

test('explains report access before the initial scan and rescan', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const scans: string[] = [];
  page.on('request', request => {
    if (new URL(request.url()).pathname.startsWith('/api/')) scans.push(request.method());
  });
  const response = await page.goto('/');
  expect(await response!.text()).toContain('We save a report only if you create a share link');
  const notice = page.getByText(/A scan sends your IP address and browser readings/);
  await expect(notice).toBeVisible();
  await expect(notice).toContainText('your IP to lookup and WebRTC services');
  await expect(notice).toContainText('The result stays in this tab');
  await expect(page.getByRole('button', { name: 'Start live scan' })).toBeVisible();
  expect(await notice.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await expect(page.getByText(/The demo makes no measurements/)).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: 'View labeled demo' })).toBeInViewport({ ratio: 1 });
  await page.screenshot({ mask: [page.locator('[data-private]')], path: test.info().outputPath('scan.png') });
  await page.getByRole('button', { name: 'View labeled demo' }).click();
  await expect(page.getByRole('button', { name: 'Start Scan' })).toBeVisible();
  await expect(page.getByText(/Start Scan measures this browser/)).toBeVisible();
  await expect(notice).toBeVisible();
  await notice.getByRole('link').click();
  await expect(page).toHaveURL(/\/knowledge\/privacy$/);
  await expect(page.getByText(/Clearing browser data does not delete server records/)).toBeVisible();
  await expect(page.getByText(/BrowserScan does not attach a report/)).toBeVisible();
  await expect(page.locator('article')).not.toContainText(/30 days|7 days|never store it in plain text/i);
  expect(await page.locator('article').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.screenshot({ path: test.info().outputPath('privacy.png'), fullPage: true });
  expect(scans).toEqual([]);
});

test('rejects invalid chat before any provider call', async ({ request }) => {
  const response = await request.post('/api/ai/chat', { data: { message: '', history: [] } });
  expect(response.status()).toBe(400);
  expect((await response.json()).error.code).toBe('VALIDATION_ERROR');
});

test('public guide and safe choices work without client scripts', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const page = await context.newPage();
  try {
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Start live scan' })).toBeDisabled();
    await expect(page.getByRole('heading', { name: 'Your public IP address' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Copy IP' })).toBeDisabled();
    await expect(page.locator('[data-private="ip"]')).toHaveCount(0);
    await expect(page.getByText(/An assistant can explain/)).toBeVisible();
    await expect(page.getByText(/We save a report only if you create a share link/)).toBeVisible();
    await expect(page.getByText(/The demo makes no measurements/)).toBeVisible();
    await page.getByRole('link', { name: 'Read as Markdown' }).click();
    await expect(page).toHaveURL(/index\.md$/);
    await expect(page.locator('body')).toContainText('What if a scan fails?');
  } finally {
    await context.close();
  }
});

test('discovery and first render agree on identity, privacy and canonical URLs', async ({ page, request }) => {
  const reads: string[] = [];
  page.on('request', r => {
    if (new URL(r.url()).pathname.startsWith('/api/')) reads.push(r.method());
  });
  const response = await page.goto('/');
  const html = await response!.text();
  expect(html).toContain('application/ld+json');
  expect(html).toContain('What can an assistant do?');
  await expect(page.getByRole('button', { name: 'Start live scan' })).toBeEnabled();
  await expect(page.locator('link[rel="canonical"]')).toHaveJSProperty('href', 'https://browserscan.org/');
  await expect(page.locator('link[type="text/markdown"]')).toHaveAttribute('href', /\/index\.md$/);
  await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute('content', 'BrowserScan');
  const graph = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent() ?? '')['@graph'];
  expect(graph.filter((entity: { '@type': string }) => entity['@type'] === 'WebSite')).toEqual([
    expect.objectContaining({ name: 'BrowserScan', url: 'https://browserscan.org/' })
  ]);
  await page.screenshot({ mask: [page.locator('[data-private]')], path: test.info().outputPath('desktop.png') });
  for (const [path, mime, words] of [
    ['/llms.txt', 'text/plain', '# BrowserScan'],
    ['/index.md', 'text/markdown', 'The demo makes no measurements'],
    ['/robots.txt', 'text/plain', 'Disallow: /report'],
    ['/sitemap.xml', 'xml', 'https://browserscan.org/knowledge/privacy']
  ]) {
    const r = await request.get(path);
    expect(r.status()).toBe(200);
    expect(r.headers()['content-type']).toContain(mime);
    expect(await r.text()).toContain(words);
  }
  await page.goto('/report/network');
  await expect(page.getByRole('status', { name: 'No scan data' })).toBeVisible();
  expect(reads).toEqual([]);
});

test('public print guidance agrees before JavaScript and distinguishes saving from deletion', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const requests: string[] = [];
  page.on('request', r => {
    if (new URL(r.url()).pathname.startsWith('/api/')) requests.push(r.method());
  });
  try {
    const facts = [
      'Only a completed live scan can be printed.', 'A demo cannot be exported.',
      'same tab and browser session', 'No live report in this tab', 'Review scan options',
      'Generate PDF Report', 'Save as PDF', 'print view in your browser',
      'do not fetch the report again, upload it or save a new server copy',
      'A live scan is not saved unless you create a share link.', 'Removal of those copies is unconfirmed.',
      'Automatic deletion is unconfirmed.', 'Keep the file private.'
    ];
    for (const path of ['/tools/pdf-gen', '/knowledge/privacy']) {
      const response = await page.goto(path);
      expect(response!.status()).toBe(200);
      const main = page.getByRole('main');
      for (const fact of facts) await expect(main).toContainText(fact);
      await expect(main).not.toContainText(/30 days|deleted automatically|automatically deleted/i);
      await expect(main.getByRole('link', { name: 'Review scan options', exact: true })).toHaveAttribute('href', '/');
      await expect(main.locator('time')).toHaveAttribute('datetime', /\d{4}-\d{2}-\d{2}/);
      expect(await main.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
    const date = await page.getByRole('main').locator('time').getAttribute('datetime');
    for (const path of ['/index.md', '/llms.txt']) {
      const response = await context.request.get(path);
      expect(response.status()).toBe(200);
      const text = await response.text();
      expect(text).toContain('Updated ' + date);
      for (const fact of facts) expect(text).toContain(fact);
      expect(text).not.toMatch(/30 days|deleted automatically|automatically deleted/i);
      for (const target of ['/', '/knowledge/privacy', '/tools/pdf-gen']) {
        expect(text).toContain('(https://browserscan.org' + target + ')');
      }
    }
    expect(requests).toEqual([]);
  } finally {
    await context.close();
  }
});

test('guidance has bounded freshness without changing static asset or print caching', async ({ request }) => {
  const results: Record<string, string> = {};
  for (const path of ['/tools/pdf-gen', '/knowledge/privacy', '/llms.txt', '/index.md']) {
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    results[path] = response.headers()['cache-control'] ?? '';
  }
  expect(results).toEqual({
    '/tools/pdf-gen': 'public, max-age=300, must-revalidate',
    '/knowledge/privacy': 'public, max-age=300, must-revalidate',
    '/llms.txt': 'public, max-age=300, must-revalidate',
    '/index.md': 'public, max-age=300, must-revalidate'
  });
  const page = await request.get('/');
  const css = (await page.text()).match(/href="(\/_next\/static\/[^"]+\.css)"/);
  expect(css).toBeTruthy();
  const asset = await request.get(css![1]);
  expect(asset.status()).toBe(200);
  expect(asset.headers()['cache-control']).toContain('immutable');
  const print = await request.get('/api/scan/not-a-report/pdf');
  expect(print.status()).toBe(404);
  const directives = print.headers()['cache-control'].split(',').map(value => value.trim());
  expect(directives).toEqual(expect.arrayContaining(['private', 'no-store']));
  expect(directives.some(value => /^(public|s-maxage|immutable)\b/.test(value))).toBe(false);
});
