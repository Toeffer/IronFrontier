import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import { items, limits, total, type Bag, type Kind } from '../../src/data/catalog'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import { acceptsSide, handCartCapacity, type Building } from '../../src/simulation/world'

// V0.9.10 E (D-77): stores within 16 m supply building sites and take demolition overflow, industrial profile only.
function world(profile: 'legacy' | 'industrial' = 'industrial') {
  const w = new SessionWorld(true, profile)
  w.work.stage = 3
  w.flags.gathered = w.flags.crafted = true
  return w
}
const aim = (x: number, z: number) => ({ x, z, px: x * 4 - 20, pz: z * 4 - 20, range: 3 })
function put(w: SessionWorld, kind: Kind, x: number, z: number) {
  return w.place({ kind, x, z, left: false, rotation: 0 }, aim(x, z))
}
function build(w: SessionWorld, kind: Kind, x: number, z: number): Building {
  expect(put(w, kind, x, z), kind).toBe('ok')
  return w.at(x, z)!
}
// All goods of the world: inventory, building buffers and build costs of standing buildings are not counted.
function goods(w: SessionWorld) {
  const sum: Bag = { ...w.inventory }
  for (const b of w.buildings.values()) for (const k of items) sum[k] = (sum[k] ?? 0) + (b.input[k] ?? 0) + (b.output[k] ?? 0)
  return sum
}

it('Bauen nimmt fehlendes Material aus Lagern bis 16 m, zuerst aus dem Inventar', () => {
  const w = world()
  w.inventory = { iron_plate: 8, iron_rod: 2 }
  const store = build(w, 'storage', 30, 40)
  expect(w.inventory).toEqual({ iron_plate: 4 })
  store.input = { iron_plate: 10, iron_rod: 10 }
  // 3 cells east: 12 m between centres.
  expect(put(w, 'constructor', 33, 40)).toBe('ok')
  expect(w.inventory).toEqual({})
  expect(store.input).toEqual({ iron_plate: 8, iron_rod: 6 })
  // 5 cells: 20 m, out of range.
  expect(put(w, 'constructor', 35, 40)).toBe('cost')
  const legacy = world('legacy')
  legacy.inventory = { iron_plate: 4, iron_rod: 2 }
  const old = build(legacy, 'storage', 30, 40)
  old.input = { iron_plate: 10, iron_rod: 10 }
  expect(put(legacy, 'constructor', 33, 40)).toBe('cost')
})

it('Linienbau nutzt Inventar und Lager als gemeinsamen Vorrat, alle Felder oder keins', () => {
  const w = world()
  w.inventory = { iron_plate: 4, iron_rod: 2 }
  const store = build(w, 'storage', 30, 40)
  store.input = { iron_plate: 3 }
  const line = (n: number) => Array.from({ length: n }, (_, i) => ({ kind: 'belt' as Kind, x: 31 + i, z: 41, rotation: 1, left: false }))
  expect(w.placeLine(line(4), { px: 130, pz: 158 }).result).toBe('cost')
  expect(store.input).toEqual({ iron_plate: 3 })
  expect(w.placeLine(line(3), { px: 130, pz: 158 }).result).toBe('ok')
  expect(store.input).toEqual({})
})

it('Abriss bei vollem Inventar legt den Überschuss ins Lager, ohne Platz bleibt alles stehen', () => {
  for (const profile of ['legacy', 'industrial'] as const) {
    const w = world(profile)
    w.inventory = { iron_plate: 20, iron_rod: 10 }
    const store = build(w, 'storage', 30, 40)
    const press = build(w, 'constructor', 32, 40)
    const oven = build(w, 'smelter', 32, 41)
    w.inventory = { limestone: limits.player }
    const before = goods(w)
    if (profile === 'legacy') {
      expect(w.demolish(press.id, 3)).toBe('space')
      continue
    }
    expect(w.demolish(press.id, 3)).toBe('ok')
    expect(store.input).toEqual({ iron_plate: 6, iron_rod: 4 })
    expect(goods(w)).toEqual({ ...before, iron_plate: 6, iron_rod: 4 })
    // A full store and a full inventory block the demolition; nothing is lost.
    store.input = { concrete: limits.storage }
    const full = goods(w)
    expect(w.demolish(oven.id, 3)).toBe('space')
    expect(w.buildings.get(oven.id)).toBe(oven)
    expect(goods(w)).toEqual(full)
  }
})

it('Handwagen: Inventar einlagern, daraus bauen, mit Inhalt versetzen und speichern', () => {
  const w = world()
  w.inventory = { iron_plate: 2, iron_rod: 4 }
  const cart = build(w, 'hand_cart', 30, 40)
  expect(new SessionWorld(true).canBuild('hand_cart')).toBe(false)
  w.inventory = { iron_plate: 80, iron_rod: 40, limestone: 30 }
  expect(w.stow(cart)).toBe('ok')
  expect(total(cart.input)).toBe(handCartCapacity)
  expect(w.inventory).toEqual({ iron_rod: 20, limestone: 30 })
  expect(w.stow(cart)).toBe('storeFull')
  expect(w.stow(w.at(30, 40)!)).toBe('storeFull')
  // No belt feeds the cart.
  for (let side = 0; side < 4; side++) expect(acceptsSide(cart, side, true)).toBe(false)
  expect(put(w, 'smelter', 32, 40)).toBe('ok')
  expect(cart.input).toEqual({ iron_plate: 74, iron_rod: 20 })
  expect(w.inventory).toEqual({ iron_rod: 16, limestone: 30 })
  const copy = decode(encode(w, spawn)).world
  expect(copy.at(30, 40)!.input).toEqual(cart.input)
  // Moving: demolition returns contents and cost; the inventory takes it all.
  const before = goods(w)
  expect(w.demolish(cart.id, 3)).toBe('ok')
  expect(w.inventory).toEqual({ iron_plate: 76, iron_rod: 40, limestone: 30 })
  expect(goods(w)).toEqual({ ...before, iron_plate: 76, iron_rod: 40 })
})
