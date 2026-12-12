import { it, expect } from 'vitest'
import { Factory } from '../../src/simulation/production'
import { type Building } from '../../src/simulation/world'
import { total, items, type Kind, type Recipe } from '../../src/data/catalog'
function machine(
  w: Factory,
  kind: Kind,
  x: number,
  z: number,
  rotation = 0,
  recipe: Recipe | null = null,
) {
  const b: Building = {
    id: w.nextId++,
    kind,
    x,
    z,
    rotation,
    left: false,
    recipe,
    input: {},
    output: {},
    job: null,
    cursor: 0,
    slots: kind === 'splitter' ? [null] : kind === 'belt' || kind === 'curve' ? [null, null] : [],
  }
  w.index(b)
  return b
}
function run(w: Factory, n: number) {
  for (let i = 0; i < n; i++) w.step()
}
export function lines() {
  const w = new Factory()
  machine(w, 'generator', 30, 34)
  for (const x of [24, 38]) {
    machine(w, 'miner', x, 31)
    machine(w, 'belt', x, 32)
    machine(w, 'smelter', x, 33, 0, x === 24 ? 'smelt_iron' : 'smelt_copper')
    machine(w, 'belt', x, 34)
    machine(w, 'constructor', x, 35, 0, x === 24 ? 'make_plate' : 'make_wire')
    machine(w, 'belt', x, 36)
    machine(w, 'storage', x, 37)
  }
  return w
}
it('T05/T12 produziert beide Linien über zehn Minuten mit exakter Drahtmenge', () => {
  const w = lines(),
    copper = w.at(38, 37)!
  let removed = 0
  for (let i = 0; i < 6000; i++) {
    w.step()
    if (i % 1000 === 999) {
      removed += copper.input.copper_wire ?? 0
      copper.input = {}
    }
  }
  expect(w.stored.iron_plate).toBeGreaterThanOrEqual(146)
  expect(removed).toBeGreaterThanOrEqual(585)
  expect(removed).toBeLessThanOrEqual(600)
  expect(total(w.at(24, 37)!.input)).toBe(w.stored.iron_plate)
  expect(w.grid(w.buildings.get(1)!)!.load).toBe(26)
})
it('T06/T07 volle oder inkompatible Ziele lassen Material liegen', () => {
  const w = new Factory(),
    b = machine(w, 'belt', 22, 22),
    s = machine(w, 'storage', 22, 23)
  b.slots = ['iron_ore', 'copper_wire']
  s.input = { iron_rod: 300 }
  run(w, 20)
  expect(b.slots).toEqual(['iron_ore', 'copper_wire'])
  expect(w.handoffs).toEqual([])
  s.input = {}
  s.rotation = 2
  run(w, 5)
  expect(total(s.input)).toBe(0)
  expect(w.handoffs).toEqual([])
  s.kind = 'smelter'
  s.rotation = 0
  s.recipe = 'smelt_iron'
  run(w, 5)
  expect(total(s.input)).toBe(0)
  expect(w.handoffs).toEqual([])
})
it('meldet Übergaben an Maschinen und Lager genau einmal pro Intervall', () => {
  const w = new Factory()
  const curve = machine(w, 'curve', 21, 22)
  const smelter = machine(w, 'smelter', 22, 22, 1, 'smelt_iron')
  const constructor = machine(w, 'constructor', 23, 22, 1, 'make_plate')
  const storage = machine(w, 'storage', 24, 22, 1)
  curve.slots[1] = 'iron_ore'
  smelter.output = { iron_ingot: 1 }
  constructor.output = { iron_plate: 1 }
  run(w, 5)
  expect(w.handoffs).toEqual([
    expect.objectContaining({ from: curve, to: smelter, direction: 1, item: 'iron_ore' }),
    expect.objectContaining({ from: smelter, to: constructor, direction: 1, item: 'iron_ingot' }),
    expect.objectContaining({ from: constructor, to: storage, direction: 1, item: 'iron_plate' }),
  ])
  expect(smelter.input).toEqual({ iron_ore: 1 })
  expect(constructor.input).toEqual({ iron_ingot: 1 })
  expect(storage.input).toEqual({ iron_plate: 1 })
  expect(w.stored.iron_plate).toBe(1)
  run(w, 5)
  expect(w.handoffs).toEqual([])
  expect(w.stored.iron_plate).toBe(1)
})
// D-57 prefix: 42 MW on a 40 MW generator sheds only the newest smelter; the older miner keeps running.
it('T08 wirft bei Überlast nur den neuesten Verbraucher ab und setzt ihn nach Abriss wieder ein', () => {
  const w = lines()
  run(w, 10)
  const miner = w.at(24, 31)!
  const overload = Array.from({ length: 4 }, (_, i) => machine(w, 'smelter', 31, 30 + i))
  run(w, 40)
  expect(w.status(overload[3])).toBe('Abgeworfen (Priorität 5)')
  expect(w.powered(overload[2])).toBe(true)
  expect(w.status(miner)).toBe('Arbeitet')
  w.demolish(overload[0].id, 3)
  run(w, 1)
  expect(w.powered(overload[3])).toBe(true)
})
it('T09 verteilt reihum und überspringt belegte Ausgänge', () => {
  const w = new Factory(),
    b = machine(w, 'splitter', 26, 26)
  const dest = [
    machine(w, 'storage', 26, 27),
    machine(w, 'storage', 25, 26, 3),
    machine(w, 'storage', 27, 26, 1),
  ]
  for (let i = 0; i < 6; i++) {
    b.slots[0] = 'iron_rod'
    run(w, 5)
  }
  expect(dest.map((d) => d.input.iron_rod)).toEqual([2, 2, 2])
  dest[0].input = { iron_plate: 300 }
  dest[2].input = { iron_plate: 300 }
  b.slots[0] = 'iron_rod'
  run(w, 5)
  expect(dest[1].input.iron_rod).toBe(3)
  expect(w.handoffs).toEqual([
    expect.objectContaining({ from: b, to: dest[1], direction: 3, item: 'iron_rod' }),
  ])
  dest[1].input = { iron_plate: 300 }
  b.slots[0] = 'iron_rod'
  run(w, 5)
  expect(b.slots[0]).toBe('iron_rod')
  expect(b.cursor).toBe(2)
  expect(w.handoffs).toEqual([])
})
it('T10 gleiche Entwicklung unabhängig von Map-Reihenfolge', () => {
  const a = lines(),
    b = lines()
  b.buildings = new Map([...b.buildings].reverse())
  run(a, 2345)
  run(b, 2345)
  expect(a.sorted()).toEqual(b.sorted())
})
it('T03/T16 erstattet gebundenen Input und sperrt Rezeptwechsel', () => {
  const w = new Factory()
  machine(w, 'generator', 30, 30)
  const b = machine(w, 'constructor', 31, 30, 0, 'make_plate')
  b.input = { iron_ingot: 3 }
  run(w, 1)
  expect(b.job?.consumed).toEqual({ iron_ingot: 2 })
  expect(w.setRecipe(b, 'make_rod')).toBe('busy')
  w.inventory = {}
  b.output = { iron_plate: 2 }
  expect(w.demolish(b.id, 2)).toBe('ok')
  expect(w.inventory).toEqual({ iron_plate: 8, iron_rod: 4, iron_ingot: 3 })
})
it('T16 leert bestätigte Rezeptwechsel atomar und startet den nächsten Auftrag', () => {
  const w = new Factory()
  machine(w, 'generator', 30, 30)
  const constructor = machine(w, 'constructor', 31, 30, 0, 'make_plate')
  constructor.input = { iron_ingot: 3 }
  constructor.output = { iron_plate: 2 }
  run(w, 1)
  w.inventory = { copper_wire: 496 }
  const before = structuredClone(constructor)
  expect(w.recipeChangeQuote(constructor, 'make_rod')).toMatchObject({ result: 'space', shortage: 1 })
  expect(w.setRecipe(constructor, 'make_rod', true)).toBe('space')
  expect(constructor).toEqual(before)
  expect(w.inventory).toEqual({ copper_wire: 496 })
  w.inventory = { copper_wire: 495 }
  expect(w.setRecipe(constructor, 'make_rod', true)).toBe('ok')
  expect(w.inventory).toEqual({ copper_wire: 495, iron_plate: 2, iron_ingot: 3 })
  expect(constructor).toMatchObject({ recipe: 'make_rod', input: {}, output: {}, job: null })
  constructor.input = { iron_ingot: 1 }
  run(w, 21)
  expect(constructor.output).toEqual({ iron_rod: 1 })
})
it('T17 Materialbilanz bleibt bei Stau und Entnahme erhalten', () => {
  const w = lines(),
    smelted = { iron_ingot: 0, copper_ingot: 0 },
    crafted = { iron_plate: 0, copper_wire: 0 }
  for (let i = 0; i < 8000; i++) w.step()
  for (const k of Object.keys(smelted) as (keyof typeof smelted)[]) smelted[k] = w.produced[k] ?? 0
  for (const k of Object.keys(crafted) as (keyof typeof crafted)[]) crafted[k] = w.produced[k] ?? 0
  const actual = Object.fromEntries(items.map((k) => [k, 0]))
  for (const b of w.sorted()) {
    expect(total(b.input)).toBeLessThanOrEqual(b.kind === 'storage' ? 300 : 20)
    expect(total(b.output)).toBeLessThanOrEqual(20)
    for (const bag of [b.input, b.output, b.job?.consumed ?? {}])
      for (const k of items) actual[k] += bag[k] ?? 0
    for (const k of b.slots) if (k) actual[k]++
  }
  expect(actual.iron_ore).toBe(w.produced.iron_ore! - smelted.iron_ingot)
  expect(actual.copper_ore).toBe(w.produced.copper_ore! - smelted.copper_ingot)
  expect(actual.iron_ingot).toBe(smelted.iron_ingot - 2 * crafted.iron_plate)
  expect(actual.copper_ingot).toBe(smelted.copper_ingot - crafted.copper_wire / 2)
  expect(actual.iron_plate).toBe(crafted.iron_plate)
  expect(actual.copper_wire).toBe(crafted.copper_wire)
})
