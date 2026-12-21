// V0.10 E02: Erzlager des Generators 'world' — Startversorgung und Biome. Reine Funktionen über Seed und
// Weltbeschreibung: dieselbe Welt liefert immer dieselben Felder, unabhängig von Abruf- oder Ladereihenfolge.
//
// Startversorgung (deterministische Korrektur mit begrenzten Wiederholungen): um die Startzelle liegt für jede
// Materialart der frühen Eisen- und Kupferlinie ein 2×2-Feld — Eisen, Kupfer, Kalkstein und Kohle (die frühe Linie
// braucht Eisen, Kalkstein für Ofen und Holzkohle, Kupfer für Draht; Kohle ist der Wüstenvorteil und zugleich
// Reserve). Kandidaten werden in festen Ringen um die Startzelle geprüft (Ring 4 bis 16, im Uhrzeigersinn ab Nord),
// bis ein Feld aus vier freien, trockenen, flachen, unbebauten Zellen gefunden ist. Der Start-Hain der Niederwälder
// (world-biome) bleibt dabei frei, reservierte Start- und Ankunftsflächen ebenfalls.
// Biome: Gebirge trägt Eisen- und Kupferfelder, Wüste Kalkstein- und Kohlefelder (E00: die Standortvorteile), auf
// einem festen Raster. Wald, Grasland und Küste tragen keine Erzfelder (ihr Vorteil sind Biomasse und Wasser).
import type { Item } from '../data/catalog'
import { regionOf } from '../data/regions'
import { biomeAtCell, HOME_STAND_OFFSETS, standCellKey } from './world-biome'
import {
  footprintRise as footprintRiseOf,
  heightAt,
  isWaterCell,
  reservedAreas,
  RESERVED_FLAT,
  sample,
  SLOPE_LIMIT,
  worldBuildable,
  worldSpawnCell,
} from './world-terrain'
import { inBounds, type WorldSpec } from './world-spec'

/** Kantenlänge eines Erzfelds in Zellen (2 × 2). */
export const FIELD_SIZE = 2
/** Materialien des Startfelds in fester Reihenfolge. */
export const START_ITEMS: readonly Item[] = ['iron_ore', 'limestone', 'copper_ore', 'coal']
/** Ringe um die Startzelle, in denen das Startfeld gesucht wird (begrenzte Wiederholungen). */
export const START_RING_MIN = 4
export const START_RING_MAX = 16
/** Raster der Biome-Felder (Zellen) und ihre Chance je Rasterzelle. */
export const FIELD_STEP = 30
export const FIELD_CHANCE = 0.45
/** Hashebene der Biome-Felder. */
const DEPOSIT_PURPOSE = 11

export type OreField = { item: Item; x: number; z: number }

// Feste Ringfolge um die Startzelle: oben von West nach Ost, rechts nach Süden, unten nach Westen, links nach Norden.
function ring(r: number): [number, number][] {
  const out: [number, number][] = []
  for (let dx = -r; dx <= r; dx++) out.push([dx, -r])
  for (let dz = -r + 1; dz <= r; dz++) out.push([r, dz])
  for (let dx = r - 1; dx >= -r; dx--) out.push([dx, r])
  for (let dz = r - 1; dz > -r; dz--) out.push([-r, dz])
  return out
}

type Book = { fields: OreField[]; map: Map<number, Item> }
const books = new WeakMap<WorldSpec, Book>()

function build(spec: WorldSpec): Book {
  const cm = spec.cellMeters,
    reserved = reservedAreas(spec),
    spawn = worldSpawnCell(spec),
    fields: OreField[] = [],
    used = new Set<number>()
  // Zellen des Start-Hains bleiben frei, damit der Niederwald-Hain vollständig bleibt.
  const grove = new Set(HOME_STAND_OFFSETS.map(([dx, dz]) => standCellKey(spawn.x + dx, spawn.z + dz)))
  // Startfelder liegen in der Heimatregion: dort darf sofort gebaut werden (Ostregion ist frei, Nordregion noch gesperrt).
  const cellOk = (cx: number, cz: number, home = false) => {
    if (!inBounds(spec, cx, cz) || !worldBuildable(spec, cx, cz) || isWaterCell(spec, cx, cz)) return false
    if (home && regionOf(cx, cz, spec) !== 'home') return false
    const key = standCellKey(cx, cz)
    if (used.has(key) || grove.has(key)) return false
    const px = (cx + 0.5) * cm,
      pz = (cz + 0.5) * cm
    if (reserved.some((r) => Math.hypot(px - r.x, pz - r.z) < RESERVED_FLAT + 8)) return false
    return footprintRiseOf([{ x: cx, z: cz }], cm, (x, z) => heightAt(spec, x, z)) <= SLOPE_LIMIT
  }
  const free = (x: number, z: number, home = false) => {
    for (let dz = 0; dz < FIELD_SIZE; dz++)
      for (let dx = 0; dx < FIELD_SIZE; dx++) if (!cellOk(x + dx, z + dz, home)) return false
    return true
  }
  const place = (item: Item, x: number, z: number) => {
    fields.push({ item, x, z })
    for (let dz = 0; dz < FIELD_SIZE; dz++)
      for (let dx = 0; dx < FIELD_SIZE; dx++) used.add(standCellKey(x + dx, z + dz))
  }
  // Startfelder: feste Ringe um die Startzelle, obere linke Ecke des 2×2-Felds; begrenzte Wiederholungen.
  for (const item of START_ITEMS) {
    let done = false
    for (let r = START_RING_MIN; r <= START_RING_MAX && !done; r++)
      for (const [dx, dz] of ring(r)) {
        const x = spawn.x + dx,
          z = spawn.z + dz
        if (!free(x, z, true)) continue
        place(item, x, z)
        done = true
        break
      }
  }
  // Biome-Felder auf festem Raster: Gebirge Eisen oder Kupfer, Wüste Kalkstein oder Kohle.
  const half = FIELD_STEP / 2
  for (let z = half; z < spec.depth; z += FIELD_STEP)
    for (let x = half; x < spec.width; x += FIELD_STEP) {
      const biome = biomeAtCell(spec, x, z)
      if (biome !== 'mountains' && biome !== 'desert') continue
      if (sample(spec.seed, DEPOSIT_PURPOSE, x, z, 1) >= FIELD_CHANCE) continue
      const pick = sample(spec.seed, DEPOSIT_PURPOSE, x, z, 2) < 0.6,
        item: Item = biome === 'mountains' ? (pick ? 'iron_ore' : 'copper_ore') : pick ? 'limestone' : 'coal'
      if (free(x, z)) place(item, x, z)
    }
  const map = new Map<number, Item>()
  for (const f of fields)
    for (let dz = 0; dz < FIELD_SIZE; dz++)
      for (let dx = 0; dx < FIELD_SIZE; dx++) map.set(standCellKey(f.x + dx, f.z + dz), f.item)
  return { fields, map }
}

function bookOf(spec: WorldSpec): Book {
  let book = books.get(spec)
  if (!book) {
    book = build(spec)
    books.set(spec, book)
  }
  return book
}

/** Erzfelder einer Welt (Startfelder zuerst, dann Biome), deterministisch in fester Reihenfolge. */
export function oreFields(spec: WorldSpec): readonly OreField[] {
  return bookOf(spec).fields
}

/** Erzlager der Zelle im Generator 'world': Material der Start- und Biome-Felder, sonst null. */
export function worldOre(spec: WorldSpec, cx: number, cz: number): Item | null {
  if (!inBounds(spec, cx, cz)) return null
  return bookOf(spec).map.get(standCellKey(cx, cz)) ?? null
}

