import { readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { decode, encode } from '../../src/persistence/schema'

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

  // The map is 96 × 96 cells: a click a quarter in from the top left lands near cell 24, 24.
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
  expect(Math.abs(saved.waypoints[0].z - 24)).toBeLessThanOrEqual(1)
})
