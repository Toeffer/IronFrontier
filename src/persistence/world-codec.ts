// V0.10 A14 (D-82): isolierter Codec für die Weltbeschreibung neuer Spielstände (Schema 26).
// Er prüft Maße, Layout, Startwert, Generator, zulässige Versionskombination und Profil, bevor eine Welt
// aufgebaut wird. Die Weltgröße wird nie aus vorhandenen Gebäuden abgeleitet; ein unvollständiger oder
// beschädigter Kopf wird abgelehnt und nie stillschweigend als Bestandskarte (Altformat) gelesen.
import { groundOf, planetVersions } from '../core/planet-ground'
import { DEPTH, SEED, TERRAIN_VERSION, WIDTH } from '../core/terrain'
import {
  LEGACY_WORLD,
  createWorldSpec,
  type GeneratorId,
  type LayoutId,
  type WorldSpec,
} from '../core/world-spec'
import { CIVILIZATION_GENERATOR_VERSION, richDeposits, WORLD_GENERATOR_VERSION } from '../core/world-terrain'
import { CONTENT_VERSION } from '../data/catalog'

/** Schemaversion der Spielstände mit Weltkopf (A13, D-82). */
export const WORLD_SCHEMA_VERSION = 26
/**
 * V0.10 F03 (D-82): Schema 27 = Schema 26 plus optionales Objekt `deposits` (Lagerstätten-Abweichungen [ID, Rest]).
 * Es wird nur geschrieben, wenn eine Lagerstätte nicht mehr den vollen Vorrat des Generators hat; ältere Fassungen
 * lehnen 27 ab, statt die Abweichung still zu verlieren.
 */
export const DEPOSIT_SCHEMA_VERSION = 27
/**
 * V0.10 G04 (D-82): Schema 28 = Schema 27 plus optionales Objekt `exploration` (Aufdeckung als Zellenläufe
 * [[z, x0, x1], …] und beprobte Lagerstätten-IDs, nur Generator 'world'). Es wird nur geschrieben, wenn der
 * Kenntnisstand von der Startfläche abweicht; ältere Fassungen lehnen 28 ab, statt Erkundung still zu verlieren.
 */
export const EXPLORATION_SCHEMA_VERSION = 28
/**
 * V0.10 G05 (D-82): Schema 29 = Schema 28 plus optionales Objekt `trip` (laufende Erkundungsfahrt: Ziel, Fahrtweg,
 * Phase, Stand, Tick). Es wird nur geschrieben, solange eine Fahrt läuft; ältere Fassungen lehnen 29 ab.
 */
export const TRIP_SCHEMA_VERSION = 29
/** Inhaltsversionen, die Schema 26 trägt: Klassik (22), Foundations klassisch (23), Foundations Industrie (24). */
export const LEGACY_FOUNDATIONS_CONTENT = 23
export const INDUSTRIAL_CONTENT = 24
/** D-100: Zivilisationsprofil (Industrie mit Siedlern als Kunden), nur neue Welten; ältere Fassungen lehnen es ab. */
export const CIVILIZATION_CONTENT = 25
export const WORLD_CONTENTS: readonly number[] = [CONTENT_VERSION, LEGACY_FOUNDATIONS_CONTENT, INDUSTRIAL_CONTENT, CIVILIZATION_CONTENT]
/** Kleinste Kante des Testgeländes: Layout-Annahme aus `src/core/test-terrain.ts` (width, depth ≥ 24). */
const TEST_MIN_SIDE = 24
export type WorldProfile = 'legacy' | 'industrial'
export type SaveProfile = { profile: WorldProfile; foundations: boolean; civilization?: boolean }
/** Der Weltkopf, wie er im Spielstand steht. */
export type WorldHeader = {
  width: number
  depth: number
  seed: number
  generator: GeneratorId
  generatorVersion: number
  layout: LayoutId
}
const FIELDS = ['width', 'depth', 'seed', 'generator', 'generatorVersion', 'layout'] as const

function fail(detail: string): never {
  throw Error('Ungültige Weltbeschreibung · ' + detail)
}

/** Profil und Foundations folgen der Inhaltsversion; unbekannte Inhalte werden abgelehnt. */
export function profileFor(contentVersion: unknown): SaveProfile | null {
  if (contentVersion === CONTENT_VERSION) return { profile: 'legacy', foundations: false }
  if (contentVersion === LEGACY_FOUNDATIONS_CONTENT) return { profile: 'legacy', foundations: true }
  if (contentVersion === INDUSTRIAL_CONTENT) return { profile: 'industrial', foundations: true }
  if (contentVersion === CIVILIZATION_CONTENT) return { profile: 'industrial', foundations: true, civilization: true }
  return null
}

/** Weltbeschreibung → Weltkopf des Spielstands; verlustfrei, nur die sechs Kopffelder. */
export function encodeWorld(spec: WorldSpec): WorldHeader {
  return {
    width: spec.width,
    depth: spec.depth,
    seed: spec.seed,
    generator: spec.generator,
    generatorVersion: spec.generatorVersion,
    layout: spec.layout,
  }
}

/**
 * Weltkopf → geprüfte, eingefrorene Weltbeschreibung. Wirft bei fehlenden, unbekannten oder
 * widersprüchlichen Feldern; die Bestandskarte wird als `LEGACY_WORLD` selbst zurückgegeben.
 */
// D-101: Version 4 (große Lagerstätten) gibt es nur im Zivilisationsprofil; sonst bleibt sie unbekannt.
export function decodeWorld(value: unknown, civilization = false): WorldSpec {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) fail('Kopf fehlt')
  const o = value as Record<string, unknown>
  for (const key of Object.keys(o)) if (!(FIELDS as readonly string[]).includes(key)) fail('unbekanntes Feld ' + key)
  for (const key of FIELDS) if (o[key] === undefined) fail(key + ' fehlt')
  // createWorldSpec prüft Ganzzahlen und Listen; riesige Maße scheitern dort, bevor gerechnet wird.
  const spec = createWorldSpec({
    width: o.width as number,
    depth: o.depth as number,
    seed: o.seed as number,
    generator: o.generator as string,
    generatorVersion: o.generatorVersion as number,
    layout: o.layout as string,
  })
  // Zusammenhänge, die keine gültige Welt ergeben: der Bestandsgenerator ist auf 96 × 96 mit Startwert 9146
  // festgelegt, das Bestandslayout kennt nur 96 × 96, das Testgelände setzt seinen bebaubaren Rand voraus.
  if (spec.layout === 'legacy' && (spec.width !== WIDTH || spec.depth !== DEPTH)) fail('Layout legacy nur für 96 × 96')
  if (spec.generator === 'terrain') {
    if (spec.width !== WIDTH || spec.depth !== DEPTH) fail('Generator terrain nur für 96 × 96')
    if (spec.seed !== SEED) fail('Generator terrain nur mit Startwert ' + SEED)
    if (spec.layout !== 'legacy') fail('Generator terrain nur mit Layout legacy')
    if (spec.generatorVersion < 1 || spec.generatorVersion > TERRAIN_VERSION)
      fail('Generatorversion 1..' + TERRAIN_VERSION)
  } else if (spec.generator === 'testflat') {
    if (spec.generatorVersion !== 0) fail('Testgelände ist versionslos')
    if (spec.width < TEST_MIN_SIDE || spec.depth < TEST_MIN_SIDE) fail('Testgelände braucht Maße ab ' + TEST_MIN_SIDE)
  } else if (spec.generator === 'planet') {
    // D-114: size and ground belong to the version of the planet.
    if (!planetVersions().includes(spec.generatorVersion)) fail('Planet der Version ' + spec.generatorVersion + ' ist nicht vorhanden')
    const { side } = groundOf(spec)
    if (spec.width !== 3 * side || spec.depth !== 2 * side || (spec.layout !== 'planet' && spec.layout !== 'planet_city')) fail('Maße passen nicht zum Planeten')
    if (!civilization && richDeposits(spec)) fail('Planet mit großen Lagerstätten nur für Zivilisation')
  } else if (spec.generator === 'world') {
    // V0.10 C00: die Höhen hängen an der Generatorversion; eine unbekannte Version würde still anderes Gelände laden.
    const newest = civilization ? CIVILIZATION_GENERATOR_VERSION : WORLD_GENERATOR_VERSION
    if (spec.generatorVersion < 1 || spec.generatorVersion > newest) fail('Generatorversion 1..' + newest)
    if (!civilization && richDeposits(spec)) fail('Generatorversion ' + spec.generatorVersion + ' nur für Zivilisation')
    // Startzelle und Bauregel teilen die Randannahme des Testgeländes (world-terrain.ts).
    if (spec.width < TEST_MIN_SIDE || spec.depth < TEST_MIN_SIDE) fail('Generator world braucht Maße ab ' + TEST_MIN_SIDE)
  }
  return needsWorldHeader(spec) ? spec : LEGACY_WORLD
}

/** Prüft Weltkopf und Inhaltsversion gemeinsam, bevor eine Welt aufgebaut wird (Reihenfolge nach D-82). */
export function decodeWorldSave(world: unknown, contentVersion: unknown): SaveProfile & { spec: WorldSpec } {
  const pack = profileFor(contentVersion)
  if (!pack) fail('Inhaltsversion ' + String(contentVersion))
  return { ...pack, spec: decodeWorld(world, pack.civilization) }
}

/**
 * Ob eine Welt als Schema 26 mit Kopf geschrieben wird: die Bestandskarte behält ihre bisherigen Paare
 * 23/22, 25/23 und 25/24. Vergleicht die Weltmaße, nicht die Objektidentität.
 */
export function needsWorldHeader(spec: WorldSpec): boolean {
  return !(
    spec.width === LEGACY_WORLD.width &&
    spec.depth === LEGACY_WORLD.depth &&
    spec.seed === LEGACY_WORLD.seed &&
    spec.generator === LEGACY_WORLD.generator &&
    spec.generatorVersion === LEGACY_WORLD.generatorVersion &&
    spec.layout === LEGACY_WORLD.layout
  )
}
