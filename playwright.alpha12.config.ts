import { defineConfig } from '@playwright/test';

// Isolated, real Alpha acceptance only. Do not use the local test fixture web servers.
export default defineConfig({
  testDir: './tests/alpha12-live',
  testMatch: '**/*.spec.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  outputDir: 'test-results/alpha12-live',
  reporter: [['list'], ['html', { outputFolder: 'test-results/alpha12-html', open: 'never' }], ['json', { outputFile: 'test-results/alpha12-playwright.json' }]],
  use: {
    baseURL: 'https://nff98.github.io/ifwee-alpha-preview/',
    browserName: 'chromium',
    headless: false,
    viewport: { width: 390, height: 844 },
    // Login/secret-bearing requests must never be captured by automatic recording.
    // Capture redacted screenshots and post-login evidence explicitly in test helpers.
    screenshot: 'off',
    video: 'off',
    trace: 'off',
  },
});
