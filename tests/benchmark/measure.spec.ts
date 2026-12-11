import { test, expect } from '@playwright/test'
import { writeFileSync } from 'node:fs'
const chemistry = process.env.IRON_FRONTIER_BENCHMARK_CHEMISTRY === '1'
for (const size of chemistry ? ['chemistry'] : [300, 1000])
  test('Referenz ' + size, async ({ page, browser }) => {
    test.setTimeout(300000)
    await page.setViewportSize({ width: 1920, height: 1080 })
    const overhead = !chemistry && process.env.IRON_FRONTIER_BENCHMARK_VIEW === 'overview'
    const renderer = process.env.IRON_FRONTIER_BENCHMARK_RENDERER === 'webgl2' ? 'webgl2' : 'webgpu'
    await page.goto('./?benchmark=' + size + (overhead ? '&view=overview' : '') + (chemistry ? '&renderer=' + renderer : ''))
    const result = page.locator('#result')
    await expect(result).toBeVisible({ timeout: 260000 })
    const data = JSON.parse(await result.innerText())
    if (chemistry) {
      expect(data.count).toBeGreaterThan(200)
      expect(data.backend).toBe(renderer)
      expect(data.activeFluidTicks).toBeGreaterThan(0)
    } else expect(data.count).toBe(size)
    expect(data.view).toBe(chemistry ? 'chemistry' : overhead ? 'overview' : 'reference')
    writeFileSync(
      'docs/benchmark-' + (overhead ? 'overview-' : '') + size + (chemistry ? '-' + renderer : '') + '.json',
      JSON.stringify({ ...data, browserVersion: browser.version() }, null, 2) + '\n',
    )
  })
