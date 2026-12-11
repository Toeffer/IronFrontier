import { defineConfig } from '@playwright/test'
import base from './playwright.config'
export default defineConfig({
  ...base,
  testDir: 'tests/benchmark',
  use: {
    ...base.use,
    baseURL: 'http://127.0.0.1:43873',
    // Edge ignores powerPreference on hybrid laptops and picks the integrated GPU; this switch needs no admin rights.
    launchOptions: { args: ['--force_high_performance_gpu'] },
  },
  webServer: {
    command: 'npm run preview -- --port 43873 --strictPort',
    url: 'http://127.0.0.1:43873',
    reuseExistingServer: false,
  },
})
