// V0.10 A04: Testgenerator 'testflat' — bewusst getrennt vom freigegebenen
// Generator 'terrain' (src/core/terrain.ts). Dient ausschließlich Tests und
// Multi-Settlement-Szenarien (A05 ff.), nie freigegebenen Spielständen.
// Layout-Annahme: width, depth ≥ 24, damit die drei 2×2-Felder (Ecke NW,
// Ecke SE, Ecke SW) in den bebaubaren Rand passen und nicht überlappen.
// Abhängigkeit einigeway: test-terrain → world-spec (world-spec kennt es nicht).
import type { Item } from '../data/catalog'
import type { Fluid } from '../data/fluids'
import { inBounds, type WorldSpec } from './world-spec'

/** Zellen breite Rand um die Karte, der im Testgelände bebaubar ist. */
export const MARGIN = 8
/** Abstand der 2×2-Felder vom Kartenrand (MARGIN + PATCH_INSET). */
const PATCH_INSET = 2
/** Ursprung der Felder vom entgegengesetzten Rand (side - 12). */
const FAR_ORIGIN_OFFSET = 12

/** true nur für (x, z) im bebaubaren Rand (MARGIN..side-1-MARGIN) der Testwelt. */
export function testBuildable(spec: WorldSpec, x: number, z: number): boolean {
  return (
    inBounds(spec, x, z) &&
    x >= MARGIN &&
    x <= spec.width - 1 - MARGIN &&
    z >= MARGIN &&
    z <= spec.depth - 1 - MARGIN
  )
}

function in2x2(v: number, origin: number): boolean {
  return v === origin || v === origin + 1
}

/** Eisen in der NW-, Kupfer in der SE-Ecke als 2×2-Feld; sonst null (auch außerhalb der Karte). */
export function testOre(spec: WorldSpec, x: number, z: number): Item | null {
  if (!inBounds(spec, x, z)) return null
  const inset = MARGIN + PATCH_INSET
  if (in2x2(x, inset) && in2x2(z, inset)) return 'iron_ore'
  if (in2x2(x, spec.width - FAR_ORIGIN_OFFSET) && in2x2(z, spec.depth - FAR_ORIGIN_OFFSET))
    return 'copper_ore'
  return null
}

/** Wasser in der SW-Ecke als 2×2-Feld; sonst null (auch außerhalb der Karte). */
export function testFluid(spec: WorldSpec, x: number, z: number): Fluid | null {
  if (!inBounds(spec, x, z)) return null
  const inset = MARGIN + PATCH_INSET
  if (in2x2(x, inset) && in2x2(z, spec.depth - FAR_ORIGIN_OFFSET)) return 'water'
  return null
}

/** Ebener Boden: 0 für endliche Meter, NaN für nicht endliche (analog zum Bestand bei ungültiger Eingabe). */
export function testGround(spec: WorldSpec, xMeters: number, zMeters: number): number {
  return Number.isFinite(xMeters) && Number.isFinite(zMeters) ? 0 : NaN
}

/** Startzelle der Testwelt: Kartenmitte (floor(width/2), floor(depth/2)); bebaubar für width, depth ≥ 24. */
export function testSpawnCell(spec: WorldSpec): { x: number; z: number } {
  return { x: Math.floor(spec.width / 2), z: Math.floor(spec.depth / 2) }
}