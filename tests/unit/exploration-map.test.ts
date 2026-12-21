import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { expect, it } from 'vitest'
import { deposits } from '../../src/core/terrain-access'
import { WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { createWorldSpec, LEGACY_WORLD, type WorldSpec } from '../../src/core/world-spec'
import { FOG_ALPHA, FOG_RGB, fogBytes } from '../../src/rendering/groundmap'
import { WorldOreView } from '../../src/rendering/landscape'
import { Overview } from '../../src/rendering/overview'
import { Exploration } from '../../src/simulation/exploration'
import { SessionWorld } from '../../src/simulation/objectives'
import { logisticsMap } from '../../src/ui/logistics'

// V0.10 G01: Kartenaufdeckung darstellen — Karte (Vorkommen-Ebene und Nebel), Kartennebel-Bild der Draufsicht und
// sichtbare Erzfelder. Bestandskarten behalten ihre alte Übersicht. Regeln: docs/DECISIONS.md D-84.
const worldSpec = (width = 128, depth = 96, seed = 7): WorldSpec =>
  createWorldSpec({ width, depth, seed, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
const cm = 4
const cam = { x: 64, z: 48, yaw: 0 }
const oresIn = (svg: string) => (/<g fill="#8a5a2b">(.*?)<\/g>/.exec(svg)?.[1] ?? '').match(/<rect/g)?.length ?? 0
function fogArea(svg: string) {
  const body = /<g data-fog="1"[^>]*>(.*?)<\/g>/.exec(svg)?.[1] ?? ''
  let n = 0
  for (const m of body.matchAll(/<rect x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)"/g)) n += Number(m[3]) * Number(m[4])
  return n
}

it('G01: die Karte zeigt nur bekannte Vorkommen und legt unbekannte Flächen unter den Nebel', () => {
  const spec = worldSpec(),
    w = new SessionWorld(true, 'industrial', spec),
    e = w.exploration,
    known = e.knownCells().length,
    map = logisticsMap(w, cam, w.regionsUnlocked)
  expect(known).toBeGreaterThan(0)
  // Vorkommen-Ebene: genau die Zellen bekannter Lagerstätten.
  expect(oresIn(map)).toBe(known)
  // Ein unbekanntes, fernes Lager steht nicht auf der Karte.
  const far = deposits(spec).find((d) => e.depositState(d.id) === 'unknown')!
  expect(far).toBeDefined()
  const farRect = '<rect x="' + far.x + '" y="' + far.z + '" width="1" height="1"/>'
  expect(map).not.toContain(farRect)
  // Der Nebel bedeckt genau die unbekannten Zellen (Zellenläufe je Zeile).
  expect(fogArea(map)).toBe(spec.width * spec.depth - e.revealedCount)
  expect(fogArea(map)).toBeGreaterThan(0)
  // Ebenen umschalten: Vorkommen aus → keine Erzzeichen; Vorkommen an → dieselben bekannten, nie das unbekannte.
  const without = logisticsMap(w, cam, w.regionsUnlocked, new Set(['power']))
  expect(without).not.toContain('data-layer="deposits"')
  expect(oresIn(without)).toBe(0)
  expect(fogArea(without)).toBe(fogArea(map))
  const again = logisticsMap(w, cam, w.regionsUnlocked, new Set(['deposits']))
  expect(oresIn(again)).toBe(known)
  expect(again).not.toContain(farRect)
  // Kameraposition (Draufsicht) und ihr Zoomen ändern nichts: derselbe Kenntnisstand, dieselbe Karte.
  const moved = logisticsMap(w, { x: 5, z: 90, yaw: 2 }, w.regionsUnlocked)
  expect(oresIn(moved)).toBe(known)
  expect(fogArea(moved)).toBe(fogArea(map))
  // Erst die Spielerposition deckt das ferne Lager auf: es erscheint in der Vorkommen-Ebene, der Nebel schrumpft.
  e.reveal((far.x + 1) * cm, (far.z + 1) * cm)
  const explored = logisticsMap(w, cam, w.regionsUnlocked)
  expect(oresIn(explored)).toBeGreaterThan(known)
  expect(explored).toContain(farRect)
  expect(fogArea(explored)).toBeLessThan(fogArea(map))
  expect(fogArea(explored)).toBe(spec.width * spec.depth - e.revealedCount)
})

it('G01: Bestandskarten behalten ihre alte Karte ohne Nebel und mit ihren festen Vorkommen', () => {
  const w = new SessionWorld(),
    map = logisticsMap(w, cam, w.regionsUnlocked)
  expect(map).not.toContain('data-fog')
  expect(oresIn(map)).toBeGreaterThan(0)
  expect(oresIn(logisticsMap(w, cam, w.regionsUnlocked, new Set(['power'])))).toBe(0)
  expect(new Exploration(LEGACY_WORLD).revealedCount).toBe(LEGACY_WORLD.width * LEGACY_WORLD.depth)
})

it('G01: der Kartennebel ist ein Bild mit einem Texel je Zelle — unbekannt dunkel, entdeckt durchsichtig', () => {
  const spec = worldSpec(),
    e = new Exploration(spec),
    bytes = fogBytes(spec, e)
  expect(bytes.length).toBe(spec.width * spec.depth * 4)
  const texel = (x: number, z: number) => [...bytes.subarray((z * spec.width + x) * 4, (z * spec.width + x) * 4 + 4)]
  // Eine entdeckte Zelle (Startfläche) ist durchsichtig, eine unbekannte trägt Farbe und Deckkraft des Nebels.
  let seen: [number, number] | null = null
  outer: for (let z = 0; z < spec.depth; z++)
    for (let x = 0; x < spec.width; x++)
      if (e.seen(x, z)) {
        seen = [x, z]
        break outer
      }
  expect(seen).not.toBeNull()
  expect(texel(seen![0], seen![1])).toEqual([0, 0, 0, 0])
  const far = deposits(spec).find((d) => e.depositState(d.id) === 'unknown')!
  expect(texel(far.x, far.z)).toEqual([FOG_RGB[0], FOG_RGB[1], FOG_RGB[2], FOG_ALPHA])
  // Zahl der dunklen Texel = Zahl der unbekannten Zellen; zweimal backen liefert dieselben Bytes.
  let dark = 0
  for (let i = 3; i < bytes.length; i += 4) if (bytes[i] === FOG_ALPHA) dark++
  expect(dark).toBe(spec.width * spec.depth - e.revealedCount)
  expect(fogBytes(spec, e)).toEqual(bytes)
  // Nach dem Aufdecken wird genau das Lager durchsichtig; der Rest bleibt.
  e.reveal((far.x + 1) * cm, (far.z + 1) * cm)
  const after = fogBytes(spec, e)
  expect(after.length).toBe(bytes.length)
  for (let dz = 0; dz < 2; dz++)
    for (let dx = 0; dx < 2; dx++) {
      const k = ((far.z + dz) * spec.width + far.x + dx) * 4
      expect(after[k + 3]).toBe(0)
    }
})

it('G01: sichtbare Erzfelder — nur bekannte Lagerstätten der neuen Welt, Bestand bleibt leer', () => {
  const scene = new Scene(new NullEngine()),
    view = new WorldOreView(scene),
    spec = worldSpec(),
    w = new SessionWorld(true, 'industrial', spec),
    e = w.exploration
  expect(view.update(null)).toBe(0)
  const known = e.knownCells().length
  expect(known).toBeGreaterThan(0)
  expect(view.update(e)).toBe(known)
  expect(view.update(e)).toBe(known)
  // Ein unbekanntes Lager erscheint erst, wenn der Spieler davorsteht.
  const far = deposits(spec).find((d) => e.depositState(d.id) === 'unknown')!
  const meshes = () => scene.meshes.filter((m) => m.name.startsWith('Erzfeld')).length
  const before = meshes()
  expect(before).toBeGreaterThan(0)
  e.reveal((far.x + 1) * cm, (far.z + 1) * cm)
  expect(view.update(e)).toBeGreaterThan(known)
  // Bestandskarten zeichnen ihre Erzadern fest in landscape(); diese Ansicht bleibt dort leer.
  expect(view.update(new Exploration(LEGACY_WORLD))).toBe(0)
  expect(meshes()).toBe(0)
  view.dispose()
  scene.dispose()
})

it('G01: der Kartennebel der Draufsicht nur für neue Welten, nie in der Ich-Ansicht', () => {
  const scene = new Scene(new NullEngine()),
    spec = worldSpec(),
    overview = new Overview(scene, spec),
    fog = scene.getMeshByName('Kartennebel')!
  expect(fog).toBeTruthy()
  expect(fog.isEnabled()).toBe(false)
  const world = { spec, exploration: new Exploration(spec) }
  // Ich-Ansicht: kein Nebel, auch für neue Welten.
  overview.updateFog(world, false)
  expect(fog.isEnabled()).toBe(false)
  // Draufsicht: Nebel an, Textur in Kartenmaß.
  overview.updateFog(world, true)
  expect(fog.isEnabled()).toBe(true)
  expect(fog.scaling.x).toBe(spec.width * cm)
  expect(fog.scaling.z).toBe(spec.depth * cm)
  // Bestandskarten sind vollständig entdeckt (G00) und behalten ihre alte Übersicht ohne Nebel.
  overview.updateFog({ spec: LEGACY_WORLD, exploration: new Exploration(LEGACY_WORLD) }, true)
  expect(fog.isEnabled()).toBe(false)
  // Sichtbarkeit und Zoom ändern den Kenntnisstand nicht: erneut einschalten zeigt denselben Stand.
  overview.updateFog(world, false)
  overview.updateFog(world, true)
  expect(fog.isEnabled()).toBe(true)
  expect(world.exploration.revealedCount).toBe(new Exploration(spec).revealedCount)
  scene.dispose()
})

