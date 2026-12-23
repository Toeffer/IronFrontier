import { expect, it } from 'vitest'
import { spawnPose } from '../../src/core/terrain-access'
import { WORLD_GENERATOR_VERSION, worldSpawnCell } from '../../src/core/world-terrain'
import { createWorldSpec } from '../../src/core/world-spec'
import { decode, encode } from '../../src/persistence/schema'
import { catalog, kinds } from '../../src/data/catalog'
import { enabledMapSizes } from '../../src/data/maps'
import { START_ZONE } from '../../src/data/regions'
import { groupResults } from '../../src/simulation/blueprints'
import { SessionWorld } from '../../src/simulation/objectives'
import { logisticsMap } from '../../src/ui/logistics'

// D-95: the start of a new world lies on the first row of the locked north; building right there must work.
const spec = createWorldSpec({ width: 128, depth: 128, seed: 7, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
const spawn = worldSpawnCell(spec)
const belt = (x: number, z: number) => ({ kind: 'belt' as const, x, z, rotation: 0, left: false })
const cm = spec.cellMeters
const player = (x: number, z: number) => ({ px: (x + 0.5) * cm, pz: (z - 1.5) * cm })
const check = (w: SessionWorld, x: number, z: number) => w.check(belt(x, z), { x, z, range: 0, ...player(x, z) })

it('nördlich der Startzelle lässt sich ein Band bauen, speichern und laden', () => {
  const w = new SessionWorld(true, 'industrial', spec)
  w.inventory = { iron_plate: 99, iron_rod: 99, copper_wire: 99 }
  const [x, z] = [spawn.x + 1, spawn.z + 2]
  expect(w.place(belt(x, z), { x, z, range: 0, ...player(x, z) })).toBe('ok')
  expect(decode(encode(w, spawnPose(spec))).world.at(x, z)?.kind).toBe('belt')
})

it('die Sperre beginnt hinter dem Startbereich, im Einzelbau und in Baugruppen', () => {
  const w = new SessionWorld(true, 'industrial', spec)
  const edge = spawn.z + START_ZONE
  expect(check(w, spawn.x, edge)).not.toBe('regionLocked')
  expect(check(w, spawn.x, edge + 1)).toBe('regionLocked')
  expect(check(w, spawn.x + START_ZONE + 1, spawn.z)).toBe('regionLocked')
  const ps = [belt(spawn.x, edge), belt(spawn.x, edge + 1)]
  const group = groupResults(w, ps, { x: spawn.x, z: edge }, player(spawn.x, edge))
  expect(group.map((r) => r === 'regionLocked')).toEqual([false, true])
  w.researched = ['regional_mapping']
  expect(check(w, spawn.x, edge + 1)).not.toBe('regionLocked')
})

it('eine gezogene Linie hält die Sperre ein', () => {
  const w = new SessionWorld(true, 'industrial', spec)
  w.inventory = { iron_plate: 99, iron_rod: 99, copper_wire: 99 }
  const edge = spawn.z + START_ZONE,
    ps = [belt(spawn.x, edge), belt(spawn.x, edge + 1)]
  expect(w.checkLine(ps, player(spawn.x, edge))[1]).toBe('regionLocked')
  expect(w.placeLine(ps, player(spawn.x, edge)).result).not.toBe('ok')
  expect(w.buildings.size).toBe(0)
})

// Mountain starts: the guide used to mark cells on a slope, where the build is refused or needs concrete.
it.each(enabledMapSizes().flatMap((m) => m.seeds.map((seed) => [m.width, seed])))('jeder Bauplatz der Einführung ist ohne Beton baubar (%i, Startwert %i)', (side, seed) => {
  const hill = createWorldSpec({ width: side, depth: side, seed, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' }),
    w = new SessionWorld(false, 'legacy', hill),
    start = worldSpawnCell(hill)
  w.exploration.reveal((start.x + 0.5) * cm, (start.z + 0.5) * cm)
  w.flags.gathered = w.flags.crafted = w.guide.zoomed = true
  w.guide.practice = 'done'
  const kindOf = (title: string) => kinds.find((k) => title === catalog[k].label + ' bauen')!
  let step = w.guidance()
  for (let i = 0; i < 12 && step?.stage !== 'produce'; i++) {
    w.inventory = { iron_plate: 60, iron_rod: 60, copper_wire: 60 }
    const t = step!.target!
    if (step!.stage === 'recipe') expect(w.setRecipe(w.at(t.x, t.z)!, step!.recipe!)).toBe('ok')
    else {
      expect(step!.stage).toBe('build')
      expect(w.place({ kind: kindOf(step!.title), x: t.x, z: t.z, rotation: t.rotation ?? 0, left: false }, { x: t.x, z: t.z, range: 0, ...player(t.x, t.z) })).toBe('ok')
    }
    step = w.guidance()
  }
  expect(step?.stage).toBe('produce')
}, 30_000)

it('die Karte schneidet den Startbereich aus dem Schleier', () => {
  const w = new SessionWorld(true, 'industrial', spec)
  expect(logisticsMap(w, { x: 1, z: 1, yaw: 0 }, w.regionsUnlocked)).toContain('M40 64H89V89H40z')
})
