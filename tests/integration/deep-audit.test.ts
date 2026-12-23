import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import { depositAt, deposits } from '../../src/core/terrain-access'
import { WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { createWorldSpec } from '../../src/core/world-spec'
import { catalog, limits, type Bag, type Kind } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { StockBook } from '../../src/simulation/deposits'
import { addRoute, addVehicle, stepFreight, trainConflict, vehicleCost } from '../../src/simulation/freight'
import { statusHint } from '../../src/simulation/inspector'
import { SessionWorld } from '../../src/simulation/objectives'
import { anchor } from '../../src/simulation/roads'
import { settlementRoutes } from '../../src/simulation/settlement'
import { readingOf } from '../../src/simulation/signals'
import { accepts, outPorts, slotCount, type Building, type Placement } from '../../src/simulation/world'

// Findings of the game check on 23.12.2026 (D-96).
function session(profile: 'legacy' | 'industrial' = 'legacy', foundations = true) {
  const w = new SessionWorld(foundations, foundations ? profile : undefined)
  w.researched = [...implemented]
  w.guide.enabled = false
  return w
}
function put(w: SessionWorld, kind: Kind, x: number, z: number, rotation = 0, more: Partial<Building> = {}) {
  const b: Building = {
    id: w.nextId++, kind, x, z, rotation, left: false, recipe: null, input: {}, output: {}, job: null,
    slots: Array<null>(slotCount(kind)).fill(null), cursor: 0,
    ...(kind === 'rail_station' || kind === 'freight_depot' ? { item: null, reserve: 0, outlet: null } : {}),
    ...(kind === 'storage' ? { outlet: null } : {}),
    ...(kind === 'signal_sensor' ? { item: null, busy: 0, level: 0 } : {}),
    ...more,
  }
  w.index(b)
  return b
}

const loads = (w: SessionWorld) => { decode(encode(w, spawn)) }

// Two lines, 20 track cells each; the second runs 6 cells further down. Signals sit in the middle when asked for.
function twoLines(signals: boolean) {
  const w = session()
  const rows = [40, 46].map((z) => {
    const a = put(w, 'rail_station', 20, z, 0, { input: { iron_plate: 1200, battery_cell: 100 } as Bag }),
      b = put(w, 'rail_station', 40, z),
      start = anchor(a), end = anchor(b)
    for (let x = start.x; x <= end.x; x++) put(w, signals && x === 30 ? 'rail_signal' : 'rail_track', x, start.z)
    expect(addRoute(w, a.id, b.id, 'iron_plate', null)).toBe('ok')
    Object.assign(w.inventory, vehicleCost(1))
    expect(addVehicle(w, w.routes[w.routes.length - 1].id, 1)).toBe('ok')
    return start
  })
  for (let i = 0; i < 3000 && w.orders.filter((o) => o.status === 'transit').length < 2; i++) { w.tick++; stepFreight(w) }
  expect(w.orders.filter((o) => o.status === 'transit')).toHaveLength(2)
  w.inventory = Object.fromEntries(Object.entries(catalog.rail_track.cost).map(([k, n]) => [k, n! * 20]))
  // The link runs at x = 24 between the two rows; the cells in between are free of stations.
  const link: Placement[] = []
  for (let z = rows[0].z + 1; z < rows[1].z; z++) link.push({ kind: 'rail_track', x: 24, z, rotation: 0, left: false })
  return { w, link }
}

it('Gleise verbinden keine Abschnitte fahrender Züge; danach geht es, und jeder Stand lässt sich laden', () => {
  const { w, link } = twoLines(true)
  loads(w)
  const revision = w.revision, count = w.buildings.size
  const at = { px: link[0].x * 4 - 6, pz: link[0].z * 4 + 2 }
  expect(w.placeLine(link, at).result).toBe('traffic')
  // The trial leaves no trace.
  expect([w.revision, w.buildings.size, w.at(link[0].x, link[0].z)]).toEqual([revision, count, undefined])
  loads(w)
  let result = 'traffic'
  for (let i = 0; i < 3000 && result === 'traffic'; i++) { w.tick++; stepFreight(w); result = w.placeLine(link, at).result }
  expect(result).toBe('ok')
  loads(w)
  for (let i = 0; i < 500; i++) { w.tick++; stepFreight(w); expect(trainConflict(w)).toBeNull() }
})

it('ohne Signale dürfen zwei getrennte Linien verbunden werden, während Züge fahren', () => {
  const { w, link } = twoLines(false)
  expect(w.placeLine(link, { px: link[0].x * 4 - 6, pz: link[0].z * 4 + 2 }).result).toBe('ok')
  loads(w)
})

it('das letzte Signal bleibt stehen, solange zwei Züge auf derselben Strecke fahren', () => {
  const w = session()
  const a = put(w, 'rail_station', 20, 40, 0, { input: { iron_plate: 1200, battery_cell: 100 } as Bag }),
    b = put(w, 'rail_station', 50, 40),
    c = put(w, 'rail_station', 26, 40, 0, { input: { iron_plate: 1200, battery_cell: 100 } as Bag }),
    start = anchor(a), end = anchor(b)
  for (let x = start.x; x <= end.x; x++) put(w, x === 34 || x === 42 ? 'rail_signal' : 'rail_track', x, start.z)
  for (const from of [a, c]) {
    expect(addRoute(w, from.id, b.id, 'iron_plate', null)).toBe('ok')
    Object.assign(w.inventory, vehicleCost(1))
    expect(addVehicle(w, w.routes[w.routes.length - 1].id, 1)).toBe('ok')
  }
  const side = put(w, 'rail_track', start.x, start.z + 1), signal = put(w, 'rail_signal', start.x, start.z + 2)
  // Turn the signals of the line into plain track, so that only the side signal keeps the network signalled.
  for (const x of [34, 42]) w.at(x, start.z)!.kind = 'rail_track'
  w.revision++
  for (let i = 0; i < 4000 && w.vehicles.filter((v) => v.order !== null).length < 2; i++) { w.tick++; stepFreight(w) }
  expect(w.vehicles.filter((v) => v.order !== null)).toHaveLength(2)
  w.inventory = {}
  expect(w.demolish(signal.id, 0)).toBe('traffic')
  // Cutting the side track off leaves the line without signals as well.
  expect(w.demolish(side.id, 0)).toBe('traffic')
  loads(w)
})

it('eine Baugruppe überschreitet die Höchstzahl der Regler nicht', () => {
  const w = session()
  let n = 0
  for (let z = 50; n < limits.controllers - 2; z++) for (let x = 5; x < 20 && n < limits.controllers - 2; x++, n++)
    put(w, 'signal_controller', x, z)
  Object.assign(w.inventory, { controller: 100, iron_plate: 100, copper_wire: 100, circuit_board: 100, pcb: 100, steel_plate: 100, plastic: 100, processor: 100, cable: 100 })
  const group = (count: number): Placement[] => Array.from({ length: count }, (_, i) => ({ kind: 'signal_controller', x: 24 + i, z: 40, rotation: 0, left: false }))
  const player = { px: 24 * 4 - 6, pz: 40 * 4 + 2 }
  expect(w.checkGroup(group(3), { x: 24, z: 40 }, player)).toEqual(['ok', 'ok', 'controllers'])
  expect(w.placeGroup(group(3), { x: 24, z: 40 }, player).result).toBe('controllers')
  expect(w.checkGroup(group(2), { x: 24, z: 40 }, player)).toEqual(['ok', 'ok'])
})

it('Forschung ruht, solange die Station vom Netz genommen ist', () => {
  const w = new SessionWorld()
  w.guide.enabled = false
  put(w, 'generator', 30, 40)
  const lab = put(w, 'research_lab', 32, 40)
  put(w, 'smelter', 34, 40)
  w.research = { tech: 'logistics_1', remaining: 100 }
  w.step()
  expect(w.research.remaining).toBe(99)
  lab.off = true
  w.revision++
  for (let i = 0; i < 20; i++) w.step()
  expect(w.research.remaining).toBe(99)
})

it.each([['belt', 'belt_mk2'], ['belt_mk2', 'belt'], ['belt_mk2', 'belt_mk2'], ['belt', 'belt']] as [Kind, Kind][])(
  'Sammeltransport zählt Eingang %s und Ausgang %s', (input, output) => {
    const w = session('legacy', false)
    w.delivered = { iron_plate: 60, copper_wire: 60, iron_rod: 30 }
    w.completedFollowUps = ['second-iron-line']
    expect(w.acceptFollowUp()).toBe(true)
    expect(w.followUp!.id).toBe('collecting-line')
    put(w, 'merger', 30, 40)
    put(w, output, 30, 41)
    put(w, 'storage', 30, 42)
    put(w, input, 29, 40, 1)
    put(w, 'storage', 28, 40, 1, { input: { iron_ore: 50 }, outlet: 'iron_ore' })
    put(w, input, 31, 40, 3)
    put(w, 'storage', 32, 40, 3, { input: { iron_ore: 50 }, outlet: 'iron_ore' })
    for (let i = 0; i < 100; i++) w.step()
    expect(w.followUp).toMatchObject({ qualified: true })
  })

it('Messstelle liest den Kleinminer und nennt im Industrieprofil kW', () => {
  const w = session('industrial')
  put(w, 'fuel_miner', 24, 31, 0, { input: { biomass: 20 } })
  const load = put(w, 'signal_sensor', 23, 31, 1)
  for (let i = 0; i < 100; i++) w.step()
  expect(readingOf(w, load)).toMatchObject({ measure: 'load', unit: '%' })
  expect(readingOf(w, load).value).toBeGreaterThan(90)
  const pole = put(w, 'power_pole', 30, 40), gen = put(w, 'coal_generator', 32, 40, 0, { input: { coal: 20 }, burn: 0 })
  w.lines.push([pole.id, gen.id])
  w.revision++
  const reserve = put(w, 'signal_sensor', 29, 40, 1)
  expect(readingOf(w, reserve)).toMatchObject({ measure: 'reserve', unit: 'kW', value: 1000 })
  const c = put(w, 'signal_controller', 40, 40, 0, { on: true, rule: { sensor: null, low: 50, high: 100, inverse: false, priority: 5, mode: 'auto', route: 0 } })
  expect(w.setRule(c, { sensor: reserve.id, low: 15_000, high: 20_000 })).toBe('ok')
})

it('Siedlung erkennt einen Lieferweg über zwei Lifte', () => {
  const w = session()
  const hub = put(w, 'supply_hub', 80, 40, 1)
  const s = { ...w.settlements[0], hub: hub.id }
  // The hub takes belts at its back; rotation 1 means they arrive from the west.
  const z = [40, 41, 42].find((c) => accepts(hub, 80, c, 3))!
  const depot = put(w, 'freight_depot', 73, z, 1, { outlet: 'food' })
  const out = outPorts(depot)[0]
  put(w, 'lift', out.x + 1, out.z, 1)
  put(w, 'belt', out.x + 2, out.z, 1, { storey: 1 })
  put(w, 'lift', out.x + 3, out.z, 1, { left: true })
  expect(out.z, 'Depotausgang liegt in der Hubzeile').toBe(z)
  for (let x = out.x + 4; x < 80; x++) put(w, 'belt', x, z, 1)
  const source = put(w, 'freight_depot', 60, 60)
  w.routes.push({ id: 1, source: source.id, destination: depot.id, item: 'food', wait: null, every: null, priority: 5, target: null, locked: false } as never)
  expect(settlementRoutes(w, s as never, 'food')).toHaveLength(1)
})

it('Lagerstätte: Einzelstücke holen genauso viel wie Fünferaufträge und genau die Anzeige', () => {
  const spec = createWorldSpec({ width: 128, depth: 96, seed: 33, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
  const rich = deposits(spec).filter((d) => d.conc === 80 || d.conc === 70)
  expect(rich.length).toBeGreaterThan(0)
  for (const d of [rich.find((x) => x.conc === 80), rich.find((x) => x.conc === 70)])
    for (const want of d ? [1, 5] : []) {
      const book = new StockBook(spec), shown = book.yieldable(d!.id)!
      let got = 0
      for (;;) {
        const r = book.reserve(d!.fields[0].x, d!.fields[0].z, d!.item, want, 'b:' + (got % 3), want)
        if (!r.ok) break
        const done = book.commit(r.res)
        if (done.ok) got += done.yield
        expect(book.yieldable(d!.id)).toBe(shown - got)
      }
      expect([want, got]).toEqual([want, shown])
      expect(shown).toBe(Math.floor((d!.limit * d!.conc) / 100))
      expect(book.remaining(d!.id)).toBeGreaterThanOrEqual(d!.stock - d!.limit)
    }
})

it('laufende Förderaufträge behalten beim Laden ihre Einheiten, auch nach einem Abbruch dazwischen', () => {
  const spec = createWorldSpec({ width: 128, depth: 96, seed: 33, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
  const d = deposits(spec).find((x) => x.conc === 80)!
  const book = new StockBook(spec), at = (n: number, owner: string) => {
    const r = book.reserve(d.fields[0].x, d.fields[0].z, d.item, n, owner, n)
    if (!r.ok) throw Error(r.reason)
    return r.res
  }
  const first = at(1, 'building:1'), rest = [at(1, 'building:2'), at(1, 'building:3'), at(5, 'building:4')]
  expect([first, ...rest].map((r) => r.units)).toEqual([2, 1, 1, 6])
  book.release(first)
  const loaded = new StockBook(spec)
  // Buildings are read in id order, not in booking order.
  expect([...rest].reverse().map((r) => loaded.rebook(r)?.units)).toEqual([6, 1, 1])
  expect(loaded.yieldable(d.id)).toBe(book.yieldable(d.id))
  expect(loaded.rebook({ ...first, units: d.limit })).toBeNull()
  expect(depositAt(spec, d.fields[0].x, d.fields[0].z)!.id).toBe(d.id)
})

it('Kabel und Brennstoff kommen auch aus Lagern in der Nähe', () => {
  const w = session('industrial')
  const store = put(w, 'storage', 30, 42, 0, { input: { copper_wire: 20, coal: 7 } }),
    pole = put(w, 'power_pole', 30, 40), gen = put(w, 'coal_generator', 32, 40, 0, { burn: 0 })
  w.inventory = { copper_wire: 1, coal: 2 }
  const need = w.wireCost(pole.id, gen.id)
  expect(w.connect(pole.id, gen.id, 0)).toBe('ok')
  expect((w.inventory.copper_wire ?? 0) + (store.input.copper_wire ?? 0)).toBe(21 - need)
  expect(w.inventory.copper_wire ?? 0).toBe(Math.max(0, 1 - need))
  expect(w.refuel(gen)).toBe('ok')
  expect([gen.input.coal, w.inventory.coal ?? 0, store.input.coal ?? 0]).toEqual([9, 0, 0])
  expect(w.refuel(gen)).toBe('fuel')
})

it('Hinweise nennen die Abhilfe bei fehlender Kühlung', () => {
  for (const s of ['Kühlung fehlt', 'Abgeschaltet – Kühlung fehlte']) expect(statusHint(s)).toContain('Kühl')
  expect(statusHint('Lagerstätte erschöpft')).not.toContain('Handbohrer')
})

it('Einführung erkennt Barren, die ein Band Mk2 in die Schmelze bringt', () => {
  const w = session('legacy', false)
  put(w, 'generator', 33, 40)
  put(w, 'belt_mk2', 30, 39)
  put(w, 'storage', 30, 38, 0, { input: { iron_ore: 20 }, outlet: 'iron_ore' })
  put(w, 'smelter', 30, 40, 0, { recipe: 'smelt_iron' })
  w.flags.beltIngot = false
  for (let i = 0; i < 200; i++) w.step()
  expect(w.flags.beltIngot).toBe(true)
})

