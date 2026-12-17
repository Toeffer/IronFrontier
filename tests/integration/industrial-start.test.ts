import { expect, it } from 'vitest'
import { ore, spawn } from '../../src/core/terrain'
import type { Item, Kind } from '../../src/data/catalog'
import { decode, encode } from '../../src/persistence/schema'
import { blows, blowTicks, harvest, operations, startWork, tool } from '../../src/simulation/fieldwork'
import { SessionWorld } from '../../src/simulation/objectives'

// V0.9.10 C (D-75): hand mining per tool, hand drill, Kleinminer and a scripted start without walking.
function run(w: SessionWorld, n: number) {
  for (let i = 0; i < n; i++) w.step()
}
const perPiece = (w: SessionWorld, item: Item) => blows(w, item) * blowTicks(w)

it('Handabbau je Werkzeug: Industrie 12 und 24 Erz/min, bisherige Regeln unverändert', () => {
  const industrial = new SessionWorld(true, 'industrial')
  expect(tool(industrial)).toBe('Hammer und Meißel')
  expect(perPiece(industrial, 'iron_ore')).toBe(50)
  expect(perPiece(industrial, 'limestone')).toBe(30)
  industrial.work.stage = 4
  expect(tool(industrial)).toBe('Handbohrer')
  expect(perPiece(industrial, 'iron_ore')).toBe(25)
  expect(perPiece(new SessionWorld(true), 'iron_ore')).toBe(18)
  expect(perPiece(new SessionWorld(true), 'limestone')).toBe(12)
  expect(perPiece(new SessionWorld(), 'iron_ore')).toBe(10)
})

it('Klassik-Spielstände mit Schema 23 verlangen weiter Inhaltsversion 22', () => {
  const save = JSON.parse(encode(new SessionWorld(), spawn))
  expect([save.schemaVersion, save.contentVersion]).toEqual([23, 22])
  expect(decode(JSON.stringify(save)).world.profile).toBe('legacy')
  expect(() => decode(JSON.stringify({ ...save, contentVersion: 21 }))).toThrow('Inhaltsversion')
  expect(() => decode(JSON.stringify({ ...save, contentVersion: 23 }))).toThrow('Inhaltsversion')
})

it('Handbohrer und Kleinminer gibt es nur im Industrieprofil', () => {
  for (const profile of ['legacy', 'industrial'] as const) {
    const w = new SessionWorld(true, profile)
    w.work.stage = 3
    w.flags.gathered = w.flags.crafted = true
    const industrial = profile === 'industrial'
    expect(operations(w).some((o) => o.id === 'drill')).toBe(industrial)
    expect(w.canBuild('fuel_miner')).toBe(industrial)
    expect(w.canBuild('miner')).toBe(true)
  }
  expect(new SessionWorld().canBuild('fuel_miner')).toBe(false)
  const early = new SessionWorld(true, 'industrial')
  expect(early.canBuild('fuel_miner')).toBe(false)
})

type Milestone = 'ore' | 'bench' | 'ingot' | 'auto' | 'electric'
function start(kleinminer: boolean) {
  const w = new SessionWorld(true, 'industrial')
  const times: Partial<Record<Milestone, number>> = {}
  const mark = (k: Milestone) => (times[k] ??= w.tick)
  function mine(x: number, z: number, n: number) {
    for (let i = 0; i < n; i++) {
      run(w, perPiece(w, ore(x, z)!))
      expect(w.gather(x, z, 2)).toBe('ok')
    }
  }
  function cut(stands: number[][]) {
    for (const [x, z] of stands) {
      run(w, 10)
      expect(harvest(w, x, z, 2)).toBe('ok')
    }
  }
  function make(id: string, n = 1) {
    for (let left = n; left > 0; left -= 10) {
      expect(startWork(w, id, Math.min(10, left)), id).toBe('ok')
      const job = w.work.job!
      run(w, job.ticks * job.count)
      expect(w.work.job, id).toBeNull()
    }
  }
  function build(kind: Kind, x: number, z: number) {
    expect(w.place({ kind, x, z, left: false, rotation: 0 }, { x, z, px: x * 4 - 2, pz: z * 4, range: 3 }), kind).toBe('ok')
    return w.at(x, z)!
  }
  function until(done: () => boolean) {
    for (let i = 0; i < 3000 && !done(); i++) run(w, 1)
    expect(done()).toBe(true)
  }
  // Workbench 2, Kleinminer 3, then 16 plates and 10 rods for generator, miner and mast: 23 iron ingots.
  const hand = kleinminer ? 5 : 20
  mine(24, 31, 1)
  mark('ore')
  cut([[27, 29], [28, 33], [32, 29], [23, 33], [37, 32]])
  make('bench')
  mark('bench')
  mine(40, 20, kleinminer ? 8 : 4)
  make('kiln')
  make('charcoal', 4)
  mine(24, 31, 1)
  make('smelt_iron')
  mark('ingot')
  mine(24, 31, hand - 2)
  make('smelt_iron', hand - 1)
  make('forge')
  if (kleinminer) {
    make('make_plate', 2)
    make('make_rod')
    const k = build('fuel_miner', 24, 30)
    expect(w.status(k)).toBe('Wartet auf Input')
    expect(w.refuel(k)).toBe('ok')
    until(() => Boolean(k.job))
    mine(38, 31, 8)
    until(() => (k.output.iron_ore ?? 0) >= 5)
    mark('auto')
    until(() => (k.output.iron_ore ?? 0) >= 20)
    expect(w.status(k)).toBe('Ausgang ohne Anschluss')
    expect(w.withdraw(k)).toBe('ok')
    make('smelt_iron', 18)
  } else mine(38, 31, 8)
  make('smelt_copper', 8)
  make('make_wire', 8)
  make('make_plate', 16)
  make('make_rod', 2)
  const generator = build('generator', 26, 31)
  const mast = build('power_pole', 25, 33)
  const miner = build('miner', 24, 31)
  expect(w.refuel(generator)).toBe('ok')
  for (const b of [generator, miner]) expect(w.connect(mast.id, b.id, 3)).toBe('ok')
  until(() => Boolean(miner.output.iron_ore))
  mark('electric')
  // Miner I mines 60 ore/min: one ore per second.
  expect(w.process(miner)!.ticks).toBe(10)
  return { w, times: times as Record<Milestone, number> }
}

it('Startzeiten ohne Laufwege: Kleinminer gegen direkte Elektrifizierung', () => {
  const direct = start(false).times
  const { w, times: prototype } = start(true)
  const seconds = (t: Record<Milestone, number>) => Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v / 10]))
  console.log('Startzeiten in s · direkt', seconds(direct), '· Kleinminer', seconds(prototype))
  // Plan targets from game start: raw material < 1 min, workbench 3, ingot 5, automatic mining 10–15 min.
  // Pure action time leaves the rest of each window for walking and orientation.
  expect(direct.ore).toBeLessThan(600)
  expect(direct.bench).toBeLessThan(1800)
  expect(direct.ingot).toBeLessThan(3000)
  expect(prototype.auto).toBeLessThan(direct.electric)
  expect(prototype.electric).toBeLessThan(9000)
  expect(direct.electric).toBeLessThan(9000)
  // A save with a running Kleinminer and the hand drill continues identically.
  const k = [...w.buildings.values()].find((b) => b.kind === 'fuel_miner')!
  w.inventory.biomass = 10
  expect(w.refuel(k)).toBe('ok')
  w.inventory.iron_rod = (w.inventory.iron_rod ?? 0) + 5
  w.inventory.iron_plate = (w.inventory.iron_plate ?? 0) + 1
  expect(startWork(w, 'drill')).toBe('ok')
  run(w, 40)
  expect(w.work.stage).toBe(4)
  run(w, 37)
  const copy = decode(encode(w, spawn)).world
  run(w, 120)
  run(copy, 120)
  expect(JSON.parse(encode(copy, spawn))).toEqual(JSON.parse(encode(w, spawn)))
})
