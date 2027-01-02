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
import { groundOf, planetCell, planetGround, planetHeight, planetSpawn, planetWater } from './planet-ground'
import { inBounds, type WorldSpec } from './world-spec'

/** Generatorversion des Generators 'world' (Bestand: 'terrain' mit TERRAIN_VERSION, Test: 'testflat'). */
// 2 = feste Felsen (D-92), 3 = Wasserfall (D-93, world-rocks.ts), 5 = verteilte Vorkommen (D-113); das Gelände ist in allen Versionen gleich.
export const WORLD_GENERATOR_VERSION = 5
/** Version neuer Zivilisationswelten: Orte wie Version 5, aber große Lagerstätten (D-101). Bis D-113 war das Version 4 mit den Orten von 3. */
export const CIVILIZATION_GENERATOR_VERSION = 6
/** Ab dieser Generatorversion liegen die Vorkommen verteilt in Felsspalten (D-113, world-deposits.ts). */
export const SPREAD_DEPOSITS = 5
/** Generation of the rules for deposits and rocks. The version of a planet names its ground, its rules are those of D-113. */
export const rulesOf = (spec: WorldSpec) => (spec.generator === 'planet' ? SPREAD_DEPOSITS : spec.generatorVersion)
/** Welt mit großen Lagerstätten (D-101): die Versionen der Zivilisationswelten. */
export function richDeposits(spec: WorldSpec): boolean {
  if (spec.generator === 'planet') return spec.layout === 'planet_city'
  return spec.generatorVersion === 4 || spec.generatorVersion === CIVILIZATION_GENERATOR_VERSION
}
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
export const PURPOSE = { roll: 1, mountains: 2, valleys: 3, detail: 4, river: 5, bed: 6 } as const
/** Innenradius der reservierten Flächen (m), darin ist der Boden genau eben. */
export const RESERVED_FLAT = 8
/** Außenradius (m), bis dahin geht die Fläche weich in die Umgebung über. */
export const RESERVED_BLEND = 20
// V0.10 D00: Gewässer des Generators 'world' — ein Fluss von West nach Ost mit Talprofil und Uferböschung, ein
// runder See mit festem Spiegel und eine trockene Furt (D02). Alle Werte hängen nur von Seed und globaler Koordinate
// ab, und jede Abfrage kostet eine feste Zahl Rechenschritte (kein Durchsuchen der Karte).
export const RIVER_SOURCE = 2.0 // m Wasserspiegel am Westrand
export const RIVER_MOUTH = 0.2 // m am Ostrand (linear fallend → Wasser fließt nie bergauf)
export const RIVER_HALF = 7 // m halbe Flussbreite: Zellmitte näher an der Mittellinie ist Wasser
export const RIVER_DEPTH = 1.4 // m Flussbett unter dem Spiegel
export const SHORE_WIDTH = 18 // m Uferböschung vom Bett bis zur Uferkante (≈ 13 % Gefälle: Uferzellen bleiben bebaubar)
export const VALLEY_WIDTH = 26 // m Talbreite bis zum unveränderten Gelände
export const BANK_RISE = 0.8 // m Uferkante über dem Wasserspiegel
export const LAKE_RADIUS = 36 // m Wasserfläche des Sees
export const LAKE_RIM = 16 // m Uferböschung des Sees (ebenfalls ≈ 13 %, Uferzellen bebaubar)
export const LAKE_DEPTH = 1.2 // m Seebett unter dem Spiegel
export const FORD_HALF = 8 // m halbe Breite der Furt (seichte Querung quer zum Fluss)
export const FORD_BLEND = 8 // m Übergang neben der Furt
/** Water on a planet up to this depth (m) can be walked through: the streams and the edge of the sea. */
export const WADE_DEPTH = 0.7
export const FORD_DEPTH = 0.25 // m Wassertiefe auf der Furt (der Fluss bleibt dort Wasser, ist aber durchwatbar)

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
  if (spec.generator === 'planet') return planetSpawn(spec)
  return { x: Math.floor(spec.width / 2), z: Math.floor(spec.depth / 2) }
}

/**
 * V0.10 H02: Versorgungsstation neuer Welten, zwei Zellen westlich der Startzelle (wie auf der Bestandskarte). Ohne sie
 * gäbe es dort keine Lieferung und damit weder Forschung noch Fracht.
 */
export function worldStationCell(spec: WorldSpec): { x: number; z: number } {
  const spawn = worldSpawnCell(spec)
  return { x: spawn.x - 2, z: spawn.z }
}

/** Bebaubarer Rand neuer Welten: dieselbe Randregel wie das Testgelände (MARGIN Zellen); die Station bleibt frei. */
export function worldBuildable(spec: WorldSpec, x: number, z: number): boolean {
  const site = worldStationCell(spec)
  if (spec.generator === 'planet') return (x !== site.x || z !== site.z) && planetCell(spec, x, z)
  return (
    inBounds(spec, x, z) &&
    (x !== site.x || z !== site.z) &&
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
    return { x, z, height: spec.generator === 'planet' ? 0 : rawHeight(spec, x, z) }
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
  // The ground of a planet is finished, its landing places are level already.
  if (spec.generator === 'planet') return planetHeight(spec, ix, iz)
  const cm = spec.cellMeters,
    x = ix * cm,
    z = iz * cm
  // V0.10 D00/D01: Gewässerbett, Ufer und Talform gehen in die Bodenhöhe ein; reservierte Flächen bleiben eben.
  let h = shapedHeight(spec, x, z)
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
  if (spec.generator === 'planet') return planetGround(groundOf(spec), x / spec.cellMeters, z / spec.cellMeters)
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


// ---------------------------------------------------------------------------
// V0.10 D00: Gewässerverlauf, Talprofil, See und Furt — reine Funktionen über Seed und globaler Koordinate.
// ---------------------------------------------------------------------------

const riverPhase = new WeakMap<WorldSpec, { a: number; b: number }>()
function phases(spec: WorldSpec) {
  let p = riverPhase.get(spec)
  if (!p) {
    p = { a: sample(spec.seed, PURPOSE.river, 1, 0) * Math.PI * 2, b: sample(spec.seed, PURPOSE.river, 2, 0) * Math.PI * 2 }
    riverPhase.set(spec, p)
  }
  return p
}

/** Mittellinie des Flusses: z in Metern an der Stelle x (Meter), weich und eindeutig je Seed. */
export function riverCenter(spec: WorldSpec, xMeters: number): number {
  const wM = spec.width * spec.cellMeters,
    dM = spec.depth * spec.cellMeters,
    p = phases(spec)
  return (
    dM * 0.36 +
    dM * 0.045 * Math.sin((2 * Math.PI * xMeters) / (0.8 * wM) + p.a) +
    dM * 0.015 * Math.sin((2 * Math.PI * xMeters) / (0.27 * wM) + p.b)
  )
}

/** Wasserspiegel des Flusses an x (Meter): linear fallend von West nach Ost — nie bergauf. */
export function riverLevel(spec: WorldSpec, xMeters: number): number {
  const t = Math.min(1, Math.max(0, xMeters / (spec.width * spec.cellMeters)))
  return RIVER_SOURCE + (RIVER_MOUTH - RIVER_SOURCE) * t
}

/** Seemitte in Metern. */
export function lakeCentre(spec: WorldSpec) {
  const wM = spec.width * spec.cellMeters,
    dM = spec.depth * spec.cellMeters
  return { x: wM * 0.72, z: dM * 0.66 }
}

/** Ein fester Seespiegel für alle Seezellen. */
export function lakeLevel(spec: WorldSpec): number {
  return riverLevel(spec, lakeCentre(spec).x)
}

/** Furt (D02): trockene Schwelle quer zum Fluss, damit beide Ufer zu Fuß erreichbar bleiben. */
export function fordLine(spec: WorldSpec) {
  const x = spec.width * spec.cellMeters * 0.62
  return { x, z: riverCenter(spec, x) }
}

function nearReserved(spec: WorldSpec, x: number, z: number): boolean {
  return reservedAreas(spec).some((r) => Math.hypot(x - r.x, z - r.z) < RESERVED_FLAT + 4)
}

/**
 * Spiegel des Gewässerbeckens, in dem der Punkt (Meter) liegt: See bis zum Rand seiner Böschung (fester Spiegel),
 * Flusstal bis zur Uferkante (Spiegel an x); sonst null. Außerhalb dieser Becken steht kein Wasser, auch wenn das
 * Gelände dort tiefer liegt.
 */
export function basinLevel(spec: WorldSpec, x: number, z: number): number | null {
  if (spec.generator === 'planet') {
    const cx = Math.floor(x / spec.cellMeters),
      cz = Math.floor(z / spec.cellMeters)
    let level = planetWater(spec, cx, cz)
    for (let i = 0; i < 9 && level === null; i++) level = planetWater(spec, cx + (i % 3) - 1, cz + Math.floor(i / 3) - 1)
    return level
  }
  const lake = lakeCentre(spec)
  if (Math.hypot(x - lake.x, z - lake.z) <= LAKE_RADIUS + LAKE_RIM) return lakeLevel(spec)
  if (Math.abs(z - riverCenter(spec, x)) <= RIVER_HALF + SHORE_WIDTH) return riverLevel(spec, x)
  return null
}

/**
 * Wasserzelle: der Boden in der Zellmitte liegt unter dem Spiegel ihres Beckens (Paketprüfung D: vorher ein fester
 * Streifen von RIVER_HALF, neben dem das Gelände noch bis zu 1,2 m unter dem Spiegel trocken lag). Damit gelten Pumpe,
 * Bausperre und Fußwegsperre genau dort, wo Wasser steht. Reservierte Flächen bleiben trocken; die Furt gehört zum Fluss.
 */
export function isWaterCell(spec: WorldSpec, cx: number, cz: number): boolean {
  if (spec.generator === 'planet') return planetWater(spec, cx, cz) !== null
  if (!inBounds(spec, cx, cz)) return false
  const cm = spec.cellMeters,
    x = (cx + 0.5) * cm,
    z = (cz + 0.5) * cm
  if (nearReserved(spec, x, z)) return false
  const level = basinLevel(spec, x, z)
  return level !== null && heightAt(spec, x, z) < level
}

/**
 * Furtzelle (D02): Zellmitte im Furtstreifen quer zum Flusstal. Das Wasser bleibt dort Wasser (der Verlauf bleibt
 * zusammenhängend), ist aber nur FORD_DEPTH tief und damit zu Fuß durchwatbar. Nur im Flusstal: ein See, der in den
 * Streifen ragt, bleibt gesperrt.
 */
export function isFordCell(spec: WorldSpec, cx: number, cz: number): boolean {
  if (spec.generator === 'planet') {
    const level = planetWater(spec, cx, cz)
    return level !== null && level - heightAt(spec, (cx + 0.5) * spec.cellMeters, (cz + 0.5) * spec.cellMeters) < WADE_DEPTH
  }
  if (!inBounds(spec, cx, cz)) return false
  const cm = spec.cellMeters,
    x = (cx + 0.5) * cm,
    lake = lakeCentre(spec)
  if (Math.abs(x - fordLine(spec).x) > FORD_HALF) return false
  if (Math.hypot(x - lake.x, (cz + 0.5) * cm - lake.z) <= LAKE_RADIUS + LAKE_RIM) return false
  return Math.abs((cz + 0.5) * cm - riverCenter(spec, x)) <= RIVER_HALF + SHORE_WIDTH + VALLEY_WIDTH
}

/** Flüssigkeit der Zelle: Wasser auf Fluss- und Seezellen des Generators 'world', sonst nichts. */
export function worldFluid(spec: WorldSpec, cx: number, cz: number): 'water' | null {
  return isWaterCell(spec, cx, cz) ? 'water' : null
}

/**
 * Wasserfläche in Metern an einem Punkt, der auf einer Wasserzelle liegt: im Fluss der Spiegel an x, im See der
 * feste Seespiegel; sonst null.
 */
export function waterAt(spec: WorldSpec, xMeters: number, zMeters: number): number | null {
  if (!Number.isFinite(xMeters) || !Number.isFinite(zMeters)) return null
  const cm = spec.cellMeters
  const cx = Math.floor(xMeters / cm),
    cz = Math.floor(zMeters / cm)
  if (!isWaterCell(spec, cx, cz)) return null
  return basinLevel(spec, xMeters, zMeters) ?? basinLevel(spec, (cx + 0.5) * cm, (cz + 0.5) * cm)
}

// Flussbett (unter dem Spiegel), Uferböschung bis zur Uferkante und Talboden, der weich ins Gelände übergeht.
function riverShape(spec: WorldSpec, x: number, z: number, raw: number): number {
  const level = riverLevel(spec, x),
    bed = level - RIVER_DEPTH,
    d = Math.abs(z - riverCenter(spec, x)),
    floor = level + BANK_RISE + 0.2
  let h: number
  if (d <= RIVER_HALF) h = bed + 0.12 * valueNoise(spec, PURPOSE.bed, x, z, 8)
  else if (d <= RIVER_HALF + SHORE_WIDTH) h = bed + (floor - bed) * smooth(RIVER_HALF, RIVER_HALF + SHORE_WIDTH, d)
  else h = floor + (raw - floor) * smooth(RIVER_HALF + SHORE_WIDTH, RIVER_HALF + SHORE_WIDTH + VALLEY_WIDTH, d)
  // Furt (D02): seichte Schwelle quer durch den Fluss (nur FORD_DEPTH unter dem Spiegel), seitlich weich auslaufend.
  // Sie hebt nur das Bett an; Ufer und Tal darüber bleiben, sonst läge der Furtweg außerhalb des Flusses unter dem
  // Spiegel (Paketprüfung D). Das Wasser bleibt dort Wasser, der Flussverlauf also zusammenhängend.
  const fx = Math.abs(x - fordLine(spec).x)
  // Nur im Flussbecken; an dessen Rand liegt das Ufer schon über der Schwelle, der Übergang bleibt stetig.
  if (d <= RIVER_HALF + SHORE_WIDTH && fx <= FORD_HALF + FORD_BLEND) {
    const w = fx <= FORD_HALF ? 0 : smooth(FORD_HALF, FORD_HALF + FORD_BLEND, fx),
      bar = level - FORD_DEPTH
    h = Math.max(h, bar) * (1 - w) + h * w
  }
  return h
}

// Seebett, Uferböschung und Uferrand; der See liegt auf einem festen Spiegel.
function lakeShape(spec: WorldSpec, x: number, z: number, base: number): number {
  const c = lakeCentre(spec),
    level = lakeLevel(spec),
    bed = level - LAKE_DEPTH,
    floor = level + BANK_RISE + 0.2,
    d = Math.hypot(x - c.x, z - c.z)
  if (d <= LAKE_RADIUS) return bed + 0.12 * valueNoise(spec, PURPOSE.bed, x, z, 8)
  if (d <= LAKE_RADIUS + LAKE_RIM) return bed + (floor - bed) * smooth(LAKE_RADIUS, LAKE_RADIUS + LAKE_RIM, d)
  return floor + (base - floor) * smooth(LAKE_RADIUS + LAKE_RIM, LAKE_RADIUS + LAKE_RIM + VALLEY_WIDTH, d)
}

// Geländehöhe mit Gewässern: erst Fluss und Tal, darauf der See (beide Formen sind stetig, also auch die Verkettung).
function shapedHeight(spec: WorldSpec, x: number, z: number): number {
  const raw = rawHeight(spec, x, z)
  return lakeShape(spec, x, z, riverShape(spec, x, z, raw))
}

