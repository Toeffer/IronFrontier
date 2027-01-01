import { expect, it } from 'vitest'
import { createWorldSpec, LEGACY_WORLD, MAX_SIDE } from '../../src/core/world-spec'
import { CONTENT_VERSION } from '../../src/data/catalog'
import {
  decodeWorld,
  decodeWorldSave,
  encodeWorld,
  INDUSTRIAL_CONTENT,
  CIVILIZATION_CONTENT,
  LEGACY_FOUNDATIONS_CONTENT,
  needsWorldHeader,
  profileFor,
  WORLD_SCHEMA_VERSION,
} from '../../src/persistence/world-codec'

// V0.10 A14 (D-82): Der Codec prüft Weltkopf, Versionspaar und Profil vor dem Aufbau einer Welt.
const wide = createWorldSpec({ width: 128, depth: 96, seed: 4242, generator: 'testflat', generatorVersion: 0, layout: 'testgrid' })
const square = createWorldSpec({ width: 512, depth: 512, seed: 7, generator: 'testflat', generatorVersion: 0, layout: 'testgrid' })
const header = encodeWorld(wide)

it('A14: der Weltkopf läuft verlustfrei hin und zurück', () => {
  expect(WORLD_SCHEMA_VERSION).toBe(26)
  expect(encodeWorld(LEGACY_WORLD)).toEqual({ width: 96, depth: 96, seed: 9146, generator: 'terrain', generatorVersion: 6, layout: 'legacy' })
  for (const spec of [LEGACY_WORLD, wide, square]) {
    const decoded = decodeWorld(encodeWorld(spec))
    expect(decoded).toEqual(spec)
    expect(Object.isFrozen(decoded)).toBe(true)
  }
  // Die Bestandskarte wird als sie selbst zurückgegeben und braucht keinen Kopf; jede andere Welt schon.
  expect(decodeWorld(encodeWorld(LEGACY_WORLD))).toBe(LEGACY_WORLD)
  expect(needsWorldHeader(LEGACY_WORLD)).toBe(false)
  expect(needsWorldHeader(wide)).toBe(true)
})

it('A14: ein fehlendes oder fremdes Feld wird abgelehnt und fällt nie auf das Altformat zurück', () => {
  for (const key of ['width', 'depth', 'seed', 'generator', 'generatorVersion', 'layout'])
    expect(() => decodeWorld({ ...header, [key]: undefined }), key).toThrow('Ungültige Weltbeschreibung')
  for (const bad of [null, undefined, 'welt', 7, [], { ...header, extra: 1 }])
    expect(() => decodeWorld(bad)).toThrow('Ungültige Weltbeschreibung')
  // Auch ein fast vollständiger Bestandskopf mit einem Defekt bleibt abgelehnt statt still zur Bestandskarte zu werden.
  expect(() => decodeWorld({ ...encodeWorld(LEGACY_WORLD), width: undefined })).toThrow('Ungültige Weltbeschreibung')
})

it('A14: unbekannte Versionen und Startwerte werden abgelehnt', () => {
  for (const bad of [{ generator: 'moon' }, { layout: 'galaxy' }, { generatorVersion: -1 }, { generatorVersion: 1.5 }, { seed: -1 }, { seed: 4294967296 }, { seed: NaN }])
    expect(() => decodeWorld({ ...header, ...bad }), JSON.stringify(bad)).toThrow('Ungültige Weltbeschreibung')
  const terrain = encodeWorld(LEGACY_WORLD)
  expect(() => decodeWorld({ ...terrain, generatorVersion: 0 })).toThrow('Generatorversion')
  expect(() => decodeWorld({ ...terrain, generatorVersion: 7 })).toThrow('Generatorversion')
  expect(() => decodeWorld({ ...header, generatorVersion: 3 })).toThrow('versionslos')
  // Ältere Geländeversionen des Bestandsgenerators bleiben lesbar (D-03).
  expect(decodeWorld({ ...terrain, generatorVersion: 5 })).toEqual({ ...LEGACY_WORLD, generatorVersion: 5 })
})

it('A14: absichtlich riesige Maße werden abgelehnt, bevor gerechnet wird', () => {
  for (const bad of [
    { width: 1e6 }, { depth: 1e6 }, { width: MAX_SIDE + 1 }, { depth: MAX_SIDE + 1 }, { width: Number.MAX_SAFE_INTEGER },
    { width: Number.MAX_VALUE }, { width: Infinity }, { width: 0 }, { depth: -4 }, { width: 12.5 },
  ])
    expect(() => decodeWorld({ ...header, ...bad }), JSON.stringify(bad)).toThrow('Ungültige Weltbeschreibung')
})

it('A14: widersprüchliche Paare aus Generator, Layout, Maßen und Startwert werden abgelehnt', () => {
  const terrain = encodeWorld(LEGACY_WORLD)
  expect(() => decodeWorld({ ...terrain, width: 128 })).toThrow('Layout legacy nur für 96 × 96')
  expect(() => decodeWorld({ ...terrain, width: 128, layout: 'testgrid' })).toThrow('Generator terrain nur für 96 × 96')
  expect(() => decodeWorld({ ...terrain, seed: 4242 })).toThrow('Startwert 9146')
  expect(() => decodeWorld({ ...terrain, layout: 'testgrid' })).toThrow('Layout legacy')
  // 128 × 96 mit Bestandslayout: die feste Regionstabelle kennt nur 96 × 96.
  expect(() => decodeWorld({ ...header, layout: 'legacy' })).toThrow('Layout legacy nur für 96 × 96')
  // Testgelände unterhalb seiner Randannahme (24 Zellen) und mit fremder Version.
  expect(() => decodeWorld({ ...header, width: 23, depth: 24 })).toThrow('Testgelände braucht Maße ab 24')
  expect(() => decodeWorld({ ...header, depth: 23 })).toThrow('Testgelände braucht Maße ab 24')
  expect(() => decodeWorld({ ...header, generatorVersion: 1 })).toThrow('versionslos')
})

it('C00: der Generator world lädt nur bekannte Versionen und ausreichende Maße', () => {
  const spec = createWorldSpec({ width: 512, depth: 512, seed: 7, generator: 'world', generatorVersion: 1, layout: 'testgrid' }),
    world = encodeWorld(spec)
  expect(decodeWorld(world)).toEqual(spec)
  expect(() => decodeWorld({ ...world, generatorVersion: 0 })).toThrow('Generatorversion 1..5')
  expect(() => decodeWorld({ ...world, generatorVersion: 6 })).toThrow('Generatorversion 1..5')
  // 4 und 6 sind Zivilisationswelten mit großen Lagern.
  expect(() => decodeWorld({ ...world, generatorVersion: 4 })).toThrow('nur für Zivilisation')
  expect(() => decodeWorld({ ...world, width: 23 })).toThrow('Generator world braucht Maße ab 24')
})

it('A14: die Inhaltsversion bestimmt Profil und Foundations vor dem Weltaufbau', () => {
  expect(profileFor(CONTENT_VERSION)).toEqual({ profile: 'legacy', foundations: false })
  expect(profileFor(LEGACY_FOUNDATIONS_CONTENT)).toEqual({ profile: 'legacy', foundations: true })
  expect(profileFor(INDUSTRIAL_CONTENT)).toEqual({ profile: 'industrial', foundations: true })
  // D-100: 25 ist das Zivilisationsprofil, 26 ist unbekannt.
  expect(profileFor(CIVILIZATION_CONTENT)).toEqual({ profile: 'industrial', foundations: true, civilization: true })
  for (const bad of [21, 26, 1, '22', undefined, null, 22.5]) expect(profileFor(bad)).toBeNull()
  expect(decodeWorldSave(header, CONTENT_VERSION)).toEqual({ profile: 'legacy', foundations: false, spec: wide })
  expect(decodeWorldSave(header, INDUSTRIAL_CONTENT)).toEqual({ profile: 'industrial', foundations: true, spec: wide })
  for (const bad of [21, 26, '24', undefined]) expect(() => decodeWorldSave(header, bad)).toThrow('Inhaltsversion')
  expect(() => decodeWorldSave(undefined, CONTENT_VERSION)).toThrow('Weltbeschreibung')
})
