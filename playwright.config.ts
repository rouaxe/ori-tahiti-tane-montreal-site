import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  timeout: 30_000,
  reporter: 'line',
  use: { actionTimeout: 6_000, baseURL: 'http://127.0.0.1:4300/', locale: 'fr-CA', timezoneId: 'America/Toronto', contextOptions: { reducedMotion: 'reduce' } },
  projects: [
    { name: 'ordinateur', use: { ...devices['Desktop Chrome'] } },
    { name: 'telephone', use: { ...devices['Pixel 7'] }, testMatch: /(page|inscription|accessibilite)\.spec\.ts/ },
  ],
  webServer: [
    { command: 'node scripts/serve.mjs dist-demo/browser 4300', url: 'http://127.0.0.1:4300/', reuseExistingServer: !process.env['CI'] },
    { command: 'node scripts/serve.mjs dist/browser 4301 /ori-tahiti-tane-montreal-site/', url: 'http://127.0.0.1:4301/ori-tahiti-tane-montreal-site/', reuseExistingServer: !process.env['CI'] },
  ],
});
