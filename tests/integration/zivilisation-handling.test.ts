import { expect, it } from 'vitest'
import { decode, encode } from '../../src/persistence/schema'
import { depositAt, spawnPose } from '../../src/core/terrain-access'
import { depositMinutes, statusHint, warningStatus } from '../../src/simulation/inspector'
import type { Tech } from '../../src/data/catalog'
import { civilizationRun } from '../fixtures/civilization-run'

// D-101 (G2): Entnehmen und Einlagern in Mengen, Lagerausgang „Alle Waren“ mit Rücksicht auf die nächste Maschine.
function yard() {
  const r = civilizationRun('standard')
  Object.assign(r.w.inventory, { iron_plate: 300, iron_rod: 100, copper_wire: 40 })
  return r
}

it('Entnehmen und Einlagern bewegen genau die gewählte Ware und Menge', () => {
  const r = yard(),
    store = r.build('storage', 45, 45)
  expect(r.w.stow(store, 'iron_plate', 50)).toBe('ok')
  expect(store.input).toEqual({ iron_plate: 50 })
  expect(r.w.stow(store, 'iron_rod', 1000)).toBe('ok')
  const plates = r.w.inventory.iron_plate!
  expect(r.w.withdraw(store, 'iron_plate', 20)).toBe('ok')
  expect(store.input.iron_plate).toBe(30)
  expect(r.w.inventory.iron_plate).toBe(plates + 20)
  expect(r.w.withdraw(store, 'coal', 5)).toBe('missing')
  expect(r.w.withdraw(store)).toBe('ok')
  expect(store.input).toEqual({})
})

it('Entnehmen achtet auf das volle Inventar, Einlagern auf das volle Lager', () => {
  const r = yard(),
    store = r.build('storage', 45, 45)
  store.input = { iron_plate: 290 }
  expect(r.w.stow(store, 'iron_plate', 50)).toBe('ok')
  expect(store.input.iron_plate).toBe(300)
  expect(r.w.stow(store, 'iron_plate', 50)).toBe('storeFull')
  r.w.inventory = { coal: 495 }
  expect(r.w.withdraw(store, 'iron_plate', 50)).toBe('ok')
  expect(r.w.inventory.iron_plate).toBe(5)
  expect(r.w.withdraw(store, 'iron_plate', 50)).toBe('space')
})

it('Lagerausgang „Alle Waren“ gibt der Maschine, was sie braucht, statt an der ersten Ware zu hängen', () => {
  const r = yard(),
    store = r.build('storage', 45, 45, 1),
    maker = r.build('constructor', 46, 45, 1)
  r.w.researched = ['logistics_1']
  r.w.setRecipe(maker, 'make_plate')
  // Eisenerz steht in der Warenliste vor dem Barren und blockierte den Ausgang bisher.
  store.input = { iron_ore: 30, iron_ingot: 30 }
  expect(r.w.setOutlet(store, 'all')).toBe('ok')
  for (let i = 0; i < 200; i++) r.w.step()
  expect(maker.input.iron_ingot).toBe(20)
  expect(store.input).toEqual({ iron_ore: 30, iron_ingot: 10 })
})

it('ein Kohlegenerator mit voller Kohle und vollen Kanistern lädt wieder', () => {
  const r = yard()
  r.w.researched = ['surveying', 'coal_processing', 'power_grid']
  r.w.inventory.concrete = 10
  const g = r.build('coal_generator', 45, 45)
  g.input = { coal: 30, fuel_canister: 30 }
  const pose = { ...spawnPose(r.w.spec), yaw: 0, pitch: 0 }
  expect(decode(encode(r.w, pose)).world.buildings.get(g.id)!.input).toEqual({ coal: 30, fuel_canister: 30 })
})

it('volle Schlacke hält das Stahlwerk nicht an: der Rest geht auf die Halde', () => {
  const r = yard()
  r.w.researched = ['surveying', 'coal_processing', 'steelmaking']
  r.w.inventory.concrete = 10
  const works = r.build('steelworks', 45, 45)
  expect(r.w.setRecipe(works, 'make_steel')).toBe('ok')
  works.output = { slag: 20, steel_ingot: 18 }
  expect(r.w.process(works)!.output).toEqual({ steel_ingot: 2 })
  works.output = { slag: 19 }
  expect(r.w.process(works)!.output).toEqual({ steel_ingot: 2, slag: 1 })
  // Ein laufender Auftrag bei voller Schlacke lädt wieder.
  works.output = { slag: 20 }
  works.job = { consumed: { iron_ingot: 2, coke: 1 }, remaining: 30 }
  const pose = { ...spawnPose(r.w.spec), yaw: 0, pitch: 0 }
  expect(decode(encode(r.w, pose)).world.buildings.get(works.id)!.job!.remaining).toBe(30)
  // Der Stahl selbst hält weiter an, wenn niemand ihn abholt.
  works.output = { slag: 20, steel_ingot: 20 }
  expect(r.w.process(works)!.output.steel_ingot).toBe(2)
})

it('voller Rückstand hält den Kunststoff nicht an: der Rest brennt in der Fackel', () => {
  const r = yard()
  const learn = (t: Tech) => {
    r.w.techs[t].requires.forEach(learn)
    if (!r.w.researched.includes(t)) r.w.researched.push(t)
  }
  learn('polymers')
  Object.assign(r.w.inventory, { steel_beam: 40, frame: 20, electric_motor: 10, cable: 20, concrete: 20 })
  const plant = r.build('polymer_plant', 45, 45)
  expect(r.w.setRecipe(plant, 'make_plastic')).toBe('ok')
  plant.fluid = { light_oil: 20000, residue: 5000 }
  expect(r.w.process(plant)!.fluidOut).toEqual({ residue: 5000 })
  plant.fluid = { light_oil: 20000, residue: 10000 }
  expect(r.w.process(plant)!.fluidOut).toEqual({})
  plant.job = { consumed: {}, remaining: 30, fluid: { light_oil: 20000 } }
  const pose = { ...spawnPose(r.w.spec), yaw: 0, pitch: 0 }
  expect(decode(encode(r.w, pose)).world.buildings.get(plant.id)!.job!.remaining).toBe(30)
})

it('eine Raffinerie läuft weiter, solange eines der beiden Öle abfließt', () => {
  const r = yard(),
    b = { kind: 'refinery', recipe: 'refine_crude', output: {}, fluid: {} } as Parameters<typeof r.w.process>[0]
  expect(r.w.process(b)!.fluidOut).toEqual({ light_oil: 20000, heavy_oil: 10000 })
  b.fluid = { light_oil: 0, heavy_oil: 20000 }
  expect(r.w.process(b)!.fluidOut).toEqual({ light_oil: 20000 })
  b.fluid = { light_oil: 40000, heavy_oil: 0 }
  expect(r.w.process(b)!.fluidOut).toEqual({ heavy_oil: 10000 })
  // Sind beide voll, hält sie an: verbrannt wird nur, was neben einem gebrauchten Produkt anfällt.
  b.fluid = { light_oil: 40000, heavy_oil: 20000 }
  expect(r.w.process(b)!.fluidOut).toEqual({ light_oil: 20000, heavy_oil: 10000 })
})

it('ein Depot voller Ware lässt Platz für die Kanister der LKW', () => {
  const r = yard()
  r.w.researched = ['logistics_1']
  r.w.inventory = { steel_beam: 20, steel_plate: 20, concrete: 40, iron_plate: 40, iron_rod: 40 }
  r.w.researched.push('refining', 'freight_vehicles')
  const goods = r.build('storage', 45, 44),
    fuel = r.build('storage', 46, 44),
    depot = r.build('freight_depot', 45, 45)
  goods.input = { plastic: 300 }
  fuel.input = { fuel_canister: 30 }
  depot.input = { plastic: 1050 }
  r.w.setOutlet(goods, 'plastic')
  for (let i = 0; i < 1200; i++) r.w.step()
  expect(depot.input.plastic).toBe(1100)
  r.w.setOutlet(fuel, 'fuel_canister')
  for (let i = 0; i < 600; i++) r.w.step()
  expect(depot.input).toEqual({ plastic: 1100, fuel_canister: 30 })
})

it('D-104: ein Miner warnt eine Stunde bevor sein Vorkommen leer ist; ein voller Vorrat ist keine Warnung', () => {
  const r = yard()
  r.w.work.stage = 3
  r.w.flags.gathered = r.w.flags.crafted = true
  const
    miner = r.build('miner', 60, 60),
    power = r.build('generator', 62, 58),
    pole = r.build('power_pole', 63, 58)
  r.wire(pole, miner, power)
  power.input = { biomass: 30 }
  r.run(20)
  expect(r.w.status(miner)).toBe('Arbeitet')
  expect(warningStatus(r.w, miner)).toBe('Arbeitet')
  const d = depositAt(r.w.spec, miner.x, miner.z)!,
    rate = 600 / r.w.process(miner)!.ticks,
    left = (minutes: number) => r.w.stock.restore([[d.id, d.stock - d.limit + Math.ceil((minutes * rate * 100) / d.conc)]])
  left(70)
  expect(Math.round(depositMinutes(r.w, miner)!)).toBe(70)
  expect(warningStatus(r.w, miner)).toBe('Arbeitet')
  left(50)
  expect(statusHint(warningStatus(r.w, miner))).toContain('keine Stunde mehr')
  // Ein zweiter Miner auf demselben Vorkommen halbiert die Zeit.
  left(70)
  r.build('miner', 61, 60)
  expect(Math.round(depositMinutes(r.w, miner)!)).toBe(35)
  // Voller Ausgang mit angeschlossenem Lager: die Linie ruht, weil genug da ist.
  left(500)
  r.build('storage', 60, 59, 2)
  miner.rotation = 2
  r.w.revision++
  Object.assign(miner, { output: { iron_ore: 20 }, job: null })
  r.w.at(miner.x, miner.z - 1)!.input = { iron_ore: 300 }
  r.run(1)
  expect(r.w.status(miner)).toBe('Output blockiert')
  expect(statusHint(warningStatus(r.w, miner))).toBe('')
  // Ohne Abnehmer (Band ins Leere, kein Lager) bleibt der volle Ausgang eine Warnung.
  const store = r.w.at(miner.x, miner.z - 1)!
  store.input = {}
  expect(r.w.demolish(store.id, 0)).toBe('ok')
  r.build('belt', 60, 59, 2)
  r.w.at(miner.x, miner.z - 1)!.input = {}
  r.run(1200)
  miner.output = { iron_ore: 20 }
  expect(r.w.status(miner)).toBe('Output blockiert')
  expect(statusHint(warningStatus(r.w, miner))).not.toBe('')
})
