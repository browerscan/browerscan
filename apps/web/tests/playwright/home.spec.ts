import { test, expect } from '@playwright/test';
import { BEHAVIOR_HISTORY_PATH } from '@browserscan/types';
test.describe('BrowserScan Homepage', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('renders main heading and hero section', async ({ page }) => {
    // Check H1 is present
    const h1 = page.locator('h1');
    await expect(h1).toBeVisible();
    await expect(h1).toHaveText('Your public IP address');
  });

  test('displays dashboard panels', async ({ page }) => {
    await expect(page.getByRole('region', { name: 'Trust score visualization' })).toHaveCount(0);
    await page.getByRole('button', { name: 'View labeled demo' }).click();
    await expect(page.getByText('Identity', { exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: /things? to look at/ })).toBeVisible();
  });

  test('health ring displays the labeled demo score', async ({ page }) => {
    await page.getByRole('button', { name: 'View labeled demo' }).click();
    await expect(page.getByRole('img', { name: /Trust score: 50 out of 100/ })).toBeVisible();
  });

  test('page has proper meta title', async ({ page }) => {
    const title = await page.title();
    expect(title).toContain('BrowserScan');
  });

  test('navigation links work', async ({ page }) => {
    // Check for navigation to tools
    const toolsLink = page.locator('a[href*="/tools"]').first();
    if (await toolsLink.isVisible()) {
      await toolsLink.click();
      await expect(page).toHaveURL(/\/tools/);
    }
  });
});

test.describe('Tools Index Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/tools');
  });

  test('displays tools heading', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('shows IP Lookup tool card', async ({ page }) => {
    const tools = page.getByRole('navigation', { name: 'Security tools' });
    const lookup = tools.getByRole('link', { name: 'IP Intelligence', exact: true });
    await expect(lookup).toBeVisible();
    await expect(lookup).toHaveAttribute('href', '/tools/ip-lookup');
    await expect(lookup).toHaveAccessibleDescription(/geolocation, ASN/);
    const shortcut = page.getByRole('contentinfo').getByRole('link', { name: 'IP Lookup', exact: true });
    await expect(shortcut).toBeVisible();
    await expect(shortcut).toHaveAttribute('href', '/tools/ip-lookup');
  });

  test('shows Leak Test tool card', async ({ page }) => {
    const tools = page.getByRole('navigation', { name: 'Security tools' });
    const leak = tools.getByRole('link', { name: 'WebRTC & DNS Leak Test', exact: true });
    await expect(leak).toBeVisible();
    await expect(leak).toHaveAttribute('href', '/tools/leak-test');
    await expect(leak).toHaveAccessibleDescription(/WebRTC IP evidence/);
  });

  test('shows PDF Generator tool card', async ({ page }) => {
    const tools = page.getByRole('navigation', { name: 'Security tools' });
    const pdf = tools.getByRole('link', { name: 'PDF Report Generator', exact: true });
    await expect(pdf).toBeVisible();
    await expect(pdf).toHaveAttribute('href', '/tools/pdf-gen');
    await expect(pdf).toHaveAccessibleDescription(/completed live report/);
    await pdf.click();
    await expect(page).toHaveURL(/\/tools\/pdf-gen$/);
    await expect(page.getByRole('heading', { level: 1, name: 'PDF Report Generator' })).toBeVisible();
  });

  test('tool cards are clickable', async ({ page }) => {
    const tools = page.getByRole('navigation', { name: 'Security tools' });
    await tools.getByRole('link', { name: 'IP Intelligence', exact: true }).click();
    await expect(page).toHaveURL(/\/tools\/ip-lookup$/);
    await expect(page.getByRole('heading', { level: 1, name: 'IP Intelligence Lookup' })).toBeVisible();
  });
});

test.describe('IP Lookup Tool', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/tools/ip-lookup');
  });

  test('page loads with correct heading', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('has back to tools link', async ({ page }) => {
    await expect(page.getByText('Back to Tools')).toBeVisible();
  });

  test('displays IP information', async ({ page }) => {
    // Should show IP-related content
    await expect(page.getByText(/IP/i).first()).toBeVisible();
  });
});

test.describe('Leak Test Tool', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/tools/leak-test');
  });

  test('page loads with leak test heading', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('shows WebRTC section', async ({ page }) => {
    await expect(page.getByText(/WebRTC/i).first()).toBeVisible();
  });

  test('shows DNS section', async ({ page }) => {
    await expect(page.getByText(/DNS/i).first()).toBeVisible();
  });
});

test.describe('Network Exposure Assessment Tool', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/tools/port-scan');
  });

  test('page loads with exposure assessment heading', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Network Exposure Assessment');
  });

  test('states that TCP ports are not probed', async ({ page }) => {
    await expect(page.getByText(/No TCP port probe is performed/i)).toBeVisible();
  });

  test('has assessment button', async ({ page }) => {
    await expect(page.getByRole('button', { name: /assess network/i })).toBeVisible();
  });
});

test.describe('Cookie Analyzer Tool', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/tools/cookie-check');
  });

  test('page loads with cookie heading', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('shows security tips section', async ({ page }) => {
    await expect(page.getByText(/security/i).first()).toBeVisible();
  });
});

test.describe('PDF Generator Tool', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/tools/pdf-gen');
  });

  test('page loads with PDF heading', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('explains the PDF prerequisite and offers scan choices without a fake action', async ({ page }) => {
    const state = page.getByRole('region', { name: 'No live report in this tab' });
    await expect(state).toBeVisible();
    await expect(state).toContainText('A demo cannot be exported');
    await expect(page.getByRole('button', { name: /generate|pdf/i })).toHaveCount(0);
    await expect(page.locator('form[action$="/pdf"]')).toHaveCount(0);
    const review = state.getByRole('link', { name: 'Review scan options' });
    await expect(review).toHaveAttribute('href', '/');
    await review.click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('button', { name: 'Start live scan' })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'View labeled demo' })).toBeEnabled();
    await expect(page.getByText(/We save a report only if you create a share link/)).toBeVisible();
  });

  test('invalid print requests fail without returning a report or a success placeholder', async ({ request }) => {
    const res = await request.get('/api/scan/not-a-report/pdf');
    expect(res.status()).toBe(404);
    expect(res.headers()['cache-control']).toContain('no-store');
    expect(res.headers()['content-type']).toContain('text/plain');
    expect(await res.text()).toContain('This report is unavailable');
  });
});

test.describe('Simulation Pages', () => {
  test('behavior simulation page loads without reading past sessions', async ({ page }) => {
    const requests: string[] = [];
    page.on('request', request => {
      if (new URL(request.url()).pathname.startsWith('/api/')) requests.push(request.method());
    });
    await page.goto('/simulation');
    await expect(page.getByText(/Run Server Analysis sends recorded events/)).toBeVisible();
    await page.goto('/simulation/behavior');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const analyze = page.getByRole('button', { name: 'Run Server Analysis' });
    await expect(analyze).toBeDisabled();
    await expect(analyze).toHaveAccessibleDescription(/A summary can be stored/);
    await expect(page.getByText(/It does not look up past sessions by IP/)).toBeVisible();
    await expect(page.getByText('Server Analysis Result', { exact: true })).toHaveCount(0);
    await page.getByRole('link', { name: 'Privacy details' }).click();
    await expect(page.getByText(/the history address returns an empty list/)).toBeVisible();
    expect(requests).toEqual([]);
  });

  test('the local web history handler returns no rows or cacheable response', async ({ request, baseURL }) => {
    expect(new URL(baseURL!).hostname).toBe('127.0.0.1');
    for (const address of ['192.0.2.8', '192.0.2.8']) {
      const history = await request.get(BEHAVIOR_HISTORY_PATH, {
        headers: { 'cf-connecting-ip': address }
      });
      expect(history.status()).toBe(200);
      expect(await history.json()).toEqual({ status: 'ok', data: [] });
      const cache = history.headers()['cache-control'].split(',').map(value => value.trim());
      expect(cache).toEqual(expect.arrayContaining(['private', 'no-store']));
      expect(cache.some(value => /^(public|s-maxage|immutable)\b/.test(value))).toBe(false);
      expect(history.headers()['x-robots-tag']).toContain('noindex');
    }
  });

  test('recaptcha simulation page loads', async ({ page }) => {
    await page.goto('/simulation/recaptcha');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
});

test.describe('Responsive Design', () => {
  test('mobile viewport renders correctly', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');

    // Should still show main content
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('tablet viewport renders correctly', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('desktop viewport renders correctly', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
});

test.describe('Performance', () => {
  test('homepage loads within acceptable time', async ({ page }) => {
    const startTime = Date.now();
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    const loadTime = Date.now() - startTime;

    // Should load within 5 seconds
    expect(loadTime).toBeLessThan(5000);
  });

  test('tools page loads within acceptable time', async ({ page }) => {
    const startTime = Date.now();
    await page.goto('/tools');
    await page.waitForLoadState('domcontentloaded');
    const loadTime = Date.now() - startTime;

    expect(loadTime).toBeLessThan(5000);
  });
});
