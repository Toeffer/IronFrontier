// V0.10 E00: Biome des Generators 'world' — Grasland, Wald, Gebirge, Wüste und Küste aus Höhe, Wasserlage und
// reproduzierbaren Standortwerten. Reine Funktionen über Seed und globaler Koordinate: gleiche Eingaben liefern
// immer dasselbe Biom, unabhängig von Abruf- oder Ladereihenfolge. Jedes Biom hat einen spielerischen Vorteil, den
// die späteren Pakete einlösen: Niederwald-Standorte (E01) in Wald und Grasland, Erzfelder im Gebirge, Kalk- und
// Kohlefelder in der Wüste (E02), Wasserzugang an der Küste (D01/D02). Übergänge folgen großen, weichen Feldern
// (Standort- und Höhenrauschen), damit Biome zusammenhängende Landstriche bilden statt einzelner Zellen.
import { planetLand } from './planet-ground'
import { basinLevel, heightAt, valueNoise } from './world-terrain'
import { inBounds, type WorldSpec } from './world-spec'

/** Die fünf Biome; Reihenfolge ist Vertrag (Tests und Anzeige). */
export const BIOMES = ['grassland', 'forest', 'mountains', 'desert', 'coast'] as const
export type Biome = (typeof BIOMES)[number]

/** Name und spielerischer Vorteil je Biom. */
export const BIOME_INFO: Record<Biome, { label: string; advantage: string }> = {
  grassland: { label: 'Grasland', advantage: 'Weide: verstreuter Niederwald (Biomasse ernten) und gute Bauflächen.' },
  forest: { label: 'Wald', advantage: 'Dichter Niederwald: viele Biomasse-Standorte auf engem Raum.' },
  mountains: { label: 'Gebirge', advantage: 'Erzreiches Gestein: Eisen- und Kupferfelder.' },
  desert: { label: 'Wüste', advantage: 'Steiniger Boden: Kalkstein- und Kohlefelder.' },
  coast: { label: 'Küste', advantage: 'Wasserzugang: Pumpen fördern direkt am Ufer.' },
}

/** Eigene Hashebenen der Standortwerte (die Zwecke 1–6 gehören dem Gelände und den Gewässern). */
export const BIOME_PURPOSE = { forest: 7, desert: 8, shade: 9, tree: 10 } as const

/** Höhe (m über der Basisebene), ab der das Land als Gebirge gilt. */
export const MOUNTAIN_HEIGHT = 3.6
/** Standortwert (Wertrauschen in [-1, 1]) ab dem Wald gilt; darüber Wüste, sonst Grasland. */
export const FOREST_LEVEL = 0.06
export const DESERT_LEVEL = 0.24
/** Maschenweiten (m) der Standortfelder: groß genug für zusammenhängende Landstriche. */
export const FOREST_SPACING = 128
export const DESERT_SPACING = 176

// Küste = Uferzone eines Gewässerbeckens (Flusstal bzw. See samt Böschung): dort steht Wasser oder das Land liegt
// im Becken unterhalb der Uferkante. Die Prüfung ist billig (wenige Rechenschritte, kein Gitterdurchlauf).
function inBasin(spec: WorldSpec, cx: number, cz: number): boolean {
  const cm = spec.cellMeters
  return basinLevel(spec, (cx + 0.5) * cm, (cz + 0.5) * cm) !== null
}

// The lands of the design lab in the words of the rules (advantages, deposits, coppice).
const PLANET_BIOME: Record<string, Biome> = {
  anger: 'grassland', heide: 'grassland', forst: 'forest', hochland: 'mountains', firn: 'mountains', steppe: 'desert',
  marsch: 'coast', kueste: 'coast', lagune: 'coast', see: 'coast',
}

/**
 * Biom der Zelle (cx, cz): Küste im Gewässerbecken, Gebirge über MOUNTAIN_HEIGHT, sonst Wald, Wüste oder Grasland
 * aus den Standortwerten. Außerhalb der Karte gilt Grasland (nie geworfen).
 */
export function biomeAtCell(spec: WorldSpec, cx: number, cz: number): Biome {
  if (!inBounds(spec, cx, cz)) return 'grassland'
  if (spec.generator === 'planet') return PLANET_BIOME[planetLand(spec, cx, cz)] ?? 'grassland'
  if (inBasin(spec, cx, cz)) return 'coast'
  const cm = spec.cellMeters,
    x = (cx + 0.5) * cm,
    z = (cz + 0.5) * cm
  if (heightAt(spec, x, z) > MOUNTAIN_HEIGHT) return 'mountains'
  if (valueNoise(spec, BIOME_PURPOSE.forest, x, z, FOREST_SPACING) > FOREST_LEVEL) return 'forest'
  if (valueNoise(spec, BIOME_PURPOSE.desert, x, z, DESERT_SPACING) > DESERT_LEVEL) return 'desert'
  return 'grassland'
}

/** Biom an einem Punkt in Metern (Zelle, in der der Punkt liegt). */
export function biomeAt(spec: WorldSpec, xMeters: number, zMeters: number): Biome {
  return biomeAtCell(spec, Math.floor(xMeters / spec.cellMeters), Math.floor(zMeters / spec.cellMeters))
}

// Bodenfarben je Biom (RGB 0..1): Gras grün, Wald dunkelgrün, Gebirge grau, Wüste sandgelb, Küste heller Sand.
const GROUND: Record<Biome, readonly [number, number, number]> = {
  grassland: [0.45, 0.57, 0.27],
  forest: [0.24, 0.42, 0.2],
  mountains: [0.55, 0.53, 0.49],
  desert: [0.79, 0.69, 0.45],
  coast: [0.63, 0.62, 0.42],
}

/** Bodenfarbe (RGB 0..1) je Biom mit leichter Standortschattierung — für das Boden-Mesh des neuen Geländes (E01). */
export function biomeGround(spec: WorldSpec, xMeters: number, zMeters: number): [number, number, number] {
  const g = GROUND[biomeAt(spec, xMeters, zMeters)],
    v = 0.05 * valueNoise(spec, BIOME_PURPOSE.shade, xMeters, zMeters, 24)
  return [g[0] + v, g[1] + v, g[2] + v * 0.6]
}

/**
 * Übergang: true, wenn eine orthogonale Nachbarzelle ein anderes Biom hat (Biomgrenze). Für Darstellung und
 * Prüfung der Übergänge; außerhalb der Karte zählt keine Nachbarzelle.
 */
export function biomeEdge(spec: WorldSpec, cx: number, cz: number): boolean {
  const here = biomeAtCell(spec, cx, cz)
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const nx = cx + dx,
      nz = cz + dz
    if (inBounds(spec, nx, nz) && biomeAtCell(spec, nx, nz) !== here) return true
  }
  return false
}

// ---------------------------------------------------------------------------
// V0.10 E01/E02: nutzbare Standorte aus derselben Quelle. Niederwald-Standorte entstehen aus dem Biom: auf einem
// festen Zellenraster trägt Wald dicht, Grasland und Küste verstreut, Gebirge und Wüste gar nicht. Dazu kommt ein
// fester Start-Hain um die Startzelle, damit Biomasse von Anfang an erreichbar ist. Die Regeln stehen hier, damit
// Simulation (fieldwork), Startversorgung (world-deposits) und Darstellung (nature) dieselbe Quelle lesen.
// ---------------------------------------------------------------------------

/** Kantenlänge des Kandidatenrasters für Niederwald-Standorte in Zellen (48 m). */
export const STAND_STEP = 12
/** Chance je Rasterzelle nach Biom: Wald dicht, Grasland und Küste verstreut, Gebirge und Wüste ohne Niederwald. */
export const STAND_CHANCE: Record<Biome, number> = { grassland: 0.22, forest: 0.6, mountains: 0, desert: 0, coast: 0.15 }
/** So viele Standorte soll der Start-Hain um die Startzelle mindestens tragen. */
export const HOME_STANDS = 8
/** Feste Offsets (Zellen) um die Startzelle; die erste gültige Auswahl füllt den Start-Hain (deterministisch). */
export const HOME_STAND_OFFSETS: readonly (readonly [number, number])[] = [
  [-5, -3], [-3, 4], [2, -5], [4, 2], [6, -2], [-1, 7], [7, 5], [-7, 2], [1, -8], [-4, -7], [8, -5], [-6, 6],
  [-9, -1], [3, 9], [-8, -8], [9, 3],
]

/** Stabile ID eines Standorts: Zelle (x, z) als eine Zahl (x, z < 512). */
export function standCellKey(x: number, z: number): number {
  return z * 4096 + x
}

