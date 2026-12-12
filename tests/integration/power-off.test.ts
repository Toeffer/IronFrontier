import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import { add, catalog, type Kind, type Tech } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import type { Building } from '../../src/simulation/world'

const dir = join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves')
const v4 = readFileSync(join(dir, 'v4-030-phase-a.json'), 'utf8')
const chain = JSON.parse(readFileSync(join(dir, 'v12-110-regional-supply.json'), 'utf8')).researched as Tech[]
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
// Generator A (50,45) with a 30 MW foundry and two labs (8 MW); the new lab (56,45) takes it to 42 MW.
function overloaded(w: SessionWorld) {
  const a = place(w, 'generator', 50, 45)
  const foundry = place(w, 'alloy_foundry', 52, 45)
  const lab1 = place(w, 'research_lab', 52, 48)
  const lab2 = place(w, 'research_lab', 54, 48)
  const lab = place(w, 'research_lab', 56, 45)
  return { a, foundry, lab1, lab2, lab }
}
// A miner on the first ore cell near A, which runs on A alone.
function miner(w: SessionWorld) {
  for (let z = 36; z <= 56; z++)
    for (let x = 44; x <= 56; x++)
      if (w.place({ kind: 'miner', x, z, rotation: 0, left: false }, aim(x, z)) === 'ok') return w.at(x, z)!
  throw new Error('no ore near the generator')
}

it('Ein Verbraucher vom Netz nehmen gibt die Last des Generators frei, die Gruppe läuft wieder', () => {
  const w = world()
  const { a, foundry, lab } = overloaded(w)
  w.power()
  expect(w.grid(a)!.load).toBe(42)
  // D-57 prefix: the oldest consumers fit (foundry, lab1, lab2 = 38 MW); the newest lab is shed.
  expect(w.powered(foundry)).toBe(true)
  expect(w.powered(lab)).toBe(false)
  expect(w.setOff(lab, true)).toBe('ok')
  expect(w.status(lab)).toBe('Vom Netz genommen')
  w.power()
  expect(w.grid(a)!.load).toBe(38)
  expect(w.powered(foundry)).toBe(true)
  expect(w.setOff(lab, false)).toBe('ok')
  expect(w.status(lab)).toBe('Abgeworfen (Priorität 5)')
  w.power()
  expect(w.grid(a)!.load).toBe(42)
  expect(w.powered(foundry)).toBe(true)
  expect(w.powered(lab)).toBe(false)
})

it('Ein Gebäude vom Netz arbeitet nicht; zurück am Netz läuft es mit Puffer und Fortschritt weiter', () => {
  const w = world()
  place(w, 'generator', 50, 45)
  const m = miner(w)
  w.step()
  expect(w.status(m)).toBe('Arbeitet')
  const remaining = m.job!.remaining
  expect(w.setOff(m, true)).toBe('ok')
  for (let i = 0; i < 50; i++) w.step()
  expect(w.status(m)).toBe('Vom Netz genommen')
  expect(m.job!.remaining).toBe(remaining)
  expect(w.setOff(m, false)).toBe('ok')
  w.step()
  expect(w.status(m)).toBe('Arbeitet')
  expect(m.job!.remaining).toBe(remaining - 1)
})

it('Vom Netz genommen bleibt über Speichern und Laden erhalten und läuft Tick für Tick gleich', () => {
  const w = world()
  const { lab } = overloaded(w)
  expect(w.setOff(lab, true)).toBe('ok')
  w.step()
  const saved = decode(encode(w, spawn)).world
  expect(saved.at(lab.x, lab.z)!.off).toBe(true)
  for (let i = 0; i < 600; i++) {
    w.step()
    saved.step()
  }
  expect(JSON.parse(encode(saved, spawn))).toEqual(JSON.parse(encode(w, spawn)))
})

it('setOff nimmt nur Gebäude mit Leistungsbedarf an und Speichern prüft das Feld', () => {
  const w = world()
  const a = place(w, 'generator', 50, 45)
  const lab = place(w, 'research_lab', 52, 48)
  expect(w.setOff(a, true)).toBe('missing')
  expect(a.off).toBeUndefined()
  const raw = JSON.parse(encode(w, spawn))
  const field = (id: number) => raw.buildings.find((b: { id: number }) => b.id === id)
  field(lab.id).off = true
  expect(decode(JSON.stringify(raw)).world.at(lab.x, lab.z)!.off).toBe(true)
  field(lab.id).off = false
  expect(() => decode(JSON.stringify(raw))).toThrow()
  field(lab.id).off = true
  field(a.id).off = true
  expect(() => decode(JSON.stringify(raw))).toThrow()
})

// A regulator and the off switch together: off wins the status, and the regulator's state is kept underneath.
it('Regler und Vom Netz genommen zusammen: Netz-Aus gewinnt, der Regler-Zustand bleibt darunter erhalten', () => {
  const w = new SessionWorld()
  w.researched = [...implemented]
  w.guide.enabled = false
  const put = (kind: Kind, x: number, z: number, rotation = 0) => {
    add(w.inventory, catalog[kind].cost)
    expect(w.place({ kind, x, z, rotation, left: false }, aim(x, z)), kind).toBe('ok')
    return w.at(x, z)!
  }
  const gen = put('generator', 33, 16)
  const line = put('pcb_line', 30, 16)
  expect(w.setRecipe(line, 'make_pcb')).toBe('ok')
  const ctrl = put('signal_controller', 32, 16, 3)
  expect(w.setRule(ctrl, { mode: 'off' })).toBe('ok')
  w.step()
  expect(w.status(line)).toBe('Durch Regler gesperrt')
  expect(w.setOff(line, true)).toBe('ok')
  w.step()
  expect(w.status(line)).toBe('Vom Netz genommen')
  expect(w.grid(gen)!.load).toBe(0)
  expect(w.setRule(ctrl, { mode: 'on' })).toBe('ok')
  w.step()
  expect(w.blocked(line)).toBe(true)
  expect(w.status(line)).toBe('Vom Netz genommen')
  expect(w.grid(gen)!.load).toBe(0)
  expect(w.setOff(line, false)).toBe('ok')
  w.step()
  expect(w.blocked(line)).toBe(false)
  expect(w.grid(gen)!.load).toBe(catalog.pcb_line.mw)
  const saved = decode(encode(w, spawn)).world
  expect(saved.status(saved.at(line.x, line.z)!)).toBe(w.status(line))
})

// Wired network: the off foundry leaves the grid load, so the shed low-priority foundry runs again.
function near(w: SessionWorld, kind: Kind, x: number, z: number): Building {
  for (let dz = -4; dz <= 4; dz++)
    for (let dx = -4; dx <= 4; dx++)
      if (w.place({ kind, x: x + dx, z: z + dz, rotation: 0, left: false }, aim(x + dx, z + dz)) === 'ok') return w.at(x + dx, z + dz)!
  throw new Error(kind + ' has no free cell near ' + x + ', ' + z)
}
it('Ein abgeschalteter Verbraucher entlastet das Leitungsnetz, die abgeworfene Klasse läuft wieder', () => {
  const w = world()
  w.inventory = { iron_plate: 300, iron_rod: 300, copper_wire: 300, concrete: 50, steel_beam: 200, frame: 100, cable: 200, electric_motor: 40 }
  const pole = near(w, 'power_pole', 50, 45)
  const g = near(w, 'coal_generator', 50, 45)
  const high = near(w, 'alloy_foundry', 50, 45)
  const low = near(w, 'alloy_foundry', 50, 45)
  for (const b of [g, high, low]) expect(w.connect(b.id, pole.id, 5)).toBe('ok')
  expect(w.setGridPriority(high, 1)).toBe('ok')
  expect(w.setGridPriority(low, 9)).toBe('ok')
  g.input.coal = 30
  w.step()
  expect(w.status(low)).toBe('Abgeworfen (Priorität 9)')
  expect(w.grid(g)).toMatchObject({ load: 60, served: 30, shed: 30 })
  expect(w.setOff(high, true)).toBe('ok')
  w.step()
  expect(w.grid(g)).toMatchObject({ load: 30, served: 30, shed: 0 })
  expect(w.powered(low)).toBe(true)
  expect(w.status(high)).toBe('Vom Netz genommen')
})