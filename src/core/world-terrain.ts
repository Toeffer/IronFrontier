// V0.10 C00: eigener, versionierter Generator 'world' für neue Welten — neben dem Bestandsgenerator 'terrain'
// (src/core/terrain.ts, unverändert) und dem Testgenerator 'testflat' (src/core/test-terrain.ts, unverändert).
// Jeder Teilwert kommt aus Seed, globaler Koordinate und Zweck; es gibt keine Zufallsfolge mit Zustand, also hängt
// kein Wert von der Abruf- oder Ladereihenfolge ab. Höhen stehen in Metern über der Basisebene.
// V0.10 C01: Höhen für Ebenen, Täler und Berge auf einem 4-m-Gitter in globalen Koordinaten (Gitterknoten
// (ix * cellMeters, iz * cellMeters)); Nachbarabschnitte teilen ihre Randknoten, weil die Höhe nur von Seed und
// globalem Knoten abhängt. Start- und Ankunftsflächen (Startzelle, Ankunftsfelder der Regionen) sind als Ebenen
// reserviert und weich in die Umgebung eingebettet.
// V0.10 C02: Grenzwerte des 4-m-Rasters (siehe terrain-access.ts und world.ts):
//   SLOPE_LIMIT      1,2 m Höhenunterschied über die ganze Grundfläche (30 % auf 4 m) — darüber gilt der Boden als
//                    ungeeignet ('ground'), weil eine Anlage auf 30 % Gefälle sichtbar schief stünde.
//   FOUNDATION_RISE  0,3 m Höhenunterschied innerhalb einer Zelle (7,5 % auf 4 m) — ab hier braucht die Zelle ein
//                    Betonfundament; darunter setzt die Anlage ohne Ausgleich auf.
//   SPAN_GRADE       0,5 Steigung je Zelle (2 m auf 4 m, 50 %) — ab hier ist eine Überführung (Brücke) nötig.
//   TUNNEL_RISE      4 m Anstieg über eine Zelle (ein Geschoss) — ab hier ist ein Tunnel nötig.
import { regionsFor } from '../data/regions'
import { MARGIN as TEST_MARGIN } from './test-terrain'
import { inBounds, type WorldSpec } from './world-spec'

/** Generatorversion des Generators 'world' (Bestand: 'terrain' mit TERRAIN_VERSION, Test: 'testflat'). */
export const WORLD_GENERATOR_VERSION = 1
/** Höheneinheit des Generators: Meter über der Basisebene. */
export const HEIGHT_UNIT = 'm'
/** Grenzwerte am 4-m-Raster (Begründung im Kopf dieser Datei). */
export const SLOPE_LIMIT = 1.2
export const FOUNDATION_RISE = 0.3
export const SPAN_GRADE = 0.5
export const TUNNEL_RISE = 4
/** Bebaubarer Rand neuer Welten in Zellen (wie im Testgelände). */
export const MARGIN = TEST_MARGIN
/** Zwecke der Teilwerte; jeder Zweck hat seine eigene Hashebene. */
export const PURPOSE = { roll: 1, mountains: 2, valleys: 3, detail: 4 } as const
/** Innenradius der reservierten Flächen (m), darin ist der Boden genau eben. */
export const RESERVED_FLAT = 8
/** Außenradius (m), bis dahin geht die Fläche weich in die Umgebung über. */
export const RESERVED_BLEND = 20

function mix(h: number, v: number): number {
  h = (h ^ Math.imul(v | 0, 0x27d4eb2d)) >>> 0
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0
  return (h ^ (h >>> 13)) >>> 0
}

/**
 * Ein Teilwert in [0, 1) aus Seed, Zweck, globaler Koordinate (Ganzzahl) und Kanal. Reine Funktion: gleiche
 * Eingaben liefern immer denselben Wert, unabhängig davon, wann und in welcher Reihenfolge gefragt wird.
 */
export function sample(seed: number, purpose: number, x: number, z: number, channel = 0): number {
  let h = (seed >>> 0) ^ 0x9e3779b9
  h = mix(h, purpose)
  h = mix(h, Math.trunc(x))
  h = mix(h, Math.trunc(z))
  h = mix(h, channel)
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296
}

function lattice(spec: WorldSpec, purpose: number, ix: number, iz: number): number {
  return sample(spec.seed, purpose, ix, iz) * 2 - 1
}

/** Wertrauschen in [-1, 1] auf einem Gitter der Maschenweite spacing (m), stetig und ohne Zustand. */
export function valueNoise(spec: WorldSpec, purpose: number, x: number, z: number, spacing: number): number {
  const gx = x / spacing,
    gz = z / spacing,
    ix = Math.floor(gx),
    iz = Math.floor(gz),
    tx = gx - ix,
    tz = gz - iz,
    sx = tx * tx * (3 - 2 * tx),
    sz = tz * tz * (3 - 2 * tz)
  const a = lattice(spec, purpose, ix, iz),
    b = lattice(spec, purpose, ix + 1, iz),
    c = lattice(spec, purpose, ix, iz + 1),
    d = lattice(spec, purpose, ix + 1, iz + 1)
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz
}

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// Ebenen (sanfte Wellen), Berge (bis +8 m) und Täler (bis −2,6 m) plus feines Korn von ±0,3 m.
function rawHeight(spec: WorldSpec, x: number, z: number): number {
  const roll = valueNoise(spec, PURPOSE.roll, x, z, 64),
    mountains = valueNoise(spec, PURPOSE.mountains, x, z, 160),
    valleys = valueNoise(spec, PURPOSE.valleys, x, z, 128),
    detail = valueNoise(spec, PURPOSE.detail, x, z, 16)
  return 1.2 + 1.1 * roll + 8 * smooth(0.3, 0.8, mountains) - 2.6 * smooth(0.3, 0.8, -valleys) + 0.3 * detail
}

type Reserved = { x: number; z: number; height: number }
const reservedCache = new WeakMap<WorldSpec, Reserved[]>()

/** Startzelle neuer Welten: Kartenmitte (für width, depth ≥ 24 bebaubar). */
export function worldSpawnCell(spec: WorldSpec): { x: number; z: number } {
  return { x: Math.floor(spec.width / 2), z: Math.floor(spec.depth / 2) }
}

/** Bebaubarer Rand neuer Welten: dieselbe Randregel wie das Testgelände (MARGIN Zellen). */
export function worldBuildable(spec: WorldSpec, x: number, z: number): boolean {
  return (
    inBounds(spec, x, z) &&
    x >= MARGIN &&
    x <= spec.width - 1 - MARGIN &&
    z >= MARGIN &&
    z <= spec.depth - 1 - MARGIN
  )
}

/**
 * Reservierte Start- und Ankunftsflächen (C01): die Startzelle und die Ankunftszellen der Regionen, jeweils mit
 * der Höhe ihres Mittelpunkts. Nur Flächen innerhalb der Karte zählen (Layout und Weltmaße können abweichen).
 */
export function reservedAreas(spec: WorldSpec): Reserved[] {
  const hit = reservedCache.get(spec)
  if (hit) return hit
  const cm = spec.cellMeters,
    table = regionsFor(spec),
    cells: { x: number; z: number }[] = [worldSpawnCell(spec)]
  for (const id of ['home', 'east', 'north'] as const) {
    const arrival = table[id]?.arrival
    if (arrival && inBounds(spec, arrival.x, arrival.z)) cells.push(arrival)
  }
  const areas = cells.map((c) => {
    const x = (c.x + 0.5) * cm,
      z = (c.z + 0.5) * cm
    return { x, z, height: rawHeight(spec, x, z) }
  })
  reservedCache.set(spec, areas)
  return areas
}

/**
 * Höhe eines Gitterknotens (ix, iz) in Metern. Gitterknoten liegen auf globalen Vielfachen des Zellmaßes; die
 * Funktion hängt nur von Seed und Knoten ab, daher teilen Nachbarabschnitte ihre Randwerte unabhängig von der
 * Bau- oder Abrufreihenfolge. Endlich für jeden endlichen Knoten, auch am äußeren Kartenrand.
 */
export function heightVertex(spec: WorldSpec, ix: number, iz: number): number {
  const cm = spec.cellMeters,
    x = ix * cm,
    z = iz * cm
  let h = rawHeight(spec, x, z)
  for (const r of reservedAreas(spec)) {
    const d = Math.hypot(x - r.x, z - r.z)
    if (d >= RESERVED_BLEND) continue
    // Innen (bis RESERVED_FLAT) genau eben, danach weich (glatt) auf die Umgebungshöhe.
    const w = d <= RESERVED_FLAT ? 0 : smooth(RESERVED_FLAT, RESERVED_BLEND, d)
    h = h * w + r.height * (1 - w)
  }
  return h
}

/**
 * Bodenhöhe in Metern an einem beliebigen Punkt: bilineare Fläche über den vier Gitterknoten der Zelle, mit
 * derselben Dreiecksteilung wie das Boden-Mesh in ground-sections.ts (u + v ≤ 1 entlang der Diagonale). Nicht
 * endliche Eingaben liefern NaN.
 */
export function heightAt(spec: WorldSpec, x: number, z: number): number {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return NaN
  const cm = spec.cellMeters,
    ix = Math.floor(x / cm),
    iz = Math.floor(z / cm),
    u = x / cm - ix,
    v = z / cm - iz,
    h = heightVertex(spec, ix, iz),
    j = heightVertex(spec, ix + 1, iz),
    k = heightVertex(spec, ix, iz + 1),
    l = heightVertex(spec, ix + 1, iz + 1)
  return u + v <= 1 ? h + (j - h) * u + (k - h) * v : l + (k - l) * (1 - u) + (j - l) * (1 - v)
}


// ---------------------------------------------------------------------------
// C02: Neigung, Fundamentbedarf und Höhenübergänge — reine Funktionen über einer Höhenquelle, damit Grenzwerte
// prüfbar bleiben; terrain-access.ts bindet sie an eine Weltbeschreibung.
// ---------------------------------------------------------------------------

export type TerrainCells = readonly { x: number; z: number }[]
export type HeightSource = (x: number, z: number) => number

// Höhen an allen Gitterecken der Grundfläche und in jeder Zellmitte, ohne Doppelungen an gemeinsamen Kanten.
function footprintHeights(cells: TerrainCells, cm: number, height: HeightSource): number[] {
  const seen = new Set<string>(),
    out: number[] = []
  const take = (x: number, z: number) => {
    const key = x + ',' + z
    if (seen.has(key)) return
    seen.add(key)
    out.push(height(x, z))
  }
  for (const c of cells) {
    take(c.x * cm, c.z * cm)
    take((c.x + 1) * cm, c.z * cm)
    take(c.x * cm, (c.z + 1) * cm)
    take((c.x + 1) * cm, (c.z + 1) * cm)
    take((c.x + 0.5) * cm, (c.z + 0.5) * cm)
  }
  return out
}

/** Größter Höhenunterschied in Metern über die ganze Grundfläche (Ecken aller Zellen und Zellmitten). */
export function footprintRise(cells: TerrainCells, cm: number, height: HeightSource): number {
  const hs = footprintHeights(cells, cm, height)
  return Math.max(...hs) - Math.min(...hs)
}

/** Zellen der Grundfläche, deren eigener Höhenunterschied ein Fundament braucht (> FOUNDATION_RISE). */
export function foundationCells(cells: TerrainCells, cm: number, height: HeightSource): number {
  let n = 0
  for (const c of cells) {
    const hs = footprintHeights([c], cm, height)
    if (Math.max(...hs) - Math.min(...hs) > FOUNDATION_RISE) n++
  }
  return n
}

export type EdgeProfile = { rise: number; run: number; grade: number; span: boolean; tunnel: boolean }

/**
 * Höhenübergang von Zelle (x, z) zur Nachbarzelle (x + dx, z + dz): Anstieg und Steigung zwischen den
 * Zellmitten, dazu die späteren Kunstbau-Hinweise: span = Überführung nötig (Steigung über SPAN_GRADE),
 * tunnel = Tunnel nötig (Anstieg über TUNNEL_RISE).
 */
export function edgeProfile(
  x: number,
  z: number,
  dx: number,
  dz: number,
  cm: number,
  height: HeightSource,
): EdgeProfile {
  const a = height((x + 0.5) * cm, (z + 0.5) * cm),
    b = height((x + dx + 0.5) * cm, (z + dz + 0.5) * cm),
    rise = b - a,
    grade = rise / cm
  return { rise, run: cm, grade, span: Math.abs(grade) > SPAN_GRADE, tunnel: Math.abs(rise) > TUNNEL_RISE }
}

