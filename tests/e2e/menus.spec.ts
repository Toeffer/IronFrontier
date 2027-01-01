import { expect, test } from '@playwright/test'
import { spawn } from '../../src/core/terrain'
import { spawnPose } from '../../src/core/terrain-access'
import { createWorldSpec } from '../../src/core/world-spec'
import { catalog, goal, type Tech } from '../../src/data/catalog'
import { techs } from '../../src/data/tech'
import { encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'

// 0.11.4 (D-97): the import notice ends with the start, the map names unexplored regions, the catalogue fits 1024 px.
test('Importhinweis, unerkundete Regionen und Baukatalog bei 1024 Pixeln', async ({ page }, testInfo) => {
  // Version 3: ab Version 5 kennt die Landung auch die Startlager in der Nordregion (D-113).
  const spec = createWorldSpec({ width: 128, depth: 128, seed: 7, generator: 'world', generatorVersion: 3, layout: 'testgrid' })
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

test('D-99: Forschung nennt auch die Forschung, die eine fehlende Ware erst herstellbar macht', async ({ page }, testInfo) => {
  const world = new SessionWorld()
  world.delivered = { ...goal }
  world.guide.enabled = false
  const before: Tech[] = []
  const learn = (tech: Tech) => {
    if (before.includes(tech)) return
    techs[tech].requires.forEach(learn)
    before.push(tech)
  }
  learn('advanced_alloys')
  world.researched = before
  world.inventory = { ...catalog.research_lab.cost }
  expect(world.place({ kind: 'research_lab', x: 78, z: 25, rotation: 0, left: false }, { x: 78, z: 25, px: 0, pz: 0, range: 0 })).toBe('ok')
  await page.goto('./?renderer=webgl2')
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Spielstand importieren', exact: true }).click()
  await (await chooser).setFiles({
    name: 'forschung.json',
    mimeType: 'application/json',
    buffer: Buffer.from(encode(world, { ...spawn, x: 309.7, z: 102, yaw: Math.PI / 2, pitch: 0.13 })),
  })
  await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  await page.keyboard.press('e')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'research')
  const tech = page.locator('.tech', { hasText: 'Netzspeicher' }).first()
  await expect(tech).toContainText('Voraussetzung fehlt · Programmierbare Steuerung, Frachtfahrzeuge')
  await expect(page.locator('[data-act="research/grid_storage"]')).toBeDisabled()
  // D-111: the fuel plant costs controllers, which no prerequisite of its research brings.
  await expect(page.locator('.tech', { hasText: 'Kernbrennstoff' }).first()).toContainText('Zum Bauen brauchst du auch · Programmierbare Steuerung')
  await tech.scrollIntoViewIfNeeded()
  await page.screenshot({ path: testInfo.outputPath('forschung.png') })
})
