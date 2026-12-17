import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'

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
  const upper = { ...belt, id: save.nextBuildingId, storey: 1 }
  const w = decode(JSON.stringify({ ...save, nextBuildingId: upper.id + 1, buildings: [...save.buildings, upper] })).world
  expect(w.at(belt.x, belt.z)!.id).toBe(belt.id)
  expect(w.at(belt.x, belt.z, 1)!.id).toBe(upper.id)
  expect(JSON.parse(encode(w, spawn)).buildings.find((b: { id: number }) => b.id === upper.id).storey).toBe(1)
  for (const storey of [0, 2, '1'])
    expect(() => decode(JSON.stringify({ ...save, nextBuildingId: upper.id + 1, buildings: [...save.buildings, { ...upper, storey }] }))).toThrow()
  // Classic rules have no storeys (D-73).
  const classic = JSON.parse(encode(new SessionWorld(), spawn))
  expect(classic.schemaVersion).toBe(23)
  const first = { ...classic.buildings[0], id: classic.nextBuildingId, storey: 1 }
  expect(() => decode(JSON.stringify({ ...classic, nextBuildingId: first.id + 1, buildings: [...classic.buildings, first] }))).toThrow()
})
