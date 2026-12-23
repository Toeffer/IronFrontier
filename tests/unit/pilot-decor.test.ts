import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import { expect, it } from 'vitest'
import { pilotMaterials } from '../../src/rendering/pilot-kit'
import { deckRailRig, houseRig, minerFarRig, stationRig, workshopRig } from '../../src/rendering/pilot-decor'
import { pilotRig } from '../../src/rendering/pilot-models'
import { PilotSmoke } from '../../src/rendering/pilot-smoke'
import { oreLump } from '../../src/rendering/valley-shapes'

const inScene = (fn: (s: Scene) => void) => {
  const engine = new NullEngine()
  try {
    fn(new Scene(engine))
  } finally {
    engine.dispose()
  }
}

it('Station, Werkbank, Wohnhaus und Geländer bleiben in ihrer Zelle und über dem Boden', () =>
  inScene((s) => {
    for (const [name, rig, half] of [
      ['Station', stationRig(), 2.05],
      ['Wohnhaus', houseRig(), 1.5],
      ['Miner fern', minerFarRig(), 2.05],
      ['Geländer', deckRailRig(), 2.05],
      ...[1, 2, 3].map((n) => ['Werkbank ' + n, workshopRig(n), 2.1] as const),
    ] as const) {
      const { minimum, maximum } = rig.build(s, name, pilotMaterials(s)).getBoundingInfo().boundingBox
      expect(minimum.y, name).toBeGreaterThan(-0.05)
      expect(Math.max(-minimum.x, -minimum.z, maximum.x, maximum.z), name).toBeLessThan(half)
      expect(rig.triangles, name).toBeLessThan(5000)
    }
  }))

it('Erzbrocken liegen im Maß der bisherigen Kugel', () =>
  inScene((s) => {
    const { minimum, maximum } = oreLump(s, 'iron_ore', 0.35).getBoundingInfo().boundingBox
    expect(minimum.y).toBeCloseTo(-0.35, 1)
    expect(Math.max(-minimum.x, -minimum.z, maximum.x, maximum.y, maximum.z)).toBeLessThan(0.42)
  }))

it('Rauch steigt über nahen Schornsteinen und ruht in der Pause', () =>
  inScene((s) => {
    expect(pilotRig('smelter', false)!.stacks.length).toBeGreaterThan(0)
    const smoke = new PilotSmoke(s),
      camera = new FreeCamera('Blick', Vector3.Zero(), s),
      frame = () => [...smoke.mesh.thinInstanceGetWorldMatrices().slice(0, 7)].flatMap((m) => [...m.asArray()])
    camera.computeWorldMatrix()
    smoke.update([{ x: 10, y: 5, z: 0 }, { x: 400, y: 5, z: 0 }], camera, 100, 0)
    expect(smoke.mesh.thinInstanceCount).toBe(7)
    const before = frame()
    smoke.update([{ x: 10, y: 5, z: 0 }], camera, 100, 0)
    expect(frame()).toEqual(before)
    smoke.update([], camera, 101, 0)
    expect(smoke.mesh.isVisible).toBe(false)
  }))
