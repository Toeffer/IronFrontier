import type { Scene } from '@babylonjs/core/scene'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { ground } from '../core/terrain'
import { stands } from '../simulation/fieldwork'
import type { SessionWorld } from '../simulation/objectives'
import { Color3, CreateIcoSphere, Mesh } from './landscape'

export function coppice(scene: Scene) {
  const materials = ['#496134', '#89a838', '#ced957'].map((hex) => {
    const m = new StandardMaterial('Niederwald', scene)
    m.diffuseColor = Color3.FromHexString(hex)
    m.specularColor = Color3.Black()
    return m
  })
  const parts = Array.from({ length: 14 }, (_, i) => {
    const leaf = CreateIcoSphere('Blatt', { subdivisions: 1, flat: true }, scene)
    const a = i * 2.4, r = i < 9 ? 0.62 : 0.28
    leaf.scaling.set(0.19, i < 9 ? 0.54 : 0.69, 0.09)
    leaf.position.set(Math.sin(a) * r, i < 9 ? 0.29 : 0.58, Math.cos(a) * r)
    leaf.rotation.set(i < 9 ? 0.98 : 0.36, a, 0)
    leaf.material = materials[i < 6 ? 0 : i < 11 ? 1 : 2]
    return leaf
  })
  const bush = Mesh.MergeMeshes(parts, true, false, undefined, false, true)!
  const plants = stands.map(([x, z], i) => {
    const m = i ? bush.createInstance('Niederwald') : bush
    m.position.set(x * 4 + 2, ground(x * 4 + 2, z * 4 + 2), z * 4 + 2)
    m.metadata = { ground: true }
    m.setEnabled(false)
    return m
  })
  return (w: SessionWorld | null) => {
    stands.forEach(([x, z], i) => {
      plants[i].setEnabled(Boolean(w?.foundations && w.work.cuts[i] <= w.tick && !w.at(x, z)))
    })
  }
}
