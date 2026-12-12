import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import type { Kind, Tech } from '../../src/data/catalog'
import { decode, encode } from '../../src/persistence/schema'
import type { SessionWorld } from '../../src/simulation/objectives'
import type { Building } from '../../src/simulation/world'

const v4 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v4-030-phase-a.json'), 'utf8')
const v12 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v12-110-regional-supply.json'), 'utf8')
const chain = JSON.parse(v12).researched as Tech[]
const aim = (x: number, z: number) => ({ x, z, range: 5, px: x * 4 - 2, pz: z * 4 - 2 })

// Stays under the 500-item inventory cap that decode enforces.
function world() {
  const w = decode(v4).world
  w.researched = [...chain, 'advanced_alloys']
  w.inventory = { iron_plate: 100, iron_rod: 80, copper_wire: 80, steel_beam: 20, frame: 10, cable: 20, electric_motor: 4 }
  return w
}
function place(w: SessionWorld, kind: Kind, x: number, z: number): Building {
  expect(w.place({ kind, x, z, rotation: 0, left: false }, aim(x, z))).toBe('ok')
  return w.at(x, z)!
}

// Generator A (50,45) carries an alloy foundry (30 MW) and two labs (4 MW each): 38 MW of its 40 MW.
// Generator B (44,40) is in range of the new lab (56,45) too, but farther from it than A (6 cells).
it('Ein neues Labor geht an den zweiten Generator im Umkreis, wenn der nächste voll ist', () => {
  const w = world()
  const a = place(w, 'generator', 50, 45)
  const foundry = place(w, 'alloy_foundry', 52, 45)
  const lab1 = place(w, 'research_lab', 52, 48)
  const lab2 = place(w, 'research_lab', 54, 48)
  const b = place(w, 'generator', 44, 40)
  const lab = place(w, 'research_lab', 56, 45)
  w.power()
  expect(w.source.get(foundry.id)).toBe(a.id)
  expect(w.source.get(lab1.id)).toBe(a.id)
  expect(w.source.get(lab2.id)).toBe(a.id)
  expect(w.source.get(lab.id)).toBe(b.id)
  expect(w.powered(foundry)).toBe(true)
  expect(w.powered(lab)).toBe(true)
  expect(w.status(lab)).toBe('Forschungsstation')
})

// Same group without generator B: the overload stops the whole group, as before.
it('Ein einzelner Generator bleibt bei Überlast: die ganze Gruppe steht', () => {
  const w = world()
  const a = place(w, 'generator', 50, 45)
  const foundry = place(w, 'alloy_foundry', 52, 45)
  const lab1 = place(w, 'research_lab', 52, 48)
  place(w, 'research_lab', 54, 48)
  const lab = place(w, 'research_lab', 56, 45)
  w.power()
  expect(w.source.get(lab.id)).toBe(a.id)
  expect(w.loads.get(a.id)).toBe(42)
  expect(w.powered(foundry)).toBe(false)
  expect(w.powered(lab1)).toBe(false)
  expect(w.powered(lab)).toBe(false)
  expect(w.status(lab)).toBe('Kein Strom')
})

// Two generators with room: a further miner also runs, and the loads add up to the group's demand.
it('Ein weiterer Miner arbeitet, solange beide Generatoren Platz haben', () => {
  const w = world()
  const a = place(w, 'generator', 50, 45)
  const foundry = place(w, 'alloy_foundry', 52, 45)
  const b = place(w, 'generator', 44, 40)
  const lab = place(w, 'research_lab', 56, 45)
  w.power()
  expect(w.source.get(lab.id)).toBe(a.id)
  expect(w.loads.get(a.id)).toBe(34)
  let miner: Building | undefined
  for (let z = 36; z <= 56 && !miner; z++)
    for (let x = 44; x <= 56 && !miner; x++)
      if (w.place({ kind: 'miner', x, z, rotation: 0, left: false }, aim(x, z)) === 'ok') miner = w.at(x, z)!
  expect(miner).toBeDefined()
  w.step()
  expect(w.powered(miner!)).toBe(true)
  expect(w.powered(foundry)).toBe(true)
  expect(w.status(miner!)).toBe('Arbeitet')
  expect(w.loads.get(a.id)! + w.loads.get(b.id)!).toBe(39)
})

it('Die Zuordnung überlebt Speichern und Laden und bleibt Tick für Tick gleich', () => {
  const w = world()
  place(w, 'generator', 50, 45)
  place(w, 'alloy_foundry', 52, 45)
  place(w, 'generator', 44, 40)
  place(w, 'research_lab', 56, 45)
  w.step()
  const saved = decode(encode(w, spawn)).world
  w.power()
  saved.power()
  expect([...saved.source]).toEqual([...w.source])
  for (let i = 0; i < 600; i++) {
    w.step()
    saved.step()
  }
  expect(JSON.parse(encode(saved, spawn))).toEqual(JSON.parse(encode(w, spawn)))
})

// A consumer that brings generator A to exactly 40 MW stays on A, even with a second generator in range with room.
it('Ein Verbraucher, der Generator A genau auf 40 MW bringt, bleibt bei A', () => {
  const w = world()
  w.inventory = { iron_plate: 100, iron_rod: 80, copper_wire: 80, steel_ingot: 100 }
  const a = place(w, 'generator', 50, 45)
  const b = place(w, 'generator', 44, 40)
  place(w, 'assembler', 52, 36)
  place(w, 'assembler', 54, 36)
  place(w, 'assembler', 52, 38)
  place(w, 'assembler', 54, 38)
  place(w, 'constructor', 56, 36)
  const landing = place(w, 'constructor', 56, 38)
  w.power()
  expect(w.loads.get(a.id)).toBe(40)
  expect(w.source.get(landing.id)).toBe(a.id)
  expect(w.loads.get(b.id)).toBe(0)
  expect(w.powered(landing)).toBe(true)
})

// The nearer generator has the higher id, so a sort by id instead of distance would pick the far one.
it('Der nähere Generator gewinnt, auch wenn er die höhere ID hat', () => {
  const w = world()
  const far = place(w, 'generator', 44, 40)
  const near = place(w, 'generator', 50, 45)
  const lab = place(w, 'research_lab', 56, 45)
  w.power()
  expect(far.id).toBeLessThan(near.id)
  expect(w.source.get(lab.id)).toBe(near.id)
})