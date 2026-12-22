import { defineConfig, devices } from '@playwright/test';

// Headless only. Uses the installed Google Chrome (channel "chrome"), so no browser download.
// The compact reporter prints one line per failure; full details stay in test-results/.
const PORT = Number(process.env.E2E_PORT || 4310);

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: process.env.E2E_OUT || 'test-results', // E2E_OUT: a folder of its own for runs that happen at the same time
  timeout: 45_000,
  expect: { timeout: 6_000, toHaveScreenshot: { maxDiffPixelRatio: 0.02, animations: 'disabled' } },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: 0,
  reporter: [['./tests/e2e/compact-reporter.ts']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    channel: process.env.PW_CHANNEL || 'chrome',
    headless: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel: process.env.PW_CHANNEL || 'chrome', viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel: process.env.PW_CHANNEL || 'chrome' }, grep: /@mobile/ }
  ],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort --host 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    stdout: 'ignore',
    stderr: 'pipe'
  }
});
