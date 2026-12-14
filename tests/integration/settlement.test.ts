import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import type { Kind, Tech } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import { settlementDemand, settlementHousing, settlementQuota } from '../../src/simulation/settlement'
import { statistics } from '../../src/simulation/statistics'
import type { Building, Result } from '../../src/simulation/world'

const aim = (x: number, z: number) => ({ x, z, range: 5, px: x * 4 - 2, pz: z * 4 - 2 })
// The east settlement is the first of the save order (D-64); these tests place no north settlement.
const east = (w: SessionWorld) => w.settlements[0]!

// Every implemented tech plus the settlement techs the tests need. The stock is generous but the demolish tests empty it.
function world(extra: Tech[] = []) {
  const w = new SessionWorld()
  // civic_industry is implemented since D-59; these tests keep it locked unless they ask for it.
  w.researched = [...implemented.filter((t) => t !== 'civic_industry' && t !== 'urban_planning' && t !== 'regional_mapping' && t !== 'interregional_exchange' && t !== 'planetary_grid' && t !== 'planetary_coordination'), ...extra]
  w.guide.enabled = false
  w.inventory = {
    iron_plate: 200, iron_rod: 200, copper_wire: 200, concrete: 200, steel_beam: 200, steel_plate: 200,
    frame: 100, cable: 100, electric_motor: 50, controller: 50, construction_kit: 300, plastic: 50,
  }
  return w
}
function place(w: SessionWorld, kind: Kind, x: number, z: number): Building {
  expect(w.place({ kind, x, z, rotation: 0, left: false }, aim(x, z))).toBe('ok')
  return w.at(x, z)!
}
// The first cell in the window where a placement of kind gives the wanted check result (no side effect).
function cellWhere(w: SessionWorld, kind: Kind, want: Result, x0 = 66, x1 = 110, z0 = 2, z1 = 60) {
  for (let z = z0; z < z1; z++)
    for (let x = x0; x < x1; x++)
      if (w.check({ kind, x, z, rotation: 0, left: false }, aim(x, z)) === want) return { x, z }
  throw new Error(kind + ' has no cell with ' + want)
}
function put(w: SessionWorld, kind: Kind): Building {
  const { x, z } = cellWhere(w, kind, 'ok')
  return place(w, kind, x, z)
}
// Places a building of kind on the first free cell of the 5 × 5 area of the pole.
function inArea(w: SessionWorld, pole: Building, kind: Kind): Building {
  for (let dz = -2; dz <= 2; dz++)
    for (let dx = -2; dx <= 2; dx++) {
      const x = pole.x + dx,
        z = pole.z + dz
      if (w.place({ kind, x, z, rotation: 0, left: false }, aim(x, z)) === 'ok') return w.at(x, z)!
    }
  throw new Error(kind + ' has no free cell in the area of ' + pole.id)
}
// A pole in the Ostregion with a coal generator and the hub in its area; modules go into the same area.
function camp(w: SessionWorld, modules = 0) {
  const { x, z } = cellWhere(w, 'power_pole', 'ok')
  const pole = place(w, 'power_pole', x, z)
  const gen = inArea(w, pole, 'coal_generator')
  gen.input.coal = 30
  for (let i = 0; i < modules; i++) inArea(w, pole, 'housing_module')
  const hub = inArea(w, pole, 'supply_hub')
  return { pole, gen, hub }
}
// Stock for a full minute: enough food, potable water and goods that nothing is short.
function fill(hub: Building) {
  hub.input.food = 400
  hub.input.consumer_goods = 400
  hub.fluid = { potable_water: 200000 }
}
// One minute (600 ticks) with the generator refuelled, so the camp stays powered.
function minute(w: SessionWorld, gen?: Building) {
  for (let t = 0; t < 600; t++) {
    if (gen) gen.input.coal = 30
    w.step()
  }
}

it('gründet die Siedlung nur mit dem ersten Versorgungshub in der Ostregion', () => {
  const w = world()
  const home = cellWhere(w, 'supply_hub', 'region', 10, 60)
  expect(w.place({ kind: 'supply_hub', ...home, rotation: 0, left: false }, aim(home.x, home.z))).toBe('region')
  expect(w.settlements).toEqual([])
  const hub = put(w, 'supply_hub')
  expect(w.settlements).toEqual([{
    region: 'east',
    hub: hub.id,
    population: 20,
    attractiveness: 100,
    full: 0,
    short: 0,
    acc: { food: 0, potable_water: 0, consumer_goods: 0 },
    powered: 0,
    last: null,
  }])
  const second = cellWhere(w, 'supply_hub', 'hub')
  expect(w.place({ kind: 'supply_hub', ...second, rotation: 0, left: false }, aim(second.x, second.z))).toBe('hub')
})

it('Abriss des Hubs lässt die Siedlung bestehen; ein neuer Hub hängt sie wieder an', () => {
  const w = world()
  const hub = put(w, 'supply_hub')
  const s = east(w)
  s.population = 40
  w.inventory = {}
  expect(w.demolish(hub.id, 5)).toBe('ok')
  expect(w.settlements[0]).toBe(s)
  expect(s.hub).toBeNull()
  const again = put(w, 'supply_hub')
  expect(w.settlements[0]).toBe(s)
  expect(s.hub).toBe(again.id)
  expect(s.population).toBe(40)
})

it('Wohnraum: 20 mit Hub, 50 je Wohnmodul in der Ostregion, Bedarf je 100 Einwohner', () => {
  const w = world()
  expect(w.settlements).toEqual([])
  const { pole, hub } = camp(w)
  expect(settlementHousing(w, east(w))).toBe(20)
  inArea(w, pole, 'housing_module')
  expect(settlementHousing(w, east(w))).toBe(70)
  expect(settlementDemand(w, east(w))).toEqual({ food: 2, potable_water: 4000, consumer_goods: null })
  expect(settlementQuota(east(w))).toBeNull()
  expect(hub.fluid).toEqual({})
})

it('Nahrung mit Rest: 25 Einwohner brauchen über zehn Minuten 2, 3, 2, 3 … und genau 25 insgesamt', { timeout: 20000 }, () => {
  const w = world()
  const { gen, hub } = camp(w, 1)
  const s = east(w)
  const needs: number[] = []
  for (let m = 0; m < 10; m++) {
    s.population = 25 // pinned, so only the accumulator changes the need
    fill(hub)
    const before = hub.input.food!
    minute(w, gen)
    needs.push(before - hub.input.food!)
  }
  expect(needs).toEqual([2, 3, 2, 3, 2, 3, 2, 3, 2, 3])
  expect(needs.reduce((a, b) => a + b, 0)).toBe(25)
})

it('Buchung ist atomar und nie negativ: Vorrat 1, Bedarf 3 → 1 gebucht, Quote 33, Vorrat 0', () => {
  const w = world()
  const { gen, hub } = camp(w, 1)
  east(w).population = 30
  fill(hub)
  hub.input.food = 1
  minute(w, gen)
  expect(hub.input.food).toBeUndefined()
  expect(settlementQuota(east(w))!.food).toBe(33)
  expect(hub.fluid!.potable_water).toBeGreaterThan(0)
})

it('Konsumgüter erst nach Ziviler Industrie; dann Bedarf 2 bei 50 Einwohnern', { timeout: 20000 }, () => {
  const off = world()
  const a = camp(off, 1)
  east(off).population = 50
  fill(a.hub)
  a.hub.input.consumer_goods = 10
  minute(off, a.gen)
  expect(a.hub.input.consumer_goods).toBe(10)
  expect(settlementQuota(east(off))!.consumer_goods).toBeNull()

  const on = world(['civic_industry'])
  const b = camp(on, 1)
  east(on).population = 50
  fill(b.hub)
  b.hub.input.consumer_goods = 10
  minute(on, b.gen)
  expect(b.hub.input.consumer_goods).toBe(8)
  expect(settlementQuota(east(on))!.consumer_goods).toBe(100)
})

it('Wachstum: fünf volle Minuten, dann +5 je Minute bis zum Wohnraum, nicht darüber', { timeout: 30000 }, () => {
  const w = world()
  const { gen, hub } = camp(w, 1)
  const pops: number[] = []
  for (let m = 0; m < 17; m++) {
    fill(hub)
    minute(w, gen)
    pops.push(east(w).population)
  }
  expect(pops.slice(0, 4)).toEqual([20, 20, 20, 20])
  expect(pops[4]).toBe(25)
  expect(pops[13]).toBe(70)
  expect(pops.slice(13)).toEqual([70, 70, 70, 70])
  expect(settlementHousing(w, east(w))).toBe(70)
})

it('Rückgang: nach fünf knappen Minuten −2 Einwohner und −10 Attraktivität je Minute, Boden 10', { timeout: 20000 }, () => {
  const w = world()
  put(w, 'supply_hub')
  const s = east(w)
  const pops: number[] = []
  const attractive: number[] = []
  for (let m = 0; m < 12; m++) {
    minute(w)
    pops.push(s.population)
    attractive.push(s.attractiveness)
  }
  expect(pops).toEqual([20, 20, 20, 20, 18, 16, 14, 12, 10, 10, 10, 10])
  expect(attractive[4]).toBe(90)
  expect(attractive[11]).toBe(20)
  expect(s.short).toBe(12)
})

it('Strom: Hub 300 von 600 Ticks aus ergibt eine Stromquote von 50', { timeout: 20000 }, () => {
  const w = world()
  const { gen, hub } = camp(w)
  w.setOff(hub, true)
  for (let t = 0; t < 300; t++) {
    gen.input.coal = 30
    w.step()
  }
  expect(w.setOff(hub, false)).toBe('ok')
  for (let t = 0; t < 300; t++) {
    gen.input.coal = 30
    w.step()
  }
  expect(settlementQuota(east(w))!.power).toBe(50)
})

// An unpowered housing module counts like an unpowered hub.
it('Strom: ein Wohnmodul ohne Strom senkt die Stromquote, auch wenn der Hub versorgt ist', { timeout: 20000 }, () => {
  const w = world()
  const { gen } = camp(w, 1)
  const module = [...w.buildings.values()].find((b) => b.kind === 'housing_module')!
  expect(w.setOff(module, true)).toBe('ok')
  minute(w, gen)
  expect(settlementQuota(east(w))!.power).toBe(0)
})

// 25 inhabitants leave remainders in the accumulators (25 × 10 = 250 → 2 rem 50), so they must survive the reload.
it('Speichern mitten in der Minute: drei Minuten Tick für Tick identisch', { timeout: 30000 }, () => {
  const w = world()
  const { gen } = camp(w, 1)
  east(w).population = 25
  for (let t = 0; t < 900; t++) {
    gen.input.coal = 30
    w.step()
  }
  w.inventory = {}
  const text = encode(w, spawn)
  const copy = decode(text).world
  const copyGen = copy.at(gen.x, gen.z)!
  for (let m = 0; m < 3; m++) {
    for (let t = 0; t < 600; t++) {
      gen.input.coal = 30
      copyGen.input.coal = 30
      w.step()
      copy.step()
    }
    expect(JSON.parse(encode(copy, spawn))).toEqual(JSON.parse(encode(w, spawn)))
  }
})

it('Statistik zeigt den Verbrauch der Siedlung', { timeout: 20000 }, () => {
  const w = world()
  const { gen, hub } = camp(w)
  fill(hub)
  minute(w, gen)
  const stats = statistics(w, 600)
  expect(stats.items.find((r) => r.item === 'food')?.consumed).toBe(2)
  expect(stats.fluids.find((r) => r.fluid === 'potable_water')?.consumed).toBe(4)
})

// Run with IRON_FRONTIER_SETTLEMENT_FIXTURE=1; the file is then kept unchanged.
// A hub with stock in the Ostregion, two housing modules, population 60, and 300 ticks into the fourth minute.
it.skipIf(!process.env.IRON_FRONTIER_SETTLEMENT_FIXTURE)('erzeugt tests/fixtures/saves/v17-160-settlement.json', { timeout: 60000 }, () => {
  const w = world(['civic_industry'])
  const { gen, hub } = camp(w, 2)
  east(w).population = 60
  for (let m = 0; m < 3; m++) {
    fill(hub)
    minute(w, gen)
  }
  fill(hub)
  for (let t = 0; t < 300; t++) {
    gen.input.coal = 30
    w.step()
  }
  w.inventory = {}
  const text = encode(w, spawn) + '\n'
  writeFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v17-160-settlement.json'), text)
})
