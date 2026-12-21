import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: '.',
  testMatch: process.env.B09_SPEC ?? 'world.spec.ts',
  timeout: 600000,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:43873',
    channel: 'msedge',
    viewport: { width: 1920, height: 1080 },
    actionTimeout: 30000,
    launchOptions: { args: ['--force_high_performance_gpu', '--js-flags=--expose-gc'] },
  },
  webServer: {
    command: 'npm run preview -- --port 43873 --strictPort',
    cwd: process.env.B09_TREE,
    url: 'http://127.0.0.1:43873',
    reuseExistingServer: false,
  },
})
