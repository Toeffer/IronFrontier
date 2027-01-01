import { wayTo } from '../core/planet-ground'
import { add, affords, limits, total } from '../data/catalog'
import { regionOf } from '../data/regions'
import type { SessionWorld } from './objectives'
import type { Result, World } from './world'

// Each end has a module. Cable is paid per started 40 m of the direct underground connection.
export const gridLinkSpec = { mw: 20, metresPerCable: 40, modules: 2 }
export type GridLink = World['gridLinks'][number]

export function gridLinkQuote(w: World, a: number, b: number) {
  const first = w.buildings.get(a)
  const second = w.buildings.get(b)
  if (first?.kind !== 'power_pole' || second?.kind !== 'power_pole' ||
      regionOf(first.x, first.z, w.spec) === regionOf(second.x, second.z, w.spec)) return null
  const cm = w.spec.cellMeters,
    way = wayTo(w.spec, { x: second.x * cm, z: second.z * cm }, { x: first.x * cm, z: first.z * cm }),
    distance = Math.ceil(Math.hypot(way.dx, way.dz))
  const cost = { grid_module: gridLinkSpec.modules, cable: Math.ceil(distance / gridLinkSpec.metresPerCable) }
  return { distance, cost }
}

// Shared by building and save restoration. Physical endpoints survive local rewiring.
export function freeGridLink(w: World, a: number, b: number) {
  return !w.gridLinks.some((link) => link.a === a || link.a === b || link.b === a || link.b === b) &&
    gridLinkQuote(w, a, b)
}

export function installGridLink(w: SessionWorld, first: number, second: number): Result {
  if (!w.researched.includes('planetary_grid')) return 'gridLocked'
  const a = Math.min(first, second), b = Math.max(first, second)
  const quote = freeGridLink(w, a, b)
  if (!quote) return 'gridLink'
  if (!affords(w.inventory, quote.cost)) return 'cost'
  add(w.inventory, quote.cost, -1)
  w.gridLinks.push({ a, b, enabled: true })
  w.gridLinks.sort((x, y) => x.a - y.a)
  w.revision++
  return 'ok'
}

export function changeGridLink(w: SessionWorld, a: number, action: 'enable' | 'disable' | 'remove'): Result {
  const link = w.gridLinks.find((l) => l.a === a)
  if (!link) return 'missing'
  if (action === 'remove') {
    const { cost } = gridLinkQuote(w, link.a, link.b)!
    if (total(w.inventory) + total(cost) > limits.player) return 'space'
    add(w.inventory, cost)
    w.gridLinks.splice(w.gridLinks.indexOf(link), 1)
  } else link.enabled = action === 'enable'
  w.revision++
  return 'ok'
}

// Only local generation in excess of the entire local load can leave a network.
// Group offers before admitting consumers: a large machine may need more than one line.
// No re-export, remote bank charging, or generation for a load that cannot start.
export function planTransfers(
  links: readonly GridLink[], network: Map<number, number>, loads: Map<number, number>,
  generation: (id: number) => number, servedAt: (id: number, capacity: number) => number,
  flow: Map<number, number>,
  linkLimit: number = gridLinkSpec.mw,
) {
  const remaining = new Map<number, number>()
  const incoming = new Map<number, { supplier: number; line: GridLink; sign: number }[]>()
  const surplus = (id: number) => {
    if (!remaining.has(id)) remaining.set(id, generation(id) - loads.get(id)!)
    return remaining.get(id)!
  }
  for (const line of links) {
    if (!line.enabled) continue
    const a = network.get(line.a), b = network.get(line.b)
    if (a === undefined || b === undefined || a === b) continue
    const [supplier, receiver] = surplus(a) > 0 ? [a, b] : [b, a]
    if (surplus(supplier) <= 0 || surplus(receiver) >= 0) continue
    const offers = incoming.get(receiver) ?? []
    offers.push({ supplier, line, sign: supplier === a ? 1 : -1 })
    incoming.set(receiver, offers)
  }
  const net = new Map<number, number>()
  // Links are ordered by lower pole id. Receivers take turns in order of their first eligible link.
  for (const [receiver, offers] of incoming) {
    let available = 0
    const reserved = new Map<number, number>()
    const amounts = offers.map(({ supplier }) => {
      const used = reserved.get(supplier) ?? 0
      const amount = Math.min(linkLimit, surplus(supplier) - used)
      reserved.set(supplier, used + amount)
      available += amount
      return amount
    })
    const local = loads.get(receiver)! + surplus(receiver)
    let need = Math.min(available, servedAt(receiver, local + available) - local)
    for (const [i, { supplier, line, sign }] of offers.entries()) {
      if (need <= 0) break
      const sent = Math.min(amounts[i], need)
      if (!sent) continue
      remaining.set(supplier, surplus(supplier) - sent)
      flow.set(line.a, sign * sent)
      net.set(supplier, (net.get(supplier) ?? 0) - sent)
      net.set(receiver, (net.get(receiver) ?? 0) + sent)
      need -= sent
    }
  }
  return net
}
