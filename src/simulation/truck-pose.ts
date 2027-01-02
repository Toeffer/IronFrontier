import { placeBetween, wayTo } from '../core/planet-ground'
import { total } from '../data/catalog'
import { anchor, roadPath } from './roads'
import type { Vehicle, World } from './world'

// D-49 render pose of a truck at tick t (fractional allowed): cell centre in cell units and heading.
// The 3D view and the logistics map read the same function; the simulation stays authoritative.
// D-50: `behind` moves the pose back along the path by that many cells, so a wagon trails its locomotive.
export type TruckPose = { x: number; z: number; dx: number; dz: number; loaded: boolean }

export function truckPose(w: World, v: Vehicle, t: number, behind = 0): TruckPose {
  const r = w.routes.find((x) => x.id === v.route)!,
    src = w.buildings.get(r.source)!,
    dst = w.buildings.get(r.destination)!,
    path = roadPath(w, src, dst),
    o = v.order === null ? undefined : w.orders.find((x) => x.id === v.order),
    loaded = Boolean(o && total(o.cargo) > 0)
  // f: fraction of the path from source (0) to destination (1); back: driving from destination to source.
  let f = 0,
    back = false
  if (o?.status === 'unloading') f = 1
  else if (o?.status === 'transit') f = (t - o.departureTick!) / (o.arrivalTick! - o.departureTick!)
  else if (o?.status === 'returning') {
    f = (o.arrivalTick! - t) / o.travel
    back = true
  } else if (!o && v.arrivalTick !== null) {
    f = (v.arrivalTick - t) / (v.arrivalTick - v.departureTick!)
    back = true
  }
  f = Math.min(1, Math.max(0, f))
  // No road between the connections: park at the destination while unloading, else at the source (D-49).
  if (!path) {
    const c = anchor(f >= 1 ? dst : src)
    return { x: c.x + 0.5, z: c.z + 0.5, dx: 1, dz: 0, loaded }
  }
  // Clamped at the path ends: parked trains bunch at the station end (D-50).
  const steps = path.length - 1,
    sign = back ? -1 : 1,
    p = Math.min(steps, Math.max(0, f * steps - sign * behind)),
    i = Math.min(Math.floor(p), steps - 1),
    s = p - i,
    a = path[i],
    b = path[i + 1]
  // D-115: over a seam both cells lie on different charts; the heading is the one of the chart the vehicle is on.
  if (Math.abs(b.x - a.x) + Math.abs(b.z - a.z) > 1) {
    const cm = w.spec.cellMeters,
      from = { x: (a.x + 0.5) * cm, z: (a.z + 0.5) * cm },
      to = { x: (b.x + 0.5) * cm, z: (b.z + 0.5) * cm },
      at = placeBetween(w.spec, from, to, s),
      way = wayTo(w.spec, at, s < 0.5 ? to : from),
      turn = s < 0.5 ? sign : -sign
    return { x: at.x / cm, z: at.z / cm, dx: way.dx * turn, dz: way.dz * turn, loaded }
  }
  return {
    x: a.x + (b.x - a.x) * s + 0.5,
    z: a.z + (b.z - a.z) * s + 0.5,
    dx: (b.x - a.x) * sign,
    dz: (b.z - a.z) * sign,
    loaded,
  }
}
