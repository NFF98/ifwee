import { defineConfig } from '@playwright/test';
import { join } from 'node:path';
import { alphaUrl } from './tests/alpha12-live/accounts';
import { acceptanceProject, gateProject, runDirectory } from './tests/alpha12-live/run-paths';

// Isolated, real Alpha acceptance only. Do not use the local test fixture web servers.
export default defineConfig({
  testDir: './tests/alpha12-live',
  globalSetup: './tests/alpha12-live/setup.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  outputDir: join(runDirectory, 'alpha12-live'),
  reporter: [['list'], ['html', { outputFolder: join(runDirectory, 'alpha12-html'), open: 'never' }], ['./tests/alpha12-live/reporter.ts']],
  projects: [
    { name: gateProject, testMatch: '**/infrastructure.spec.ts', timeout: 90_000 },
    { name: acceptanceProject, testMatch: '**/acceptance.spec.ts', dependencies: [gateProject] },
  ],
  use: {
    baseURL: alphaUrl,
    browserName: 'chromium',
    headless: false,
    actionTimeout: 8_000,
    navigationTimeout: 12_000,
    viewport: { width: 390, height: 844 },
    // Session fixtures collect redacted evidence after unrecorded login and invitations.
    screenshot: 'off',
    video: 'off',
    trace: 'off',
  },
});
