import { describe, it, expect } from 'vitest'
import { World, connectsOutput, linePlacements, type Placement } from '../../src/simulation/world'
import { Factory } from '../../src/simulation/production'
import { starter } from '../../src/data/catalog'

// Line along x at z = 30, all cells within 12 m of the player; the player stands outside the line's cells.
const player = { px: 132, pz: 116 }
const line = (n: number, x = 30): Placement[] =>
  Array.from({ length: n }, (_, i) => ({ kind: 'belt' as const, x: x + i, z: 30, rotation: 1, left: false }))
const aimAt = (p: Placement) => ({ x: p.x, z: p.z, range: 1, px: player.px, pz: player.pz })
const snapshot = (w: World) =>
  [...w.buildings.values()].map(({ kind, x, z, rotation }) => ({ kind, x, z, rotation }))

describe('Linienbau (0.9.6-C)', () => {
  it('L01 baut N Bänder mit Drehung in Zugrichtung und Gesamtkosten', () => {
    const w = new World()
    expect(w.placeLine(line(6), player)).toEqual({ result: 'ok', index: -1 })
    expect(snapshot(w)).toHaveLength(6)
    expect(snapshot(w).every((b) => b.rotation === 1)).toBe(true)
    expect(w.inventory.iron_plate).toBe(starter.iron_plate! - 6)
  })
  it('L02 belegte Zelle in der Mitte: nichts gebaut, Inventar unverändert', () => {
    const w = new World()
    expect(w.place(line(1, 32)[0], aimAt(line(1, 32)[0]))).toBe('ok')
    const before = snapshot(w), inventory = { ...w.inventory }
    expect(w.placeLine(line(6), player)).toEqual({ result: 'occupied', index: 2 })
    expect(snapshot(w)).toEqual(before)
    expect(w.inventory).toEqual(inventory)
  })
  it('L03 Kosten reichen nur für einen Teil: nichts gebaut', () => {
    const w = new World()
    w.inventory = { iron_plate: 3 }
    expect(w.placeLine(line(6), player)).toEqual({ result: 'cost', index: 3 })
    expect(w.buildings.size).toBe(0)
    expect(w.inventory).toEqual({ iron_plate: 3 })
  })
  it('L04 nur die Startzelle muss in Reichweite liegen', () => {
    const w = new World()
    // Start 30 is 11 m from the player; cell 36 is 14 m away and is accepted.
    expect(w.placeLine(line(7), player)).toEqual({ result: 'ok', index: -1 })
    const far = new World()
    const start = line(1, 40)
    expect(far.placeLine(start, { px: 132, pz: 116 })).toEqual({ result: 'range', index: 0 })
    expect(far.buildings.size).toBe(0)
  })
  it('L05 fünf Einzelplatzierungen ergeben dieselbe Welt wie placeLine', () => {
    const singles = new World(), batch = new World()
    for (const p of line(5)) expect(singles.place(p, aimAt(p))).toBe('ok')
    expect(batch.placeLine(line(5), player).result).toBe('ok')
    expect(snapshot(batch)).toEqual(snapshot(singles))
    expect(batch.inventory).toEqual(singles.inventory)
    expect(batch.nextId).toBe(singles.nextId)
  })
  it('L06 die Drehung der Bänder verbindet die ganze Linie', () => {
    const w = new World()
    const cells = linePlacements('belt', { x: 30, z: 30 }, { x: 34, z: 30 }, 0, false)
    expect(cells.map((c) => c.rotation)).toEqual([1, 1, 1, 1, 1])
    expect(w.placeLine(cells, player).result).toBe('ok')
    for (let i = 0; i + 1 < cells.length; i++) expect(connectsOutput(cells[i], cells[i + 1], 1)).toBe(true)
  })
  it('L07 Linie folgt der dominanten Achse und endet nach höchstens 32 Feldern', () => {
    expect(linePlacements('belt', { x: 5, z: 5 }, { x: 7, z: 9 }, 0, false).map((c) => [c.x, c.z])).toEqual([
      [5, 5], [5, 6], [5, 7], [5, 8], [5, 9],
    ])
    expect(linePlacements('belt', { x: 5, z: 5 }, { x: 90, z: 5 }, 0, false)).toHaveLength(32)
    expect(linePlacements('pipe', { x: 5, z: 5 }, { x: 5, z: 2 }, 3, false).every((c) => c.rotation === 3)).toBe(true)
  })
  it('L07b D-78: mit Umschalt biegt ein Band einmal um die Ecke, jedes Feld gibt an das nächste weiter', () => {
    const cells = linePlacements('belt', { x: 5, z: 5 }, { x: 7, z: 9 }, 0, false, true)
    expect(cells.map((c) => [c.kind, c.x, c.z, c.rotation, c.left])).toEqual([
      ['belt', 5, 5, 0, false], ['belt', 5, 6, 0, false], ['belt', 5, 7, 0, false], ['belt', 5, 8, 0, false],
      ['curve', 5, 9, 0, false], ['belt', 6, 9, 1, false], ['belt', 7, 9, 1, false],
    ])
    // Westward second leg: a left curve.
    const west = linePlacements('belt_mk2', { x: 20, z: 5 }, { x: 17, z: 12 }, 0, false, true)
    expect(west.find((c) => c.kind === 'curve_mk2')).toMatchObject({ x: 20, z: 12, rotation: 0, left: true })
    for (const route of [cells, west]) {
      const dirs = route.slice(1).map((c, i) => (c.x > route[i]!.x ? 1 : c.x < route[i]!.x ? 3 : c.z > route[i]!.z ? 0 : 2))
      for (let i = 0; i + 1 < route.length; i++) expect(connectsOutput(route[i]!, route[i + 1]!, dirs[i]!), i + '').toBe(true)
    }
    expect(linePlacements('belt', { x: 5, z: 5 }, { x: 40, z: 40 }, 0, false, true)).toHaveLength(32)
    // A first leg cut at 32 cells never reaches the bend, so it stays straight without a dead-end curve.
    expect(linePlacements('belt', { x: 5, z: 5 }, { x: 50, z: 6 }, 0, false, true).every((c) => c.kind === 'belt')).toBe(true)
    // Aligned ends, pipes and roads stay straight.
    expect(linePlacements('belt', { x: 5, z: 5 }, { x: 9, z: 5 }, 0, false, true).every((c) => c.kind === 'belt')).toBe(true)
    expect(linePlacements('pipe', { x: 5, z: 5 }, { x: 7, z: 9 }, 0, false, true)).toHaveLength(5)
  })
  it('L08 ein Gegenstand läuft über die ganze gezogene Linie', () => {
    const w = new Factory()
    const cells = line(6)
    expect(w.placeLine(cells, player).result).toBe('ok')
    w.at(30, 30)!.slots[0] = 'copper_wire'
    for (let t = 0; t < 600; t++) w.step()
    expect(w.at(35, 30)!.slots.includes('copper_wire')).toBe(true)
    expect(w.at(30, 30)!.slots.includes('copper_wire')).toBe(false)
  })
})
