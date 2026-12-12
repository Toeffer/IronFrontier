import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import type { Kind } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import type { Building } from '../../src/simulation/world'

const aim = (x: number, z: number) => ({ x, z, range: 5, px: x * 4 - 2, pz: z * 4 - 2 })

// An empty world with every implemented tech: wired networks only, so no radius generator is involved.
function world() {
  const w = new SessionWorld()
  w.researched = [...implemented]
  w.guide.enabled = false
  w.inventory = { iron_plate: 2000, iron_rod: 2000, copper_wire: 2000, concrete: 1000, steel_beam: 1000, steel_plate: 1000, frame: 1000, cable: 1000, electric_motor: 500, controller: 500, battery: 500, steel_ingot: 1000 }
  return w
}
// The first free cell of the 9 × 9 window around (x, z) that holds the machine; it is wired to the pole.
function wired(w: SessionWorld, pole: Building, kind: Kind, x: number, z: number): Building {
  for (let dz = -4; dz <= 4; dz++)
    for (let dx = -4; dx <= 4; dx++) {
      const cx = x + dx,
        cz = z + dz
      if (w.place({ kind, x: cx, z: cz, rotation: 0, left: false }, aim(cx, cz)) === 'ok') {
        const b = w.at(cx, cz)!
        expect(w.connect(b.id, pole.id, 5)).toBe('ok')
        return b
      }
    }
  throw new Error(kind + ' has no free cell near ' + x + ', ' + z)
}
// Coal generator (40 MW) and pole in the centre; the generator burns for as long as the test runs.
function plant(w: SessionWorld) {
  const pole = w.place({ kind: 'power_pole', x: 50, z: 45, rotation: 0, left: false }, aim(50, 45))
  expect(pole).toBe('ok')
  const poleB = w.at(50, 45)!
  const gen = wired(w, poleB, 'coal_generator', 50, 49)
  gen.input.coal = 30
  return { pole: poleB, gen }
}

// Eleven 4 MW smelters on 40 MW: the ten oldest run, the newest is shed, the others keep their place.
it('Ein Verbraucher zu viel im Netz wirft nur den neuesten ab; die älteren laufen weiter', () => {
  const w = world()
  const { pole, gen } = plant(w)
  const smelters = Array.from({ length: 11 }, () => wired(w, pole, 'smelter', 50, 49))
  w.step()
  smelters.forEach((s, n) => expect(w.powered(s)).toBe(n < 10))
  expect(w.status(smelters[10])).toBe('Abgeworfen (Priorität 5)')
  expect(w.grid(gen)).toMatchObject({ load: 44, capacity: 40, served: 40, shed: 4, running: true })
  expect(w.status(gen)).toBe('Überlast')
})

// A 30 MW foundry that does not fit ends the walk: the newer 4 MW smelter behind it would fit, but stays shed (prefix).
it('Der Abwurf ist eine Folge: ein kleiner neuer Verbraucher springt nicht über einen großen abgeworfenen', () => {
  const w = world()
  const { pole, gen } = plant(w)
  const first = wired(w, pole, 'alloy_foundry', 50, 49)
  const second = wired(w, pole, 'alloy_foundry', 50, 49)
  const small = wired(w, pole, 'smelter', 50, 49)
  w.step()
  expect(w.powered(first)).toBe(true)
  expect(w.powered(second)).toBe(false)
  expect(w.powered(small)).toBe(false)
  expect(w.grid(gen)).toMatchObject({ load: 64, capacity: 40, served: 30, shed: 34 })
})

// The older consumer is in a lower class (9), so it is the first to go, even though the classes 5 behind it are newer.
it('Priorität vor Alter: ein älterer Verbraucher mit Klasse 9 wird vor den neueren mit Klasse 5 abgeworfen', () => {
  const w = world()
  const { pole } = plant(w)
  const foundry = wired(w, pole, 'alloy_foundry', 50, 49)
  foundry.gridPriority = 1
  const old = wired(w, pole, 'smelter', 50, 49)
  old.gridPriority = 9
  const mid = wired(w, pole, 'smelter', 50, 49)
  const newest = wired(w, pole, 'smelter', 50, 49)
  w.step()
  expect(w.powered(foundry)).toBe(true)
  expect(w.powered(mid)).toBe(true)
  expect(w.powered(newest)).toBe(true)
  expect(w.powered(old)).toBe(false)
  expect(w.status(old)).toBe('Abgeworfen (Priorität 9)')
})

// Thirty-eight MW run on 40 MW; a newcomer of 4 MW needs admit (a minute of storage), while a consumer that
// was served last tick keeps the keep allowance of the banks.
it('Halten pro Verbraucher: ein neuer Verbraucher braucht Speicher für eine Minute, ein gehaltener bleibt mit dem Rest', () => {
  const w = world()
  const { pole } = plant(w)
  const foundry = wired(w, pole, 'alloy_foundry', 50, 49)
  foundry.gridPriority = 1
  wired(w, pole, 'smelter', 50, 49)
  wired(w, pole, 'smelter', 50, 49)
  const newcomer = wired(w, pole, 'smelter', 50, 49)
  const bank = wired(w, pole, 'storage_bank', 50, 49)
  // No charge: the newcomer is shed.
  w.step()
  expect(w.powered(newcomer)).toBe(false)
  // 400 kJ keeps 4 MW only for a consumer served last tick; the newcomer has no keep, so it stays off.
  bank.charge = 400
  w.step()
  expect(w.powered(newcomer)).toBe(false)
  // Two minutes' worth of admit (120,000 kJ = 2 MW for 600 ticks) switches the newcomer on.
  bank.charge = 120_000
  w.step()
  expect(w.powered(newcomer)).toBe(true)
  // Now it is kept: 400 kJ gives it 4 MW of keep, so it stays on at this charge.
  bank.charge = 400
  w.step()
  expect(w.powered(newcomer)).toBe(true)
  // 199 kJ gives 1 MW of keep: 2 MW of room plus 1 MW is below the newcomer's 4 MW, so it goes off again.
  bank.charge = 199
  w.step()
  expect(w.powered(newcomer)).toBe(false)
})

// Partly shed networks reload to the same state and run identically tick for tick.
it('Neuladen mitten im Abwurf: Abwurf und Lauf stimmen über 600 Ticke mit dem Original überein', () => {
  const w = world()
  const { pole } = plant(w)
  const smelters = Array.from({ length: 11 }, () => wired(w, pole, 'smelter', 50, 49))
  w.step()
  // The save keeps inventory within 500 items; the stock was only needed for placing.
  w.inventory = {}
  const saved = decode(encode(w, spawn)).world
  expect(saved.powered(saved.at(smelters[10].x, smelters[10].z)!)).toBe(false)
  for (let i = 0; i < 600; i++) {
    w.step()
    saved.step()
    expect(JSON.parse(encode(saved, spawn))).toEqual(
      JSON.parse(encode(w, spawn)),
    )
  }
})

// A radius group of one generator and eleven unwired smelters, far from the wired plant, so the two networks stay apart.
function unwired(w: SessionWorld, kind: Kind, x: number, z: number): Building {
  for (let dz = -4; dz <= 4; dz++)
    for (let dx = -4; dx <= 4; dx++)
      if (w.place({ kind, x: x + dx, z: z + dz, rotation: 0, left: false }, aim(x + dx, z + dz)) === 'ok') return w.at(x + dx, z + dz)!
  throw new Error(kind + ' has no free cell near ' + x + ', ' + z)
}

// Writes the V0.7.1 save (schema 16) with a partly shed local network and a partly shed wired network.
// Run with IRON_FRONTIER_GRID_FIXTURE=1; the file is then kept unchanged.
it.skipIf(!process.env.IRON_FRONTIER_GRID_FIXTURE)('erzeugt tests/fixtures/saves/v16-140-local-grid.json', () => {
  const w = world()
  unwired(w, 'generator', 20, 20)
  for (let i = 0; i < 11; i++) unwired(w, 'smelter', 20, 20)
  const { pole } = plant(w)
  for (let i = 0; i < 11; i++) wired(w, pole, 'smelter', 50, 49)
  for (let i = 0; i < 300; i++) w.step()
  // The save keeps inventory within 500 items; the stock was only needed for placing.
  w.inventory = {}
  writeFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v16-140-local-grid.json'), encode(w, spawn) + '\n')
})

// A shed machine keeps its running job unchanged and carries on when the power returns (T08 of the old overload rule).
it('Ein abgeworfener Verbraucher behält seinen laufenden Auftrag und setzt ihn nach der Rückkehr des Stroms fort', () => {
  const w = world()
  const { pole } = plant(w)
  const smelters = Array.from({ length: 10 }, () => wired(w, pole, 'smelter', 50, 49))
  const target = smelters[9]
  target.recipe = 'smelt_iron'
  target.input = { iron_ore: 5 }
  for (let i = 0; i < 5; i++) w.step()
  expect(w.powered(target)).toBe(true)
  const remaining = target.job!.remaining
  expect(remaining).toBeGreaterThan(0)
  // A newcomer of class 1 comes first in the order, so the last one, the target, no longer fits.
  const extra = wired(w, pole, 'smelter', 50, 49)
  extra.gridPriority = 1
  for (let i = 0; i < 40; i++) w.step()
  expect(w.powered(target)).toBe(false)
  expect(w.status(target)).toBe('Abgeworfen (Priorität 5)')
  expect(target.job!.remaining).toBe(remaining)
  expect(target.input.iron_ore).toBe(4)
  // The newcomer leaves the grid: the target is served again and the job moves on.
  expect(w.setOff(extra, true)).toBe('ok')
  w.step()
  expect(w.powered(target)).toBe(true)
  expect(target.job!.remaining).toBe(remaining - 1)
})
