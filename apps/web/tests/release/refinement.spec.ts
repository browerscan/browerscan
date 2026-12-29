import { expect, test, type Page } from '@playwright/test';

function countApiRequests(page: Page) {
  let count = 0;
  page.on('request', request => {
    if (new URL(request.url()).pathname.startsWith('/api/')) count++;
  });
  return () => count;
}

async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
}

function privateFields(page: Page) {
  return [
    page.locator('[data-private], main dd'),
    page.locator('#dashboard h1').locator('xpath=../..')
  ];
}

test('search and diagnostic shortcuts work before a scan', async ({ page }, info) => {
  const requests = countApiRequests(page);
  await page.setViewportSize({ width: 1440, height: 980 });
  await page.goto('/');
  const main = page.getByRole('main');
  await expect(main.getByRole('button', { name: 'View labeled demo' })).toBeEnabled();
  await page.keyboard.press('/');
  const search = page.getByRole('searchbox', { name: 'Search tests' });
  await expect(search).toBeFocused();
  await search.fill('unmatched-test-query');
  await expect(page.getByText(/No matches/)).toBeVisible();
  await search.fill('time zone');
  await search.press('ArrowDown');
  const rail = page.getByRole('navigation', { name: 'Browser tests' });
  await expect(rail.getByRole('link', { name: 'Time zone', exact: true })).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(search).toBeFocused();
  await search.fill('dnt');
  await search.press('Enter');
  await expect(page).toHaveURL(/\/tools\/system\/do-not-track\/?$/);
  await expect(main.getByText('Local snapshot', { exact: true })).toBeVisible();

  await page.goto('/');
  const diagnostics = main.getByRole('navigation', { name: 'Explore diagnostics' });
  await expect(diagnostics.getByRole('link')).toHaveCount(8);
  await expect(diagnostics.locator('a[href^="/tools/system/"]')).toHaveCount(4);
  for (const path of ['system/javascript', 'system/features', 'headers', 'leak-test#webrtc', 'leak-test#dns', 'leak-test#ipv6']) {
    await expect(diagnostics.locator(`a[href="/tools/${path}"]`)).toBeVisible();
  }
  const strip = diagnostics.getByRole('region', { name: 'Fingerprint tests' });
  for (const name of ['Canvas', 'WebGL', 'Audio', 'Fonts']) {
    await expect(strip.getByRole('button', { name, exact: true })).toBeEnabled();
  }

  // Capture before measuring anything locally and mask the address and passive profile.
  await expect(main.getByRole('button', { name: 'View labeled demo' })).toBeEnabled();
  for (const [width, height] of [[1440, 980], [390, 844], [320, 740]]) {
    await page.setViewportSize({ width, height });
    if (width < 1440) await diagnostics.evaluate(node => node.scrollIntoView({ block: 'start' }));
    await fits(page);
    await page.screenshot({
      path: info.outputPath(`diagnostics-${width}.png`), scale: 'css',
      mask: privateFields(page), maskColor: '#263146'
    });
  }
  await diagnostics.screenshot({ path: info.outputPath('launchers.png'), scale: 'css' });
  const canvas = strip.getByRole('button', { name: 'Canvas', exact: true });
  await canvas.click();
  await expect(strip.getByRole('button', { name: 'Run again' })).toBeVisible();
  await canvas.click();
  await expect(canvas).toHaveAttribute('aria-expanded', 'false');
  expect(requests()).toBe(0);
});

test('demo score shortcuts focus the review filter and score explanation', async ({ page }, info) => {
  const requests = countApiRequests(page);
  const main = page.getByRole('main');
  const hero = main.locator('#dashboard');
  const demo = main.getByRole('status', { name: 'Demo report' });
  const signals = main.getByRole('region', { name: 'Signal summary' });
  const review = signals.getByRole('group', { name: 'Filter signals' }).getByRole('button', { name: /^Review/ });
  const summaries = signals.locator('details > summary');
  const matches = summaries.filter({ has: page.getByText('Review', { exact: true }) });

  for (const [width, height] of [[1440, 980], [320, 740]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await main.getByRole('button', { name: 'View labeled demo' }).click();
    await expect(demo).toBeVisible();
    await expect(review).toHaveAttribute('aria-pressed', 'false');
    const count = await matches.count();
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThan(await summaries.count());
    if (width === 1440) {
      await page.screenshot({ path: info.outputPath('sample-dashboard.png'), scale: 'css' });
    }
    await hero.getByRole('button', { name: /^Review / }).click();
    await expect(review).toHaveAttribute('aria-pressed', 'true');
    await expect(review).toBeFocused();
    await expect(review).toBeInViewport({ ratio: 1 });
    await expect(signals.getByRole('heading', { name: 'Signal summary' })).toBeInViewport({ ratio: 1 });
    await expect(summaries).toHaveCount(count);
    await expect(matches).toHaveCount(count);
    await fits(page);
    await expect(demo).toBeInViewport();
    await page.screenshot({
      path: info.outputPath(`review-demo-${width}.png`), scale: 'css',
      mask: privateFields(page), maskColor: '#263146'
    });
    await hero.getByRole('button', { name: /^Unverified/ }).click();
    await expect(signals.getByRole('button', { name: /^Unverified/ })).toBeFocused();
    await hero.getByRole('button', { name: /^All signals/ }).click();
    await expect(summaries).toHaveCount(21);
    if (width === 320) {
      await signals.getByRole('button', { name: 'Network', exact: true }).click();
      await expect(signals.getByRole('region', { name: 'Network signals' })).toBeFocused();
    }
    const buttons = signals.getByRole('group', { name: 'Network reading segments' }).getByRole('button');
    await buttons.first().focus();
    await page.keyboard.press('ArrowRight');
    await expect(buttons.nth(1)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(signals.locator('details[open] summary')).toContainText('Network operator');
    await expect(signals.locator('details[open] summary')).toBeFocused();
    await hero.getByRole('button', { name: 'Why this score' }).click();
    const findings = main.locator('#findings-heading');
    await expect(findings).toBeFocused();
    await expect(findings).toBeInViewport({ ratio: 1 });
    await expect(main.getByText('Starting score 100', { exact: false })).toBeVisible();
    await page.screenshot({ path: info.outputPath(`explanation-${width}.png`), scale: 'css' });
    await fits(page);
  }
  expect(requests()).toBe(0);
});

test('copy profile uses visible fields and offers manual copy when access is denied', async ({ page, context, baseURL }) => {
  test.skip(process.env.CHECK_PRODUCTION === '1', 'Only request clipboard permissions on isolated preview.');
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/');
  await page.getByRole('button', { name: 'View labeled demo' }).click();
  const profile = page.getByRole('region', { name: 'Browser profile' });
  const copy = profile.getByRole('button', { name: 'Copy profile' });
  await context.grantPermissions([], { origin: baseURL });
  await copy.click();
  const manual = profile.getByRole('textbox', { name: /Profile text/ });
  await expect(manual).toBeVisible();
  const content = await manual.inputValue();
  expect(content.split('\n')).toHaveLength(13);
  expect(content).toContain('Browser profile (demo)');
  expect(content).not.toMatch(/64\.32\.13\.210|demo-scan-id|a1b2c3d4/);
  await fits(page);
  await profile.getByRole('button', { name: 'Close manual copy' }).click();
  await expect(copy).toBeFocused();
  await context.grantPermissions(['clipboard-write'], { origin: baseURL });
  await copy.click();
  await expect(profile.getByText(/Profile copied/)).toBeVisible();
});
