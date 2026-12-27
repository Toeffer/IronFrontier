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
  CIVILIZATION_GENERATOR_VERSION,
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
/**
 * V0.10 H02: Rohstoffe der späteren Stufen (Chemie bis Kernkraft) in fester Reihenfolge. Ohne sie endete jede Partie auf
 * neuem Gelände vor Kunststoff und Fahrzeugen. Sie liegen auf einem eigenen, versetzten Raster hinter allen früheren
 * Feldern und ändern deshalb weder Startfelder noch die Lager der frühen Linie.
 */
export const LATE_ITEMS: readonly Item[] = ['sulfur', 'salt', 'quartz', 'rare_earth_ore', 'bauxite', 'lithium_ore', 'uranium_ore']
/** Ölfelder je Welt (2 × 2 Zellen): unbegrenzt wie die Ölstellen des Bestands. */
export const OIL_FIELDS = 2
/** Hashebene der Biome-Felder. */
const DEPOSIT_PURPOSE = 11

/** far: garantiertes fernes Feld (Paketprüfung F), trägt den Standortvorteil seiner Ware unabhängig vom Biom. */
export type OreField = { item: Item; x: number; z: number; far?: true }
/** Ein fernes Feld liegt mindestens so weit (Zellen, Chebyshev) von der Startzelle und weiter als DEPOSIT_SPAN von jedem
 * Feld derselben Ware (sonst gehörte es zur selben Lagerstätte). */
export const FAR_MIN = 20
/** Wunschabstand des fernen Felds als Anteil der längeren Kartenseite (höchstens FAR_TARGET_MAX Zellen). */
export const FAR_TARGET = 0.4
export const FAR_TARGET_MAX = 80
/** Biom, dessen Standortvorteil eine Ware trägt (E00): Erze im Gebirge, Kalkstein und Kohle in der Wüste. */
export const ITEM_BIOME: Partial<Record<Item, 'mountains' | 'desert'>> = {
  iron_ore: 'mountains',
  copper_ore: 'mountains',
  limestone: 'desert',
  coal: 'desert',
  sulfur: 'mountains',
  salt: 'desert',
  quartz: 'desert',
  rare_earth_ore: 'mountains',
  bauxite: 'desert',
  lithium_ore: 'desert',
  uranium_ore: 'mountains',
}

// Feste Ringfolge um die Startzelle: oben von West nach Ost, rechts nach Süden, unten nach Westen, links nach Norden.
function ring(r: number): [number, number][] {
  const out: [number, number][] = []
  for (let dx = -r; dx <= r; dx++) out.push([dx, -r])
  for (let dz = -r + 1; dz <= r; dz++) out.push([r, dz])
  for (let dx = r - 1; dx >= -r; dx--) out.push([dx, r])
  for (let dz = r - 1; dz > -r; dz--) out.push([-r, dz])
  return out
}

type Book = { fields: OreField[]; map: Map<number, Item>; oil: { x: number; z: number }[]; oilCells: Set<number> }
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
  const place = (item: Item, x: number, z: number, far = false) => {
    fields.push(far ? { item, x, z, far: true } : { item, x, z })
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
  // Paketprüfung F: jede Ware der frühen Linie hat außer dem Startfeld mindestens ein fernes, reiches Feld (Spielziel:
  // nahe arme oder ferne reiche Lagerstätte). Fehlt es nach dem Biom-Raster (kleine Karten), wird es deterministisch
  // gesetzt: bevorzugt außerhalb der gesperrten Nordregion, dann im passenden Biom, dann nahe am Wunschabstand.
  const target = Math.min(FAR_TARGET_MAX, FAR_TARGET * Math.max(spec.width, spec.depth))
  // Bester freier Platz: außerhalb der Nordregion, im passenden Biom, nahe am Wunschabstand. Die billigen Teile der
  // Bewertung stehen vor der Geländeprüfung; ein Platz, der nicht besser werden kann, wird nicht mehr geprüft.
  const farSpot = (biome: 'mountains' | 'desert' | undefined, taken: readonly { x: number; z: number }[]) => {
    let best: { x: number; z: number; score: number } | null = null
    for (let z = 0; z < spec.depth; z += 3)
      for (let x = 0; x < spec.width; x += 3) {
        const d = Math.max(Math.abs(x - spawn.x), Math.abs(z - spawn.z))
        if (d < FAR_MIN) continue
        let score = (regionOf(x, z, spec) === 'north' ? 2000 : 0) + Math.abs(d - target)
        if (best && score >= best.score) continue
        if (taken.some((f) => Math.max(Math.abs(f.x - x), Math.abs(f.z - z)) <= DEPOSIT_SPAN)) continue
        if (biomeAtCell(spec, x, z) !== biome) score += 1000
        if ((best && score >= best.score) || !free(x, z)) continue
        best = { x, z, score }
      }
    return best
  }
  for (const item of START_ITEMS) {
    // Ein Feld weiter als DEPOSIT_SPAN vom Startfeld ist schon eine eigene Lagerstätte; nähere gehören zum Startfeld.
    // Felder in der anfangs gesperrten Nordregion zählen nicht: das ferne Feld soll von Beginn an erschließbar sein.
    const start = fields.find((f) => f.item === item)
    if (
      start &&
      fields.some(
        (f) =>
          f.item === item &&
          Math.max(Math.abs(f.x - start.x), Math.abs(f.z - start.z)) > DEPOSIT_SPAN &&
          regionOf(f.x, f.z, spec) !== 'north',
      )
    )
      continue
    const best = farSpot(ITEM_BIOME[item], fields.filter((f) => f.item === item))
    if (best) place(item, best.x, best.z, true)
  }
  // V0.10 H02: späte Rohstoffe — erst verstreut auf dem versetzten Raster, dann je Ware mindestens ein Feld außerhalb der
  // anfangs gesperrten Nordregion, danach die Ölfelder.
  for (let z = FIELD_STEP; z < spec.depth; z += FIELD_STEP)
    for (let x = FIELD_STEP; x < spec.width; x += FIELD_STEP) {
      const biome = biomeAtCell(spec, x, z),
        list = LATE_ITEMS.filter((item) => ITEM_BIOME[item] === biome)
      if (!list.length || sample(spec.seed, DEPOSIT_PURPOSE, x, z, 4) >= FIELD_CHANCE) continue
      const item = list[Math.floor(sample(spec.seed, DEPOSIT_PURPOSE, x, z, 5) * list.length)]
      if (Math.max(Math.abs(x - spawn.x), Math.abs(z - spawn.z)) >= FAR_MIN && free(x, z)) place(item, x, z)
    }
  for (const item of LATE_ITEMS) {
    if (fields.some((f) => f.item === item && regionOf(f.x, f.z, spec) !== 'north')) continue
    const best = farSpot(ITEM_BIOME[item], fields.filter((f) => f.item === item))
    if (best) place(item, best.x, best.z, true)
  }
  const oil: { x: number; z: number }[] = [],
    oilCells = new Set<number>()
  for (let i = 0; i < OIL_FIELDS; i++) {
    const best = farSpot('desert', oil)
    if (!best) break
    oil.push({ x: best.x, z: best.z })
    for (let dz = 0; dz < FIELD_SIZE; dz++)
      for (let dx = 0; dx < FIELD_SIZE; dx++) {
        oilCells.add(standCellKey(best.x + dx, best.z + dz))
        used.add(standCellKey(best.x + dx, best.z + dz))
      }
  }
  const map = new Map<number, Item>()
  for (const f of fields)
    for (let dz = 0; dz < FIELD_SIZE; dz++)
      for (let dx = 0; dx < FIELD_SIZE; dx++) map.set(standCellKey(f.x + dx, f.z + dz), f.item)
  return { fields, map, oil, oilCells }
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

/** Ölfelder einer Welt (Ecke oben links, 2 × 2 Zellen). */
export function oilFields(spec: WorldSpec): readonly { x: number; z: number }[] {
  return bookOf(spec).oil
}
export function isOilCell(spec: WorldSpec, cx: number, cz: number): boolean {
  return inBounds(spec, cx, cz) && bookOf(spec).oilCells.has(standCellKey(cx, cz))
}

/** Erzlager der Zelle im Generator 'world': Material der Start- und Biome-Felder, sonst null. */
export function worldOre(spec: WorldSpec, cx: number, cz: number): Item | null {
  if (!inBounds(spec, cx, cz)) return null
  return bookOf(spec).map.get(standCellKey(cx, cz)) ?? null
}

// ---------------------------------------------------------------------------
// V0.10 F01: Lagerstätten — dauerhafte Identität, gemeinsamer Vorrat, Standortvorteil. Regeln und Rechenbeispiele
// stehen in docs/DECISIONS.md (D-83). Kurz: Vorrat in Stück Gestein; Konzentration c % gibt je Fördervorgang von n
// Stück Erz ceil(n · 100 / c) Vorratseinheiten Verbrauch und höchstens floor(Vorrat · c / 100) förderbare Stück;
// Fördergrenze = höchstens RECOVERY des Vorrats; Tiefe d (m) erhöht den Vorrat um DEPTH_STOCK je Meter über 1.
// ---------------------------------------------------------------------------

/** Gleichartige Felder innerhalb dieses Abstands (Zellen, Chebyshev) teilen sich eine Lagerstätte. */
export const DEPOSIT_SPAN = 16
/** Vorrat je Feld (Stück Gestein) vor Tiefe und Standortvorteil. */
// Paketprüfung F (Entscheidung des Auftraggebers 21.12.2026): 20-fach gegenüber dem ersten Entwurf, damit ein Startfeld
// rund 15 min und eine reiche Lagerstätte rund 50 min Miner-I-Betrieb trägt.
export const BASE_STOCK: Partial<Record<Item, number>> = { iron_ore: 2400, copper_ore: 1800, limestone: 2800, coal: 2800, ...Object.fromEntries(LATE_ITEMS.map((k) => [k, 2400])) }
// D-101: in Zivilisationswelten trägt ein Startlager vier Miner mindestens fünf Stunden, ein fernes reiches Lager mehr als
// doppelt so viel. Späte Rohstoffe braucht die Fabrik in kleineren Mengen.
export const RICH_STOCK = { early: 180_000, late: 120_000 }
function baseStock(spec: WorldSpec, item: Item) {
  if (spec.generatorVersion < CIVILIZATION_GENERATOR_VERSION) return BASE_STOCK[item] ?? 120
  return START_ITEMS.includes(item) ? RICH_STOCK.early : RICH_STOCK.late
}
/** Fördergrenze: Anteil des Vorrats, der höchstens förderbar ist (Rest bleibt im Boden). */
export const RECOVERY = 0.8
/** Vorratszuwachs je Meter Tiefe über 1. */
export const DEPTH_STOCK = 0.1
/** Tiefe 1..6 m, deterministisch je Lagerstätte (Kanal 3 der Hashebene DEPOSIT_PURPOSE). */
export const DEPTH_MAX = 6
/** Standortvorteil der Biome: Konzentration (%) und Vorratsfaktor; außerhalb von Gebirge und Wüste (Start, Vorland) arm. */
export const BIOME_SITE: Record<'poor' | 'mountains' | 'desert', { conc: number; richness: number }> = {
  poor: { conc: 50, richness: 1 },
  mountains: { conc: 80, richness: 1.5 },
  desert: { conc: 70, richness: 1.25 },
}

export type Deposit = {
  /** Dauerhafte ID: Zellschlüssel des Ankerfelds (kleinste Zelle nach (z, x)); aus der Weltbeschreibung rekonstruierbar. */
  id: number
  item: Item
  /** Ankerfeld (obere linke Ecke) und alle Felder der Lagerstätte. */
  x: number
  z: number
  fields: { x: number; z: number }[]
  /** Vorrat (Stück Gestein), Konzentration (%), Tiefe (m), Fördergrenze (Stück Gestein). */
  stock: number
  conc: number
  depth: number
  limit: number
}

type DepositBook = { list: Deposit[]; byId: Map<number, Deposit>; byCell: Map<number, Deposit> }
const depositBooks = new WeakMap<WorldSpec, DepositBook>()

function depositBook(spec: WorldSpec): DepositBook {
  let book = depositBooks.get(spec)
  if (book) return book
  const fields = [...bookOf(spec).fields].sort((a, b) => a.z - b.z || a.x - b.x)
  // Gruppen gleicher Art innerhalb von DEPOSIT_SPAN Zellen (Union-Find über die Feldliste).
  const parent = fields.map((_, i) => i)
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])))
  for (let i = 0; i < fields.length; i++)
    for (let j = i + 1; j < fields.length; j++) {
      const a = fields[i],
        b = fields[j]
      if (a.item !== b.item) continue
      if (Math.abs(a.x - b.x) > DEPOSIT_SPAN || Math.abs(a.z - b.z) > DEPOSIT_SPAN) continue
      parent[find(j)] = find(i)
    }
  const groups = new Map<number, OreField[]>()
  fields.forEach((f, i) => groups.set(find(i), [...(groups.get(find(i)) ?? []), f]))
  const list: Deposit[] = [],
    byId = new Map<number, Deposit>(),
    byCell = new Map<number, Deposit>()
  for (const group of [...groups.values()].sort((a, b) => a[0].z - b[0].z || a[0].x - b[0].x)) {
    const anchor = group[0],
      biome = biomeAtCell(spec, anchor.x, anchor.z),
      // Ein garantiertes fernes Feld trägt den Standortvorteil seiner Ware (Gebirge bzw. Wüste), auch außerhalb des Bioms.
      home = group.some((f) => f.far) ? ITEM_BIOME[anchor.item] : biome,
      site = home === 'mountains' ? BIOME_SITE.mountains : home === 'desert' ? BIOME_SITE.desert : BIOME_SITE.poor,
      depth = 1 + Math.min(DEPTH_MAX - 1, Math.floor(DEPTH_MAX * sample(spec.seed, DEPOSIT_PURPOSE, anchor.x, anchor.z, 3))),
      stock = Math.round(baseStock(spec, anchor.item) * group.length * (1 + DEPTH_STOCK * (depth - 1)) * site.richness),
      id = standCellKey(anchor.x, anchor.z),
      deposit: Deposit = {
        id,
        item: anchor.item,
        x: anchor.x,
        z: anchor.z,
        fields: group.map((f) => ({ x: f.x, z: f.z })),
        stock,
        conc: site.conc,
        depth,
        limit: Math.floor(stock * RECOVERY),
      }
    list.push(deposit)
    byId.set(id, deposit)
    for (const f of group)
      for (let dz = 0; dz < FIELD_SIZE; dz++)
        for (let dx = 0; dx < FIELD_SIZE; dx++) byCell.set(standCellKey(f.x + dx, f.z + dz), deposit)
  }
  book = { list, byId, byCell }
  depositBooks.set(spec, book)
  return book
}

/** Alle Lagerstätten einer Welt in fester Reihenfolge (nach Ankerzelle). Bestand/Testgitter: leer (unbegrenzt). */
export function depositsOf(spec: WorldSpec): readonly Deposit[] {
  return spec.generator === 'world' ? depositBook(spec).list : []
}

/** Lagerstätte einer Zelle im Generator 'world' (oder null: keine Lagerstätte, Vorkommen unbegrenzt). */
export function depositAtCell(spec: WorldSpec, cx: number, cz: number): Deposit | null {
  if (spec.generator !== 'world' || !inBounds(spec, cx, cz)) return null
  return depositBook(spec).byCell.get(standCellKey(cx, cz)) ?? null
}

/** Lagerstätte zu ihrer ID; null, wenn die Welt sie nicht kennt (z. B. Bestandskarte). */
export function depositOf(spec: WorldSpec, id: number): Deposit | null {
  return spec.generator === 'world' ? (depositBook(spec).byId.get(id) ?? null) : null
}


