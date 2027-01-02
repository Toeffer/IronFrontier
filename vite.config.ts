import { existsSync, readFileSync } from 'node:fs'
import { defineConfig } from 'vitest/config'
// The planet to visit, fetched by scripts/planets.mjs; without it the menu does not offer any (D-117).
const planets = ['public/planeten/1/paket.json'].filter((f) => existsSync(f)).map((f) => JSON.parse(readFileSync(f, 'utf8')))
export default defineConfig({
  base: './',
  define: {
    __PLANETS__: JSON.stringify(planets.map((p) => ({ id: p.planet, name: p.name }))),
    // Ground, plants and sky of the planet one can build on, see scripts/planet-picture.mjs.
    __PLANET_PICTURE__: String(existsSync('public/planet/2/planet.json')),
  },
  // Long simulations share the CPU with every other test file; 5 s failed at random under load.
  test: { testTimeout: 60000, include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 3200 },
})
