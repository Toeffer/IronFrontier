import { expect, it } from 'vitest'
import { writeFileSync } from 'node:fs'
import { spawn } from '../../src/core/terrain'
import type { Bag, Kind, Tech } from '../../src/data/catalog'
import { techs } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { abortOrder, addRoute, addVehicle, heldBlocks, orderState, redSignals, stepFreight, vehicleCost } from '../../src/simulation/freight'
import { SessionWorld } from '../../src/simulation/objectives'
import { anchor } from '../../src/simulation/roads'
import type { Building } from '../../src/simulation/world'

// 0.9.9-B (D-74): stations 0 and 2 feed one line to station 1, 30 track cells east of station 0; signals lists the x of
// the block signals on the line.
function line(signals: number[], routes: [number, number][]) {
  const w = new SessionWorld(true)
  w.researched = Object.keys(techs) as Tech[]
  w.guide.enabled = false
  function put(kind: Kind, x: number, z: number, input: Bag = {}) {
    const b: Building = {
      id: w.nextId++, kind, x, z, rotation: 0, left: false, recipe: null, input, output: {}, job: null, slots: [], cursor: 0,
      ...(kind === 'rail_station' ? { item: null, reserve: 0, outlet: null } : {}),
    }
    w.index(b)
    return b
  }
  const stations = [put('rail_station', 20, 40, { iron_plate: 1200, battery_cell: 100 }), put('rail_station', 50, 40, { copper_wire: 1200, battery_cell: 100 }),
    put('rail_station', 26, 40, { iron_plate: 1200, battery_cell: 100 })]
  const start = anchor(stations[0]), end = anchor(stations[1])
  for (let x = start.x; x <= end.x; x++) put(signals.includes(x) ? 'rail_signal' : 'rail_track', x, start.z)
  for (const [a, b] of routes) {
    expect(addRoute(w, stations[a].id, stations[b].id, a === 1 ? 'copper_wire' : 'iron_plate', null)).toBe('ok')
    Object.assign(w.inventory, vehicleCost(1))
    expect(addVehicle(w, w.routes[w.routes.length - 1].id, 1)).toBe('ok')
  }
  return { w, stations }
}

function run(w: SessionWorld, ticks: number, check = () => {}) {
  for (let i = 0; i < ticks; i++) {
    w.tick++
    stepFreight(w)
    check()
  }
}

// No two trains hold one block at overlapping times.
function apart(w: SessionWorld) {
  const holds = heldBlocks(w)
  for (const a of holds)
    for (const b of holds)
      if (a.train !== b.train && a.block === b.block) expect(a.from < b.to && b.from < a.to, `Block ${a.block}`).toBe(false)
}

const running = (w: SessionWorld) => w.orders.filter((o) => o.status === 'transit').length

it('Blocksignal gibt es nur in den Foundations-Regeln', () => {
  const classic = new SessionWorld(false)
  classic.researched = Object.keys(techs) as Tech[]
  expect(classic.canBuild('rail_signal')).toBe(false)
  const { w } = line([], [])
  expect(w.canBuild('rail_signal')).toBe(true)
})

it('ohne Signal fÃ¤hrt auf gemeinsamer Strecke nur ein Zug (D-50 bleibt)', () => {
  const { w } = line([], [[0, 1], [2, 1]])
  let most = 0
  run(w, 3500, () => { most = Math.max(most, running(w)) })
  expect(most).toBe(1)
})

it('mit Signalen fahren FolgezÃ¼ge im Abschnittsabstand hintereinander', () => {
  const { w, stations } = line([30, 35, 40, 45], [[0, 1], [2, 1]])
  let most = 0
  run(w, 3500, () => {
    most = Math.max(most, running(w))
    apart(w)
  })
  expect(most).toBe(2)
  expect(stations[1].input.iron_plate).toBeGreaterThanOrEqual(800)
})

it('Signale zeigen Halt, solange ein fahrender Zug ihren oder den Nachbarabschnitt belegt (D-80 C)', () => {
  const { w } = line([30, 35, 40, 45], [[0, 1]])
  expect(redSignals(w).size).toBe(0)
  let red = 0
  run(w, 2500, () => {
    const r = redSignals(w)
    if (r.size) red++
    // One train never holds the whole line: some signal stays green while it runs.
    expect(r.size).toBeLessThan(4)
  })
  expect(red).toBeGreaterThan(0)
})

it('Gegenverkehr auf einem Gleis mit Signalen: kein ZusammenstoÃŸ, beide liefern', () => {
  const { w, stations } = line([30, 38, 46], [[0, 1], [1, 0]])
  run(w, 3000, () => apart(w))
  expect(stations[1].input.iron_plate ?? 0).toBeGreaterThanOrEqual(400)
  expect(stations[0].input.copper_wire ?? 0).toBeGreaterThanOrEqual(400)
})

it('ein wartender Zug zeigt den Grund, Speichern und Laden bleibt deterministisch', () => {
  const a = line([38], [[0, 1], [1, 0]]).w
  let seen = ''
  for (let i = 0; i < 1500 && !seen; i++) {
    run(a, 1)
    const waiting = a.orders.find((o) => (o.status === 'loading' || o.status === 'unloading') && orderState(a, o).includes('freien Block'))
    if (waiting) seen = orderState(a, waiting)
  }
  expect(seen).toMatch(/Zug #\d+/)
  const b = decode(encode(a, spawn)).world
  run(a, 1500)
  run(b, 1500)
  expect(JSON.parse(encode(b, spawn))).toEqual(JSON.parse(encode(a, spawn)))
})

it('Abbruch wÃ¤hrend der Fahrt wird abgelehnt, wenn die RÃ¼ckfahrt einen belegten Abschnitt kreuzt', () => {
  const { w } = line([30, 35, 40, 45], [[0, 1], [2, 1]])
  let tried = false
  for (let i = 0; i < 3000 && !tried; i++) {
    run(w, 1)
    if (running(w) < 2) continue
    const first = w.orders.filter((o) => o.status === 'transit').sort((x, y) => x.departureTick! - y.departureTick!)[0]
    expect(abortOrder(w, first.id)).toBe('block')
    tried = true
  }
  expect(tried).toBe(true)
})

// Fixture for the browser run: the first tick with two trains on the line, one block behind the other.
it('Fixture: zwei Züge folgen einander auf der Signalstrecke', () => {
  const { w } = line([30, 35, 40, 45], [[0, 1], [2, 1]])
  for (let i = 0; i < 3000 && running(w) < 2; i++) run(w, 1)
  expect(running(w)).toBe(2)
  if (process.env.IRON_FRONTIER_SIGNAL_FIXTURE) writeFileSync(process.env.IRON_FRONTIER_SIGNAL_FIXTURE, encode(w, spawn))
  const copy = decode(encode(w, spawn)).world
  run(w, 300)
  run(copy, 300)
  expect(JSON.parse(encode(copy, spawn))).toEqual(JSON.parse(encode(w, spawn)))
})
