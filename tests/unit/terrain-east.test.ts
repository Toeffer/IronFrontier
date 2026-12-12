import { expect, it } from 'vitest'
import {
  buildable,
  CELL,
  DEPTH,
  deposits,
  fluidDeposits,
  props,
  SEED,
  spawn,
  station,
  vertexHeight,
  WIDTH,
} from '../../src/core/terrain'
import { items, type Bag, type Item, type Kind, type Tech } from '../../src/data/catalog'
import { techs } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import { World, type Placement } from '../../src/simulation/world'

// Post-order walk of the prerequisites: a valid research order that ends at tech.
function chainTo(tech: Tech): Tech[] {
  const done: Tech[] = []
  const visit = (t: Tech) => {
    if (done.includes(t)) return
    for (const p of techs[t].requires) visit(p)
    done.push(t)
  }
  visit(tech)
  return done
}

const stock: Bag = Object.fromEntries(items.map((k) => [k, 999]))

function put(w: SessionWorld, kind: Kind, x: number, z: number, rotation = 0) {
  const p: Placement = { kind, x, z, rotation, left: false }
  expect(w.place(p, { x, z, range: 5, px: x * 4 - 1, pz: z * 4 + 2 })).toBe('ok')
  return w.at(x, z)!
}

// The V0.3 height rule, which the ridge must leave unchanged west of the pass.
function oldHeight(x: number, z: number) {
  const rim = Math.max(0, 28 - Math.min(x, z, 256 - x, 256 - z))
  return rim * (0.36 + 0.14 * Math.sin(x * 0.073) + 0.13 * Math.cos(z * 0.085))
}

it('Höhe bleibt gegenüber V0.3 unverändert, westlich des Passes und im Westen des Ridges', () => {
  for (let x = 0; x <= 256; x += 4)
    for (let z = 0; z <= 256; z += 4)
      // V0.9 (D-62): the north ridge changes z 228–256 m inside its pass, which the old formula does not know.
      if ((Math.abs(z - 126) >= 28 || x <= 228) && (z <= 228 || Math.abs(x - 126) >= 28)) expect(vertexHeight(x, z)).toBe(oldHeight(x, z))
})

it('Bebaubarkeit im Westen bleibt, nur die Passzellen werden neu freigegeben', () => {
  for (let x = 0; x < 64; x++)
    for (let z = 0; z < 64; z++) {
      const old = x >= 7 && x <= 56 && z >= 7 && z <= 56 && (x !== station.x || z !== station.z)
      const pass = x >= 57 && x <= 63 && z >= 28 && z <= 34
      // V0.9 (D-62): the north pass x 28–34, z 57–63 is new land.
      const northPass = x >= 28 && x <= 34 && z >= 57 && z <= 63
      expect(buildable(x, z), `${x},${z}`).toBe(old || pass || northPass)
    }
})

it('jede bebaubare Zelle liegt eben', () => {
  for (let x = 0; x < WIDTH; x++)
    for (let z = 0; z < DEPTH; z++) {
      if (!buildable(x, z)) continue
      for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]])
        expect(vertexHeight((x + u) * CELL, (z + v) * CELL) === 0, `${x},${z}`).toBe(true)
    }
})

it('Vorkommen ab Version 3 liegen bebaubar in x 71–88 und überschneiden sich nicht', () => {
  const fresh = [
    ...deposits.filter((d) => d.since === 3),
    ...fluidDeposits.filter((d) => d.since === 3),
  ].flatMap((d) => d.cells)
  for (const [x, z] of fresh) {
    expect(buildable(x, z)).toBe(true)
    expect(x >= 71 && x <= 88).toBe(true)
  }
  const all = [...deposits, ...fluidDeposits].flatMap((d) => d.cells.map((c) => c.join(',')))
  expect(new Set(all).size).toBe(all.length)
  for (const item of ['sulfur', 'salt'] as Item[])
    expect(deposits.filter((d) => d.since === 3 && d.item === item).length).toBeGreaterThanOrEqual(2)
  for (const fluid of ['water', 'crude_oil'] as const)
    expect(fluidDeposits.filter((d) => d.since === 3 && d.fluid === fluid).length).toBeGreaterThanOrEqual(2)
})

it('kein Prop steht näher als 1,6 m an einer bebaubaren Zelle', () => {
  const cells: [number, number][] = []
  for (let x = 0; x < WIDTH; x++) for (let z = 0; z < DEPTH; z++) if (buildable(x, z)) cells.push([x, z])
  const near = props(SEED).filter((p) =>
    cells.some(([x, z]) => {
      const dx = Math.max(x * CELL - p.x, 0, p.x - (x + 1) * CELL),
        dz = Math.max(z * CELL - p.z, 0, p.z - (z + 1) * CELL)
      return Math.hypot(dx, dz) < 1.6
    }),
  )
  expect(near).toEqual([])
})

it('Pumpen nur auf ihrem Vorkommen, Miner nur auf Erz, andere Gebäude nie darauf', () => {
  const w = new World()
  w.inventory = { ...stock }
  const check = (kind: Kind, x: number, z: number) =>
    w.check({ kind, x, z, rotation: 0, left: false }, { x, z, range: 0, px: 0, pz: 0 })
  expect(check('water_pump', 73, 36)).toBe('ok')
  expect(check('water_pump', 79, 22)).toBe('ore')
  expect(check('water_pump', 74, 40)).toBe('ore')
  expect(check('oil_pump', 79, 22)).toBe('ok')
  expect(check('tank', 73, 36)).toBe('ore')
  expect(check('miner', 76, 44)).toBe('ok')
})

it('eine versorgte Wasserpumpe auf Wasser füllt ihren Puffer', () => {
  const w = new SessionWorld()
  w.researched = chainTo('fluid_handling')
  w.inventory = { ...stock }
  put(w, 'generator', 72, 40)
  const pump = put(w, 'water_pump', 73, 36)
  w.step()
  expect(pump.fluid).toEqual({ water: 100 })
})

it('ein Miner auf Schwefel fördert Schwefel', () => {
  const w = new SessionWorld()
  w.inventory = { ...stock }
  put(w, 'generator', 74, 46)
  const miner = put(w, 'miner', 76, 44)
  for (let i = 0; i < 25; i++) w.step()
  expect(miner.output.sulfur ?? 0).toBeGreaterThan(0)
})

it('Schema: Pumpe auf Wasser und Rohr bei x 88 bleiben erhalten, Baugrund bleibt streng', () => {
  const w = new SessionWorld()
  w.researched = chainTo('fluid_handling')
  w.inventory = { ...stock }
  put(w, 'water_pump', 73, 36)
  put(w, 'pipe', 88, 40, 1)
  // Saves cap the inventory at 500 items; the stock above is only for placing.
  w.inventory = {}
  const text = encode(w, spawn)
  expect(JSON.parse(text).terrainVersion).toBe(6)
  const restored = decode(text).world
  expect(restored.at(73, 36)?.kind).toBe('water_pump')
  expect(restored.at(88, 40)?.kind).toBe('pipe')
  const saved = encode(restored, spawn)
  expect(encode(decode(saved).world, spawn)).toBe(saved)

  const raw = JSON.parse(text) as { nextBuildingId: number; buildings: Record<string, unknown>[] }
  const pipe = raw.buildings.find((b) => b.kind === 'pipe')!
  const pump = raw.buildings.find((b) => b.kind === 'water_pump')!
  const reject = (template: Record<string, unknown>, x: number, z: number) =>
    expect(() =>
      decode(
        JSON.stringify({
          ...raw,
          nextBuildingId: 100,
          buildings: [...raw.buildings, { ...template, id: 99, x, z }],
        }),
      ),
    ).toThrow()
  reject(pump, 74, 40)
  reject(pipe, 89, 40)
  reject(pipe, 95, 40)
})
