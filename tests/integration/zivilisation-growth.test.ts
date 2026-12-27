import { expect, it } from 'vitest'
import { spawnPose } from '../../src/core/terrain-access'
import { cityHold, cityNeeds } from '../../src/data/civilization'
import type { Tech } from '../../src/data/catalog'
import { decode, encode } from '../../src/persistence/schema'
import { activeNeeds, hubGoods, nextNeed, settlementDemand } from '../../src/simulation/settlement'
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
