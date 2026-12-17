import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { spawn, WIDTH } from '../../src/core/terrain'
import { decode, encode } from '../../src/persistence/schema'
import type { Kind } from '../../src/data/catalog'
import { SessionWorld } from '../../src/simulation/objectives'
import { acceptsSide, outPorts } from '../../src/simulation/world'

// 0.9.8-A (D-73): the storey data model. Placement on storey 1 follows in B.
const raw = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v24-097-foundations-iron.json'), 'utf8')

it('lädt den Foundations-Stand mit Schema 24 auf Geschoss 0 und schreibt Schema 25', () => {
  const w = decode(raw).world
  const save = JSON.parse(encode(w, spawn))
  expect(save.schemaVersion).toBe(25)
  expect(save.buildings).toEqual(JSON.parse(raw).buildings)
  expect(save.buildings.some((b: { storey?: number }) => 'storey' in b)).toBe(false)
  for (const b of w.buildings.values()) {
    expect(w.at(b.x, b.z)).toBe(b)
    expect(w.at(b.x, b.z, 1)).toBeUndefined()
  }
})

it('hält Geschoss 1 getrennt von Geschoss 0 und lehnt falsche Geschosse ab', () => {
  const save = JSON.parse(raw)
  const belt = save.buildings.find((b: { kind: string }) => b.kind === 'belt')
  // A deck above the belt carries a second belt on storey 1 (0.9.8-B).
  const deck = { ...belt, kind: 'deck', id: save.nextBuildingId, slots: [] }
  const upper = { ...belt, id: deck.id + 1, storey: 1 }
  const load = (...extra: object[]) => decode(JSON.stringify({ ...save, nextBuildingId: upper.id + 1, buildings: [...save.buildings, ...extra] })).world
  const w = load(deck, upper)
  expect(w.at(belt.x, belt.z)!.id).toBe(belt.id)
  expect(w.at(belt.x, belt.z, 1)!.id).toBe(upper.id)
  expect(w.floors.get(belt.z * WIDTH + belt.x)!.id).toBe(deck.id)
  expect(JSON.parse(encode(w, spawn)).buildings.find((b: { id: number }) => b.id === upper.id).storey).toBe(1)
  expect(() => load(upper)).toThrow()
  for (const storey of [0, 2, '1']) expect(() => load(deck, { ...upper, storey })).toThrow()
  // Classic rules have no storeys (D-73).
  const classic = JSON.parse(encode(new SessionWorld(), spawn))
  expect(classic.schemaVersion).toBe(23)
  const first = { ...classic.buildings[0], id: classic.nextBuildingId, storey: 1 }
  expect(() => decode(JSON.stringify({ ...classic, nextBuildingId: first.id + 1, buildings: [...classic.buildings, first] }))).toThrow()
})

it('setzt Stahlbühne, Treppe und Wand nach den Regeln von D-73', () => {
  const w = new SessionWorld(true)
  w.inventory = { iron_plate: 200, iron_rod: 200 }
  const put = (kind: Kind, x: number, z: number, storey = 0) =>
    w.place({ kind, x, z, rotation: 0, left: false, storey }, { x, z, range: 3, px: x * 4 - 6, pz: z * 4 + 2 })
  expect(put('belt', 30, 40)).toBe('ok')
  expect(put('deck', 30, 40)).toBe('ok')
  expect(w.at(30, 40)!.kind).toBe('belt')
  expect(put('belt', 30, 40, 1)).toBe('ok')
  expect(w.at(30, 40, 1)!.storey).toBe(1)
  expect(put('belt', 31, 40, 1)).toBe('storey')
  expect(put('deck', 31, 40)).toBe('ok')
  expect(put('storage', 31, 40)).toBe('deck')
  expect(put('storage', 32, 40)).toBe('ok')
  expect(put('deck', 32, 40)).toBe('deck')
  expect(put('stairs', 33, 40)).toBe('ok')
  expect(w.at(33, 40, 1)!.kind).toBe('stairs')
  expect(put('deck', 33, 40)).toBe('occupied')
  expect(put('stairs', 31, 40, 1)).toBe('storey')
  expect(put('wall', 31, 40, 1)).toBe('ok')
  expect(put('wall', 34, 40)).toBe('ok')
  const deck = w.floors.get(40 * WIDTH + 30)!
  expect(w.demolish(deck.id, 3)).toBe('loaded')
  expect(w.demolish(w.at(30, 40, 1)!.id, 3)).toBe('ok')
  expect(w.demolish(deck.id, 3)).toBe('ok')
  expect(w.at(30, 40)!.kind).toBe('belt')
  const copy = decode(encode(w, spawn)).world
  expect(JSON.parse(encode(copy, spawn)).buildings).toEqual(JSON.parse(encode(w, spawn)).buildings)
  expect(new SessionWorld().canBuild('deck')).toBe(false)
})

it('Bühne, Treppe und Wand haben keine Warenanschlüsse', () => {
  for (const kind of ['deck', 'stairs', 'wall'] as const)
    for (let rotation = 0; rotation < 4; rotation++) {
      const p = { kind, x: 30, z: 40, rotation, left: false }
      expect(outPorts(p)).toEqual([])
      for (let side = 0; side < 4; side++) expect(acceptsSide(p, side, true)).toBe(false)
    }
})
