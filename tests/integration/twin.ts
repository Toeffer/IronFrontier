// V0.10 B00/B01: gemeinsame Testhilfe für zwei identische industrielle 512 × 512-Welten aus Paket A.
// Welt: Testgelände 'testflat' (versionslos), Layout 'testgrid' (Werk/Ostregion bis x 256, Norden ab z 256).
// Tickrate: 1 Tick = 0,1 s (10 Ticks/s); 18.000 Ticks = 30 Spielminuten.
// Vorbereitete Startbestände (getrennt von der laufenden Produktion ausgewiesen):
//   - 100 Batteriezellen im Werk-Depot (Betriebsmittel des LKW, ein LKW braucht je Fahrt 10),
//   - 30 Kohle im Kohlegenerator des Werks (je Kohle 2.625 Ticks bei 1.000 kW, zusammen 78.750 Ticks),
//   - Bauvorräte nur in Höhe der Baukosten der Gebäude selbst. Keine vorbereiteten Waren.
// Laufende Produktion: Werk am Eisenfeld (10..11 × 10..11): Miner (11, 10) → Schmelzer (12, 10) → Konstruktor
// (13, 10, Platten, 40 Ticks je Platte) → Band (14, 10) → Kurve (15, 10) → Werk-Depot (15, 11); 15 Platten/min
// (gemessen 448 in 18.000 Ticks).
// Norden am Kupferfeld (500..501 × 500..501): Miner (501, 500) → Schmelzer (501, 499, Kupferbarren, 20 Ticks je
// Barren) → Nord-Depot (500, 497); 30 Barren/min (gemessen 899), gespeist über die Überlandleitung vom Werk
// (Kohlegenerator 1.000 kW; Werk-Last 170 kW, Nord-Last 140 kW → 140 kW Übertragung).
// Frachtstrecke: Werk-Depot (15, 11) → Nord-Depot (500, 497) über einen freien Fahrweg (970 Zellen), ein LKW, Ware
// Eisenplatten; erste Entladung bei Tick 9.600 (100 Platten), 969 × 5 Ticks Fahrzeit je Richtung.
import { expect } from 'vitest'
import { createWorldSpec, flatIndex, type WorldSpec } from '../../src/core/world-spec'
import { add, catalog, type Kind } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { truck } from '../../src/data/vehicles'
import { encode } from '../../src/persistence/schema'
import { addRoute, addVehicle } from '../../src/simulation/freight'
import { gridLinkQuote, installGridLink } from '../../src/simulation/grid-links'
import { SessionWorld } from '../../src/simulation/objectives'
import { anchor } from '../../src/simulation/roads'
import { truckPose } from '../../src/simulation/truck-pose'
import type { Building, Route } from '../../src/simulation/world'

export const TWIN: WorldSpec = createWorldSpec({
  width: 512,
  depth: 512,
  seed: 7,
  generator: 'testflat',
  generatorVersion: 0,
  layout: 'testgrid',
})
/** 1 Tick ist 0,1 Spielsekunden; 18.000 Ticks sind 30 Spielminuten. */
export const TICK_RATE = 10
export const LONG_RUN = 18_000
/** Vorbereitete Startbestände (Betriebsmittel und Brennstoff, keine Waren). */
export const START = { battery_cell: 100, coal: 30 } as const
/** Feste Kamera für den Zustandsvergleich; sie ist Darstellung und wird nicht mitverglichen. */
export const CAMERA = { x: 8, y: 1.75, z: 8, pitch: 0.06, yaw: -1.6 }

type Cell = { x: number; z: number }
const aimAt = (x: number, z: number) => ({ x, z, range: 1, px: -1000, pz: -1000 })

export function run(w: SessionWorld, ticks: number, check?: (tick: number) => void) {
  for (let i = 0; i < ticks; i++) {
    w.step()
    check?.(w.tick)
  }
}
export function place(w: SessionWorld, kind: Kind, x: number, z: number, rotation = 0, left = false): Building {
  add(w.inventory, w.buildCost(kind, { x, z }))
  expect(w.place({ kind, x, z, rotation, left }, aimAt(x, z)), `${kind} ${x},${z}`).toBe('ok')
  return w.at(x, z)!
}
export function wire(w: SessionWorld, pole: Building, b: Building) {
  add(w.inventory, { copper_wire: w.wireCost(pole.id, b.id) })
  expect(w.connect(pole.id, b.id, 1), `${pole.kind}→${b.kind}`).toBe('ok')
}
const openRoad = (w: SessionWorld, x: number, z: number) =>
  ['ok', 'cost'].includes(w.check({ kind: 'road', x, z, rotation: 0, left: false }, aimAt(x, z)))
/** Kürzester freier Fahrweg zwischen zwei Anschlusszellen (BFS über die Karte der Welt). */
export function freeRoad(w: SessionWorld, start: Cell, end: Cell): Cell[] {
  const key = (c: Cell) => flatIndex(w.spec, 0, c.x, c.z)!,
    queue = [start],
    from = new Map<number, Cell | null>([[key(start), null]]),
    goal = key(end)
  for (const cell of queue) {
    if (key(cell) === goal) {
      const path = [cell]
      for (let prior = from.get(key(cell)); prior; prior = from.get(key(prior))) path.push(prior)
      return path.reverse()
    }
    for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) {
      const n = { x: cell.x + dx, z: cell.z + dz },
        k = flatIndex(w.spec, 0, n.x, n.z)
      if (k === null || from.has(k) || !openRoad(w, n.x, n.z)) continue
      from.set(k, cell)
      queue.push(n)
    }
  }
  throw Error('Kein freier Fahrweg zwischen den Depots')
}

export type Twin = ReturnType<typeof twin>
/**
 * Baut die Referenzwelt: zwei entfernte produzierende Betriebe (Werk und Norden), ein Frachtdepot je Seite mit
 * Fahrweg und LKW-Strecke sowie eine tatsächliche Überlandleitung zwischen den Masten. Alle Bauten, Kabel, Straßen,
 * die Strecke und die Leitung entstehen über die regulären Funktionen (`place`, `connect`, `addRoute`, `addVehicle`,
 * `installGridLink`). Zwei Aufrufe liefern zwei identische Welten.
 */
export function twin() {
  const w = new SessionWorld(true, 'industrial', TWIN)
  w.guide.enabled = false
  w.researched = [...implemented]
  w.work.stage = 3
  w.flags.gathered = w.flags.crafted = true
  // Werk: Eisenlinie am Eisenfeld, Ausgang nach Osten (Drehung 1); Band und Kurve führen ins Werk-Depot.
  const homeMiner = place(w, 'miner', 11, 10, 1)
  const homeSmelter = place(w, 'smelter', 12, 10, 1)
  expect(w.setRecipe(homeSmelter, 'smelt_iron')).toBe('ok')
  const homeConstructor = place(w, 'constructor', 13, 10, 1)
  expect(w.setRecipe(homeConstructor, 'make_plate')).toBe('ok')
  const homeBelt = place(w, 'belt', 14, 10, 1)
  const homeCurve = place(w, 'curve', 15, 10, 1, true)
  const homeDepot = place(w, 'freight_depot', 15, 11)
  const homePole = place(w, 'power_pole', 12, 11)
  const homeGenerator = place(w, 'coal_generator', 12, 12)
  for (const b of [homeMiner, homeSmelter, homeConstructor, homeGenerator]) wire(w, homePole, b)
  w.inventory.coal = START.coal
  expect(w.refuel(homeGenerator)).toBe('ok')
  // Norden: Kupferlinie am Kupferfeld, Ausgang nach Norden (Drehung 2) in das Nord-Depot (Drehung 2).
  const northMiner = place(w, 'miner', 501, 500, 2)
  const northSmelter = place(w, 'smelter', 501, 499, 2)
  expect(w.setRecipe(northSmelter, 'smelt_copper')).toBe('ok')
  const northDepot = place(w, 'freight_depot', 500, 497, 2)
  const northPole = place(w, 'power_pole', 499, 499)
  for (const b of [northMiner, northSmelter]) wire(w, northPole, b)
  // Tatsächliche Überlandleitung zwischen Werk und Norden (Kosten aus dem Angebot).
  const quote = gridLinkQuote(w, homePole.id, northPole.id)!
  add(w.inventory, quote.cost)
  expect(installGridLink(w, homePole.id, northPole.id)).toBe('ok')
  // Frachtstrecke: Werk-Depot → Nord-Depot über einen freien Fahrweg, ein LKW, Ware Eisenplatten.
  const road = freeRoad(w, anchor(homeDepot), anchor(northDepot))
  for (const c of road) place(w, 'road', c.x, c.z)
  homeDepot.input = { battery_cell: START.battery_cell }
  add(w.inventory, truck.cost)
  expect(addRoute(w, homeDepot.id, northDepot.id, 'iron_plate', null)).toBe('ok')
  const route: Route = w.routes[w.routes.length - 1]
  expect(addVehicle(w, route.id)).toBe('ok')
  w.inventory = {}
  const link = { home: homePole.id, north: northPole.id, distance: quote.distance, cable: quote.cost.cable }
  return {
    w,
    home: {
      miner: homeMiner, smelter: homeSmelter, constructor: homeConstructor, storage: homeDepot,
      belt: homeBelt, curve: homeCurve, pole: homePole, generator: homeGenerator, depot: homeDepot,
    },
    north: { miner: northMiner, smelter: northSmelter, storage: northDepot, pole: northPole, depot: northDepot },
    route,
    road: road.length,
    link,
  }
}

// V0.10 B01: Vergleichszustand in fester Reihenfolge, nach stabilen IDs geordnet. Enthalten ist alles
// Deterministische: Tick, Rohstoffe und Mengen, Gebäude mit Puffern/Aufträgen/Restzeiten/Brennstoffen/Speichern,
// Aufträge mit Reservierungen und Fracht, Strecken, Fahrzeuge mit Position, Netzflüsse, Versorgungsflags und
// Siedlungen. Ausgenommen sind ausschließlich Kamera und reine Darstellung (Spielerpose).
export type State = Record<string, unknown>
const byId = <T extends { id: number }>(list: readonly T[], extra?: (item: T) => Record<string, unknown>) =>
  Object.fromEntries(
    [...list].sort((a, b) => a.id - b.id).map((item) => [String(item.id), extra ? { ...item, ...extra(item) } : item]),
  )

export function stateOf(w: SessionWorld): State {
  const saved = JSON.parse(encode(w, CAMERA)),
    freights = saved.freight
  delete saved.player
  return {
    ...saved,
    buildings: byId(w.sorted()),
    freight: {
      ...freights,
      orders: byId(w.orders),
      routes: byId(w.routes),
      vehicles: byId(w.vehicles, (v) => ({ pose: truckPose(w, v, w.tick) })),
    },
    linkFlow: Object.fromEntries([...w.linkFlow].sort(([a], [b]) => a - b).map(([id, n]) => [String(id), n])),
    powered: Object.fromEntries(
      w
        .sorted()
        .filter((b) => catalog[b.kind].mw > 0 || ['generator', 'coal_generator', 'reactor', 'storage_bank'].includes(b.kind))
        .map((b) => [String(b.id), w.powered(b)]),
    ),
    settlements: Object.fromEntries(w.settlements.map((s) => [s.region, s])),
  }
}
function difference(a: unknown, b: unknown, path: string): string | null {
  if (Object.is(a, b)) return null
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return path || '(Wurzel)'
  if (Array.isArray(a) !== Array.isArray(b)) return path || '(Wurzel)'
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()
  for (const k of keys) {
    const next = path ? path + '.' + k : k
    if (!(k in a) || !(k in b)) return next
    const d = difference((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], next)
    if (d !== null) return d
  }
  return null
}
/** Erster Unterschied zweier Vergleichszustände desselben Ticks, z. B. `freight.orders.1.reservation.iron_plate`. */
export function firstDifference(tick: number, a: State, b: State): { tick: number; field: string } | null {
  const field = difference(a, b, '')
  return field === null ? null : { tick, field }
}

