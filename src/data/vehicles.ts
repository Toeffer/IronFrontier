import type { Bag } from './catalog'

// D-49: one truck = 1 chassis, 1 container, 2 PCBs; 100 pieces, 2 cells/s, one battery cell per started 100 path steps (round trip).
export const truck = { capacity: 100, cost: { vehicle_chassis: 1, freight_container: 1, pcb: 2 } as Bag, ticksPerStep: 5, stepsPerBattery: 100 }
