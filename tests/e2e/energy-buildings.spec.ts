import { readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'
import { spawn } from '../../src/core/terrain'
import { catalog, describe, goal, type Kind } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { bankSpec } from '../../src/simulation/energy'
import { SessionWorld } from '../../src/simulation/objectives'

// The B1 save has advanced alloys and grid storage researched, so the four energy buildings are in the build menu.
const fixtures = join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves')
const saved = readFileSync(join(fixtures, 'v13-120-energy-materials.json'), 'utf8')
const energyKinds: Kind[] = ['aluminum_plant', 'alloy_foundry', 'battery_factory', 'storage_bank']
const nuclearKinds: Kind[] = ['fuel_plant', 'reactor', 'cooling_station', 'spent_fuel_store']
const aim = (x: number, z: number) => ({ x, z, range: 4, px: x * 4 - 2, pz: z * 4 - 2 })

async function load(page: Page, text: string) {
  await page.goto('./?renderer=webgl2')
  await expect(page.getByRole('button', { name: 'Neues Spiel', exact: true })).toBeVisible({ timeout: 45000 })
  // The picture test loads 72 saves, the game keeps 20: without this it would show the 20th from then on.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const r = indexedDB.open('iron-frontier')
        r.onerror = () => reject(r.error)
        r.onsuccess = () => {
          const names = [...r.result.objectStoreNames],
            t = r.result.transaction(names, 'readwrite')
          for (const name of names) t.objectStore(name).clear()
          t.oncomplete = () => {
            r.result.close()
            resolve()
          }
          t.onerror = () => reject(t.error)
        }
      }),
  )
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Spielstand importieren', exact: true }).click()
  // One accepting listener per load; a pending once-listener from an earlier load would accept the same dialog twice.
  page.removeAllListeners('dialog')
  page.on('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({
    name: 'energie.json',
    mimeType: 'application/json',
    buffer: Buffer.from(text),
  })
  // Until the import is through, this button still continues the save from an earlier load.
  await expect(page.locator('.feedback')).toContainText('Import abgeschlossen')
  await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
}

test('Energiebauten im Baukatalog, Speicherbank über das Baumenü platzieren', async ({ page }, testInfo) => {
  const world = decode(saved).world
  // Enough for the four costs together, and under the 500-item cap of a save.
  world.inventory = { steel_beam: 60, concrete: 30, cable: 90, electric_motor: 10, frame: 20, steel_plate: 20, controller: 6, battery: 20 }
  world.guide.enabled = false
  // First free anchor cell for a storage bank; the player stands 1.5 m west of it and looks at the ground there.
  let target: [number, number] | undefined
  for (let z = 20; z < 90 && !target; z += 2)
    for (let x = 20; x < 90 && !target; x += 2)
      if (world.check({ kind: 'storage_bank', x, z, rotation: 0, left: false }, aim(x, z)) === 'ok') target = [x, z]
  expect(target).toBeDefined()
  const [tx, tz] = target!
  await load(page, encode(world, { ...spawn, x: tx * 4 - 1.5, z: (tz + 1) * 4, yaw: Math.PI / 2, pitch: 0.45 }))

  const panel = page.locator('#panel')
  await page.keyboard.press('b')
  for (const kind of energyKinds) {
    const button = panel.locator(`[data-act="select/${kind}"]`)
    await expect(button).toBeEnabled()
    await expect(button).toContainText(catalog[kind].label)
    await expect(button).toContainText(describe(catalog[kind].cost))
  }
  await panel.locator('[data-act="select/storage_bank"]').click()
  await expect(page.locator('#hint')).toContainText('Speicherbank')
  await page.mouse.down()
  await page.mouse.up()
  await expect(page.locator('#notice')).toContainText('Gebaut')
  // The placed bank is read back from the save, then a fresh load is posed at it to open its menu.
  await page.keyboard.press('Escape')
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: 'JSON exportieren' }).click()
  const exported = decode(await readFile((await (await downloaded).path())!, 'utf8')).world
  const bank = [...exported.buildings.values()].find((b) => b.kind === 'storage_bank')!
  expect(bank).toBeDefined()
  await load(page, encode(exported, { ...spawn, x: bank.x * 4 - 1.5, z: (bank.z + 1) * 4, yaw: Math.PI / 2, pitch: 0.45 }))

  await page.keyboard.press('e')
  await expect(panel).toContainText('Ladezustand')
  await expect(panel).toContainText('100 MWh · 40 MW Laden/Entladen · 90 % Wirkungsgrad beim Laden')
  await page.screenshot({ path: testInfo.outputPath('speicherbank-menue.png') })
})

test('Energiemodelle von vorn, von der Seite und von oben, alle vier Drehungen, Speicherbank teilgeladen', async ({ page }, testInfo) => {
  // Nine page loads per kind, a good two minutes in all.
  test.setTimeout(240_000)
  for (const kind of [...energyKinds, ...nuclearKinds]) {
    const world = new SessionWorld()
    world.delivered = { ...goal }
    world.guide.enabled = false
    world.researched = [...implemented]
    // One model in each rotation, a 2 × 2 block five cells apart; the first free anchor wins.
    const offsets: [number, number][] = [[0, 0], [5, 0], [0, 5], [5, 5]]
    let anchor: [number, number] | undefined
    for (let z = 16; z < 100 && !anchor; z += 2)
      for (let x = 16; x < 100 && !anchor; x += 2) {
        world.inventory = { ...catalog[kind].cost }
        if (offsets.every(([dx, dz], rotation) => world.check({ kind, x: x + dx, z: z + dz, rotation, left: false }, aim(x + dx, z + dz)) === 'ok'))
          anchor = [x, z]
      }
    expect(anchor, kind).toBeDefined()
    const [ax, az] = anchor!
    offsets.forEach(([dx, dz], rotation) => {
      world.inventory = { ...catalog[kind].cost }
      expect(world.place({ kind, x: ax + dx, z: az + dz, rotation, left: false }, aim(ax + dx, az + dz)), kind).toBe('ok')
    })
    // The storage bank in rotation 0 is 60 % charged: three of its four segments light up.
    const size = catalog[kind].size
    if (kind === 'storage_bank') world.at(ax, az)!.charge = Math.round(bankSpec.capacity * 0.6)

    // The stock is emptied for the saves. Each rotation is seen from its +z side (front) and its +x side (side),
    // about 3 m out at eye level.
    world.inventory = {}
    for (const [rotation, [dx, dz]] of offsets.entries()) {
      const [x, z] = [ax + dx, az + dz]
      await load(page, encode(world, { ...spawn, x: (x + size / 2) * 4, z: (z + size) * 4 + 3, yaw: Math.PI, pitch: 0.2 }))
      await page.screenshot({ path: testInfo.outputPath(`${kind}-r${rotation}-vorn.png`) })
      await load(page, encode(world, { ...spawn, x: (x + size) * 4 + 3, z: (z + size / 2) * 4, yaw: -Math.PI / 2, pitch: 0.2 }))
      await page.screenshot({ path: testInfo.outputPath(`${kind}-r${rotation}-seite.png`) })
    }
    // Top view of the four rotations, from the north so the block sits above the centre of the view, clear of the
    // hotbar along the bottom edge.
    await load(page, encode(world, { ...spawn, x: (ax + 3.5) * 4, y: 50, z: (az + 3.5) * 4 - 14, yaw: 0, pitch: 1.45 }))
    await page.screenshot({ path: testInfo.outputPath(`${kind}-oben.png`) })
  }
})
