import { deposits, fluidDeposits, TERRAIN_VERSION } from '../core/terrain'
import { add, affords, limits, total, type Item } from '../data/catalog'
import { regionOf, type Region } from '../data/regions'
import { depotSpec, isDepot } from '../data/vehicles'
import { batteryNeed, capacityOf, freeAt, routeQuota, stepTicks, vehicleState } from './freight'
import type { SessionWorld } from './objectives'
import { plan } from './planner'
import { roadPath, steps } from './roads'
import { statistics } from './statistics'
import type { Result, Route, World } from './world'

// D-65. Include reservations and partly loaded vehicles, exclude cargo on its way back.
export function expectedStock(w: World, destination: number, item: Item) {
  const dst = w.buildings.get(destination)!
  let inbound = 0
  let occupied = total(dst.input)
  for (const order of w.orders) {
    if (order.destination !== destination || order.status === 'returning' || order.status === 'restoring') continue
    inbound += (order.reservation[item] ?? 0) + (order.cargo[item] ?? 0)
    occupied += total(order.reservation) + total(order.cargo)
  }
  const capacity = isDepot(dst.kind) ? depotSpec[dst.kind].capacity : 0
  return { stock: dst.input[item] ?? 0, inbound, space: Math.max(0, capacity - occupied) }
}

export function regionalEndpoints(w: World, r: Route) {
  const src = w.buildings.get(r.source)!
  const dst = w.buildings.get(r.destination)!
  const from = regionOf(src.x, src.z, w.spec)
  const to = regionOf(dst.x, dst.z, w.spec)
  if (from === to || !isDepot(dst.kind)) return null
  return { src, dst, from, to, capacity: depotSpec[dst.kind].capacity }
}

export function canInstall(w: SessionWorld, r: Route, amount: number) {
  const ends = regionalEndpoints(w, r)
  return w.researched.includes('interregional_exchange') && ends && r.item &&
    Number.isSafeInteger(amount) && amount >= 1 && amount <= ends.capacity &&
    !w.settlements.some((s) => Object.values(s.routes ?? {}).includes(r.id)) &&
    !w.routes.some((other) => other !== r && other.stockGoal && other.destination === r.destination && other.item === r.item)
}

export const terminalCost = { infrastructure_module: 1 } as const
export function setRegionalOrder(w: SessionWorld, id: number, amount: number | null): Result {
  const route = w.routes.find((r) => r.id === id)
  if (!route) return 'missing'
  if (amount === null) {
    if (!route.stockGoal) return 'missing'
    if (total(w.inventory) + total(terminalCost) > limits.player) return 'space'
    add(w.inventory, terminalCost)
    delete route.stockGoal
  } else {
    if (!canInstall(w, route, amount)) return 'terminal'
    if (!route.stockGoal) {
      if (!affords(w.inventory, terminalCost)) return 'cost'
      add(w.inventory, terminalCost, -1)
    }
    route.stockGoal = amount
  }
  return 'ok'
}

export function regionalAllowance(w: World, r: Route) {
  if (!r.stockGoal || !r.item) return 0
  const { stock, inbound, space } = expectedStock(w, r.destination, r.item)
  return Math.max(0, Math.min(space, r.stockGoal - stock - inbound))
}

// Project a self-contained production chain into the selected region. A missing resource is an import requirement.
export function regionalProduction(w: SessionWorld, region: Region, item: Item, rate: number) {
  const recipePlan = plan(item, rate, {}, w.recipes, w.planning)
  const observed = statistics(w, 3000, { region })
  const made = observed.items.find((row) => row.item === item)
  const machines = recipePlan.machines.map(({ recipe, whole }) => {
    const active = observed.recipes.find((row) => row.recipe === recipe)
    return { recipe, required: whole, installed: active?.machines ?? 0, states: active?.states ?? {} }
  })
  const inputs = [
    ...recipePlan.raw.map(({ item, perMin }) => ({ name: item, perMin, sources: deposits.filter((d) => d.item === item) })),
    ...recipePlan.rawFluids.map(({ fluid, perMin }) => ({ name: fluid, perMin, sources: fluidDeposits.filter((d) => d.fluid === fluid) })),
  ].map(({ name, perMin, sources }) => ({
    name, perMin, regions: w.regionsUnlocked.filter((r) =>
      sources.some((d) => d.since <= TERRAIN_VERSION && d.cells.some(([x, z]) => regionOf(x, z, w.spec) === r))),
  }))
  return { machines, inputs, produced: made?.produced ?? 0, consumed: made?.consumed ?? 0,
    warming: observed.warming, power: recipePlan.power.mw, external: recipePlan.external, externalFluids: recipePlan.externalFluids }
}

// One row per cross-region route. Throughput is the dispatch log, never a second production booking.
export function regionalPlan(w: SessionWorld) {
  return w.routes.flatMap((r) => {
    const ends = regionalEndpoints(w, r)
    if (!ends) return []
    const { src, dst, from, to, capacity } = ends
    const path = roadPath(w, src, dst)
    const fleet = w.vehicles.filter((v) => v.route === r.id)
    const stock = r.item ? expectedStock(w, dst.id, r.item) : null
    const settlement = w.settlements.find((s) => Object.values(s.routes ?? {}).includes(r.id))
    const quota = routeQuota(w, r)
    const shortage = r.stockGoal && stock ? Math.max(0, r.stockGoal - stock.stock - stock.inbound) : null
    const issue = r.locked ? 'Strecke gesperrt' : !path ? (src.kind === 'rail_station' ? 'Kein Gleisweg' : 'Kein Fahrweg')
      : !fleet.length ? 'Kein Fahrzeug zugeordnet'
      : r.item && dst.item && dst.item !== r.item ? 'Warenfilter am Ziel prüfen'
      : shortage && !stock?.space ? 'Zieldepot voll'
      : shortage && r.item && !freeAt(w, src, r.item) ? 'Quellbestand oder Reserve prüfen'
      : shortage && fleet.every((v) => v.order === null && v.arrivalTick === null &&
          freeAt(w, src, 'battery_cell') < batteryNeed(v, steps(path))) ? 'Batteriezellen fehlen'
      : quota.quota !== null && quota.quota < 0.9 ? 'Unter 90 % des Liefersolls' : null
    return [{
      id: r.id, from, to, item: r.item, capacity, stock, goal: r.stockGoal, shortage, settlement: settlement?.region,
      source: r.item ? freeAt(w, src, r.item) : null, quota, issue,
      distance: path ? steps(path) * w.spec.cellMeters : null,
      travel: path && fleet.length ? steps(path) * stepTicks(fleet[0]) / 10 : null,
      payload: fleet.reduce((n, v) => n + capacityOf(v), 0),
      state: fleet.map((v) => vehicleState(w, v)),
    }]
  })
}
