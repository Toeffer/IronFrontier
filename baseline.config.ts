import { defineConfig } from '@playwright/test'
import base from './playwright.config'
// D-71: the reproducible screenshot set. Not part of test:e2e; it runs with `npm run test:baseline`.
export default defineConfig({
  ...base,
  testDir: 'tests/baseline',
  timeout: 300000,
})
