import { test, expect } from '@playwright/test'
import { writeFileSync } from 'node:fs'
for (const size of [300, 1000])
  test('Referenz ' + size, async ({ page, browser }) => {
    test.setTimeout(300000)
    await page.setViewportSize({ width: 1920, height: 1080 })
    const overhead = process.env.IRON_FRONTIER_BENCHMARK_VIEW === 'overview'
    await page.goto('./?benchmark=' + size + (overhead ? '&view=overview' : ''))
    const result = page.locator('#result')
    await expect(result).toBeVisible({ timeout: 260000 })
    const data = JSON.parse(await result.innerText())
    expect(data.count).toBe(size)
    expect(data.view).toBe(overhead ? 'overview' : 'reference')
    writeFileSync(
      'docs/benchmark-' + (overhead ? 'overview-' : '') + size + '.json',
      JSON.stringify({ ...data, browserVersion: browser.version() }, null, 2) + '\n',
    )
  })
