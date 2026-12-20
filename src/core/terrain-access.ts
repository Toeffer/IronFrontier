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
} from './terrain'
import { testBuildable, testFluid, testGround, testOre } from './test-terrain'
import type { WorldSpec } from './world-spec'

/** Bebaubar: 'terrain' → terrain.buildable; 'testflat' → Randregel der Testwelt. */
export function buildable(spec: WorldSpec, x: number, z: number): boolean {
  if (spec.generator === 'terrain') return legacyBuildable(x, z)
  if (spec.generator === 'testflat') return testBuildable(spec, x, z)
  throw Error(`Unbekannter Weltgenerator: ${spec.generator}`)
}

/**
 * Erzlager: 'terrain' → terrain.ore mit optionalem Versionsargument (ältere
 * Terrainversionen liefern weniger Felder, D-03); 'testflat' → feste Testfelder.
 */
export function ore(spec: WorldSpec, x: number, z: number, version?: number): Item | null {
  if (spec.generator === 'terrain') return legacyOre(x, z, version)
  if (spec.generator === 'testflat') return testOre(spec, x, z)
  throw Error(`Unbekannter Weltgenerator: ${spec.generator}`)
}

/** Flüssigkeitslager: 'terrain' → terrain.fluidAt (Versionsargument); 'testflat' → Wasserfeld der Testwelt. */
export function fluid(spec: WorldSpec, x: number, z: number, version?: number): Fluid | null {
  if (spec.generator === 'terrain') return legacyFluidAt(x, z, version)
  if (spec.generator === 'testflat') return testFluid(spec, x, z)
  throw Error(`Unbekannter Weltgenerator: ${spec.generator}`)
}

/** Bodenhöhe in Metern: 'terrain' → terrain.ground (bilinear über vertexHeight); 'testflat' → 0 (ebene Welt). */
export function ground(spec: WorldSpec, xMeters: number, zMeters: number): number {
  if (spec.generator === 'terrain') return legacyGround(xMeters, zMeters)
  if (spec.generator === 'testflat') return testGround(spec, xMeters, zMeters)
  throw Error(`Unbekannter Weltgenerator: ${spec.generator}`)
}