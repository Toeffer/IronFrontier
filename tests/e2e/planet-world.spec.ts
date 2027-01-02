import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { ground } from '../../src/core/terrain-access'
import { decode, encode } from '../../src/persistence/schema'
import { planet2, planetSpec } from '../fixtures/planet'
import { planetLine } from '../fixtures/planet-line'

// K5 (D-114): eine Fabrik auf dem runden Planeten — aus dem Menü, mit dem Fadenkreuz, gespeichert und wieder geladen.
// Die Bilddaten (151 MB) liegen nicht im Repository: node scripts/planet-picture.mjs <Paket>.
test.skip(!existsSync('dist/planet/2/planet.json'), 'node scripts/planet-picture.mjs')
test.setTimeout(300_000)

const spec = planetSpec(planet2(), 1),
  button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
/** The shaders are compiled on the first visit; until then the game shows a note and stands still. */
async function onPlanet(page: Page) {
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  await expect(page.locator('body')).toHaveAttribute('data-planet', 'ready', { timeout: 150_000 })
  await expect(page.locator('#planet-wait')).toBeHidden()
}
async function exported(page: Page) {
  await page.keyboard.press('Escape')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'pause')
  const downloaded = page.waitForEvent('download')
  await button(page, 'JSON exportieren').click()
  return decode(await readFile((await (await downloaded).path())!, 'utf8'))
}

test('Planet: Start aus dem Menü, das Fadenkreuz trifft die gezeigte Zelle', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto('./?renderer=webgl2')
  await button(page, 'Neue Welt').click()
  await page.getByLabel('Kartengröße').selectOption('planet')
  await page.getByLabel('Regelprofil').selectOption('classic')
  await button(page, 'Welt starten').click()
  await expect(page.locator('#planet-wait')).toContainText('wird aufgebaut')
  await onPlanet(page)
  // Away from the station and down to the ground some metres ahead.
  const canvas = page.locator('canvas'),
    hint = page.locator('#hint')
  await page.keyboard.press('2')
  await canvas.dispatchEvent('mousemove', { movementX: 700, movementY: 0 })
  for (let i = 0; i < 40 && !(await hint.innerText()).includes('Bereit'); i++) {
    await canvas.dispatchEvent('mousemove', { movementX: 15, movementY: 25 })
    await page.waitForTimeout(150)
  }
  await expect(hint).toContainText('Bereit')
  await page.screenshot({ path: info.outputPath('zielen.jpg') })
  await canvas.dispatchEvent('mousedown', { button: 0 })
  await canvas.dispatchEvent('mouseup', { button: 0 })
  await expect(page.locator('#notice')).toContainText('Gebaut · Förderband')
  const { world, pose } = await exported(page)
  expect(world.spec).toEqual(spec)
  const [belt] = [...world.buildings.values()].filter((b) => b.kind === 'belt')
  // The look runs down to the ground of the flat map the simulation knows.
  let way = 0
  while (pose.y - Math.sin(pose.pitch) * way > ground(spec, pose.x + Math.sin(pose.yaw) * Math.cos(pose.pitch) * way, pose.z + Math.cos(pose.yaw) * Math.cos(pose.pitch) * way)) way += 0.02
  const flat = Math.cos(pose.pitch) * way
  expect({ x: belt.x, z: belt.z }).toEqual({ x: Math.floor((pose.x + Math.sin(pose.yaw) * flat) / 4), z: Math.floor((pose.z + Math.cos(pose.yaw) * flat) / 4) })
  expect(errors).toEqual([])
})

test('Planet: die Eisenlinie läuft, wird gespeichert und läuft nach dem Neuladen weiter', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('dialog', (d) => void d.accept())
  const { w, store, pose } = planetLine(spec)
  for (let i = 0; i < 1200; i++) w.step()
  const first = w.buildings.get(store.id)!.input.iron_plate!
  expect(first).toBeGreaterThan(0)
  await page.goto('./?renderer=webgl2')
  const choose = page.waitForEvent('filechooser')
  await button(page, 'Spielstand importieren').click()
  await (await choose).setFiles({ name: 'Planet.json', mimeType: 'application/json', buffer: Buffer.from(encode(w, pose)) })
  await button(page, 'Fortsetzen').click()
  await onPlanet(page)
  await page.waitForTimeout(12_000)
  await page.screenshot({ path: info.outputPath('linie.jpg') })
  await page.keyboard.press('v')
  await page.waitForTimeout(2500)
  await page.screenshot({ path: info.outputPath('linie-oben.jpg') })
  await page.keyboard.press('v')
  const then = await exported(page),
    plates = then.world.buildings.get(store.id)!.input.iron_plate!
  expect(plates).toBeGreaterThan(first)
  await button(page, 'Speichern').click()
  await expect(page.locator('.feedback')).toContainText('gespeichert')
  await page.reload()
  await button(page, 'Fortsetzen').click()
  await onPlanet(page)
  await page.waitForTimeout(12_000)
  const after = await exported(page)
  expect(after.world.spec).toEqual(spec)
  expect([...after.world.buildings.values()].map((b) => [b.id, b.kind, b.x, b.z])).toEqual([...then.world.buildings.values()].map((b) => [b.id, b.kind, b.x, b.z]))
  expect(after.world.buildings.get(store.id)!.input.iron_plate).toBeGreaterThan(plates)
  expect(Math.hypot(after.pose.x - pose.x, after.pose.z - pose.z)).toBeLessThan(0.01)
  expect(errors).toEqual([])
})
