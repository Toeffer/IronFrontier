import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import type { Tech } from '../../src/data/catalog'
import { spawn } from '../../src/core/terrain'
import { decode, encode } from '../../src/persistence/schema'
import type { SessionWorld } from '../../src/simulation/objectives'

const v5 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v5-040-phase-b.json'), 'utf8')

function run(w: SessionWorld, n: number) {
  for (let i = 0; i < n; i++) w.step()
}
// Motors, frames and cables into the first storage (test setup: the factory has no motor line here).
function stockStorage(w: SessionWorld) {
  const storage = w.sorted().find((b) => b.kind === 'storage')!
  storage.input = { electric_motor: 30, frame: 60, cable: 100 }
}

it('Phase C liefert erst nach industrial_mastery', () => {
  const w = decode(v5).world
  expect(w.phase?.id).toBe('electromechanics')
  expect(w.motorTest).toEqual({ start: null, count: 0, streak: 0 })
  stockStorage(w)
  expect(w.deliverPhase('frame', 60)).toBe(0)
})

it('Phase C: volle Lieferung allein schließt nicht, der Stabilitätstest schon', () => {
  const w = decode(v5).world
  stockStorage(w)
  const techs: Tech[] = ['industrial_electrics', 'logistics_2', 'process_recovery', 'industrial_mastery']
  for (const tech of techs) if (!w.researched.includes(tech)) w.researched.push(tech)

  expect(w.deliverPhase('electric_motor', 30)).toBe(30)
  expect(w.deliverPhase('frame', 60)).toBe(60)
  expect(w.deliverPhase('cable', 100)).toBe(100)
  expect(w.phaseDelivered).toEqual({ electric_motor: 30, frame: 60, cable: 100 })
  expect(w.phase?.id).toBe('electromechanics')
  expect(w.completedPhases).toEqual(['mechanization', 'industrialization'])

  // Window 1: the test starts now and five motors are counted; it passes after 3000 ticks.
  w.motorTest = { start: w.tick, count: 5, streak: 0 }
  run(w, 3000)
  expect(w.motorTest.streak).toBe(1)
  expect(w.phase?.id).toBe('electromechanics')

  // The round trip keeps the open window and the full delivery.
  const saved = decode(encode(w, spawn)).world
  expect(saved.motorTest).toEqual(w.motorTest)
  expect(saved.phaseDelivered).toEqual({ electric_motor: 30, frame: 60, cable: 100 })
  expect(saved.phase?.id).toBe('electromechanics')

  // Window 2 completes the test and with it phase C.
  w.motorTest.count = 5
  run(w, 3000)
  expect(w.motorTest).toEqual({ start: null, count: 0, streak: 2 })
  expect(w.completedPhases).toEqual(['mechanization', 'industrialization', 'electromechanics'])
  expect(w.phase).toBeUndefined()
  expect(w.phaseDelivered).toEqual({})
  expect(w.craft('make_motor')).toBe('recipe')

  const finished = decode(encode(w, spawn)).world
  expect(finished.motorTest).toEqual({ start: null, count: 0, streak: 2 })
  expect(finished.phase).toBeUndefined()
})

it('Phase C mit Streak 2 und offener Lieferung wird beim Laden abgelehnt', () => {
  const w = decode(v5).world
  stockStorage(w)
  for (const tech of ['industrial_electrics', 'logistics_2', 'process_recovery', 'industrial_mastery'] as Tech[])
    if (!w.researched.includes(tech)) w.researched.push(tech)
  w.deliverPhase('electric_motor', 30)
  w.deliverPhase('frame', 60)
  w.deliverPhase('cable', 100)
  const raw = JSON.parse(encode(w, spawn))
  raw.phases.motorTest = { start: null, count: 0, streak: 2 }
  expect(() => decode(JSON.stringify(raw))).toThrow('Phasenlieferung')
})

// Crafted imports: the v5 save is in phase C without industrial_mastery.
it.each([
  ['offenes Fenster ohne Forschung', { motorTest: { start: 14000, count: 3, streak: 0 } }, 'Motortest'],
  ['bestandener Test ohne Forschung', { motorTest: { start: null, count: 0, streak: 2 } }, 'Motortest'],
  ['Zählung ohne Fenster', { motorTest: { start: null, count: 4, streak: 0 } }, 'Motortest'],
  ['Streak 1 ohne Fenster', { motorTest: { start: null, count: 0, streak: 1 } }, 'Motortest'],
  ['offenes Fenster nach bestandenem Test', { motorTest: { start: 14000, count: 0, streak: 2 } }, 'Motortest'],
  ['Lieferung vor der Forschung', { delivered: { frame: 10 } }, 'Phasenlieferung'],
  ['Motortest in Phase B', { completed: ['mechanization'], motorTest: { start: null, count: 0, streak: 2 } }, 'Motortest'],
])('Import lehnt ab: %s', (_, phases, error) => {
  const raw = JSON.parse(encode(decode(v5).world, spawn))
  Object.assign(raw.phases, phases)
  expect(() => decode(JSON.stringify(raw))).toThrow(error)
})
