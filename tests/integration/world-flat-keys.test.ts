import { expect, it } from 'vitest'
import { createWorldSpec, flatIndex } from '../../src/core/world-spec'
import { SessionWorld } from '../../src/simulation/objectives'

// A05: flat keys derive from the instance's WorldSpec, not from global WIDTH/DEPTH constants.
// The 128 x 96 'testflat' map makes this observable: cells (119, 86) and (23, 87) share the
// key 8375 under the legacy 96-wide formula (z * 96 + x) but are distinct under the
// spec-derived keys (86 * 128 + 119 = 11127 and 87 * 128 + 23 = 11159).
const rect = createWorldSpec({
  width: 128,
  depth: 96,
  seed: 4242,
  generator: 'testflat',
  generatorVersion: 0,
  layout: 'legacy',
})
// check() requires the aim cell to match the placement cell (world.ts L426-427); px/pz keep
// the player far enough away that the occupancy 'player' rule never fires.
const aimAt = (x: number, z: number) => ({ x, z, range: 0, px: -1000, pz: -1000 })
const world = () => {
  const w = new SessionWorld(true, 'legacy', rect)
  // Region gating (north needs regional_mapping) is orthogonal to A05; unlock it so
  // placement can reach the map corners the flat-key tests exercise. 'refining' unlocks
  // the refinery the overhang test places.
  w.researched = ['regional_mapping', 'refining']
  // Build costs are orthogonal too; the tests assert key derivation, not affordability.
  w.inventory = { iron_plate: 999, iron_rod: 999, steel_beam: 999, frame: 999, concrete: 999, electric_motor: 999, cable: 999, limestone: 999 }
  return w
}

it('keys rows by the spec width, so cells never alias across rows', () => {
  const w = world()
  // Under the legacy z * 96 + x formula both cells would share one key; the spec-derived
  // keys keep them apart, so both buildings index independently.
  expect(w.place({ kind: 'storage', x: 119, z: 86, rotation: 0, left: false }, aimAt(119, 86))).toBe('ok')
  expect(w.place({ kind: 'storage', x: 23, z: 87, rotation: 0, left: false }, aimAt(23, 87))).toBe('ok')
  expect(w.buildings.size).toBe(2)
  const se = w.at(119, 86), mid = w.at(23, 87)
  expect(se).toBeDefined()
  expect(mid).toBeDefined()
  expect(se!.id).not.toBe(mid!.id)
  // Out-of-bounds queries stay silent instead of wrapping into the next row.
  expect(w.at(128, 5)).toBeUndefined()
  expect(w.at(5, 96)).toBeUndefined()
  expect(w.at(119, 86, 1)).toBeUndefined()
})

it('refuses overlap and overhanging footprints without leaving partial state', () => {
  const w = world()
  expect(w.place({ kind: 'storage', x: 119, z: 86, rotation: 0, left: false }, aimAt(119, 86))).toBe('ok')
  expect(w.place({ kind: 'storage', x: 119, z: 86, rotation: 0, left: false }, aimAt(119, 86))).toBe('occupied')
  expect(w.buildings.size).toBe(1)
  // A 3x3 refinery overhanging the SE map edge (x reaches 128) is refused as a whole.
  w.inventory = { steel_beam: 999, frame: 999, concrete: 999, electric_motor: 999, cable: 999 }
  expect(w.place({ kind: 'refinery', x: 126, z: 93, rotation: 0, left: false }, aimAt(126, 93))).toBe('ground')
  expect(w.buildings.size).toBe(1)
  expect(w.at(126, 93)).toBeUndefined()
  expect(w.at(127, 94)).toBeUndefined()
})

it('indexes storeys and decks through the spec-derived keys', () => {
  const w = world()
  w.inventory = { iron_plate: 999, iron_rod: 999 }
  expect(w.place({ kind: 'deck', x: 119, z: 86, rotation: 0, left: false }, aimAt(119, 86))).toBe('ok')
  expect(w.place({ kind: 'belt', x: 119, z: 86, rotation: 0, left: false, storey: 1 }, aimAt(119, 86))).toBe('ok')
  // Deck and storey-1 belt live under keys derived from width 128, not 96.
  expect(w.floors.get(flatIndex(rect, 0, 119, 86)!)!.kind).toBe('deck')
  expect(w.at(119, 86, 1)!.kind).toBe('belt')
  // The legacy-width slot for the same coordinates is a different cell on this map.
  expect(w.floors.get(86 * 96 + 119)).toBeUndefined()
  expect(w.floors.get(86 * 128 + 119)).toBeDefined()
})

it('cleans spills through the same spec-derived key and stays silent out of bounds', () => {
  const w = world()
  w.inventory = { limestone: 10 }
  const key = flatIndex(rect, 0, 119, 86)!
  w.spills.set(key, { water: 40000 })
  expect(w.clean(119, 86, 4)).toBe('ok')
  expect(w.spills.has(key)).toBe(false)
  // Out-of-bounds coordinates resolve to no key at all - never a throw, never a wrong row.
  expect(w.clean(128, 5, 4)).toBe('missing')
  expect(w.spills.size).toBe(0)
})