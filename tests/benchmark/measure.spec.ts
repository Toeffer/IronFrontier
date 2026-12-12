import { test, expect } from '@playwright/test'
import { writeFileSync } from 'node:fs'
const chemistry = process.env.IRON_FRONTIER_BENCHMARK_CHEMISTRY === '1'
const electronics = process.env.IRON_FRONTIER_BENCHMARK_ELECTRONICS === '1'
const logistics = process.env.IRON_FRONTIER_BENCHMARK_LOGISTICS === '1'
const energy = process.env.IRON_FRONTIER_BENCHMARK_ENERGY === '1'
for (const size of energy ? ['energy'] : logistics ? ['logistics'] : electronics ? ['electronics'] : chemistry ? ['chemistry'] : [300, 1000])
  test('Referenz ' + size, async ({ page, browser }) => {
    test.setTimeout(300000)
    await page.setViewportSize({ width: 1920, height: 1080 })
    const fabric = size === 'chemistry' || size === 'electronics' || size === 'logistics' || size === 'energy'
    const overhead = !fabric && process.env.IRON_FRONTIER_BENCHMARK_VIEW === 'overview'
    const renderer = process.env.IRON_FRONTIER_BENCHMARK_RENDERER === 'webgl2' ? 'webgl2' : 'webgpu'
    await page.goto('./?benchmark=' + size + (overhead ? '&view=overview' : '') + (fabric ? '&renderer=' + renderer : ''))
    const result = page.locator('#result')
    await expect(result).toBeVisible({ timeout: 260000 })
    const data = JSON.parse(await result.innerText())
    if (fabric) {
      expect(data.count).toBeGreaterThan(200)
      expect(data.backend).toBe(renderer)
    } else expect(data.count).toBe(size)
    if (size === 'chemistry') expect(data.activeFluidTicks).toBeGreaterThan(0)
    if (size === 'logistics') {
      expect(data.vehicles).toBeGreaterThanOrEqual(46)
      expect(data.drawnVehicles).toBe(data.vehicles)
    }
    if (size === 'energy') expect(data.reactors).toBeGreaterThan(0)
    expect(data.view).toBe(size === 'energy' ? 'energy' : size === 'logistics' ? 'logistics' : size === 'electronics' ? 'electronics' : size === 'chemistry' ? 'chemistry' : overhead ? 'overview' : 'reference')
    writeFileSync(
      'docs/benchmark-' + (overhead ? 'overview-' : '') + size + (fabric ? '-' + renderer : '') + '.json',
      JSON.stringify({ ...data, browserVersion: browser.version() }, null, 2) + '\n',
    )
  })
