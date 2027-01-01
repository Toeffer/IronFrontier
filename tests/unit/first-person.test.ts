import { expect, it, vi } from 'vitest'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { Scene } from '@babylonjs/core/scene'
import '@babylonjs/core/Culling/ray'
import { FirstPersonView, type FirstPersonFrame } from '../../src/rendering/first-person'

const mining: FirstPersonFrame = { active: true, tool: 'mining', walkSpeed: 0, target: '24,31' }
const point = new Vector3(0, -0.5, 3)

function setup() {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const camera = new FreeCamera('Ego', Vector3.Zero(), scene)
  camera.minZ = 0.08
  camera.fov = 1.12
  const onTool = vi.fn()
  const view = new FirstPersonView(scene, camera, onTool)
  const node = (name: string) => scene.getTransformNodeByName(name)!
  const root = node('Ego-Werkzeug')
  const chips = () => scene.meshes.filter((m) => m.name === 'Gesteinssplitter' && m.isEnabled())
  return { engine, scene, camera, view, onTool, node, root, chips }
}

it('folgt der Ego-Kamera und hält Fadenkreuz und Auswahl bei Zoom frei', () => {
  const { engine, scene, camera, view, root } = setup()
  try {
    const ore = CreateBox('Erz', { size: 1 }, scene)
    ore.position.z = 4
    view.update(0, mining)
    const arms = root.getChildMeshes()
    expect(arms.length).toBeGreaterThan(10)
    expect(arms.every((m) => !m.isPickable && m.renderingGroupId === 2)).toBe(true)
    for (const fov of [0.61, 1.12, 1.48]) {
      camera.fov = fov
      view.update(0, mining)
      scene.render()
      const ray = camera.getForwardRay(12)
      expect(scene.pickWithRay(ray)?.pickedMesh).toBe(ore)
      expect(scene.pickWithRay(ray, (m) => arms.includes(m) && m.isEnabled())?.hit).toBe(false)
    }

    camera.position.set(1, 1, 1)
    camera.rotation.y = Math.PI / 2
    scene.render()
    expect(root.getAbsolutePosition().equalsWithEpsilon(camera.position)).toBe(true)

    scene.activeCamera = new FreeCamera('Draufsicht', new Vector3(0, 5, 0), scene)
    view.update(0, mining)
    expect(root.isEnabled()).toBe(false)
  } finally {
    engine.dispose()
  }
})

it('spielt Bewegung, Kontakt und Rückbewegung ab und verwendet Splitter erneut', () => {
  const { engine, view, onTool, node, chips } = setup()
  try {
    view.update(0, mining)
    const wrist = node('Rechter Handschuh · Handgelenk')
    const rest = wrist.position.clone()
    view.update(65, { ...mining, walkSpeed: 4.5 })
    expect(wrist.position.equalsWithEpsilon(rest)).toBe(false)

    view.strike(mining.target!, point)
    expect(onTool).not.toHaveBeenCalled()
    view.update(72, mining)
    expect(wrist.position.z).toBeGreaterThan(rest.z + 0.05)
    // The sound starts with the gesture and holds all its strokes.
    expect(onTool.mock.calls).toEqual([['breaker']])
    view.update(56, mining)
    expect(onTool).toHaveBeenCalledTimes(1)
    const burst = chips()
    expect(burst).toHaveLength(10)
    expect(burst.every((piece) => !piece.isPickable && piece.position.subtract(point).length() < 0.1)).toBe(true)
    const initialPosition = burst[0].position.clone()
    view.update(72, mining)
    expect(burst[0].position.y).toBeGreaterThan(initialPosition.y)
    for (let i = 0; i < 10; i++) view.update(100, mining)
    expect(chips()).toHaveLength(0)
    expect(wrist.position.equalsWithEpsilon(rest)).toBe(true)

    view.strike(mining.target!, point)
    view.update(72, mining)
    view.update(56, mining)
    expect(chips()).toEqual(burst)
    expect(onTool).toHaveBeenCalledTimes(2)
  } finally {
    engine.dispose()
  }
})

it('führt beide Unterarme auch beim Ausholen von unterhalb des Sichtfelds bis zum Handgelenk', () => {
  const { engine, view, node } = setup()
  try {
    view.update(0, mining)
    view.strike(mining.target!, point)
    for (const dt of [0, 72, 56, 44]) {
      view.update(dt, mining)
      for (const hand of ['Linker Handschuh', 'Rechter Handschuh']) {
        const matrix = node(hand + ' · Unterarm').computeWorldMatrix(true)
        const elbow = Vector3.TransformCoordinates(new Vector3(0, -0.5, 0), matrix)
        const cuff = Vector3.TransformCoordinates(new Vector3(0, 0.5, 0), matrix)
        expect(elbow.y).toBeLessThan(-0.54)
        expect(elbow.z).toBeLessThan(cuff.z)
        const wrist = node(hand + ' · Handgelenk').computeWorldMatrix(true).getTranslation()
        expect(Vector3.Distance(cuff, wrist)).toBeLessThan(0.001)
      }
    }
  } finally {
    engine.dispose()
  }
})

it('bricht Treffer bei Zielwechsel, Pause und Werkzeugwechsel ab', () => {
  const { engine, view, root, onTool, chips } = setup()
  try {
    for (const frame of [{ ...mining, target: '24,30' }, { ...mining, active: false }, { ...mining, tool: 'cable' as const }]) {
      view.update(0, mining)
      view.strike(mining.target!, point)
      view.update(80, mining)
      view.update(80, frame)
      expect(root.isEnabled()).toBe(frame.active)
      view.update(80, mining)
      // The strokes already begun may ring out, a new sound must not start.
      expect(onTool).toHaveBeenCalledTimes(1)
      onTool.mockClear()
      expect(chips()).toHaveLength(0)
    }
  } finally {
    engine.dispose()
  }
})

it('treibt den Meißel mehrmals je Schlag vor und setzt ihn zurück', () => {
  const { engine, view, node } = setup()
  try {
    view.update(0, mining)
    const chisel = node('Meißel'),
      rest = chisel.position.z
    view.strike(mining.target!, point)
    let blows = 0,
      out = false
    for (let t = 0; t < 340; t += 4) {
      view.update(4, mining)
      const now = chisel.position.z > rest + 0.012
      if (now && !out) blows++
      out = now
    }
    expect(blows).toBeGreaterThanOrEqual(4)
    view.update(16, mining)
    expect(chisel.position.z).toBe(rest)
  } finally {
    engine.dispose()
  }
})

it('zeigt mit dem Handbohrer den Bohrer statt des Presslufthammers, schiebt ihn vor und dreht die Spitze (D-80 A)', () => {
  const { engine, view, node, onTool } = setup()
  try {
    const drilling = { ...mining, drill: true }
    view.update(0, drilling)
    expect(node('Handbohrer').isEnabled()).toBe(true)
    expect(node('Presslufthammer').isEnabled()).toBe(false)
    expect(node('Meißel').isEnabled()).toBe(false)
    const wrist = node('Rechter Handschuh · Handgelenk'),
      rest = wrist.position.clone()
    view.strike(drilling.target!, point)
    // One frame advances at most 100 ms.
    view.update(64, drilling)
    view.update(64, drilling)
    expect(onTool).toHaveBeenCalledTimes(1)
    expect(wrist.position.z).toBeGreaterThan(rest.z + 0.08)
    expect(node('Bohrspitze').rotation.z).toBeGreaterThan(1)
    view.update(16, mining)
    expect(node('Handbohrer').isEnabled()).toBe(false)
    expect(node('Presslufthammer').isEnabled()).toBe(true)
  } finally {
    engine.dispose()
  }
})

it('zeigt zum Greifen und Verkabeln passende Modelle und gibt alle Ressourcen frei', () => {
  const { engine, scene, view, node, onTool } = setup()
  try {
    view.update(0, mining)
    expect(node('Presslufthammer').isEnabled()).toBe(true)
    view.gather()
    view.update(89, mining)
    expect(node('Presslufthammer').isEnabled()).toBe(false)
    expect(node('Rechter Handschuh · Handgelenk').position.z).toBeGreaterThan(0.9)
    const fingers = node('Rechter Handschuh · Finger')
    // The fingers close about the knuckles, towards the palm.
    const reached = -fingers.rotation.y
    view.update(82, mining)
    expect(-fingers.rotation.y).toBeGreaterThan(reached)
    expect(onTool).not.toHaveBeenCalled()

    view.update(16, { ...mining, tool: 'cable' })
    expect(node('Kabelrolle').isEnabled()).toBe(true)
    expect(node('Kabelende').isEnabled()).toBe(true)
    expect(node('Meißel').isEnabled()).toBe(false)

    view.dispose()
    view.dispose()
    expect(scene.meshes).toHaveLength(0)
    expect(scene.transformNodes).toHaveLength(0)
    expect(scene.lights).toHaveLength(0)
    expect(scene.materials.filter((material) => material !== scene.defaultMaterial)).toHaveLength(0)
  } finally {
    engine.dispose()
  }
})

it('D-112: beide Hände umschließen den Griff des Werkzeugs, auch mitten im Schlag und beim Gehen', () => {
  const { engine, scene, view, node } = setup()
  try {
    for (const [drill, tool, left, right] of [
      [false, 'Presslufthammer', 'Faust am Seitengriff', 'Faust am Hammer'],
      [true, 'Handbohrer', 'Faust am Bohrergriff', 'Faust am Bohrer'],
    ] as const) {
      const frame = { ...mining, drill, walkSpeed: 4.5 }
      view.cancel()
      view.update(0, frame)
      view.strike(mining.target!, point)
      for (let t = 0; t < 400; t += 25) {
        view.update(25, frame)
        scene.render()
        for (const [fist, bar] of [
          [node('Linker Handschuh · ' + left), node(tool + ' · Seitengriff')],
          [node('Rechter Handschuh · ' + right), node(tool)],
        ]) {
          expect(fist.isEnabled()).toBe(true)
          // The hand closes round its own Y axis; it must run along the bar and through the middle of the fingers.
          const centre = bar.getAbsolutePosition(),
            inHand = Vector3.TransformCoordinates(centre, fist.getWorldMatrix().clone().invert())
          expect(Math.abs(inHand.y)).toBeLessThan(0.02)
          const box = fist.getHierarchyBoundingVectors(true)
          for (const axis of ['x', 'y', 'z'] as const) {
            expect(centre[axis]).toBeGreaterThan(box.min[axis])
            expect(centre[axis]).toBeLessThan(box.max[axis])
          }
          const a = fist.getDirection(Vector3.Up()).normalize(),
            b = bar.getDirection(Vector3.Up()).normalize()
          expect(Vector3.Dot(a, b)).toBeGreaterThan(0.999)
        }
      }
    }
    view.update(0, { ...mining, tool: 'hands', target: null })
    expect(node('Rechter Handschuh · offen').isEnabled()).toBe(true)
    expect(node('Rechter Handschuh · Faust am Hammer').isEnabled()).toBe(false)
  } finally {
    engine.dispose()
  }
})
