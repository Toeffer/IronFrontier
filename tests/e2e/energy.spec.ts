import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { spawn } from '../../src/core/terrain'
import { catalog, type Kind, type Tech } from '../../src/data/catalog'
import { decode, encode } from '../../src/persistence/schema'
import type { Building } from '../../src/simulation/world'

// Saves validate the research chain and the phase, so the world starts from the won phase-A save like the integration tests.
const fixtures = join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves')
const v4 = readFileSync(join(fixtures, 'v4-030-phase-a.json'), 'utf8')
// The V0.7 techs follow the full V0.6 chain of the v12 save.
const chain = JSON.parse(readFileSync(join(fixtures, 'v12-110-regional-supply.json'), 'utf8')).researched as Tech[]

test('Netzpriorität, Netzanzeige und Speicherbank-Menü zeigen den Netzstand', async ({ page }, testInfo) => {
  const world = decode(v4).world
  world.researched = [...chain, 'advanced_alloys', 'grid_storage']
  world.inventory = { iron_plate: 60, iron_rod: 40, copper_wire: 40, concrete: 20, steel_beam: 60, steel_plate: 20, frame: 40, cable: 90, electric_motor: 20, controller: 10, battery: 40, coal: 10 }
  const aim = (x: number, z: number) => ({
    x,
    z,
    // Crafted save: the build range is not the point of this test, so every cell counts as in reach.
    range: 4,
    px: x * 4 - 2,
    pz: z * 4 - 2,
  })
  // The pole in the middle; the machines on the ring four cells out (within connection reach), at least three cells apart.
  const [cx, cz] = [31, 30]
  const ring = [] as [number, number][]
  for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) if (Math.max(Math.abs(dx), Math.abs(dz)) === 4) ring.push([cx + dx, cz + dz])
  const placed: Building[] = []
  const near = (kind: Kind): Building => {
    for (const [x, z] of ring) {
      if (placed.some((b) => Math.max(Math.abs(b.x - x), Math.abs(b.z - z)) < 3)) continue
      if (world.place({ kind, x, z, rotation: 0, left: false }, aim(x, z)) === 'ok') {
        placed.push(world.at(x, z)!)
        return placed[placed.length - 1]
      }
    }
    throw new Error(kind + ' has no free cell on the ring')
  }
  expect(world.place({ kind: 'power_pole', x: cx, z: cz, rotation: 0, left: false }, aim(cx, cz))).toBe('ok')
  const pole = world.at(cx, cz)!
  const gen = near('coal_generator')
  const high = near('alloy_foundry')
  const mid = near('constructor')
  const low = near('alloy_foundry')
  const bank = near('storage_bank')
  for (const b of [gen, high, mid, low, bank]) expect(world.connect(b.id, pole.id, 5)).toBe('ok')
  // Priorities 1 / 5 / 9; 40 MW from the generator cannot carry all three classes (30 + 4 + 30 MW).
  expect(world.setGridPriority(high, 1)).toBe('ok')
  expect(world.setGridPriority(low, 9)).toBe('ok')
  gen.input.coal = 30
  // Empty bank: the 6 MW surplus charges it; a charged bank would carry all three classes from 40 + 40 MW.
  bank.charge = 0
  world.guide.enabled = false

  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const panel = page.locator('#panel')
  // Load pose as in trucks.spec.ts: 1.5 m west of the building, looking east at it. The cell west of it must be free.
  // Pitch 0.45, not 0.13: at 0.13 the eye-level ray passes over a machine and 'e' finds nothing within reach.
  const posed = (b: Building) => {
    const s = catalog[b.kind].size
    expect(world.at(b.x - 1, b.z + Math.floor(s / 2))).toBeUndefined()
    return { ...spawn, x: b.x * 4 - 1.5, z: (b.z + s / 2) * 4, yaw: Math.PI / 2, pitch: 0.45 }
  }
  const load = async (pose: typeof spawn) => {
    await page.goto('./?renderer=webgl2')
    const chooser = page.waitForEvent('filechooser')
    await button('Spielstand importieren').click()
    await (await chooser).setFiles({
      name: 'netz.json',
      mimeType: 'application/json',
      buffer: Buffer.from(encode(world, pose)),
    })
    // Until then the button continues the save of the import before.
    await expect(page.locator('.feedback')).toContainText('Import abgeschlossen')
    await button('Fortsetzen').click()
    await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  }
  const close = async () => {
    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
    await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  }

  // The consumer on priority 9 gets priority 7; the choice survives a reopen.
  await load(posed(low))
  await page.keyboard.press('e')
  await expect(panel).toBeVisible()
  await expect(panel).toContainText('Netzpriorität')
  await expect(page.locator('#grid-priority')).toHaveValue('9')
  await page.locator('#grid-priority').selectOption('7')
  await button('Priorität übernehmen').click()
  await expect(panel).toContainText('Priorität übernommen')
  await close()
  await page.keyboard.press('e')
  await expect(panel).toBeVisible()
  await expect(page.locator('#grid-priority')).toHaveValue('7')
  await expect(panel).toContainText('1 bleibt am längsten am Netz, 9 wird zuerst abgeworfen.')
  await page.screenshot({ path: testInfo.outputPath('netz-prioritaet.png') })
  await close()
  // The shed consumer says so in its status.
  await page.keyboard.press('e')
  await expect(panel).toContainText('Abgeworfen (Priorität 7)')
  await close()

  // Fresh import of the original world (priority 9): the generator lists its classes and the shed one.
  await load(posed(gen))
  await page.keyboard.press('e')
  await expect(panel).toBeVisible()
  await expect(panel).toContainText('Leistung 40 MW · Last 64 MW · versorgt 34 MW · abgeworfen 30 MW')
  await expect(panel).toContainText('Priorität 1 · 30 MW · versorgt')
  await expect(panel).toContainText('Priorität 5 · 4 MW · versorgt')
  await expect(panel).toContainText('Priorität 9 · 30 MW · abgeworfen')
  await expect(panel).toContainText('1 Generator (1 mit Brennstoff) · 3 Verbraucher')
  // A shed class means the spare MW cannot carry it: no reserve figure then.
  await expect(panel).not.toContainText('Reserve')
  await expect(panel).toContainText(/Speicher \d+,\d \/ 100 MWh · lädt 6 MW/)
  await close()

  // Fresh import posed at the bank: its charge, its rate and the network it sits in.
  await load(posed(bank))
  await page.keyboard.press('e')
  await expect(panel).toBeVisible()
  await expect(panel).toContainText(/Ladezustand · \d+,\d MWh · \d+ %/)
  await expect(panel).toContainText('100 MWh · 40 MW Laden/Entladen · 90 % Wirkungsgrad beim Laden')
  await expect(panel).toContainText(/Netz · \d+/)
  await page.screenshot({ path: testInfo.outputPath('speicherbank.png') })
  await close()
  await page.keyboard.press('p')
  await expect(panel.getByRole('heading', { name: 'Stromnetze' })).toBeVisible()
  await expect(panel).toContainText('Leistung 40 MW · Last 64 MW · versorgt 34 MW · abgeworfen 30 MW')
  await expect(panel).toContainText('Priorität 9 · 30 MW · abgeworfen')
})
