import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { ground } from '../../src/core/terrain-access'
import { WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { createWorldSpec } from '../../src/core/world-spec'
import { implemented } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'

// V0.10 C03: neues Gelände (Generator 'world', C01) im Browser begehbar — zu Fuß über die Abschnittsgrenze bei
// x = 128 m (32 Zellen), dort speichern und neu laden, zurück über die Grenze. Die Kamera folgt der Bodenhöhe
// (keine Positionssprünge); die Abschnitte entstehen und verschwinden dabei als echte Szeneobjekte.
const spec = createWorldSpec({ width: 512, depth: 512, seed: 7, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
const Z = 500 // Zellmitte-Zeile 125 (Zelle 125, 4-m-Raster)

function terrainWorld() {
  const w = new SessionWorld(true, 'industrial', spec)
  w.guide.enabled = false
  w.researched = [...implemented]
  w.work.stage = 3
  w.flags.gathered = w.flags.crafted = true
  const x = 120, // 8 m westlich der Abschnittsgrenze bei 128 m, Blick nach Osten
    pose = { x, y: ground(spec, x, Z) + 1.75, z: Z, yaw: Math.PI / 2, pitch: 0 }
  return { w, pose }
}

async function importSave(page: Page, saved: string) {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('./?renderer=webgl2&graphics=low')
  const chooser = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  page.once('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({ name: 'gelaende.json', mimeType: 'application/json', buffer: Buffer.from(saved) })
  await button('Fortsetzen').click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
}

async function exportSave(page: Page) {
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: 'JSON exportieren', exact: true }).click()
  return JSON.parse(await readFile((await (await downloaded).path())!, 'utf8'))
}

// Gehen mit Umschalttaste (7 m/s) in Blickrichtung ('w') oder rückwärts ('s').
async function walk(page: Page, key: 'w' | 's', ms: number) {
  await page.keyboard.down('Shift')
  await page.keyboard.down(key)
  await page.waitForTimeout(ms)
  await page.keyboard.up(key)
  await page.keyboard.up('Shift')
  await page.waitForTimeout(250)
}

test('Gelände: zu Fuß über die Abschnittsgrenze, dort speichern, neu laden und zurück', async ({ page }) => {
  const { w, pose } = terrainWorld()
  const saved = encode(w, pose)
  expect(decode(saved).world.spec.generator).toBe('world')
  expect(pose.x).toBeLessThan(128)
  await importSave(page, saved)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const keys = async () =>
    (await page.evaluate(() => document.body.dataset.sections ?? '')).split(',').filter(Boolean).map(Number)
  // Am Start: Abschnitt (0, 3) und (1, 3) sind geladen; der östliche Nachbar (2, 3) liegt außerhalb der Sichtweite.
  await expect.poll(async () => (await keys()).includes(192)).toBe(true)
  const before = await keys()
  expect(before).toContain(193)
  expect(before).not.toContain(194)
  const created0 = Number(await page.evaluate(() => document.body.dataset.sectionsCreated))
  // Zu Fuß über die Grenze x = 128 m hinaus bis über x = 160 m (dort kommt Abschnitt (2, 3) in Sicht).
  await walk(page, 'w', 7000)
  await page.keyboard.press('Escape')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'pause')
  await expect.poll(async () => (await keys()).includes(194)).toBe(true)
  expect(Number(await page.evaluate(() => document.body.dataset.sectionsCreated))).toBeGreaterThan(created0)
  const there = await exportSave(page)
  // Die Figur hat die Abschnittsgrenze zu Fuß überschritten, und die Kamera folgt der Bodenhöhe.
  expect(there.player.x).toBeGreaterThan(160)
  expect(there.player.z).toBeCloseTo(Z, 1)
  expect(there.player.y).toBeCloseTo(ground(spec, there.player.x, there.player.z) + 1.75, 1)
  // Dort speichern, Seite neu laden und fortsetzen: dieselbe Lage, kein Sprung.
  await button('Speichern').click()
  await expect(page.locator('.feedback')).toContainText('gespeichert')
  await page.reload()
  await button('Fortsetzen').click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  await expect.poll(async () => (await keys()).includes(194)).toBe(true)
  await page.keyboard.press('Escape')
  const reloaded = await exportSave(page)
  expect(reloaded.player.x).toBeCloseTo(there.player.x, 0)
  expect(reloaded.player.z).toBeCloseTo(there.player.z, 1)
  expect(Math.abs(reloaded.player.y - ground(spec, reloaded.player.x, reloaded.player.z) - 1.75)).toBeLessThan(0.1)
  // Zurück über die Grenze: Abschnitt (2, 3) verlässt die Sicht und wird entsorgt.
  await button('Fortsetzen').click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  await walk(page, 's', 7000)
  await expect.poll(async () => !(await keys()).includes(194)).toBe(true)
  await page.keyboard.press('Escape')
  const back = await exportSave(page)
  expect(back.player.x).toBeLessThan(128)
  expect(back.player.z).toBeCloseTo(Z, 1)
  expect(back.player.y).toBeCloseTo(ground(spec, back.player.x, back.player.z) + 1.75, 1)
})

