import { defineConfig } from 'vitest/config'
export default defineConfig({
  base: './',
  // Long simulations share the CPU with every other test file; 5 s failed at random under load.
  test: { testTimeout: 60000, include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 3200 },
})
