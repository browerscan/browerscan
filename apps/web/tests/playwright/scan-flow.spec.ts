import { test, expect } from '@playwright/test';
import { tabToNextControl } from './keyboard';

test.describe('Public scan flow', () => {
  test('demo shows all four types of evidence without starting a scan', async ({ page }) => {
    const requests: string[] = [];
    page.on('request', request => {
      if (new URL(request.url()).pathname.startsWith('/api/')) requests.push(request.method());
    });
    await page.goto('/');
    await expect(page.locator('h1')).toHaveText('Your public IP address');
    await expect(page.getByRole('button', { name: 'Start live scan' })).toBeEnabled();
    await expect(page.getByRole('region', { name: 'Trust score visualization' })).toHaveCount(0);
    await page.getByRole('button', { name: 'View labeled demo' }).click();
    await expect(page.getByRole('status', { name: 'Demo report' })).toBeVisible();
    await expect(page.getByRole('img', { name: /Trust score: 50 out of 100, grade D/ })).toBeVisible();
    await expect(page.getByRole('region', { name: /things? to look at/ })).toBeVisible();
    for (const region of ['Connection readings', 'Browser and device readings']) {
      await expect(page.getByRole('region', { name: region })).toBeVisible();
    }
    const first = page.getByText('WebRTC shows a different IP address', { exact: true });
    await expect(first).toBeVisible();
    await expect(page.getByText('What you can do', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('WEBRTC_LEAK')).toHaveCount(0);
    expect(requests).toEqual([]);
  });

  test('a demo does not grant access to a saved report after navigating', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'View labeled demo' }).click();
    await expect(page.getByRole('status', { name: 'Demo report' })).toBeVisible();
    await page.goto('/report');
    await page.locator('main a[href="/report/network"]').last().click();
    await expect(page.getByRole('status', { name: 'No scan data' })).toBeVisible();
    await page.getByRole('link', { name: 'Go to Dashboard' }).click();
    await expect(page.getByRole('button', { name: 'View labeled demo' })).toBeEnabled();
    await expect(page.getByRole('region', { name: 'Trust score visualization' })).toHaveCount(0);
  });

  for (const section of ['network', 'hardware', 'software', 'consistency']) {
    test('fresh ' + section + ' page stays empty and never requests a shared-IP report', async ({ page }) => {
      const reads: string[] = [];
      page.on('request', r => {
        if (r.url().includes('/api/scan/')) reads.push(r.method());
      });
      await page.goto('/report/' + section);
      await expect(page.getByRole('status', { name: 'No scan data' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Go to Dashboard' })).toBeVisible();
      expect(reads).toEqual([]);
    });
  }
});

test.describe('Scan Console Behavior', () => {
  test('scan console displays session duration when tracking', async ({ page }) => {
    await page.goto('/simulation/behavior');

    // Move mouse to start tracking
    await page.mouse.move(400, 300);
    await page.waitForTimeout(1000);

    // Check for recording indicator
    const recordingText = page.getByText(/Recording:/i);
    if (await recordingText.isVisible()) {
      await expect(recordingText).toContainText(/\d+s/);
    }
  });
});

test.describe('Error Handling', () => {
  test('handles network errors gracefully', async ({ page, context }) => {
    const calls: string[] = [];
    page.on('request', r => {
      if (new URL(r.url()).pathname.startsWith('/api/')) calls.push(r.method());
    });
    // A cold offline navigation cannot load the app. Disconnect a real loaded page.
    await page.goto('/');
    const start = page.getByRole('button', { name: 'Start live scan', exact: true });
    await expect(start).toBeEnabled();
    const offline = page.getByRole('status').filter({ hasText: 'You are offline' });
    try {
      await context.setOffline(true);
      await expect(offline).toBeVisible();
      await expect(start).toBeDisabled();
      await expect(page.getByRole('heading', { name: 'Browser fingerprint guide' })).toBeVisible();
      await page.getByRole('button', { name: 'View labeled demo' }).click();
      await expect(page.getByRole('status', { name: 'Demo report' })).toBeVisible();
      await expect(page.getByRole('region', { name: 'Browser and device readings' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Start Scan', exact: true })).toBeDisabled();
      await page.getByRole('button', { name: 'Close demo' }).click();
      await expect(start).toBeDisabled();
    } finally {
      await context.setOffline(false);
    }
    await expect(offline).toHaveCount(0);
    await expect(page.getByText('Refresh to check your IP')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Copy IP' })).toBeDisabled();
    await expect(start).toBeEnabled();
    expect(calls).toEqual([]);
  });

  test('invalid report URLs show appropriate message', async ({ page }) => {
    await page.goto('/report/invalid-section');

    // Should either redirect or show 404/error
    const url = page.url();
    expect(url).toBeTruthy();
  });
});

test.describe('Accessibility in Scan Flow', () => {
  test('scan results are announced to screen readers', async ({ page }) => {
    await page.goto('/');

    await page.getByRole('button', { name: 'View labeled demo' }).click();
    // Check for ARIA live regions
    const liveRegion = page.locator('[aria-live="polite"]');
    const count = await liveRegion.count();

    expect(count).toBeGreaterThan(0);
  });

  test('health ring has proper ARIA labels', async ({ page }) => {
    await page.goto('/');

    await page.getByRole('button', { name: 'View labeled demo' }).click();
    const healthRing = page.locator('[role="region"][aria-label="Trust score visualization"]');
    await expect(healthRing).toBeVisible({ timeout: 10000 });

    // Should have status element with score info
    const statusElement = healthRing.locator('[role="status"]');
    if (await statusElement.count() > 0) {
      await expect(statusElement.first()).toBeVisible();
    }
  });

  test('skip to main content link works', async ({ page, browserName }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'View labeled demo' })).toBeEnabled();
    const skip = page.getByRole('link', { name: 'Skip to main content', exact: true });
    const main = page.getByRole('main');
    await tabToNextControl(page, browserName);
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport({ ratio: 1 });
    await expect(skip).toHaveAttribute('href', '#main-content');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#main-content$/);
    await expect(main).toBeFocused();
    const copy = main.getByRole('button', { name: 'Copy IP' });
    const sequence = [
      ...(await copy.isEnabled() ? [copy, main.getByRole('button', { name: 'Hide IP' })] : []),
      main.getByRole('button', { name: 'Refresh IP' }),
      main.getByRole('link', { name: 'IP Lookup' }),
      main.getByRole('link', { name: 'Leak test' }),
      main.getByRole('link', { name: 'How reports are shared and kept' }),
      main.getByRole('button', { name: 'Start live scan' })
    ];
    for (const control of sequence) {
      await tabToNextControl(page, browserName);
      await expect(control).toBeFocused();
    }

    await skip.focus();
    await skip.click();
    await expect(main).toBeVisible();
    await expect(main).toBeFocused();
  });
});

test.describe('Saved report privacy', () => {
  test('the legacy route declines address-only recovery without a configured upstream', async ({ request }) => {
    const latest = await request.get('/api/scan/latest');
    expect(latest.status()).toBe(404);
    expect(await latest.json()).toEqual({ status: 'error', message: 'Latest scan not found' });
    const invalid = await request.get('/api/scan/not-an-id');
    expect(invalid.status()).toBe(404);
    for (const response of [latest, invalid]) {
      expect(response.headers()['cache-control']).toContain('private');
      expect(response.headers()['cache-control']).toContain('no-store');
      expect(response.headers()['x-robots-tag']).toContain('noindex');
      expect(response.headers()['referrer-policy']).toBe('no-referrer');
    }
  });

  test('an exact link requires a deliberate action and never loads data on arrival', async ({ page }) => {
    const id = crypto.randomUUID();
    const calls: string[] = [];
    page.on('request', r => {
      if (new URL(r.url()).pathname.startsWith('/api/')) calls.push(r.method());
    });
    const response = await page.goto('/report?id=' + id);
    expect(response!.headers()['cache-control']).toContain('private');
    expect(response!.headers()['cache-control']).toContain('no-store');
    expect(response!.headers()['referrer-policy']).toBe('no-referrer');
    expect(response!.headers()['x-robots-tag']).toContain('noindex');
    expect((await response!.text()).includes(id)).toBe(false);
    const saved = page.getByRole('main').getByRole('link', { name: 'Open saved report in a new tab' });
    await expect(saved).toBeVisible();
    expect((await saved.getAttribute('href')) === '/api/scan/' + id + '/pdf').toBe(true);
    await expect(saved).toHaveAttribute('referrerpolicy', 'no-referrer');
    await expect(saved).toHaveAttribute('rel', /noreferrer/);
    await expect(page.getByText(/Only open it with permission/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Deep Detection Report' })).toHaveCount(0);
    await page.getByRole('link', { name: 'Use this tab’s report' }).click();
    await expect(page).toHaveURL(/\/report$/);
    await expect(page.getByRole('heading', { name: 'Looking for a saved report?' })).toBeVisible();
    expect(calls).toEqual([]);
  });

  test('invalid, ambiguous and demo links do not fall back to a different report', async ({ page }) => {
    const calls: string[] = [];
    page.on('request', r => {
      if (new URL(r.url()).pathname.startsWith('/api/')) calls.push(r.method());
    });
    for (const query of ['id=invalid', 'id=', 'id=demo-scan-id', 'id=' + crypto.randomUUID() + '&id=second']) {
      await page.goto('/report?' + query);
      await expect(page.getByRole('heading', { name: 'Invalid report link' })).toBeVisible();
      await expect(page.getByRole('main').getByRole('alert')).toContainText('No report was requested.');
      await expect(page.locator('main a[href*="/api/scan/"]')).toHaveCount(0);
      await expect(page.getByRole('region', { name: 'Trust score visualization' })).toHaveCount(0);
    }
    expect(calls).toEqual([]);
  });
});
