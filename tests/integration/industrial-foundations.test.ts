import { writeFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import type { Kind } from '../../src/data/catalog'
import { decode, encode } from '../../src/persistence/schema'
import { harvest, startWork } from '../../src/simulation/fieldwork'
import { SessionWorld } from '../../src/simulation/objectives'
import { pumpRate, type FluidNetwork } from '../../src/simulation/fluids'

function run(w: SessionWorld, n: number) {
  for (let i = 0; i < n; i++) w.step()
}

it.each(['legacy', 'industrial'] as const)('vom Werkzeug bis zur gelagerten Platte ohne Startwaren, danach Netztrennung und Wiederanlauf (%s)', (profile) => {
  const industrial = profile === 'industrial'
  const iron = industrial ? 40 : 90
  let w = new SessionWorld(true, profile)
  expect(w.inventory).toEqual({})
  expect(w.canBuild('miner')).toBe(false)
  expect(w.craft('smelt_iron')).toBe('recipe')
  expect(harvest(w, 27, 29, 5)).toBe('range')
  for (const [x, z] of [[27, 29], [28, 33], [32, 29]]) {
    expect(harvest(w, x, z, 2)).toBe('ok')
    expect(harvest(w, x, z, 2)).toBe('missing')
  }
  for (let i = 0; i < 4; i++) expect(w.gather(40, 20, 2)).toBe('ok')
  for (let i = 0; i < iron; i++) expect(w.gather(24, 31, 2)).toBe('ok')
  for (let i = 0; i < 10; i++) expect(w.gather(38, 31, 2)).toBe('ok')
  function make(id: string, n = 1) {
    for (let left = n; left > 0; left -= 10) {
      expect(startWork(w, id, Math.min(10, left)), id).toBe('ok')
      const job = w.work.job!
      run(w, job.ticks * job.count)
      expect(w.work.job).toBeNull()
    }
  }
  make('bench')
  make('kiln')
  make('charcoal', 10)
  expect(w.craft('smelt_iron')).toBe('ok')
  run(w, 9)
  const copy = decode(encode(w, spawn)).world
  run(w, 11)
  run(copy, 11)
  expect(JSON.parse(encode(copy, spawn))).toEqual(JSON.parse(encode(w, spawn)))
  w = copy
  make('smelt_iron', iron - 1)
  make('smelt_copper', 10)
  make('forge')
  expect(w.canBuild('miner')).toBe(true)
  make('make_plate', 34)
  make('make_rod', industrial ? 4 : 20)
  expect(w.inventory).toMatchObject({ iron_plate: 34, iron_rod: 20 })
  expect(w.inventory.iron_ingot ?? 0).toBe(0)
  make('make_wire', 10)
  function build(kind: Kind, x: number, z: number) {
    expect(w.place({ kind, x, z, left: false, rotation: 0 }, { x, z, px: x * 4 - 2, pz: z * 4, range: 3 }), kind).toBe('ok')
    return w.at(x, z)!
  }
  const generator = build('generator', 26, 31)
  const mast = build('power_pole', 25, 33)
  const miner = build('miner', 24, 31)
  build('belt', 24, 32)
  const oven = build('smelter', 24, 33)
  const press = build('constructor', 24, 34)
  const store = build('storage', 24, 35)
  expect(w.setRecipe(oven, 'smelt_iron')).toBe('ok')
  expect(w.setRecipe(press, 'make_plate')).toBe('ok')
  expect(w.refuel(generator)).toBe('ok')
  run(w, 50)
  expect(w.powered(miner)).toBe(false)
  for (const b of [generator, miner, oven, press]) expect(w.connect(mast.id, b.id, 3)).toBe('ok')
  run(w, 200)
  expect(store.input.iron_plate).toBeGreaterThan(0)
  // 0.9.8-A: writes the schema-24 fixture v24-097-foundations-iron.json (D-73); run once with the 0.9.7 code.
  if (!industrial && process.env.IRON_FRONTIER_FOUNDATIONS_FIXTURE) writeFileSync(process.env.IRON_FRONTIER_FOUNDATIONS_FIXTURE, encode(w, spawn))
  const loaded = decode(encode(w, spawn)).world
  run(loaded, 100)
  run(w, 100)
  expect(JSON.parse(encode(loaded, spawn))).toEqual(JSON.parse(encode(w, spawn)))
  expect(w.disconnect(mast.id, generator.id, 3)).toBe('ok')
  const before = encode(w, spawn)
  run(w, 150)
  expect(w.powered(press)).toBe(false)
  expect(JSON.parse(encode(w, spawn)).buildings).toEqual(JSON.parse(before).buildings)
  expect(w.connect(mast.id, generator.id, 3)).toBe('ok')
  run(w, 50)
  expect(w.powered(press)).toBe(true)
})

it('akzeptiert weder falsche Versionspaare noch erfundene Arbeitsaufträge', () => {
  const save = JSON.parse(encode(new SessionWorld(true), spawn))
  expect(save.schemaVersion).toBe(25)
  for (const patch of [{ schemaVersion: 23 }, { contentVersion: 22 }, { work: { ...save.work, stage: 4 } },
    { work: { ...save.work, job: { id: 'forge', ticks: 1, count: 1 } } }])
    expect(() => decode(JSON.stringify({ ...save, ...patch }))).toThrow()
})

it('Fundament und Pumpenkennlinie ändern sich nachvollziehbar', () => {
  const w = new SessionWorld(true)
  expect(w.buildCost('refinery').concrete).toBe(29)
  expect(new SessionWorld().buildCost('refinery').concrete).toBe(20)
  const net = { endpoints: [{ b: { kind: 'tank', fluid: { water: 750000 } }, x: 30, z: 31 }] } as FluidNetwork
  const pump = { x: 28, z: 31 } as Parameters<typeof pumpRate>[0]
  expect(pumpRate(pump, net)).toBe(75)
  net.endpoints[0].x = 0
  net.endpoints[0].z = 0
  expect(pumpRate(pump, net)).toBe(0)
})
