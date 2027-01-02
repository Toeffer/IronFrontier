// V0.10 A01: Weltbeschreibung als reiner, unveränderlicher Datentyp.
// Bewusst getrennt vom Regelprofil (RulesProfile in src/data/industrial.ts):
// das Profil beschreibt Spielregeln, nicht die Welt. Einzige Abhängigkeit ist
// src/core/terrain.ts (one-way; terrain.ts kennt world-spec nicht), dadurch kein
// Importzyklus. Alle Felder werden vor der Rückgabe zur Laufzeit geprüft —
// diese Validierung ist das Gate vor jeder Speicherbelegung.
import { CELL, DEPTH, SEED, TERRAIN_VERSION, WIDTH } from './terrain'

/** Zellmaß in Metern, per Vertrag fest (A01). */
export const CELL_METERS = CELL

/** Obergrenze pro Achse in Zellen (Vertrag A01): 1.024 × 1.024 ist die größte geprüfte Karte (H01c). 2.048 bleibt
 * gesperrt: eine zerklüftete Aufdeckung könnte dort allein ~4,9 MiB des 5-MiB-Spielstands belegen (docs/v010/KARTEN.md). */
export const MAX_SIDE = 1024

/** Seed-Bereich: unsigniert 32-Bit, passend zur Nutzung in terrain.ts (Math.imul). */
export const SEED_MAX = 0xFFFFFFFF

/**
 * IDs der Testgeneratoren (A04); bewusst eigene Liste, niemals mit den
 * freigegebenen Generatoren vermischt — Testgelände bleibt von Spielständen
 * abgekoppelt. Aktuell eine ID: 'testflat'.
 */
export const TEST_GENERATOR_IDS = ['testflat'] as const
/** Bekannte Welt-Generatoren; unbekannte IDs wirft createWorldSpec ab. */
// V0.10 C00: 'world' ist der eigene, versionierte Generator für neue Welten (src/core/world-terrain.ts).
export const GENERATOR_IDS = [...TEST_GENERATOR_IDS, 'terrain', 'world', 'planet'] as const
export type GeneratorId = (typeof GENERATOR_IDS)[number]

/** Bekannte regionale Layout-IDs; unbekannte IDs wirft createWorldSpec ab. */
// 'planet_city' is the same planet with the large deposits of a civilization world (D-101, D-116).
export const LAYOUT_IDS = ['legacy', 'testgrid', 'planet', 'planet_city'] as const
export type LayoutId = (typeof LAYOUT_IDS)[number]

/** Weltbeschreibung ohne Regelprofil — Profil und Welt bleiben getrennt (A01). */
export interface WorldSpec {
  readonly width: number
  readonly depth: number
  readonly seed: number
  readonly generator: GeneratorId
  readonly generatorVersion: number
  readonly layout: LayoutId
  readonly cellMeters: number
}

/** Rohe Felder, z. B. aus einem Spielstand; alle Werte werden zur Laufzeit geprüft. */
export interface WorldSpecFields {
  readonly width: number
  readonly depth: number
  readonly seed: number
  readonly generator: string
  readonly generatorVersion: number
  readonly layout: string
}

/** Longest side of a planet's atlas (D-114): three charts in a row, enough for a radius of 3.2 km. */
const MAX_PLANET_SIDE = 4096
/** Worlds with a landscape of their own: weather, finite deposits, exploration. Not the fixed map and the test grounds. */
export const natural = (spec: WorldSpec) => spec.generator === 'world' || spec.generator === 'planet'

function integer(v: unknown, field: string, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < min || v > max)
    throw Error(`Ungültige Weltbeschreibung · ${field}: erwartet Ganzzahl ${min}..${max}, erhalten ${String(v)}`)
  return v
}

function known<T extends string>(v: unknown, ids: readonly T[], field: string): T {
  if (typeof v !== 'string' || !(ids as readonly string[]).includes(v))
    throw Error(`Ungültige Weltbeschreibung · ${field}: unbekannte ID ${String(v)}`)
  return v as T
}

/** Erzeugt einen eingefrorenen WorldSpec; jede Verletzung wirft einen Error. */
// D-103: terrain, rocks and deposits are cached per spec object. The same world gives the same object, so the check of
// every autosave does not build the whole map again (one second on the Standard map).
let recent: WorldSpec[] = []
export function createWorldSpec(fields: WorldSpecFields): WorldSpec {
  const longest = fields.generator === 'planet' ? MAX_PLANET_SIDE : MAX_SIDE
  const spec: WorldSpec = Object.freeze({
    width: integer(fields.width, 'width', 1, longest),
    depth: integer(fields.depth, 'depth', 1, longest),
    seed: integer(fields.seed, 'seed', 0, SEED_MAX),
    generator: known(fields.generator, GENERATOR_IDS, 'generator'),
    generatorVersion: integer(fields.generatorVersion, 'generatorVersion', 0, Number.MAX_SAFE_INTEGER),
    layout: known(fields.layout, LAYOUT_IDS, 'layout'),
    cellMeters: CELL_METERS,
  })
  const same = recent.find((s) => (Object.keys(s) as (keyof WorldSpec)[]).every((k) => s[k] === spec[k])) ?? spec
  recent = [same, ...recent.filter((s) => s !== same)].slice(0, 4)
  return same
}

/** Die existierende klassische Welt mit den Werten aus src/core/terrain.ts. */
export const LEGACY_WORLD: WorldSpec = createWorldSpec({
  width: WIDTH,
  depth: DEPTH,
  seed: SEED,
  generator: 'terrain',
  generatorVersion: TERRAIN_VERSION,
  layout: 'legacy',
})

// ---------------------------------------------------------------------------
// A02: eindeutige Koordinaten — Zelle, Meter und flacher Index.
// Der flache Schlüssel ist (storey * depth + z) * width + x, wie SessionWorld.at
// ihn bereits nutzt; hier wird er formalisiert, nicht ersetzt. Abfragen außerhalb
// der Karte liefern wie im Bestand null/undefined und werfen nie.
// ---------------------------------------------------------------------------

/** true, wenn (x, z) ganzzahlig und innerhalb width × depth liegt. */
export function inBounds(spec: WorldSpec, x: number, z: number): boolean {
  return (
    Number.isSafeInteger(x) &&
    Number.isSafeInteger(z) &&
    x >= 0 &&
    x < spec.width &&
    z >= 0 &&
    z < spec.depth
  )
}

/**
 * Flacher Zellschlüssel (A02): (storey * depth + z) * width + x.
 * null für nicht ganzzahlige oder außerhalb der Karte liegende Abfragen —
 * bewusst kein Wurf, damit Abfragen außerhalb der Karte wie im Bestand
 * unauffällig bleiben (x = width zeigt nicht in die nächste Zeile).
 */
export function flatIndex(spec: WorldSpec, storey: number, x: number, z: number): number | null {
  if (!inBounds(spec, x, z) || !Number.isSafeInteger(storey) || storey < 0) return null
  return (storey * spec.depth + z) * spec.width + x
}

/** Zerlegt einen flachen Schlüssel zurück in Geschoss, x und z; null für ungültige Indizes. */
export function cellOf(spec: WorldSpec, index: number): { storey: number; x: number; z: number } | null {
  if (!Number.isSafeInteger(index) || index < 0) return null
  const perStorey = spec.width * spec.depth
  const storey = Math.floor(index / perStorey)
  const rest = index - storey * perStorey
  const z = Math.floor(rest / spec.width)
  const x = rest - z * spec.width
  if (x < 0 || x >= spec.width || z < 0 || z >= spec.depth) return null
  return { storey, x, z }
}

/** Zellkoordinate → Meterkante (x * CELL_METERS); null für nicht ganzzahlige Zellkoordinaten. */
export function cellToMeters(cell: number): number | null {
  return Number.isSafeInteger(cell) ? cell * CELL_METERS : null
}

/** Meterkante → Zellkoordinate (floor(m / CELL_METERS)); null für nicht endliche Meter. */
export function metersToCell(meters: number): number | null {
  return Number.isFinite(meters) ? Math.floor(meters / CELL_METERS) : null
}