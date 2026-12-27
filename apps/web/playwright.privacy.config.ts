import { defineConfig } from '@playwright/test';
import base from './playwright.config';

// Inspect a prebuilt OpenNext artifact without connecting to production or a model.
const port = Number(process.env.E2E_WORKER_PORT);
if (!Number.isInteger(port) || port < 1024 || port > 65535) {
  throw new Error('Set E2E_WORKER_PORT to an unused local test port.');
}

export default defineConfig({
  testDir: './tests/playwright',
  projects: base.projects,
  testMatch: ['accessibility.spec.ts', 'ai-chat.spec.ts', 'scan-flow.spec.ts', 'truthful-states.spec.ts', 'home.spec.ts'],
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:' + port
  },
  webServer: {
    command: 'npx --no-install wrangler dev --local --config wrangler.jsonc --ip 127.0.0.1 --port ' + port +
      ' --inspector-port 0 --show-interactive-dev-session=false',
    port,
    timeout: 60000,
    reuseExistingServer: false,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 10000 }
  }
});
