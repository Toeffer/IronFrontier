import { expect, it } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { houseCells, SettlementDecor } from '../../src/rendering/settlement-decor'
import { newSettlement, settlementStage, settlementStages } from '../../src/simulation/settlement'
import { SessionWorld } from '../../src/simulation/objectives'
import type { Building } from '../../src/simulation/world'

// 0.9.9-D (D-74): the stage follows from the population.
it('Wachstumsstufen nach Einwohnerzahl', () => {
  expect([0, 39, 40, 99, 100, 199, 200, 900].map((p) => settlementStages[settlementStage(p)].label))
    .toEqual(['Lager', 'Lager', 'Weiler', 'Weiler', 'Dorf', 'Dorf', 'Kleinstadt', 'Kleinstadt'])
})

function hubWorld(population: number) {
  const w = new SessionWorld(false)
  const hub: Building = { id: w.nextId++, kind: 'supply_hub', x: 30, z: 30, rotation: 0, left: false, recipe: null, input: {}, output: {}, job: null, slots: [], cursor: 0 }
  w.index(hub)
  w.settlements = [{ ...newSettlement(hub.id, 'east'), population }]
  return w
}

it('Wohnhäuser wachsen mit der Stufe und weichen Gebäuden aus', () => {
  expect(houseCells(hubWorld(20))).toHaveLength(0)
  expect(houseCells(hubWorld(40))).toHaveLength(2)
  expect(houseCells(hubWorld(150))).toHaveLength(5)
  const w = hubWorld(250)
  const cells = houseCells(w)
  expect(cells).toHaveLength(8)
  for (const c of cells) expect(Math.max(Math.abs(c.x - 31), Math.abs(c.z - 31))).toBeGreaterThanOrEqual(3)
  const first = cells[0]
  w.index({ id: w.nextId++, kind: 'storage', x: first.x, z: first.z, rotation: 0, left: false, recipe: null, input: {}, output: {}, job: null, slots: [], cursor: 0 })
  const moved = houseCells(w)
  expect(moved).toHaveLength(8)
  expect(moved.some((c) => c.x === first.x && c.z === first.z)).toBe(false)
})

it('die Wohnhäuser sind ein Mesh und verschwinden ohne Spielwelt', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine)
    const decor = new SettlementDecor(scene)
    decor.update(hubWorld(250))
    const mesh = scene.getMeshByName('Wohnhäuser')!
    expect(mesh.getTotalIndices() / 3).toBeLessThanOrEqual(8 * 5 * 12)
    decor.update(null)
    expect(scene.getMeshByName('Wohnhäuser')).toBeNull()
  } finally {
    engine.dispose()
  }
})
