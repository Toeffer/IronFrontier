import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import type { Kind, Recipe, Tech } from '../../src/data/catalog'
import { decode, encode } from '../../src/persistence/schema'
import type { SessionWorld } from '../../src/simulation/objectives'

const v2 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v2-020-follow-up.json'), 'utf8')

function place(w: SessionWorld, kind: Kind, x: number, z: number, rotation = 0) {
  const aim = { x, z, range: 5, px: x * 4 + 7, pz: z * 4 + 2 }
  expect(w.place({ kind, x, z, rotation, left: false }, aim)).toBe('ok')
  return w.at(x, z)!
}
function gatherTimes(w: SessionWorld, x: number, z: number, times: number) {
  for (let i = 0; i < times; i++) expect(w.gather(x, z, 0)).toBe('ok')
}
function craftTimes(w: SessionWorld, id: Recipe, times: number) {
  for (let i = 0; i < times; i++) expect(w.craft(id)).toBe('ok')
}
function runUntil(w: SessionWorld, done: () => boolean, limit = 4000) {
  for (let i = 0; i < limit && !done(); i++) w.step()
  expect(done()).toBe(true)
}
function research(w: SessionWorld, tech: Tech) {
  expect(w.startResearch(tech)).toBe('ok')
  runUntil(w, () => w.researched.includes(tech))
}

it('Phase A ist durchspielbar', () => {
  const w = decode(v2).world
  expect(w.won).toBe(true)
  expect(w.phase?.id).toBe('mechanization')

  // Materials: the fixture's rods, hand-mined iron for plates and rods, and its copper.
  expect(w.withdraw(w.at(24, 35)!)).toBe('ok')
  gatherTimes(w, 24, 30, 160)
  craftTimes(w, 'smelt_iron', 140)
  craftTimes(w, 'make_plate', 64)
  craftTimes(w, 'make_rod', 12)
  expect(w.withdraw(w.at(38, 35)!)).toBe('ok')

  // Research lab and its generator, then the three research nodes in sequence.
  place(w, 'research_lab', 24, 40)
  place(w, 'generator', 22, 40)
  research(w, 'surveying')
  research(w, 'civil_works')
  research(w, 'coal_processing')

  // Concrete for the coke oven, hand-crafted from mined limestone.
  gatherTimes(w, 41, 20, 8)
  craftTimes(w, 'make_concrete', 4)

  // Coal line: miner -> coke oven -> storage at the coal field.
  place(w, 'miner', 20, 42)
  place(w, 'coke_oven', 20, 43)
  place(w, 'storage', 20, 44)
  expect(w.setRecipe(w.at(20, 43)!, 'make_coke')).toBe('ok')

  // Limestone line: miner -> constructor (concrete) -> storage at the limestone field.
  place(w, 'generator', 38, 22)
  place(w, 'miner', 40, 20)
  place(w, 'constructor', 40, 21)
  place(w, 'storage', 40, 22)
  expect(w.setRecipe(w.at(40, 21)!, 'make_concrete')).toBe('ok')

  runUntil(w, () => w.available('concrete') >= 30 && w.available('coke') >= 15)

  expect(w.deliverPhase('concrete', 30)).toBe(30)
  expect(w.phaseDelivered).toEqual({ concrete: 30 })
  expect(w.completedPhases).toEqual([])
  expect(w.deliverPhase('coke', 15)).toBe(15)

  expect(w.completedPhases).toEqual(['mechanization'])
  expect(w.phaseDelivered).toEqual({})
  expect(w.phase?.id).toBe('industrialization')
})

it('Phasenstand wird gespeichert und beim Laden geprüft', () => {
  const w = decode(v2).world
  w.phaseDelivered = { concrete: 3 }
  const raw = JSON.parse(encode(w, spawn))
  expect(decode(JSON.stringify(raw)).world.phaseDelivered).toEqual({ concrete: 3 })
  const load = (phases: object) => decode(JSON.stringify({ ...raw, phases: { ...phases, motorTest: raw.phases.motorTest } }))
  expect(() => load({ completed: [], delivered: { concrete: 31 } })).toThrow('Phasenlieferung')
  expect(() => load({ completed: [], delivered: { copper_wire: 1 } })).toThrow('Phasenlieferung')
  expect(() => load({ completed: [], delivered: { concrete: 30, coke: 15 } })).toThrow('Phasenlieferung')
  expect(() => load({ completed: ['mechanization'], delivered: { concrete: 1 } })).toThrow('Phasenlieferung')
  expect(() => load({ completed: ['unbekannt'], delivered: {} })).toThrow(/Phase$/)
  expect(load({ completed: ['mechanization'], delivered: {} }).world.phase?.id).toBe('industrialization')
})
