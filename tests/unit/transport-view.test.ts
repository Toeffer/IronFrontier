import { expect, it } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Matrix } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import { AnimatedFactory } from '../../src/rendering/animated'
import { Connections } from '../../src/rendering/connections'
import { Mesh, Vector3 } from '../../src/rendering/landscape'
import { Factory } from '../../src/simulation/production'

it('zeichnet die direkte Übergabe am Zellrand und blendet fertigen Transport aus', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine),
      camera = new FreeCamera('Test', new Vector3(136, 12, 129), scene),
      w = new Factory()
    camera.setTarget(new Vector3(136, 0, 134))
    for (const [x, kind] of [[33, 'smelter'], [34, 'constructor']] as const)
      expect(w.place(
        { x, z: 33, rotation: 1, left: false, kind },
        { x, z: 33, range: 6, px: x * 4 - 6, pz: 134 },
      )).toBe('ok')
    const source = w.at(33, 33)!,
      target = w.at(34, 33)!
    w.setRecipe(target, 'make_plate')
    source.output.iron_ingot = 1
    const connections = new Connections(scene)
    connections.sync(w, w.sorted())
    const bridge = scene.getMeshByName('Förderstege') as Mesh
    expect(bridge.isVisible).toBe(true)
    expect(bridge.thinInstanceCount).toBe(1)
    expect(bridge.thinInstanceGetWorldMatrices()[0].getTranslation().x).toBeCloseTo(136)
    const anim = new AnimatedFactory(scene)
    scene.render()
    for (let i = 0; i < 7; i++) w.step()
    anim.draw(w, camera, 0.5)
    const ingot = scene.getMeshByName('iron_ingot') as Mesh
    expect(ingot.thinInstanceCount).toBe(1)
    const position = ingot.thinInstanceGetWorldMatrices()[0].getTranslation()
    expect(position.x).toBeCloseTo(136)
    expect(position.z).toBeCloseTo(134)
    expect(target.input.iron_ingot).toBe(1)
    for (let i = 0; i < 3; i++) w.step()
    anim.draw(w, camera, 0)
    expect(ingot.isVisible).toBe(false)
    expect(target.input.iron_ingot).toBe(1)
    expect(w.demolish(target.id, 6)).toBe('ok')
    connections.sync(w, [target])
    expect(bridge.isVisible).toBe(false)
  } finally {
    engine.dispose()
  }
})

it('zeichnet die seitliche Warenübergabe und den Ausgang des Durchgangslagers', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine)
    const camera = new FreeCamera('Test', new Vector3(110, 30, 109), scene)
    camera.setTarget(new Vector3(114, 0, 115))
    const w = new Factory()
    for (const [kind, x, z, rotation] of [
      ['belt', 27, 28, 1],
      ['merger', 28, 28, 0],
      ['buffer', 28, 29, 0],
      ['storage', 28, 30, 0],
    ] as const)
      expect(w.place(
        { x, z, rotation, left: false, kind },
        { x, z, range: 6, px: x * 4 - 6, pz: z * 4 + 2 },
      )).toBe('ok')
    w.at(27, 28)!.slots[1] = 'iron_plate'
    const connections = new Connections(scene)
    connections.sync(w, w.sorted())
    expect((scene.getMeshByName('Förderstege') as Mesh).thinInstanceCount).toBe(3)
    const anim = new AnimatedFactory(scene)
    scene.render()
    const plate = scene.getMeshByName('iron_plate') as Mesh
    for (const [until, x, z] of [[7, 112, 114], [12, 114, 116], [17, 114, 120]]) {
      while (w.tick < until) w.step()
      anim.draw(w, camera, 0.5)
      expect(plate.thinInstanceCount).toBe(1)
      // Babylon's world-matrix getter caches the first frame of a dynamic buffer.
      const position = Matrix.FromArray(plate._thinInstanceDataStorage.matrixData!).getTranslation()
      expect(position.x).toBeCloseTo(x)
      expect(position.z).toBeCloseTo(z)
    }
    expect(w.at(28, 30)?.input.iron_plate).toBe(1)
  } finally {
    engine.dispose()
  }
})
