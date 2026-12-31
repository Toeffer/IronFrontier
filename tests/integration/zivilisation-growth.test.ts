import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { spawnPose } from '../../src/core/terrain-access'
import { cityHold, cityNeeds, cityPower, heatPump, worldRecipes } from '../../src/data/civilization'
import type { Tech } from '../../src/data/catalog'
import { unlocks } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { activeNeeds, hubGoods, nextNeed, settlementDemand, settlementWarnings } from '../../src/simulation/settlement'
import type { SessionWorld } from '../../src/simulation/objectives'
import { WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { civilizationRun } from '../fixtures/civilization-run'

// D-101 (G3): Bedürfnisse kommen mit der Größe der Siedlung. Ein neues Bedürfnis ist erst Wunsch, dann Bedarf.
function town(people: number, version?: number) {
  const r = civilizationRun('standard', version),
    w = r.w
  w.researched = ['civil_works', 'settlement_services', 'housing']
  Object.assign(w.inventory, { iron_plate: 200, iron_rod: 200, copper_wire: 20, concrete: 60 })
  const hub = r.build('supply_hub', 30, 30),
    store = r.build('storage', 34, 31),
    power = r.build('generator', 28, 30),
    pole = r.build('power_pole', 29, 29),
    house = r.build('housing_module', 26, 33)
  r.wire(pole, hub, power, house)
  power.input = { biomass: 30 }
  w.settlements[0].population = people
  return { r, w, hub, store, power, s: w.settlements[0] }
}
const minutes = (w: SessionWorld, n: number, before: () => void = () => {}) => {
  for (let m = 0; m < n; m++) {
    before()
    for (let i = 0; i < 600; i++) w.step()
  }
}

it('die Siedlung wächst bis zum nächsten Bedürfnis und bleibt dort ohne Mangel stehen', () => {
  const { w, hub, store, s, power } = town(10)
  minutes(w, 12, () => Object.assign(hub.input, { coal: 100, iron_rod: 100 }) && (power.input = { biomass: 30 }))
  expect(s.population).toBe(20)
  expect(s.short).toBe(0)
  expect(w.skilled).toBe(20)
  const next = nextNeed(w, s)!
  expect(next).toMatchObject({ from: 20, until: 30, ready: false })
  expect(next.goods.map((g) => g.good)).toEqual(['concrete'])
  // Beton im Lager neben dem Hub genügt; der Hub nimmt ihn aus 16 m Umkreis.
  store.input = { concrete: 60 }
  minutes(w, 6, () => Object.assign(hub.input, { coal: 100, iron_rod: 100 }) && (power.input = { biomass: 30 }))
  expect(s.population).toBe(30)
  expect(store.input.concrete).toBeLessThan(60)
  expect(nextNeed(w, s)!.goods.map((g) => g.good)).toEqual(['household_goods'])
}, 60_000)

it('fehlt eine spätere Ware, fallen nur die Fachkräfte aus, die mit ihr kamen; der Rückgang endet an ihrer Schwelle', () => {
  const { w, hub, s, power } = town(40)
  const feed = () => Object.assign(hub.input, { coal: 100, iron_rod: 100, concrete: 100 }) && (power.input = { biomass: 30 })
  minutes(w, 2, feed)
  expect(s.last).toMatchObject({ household_goods: 0, concrete: 100, power: 100 })
  expect(w.skilled).toBe(30)
  minutes(w, 14, feed)
  expect(s.population).toBe(30)
  expect(w.skilled).toBe(30)
}, 60_000)

it('D-107: Fachkräfte fallen im Maß des Mangels aus, und die Siedlung steht als erste Warnung am Hub', () => {
  const { w, hub, s, power } = town(40)
  const feed = () => Object.assign(hub.input, { coal: 100, iron_rod: 100, concrete: 100, household_goods: 100 }) && (power.input = { biomass: 30 })
  minutes(w, 2, feed)
  expect(w.skilled).toBe(s.population)
  expect(settlementWarnings(w)).toEqual([])
  const people = s.population
  s.acc.coal = 0
  minutes(w, 1, () => { feed(); hub.input.coal = 6 })
  // 40 Einwohner brauchen 12 Kohle je Minute, die Hälfte ist da.
  expect(s.last).toMatchObject({ coal: 50, power: 100 })
  expect(w.skilled).toBe(Math.floor(people / 2))
  expect(settlementWarnings(w)).toMatchObject([{ reason: 'Siedlung fehlt Kohle', ids: [hub.id], first: { kind: 'supply_hub' } }])
  // Eine spätere Ware trifft nur, wer mit ihr kam: Haushaltswaren ab 30 Einwohnern.
  s.last = { ...s.last!, coal: 100, household_goods: 50 }
  expect(w.skilled).toBe(30 + Math.floor((s.population - 30) / 2))
  // Wer mit einer Wärmepumpe heizt, dem fehlt keine Kohle.
  s.last = { ...s.last, coal: 0, household_goods: 100 }
  s.heatPumps = 2
  expect(w.skilled).toBe(20)
  s.last = { ...s.last, coal: 100, household_goods: 50, power: 0 }
  expect(w.skilled).toBe(0)
  expect(settlementWarnings(w)[0].reason).toBe('Siedlung fehlt Haushaltswaren, Strom')
  // Welten der ersten Vorschau behalten ihre Regel und ihre Warnungen.
  const old = town(40, WORLD_GENERATOR_VERSION)
  minutes(old.w, 1)
  expect(old.s.last!.coal).toBeLessThan(100)
  expect(old.w.skilled).toBe(0)
  expect(settlementWarnings(old.w)).toEqual([])
}, 60_000)

it('D-107: ohne Folgeaufträge schaltet Logistik I auch das Durchgangslager frei', () => {
  const { w } = town(10)
  expect(w.canBuild('buffer')).toBe(false)
  w.researched = [...w.researched, 'logistics_1']
  expect(w.canBuild('buffer')).toBe(true)
  const classic = decode(readFileSync(new URL('../fixtures/saves/v26-b07-twin.json', import.meta.url), 'utf8')).world
  Object.assign(classic, { researched: ['logistics_1'], completedFollowUps: [] })
  expect(classic.civilization).toBe(false)
  expect([classic.canBuild('merger'), classic.canBuild('buffer')]).toEqual([true, false])
}, 60_000)

it('Bedarf je Größe: neue Ketten statt immer mehr vom Gleichen', () => {
  const { w } = town(10)
  expect(activeNeeds(w, 10).map(([c]) => c)).toEqual(['coal', 'iron_rod'])
  expect(activeNeeds(w, 100).map(([c]) => c)).toEqual(['coal', 'iron_rod', 'concrete', 'household_goods', 'food', 'potable_water'])
  expect(activeNeeds(w, 400).map(([c]) => c)).toEqual(cityNeeds.map((n) => n.good))
  expect(new Map(activeNeeds(w, 100)).get('household_goods')).toBe(30)
  expect(new Map(activeNeeds(w, 105)).get('household_goods')).toBe(10)
})

it('Spielstand: neue Bedürfnisse laden gleich zurück; Welten der ersten Vorschau behalten ihren Bedarf', () => {
  const { w, hub, store, s, r } = town(45)
  w.stow(hub)
  store.input = { household_goods: 100, appliance: 3 }
  minutes(w, 3, () => Object.assign(hub.input, { coal: 100, iron_rod: 100, concrete: 100 }))
  expect(settlementDemand(w, s)).toMatchObject({ household_goods: expect.any(Number) })
  const raw = encode(w, { ...spawnPose(r.spec), yaw: 0, pitch: 0 })
  expect(decode(raw).world.settlements).toEqual(w.settlements)
  const old = town(45, WORLD_GENERATOR_VERSION).w
  expect(old.cityRules).toBe(false)
  expect(activeNeeds(old).map(([c]) => c)).toEqual(['coal', 'iron_rod'])
  expect(hubGoods(old)).toEqual(['coal', 'iron_rod', 'food', 'consumer_goods'])
  const all = Object.keys(old.techs) as Tech[]
  old.researched = all
  expect(old.canUseRecipe('make_household_goods')).toBe(false)
}, 60_000)

it('D-102: auch ein völliger Ausfall löscht die Stadt nicht aus, 30 Einwohner bleiben', () => {
  const { w, s, power } = town(60)
  power.input = {}
  minutes(w, 24)
  expect(s.last).toMatchObject({ power: 0 })
  expect(s.population).toBe(cityHold)
  // Die alte Vorschau schrumpft weiter wie bisher.
  const old = town(60, WORLD_GENERATOR_VERSION)
  old.power.input = {}
  minutes(old.w, 24)
  expect(old.s.population).toBeLessThan(cityHold)
}, 60_000)

it('D-105: Wärmepumpen ersetzen die Kohle, eine je Minute, und brauchen dafür Strom', () => {
  const { w, r, hub, store, s, power } = town(15)
  const feed = () => Object.assign(hub.input, { coal: 100, iron_rod: 100, concrete: 100 }) && (power.input = { biomass: 30 })
  minutes(w, 1, feed) // die erste Minute läuft das Netz an
  const load = w.loadOf(hub)
  store.input = { heat_pump: 5 }
  minutes(w, 1, feed)
  expect(s.heatPumps).toBe(1)
  expect(store.input.heat_pump).toBe(4)
  expect(w.loadOf(hub)).toBe(load + heatPump.people * heatPump.kwPerPerson)
  expect(new Map(activeNeeds(w, s.population)).get('coal')).toBe(30)
  expect(settlementDemand(w, s).coal).toBe(Math.floor((5 * 30 + s.acc.coal!) / 100))
  // Gespeichert wird die eingebaute Zahl; außerhalb der Stadtregeln und über der Spielzeit gilt sie nicht.
  const raw = encode(w, { ...spawnPose(r.spec), yaw: 0, pitch: 0 })
  expect(decode(raw).world.settlements).toEqual(w.settlements)
  expect(() => decode(raw.replace('"heatPumps":1', '"heatPumps":999'))).toThrow()
  // Sind alle versorgt, bleibt der Rest im Lager, und fehlende Kohle ist kein Mangel mehr.
  minutes(w, 1, feed)
  expect(s.heatPumps).toBe(2)
  minutes(w, 2, () => { feed(); delete hub.input.coal })
  expect(s).toMatchObject({ heatPumps: 2, population: 15, short: 0 })
  expect(s.last).toMatchObject({ coal: 100 })
  expect(store.input.heat_pump).toBe(3)
  expect(w.loadOf(hub)).toBe(w.powerOf('supply_hub') + cityPower(15) + 15 * heatPump.kwPerPerson)
}, 60_000)

it('D-105: ohne vollen Strom baut der Hub keine Wärmepumpe ein, und nur Städte kennen sie', () => {
  const { w, hub, s, power } = town(25)
  Object.assign(hub.input, { coal: 100, iron_rod: 100, concrete: 100, heat_pump: 2 })
  power.input = {}
  minutes(w, 2)
  expect(s.heatPumps).toBeUndefined()
  expect(hub.input.heat_pump).toBe(2)
  const old = town(25, WORLD_GENERATOR_VERSION).w
  old.researched = Object.keys(old.techs) as Tech[]
  w.researched = Object.keys(w.techs) as Tech[]
  for (const id of ['fill_refrigerant', 'make_heat_exchanger', 'make_heat_pump'] as const) expect([w.canUseRecipe(id), old.canUseRecipe(id)]).toEqual([true, false])
  expect(hubGoods(old)).not.toContain('heat_pump')
  const shown = (world: SessionWorld) => unlocks('programmable_control', undefined, worldRecipes(world.recipes, world.cityRules))
  expect(shown(w)).toContain('Wärmepumpe montieren')
  expect(shown(old)).not.toContain('Wärmepumpe montieren')
  expect(shown(old)).toContain('Controller bauen')
}, 60_000)

it('D-105: reicht die freie Leistung nicht für die nächste Wärmepumpe, wartet der Hub und bleibt am Netz', () => {
  const { w, hub, s, power } = town(25)
  minutes(w, 6, () => Object.assign(hub.input, { coal: 100, iron_rod: 100, concrete: 100, heat_pump: 3 }) && (power.input = { biomass: 30 }))
  // 250 kW: Hub, Wohnhaus und 25 Einwohner brauchen 92 kW, eine Pumpe passt noch dazu, die zweite nicht mehr.
  expect(s.heatPumps).toBe(1)
  expect(s.last).toMatchObject({ power: 100 })
}, 60_000)
