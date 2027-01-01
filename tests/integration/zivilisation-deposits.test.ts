import { expect, it } from 'vitest'
import { depositAt, deposits } from '../../src/core/terrain-access'
import { createWorldSpec } from '../../src/core/world-spec'
import { CIVILIZATION_GENERATOR_VERSION, WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import { newWorldDraft, readNewWorld } from '../../src/ui/new-world'
import type { NewWorld } from '../../src/ui/new-world'

// D-101 (G1): große Lagerstätten nur in neuen Zivilisationswelten.
const pose = { x: 256, y: 2, z: 256, yaw: 0, pitch: 0 }
function world(profile: NewWorld['profile'] = 'civilization') {
  const read = readNewWorld({ ...newWorldDraft(), profile })
  if ('error' in read) throw Error(read.error)
  return new SessionWorld(true, 'industrial', read.spec, profile === 'civilization')
}

it('G1: neue Zivilisationswelten haben eigene Versionsnummer und große Lager an denselben Orten', () => {
  const city = world(),
    plain = world('industrial')
  expect(city.spec.generatorVersion).toBe(CIVILIZATION_GENERATOR_VERSION)
  expect(plain.spec.generatorVersion).toBe(WORLD_GENERATOR_VERSION)
  expect(city.cityRules).toBe(true)
  expect(plain.cityRules).toBe(false)
  const place = (w: SessionWorld) => deposits(w.spec).map(({ id, item, conc, depth, fields }) => ({ id, item, conc, depth, fields }))
  expect(place(city)).toEqual(place(plain))
  for (const [i, d] of deposits(city.spec).entries()) expect(d.stock).toBeGreaterThan(20 * deposits(plain.spec)[i].stock)
})

it('G1: Welten aus der ersten Vorschau behalten Vorrat und Regeln', () => {
  const now = world(),
    old = new SessionWorld(true, 'industrial', createWorldSpec({ ...now.spec, generatorVersion: 3 }), true)
  expect(old.cityRules).toBe(false)
  const back = decode(encode(old, pose)).world
  expect(back.cityRules).toBe(false)
  expect(depositAt(back.spec, 60, 60)!.stock).toBeLessThan(5000)
  // Die Welten von D-101 behalten ihre großen Lager an den alten Orten.
  const round2 = new SessionWorld(true, 'industrial', createWorldSpec({ ...now.spec, generatorVersion: 4 }), true),
    again = decode(encode(round2, pose)).world
  expect(again.cityRules).toBe(true)
  expect(depositAt(again.spec, 60, 60)!.stock).toBeGreaterThanOrEqual(180_000)
  expect(decode(encode(now, pose)).world.cityRules).toBe(true)
})

it('G1: ein Industriestand mit der Version der Zivilisationswelten wird abgelehnt', () => {
  const raw = JSON.parse(encode(world('industrial'), pose))
  raw.world.generatorVersion = CIVILIZATION_GENERATOR_VERSION
  expect(() => decode(JSON.stringify(raw))).toThrow('Generatorversion 1..5')
})

it('G1: ein reiches fernes Lager fördert schneller als das Startlager, sonst gelten 60 Stück je Minute', () => {
  const city = world(),
    plain = world('industrial'),
    ticks = (w: SessionWorld, x: number, z: number) => w.process({ kind: 'miner', x, z } as never)!.ticks,
    near = deposits(city.spec).find((d) => d.item === 'iron_ore' && d.conc === 50)!,
    far = deposits(city.spec).find((d) => d.item === 'iron_ore' && d.conc === 80)!
  expect(ticks(city, near.x, near.z)).toBe(10)
  expect(ticks(city, far.x, far.z)).toBe(6)
  expect(ticks(plain, far.x, far.z)).toBe(10)
})

it('Kohlegenerator mit Kanistern und Kanisterglut: der Stand lädt (Fehler aus Runde 1)', () => {
  const w = world()
  w.researched.push('surveying', 'coal_processing', 'power_grid')
  w.inventory = { iron_plate: 60, iron_rod: 60, copper_wire: 60, concrete: 20 }
  expect(w.place({ kind: 'coal_generator', x: 66, z: 64, left: false, rotation: 0 }, { x: 66, z: 64, px: 272, pz: 264, range: 4 })).toBe('ok')
  const g = w.at(66, 64)!
  g.input = { fuel_canister: 5 }
  g.burn = 10_500_000
  const back = decode(encode(w, pose)).world.at(66, 64)!
  expect(back.input).toEqual({ fuel_canister: 5 })
  expect(back.burn).toBe(10_500_000)
})
