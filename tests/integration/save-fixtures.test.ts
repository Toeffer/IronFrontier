import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { decode, encode } from '../../src/persistence/schema'
import { deposits } from '../../src/core/terrain'
import { add, total, type Bag } from '../../src/data/catalog'
import { isDepot } from '../../src/data/vehicles'
import { vehicleState } from '../../src/simulation/freight'
import { roadPath } from '../../src/simulation/roads'

const dir = join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves')
const fixtures = {
  v1: 'v1-m7-running-factory.json',
  v2: 'v2-020-follow-up.json',
  v14: 'v14-130-nuclear.json',
}
const golden = JSON.parse(
  readFileSync(join(dir, 'golden-10000-ticks.json'), 'utf8'),
) as Record<string, unknown>

type Raw = {
  schemaVersion: number
  tick: number
  buildings: { kind: string; slots: (string | null)[]; job: unknown; input: Record<string, number> }[]
  inventory: Record<string, number>
  delivered: Record<string, number>
  completedFollowUps?: string[]
  followUp?: { id: string; delivered: Record<string, number>; qualified: boolean } | null
}

function load(name: string) {
  return readFileSync(join(dir, name), 'utf8')
}

function summary(buildings: Raw['buildings']) {
  const kinds: Record<string, number> = {}
  for (const b of buildings) kinds[b.kind] = (kinds[b.kind] ?? 0) + 1
  return {
    kinds,
    beltItems: buildings
      .filter((b) => b.kind === 'belt' || b.kind === 'curve')
      .reduce((n, b) => n + b.slots.filter((s) => s !== null).length, 0),
    storageItems: buildings
      .filter((b) => b.kind === 'storage')
      .reduce((n, b) => n + Object.values(b.input).reduce((a, c) => a + c, 0), 0),
    jobs: buildings.filter((b) => b.job !== null).length,
  }
}

describe.each(Object.entries(fixtures))('Spielstand-Fixture %s', (key, name) => {
  const text = load(name)
  const raw = JSON.parse(text) as Raw

  it('wird geladen und stellt den Zustand wieder her', () => {
    const { world, pose } = decode(text)
    const restored = summary(world.sorted() as unknown as Raw['buildings'])
    const expected = summary(raw.buildings)
    expect(restored).toEqual(expected)
    expect(expected.jobs).toBeGreaterThan(0)
    expect(expected.beltItems).toBeGreaterThan(0)
    expect(expected.storageItems).toBeGreaterThan(0)
    expect(world.tick).toBe(raw.tick)
    expect(world.inventory).toEqual(raw.inventory)
    expect(world.delivered).toEqual(raw.delivered)
    expect(pose.x).toBe(126)
    if (key === 'v2') {
      expect(world.won).toBe(true)
      expect(world.completedFollowUps).toEqual(raw.completedFollowUps)
      expect(world.followUp?.id).toBe(raw.followUp?.id)
      expect(world.followUp?.delivered).toEqual(raw.followUp?.delivered)
      expect(world.followUp?.qualified).toBe(raw.followUp?.qualified)
      expect(world.followUp?.delivered.iron_plate).toBeGreaterThan(0)
    } else if (key === 'v1') {
      expect(world.won).toBe(false)
      expect(world.followUp).toBeNull()
    }
  })

  // Two 10,000-tick runs; the v14 nuclear save (280 buildings) needs more than the 5 s default.
  it('ist deterministisch über 10.000 Ticks', { timeout: 20000 }, () => {
    const run = () => {
      const { world, pose } = decode(text)
      for (let i = 0; i < 10000; i++) world.step()
      return encode(world, pose)
    }
    expect(run()).toBe(run())
  })

  // The V0.2 golden has no research; the V0.7 nuclear save has some, so the golden comparison skips it.
  it.skipIf(key === 'v14')('entspricht nach 10.000 Ticks dem V0.2-Goldstand (ohne Versionsschlüssel)', () => {
    const { world, pose } = decode(text)
    for (let i = 0; i < 10000; i++) world.step()
    const state = JSON.parse(encode(world, pose))
    delete state.schemaVersion
    delete state.contentVersion
    delete state.terrainVersion
    // V0.3 research, phase, outlet and line fields are new state; the V0.2 golden predates them.
    // Assert their migration defaults first, then strip them.
    expect(state.researched).toEqual([])
    expect(state.research).toBeNull()
    expect(state.phases).toEqual({ completed: [], delivered: {}, motorTest: { start: null, count: 0, streak: 0 } })
    for (const b of state.buildings) if (b.kind === 'storage') expect(b.outlet).toBeNull()
    expect(state.lines).toEqual([])
    // Local networks record their served key since schema 16; the V0.2 golden predates it.
    // Each entry is a radius generator's network at priority 5 whose newest served consumer is listed; nothing in it is shed.
    expect(state.grid.length).toBeGreaterThan(0)
    for (const [id, priority, last] of state.grid) {
      const grid = world.grid(world.buildings.get(id)!)!
      expect(world.buildings.get(id)!.kind).toBe('generator')
      expect(priority).toBe(5)
      expect(last).toBe(Math.max(...grid.consumers.filter((m) => !world.blocked(m)).map((m) => m.id)))
      expect(grid.shed).toBe(0)
    }
    delete state.grid
    // Spills are new in schema 7 and empty here; the V0.2 golden predates them.
    expect(state.spills).toEqual([])
    expect(state.chemistry).toEqual({ polymers: {}, fuelMl: 0 })
    // Content 9 adds the electronics order; the V0.2 golden predates it.
    expect(state.electronics).toEqual({ delivered: {} })
    expect(state.energy).toEqual({ delivered: {} })
    delete state.energy
    delete state.spills
    delete state.chemistry
    delete state.electronics
    delete state.lines
    // Freight orders are new in schema 9, trucks in schema 10; the V0.2 golden predates them and has none.
    expect(state.freight).toEqual({ nextOrderId: 1, orders: [], nextRouteId: 1, routes: [], nextVehicleId: 1, vehicles: [] })
    delete state.freight
    delete state.researched
    delete state.research
    delete state.phases
    for (const b of state.buildings) if (b.kind === 'storage') delete b.outlet
    expect(state).toEqual(golden[name])
  })
})

it('V0.1-Spielstand wird auf Schema 4 gehoben und behält seinen Zustand', () => {
  const { world, pose } = decode(load(fixtures.v1))
  const migrated = encode(world, pose)
  expect(JSON.parse(migrated).schemaVersion).toBe(21)
  // Beim ersten Laden ohne guide-Objekt ändert sich nur die Schlüsselreihenfolge, daher Objektvergleich.
  const again = decode(migrated)
  expect(JSON.parse(encode(again.world, again.pose))).toEqual(JSON.parse(migrated))
})

it('liest Schema 7 vor dem Chemieauftrag und bewahrt die neue Teillieferung', () => {
  const raw = load('v7-060-chemistry-delivery.json')
  const { world, pose } = decode(raw)
  expect(world.chemistry).toEqual({ polymers: { plastic: 40 }, fuelMl: 15_500 })
  expect(world.availableFuel()).toBeGreaterThan(84_500)
  expect(JSON.parse(encode(world, pose))).toEqual({ ...JSON.parse(raw), schemaVersion: 21, contentVersion: 20, terrainVersion: 6, energy: { delivered: {} }, electronics: { delivered: {} }, freight: { nextOrderId: 1, orders: [], nextRouteId: 1, routes: [], nextVehicleId: 1, vehicles: [] } })

  const beforeDelivery = JSON.parse(raw)
  beforeDelivery.contentVersion = 6
  delete beforeDelivery.chemistry
  beforeDelivery.buildings = beforeDelivery.buildings.map((b: { kind: string }) =>
    b.kind === 'fuel_storage' ? { ...b, kind: 'tank' } :
    b.kind === 'polymer_depot' ? { ...b, kind: 'storage', outlet: null } : b)
  const migrated = decode(JSON.stringify(beforeDelivery)).world
  expect(migrated.chemistry).toEqual({ polymers: {}, fuelMl: 0 })
  expect(migrated.buildings.size).toBe(world.buildings.size)
  expect(migrated.availableFuel()).toBe(0)
  expect(migrated.available('plastic')).toBe(world.available('plastic', 'polymer_depot'))
})

it('weist ungültige Frachten, Tankinhalte und Lieferzähler ab', () => {
  const raw = load('v7-060-chemistry-delivery.json')
  for (const tweak of [
    (o: ReturnType<typeof JSON.parse>) => { o.chemistry.fuelMl = 100_001 },
    (o: ReturnType<typeof JSON.parse>) => { o.chemistry.polymers.salt = 1 },
    (o: ReturnType<typeof JSON.parse>) => { o.chemistry.polymers.rubber = 51 },
    (o: ReturnType<typeof JSON.parse>) => { o.buildings.find((b: { kind: string }) => b.kind === 'fuel_storage').fluid = { water: 100 } },
    (o: ReturnType<typeof JSON.parse>) => { o.buildings.find((b: { kind: string }) => b.kind === 'polymer_depot').input = { salt: 100 } },
  ]) {
    const invalid = JSON.parse(raw)
    tweak(invalid)
    expect(() => decode(JSON.stringify(invalid))).toThrow()
  }
})

it('V0.3-Spielstand Schema 4 wird auf Schema 5 gehoben und behält seinen Zustand', () => {
  const text = load('v4-030-phase-a.json')
  const before = JSON.parse(text)
  const { world, pose } = decode(text)
  expect(world.lines).toEqual([])
  expect(world.buildings.size).toBe(before.buildings.length)
  expect(world.inventory).toEqual(before.inventory)
  expect(world.researched).toEqual(before.researched)
  expect(world.completedPhases).toEqual(before.phases.completed)
  const migrated = JSON.parse(encode(world, pose))
  expect(migrated.schemaVersion).toBe(21)
  expect(migrated.lines).toEqual([])
  const again = decode(JSON.stringify(migrated))
  expect(again.world.buildings.size).toBe(before.buildings.length)
  expect(again.world.lines).toEqual([])
})

it('V0.3-Spielstand Schema 5 (Phase B abgeschlossen, Phase C aktiv) wird auf Schema 6 gehoben', () => {
  const text = load('v5-040-phase-b.json')
  const before = JSON.parse(text)
  const { world, pose } = decode(text)
  expect(world.tick).toBe(before.tick)
  expect(world.buildings.size).toBe(before.buildings.length)
  expect(world.completedPhases).toEqual(['mechanization', 'industrialization'])
  expect(world.phase?.id).toBe('electromechanics')
  expect(world.motorTest).toEqual({ start: null, count: 0, streak: 0 })
  const migrated = JSON.parse(encode(world, pose))
  expect(migrated.schemaVersion).toBe(21)
  expect(migrated.phases.motorTest).toEqual({ start: null, count: 0, streak: 0 })
  const again = decode(JSON.stringify(migrated))
  expect(again.world.phase?.id).toBe('electromechanics')
})

it.each(Object.entries(fixtures))('Spielstand %s: decode → encode → decode → encode ist byteweise stabil', (_key, name) => {
  const first = decode(load(name))
  const once = encode(first.world, first.pose)
  const second = decode(once)
  const twice = encode(second.world, second.pose)
  expect(once).toBe(twice)
})

it('D-03: Gebäude auf neuen Vorkommen bleiben beim Laden erhalten', () => {
  const text = load(fixtures.v2)
  const base = decode(text).world
  const raw = JSON.parse(text) as { nextBuildingId: number; buildings: Record<string, unknown>[] }
  const template = raw.buildings.find((b) => b.kind === 'storage')!
  const cells = deposits
    .filter((d) => d.since === 2)
    .flatMap((d) => d.cells)
    .filter(([x, z]) => !base.at(x, z))
  expect(cells.length).toBeGreaterThan(0)
  for (const [x, z] of cells)
    raw.buildings.push({
      ...template,
      id: raw.nextBuildingId++,
      x,
      z,
      rotation: 0,
      left: false,
      recipe: null,
      input: {},
      output: {},
      job: null,
      slots: [],
      cursor: 0,
    })
  const { world, pose } = decode(JSON.stringify(raw))
  for (const [x, z] of cells) {
    expect(world.at(x, z)?.kind).toBe('storage')
    expect(world.gather(x, z, 0)).toBe('ore')
  }
  const saved = encode(world, pose)
  expect(JSON.parse(saved).terrainVersion).toBe(6)
  const again = decode(saved)
  expect(again.world.buildings.size).toBe(world.buildings.size)
  for (const [x, z] of cells) expect(again.world.at(x, z)?.kind).toBe('storage')
  const [x, z] = cells[0]
  const fresh = { kind: 'storage' as const, x, z, rotation: 0, left: false }
  expect(base.check(fresh, { x, z, range: 0, px: 0, pz: 0 })).toBe('ore')
})

it('V0.7-Energiestand (Schema 13, Gelände 5): Legierungen und Netzspeicher erforscht, Speicherbank mit Ladung', () => {
  const text = load('v13-120-energy-materials.json')
  const { world, pose } = decode(text)
  expect(JSON.parse(text)).toMatchObject({ schemaVersion: 13, contentVersion: 14, terrainVersion: 5 })
  expect(world.researched).toEqual(expect.arrayContaining(['advanced_alloys', 'grid_storage']))
  const banks = [...world.buildings.values()].filter((b) => b.kind === 'storage_bank')
  expect(banks.length).toBeGreaterThan(0)
  expect(banks.some((b) => (b.charge ?? 0) > 0)).toBe(true)
  expect(JSON.parse(encode(world, pose))).toMatchObject({ schemaVersion: 21, contentVersion: 20, terrainVersion: 6 })
})

it('V0.3-Spielstand Schema 6 (Phase C vor der letzten Lieferung) schließt mit der Lieferung alle Phasen ab', () => {
  const { world } = decode(load('v6-050-phase-c-delivery.json'))
  expect(world.deliverPhase('electric_motor', 30)).toBe(30)
  expect(world.completedPhases).toEqual(['mechanization', 'industrialization', 'electromechanics'])
  expect(world.phase).toBeUndefined()
  expect(world.guidance()).toBeNull()
})

it('liest den Elektronik-Abnahmestand (Schema 8, Inhalt 9) und bewahrt ihn über Ticks', () => {
  const text = load('v8-070-electronics-contract.json')
  const { world, pose } = decode(text)
  expect(JSON.parse(encode(world, pose))).toMatchObject({ schemaVersion: 21, contentVersion: 20 })
  expect(world.electronics.delivered).toEqual({ computer: 10 })
  expect(world.canDeliverElectronics).toBe(true)
  expect(world.electronicsComplete).toBe(false)
  expect([...world.buildings.values()].some((b) => b.kind === 'signal_sensor')).toBe(true)
  expect([...world.buildings.values()].some((b) => b.kind === 'signal_controller')).toBe(true)
  for (let i = 0; i < 600; i++) world.step()
  const again = decode(encode(world, pose))
  for (let i = 0; i < 100; i++) {
    world.step()
    again.world.step()
  }
  expect(JSON.parse(encode(again.world, again.pose))).toEqual(JSON.parse(encode(world, pose)))
})

it('lehnt Elektroniklieferungen über dem Ziel, fremde Waren und Lieferungen vor dem Chemieabschluss ab', () => {
  const base = JSON.parse(load('v8-070-electronics-contract.json'))
  for (const change of [
    { electronics: { delivered: { computer: 31 } } },
    { electronics: { delivered: { iron_plate: 1 } } },
    // Chemistry order still open while computers are already delivered (D-47).
    { chemistry: { polymers: { plastic: 40 }, fuelMl: 15_500 } },
  ])
    expect(() => decode(JSON.stringify({ ...base, ...change }))).toThrow('Elektroniklieferung')
})

it('ältere Spielstände laden mit leerem Elektronikauftrag', () => {
  for (const name of [
    'v1-m7-running-factory.json',
    'v2-020-follow-up.json',
    'v4-030-phase-a.json',
    'v5-040-phase-b.json',
    'v6-050-phase-c-delivery.json',
    'v7-060-chemistry-delivery.json',
  ])
    expect(decode(load(name)).world.electronics, name).toEqual({ delivered: {} })
})

it('V0.5-Spielstand (Schema 8) lädt mit leerer Frachtliste', () => {
  const { world } = decode(load('v8-070-electronics-contract.json'))
  expect(world.orders).toEqual([])
  expect(world.nextOrderId).toBe(1)
})

it('liest den Frachtstand (Schema 9) mit Laden, Fahrt und Rückfahrt und bewahrt ihn über Ticks', () => {
  const text = load('v9-080-freight-transit.json')
  const { world, pose } = decode(text)
  expect(world.orders.map((o) => o.status)).toEqual(['loading', 'returning', 'transit'])
  expect(JSON.parse(encode(world, pose))).toMatchObject({ schemaVersion: 21, contentVersion: 20 })
  const once = encode(world, pose)
  // Schema 10 adds empty route and truck lists with their id counters; everything else is kept.
  const saved = JSON.parse(text)
  expect(JSON.parse(once)).toEqual({
    ...saved,
    schemaVersion: 21,
    contentVersion: 20,
    terrainVersion: 6,
    energy: { delivered: {} },
    freight: { ...saved.freight, nextRouteId: 1, routes: [], nextVehicleId: 1, vehicles: [] },
  })
  expect(encode(decode(once).world, pose)).toBe(once)
  for (let i = 0; i < 2000; i++) world.step()
  expect(() => decode(encode(world, pose))).not.toThrow()
})

it('liest den Frachtstand vor Schema 10 ohne Strecken und LKW', () => {
  const { world } = decode(load('v9-080-freight-transit.json'))
  expect(world.routes).toEqual([])
  expect(world.vehicles).toEqual([])
  expect(world.nextRouteId).toBe(1)
  expect(world.nextVehicleId).toBe(1)
})

it('liest den LKW-Stand (Schema 10) mit Laden, Fahrt und Leerfahrt und bewahrt ihn über Ticks', () => {
  const text = load('v10-090-truck-route.json')
  const { world, pose } = decode(text)
  const status = (order: number | null) => world.orders.find((o) => o.id === order)?.status ?? null
  expect(world.vehicles.map((v) => (v.order === null ? (v.arrivalTick === null ? 'wartet' : 'leer') : status(v.order)))).toEqual(['leer', 'transit', 'loading'])
  expect(world.routes.map((r) => [r.source, r.destination])).toEqual([[259, 260], [260, 259]])
  expect(JSON.parse(encode(world, pose))).toMatchObject({ schemaVersion: 21, contentVersion: 20 })
  const once = encode(world, pose),
    migrated = JSON.parse(once)
  // D-50: schema 10 routes and trucks come back with every null and wagons 0; the rest is unchanged.
  expect(migrated.freight.routes.every((r: { every: unknown }) => r.every === null)).toBe(true)
  expect(migrated.freight.vehicles.every((v: { wagons: unknown }) => v.wagons === 0)).toBe(true)
  expect({ ...migrated, schemaVersion: 10, contentVersion: 11, freight: null, energy: undefined }).toEqual({ ...JSON.parse(text), freight: null, terrainVersion: 6, energy: undefined })
  expect(encode(decode(once).world, pose)).toBe(once)
  for (let i = 0; i < 2000; i++) world.step()
  expect(() => decode(encode(world, pose))).not.toThrow()
})

it('V0.6 Zugspielstand (v11): ein Zug lädt, einer wartet auf den Block, die Lkw-Strecken bleiben befahrbar', () => {
  const text = load('v11-100-rail-line.json')
  const { world, pose } = decode(text)
  const trains = world.vehicles.filter((v) => v.wagons > 0)
  expect(trains.map((v) => [v.id, v.wagons, v.order === null ? 'wartet' : 'aktiv'])).toEqual([
    [4, 2, 'aktiv'],
    [5, 1, 'wartet'],
  ])
  expect(vehicleState(world, trains[1])).toBe('Wartet auf freien Block (Zug #4)')
  for (const r of world.routes.slice(0, 2)) {
    const src = world.buildings.get(r.source)!,
      dst = world.buildings.get(r.destination)!
    expect(roadPath(world, src, dst)).not.toBeNull()
  }
  const once = encode(world, pose)
  expect(JSON.parse(once).schemaVersion).toBe(21)
  expect(JSON.parse(encode(decode(once).world, pose))).toEqual(JSON.parse(once))
})

it('V0.6 Stressstand (v12): 53 LKW, 6 Züge, Strecken mit Soll, 3000 Ticke mit Gütererhaltung und genug Fahrzeugen unterwegs', { timeout: 60000 }, () => {
  const { world, pose } = decode(load('v12-110-regional-supply.json'))
  expect(JSON.parse(encode(world, pose))).toMatchObject({ schemaVersion: 21, contentVersion: 20 })
  expect(world.vehicles.filter((v) => v.wagons === 0).length).toBeGreaterThanOrEqual(40)
  expect(world.vehicles.filter((v) => v.wagons > 0).length).toBeGreaterThanOrEqual(6)
  expect(world.routes.every((r) => r.target !== null)).toBe(true)
  // Goods on hand: depot stock and order cargo, batteries excluded (they are consumed).
  const goods = () => {
    const stock: Bag = {}
    for (const b of world.sorted()) if (isDepot(b.kind)) add(stock, b.input)
    for (const o of world.orders) add(stock, o.cargo)
    delete stock.battery_cell
    return total(stock)
  }
  // Vehicles in transit or on the empty way back, trains included.
  const moving = () =>
    world.vehicles.filter((v) => (v.order === null ? v.arrivalTick !== null : world.orders.find((o) => o.id === v.order)?.status === 'transit'))
      .length
  expect(moving()).toBeGreaterThanOrEqual(20)
  const before = goods()
  for (let i = 0; i < 3000; i++) world.step()
  expect(goods()).toBe(before)
  expect(moving()).toBeGreaterThanOrEqual(20)
  expect(() => decode(encode(world, pose))).not.toThrow()
})

// v16-150: two poles with areas and one line; pole 1's network (coal generator 3, eleven smelters 4-14) sheds the newest, 14.
it('liest den Mastflächen-Stand (Schema 16): das Flächennetz wirft den neuesten Verbraucher ab und läuft Tick für Tick gleich', { timeout: 20000 }, () => {
  const text = load('v16-150-pole-area.json')
  expect(JSON.parse(text).grid).toEqual([[1, 5, 13]])
  const { world, pose } = decode(text)
  expect(world.areaPole.get(4)).toBe(1)
  expect([...world.areaPole.values()]).toContain(2)
  expect(world.network.get(14)).toBe(1)
  expect(world.grid(world.buildings.get(1)!)).toMatchObject({ id: 1, load: 44, served: 40, shed: 4 })
  expect(world.status(world.buildings.get(14)!)).toBe('Abgeworfen (Priorität 5)')
  const copy = decode(text).world
  for (let i = 0; i < 600; i++) {
    world.step()
    copy.step()
    expect(JSON.parse(encode(copy, pose))).toEqual(JSON.parse(encode(world, pose)))
  }
})

// v16: a partly shed local network (id 1) and a partly shed wired network (id 13), each 44 MW on 40 MW.
it('liest den Ortsnetz-Stand (Schema 16): beide Netze werfen den neuesten Verbraucher ab und laufen Tick für Tick gleich', { timeout: 20000 }, () => {
  const text = load('v16-140-local-grid.json')
  expect(JSON.parse(text).grid).toEqual([
    [1, 5, 11],
    [13, 5, 24],
  ])
  const { world, pose } = decode(text)
  expect(world.grid(world.buildings.get(1)!)).toMatchObject({ id: 1, load: 44, served: 40, shed: 4 })
  expect(world.grid(world.buildings.get(14)!)).toMatchObject({ id: 13, load: 44, served: 40, shed: 4 })
  expect(world.status(world.buildings.get(12)!)).toBe('Abgeworfen (Priorität 5)')
  expect(world.status(world.buildings.get(25)!)).toBe('Abgeworfen (Priorität 5)')
  expect(world.status(world.buildings.get(1)!)).toBe('Überlast')
  const copy = decode(text).world
  for (let i = 0; i < 600; i++) {
    world.step()
    copy.step()
    expect(JSON.parse(encode(copy, pose))).toEqual(JSON.parse(encode(world, pose)))
  }
})

// v17 (D-59): the running chain, ten full minutes behind it; the hub holds food and potable water and houses 50.
it('liest die Versorgungskette (Schema 17) und läuft 600 Ticks gleich', { timeout: 20000 }, () => {
  const text = load('v17-170-settlement-chain.json')
  const raw = JSON.parse(text)
  const { world, pose } = decode(text)
  expect(world.settlements[0]).toMatchObject({ region: 'east', hub: raw.settlement.hub, population: 50 })
  expect(JSON.parse(encode(world, pose))).toEqual({ ...raw, settlement: undefined, settlements: [{ ...raw.settlement, region: 'east' }], schemaVersion: 21, contentVersion: 20, terrainVersion: 6 })
  const run = () => {
    const { world, pose } = decode(text)
    for (let i = 0; i < 600; i++) world.step()
    return encode(world, pose)
  }
  expect(run()).toBe(run())
})

// v17: a hub with stock, two housing modules and population 60, 300 ticks into a minute (D-58).
it('liest den Siedlungsstand (Schema 17) und läuft über eine Minute gleich', { timeout: 20000 }, () => {
  const text = load('v17-160-settlement.json')
  const raw = JSON.parse(text)
  const { world, pose } = decode(text)
  expect(world.settlements[0]).toMatchObject({ region: 'east', hub: raw.settlement.hub, population: 60, full: 3 })
  expect(JSON.parse(encode(world, pose))).toEqual({ ...raw, settlement: undefined, settlements: [{ ...raw.settlement, region: 'east' }], schemaVersion: 21, contentVersion: 20, terrainVersion: 6 })
  const run = () => {
    const { world, pose } = decode(text)
    for (let i = 0; i < 900; i++) world.step()
    return encode(world, pose)
  }
  expect(run()).toBe(run())
})
