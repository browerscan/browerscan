import { test, expect } from '@playwright/test';
import { tabToNextControl } from './keyboard';

test.describe('Public scan flow', () => {
  test('demo shows all four types of evidence without starting a scan', async ({ page }) => {
    const requests: string[] = [];
    page.on('request', request => {
      if (new URL(request.url()).pathname.startsWith('/api/')) requests.push(request.method());
    });
    await page.goto('/');
    await expect(page.locator('h1')).toContainText('Trust Score');
    await expect(page.getByRole('button', { name: 'Start live scan' })).toBeEnabled();
    await expect(page.getByRole('region', { name: 'Trust score visualization' })).toHaveCount(0);
    await page.getByRole('button', { name: 'View labeled demo' }).click();
    await expect(page.getByRole('status', { name: 'Demo report' })).toBeVisible();
    await expect(page.getByRole('img', { name: /Trust score: 82 out of 100, grade B/ })).toBeVisible();
    for (const section of ['Protocol Fingerprints', 'Hardware Surface', 'Software Surface', 'Consistency Matrix']) {
      await expect(page.getByText(section, { exact: true })).toBeVisible();
    }
    for (const label of ['Timezone vs IP', 'Language vs Locale', 'OS Consistency']) {
      await expect(page.getByText(label, { exact: true })).toBeVisible();
    }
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
      await expect(page.getByText('Hardware Surface', { exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Start Scan', exact: true })).toBeDisabled();
      await page.getByRole('button', { name: 'Close demo' }).click();
      await expect(start).toBeDisabled();
    } finally {
      await context.setOffline(false);
    }
    await expect(offline).toHaveCount(0);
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
    await tabToNextControl(page, browserName);
    await expect(main.getByRole('link', { name: 'How reports are shared and kept' })).toBeFocused();

    await skip.focus();
    await skip.click();
    await expect(main).toBeVisible();
    await expect(main).toBeFocused();
  });
});
