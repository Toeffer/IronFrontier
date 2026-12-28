import { expect, it } from 'vitest'
import { flowNetwork, type Endpoint, type FluidNetwork } from '../../src/simulation/fluids'
import type { Building } from '../../src/simulation/world'

// D-106: teilt sich eine Kühlstation ein knappes Wassernetz, trinkt sie zuerst; die Reihenfolge des Bauens zählt nicht.
it('D-106: die Kühlstation bekommt knappes Wasser vor Höfen, auch wenn sie zuletzt gebaut wurde', () => {
  const building = (id: number, kind: string, rest: object) => ({ id, kind, x: id, z: 0, rotation: 0, storey: 0, ...rest }) as unknown as Building,
    end = (b: Building, io: 'in' | 'out'): Endpoint => ({ b, port: 0, k: 0, x: b.x, z: 0, dir: 0, io, storey: 0 }),
    pump = building(1, 'water_pump', { fluid: { water: 100 } }),
    farms = [2, 3].map((id) => building(id, 'farm', { recipe: 'grow_biomass', fluid: {} })),
    station = building(4, 'cooling_station', { fluid: { water: 940 } }),
    net: FluidNetwork = { endpoints: [end(pump, 'out'), ...farms.map((f) => end(f, 'in')), end(station, 'in')], tanks: [], medium: null, mixed: false, moved: 0 }
  const given = (b: Building) => flowNetwork(net).filter((c) => c.b === b).reduce((n, c) => n + c.ml, 0)
  // Die Station füllt nur ihren Puffer (1.000 mL), der Rest geht wie bisher der Reihe nach weiter.
  expect([given(station), given(farms[0]), given(farms[1]), given(pump)]).toEqual([60, 40, 0, -100])
  station.fluid = { water: 1000 }
  expect([given(station), given(farms[0])]).toEqual([0, 100])
  station.fluid = {}
  expect([given(station), given(farms[0])]).toEqual([100, 0])
})
