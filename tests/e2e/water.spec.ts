import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { buildable, fluid, footprintBuildable, ground } from '../../src/core/terrain-access'
import { WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { createWorldSpec } from '../../src/core/world-spec'
import { add } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'

// V0.10 D02: Ufer und Wasserentnahme im Browser. Spielstand auf dem neuen Gelände (Generator 'world', Seed 7):
// Die Figur steht südlich des Flusses neben einer Pumpe, die in den Fluss fördert und einen Tank füllt. Sie läuft
// bis zur Uferkante, wird vom Wasser gestoppt, speichert, lädt neu (Wasserentnahme läuft weiter) und kehrt zurück.
const spec = createWorldSpec({ width: 512, depth: 512, seed: 7, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
const centre = (i: number) => (i + 0.5) * 4

function riverWorld() {
  const w = new SessionWorld(false, 'legacy', spec)
  w.guide.enabled = false
  w.researched = [...implemented]
  // Flusszelle suchen, deren Nordnachbarn Land und flach genug für Rohr und Tank sind.
  let spot: { x: number; z: number } | null = null
  for (let x = 20; x < 300 && !spot; x++)
    for (let z = 150; z < 260 && !spot; z++)
      if (
        fluid(spec, x, z) === 'water' &&
        fluid(spec, x, z + 1) === null &&
        fluid(spec, x, z + 2) === null &&
        buildable(spec, x, z + 2) &&
        footprintBuildable(spec, [{ x, z: z + 1 }, { x, z: z + 2 }])
      )
        spot = { x, z }
  expect(spot, 'Flussstelle').not.toBeNull()
  const put = (kind: 'water_pump' | 'pipe' | 'tank' | 'generator', x: number, z: number) => {
    add(w.inventory, w.buildCost(kind, { x, z }))
    expect(w.place({ kind, x, z, rotation: 0, left: false }, { x, z, range: 3, px: -1000, pz: -1000 }), kind).toBe('ok')
    w.inventory = {}
    return w.at(x, z)!
  }
  put('water_pump', spot!.x, spot!.z)
  put('pipe', spot!.x, spot!.z + 1)
  const tank = put('tank', spot!.x, spot!.z + 2)
  // Generator im Umkreis versorgt die Pumpe (Bestandsregel: Radiusnetz).
  let powered = false
  for (let dx = -3; dx <= 3 && !powered; dx++)
    for (let dz = -3; dz <= 3 && !powered; dz++) {
      const x = spot!.x + dx,
        z = spot!.z + 3 + dz
      if (!buildable(spec, x, z) || fluid(spec, x, z) !== null || w.at(x, z)) continue
      add(w.inventory, w.buildCost('generator', { x, z }))
      if (w.place({ kind: 'generator', x, z, rotation: 0, left: false }, { x, z, range: 3, px: -1000, pz: -1000 }) === 'ok') powered = true
      w.inventory = {}
    }
  expect(powered, 'Generator').toBe(true)
  // Südufer: die südlichste Wasserzelle dieser Spalte (der Fluss ist mehrere Zellen breit, die Pumpe steht am Nordufer).
  let firstWet = spot!.z
  while (fluid(spec, spot!.x, firstWet - 1) === 'water') firstWet--
  // Start drei Zellen südlich des Flusses, Blick nach Norden (+z) auf das Wasser.
  const px = centre(spot!.x),
    pz = centre(firstWet - 3)
  const pose = { x: px, y: ground(spec, px, pz) + 1.75, z: pz, yaw: 0, pitch: 0 }
  return { w, pose, spot: spot!, tankId: tank.id, firstWet }
}

async function exportSave(page: Page) {
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: 'JSON exportieren', exact: true }).click()
  return JSON.parse(await readFile((await (await downloaded).path())!, 'utf8'))
}
async function walk(page: Page, key: 'w' | 's', ms: number) {
  await page.keyboard.down(key)
  await page.waitForTimeout(ms)
  await page.keyboard.up(key)
  await page.waitForTimeout(250)
}
function tankWater(saved: { buildings: { id: number; fluid?: { water?: number } }[] }, id: number) {
  return saved.buildings.find((b) => b.id === id)?.fluid?.water ?? 0
}

test('Gewässer: Uferkante hält, Pumpe fördert Wasser, nach Laden weiter und Rückkehr zu Fuß', async ({ page }) => {
  const { w, pose, spot, tankId, firstWet } = riverWorld()
  const saved = encode(w, pose)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('./?renderer=webgl2&graphics=low')
  const chooser = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  page.once('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({ name: 'gewaesser.json', mimeType: 'application/json', buffer: Buffer.from(saved) })
  await button('Fortsetzen').click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  // Der Fluss läuft: Pumpe und Tank fördern Wasser, während die Figur am Ufer steht.
  await page.waitForTimeout(2500)
  await page.keyboard.press('Escape')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'pause')
  const atStart = await exportSave(page)
  const water0 = tankWater(atStart, tankId)
  expect(water0, 'Wasser im Tank').toBeGreaterThan(0)
  expect(atStart.player.x).toBeCloseTo(pose.x, 1)
  expect(atStart.player.y).toBeCloseTo(ground(spec, atStart.player.x, atStart.player.z) + 1.75, 1)
  // Zurück ins Spiel und bis zur Uferkante nach Norden laufen: das Wasser stoppt die Figur.
  await button('Fortsetzen').click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  await walk(page, 'w', 3200)
  await page.keyboard.press('Escape')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'pause')
  const atShore = await exportSave(page)
  const cellX = Math.floor(atShore.player.x / 4),
    cellZ = Math.floor(atShore.player.z / 4)
  expect(cellX).toBe(spot.x)
  // Erste Wasserzelle nördlich des Startorts (firstWet): ihre Südgrenze ist die Uferkante.
  // Die Figur ist bis an die Uferkante gelaufen und dort stehen geblieben: die Zelle voraus ist Wasser.
  expect(atShore.player.z, 'bis zur Uferkante gelaufen').toBeGreaterThan(atStart.player.z + 1)
  expect(atShore.player.z, 'steckt nicht im Wasser').toBeLessThan(firstWet * 4 - 0.05)
  expect(atShore.player.z, 'steht an der Uferkante').toBeGreaterThan(firstWet * 4 - 0.7)
  expect(cellZ).toBe(firstWet - 1)
  expect(fluid(spec, cellX, cellZ), 'Uferzelle').toBeNull()
  expect(fluid(spec, cellX, cellZ + 1), 'Wasser voraus').toBe('water')
  expect(tankWater(atShore, tankId), 'Pumpe fördert weiter').toBeGreaterThanOrEqual(water0)
  // Dort speichern, Seite neu laden und fortsetzen: Uferkante und Wasserentnahme bestehen weiter.
  await button('Speichern').click()
  await expect(page.locator('.feedback')).toContainText('gespeichert')
  await page.reload()
  await button('Fortsetzen').click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  await page.waitForTimeout(2000)
  await page.keyboard.press('Escape')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'pause')
  const reloaded = await exportSave(page)
  expect(reloaded.player.x).toBeCloseTo(atShore.player.x, 0)
  expect(Math.abs(reloaded.player.z - atShore.player.z)).toBeLessThan(1)
  expect(tankWater(reloaded, tankId), 'Wasser nach dem Laden').toBeGreaterThanOrEqual(tankWater(atShore, tankId))
  // Rückkehr: rückwärts vom Ufer weg nach Süden, die Figur verlässt das Wasser wieder.
  await button('Fortsetzen').click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  await walk(page, 's', 3500)
  await page.keyboard.press('Escape')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'pause')
  const back = await exportSave(page)
  expect(back.player.z, 'zurückgetreten').toBeLessThan(spot.z * 4 - 4)
  expect(fluid(spec, Math.floor(back.player.x / 4), Math.floor(back.player.z / 4))).toBeNull()
  expect(back.player.y).toBeCloseTo(ground(spec, back.player.x, back.player.z) + 1.75, 1)
})

