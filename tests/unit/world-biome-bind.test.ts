import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { NatureView } from '../../src/rendering/landscape'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { GroundSections } from '../../src/rendering/ground-sections'
import { expect, it } from 'vitest'
import { ore, spawnPose as poseOf } from '../../src/core/terrain-access'
import { biomeAt, biomeAtCell, HOME_STAND_OFFSETS, HOME_STANDS, standCellKey } from '../../src/core/world-biome'
import { isWaterCell, WORLD_GENERATOR_VERSION, worldBuildable, worldSpawnCell } from '../../src/core/world-terrain'
import { createWorldSpec, LEGACY_WORLD } from '../../src/core/world-spec'
import { decode, encode } from '../../src/persistence/schema'
import { Coppice } from '../../src/rendering/coppice'
import { BIOME_TREES, biomeTrees } from '../../src/rendering/nature'
import { regrowth, harvest, standAt, stands, standsOf } from '../../src/simulation/fieldwork'
import { SessionWorld } from '../../src/simulation/objectives'

// V0.10 E01: die Biome (E00) versorgen Niederwald, Vegetation und Startorte aus derselben Quelle; stabile IDs und
// Speicherung der Schnittstände.
const worldSpec = (seed: number, width = 512, depth = 512) =>
  createWorldSpec({ width, depth, seed, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
const flatSpec = createWorldSpec({ width: 96, depth: 96, seed: 9146, generator: 'testflat', generatorVersion: 1, layout: 'testgrid' })
const centre = (i: number) => (i + 0.5) * 4

it('E01: Niederwald-Standorte des neuen Geländes kommen aus dem Biom; Bestand bleibt fest', () => {
  const spec = worldSpec(7)
  const list = standsOf(spec)
  expect(list.length, 'Standorte').toBeGreaterThan(20)
  const spawn = worldSpawnCell(spec),
    home = new Set(HOME_STAND_OFFSETS.map(([dx, dz]) => `${spawn.x + dx},${spawn.z + dz}`))
  let inHome = 0
  for (const [x, z] of list) {
    expect(isWaterCell(spec, x, z), `trocken ${x},${z}`).toBe(false)
    expect(ore(spec, x, z), `kein Erz ${x},${z}`).toBeNull()
    expect(worldBuildable(spec, x, z), `im Rand ${x},${z}`).toBe(true)
    if (home.has(`${x},${z}`)) {
      inHome++
      continue
    }
    // Außerhalb des Start-Hains nur Biome mit Niederwald-Vorteil (Wald dicht, Grasland und Küste verstreut).
    expect(['forest', 'grassland', 'coast'], `${x},${z}`).toContain(biomeAtCell(spec, x, z))
  }
  expect(inHome, 'Start-Hain').toBeGreaterThanOrEqual(HOME_STANDS)
  // Stabile IDs: gleiche Welt → gleiche Liste, Zellschlüssel eindeutig, Sortierung nach (z, x).
  expect(standsOf(worldSpec(7))).toEqual(list)
  expect(new Set(list.map(([x, z]) => standCellKey(x, z))).size).toBe(list.length)
  for (let i = 1; i < list.length; i++)
    expect(list[i][1] > list[i - 1][1] || (list[i][1] === list[i - 1][1] && list[i][0] > list[i - 1][0])).toBe(true)
  // Bestand und Testgitter behalten ihre feste Liste; andere Seeds haben andere Listen.
  expect(standsOf(LEGACY_WORLD)).toBe(stands)
  expect(standsOf(flatSpec)).toBe(stands)
  expect(standsOf(worldSpec(1))).not.toEqual(list)
})

it('E01: Ernten, Nachwachsen, Speichern und Laden mit stabilen Standort-IDs', () => {
  const spec = worldSpec(7)
  const w = new SessionWorld(true, 'industrial', spec)
  w.guide.enabled = false
  const list = standsOf(spec),
    [x, z] = list[0]
  expect(w.work.cuts.length, 'Schnittliste').toBe(list.length)
  expect(standAt(x, z, spec)).toBe(0)
  expect(standAt(x, z), 'Bestandsregel ohne Welt').toBe(-1)
  expect(harvest(w, x, z, 2)).toBe('ok')
  expect(w.inventory.biomass).toBe(8)
  expect(harvest(w, x, z, 2), 'noch geschnitten').toBe('missing')
  expect(w.work.cuts[0]).toBe(w.tick + regrowth)
  for (let i = 0; i < regrowth + 1; i++) w.step()
  expect(harvest(w, x, z, 2), 'nachgewachsen').toBe('ok')
  // Speichern und Laden: derselbe Standort trägt denselben Schnittstand (stabile ID, stabile Reihenfolge).
  const back = decode(encode(w, poseOf(spec))).world as SessionWorld
  expect(standsOf(back.spec)).toEqual(list)
  expect(back.work.cuts.length).toBe(list.length)
  expect(back.work.cuts[0]).toBe(w.work.cuts[0])
  expect(harvest(back, x, z, 2), 'nach dem Laden noch geschnitten').toBe('missing')
  for (let i = 0; i < regrowth + 1; i++) back.step()
  expect(harvest(back, x, z, 2), 'nach dem Laden nachgewachsen').toBe('ok')
})

it('E01: Niederwald der Darstellung folgt den Standorten der geladenen Welt', () => {
  const scene = new Scene(new NullEngine())
  const coppice = new Coppice(scene)
  const spec = worldSpec(7)
  const w = new SessionWorld(true, 'industrial', spec)
  w.guide.enabled = false
  const enabled = () => {
    let n = 0
    for (let i = 0; i < standsOf(spec).length; i++) if (coppice.visible(i)) n++
    return n
  }
  coppice.update(w)
  expect(coppice.active(), 'alle Standorte').toBe(standsOf(spec).length)
  expect(enabled(), 'sichtbare Standorte').toBe(standsOf(spec).length)
  // Ein geschnittener Standort (Simulation: work.cuts) verschwindet aus der Darstellung.
  w.work.cuts[0] = w.tick + 100
  coppice.update(w)
  expect(coppice.visible(0)).toBe(false)
  expect(enabled()).toBe(standsOf(spec).length - 1)
  // Weltwechsel: der Bestand hat seine feste Liste.
  coppice.update(new SessionWorld(true, 'industrial', LEGACY_WORLD))
  expect(coppice.active(), 'Bestand').toBe(stands.length)
  coppice.update(null)
  expect(coppice.active()).toBe(0)
  scene.dispose()
})

it('E01: Vegetation des neuen Geländes folgt dem Biom, nicht dem Wasser', () => {
  const spec = worldSpec(7)
  // Ein Waldabschnitt trägt deutlich mehr Bäume als ein Wüstenabschnitt; die Abfrage ist deterministisch.
  const find = (biome: string, size = 12) => {
    for (let z = 0; z + size < spec.depth; z += 8)
      for (let x = 0; x + size < spec.width; x += 8) {
        let all = true
        for (let dz = 0; dz < size && all; dz++)
          for (let dx = 0; dx < size && all; dx++) if (biomeAtCell(spec, x + dx, z + dz) !== biome) all = false
        if (all) return { x0: x, z0: z, x1: x + size - 1, z1: z + size - 1 }
      }
    return null
  }
  const forest = find('forest'),
    desert = find('desert')
  expect(forest, 'Waldfläche').not.toBeNull()
  expect(desert, 'Wüstenfläche').not.toBeNull()
  const f = biomeTrees(spec, forest!),
    d = biomeTrees(spec, desert!)
  expect(f.length, 'Waldbäume').toBeGreaterThan(BIOME_TREES.forest.density * 144 * 0.5)
  expect(d.length, 'Wüstenbäume').toBeLessThan(f.length / 3)
  expect(biomeTrees(spec, forest!)).toEqual(f)
  // Kein Baum steht im Wasser.
  for (const t of biomeTrees(spec, { x0: 0, z0: 100, x1: 40, z1: 130 }))
    expect(isWaterCell(spec, Math.floor(t.x / 4), Math.floor(t.z / 4)), `${t.x},${t.z}`).toBe(false)
  // Biom am Punkt = Biom der Zelle.
  expect(biomeAt(spec, centre(10), centre(10))).toBe(biomeAtCell(spec, 10, 10))
})


it('Paketprüfung E: Bäume meiden Erzfelder und Niederwald, bebaute Zellen blenden ihren Baum aus', () => {
  const spec = worldSpec(7)
  const all = biomeTrees(spec, { x0: 0, z0: 0, x1: spec.width - 1, z1: spec.depth - 1 })
  expect(all.length).toBeGreaterThan(100)
  for (const t of all) {
    expect(ore(spec, t.cx, t.cz), `Erz ${t.cx},${t.cz}`).toBeNull()
    expect(standAt(t.cx, t.cz, spec), `Niederwald ${t.cx},${t.cz}`).toBe(-1)
  }
  const scene = new Scene(new NullEngine())
  const shadow = new ShadowGenerator(256, new DirectionalLight('Sonne', new Vector3(0, -1, 0), scene))
  const view = new NatureView(scene, shadow)
  const tree = all.find((t) => t.x > 600 && t.z > 600)!
  const camera = { position: { x: tree.x, z: tree.z }, maxZ: 60 }
  let built = new Set<string>()
  const cells = { revision: 0, at: (x: number, z: number) => built.has(`${x},${z}`) }
  view.update(spec, camera, undefined, cells)
  expect(view.activeKeys.length, 'Abschnitte mit Bäumen').toBeGreaterThan(0)
  expect(view.hidden).toBe(0)
  // Bauen (neue Revision): der Baum der Zelle verschwindet; Abriss bringt ihn zurück.
  built = new Set([`${tree.cx},${tree.cz}`])
  view.update(spec, camera, undefined, { ...cells, revision: 1 })
  expect(view.hidden).toBe(1)
  built = new Set()
  view.update(spec, camera, undefined, { ...cells, revision: 2 })
  expect(view.hidden).toBe(0)
  view.dispose()
  scene.dispose()
})

it('Paketprüfung E: das neue Gelände zeichnet seine Biomfarben ohne die Bodenkarte des Bestands', () => {
  const scene = new Scene(new NullEngine())
  const base = new StandardMaterial('Wiese', scene),
    wild = new StandardMaterial('Wiese Biom', scene)
  const sections = new GroundSections(scene, base, true)
  sections.worldMaterial = wild
  const camera = { position: { x: 40, z: 40 }, maxZ: 60 }
  sections.update(worldSpec(7, 128, 96), camera)
  const key = sections.activeKeys[0]
  expect(sections.mesh(key)!.material).toBe(wild)
  expect(sections.mesh(key)!.getVerticesData('color')?.length, 'Biomfarben an den Scheitelpunkten').toBeGreaterThan(0)
  sections.update(flatSpec, camera)
  expect(sections.mesh(sections.activeKeys[0])!.material).toBe(base)
  sections.dispose()
  scene.dispose()
})
