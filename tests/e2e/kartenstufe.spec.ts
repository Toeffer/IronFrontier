import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { buildable, deposits, fluid, ground } from '../../src/core/terrain-access'
import { WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { createWorldSpec } from '../../src/core/world-spec'
import { enabledMapSizes } from '../../src/data/maps'
import { implemented } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { startTrip } from '../../src/simulation/exploration-trip'
import { SessionWorld } from '../../src/simulation/objectives'
import { worldScan } from '../../src/simulation/scanner'
import { playerControls } from '../fixtures/player'

// V0.10 H01: G06 auf jeder freigegebenen Kartengröße wiederholen — fernes Eisenlager mit Scanner und
// Erkundungsfahrt finden, Probe nehmen, markieren, speichern und nach Neustart an derselben Stelle wiederfinden.
const cm = 4
for (const size of enabledMapSizes()) {
const spec = createWorldSpec({ width: size.width, depth: size.depth, seed: size.seeds[0], generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
test('H01: G06 auf ' + size.label + ' ' + size.width + ' × ' + size.depth + ' — finden, Probe, markieren, speichern, wiederfinden', async ({ page }) => {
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
  await page.goto('./?renderer=webgl2&graphics=low')
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()
  await page.getByLabel('Diagnose anzeigen').check()
  await page.getByRole('button', { name: 'Zurück', exact: true }).click()
  await accept(encode(w, pose), 'karte.json')
  await expect(page.locator('#scanner')).toContainText('Scanner · Reichweite 160 m')
  await expect(page.locator('#scanner')).not.toContainText('Tiefe')
  // Markieren: Kartenklick auf die Ankerzelle des fernen Lagers ; auf großen Karten trifft ein Bildpunkt nicht jede Zelle genau.
  await page.keyboard.press('m')
  const map = page.locator('[aria-label="Planetenkarte"]')
  await expect(map).toBeVisible()
  await expect(map).toHaveAttribute('viewBox', '0 0 ' + spec.width + ' ' + spec.depth)
  const box = (await map.boundingBox())!
  await map.click({ position: { x: (box.width * (far.x + 0.5)) / spec.width, y: (box.height * (far.z + 0.5)) / spec.depth } })
  await expect(page.locator('#waypoints li').first()).toContainText('Wegpunkt 1')
  const [, wx, wz] = /(\d+) m, (\d+) m/.exec(await page.locator('#waypoints li').first().innerText()) ?? []
  const goal = { x: Number(wx) / cm, z: Number(wz) / cm },
    // Mausereignisse sind ganzzahlig: unter zwei Bildpunkten je Zelle kann der Klick die Nachbarzelle treffen.
    coarse = 2 * spec.width > box.width ? Math.ceil(spec.width / box.width) : 0
  expect(Math.max(Math.abs(goal.x - far.x), Math.abs(goal.z - far.z))).toBeLessThanOrEqual(coarse)
  // Zwilling: Fahrt zum Wegpunkt, erwartete Aufdeckung und Scannertext danach.
  const twin = new SessionWorld(true, 'industrial', spec)
  twin.researched = [...implemented]
  twin.inventory.battery_cell = 3
  twin.exploration.reveal(pose.x, pose.z)
  expect(startTrip(twin, goal.x, goal.z, from)).toBe('ok')
  const steps = twin.trip!.path.length - 1
  while (twin.trip) twin.step()
  const scan = worldScan(pose.x, pose.z, twin).find((s) => s.item === 'iron_ore')!
  expect(scan.deposit, 'Scanner nennt das ferne Lager').toBe(far.id)
  expect(scan.text).toContain('unprobt')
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
  await accept(encode(carried, probePose), 'karte-b.json')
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
  await expect(page.locator('#waypoint')).toContainText(coarse ? 'Wegpunkt 1' : '● Wegpunkt 1 · erreicht')
  await page.keyboard.press('Escape')
  const again = page.waitForEvent('download')
  await page.getByRole('button', { name: 'JSON exportieren', exact: true }).click()
  const reloaded = JSON.parse(await readFile((await (await again).path())!, 'utf8'))
  const finalWorld = decode(JSON.stringify(reloaded)).world as SessionWorld
  expect(finalWorld.exploration.probed()).toEqual([far.id])
  expect(finalWorld.exploration.depositState(far.id)).toBe('sampled')
  expect(finalWorld.stock.remaining(far.id)).toBe(far.stock)
  expect(finalWorld.waypoints[0]).toMatchObject({ ...goal, label: 'Wegpunkt 1' })
  expect(reloaded.player.x).toBeCloseTo(probePose.x, 2)
  expect(deposits(spec).some((d) => d.id !== far.id && finalWorld.exploration.depositState(d.id) === 'unknown')).toBe(true)
})
}
