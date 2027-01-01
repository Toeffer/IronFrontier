import { wayTo } from '../core/planet-ground'
import { deposits, fluidDeposits, CELL, TERRAIN_VERSION } from '../core/terrain'
import { deposits as worldDeposits, oilFields } from '../core/terrain-access'
import { FIELD_SIZE, LATE_ITEMS, START_ITEMS, type Deposit } from '../core/world-deposits'
import type { WorldSpec } from '../core/world-spec'
import { names, type Item } from '../data/catalog'
import { fluidNames, type Fluid } from '../data/fluids'
import type { StockBook } from './deposits'
import type { Exploration, Knowledge } from './exploration'

export const scanned: (Item | Fluid)[] = [
  'iron_ore',
  'copper_ore',
  'coal',
  'limestone',
  'sulfur',
  'salt',
  'water',
  'crude_oil',
  'quartz',
  'rare_earth_ore',
  'bauxite',
  'lithium_ore',
  'uranium_ore',
]
const points = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW']
export type Scan = { item: Item | Fluid; name: string; metres: number; direction: string }

// North is +z: the overview camera pitches down with yaw 0, so the top of the map is +z and the right edge is +x (east).
// Input x/z in metres; deposit cells are CELL metres wide and measured from their centre.
// Built-over cells (D-03) are skipped; metres is Infinity when every cell of a resource is taken.
export function scan(
  x: number,
  z: number,
  free: (x: number, z: number) => boolean = () => true,
  cellMeters = CELL,
  version = TERRAIN_VERSION,
): Scan[] {
  return scanned.map((item) => {
    let best = { dx: 0, dz: 0, distance: Infinity }
    const cells = [
      ...deposits.filter((d) => d.item === item && d.since <= version),
      ...fluidDeposits.filter((d) => d.fluid === item && d.since <= version),
    ].flatMap((d) => d.cells)
    for (const [cx, cz] of cells) {
      if (!free(cx, cz)) continue
      const dx = (cx + 0.5) * cellMeters - x,
        dz = (cz + 0.5) * cellMeters - z,
        distance = Math.hypot(dx, dz)
      if (distance < best.distance) best = { dx, dz, distance }
    }
    const sector = Math.round((Math.atan2(best.dx, best.dz) * 4) / Math.PI)
    return {
      item,
      name: Object.hasOwn(fluidNames, item) ? fluidNames[item as Fluid] : names[item as Item],
      metres: Math.round(best.distance),
      direction: points[(sector + 8) % 8],
    }
  })
}

// ---------------------------------------------------------------------------
// V0.10 G02: Vorkommensscanner der neuen Welt (Generator 'world') — gebunden an die Weltabfrage (E02/F01) und an den
// Kenntnisstand (G00). Reichweite SCAN_RANGE = 160 m. Informationsgehalt: Richtung und Entfernung zur nächsten freien
// Zelle einer nicht erschöpften Lagerstätte; Konzentration und Tiefe nur, wenn sie beprobt ist. Unentdeckte Lagerstätten
// ortet der Scanner nur in Reichweite („unerkundet“, ohne Werte; entdeckt werden sie erst, wenn der Spieler hingeht —
// Paketprüfung G, sonst fände der Scanner nichts, was der Spieler nicht schon sieht). Bekannte Lagerstätten weiter
// weg stehen „außer Reichweite“; erschöpfte sind kein Ziel mehr.
// Bei gleicher (gerundeter) Entfernung gewinnt die zuerst gelistete Lagerstätte (Ankerzelle) — stabiler Vergleich.
// ---------------------------------------------------------------------------
export const SCAN_RANGE = 160
/** Rohstoffe des Scanners auf neuen Welten: feste Lagerstätten (F01, H02) und Rohöl; Reihenfolge wie im Bestand. */
export const WORLD_SCANNED: (Item | Fluid)[] = scanned.filter(
  (k) => k === 'crude_oil' || START_ITEMS.includes(k as Item) || LATE_ITEMS.includes(k as Item),
)
export type WorldScanState = 'near' | 'far' | 'depleted' | 'unknown'
export type WorldScan = {
  item: Item | Fluid
  name: string
  /** Entfernung zur nächsten Zelle in Metern (gerundet); Infinity ohne Ziel (unbekannt, erschöpft, belegt). */
  metres: number
  direction: string
  state: WorldScanState
  knowledge: Knowledge
  /** Lagerstätte des Ziels (0 ohne Ziel). */
  deposit: number
  conc: number | null
  depth: number | null
  text: string
}
export function worldScan(
  x: number,
  z: number,
  world: { spec: WorldSpec; exploration: Exploration; stock: StockBook; at(x: number, z: number): unknown },
): WorldScan[] {
  const { spec, exploration, stock } = world,
    cm = spec.cellMeters
  return WORLD_SCANNED.map((item) => {
    if (item === 'crude_oil') return oilScan(x, z, world)
    const name = names[item as Item],
      base = { item, name, metres: Infinity, direction: '', deposit: 0, conc: null, depth: null }
    const list = worldDeposits(spec).filter((d) => d.item === item)
    let best: { d: Deposit; dx: number; dz: number; metres: number } | null = null,
      depleted: Deposit | null = null
    for (const d of list) {
      const hidden = exploration.depositState(d.id) === 'unknown'
      if (!hidden && (stock.yieldable(d.id) ?? 0) <= 0) {
        depleted ??= d
        continue
      }
      let near = { dx: 0, dz: 0, distance: Infinity }
      for (const f of d.fields)
        for (let dz = 0; dz < FIELD_SIZE; dz++)
          for (let dx = 0; dx < FIELD_SIZE; dx++) {
            const cx = f.x + dx,
              cz = f.z + dz
            if (world.at(cx, cz)) continue
            const { dx: px, dz: pz } = wayTo(spec, { x, z }, { x: (cx + 0.5) * cm, z: (cz + 0.5) * cm }),
              distance = Math.hypot(px, pz)
            if (distance < near.distance) near = { dx: px, dz: pz, distance }
          }
      if (near.distance === Infinity || (hidden && Math.round(near.distance) > SCAN_RANGE)) continue
      const metres = Math.round(near.distance)
      if (!best || metres < best.metres) best = { d, dx: near.dx, dz: near.dz, metres }
    }
    if (!best)
      return depleted
        ? {
            ...base,
            state: 'depleted' as const,
            knowledge: exploration.depositState(depleted.id),
            deposit: depleted.id,
            text: name + ' erschöpft',
          }
        : { ...base, state: 'unknown' as const, knowledge: 'unknown' as const, text: name + ' unbekannt' }
    const sector = Math.round((Math.atan2(best.dx, best.dz) * 4) / Math.PI),
      direction = points[(sector + 8) % 8],
      knowledge = exploration.depositState(best.d.id),
      sampled = knowledge === 'sampled',
      state: WorldScanState = best.metres <= SCAN_RANGE ? 'near' : 'far',
      text =
        state === 'far'
          ? `${name} ${best.metres} m ${direction} · außer Reichweite`
          : sampled
            ? `${name} ${best.metres} m ${direction} · ${best.d.conc} % · Tiefe ${best.d.depth} m`
            : knowledge === 'unknown'
              ? `${name} ${best.metres} m ${direction} · unerkundet`
              : `${name} ${best.metres} m ${direction} · unprobt`
    return {
      ...base,
      metres: best.metres,
      direction,
      state,
      knowledge,
      deposit: best.d.id,
      conc: sampled ? best.d.conc : null,
      depth: sampled ? best.d.depth : null,
      text,
    }
  })
}

// V0.10 H02: Rohöl ist unbegrenzt und wird nicht beprobt: Richtung und Entfernung zur nächsten freien Zelle, entdeckt
// oder (nur in Reichweite) „unerkundet“ — dieselben Wissensregeln wie bei den Lagerstätten.
function oilScan(x: number, z: number, world: Parameters<typeof worldScan>[2]): WorldScan {
  const { spec, exploration } = world,
    cm = spec.cellMeters,
    name = fluidNames.crude_oil,
    known = new Set(exploration.knownOil().map((c) => c.z * spec.width + c.x)),
    base = { item: 'crude_oil' as const, name, direction: '', deposit: 0, conc: null, depth: null }
  let best: { dx: number; dz: number; metres: number; seen: boolean } | null = null
  for (const f of oilFields(spec))
    for (let i = 0; i < FIELD_SIZE * FIELD_SIZE; i++) {
      const cx = f.x + (i % FIELD_SIZE),
        cz = f.z + Math.floor(i / FIELD_SIZE),
        { dx, dz } = wayTo(spec, { x, z }, { x: (cx + 0.5) * cm, z: (cz + 0.5) * cm }),
        metres = Math.round(Math.hypot(dx, dz)),
        seen = known.has(cz * spec.width + cx)
      if (world.at(cx, cz) || (!seen && metres > SCAN_RANGE) || (best && metres >= best.metres)) continue
      best = { dx, dz, metres, seen }
    }
  if (!best) return { ...base, metres: Infinity, state: 'unknown', knowledge: 'unknown', text: name + ' unbekannt' }
  const direction = points[(Math.round((Math.atan2(best.dx, best.dz) * 4) / Math.PI) + 8) % 8],
    far = best.metres > SCAN_RANGE
  return {
    ...base,
    metres: best.metres,
    direction,
    state: far ? 'far' : 'near',
    knowledge: best.seen ? 'discovered' : 'unknown',
    text: `${name} ${best.metres} m ${direction}` + (far ? ' · außer Reichweite' : best.seen ? '' : ' · unerkundet'),
  }
}
