import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import { expect, it } from 'vitest'
import { add } from '../../src/data/catalog'
import { regionOf } from '../../src/data/regions'
import { FactoryView } from '../../src/rendering/factory'
import type { Landscape } from '../../src/rendering/landscape'
import { truckPose } from '../../src/simulation/truck-pose'
import { firstDifference, stateOf, twin } from './twin'

// V0.10 B05: die Fabrikgrafik hängt an der Sicht (Regionen aus der Weltbeschreibung) und nicht an der Simulation.
// Eine Anlage über der Regionsgrenze bleibt sichtbar, ein querender LKW wird beim Verlassen entsorgt und beim
// Zurückkehren einmal neu gebaut; ein reiner Kamerawechsel lässt Tick, Aufträge, Bestände und Kennungen unberührt.
const shadow = { addShadowCaster: () => {}, removeShadowCaster: () => {} } as unknown as ShadowGenerator
const land = { shadow } as unknown as Landscape
function cameraAt(scene: Scene, x: number, z: number, tx: number, tz: number) {
  const camera = new FreeCamera('Testkamera', new Vector3(x, 8, z), scene)
  camera.maxZ = 160
  camera.setTarget(new Vector3(tx, 0, tz))
  return camera
}

it('B05: Anlage über der Regionsgrenze und querender LKW entstehen und verschwinden ohne Doppelbilder', { timeout: 120000 }, () => {
  const { w } = twin(),
    scene = new Scene(new NullEngine()),
    view = new FactoryView(scene, land, 'classic')
  // 2×2-Depot auf Zelle (255, 100): Anker in der Heimat, rechte Hälfte in der Ostregion (testgrid: Grenze bei x 256).
  add(w.inventory, w.buildCost('freight_depot'))
  expect(w.place({ kind: 'freight_depot', x: 255, z: 100, rotation: 0, left: false }, { x: 255, z: 100, range: 1, px: -1000, pz: -1000 })).toBe('ok')
  const border = w.at(255, 100)!
  w.inventory = {}
  expect(regionOf(255, 100, w.spec)).toBe('home')
  expect(regionOf(256, 100, w.spec)).toBe('east')
  // Kamera in der Ostregion (1080 m, 400 m) mit Blick nach Osten: die Heimat liegt hinter ihr und ist nicht aktiv.
  const east = cameraAt(scene, 1080, 400, 1400, 400)
  view.sync(w, east)
  // Die Anlage ragt in die sichtbare Ostregion: sie muss erscheinen, genau einmal.
  expect(view.has(border.id)).toBe(true)
  expect(scene.meshes.filter((m) => m.metadata?.building === border.id)).toHaveLength(1)
  // Eine Anlage ganz im Norden erscheint erst mit der Nordregion und wird entsorgt, sobald die Kamera sie verlässt.
  const northRoad = w.sorted().find((b) => b.kind === 'road' && regionOf(b.x, b.z, w.spec) === 'north')!
  expect(view.has(northRoad.id)).toBe(false)
  const north = cameraAt(scene, 1960, 1988, 1960, 2100)
  view.sync(w, north)
  expect(view.has(northRoad.id)).toBe(true)
  expect(scene.meshes.filter((m) => m.metadata?.building === northRoad.id)).toHaveLength(1)
  const west = cameraAt(scene, 900, 400, 700, 400)
  view.sync(w, west)
  expect(view.has(northRoad.id)).toBe(false)
  expect(scene.getMeshByName('Maschine ' + northRoad.id)).toBeNull()
  expect(scene.meshes.filter((m) => m.metadata?.building === northRoad.id)).toHaveLength(0)
  // Zurück in den Norden: die Anlage entsteht wieder, einmal.
  view.sync(w, north)
  expect(scene.meshes.filter((m) => m.metadata?.building === northRoad.id)).toHaveLength(1)
  // Querender LKW: Kamera in der Heimat (Blick nach Westen), warten bis der LKW dort fährt, dann bis zur Querung
  // in den Norden (die Kamera bleibt in der Heimat).
  view.sync(w, west)
  const v = w.vehicles[0],
    name = 'LKW ' + v.id,
    regionAt = () => {
      const p = truckPose(w, v, w.tick)
      return regionOf(Math.floor(p.x), Math.floor(p.z), w.spec)
    }
  let guard = 0
  while (regionAt() !== 'home' && guard++ < 8000) w.step()
  expect(regionAt()).toBe('home')
  view.moveTrucks(w, 0)
  expect(view.vehicleMeshes).toBe(1)
  expect(scene.meshes.filter((m) => m.name === name)).toHaveLength(1)
  guard = 0
  while (regionAt() === 'home' && guard++ < 12000) w.step()
  expect(regionAt()).toBe('north')
  view.moveTrucks(w, 0)
  expect(view.vehicleMeshes).toBe(0)
  expect(scene.meshes.filter((m) => m.name === name)).toHaveLength(0)
  // Kamera in den Norden: das Fahrzeug entsteht einmal neu aus dem aktuellen Zustand.
  view.sync(w, north)
  view.moveTrucks(w, 0)
  expect(view.vehicleMeshes).toBe(1)
  expect(scene.meshes.filter((m) => m.name === name)).toHaveLength(1)
  // Reiner Kamerawechsel: Tick, Aufträge, Bestände und Kennungen bleiben unverändert.
  const before = stateOf(w)
  view.sync(w, east)
  view.moveTrucks(w, 0.5)
  view.sync(w, north)
  view.moveTrucks(w, 0)
  view.sync(w, west)
  expect(firstDifference(w.tick, before, stateOf(w))).toBeNull()
  scene.dispose()
})
