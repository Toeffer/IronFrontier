import { readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { deposits, spawnPose } from '../../src/core/terrain-access'
import { WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { createWorldSpec } from '../../src/core/world-spec'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'

// 0.9.9-C (D-74): map layers switch off, a click sets a waypoint, the HUD points to it and the save keeps it.
test('Karte: Layer abschalten, Wegpunkt setzen, HUD-Ziel und Spielstand', async ({ page }, testInfo) => {
  const { world } = decode(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v25-099-rail-signals.json'), 'utf8'))
  world.guide.enabled = false
  await page.goto('./?renderer=webgl2')
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Spielstand importieren', exact: true }).click()
  page.on('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({
    name: 'karte.json', mimeType: 'application/json',
    buffer: Buffer.from(encode(world, { x: 140, y: 1.75, z: 204, pitch: 0, yaw: Math.PI })),
  })
  await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')

  await page.keyboard.press('m')
  const map = page.locator('[aria-label="Planetenkarte"]')
  await expect(map).toBeVisible()
  // D-78 E: the map sits between the two side columns, with the warnings on the right.
  const [left, right] = await page.locator('.map-layout > .map-side').evaluateAll((s) => s.map((e) => e.getBoundingClientRect().toJSON()))
  const centre = (await map.boundingBox())!
  expect(left.right).toBeLessThanOrEqual(centre.x)
  expect(right.left).toBeGreaterThanOrEqual(centre.x + centre.width)
  await expect(page.locator('#map-warnings')).toBeVisible()
  await expect(map.locator('[data-layer="deposits"]')).toHaveCount(1)
  await expect(map.locator('[data-layer="rail"] circle')).toHaveCount(4)
  await page.getByRole('group', { name: 'Kartenlayer' }).getByLabel('Vorkommen').uncheck()
  await expect(map.locator('[data-layer="deposits"]')).toHaveCount(0)

  // The map is 96 × 96 cells: a click a quarter in from the top left lands near cell 24, 72 (north is up, D-97).
  const box = (await map.boundingBox())!
  await map.click({ position: { x: box.width / 4, y: box.height / 4 } })
  await expect(page.locator('#waypoints')).toContainText('Wegpunkt 1')
  await expect(map.locator('[data-waypoint]')).toHaveCount(1)
  await page.screenshot({ path: testInfo.outputPath('karte.png') })

  await page.getByRole('button', { name: 'Zurück ins Spiel' }).click()
  await expect(page.locator('#waypoint')).toBeVisible()
  await expect(page.locator('#waypoint')).toContainText(/Wegpunkt 1 · \d+ m/)

  await page.keyboard.press('Escape')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'JSON exportieren' }).click()
  const saved = decode(await readFile((await (await download).path())!, 'utf8')).world
  expect(saved.waypoints).toHaveLength(1)
  expect(Math.abs(saved.waypoints[0].x - 24)).toBeLessThanOrEqual(1)
  expect(Math.abs(saved.waypoints[0].z - 72)).toBeLessThanOrEqual(1)
})

// V0.10 G01: Kartenaufdeckung einer neuen Welt (Generator 'world') — unbekannte Flächen liegen unter dem Nebel, die
// Vorkommen-Ebene zeigt nur bekannte Lagerstätten. Zoomen in der Draufsicht und Umschalten der Ebenen verraten kein
// unbekanntes Vorkommen; Bestandskarten behalten ihre alte Karte (erster Fall oben).
test('Karte: Nebel und bekannte Vorkommen, Zoom und Ebenen verraten nichts', async ({ page }, testInfo) => {
  const spec = createWorldSpec({ width: 128, depth: 96, seed: 7, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
  const world = new SessionWorld(true, 'industrial', spec)
  world.guide.enabled = false
  const far = deposits(spec).find((d) => world.exploration.depositState(d.id) === 'unknown')!
  expect(far, 'unbekanntes fernes Lager').toBeDefined()
  const knownCells = world.exploration.knownCells().length
  const knownIds = world.exploration.knownDeposits().map((d) => d.id).join(',')
  const revealed = world.exploration.revealedCount
  await page.goto('./?renderer=webgl2&graphics=low')
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Spielstand importieren', exact: true }).click()
  page.on('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({ name: 'welt.json', mimeType: 'application/json', buffer: Buffer.from(encode(world, spawnPose(spec))) })
  await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  // Startfläche offen: nur bekannte Erzfelder stehen im Bild, der Kenntnisstand stimmt mit der Simulation überein.
  await expect.poll(() => page.evaluate(() => document.body.dataset.revealed)).toBe(String(revealed))
  await expect.poll(() => page.evaluate(() => document.body.dataset.knownDeposits)).toBe(knownIds)
  expect(Number(await page.evaluate(() => document.body.dataset.oreCells))).toBe(knownCells)
  await page.keyboard.press('m')
  const map = page.locator('[aria-label="Planetenkarte"]')
  await expect(map).toBeVisible()
  const cards = page.getByRole('group', { name: 'Kartenlayer' })
  // Nebel über unbekannten Flächen; die Vorkommen-Ebene trägt genau die bekannten Zellen.
  await expect(map.locator('[data-fog] rect').first()).toBeAttached()
  const fog = await map.locator('[data-fog] rect').count()
  await expect(map.locator('[data-layer="deposits"] rect')).toHaveCount(knownCells)
  const farRect = '<rect x="' + far.x + '" y="' + far.z + '" width="1" height="1"'
  expect(await map.locator('[data-layer="deposits"]').innerHTML()).not.toContain(farRect)
  // Ebene aus und wieder an: das unbekannte Lager bleibt verborgen, der Nebel unverändert.
  await cards.getByLabel('Vorkommen').uncheck()
  await expect(map.locator('[data-layer="deposits"]')).toHaveCount(0)
  expect(await map.locator('[data-fog] rect').count()).toBe(fog)
  await cards.getByLabel('Vorkommen').check()
  await expect(map.locator('[data-layer="deposits"] rect')).toHaveCount(knownCells)
  expect(await map.locator('[data-layer="deposits"]').innerHTML()).not.toContain(farRect)
  await page.screenshot({ path: testInfo.outputPath('karte-nebel.png') })
  await page.getByRole('button', { name: 'Zurück ins Spiel' }).click()
  // Draufsicht: der Nebel liegt über der Karte; Zoom und Kamerafahrt decken nichts auf (G00).
  await expect(page.locator('#hud')).toHaveAttribute('data-view', 'ego')
  await expect(page.locator('body')).toHaveAttribute('data-fog', 'false')
  await page.keyboard.press('v')
  await expect(page.locator('#hud')).toHaveAttribute('data-view', 'overview')
  await expect(page.locator('body')).toHaveAttribute('data-fog', 'true')
  await page.mouse.wheel(0, 120)
  await expect(page.locator('#view-angle')).toContainText('64 m')
  // Die Zoomstufen sind entprellt (90 ms): kurz warten vor der nächsten Stufe.
  await page.waitForTimeout(150)
  await page.mouse.wheel(0, 120)
  await expect(page.locator('#view-angle')).toContainText('128 m')
  await page.keyboard.down('d')
  await page.waitForTimeout(400)
  await page.keyboard.up('d')
  await page.screenshot({ path: testInfo.outputPath('draufsicht-nebel.png') })
  expect(await page.evaluate(() => document.body.dataset.revealed)).toBe(String(revealed))
  expect(await page.evaluate(() => document.body.dataset.knownDeposits)).toBe(knownIds)
  expect(Number(await page.evaluate(() => document.body.dataset.oreCells))).toBe(knownCells)
  await page.keyboard.press('v')
  await expect(page.locator('#hud')).toHaveAttribute('data-view', 'ego')
  await expect(page.locator('body')).toHaveAttribute('data-fog', 'false')
  // Danach die Karte erneut: unverändert — kein Rohstoff ist durch Kamera, Zoom oder Ebenen hinzugekommen.
  await page.keyboard.press('m')
  await expect(map.locator('[data-layer="deposits"] rect')).toHaveCount(knownCells)
  expect(await map.locator('[data-layer="deposits"]').innerHTML()).not.toContain(farRect)
})

