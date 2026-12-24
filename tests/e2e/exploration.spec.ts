import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { buildable, deposits, fluid, ground } from '../../src/core/terrain-access'
import { WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { createWorldSpec } from '../../src/core/world-spec'
import { implemented } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { startTrip } from '../../src/simulation/exploration-trip'
import { SessionWorld } from '../../src/simulation/objectives'
import { worldScan } from '../../src/simulation/scanner'
import { playerControls } from '../fixtures/player'

// V0.10 G06: Erkundung als Spieler durchlaufen — ein fernes Eisenvorkommen mit Scanner und Erkundungsfahrzeug finden
// (Sichtgewinn), eine Probe nehmen, es markieren, speichern und nach dem Neustart an derselben Stelle wiederfinden.
// Belegt: identische Position, Probenergebnis, tatsächlicher Restvorrat und weiterhin unbekannte Gebiete (F + G).
// Paketprüfung G: der Scanner ortet das Lager vorher („unerkundet“); Probe, Rückweg und Wiederfinden gehen zu Fuß.
const spec = createWorldSpec({ width: 128, depth: 96, seed: 7, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
const cm = 4

async function exportSave(page: Page) {
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: 'JSON exportieren', exact: true }).click()
  return JSON.parse(await readFile((await (await downloaded).path())!, 'utf8'))
}

test('Erkundung: fernes Vorkommen mit Scanner und Fahrzeug finden, Probe nehmen, markieren, speichern, wiederfinden', async ({ page }, testInfo) => {
  const w = new SessionWorld(true, 'industrial', spec)
  w.guide.enabled = false
  w.researched = [...implemented]
  w.inventory.battery_cell = 3
  // Fernes Eisenlager, das am Start unbekannt ist; der Spieler startet ~10 Zellen daneben (außerhalb 24 m, G00).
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
  await page.goto('./?renderer=webgl2&graphics=low')
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()
  await page.getByLabel('Diagnose anzeigen').check()
  await page.getByRole('button', { name: 'Zurück', exact: true }).click()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Spielstand importieren', exact: true }).click()
  page.on('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({ name: 'erkundung.json', mimeType: 'application/json', buffer: Buffer.from(encode(w, pose)) })
  await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  // Scanner (Vermessung) ortet das ferne Lager in Reichweite: Richtung und Entfernung, „unerkundet“, keine Werte —
  // es bleibt unbekannt, bis Wagen oder Spieler es sehen (Paketprüfung G).
  const dark = new SessionWorld(true, 'industrial', spec)
  dark.exploration.reveal(pose.x, pose.z)
  const located = worldScan(pose.x, pose.z, dark).find((s) => s.item === 'iron_ore')!
  expect(located).toMatchObject({ deposit: far.id, knowledge: 'unknown', state: 'near' })
  expect(located.text).toContain('unerkundet')
  await expect(page.locator('#scanner')).toContainText('Scanner · Reichweite 160 m')
  await expect(page.locator('#scanner')).toContainText(located.text)
  await expect(page.locator('#scanner')).not.toContainText('Tiefe')
  expect(await page.evaluate(() => document.body.dataset.knownDeposits)).not.toContain(String(far.id))
  // Markieren: Kartenklick auf das ferne Lager setzt den Wegpunkt (rechteckige Karte, Felder = viewBox).
  await page.keyboard.press('m')
  const map = page.locator('[aria-label="Planetenkarte"]')
  await expect(map).toBeVisible()
  const box = (await map.boundingBox())!
  await map.click({ position: { x: (box.width * (far.x + 0.5)) / spec.width, y: box.height * (1 - (far.z + 0.5) / spec.depth) } })
  await expect(page.locator('#waypoints li').first()).toContainText('Wegpunkt 1')
  const [, wx, wz] = /(\d+) m, (\d+) m/.exec(await page.locator('#waypoints li').first().innerText()) ?? []
  const target = { x: Number(wx) / cm, z: Number(wz) / cm }
  // Klick auf die Zellmitte trifft die Ankerzelle des Lagers genau (nicht vertauscht, nicht versetzt).
  expect(target).toEqual({ x: far.x, z: far.z })
  // Zwilling in der Simulation: gleicher Kenntnisstand, Fahrt zum Wegpunkt und zurück — erwartete Werte für den Browser.
  const twin = new SessionWorld(true, 'industrial', spec)
  twin.researched = [...implemented]
  twin.inventory.battery_cell = 3
  twin.exploration.reveal(pose.x, pose.z)
  expect(startTrip(twin, target.x, target.z, from)).toBe('ok')
  const tripMs = (2 * (twin.trip!.path.length - 1) + 4) * 500 + 6000
  while (twin.trip) twin.step()
  const expected = {
    revealed: twin.exploration.revealedCount,
    known: twin.exploration.knownDeposits().map((d) => d.id).join(','),
    scan: worldScan(pose.x, pose.z, twin).find((s) => s.item === 'iron_ore')!.text,
  }
  expect(twin.exploration.depositState(far.id)).toBe('discovered')
  expect(expected.scan).toContain('unprobt')
  // Erkundungsfahrt starten: Wagen fährt los, deckt auf (Sichtgewinn), kehrt zurück; Marke auf der Karte.
  await page.locator('[data-act="trip/go"]').click()
  await expect(map.locator('[data-trip]')).toHaveCount(1)
  await page.getByRole('button', { name: 'Zurück ins Spiel', exact: true }).click()
  await expect.poll(() => page.evaluate(() => document.body.dataset.trip), { timeout: 15000 }).toMatch(/^out:[1-9]/)
  await expect.poll(() => page.evaluate(() => document.body.dataset.trip), { timeout: tripMs }).toBe('')
  await expect.poll(() => page.evaluate(() => document.body.dataset.revealed), { timeout: 5000 }).toBe(String(expected.revealed))
  await expect.poll(() => page.evaluate(() => document.body.dataset.knownDeposits)).toBe(expected.known)
  // Der Scanner hat das ferne Vorkommen gefunden: Entfernung, Richtung, unprobt.
  await expect(page.locator('#scanner')).toContainText(expected.scan)
  await page.screenshot({ path: testInfo.outputPath('erkundung-gefunden.png') })
  // Probe: der Spieler geht zu Fuß zum Lager (Wegpunktzelle), schaut auf das Erzfeld und drückt G — nichts wird abgebaut.
  const { pose: readPose, walk } = playerControls(page)
  const cell = { x: (far.x + 0.5) * cm, z: (far.z + 0.5) * cm }
  const aimAt = async () => {
    // Blickwinkel aus der tatsächlichen Augenhöhe der neuen Welt (Gelände + 1,75 m), nicht aus 1,75 m absolut.
    const cur = await readPose(),
      dx = cell.x - cur.x,
      dz = cell.z - cur.z,
      eye = ground(spec, cur.x, cur.z) + 1.75,
      targetY = ground(spec, cell.x, cell.z) + 0.2
    await page.dispatchEvent('canvas', 'mousemove', {
      movementX: Math.round((Math.atan2(dx, dz) - cur.yaw) / 0.002),
      movementY: Math.round((-Math.atan2(targetY - eye, Math.hypot(dx, dz)) - cur.pitch) / 0.002),
    })
    await page.waitForTimeout(250)
  }
  const besideX = cell.x + (from.x < far.x ? -1.8 : from.x > far.x ? 1.8 : 0),
    besideZ = cell.z + (from.x === far.x ? (from.z < far.z ? -1.8 : 1.8) : 0)
  await walk(besideX, besideZ)
  await aimAt()
  await expect(page.locator('#hint')).toContainText('G Probe')
  await page.keyboard.press('g')
  await expect(page.locator('#notice')).toContainText('Probe genommen · Eisenerz · Konzentration ' + far.conc + ' % · Tiefe ' + far.depth + ' m')
  await expect(page.locator('#scanner')).toContainText(far.conc + ' % · Tiefe ' + far.depth + ' m')
  await expect(page.locator('#waypoint')).toContainText('● Wegpunkt 1 · erreicht')
  // Zurück zum Start, dort speichern und neu starten.
  await walk(sx, sz)
  const home = await readPose()
  await page.keyboard.press('Escape')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'pause')
  await page.getByRole('button', { name: 'Speichern', exact: true }).click()
  await expect(page.locator('.feedback')).toContainText('gespeichert')
  await page.reload()
  await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  // Nach dem Neustart: identische Position, Wegpunkt mit Entfernung, Scanner nennt die Probe.
  const now = await readPose()
  expect(now.x).toBeCloseTo(home.x, 1)
  expect(now.z).toBeCloseTo(home.z, 1)
  await expect(page.locator('#waypoint')).toContainText('Wegpunkt 1 · ')
  await expect(page.locator('#waypoint')).not.toContainText('erreicht')
  await expect(page.locator('body')).toHaveAttribute('data-waypoint-beam', 'beam')
  await expect(page.locator('#scanner')).toContainText(far.conc + ' % · Tiefe ' + far.depth + ' m')
  // Wieder hinreisen: dem Wegpunkt zu Fuß folgen, bis er erreicht ist.
  await walk(besideX, besideZ)
  await expect(page.locator('#waypoint')).toContainText('● Wegpunkt 1 · erreicht')
  await page.screenshot({ path: testInfo.outputPath('erkundung-wieder-da.png') })
  // Abschlussbeleg aus dem exportierten Stand: Probe, Restvorrat, Wegpunkt, weiterhin unbekannte Gebiete.
  await page.keyboard.press('Escape')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'pause')
  const reloaded = await exportSave(page)
  const finalWorld = decode(JSON.stringify(reloaded)).world as SessionWorld
  expect(finalWorld.exploration.probed()).toEqual([far.id])
  expect(finalWorld.exploration.depositState(far.id)).toBe('sampled')
  expect(finalWorld.stock.remaining(far.id)).toBe(far.stock)
  expect(finalWorld.stock.taken(far.id)).toBe(0)
  const other = deposits(spec).find((d) => d.id !== far.id && finalWorld.exploration.depositState(d.id) === 'unknown')
  expect(other, 'weiterhin unbekanntes Gebiet').toBeDefined()
  expect(finalWorld.waypoints).toHaveLength(1)
  expect(finalWorld.waypoints[0]).toMatchObject({ x: target.x, z: target.z, label: 'Wegpunkt 1' })
  expect(Math.hypot(reloaded.player.x - cell.x, reloaded.player.z - cell.z)).toBeLessThan(4)
  expect(reloaded.exploration.probed).toEqual([far.id])
})

