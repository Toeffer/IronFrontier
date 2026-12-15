import { expect, it } from 'vitest'
import { catalog, limits, type Kind } from '../../src/data/catalog'
import { biomassKJ, coalKJ } from '../../src/simulation/energy'
import { Factory } from '../../src/simulation/production'
import { slotCount, type Building } from '../../src/simulation/world'

function addBuilding(w: Factory, kind: Kind, x: number, z: number, extra: Partial<Building> = {}) {
  const b: Building = {
    id: w.nextId++, kind, x, z, rotation: 0, left: false,
    recipe: null, input: {}, output: {}, job: null, slots: Array<null>(slotCount(kind)).fill(null), cursor: 0, ...extra,
  }
  w.index(b)
  return b
}

function attach(w: Factory, pole: Building, ...members: Building[]) {
  for (const b of members) expect(w.connect(pole.id, b.id, 0)).toBe('ok')
}

it('berechnet Leitungskosten nach Länge und erstattet sie vollständig beim Trennen und Abriss', () => {
  const w = new Factory(true)
  expect(w.inventory).toEqual({})
  const pole = addBuilding(w, 'power_pole', 50, 40),
    near = addBuilding(w, 'generator', 52, 40),
    far = addBuilding(w, 'smelter', 58, 40),
    tooFar = addBuilding(w, 'smelter', 59, 40),
    lab = addBuilding(w, 'research_lab', 50, 41),
    bank = addBuilding(w, 'storage_bank', 50, 43),
    fifth = addBuilding(w, 'power_pole', 50, 39)
  expect(w.wireCost(pole.id, near.id)).toBe(1)
  expect(w.wireCost(far.id, pole.id)).toBe(4)
  expect(w.wireCost(bank.id, pole.id)).toBe(2)
  expect(w.linkable(pole.id, tooFar.id)).toBe('reach')
  w.inventory.copper_wire = 3
  expect(w.connect(pole.id, far.id, 0)).toBe('cost')
  expect(w.lines).toHaveLength(0)
  w.inventory.copper_wire = 8
  attach(w, pole, near, far, lab, bank)
  expect(w.inventory.copper_wire ?? 0).toBe(0)
  expect(w.linkable(pole.id, fifth.id)).toBe('wired')
  expect(w.linkable(fifth.id, near.id)).toBe('wired')
  w.inventory.iron_rod = limits.player - 3
  expect(w.disconnect(pole.id, far.id, 0)).toBe('space')
  expect(w.lines).toHaveLength(4)
  w.inventory.iron_rod--
  expect(w.disconnect(far.id, pole.id, 0)).toBe('ok')
  expect(w.inventory.copper_wire).toBe(4)
  w.inventory = {}
  expect(w.demolitionQuote(pole.id, 0)).toMatchObject({ result: 'ok', refund: { iron_rod: 2, copper_wire: 6 } })
  expect(w.demolish(pole.id, 0)).toBe('ok')
  expect(w.lines).toHaveLength(0)
  expect(w.inventory).toEqual({ iron_rod: 2, copper_wire: 6 })
})

it('erhält bei Großanlagen das Betonfundament beim Rückbau und bewahrt alte Baukosten', () => {
  const w = new Factory(true), old = new Factory()
  const b = addBuilding(w, 'farm', 50, 40)
  expect(old.buildCost('farm')).toEqual(catalog.farm.cost)
  expect(w.buildCost('farm')).toEqual({ ...catalog.farm.cost, concrete: catalog.farm.cost.concrete! + 9 })
  expect(w.demolish(b.id, 0)).toBe('ok')
  expect(w.inventory).toEqual(w.buildCost('farm'))
})

it('benötigt explizite Leitungen und verbraucht Brennstoff nur bei gebuchter Last', () => {
  const w = new Factory(true), pole = addBuilding(w, 'power_pole', 50, 40),
    g = addBuilding(w, 'generator', 49, 40), load = addBuilding(w, 'research_lab', 50, 41)
  w.inventory = { copper_wire: 10, biomass: 1 }
  expect(w.refuel(g)).toBe('ok')
  expect(w.status(g)).toBe('Ohne Leitung')
  expect(w.powered(load)).toBe(false)
  attach(w, pole, g)
  w.step()
  expect(w.areaPole.size).toBe(0)
  expect(w.powered(load)).toBe(false)
  expect(g.input.biomass).toBe(1)
  attach(w, pole, load)
  expect(w.grid(load)).toMatchObject({ capacity: 15, served: 4 })
  expect(w.status(g)).toBe('Liefert Strom')
  expect(g.input.biomass).toBe(1)
  expect(g.burn ?? 0).toBe(0)
  w.step()
  expect(g.burn).toBe(biomassKJ - 400)
  expect(w.disconnect(pole.id, load.id, 0)).toBe('ok')
  w.step()
  expect(w.powered(load)).toBe(false)
  expect(g.burn).toBe(biomassKJ - 400)
})

it('verteilt Energie aus mehreren Teilresten und startet über manuelles Nachtanken neu', () => {
  const w = new Factory(true), pole = addBuilding(w, 'power_pole', 50, 40),
    g = addBuilding(w, 'generator', 49, 40, { burn: 175 }),
    h = addBuilding(w, 'generator', 51, 40, { burn: 225 }),
    standby = addBuilding(w, 'generator', 50, 39), load = addBuilding(w, 'research_lab', 50, 41)
  w.inventory = { copper_wire: 10 }
  attach(w, pole, g, h, standby, load)
  expect(w.grid(load)).toMatchObject({ capacity: 4, served: 4 })
  w.step()
  expect(w.powered(load)).toBe(true)
  expect([g.burn, h.burn]).toEqual([0, 0])
  w.step()
  expect(w.powered(load)).toBe(false)
  expect(w.status(g)).toBe('Kein Brennstoff')
  expect(w.refuel(g)).toBe('fuel')
  w.inventory.biomass = 1
  standby.input.biomass = 1
  expect(w.refuel(g)).toBe('ok')
  expect(w.powered(load)).toBe(true)
  w.step()
  expect(g.burn).toBe(biomassKJ - 400)
  expect(standby.input.biomass).toBe(1)
})

it('bucht Batterieladung, Teillast durch Kohle und Batterieentladung verlustgerecht', () => {
  const w = new Factory(true), pole = addBuilding(w, 'power_pole', 50, 40),
    g = addBuilding(w, 'coal_generator', 49, 40, { burn: 100, input: { coal: 1 } }),
    bank = addBuilding(w, 'storage_bank', 50, 41, { charge: 0 }),
    load = addBuilding(w, 'research_lab', 46, 40, { off: true })
  w.inventory = { copper_wire: 10 }
  attach(w, pole, g, bank, load)
  expect(w.grid(bank)).toMatchObject({ charged: 40, stored: 0 })
  w.step()
  expect(g.burn).toBe(coalKJ - 3_900)
  expect(bank.charge).toBe(3_600)
  g.burn = 100
  expect(w.setOff(load, false)).toBe('ok')
  bank.charge = 180_000
  w.step()
  expect(w.grid(bank)).toMatchObject({ served: 4, charged: 0, discharged: 3 })
  expect(bank.charge).toBe(179_700)
  expect(g.burn).toBe(0)
})

it('berechnet am Exportnetz nur die übertragene Energie und am Empfänger nur den eigenen Anteil', () => {
  const w = new Factory(true), local = addBuilding(w, 'power_pole', 63, 40), remote = addBuilding(w, 'power_pole', 64, 40),
    g = addBuilding(w, 'generator', 62, 40, { input: { biomass: 1 } }),
    h = addBuilding(w, 'generator', 65, 40, { burn: 100 }),
    load = addBuilding(w, 'research_lab', 66, 40)
  w.inventory = { copper_wire: 10 }
  attach(w, local, g)
  attach(w, remote, h, load)
  w.gridLinks.push({ a: local.id, b: remote.id, enabled: true })
  expect(w.grid(load)).toMatchObject({ transfer: 3, served: 4 })
  expect(g.input.biomass).toBe(1)
  w.step()
  expect(w.linkFlow.get(local.id)).toBe(3)
  expect(g.burn).toBe(biomassKJ - 300)
  expect(h.burn).toBe(0)
})

it('treibt einen Bandabschnitt über den Farmanschluss an und hält den Inhalt bei Kabeltrennung zurück', () => {
  const w = new Factory(true), pole = addBuilding(w, 'power_pole', 46, 41),
    farm = addBuilding(w, 'farm', 47, 40, { output: { biomass: 1 } }),
    a = addBuilding(w, 'belt', 48, 43), b = addBuilding(w, 'belt', 48, 44),
    parallel = addBuilding(w, 'belt', 49, 43, { slots: ['biomass', null] }),
    g = addBuilding(w, 'generator', 48, 45, { input: { biomass: 1 } })
  w.inventory = { copper_wire: 10 }
  attach(w, pole, farm, g)
  expect(w.beltDriven(a)).toBe(true)
  expect(w.beltDriven(b)).toBe(true)
  expect(w.beltDriven(parallel)).toBe(false)
  for (let i = 0; i < 10; i++) w.step()
  expect(a.slots).toEqual([null, 'biomass'])
  expect(w.disconnect(pole.id, farm.id, 0)).toBe('ok')
  expect(w.beltDriven(a)).toBe(false)
  for (let i = 0; i < 30; i++) w.step()
  expect(a.slots).toEqual([null, 'biomass'])
  expect(g.input.biomass ?? 0).toBe(0)
  attach(w, pole, farm)
  for (let i = 0; i < 15; i++) w.step()
  expect(g.input.biomass).toBe(1)
  expect(a.slots).toEqual([null, null])
  expect(b.slots).toEqual([null, null])
  expect(parallel.slots).toEqual(['biomass', null])
})

it.each([['generator', 'biomass'], ['coal_generator', 'coal']] as const)(
  'treibt den Brennstoffzulauf am %s über dessen versorgtes Netz an', (kind, fuel) => {
    const w = new Factory(true), pole = addBuilding(w, 'power_pole', 39, 43),
      storage = addBuilding(w, 'storage', 40, 40, { input: { [fuel]: 1 }, outlet: fuel }),
      belt = addBuilding(w, 'belt', 40, 41),
      g = addBuilding(w, kind, 40, 42),
      load = addBuilding(w, 'research_lab', 39, 44)
    w.inventory = { copper_wire: 10, [fuel]: 1 }
    attach(w, pole, g, load)
    for (let i = 0; i < 15; i++) w.step()
    expect(w.beltDriven(belt)).toBe(false)
    expect(storage.input[fuel]).toBe(1)
    expect(g.input[fuel]).toBeUndefined()

    expect(w.refuel(g)).toBe('ok')
    expect(w.beltDriven(belt)).toBe(true)
    for (let i = 0; i < 15; i++) w.step()
    expect(storage.input[fuel]).toBeUndefined()
    expect(g.input[fuel]).toBe(1)
    expect(g.burn).toBe((fuel === 'biomass' ? biomassKJ : coalKJ) - 15 * 400)
  },
)

it('befördert Brennelemente durch den Reaktoranschluss ins Abklinglager', () => {
  const w = new Factory(true), pole = addBuilding(w, 'power_pole', 39, 41),
    cooling = addBuilding(w, 'cooling_station', 37, 41, { fluid: {} }),
    starter = addBuilding(w, 'coal_generator', 39, 40, { input: { coal: 1 } }),
    reactor = addBuilding(w, 'reactor', 40, 40, { input: { nuclear_fuel: 1 }, output: { spent_fuel: 2 } }),
    belt = addBuilding(w, 'belt', 41, 43),
    store = addBuilding(w, 'spent_fuel_store', 41, 44)
  w.inventory = { copper_wire: 10 }
  addBuilding(w, 'tank', 37, 40, { fluid: { water: 5_000 } })
  attach(w, pole, cooling, starter, reactor)
  expect(w.beltDriven(belt)).toBe(true)
  for (let i = 0; i < 18; i++) w.step()
  expect(store.input.spent_fuel).toBe(1)
  expect(reactor.output.spent_fuel ?? 0).toBe(0)
  expect(w.coolingOf(reactor)).toBe(cooling)
  expect(reactor.burn).toBeGreaterThan(0)
})
