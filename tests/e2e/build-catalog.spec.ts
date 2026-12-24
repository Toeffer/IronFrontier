import { expect, test, type Page } from '@playwright/test'
import { goal, kindMeta, kinds, catalog } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { spawn } from '../../src/core/terrain'
import { encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'

// V0.9.6-B: build catalog with search, categories, favourites and quick slots. Every kind is researched, the goal met.
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const entries = (page: Page) => page.locator('#catalog-list [data-act^="select/"]')

async function loadCatalogWorld(page: Page) {
  const world = new SessionWorld()
  world.researched = [...implemented]
  world.guide.enabled = false
  world.delivered = { ...goal }
  await page.goto('./?renderer=webgl2')
  const chooser = page.waitForEvent('filechooser')
  await button(page, 'Spielstand importieren').click()
  page.on('dialog', (dialog) => void dialog.accept())
  await (await chooser).setFiles({ name: 'katalog.json', mimeType: 'application/json', buffer: Buffer.from(encode(world, { ...spawn })) })
  await button(page, 'Fortsetzen').click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
}

async function openCatalog(page: Page) {
  await page.keyboard.press('b')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'build')
}

test('Suche nach "schmelz" zeigt den Schmelzer zuerst', async ({ page }) => {
  await loadCatalogWorld(page)
  await openCatalog(page)
  await page.locator('#catalog-search').fill('schmelz')
  await expect(entries(page).first()).toContainText('Schmelzer')
})

test('Kategoriefilter zeigt nur die Arten der Kategorie', async ({ page }) => {
  await loadCatalogWorld(page)
  await openCatalog(page)
  await page.locator('[data-act="chip/Energie"]').click()
  const energy = kinds.filter((k) => kindMeta[k].category === 'Energie')
  await expect(entries(page)).toHaveCount(energy.length)
  await expect(page.locator('[data-act="select/coal_generator"]')).toBeVisible()
  await expect(page.locator('[data-act="select/miner"]')).toHaveCount(0)
})

test('Stromleitung steht direkt nach dem Strommast: in Alle, Energie und Suche', async ({ page }) => {
  await loadCatalogWorld(page)
  await openCatalog(page)
  const line = page.locator('.entry:has([data-act="select/power_pole"]) + .entry [data-act="select-line"]')
  await expect(line).toBeVisible()
  await page.locator('[data-act="chip/Energie"]').click()
  await expect(line).toBeVisible()
  await page.locator('[data-act="chip/Logistik"]').click()
  await expect(page.locator('[data-act="select-line"]')).toHaveCount(0)
  await page.locator('[data-act="chip/all"]').click()
  for (const word of ['Stromleitung', 'kabel']) {
    await page.locator('#catalog-search').fill(word)
    await expect(line).toBeVisible()
  }
  await line.click()
  await expect(page.locator('#hint')).toContainText('Stromleitung')
})

test('Alle Arten sind unter "Alle" erreichbar, mit allen Forschungen freigeschaltet', async ({ page }) => {
  await loadCatalogWorld(page)
  await openCatalog(page)
  await page.locator('[data-act="chip/all"]').click()
  const visible = kinds.filter((k) => !catalog[k].unlock || implemented.includes(catalog[k].unlock!))
  await expect(entries(page)).toHaveCount(visible.length)
  // Kinds that only a follow-up order unlocks stay listed, disabled with their lock text.
  for (const k of visible) await expect(page.locator(`[data-act="select/${k}"]`)).toHaveCount(1)
})

test('Favorit bleibt nach dem Neustart erhalten', async ({ page }) => {
  await page.goto('./?renderer=webgl2')
  await button(page, 'Neues Spiel').click()
  await expect(page.locator('#hud')).toBeVisible()
  await page.keyboard.press('Tab')
  await button(page, 'Zurück ins Spiel').click()
  await openCatalog(page)
  await expect(page.locator('[data-act="chip/fav"]')).toHaveCount(0)
  await page.locator('[data-act="fav/smelter"]').click()
  await expect(page.locator('[data-act="chip/fav"]')).toBeVisible()
  await page.reload()
  await button(page, 'Neues Spiel').click()
  await expect(page.locator('#hud')).toBeVisible()
  await page.keyboard.press('Tab')
  await button(page, 'Zurück ins Spiel').click()
  await openCatalog(page)
  await page.locator('[data-act="chip/fav"]').click()
  await expect(entries(page)).toHaveCount(1)
  await expect(entries(page).first()).toContainText('Schmelzer')
})

test('Schnellwahl 3 auf Forschungsstation belegt: Taste 3 wählt sie', async ({ page }) => {
  await loadCatalogWorld(page)
  await openCatalog(page)
  // Key 3 holds the curve by default; research_lab is not in the first ten, so only one slot shows it.
  await page.locator('[data-act="select/research_lab"]').focus()
  await page.keyboard.press('3')
  await expect(page.locator('.slot').nth(2)).toContainText('Forschungsstation')
  await button(page, 'Zurück ins Spiel').click()
  await page.keyboard.press('3')
  await expect(page.locator('.slot.active')).toHaveCount(1)
  await expect(page.locator('.slot.active')).toContainText('Forschungsstation')
})

test('Enter im Suchfeld wählt den ersten Treffer', async ({ page }) => {
  await loadCatalogWorld(page)
  await openCatalog(page)
  await page.locator('#catalog-search').fill('forschung')
  await page.keyboard.press('Enter')
  await expect(page.locator('#panel')).toBeHidden()
  await expect(page.locator('.slot-extra')).toContainText('Forschungsstation')
})

test('Ziffern im Suchfeld ändern weder Auswahl noch Schnellwahl', async ({ page }) => {
  await loadCatalogWorld(page)
  await openCatalog(page)
  await page.locator('#catalog-search').fill('')
  await page.keyboard.press('3')
  await expect(page.locator('#catalog-search')).toHaveValue('3')
  await button(page, 'Zurück ins Spiel').click()
  await expect(page.locator('.slot.active')).toHaveCount(0)
  await expect(page.locator('.slot').nth(2)).toContainText('Kurvenband')
})

for (const [width, height] of [[1280, 720], [1920, 1080]] as const) {
  test(`Baukatalog und Schnellleiste liegen bei ${width}×${height} im Fenster`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height })
    await loadCatalogWorld(page)
    const inside = async (locator: ReturnType<Page['locator']>) => {
      const box = await locator.boundingBox()
      expect(box).not.toBeNull()
      expect(box!.x).toBeGreaterThanOrEqual(0)
      expect(box!.y).toBeGreaterThanOrEqual(0)
      expect(box!.x + box!.width).toBeLessThanOrEqual(width)
      expect(box!.y + box!.height).toBeLessThanOrEqual(height)
    }
    for (let i = 0; i < 10; i++) await inside(page.locator('.slot').nth(i))
    await inside(page.locator('footer'))
    await page.screenshot({ path: testInfo.outputPath('hud-' + width + '.png') })
    await openCatalog(page)
    for (const sel of ['#panel section', '.catalog-tools', '.catalog-actions', '#catalog-list', '#catalog-detail']) await inside(page.locator(sel))
    await page.screenshot({ path: testInfo.outputPath('katalog-' + width + '.png') })
  })
}

test('Katalogdetails zeigen Größe, Strom und Anschlüsse; Drehen dreht die Skizze und die Bauausrichtung', async ({ page }) => {
  await loadCatalogWorld(page)
  await openCatalog(page)
  await page.locator('#catalog-search').fill('schmelz')
  await entries(page).first().hover()
  const detail = page.locator('#catalog-detail')
  await expect(detail.locator('h3')).toHaveText('Schmelzer')
  await expect(detail).toContainText('1 × 1 Feld · 4 × 4 m')
  await expect(detail).toContainText('braucht')
  await expect(detail).toContainText('1 Eingang · 1 Ausgang')
  await expect(detail.locator('.sk-out')).toHaveCount(1)
  const arrow = () => detail.locator('.sk-out').getAttribute('d')
  const before = await arrow()
  await button(page, 'Drehen · nach Norden').click()
  await expect(button(page, 'Drehen · nach Osten')).toBeFocused()
  expect(await arrow()).not.toBe(before)
  await page.locator('#catalog-search').fill('lager')
  await entries(page).first().focus()
  await expect(detail.locator('h3')).not.toHaveText('Schmelzer')
  expect(await entries(page).first().innerText()).toContain(await detail.locator('h3').innerText())
})
