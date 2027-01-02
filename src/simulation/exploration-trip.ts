// V0.10 G05: Erkundungsfahrt mit vorhandenem Fahrzeugmaß (LKW: truck.ticksPerStep, truck.stepsPerBattery).
// Der Erkundungswagen startet auf der Spielerzelle, fährt über befahrbare Zellen (Land ohne blockierendes Gebäude;
// Wege, Schienen und freies Gelände sind frei) zu einer Zielzelle (Wegpunkt oder Kartenpunkt), deckt unterwegs die
// Karte auf (Sichtgewinn, G00) und kehrt danach auf demselben Weg zurück. Um ein neues Hindernis fährt er herum;
// gibt es keinen Weg mehr, endet die Fahrt (D-87). Die Fahrt ist ein eigener Zustand (`World.trip`) und berührt weder Aufträge noch
// Reservierungen noch Fahrzeuge oder Strecken. Bedienung: Karte → Wegpunkt setzen → „Erkundungsfahrt starten“;
// „Rückkehr anordnen“ kehrt vorzeitig um. Keine Drohnen, keine Satelliten.
import { fluid, fordCell } from '../core/terrain-access'
import { planetCell } from '../core/planet-ground'
import { rockCell } from '../core/world-rocks'
import { natural, inBounds } from '../core/world-spec'
import { truck } from '../data/vehicles'
import { batteryNeed } from './freight'
import { blocksWalk } from './roads'
import { directions, type Result, type World } from './world'

export type Cell = { x: number; z: number }
export type TripPhase = 'out' | 'back'
export type Trip = {
  /** Zielzelle der Fahrt. */
  x: number
  z: number
  /** Fahrtweg vom Start (Index 0) zum Ziel (letzter Index). */
  path: Cell[]
  /** 'out' = Hinfahrt zum Ziel, 'back' = Rückkehr zum Start. */
  phase: TripPhase
  /** Index im Pfad, an dem der Wagen steht. */
  at: number
  /** Tick, an dem der nächste Schritt beginnen darf. */
  since: number
}
/** Radius in Metern, den der Wagen um jede erreichte Zelle aufdeckt (Sichtgewinn). */
export const TRIP_REVEAL_RADIUS = 16

/**
 * Zelle für den Wagen befahrbar: Land (kein Wasser; Furten sind flach und befahrbar), kein Fels und kein blockierendes Gebäude;
 * Wege und Schienen sind frei.
 */
export function drivable(w: World, c: Cell): boolean {
  if (!inBounds(w.spec, c.x, c.z)) return false
  // D-114: the next tile of the atlas is not the neighbour on the planet, so the wagon stays on its chart.
  if (w.spec.generator === 'planet' && !planetCell(w.spec, c.x, c.z)) return false
  if (fluid(w.spec, c.x, c.z) !== null && !fordCell(w.spec, c.x, c.z)) return false
  if (rockCell(w.spec, c.x, c.z)) return false
  const b = w.at(c.x, c.z)
  return !b || !blocksWalk(b)
}

/** Kürzester Fahrweg über befahrbare Zellen (Breitensuche, Nachbarn in Richtungsreihenfolge wie in roads.ts). */
export function tripPath(w: World, from: Cell, to: Cell): Cell[] | null {
  if (!drivable(w, from) || !drivable(w, to) || (from.x === to.x && from.z === to.z)) return null
  const width = w.spec.width,
    key = (c: Cell) => c.z * width + c.x,
    parent = new Map<number, number>([[key(from), -1]]),
    queue: Cell[] = [from]
  for (let i = 0; i < queue.length && !parent.has(key(to)); i++) {
    const c = queue[i]
    for (const [dx, dz] of directions) {
      const n = { x: c.x + dx, z: c.z + dz }
      if (!drivable(w, n) || parent.has(key(n))) continue
      parent.set(key(n), key(c))
      queue.push(n)
    }
  }
  if (!parent.has(key(to))) return null
  const path: Cell[] = []
  for (let k = key(to); k >= 0; k = parent.get(k)!) path.unshift({ x: k % width, z: Math.floor(k / width) })
  return path
}

/** Startet die Erkundungsfahrt von `from` (Spielerzelle) zur Zielzelle; eine Batteriezelle je angefangene 100 Schritte. */
export function startTrip(w: World, x: number, z: number, from: Cell): Result {
  if (!natural(w.spec)) return 'explored'
  if (w.trip) return 'trip'
  if (!Number.isSafeInteger(x) || !Number.isSafeInteger(z) || !inBounds(w.spec, x, z)) return 'missing'
  const path = tripPath(w, from, { x, z })
  if (!path) return 'blocked'
  const need = batteryNeed({ wagons: 0 }, path.length - 1)
  if ((w.inventory.battery_cell ?? 0) < need) return 'battery'
  if (need) w.inventory.battery_cell = w.inventory.battery_cell! - need
  w.trip = { x, z, path, phase: 'out', at: 0, since: w.tick }
  return 'ok'
}

/** Rückkehr anordnen: der Wagen kehrt an seiner Stelle um und fährt zum Start zurück. */
export function returnTrip(w: World): Result {
  const t = w.trip
  if (!t) return 'missing'
  if (t.phase === 'out') {
    t.phase = 'back'
    t.since = w.tick
  }
  return 'ok'
}

// Sichtgewinn: jede erreichte Zelle deckt ihre Umgebung auf (nur neue Welten, G00).
function lookAround(w: World, c: Cell) {
  const cm = w.spec.cellMeters
  if (natural(w.spec)) w.exploration.reveal((c.x + 0.5) * cm, (c.z + 0.5) * cm, TRIP_REVEAL_RADIUS)
}

// Neuer Weg ab der aktuellen Zelle; der gefahrene Teil (Hinfahrt) und das Ziel am Ende (Rückkehr) bleiben im Pfad.
function reroute(w: World, t: Trip): boolean {
  const out = t.phase === 'out',
    way = tripPath(w, t.path[t.at], out ? t : t.path[0])
  if (!way) return false
  const path = out ? [...t.path.slice(0, t.at), ...way] : [...way.reverse(), ...t.path.slice(t.at + 1)]
  // Längere Wege lehnt der Spielstand ab.
  if (path.length > w.spec.width * w.spec.depth) return false
  if (!out) t.at = way.length - 1
  t.path = path
  return true
}

/** Wagen wieder am Start? Sonst endete eine beendete Fahrt unterwegs. */
export const tripHome = (t: Trip) => t.phase === 'back' && t.at === 0

/** Ein Tick der Erkundungsfahrt: fahren, aufdecken, am Ziel wenden, zurückkehren, am Start enden. */
export function stepTrip(w: World) {
  const t = w.trip
  if (!t) return
  while (w.tick - t.since >= truck.ticksPerStep) {
    if (tripHome(t)) {
      w.trip = null
      return
    }
    if (t.at === t.path.length - 1 && t.phase === 'out') {
      // Am Ziel angekommen: wenden und zurückfahren (Rückkehr).
      t.phase = 'back'
      t.since = w.tick
      break
    }
    const step = t.phase === 'out' ? 1 : -1
    if (!drivable(w, t.path[t.at + step]) && !reroute(w, t)) {
      w.trip = null
      return
    }
    t.at += step
    t.since += truck.ticksPerStep
    lookAround(w, t.path[t.at])
    if (tripHome(t)) {
      w.trip = null
      return
    }
  }
}

/** Zelle des Wagens, Fortschritt der laufenden Etappe in Zellen und ihre Gesamtlänge. */
export function tripState(t: Trip) {
  const total = t.path.length - 1
  return { cell: t.path[t.at], done: t.phase === 'out' ? t.at : total - t.at, total, phase: t.phase }
}

/** Statuszeile der Erkundungsfahrt für Karte und HUD. */
export function tripText(w: World): string {
  const t = w.trip
  if (!t) return ''
  const total = t.path.length - 1,
    remaining = t.phase === 'out' ? total - t.at : t.at,
    seconds = Math.max(0, Math.ceil((remaining * truck.ticksPerStep - (w.tick - t.since)) / 10)),
    cm = w.spec.cellMeters
  return (
    (t.phase === 'out' ? 'Hinfahrt' : 'Rückkehr') +
    ' · ' + tripState(t).done + '/' + total + ' Zellen · noch ' + seconds + ' s' +
    (t.phase === 'out' ? ' · Ziel ' + Math.round((t.x + 0.5) * cm) + ' m, ' + Math.round((t.z + 0.5) * cm) + ' m' : '')
  )
}

