import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { buildable, deposits, fluid, ground } from '../../src/core/terrain-access'
import { WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { createWorldSpec } from '../../src/core/world-spec'
import { MAP_SIZES } from '../../src/data/maps'
import { implemented } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { startTrip } from '../../src/simulation/exploration-trip'
import { SessionWorld } from '../../src/simulation/objectives'
import { worldScan } from '../../src/simulation/scanner'
import { playerControls } from '../fixtures/player'

// V0.10 H01a: G06 auf der Kartengröße Tutorial (128 × 128) wiederholen — fernes Eisenlager mit Scanner und
// Erkundungsfahrt finden, Probe nehmen, markieren, speichern und nach Neustart an derselben Stelle wiederfinden.
const size = MAP_SIZES.find((m) => m.id === 'tutorial')!
const spec = createWorldSpec({ width: size.width, depth: size.depth, seed: size.seeds[0], generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
const cm = 4

test('H01a: G06 auf Tutorial 128 × 128 — finden, Probe, markieren, speichern, wiederfinden', async ({ page }) => {
  const w = new SessionWorld(true, 'industrial', spec)
  w.guide.enabled = false
  w.researched = [...implemented]
  w.inventory.battery_cell = 3
  const far = deposits(spec).find((d) => d.item === 'iron_ore' && w.exploration.depositState(d.id) === 'unknown')!
  expect(far, 'fernes Eisenlager').toBeDefined()
  let from = { x: far.x - 10, z: far.z }
  for (const [dx, dz] of [[-10, 0], [10, 0], [0, -10], [0, 10], [-9, 0], [9, 0], [0, 9], [0, -9]])
    if (buildable(spec, far.x + dx, far.z + dz) && fluid(spec, far.x + dx, far.z + dz) === null) {
      from = { x: far.x + dx, z: far.z + dz }
      break
    }
  const sx = (from.x + 0.5) * cm,
    sz = (from.z + 0.5) * cm,
    pose = { x: sx, y: ground(spec, sx, sz) + 1.75, z: sz, yaw: 0, pitch: 0 }
  const accept = async (text: string, name: string) => {
    const chooser = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: 'Spielstand importieren', exact: true }).click()
    page.once('dialog', (d) => d.accept())
    await (await chooser).setFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text) })
    await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
    await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  }
  // Zwilling: Fahrt zum fernen Lager, erwartete Aufdeckung und Scannertext danach.
  const twin = new SessionWorld(true, 'industrial', spec)
  twin.researched = [...implemented]
  twin.inventory.battery_cell = 3
  twin.exploration.reveal(pose.x, pose.z)
  expect(startTrip(twin, far.x, far.z, from)).toBe('ok')
  const steps = twin.trip!.path.length - 1
  while (twin.trip) twin.step()
  const scan = worldScan(pose.x, pose.z, twin).find((s) => s.item === 'iron_ore')!
  expect(scan.deposit, 'Scanner nennt das ferne Lager').toBe(far.id)
  expect(scan.text).toContain('unprobt')
  await page.goto('./?renderer=webgl2&graphics=low')
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()
  await page.getByLabel('Diagnose anzeigen').check()
  await page.getByRole('button', { name: 'Zurück', exact: true }).click()
  await accept(encode(w, pose), 'karte128.json')
  await expect(page.locator('#scanner')).toContainText('Scanner · Reichweite 160 m')
  await expect(page.locator('#scanner')).not.toContainText('Tiefe')
  // Markieren: Kartenklick auf die Ankerzelle des fernen Lagers (Karte im Maß 128 × 128).
  await page.keyboard.press('m')
  const map = page.locator('[aria-label="Planetenkarte"]')
  await expect(map).toBeVisible()
  await expect(map).toHaveAttribute('viewBox', '0 0 128 128')
  const box = (await map.boundingBox())!
  await map.click({ position: { x: (box.width * (far.x + 0.5)) / spec.width, y: (box.height * (far.z + 0.5)) / spec.depth } })
  await expect(page.locator('#waypoints li').first()).toContainText('Wegpunkt 1')
  const [, wx, wz] = /(\d+) m, (\d+) m/.exec(await page.locator('#waypoints li').first().innerText()) ?? []
  expect({ x: Number(wx) / cm, z: Number(wz) / cm }).toEqual({ x: far.x, z: far.z })
  // Erkundungsfahrt starten, fahren lassen, warten bis sie zurück ist; der Scanner findet das Lager.
  await page.locator('[data-act="trip/go"]').click()
  await expect(map.locator('[data-trip]')).toHaveCount(1)
  await page.getByRole('button', { name: 'Zurück ins Spiel', exact: true }).click()
  await expect.poll(() => page.evaluate(() => document.body.dataset.trip), { timeout: 15000 }).toMatch(/^out:[1-9]/)
  await expect.poll(() => page.evaluate(() => document.body.dataset.trip), { timeout: (2 * steps + 8) * 500 + 6000 }).toBe('')
  await expect.poll(() => page.evaluate(() => document.body.dataset.knownDeposits)).toContain(String(far.id))
  await expect(page.locator('#scanner')).toContainText(scan.text)
  // Probe: Spieler an das Lager setzen (Export, Pose ändern, neu laden), ausrichten, G drücken.
  await page.keyboard.press('Escape')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'pause')
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: 'JSON exportieren', exact: true }).click()
  const exported = JSON.parse(await readFile((await (await downloaded).path())!, 'utf8'))
  const carried = decode(JSON.stringify(exported)).world as SessionWorld
  const cell = { x: (far.x + 0.5) * cm, z: (far.z + 0.5) * cm },
    probePose = { x: cell.x - 1.8, z: cell.z, y: 0, yaw: 0, pitch: 0 }
  probePose.y = ground(spec, probePose.x, probePose.z) + 1.75
  await page.reload()
  await accept(encode(carried, probePose), 'karte128b.json')
  const { pose: readPose } = playerControls(page)
  const cur = await readPose(),
    targetY = ground(spec, cell.x, cell.z) + 0.2,
    dx = cell.x - cur.x,
    dz = cell.z - cur.z
  await page.dispatchEvent('canvas', 'mousemove', {
    movementX: Math.round((Math.atan2(dx, dz) - cur.yaw) / 0.002),
    movementY: Math.round((-Math.atan2(targetY - probePose.y, Math.hypot(dx, dz)) - cur.pitch) / 0.002),
  })
  await page.waitForTimeout(250)
  await expect(page.locator('#hint')).toContainText('G Probe')
  await page.keyboard.press('g')
  await expect(page.locator('#notice')).toContainText('Probe genommen · Eisenerz · Konzentration ' + far.conc + ' % · Tiefe ' + far.depth + ' m')
  await expect(page.locator('#scanner')).toContainText(far.conc + ' % · Tiefe ' + far.depth + ' m')
  // Speichern, Neustart, fortsetzen: identische Position, Probe, Restvorrat und weiterhin unbekannte Gebiete.
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Speichern', exact: true }).click()
  await expect(page.locator('.feedback')).toContainText('gespeichert')
  await page.reload()
  await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  const now = await readPose()
  expect(now.x).toBeCloseTo(probePose.x, 1)
  expect(now.z).toBeCloseTo(probePose.z, 1)
  await expect(page.locator('#waypoint')).toContainText('● Wegpunkt 1 · erreicht')
  await page.keyboard.press('Escape')
  const again = page.waitForEvent('download')
  await page.getByRole('button', { name: 'JSON exportieren', exact: true }).click()
  const reloaded = JSON.parse(await readFile((await (await again).path())!, 'utf8'))
  const finalWorld = decode(JSON.stringify(reloaded)).world as SessionWorld
  expect(finalWorld.exploration.probed()).toEqual([far.id])
  expect(finalWorld.exploration.depositState(far.id)).toBe('sampled')
  expect(finalWorld.stock.remaining(far.id)).toBe(far.stock)
  expect(finalWorld.waypoints[0]).toMatchObject({ x: far.x, z: far.z, label: 'Wegpunkt 1' })
  expect(reloaded.player.x).toBeCloseTo(probePose.x, 2)
  expect(deposits(spec).some((d) => d.id !== far.id && finalWorld.exploration.depositState(d.id) === 'unknown')).toBe(true)
})

