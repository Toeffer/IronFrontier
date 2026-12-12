import { it, expect } from 'vitest'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import { spawn } from '../../src/core/terrain'
function fixture() {
  const w = new SessionWorld()
  for (const [kind, x, z] of [
    ['generator', 25, 31],
    ['miner', 24, 31],
    ['belt', 24, 32],
    ['smelter', 24, 33],
  ] as const) {
    const p = { kind, x, z, rotation: 0, left: false }
    expect(w.place(p, { x, z, range: 5, px: x * 4 + 7, pz: z * 4 + 2 })).toBe('ok')
  }
  w.setRecipe(w.at(24, 33)!, 'smelt_iron')
  for (let i = 0; i < 50; i++) w.step()
  return w
}
it('T13 erhält Aufträge, Bandplätze, Cursor und Fortschritt über Laden und weitere Ticks', () => {
  const w = fixture()
  expect(w.sorted().some((b) => b.job)).toBe(true)
  expect(w.sorted().some((b) => b.slots.some(Boolean))).toBe(true)
  const restored = decode(encode(w, spawn))
  expect(restored.pose).toEqual(spawn)
  for (let i = 0; i < 1100; i++) {
    w.step()
    restored.world.step()
  }
  expect(JSON.parse(encode(restored.world, spawn))).toEqual(JSON.parse(encode(w, spawn)))
})
it('T14 lehnt fehlerhafte Saves ab und bewahrt die Referenz', () => {
  const w = fixture(),
    raw = encode(w, spawn)
  for (const change of [
    { schemaVersion: JSON.parse(raw).schemaVersion + 1 },
    { contentVersion: JSON.parse(raw).contentVersion + 1 },
    { terrainVersion: 6 },
    { nextBuildingId: 1 },
    { inventory: { iron_ore: -1 } },
    { inventory: { iron_rod: 501 } },
    { player: { ...spawn, y: Infinity } },
    { buildings: [w.sorted()[0], w.sorted()[0]] },
    { buildings: [{ ...w.sorted()[1], job: { consumed: { iron_rod: 1 }, remaining: 3 } }] },
    { buildings: [{ ...w.sorted()[2], slots: [null, 'unknown'] }] },
    { buildings: [{ ...w.sorted()[3], recipe: 'invalid' }] },
  ])
    expect(() => decode(JSON.stringify({ ...JSON.parse(raw), ...change }))).toThrow()
  expect(() => decode('{')).toThrow()
  expect(encode(w, spawn)).toBe(raw)
})
it('T09/T13 sichert den nächsten Ausgang eines gefüllten Splitters', () => {
  const w = fixture(),
    p = { kind: 'splitter' as const, x: 27, z: 29, rotation: 3, left: false }
  expect(w.place(p, { x: 27, z: 29, range: 4, px: 116, pz: 118 })).toBe('ok')
  const b = w.at(27, 29)!
  b.cursor = 2
  b.slots[0] = 'copper_wire'
  expect(decode(encode(w, spawn)).world.at(27, 29)).toEqual(b)
})
