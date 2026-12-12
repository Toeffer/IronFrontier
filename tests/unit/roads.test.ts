import { expect, it } from 'vitest'
import type { Kind } from '../../src/data/catalog'
import { anchor, roadPath, steps } from '../../src/simulation/roads'
import { World, type Building } from '../../src/simulation/world'

// Places a building without the build rules: these tests cover the road network only.
function put(w: World, kind: Kind, x: number, z: number, rotation = 0): Building {
  const b = { id: w.nextId++, kind, x, z, rotation, left: false, recipe: null, input: {}, output: {}, job: null, slots: [], cursor: 0 } as Building
  w.index(b)
  return b
}
// Road cells along row z from x0 to x1.
function row(w: World, z: number, x0: number, x1: number) {
  for (let x = x0; x <= x1; x++) put(w, 'road', x, z)
}

it('Depotanschluss ist die Zelle vor dem vorderen linken Feld für jede Drehung', () => {
  const at = (rotation: number) => anchor({ kind: 'freight_depot', x: 10, z: 10, rotation, left: false })
  expect(at(0)).toEqual({ x: 10, z: 12 })
  expect(at(1)).toEqual({ x: 12, z: 11 })
  expect(at(2)).toEqual({ x: 11, z: 9 })
  expect(at(3)).toEqual({ x: 9, z: 10 })
})

it('roadPath liefert den kürzesten Fahrweg zwischen den Anschlüssen', () => {
  const w = new World()
  const a = put(w, 'freight_depot', 10, 10),
    b = put(w, 'freight_depot', 30, 10)
  row(w, 12, 10, 30)
  const path = roadPath(w, a, b)!
  expect(path[0]).toEqual({ x: 10, z: 12 })
  expect(path.at(-1)).toEqual({ x: 30, z: 12 })
  expect(steps(path)).toBe(20)
})

it('roadPath ist null ohne Weg, ohne Fahrweg am Anschluss oder ohne Schritte', () => {
  const w = new World()
  const a = put(w, 'freight_depot', 10, 10),
    b = put(w, 'freight_depot', 30, 10)
  expect(roadPath(w, a, b)).toBeNull()
  row(w, 12, 10, 29)
  expect(roadPath(w, a, b)).toBeNull()
  row(w, 12, 30, 30)
  expect(roadPath(w, a, b)).not.toBeNull()
  expect(roadPath(w, a, a)).toBeNull()
})

it('roadPath merkt sich den Weg bis zur nächsten Änderung der Welt', () => {
  const w = new World()
  const a = put(w, 'freight_depot', 10, 10),
    b = put(w, 'freight_depot', 30, 10)
  row(w, 12, 10, 30)
  expect(roadPath(w, a, b)).not.toBeNull()
  expect(w.demolish(w.at(20, 12)!.id, 0)).toBe('ok')
  expect(roadPath(w, a, b)).toBeNull()
  put(w, 'road', 20, 12)
  expect(steps(roadPath(w, a, b)!)).toBe(20)
})

it('Güterbahnhof-Anschluss ist die Zelle vor dem vorderen linken Feld des 3 × 3 Gebäudes für jede Drehung', () => {
  const at = (rotation: number) => anchor({ kind: 'rail_station', x: 10, z: 10, rotation, left: false })
  expect(at(0)).toEqual({ x: 10, z: 13 })
  expect(at(1)).toEqual({ x: 13, z: 12 })
  expect(at(2)).toEqual({ x: 12, z: 9 })
  expect(at(3)).toEqual({ x: 9, z: 10 })
})

it('Gleisweg nutzt Gleise und Bahnübergänge und ignoriert Fahrwege', () => {
  const w = new World()
  const a = put(w, 'rail_station', 10, 10),
    b = put(w, 'rail_station', 30, 10)
  for (let x = 10; x <= 30; x++) put(w, x === 20 ? 'rail_crossing' : 'rail_track', x, 13)
  expect(steps(roadPath(w, a, b)!)).toBe(20)
  const road = new World()
  const c = put(road, 'rail_station', 10, 10),
    d = put(road, 'rail_station', 30, 10)
  row(road, 13, 10, 30)
  expect(roadPath(road, c, d)).toBeNull()
})

it('Fahrweg nutzt Straßen und Bahnübergänge und ignoriert Gleise', () => {
  const w = new World()
  const a = put(w, 'freight_depot', 10, 10),
    b = put(w, 'freight_depot', 30, 10)
  for (let x = 10; x <= 30; x++) put(w, x === 20 ? 'rail_crossing' : 'rail_track', x, 12)
  expect(roadPath(w, a, b)).toBeNull()
  for (let x = 10; x <= 30; x++) if (x !== 20) put(w, 'road', x, 12)
  expect(roadPath(w, a, b)).not.toBeNull()
  expect(roadPath(w, a, b)!.some((c) => c.x === 20 && c.z === 12)).toBe(true)
})

it('ein Bahnübergang gehört zum Fahrwegnetz einer Straße', () => {
  const w = new World()
  const a = put(w, 'freight_depot', 10, 10),
    b = put(w, 'freight_depot', 30, 10)
  row(w, 12, 10, 19)
  put(w, 'rail_crossing', 20, 12)
  row(w, 12, 21, 30)
  expect(steps(roadPath(w, a, b)!)).toBe(20)
})
