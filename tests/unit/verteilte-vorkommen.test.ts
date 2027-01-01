import { expect, it } from 'vitest'
import { biomeAtCell } from '../../src/core/world-biome'
import { startProblem } from '../../src/core/world-check'
import { depositAtCell, depositsOf, LATE_ITEMS, lineRow, oilFields, oreFields, SPREAD_RICH, SPREAD_STOCK, START_ITEMS } from '../../src/core/world-deposits'
import { groundColour, rockCell, rockyGround, rocksOf } from '../../src/core/world-rocks'
import { createWorldSpec } from '../../src/core/world-spec'
import { CIVILIZATION_GENERATOR_VERSION, isWaterCell, WORLD_GENERATOR_VERSION, worldSpawnCell } from '../../src/core/world-terrain'
import { enabledMapSizes } from '../../src/data/maps'
import { buildLocked } from '../../src/data/regions'
import { Exploration } from '../../src/simulation/exploration'

// D-113: Startlager in verschiedenen Richtungen, Felder in Felsspalten, Mengen je Ware.
const world = (side: number, seed: number, generatorVersion = WORLD_GENERATOR_VERSION) =>
  createWorldSpec({ width: side, depth: side, seed, generator: 'world', generatorVersion, layout: 'testgrid' })
const offered = enabledMapSizes().flatMap((m) => m.seeds.map((seed) => [m.width, seed] as const))

it.each([...offered, [128, 200], [128, 201], [512, 200], [512, 201]] as const)('Startlager liegen verteilt, trocken und im Startbereich (%i, Startwert %i)', (side, seed) => {
  const spec = world(side, seed),
    spawn = worldSpawnCell(spec),
    known = new Exploration(spec),
    first = START_ITEMS.map((item) => oreFields(spec).find((f) => f.item === item)!),
    metres = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z) * spec.cellMeters
  expect(startProblem(spec)).toBeNull()
  for (const f of first) {
    expect(metres(f, spawn), f.item).toBeLessThanOrEqual(92)
    for (const g of first) if (f !== g) expect(metres(f, g), f.item + ' und ' + g.item).toBeGreaterThanOrEqual(36)
    const lot = depositAtCell(spec, f.x, f.z)!
    expect(lot.fields.length, f.item).toBeGreaterThanOrEqual(f.item === 'iron_ore' ? 3 : 2)
    // Ohne Erkundung bekannt, sonst hätte die Einführung kein Ziel.
    expect(known.depositState(lot.id), f.item).toBe('discovered')
    expect(buildLocked(f.x, f.z, spec, ['home', 'east']), f.item).toBe(false)
  }
  // Mindestens drei Himmelsviertel: nie alles auf einem Platz.
  expect(new Set(first.map((f) => Math.floor((Math.atan2(f.x - spawn.x, f.z - spawn.z) / (2 * Math.PI) + 0.5) * 4) % 4)).size).toBeGreaterThanOrEqual(3)
  const fields = oreFields(spec)
  for (const f of fields)
    for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
      expect(isWaterCell(spec, f.x + dx, f.z + dz) || rockCell(spec, f.x + dx, f.z + dz)).toBe(false)
    }
  for (const item of LATE_ITEMS) expect(fields.some((f) => f.item === item), item).toBe(true)
  expect(oilFields(spec)).toHaveLength(2)
})

it('jede Ware hat ihre Menge; Zivilisationswelten haben dieselben Orte und das Fünfzigfache', () => {
  const plain = depositsOf(world(512, 7)),
    city = depositsOf(world(512, 7, CIVILIZATION_GENERATOR_VERSION))
  expect(city.map((d) => [d.item, d.fields])).toEqual(plain.map((d) => [d.item, d.fields]))
  plain.forEach((d, i) => {
    const perField = d.stock / d.fields.length / (1 + 0.1 * (d.depth - 1)) / (d.conc === 80 ? 1.5 : d.conc === 70 ? 1.25 : 1)
    expect(Math.abs(perField - SPREAD_STOCK[d.item]!), d.item).toBeLessThan(1)
    expect(Math.abs(city[i].stock - d.stock * SPREAD_RICH)).toBeLessThanOrEqual(SPREAD_RICH)
  })
  expect(SPREAD_STOCK.uranium_ore!).toBeLessThan(SPREAD_STOCK.copper_ore!)
  expect(SPREAD_STOCK.copper_ore!).toBeLessThan(SPREAD_STOCK.iron_ore!)
})

it('um jedes Lager tritt Fels zutage, und hinter den meisten steht ein niedriger Felsen', () => {
  const spec = world(512, 7),
    rocks = rocksOf(spec),
    lots = depositsOf(spec)
  for (const d of lots) expect(rockyGround(spec, d.x + 1, d.z + 1), d.item).toBe(1)
  const near = lots.filter((d) => rocks.some((r) => d.fields.some((f) => Math.hypot(r.x - (f.x + 1) * 4, r.z - (f.z + 1) * 4) < 20)))
  expect(near.length / lots.length).toBeGreaterThan(0.75)
  // Der Boden am Lager hat Felsfarbe, 40 m weiter wieder die des Bioms.
  const meadow = lots.find((d) => biomeAtCell(spec, d.x, d.z) === 'desert')!,
    rock = groundColour(spec, (meadow.x + 1) * 4, (meadow.z + 1) * 4)
  expect(rock[0]).toBeLessThan(0.6)
})

// Diese Startwerte hatten eine Reihe, die erst ein Felsen hinter dem Lager versperrte.
it.each([90, 102, 234, 272, 297, 320, 370, 384, 412, 416])('neben dem Start-Eisen bleibt Platz für die erste Linie (Startwert %i)', (seed) => {
  const spec = world(128, seed),
    iron = oreFields(spec).find((f) => f.item === 'iron_ore')!,
    rocks = new Set(Array.from({ length: 128 * 128 }, (_, k) => k).filter((k) => rockCell(spec, k % 128, Math.floor(k / 128))))
  expect(lineRow(spec, depositAtCell(spec, iron.x, iron.z)!.fields, rocks)).toBe(true)
})
