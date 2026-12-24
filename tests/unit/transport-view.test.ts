import { expect, it } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Matrix } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import { AnimatedFactory, segment, signal } from '../../src/rendering/animated'
import { Connections } from '../../src/rendering/connections'
import { Mesh, Vector3 } from '../../src/rendering/landscape'
import { items } from '../../src/data/catalog'
import { Factory } from '../../src/simulation/production'
import { SessionWorld } from '../../src/simulation/objectives'
import type { Building } from '../../src/simulation/world'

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

it('verbindet ein 2×2-Stahlwerk am Stahlausgang mit einem Förderband in Drehrichtung', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine),
      w = new SessionWorld()
    w.researched.push('steelmaking')
    w.inventory = { iron_plate: 120, iron_rod: 90, copper_wire: 60, iron_ore: 30, concrete: 10 }
    expect(w.place(
      { x: 33, z: 33, rotation: 1, left: false, kind: 'steelworks' },
      { x: 33, z: 33, range: 6, px: 33 * 4 - 6, pz: 33 * 4 + 2 },
    )).toBe('ok')
    // Rotation 1 moves the steel port (local u 0, v 1) to cell (34, 34), facing +x.
    expect(w.place(
      { x: 35, z: 34, rotation: 1, left: false, kind: 'belt' },
      { x: 35, z: 34, range: 6, px: 35 * 4 - 6, pz: 34 * 4 + 2 },
    )).toBe('ok')
    const connections = new Connections(scene)
    connections.sync(w, w.sorted())
    const bridge = scene.getMeshByName('Förderstege') as Mesh
    expect(bridge.thinInstanceCount).toBe(1)
    const position = bridge.thinInstanceGetWorldMatrices()[0].getTranslation()
    expect(position.x).toBeCloseTo(140)
    expect(position.z).toBeCloseTo(138)
  } finally {
    engine.dispose()
  }
})

it('animiert Band Mk1 über fünf Ticks und Band Mk2 über den aktuellen 2- oder 3-Tick-Schritt', () => {
  expect(segment(0, 0, false)).toBe(0)
  expect(segment(1, 0.5, false)).toBeCloseTo(0.3)
  expect(segment(2, 0, false)).toBeCloseTo(0.4)
  expect(segment(4, 1, false)).toBe(1)
  // Mk2 steps: tick 0 and 1 cover 0..0.5 of the path, tick 2..4 cover 0.5..1 in 3 ticks.
  expect(segment(0, 0, true)).toBe(0)
  expect(segment(1, 0, true)).toBeCloseTo(0.5)
  expect(segment(2, 0, true)).toBe(0)
  expect(segment(3, 0, true)).toBeCloseTo(1 / 3)
  expect(segment(4, 0.5, true)).toBeCloseTo(2.5 / 3)
  expect(segment(4, 1, true)).toBe(1)
})

// Steelworks at anchor (33, 33), rotation 1: the steel port is cell (34, 34) facing +x.
function steelworks(withBelt: boolean) {
  const w = new SessionWorld()
  w.researched.push('steelmaking')
  w.inventory = { iron_plate: 120, iron_rod: 90, copper_wire: 60, iron_ore: 30, concrete: 10 }
  expect(w.place(
    { x: 33, z: 33, rotation: 1, left: false, kind: 'steelworks' },
    { x: 33, z: 33, range: 6, px: 33 * 4 - 6, pz: 33 * 4 + 2 },
  )).toBe('ok')
  if (withBelt)
    expect(w.place(
      { x: 35, z: 34, rotation: 1, left: false, kind: 'belt' },
      { x: 35, z: 34, range: 6, px: 35 * 4 - 6, pz: 34 * 4 + 2 },
    )).toBe('ok')
  w.at(33, 33)!.output.steel_ingot = 1
  return w
}

// Camera above the steel port at (139.55, 138) so the item is inside the frustum.
function viewSteelPort(scene: Scene) {
  const camera = new FreeCamera('Test', new Vector3(139, 20, 126), scene)
  camera.setTarget(new Vector3(139, 0, 138))
  return camera
}

it('startet die Übergabe eines 2×2-Stahlwerks am Port und nicht am Ankerfeld', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine),
      w = steelworks(true),
      camera = viewSteelPort(scene),
      anim = new AnimatedFactory(scene)
    scene.render()
    for (let i = 0; i < 5 && w.handoffs.length === 0; i++) w.step()
    expect(w.handoffs.length).toBe(1)
    expect(w.handoffs[0].x).toBe(34)
    expect(w.handoffs[0].z).toBe(34)
    anim.draw(w, camera, 0)
    const steel = scene.getMeshByName('steel_ingot') as Mesh
    expect(steel.thinInstanceCount).toBe(1)
    const start = Matrix.FromArray(steel._thinInstanceDataStorage.matrixData!).getTranslation()
    expect(start.x).toBeCloseTo(139.55)
    expect(start.z).toBeCloseTo(138)
  } finally {
    engine.dispose()
  }
})

it('zeichnet wartende Ware am Port eines 2×2-Gebäudes ohne Übergabe', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine),
      w = steelworks(false),
      camera = viewSteelPort(scene),
      anim = new AnimatedFactory(scene)
    scene.render()
    anim.draw(w, camera, 0)
    expect(w.handoffs.length).toBe(0)
    const steel = scene.getMeshByName('steel_ingot') as Mesh
    expect(steel.thinInstanceCount).toBe(1)
    const at = Matrix.FromArray(steel._thinInstanceDataStorage.matrixData!).getTranslation()
    expect(at.x).toBeCloseTo(139.55)
    expect(at.z).toBeCloseTo(138)
  } finally {
    engine.dispose()
  }
})

it('zeichnet den Lagerausgang nur bei offenem Auslass mit Bestand', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine),
      w = new SessionWorld()
    w.researched.push('logistics_1')
    w.inventory = { iron_plate: 50, iron_rod: 50 }
    expect(w.place(
      { x: 33, z: 33, rotation: 0, left: false, kind: 'storage' },
      { x: 33, z: 33, range: 6, px: 33 * 4 - 6, pz: 33 * 4 + 2 },
    )).toBe('ok')
    const storage = w.at(33, 33)!
    storage.input.iron_plate = 5
    const camera = new FreeCamera('Test', new Vector3(134, 20, 124), scene)
    camera.setTarget(new Vector3(134, 0, 134))
    const anim = new AnimatedFactory(scene)
    scene.render()
    anim.draw(w, camera, 0)
    const plate = scene.getMeshByName('iron_plate') as Mesh
    expect(plate.isVisible).toBe(false)
    expect(w.setOutlet(storage, 'iron_plate')).toBe('ok')
    anim.draw(w, camera, 0)
    expect(plate.thinInstanceCount).toBe(1)
  } finally {
    engine.dispose()
  }
})

it.each([
  ['Arbeitet', 'work'],
  ['Liefert Strom', 'work'],
  ['Kein Strom', 'error'],
  ['Überlast', 'error'],
  ['Wartet auf Input', 'warn'],
  ['Output blockiert', 'warn'],
  ['Ausgang ohne Anschluss', 'warn'],
  ['Kein Brennstoff', 'warn'],
  ['Ohne Leitung', 'warn'],
  ['Ohne Verbraucher', 'warn'],
  ['Lagerstätte erschöpft', 'warn'],
  ['Fördergrenze erreicht', 'warn'],
  ['Rezept fehlt', 'idle'],
  ['Bereit', 'idle'],
])('ordnet den Status „%s“ der Lampenklasse %s zu', (status, expected) => {
  const w = { status: () => status } as unknown as Factory
  expect(signal(w, { kind: 'smelter' } as unknown as Building)).toBe(expected)
  expect(signal(w, { kind: 'fuel_miner' } as unknown as Building)).toBe(expected)
})

it('zeigt die Forschungsstation nur mit laufender Forschung als Arbeit und Strommast ohne Lampe', () => {
  const lab = { kind: 'research_lab' } as unknown as Building
  const running = { status: () => 'Forschungsstation', research: { tech: 'steelmaking', remaining: 5 } }
  const idle = { status: () => 'Forschungsstation', research: null }
  expect(signal(running as unknown as Factory, lab)).toBe('work')
  expect(signal(idle as unknown as Factory, lab)).toBe('idle')
  const pole = { kind: 'power_pole' } as unknown as Building
  expect(signal({ status: () => 'Strommast' } as unknown as Factory, pole)).toBeNull()
})

it('hält jede Warenform unter 150 Dreiecken', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine)
    new AnimatedFactory(scene)
    for (const k of items) expect((scene.getMeshByName(k) as Mesh).getTotalIndices() / 3, k).toBeLessThan(150)
  } finally {
    engine.dispose()
  }
})
