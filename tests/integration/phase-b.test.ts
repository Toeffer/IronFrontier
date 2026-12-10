import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import type { Kind, Recipe, Tech } from '../../src/data/catalog'
import { decode } from '../../src/persistence/schema'
import type { SessionWorld } from '../../src/simulation/objectives'
import { outPorts, type Building } from '../../src/simulation/world'

const v4 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v4-030-phase-a.json'), 'utf8')

// Player stands at the origin, outside every footprint below.
const aim = (x: number, z: number) => ({ x, z, range: 0, px: 0, pz: 0 })
function put(w: SessionWorld, kind: Kind, x: number, z: number, rotation = 0, left = false): Building {
  expect(w.place({ kind, x, z, rotation, left }, aim(x, z))).toBe('ok')
  return w.at(x, z)!
}
// n belts from (x, z) on, all facing r (0 = +z, 1 = +x, 2 = -z, 3 = -x).
function run(w: SessionWorld, x: number, z: number, r: number, n: number) {
  const [dx, dz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][r]
  for (let i = 0; i < n; i++) put(w, 'belt', x + dx * i, z + dz * i, r)
}
function gatherTimes(w: SessionWorld, x: number, z: number, times: number) {
  for (let i = 0; i < times; i++) expect(w.gather(x, z, 0)).toBe('ok')
}
function craftTimes(w: SessionWorld, id: Recipe, times: number) {
  for (let i = 0; i < times; i++) expect(w.craft(id)).toBe('ok')
}
function runUntil(w: SessionWorld, done: () => boolean, limit = 4000) {
  for (let i = 0; i < limit && !done(); i++) w.step()
  expect(done()).toBe(true)
}
function research(w: SessionWorld, tech: Tech) {
  expect(w.startResearch(tech)).toBe('ok')
  runUntil(w, () => w.researched.includes(tech), 5000)
}
// Hand-made iron from the free iron cells at (12, 13).
function ingots(w: SessionWorld, n: number) {
  gatherTimes(w, 12, 13, n)
  craftTimes(w, 'smelt_iron', n)
}
// Batches of 15: the fixture's copper wire and rods already fill most of the 500-item inventory.
function plates(w: SessionWorld, n: number) {
  for (let done = 0; done < n; done += 15) {
    const batch = Math.min(15, n - done)
    ingots(w, 2 * batch)
    craftTimes(w, 'make_plate', batch)
  }
}

it('Phase B ist durchspielbar', () => {
  const w = decode(v4).world
  expect(w.phase?.id).toBe('industrialization')

  // Rods from the fixture's rod storage; ten coal by hand for power_grid.
  expect(w.withdraw(w.at(24, 35)!)).toBe('ok')
  gatherTimes(w, 21, 42, 10)

  // Steelmaking: 20 ingots by hand, 10 coke from the coke storage.
  ingots(w, 20)
  research(w, 'steelmaking')

  // Concrete for the steelworks (10) and the coal generator (4) from the limestone line.
  runUntil(w, () => w.available('concrete') >= 14)
  expect(w.withdraw(w.at(40, 22)!)).toBe('ok')

  // Steel line, part 1: iron miner (24, 30) -> smelter (24, 29) feeds the steelworks' back in-port directly.
  // Steelworks (23, 27) rot 2: steel out (24, 27) into storage (24, 26), slag out (23, 27) into storage (23, 26).
  // A legacy generator at (27, 29) powers the north machines.
  plates(w, 50)
  put(w, 'generator', 27, 29)
  put(w, 'miner', 24, 30, 2)
  expect(w.setRecipe(put(w, 'smelter', 24, 29, 2), 'smelt_iron')).toBe('ok')
  const sw = put(w, 'steelworks', 23, 27, 2)
  expect(w.setRecipe(sw, 'make_steel')).toBe('ok')
  const [steelOut, slagOut] = outPorts(sw)
  expect([steelOut.x, steelOut.z, steelOut.dir]).toEqual([24, 27, 2])
  expect([slagOut.x, slagOut.z, slagOut.dir]).toEqual([23, 27, 2])
  put(w, 'storage', 24, 26, 2)
  put(w, 'storage', 23, 26, 2)

  // Coke line: storage (20, 44) with its outlet set to coke, belted north along x 23 into the second in-port (23, 28).
  plates(w, 20)
  put(w, 'curve', 20, 45, 0, false)
  run(w, 21, 45, 1, 2)
  put(w, 'curve', 23, 45, 1, false)
  run(w, 23, 44, 2, 16)

  // Logistics I unlocks storage outlets.
  plates(w, 15)
  research(w, 'logistics_1')
  expect(w.setOutlet(w.at(20, 44)!, 'coke')).toBe('ok')

  // Advanced fabrication: 20 steel ingots straight from the steel storage.
  runUntil(w, () => w.available('steel_ingot') >= 20, 20000)
  research(w, 'advanced_fabrication')

  // Steel plates and screws for assembly are hand-crafted from steel and rods.
  runUntil(w, () => w.available('steel_ingot') >= 20, 20000)
  expect(w.withdraw(w.at(24, 26)!)).toBe('ok')
  craftTimes(w, 'steel_plate', 10)
  craftTimes(w, 'make_screw', 5)

  // Power grid: coal miner (21, 42) feeds the coal generator (21, 43) directly; poles (25, 38) and (25, 33) wire it to the steelworks.
  plates(w, 10)
  research(w, 'power_grid')
  // Plates for the remaining machines and belts (about 70).
  plates(w, 35)
  plates(w, 35)
  put(w, 'miner', 21, 42, 0)
  const cg = put(w, 'coal_generator', 21, 43, 0)
  const pb = put(w, 'power_pole', 25, 38)
  const pa = put(w, 'power_pole', 25, 33)
  expect(w.connect(cg.id, pb.id, 0)).toBe('ok')
  expect(w.connect(pb.id, pa.id, 0)).toBe('ok')
  expect(w.connect(pa.id, sw.id, 0)).toBe('ok')
  runUntil(w, () => w.grid(sw)?.running === true, 5000)

  // Assembly: 10 steel plates and 20 screws.
  research(w, 'assembly')

  // Screw line: rod storage (24, 35) with its outlet set to rods, belted to the screw constructor (25, 23) rot 3.
  expect(w.setOutlet(w.at(24, 35)!, 'iron_rod')).toBe('ok')
  put(w, 'belt', 24, 36, 0)
  put(w, 'curve', 24, 37, 0, false)
  put(w, 'belt', 25, 37, 1)
  put(w, 'curve', 26, 37, 1, false)
  run(w, 26, 36, 2, 13)
  put(w, 'curve', 26, 23, 2, false)
  expect(w.setRecipe(put(w, 'constructor', 25, 23, 3), 'make_screw')).toBe('ok')

  // Beam line: steel storage (24, 26) outlet to the beam constructor (24, 25), then a splitter (24, 24).
  // Splitter front feeds the assembler (23, 22) rot 2; its side output (23, 24) is a storage for delivery.
  // The assembler's output (23, 22) goes into storage (23, 21).
  runUntil(w, () => w.available('steel_ingot') >= 12, 5000)
  expect(w.withdraw(w.at(24, 26)!)).toBe('ok')
  expect(w.setRecipe(put(w, 'constructor', 24, 25, 2), 'steel_beam')).toBe('ok')
  put(w, 'splitter', 24, 24, 2)
  put(w, 'storage', 23, 24, 3)
  put(w, 'storage', 23, 21, 2)
  expect(w.setRecipe(put(w, 'assembler', 23, 22, 2), 'make_frame')).toBe('ok')
  expect(w.setOutlet(w.at(24, 26)!, 'steel_ingot')).toBe('ok')

  runUntil(w, () => w.available('steel_beam') >= 30 && w.available('frame') >= 20, 40000)
  expect(w.deliverPhase('steel_beam', 30)).toBe(30)
  expect(w.deliverPhase('frame', 20)).toBe(20)

  expect(w.completedPhases).toEqual(['mechanization', 'industrialization'])
  expect(w.phase?.id).toBe('electromechanics')
  expect(w.craft('make_steel')).toBe('recipe')
  expect(w.craft('make_frame')).toBe('recipe')
}, 30000)
