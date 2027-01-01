import { sphereOf, wayTo } from '../core/planet-ground'
import { TERRAIN_VERSION, deposits, fluidDeposits } from '../core/terrain'
import { buildable, waterCell } from '../core/terrain-access'
import { natural, inBounds, LEGACY_WORLD, type WorldSpec } from '../core/world-spec'
import { catalog } from '../data/catalog'
import { regionIds, regionOf, regionsFor, startZone, type Region } from '../data/regions'
import { techs } from '../data/tech'
import { isDepot } from '../data/vehicles'
import { anchor, roadPath } from '../simulation/roads'
import type { RegionOverview } from '../simulation/planet'
import { powerText } from '../simulation/energy'
import { routeQuota, vehicleCount, vehicleLabel, vehicleState } from '../simulation/freight'
import { footprint, type Route, type Waypoint, type World } from '../simulation/world'
import { tripState, tripText } from '../simulation/exploration-trip'
import { truckPose } from '../simulation/truck-pose'
import { settlementStage, settlementStages } from '../simulation/settlement'

// Buildable land as one rect per run of cells; rows with the same run merge into one rect, so no seams show.
// V0.10 A11: Breite, Tiefe und Bauregel kommen aus der Weltbeschreibung; je Welt einmal gebaut (WeakMap).
const landCache = new WeakMap<WorldSpec, { x0: number; z0: number; svg: string }>()
/** What the map shows: the whole world, on a planet (D-114) the chart the player stands on. */
type MapArea = { x0: number; z0: number; x1: number; z1: number }
export function mapArea(spec: WorldSpec, player: { x: number; z: number }): MapArea {
  const planet = sphereOf(spec)
  if (!planet) return { x0: 0, z0: 0, x1: spec.width, z1: spec.depth }
  const side = planet.side / spec.cellMeters,
    x0 = Math.floor(player.x / side) * side,
    z0 = Math.floor(player.z / side) * side
  return { x0, z0, x1: x0 + side, z1: z0 + side }
}
function landRects(spec: WorldSpec, { x0, z0, x1, z1 }: MapArea) {
  const hit = landCache.get(spec)
  if (hit?.x0 === x0 && hit.z0 === z0) return hit.svg
  const runs = (z: number) => {
    const keys: string[] = []
    for (let x = x0; x < x1; x++) {
      if (!buildable(spec, x, z)) continue
      const start = x
      while (x + 1 < x1 && buildable(spec, x + 1, z)) x++
      keys.push(start + ':' + (x - start + 1))
    }
    return keys
  }
  const open = new Map<string, number>(),
    rects: string[] = []
  for (let z = z0; z <= z1; z++) {
    const now = z < z1 ? runs(z) : []
    for (const [key, top] of open)
      if (!now.includes(key)) {
        const [x, w] = key.split(':')
        rects.push('<rect x="' + x + '" y="' + top + '" width="' + w + '" height="' + (z - top) + '"/>')
        open.delete(key)
      }
    for (const key of now) if (!open.has(key)) open.set(key, z)
  }
  const land = rects.join('')
  landCache.set(spec, { x0, z0, svg: land })
  return land
}

// V0.10 A11: gemeinsame Umrechnung für Darstellung und Klick. Die Karte zeichnet in Feldern (viewBox 0 0 width depth) in
// einer Gruppe, die Norden (+z) nach oben dreht (D-97); ein Punkt dieser Gruppe wird mit derselben Grenze zur Zelle.
export function mapCell(spec: WorldSpec, x: number, z: number): { x: number; z: number } | null {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null
  const cx = Math.floor(x),
    cz = Math.floor(z)
  return inBounds(spec, cx, cz) ? { x: cx, z: cz } : null
}

// 0.9.9-C (D-74): switchable map layers; roads, depots, vehicles, regions, waypoints and the player always show.
export type MapLayer = 'power' | 'goods' | 'rail' | 'deposits' | 'settlement' | 'warnings'
export const mapLayers: [MapLayer, string][] = [
  ['power', 'Strom'], ['goods', 'Warenfluss'], ['rail', 'Schienen'], ['deposits', 'Vorkommen'], ['settlement', 'Siedlung'], ['warnings', 'Warnungen'],
]
const allLayers: ReadonlySet<MapLayer> = new Set(mapLayers.map(([k]) => k))

// The settlement layer reads hubs and populations; World has no settlements, the session world does.
type MapWorld = World & { settlements?: { hub: number | null; population: number }[] }

// D-97: the map group is flipped so north is up; a label is flipped back at its anchor.
const label = (x: number, z: number, size: number, fill: string, text: string) =>
  '<text transform="translate(' + x + ' ' + z + ') scale(1 -1)" font-size="' + size + '" fill="' + fill + '">' + text + '</text>'

// 0.9.9-C (D-74): numbered waypoint marks; the first (active) one is white and larger.
function waypointMarks(list: readonly Waypoint[]) {
  return list
    .map((p, i) =>
      '<g data-waypoint="' + i + '"><circle cx="' + (p.x + 0.5) + '" cy="' + (p.z + 0.5) + '" r="' + (i ? 0.9 : 1.2) + '" fill="' +
      (i ? '#ffbd69' : '#ffffff') + '" stroke="#0b1012" stroke-width="0.2"/>' + label(p.x + 1.7, p.z, 1.6, '#ffffff', escapeText(p.label)) + '</g>')
    .join('')
}

function escapeText(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

// V0.10 G05: Erkundungsfahrt im Kartenfenster — Status, „Erkundungsfahrt starten“ (zum aktiven Wegpunkt) und
// „Rückkehr anordnen“ (vorzeitig umkehren). Der Wagen startet auf der Spielerzelle; eine Batteriezelle je 100 Schritte.
export function tripPanel(w: World) {
  const t = w.trip
  if (!natural(w.spec)) return '<p class="machine-note">Diese Karte ist vollständig erkundet.</p>'
  if (!t)
    return (
      '<p class="machine-note">' +
      (w.waypoints.length
        ? 'Erkundungswagen fährt zum aktiven Wegpunkt und zurück; unterwegs deckt er die Karte auf (eine Batteriezelle je 100 Wegschritte).'
        : 'Zuerst einen Wegpunkt auf der Karte setzen; der Erkundungswagen fährt dann hin und zurück.') +
      '</p>' +
      (w.waypoints.length ? '<button data-act="trip/go">Erkundungsfahrt starten</button>' : '')
    )
  return (
    '<p class="machine-note" id="trip-state">' +
    tripText(w) +
    ' · Zelle ' +
    tripState(t).cell.x +
    ', ' +
    tripState(t).cell.z +
    '</p>' +
    (t.phase === 'out' ? '<button data-act="trip/back">Rückkehr anordnen</button>' : '')
  )
}

// 0.9.9-C (D-74): the waypoint list under the map; the first one is the HUD target.
export function waypointList(list: readonly Waypoint[], spec: WorldSpec = LEGACY_WORLD) {
  if (!list.length) return '<p class="machine-note">Klick auf die Karte setzt einen Wegpunkt (höchstens acht).</p>'
  return '<ul class="plan-list">' + list.map((p, i) =>
    '<li><b>' + escapeText(p.label) + '</b> · ' + (p.x * spec.cellMeters) + ' m, ' + (p.z * spec.cellMeters) + ' m' + (i ? '' : ' · Ziel im HUD') + ' ' +
    (i ? '<button data-act="waypoint-go/' + i + '">Ansteuern</button>' : '') +
    '<button data-act="waypoint-remove/' + i + '">Löschen</button></li>').join('') + '</ul>'
}

// 0.9.9-C (D-74): HUD line to the active waypoint: arrow relative to the view (north up in the overhead view) and metres.
const arrows = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖']
export function waypointHint(pose: { x: number; z: number; yaw: number }, p: Waypoint, overhead: boolean, spec: WorldSpec = LEGACY_WORLD) {
  const { dx, dz } = wayTo(spec, pose, { x: (p.x + 0.5) * spec.cellMeters, z: (p.z + 0.5) * spec.cellMeters }),
    distance = Math.hypot(dx, dz)
  if (distance < 4) return '● ' + p.label + ' · erreicht'
  const sector = Math.round((Math.atan2(dx, dz) - (overhead ? 0 : pose.yaw)) / (Math.PI / 4))
  return arrows[((sector % 8) + 8) % 8] + ' ' + p.label + ' · ' + Math.round(distance) + ' m'
}

// V0.10 H02: Wasser neuer Welten auf der Karte, nur in aufgedeckten Zellen; je Aufdeckungsstand einmal gebaut.
const waterCache = new WeakMap<object, { revealed: number; area: string; svg: string }>()
function waterRects(w: World, { x0, z0, x1, z1 }: MapArea) {
  const e = w.exploration,
    area = x0 + ':' + z0,
    hit = waterCache.get(e)
  if (hit?.revealed === e.revealedCount && hit.area === area) return hit.svg
  let svg = ''
  for (let z = z0; z < z1; z++)
    for (let x = x0; x < x1; x++) {
      const start = x
      while (x < x1 && e.seen(x, z) && waterCell(w.spec, x, z)) x++
      if (x > start) svg += '<rect x="' + start + '" y="' + z + '" width="' + (x - start) + '" height="1"/>'
    }
  waterCache.set(e, { revealed: e.revealedCount, area, svg })
  return svg
}

// V0.10 G01: Kartennebel für neue Welten — Zellenläufe unbekannter Flächen je Zeile, damit die Karte auch bei
// 512 × 512 Feldern klein bleibt. Bestandskarten sind vollständig entdeckt (G00) und behalten die alte Übersicht.
function fogRects(exploration: { seen(x: number, z: number): boolean }, { x0, z0, x1, z1 }: MapArea) {
  let out = ''
  for (let z = z0; z < z1; z++) {
    let start = -1
    for (let x = x0; x <= x1; x++) {
      const hidden = x < x1 && !exploration.seen(x, z)
      if (hidden) {
        if (start < 0) start = x
      } else if (start >= 0) {
        out += '<rect x="' + start + '" y="' + z + '" width="' + (x - start) + '" height="1"/>'
        start = -1
      }
    }
  }
  return out
}

// D-49 logistics map in cell units (viewBox 0 0 width depth of the world, V0.10 A11):
// regions, buildings, roads, depots, rails, trucks, trains and the player.
export function logisticsMap(w: MapWorld, player: { x: number; z: number; yaw: number }, unlocked: readonly Region[], layers = allLayers) {
  const spec = w.spec,
    area = mapArea(spec, player)
  let faint = '',
    roads = '',
    rails = '',
    depots = ''
  for (const b of w.sorted()) {
    const size = catalog[b.kind].size
    if (b.kind === 'road') {
      for (const c of footprint(b)) roads += '<rect x="' + c.x + '" y="' + c.z + '" width="1" height="1"/>'
    } else if (b.kind === 'rail_track') {
      rails += '<rect x="' + b.x + '" y="' + b.z + '" width="1" height="1"/>'
    } else if (b.kind === 'rail_signal') {
      // 0.9.9-B (D-74): a signal is a track cell with a red dot.
      rails += '<rect x="' + b.x + '" y="' + b.z + '" width="1" height="1"/><circle fill="#d9534f" cx="' + (b.x + 0.5) + '" cy="' + (b.z + 0.5) + '" r="0.35"/>'
    } else if (b.kind === 'rail_crossing') {
      // D-50: a crossing is road and rail at once: the road cell with a light rail cross.
      roads += '<rect x="' + b.x + '" y="' + b.z + '" width="1" height="1"/>'
      rails +=
        '<rect x="' + (b.x + 0.375) + '" y="' + b.z + '" width="0.25" height="1"/>' +
        '<rect x="' + b.x + '" y="' + (b.z + 0.375) + '" width="1" height="0.25"/>'
    } else if (isDepot(b.kind)) {
      const a = anchor(b),
        rail = b.kind === 'rail_station'
      depots +=
        '<rect fill="' + (rail ? '#5fb8a8' : '#ffbd69') + '" x="' + b.x + '" y="' + b.z + '" width="' + size + '" height="' + size + '"/>' +
        label(b.x + 0.2, b.z + size - 1.2, 1.4, '#1b1f22', '#' + b.id) +
        '<circle fill="#1b1f22" cx="' + (a.x + 0.5) + '" cy="' + (a.z + 0.5) + '" r="0.3"/>'
    } else faint += '<rect x="' + b.x + '" y="' + b.z + '" width="' + size + '" height="' + size + '"/>'
  }
  // D-51: a route below 90 % of its target draws its line in the warning color.
  // 0.9.9-C (D-74): every route is a line on the goods layer; late, locked and pathless routes are warnings.
  let late = '',
    flows = ''
  for (const r of w.routes) {
    const src = w.buildings.get(r.source)!,
      dst = w.buildings.get(r.destination)!,
      a = anchor(src),
      b = anchor(dst),
      xy = 'x1="' + (a.x + 0.5) + '" y1="' + (a.z + 0.5) + '" x2="' + (b.x + 0.5) + '" y2="' + (b.z + 0.5) + '"'
    flows += '<line ' + xy + ' stroke="#8fd3c8" stroke-width="0.25" stroke-opacity="0.8"/>'
    const q = routeQuota(w, r).quota
    if (r.locked || !roadPath(w, src, dst)) late += '<line ' + xy + ' stroke="#d9534f" stroke-width="0.4" stroke-dasharray="1 0.6"/>'
    else if (q !== null && q < 0.9) late += '<line ' + xy + ' stroke="#f2b34e" stroke-width="0.4"/>'
  }
  let power = '',
    homes = ''
  for (const b of w.sorted()) {
    if (b.kind === 'power_pole') power += '<circle cx="' + (b.x + 0.5) + '" cy="' + (b.z + 0.5) + '" r="0.35"/>'
    else if (b.kind === 'supply_hub' || b.kind === 'housing_module') {
      const size = catalog[b.kind].size
      homes += '<rect x="' + b.x + '" y="' + b.z + '" width="' + size + '" height="' + size + '"/>'
    }
  }
  for (const s of w.settlements ?? []) {
    const hub = s.hub === null ? undefined : w.buildings.get(s.hub)
    if (hub) homes += label(hub.x, hub.z + catalog[hub.kind].size + 0.4, 1.6, '#e8e2d0', s.population + ' Einw.')
  }
  const on = (layer: MapLayer, svg: string) => (layers.has(layer) ? '<g data-layer="' + layer + '">' + svg + '</g>' : '')
  const trucks = w.vehicles
    .map((v) => {
      const p = truckPose(w, v, w.tick)
      // D-50: a train is one square marker at its locomotive; loaded trains are filled.
      if (v.wagons)
        return (
          '<rect data-vehicle="' + v.id + '" x="' + (p.x - 0.5) + '" y="' + (p.z - 0.5) + '" width="1" height="1" ' +
          (p.loaded ? 'fill="#ffbd69" stroke="#0b1012" stroke-width="0.15"' : 'fill="none" stroke="#ffbd69" stroke-width="0.3"') +
          '/>'
        )
      return (
        '<circle data-vehicle="' + v.id + '" cx="' + p.x + '" cy="' + p.z + '" r="0.7" ' +
        (p.loaded ? 'fill="#53ffc6" stroke="#0b1012" stroke-width="0.15"' : 'fill="none" stroke="#53ffc6" stroke-width="0.3"') +
        '/>'
      )
    })
    .join('')
  // V0.9 (D-63): deposits from the terrain data of this version; a locked region is veiled, its deposits stay visible under the veil.
  // V0.10 A11: die Bestandslisten gehören zum Generator 'terrain'; auf einer anderen Welt und außerhalb der Karte bleiben sie leer.
  let ores = '',
    liquids = ''
  if (spec.generator === 'terrain')
    for (const d of deposits) if (d.since <= TERRAIN_VERSION) for (const [x, z] of d.cells) {
      if (inBounds(spec, x, z)) ores += '<rect x="' + x + '" y="' + z + '" width="1" height="1"/>'
    }
  if (spec.generator === 'terrain')
    for (const d of fluidDeposits) if (d.since <= TERRAIN_VERSION) for (const [x, z] of d.cells) {
      if (inBounds(spec, x, z)) liquids += '<rect x="' + x + '" y="' + z + '" width="1" height="1"/>'
    }
  // V0.10 G01: auf neuen Welten zeigt die Vorkommen-Ebene nur bekannte Lagerstätten (G00). Ein unbekanntes Vorkommen
  // bleibt auch beim Umschalten der Ebenen verborgen; Bestandskarten behalten ihre festen Vorkommen (oben).
  if (natural(spec))
    for (const c of w.exploration.knownCells()) if (inBounds(spec, c.x, c.z)) ores += '<rect x="' + c.x + '" y="' + c.z + '" width="1" height="1"/>'
  if (natural(spec)) {
    liquids = waterRects(w, area)
    for (const c of w.exploration.knownOil()) ores += '<rect data-oil="1" fill="#17130f" x="' + c.x + '" y="' + c.z + '" width="1" height="1"/>'
  }
  const fog = natural(spec) ? fogRects(w.exploration, area) : ''
  let veil = '',
    borders = ''
  const table = regionsFor(spec)
  for (const r of regionIds) {
    const g = table[r],
      box = 'x="' + g.x0 + '" y="' + g.z0 + '" width="' + (g.x1 - g.x0 + 1) + '" height="' + (g.z1 - g.z0 + 1) + '"'
    if (!unlocked.includes(r)) {
      // The open square around the start (D-95) is cut out of the veil.
      const s = startZone(spec),
        z0 = s && Math.max(s.z0, g.z0)
      veil += '<path fill="#2b3134" fill-opacity="0.6" fill-rule="evenodd" d="M' + g.x0 + ' ' + g.z0 + 'H' + (g.x1 + 1) + 'V' + (g.z1 + 1) + 'H' + g.x0 + 'z' +
        (s ? 'M' + s.x0 + ' ' + z0 + 'H' + (s.x1 + 1) + 'V' + (s.z1 + 1) + 'H' + s.x0 + 'z' : '') + '"/>'
    }
    borders +=
      '<rect fill="none" stroke="#e8e2d0" stroke-width="0.4" stroke-dasharray="1 1" ' + box + '/>' +
      label(g.x0 + 2, g.z1 - 2, 2.6, '#e8e2d0', g.label) +
      (unlocked.includes(r) ? '' : label(g.x0 + 2, g.z1 - 6, 3, '#e8e2d0', 'gesperrt'))
  }
  const cables = w.gridLinks.map(({ a, b, enabled }) => {
    const start = w.buildings.get(a)!, end = w.buildings.get(b)!
    const x = start.x + 0.5, y = start.z + 0.5, u = end.x + 0.5, v = end.z + 0.5
    return '<g stroke="' + (enabled ? '#5ff3e3' : '#979f9c') + '" stroke-width="0.5" fill="#143a40">' +
      '<title>Überlandleitung #' + a + ' ↔ #' + b + '</title><path d="M' + x + ' ' + y + ' L' + u + ' ' + v +
      '" stroke-dasharray="1.4 0.6"/><circle cx="' + x + '" cy="' + y + '" r="0.85"/><circle cx="' + u + '" cy="' + v + '" r="0.85"/></g>'
  }).join('')
  const fx = Math.sin(player.yaw),
    fz = Math.cos(player.yaw),
    tip = [player.x + fx * 1.1, player.z + fz * 1.1],
    left = [player.x - fx * 0.6 - fz * 0.5, player.z - fz * 0.6 + fx * 0.5],
    right = [player.x - fx * 0.6 + fz * 0.5, player.z - fz * 0.6 - fx * 0.5]
  return (
    '<svg role="img" aria-label="Planetenkarte" viewBox="' + area.x0 + ' ' + (spec.depth - area.z1) + ' ' + (area.x1 - area.x0) + ' ' + (area.z1 - area.z0) + '" style="width:100%;max-width:640px;height:auto;display:block">' +
    '<g transform="translate(0 ' + spec.depth + ') scale(1 -1)">' +
    '<rect width="' + spec.width + '" height="' + spec.depth + '" fill="#2b3134"/>' +
    '<g fill="#c8cfbf" shape-rendering="crispEdges">' + landRects(spec, area) + '</g>' +
    '<g fill="#7b8790" fill-opacity="0.45">' + faint + '</g>' +
    '<g fill="#273239">' + roads + '</g>' +
    on('rail', '<g fill="#a9b2b8">' + rails + '</g>') +
    on('settlement', '<g fill="#9bd36a">' + homes + '</g>') +
    '<g>' + depots + '</g>' +
    on('goods', flows) +
    on('warnings', late) +
    on('deposits', '<g fill="#8a5a2b">' + ores + '</g><g fill="#2f7fb8">' + liquids + '</g>') +
    (fog ? '<g data-fog="1" fill="#141a1d" fill-opacity="0.78" shape-rendering="crispEdges">' + fog + '</g>' : '') +
    veil +
    borders +
    on('power', cables + '<g fill="#5ff3e3">' + power + '</g>') +
    trucks +
    waypointMarks(w.waypoints) +
    (w.trip
      ? '<g data-trip="1"><circle cx="' +
        (tripState(w.trip).cell.x + 0.5) +
        '" cy="' +
        (tripState(w.trip).cell.z + 0.5) +
        '" r="0.85" fill="#ffbd69" stroke="#0b1012" stroke-width="0.15"/></g>'
      : '') +
    '<polygon fill="#ffffff" points="' + [tip, left, right].map((q) => q.join(',')).join(' ') + '"/>' +
    '</g></svg>'
  )
}

// D-51: the Soll, Ist and Quote line of a route; below 90 % the line is in the warning color.
export function dispatchLine(w: World, r: Route) {
  const q = routeQuota(w, r),
    soll = r.target === null ? 'Soll –' : 'Soll ' + r.target + '/min'
  if (!q.minutes) return soll + ' · misst noch'
  const line =
    soll + ' · Ist ' + q.perMinute.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '/min' +
    (q.quota === null ? '' : ' · Quote ' + Math.round(q.quota * 100) + ' %')
  return q.quota !== null && q.quota < 0.9 ? '<span style="color:var(--amber)">' + line + '</span>' : line
}

// V0.9 (D-63): one block per region: name and state, the resources, and for an open region the figures line. Only the structure is
// rendered here; regionFigures sets the figures line as text, so a click on a travel button survives the 500 ms refresh.
export function regionRows(overviews: Record<Region, RegionOverview>, unlocked: readonly Region[], current: Region, spec: WorldSpec = LEGACY_WORLD) {
  const table = regionsFor(spec)
  return (
    '<ul class="plan-list">' +
    regionIds
      .map((r) => {
        const open = unlocked.includes(r),
          here = r === current,
          // V0.9 (D-62): a locked region is listed with the tech that opens it, without a travel button.
          state = !open
            ? 'gesperrt · ' + techs[table[r].unlock!].label
            : '<button data-act="travel/' + r + '"' + (here ? ' disabled' : '') + '>' + (here ? 'Hier' : 'Hinreisen') + '</button>'
        return (
          '<li data-region="' + r + '"><div><strong>' + table[r].label + '</strong> · ' + state + '</div>' +
          '<div>Vorkommen: ' + (overviews[r].resources.join(', ') || (natural(spec) ? 'noch unbekannt' : 'keine')) + '</div>' +
          (open ? '<div data-figure="summary"></div>' : '') +
          (overviews[r].settlement ? '<div data-figure="settlement"></div>' : '') +
          '</li>'
        )
      })
      .join('') +
    '</ul>'
  )
}

// V0.9 (D-63): the figures line of an open region; depots and stations only when there are some.
const fmt = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 })
const fmt1 = (n: number) => n.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
export function regionFigures(o: RegionOverview) {
  const count = (n: number, one: string, many: string) => n + ' ' + (n === 1 ? one : many)
  return [
    o.buildings + ' Gebäude',
    ...(o.depots ? [count(o.depots, 'Depot', 'Depots')] : []),
    ...(o.stations ? [count(o.stations, 'Bahnhof', 'Bahnhöfe')] : []),
    'Strom ' + (o.power.spec.unit === 'MW' ? fmt(o.power.generation) + ' / ' + fmt(o.power.demand) + ' MW'
      : powerText(o.power.generation, o.power.spec) + ' / ' + powerText(o.power.demand, o.power.spec)),
    o.goods.length ? o.goods.map((g) => g.label + ' ' + fmt1(g.perMin) + '/min').join(', ') : 'keine Produktion',
  ].join(' · ')
}

// V0.9 (D-64): the settlement line of a region with a settlement, then one line per good without a supply route.
// Set as HTML by game.ts; the texts are fixed German strings, no user input.
export function regionSettlement(r: Region, o: RegionOverview, spec: WorldSpec = LEGACY_WORLD) {
  if (!o.settlement) return ''
  const lines = ['Siedlung: ' + o.settlement.population + ' Einwohner · ' + settlementStages[settlementStage(o.settlement.population)].label, ...o.settlement.missing.map((g) => 'Keine Strecke liefert ' + g + ' zur Siedlung ' + regionsFor(spec)[r].label)]
  return lines.map((line) => '<div>' + line + '</div>').join('')
}

// The accessible version of the map: routes, trucks and their state.
export function logisticsList(w: World) {
  if (!w.routes.length) return '<p>Noch keine Strecken. Lege sie im Inspektor eines Depots an.</p>'
  const dispatch = w.routes.filter((r) => r.target !== null),
    late = dispatch.filter((r) => {
      const q = routeQuota(w, r).quota
      return q !== null && q < 0.9
    }).length
  const table = regionsFor(w.spec)
  return (
    (dispatch.length ? '<p>Regionale Versorgung: ' + dispatch.length + ' Strecken mit Soll, davon ' + late + ' unter 90 %</p>' : '') +
    '<ul class="plan-list">' +
    w.routes
      .map((r) => {
        const src = w.buildings.get(r.source)!,
          dst = w.buildings.get(r.destination)!
        return (
          '<li>Strecke #' + r.id + ' · ' + table[regionOf(src.x, src.z, w.spec)].label + ' → ' + table[regionOf(dst.x, dst.z, w.spec)].label +
          (r.every !== null ? ' · Takt ' + r.every / 10 + ' s' : '') + ' · ' +
          vehicleCount(src.kind === 'rail_station', w.vehicles.filter((v) => v.route === r.id).length) +
          ' · ' + dispatchLine(w, r) + '</li>'
        )
      })
      .join('') +
    w.vehicles.map((v) => '<li>' + vehicleLabel(v) + ' · ' + vehicleState(w, v) + '</li>').join('') +
    '</ul>'
  )
}
