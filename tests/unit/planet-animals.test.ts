import { afterEach, describe, expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Tiere } from '../../src/rendering/planet/tiere.js'

// Animals of the planet (D-114): their ways lead round the factory, and a herd that leaves takes nothing with it that others need.
const clips = ['Gehen', 'Fressen', 'Wachen', 'Springen']

function wiese(kind: string, radius = 1630) {
  const scene = new Scene(new NullEngine()), herde = { kind, d: [1, 0, 0], y: 5, n: 4, seed: 7 }, wurzel = new TransformNode('Planet', scene), himmel = new Texture(null, scene)
  vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({ speed: 1, schritt: 1.2, clips: Object.fromEntries(clips.map((c) => [c, 3])) }) }))
  const box = { materials: [], instantiateModelsToScene: () => { const r = new TransformNode('a', scene); return { rootNodes: [r], skeletons: [], animationGroups: clips.map((name) => ({ name, from: 0, to: 60, targetedAnimations: [], stop() {} })), dispose: () => r.dispose() } } }
  const fabrik: number[][] = []
  const t = new Tiere(
    scene,
    { R: radius, height: () => 5, p: { herden: [herde], fluss: {}, seen: {} } },
    wurzel,
    { zeit: [0, 0, 0, 0], harte: () => [], modell: async () => box },
    (m: { material?: { reflectionTexture?: unknown } }) => { if (m.material) m.material.reflectionTexture = himmel },
    { addShadowCaster() {}, removeShadowCaster() {} },
    () => fabrik,
  )
  t.auge = new Vector3(radius + 7, 0, 3)
  const wo = () => t.aktiv.get(herde).list[0].list.map((q: { a: { root: TransformNode } }) => t.aktiv.get(herde).ort.local(q.a.root.position.normalizeToNew())) as number[][]
  return { t, herde, fabrik, wo, himmel, wurzel, scene }
}
/** Smallest distance between an animal and a place of the factory over ten minutes. */
function abstand({ t, wo, fabrik }: ReturnType<typeof wiese>, von: number) {
  let d = Infinity
  for (let s = von; s < von + 600; s += 0.5) { t.update(s); for (const [x, z] of wo()) for (const [u, v] of fabrik) d = Math.min(d, Math.hypot(x - u, z - v)) }
  return d
}

afterEach(() => vi.unstubAllGlobals())

describe('animals of the planet', () => {
  for (const kind of ['sanftling', 'huepfer']) for (const radius of [1630, 815])
    it(`${kind}: a new building on the way moves the way (radius ${radius})`, async () => {
      const w = wiese(kind, radius)
      await w.t.sammle(true)
      w.t.update(0)
      const a = w.wo()
      expect(a).toHaveLength(4)
      // a building right on the way of the first animal
      w.t.update(40)
      w.fabrik.push(w.wo()[0]!)
      expect(abstand(w, 41)).toBeLessThan(2)
      w.t.gebaut()
      expect(w.t.aktiv.get(w.herde).list).toHaveLength(1)
      expect(abstand(w, 700)).toBeGreaterThan(2)
    })

  it('a herd without room leaves, comes back after the demolition and is gone far away', async () => {
    const w = wiese('sanftling')
    await w.t.sammle(true)
    for (let x = -60; x <= 60; x += 4) for (let z = -60; z <= 60; z += 4) w.fabrik.push([x, z])
    w.t.gebaut()
    expect(w.t.aktiv.get(w.herde).list).toHaveLength(0)
    expect(w.wurzel.getChildren()).toHaveLength(0)
    // Coming back to it must not start the slow search again.
    const leer = w.t.aktiv.get(w.herde)
    w.t.auge.set(-1630, 0, 0)
    await w.t.sammle(true)
    w.t.auge.set(1637, 0, 3)
    await w.t.sammle(true)
    expect(w.t.aktiv.get(w.herde)).toBe(leer)
    w.fabrik.length = 0
    w.t.gebaut()
    await w.t.sammle(true)
    expect(w.t.aktiv.get(w.herde).list).toHaveLength(1)
    w.t.auge.set(-1630, 0, 0)
    await w.t.sammle(true)
    expect(w.t.aktiv.size).toBe(0)
    expect(w.wurzel.getChildren()).toHaveLength(0)
  })

  it('a swarm that vanishes leaves the light of the sky to the others', async () => {
    const w = wiese('falter')
    await w.t.sammle(true)
    w.t.update(1)
    const n = w.scene.materials.length
    expect(n).toBeGreaterThan(0)
    w.t.auge.set(-1630, 0, 0)
    await w.t.sammle(true)
    expect(w.scene.materials.length).toBeLessThan(n)
    expect(w.scene.textures).toContain(w.himmel)
  })
})
