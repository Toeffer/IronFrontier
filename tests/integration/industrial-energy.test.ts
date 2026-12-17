import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import { catalog, kinds, type Kind } from '../../src/data/catalog'
import { industrialPower } from '../../src/data/industrial'
import { decode, encode } from '../../src/persistence/schema'
import { industrialEnergy, legacyEnergy, powerText, storedPair, storedText } from '../../src/simulation/energy'
import { SessionWorld } from '../../src/simulation/objectives'
import { plan } from '../../src/simulation/planner'
import type { Building } from '../../src/simulation/world'

// V0.9.10 D (D-76): the industrial grid counts kW and stores J; legacy worlds keep MW and kJ.
function run(w: SessionWorld, n: number) {
  for (let i = 0; i < n; i++) w.step()
}
function industrial() {
  const w = new SessionWorld(true, 'industrial')
  w.work.stage = 3
  w.flags.gathered = w.flags.crafted = true
  w.inventory = { iron_plate: 120, iron_rod: 120, copper_wire: 100, limestone: 20 }
  return w
}
function build(w: SessionWorld, kind: Kind, x: number, z: number): Building {
  expect(w.place({ kind, x, z, left: false, rotation: 0 }, { x, z, px: x * 4 - 2, pz: z * 4 - 2, range: 3 }), kind).toBe('ok')
  return w.at(x, z)!
}
// The first free cell in the 9 × 9 window around a centre.
function near(w: SessionWorld, kind: Kind, cx: number, cz: number): Building {
  for (let dz = -4; dz <= 4; dz++)
    for (let dx = -4; dx <= 4; dx++)
      if (w.place({ kind, x: cx + dx, z: cz + dz, left: false, rotation: 0 }, { x: cx + dx, z: cz + dz, px: cx * 4 - 30, pz: cz * 4 - 30, range: 3 }) === 'ok')
        return w.at(cx + dx, cz + dz)!
  throw Error('Kein Platz für ' + kind)
}
// Biomass generator, mast and the first iron line: miner 40, smelter 100, constructor 30 = 170 kW of 250 kW.
function line(w: SessionWorld, extra: Kind[] = []) {
  const generator = build(w, 'generator', 26, 31)
  const mast = build(w, 'power_pole', 25, 33)
  const machines = [build(w, 'miner', 24, 31), build(w, 'smelter', 24, 33), build(w, 'constructor', 24, 34)]
  for (const b of [generator, machines[0], machines[1]]) expect(w.connect(mast.id, b.id, 3)).toBe('ok')
  // A mast takes four lines; with more buildings the constructor and the rest hang on a second mast.
  if (!extra.length) expect(w.connect(mast.id, machines[2].id, 3)).toBe('ok')
  else {
    const second = near(w, 'power_pole', 28, 35)
    expect(w.connect(mast.id, second.id, 5)).toBe('ok')
    expect(w.connect(second.id, machines[2].id, 5)).toBe('ok')
    for (const kind of extra) {
      const b = near(w, kind, 28, 35)
      expect(w.connect(second.id, b.id, 3)).toBe('ok')
      machines.push(b)
    }
  }
  return { generator, machines, mast }
}

it('kW-Tabelle deckt genau die Verbraucher ab, Planwerte stimmen', () => {
  for (const k of kinds) {
    expect(Boolean(industrialPower[k]), k).toBe(catalog[k].mw > 0)
    if (industrialPower[k]) expect(industrialPower[k]!.heat, k).toBeLessThanOrEqual(industrialPower[k]!.kw)
  }
  const w = industrial()
  expect([w.powerOf('miner'), w.powerOf('smelter'), w.powerOf('constructor'), w.powerOf('research_lab')]).toEqual([40, 100, 30, 50])
  expect(w.energySpec.biomass).toBe(250)
  expect(new SessionWorld(true).powerOf('miner')).toBe(5)
  expect(new SessionWorld(true).energySpec).toBe(legacyEnergy)
  expect(powerText(170, industrialEnergy)).toBe('170 kW')
  expect(powerText(2500, industrialEnergy)).toBe('2,5 MW')
  expect(powerText(40, legacyEnergy)).toBe('40 MW')
  expect(storedText(industrialEnergy.bank.capacity, industrialEnergy, false)).toBe('1 MWh')
  expect(storedText(500 * 3_600_000, industrialEnergy)).toBe('500,0 kWh')
  expect(storedPair(500 * 3_600_000, industrialEnergy.bank.capacity, industrialEnergy)).toBe('0,5 / 1 MWh')
  expect(storedPair(0, legacyEnergy.bank.capacity, legacyEnergy)).toBe('0,0 / 100 MWh')
})

it('Brennstoffreichweite und Wiederanlauf: ein Biomassegebinde trägt die erste Eisenlinie 220 s', () => {
  const w = industrial()
  const { generator, machines } = line(w)
  w.inventory.biomass = 1
  expect(w.refuel(generator)).toBe('ok')
  w.step()
  expect(w.grid(generator)).toMatchObject({ capacity: 250, load: 170, served: 170, shed: 0 })
  for (const m of machines) expect(w.powered(m)).toBe(true)
  // 37.5 MJ at 17 kJ per tick: 2205 full ticks.
  run(w, 2200)
  expect(w.powered(machines[0])).toBe(true)
  run(w, 10)
  expect(w.powered(machines[0])).toBe(false)
  expect(w.grid(generator)!.capacity).toBeLessThan(170)
  w.inventory.biomass = 2
  expect(w.refuel(generator)).toBe('ok')
  w.step()
  for (const m of machines) expect(w.powered(m)).toBe(true)
  // Burn in J survives a save and continues identically.
  run(w, 333)
  expect(generator.burn).toBeGreaterThan(1_200_000)
  const copy = decode(encode(w, spawn)).world
  run(w, 50)
  run(copy, 50)
  expect(JSON.parse(encode(copy, spawn))).toEqual(JSON.parse(encode(w, spawn)))
})

it('Lastabwurf: ein zweiter Schmelzer überlastet 250 kW, der neueste Verbraucher wird abgeworfen', () => {
  const w = industrial()
  const { generator, machines } = line(w, ['smelter'])
  w.inventory.biomass = 5
  expect(w.refuel(generator)).toBe('ok')
  w.step()
  expect(w.grid(generator)).toMatchObject({ capacity: 250, load: 270, served: 170, shed: 100 })
  expect(w.powered(machines[3])).toBe(false)
  machines[3].gridPriority = 1
  machines[2].gridPriority = 9
  w.step()
  expect(w.powered(machines[3])).toBe(true)
  expect(w.powered(machines[2])).toBe(false)
})

it('Speicher: 1 MWh, höchstens 500 kW, 90 % beim Laden', () => {
  const w = industrial()
  w.researched = ['grid_storage']
  w.inventory = { ...w.inventory, battery: 40, frame: 20, cable: 40, controller: 4 }
  const { generator } = line(w, ['storage_bank'])
  const bank = [...w.buildings.values()].find((b) => b.kind === 'storage_bank')!
  w.inventory.biomass = 5
  expect(w.refuel(generator)).toBe('ok')
  w.step()
  // 250 − 170 = 80 kW surplus charges at 90 J per kW·tick.
  expect(w.grid(bank)).toMatchObject({ charged: 80, discharged: 0 })
  expect(bank.charge).toBe(80 * 90)
  generator.input.biomass = 0
  generator.burn = 0
  bank.charge = industrialEnergy.bank.capacity
  w.step()
  expect(w.grid(bank)).toMatchObject({ served: 170, discharged: 170 })
  expect(bank.charge).toBe(industrialEnergy.bank.capacity - 170 * 100)
})

it('Planer rechnet im Industrieprofil mit 60 Erz/min je Miner und kW', () => {
  const w = industrial()
  const p = plan('iron_plate', 60, {}, w.recipes, w.planning)
  expect(p.raw).toEqual([expect.objectContaining({ item: 'iron_ore', perMin: 60, miners: 1, mw: 40 })])
  expect(p.power.mw).toBe(40 + 2 * 100 + 4 * 30)
  expect(plan('iron_plate', 60).raw[0]).toMatchObject({ miners: 4, mw: 20 })
})
