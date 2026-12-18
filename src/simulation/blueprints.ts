import { catalog, items, kinds, recipes, type Item, type Kind, type Recipe } from '../data/catalog'
import { fluidPortsOf, fluids } from '../data/fluids'
import { depotSpec, isDepot, type DepotKind } from '../data/vehicles'
import { DEPTH } from '../core/terrain'
import { regionOf } from '../data/regions'
import { copySettings, pasteOnNew, type Settings } from './buildTools'
import type { SessionWorld } from './objectives'
import { accepts, directions, footprint, outPorts, toWorld, underDeck, type Building, type Placement, type Result, type Rule } from './world'
import { validRule } from './signals'

// 0.9.6-E: building groups (D-71). A group is a local, versioned recipe with relative coordinates. It never holds ids,
// inventory, buffers, jobs, fluids, routes, links or absolute positions. The level field is reserved for 0.9.8.
// D-78 D: version 2 adds storey 1 per building. A group without one is still written as version 1, so older builds read it.
export const blueprintFormat = 'iron-frontier-blueprint'
export const blueprintVersion = 2
export const versionFor = (buildings: BlueprintBuilding[]) => (buildings.some((e) => e.storey) ? 2 : 1)
export const blueprintMaxSize = 16
export const blueprintMaxBuildings = 256
export const blueprintMaxGroups = 32
export const blueprintNameMax = 40

export type BlueprintBuilding = { kind: Kind; dx: number; dz: number; rotation: number; left: boolean; storey?: 1; settings?: Settings }
export type Blueprint = {
  format: typeof blueprintFormat
  version: 1 | 2
  name: string
  level: 0
  size: { w: number; d: number }
  buildings: BlueprintBuilding[]
}
export type Rect = { x0: number; z0: number; x1: number; z1: number }
export type Capture = { size: { w: number; d: number }; buildings: BlueprintBuilding[]; partial: number; excluded: number }
export type ParseResult = { ok: true; blueprint: Blueprint; notes: string[] } | { ok: false; reason: string }

// Never captured and refused on import: freight depots and the rail station (their routes and orders stay with the
// player), the supply hub and the settlement buildings (the hub founds the settlement). The practice band is excluded by id.
export const settlementKinds: Kind[] = ['supply_hub', 'farm', 'water_treatment', 'food_factory', 'housing_module', 'consumer_goods_factory']
export function groupExcluded(kind: Kind) {
  return isDepot(kind) || settlementKinds.includes(kind)
}

// The drag from start to end cell, at most 16 cells per side, as the area demolition clamps it.
export function groupRect(start: { x: number; z: number }, end: { x: number; z: number }): Rect {
  const reach = (v: number, from: number) => Math.min(from + blueprintMaxSize - 1, Math.max(from - blueprintMaxSize + 1, v)),
    x1 = reach(end.x, start.x),
    z1 = reach(end.z, start.z)
  return { x0: Math.min(start.x, x1), z0: Math.min(start.z, z1), x1: Math.max(start.x, x1), z1: Math.max(start.z, z1) }
}

// Buildings fully inside the rectangle are captured with their settings; partly inside ones are counted, not taken.
export function captureGroup(w: SessionWorld, r: Rect): Capture {
  const buildings: BlueprintBuilding[] = []
  let partial = 0,
    excluded = 0
  for (const b of w.sorted()) {
    const cells = footprint(b),
      inside = cells.filter((c) => c.x >= r.x0 && c.x <= r.x1 && c.z >= r.z0 && c.z <= r.z1).length
    if (!inside) continue
    if (inside < cells.length) {
      partial++
      continue
    }
    if (b.id === w.guide.practiceBand || groupExcluded(b.kind)) {
      excluded++
      continue
    }
    const settings = copySettings(b)
    buildings.push({
      kind: b.kind,
      dx: b.x - r.x0,
      dz: b.z - r.z0,
      rotation: b.rotation,
      left: b.left,
      ...(b.storey ? { storey: 1 as const } : {}),
      ...(Object.keys(settings).length ? { settings } : {}),
    })
  }
  return { size: { w: r.x1 - r.x0 + 1, d: r.z1 - r.z0 + 1 }, buildings, partial, excluded }
}

// A quarter turn: the relative cells map as (x, z) to (d - 1 - z, x), so a footprint of n cells keeps its square
// inside the rotated bounds with the anchor at (d - dz - n, dx). Each building turns by the same rule (r + 3) % 4.
export function rotateBlueprint(b: Blueprint): Blueprint {
  return {
    ...b,
    size: { w: b.size.d, d: b.size.w },
    buildings: b.buildings.map((e) => ({
      ...e,
      dx: b.size.d - e.dz - catalog[e.kind].size,
      dz: e.dx,
      rotation: (e.rotation + 3) % 4,
    })),
  }
}
export function rotateTimes(b: Blueprint, turns: number): Blueprint {
  let out = b
  for (let i = 0; i < ((turns % 4) + 4) % 4; i++) out = rotateBlueprint(out)
  return out
}

// Placements in list order; the anchor is the aimed cell, which becomes the group's minimum corner.
export function groupPlacements(b: Blueprint, anchor: { x: number; z: number }): Placement[] {
  return b.buildings.map((e) => ({ kind: e.kind, x: anchor.x + e.dx, z: anchor.z + e.dz, rotation: e.rotation, left: e.left, ...(e.storey ? { storey: e.storey } : {}) }))
}

const key = (x: number, z: number) => x + ',' + z
function fluidEnds(p: Placement) {
  return fluidPortsOf(p.kind, p.left).map((port) => {
    const cell = toWorld(p, port.u, port.v)
    return { x: cell.x, z: cell.z, dir: (p.rotation + port.side) % 4 }
  })
}
// Existing buildings that an item port or fluid endpoint of the group would join on its edge. Item ports need the
// neighbour to accept from that side; fluid endpoints join a neighbour that faces back, as the fluid networks do.
export function outsideLinks(w: SessionWorld, ps: Placement[]): Building[] {
  const owner = new Map<string, Placement>()
  for (const p of ps) for (const c of footprint(p)) owner.set(key(c.x, c.z), p)
  const found = new Map<number, Building>()
  const neighbour = (x: number, z: number, dir: number) => [x + directions[dir][0], z + directions[dir][1]] as const
  for (const p of ps) {
    for (const port of outPorts(p)) {
      const [nx, nz] = neighbour(port.x, port.z, port.dir),
        b = w.at(nx, nz)
      if (b && !owner.has(key(nx, nz)) && accepts(b, nx, nz, (port.dir + 2) % 4, w.foundations)) found.set(b.id, b)
    }
    for (const e of fluidEnds(p)) {
      const [nx, nz] = neighbour(e.x, e.z, e.dir),
        b = w.at(nx, nz)
      if (b && !owner.has(key(nx, nz)) && fluidEnds(b).some((f) => f.x === nx && f.z === nz && f.dir === (e.dir + 2) % 4)) found.set(b.id, b)
    }
  }
  const near = new Set<Building>()
  for (const cell of owner.keys()) {
    const [x, z] = cell.split(',').map(Number)
    for (const d of [0, 1, 2, 3]) {
      const [nx, nz] = neighbour(x, z, d),
        b = w.at(nx, nz)
      if (b && !owner.has(key(nx, nz))) near.add(b)
    }
  }
  for (const b of near) {
    for (const port of outPorts(b)) {
      const [nx, nz] = neighbour(port.x, port.z, port.dir),
        t = owner.get(key(nx, nz))
      if (t && accepts(t, nx, nz, (port.dir + 2) % 4, w.foundations)) found.set(b.id, b)
    }
    for (const e of fluidEnds(b)) {
      const [nx, nz] = neighbour(e.x, e.z, e.dir),
        t = owner.get(key(nx, nz))
      if (t && fluidEnds(t).some((f) => f.x === nx && f.z === nz && f.dir === (e.dir + 2) % 4)) found.set(b.id, b)
    }
  }
  return [...found.values()].sort((a, b) => a.id - b.id)
}

// The unlock and region gates that SessionWorld.check adds to the cell rules, per placement; then the cell rules.
export function groupResults(w: SessionWorld, ps: Placement[], anchor: { x: number; z: number }, player: { px: number; pz: number }): Result[] {
  const cells = w.checkGroup(ps, anchor, player)
  return ps.map((p, i) => {
    if (!w.canBuild(p.kind)) return 'locked'
    if (footprint(p).some((c) => c.z < DEPTH && !w.regionsUnlocked.includes(regionOf(c.x, c.z)))) return 'regionLocked'
    return cells[i]
  })
}

// Strict checks of a group file or a stored entry. Settings are checked like the paste: an invalid one is dropped
// with a note, and the building is still imported. Everything else rejects the whole file.
export function checkBlueprint(data: unknown): ParseResult {
  const fail = (reason: string) => ({ ok: false as const, reason })
  if (!data || typeof data !== 'object' || Array.isArray(data)) return fail('Keine Baugruppe: Die Datei ist kein JSON-Objekt.')
  const o = data as Record<string, unknown>
  if (o.format !== blueprintFormat) return fail('Falsches Format: Erwartet wird eine Baugruppe (iron-frontier-blueprint).')
  if (o.version !== 1 && o.version !== blueprintVersion) return fail('Version nicht unterstützt: Erwartet wird Version 1 oder 2.')
  if (o.level !== 0) return fail('Ebene ungültig: Die Ebene muss 0 sein, Stockwerke folgen später.')
  const name = typeof o.name === 'string' ? o.name.trim() : ''
  if (!name || [...name].length > blueprintNameMax) return fail('Name fehlt oder hat nicht 1 bis 40 Zeichen.')
  const size = o.size as { w?: unknown; d?: unknown } | null | undefined
  const dim = (v: unknown) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= blueprintMaxSize
  if (!size || typeof size !== 'object' || !dim(size.w) || !dim(size.d)) return fail('Größe ungültig: Breite und Tiefe sind ganze Zahlen von 1 bis 16 Feldern.')
  const w = size.w as number,
    d = size.d as number
  if (!Array.isArray(o.buildings) || o.buildings.length < 1 || o.buildings.length > blueprintMaxBuildings)
    return fail('Gebäudeliste ungültig: 1 bis 256 Gebäude.')
  const notes: string[] = [],
    taken = new Set<string>(),
    buildings: BlueprintBuilding[] = []
  for (const [i, raw] of o.buildings.entries()) {
    const label = 'Gebäude ' + (i + 1)
    if (!raw || typeof raw !== 'object') return fail(label + ': kein Objekt.')
    const e = raw as Record<string, unknown>
    if (typeof e.kind !== 'string' || !(kinds as string[]).includes(e.kind)) return fail(label + ': unbekannte Gebäudeart.')
    const kind = e.kind as Kind
    if (groupExcluded(kind)) return fail(label + ': ' + catalog[kind].label + ' gehört nicht in eine Baugruppe.')
    if (!Number.isInteger(e.dx) || !Number.isInteger(e.dz)) return fail(label + ': Koordinaten müssen ganze Zahlen sein.')
    const dx = e.dx as number,
      dz = e.dz as number
    if (!Number.isInteger(e.rotation) || (e.rotation as number) < 0 || (e.rotation as number) > 3) return fail(label + ': Drehung muss 0 bis 3 sein.')
    if (e.left !== undefined && typeof e.left !== 'boolean') return fail(label + ': Richtung links ist kein Wahrheitswert.')
    if (e.storey !== undefined && (o.version === 1 || e.storey !== 1)) return fail(label + ': Geschoss muss 1 sein oder fehlen, und nur ab Version 2.')
    const storey = e.storey === 1 ? 1 : 0
    const n = catalog[kind].size
    if (dx < 0 || dz < 0 || dx + n > w || dz + n > d) return fail(label + ': liegt außerhalb der Größe.')
    for (let u = 0; u < n; u++)
      for (let v = 0; v < n; v++) {
        // A deck holds its own layer: belts, pipes and the other under-deck kinds may share its cells on storey 0.
        const cells = kind === 'deck' ? ['d'] : storey === 0 && !underDeck.has(kind) ? ['0', 'd'] : [String(storey)]
        for (const layer of cells) {
          const cell = key(dx + u, dz + v) + ',' + layer
          if (taken.has(cell)) return fail(label + ': überlappt ein anderes Gebäude.')
          taken.add(cell)
        }
      }
    let settings: Settings | undefined
    if (e.settings !== undefined) {
      if (!e.settings || typeof e.settings !== 'object' || Array.isArray(e.settings)) return fail(label + ': Einstellungen sind kein Objekt.')
      settings = {}
      for (const [field, value] of Object.entries(e.settings as Record<string, unknown>)) {
        if (settingValid(kind, field, value)) Object.assign(settings, { [field]: value })
        else notes.push(label + ': Einstellung „' + field + '“ verworfen')
      }
    }
    buildings.push({
      kind,
      dx,
      dz,
      rotation: e.rotation as number,
      left: e.left === true,
      ...(storey ? { storey: 1 as const } : {}),
      ...(settings && Object.keys(settings).length ? { settings } : {}),
    })
  }
  return { ok: true, blueprint: { format: blueprintFormat, version: o.version as 1 | 2, name, level: 0, size: { w, d }, buildings }, notes }
}

function settingValid(kind: Kind, field: string, v: unknown): boolean {
  const isItem = (x: unknown): x is Item => typeof x === 'string' && (items as string[]).includes(x)
  switch (field) {
    case 'recipe':
      return typeof v === 'string' && Object.hasOwn(recipes, v) && recipes[v as Recipe].machine === kind
    case 'outlet':
      return (kind === 'storage' || isDepot(kind)) && (v === null || v === 'all' || isItem(v))
    case 'item':
      return (isDepot(kind) || kind === 'signal_sensor') && (v === null || isItem(v))
    case 'reserve':
      return isDepot(kind) && Number.isInteger(v) && (v as number) >= 0 && (v as number) <= depotSpec[kind as DepotKind].capacity
    case 'open':
      return kind === 'valve' && typeof v === 'boolean'
    case 'filter':
      return kind === 'valve' && (v === null || (typeof v === 'string' && (fluids as string[]).includes(v)))
    case 'drain':
      return (kind === 'tank' || kind === 'fuel_storage') && typeof v === 'boolean'
    case 'rule': {
      const r = v as Rule | null
      return kind === 'signal_controller' && !!r && typeof r === 'object' && r.sensor === null && validRule(r)
    }
    default:
      return false
  }
}

export function parseBlueprint(text: string): ParseResult {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false, reason: 'Keine Baugruppe: Die Datei ist kein gültiges JSON.' }
  }
  return checkBlueprint(data)
}
export function serializeBlueprint(b: Blueprint): string {
  return JSON.stringify(b, null, 2) + '\n'
}
// Characters that Windows does not allow in file names become underscores.
export const blueprintFileName = (name: string) => name.replace(/[\\/:*?"<>|]/g, '_') + '.iffb.json'

export type GroupBuild = { result: Result; index: number; bare: number; first: number }
// Placing a group: gates, then all cells or none, then the settings with the paste rules. Ids follow list order from `first`.
export function placeBlueprint(w: SessionWorld, b: Blueprint, anchor: { x: number; z: number }, player: { px: number; pz: number }): GroupBuild {
  const ps = groupPlacements(b, anchor),
    first = w.nextId,
    results = groupResults(w, ps, anchor, player),
    index = results.findIndex((r) => r !== 'ok')
  if (index >= 0) return { result: results[index], index, bare: 0, first }
  const placed = w.placeGroup(ps, anchor, player)
  if (placed.result !== 'ok') return { ...placed, bare: 0, first }
  let bare = 0
  b.buildings.forEach((e, i) => {
    if (e.settings && !pasteOnNew(w, w.buildings.get(first + i)!, e.settings)) bare++
  })
  return { result: 'ok', index: -1, bare, first }
}
