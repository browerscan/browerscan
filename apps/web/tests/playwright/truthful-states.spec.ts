import { test, expect } from '@playwright/test';

test.describe('Truthful report states', () => {
  test('the initial dashboard shows no result or automatic IP lookup', async ({ page }) => {
    const calls: string[] = [];
    const traces: string[] = [];
    page.on('request', r => {
      const url = new URL(r.url());
      if (url.pathname.startsWith('/api/')) calls.push(r.method());
      if (url.pathname === '/cdn-cgi/trace') traces.push(r.method() + url.search);
    });
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Start live scan' })).toBeEnabled();
    await expect(page.getByRole('region', { name: 'Trust score visualization' })).toHaveCount(0);
    await expect(page.getByText('IP unavailable', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Copy IP' })).toBeDisabled();
    await expect(page.getByRole('region', { name: 'Scan console' })).toContainText('Not checked');
    await page.getByRole('button', { name: 'View labeled demo' }).click();
    await expect(page.getByText('Your public IP address')).toHaveCount(0);
    await expect(page.getByText('Human', { exact: true })).toHaveCount(0);
    await expect(page.getByText(/Resolver path not observed/)).toBeVisible();
    await page.getByRole('button', { name: 'Close demo' }).click();
    expect(traces).toEqual(['GET']);
    await page.getByRole('button', { name: 'Refresh IP' }).click();
    await expect(page.getByText('IP unavailable', { exact: true })).toBeVisible();
    expect(traces).toEqual(['GET', 'GET']);
    expect(calls).toEqual([]);
  });

  test('shows sample values only after the user selects a labeled demo', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'View labeled demo' }).click();
    await expect(page.getByRole('status', { name: 'Demo report' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Export PDF' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Share Link' })).toBeDisabled();
    await page.getByRole('button', { name: 'Close demo' }).click();
    await expect(page.getByRole('region', { name: 'Trust score visualization' })).toHaveCount(0);
  });

  test('a detailed report is empty without a current scan', async ({ page }) => {
    await page.goto('/report/network');
    await expect(page.getByRole('status', { name: 'No scan data' })).toBeVisible();
    await expect(page.getByText('DEMO DATA', { exact: true })).toHaveCount(0);
  });
});

test.describe('Truthful tool states', () => {
  test('shows the DNS servers that asked for the test names', async ({ page }) => {
    const looked: string[] = [];
    await page.route('**/api/tools/dns-test', route => route.fulfill({ json: { status: 'ok', data: { token: 'abc', hosts: ['abc0.t.test', 'abc1.t.test'] } } }));
    await page.route('**/api/tools/dns-test/abc', route => route.fulfill({ json: { status: 'ok', data: {
      status: 'likely-leak', more: 0, resolvers: [{ ip: '192.0.2.53', operator: 'Example Telecom', country: 'Germany', relation: 'other-network' }]
    } } }));
    await page.route('https://abc*.t.test/', route => { looked.push(new URL(route.request().url()).hostname); return route.abort('namenotresolved'); });
    await page.goto('/tools/leak-test');
    const dns = page.getByRole('region', { name: 'DNS leak result' });
    await expect(dns).toHaveAttribute('data-state', 'likely-leak', { timeout: 20_000 });
    await expect(dns).toContainText('Example Telecom · Germany');
    await expect(dns).toContainText('Another network than this connection');
    expect(looked.sort()).toEqual(['abc0.t.test', 'abc1.t.test']);
  });

  test('keeps DNS unknown when no resolver-path evidence exists', async ({ page }) => {
    await page.route('**/api/tools/ip-lookup', (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ status: 'ok', data: { ip: '8.8.8.8' } })
    }));
    await page.route('https://api6.ipify.org/**', (route) => route.abort());

    await page.goto('/tools/leak-test');

    const dns = page.getByRole('region', { name: 'DNS leak result' });
    await expect(dns).toHaveAttribute('data-state', 'unknown');
    await expect(dns).toContainText('Resolver path not observed');
    await expect(dns).not.toContainText('Using encrypted DNS');

    const ipv6 = page.getByRole('region', { name: 'IPv6 connectivity result' });
    await expect(ipv6).toHaveAttribute('data-state', 'not-detected');
    await expect(ipv6).toContainText('does not prove VPN leak protection');
  });

  test('renders an IP intelligence assessment without port verdicts', async ({ page }) => {
    await page.route('**/api/tools/port-scan', (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        status: 'ok',
        data: {
          target_ip: '8.8.8.8',
          capability: 'network_exposure_assessment',
          tcp_scan_performed: false,
          ports: [],
          assessment: {
            asn: 'AS15169',
            organization: 'Google LLC',
            country: 'United States',
            is_hosting: false,
            is_proxy: false,
            is_vpn: false,
            is_tor: false,
            risk_score: 12
          },
          note: 'No TCP connection was attempted.'
        }
      })
    }));

    await page.goto('/tools/port-scan');
    await page.getByRole('button', { name: 'Assess network' }).click();

    const result = page.getByTestId('network-exposure-result');
    await expect(result).toContainText('Google LLC');
    await expect(result).toContainText('TCP ports were not tested');
    await expect(page.getByText(/open port\(s\) detected/i)).toHaveCount(0);
    await expect(page.getByText(/^open$/i)).toHaveCount(0);
  });
});
