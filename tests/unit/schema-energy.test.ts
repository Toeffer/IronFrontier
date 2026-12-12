import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import type { Kind, Tech } from '../../src/data/catalog'
import { decode, encode } from '../../src/persistence/schema'
import { bankSpec } from '../../src/simulation/energy'
import type { SessionWorld } from '../../src/simulation/objectives'

const v4 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v4-030-phase-a.json'), 'utf8')
// Saves validate the research chain, so the V0.7 techs follow the full V0.6 chain of the v12 save.
const v12 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v12-110-regional-supply.json'), 'utf8')
const chain = JSON.parse(v12).researched as Tech[]

// Pole at the centre of a 9x9 window, then a generator, an alloy foundry (priority 1), a battery factory
// (priority 5) and a bank with 123456 kJ, all linked to the pole. The stock is what they cost, so the save stays within the 500-item limit.
function world() {
  const w: SessionWorld = decode(v4).world
  w.researched = [...chain, 'advanced_alloys', 'grid_storage', 'nuclear_fuel', 'fission']
  w.inventory = { iron_plate: 12, iron_rod: 10, copper_wire: 16, concrete: 4, steel_beam: 20, frame: 30, cable: 60, electric_motor: 4, steel_plate: 20, controller: 6, battery: 20 }
  const put = (kind: Kind) => {
    for (let dz = -4; dz <= 4; dz++)
      for (let dx = -4; dx <= 4; dx++) {
        const x = 50 + dx,
          z = 45 + dz,
          aim = { x, z, range: 5, px: x * 4 - 2, pz: z * 4 - 2 }
        if (w.place({ kind, x, z, rotation: 0, left: false }, aim) === 'ok') return w.at(x, z)!
      }
    throw new Error('no free spot for ' + kind)
  }
  const pole = put('power_pole')
  const gen = put('coal_generator')
  const foundry = put('alloy_foundry')
  const factory = put('battery_factory')
  const bank = put('storage_bank')
  for (const b of [gen, foundry, factory, bank]) expect(w.connect(b.id, pole.id, 5)).toBe('ok')
  foundry.gridPriority = 1
  factory.gridPriority = 5
  bank.charge = 123456
  return { w, gen, foundry, factory, bank }
}

// Edits the first building of a kind in an encoded save.
function mutate(text: string, kind: string, patch: Record<string, unknown>) {
  const o = JSON.parse(text)
  Object.assign(
    o.buildings.find((b: { kind: string }) => b.kind === kind),
    patch,
  )
  return JSON.stringify(o)
}

it('S13 speichert Lastpriorität und Speicherladung und lädt sie wieder', () => {
  const { w, gen, foundry, factory, bank } = world()
  const text = encode(w, spawn)
  expect(JSON.parse(text).schemaVersion).toBe(16)
  expect(text).toContain('"gridPriority":1')
  expect(text).not.toContain('"gridPriority":5')
  const restored = decode(text).world
  expect(restored.at(foundry.x, foundry.z)!.gridPriority).toBe(1)
  expect(restored.at(factory.x, factory.z)!.gridPriority).toBeUndefined()
  expect(restored.at(bank.x, bank.z)!.charge).toBe(123456)
  expect(restored.at(gen.x, gen.z)!.charge).toBeUndefined()
})

// D-57: a schema 15 entry [network, class] meant "the whole class was served"; the migration keeps that meaning.
it('S16 hebt den Netzstand aus Schema 15 auf [Netz, Klasse, letzte ID]', () => {
  const { w } = world()
  w.step()
  const o = JSON.parse(encode(w, spawn))
  expect(o.grid.length).toBeGreaterThan(0)
  const old = o.grid.map(([id, p]: number[]) => [id, p])
  const text = JSON.stringify({ ...o, schemaVersion: 15, grid: old })
  const again = JSON.parse(encode(decode(text).world, spawn))
  expect(again.grid).toEqual(old.map(([id, p]: number[]) => [id, p, o.nextBuildingId - 1]))
})

it('S13 lehnt ungültige Lastpriorität und Speicherladung ab', () => {
  const text = encode(world().w, spawn)
  const bad: [string, Record<string, unknown>][] = [
    ['alloy_foundry', { gridPriority: 0 }],
    ['alloy_foundry', { gridPriority: 10 }],
    ['alloy_foundry', { gridPriority: 1.5 }],
    ['power_pole', { gridPriority: 2 }],
    ['power_pole', { charge: 5 }],
    ['storage_bank', { charge: -1 }],
    ['storage_bank', { charge: bankSpec.capacity + 1 }],
    ['storage_bank', { charge: 0.5 }],
    ['storage_bank', { charge: undefined }],
  ]
  for (const [kind, patch] of bad) expect(() => decode(mutate(text, kind, patch))).toThrow()
  expect(() => decode(mutate(text, 'storage_bank', { charge: bankSpec.capacity }))).not.toThrow()
})
