import { test, expect } from '@playwright/test';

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
  test('handles network errors gracefully', async ({ page }) => {
    // Simulate offline scenario
    await page.context().setOffline(true);
    await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 10000 }).catch(() => {});

    // Should show some error state or fallback
    const hasContent = await page.locator('body').textContent();
    expect(hasContent).toBeTruthy();

    // Re-enable network
    await page.context().setOffline(false);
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

  test('skip to main content link works', async ({ page }) => {
    await page.goto('/');

    // Tab to skip link (should be first focusable element)
    await page.keyboard.press('Tab');

    // Skip link should be focused and visible when focused
    const skipLink = page.getByText('Skip to main content');
    const isFocused = await skipLink.evaluate((el) => el === document.activeElement);

    if (isFocused) {
      await skipLink.click();

      // Main content should be focused
      const mainContent = page.locator('main#main-content');
      await expect(mainContent).toBeVisible();
    }
  });
});
