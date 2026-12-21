import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Scene } from '@babylonjs/core/scene'
import { readFileSync, writeFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { decode, encode } from '../../src/persistence/schema'
import { GroundSections } from '../../src/rendering/ground-sections'
import { routeQuota } from '../../src/simulation/freight'
import { CAMERA, firstDifference, LONG_RUN, run, stateOf, twin } from './twin'

// V0.10 B07: Dauerlauf mit Speichern während der Fahrt. Verbindet B00 (Referenzwelt), B01 (Vergleichszustand) und
// die Abschnittswechsel aus B06 (Bodenabschnitte je Standort). Beide Läufe werden nur über Simulationsticks
// gesteuert; der Vergleichsstand wechselt mehrfach den Standort und wird bei tatsächlich beladener Fracht aus einem
// echten Spielstand (Schema 26) neu geladen. Verglichen wird vor und nach jedem Übergang, vor und nach dem Laden,
// bei der Entladung und nach 18.000 Ticks.

it('B07: Dauerlauf mit Standortwechseln und Neuladen während beladener Fracht bleibt deckungsgleich', { timeout: 180000 }, () => {
  const reference = twin(),
    moving = twin(),
    scene = new Scene(new NullEngine()),
    grass = new StandardMaterial('Wiese', scene),
    ground = new GroundSections(scene, grass)
  // Kamera am Werk (44 m, 44 m) und im Norden (2004 m, 2000 m), Sichtweite 160 m.
  const atHome = { position: { x: 44, z: 44 }, maxZ: 160 },
    atNorth = { position: { x: 2004, z: 2000 }, maxZ: 160 }
  let reloadedTick = 0,
    unloadTick = 0,
    atHomeBuilt = 0,
    atNorthBuilt = 0
  const transition = (ticks: number) => {
    run(reference.w, ticks)
    run(moving.w, ticks)
  }
  for (let guard = 0; reference.w.tick < LONG_RUN && guard < 100; guard++) {
    transition(Math.min(300, LONG_RUN - reference.w.tick))
    const refState = stateOf(reference.w)
    // Standort mehrfach wechseln: die Bodenabschnitte des Vergleichs entstehen neu, die Simulation bleibt unberührt.
    ground.update(moving.w.spec, atNorth)
    atNorthBuilt = ground.created
    expect(firstDifference(moving.w.tick, refState, stateOf(moving.w)), 'Standort Norden ' + moving.w.tick).toBeNull()
    ground.update(moving.w.spec, atHome)
    atHomeBuilt = ground.created
    expect(firstDifference(moving.w.tick, refState, stateOf(moving.w)), 'Standort Werk ' + moving.w.tick).toBeNull()
    expect(stateOf(moving.w).sections ?? null).toBeNull() // Zustand enthält keine Darstellung
    // Neuladen bei tatsächlich beladener Fracht (100 Platten im LKW) aus einem echten Spielstand.
    const order = moving.w.orders[0]
    if (!reloadedTick && order && (order.cargo?.iron_plate ?? 0) === 100) {
      const save = encode(moving.w, CAMERA),
        loaded = decode(save).world
      expect(firstDifference(moving.w.tick, stateOf(moving.w), stateOf(loaded)), 'vor dem Laden').toBeNull()
      moving.w = loaded
      reloadedTick = moving.w.tick
      expect(firstDifference(moving.w.tick, refState, stateOf(moving.w)), 'nach dem Laden').toBeNull()
      expect(moving.w.orders[0].cargo?.iron_plate).toBe(100)
    }
    // Bei der Entladung: kein offener Auftrag mehr, die 100 Platten liegen im Nord-Depot.
    const delivered = moving.w.buildings.get(reference.north.depot.id)?.input.iron_plate ?? 0
    if (!unloadTick && reference.w.orders.length === 0 && delivered > 0) {
      unloadTick = moving.w.tick
      expect(firstDifference(moving.w.tick, refState, stateOf(moving.w)), 'bei der Entladung').toBeNull()
    }
  }
  expect(reference.w.tick).toBe(LONG_RUN)
  expect(moving.w.tick).toBe(LONG_RUN)
  expect(reloadedTick).toBeGreaterThan(0)
  expect(unloadTick).toBeGreaterThan(reloadedTick)
  expect(atHomeBuilt).toBeGreaterThanOrEqual(4)
  expect(atNorthBuilt).toBeGreaterThanOrEqual(4)
  // Endvergleich nach 18.000 Ticks und die Positivnachweise aus B00 erneut.
  expect(firstDifference(LONG_RUN, stateOf(reference.w), stateOf(moving.w))).toBeNull()
  for (const world of [reference.w, moving.w]) {
    expect(world.produced.iron_plate ?? 0).toBeGreaterThan(0)
    expect(world.produced.copper_ingot ?? 0).toBeGreaterThan(0)
    expect(world.linkFlow.get(reference.link.home)).toBe(140)
    expect(routeQuota(world, world.routes[0]).delivered).toBeGreaterThanOrEqual(1)
    expect(world.buildings.get(reference.north.depot.id)?.input.iron_plate ?? 0).toBe(100)
  }
  scene.dispose()
})

// V0.10 B07 (Browserbeleg): die Referenzwelt nach 600 Ticks als Spielstand für tests/e2e/sections.spec.ts.
// Erzeugt nur mit IRON_FRONTIER_TWIN_FIXTURE=1 und nur, wenn die Datei fehlt.
const fixture = 'tests/fixtures/saves/v26-b07-twin.json'
const fixtureWorld = () => {
  const t = twin()
  run(t.w, 600)
  return encode(t.w, CAMERA)
}
it.skipIf(!process.env.IRON_FRONTIER_TWIN_FIXTURE)('erzeugt den Spielstand der Referenzwelt', { timeout: 60000 }, () => {
  writeFileSync(fixture, fixtureWorld() + '\n', { flag: 'wx' })
})

it('B07: der Spielstand der Referenzwelt entspricht twin() nach 600 Ticks', { timeout: 60000 }, () => {
  const raw = readFileSync(fixture, 'utf8')
  expect(JSON.parse(raw)).toEqual(JSON.parse(fixtureWorld()))
  expect(decode(raw).world.spec.width).toBe(512)
})
