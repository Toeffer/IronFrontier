import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { catalog, type Kind, type Recipe, type Tech } from '../../src/data/catalog'
import { decode, encode } from '../../src/persistence/schema'
import type { SessionWorld } from '../../src/simulation/objectives'
import { plan } from '../../src/simulation/planner'
import { statistics } from '../../src/simulation/statistics'
import type { Building } from '../../src/simulation/world'

// V0.3 T07 and T08: phase C from the end of phase B with game commands only. Building material is
// hand-made from gathered iron ore; everything the motor line processes comes from miners.
const v5 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v5-040-phase-b.json'), 'utf8')

// Player stands at the origin, outside every footprint below.
const aim = (x: number, z: number) => ({ x, z, range: 0, px: 0, pz: 0 })
function times(n: number, f: () => unknown) {
  for (let i = 0; i < n; i++) expect(f()).toBe('ok')
}
// Hand-made iron from the free iron cell (12, 13); the miner below takes (13, 14).
function ingots(w: SessionWorld, n: number) {
  times(n, () => w.gather(12, 13, 0))
  times(n, () => w.craft('smelt_iron'))
}
function plates(w: SessionWorld, n: number) {
  for (let done = 0; done < n; done += 15) {
    const batch = Math.min(15, n - done)
    ingots(w, 2 * batch)
    times(batch, () => w.craft('make_plate'))
  }
}
function rods(w: SessionWorld, n: number) {
  ingots(w, n)
  times(n, () => w.craft('make_rod'))
}
function put(w: SessionWorld, kind: Kind, x: number, z: number, rotation = 0, left = false): Building {
  const cost = catalog[kind].cost,
    plate = (cost.iron_plate ?? 0) - (w.inventory.iron_plate ?? 0),
    rod = (cost.iron_rod ?? 0) - (w.inventory.iron_rod ?? 0)
  if (plate > 0) plates(w, plate)
  if (rod > 0) rods(w, rod)
  expect(w.place({ kind, x, z, rotation, left }, aim(x, z))).toBe('ok')
  return w.at(x, z)!
}
// n belts from (x, z) on, all facing r (0 = +z, 1 = +x, 2 = -z, 3 = -x).
function run(w: SessionWorld, x: number, z: number, r: number, n: number) {
  const [dx, dz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][r]
  for (let i = 0; i < n; i++) put(w, 'belt', x + dx * i, z + dz * i, r)
}
function runUntil(w: SessionWorld, done: () => boolean, limit: number) {
  for (let i = 0; i < limit && !done(); i++) w.step()
  expect(done()).toBe(true)
}
function research(w: SessionWorld, tech: Tech) {
  expect(w.startResearch(tech)).toBe('ok')
  runUntil(w, () => w.researched.includes(tech), 5000)
}
const recipe = (w: SessionWorld, b: Building, id: Recipe) => expect(w.setRecipe(b, id, true)).toBe('ok')

// Visual review poses: a standing cell with free neighbours in a distance band around a target cell.
function standing(w: SessionWorld, [tx, tz]: [number, number], near: number, far: number, side: (dz: number) => boolean) {
  const open = (x: number, z: number) => x >= 7 && z >= 7 && x <= 56 && z <= 56 && !w.at(x, z)
  const mid = (near + far) / 2
  const cells: [number, number][] = []
  for (let x = 7; x <= 56; x++)
    for (let z = 7; z <= 56; z++) {
      const d = Math.hypot(x - tx, z - tz)
      if (d >= near && d <= far && side(z - tz) && open(x, z) && open(x + 1, z) && open(x - 1, z) && open(x, z + 1) && open(x, z - 1))
        cells.push([x, z])
    }
  expect(cells.length).toBeGreaterThan(0)
  const off = ([x, z]: [number, number]) => Math.abs(Math.hypot(x - tx, z - tz) - mid)
  return cells.sort((a, b) => off(a) - off(b))[0]
}
// Eye height 1.75, looking from one cell centre at another; world units are 4 per cell.
function viewFrom([x, z]: [number, number], [tx, tz]: [number, number], y: number) {
  const dx = (tx - x) * 4,
    dz = (tz - z) * 4
  return { x: x * 4 + 2, y: 1.75, z: z * 4 + 2, yaw: Math.atan2(dx, dz), pitch: Math.atan2(1.75 - y, Math.hypot(dx, dz)) }
}

it('Phase C ist mit einer Motorenlinie aus Rohstoffen durchspielbar', () => {
  const w = decode(v5).world
  const at = (x: number, z: number) => w.at(x, z)!
  expect(w.phase?.id).toBe('electromechanics')
  expect(w.deliverPhase('frame', 1)).toBe(0)

  // Slag recovery keeps the steelworks running: slag storage (23, 26) -> curve (23, 25) -> constructor (22, 25)
  // -> storages (21, 25) and (20, 25). A generator at (20, 24) takes the frame area off the nearly full one at (27, 29).
  research(w, 'process_recovery')
  expect(w.setOutlet(at(23, 26), 'slag')).toBe('ok')
  put(w, 'curve', 23, 25, 2, false)
  recipe(w, put(w, 'constructor', 22, 25, 3), 'make_aggregate')
  expect(w.setOutlet(put(w, 'storage', 21, 25, 3), 'all')).toBe('ok')
  put(w, 'storage', 20, 25, 3)
  put(w, 'generator', 20, 24)
  // Without the beam storage every beam goes to the frame assembler.
  expect(w.demolish(at(23, 24).id, 0)).toBe('ok')

  runUntil(w, () => w.available('frame') >= 10, 20000)
  research(w, 'industrial_electrics')
  rods(w, 20)
  times(10, () => w.craft('make_gear'))
  runUntil(w, () => w.available('frame') >= 10, 20000)
  research(w, 'logistics_2')

  // Steel for the four assemblers: the steel outlet stays closed for a while.
  const steel = at(24, 26)
  expect(w.setOutlet(steel, null)).toBe('ok')
  runUntil(w, () => w.available('steel_ingot') >= 48, 20000)
  expect(w.withdraw(steel)).toBe('ok')
  expect(w.setOutlet(steel, 'steel_ingot')).toBe('ok')

  // Rod line on the second iron field: miner (13, 14) north, rods east along z 18 to the gear constructor (20, 17).
  put(w, 'generator', 15, 15)
  put(w, 'miner', 13, 14, 0)
  recipe(w, put(w, 'smelter', 13, 15, 0), 'smelt_iron')
  recipe(w, put(w, 'constructor', 13, 16, 0), 'make_rod')
  put(w, 'belt', 13, 17, 0)
  put(w, 'curve', 13, 18, 0, false)
  run(w, 14, 18, 1, 6)
  put(w, 'curve', 20, 18, 1, false)
  recipe(w, put(w, 'constructor', 20, 17, 2), 'make_gear')
  // Rotor assembler (20, 15) rot 2: gears into (20, 16); plates into (21, 16) from the north and from the east.
  recipe(w, put(w, 'assembler', 20, 15, 2), 'make_rotor')
  // Plate splitter (22, 17): right -> curve (21, 17) down, front -> curve (22, 16) west, left -> curve (23, 17) down.
  put(w, 'splitter', 22, 17, 2)
  put(w, 'curve', 21, 17, 3, true)
  put(w, 'curve', 22, 16, 2, false)
  put(w, 'curve', 23, 17, 1, false)
  // Stator assembler (23, 15) rot 2: plates into (23, 16), coils from the east into (24, 16).
  recipe(w, put(w, 'assembler', 23, 15, 2), 'make_stator')
  // Coil assembler (25, 15) rot 3: wire from (27, 15), rods from (27, 16); coils leave (25, 16) westwards.
  recipe(w, put(w, 'assembler', 25, 15, 3), 'make_coil')
  // Motor assembler (21, 11) rot 2: rotors via (21, 13), stators via (22, 13), cables from the constructor (23, 12).
  recipe(w, put(w, 'assembler', 21, 11, 2), 'make_motor')
  put(w, 'curve', 20, 14, 2, true)
  put(w, 'curve', 21, 14, 1, false)
  put(w, 'belt', 21, 13, 2)
  put(w, 'belt', 23, 14, 2)
  put(w, 'curve', 23, 13, 2, false)
  put(w, 'curve', 22, 13, 3, true)
  recipe(w, put(w, 'constructor', 23, 12, 3), 'make_cable')
  put(w, 'storage', 21, 10, 2)
  put(w, 'generator', 22, 14)
  put(w, 'generator', 28, 13)

  // Rods for the coils: splitter (26, 24) in the rod column, left output east and down x 27.
  expect(w.demolish(at(26, 24).id, 0)).toBe('ok')
  put(w, 'splitter', 26, 24, 2)
  put(w, 'curve', 27, 24, 1, false)
  run(w, 27, 23, 2, 7)
  put(w, 'curve', 27, 16, 2, false)

  // Wire from storage (38, 35) around x 39 to the splitter (39, 15): west along z 15 to the coils, down to z 12
  // and west to the cable constructor. The splitter (30, 12) feeds a second cable constructor for the delivery.
  put(w, 'curve', 38, 36, 0, false)
  put(w, 'curve', 39, 36, 1, false)
  run(w, 39, 35, 2, 20)
  put(w, 'splitter', 39, 15, 2)
  run(w, 38, 15, 3, 12)
  run(w, 39, 14, 2, 2)
  put(w, 'curve', 39, 12, 2, false)
  run(w, 38, 12, 3, 8)
  put(w, 'splitter', 30, 12, 3)
  run(w, 29, 12, 3, 6)
  recipe(w, put(w, 'constructor', 30, 11, 2), 'make_cable')
  put(w, 'storage', 30, 10, 2)
  expect(w.setOutlet(at(38, 35), 'copper_wire')).toBe('ok')

  // Every machine has power and no generator is overloaded.
  w.power()
  for (const b of w.sorted()) if (catalog[b.kind].mw) expect(w.powered(b)).toBe(true)
  for (const b of w.sorted()) if (b.kind === 'generator') expect(w.grid(b)!.load).toBeLessThanOrEqual(w.grid(b)!.capacity)

  // Frames for the last research (20) and the delivery (60), then the steel line makes plates for the motors.
  runUntil(w, () => w.available('frame') >= 80, 40000)
  recipe(w, at(24, 25), 'steel_plate')
  put(w, 'belt', 23, 24, 3)
  put(w, 'curve', 22, 24, 3, true)
  run(w, 22, 23, 2, 6)
  runUntil(w, () => w.available('electric_motor') >= 10, 10000)
  research(w, 'industrial_mastery')
  expect(w.motorTest.streak).toBe(0)

  expect(w.deliverPhase('frame', 60)).toBe(60)
  expect(w.deliverPhase('cable', 100)).toBe(100)
  expect(w.phase?.id).toBe('electromechanics')

  // Ist-Test. One steelworks makes 20 steel/min = 10 plates/min; a motor needs 3 plates, so the line is
  // steel-bound at 10/3 motors/min. The planner gives the same bound: 5 motors/min need 1.5 steelworks.
  const steelworks = plan('electric_motor', 5).machines.find((m) => m.recipe === 'make_steel')!.count
  const expected = ((5 / steelworks) * 3000) / 600
  expect(expected).toBeCloseTo(50 / 3)
  // Two windows of 5 min after the ramp-up. A motor job takes 120 ticks, so a window boundary splits at most
  // one job: each window lies within ±1 motor of the steel bound.
  for (let k = 0; k < 2; k++) {
    const before = w.produced.electric_motor ?? 0
    for (let i = 0; i < 3000; i++) w.step()
    expect(Math.abs((w.produced.electric_motor ?? 0) - before - expected)).toBeLessThanOrEqual(1)
  }
  // The statistics show the same rate as the ledger: at least 1 motor/min, the P0 target.
  const row = statistics(w, 3000).recipes.find((r) => r.recipe === 'make_motor')!
  expect(Math.abs(row.actual - 10 / 3)).toBeLessThanOrEqual(0.2)

  // Its windows start with the first motor after the research, so the second one ends a little later.
  runUntil(w, () => w.motorTest.streak === 2, 3000)
  // The steelworks still runs, and the motor delivery closes phase C.
  expect(w.status(at(23, 27))).not.toMatch(/blockiert|Anschluss/)
  runUntil(w, () => w.available('electric_motor') >= 30, 10000)
  expect(w.deliverPhase('electric_motor', 30)).toBe(30)
  expect(w.completedPhases).toEqual(['mechanization', 'industrialization', 'electromechanics'])
  expect(w.phase).toBeUndefined()

  // Visual review (npm run review): look from the south edge (cell 27, 38) over the motor plant.
  const reviewDir = process.env.IRON_FRONTIER_REVIEW_DIR
  if (reviewDir) {
    // Overview: standing north of the motor assemblers (cells 20..25, 11..17), looking south over the plant.
    const north = standing(w, [22, 14], 4, 7, (dz) => dz < 0)
    writeFileSync(join(reviewDir, 'motor-plant.json'), encode(w, viewFrom(north, [22, 14], 1)))
    // Close view: the plate splitter (22, 17) with its curves, from the south at eye height, aimed slightly down.
    const south = standing(w, [22, 17], 1.5, 2.5, (dz) => dz > 0)
    writeFileSync(join(reviewDir, 'motor-splitter.json'), encode(w, viewFrom(south, [22, 17], 0.6)))
  }
}, 60000)
