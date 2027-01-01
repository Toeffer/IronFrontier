import { wayTo } from '../core/planet-ground'
import { depositAt } from '../core/terrain-access'
import { LEGACY_WORLD, type WorldSpec } from '../core/world-spec'
import { catalog, names, type Item, type Kind } from '../data/catalog'
import { fluidNames, fluidPortsOf, type Fluid } from '../data/fluids'
import { statistics, windows } from './statistics'
import type { Factory } from './production'
import { accepts, directions, footprint, liftStoreys, outPorts, slotCount, toWorld, type Building } from './world'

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

// Centre of a building in world units (spec.cellMeters per cell), the same point the factory places its mesh on.
export function centreOf(b: { kind: Kind; x: number; z: number }, spec: WorldSpec = LEGACY_WORLD) {
  const size = catalog[b.kind].size,
    cm = spec.cellMeters
  return { x: b.x * cm + (size * cm) / 2, z: b.z * cm + (size * cm) / 2 }
}

const compass = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW']
// North is +z, east is +x, as in scanner.ts. Distance in metres, one world unit per metre.
export function bearing(from: { x: number; z: number }, to: { x: number; z: number }, spec: WorldSpec = LEGACY_WORLD) {
  const { dx, dz } = wayTo(spec, from, to)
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

// Buildings that touch the footprint of b from outside. A lift is fed on its input storey (D-80 B: storey 1 for a
// downward lift).
function adjacent(w: Factory, b: Building) {
  const own = new Set(footprint(b).map((c) => c.x + ',' + c.z)),
    storey = b.kind === 'lift' ? liftStoreys(b).in : b.storey,
    touching = new Map<number, Building>()
  for (const c of footprint(b))
    for (let dir = 0; dir < 4; dir++) {
      const t = offset(c.x, c.z, dir),
        m = w.at(t.x, t.z, storey)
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

// V0.10 F06: Stand der Lagerstätte unter einem Miner (nur Generator 'world'): Restbestand und Fördergrenze in
// Stück Gestein, wie sie in der Bestandsverwaltung (F02) stehen. Ohne Lagerstätte (Bestand) null.
// V0.10 G01: Genaue Qualität (Konzentration) und Tiefe nennt der Inspektor erst für eine beprobte Lagerstätte (G00);
// eine nur entdeckte Lagerstätte zeigt Name und Kenntnisstand, aber keine Zahlen (D-84).
export function depositNote(w: Factory, b: Building) {
  if (b.kind !== 'miner' && b.kind !== 'fuel_miner') return null
  const d = depositAt(w.spec, b.x, b.z)
  if (!d) return null
  const state = w.exploration.depositState(d.id)
  if (state !== 'sampled')
    return {
      id: d.id,
      item: d.item,
      state: state === 'discovered' ? ('discovered' as const) : ('unknown' as const),
      conc: null,
      depth: null,
      left: null,
      stock: null,
      limit: null,
      taken: null,
      yieldable: null,
      text:
        state === 'discovered'
          ? `${names[d.item]} · Lagerstätte entdeckt, noch nicht beprobt · eine Probe (G) gibt Konzentration und Tiefe frei`
          : `${names[d.item]} · Lagerstätte unbekannt · erst erkunden und beproben`,
    }
  const left = w.stock.remaining(d.id),
    taken = w.stock.taken(d.id),
    yieldable = w.stock.yieldable(d.id) ?? 0
  return {
    id: d.id,
    item: d.item,
    state: 'sampled' as const,
    conc: d.conc,
    depth: d.depth,
    left,
    stock: d.stock,
    limit: d.limit,
    taken,
    yieldable,
    text: `${names[d.item]} · Konzentration ${d.conc} % · Tiefe ${d.depth} m · Rest ${left} von ${d.stock} · förderbar ${yieldable} · Fördergrenze ${taken}/${d.limit}`,
  }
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
  'Brennstoff knapp': 'Brennstoff reicht keine 2 Minuten mehr → nachfüllen oder Zuführung anschließen',
  'Kühlung fehlt': 'Kühlung fehlt → Kühlstation in Reichweite mit Wasser und Strom versorgen',
  'Abgeschaltet – Kühlung fehlte': 'Reaktor abgeschaltet → Kühlung sichern, dann im Inspektor wieder anfahren',
  'Kein Wasser': 'Kein Wasser → Wasserleitung anschließen',
  'Kein Vorkommen': 'Kein Vorkommen → Pumpe auf ein Fluidvorkommen setzen',
  'Rezept fehlt': 'Rezept fehlt → Rezept im Inspektor wählen',
  'Durch Regler gesperrt': 'Regler sperrt → Regelgrenzen prüfen',
  'Messwert fehlt': 'Messwert fehlt → Messstelle prüfen',
  'Vom Netz genommen': 'Vom Netz genommen → Gebäude im Inspektor wieder zuschalten',
  // V0.10 F06: Erschöpfung und Fördergrenze endlicher Lagerstätten (Generator 'world') mit Abhilfe.
  'Lagerstätte erschöpft': 'Lagerstätte erschöpft → Miner auf ein anderes Vorkommen derselben Ware setzen',
  'Vorkommen fast leer': 'Vorkommen reicht keine Stunde mehr → Miner auf ein anderes Vorkommen derselben Ware setzen, bevor die Linie steht',
  'Fördergrenze erreicht': 'Fördergrenze erreicht → der Rest bleibt im Boden; Miner auf ein anderes Vorkommen derselben Ware setzen',
}
export const statusHint = (status: string) => hints[status] ?? ''

export type WarningRow = { id: number; kind: Kind; x: number; z: number; status: string }
export type WarningGroup = { reason: string; hint: string; ids: number[]; first: WarningRow }

// Buildings with a status that has a hint, grouped by that reason. Largest group first, first building by id.
// Z6 (civilization profile): a running generator with less than two minutes of fuel warns before it stops.
export const lowFuelTicks = 1200
// Minutes the deposit under a miner still lasts with all miners on it at full speed; null without a finite deposit.
const minerCounts = new WeakMap<Factory, { revision: number; counts: Map<number, number> }>()
function minersOn(w: Factory, id: number) {
  let known = minerCounts.get(w)
  if (known?.revision !== w.revision) {
    known = { revision: w.revision, counts: new Map<number, number>() }
    for (const m of w.buildings.values()) {
      const at = m.kind === 'miner' && depositAt(w.spec, m.x, m.z)?.id
      if (at) known.counts.set(at, (known.counts.get(at) ?? 0) + 1)
    }
    minerCounts.set(w, known)
  }
  return known!.counts.get(id) ?? 0
}
export function depositMinutes(w: Factory, b: Building) {
  const d = depositAt(w.spec, b.x, b.z)
  if (!d) return null
  return ((w.stock.yieldable(d.id) ?? 0) * w.process(b)!.ticks) / 600 / Math.max(1, minersOn(w, d.id))
}
// D-104 (city rules): a miner warns an hour before its deposit runs out, and a machine that only rests because its stores
// are full is no fault; whatever really blocks further down the line carries its own warning.
export const depositWarnMinutes = 60
export function warningStatus(w: Factory, b: Building) {
  const status = w.status(b)
  if (w.cityRules && b.kind === 'miner' && (status === 'Arbeitet' || status === 'Output blockiert') && (depositMinutes(w, b) ?? Infinity) < depositWarnMinutes)
    return 'Vorkommen fast leer'
  if (w.cityRules && (status === 'Output blockiert' || status === 'Fluidausgang blockiert') && neighbours(w, b).takes.length) return 'Vorrat voll'
  return w.civilization && status === 'Liefert Strom' && w.fuelTicks(b) < lowFuelTicks ? 'Brennstoff knapp' : status
}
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

// D-78 C: follows a standing machine to the first cause that is not waiting on another machine. Read-only.
export const traceLimit = 16
export type TraceStep = { building: Building; status: string; note: string }
export type Trace = { steps: TraceStep[]; end: 'running' | 'cause' | 'loop' | 'limit' }

const waiting = new Set(['Wartet auf Input', 'Output blockiert', 'Kein Strom', 'Kein Brennstoff', 'Passiv', 'Wartet auf Fluid', 'Fluidausgang blockiert'])
const working = new Set(['Arbeitet', 'Liefert Strom', 'Fördert', 'Bandantrieb läuft'])

// The input item a building is short of: for a recipe the first one below its need, for a store the asked item.
function shortItem(w: Factory, b: Building, asked: Item | null): Item | null {
  const r = w.process(b)
  if (!r) return asked
  return (Object.keys(r.input) as Item[]).find((k) => (b.input[k] ?? 0) < r.input[k]!) ?? null
}

// A feeder that can hand over k: a recipe making k or a store. Stalled feeders come first, they explain more.
function feederOf(w: Factory, b: Building, k: Item) {
  const candidates = neighbours(w, b).feeds.map((n) => n.building).filter((f) => {
    const r = w.process(f)
    return r ? (r.output[k] ?? 0) > 0 : !catalog[f.kind].mw
  })
  return candidates.find((f) => !working.has(w.status(f))) ?? candidates[0] ?? null
}

// D-80 A: the buildings behind a building's fluid ports of one direction, across pipes and tanks.
function fluidSide(w: Factory, b: Building, io: 'in' | 'out') {
  const reached = new Map<number, Neighbour>()
  for (const end of fluidEnds(b)) if (end.io === io || !end.io) fluidReach(w, end, new Set([b.id]), 0, reached)
  return [...reached.values()].map((n) => n.building).sort((x, y) => x.id - y.id)
}
// A stalled one explains more than a running one.
const stalledFirst = (w: Factory, list: Building[]) => list.find((x) => !working.has(w.status(x))) ?? list[0] ?? null

export function traceCause(w: Factory, start: Building): Trace {
  const steps: TraceStep[] = [],
    seen = new Set<number>()
  let b: Building | null = start,
    asked: Item | null = null
  while (b) {
    if (seen.has(b.id)) return { steps, end: 'loop' }
    if (steps.length >= traceLimit) return { steps, end: 'limit' }
    seen.add(b.id)
    const status = w.status(b),
      step: TraceStep = { building: b, status, note: statusHint(status) || status }
    steps.push(step)
    if (working.has(status)) {
      if (steps.length === 1) return { steps, end: 'running' }
      step.note = 'Läuft, liefert aber zu wenig → zweite Maschine bauen oder Zulieferung verstärken'
      return { steps, end: 'cause' }
    }
    if (!waiting.has(status)) return { steps, end: 'cause' }
    let next: Building | null = null
    if (status === 'Wartet auf Input' || status === 'Passiv') {
      const k: Item | null = status === 'Passiv' ? (asked && (b.input[asked] ?? 0) + (b.output[asked] ?? 0) === 0 ? asked : null) : shortItem(w, b, asked)
      // A store that still holds the item, or a passive building nobody asked about, is not the cause.
      if (!k) {
        step.note = status === 'Passiv' && asked ? 'Hat Vorrat, Weitergabe prüfen' : status
        return { steps, end: 'cause' }
      }
      next = feederOf(w, b, k)
      asked = k
      step.note = (status === 'Passiv' ? 'Leer, ' : 'Wartet auf ') + names[k]
      if (!next) step.note += ' → keine Zuführung für ' + names[k] + ' angeschlossen'
    } else if (status === 'Output blockiert') {
      const takers: Building[] = neighbours(w, b).takes.map((n) => n.building)
      next = takers.find((t) => !working.has(w.status(t))) ?? takers[0] ?? null
      asked = null
      if (!next) step.note = 'Ausgang voll → Abnahme anschließen'
    } else if (status === 'Wartet auf Fluid') {
      const here: Building = b,
        need: Partial<Record<Fluid, number>> = w.process(here)?.fluidIn ?? {},
        f = (Object.keys(need) as Fluid[]).find((k) => (here.fluid?.[k] ?? 0) < need[k]!) ?? null
      // A recipe making the fluid, or a pump or well (no recipe) at the other end of the pipe.
      next = f
        ? stalledFirst(w, fluidSide(w, here, 'in').filter((s) => {
            const out: Partial<Record<Fluid, number>> | undefined = w.process(s)?.fluidOut
            return out ? (out[f] ?? 0) > 0 : true
          }))
        : null
      asked = null
      step.note = 'Wartet auf ' + (f ? fluidNames[f] : 'Fluid') + (next ? '' : ' → keine Zuleitung für ' + (f ? fluidNames[f] : 'das Fluid') + ' angeschlossen')
    } else if (status === 'Fluidausgang blockiert') {
      next = stalledFirst(w, fluidSide(w, b, 'out'))
      asked = null
      if (!next) step.note = 'Fluidausgang voll → Rohr zu einem Abnehmer oder Tank anschließen'
    } else if (status === 'Kein Strom') {
      const grid = w.grid(b)
      next = grid?.generators.find((g) => !working.has(w.status(g))) ?? grid?.generators[0] ?? null
      asked = null
      if (!next) step.note = grid ? 'Netz ohne Generator → Generator anschließen' : statusHint(status)
    } else if (status === 'Kein Brennstoff') {
      const fuel: Item | null = w.fuelItem(b) ?? (b.kind === 'coal_generator' ? 'coal' : b.kind === 'reactor' ? 'nuclear_fuel' : null)
      next = fuel ? feederOf(w, b, fuel) : null
      asked = fuel
      step.note = 'Kein Brennstoff' + (fuel ? ': ' + names[fuel] : '') + (next ? '' : ' → Zuführung anschließen oder nachfüllen')
    }
    if (!next) return { steps, end: 'cause' }
    b = next
  }
  return { steps, end: 'cause' }
}
