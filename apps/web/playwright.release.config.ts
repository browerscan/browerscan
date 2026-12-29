import { defineConfig, devices } from '@playwright/test';

// The local check runs the built OpenNext worker plus the real API on loopback.
// The live check never starts a server or creates a saved report.
const live = process.env.CHECK_PRODUCTION === '1';
const web = 'http://127.0.0.1:53320';
const api = 'http://127.0.0.1:58797';
const state = `.wrangler/qa-${process.pid}`;
const options = `--local --config tests/release/wrangler.qa.toml --persist-to ${state}`;

export default defineConfig({
  testDir: './tests/release',
  retries: 0,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: 'list',
  use: { baseURL: live ? 'https://browserscan.org' : web, ...devices['Desktop Chrome'] },
  webServer: live ? undefined : [
    {
      command: `wrangler d1 execute browserscan-db ${options} --file ../../drizzle/schema.sql && wrangler dev ${options} --ip 127.0.0.1 --port 58797 --show-interactive-dev-session=false`,
      env: { WRANGLER_SEND_METRICS: 'false' },
      url: api + '/api/health',
      timeout: 120_000
    },
    {
      command: 'wrangler dev --local --config wrangler.jsonc --ip 127.0.0.1 --port 53320 --inspector-port 59231 --show-interactive-dev-session=false',
      env: { WRANGLER_SEND_METRICS: 'false' },
      url: web,
      timeout: 120_000
    }
  ]
});
