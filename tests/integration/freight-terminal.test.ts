import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import type { Bag, Kind, Tech } from '../../src/data/catalog'
import { techs } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { addRoute, dispatch, stepFreight } from '../../src/simulation/freight'
import { SessionWorld } from '../../src/simulation/objectives'
import type { Building } from '../../src/simulation/world'

function put(w: SessionWorld, kind: Kind, x: number, z: number, input: Bag = {}) {
  const b: Building = {
    id: w.nextId++, kind, x, z, rotation: 0, left: false, recipe: null, input, output: {}, job: null, slots: [], cursor: 0,
    item: null, reserve: 0, outlet: null,
  }
  w.index(b)
  return b
}

// 0.9.9-A (D-74): the terminal is Foundations only and needs the depot research.
it('Frachtterminal gibt es nur in den Foundations-Regeln, mit der Depotforschung', () => {
  const classic = new SessionWorld(false), foundations = new SessionWorld(true)
  for (const w of [classic, foundations]) w.researched = Object.keys(techs) as Tech[]
  expect(classic.canBuild('freight_terminal')).toBe(false)
  expect(foundations.canBuild('freight_terminal')).toBe(true)
  expect(new SessionWorld(true).canBuild('freight_terminal')).toBe(false)
})

// Three orders loading at once: the terminal moves three pieces per cycle, a freight depot one.
it.each([['freight_terminal', 3], ['freight_depot', 1]] as const)('%s lädt %i Stück je Zyklus', (kind, perCycle) => {
  const w = new SessionWorld(true)
  w.researched = Object.keys(techs) as Tech[]
  const src = put(w, kind, 20, 20, { iron_plate: 300 }), dst = put(w, 'freight_depot', 30, 20)
  for (let i = 0; i < 3; i++) expect(dispatch(w, src.id, dst.id, { iron_plate: 10 }, 50)).toBe('ok')
  w.tick = 0
  stepFreight(w)
  expect(w.orders.reduce((n, o) => n + (o.cargo.iron_plate ?? 0), 0)).toBe(perCycle)
})

it('verbindet Terminal und Frachtdepot per Strecke und lädt das Terminal aus dem Spielstand', () => {
  const w = new SessionWorld(true)
  w.researched = Object.keys(techs) as Tech[]
  const terminal = put(w, 'freight_terminal', 20, 20), depot = put(w, 'freight_depot', 30, 20), station = put(w, 'rail_station', 40, 20)
  expect(addRoute(w, terminal.id, depot.id, null, null)).toBe('ok')
  expect(addRoute(w, depot.id, terminal.id, null, null)).toBe('ok')
  expect(addRoute(w, terminal.id, station.id, null, null)).toBe('route')
  const loaded = decode(encode(w, spawn)).world
  expect(loaded.buildings.get(terminal.id)?.kind).toBe('freight_terminal')
  expect(loaded.routes.length).toBe(2)
})
