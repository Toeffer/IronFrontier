import { deposits, fluidDeposits, CELL, TERRAIN_VERSION } from '../core/terrain'
import { deposits as worldDeposits } from '../core/terrain-access'
import { FIELD_SIZE, type Deposit } from '../core/world-deposits'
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
/** Waren des Scanners auf neuen Welten, in fester Reihenfolge (feste Lagerstätten nach F01). */
export const WORLD_SCANNED: Item[] = ['iron_ore', 'copper_ore', 'coal', 'limestone']
export type WorldScanState = 'near' | 'far' | 'depleted' | 'unknown'
export type WorldScan = {
  item: Item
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
    const name = names[item],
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
            const px = (cx + 0.5) * cm - x,
              pz = (cz + 0.5) * cm - z,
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
