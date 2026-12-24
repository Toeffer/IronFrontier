import { expect, test } from '@playwright/test'
import { spawnPose } from '../../src/core/terrain-access'
import { createWorldSpec } from '../../src/core/world-spec'
import { WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'

// 0.11.4 (D-97): the import notice ends with the start, the map names unexplored regions, the catalogue fits 1024 px.
test('Importhinweis, unerkundete Regionen und Baukatalog bei 1024 Pixeln', async ({ page }, testInfo) => {
  const spec = createWorldSpec({ width: 128, depth: 128, seed: 7, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
  const world = new SessionWorld(true, 'industrial', spec)
  world.guide.enabled = false
  world.waypoints.push({ x: 64, z: 110, label: 'NORD' })
  await page.setViewportSize({ width: 1024, height: 768 })
  await page.goto('./?renderer=webgl2&graphics=low')
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Spielstand importieren', exact: true }).click()
  await (await chooser).setFiles({ name: 'menues.json', mimeType: 'application/json', buffer: Buffer.from(encode(world, spawnPose(spec))) })
  await expect(page.locator('#panel .feedback')).toContainText('Mit Fortsetzen starten')
  await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  await expect(page.locator('#notice')).not.toContainText('Import')

  await page.keyboard.press('b')
  await expect(page.locator('#catalog-list')).toBeVisible()
  const section = (await page.locator('#panel section').boundingBox())!
  expect(section.x).toBeGreaterThanOrEqual(0)
  expect(section.x + section.width).toBeLessThanOrEqual(1024)
  await page.screenshot({ path: testInfo.outputPath('katalog-1024.png') })
  await page.getByRole('button', { name: 'Zurück ins Spiel', exact: true }).click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')

  await page.setViewportSize({ width: 1600, height: 900 })
  await page.keyboard.press('m')
  await expect(page.locator('#logistics-regions [data-region="north"]')).toContainText('Vorkommen: noch unbekannt')
  const map = (await page.locator('[aria-label="Planetenkarte"]').boundingBox())!,
    mark = (await page.locator('[data-waypoint] circle').boundingBox())!
  expect(mark.y - map.y).toBeLessThan(map.height * 0.25)
  await page.screenshot({ path: testInfo.outputPath('karte.png') })
})
