import { expect, it } from 'vitest'
import { deposits, spawnPose } from '../../src/core/terrain-access'
import { WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { createWorldSpec } from '../../src/core/world-spec'
import { add } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { truck } from '../../src/data/vehicles'
import { decode, encode } from '../../src/persistence/schema'
import { addRoute, addVehicle } from '../../src/simulation/freight'
import { SessionWorld } from '../../src/simulation/objectives'
import { anchor } from '../../src/simulation/roads'
import type { Building } from '../../src/simulation/world'
import { firstDifference, freeRoad, LONG_RUN, place, run, stateOf, wire } from './twin'

// V0.10 H04: B07 auf dem fertigen Generator 'world' (512 × 512, Startwert 7). Zwei Betriebe auf endlichen Lagerstätten
// mit Fahrweg über Hänge und Fundamente; ein Lauf lädt den Stand mit beladenem LKW neu und bleibt deckungsgleich.
const spec = createWorldSpec({ width: 512, depth: 512, seed: 7, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })

// Die laufende Nummer einer Reservierung (F02) wird beim Laden neu vergeben; Lagerstätte und Menge bleiben.
const state = (w: SessionWorld) => {
  const s = structuredClone(stateOf(w)) as { buildings: Record<string, Building> }
  for (const b of Object.values(s.buildings)) if (b.job?.deposit) b.job.deposit.id = 0
  return s
}

function pair() {
  const w = new SessionWorld(true, 'industrial', spec)
  w.guide.enabled = false
  w.researched = [...implemented]
  w.work.stage = 3
  w.flags.gathered = w.flags.crafted = true
  const fits = (kind: Parameters<typeof place>[1], x: number, z: number, rotation = 0) =>
    ['ok', 'cost'].includes(w.check({ kind, x, z, rotation, left: false }, { x, z, range: 1, px: -1000, pz: -1000 }))
  // Miner nach Süden in ein Depot, Mast und Generator westlich davon.
  const site = (item: string, near: { x: number; z: number }, min: number) => {
    const found = deposits(spec)
      .filter((d) => d.item === item)
      .map((d) => ({ d, far: Math.hypot(d.x - near.x, d.z - near.z) }))
      .filter((e) => e.far >= min)
      .sort((a, b) => a.far - b.far)
    for (const { d } of found)
      for (const f of d.fields)
        if (fits('miner', f.x, f.z, 2) && fits('freight_depot', f.x, f.z - 2, 2) && fits('power_pole', f.x - 1, f.z - 1) && fits('generator', f.x - 2, f.z - 1))
          return { x: f.x, z: f.z, id: d.id }
    throw Error('Kein Standort für ' + item)
  }
  const build = (s: { x: number; z: number; id: number }) => {
    const miner = place(w, 'miner', s.x, s.z, 2),
      depot = place(w, 'freight_depot', s.x, s.z - 2, 2),
      pole = place(w, 'power_pole', s.x - 1, s.z - 1),
      power = place(w, 'generator', s.x - 2, s.z - 1)
    for (const b of [miner, power]) wire(w, pole, b)
    w.inventory.biomass = 50
    expect(w.refuel(power)).toBe('ok')
    return { depot, lot: s.id }
  }
  const a = site('iron_ore', { x: 256, z: 256 }, 0),
    home = build(a),
    away = build(site('copper_ore', a, 60)),
    road = freeRoad(w, anchor(home.depot as Building), anchor(away.depot as Building))
  for (const c of road) place(w, 'road', c.x, c.z)
  home.depot.input = { battery_cell: 100 }
  add(w.inventory, truck.cost)
  expect(addRoute(w, home.depot.id, away.depot.id, 'iron_ore', null)).toBe('ok')
  expect(addVehicle(w, w.routes[0].id)).toBe('ok')
  w.inventory = {}
  return { w, home, away, road: road.length }
}

it('H04: B07 auf dem Generator world — Neuladen mit beladener Fracht bleibt deckungsgleich', { timeout: 180000 }, () => {
  const reference = pair(),
    moving = pair()
  let reloaded = 0,
    unloaded = 0
  expect(reference.road).toBeGreaterThan(50)
  while (reference.w.tick < LONG_RUN) {
    run(reference.w, 300)
    run(moving.w, 300)
    expect(firstDifference(moving.w.tick, state(reference.w), state(moving.w))).toBeNull()
    if (!reloaded && (moving.w.orders[0]?.cargo?.iron_ore ?? 0) > 20) {
      const loaded = decode(encode(moving.w, spawnPose(spec))).world
      expect(firstDifference(moving.w.tick, state(moving.w), state(loaded)), 'nach dem Laden').toBeNull()
      moving.w = loaded
      reloaded = loaded.tick
    }
    if (!unloaded && (moving.w.buildings.get(moving.away.depot.id)!.input.iron_ore ?? 0) > 0) unloaded = moving.w.tick
  }
  expect(reloaded).toBeGreaterThan(0)
  expect(unloaded).toBeGreaterThan(reloaded)
  // Endliche Lagerstätten werden abgebaut und stimmen nach dem Neuladen überein.
  for (const lot of [reference.home.lot, reference.away.lot]) {
    expect(moving.w.stock.taken(lot)).toBeGreaterThan(0)
    expect(moving.w.stock.remaining(lot)).toBe(reference.w.stock.remaining(lot))
  }
})
