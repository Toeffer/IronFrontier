import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import { items, type Bag, type Item, type Kind, type Tech } from '../../src/data/catalog'
import { cargoLoad, materialSpecs } from '../../src/data/materials'
import { techs } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import {
  addRoute, addVehicle, cargoFits, dispatch, emergencyDeparture, stepFreight, vehicleCost, vehiclePayload, vehicleWait,
} from '../../src/simulation/freight'
import { SessionWorld } from '../../src/simulation/objectives'
import { anchor } from '../../src/simulation/roads'
import type { Building } from '../../src/simulation/world'

function line(stock: Bag, item: Item | null, wagons = 0, foundations = true) {
  const w = new SessionWorld(foundations)
  function put(kind: Kind, x: number, z: number, input: Bag = {}) {
    const b: Building = {
      id: w.nextId++, kind, x, z, rotation: 0, left: false, recipe: null, input, output: {}, job: null, slots: [], cursor: 0,
    }
    w.index(b)
    return b
  }
  const type = wagons ? 'rail_station' : 'freight_depot'
  const src = put(type, 20, 20, { battery_cell: 20, ...stock })
  const dst = put(type, 29, 20)
  for (const depot of [src, dst]) {
    depot.item = null
    depot.reserve = 0
    depot.outlet = null
  }
  const start = anchor(src), end = anchor(dst)
  for (let x = start.x; x <= end.x; x++) put(wagons ? 'rail_track' : 'road', x, start.z)
  Object.assign(w.inventory, vehicleCost(wagons))
  expect(addRoute(w, src.id, dst.id, item, null)).toBe('ok')
  expect(addVehicle(w, w.routes[0].id, wagons)).toBe('ok')
  return { w, src, dst, v: w.vehicles[0], route: w.routes[0] }
}

it('definiert positive kg und Liter für jedes Gebinde und summiert beide Auftragsanteile', () => {
  expect(Object.keys(materialSpecs)).toEqual(items)
  for (const spec of Object.values(materialSpecs)) {
    expect(Number.isInteger(spec.kg) && spec.kg > 0).toBe(true)
    expect(Number.isInteger(spec.litres) && spec.litres > 0).toBe(true)
  }
  expect(cargoLoad({ biomass: 1, iron_ore: 3 }, { biomass: 2 })).toEqual({ kg: 1215, litres: 2694 })
  expect(cargoFits({ biomass: 10 }, 0, { biomass: 12 })).toBe(false)
  expect(cargoFits({ steel_beam: 48 }, 0)).toBe(false)
  expect(cargoFits({ screw: 101 }, 0)).toBe(false)
})

it('lässt einen masselimitierenden LKW mit exakt verfügbarer Vollladung abfahren', () => {
  const { w, src, dst, v } = line({ iron_ore: 68 }, 'iron_ore')
  expect(vehicleWait(w, v)).toBeNull()
  stepFreight(w)
  expect(w.orders[0].reservation).toEqual({ iron_ore: 68 })
  expect(cargoFits(w.orders[0].reservation, v.wagons)).toBe(true)
  expect(src.input.battery_cell).toBe(19)
  expect(src.input.iron_ore).toBe(68)
  for (w.tick = 1; w.tick < 800; w.tick++) stepFreight(w)
  expect(dst.input).toEqual({ iron_ore: 68 })
  expect(src.input.iron_ore).toBeUndefined()
  expect(w.orders).toHaveLength(0)
})

it('füllt freien Platz mit weiteren Waren bis zur Volumengrenze', () => {
  const { w, v } = line({ biomass: 60, food: 50 }, null)
  expect(vehicleWait(w, v)).toBeNull()
  stepFreight(w)
  const load = w.orders[0].reservation
  expect(load).toEqual({ biomass: 21, food: 3 })
  expect(cargoLoad(load)).toEqual({ kg: 6375, litres: 17964 })
  expect(cargoFits(load, v.wagons)).toBe(true)
  expect(cargoFits({ ...load, food: 4 }, v.wagons)).toBe(false)
})

it('wendet bei gebundener Disposition die Waggonlimits an und bucht nur verfügbare Mengen', () => {
  const { w, route, src, v } = line({ biomass: 180 }, 'biomass', 2)
  w.freightAllowance = () => 180
  route.stockGoal = 180
  src.reserve = 10
  w.tick = 599
  expect(vehicleWait(w, v)).toBe('Regionalauftrag zur nächsten Minute')
  w.tick++
  expect(vehicleWait(w, v)).toBeNull()
  stepFreight(w)
  expect(vehiclePayload(v.wagons)).toEqual({ kg: 56000, litres: 124000 })
  const o = w.orders[0]
  expect(o.reservation).toEqual({ biomass: 145 })
  expect(src.input.battery_cell).toBe(18)
  w.tick += 5
  stepFreight(w)
  expect(cargoLoad(o.cargo, o.reservation)).toEqual({ kg: 43500, litres: 123250 })
})

it('lässt Notversorgung mit kleiner Dispositionsmenge und normaler Wartezeitregel weiter fahren', () => {
  const { w, v, route } = line({ steel_beam: 100 }, 'steel_beam')
  w.freightAllowance = () => 3
  w.tick = 5
  expect(vehicleWait(w, v)).toBe('Prüft Siedlungsbedarf zur nächsten Minute')
  expect(emergencyDeparture(w, route)).toBe('Notversorgung beauftragt')
  expect(w.orders[0].urgent).toBe(true)
  expect(w.orders[0].reservation).toEqual({ steel_beam: 3 })

  const timed = line({ iron_ore: 5 }, 'iron_ore')
  timed.route.wait = 10
  timed.w.tick = 9
  expect(vehicleWait(timed.w, timed.v)).toBe('Wartet auf Ladung 5/100')
  timed.w.tick++
  stepFreight(timed.w)
  expect(timed.w.orders[0].reservation).toEqual({ iron_ore: 5 })
})

it('lehnt Überladung im direkten Auftrag atomar ab und hält Altspielregeln ein', () => {
  const cargo = { steel_beam: 100 }
  const modern = line(cargo, 'steel_beam')
  expect(dispatch(modern.w, modern.src.id, modern.dst.id, cargo, 100)).toBe('freight')
  expect(modern.w.orders).toHaveLength(0)
  expect(modern.w.nextOrderId).toBe(1)
  expect(modern.src.input.steel_beam).toBe(100)
  const old = line(cargo, 'steel_beam', 0, false)
  stepFreight(old.w)
  expect(old.w.orders[0].reservation).toEqual(cargo)
})

it('lädt einen teilbeladenen Auftrag und erkennt Überlast aus beiden Auftragsanteilen', () => {
  const { w, dst } = line({ iron_ore: 80 }, 'iron_ore')
  function unlock(tech: Tech) {
    if (w.researched.includes(tech)) return
    for (const required of techs[tech].requires) unlock(required)
    w.researched.push(tech)
  }
  unlock('freight_vehicles')
  stepFreight(w)
  w.tick = 5
  stepFreight(w)
  expect(w.orders[0]).toMatchObject({ cargo: { iron_ore: 1 }, reservation: { iron_ore: 67 } })

  const save = encode(w, spawn)
  const loaded = decode(save).world
  expect(loaded.orders).toEqual(w.orders)
  const altered = JSON.parse(save)
  altered.freight.orders[0].reservation.iron_ore = 68
  expect(() => decode(JSON.stringify(altered))).toThrow('Nutzlast')

  for (const sim of [w, loaded]) {
    for (sim.tick++; sim.tick < 800; sim.tick++) stepFreight(sim)
  }
  expect(loaded.buildings.get(dst.id)?.input).toEqual({ iron_ore: 68 })
  expect(JSON.parse(encode(loaded, spawn))).toEqual(JSON.parse(encode(w, spawn)))
})
