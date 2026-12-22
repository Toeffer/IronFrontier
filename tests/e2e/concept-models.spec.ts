import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { ground, spawn } from '../../src/core/terrain'
import { catalog, goal, type Kind } from '../../src/data/catalog'
import { followUps } from '../../src/data/follow-up'
import { implemented } from '../../src/data/tech'
import { encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'

// D-69: the thirteen concept kinds (K1 electronics, K2 industry and energy), each in all four rotations. Models are drawn
// only within about 20 m of the camera (D-67), so every shot holds one building at close range.
const kinds: Kind[] = [
  'silicon_furnace',
  'wafer_station',
  'semiconductor_fab',
  'pcb_line',
  'electronics_assembler',
  'signal_sensor',
  'signal_controller',
  'coke_oven',
  'steelworks',
  'assembler',
  'research_lab',
  'coal_generator',
  'power_pole',
]
// Candidate cells for the building; the first one where it places is used. Both lie on buildable ground,
// clear of the deposits at 60-61/82-83 and 70-71/84-85 in the north valley.
const sites: [number, number][] = [
  [50, 72],
  [42, 71],
]

// K3: pumps stand on a fluid deposit cell (terrain.ts fluidDeposits); the 12 m plants on flat ground inland, so the camera stays off the map rim.
// A Map, not an object literal: kindSites.get('constructor') would be Object.prototype.constructor.
const kindSites = new Map<Kind, [number, number][]>([
  ['refinery', [[30, 40]]],
  ['polymer_plant', [[30, 40]]],
  ['chemical_plant', [[30, 40]]],
  [
    'water_pump',
    [
      [73, 37],
      [85, 13],
      [20, 77],
    ],
  ],
  [
    'oil_pump',
    [
      [79, 22],
      [83, 47],
    ],
  ],
])

// K4: a part of a short layout, its cell offset from the origin and its rotation.
type Part = [kind: Kind, dx: number, dz: number, rotation: number]

// Places the parts on a fresh world; null when one of them does not fit.
function layout(origin: [number, number], parts: Part[]) {
  const world = new SessionWorld()
  world.researched = [...implemented]
  world.guide.enabled = false
  world.delivered = { ...goal }
  const need: Record<string, number> = {}
  for (const [kind] of parts) for (const [item, n] of Object.entries(catalog[kind].cost)) need[item] = (need[item] ?? 0) + 2 * n
  world.inventory = need as typeof world.inventory
  for (const [kind, dx, dz, rotation] of parts) {
    const x = origin[0] + dx,
      z = origin[1] + dz
    if (world.place({ kind, x, z, rotation, left: false }, { x, z, px: 0, pz: 0, range: 0 }) !== 'ok') return null
  }
  return world
}

// The first origin from the list where every part fits.
function layoutAt(origins: [number, number][], parts: Part[]) {
  for (const origin of origins) {
    const world = layout(origin, parts)
    if (world) return { world, origin }
  }
  return null
}

// One building of one kind and rotation; its centre in metres (a cell is 4 m, a building of size s spans s cells).
function site(kind: Kind, rotation: number, left = false) {
  for (const [x, z] of kindSites.get(kind) ?? sites) {
    const world = new SessionWorld()
    world.researched = [...implemented]
    world.guide.enabled = false
    // The research lab unlocks once the delivery goal is met (objectives.won).
    world.delivered = { ...goal }
    // The buffer is unlocked by the follow-up order 'collecting-line' (objectives.canBuild); the orders complete in sequence.
    if (kind === 'buffer') world.completedFollowUps = followUps.slice(0, followUps.findIndex((o) => o.id === 'collecting-line') + 1).map((o) => o.id)
    world.inventory = { ...catalog[kind].cost }
    if (world.place({ kind, x, z, rotation, left }, { x, z, px: 0, pz: 0, range: 0 }) === 'ok') {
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
  // Jeder Import belegt einen Speicherplatz (D-89): vorher leeren, die Tests laden über hundert Stände.
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const r = indexedDB.open('iron-frontier', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('slots')
    r.onerror = () => reject(r.error)
    r.onsuccess = () => {
      const t = r.result.transaction('slots', 'readwrite')
      t.objectStore('slots').clear()
      t.oncomplete = () => { r.result.close(); resolve() }
    }
  }))
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const chooser = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  // Replace the listener of the previous load, so a load without a dialog cannot leave a stale one behind.
  page.removeAllListeners('dialog')
  page.on('dialog', (dialog) => void dialog.accept())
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
  const d = size === 3 ? 10 : size === 2 ? 9 : 5.5,
    h = Math.hypot(d, d) * Math.tan((32 * Math.PI) / 180)
  const x = side === 'A' ? cx + d : cx,
    yaw = side === 'A' ? (-3 * Math.PI) / 4 : Math.PI
  return save(world, x, 2 + h, cz + d, yaw, size === 3 ? 0.25 : size === 2 ? 0.2 : 0)
}

test('Konzeptmodelle aller dreizehn Typen in vier Drehungen, zwei Blickwinkel', async ({ page }, testInfo) => {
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

// K2: a coal generator with coal in its hopper, and a power line between two poles three cells to either side.
test('Konzeptmodelle: versorgter Kohlegenerator und Stromleitung zwischen zwei Masten', async ({ page }, testInfo) => {
  const world = new SessionWorld()
  world.researched = [...implemented]
  world.guide.enabled = false
  world.inventory = { iron_plate: 80, iron_rod: 60, copper_wire: 60, concrete: 20 }
  const [x, z] = [50, 72]
  const place = (kind: Kind, cx: number, cz: number) =>
    world.place({ kind, x: cx, z: cz, rotation: 0, left: false }, { x: cx, z: cz, px: 0, pz: 0, range: 0 })
  expect(place('coal_generator', x, z)).toBe('ok')
  expect(place('power_pole', x - 3, z)).toBe('ok')
  expect(place('power_pole', x + 3, z)).toBe('ok')
  const poles = [...world.buildings.values()].filter((b) => b.kind === 'power_pole')
  expect(world.connect(poles[0]!.id, poles[1]!.id, 0)).toBe('ok')
  // A smelter on the second pole is the consumer, so the generator reports that it supplies power.
  const spot = [[x + 3, z - 3], [x + 3, z + 3], [x + 6, z], [x + 3, z + 6], [x + 6, z + 3]].find(([sx, sz]) => place('smelter', sx!, sz!) === 'ok')
  expect(spot).toBeDefined()
  const smelter = [...world.buildings.values()].find((b) => b.kind === 'smelter')!
  expect(world.connect(poles[1]!.id, smelter.id, 0)).toBe('ok')
  const generator = [...world.buildings.values()].find((b) => b.kind === 'coal_generator')!
  expect(world.connect(poles[0]!.id, generator.id, 0)).toBe('ok')
  generator.input.coal = 10
  // Centre between the poles, 12 m in front of the generator, looking back at it from the front.
  const cx = x * 4 + 2, cz = z * 4 + 2, d = 12
  const h = Math.hypot(d, d) * Math.tan((32 * Math.PI) / 180)
  await load(page, save(world, cx, 2 + h, cz + d, Math.PI, 0))
  await shoot(page, testInfo, 'kohlegenerator-stromleitung.png')
})

// K3: the chemistry kinds, a water pump with a pipe on its outlet, and the three 12 m plants that need a wider camera.
const chemistry: Kind[] = [
  'water_pump',
  'oil_pump',
  'refinery',
  'polymer_plant',
  'chemical_plant',
  'polymer_depot',
  'fuel_storage',
]

test('Konzeptmodelle Chemie: sieben Typen in Drehung 0, zwei Blickwinkel', async ({ page }, testInfo) => {
  test.setTimeout(900_000)
  for (const kind of chemistry) {
    const { world, cx, cz } = site(kind, 0)
    const size = catalog[kind].size
    await load(page, pose(world, cx, cz, size, 'A'))
    await shoot(page, testInfo, `${kind}-r0-a.png`)
    await load(page, pose(world, cx, cz, size, 'B'))
    await shoot(page, testInfo, `${kind}-r0-b.png`)
  }
})

// K3: a water pump with a straight pipe on its outlet, the pipe on the cell in front of the front port.
test('Konzeptmodelle Chemie: Wasserpumpe mit angeschlossenem Rohr', async ({ page }, testInfo) => {
  const { world, cx, cz } = site('water_pump', 0)
  const [x, z] = [cx / 4 - 0.5, cz / 4 - 0.5]
  world.inventory = { ...world.inventory, ...catalog.pipe.cost }
  const pipe = world.place({ kind: 'pipe', x, z: z + 1, rotation: 0, left: false }, { x, z: z + 1, px: 0, pz: 0, range: 0 })
  expect(pipe).toBe('ok')
  await load(page, pose(world, cx, cz, 2, 'B'))
  await shoot(page, testInfo, 'water_pump-rohr-b.png')
})

test('Klassische Modelle über die Einstellung Klassisch', async ({ page }, testInfo) => {
  await page.addInitScript(() => localStorage.setItem('iron-frontier.settings', JSON.stringify({ modelStyle: 'classic' })))
  const { world, cx, cz } = site('silicon_furnace', 0)
  await load(page, pose(world, cx, cz, catalog.silicon_furnace.size, 'A'))
  await shoot(page, testInfo, 'klassisch-silicon_furnace-r0-a.png')
})

// K4: the twelve logistics and fluid kinds one by one in rotation 0, and the left-hand bend.
const logistics: [Kind, boolean][] = [
  ['belt', false],
  ['belt_mk2', false],
  ['curve', false],
  ['curve', true],
  ['curve_mk2', false],
  ['splitter', false],
  ['merger', false],
  ['buffer', false],
  ['pipe', false],
  ['pipe_curve', false],
  ['pipe_tee', false],
  ['valve', false],
  ['tank', false],
]
test('Konzeptmodelle Logistik und Fluid: Einzelbilder in Drehung 0', async ({ page }, testInfo) => {
  test.setTimeout(900_000)
  for (const [kind, left] of logistics) {
    const { world, cx, cz } = site(kind, 0, left)
    await load(page, pose(world, cx, cz, catalog[kind].size, 'A'))
    await shoot(page, testInfo, `${kind}${left ? '-links' : ''}-r0-a.png`)
  }
})

// K4: a short belt line with a bend, a splitter and a merger, every belt loaded with plates.
const lineSites: [number, number][] = [
  [30, 40],
  [50, 72],
  [42, 71],
]
test('Konzeptmodelle Logistik: Förderbandlinie mit Kurve, Verteiler und Zusammenführer', async ({ page }, testInfo) => {
  const found = layoutAt(lineSites, [
    ['belt', 0, 0, 0],
    ['belt', 0, 1, 0],
    ['curve', 0, 2, 0],
    ['belt', 1, 2, 1],
    ['splitter', 2, 2, 1],
    ['belt', 3, 2, 1],
    ['merger', 4, 2, 1],
  ])
  expect(found).not.toBeNull()
  const { world, origin } = found!
  for (const b of world.buildings.values()) if (b.slots.length) b.slots.fill('iron_plate')
  await load(page, wide(world, (origin[0] + 2) * 4, (origin[1] + 1.5) * 4))
  await shoot(page, testInfo, 'logistik-linie.png')
})

// K4: a water pump with a pipe run on its outlet: straight pipe, bend, tee, valve and tank. The first pump site that fits is used.
test('Konzeptmodelle Fluid: Pumpe mit Rohrbogen, T-Stück, Ventil und Tank', async ({ page }, testInfo) => {
  const found = layoutAt(kindSites.get('water_pump')!, [
    ['water_pump', 0, 0, 0],
    ['pipe', 0, 1, 0],
    ['pipe_curve', 0, 2, 0],
    ['pipe_tee', 1, 2, 0],
    ['valve', 2, 2, 1],
    ['tank', 3, 2, 1],
  ])
  expect(found).not.toBeNull()
  const { world, origin } = found!
  await load(page, wide(world, (origin[0] + 2) * 4, (origin[1] + 1.5) * 4))
  await shoot(page, testInfo, 'pumpe-rohrstrang.png')
})

// Camera for a short layout: 14 m out, elevated about 32 degrees above the ground at its centre, looking at it from the front-right.
function wide(world: SessionWorld, cx: number, cz: number) {
  const d = 18,
    h = Math.hypot(d, d) * Math.tan((32 * Math.PI) / 180)
  return save(world, cx + d, ground(cx, cz) + 2 + h, cz + d, (-3 * Math.PI) / 4, 0.12)
}
