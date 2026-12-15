import { describe, it, expect } from 'vitest'
import { limits, total } from '../../src/data/catalog'
import { SessionWorld } from '../../src/simulation/objectives'
import type { Placement } from '../../src/simulation/world'
import { applySettings, copySettings, demolishAll, pasteOnNew, recordBuild, undoBuild, undoBlock, undoTicks } from '../../src/simulation/buildTools'

// Player and build range as in build.test.ts; all cells are free of ore and fluid.
const player = { px: 118, pz: 120 }
const aimAt = (p: Placement) => ({ x: p.x, z: p.z, range: 1, px: player.px, pz: player.pz })
// Research is not under test here: every kind is buildable; recipes keep their own check.
const newWorld = () => {
  const w = new SessionWorld()
  w.canBuild = () => true
  // Enough for a smelter, a controller, a pole and belts; the total stays well below the player's limit.
  w.inventory = { iron_plate: 30, iron_rod: 30, copper_wire: 30, cable: 10, steel_plate: 10, controller: 2 }
  return w
}
const belt = (x: number): Placement => ({ kind: 'belt', x, z: 30, rotation: 0, left: false })
const place = (w: SessionWorld, p: Placement) => {
  expect(w.place(p, aimAt(p))).toBe('ok')
  return w.at(p.x, p.z)!
}
const state = (w: SessionWorld) => ({
  buildings: JSON.stringify([...w.buildings.values()]),
  inventory: { ...w.inventory },
  nextId: w.nextId,
})

describe('Einstellungen kopieren (0.9.6-D)', () => {
  it('K01 kopiert Rezept und Regel, nicht Inhalt, Puffer oder Messstellen-ID', () => {
    const w = newWorld()
    const smelter = place(w, { kind: 'smelter', x: 30, z: 30, rotation: 0, left: false })
    w.setRecipe(smelter, 'smelt_iron')
    smelter.input = { iron_ore: 3 }
    expect(copySettings(smelter)).toEqual({ recipe: 'smelt_iron' })
    const controller = place(w, { kind: 'signal_controller', x: 34, z: 30, rotation: 0, left: false })
    controller.rule = { ...controller.rule!, sensor: 99, low: 20, high: 80, priority: 2 }
    expect(copySettings(controller).rule).toEqual({ ...controller.rule, sensor: null })
  })
  it('K02 EinfÃ¼gen auf ein neues GebÃ¤ude Ã¼bernimmt das Rezept', () => {
    const w = newWorld()
    const first = place(w, { kind: 'smelter', x: 30, z: 30, rotation: 0, left: false })
    w.setRecipe(first, 'smelt_iron')
    const target = place(w, { kind: 'smelter', x: 34, z: 30, rotation: 0, left: false })
    expect(pasteOnNew(w, target, copySettings(first))).toBe(true)
    expect(target.recipe).toBe('smelt_iron')
    expect(target.input).toEqual({})
  })
  it('K03 Rezept nicht verfÃ¼gbar: ohne Einstellungen gebaut', () => {
    const w = newWorld()
    const target = place(w, { kind: 'smelter', x: 34, z: 30, rotation: 0, left: false })
    w.canUseRecipe = () => false
    expect(pasteOnNew(w, target, { recipe: 'smelt_iron' })).toBe(false)
    expect(target.recipe).toBe(null)
  })
  it('K04 EinfÃ¼gen auf ein bestehendes GebÃ¤ude setzt nur die Einstellungen', () => {
    const w = newWorld()
    const controller = place(w, { kind: 'signal_controller', x: 34, z: 30, rotation: 0, left: false })
    applySettings(w, controller, { rule: { ...controller.rule!, low: 10, high: 60 } })
    expect(controller.rule).toMatchObject({ low: 10, high: 60, sensor: null })
  })
})

describe('Sammelabriss (0.9.6-D)', () => {
  it('A01 alle oder keiner: RÃ¼ckgabe ist die Summe der Baukosten', () => {
    const w = newWorld()
    const before = { ...w.inventory }
    const ids = [30, 31, 32].map((x) => place(w, belt(x)).id)
    const r = demolishAll(w, ids, 0)
    expect(r.ok).toBe(true)
    expect(w.buildings.size).toBe(0)
    expect(w.inventory).toEqual(before)
  })
  it('A02 Inventar voll: nichts wird entfernt', () => {
    const w = newWorld()
    const ids = [30, 31].map((x) => place(w, belt(x)).id)
    w.inventory.iron_plate = (w.inventory.iron_plate ?? 0) + limits.player - total(w.inventory)
    expect(demolishAll(w, ids, 0).ok).toBe(false)
    expect(w.buildings.size).toBe(2)
  })
})

describe('RÃ¼ckgÃ¤ngig (0.9.6-D)', () => {
  it('U01 stellt Welt und Inventar genau wieder her', () => {
    const w = newWorld()
    const before = state(w)
    expect(w.placeLine([30, 31, 32].map(belt), player).result).toBe('ok')
    expect(undoBuild(w, recordBuild(w, before.nextId)).ok).toBe(true)
    expect(state(w)).toEqual(before)
  })
  it('U02 verweigert nach einem Eintrag in ein Band', () => {
    const w = newWorld()
    const b = place(w, belt(30))
    const record = recordBuild(w, b.id)
    b.slots[0] = 'iron_plate'
    expect(undoBuild(w, record).ok).toBe(false)
    expect(w.buildings.size).toBe(1)
  })
  it('U03 erlaubt bis 600 Ticks, verweigert ab 601', () => {
    const w = newWorld()
    const b = place(w, belt(30))
    const record = recordBuild(w, b.id)
    w.tick += undoTicks
    expect(undoBlock(w, record)).toBe(null)
    w.tick += 1
    expect(undoBlock(w, record)).toMatch(/10 s/)
    expect(undoBuild(w, record).ok).toBe(false)
  })
  it('U04 verweigert, wenn das GebÃ¤ude an einer Leitung hÃ¤ngt', () => {
    const w = newWorld()
    const a = place(w, { kind: 'power_pole', x: 30, z: 30, rotation: 0, left: false })
    const c = place(w, { kind: 'power_pole', x: 33, z: 30, rotation: 0, left: false })
    w.lines.push([a.id, c.id])
    expect(undoBlock(w, recordBuild(w, a.id))).toMatch(/Leitung/)
  })
})
