// V0.7 (D-52): stored energy is whole kJ. One MW for one tick (0.1 s) is 100 kJ.
export const KJ_PER_MW_TICK = 100
export const KJ_PER_MWH = 3_600_000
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
