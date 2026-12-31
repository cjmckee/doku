import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e', fullyParallel: true, timeout: 40_000, workers: 4,
  use: { baseURL: 'http://localhost:4174', hasTouch: true, channel: 'chrome' },
  projects: [
    { name: 'phone', use: { viewport: { width: 390, height: 760 }, deviceScaleFactor: 2 } },
    { name: 'small-phone', use: { viewport: { width: 360, height: 600 } } },
  ],
  webServer: { command: 'npx vite build && npx vite preview --port 4174 --strictPort', port: 4174 },
});
