import { limits } from '../data/catalog'

// V0.7 (D-52): stored energy is whole kJ. One MW for one tick (0.1 s) is 100 kJ.
export const KJ_PER_MW_TICK = 100
export const KJ_PER_MWH = 3_600_000
export const biomassMW = 15
export const biomassKJ = 1_200_000
export const coalKJ = limits.power * KJ_PER_MW_TICK * limits.burn
export const wireSpec = { metresPerWire: 8, poleConnections: 4 }
// Charging stores chargeEfficiency % of a MW·tick (90 kJ); discharging takes the full 100 kJ.
export const bankSpec = { capacity: 100 * KJ_PER_MWH, rate: 40, chargeEfficiency: 90 }
// For display only; the simulation never stores a fractional MWh.
export function mwh(kJ: number) {
  return kJ / KJ_PER_MWH
}
// MW that could still be served this tick: unused generator capacity (none once served exceeds it) plus what the banks can still discharge.
export function gridReserve(capacity: number, served: number, charges: number[]) {
  const spare = served <= capacity ? capacity - served : 0
  const discharge = charges.reduce((sum, charge) => sum + Math.min(bankSpec.rate, Math.floor(charge / KJ_PER_MW_TICK)), 0)
  return Math.max(0, spare + discharge)
}
// V0.7 (D-54): a ready reactor adds 200 MW for as long as it burns; coal stays at 40 MW per generator (D-24).
export const reactorMW = 200
// One nuclear_fuel element burns for 3000 ticks (5 min), then one spent_fuel leaves the reactor.
export const fuelBurnTicks = 3000
// A cooled, burning reactor takes 100 mL water per tick from its covering cooling station.
export const coolingPerTick = 100
// A reactor takes a new element only while its output holds fewer spent elements than this.
export const spentOutputLimit = 2
// Capacity of the spent fuel store, in spent elements.
export const spentStoreLimit = 40
