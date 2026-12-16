import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'

// 0.9.7-B (D-72): a save with a miner, a smelter and a constructor running. The save is read only.
const save = join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v1-m7-running-factory.json')

async function load(page: Page) {
  await page.goto('./?renderer=webgl2')
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Spielstand importieren', exact: true }).click()
  page.on('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({
    name: 'referenz.json',
    mimeType: 'application/json',
    buffer: readFileSync(save),
  })
  await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
}

test('Referenzmaschinen laufen im Konzeptstil ohne Konsolenfehler', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() =>
    localStorage.setItem('iron-frontier.settings', JSON.stringify({ modelStyle: 'concept' })),
  )
  await load(page)
  // Let several ticks run, so the working machines draw their moving parts and status symbols.
  await page.waitForTimeout(3000)
  await expect(page.locator('canvas').first()).toBeVisible()
  // Read-only body data: the concept templates built for these kinds, and the status symbols of the last frame.
  const templates = (await page.locator('body').getAttribute('data-concept-templates')) ?? ''
  for (const kind of ['miner', 'smelter', 'constructor', 'storage', 'generator', 'generator/Bio'])
    expect(templates.split(','), kind).toContain(kind)
  await expect.poll(async () => Number(await page.locator('body').getAttribute('data-symbols'))).toBeGreaterThan(0)
  expect(errors).toEqual([])
})
