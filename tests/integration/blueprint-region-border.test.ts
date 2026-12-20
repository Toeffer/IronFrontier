import { expect, it } from 'vitest'
import { createWorldSpec } from '../../src/core/world-spec'
import { type Tech } from '../../src/data/catalog'
import { regionOf } from '../../src/data/regions'
import { captureGroup, placeBlueprint, versionFor, type Blueprint } from '../../src/simulation/blueprints'
import { SessionWorld } from '../../src/simulation/objectives'

// A06: die regionale Tabelle folgt dem WorldSpec der Instanz. Ein 128 x 96 'testgrid'-Feld
// teilt den Norden bei z 48 und sperrt ihn hinter Regionale Kartierung. Ein Bauplan auf einer
// gesperrten Zelle muss deshalb zuerst 'regionLocked' melden und nach der Forschung 'ok'.
const grid = createWorldSpec({ width: 128, depth: 96, seed: 7, generator: 'testflat', generatorVersion: 0, layout: 'testgrid' })
const aimAt = (x: number, z: number) => ({ x, z, range: 0, px: -1000, pz: -1000 })

function world(researched: Tech[] = []) {
  const w = new SessionWorld(true, 'legacy', grid)
  w.researched = researched
  // Build costs are orthogonal to the region gate; the test asserts the gate, not affordability.
  w.inventory = { iron_plate: 999, iron_rod: 999, steel_beam: 999, frame: 999, concrete: 999, electric_motor: 999, cable: 999, limestone: 999 }
  return w
}

function smelterBlueprint() {
  const w = world()
  expect(w.place({ kind: 'smelter', x: 32, z: 32, rotation: 0, left: false }, aimAt(32, 32))).toBe('ok')
  const cap = captureGroup(w, { x0: 32, z0: 32, x1: 32, z1: 32 })
  return { format: 'iron-frontier-blueprint', version: versionFor(cap.buildings), name: 'Schmelzer', level: 0, size: cap.size, buildings: cap.buildings } as Blueprint
}

it('die Testgitter-Grenze liegt bei z 48: da drunter das Werk, darüber der Norden (A06)', () => {
  expect(regionOf(32, 47, grid)).toBe('home')
  expect(regionOf(32, 48, grid)).toBe('north')
  expect(regionOf(0, 95, grid)).toBe('north')
})

it('ein Bauplan auf der Nordgrenze braucht Regionale Kartierung (A06)', () => {
  const b = smelterBlueprint()
  // Der Schmelzer ist 1x1; bei Anker z 48 steht seine einzige Zelle in der gesperrten Nordregion.
  // checkGroup verlangt, dass der Spieler innerhalb des Bauradius (limits.build = 12) zum Ankerzentrum
  // steht (130, 194), aber nicht auf der gebauten Zelle (Occupancy-Regel 'player'): pz 186 liegt 8 Einheiten südlich.
  const locked = world()
  expect(placeBlueprint(locked, b, { x: 32, z: 48 }, { px: 130, pz: 186 }).result).toBe('regionLocked')
  expect(locked.buildings.size).toBe(0)
  const open = world(['regional_mapping'])
  expect(placeBlueprint(open, b, { x: 32, z: 48 }, { px: 130, pz: 186 }).result).toBe('ok')
  expect(open.buildings.size).toBe(1)
})

it('ein Bauplan nur im Werk braucht keine Forschung (A06)', () => {
  const b = smelterBlueprint()
  const w = world()
  expect(placeBlueprint(w, b, { x: 32, z: 32 }, { px: 130, pz: 122 }).result).toBe('ok')
  expect(w.buildings.size).toBe(1)
})