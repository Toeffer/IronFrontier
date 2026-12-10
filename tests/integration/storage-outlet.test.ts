import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import type { Bag, Kind } from '../../src/data/catalog'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import { directions, outputs, type Building, type Outlet } from '../../src/simulation/world'

const origin = { x: 20, z: 20 }

function world(stock: Bag = { iron_plate: 200, iron_rod: 50 }) {
  const w = new SessionWorld()
  w.inventory = { ...stock }
  w.researched = ['logistics_1']
  return w
}
function place(w: SessionWorld, kind: Kind, x: number, z: number, rotation = 0) {
  const aim = { x, z, range: 5, px: x * 4 + 7, pz: z * 4 + 2 }
  expect(w.place({ kind, x, z, rotation, left: false }, aim)).toBe('ok')
  return w.at(x, z)!
}
function run(w: SessionWorld, ticks: number) {
  for (let i = 0; i < ticks; i++) w.step()
}
function carried(belt: Building) {
  return belt.slots.filter((k) => k !== null)
}
// Neighbour cell of the origin in direction d (0 = forward ... 3 = left, world frame).
function neighbour(d: number) {
  return { x: origin.x + directions[d][0], z: origin.z + directions[d][1] }
}

it('geschlossener Ausgang gibt nichts ab', () => {
  const w = world()
  const storage = place(w, 'storage', origin.x, origin.z)
  expect(storage.outlet).toBeNull()
  expect(outputs(storage)).toEqual([])
  storage.input = { iron_plate: 5 }
  const front = neighbour(0)
  place(w, 'belt', front.x, front.z, 0)
  run(w, 20)
  expect(carried(w.at(front.x, front.z)!)).toEqual([])
  expect(storage.input).toEqual({ iron_plate: 5 })
})

it('Ausgang "Alle Waren" gibt die erste vorhandene Ware in Katalogreihenfolge ab', () => {
  const w = world()
  const storage = place(w, 'storage', origin.x, origin.z)
  expect(w.setOutlet(storage, 'all')).toBe('ok')
  storage.input = { copper_wire: 2, iron_plate: 1 }
  const front = neighbour(0)
  const belt = place(w, 'belt', front.x, front.z, 0)
  run(w, 5)
  // Exactly one item per transfer step; iron_plate precedes copper_wire in items order.
  expect(carried(belt)).toEqual(['iron_plate'])
  expect(storage.input).toEqual({ copper_wire: 2 })
  expect(w.stored).toEqual({})
})

it('Filter gibt nur seine Ware ab und lässt die übrigen liegen', () => {
  const w = world()
  const storage = place(w, 'storage', origin.x, origin.z)
  expect(w.setOutlet(storage, 'copper_wire')).toBe('ok')
  storage.input = { iron_plate: 2, copper_wire: 1 }
  const front = neighbour(0)
  const belt = place(w, 'belt', front.x, front.z, 0)
  run(w, 5)
  expect(carried(belt)).toEqual(['copper_wire'])
  expect(storage.input).toEqual({ iron_plate: 2 })
  run(w, 20)
  expect(storage.input).toEqual({ iron_plate: 2 })
  expect(carried(belt)).toEqual(['copper_wire'])
})

it('Filter ohne Vorrat gibt nichts ab', () => {
  const w = world()
  const storage = place(w, 'storage', origin.x, origin.z)
  w.setOutlet(storage, 'copper_wire')
  storage.input = { iron_plate: 2 }
  const front = neighbour(0)
  place(w, 'belt', front.x, front.z, 0)
  run(w, 10)
  expect(carried(w.at(front.x, front.z)!)).toEqual([])
  expect(storage.input).toEqual({ iron_plate: 2 })
})

it.each([0, 1, 2, 3])('Ausgang in Drehrichtung %i: nur die Vorderseite wird bedient', (rotation) => {
  const w = world()
  const storage = place(w, 'storage', origin.x, origin.z, rotation)
  w.setOutlet(storage, 'all')
  storage.input = { iron_plate: 1 }
  expect(outputs(storage)).toEqual([rotation])
  // Belts on the other three sides point outward and would accept goods if they were an output.
  for (let d = 0; d < 4; d++) {
    const cell = neighbour(d)
    place(w, 'belt', cell.x, cell.z, d)
  }
  run(w, 5)
  for (let d = 0; d < 4; d++) {
    const cell = neighbour(d)
    const expected = d === rotation ? ['iron_plate'] : []
    expect(carried(w.at(cell.x, cell.z)!)).toEqual(expected)
  }
  expect(storage.input).toEqual({})
})

it('setOutlet meldet jeden Fehler und ändert dabei nichts', () => {
  const w = world()
  const storage = place(w, 'storage', origin.x, origin.z)
  const belt = place(w, 'belt', origin.x + 3, origin.z, 0)
  expect(w.setOutlet(belt, 'all')).toBe('missing')
  expect(belt.outlet).toBeUndefined()
  expect(w.setOutlet(storage, 'bogus' as Outlet)).toBe('recipe')
  expect(storage.outlet).toBeNull()
  w.researched = []
  expect(w.setOutlet(storage, 'all')).toBe('prerequisite')
  expect(storage.outlet).toBeNull()
  w.researched = ['logistics_1']
  expect(w.demolish(storage.id, 5)).toBe('ok')
  expect(w.setOutlet(storage, 'all')).toBe('missing')
})

it('setOutlet erhöht die Revision, damit die Anschlüsse neu gebaut werden', () => {
  const w = world()
  const storage = place(w, 'storage', origin.x, origin.z)
  const before = w.revision
  expect(w.setOutlet(storage, 'coal')).toBe('ok')
  expect(w.revision).toBe(before + 1)
  expect(storage.outlet).toBe('coal')
  expect(w.setOutlet(storage, null)).toBe('ok')
  expect(outputs(storage)).toEqual([])
})

it('Speichern und Laden behält den Ausgang', () => {
  const w = world()
  const storage = place(w, 'storage', origin.x, origin.z)
  w.setOutlet(storage, 'copper_wire')
  const { world: back } = decode(encode(w, spawn))
  expect(back.at(origin.x, origin.z)?.outlet).toBe('copper_wire')
})

it('Laden lehnt einen offenen Ausgang ohne Logistik I ab', () => {
  const w = world()
  const storage = place(w, 'storage', origin.x, origin.z)
  w.setOutlet(storage, 'all')
  const raw = JSON.parse(encode(w, spawn))
  raw.researched = []
  expect(() => decode(JSON.stringify(raw))).toThrow('Lagerausgang')
})

it('Laden lehnt einen Ausgangsschlüssel an Nicht-Lagern ab', () => {
  const w = world()
  place(w, 'belt', origin.x + 3, origin.z, 0)
  const raw = JSON.parse(encode(w, spawn))
  const belt = raw.buildings.find((b: { kind: string }) => b.kind === 'belt')
  belt.outlet = null
  expect(() => decode(JSON.stringify(raw))).toThrow('Lagerausgang')
})
