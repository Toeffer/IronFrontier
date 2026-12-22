import type { Kind } from '../data/catalog'
import { Rig, type Draw } from './pilot-kit'

// Design pilot: roads and tracks (all below 0.2 m, vehicles roll over them) and the vehicles, nose towards +z.
const road: Draw = (r) => {
  r.box(3.98, 0.06, 3.98, 0, 0.03, 0, 'concrete', 0)
  r.box(3.98, 0.04, 3.98, 0, 0.08, 0, 'dark', 0)
  for (const s of [-1.9, 1.9]) {
    r.box(0.1, 0.05, 3.98, s, 0.105, 0, 'plate', 0)
    r.box(3.98, 0.05, 0.1, 0, 0.105, s, 'plate', 0)
  }
  if (!r.far) for (const x of [-1.76, 1.76]) for (const z of [-1.76, 1.76]) r.box(0.12, 0.05, 0.12, x, 0.115, z, 'yellow', 0)
}
// The rails of one axis; the variant names it: along z (''), along x ('X') or both ('C').
function axes(r: Rig, variant: string, fn: () => void) {
  if (variant !== 'X') fn()
  if (variant) r.at(0, 0, 0, 1, fn)
}
function rails(r: Rig, y: number, h: number) {
  for (const s of [-0.6, 0.6]) {
    r.box(0.08, h, 3.98, s, y, 0, 'chrome', 0)
    if (!r.far) r.box(0.2, 0.02, 3.98, s, y - h / 2, 0, 'graphite', 0)
  }
}
const track: Draw = (r, _left, variant) => {
  r.taper(0, 0, [[0, 3.98, 3.98, 0], [0.03, 3.98, 3.98, 0], [0.07, 3.8, 3.8, 0]], 'plate')
  axes(r, variant, () => {
    rails(r, 0.155, 0.07)
    for (const z of [-1.6, -0.8, 0, 0.8, 1.6]) {
      r.box(2.1, 0.06, 0.26, 0, 0.095, z, 'graphite', 0.02)
      if (!r.far) for (const s of [-0.6, 0.6]) r.box(0.32, 0.03, 0.18, s, 0.13, z, 'orange', 0)
    }
  })
}
const signal: Draw = (r, left, variant) => {
  track(r, left, variant)
  r.taper(1.6, 1.6, [[0, 0.62, 0.62, 0.08], [0.18, 0.62, 0.62, 0.08, 'orange'], [0.32, 0.36, 0.36, 0.05]], 'graphite')
  r.box(0.18, 2.9, 0.18, 1.6, 1.6, 1.6, 'steel')
  r.box(0.24, 0.2, 0.24, 1.6, 2.2, 1.6, 'orange')
  // animated.ts lights the red (y 3.65) or the green lamp (y 3.2) in front of the head at z 1.39.
  r.box(0.6, 1.1, 0.3, 1.6, 3.42, 1.6, 'dark')
  r.box(0.68, 0.1, 0.4, 1.6, 4.0, 1.56, 'orange')
  for (const y of [3.65, 3.2]) r.box(0.26, 0.26, 0.06, 1.6, y, 1.44, 'graphite', 0)
}
const crossing: Draw = (r, _left, variant) => {
  r.box(3.98, 0.06, 3.98, 0, 0.03, 0, 'concrete', 0)
  r.box(3.98, 0.04, 3.98, 0, 0.08, 0, 'dark', 0)
  axes(r, variant, () => rails(r, 0.105, 0.03))
  for (const s of [-1, 1])
    for (const [i, paint] of (['yellow', 'dark', 'yellow'] as const).entries())
      if (paint === 'yellow') r.box(0.9, 0.02, 0.24, s * 1.4, 0.108, s * (1.15 + i * 0.25), paint, 0)
}
export const transport: [Kind, Draw][] = [
  ['road', road],
  ['rail_track', track],
  ['rail_signal', signal],
  ['rail_crossing', crossing],
]

function wheel(r: Rig, x: number, z: number, radius: number, w: number) {
  r.turn([x - w / 2, radius, z], [x + w / 2, radius, z], [[0, radius * 0.86], [0.18, radius], [0.82, radius], [1, radius * 0.86]], 'dark', r.far ? 8 : 14)
  if (!r.far) r.tube([x + Math.sign(x) * w * 0.4, radius, z], [x + Math.sign(x) * w * 0.62, radius, z], radius * 0.5, 'orange', 8)
}
// Ribbed container with a cyan mark, bottom at y.
function container(r: Rig, w: number, h: number, d: number, y: number, z: number) {
  r.box(w - 0.08, h, d - 0.08, 0, y + h / 2, z, 'orange', 0.03)
  for (const s of [-1, 1]) for (const e of [-1, 1]) r.box(0.14, h + 0.04, 0.14, s * (w / 2 - 0.07), y + h / 2, z + e * (d / 2 - 0.07), 'graphite', 0.02)
  for (const s of [-1, 1]) {
    r.box(0.1, 0.12, d, s * (w / 2 - 0.05), y + 0.06, z, 'graphite', 0)
    r.box(0.1, 0.12, d, s * (w / 2 - 0.05), y + h - 0.06, z, 'graphite', 0)
    if (!r.far) for (let k = -d / 2 + 0.3; k < d / 2 - 0.2; k += 0.26) r.box(0.05, h - 0.3, 0.09, s * (w / 2 - 0.025), y + h / 2, z + k, 'orange', 0)
  }
}
const truck = (loaded: boolean) => (r: Rig) => {
  r.box(1.1, 0.26, 3.6, 0, 0.66, 0, 'graphite')
  for (const x of [-0.72, 0.72]) for (const z of [1.1, -0.85, -1.75]) wheel(r, x, z, 0.44, 0.3)
  for (const s of [-1, 1]) {
    r.box(0.34, 0.12, 0.98, s * 0.72, 0.96, 1.1, 'graphite')
    r.box(0.34, 0.1, 1.86, s * 0.72, 0.95, -1.05, 'graphite')
    r.box(0.26, 0.36, 0.7, s * 0.68, 0.68, 0.15, 'plate')
  }
  // Cab with a slanted windscreen.
  r.loft([[[-0.82, 0.86, 1.78], [0.82, 0.86, 1.78], [0.82, 0.86, 0.5], [-0.82, 0.86, 0.5]], [[-0.82, 1.42, 1.78], [0.82, 1.42, 1.78], [0.82, 1.42, 0.5], [-0.82, 1.42, 0.5]], [[-0.72, 2.1, 1.42], [0.72, 2.1, 1.42], [0.72, 2.1, 0.55], [-0.72, 2.1, 0.55]]], 'orange')
  r.loft([[[-0.66, 1.5, 1.77], [0.66, 1.5, 1.77], [0.66, 1.5, 1.6], [-0.66, 1.5, 1.6]], [[-0.6, 2.0, 1.51], [0.6, 2.0, 1.51], [0.6, 2.0, 1.35], [-0.6, 2.0, 1.35]]], 'dark')
  r.box(1.5, 0.1, 0.96, 0, 2.14, 0.98, 'graphite')
  r.box(1.68, 0.3, 0.12, 0, 0.8, 1.74, 'graphite')
  for (const x of [-0.58, 0.58]) r.at(x, 1.1, 1.78, 0, () => r.strip(0.32))
  for (const s of [-1, 1]) r.at(s * 0.79, 1.65, 1.02, s > 0 ? 1 : 3, () => r.window(0.5, 0.42))
  if (loaded) container(r, 1.66, 1.4, 2.2, 1.0, -0.72)
  else r.box(1.6, 0.08, 2.2, 0, 1.02, -0.72, 'plate', 0.02)
}
function bogies(r: Rig) {
  for (const z of [-1.2, 1.2]) {
    r.box(1.3, 0.26, 1.2, 0, 0.42, z, 'graphite')
    for (const x of [-0.72, 0.72]) for (const dz of [-0.36, 0.36]) wheel(r, x, z + dz, 0.34, 0.16)
    for (const s of [-1, 1]) r.box(0.12, 0.24, 1.2, s * 0.88, 0.42, z, 'plate')
  }
}
const locomotive = (r: Rig) => {
  bogies(r)
  r.box(2, 0.26, 3.8, 0, 0.8, 0, 'graphite')
  // Long hood behind, cab in front.
  r.taper(0, -0.62, [[0.92, 1.7, 2.4, 0.12], [1.9, 1.7, 2.4, 0.12, 'orange'], [2.2, 1.2, 2.3, 0.12]], 'graphite')
  r.loft([[[-1, 0.92, 1.82], [1, 0.92, 1.82], [1, 0.92, 0.5], [-1, 0.92, 0.5]], [[-1, 1.7, 1.82], [1, 1.7, 1.82], [1, 1.7, 0.5], [-1, 1.7, 0.5]], [[-0.86, 2.5, 1.5], [0.86, 2.5, 1.5], [0.86, 2.5, 0.55], [-0.86, 2.5, 0.55]]], 'orange')
  r.loft([[[-0.8, 1.78, 1.81], [0.8, 1.78, 1.81], [0.8, 1.78, 1.6], [-0.8, 1.78, 1.6]], [[-0.72, 2.36, 1.58], [0.72, 2.36, 1.58], [0.72, 2.36, 1.36], [-0.72, 2.36, 1.36]]], 'dark')
  r.box(1.84, 0.1, 1.06, 0, 2.54, 1.02, 'graphite')
  r.at(0, 1.02, 1.83, 0, () => r.hazard(1.7, 0.2))
  for (const x of [-0.68, 0.68]) r.at(x, 1.45, 1.83, 0, () => r.strip(0.34))
  for (const s of [-1, 1]) {
    r.at(s * 0.86, 1.4, -0.62, s > 0 ? 1 : 3, () => r.louver(1.9, 0.62))
    r.at(s * 0.97, 1.86, 1.05, s > 0 ? 1 : 3, () => r.window(0.6, 0.42))
  }
  r.vent(0, 2.2, -1.2, 0.8, 0.7, 0.18)
  for (const x of [-0.3, 0.3]) r.beam([x, 2.2, -0.5], [x * 0.4, 2.86, -0.3], 0.05, 0.05, 'steel', 0)
  r.box(1.1, 0.06, 0.24, 0, 2.88, -0.3, 'copper', 0)
}
const wagon = (loaded: boolean) => (r: Rig) => {
  bogies(r)
  r.box(1.96, 0.22, 3.6, 0, 0.8, 0, 'graphite')
  for (const s of [-1, 1]) r.box(0.12, 0.22, 3.6, s * 0.94, 0.96, 0, 'orange', 0.02)
  if (loaded) for (const z of [-0.88, 0.88]) container(r, 1.76, 1.35, 1.66, 0.92, z)
}
const vehicles = { LKW: truck(true), 'LKW leer': truck(false), Lokomotive: locomotive, Waggon: wagon(true), 'Waggon leer': wagon(false) }
export function vehicleRig(name: keyof typeof vehicles) {
  const r = new Rig()
  vehicles[name](r)
  return r
}
export const vehicleNames = Object.keys(vehicles) as (keyof typeof vehicles)[]
