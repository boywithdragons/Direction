import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
    launchOptions: { executablePath: process.env.DIRECTION_PLAYWRIGHT_CHROME || undefined },
    ...devices['Desktop Chrome'],
  },
  webServer: {
    command: 'pnpm --filter @direction/web dev --host 127.0.0.1 --port 4173',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
    timeout: 120_000,
    cwd: '../..',
    env: { VITE_SHEETS_PROXY_URL: 'https://proxy.test/exec' },
  },
});
