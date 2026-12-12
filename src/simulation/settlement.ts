import { add, total, type Bag, type Item } from '../data/catalog'
import { addFluid, type FluidBag } from '../data/fluids'
import { regionOf } from '../data/regions'
import type { SessionWorld } from './objectives'

// V0.8 (D-58): starting values, balanced later. Demand is per 100 inhabitants per minute (600 ticks).
export const settlementSpec = {
  start: 20,
  floor: 10,
  hubHousing: 20,
  moduleHousing: 50,
  minute: 600,
  grow: 5,
  decline: 2,
  fullStreak: 5,
  shortStreak: 5,
  attractiveStart: 100,
  attractiveLoss: 10,
  attractiveGain: 5,
  demand: { food: 10, potable_water: 20000, consumer_goods: 4 },
  stock: { item: 400, potable_water: 200000 },
}

export type Need = keyof typeof settlementSpec.demand
export type Quota = { food: number; potable_water: number; consumer_goods: number | null; power: number }
export type Settlement = {
  hub: number | null
  population: number
  attractiveness: number
  full: number
  short: number
  acc: Record<Need, number>
  powered: number
  last: Quota | null
}

export function newSettlement(hub: number): Settlement {
  return {
    hub,
    population: settlementSpec.start,
    attractiveness: settlementSpec.attractiveStart,
    full: 0,
    short: 0,
    acc: { food: 0, potable_water: 0, consumer_goods: 0 },
    powered: 0,
    last: null,
  }
}

const ostregion = (x: number) => regionOf(x) === 'east'

// Housing places: 20 while a hub exists, plus 50 per housing module in the Ostregion. Derived, not saved.
export function settlementHousing(w: SessionWorld) {
  if (!w.settlement) return 0
  let modules = 0
  for (const b of w.buildings.values()) if (b.kind === 'housing_module' && ostregion(b.x)) modules++
  return (w.settlement.hub === null ? 0 : settlementSpec.hubHousing) + settlementSpec.moduleHousing * modules
}

// Units needed in the next minute per class, without moving the accumulators. Consumer goods only after civic_industry.
export function settlementDemand(w: SessionWorld) {
  const s = w.settlement
  const need = (c: Need) => Math.floor((((s?.population ?? 0) * settlementSpec.demand[c]) + (s?.acc[c] ?? 0)) / 100)
  return {
    food: need('food'),
    potable_water: need('potable_water'),
    consumer_goods: w.researched.includes('civic_industry') ? need('consumer_goods') : null,
  }
}

// The quotas of the last full minute, or null before the first one.
export function settlementQuota(w: SessionWorld): Quota | null {
  return w.settlement?.last ?? null
}

// The hub has power and so does every housing module in the Ostregion (D-56: off or blocked means unpowered).
function poweredNow(w: SessionWorld, hub: number) {
  const building = w.buildings.get(hub)
  // Off (D-56) or blocked counts as unpowered: powered() only answers whether the network serves the building.
  if (!building || !w.powered(building) || w.blocked(building)) return false
  for (const b of w.buildings.values())
    if (b.kind === 'housing_module' && ostregion(b.x) && (!w.powered(b) || w.blocked(b))) return false
  return true
}

// Called after every tick of the factory. Power is counted per tick; the demand model runs once per minute.
export function advanceSettlement(w: SessionWorld) {
  const s = w.settlement
  if (!s) return
  if (s.hub !== null && poweredNow(w, s.hub)) s.powered++
  if (w.tick % settlementSpec.minute === 0) settleMinute(w, s)
}

function settleMinute(w: SessionWorld, s: Settlement) {
  const hub = s.hub === null ? undefined : w.buildings.get(s.hub)
  const consumed: Bag = {}
  const fluidIn: FluidBag = {}
  const quota: Quota = { food: 0, potable_water: 0, consumer_goods: null, power: 0 }
  for (const c of Object.keys(settlementSpec.demand) as Need[]) {
    if (c === 'consumer_goods' && !w.researched.includes('civic_industry')) continue
    const sum = s.population * settlementSpec.demand[c] + s.acc[c]
    const need = Math.floor(sum / 100)
    s.acc[c] = sum % 100
    // Bookings are real: the units leave the hub stock. No hub means nothing is booked.
    const stock = !hub ? 0 : c === 'potable_water' ? (hub.fluid?.potable_water ?? 0) : (hub.input[c as Item] ?? 0)
    const booked = Math.min(need, stock)
    if (hub && booked && c === 'potable_water') addFluid(hub.fluid!, { potable_water: booked }, -1)
    else if (hub && booked) add(hub.input, { [c]: booked }, -1)
    if (c === 'potable_water') fluidIn.potable_water = booked
    else consumed[c as Item] = booked
    quota[c] = need ? Math.floor((booked * 100) / need) : 100
  }
  if (hub && (total(consumed) || fluidIn.potable_water))
    w.ledger.push({ tick: w.tick, id: hub.id, kind: 'supply_hub', recipe: null, consumed, output: {}, fluidIn })
  quota.power = Math.floor((s.powered * 100) / settlementSpec.minute)
  s.powered = 0
  s.last = quota

  const levels = [quota.food, quota.potable_water, quota.power, quota.consumer_goods ?? 100]
  const full = levels.every((q) => q === 100)
  const short = levels.some((q) => q < 100)
  s.full = full ? s.full + 1 : 0
  s.short = short ? s.short + 1 : 0
  const housing = settlementHousing(w)
  if (full) {
    s.attractiveness = Math.min(100, s.attractiveness + settlementSpec.attractiveGain)
    if (s.full >= settlementSpec.fullStreak && s.population < housing)
      s.population += Math.min(settlementSpec.grow, housing - s.population)
  }
  // One decline of 2 per minute at most, whether the shortage or the lost housing causes it.
  if (s.short >= settlementSpec.shortStreak) {
    s.attractiveness = Math.max(0, s.attractiveness - settlementSpec.attractiveLoss)
    s.population = Math.max(settlementSpec.floor, s.population - settlementSpec.decline)
  } else if (s.population > housing) {
    s.population = Math.max(settlementSpec.floor, housing, s.population - settlementSpec.decline)
  }
}
