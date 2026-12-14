import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { spawn } from '../../src/core/terrain'
import { catalog, type Kind } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'

// D-69: the seven concept kinds, each in all four rotations. Models are drawn only within about 20 m of the
// camera (D-67), so every shot holds one building at close range.
const kinds: Kind[] = [
  'silicon_furnace',
  'wafer_station',
  'semiconductor_fab',
  'pcb_line',
  'electronics_assembler',
  'signal_sensor',
  'signal_controller',
]
// Candidate cells for the building; the first one where it places is used. Both lie on buildable ground,
// clear of the deposits at 60-61/82-83 and 70-71/84-85 in the north valley.
const sites: [number, number][] = [
  [50, 72],
  [42, 71],
]

// One building of one kind and rotation; its centre in metres (a cell is 4 m, a building of size s spans s cells).
function site(kind: Kind, rotation: number) {
  for (const [x, z] of sites) {
    const world = new SessionWorld()
    world.researched = [...implemented]
    world.guide.enabled = false
    world.inventory = { ...catalog[kind].cost }
    if (world.place({ kind, x, z, rotation, left: false }, { x, z, px: 0, pz: 0, range: 0 }) === 'ok') {
      const half = (catalog[kind].size * 4) / 2
      return { world, cx: x * 4 + half, cz: z * 4 + half }
    }
  }
  throw new Error('kein freier Bauplatz für ' + kind)
}

// Camera pose in metres; yaw and pitch as the save stores them.
function save(world: SessionWorld, x: number, y: number, z: number, yaw: number, pitch: number) {
  return encode(world, { ...spawn, x, y, z, yaw, pitch })
}

async function load(page: Page, buffer: string) {
  await page.goto('./?renderer=webgl2')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const chooser = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  page.once('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({ name: 'konzept.json', mimeType: 'application/json', buffer: Buffer.from(buffer) })
  await button('Fortsetzen').click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
}

async function shoot(page: Page, testInfo: TestInfo, name: string) {
  await page.waitForTimeout(1500)
  await page.screenshot({ path: testInfo.outputPath(name) })
}

// Camera about 10-14 m from an 8x8 centre (5-8 m for a 4x4), elevated about 32 degrees, looking down at the
// building from the front-right (A) or straight from the front (B), like the concept sheet. Positive pitch looks up here.
function pose(world: SessionWorld, cx: number, cz: number, size: number, side: 'A' | 'B') {
  const d = size === 2 ? 9 : 5.5,
    h = Math.hypot(d, d) * Math.tan((32 * Math.PI) / 180)
  const x = side === 'A' ? cx + d : cx,
    yaw = side === 'A' ? (-3 * Math.PI) / 4 : Math.PI
  return save(world, x, 2 + h, cz + d, yaw, size === 2 ? 0.2 : 0)
}

test('Konzeptmodelle aller sieben Typen in vier Drehungen, zwei Blickwinkel', async ({ page }, testInfo) => {
  test.setTimeout(900_000)
  for (const kind of kinds)
    for (let r = 0; r < 4; r++) {
      const { world, cx, cz } = site(kind, r)
      const size = catalog[kind].size
      await load(page, pose(world, cx, cz, size, 'A'))
      await shoot(page, testInfo, `${kind}-r${r}-a.png`)
      if (r === 0) {
        await load(page, pose(world, cx, cz, size, 'B'))
        await shoot(page, testInfo, `${kind}-r0-b.png`)
      }
    }
})

test('Klassische Modelle über die Einstellung Klassisch', async ({ page }, testInfo) => {
  await page.addInitScript(() => localStorage.setItem('iron-frontier.settings', JSON.stringify({ modelStyle: 'classic' })))
  const { world, cx, cz } = site('silicon_furnace', 0)
  await load(page, pose(world, cx, cz, catalog.silicon_furnace.size, 'A'))
  await shoot(page, testInfo, 'klassisch-silicon_furnace-r0-a.png')
})
