import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { buildable, ore, type Pose } from '../../src/core/terrain'
import { catalog, goal, items, kindMeta, kinds, type Bag, type Kind } from '../../src/data/catalog'
import { followUps } from '../../src/data/follow-up'
import { electronicsTechs, energyTechs, implemented, logisticsTechs, settlementTechs } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'

// Saves for the visual review (npm run review). Without IRON_FRONTIER_REVIEW_DIR the scenes are only checked.
const dir = process.env.IRON_FRONTIER_REVIEW_DIR

// Player stands at the origin, outside every footprint below.
const aim = (x: number, z: number) => ({ x, z, range: 0, px: 0, pz: 0 })
// World units are 4 per cell. Eye height 1.75, looking from one cell centre towards another.
function lookAt(from: [number, number], to: [number, number], height = 1): Pose {
  const dx = (to[0] - from[0]) * 4,
    dz = (to[1] - from[1]) * 4
  return {
    x: from[0] * 4,
    y: 1.75,
    z: from[1] * 4,
    yaw: Math.atan2(dx, dz),
    pitch: Math.atan2(1.75 - height, Math.hypot(dx, dz)),
  }
}
// Every tech researched and the game won, so all V0.3 kinds are allowed.
function world() {
  const w = new SessionWorld()
  w.researched = [...implemented]
  w.completedFollowUps = followUps.map((order) => order.id)
  w.delivered = { ...goal }
  w.guide.enabled = false
  w.inventory = Object.fromEntries(items.map((item) => [item, 1000])) as Bag
  return w
}
function put(w: SessionWorld, kind: Kind, rotation: number, left: boolean, [x, z]: [number, number]) {
  expect(w.place({ kind, x, z, rotation, left }, aim(x, z))).toBe('ok')
}
// Saves stay within the 500-item cap of decode, so the stock is emptied before encoding.
function save(w: SessionWorld, name: string, pose: Pose) {
  w.inventory = {}
  const text = encode(w, pose)
  expect(() => decode(text)).not.toThrow()
  if (dir) writeFileSync(join(dir, name), text)
}

it('Maschinenaufstellung: jede Art in den Drehungen 0 bis 3, Kurven in beiden Richtungen', () => {
  const w = world()
  // Miners need ore under them; the iron cells of the second iron field.
  const ores: [number, number][] = [
    [12, 13],
    [13, 13],
    [12, 14],
    [13, 14],
  ]
  for (let r = 0; r < 4; r++) put(w, 'miner', r, false, ores[r])

  // Every other slot is an anchor on a 4-cell grid in rows, skipping ore and unbuildable cells.
  const anchors: [number, number][] = []
  for (let z = 8; z <= 52; z += 4) for (let x = 8; x <= 52; x += 4) anchors.push([x, z])
  const free = (x: number, z: number, size: number) => {
    for (let dx = 0; dx < size; dx++)
      for (let dz = 0; dz < size; dz++) if (!buildable(x + dx, z + dz) || ore(x + dx, z + dz)) return false
    return true
  }
  let cursor = 0
  const slot = (size: number) => {
    for (; cursor < anchors.length; cursor++) if (free(...anchors[cursor], size)) return anchors[cursor++]
    throw Error('Aufstellung zu klein')
  }

  const electronics = kinds.filter((kind) => electronicsTechs.includes(catalog[kind].unlock!))
  // The V0.6 depot is not in the lineup yet; the 2 × 2 grid has no room left for it.
  const logistics = kinds.filter((kind) => logisticsTechs.includes(catalog[kind].unlock!))
  // V0.7 (B2): the energy buildings have a scene of their own, see the end of the first scene.
  const energy = kinds.filter((kind) => energyTechs.includes(catalog[kind].unlock!) && implemented.includes(catalog[kind].unlock!))
  // V0.8 (D-59): the settlement buildings take no place in this lineup; the settlement chain test places them.
  const settlement = kinds.filter((kind) => settlementTechs.includes(catalog[kind].unlock!))
  const entries: [Kind, number, boolean][] = []
  for (const kind of kinds) {
    // V0.4 kinds stay locked until their techs are implemented (D-18). Pumps need their deposit (D-39).
    // D-75, D-77: Kleinminer and Handwagen exist only in the industrial profile; this scene uses the classic rules.
    if (['miner', 'fuel_miner', 'hand_cart', 'water_pump', 'oil_pump', 'refinery', 'polymer_plant', 'chemical_plant'].includes(kind)) continue
    // D-73: the storey structure, lift and riser exist only in the Foundations rules.
    if (kindMeta[kind].category === 'Bauwerk' || kind === 'lift' || kind === 'pipe_riser') continue
    if (catalog[kind].unlock && !implemented.includes(catalog[kind].unlock)) continue
    if (electronics.includes(kind) || logistics.includes(kind) || energy.includes(kind) || settlement.includes(kind)) continue
    for (let r = 0; r < 4; r++) entries.push([kind, r, false])
    if (kind === 'curve' || kind === 'curve_mk2') for (let r = 0; r < 4; r++) entries.push([kind, r, true])
  }
  // A legacy generator after every third machine keeps the lamps lit without overloading it.
  let coke: [number, number] = [0, 0],
    storage: [number, number] = [0, 0]
  entries.forEach(([kind, rotation, left], i) => {
    const at = slot(catalog[kind].size)
    put(w, kind, rotation, left, at)
    if (kind === 'coke_oven' && !coke[0]) coke = at
    if (kind === 'storage' && !storage[0] && at[1] >= 12) storage = at
    if (i % 3 === 2) put(w, 'generator', 0, false, slot(1))
  })
  for (const [r, z] of [7, 17, 27, 49].entries()) {
    for (const [i, kind] of (['refinery', 'polymer_plant', 'chemical_plant'] as const).entries()) {
      const x = 72 + 7 * i
      put(w, kind, r, false, [x, z])
      put(w, 'generator', 0, false, [x + 1, r === 0 ? z + 3 : z - 1])
    }
  }
  // The V0.5 machines stand in the east between the chemistry rows, a generator in the gap after every second.
  const east: [number, number][] = []
  for (const z of [31, 34, 37, 40, 43]) for (const x of [71, 74, 77, 80, 83, 86]) east.push([x, z])
  const fits = (kind: Kind, rotation: number, [x, z]: [number, number]) =>
    w.check({ kind, x, z, rotation, left: false }, aim(x, z)) === 'ok'
  let next = 0,
    placed = 0
  for (const kind of electronics)
    for (let r = 0; r < 4; r++) {
      while (!fits(kind, r, east[next])) if (++next >= east.length) throw Error('Ostaufstellung zu klein')
      const [x, z] = east[next++]
      put(w, kind, r, false, [x, z])
      if (placed++ % 2 === 1) put(w, 'generator', 0, false, fits('generator', 0, [x + 2, z]) ? [x + 2, z] : [x + 2, z + 1])
    }
  expect(placed).toBe(28)

  expect(storage[0]).toBeGreaterThan(0)
  w.power()
  for (const b of w.sorted()) if (catalog[b.kind].mw) expect(w.powered(b)).toBe(true)
  // Overview from the southern edge over the rows (cells 30, 3 towards 30, 25).
  save(w, 'lineup.json', lookAt([30, 3], [30, 25]))
  // Close view from the free gap in front of the first coke oven, about 8 m away, so the roof lamp columns read.
  save(w, 'lineup-close.json', lookAt([coke[0], coke[1] - 1], [coke[0] + 1, coke[1] + 1]))
  // Close view of a grey storage, 8 m away with grass behind it: the target of the invalid build ghost.
  // Aimed at half a metre height: the storage is low, an eye-level ray passes over it.
  save(w, 'lineup-storage.json', lookAt([storage[0], storage[1] - 2], [storage[0], storage[1]], 0.5))

  // V0.7 (B2): the energy buildings in a scene of their own, each kind in all four rotations. No generators here: a
  // legacy generator would take the load of every machine within 16 cells, which the lineup above depends on.
  const e = world()
  const spare: [number, number][] = []
  for (let z = 8; z <= 88; z += 4) for (let x = 8; x <= 88; x += 4) spare.push([x, z])
  const sites: [number, number][] = []
  for (const kind of energy)
    for (let rotation = 0; rotation < 4; rotation++) {
      e.inventory = Object.fromEntries(items.map((item) => [item, 1000])) as Bag
      const at = spare.find(([x, z]) => e.check({ kind, x, z, rotation, left: false }, aim(x, z)) === 'ok')
      expect(at, kind).toBeDefined()
      put(e, kind, rotation, false, at!)
      sites.push(at!)
    }
  // Overview from the south-west corner of the sites over all four kinds.
  const xs = sites.map(([x]) => x),
    zs = sites.map(([, z]) => z)
  save(e, 'lineup-energie.json', lookAt([Math.min(...xs) - 4, Math.min(...zs) - 6], [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2]))
})

it('Überlast: ein Generator mit mehr als 40 MW Verbrauch', () => {
  const w = world()
  put(w, 'generator', 0, false, [10, 10])
  for (const [x, z] of [
    [14, 8],
    [14, 12],
    [18, 8],
    [18, 12],
    [22, 8],
    [22, 12],
  ] as [number, number][])
    put(w, 'assembler', 0, false, [x, z])
  w.power()
  expect(w.status(w.at(10, 10)!)).toBe('Überlast')
  // One cell from the generator: inside the 12 m aim range of the game.
  save(w, 'overload.json', lookAt([10, 9], [10, 10]))
})
