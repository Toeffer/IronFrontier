import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import { implemented } from '../../src/data/tech'

const dir = join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves')
const aim = (x: number, z: number) => ({ x, z, range: 5, px: x * 4 - 2, pz: z * 4 - 2 })

// A hub in the Ostregion with a settlement, saved as schema 17.
function savedSettlement() {
  const w = new SessionWorld()
  w.researched = [...implemented]
  w.guide.enabled = false
  w.inventory = { steel_beam: 200, concrete: 200, frame: 100, controller: 50 }
  let placed = false
  for (let z = 2; z < 60 && !placed; z++)
    for (let x = 66; x < 110 && !placed; x++)
      placed = w.place({ kind: 'supply_hub', x, z, rotation: 0, left: false }, aim(x, z)) === 'ok'
  expect(placed).toBe(true)
  w.inventory = {}
  return encode(w, spawn)
}

// The same save with one field of the settlement replaced.
function with_(text: string, change: Record<string, unknown>) {
  const o = JSON.parse(text)
  o.settlements[0] = { ...o.settlements[0], ...change }
  return JSON.stringify(o)
}

it('S17 hebt ein Schema-16-Stand ohne Siedlung auf 17 und schreibt es ohne Siedlungsschlüssel', () => {
  const text = readFileSync(join(dir, 'v16-150-pole-area.json'), 'utf8')
  const { world, pose } = decode(text)
  expect(world.settlements).toEqual([])
  const saved = JSON.parse(encode(world, pose))
  expect(saved.schemaVersion).toBe(23)
  expect(saved.contentVersion).toBe(22)
  expect(saved).not.toHaveProperty('settlements')
  expect(saved).not.toHaveProperty('settlement')
})

it('S17 speichert die Siedlung mit Hub und lädt sie unverändert', () => {
  const text = savedSettlement()
  const saved = JSON.parse(text)
  expect(saved.settlements).toEqual([{
    region: 'east',
    hub: saved.buildings.find((b: { kind: string }) => b.kind === 'supply_hub').id,
    population: 20,
    attractiveness: 100,
    full: 0,
    short: 0,
    acc: { food: 0, potable_water: 0, consumer_goods: 0 },
    powered: 0,
    last: null,
  }])
  const again = decode(text)
  expect(again.world.settlements).toEqual(saved.settlements)
  // Key order of a placed building differs from a loaded one, so the saves are compared as parsed values.
  expect(JSON.parse(encode(again.world, again.pose))).toEqual(saved)
})

it('S17 lehnt jedes fehlerhafte Feld der Siedlung ab', () => {
  const text = savedSettlement()
  const hub = JSON.parse(text).settlements[0].hub
  const bad: Record<string, unknown>[] = [
    { population: 9 },
    { population: 100001 },
    { population: 20.5 },
    { attractiveness: 101 },
    { attractiveness: -1 },
    { full: -1 },
    { short: 1.5 },
    { acc: { food: 100, potable_water: 0, consumer_goods: 0 } },
    { acc: { food: 0, potable_water: -1, consumer_goods: 0 } },
    { powered: 601 },
    { hub: hub + 1 },
    { hub: 99999 },
    { last: { food: 101, potable_water: 0, consumer_goods: null, power: 0 } },
    { last: { food: 0, potable_water: 0, consumer_goods: 101, power: 0 } },
    { last: { food: 0, potable_water: 0, consumer_goods: null, power: -1 } },
  ]
  for (const change of bad) expect(() => decode(with_(text, change)), JSON.stringify(change)).toThrow()
  expect(() => decode(with_(text, { hub }))).not.toThrow()
  expect(() => decode(with_(text, { last: { food: 100, potable_water: 0, consumer_goods: null, power: 100 } }))).not.toThrow()
})

it('S17 lehnt einen Versorgungshub ohne Siedlung oder mit fremder Hub-ID ab', () => {
  const o = JSON.parse(savedSettlement())
  expect(() => decode(JSON.stringify({ ...o, settlements: undefined }))).toThrow('Siedlung')
  expect(() => decode(JSON.stringify({ ...o, settlements: [{ ...o.settlements[0], hub: null }] }))).toThrow('Siedlung')
})

// V0.9 (D-64): settlements replace the single settlement. A schema 19 save with one becomes the east settlement.
it('S20 migriert eine Schema-19-Siedlung zur Ostsiedlung und schreibt sie als Liste', () => {
  const o = JSON.parse(savedSettlement())
  const old = { ...o.settlements[0] }
  delete old.region
  const v19 = { ...o, schemaVersion: 19, settlement: old, settlements: undefined }
  const { world, pose } = decode(JSON.stringify(v19))
  expect(world.settlements.map((s) => s.region)).toEqual(['east'])
  const saved = JSON.parse(encode(world, pose))
  expect(saved.schemaVersion).toBe(23)
  expect(saved).not.toHaveProperty('settlement')
  expect(saved.settlements).toEqual(o.settlements)
})

it('S20 lehnt zwei Siedlungen in derselben Region ab', () => {
  const o = JSON.parse(savedSettlement())
  o.settlements.push({ ...o.settlements[0] })
  expect(() => decode(JSON.stringify(o))).toThrow('Siedlung')
})

it('S20 lehnt eine Nordsiedlung ohne Interregionalen Austausch ab', () => {
  const o = JSON.parse(savedSettlement())
  o.researched = o.researched.filter((t: string) => t !== 'interregional_exchange' && t !== 'planetary_grid' && t !== 'planetary_coordination')
  o.settlements.push({ ...o.settlements[0], region: 'north', hub: null })
  expect(() => decode(JSON.stringify(o))).toThrow('Siedlung')
})

it('S20 lehnt einen Versorgungshub in der falschen Region ab', () => {
  const o = JSON.parse(savedSettlement())
  o.settlements[0].region = 'north'
  expect(() => decode(JSON.stringify(o))).toThrow('Siedlung')
})

it('S17 lehnt einen zweiten Versorgungshub ab', () => {
  const o = JSON.parse(savedSettlement())
  const hub = o.buildings.find((b: { kind: string }) => b.kind === 'supply_hub')
  o.buildings.push({ ...hub, id: o.nextBuildingId, x: hub.x, z: hub.z + 4 })
  o.nextBuildingId += 1
  expect(() => decode(JSON.stringify(o))).toThrow()
})

it('S17 erlaubt nur Siedlungsgüter im Versorgungshub', () => {
  const saved = JSON.parse(savedSettlement())
  const hub = saved.buildings.find((b: { kind: string }) => b.kind === 'supply_hub')
  hub.input = { food: 400, consumer_goods: 400 }
  expect(() => decode(JSON.stringify(saved))).not.toThrow()
  hub.input = { iron_plate: 1 }
  expect(() => decode(JSON.stringify(saved))).toThrow('Eingangsware')
})
