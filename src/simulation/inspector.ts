import { catalog, type Kind } from '../data/catalog'
import { fluidPortsOf } from '../data/fluids'
import { statistics, windows } from './statistics'
import type { Factory } from './production'
import { accepts, directions, footprint, outPorts, slotCount, toWorld, type Building } from './world'

// 0.9.6-F (D-71): the inspector's rate, neighbour and warning rules. Pure; game.ts only renders them.

// Belt, pipe and bridge cells walked when a neighbour is resolved. Loops stop earlier through the seen set.
export const chainLimit = 64
// The ledger keeps 3000 ticks (historyTicks in production.ts), so Ist uses the longest statistics window (50 s).
export const actualWindow = windows[1]

// Pieces (or litres) per minute at full speed. The planner uses the same formula: 600 ticks make a minute.
export const perMinute = (amount: number, ticks: number) => (amount * 600) / ticks

// Ist as a share of Soll in percent; 0 without a target.
export const sharePercent = (actual: number, target: number) => (target > 0 ? Math.round((actual / target) * 100) : 0)

// Ist/min of one building over the statistics window, read from the same ledger the statistics menu shows.
export function actualRate(w: Factory, b: Building) {
  return statistics(w, actualWindow, { kind: b.kind }).machines.find((m) => m.id === b.id)?.actual ?? 0
}

// Centre of a building in world units (four units per cell), the same point the factory places its mesh on.
export function centreOf(b: { kind: Kind; x: number; z: number }) {
  const size = catalog[b.kind].size
  return { x: b.x * 4 + size * 2, z: b.z * 4 + size * 2 }
}

const compass = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW']
// North is +z, east is +x, as in scanner.ts. Distance in metres, one world unit per metre.
export function bearing(from: { x: number; z: number }, to: { x: number; z: number }) {
  const dx = to.x - from.x,
    dz = to.z - from.z
  const index = Math.round(Math.atan2(dx, dz) / (Math.PI / 4))
  return { text: compass[(index + 8) % 8]!, metres: Math.round(Math.hypot(dx, dz)) }
}

export type Neighbour = { building: Building; belts: number }
export type Neighbours = { feeds: Neighbour[]; takes: Neighbour[] }

const offset = (x: number, z: number, dir: number) => ({ x: x + directions[dir]![0], z: z + directions[dir]![1] })

// Adds a neighbour, keeping the shorter belt chain when it is reached twice.
function record(found: Map<number, Neighbour>, building: Building, belts: number) {
  const old = found.get(building.id)
  if (!old || belts < old.belts) found.set(building.id, { building, belts })
}

// Buildings that touch the footprint of b from outside.
function adjacent(w: Factory, b: Building) {
  const own = new Set(footprint(b).map((c) => c.x + ',' + c.z)),
    touching = new Map<number, Building>()
  for (const c of footprint(b))
    for (let dir = 0; dir < 4; dir++) {
      const t = offset(c.x, c.z, dir),
        m = w.at(t.x, t.z, b.storey)
      if (m && m !== b && !own.has(t.x + ',' + t.z)) touching.set(m.id, m)
    }
  return [...touching.values()]
}

// Downstream: what the outputs of `from` reach, following conveyors cell by cell.
function takesFrom(w: Factory, from: Building, belts: number, seen: Set<number>, found: Map<number, Neighbour>) {
  for (const port of outPorts(from)) {
    const t = offset(port.x, port.z, port.dir),
      m = w.receiver(t.x, t.z, port.storey ?? from.storey)
    if (!m || seen.has(m.id) || !accepts(m, t.x, t.z, (port.dir + 2) % 4, w.foundations)) continue
    seen.add(m.id)
    if (slotCount(m.kind) > 0) {
      if (belts < chainLimit) takesFrom(w, m, belts + 1, seen, found)
    } else record(found, m, belts)
  }
}

// Upstream: what hands items into `target`, following conveyors backwards.
function feedsInto(w: Factory, target: Building, belts: number, seen: Set<number>, found: Map<number, Neighbour>) {
  for (const m of adjacent(w, target)) {
    if (seen.has(m.id)) continue
    const hands = outPorts(m).some((port) => {
      const t = offset(port.x, port.z, port.dir)
      return w.receiver(t.x, t.z, port.storey ?? m.storey) === target && accepts(target, t.x, t.z, (port.dir + 2) % 4, w.foundations)
    })
    if (!hands) continue
    seen.add(m.id)
    if (slotCount(m.kind) > 0) {
      if (belts < chainLimit) feedsInto(w, m, belts + 1, seen, found)
    } else record(found, m, belts)
  }
}

// Fluid ports of a building in world cells. Pipes and tanks join ports that face each other across one cell edge.
const joinedFluid = ['pipe', 'pipe_curve', 'pipe_tee', 'pipe_riser', 'tank']
function fluidEnds(b: Building) {
  return fluidPortsOf(b.kind, b.left).map((p) => {
    const cell = toWorld(b, p.u, p.v)
    return { x: cell.x, z: cell.z, dir: (b.rotation + p.side) % 4, io: p.io, storey: (b.storey ?? 0) + (p.storey ?? 0) }
  })
}

// Follows one fluid port across pipes and tanks; the first building that is not joined is a neighbour.
function fluidReach(w: Factory, end: { x: number; z: number; dir: number; storey?: number }, seen: Set<number>, pipes: number, found: Map<number, Neighbour>) {
  const t = offset(end.x, end.z, end.dir),
    m = w.at(t.x, t.z, end.storey)
  if (!m || seen.has(m.id)) return
  if (!fluidEnds(m).some((f) => f.x === t.x && f.z === t.z && f.dir === (end.dir + 2) % 4 && f.storey === (end.storey ?? 0))) return
  seen.add(m.id)
  if (joinedFluid.includes(m.kind)) {
    if (pipes >= chainLimit) return
    for (const f of fluidEnds(m)) if (!(f.x === t.x && f.z === t.z && f.dir === (end.dir + 2) % 4)) fluidReach(w, f, seen, pipes + 1, found)
  } else record(found, m, pipes)
}

// Direct neighbours of a machine: the buildings that feed its inputs and the ones that take its outputs.
// Belts, pipes and tanks in between are followed, up to chainLimit cells. A joined pipe loop ends at the seen set.
export function neighbours(w: Factory, b: Building): Neighbours {
  const feeds = new Map<number, Neighbour>(),
    takes = new Map<number, Neighbour>()
  feedsInto(w, b, 0, new Set([b.id]), feeds)
  takesFrom(w, b, 0, new Set([b.id]), takes)
  for (const end of fluidEnds(b)) {
    const reached = new Map<number, Neighbour>()
    fluidReach(w, end, new Set([b.id]), 0, reached)
    for (const n of reached.values()) {
      if (end.io !== 'out') record(feeds, n.building, n.belts)
      if (end.io !== 'in') record(takes, n.building, n.belts)
    }
  }
  const byId = (x: Neighbour, y: Neighbour) => x.building.id - y.building.id
  return { feeds: [...feeds.values()].sort(byId), takes: [...takes.values()].sort(byId) }
}

// Status reasons with a German hint. The status text itself stays as the lamps show it.
const hints: Record<string, string> = {
  'Output blockiert': 'Ausgang blockiert → Band oder Lager anschließen',
  'Ausgang ohne Anschluss': 'Ausgang ohne Anschluss → Band oder Lager an den Ausgang setzen',
  'Ausgang voll': 'Ausgang voll → Abnahme anschließen',
  'Fluidausgang blockiert': 'Fluidausgang blockiert → Rohr oder Tank anschließen',
  'Wartet auf Input': 'Zutaten fehlen → Zulieferung per Band oder Lager anschließen',
  'Wartet auf Fluid': 'Fluid fehlt → Rohr vom Netz oder von einer Pumpe anschließen',
  'Kein Strom': 'Kein Strom → Strommast in Reichweite stellen und verbinden',
  'Ohne Leitung': 'Ohne Leitung → Strommast anschließen',
  'Überlast': 'Überlast → Verbraucher abschalten oder Leistung erhöhen',
  'Kein Brennstoff': 'Kein Brennstoff → Zuführung oder Vorrat prüfen',
  'Kein Wasser': 'Kein Wasser → Wasserleitung anschließen',
  'Kein Vorkommen': 'Kein Vorkommen → Pumpe auf ein Fluidvorkommen setzen',
  'Rezept fehlt': 'Rezept fehlt → Rezept im Inspektor wählen',
  'Durch Regler gesperrt': 'Regler sperrt → Regelgrenzen prüfen',
  'Messwert fehlt': 'Messwert fehlt → Messstelle prüfen',
  'Vom Netz genommen': 'Vom Netz genommen → Gebäude im Inspektor wieder zuschalten',
}
export const statusHint = (status: string) => hints[status] ?? ''

export type WarningRow = { id: number; kind: Kind; x: number; z: number; status: string }
export type WarningGroup = { reason: string; hint: string; ids: number[]; first: WarningRow }

// Buildings with a status that has a hint, grouped by that reason. Largest group first, first building by id.
export function groupWarnings(rows: WarningRow[]): WarningGroup[] {
  const groups = new Map<string, WarningGroup>()
  for (const row of [...rows].sort((x, y) => x.id - y.id)) {
    if (!statusHint(row.status)) continue
    const group = groups.get(row.status)
    if (group) group.ids.push(row.id)
    else groups.set(row.status, { reason: row.status, hint: statusHint(row.status), ids: [row.id], first: row })
  }
  return [...groups.values()].sort((x, y) => y.ids.length - x.ids.length || x.reason.localeCompare(y.reason, 'de'))
}
