import { defineConfig } from '@playwright/test';
import { alphaUrl } from './tests/alpha12-live/accounts';

// Isolated, real Alpha acceptance only. Do not use the local test fixture web servers.
export default defineConfig({
  testDir: './tests/alpha12-live',
  testMatch: '**/*.spec.ts',
  globalSetup: './tests/alpha12-live/setup.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  outputDir: 'test-results/alpha12-live',
  reporter: [['list'], ['html', { outputFolder: 'test-results/alpha12-html', open: 'never' }], ['./tests/alpha12-live/reporter.ts']],
  use: {
    baseURL: alphaUrl,
    browserName: 'chromium',
    headless: false,
    viewport: { width: 390, height: 844 },
    // Session fixtures collect redacted evidence after unrecorded login and invitations.
    screenshot: 'off',
    video: 'off',
    trace: 'off',
  },
});
