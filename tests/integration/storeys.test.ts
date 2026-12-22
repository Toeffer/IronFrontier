import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import { flatIndex } from '../../src/core/world-spec'
import { decode, encode } from '../../src/persistence/schema'
import type { Kind } from '../../src/data/catalog'
import { fluidLimits } from '../../src/data/fluids'
import { SessionWorld } from '../../src/simulation/objectives'
import { acceptsSide, outPorts, slotCount, type Building } from '../../src/simulation/world'
import { Factory } from '../../src/simulation/production'
import { buildNetworks, pumpRate, type FluidNetwork } from '../../src/simulation/fluids'
import { areaIds, demolishAll, quoteAll, recordBuild, undoBuild } from '../../src/simulation/buildTools'
import { limits, total } from '../../src/data/catalog'
import { neighbours } from '../../src/simulation/inspector'

// 0.9.8-A (D-73): the storey data model. Placement on storey 1 follows in B.
const raw = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v24-097-foundations-iron.json'), 'utf8')

it('lädt den Foundations-Stand mit Schema 24 auf Geschoss 0 und schreibt Schema 25', () => {
  const w = decode(raw).world
  const save = JSON.parse(encode(w, spawn))
  expect(save.schemaVersion).toBe(25)
  expect(save.buildings).toEqual(JSON.parse(raw).buildings)
  expect(save.buildings.some((b: { storey?: number }) => 'storey' in b)).toBe(false)
  for (const b of w.buildings.values()) {
    expect(w.at(b.x, b.z)).toBe(b)
    expect(w.at(b.x, b.z, 1)).toBeUndefined()
  }
})

it('hält Geschoss 1 getrennt von Geschoss 0 und lehnt falsche Geschosse ab', () => {
  const save = JSON.parse(raw)
  const belt = save.buildings.find((b: { kind: string }) => b.kind === 'belt')
  // A deck above the belt carries a second belt on storey 1 (0.9.8-B).
  const deck = { ...belt, kind: 'deck', id: save.nextBuildingId, slots: [] }
  const upper = { ...belt, id: deck.id + 1, storey: 1 }
  const load = (...extra: object[]) => decode(JSON.stringify({ ...save, nextBuildingId: upper.id + 1, buildings: [...save.buildings, ...extra] })).world
  const w = load(deck, upper)
  expect(w.at(belt.x, belt.z)!.id).toBe(belt.id)
  expect(w.at(belt.x, belt.z, 1)!.id).toBe(upper.id)
  expect(w.floors.get(flatIndex(w.spec, 0, belt.x, belt.z)!)!.id).toBe(deck.id)
  expect(JSON.parse(encode(w, spawn)).buildings.find((b: { id: number }) => b.id === upper.id).storey).toBe(1)
  expect(() => load(upper)).toThrow()
  for (const storey of [0, 2, '1']) expect(() => load(deck, { ...upper, storey })).toThrow()
  // Classic rules have no storeys (D-73).
  const classic = JSON.parse(encode(new SessionWorld(), spawn))
  expect(classic.schemaVersion).toBe(23)
  const first = { ...classic.buildings[0], id: classic.nextBuildingId, storey: 1 }
  expect(() => decode(JSON.stringify({ ...classic, nextBuildingId: first.id + 1, buildings: [...classic.buildings, first] }))).toThrow()
})

it('setzt Stahlbühne, Treppe und Wand nach den Regeln von D-73', () => {
  const w = new SessionWorld(true)
  w.inventory = { iron_plate: 200, iron_rod: 200 }
  const put = (kind: Kind, x: number, z: number, storey = 0) =>
    w.place({ kind, x, z, rotation: 0, left: false, storey }, { x, z, range: 3, px: x * 4 - 6, pz: z * 4 + 2 })
  expect(put('belt', 30, 40)).toBe('ok')
  expect(put('deck', 30, 40)).toBe('ok')
  expect(w.at(30, 40)!.kind).toBe('belt')
  expect(put('belt', 30, 40, 1)).toBe('ok')
  expect(w.at(30, 40, 1)!.storey).toBe(1)
  expect(put('belt', 31, 40, 1)).toBe('storey')
  expect(put('deck', 31, 40)).toBe('ok')
  expect(put('storage', 31, 40)).toBe('deck')
  expect(put('storage', 32, 40)).toBe('ok')
  expect(put('deck', 32, 40)).toBe('deck')
  expect(put('stairs', 33, 40)).toBe('ok')
  expect(w.at(33, 40, 1)!.kind).toBe('stairs')
  expect(put('deck', 33, 40)).toBe('occupied')
  expect(put('stairs', 31, 40, 1)).toBe('storey')
  expect(put('wall', 31, 40, 1)).toBe('ok')
  expect(put('wall', 34, 40)).toBe('ok')
  const deck = w.floors.get(flatIndex(w.spec, 0, 30, 40)!)!
  expect(w.demolish(deck.id, 3)).toBe('loaded')
  expect(w.demolish(w.at(30, 40, 1)!.id, 3)).toBe('ok')
  expect(w.demolish(deck.id, 3)).toBe('ok')
  expect(w.at(30, 40)!.kind).toBe('belt')
  const copy = decode(encode(w, spawn)).world
  expect(JSON.parse(encode(copy, spawn)).buildings).toEqual(JSON.parse(encode(w, spawn)).buildings)
  expect(new SessionWorld().canBuild('deck')).toBe(false)
})

it('Bühne, Treppe und Wand haben keine Warenanschlüsse', () => {
  for (const kind of ['deck', 'stairs', 'wall'] as const)
    for (let rotation = 0; rotation < 4; rotation++) {
      const p = { kind, x: 30, z: 40, rotation, left: false }
      expect(outPorts(p)).toEqual([])
      for (let side = 0; side < 4; side++) expect(acceptsSide(p, side, true)).toBe(false)
    }
})

// Places a building without the build rules (classic belts run without a drive), as in controller.test.ts.
function put(w: Factory, kind: Kind, x: number, z: number, extra: Partial<Building> = {}): Building {
  const b = { id: w.nextId++, kind, x, z, rotation: 0, left: false, recipe: null, input: {}, output: {}, job: null,
    slots: Array<null>(slotCount(kind)).fill(null), cursor: 0, ...extra } as Building
  w.index(b)
  return b
}

it('Förderlift hebt Erz auf die Bühne und senkt es wieder ab (0.9.8-C)', () => {
  const w = new Factory()
  // Up: storage, belt, lift at (20, 22), belt and storage on storey 1 north of it.
  put(w, 'storage', 20, 20, { outlet: 'all', input: { iron_ore: 6 } })
  put(w, 'belt', 20, 21)
  put(w, 'lift', 20, 22)
  for (const z of [23, 24]) put(w, 'deck', 20, z)
  put(w, 'belt', 20, 23, { storey: 1 })
  const upper = put(w, 'storage', 20, 24, { storey: 1 })
  // Down (C): a storey-1 belt hands into a lift at (24, 22) that drops onto the ground.
  put(w, 'deck', 24, 21)
  const source = put(w, 'storage', 24, 20, { storey: 1, outlet: 'all', input: { iron_ore: 4 } })
  put(w, 'deck', 24, 20)
  put(w, 'belt', 24, 21, { storey: 1 })
  put(w, 'lift', 24, 22, { left: true })
  put(w, 'belt', 24, 23)
  const lower = put(w, 'storage', 24, 24)
  for (let i = 0; i < 400; i++) w.step()
  expect(upper.input.iron_ore).toBe(6)
  expect(lower.input.iron_ore).toBe(4)
  expect(source.input.iron_ore ?? 0).toBe(0)
  // The down lift takes goods only on storey 1.
  expect(w.receiver(24, 22, 0)).toBeUndefined()
  expect(w.receiver(24, 22, 1)!.kind).toBe('lift')
  // D-80 B: the inspector sees across both lifts, up and down.
  expect(neighbours(w, lower).feeds.map((n) => n.building.id)).toEqual([source.id])
  expect(neighbours(w, source).takes.map((n) => n.building.id)).toEqual([lower.id])
  expect(neighbours(w, upper).feeds.map((n) => n.building.kind)).toEqual(['storage'])
})

it('Steigleitung verbindet die Rohrnetze beider Geschosse, die Pumpe rechnet 4 m mehr', () => {
  const pipe = (storey?: number) => ({ id: storey ? 3 : 2, kind: 'pipe', x: 30, z: 29, rotation: 0, left: false, ...(storey ? { storey } : {}) }) as Building
  const riser = { id: 1, kind: 'pipe_riser', x: 30, z: 30, rotation: 0, left: false } as Building
  const joined = buildNetworks([riser, pipe(), pipe(1)])
  expect(joined).toHaveLength(1)
  expect(new Set(joined[0].endpoints.map((e) => e.b.id))).toEqual(new Set([1, 2, 3]))
  expect(buildNetworks([pipe(), pipe(1)])).toHaveLength(2)
  const pump = { x: 30, z: 31 } as Building
  const at = (storey: number) => pumpRate(pump, { endpoints: [{ b: pipe(), x: 30, z: 29, storey }] } as FluidNetwork)
  expect(at(1)).toBeLessThan(at(0))
})

it('speichert eine Lache unter der Bühne, wenn oben ein voller Tank und unten ein volles Ventil abgerissen werden', () => {
  const w = new SessionWorld(true)
  const valve = put(w, 'valve', 30, 40, { fluid: { crude_oil: fluidLimits.valve } })
  put(w, 'deck', 30, 40)
  put(w, 'belt', 31, 40)
  put(w, 'deck', 31, 40)
  const tanks = [30, 31].map((x) => put(w, 'tank', x, 40, { storey: 1, fluid: { crude_oil: fluidLimits.tank } }))
  for (const b of [...tanks, valve]) expect(w.demolish(b.id, 1)).toBe('ok')
  expect([...w.spills.values()]).toEqual([{ crude_oil: fluidLimits.tank + fluidLimits.valve }, { crude_oil: fluidLimits.tank }])
  const back = decode(encode(w, spawn)).world
  expect(back.spills).toEqual(w.spills)
  // A machine that needs free ground still cannot share its cell with a spill.
  const save = JSON.parse(encode(w, spawn))
  save.buildings.find((b: { kind: string; x: number }) => b.kind === 'belt' && b.x === 31).kind = 'storage'
  expect(() => decode(JSON.stringify(save))).toThrow()
})

it('Flächenabriss und Rückgängig nehmen Bühne und Aufbau zusammen, sonst bleibt die Bühne stehen (D-87)', () => {
  const w = new SessionWorld(true)
  w.canBuild = () => true
  w.inventory = { iron_plate: 200, iron_rod: 200 }
  const before = { ...w.inventory },
    first = w.nextId
  const build = (kind: Kind, x: number, storey = 0) =>
    expect(w.place({ kind, x, z: 40, rotation: 0, left: false, storey }, { x, z: 40, range: 3, px: x * 4 - 6, pz: 162 })).toBe('ok')
  const all = () => {
    build('belt', 30)
    for (const x of [30, 31]) build('deck', x)
    for (const x of [30, 31]) build('belt', x, 1)
  }
  all()
  const ids = areaIds(w, { x: 31, z: 40 }, { x: 30, z: 40 })
  expect(ids).toEqual([...w.buildings.keys()].filter((id) => id >= first))
  expect(ids).toHaveLength(5)
  expect(areaIds(w, { x: 31, z: 40 }, { x: 30, z: 40 }, true)).toEqual([w.at(30, 40)!.id])
  // Without the belt above it a deck stays.
  expect(quoteAll(w, ids.filter((id) => id !== w.at(30, 40, 1)!.id), 3).ok).toBe(false)
  expect(demolishAll(w, ids, 3).ok).toBe(true)
  expect(w.inventory).toEqual(before)
  expect(w.floors.size + w.cells.size).toBe(0)
  const next = w.nextId
  all()
  expect(undoBuild(w, recordBuild(w, next)).ok).toBe(true)
  expect(w.inventory).toEqual(before)
  expect(w.nextId).toBe(next)
})

it('Flächenabriss nutzt nahe Lager wie der Einzelabriss, aber keine, die selbst verschwinden (D-77, D-87)', () => {
  const world = (free: number) => {
    const w = new SessionWorld(true, 'industrial')
    w.inventory = { coal: limits.player }
    const near = put(w, 'storage', 30, 40)
    near.input = { coal: w.storeCapacity(near) - free }
    const doomed = put(w, 'storage', 32, 40, { input: { copper_wire: 7 } })
    return { w, near, ids: [doomed.id, put(w, 'belt', 33, 40).id, put(w, 'belt', 34, 40).id] }
  }
  const sum = (w: SessionWorld) => total(w.inventory) + [...w.buildings.values()].reduce((n, b) => n + total(b.input), 0)
  const roomy = world(100),
    held = sum(roomy.w)
  const r = demolishAll(roomy.w, roomy.ids, 1)
  expect(r).toMatchObject({ ok: true, refund: { copper_wire: 7 } })
  expect(roomy.ids.some((id) => roomy.w.buildings.has(id))).toBe(false)
  expect(sum(roomy.w)).toBe(held - 7 + total(r.ok ? r.refund : {}))
  // One place short: nothing changes at all.
  const need = total(r.ok ? r.refund : {}),
    tight = world(need - 1),
    before = encode(tight.w, spawn)
  expect(demolishAll(tight.w, tight.ids, 1).ok).toBe(false)
  expect(encode(tight.w, spawn)).toBe(before)
  const exact = world(need)
  expect(demolishAll(exact.w, exact.ids, 1).ok).toBe(true)
  expect(exact.w.buildings.size).toBe(1)
})
