import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import { goal } from '../../src/data/catalog'
import { fuelGoal, polymerGoal } from '../../src/data/chemistry'
import { electronicsGoal } from '../../src/data/electronics'
import { phases } from '../../src/data/phases'
import { depotSpec } from '../../src/data/vehicles'
import { decode, encode } from '../../src/persistence/schema'
import { abortOrder } from '../../src/simulation/freight'
import { changeGridLink } from '../../src/simulation/grid-links'
import { energyGoal, motorWindows, type SessionWorld } from '../../src/simulation/objectives'
import { settlementSpec, supplyForecast } from '../../src/simulation/settlement'

const fixture = readFileSync(new URL('../fixtures/saves/v22-230-supply-kits.json', import.meta.url), 'utf8')
const planetaryFixture = readFileSync(new URL('../fixtures/saves/v23-240-planetary-goal.json', import.meta.url), 'utf8')
const supplied = { food: 100, potable_water: 100, consumer_goods: 100, power: 100 }
const campaignMinutes = 100
const campaignTicks = campaignMinutes * 600
const minute = (elapsed: number) => campaignMinutes + elapsed

function campaign() {
  const { world: w } = decode(fixture)
  w.delivered = { ...goal }
  w.completedPhases = phases.map(({ id }) => id)
  w.motorTest.streak = motorWindows
  w.chemistry = { polymers: { ...polymerGoal }, fuelMl: fuelGoal }
  w.electronics.delivered = { ...electronicsGoal }
  w.energy.delivered = { ...energyGoal }
  w.settlements[0].goal = { minutes: 10, eligible: true }
  // The fixture starts after the prerequisite campaign. Preserve the active freight timings.
  w.tick += campaignTicks
  for (const route of w.routes) {
    route.created += campaignTicks
    route.logMinute += campaignMinutes
  }
  for (const order of w.orders) {
    if (order.departureTick !== null) order.departureTick += campaignTicks
    if (order.arrivalTick !== null) order.arrivalTick += campaignTicks
  }
  for (const vehicle of w.vehicles) vehicle.since += campaignTicks
  return w
}

function advanceTo(w: SessionWorld, tick: number) {
  while (w.tick < campaignTicks + tick) w.step()
}

function justBeforeBoundary() {
  const w = campaign()
  w.tick = campaignTicks + 11999
  w.orders = []
  w.vehicles = []
  expect(changeGridLink(w, 1, 'disable')).toBe('ok')
  w.buildings.get(46)!.input.coal = 20
  for (const s of w.settlements) {
    s.full = 19
    s.powered = 599
    const hub = w.buildings.get(s.hub!)!
    hub.input = { food: 20, consumer_goods: 20 }
    hub.fluid = { potable_water: 20000 }
  }
  return w
}

it('beginnt erst mit einer ganzen Spielminute nach Ostziel, Koordination und beiden Hubs', () => {
  const w = campaign()
  advanceTo(w, 1200)
  expect(w.planetaryGoal).toBeUndefined()
  w.step()
  expect(w.tick).toBe(campaignTicks + 1201)
  expect(w.planetaryGoal).toEqual({ minutes: 0, last: { eastNorth: minute(3) } })

  for (const setup of [
    (w: SessionWorld) => { w.settlements[0].goal!.minutes = 9 },
    (w: SessionWorld) => { w.researched.pop() },
    (w: SessionWorld) => { w.settlements[1].hub = null },
  ]) {
    const blocked = campaign()
    advanceTo(blocked, 1200)
    setup(blocked)
    blocked.step()
    expect(blocked.planetaryGoal).toBeUndefined()
  }
})

it('bucht Überlandstrom und Entladen und ignoriert Vorschau, Fahrten und alte Lieferprotokolle', () => {
  let w = campaign()
  w.planetaryGoal = { minutes: 0 }
  w.routes[0].logMinute = minute(1)
  w.routes[0].log[minute(1) % 16] = 9
  w = decode(encode(w, spawn)).world
  expect(w.linkFlow.get(1)).toBe(2)
  supplyForecast(w, 'east')
  expect(w.planetaryGoal).toEqual({ minutes: 0 })

  const east = w.buildings.get(w.routes[0].destination)!
  expect(w.setOutlet(east, null)).toBe('ok')
  east.input.regional_supply_kit = depotSpec.freight_depot.capacity
  advanceTo(w, 774)
  expect(w.planetaryGoal).toEqual({ minutes: 0, last: { eastNorth: minute(2) } })
  w.step()
  expect(w.orders[1].status).toBe('unloading')
  expect(w.orders[1].cargo.regional_supply_kit).toBe(3)
  expect(w.planetaryGoal?.last).toEqual({ eastNorth: minute(2), homeNorth: minute(2) })
  advanceTo(w, 790)
  expect(w.orders[0].status).toBe('unloading')
  expect(w.orders[0].cargo.regional_supply_kit).toBe(4)
  expect(w.planetaryGoal?.last).toEqual({ eastNorth: minute(2), homeNorth: minute(2) })
  east.input = {}
  advanceTo(w, 795)
  expect(east.input.regional_supply_kit).toBe(1)
  expect(w.planetaryGoal?.last).toEqual({ eastNorth: minute(2), homeNorth: minute(2), homeEast: minute(2) })
})

it('rückgeholte Fracht ins Ursprungsdepot belegt kein Regionspaar', () => {
  const w = campaign()
  w.planetaryGoal = { minutes: 0 }
  expect(abortOrder(w, w.orders[0].id)).toBe('ok')
  const src = w.buildings.get(w.routes[0].source)!
  const stock = src.input.regional_supply_kit!
  advanceTo(w, 790)
  expect(src.input.regional_supply_kit).toBe(stock + 4)
  expect(w.planetaryGoal?.last).toEqual({ eastNorth: minute(2), homeNorth: minute(2) })
})

it('schiebt das 20-Minuten-Fenster weiter und verwirft den Beleg der ältesten Minute', () => {
  const expired = justBeforeBoundary()
  expired.planetaryGoal = { minutes: 19, last: { homeEast: minute(1) } }
  expired.step()
  expect(expired.planetaryGoal).toEqual({ minutes: 19 })
  expect(decode(encode(expired, spawn)).world.planetaryGoal).toEqual({ minutes: 19 })

  const recent = justBeforeBoundary()
  recent.planetaryGoal = { minutes: 19, last: { homeEast: minute(2) } }
  recent.step()
  expect(recent.planetaryGoal).toEqual({ minutes: 19, last: { homeEast: minute(2) } })
})

it.each(['food', 'potable_water', 'consumer_goods', 'power'] as const)('setzt bei Ausfall von %s Serie und Belege zurück', (shortage) => {
  const w = justBeforeBoundary()
  w.planetaryGoal = { minutes: 19, last: { homeEast: minute(17), homeNorth: minute(19) } }
  const north = w.settlements[1]
  const hub = w.buildings.get(north.hub!)!
  if (shortage === 'power') north.powered--
  else if (shortage === 'potable_water') hub.fluid = {}
  else delete hub.input[shortage]
  w.step()
  expect(north.last![shortage]).toBeLessThan(100)
  expect(w.planetaryGoal).toBeUndefined()
  w.step()
  expect(w.planetaryGoal).toEqual({ minutes: 0 })
})

it('schließt beim 20. vollen Minutenwechsel nach Laden ab und bleibt nach Hubabriss erreicht', { timeout: 60000 }, () => {
  const w = campaign()
  const fuel = w.buildings.get(3)!
  fuel.input.coal = (fuel.input.coal ?? 0) + 20
  for (const route of w.routes) {
    const depot = w.buildings.get(route.source)!
    depot.input.regional_supply_kit = (depot.input.regional_supply_kit ?? 0) + 4
  }
  advanceTo(w, 6000)
  for (const s of w.settlements) w.buildings.get(s.hub!)!.fluid = { potable_water: 200000 }
  advanceTo(w, 13199)
  expect(w.settlements.map((s) => s.last)).toEqual([supplied, supplied])
  expect(w.planetaryGoal).toMatchObject({ minutes: 19, last: { homeEast: expect.any(Number), eastNorth: minute(22) } })
  const loaded = decode(encode(w, spawn)).world
  expect(loaded.planetaryGoal).toEqual(w.planetaryGoal)
  for (const active of [w, loaded]) {
    active.step()
    expect(active.tick).toBe(campaignTicks + 13200)
    expect(active.settlements.map((s) => s.last)).toEqual([supplied, supplied])
    expect(active.planetaryGoal).toMatchObject({ minutes: 20, completedAt: minute(22), last: { homeEast: expect.any(Number), eastNorth: minute(22) } })
  }
  expect(encode(loaded, spawn)).toBe(encode(w, spawn))
  const completed = JSON.parse(encode(loaded, spawn)).planetaryGoal
  expect(decode(encode(loaded, spawn)).world.planetaryGoal).toEqual(completed)
  const hub = loaded.buildings.get(loaded.settlements[1].hub!)!
  hub.input = {}
  hub.fluid = {}
  expect(loaded.demolish(hub.id, 1)).toBe('ok')
  advanceTo(loaded, 13800)
  expect(loaded.settlements[1].last!.power).toBe(0)
  expect(loaded.settlements[1].short).toBe(1)
  const afterDemolition = encode(loaded, spawn)
  expect(decode(afterDemolition).world.planetaryGoal).toEqual(completed)
  const invalid = JSON.parse(afterDemolition)
  invalid.settlements[1].short = 2
  expect(() => decode(JSON.stringify(invalid))).toThrow('Planetarer Auftrag')
})

it('lädt S22 ohne Gutschrift und weist unplausible Auftragsstände zurück', () => {
  const w = justBeforeBoundary()
  w.step()
  const saved = encode(w, spawn)
  const prior = JSON.parse(saved)
  prior.schemaVersion = 22
  expect(decode(JSON.stringify(prior)).world.planetaryGoal).toBeUndefined()
  expect(() => decode(JSON.stringify({ ...JSON.parse(saved), contentVersion: 21 }))).toThrow('Inhaltsversion')

  for (const state of [null, [], { minutes: 1.5 }, { minutes: 21 }, { minutes: -1 }, { minutes: 19, extra: true },
    { minutes: 19, last: { homeEast: minute(1) } }, { minutes: 19, last: { homeEast: minute(21) } },
    { minutes: 19, last: { homeEast: minute(3.5) } }, { minutes: 19, last: { eastHome: minute(8) } },
    { minutes: 0, last: { homeEast: minute(20) } }, { minutes: 19, completedAt: minute(19) }, { minutes: 20 }]) {
    const raw = JSON.parse(saved)
    raw.planetaryGoal = state
    expect(() => decode(JSON.stringify(raw))).toThrow('Planetarer Auftrag')
  }
  for (const patch of [
    (raw: typeof prior) => { raw.schemaVersion = 22 },
    (raw: typeof prior) => { raw.researched.pop() },
    (raw: typeof prior) => { raw.settlements[0].goal.minutes = 9 },
    (raw: typeof prior) => { raw.settlements[1].full = 18 },
    (raw: typeof prior) => { raw.settlements[0].last.food = 99 },
    (raw: typeof prior) => { raw.settlements[0].last.consumer_goods = null },
    (raw: typeof prior) => { raw.settlements[1].last.potable_water = 99 },
    (raw: typeof prior) => { raw.settlements[1].last.power = 99 },
    (raw: typeof prior) => {
      raw.buildings = raw.buildings.filter((b: { id: number }) => b.id !== raw.settlements[1].hub)
      raw.settlements.pop()
    },
  ]) {
    const raw = JSON.parse(saved)
    raw.planetaryGoal = { minutes: 19, last: { homeEast: minute(2) } }
    patch(raw)
    expect(() => decode(JSON.stringify(raw))).toThrow('Planetarer Auftrag')
  }
})

it('verlangt eine plausible Abschlussminute mit zwei bis dahin gültigen Paarbelegen', () => {
  const w = justBeforeBoundary()
  const completed = { minutes: 20, completedAt: minute(20), last: { homeEast: minute(1), eastNorth: minute(20) } }
  w.planetaryGoal = { minutes: 19, last: completed.last }
  w.step()
  const saved = encode(w, spawn)
  expect(decode(saved).world.planetaryGoal).toEqual(completed)
  for (const patch of [
    { completedAt: 19 }, { completedAt: minute(21) }, { completedAt: minute(19.5) },
    { last: undefined }, { last: {} }, { last: { homeEast: minute(1) } },
    { last: { homeEast: minute(0), eastNorth: minute(20) } },
    { last: { homeEast: minute(1), eastNorth: minute(21) } },
    { last: { homeEast: minute(1.5), eastNorth: minute(20) } },
    { last: { homeEast: minute(1), eastHome: minute(20) } },
  ]) {
    const raw = JSON.parse(saved)
    Object.assign(raw.planetaryGoal, patch)
    expect(() => decode(JSON.stringify(raw))).toThrow('Planetarer Auftrag')
  }
  for (const changed of [{ full: 19 }, { last: { ...supplied, consumer_goods: null } }]) {
    const raw = JSON.parse(saved)
    Object.assign(raw.settlements[1], changed)
    expect(() => decode(JSON.stringify(raw))).toThrow('Planetarer Auftrag')
  }
})

it('prüft Abschlussdatum und aktuelle Versorgungsserien im S23-Spielstand gemeinsam', () => {
  const raw = JSON.parse(planetaryFixture)
  expect(decode(JSON.stringify(raw)).world.planetaryGoal?.minutes).toBe(19)
  raw.planetaryGoal = { minutes: 20, completedAt: 49, last: { homeEast: 37, homeNorth: 37 } }
  expect(() => decode(JSON.stringify(raw))).toThrow('Planetarer Auftrag')

  raw.settlements[0].full = 21
  raw.settlements[1].full = 21
  expect(decode(JSON.stringify(raw)).world.planetaryGoal).toEqual(raw.planetaryGoal)
  raw.settlements[0].last.power = 99
  expect(() => decode(JSON.stringify(raw))).toThrow('Planetarer Auftrag')

  raw.settlements[0].full = 0
  raw.settlements[0].short = 1
  expect(decode(JSON.stringify(raw)).world.planetaryGoal).toEqual(raw.planetaryGoal)
  raw.settlements[1].full = 1
  expect(() => decode(JSON.stringify(raw))).toThrow('Planetarer Auftrag')

  raw.planetaryGoal = { minutes: 20, completedAt: 29, last: { homeEast: 15, homeNorth: 18 } }
  expect(() => decode(JSON.stringify(raw))).toThrow('Planetarer Auftrag')
  raw.planetaryGoal.completedAt = 30
  expect(decode(JSON.stringify(raw)).world.planetaryGoal).toEqual(raw.planetaryGoal)
})

it('verlangt zehn Ostzielminuten vor der ersten gewerteten Auftragsminute', () => {
  const { minute: ticks } = settlementSpec
  const { world: w } = decode(planetaryFixture)
  for (const route of w.routes) {
    route.created -= 22 * ticks
    route.logMinute -= 22
  }
  for (const vehicle of w.vehicles) vehicle.since -= 22 * ticks
  w.planetaryGoal = { minutes: 19, last: { homeEast: 11, homeNorth: 15, eastNorth: 29 } }
  w.tick = 29 * ticks - 100
  expect(() => decode(encode(w, spawn))).toThrow('Planetarer Auftrag')

  w.tick += ticks
  w.planetaryGoal.last!.homeEast = 10
  expect(() => decode(encode(w, spawn))).toThrow('Planetarer Auftrag')
  w.planetaryGoal.last!.homeEast = 11
  const loaded = decode(encode(w, spawn)).world
  expect(loaded.planetaryGoal).toEqual(w.planetaryGoal)
  while (loaded.tick < 30 * ticks) loaded.step()
  const completed = { minutes: 20, completedAt: 30, last: { homeEast: 11, homeNorth: 15, eastNorth: 30 } }
  expect(loaded.planetaryGoal).toEqual(completed)
  expect(decode(encode(loaded, spawn)).world.planetaryGoal).toEqual(completed)
})

it.each([22, 23])('startet den Auftrag aus S%i mit frühem Ostziel erst nach Tick 6000 und begrenzt Stromticks', (schemaVersion) => {
  const w = campaign()
  w.tick = 4900
  w.routes = []
  w.orders = []
  w.vehicles = []
  for (const s of w.settlements) s.powered = 600
  const raw = JSON.parse(encode(w, spawn))
  raw.schemaVersion = schemaVersion
  const loaded = decode(JSON.stringify(raw)).world
  expect(loaded.planetaryGoal).toBeUndefined()
  expect(loaded.settlements.map((s) => s.powered)).toEqual([600, 600])
  loaded.step()
  for (const s of loaded.settlements) expect(s.powered).toBeLessThanOrEqual(101)

  while (loaded.tick < 6000) {
    expect(loaded.planetaryGoal).toBeUndefined()
    loaded.step()
  }
  expect(loaded.planetaryGoal).toBeUndefined()
  loaded.step()
  expect(loaded.planetaryGoal?.minutes).toBe(0)
  expect(decode(encode(loaded, spawn)).world.planetaryGoal).toEqual(loaded.planetaryGoal)
})

it('lehnt einen offenen Auftrag ohne Wertung vor der zehnten Spielminute ab', () => {
  const { world: w } = decode(planetaryFixture)
  w.tick = 5999
  w.routes = []
  w.vehicles = []
  w.planetaryGoal = { minutes: 0 }
  expect(() => decode(encode(w, spawn))).toThrow('Planetarer Auftrag')
})

it('weist bei laufendem Auftrag mehr Stromticks als verstrichene Ticks in der Minute zurück', () => {
  const w = justBeforeBoundary()
  w.tick = campaignTicks + 11900
  w.buildings.get(46)!.input = {}
  for (const s of w.settlements) s.powered = 500
  w.planetaryGoal = { minutes: 19, last: { homeEast: minute(1), eastNorth: minute(19) } }
  const text = encode(w, spawn)
  const loaded = decode(text).world
  advanceTo(loaded, 12000)
  expect(loaded.settlements[1].last!.power).toBe(83)
  expect(loaded.planetaryGoal).toBeUndefined()

  const raw = JSON.parse(text)
  raw.settlements[1].powered = 600
  expect(() => decode(JSON.stringify(raw))).toThrow('Planetarer Auftrag')
  raw.schemaVersion = 22
  delete raw.planetaryGoal
  expect(decode(JSON.stringify(raw)).world.settlements[1].powered).toBe(600)
})
