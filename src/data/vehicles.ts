import type { Bag } from './catalog'

// D-49: one truck = 1 chassis, 1 container, 2 PCBs; 100 pieces, 2 cells/s, one battery cell per started 100 path steps (round trip).
export const truck = {
  capacity: 100,
  payload: { kg: 7200, litres: 18000 },
  cost: { vehicle_chassis: 1, freight_container: 1, pcb: 2 } as Bag,
  ticksPerStep: 5,
  stepsPerBattery: 100,
}

// D-48/D-50: stock and loading ports per depot kind.
// 0.9.9-A (D-74): the freight terminal has three bays.
export const depotSpec = {
  freight_depot: { capacity: 1200, ports: 1 },
  freight_terminal: { capacity: 3600, ports: 3 },
  rail_station: { capacity: 2400, ports: 2 },
} as const
export type DepotKind = keyof typeof depotSpec
export function isDepot(kind: string): kind is DepotKind {
  return Object.hasOwn(depotSpec, kind)
}

// D-50: locomotive + 1–4 wagons of 400; 3 ticks per track step; one battery cell per wagon and started 200 steps.
export const train = {
  wagonCapacity: 400,
  wagonPayload: { kg: 28000, litres: 62000 },
  maxWagons: 4,
  ticksPerStep: 3,
  stepsPerBattery: 200,
  locomotive: { locomotive: 1 } as Bag,
  wagon: { vehicle_chassis: 1, freight_container: 4 } as Bag,
}
