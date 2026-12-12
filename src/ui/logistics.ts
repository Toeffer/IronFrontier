import { DEPTH, WIDTH, buildable } from '../core/terrain'
import { catalog } from '../data/catalog'
import { regionIds, regionOf, regions, type Region } from '../data/regions'
import { techs } from '../data/tech'
import { anchor } from '../simulation/roads'
import { routeQuota, vehicleCount, vehicleLabel, vehicleState } from '../simulation/freight'
import { footprint, type Route, type World } from '../simulation/world'
import { truckPose } from '../simulation/truck-pose'

// Buildable land as one rect per run of cells; rows with the same run merge into one rect, so no seams show.
// It never changes, so it is built once.
let land = ''
function landRects() {
  if (land) return land
  const runs = (z: number) => {
    const keys: string[] = []
    for (let x = 0; x < WIDTH; x++) {
      if (!buildable(x, z)) continue
      const start = x
      while (x + 1 < WIDTH && buildable(x + 1, z)) x++
      keys.push(start + ':' + (x - start + 1))
    }
    return keys
  }
  const open = new Map<string, number>(),
    rects: string[] = []
  for (let z = 0; z <= DEPTH; z++) {
    const now = z < DEPTH ? runs(z) : []
    for (const [key, top] of open)
      if (!now.includes(key)) {
        const [x, w] = key.split(':')
        rects.push('<rect x="' + x + '" y="' + top + '" width="' + w + '" height="' + (z - top) + '"/>')
        open.delete(key)
      }
    for (const key of now) if (!open.has(key)) open.set(key, z)
  }
  return (land = rects.join(''))
}

// D-49 logistics map in cell units (viewBox 0 0 96 64): regions, buildings, roads, depots, rails, trucks, trains and the player.
export function logisticsMap(w: World, player: { x: number; z: number; yaw: number }) {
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
    } else if (b.kind === 'rail_crossing') {
      // D-50: a crossing is road and rail at once: the road cell with a light rail cross.
      roads += '<rect x="' + b.x + '" y="' + b.z + '" width="1" height="1"/>'
      rails +=
        '<rect x="' + (b.x + 0.375) + '" y="' + b.z + '" width="0.25" height="1"/>' +
        '<rect x="' + b.x + '" y="' + (b.z + 0.375) + '" width="1" height="0.25"/>'
    } else if (b.kind === 'freight_depot' || b.kind === 'rail_station') {
      const a = anchor(b),
        rail = b.kind === 'rail_station'
      depots +=
        '<rect fill="' + (rail ? '#5fb8a8' : '#ffbd69') + '" x="' + b.x + '" y="' + b.z + '" width="' + size + '" height="' + size + '"/>' +
        '<text x="' + (b.x + 0.2) + '" y="' + (b.z + 1.2) + '" font-size="1.4" fill="#1b1f22">#' + b.id + '</text>' +
        '<circle fill="#1b1f22" cx="' + (a.x + 0.5) + '" cy="' + (a.z + 0.5) + '" r="0.3"/>'
    } else faint += '<rect x="' + b.x + '" y="' + b.z + '" width="' + size + '" height="' + size + '"/>'
  }
  // D-51: a route below 90 % of its target draws its line in the warning color.
  let late = ''
  for (const r of w.routes) {
    const q = routeQuota(w, r).quota
    if (q === null || q >= 0.9) continue
    const a = anchor(w.buildings.get(r.source)!),
      b = anchor(w.buildings.get(r.destination)!)
    late += '<line x1="' + (a.x + 0.5) + '" y1="' + (a.z + 0.5) + '" x2="' + (b.x + 0.5) + '" y2="' + (b.z + 0.5) + '" stroke="#f2b34e" stroke-width="0.4"/>'
  }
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
  const fx = Math.sin(player.yaw),
    fz = Math.cos(player.yaw),
    tip = [player.x + fx * 1.1, player.z + fz * 1.1],
    left = [player.x - fx * 0.6 - fz * 0.5, player.z - fz * 0.6 + fx * 0.5],
    right = [player.x - fx * 0.6 + fz * 0.5, player.z - fz * 0.6 - fx * 0.5]
  return (
    '<svg role="img" aria-label="Logistikkarte" viewBox="0 0 96 96" style="width:100%;max-width:640px;height:auto;display:block">' +
    '<rect width="96" height="96" fill="#2b3134"/>' +
    '<g fill="#c8cfbf" shape-rendering="crispEdges">' + landRects() + '</g>' +
    '<g fill="#7b8790" fill-opacity="0.45">' + faint + '</g>' +
    '<g fill="#273239">' + roads + '</g>' +
    '<g fill="#a9b2b8">' + rails + '</g>' +
    '<g>' + depots + '</g>' +
    '<g>' + late + '</g>' +
    '<line x1="64" y1="0" x2="64" y2="64" stroke="#e8e2d0" stroke-width="0.4" stroke-dasharray="1 1"/>' +
    '<line x1="0" y1="64" x2="96" y2="64" stroke="#e8e2d0" stroke-width="0.4" stroke-dasharray="1 1"/>' +
    '<text x="2" y="3" font-size="2.6" fill="#e8e2d0">Werk</text>' +
    '<text x="66" y="3" font-size="2.6" fill="#e8e2d0">Ostregion</text>' +
    '<text x="2" y="67" font-size="2.6" fill="#e8e2d0">Nordregion</text>' +
    trucks +
    '<polygon fill="#ffffff" points="' + [tip, left, right].map((q) => q.join(',')).join(' ') + '"/>' +
    '</svg>'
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

// V0.9 (D-61): one row per unlocked region with its building count and the travel button; the current region is disabled.
export function regionRows(w: World, unlocked: readonly Region[], current: Region) {
  return (
    '<ul class="plan-list">' +
    regionIds
      .map((r) => {
        // V0.9 (D-62): a locked region is listed with the tech that opens it, without a travel button.
        if (!unlocked.includes(r)) return '<li>' + regions[r].label + ' · gesperrt · ' + techs.regional_mapping.label + '</li>'
        const count = [...w.buildings.values()].filter((b) => regionOf(b.x, b.z) === r).length,
          here = r === current
        return (
          '<li>' + regions[r].label + ' · ' + count + ' Gebäude · <button data-act="travel/' + r + '"' + (here ? ' disabled' : '') + '>' + (here ? 'Hier' : 'Hinreisen') + '</button></li>'
        )
      })
      .join('') +
    '</ul>'
  )
}

// The accessible version of the map: routes, trucks and their state.
export function logisticsList(w: World) {
  if (!w.routes.length) return '<p>Noch keine Strecken. Lege sie im Inspektor eines Depots an.</p>'
  const dispatch = w.routes.filter((r) => r.target !== null),
    late = dispatch.filter((r) => {
      const q = routeQuota(w, r).quota
      return q !== null && q < 0.9
    }).length
  return (
    (dispatch.length ? '<p>Regionale Versorgung: ' + dispatch.length + ' Strecken mit Soll, davon ' + late + ' unter 90 %</p>' : '') +
    '<ul class="plan-list">' +
    w.routes
      .map((r) => {
        const src = w.buildings.get(r.source)!,
          dst = w.buildings.get(r.destination)!
        return (
          '<li>Strecke #' + r.id + ' · ' + regions[regionOf(src.x, src.z)].label + ' → ' + regions[regionOf(dst.x, dst.z)].label +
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
