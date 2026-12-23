// V0.10 A04: weltbezogener Geländezugriff — einziger Einstieg für
// weltbezogene Geländeabfragen (ab A05). Der Generator 'terrain' delegiert
// auf die bestehenden Funktionen aus src/core/terrain.ts (inklusive älterer
// Terrainversionen über das versions-Argument, Tor D-03); der Testgenerator
// 'testflat' delegiert auf src/core/test-terrain.ts. Unbekannte Generatoren
// werfen einen Error. Bestandsverhalten des Generators 'terrain' bleibt
// unverändert — terrain.ts wird nicht hierher verschoben, sondern nur umgeben.
import type { Item } from '../data/catalog'
import type { Fluid } from '../data/fluids'
import {
  buildable as legacyBuildable,
  fluidAt as legacyFluidAt,
  ground as legacyGround,
  ore as legacyOre,
  spawn,
  station,
  type Pose,
} from './terrain'
import { rockCell } from './world-rocks'
import { testBuildable, testFluid, testGround, testOre, testSpawnCell } from './test-terrain'
import { depositAtCell, depositOf as depositOfId, depositsOf as depositList, FIELD_SIZE, isOilCell, oilFields as oilList, worldOre, type Deposit } from './world-deposits'
import {
  basinLevel,
  edgeProfile as edgeProfileOf,
  foundationCells as foundationCellsOf,
  footprintRise as footprintRiseOf,
  heightAt as worldHeightAt,
  isFordCell,
  isWaterCell,
  SLOPE_LIMIT,
  waterAt,
  worldBuildable,
  worldFluid,
  worldSpawnCell,
  worldStationCell,
  type TerrainCells,
} from './world-terrain'
import type { WorldSpec } from './world-spec'

/** Bebaubar: 'terrain' → terrain.buildable; 'testflat' → Randregel der Testwelt; 'world' → Randregel neuer Welten, ohne feste Felsen (D-92). */
export function buildable(spec: WorldSpec, x: number, z: number): boolean {
  if (spec.generator === 'terrain') return legacyBuildable(x, z)
  if (spec.generator === 'testflat') return testBuildable(spec, x, z)
  if (spec.generator === 'world') return worldBuildable(spec, x, z) && !rockCell(spec, x, z)
  throw Error(`Unbekannter Weltgenerator: ${spec.generator}`)
}

/**
 * Erzlager: 'terrain' → terrain.ore mit optionalem Versionsargument (ältere
 * Terrainversionen liefern weniger Felder, D-03); 'testflat' → feste Testfelder;
 * 'world' → Start- und Biome-Felder des Generators (E02: Eisen, Kupfer, Kalkstein, Kohle; world-deposits.ts).
 */
export function ore(spec: WorldSpec, x: number, z: number, version?: number): Item | null {
  if (spec.generator === 'terrain') return legacyOre(x, z, version)
  if (spec.generator === 'testflat') return testOre(spec, x, z)
  if (spec.generator === 'world') return worldOre(spec, x, z)
  throw Error(`Unbekannter Weltgenerator: ${spec.generator}`)
}

/**
 * V0.10 F01: Lagerstätte einer Zelle (nur Generator 'world') mit dauerhafter ID, Vorrat, Konzentration, Tiefe und
 * Fördergrenze; null bedeutet: keine Lagerstätte, das Vorkommen ist unbegrenzt (Bestand, Testgitter).
 */
export function depositAt(spec: WorldSpec, x: number, z: number) {
  return spec.generator === 'world' ? depositAtCell(spec, x, z) : null
}

/** V0.10 F01: alle Lagerstätten einer Welt (Bestand/Testgitter: leer). */
export function deposits(spec: WorldSpec) {
  return spec.generator === 'world' ? depositList(spec) : []
}

/** V0.10 F01: Lagerstätte zu ihrer dauerhaften ID; null, wenn die Welt sie nicht kennt. */
export function depositOf(spec: WorldSpec, id: number) {
  return spec.generator === 'world' ? depositOfId(spec, id) : null
}

/**
 * V0.10 H00: Zellen einer Lagerstätte — jedes Feld ist 2 × 2 Zellen (F01). Für Führung und Ziele: die Zellen einer
 * bekannten Lagerstätte statt fester Altkoordinaten.
 */
export function depositCells(d: Deposit): { x: number; z: number }[] {
  return d.fields.flatMap((f) =>
    Array.from({ length: FIELD_SIZE * FIELD_SIZE }, (_, i) => ({
      x: f.x + (i % FIELD_SIZE),
      z: f.z + Math.floor(i / FIELD_SIZE),
    })),
  )
}

/**
 * Flüssigkeitslager: 'terrain' → terrain.fluidAt (Versionsargument, Bestand unverändert); 'testflat' → Wasserfeld
 * der Testwelt; 'world' → Fluss- und Seezellen des Gewässerverlaufs (D00) und Ölfelder (H02). Bestehende Öl- und Wasserstellen alter
 * Karten bleiben damit erhalten; nur der Generator 'world' nutzt den neuen Verlauf.
 */
export function fluid(spec: WorldSpec, x: number, z: number, version?: number): Fluid | null {
  if (spec.generator === 'terrain') return legacyFluidAt(x, z, version)
  if (spec.generator === 'testflat') return testFluid(spec, x, z)
  if (spec.generator === 'world') return isOilCell(spec, x, z) ? 'crude_oil' : worldFluid(spec, x, z)
  throw Error(`Unbekannter Weltgenerator: ${spec.generator}`)
}

/** V0.10 H02: Ölfelder (2 × 2 Zellen, unbegrenzt wie im Bestand) einer Welt des Generators 'world'; sonst leer. */
export function oilFields(spec: WorldSpec): readonly { x: number; z: number }[] {
  return spec.generator === 'world' ? oilList(spec) : []
}

/**
 * V0.10 D01: Wasserzelle (nur Generator 'world'). Dort arbeiten Wasserpumpen; alle anderen Gebäude weist die Bauprüfung
 * über die Fluidregel ab. Uferzellen sind Land: sie bleiben bebaubar, brauchen durch die Böschung aber ein Fundament.
 */
export function waterCell(spec: WorldSpec, x: number, z: number): boolean {
  return spec.generator === 'world' && isWaterCell(spec, x, z)
}

/** V0.10 D02: Furtzelle (nur Generator 'world'): Wasser, aber nur flach und darum zu Fuß durchwatbar. */
export function fordCell(spec: WorldSpec, x: number, z: number): boolean {
  return spec.generator === 'world' && isFordCell(spec, x, z)
}

/** V0.10 D02: Wasserfläche in Metern für einen Punkt auf einer Wasserzelle (Fluss: Spiegel an x; See: fester Spiegel), sonst null. */
export function waterSurface(spec: WorldSpec, xMeters: number, zMeters: number): number | null {
  return spec.generator === 'world' ? waterAt(spec, xMeters, zMeters) : null
}

/** Spiegel des Gewässerbeckens an einem Punkt (auch auf Uferzellen), sonst null — für die Darstellung der Wasserfläche. */
export function basinSurface(spec: WorldSpec, xMeters: number, zMeters: number): number | null {
  return spec.generator === 'world' ? basinLevel(spec, xMeters, zMeters) : null
}

/**
 * Bodenhöhe in Metern: 'terrain' → terrain.ground (bilinear über vertexHeight); 'testflat' → 0 (ebene Welt);
 * 'world' → bilineare Fläche des neuen Generators (C01).
 */
export function ground(spec: WorldSpec, xMeters: number, zMeters: number): number {
  if (spec.generator === 'terrain') return legacyGround(xMeters, zMeters)
  if (spec.generator === 'testflat') return testGround(spec, xMeters, zMeters)
  if (spec.generator === 'world') return worldHeightAt(spec, xMeters, zMeters)
  throw Error(`Unbekannter Weltgenerator: ${spec.generator}`)
}

// V0.10 C02: Neigung und Fundamentbedarf aus der gesamten Grundfläche sowie Höhenübergänge für spätere Brücken und
// Tunnel — gebunden an die Weltbeschreibung. Grenzwerte und Begründung am 4-m-Raster: src/core/world-terrain.ts.
export function footprintRise(spec: WorldSpec, cells: TerrainCells): number {
  return footprintRiseOf(cells, spec.cellMeters, (x, z) => ground(spec, x, z))
}
export function foundationCells(spec: WorldSpec, cells: TerrainCells): number {
  return foundationCellsOf(cells, spec.cellMeters, (x, z) => ground(spec, x, z))
}
/** Bebaubar nach Neigung: der Höhenunterschied der Grundfläche bleibt bis SLOPE_LIMIT (1,2 m auf 4 m). */
export function footprintBuildable(spec: WorldSpec, cells: TerrainCells): boolean {
  return footprintRise(spec, cells) <= SLOPE_LIMIT
}
/** Höhenübergang zur Nachbarzelle (dx, dz) mit Hinweisen auf Überführung und Tunnel. */
export function edgeProfile(spec: WorldSpec, x: number, z: number, dx: number, dz: number) {
  return edgeProfileOf(x, z, dx, dz, spec.cellMeters, (px, pz) => ground(spec, px, pz))
}

/**
 * Startpose in Metern (A10): 'terrain' → terrain.spawn unverändert (Zellmitte 126 m bei 4 m Raster);
 * 'testflat' → Zellmitte der Startzelle (Kartenmitte), 1,75 m über Grund, gleiche Blickrichtung.
 */
export function spawnPose(spec: WorldSpec): Pose {
  if (spec.generator === 'terrain') return spawn
  const cell = spec.generator === 'world' ? worldSpawnCell(spec) : testSpawnCell(spec),
    cm = spec.cellMeters,
    x = (cell.x + 0.5) * cm,
    z = (cell.z + 0.5) * cm
  return { ...spawn, x, y: ground(spec, x, z) + 1.75, z }
}

/**
 * Zelle der Versorgungsstation (A10): 'terrain' → terrain.station; 'world' → neben der Startzelle (H02);
 * 'testflat' → null (Testgelände hat keine).
 */
export function stationCell(spec: WorldSpec): { x: number; z: number } | null {
  if (spec.generator === 'terrain') return station
  return spec.generator === 'world' ? worldStationCell(spec) : null
}
