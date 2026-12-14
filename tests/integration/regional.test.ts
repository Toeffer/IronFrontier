import { readFileSync, writeFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import { add, limits, recipes } from '../../src/data/catalog'
import { truck } from '../../src/data/vehicles'
import { decode, encode } from '../../src/persistence/schema'
import { abortOrder, addRoute, addVehicle, removeRoute, removeVehicle, setRoute } from '../../src/simulation/freight'
import { regionalAllowance, regionalPlan, regionalProduction, setRegionalOrder } from '../../src/simulation/regional'
import { assignSettlementRoute } from '../../src/simulation/settlement'

const file = new URL('../fixtures/saves/v21-200-regional-terminal.json', import.meta.url)
function factory() {
  const { world: w } = decode(readFileSync(new URL('../fixtures/saves/v18-175-settlement-dispatch.json', import.meta.url), 'utf8'))
  w.researched.push('regional_mapping', 'interregional_exchange')
  w.inventory = { infrastructure_module: 1 }
  const r = w.routes[0]
  return { w, r, src: w.buildings.get(r.source)!, dst: w.buildings.get(r.destination)! }
}

function inTransit() {
  const { w, r, dst } = factory()
  dst.outlet = null
  expect(setRegionalOrder(w, r.id, 12)).toBe('ok')
  for (let i = 0; i < 670; i++) w.step()
  expect(w.orders[0].status).toBe('transit')
  return encode(w, spawn) + '\n'
}

it.skipIf(!process.env.IRON_FRONTIER_REGIONAL_FIXTURE)('erzeugt die unveränderliche S21-Fixture', () => {
  writeFileSync(file, inTransit(), { flag: 'wx' })
})

it('S21 erhält Zielbestand, Fahrt und Ladung. Nach Ankunft wird nur der Verbrauch nachgeliefert', () => {
  const text = readFileSync(file, 'utf8')
  const { world: w, pose } = decode(text)
  const upgraded = { ...JSON.parse(text), schemaVersion: 23, contentVersion: 22 }
  expect(JSON.parse(encode(w, pose))).toEqual(upgraded)
  expect(JSON.parse(inTransit())).toEqual(upgraded)
  const [r] = w.routes
  const dst = w.buildings.get(r.destination)!
  expect(regionalPlan(w)[0]).toMatchObject({ from: 'home', to: 'east', goal: 12, shortage: 0, stock: { inbound: 12 }, payload: 100 })
  expect(w.orders[0].travel).toBe(regionalPlan(w)[0].travel! * 10)
  const other = decode(inTransit()).world
  while (w.tick < 1200) { w.step(); other.step() }
  expect(encode(w, pose)).toBe(encode(other, pose))
  expect(dst.input.food).toBe(12)
  expect(w.orders).toHaveLength(0)
  expect(regionalPlan(w)[0].quota.delivered).toBe(12)
  add(dst.input, { food: 3 }, -1)
  while (w.tick < 1800) w.step()
  expect(w.orders[0].reservation.food).toBe(3)
})

it('doppelte Fahrzeuge beachten freie Plätze, Reserven, Rückfahrt und gesperrte Strecken', () => {
  const { w, src, dst, r } = factory()
  expect(setRegionalOrder(w, r.id, 180)).toBe('ok')
  add(w.inventory, truck.cost)
  expect(addVehicle(w, r.id)).toBe('ok')
  src.input.food = 190
  src.reserve = 2
  dst.input.coal = 1080
  expect(setRoute(w, r.id, { locked: true }, true)).toBe('ok')
  for (let i = 0; i < 600; i++) w.step()
  expect(w.orders).toHaveLength(0)
  expect(regionalPlan(w)[0].issue).toBe('Strecke gesperrt')
  expect(setRoute(w, r.id, { locked: false }, true)).toBe('ok')
  for (let i = 0; i < 600; i++) w.step()
  expect(w.orders.map((o) => o.reservation.food)).toEqual([100, 20])
  expect(regionalAllowance(w, r)).toBe(0)
  expect(regionalPlan(w)[0].issue).toBe('Zieldepot voll')
  for (let i = 0; i < 500; i++) w.step()
  expect(w.orders[0].status).toBe('transit')
  expect(abortOrder(w, w.orders[0].id)).toBe('ok')
  expect(regionalAllowance(w, r)).toBe(100)
  expect(regionalPlan(w)[0].source).toBe(68)
})

it('ein Terminal kostet einmalig ein Modul und konkurriert weder mit einem zweiten Terminal noch mit einem Hub', () => {
  const { w, r, dst, src } = factory()
  expect(recipes.make_infrastructure_module).toMatchObject({ machine: 'assembler', unlock: 'interregional_exchange', ticks: 300 })
  expect(assignSettlementRoute(w, w.settlements[0], 'food', r.id)).toBe(true)
  expect(setRegionalOrder(w, r.id, 50)).toBe('terminal')
  expect(assignSettlementRoute(w, w.settlements[0], 'food', null)).toBe(true)
  for (const n of [0, -1, 0.5, 1201, NaN]) expect(setRegionalOrder(w, r.id, n)).toBe('terminal')
  expect(setRegionalOrder(w, r.id, 15)).toBe('ok')
  expect(w.inventory).toEqual({})
  expect(setRegionalOrder(w, r.id, 20)).toBe('ok')
  expect(assignSettlementRoute(w, w.settlements[0], 'food', r.id)).toBe(false)
  expect(addRoute(w, src.id, dst.id, 'food', null)).toBe('ok')
  expect(setRegionalOrder(w, w.routes[1].id, 15)).toBe('terminal')
  expect(setRoute(w, r.id, { item: 'coal' }, true)).toBe('installed')
  expect(removeVehicle(w, w.vehicles[0].id)).toBe('ok')
  expect(removeRoute(w, r.id)).toBe('installed')
  w.inventory = { coal: limits.player }
  expect(setRegionalOrder(w, r.id, null)).toBe('space')
  expect(r.stockGoal).toBe(20)
  w.inventory = {}
  expect(setRegionalOrder(w, r.id, null)).toBe('ok')
  expect(setRegionalOrder(w, r.id, null)).toBe('missing')
  expect(w.inventory).toEqual({ infrastructure_module: 1 })
})

it('S21 lehnt manipulierte Terminals ab und ergänzt in S20 keines', () => {
  const { w, r } = factory()
  const old = JSON.parse(encode(w, spawn))
  old.schemaVersion = 20
  old.contentVersion = 19
  expect(decode(JSON.stringify(old)).world.routes[0].stockGoal).toBeUndefined()
  expect(setRegionalOrder(w, r.id, 15)).toBe('ok')
  for (const patch of [{ stockGoal: 1201 }, { stockGoal: 1.1 }, { item: null }]) {
    const raw = JSON.parse(encode(w, spawn))
    Object.assign(raw.freight.routes[0], patch)
    expect(() => decode(JSON.stringify(raw))).toThrow('Regionalterminal')
  }
  w.researched.pop()
  expect(() => decode(encode(w, spawn))).toThrow('Regionalterminal')
})

it('der Produktionsplan zeigt im Norden den fehlenden Kupferabbau und verändert keine Waren', () => {
  const { w } = factory()
  const before = encode(w, spawn)
  const production = regionalProduction(w, 'north', 'infrastructure_module', 4)
  expect(production.machines[0]).toMatchObject({ required: 2, installed: 0 })
  const copper = production.inputs.find((row) => row.name === 'copper_ore')!
  expect(copper.regions).toContain('home')
  expect(copper.regions).not.toContain('north')
  expect(encode(w, spawn)).toBe(before)
})
