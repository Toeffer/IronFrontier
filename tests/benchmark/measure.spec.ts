import { test, expect } from '@playwright/test'
import { writeFileSync } from 'node:fs'
const chemistry = process.env.IRON_FRONTIER_BENCHMARK_CHEMISTRY === '1'
const electronics = process.env.IRON_FRONTIER_BENCHMARK_ELECTRONICS === '1'
const logistics = process.env.IRON_FRONTIER_BENCHMARK_LOGISTICS === '1'
const energy = process.env.IRON_FRONTIER_BENCHMARK_ENERGY === '1'
const settlement = process.env.IRON_FRONTIER_BENCHMARK_SETTLEMENT === '1'
const planetary = process.env.IRON_FRONTIER_BENCHMARK_PLANETARY === '1'
// D-81 E: noon, midnight or dusk; the result goes to its own versioned file and leaves the reference files alone.
const daytime = process.env.IRON_FRONTIER_BENCHMARK_DAYTIME ?? ''
for (const size of planetary ? ['planetary'] : settlement ? ['settlement'] : energy ? ['energy'] : logistics ? ['logistics'] : electronics ? ['electronics'] : chemistry ? ['chemistry'] : [300, 1000])
  test('Referenz ' + size, async ({ page, browser }) => {
    test.setTimeout(300000)
    await page.setViewportSize({ width: 1920, height: 1080 })
    // D-71: the model style is forced before load; the result records the style the running app used.
    const style = process.env.IRON_FRONTIER_BENCHMARK_STYLE === 'classic' ? 'classic' : 'concept'
    await page.addInitScript((s) => localStorage.setItem('iron-frontier.settings', JSON.stringify({ modelStyle: s })), style)
    const fabric = typeof size === 'string'
    const overhead = !fabric && process.env.IRON_FRONTIER_BENCHMARK_VIEW === 'overview'
    const renderer = process.env.IRON_FRONTIER_BENCHMARK_RENDERER === 'webgl2' ? 'webgl2' : 'webgpu'
    await page.goto('./?benchmark=' + size + (overhead ? '&view=overview' : '') + (fabric ? '&renderer=' + renderer : '') + (daytime ? '&daytime=' + daytime : ''))
    const result = page.locator('#result')
    await expect(result).toBeVisible({ timeout: 260000 })
    const data = JSON.parse(await result.innerText())
    if (fabric) {
      expect(data.count).toBeGreaterThan(size === 'settlement' || size === 'planetary' ? 25 : 200)
      expect(data.backend).toBe(renderer)
    } else expect(data.count).toBe(size)
    if (size === 'chemistry') expect(data.activeFluidTicks).toBeGreaterThan(0)
    if (size === 'planetary') {
      expect(data.count).toBe(85)
      expect(data.drawnBuildings).toBeGreaterThan(0)
      expect(data.drawnBuildings).toBeLessThan(data.count)
      expect(data.vehicles).toBe(2)
      expect(data.gridMW).toBe(2)
      expect(data.settlements).toHaveLength(2)
      for (const s of data.settlements) expect(s.quota).toEqual({ power: 100, food: 100, potable_water: 100, consumer_goods: 100 })
    }
    if (size === 'logistics') {
      expect(data.vehicles).toBeGreaterThanOrEqual(46)
      expect(data.drawnVehicles).toBe(data.vehicles)
    }
    if (size === 'energy') expect(data.reactors).toBeGreaterThan(0)
    if (size === 'settlement') {
      expect(data.population).toBeGreaterThanOrEqual(100)
      expect(data.quota).toMatchObject({ power: 100, food: 100, potable_water: 100, consumer_goods: 100 })
    }
    expect(data.view).toBe(fabric ? size : overhead ? 'overview' : 'reference')
    expect(data.modelStyle).toBe(style)
    expect(['classic', 'foundations']).toContain(data.ruleMode)
    if (daytime) expect(data.daytime).toBe(daytime)
    writeFileSync(
      daytime
        ? 'docs/benchmark-v0914-' + (overhead ? 'overview-' : '') + size + '-' + (fabric ? renderer + '-' : '') + daytime + '.json'
        : 'docs/benchmark-' + (overhead ? 'overview-' : '') + size + (fabric ? '-' + renderer : '') + '.json',
      JSON.stringify({ ...data, browserVersion: browser.version() }, null, 2) + '\n',
    )
  })
