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
export function gridReserve(capacity: number, served: number, charges: number[], rate = bankSpec.rate) {
  const spare = served <= capacity ? capacity - served : 0
  const discharge = charges.reduce((sum, charge) => sum + Math.min(rate, Math.floor(charge / KJ_PER_MW_TICK)), 0)
  return Math.max(0, spare + discharge)
}
// The grid counts whole power units per tick; stored energy is 100 per unit and tick. Legacy units are MW (kJ stored).
// D-76: the industrial profile counts kW, so the same arithmetic stores J (1 kW for 0.1 s is 100 J; 1 kWh is 3.6 MJ).
export type EnergySpec = {
  unit: 'MW' | 'kW'
  biomass: number
  coal: number
  reactor: number
  biomassFuel: number
  coalFuel: number
  // D-100 (Z5): a fuel canister in the coal generator; only the civilization profile burns it.
  canisterFuel: number
  bank: { capacity: number; rate: number; chargeEfficiency: number }
  link: number
}
export const legacyEnergy: EnergySpec = {
  unit: 'MW', biomass: 15, coal: limits.power, reactor: 200,
  biomassFuel: 1_200_000, coalFuel: limits.power * KJ_PER_MW_TICK * limits.burn, canisterFuel: 0,
  bank: { capacity: 100 * KJ_PER_MWH, rate: 40, chargeEfficiency: 90 }, link: 20,
}
// Canister: 25 L of fuel, about 21 kg at 43 MJ/kg and 40 % → 360 MJ.
// Biomass: 10 kg at 15 MJ/kg and 25 % electrical efficiency. Coal: 25 kg at 30 MJ/kg and 35 %.
export const industrialEnergy: EnergySpec = {
  unit: 'kW', biomass: 250, coal: 1000, reactor: 20_000,
  biomassFuel: 37_500_000, coalFuel: 262_500_000, canisterFuel: 360_000_000,
  bank: { capacity: 1000 * KJ_PER_MWH, rate: 500, chargeEfficiency: 90 }, link: 1000,
}
// D-101: with the city rules a coal generator at full output burns 7.5 coal per minute (8 MJ per piece) instead of one in
// four minutes. At 0.23/min per MW no factory ever outgrew coal; now 20 MW take 150 coal per minute, 2.5 miners at the start
// deposit, and nuclear power pays off. A game value, not a material balance; the canister keeps its ratio to coal.
export const cityEnergy: EnergySpec = { ...industrialEnergy, coalFuel: 8_000_000, canisterFuel: 11_000_000 }
// Power with its unit; kW values from 1000 on read as MW.
export function powerText(n: number, spec: EnergySpec) {
  if (spec.unit === 'kW' && Math.abs(n) >= 1000) return (n / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' MW'
  return n.toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' ' + spec.unit
}
// Stored energy with its unit: MWh in the legacy grid, kWh (from 1000 on MWh) in the industrial grid.
export function storedText(stored: number, spec: EnergySpec, fixed = true) {
  const amount = mwh(stored),
    one = { minimumFractionDigits: fixed ? 1 : 0, maximumFractionDigits: 1 }
  if (spec.unit === 'kW' && amount < 1000) return amount.toLocaleString('de-DE', one) + ' kWh'
  return (spec.unit === 'kW' ? amount / 1000 : amount).toLocaleString('de-DE', one) + ' MWh'
}
// "stored / capacity unit", both in the unit of the capacity (legacy MWh, industrial kWh or MWh).
export function storedPair(stored: number, capacity: number, spec: EnergySpec) {
  const scale = spec.unit === 'kW' && mwh(capacity) >= 1000 ? 1000 : 1,
    unit = spec.unit === 'kW' && scale === 1 ? ' kWh' : ' MWh'
  return (mwh(stored) / scale).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' / ' +
    (mwh(capacity) / scale).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + unit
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
