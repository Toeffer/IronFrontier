import { expect, it } from 'vitest'
import { buildable, deposits, fluid, ore, spawnPose } from '../../src/core/terrain-access'
import { WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { createWorldSpec, LEGACY_WORLD, type WorldSpec } from '../../src/core/world-spec'
import { regionOf } from '../../src/data/regions'
import { implemented } from '../../src/data/tech'
import { footprint, type Building } from '../../src/simulation/world'
import type { Item, Kind } from '../../src/data/catalog'
import { decode, encode } from '../../src/persistence/schema'
import { addRoute, addVehicle, dispatch } from '../../src/simulation/freight'
import { drivable, returnTrip, startTrip, tripHome, tripPath, tripState, tripText, TRIP_REVEAL_RADIUS } from '../../src/simulation/exploration-trip'
import { SessionWorld } from '../../src/simulation/objectives'

// V0.10 G05: Erkundungsfahrt mit dem vorhandenen Fahrzeugmaß (LKW). Der Wagen startet auf der Spielerzelle, fährt
// über befahrbare Zellen zum Ziel (Wegpunkt), deckt unterwegs auf (Sichtgewinn, G00), hält an Hindernissen an und
// kehrt zurück. Eigener Zustand (`World.trip`, Schema 29) — Fracht, Strecken und Reservierungen bleiben unverändert.
const worldSpec = (seed = 7): WorldSpec =>
  createWorldSpec({ width: 128, depth: 96, seed, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
const cm = 4
const session = (spec = worldSpec()) => {
  const w = new SessionWorld(true, 'industrial', spec)
  w.guide.enabled = false
  w.researched = [...implemented]
  return w
}
const run = (w: SessionWorld, n: number) => {
  for (let i = 0; i < n; i++) w.step()
}
const cellOfPose = (pose: { x: number; z: number }) => ({ x: Math.floor(pose.x / cm), z: Math.floor(pose.z / cm) })
// Fernes Eisenlager, das am Start unbekannt ist.
function farDeposit(w: SessionWorld) {
  const known = w.exploration.knownDeposits().map((d) => d.id)
  return deposits(w.spec).find((d) => d.item === 'iron_ore' && !known.includes(d.id))!
}
// Bauplatz für ein Gebäude (ganze Grundfläche frei, trocken, ohne Erz, Region offen) und Bau mit vollem Material.
function build(w: SessionWorld, kind: Kind, near: { x: number; z: number }) {
  const spec = w.spec
  for (let r = 0; r <= 16; r++)
    for (let z = near.z - r; z <= near.z + r; z++)
      for (let x = near.x - r; x <= near.x + r; x++) {
        if (Math.max(Math.abs(x - near.x), Math.abs(z - near.z)) !== r) continue
        if (!w.regionsUnlocked.includes(regionOf(x, z, spec))) continue
        if (!footprint({ kind, x, z }).every((c) => buildable(spec, c.x, c.z) && fluid(spec, c.x, c.z) === null && !ore(spec, c.x, c.z) && !w.at(c.x, c.z))) continue
        const cost = w.buildCost(kind, { x, z })
        for (const [k, n] of Object.entries(cost)) w.inventory[k as Item] = (w.inventory[k as Item] ?? 0) + n!
        expect(w.place({ kind, x, z, rotation: 0, left: false }, { x, z, px: x * cm - 2, pz: z * cm, range: 3 }), kind).toBe('ok')
        return w.at(x, z)!
      }
  throw Error('kein Bauplatz für ' + kind)
}

it('G05: Fahrt, Sichtgewinn und Rückkehr — der Wagen fährt zum fernen Lager, deckt auf und kommt zurück', () => {
  const spec = worldSpec(),
    w = session(spec),
    far = farDeposit(w),
    start = cellOfPose(spawnPose(spec)),
    to = { x: far.x, z: far.z },
    path = tripPath(w, start, to)!
  expect(path.length - 1).toBeGreaterThan(10)
  expect(w.exploration.depositState(far.id)).toBe('unknown')
  // Batteriezellen nach Fahrzeugmaß: eine je angefangene 100 Wegschritte.
  const need = Math.ceil((path.length - 1) / 100)
  w.inventory.battery_cell = need - 1
  expect(startTrip(w, to.x, to.z, start)).toBe('battery')
  expect(w.trip).toBeNull()
  w.inventory.battery_cell = need + 2
  expect(startTrip(w, to.x, to.z, start)).toBe('ok')
  expect(startTrip(w, to.x, to.z, start)).toBe('trip')
  expect(w.inventory.battery_cell).toBe(2)
  expect(w.trip).toMatchObject({ x: to.x, z: to.z, phase: 'out', at: 0 })
  const before = w.exploration.revealedCount
  // Fahren: 5 Ticks je Zelle; Sichtgewinn wächst mit jeder Zelle (16 m um die Zellmitte).
  run(w, 5)
  expect(w.trip!.at).toBe(1)
  expect(tripText(w)).toContain('Hinfahrt')
  const half = Math.floor((path.length - 1) / 2)
  run(w, half * 5)
  expect(w.trip!.at).toBe(half + 1)
  expect(tripState(w.trip!).cell).toEqual(path[half + 1])
  expect(w.trip!.phase).toBe('out')
  // Sichtgewinn: die Fahrt deckt über die Startfläche hinaus auf (Radius 16 m um jede erreichte Zelle, G00).
  expect(w.exploration.revealedCount).toBeGreaterThan(before)
  expect(w.exploration.seen(path[half + 1].x, path[half + 1].z)).toBe(true)
  expect(w.exploration.depositState(far.id)).toBe('unknown')
  expect(TRIP_REVEAL_RADIUS).toBe(16)
  // Am Ziel: das ferne Lager ist entdeckt; der Wagen wendet (Rückkehr).
  run(w, (path.length - 1 - half) * 5)
  expect(w.trip!.at).toBe(path.length - 1)
  expect(w.exploration.depositState(far.id)).toBe('discovered')
  run(w, 5)
  expect(w.trip!.phase).toBe('back')
  expect(tripText(w)).toContain('Rückkehr')
  // Zurück am Start endet die Fahrt; keine Probe, keine Förderung, kein Rohstoffabbau.
  run(w, (path.length - 1) * 5)
  expect(w.trip).toBeNull()
  expect(w.exploration.probed()).toEqual([])
  expect(w.exploration.depositState(far.id)).toBe('discovered')
  expect(w.stock.taken(far.id)).toBe(0)
  // Vorzeitige Rückkehr: „Rückkehr anordnen“ kehrt mitten auf der Hinfahrt um und endet am Start.
  w.inventory.battery_cell = 5
  expect(startTrip(w, to.x, to.z, start)).toBe('ok')
  run(w, 30)
  expect(w.trip!.phase).toBe('out')
  expect(returnTrip(w)).toBe('ok')
  expect(w.trip!.phase).toBe('back')
  run(w, 400)
  expect(w.trip).toBeNull()
  expect(returnTrip(w)).toBe('missing')
})

it('G05: Hindernis — kein Weg zum Ziel und Umweg um ein Gebäude auf der Strecke', () => {
  const spec = worldSpec(),
    w = session(spec),
    far = farDeposit(w),
    start = cellOfPose(spawnPose(spec)),
    to = { x: far.x, z: far.z }
  w.inventory.battery_cell = 10
  // Wasser ist ein Hindernis: dorthin gibt es keinen Fahrweg; ein Ziel außerhalb der Karte ist ungültig.
  let water: { x: number; z: number } | null = null
  for (let z = 0; z < spec.depth && !water; z++)
    for (let x = 0; x < spec.width && !water; x++) if (fluid(spec, x, z) === 'water') water = { x, z }
  expect(water, 'Wasserzelle').not.toBeNull()
  expect(startTrip(w, water!.x, water!.z, start)).toBe('blocked')
  expect(startTrip(w, -1, 0, start)).toBe('missing')
  expect(startTrip(w, start.x, start.z, start)).toBe('blocked')
  expect(w.trip).toBeNull()
  // Ein Förderband auf der Strecke: der Wagen fährt herum, erreicht das Ziel und kommt zurück.
  const path = tripPath(w, start, to)!
  expect(startTrip(w, to.x, to.z, start)).toBe('ok')
  const free = (c: { x: number; z: number }, i: number) => i > 0 && buildable(spec, c.x, c.z) && fluid(spec, c.x, c.z) === null && !w.at(c.x, c.z)
  const k = path.findIndex(free)
  expect(k, 'bebaubare Zelle auf der Strecke').toBeGreaterThan(0)
  build(w, 'belt', path[k])
  expect(drivable(w, path[k])).toBe(false)
  run(w, k * 5 + 5)
  expect(w.trip!.path).not.toContainEqual(path[k])
  while (w.trip!.phase === 'out') w.step()
  expect(w.exploration.depositState(far.id)).toBe('discovered')
  // Auch auf dem Rückweg; der Stand unterwegs bleibt ladbar.
  let back = w.trip!.at - 2
  while (!free(w.trip!.path[back], back)) back--
  const blocked = w.trip!.path[back]
  build(w, 'belt', blocked)
  while (w.trip!.at > back) w.step()
  expect(w.trip!.path.slice(0, w.trip!.at + 1)).not.toContainEqual(blocked)
  expect(decode(encode(w, spawnPose(spec))).world.trip).toEqual(w.trip)
  for (let i = 0; w.trip && i < 5000; i++) w.step()
  expect(w.trip).toBeNull()
})

it('D-87: ohne freien Weg endet die Fahrt, eine neue ist möglich; Rückkehr direkt am Start endet sofort', () => {
  const spec = worldSpec(),
    w = session(spec),
    far = farDeposit(w),
    start = cellOfPose(spawnPose(spec))
  w.inventory.battery_cell = 10
  expect(startTrip(w, far.x, far.z, start)).toBe('ok')
  const trip = w.trip!
  run(w, 30)
  // Ziel und Wagen sind eingeschlossen: rundherum steht etwas im Weg.
  const at = w.at.bind(w),
    here = trip.path[trip.at]
  w.at = (x, z, s) => (x === here.x && z === here.z ? undefined : at(x, z, s) ?? ({ kind: 'storage' } as Building))
  run(w, 10)
  expect(w.trip).toBeNull()
  expect(tripHome(trip)).toBe(false)
  w.at = at
  expect(startTrip(w, far.x, far.z, start)).toBe('ok')
  const second = w.trip!
  expect(returnTrip(w)).toBe('ok')
  run(w, 5)
  expect(w.trip).toBeNull()
  expect(tripHome(second)).toBe(true)
})

it('G05: Speichern unterwegs und Neustart — die Fahrt setzt aus demselben Stand fort (Schema 29)', () => {
  const spec = worldSpec(),
    pose = spawnPose(spec),
    w = session(spec),
    far = farDeposit(w),
    to = { x: far.x, z: far.z }
  w.inventory.battery_cell = 5
  expect(startTrip(w, to.x, to.z, cellOfPose(pose))).toBe('ok')
  const steps = w.trip!.path.length - 1
  run(w, Math.floor(steps / 3) * 5 + 2)
  const raw = JSON.parse(encode(w, pose))
  expect(raw.schemaVersion).toBe(29)
  expect(raw.trip).toMatchObject({ x: to.x, z: to.z, phase: 'out', at: w.trip!.at })
  expect(raw.trip.path).toHaveLength(steps + 1)
  const loaded = decode(JSON.stringify(raw)).world
  expect(loaded.trip).toEqual(w.trip)
  expect(loaded.exploration.revealedCount).toBe(w.exploration.revealedCount)
  // Zwilling: beide laufen weiter und enden identisch — gleiche Aufdeckung, gleiche Kenntnis, keine Probe.
  run(w, steps * 20)
  run(loaded, steps * 20)
  expect(w.trip).toBeNull()
  expect(loaded.trip).toBeNull()
  expect(loaded.exploration.revealedCount).toBe(w.exploration.revealedCount)
  expect(loaded.exploration.knownDeposits().map((d) => d.id)).toEqual(w.exploration.knownDeposits().map((d) => d.id))
  expect(loaded.exploration.depositState(far.id)).toBe('discovered')
  expect(loaded.exploration.probed()).toEqual([])
  // Ohne Fahrt bleibt der Stand Schema 28 (Erkundung) und trägt kein Fahrt-Objekt.
  const done = JSON.parse(encode(loaded, pose))
  expect(done.schemaVersion).toBe(28)
  expect(done.trip).toBeUndefined()
})


it('G05: bestehende Fracht und Reservierungen bleiben durch die Erkundungsfahrt unverändert (Zwilling)', () => {
  const spec = worldSpec(),
    pose = spawnPose(spec)
  const make = () => {
    const w = session(spec),
      a = build(w, 'freight_depot', { x: 40, z: 30 }),
      b = build(w, 'freight_depot', { x: 80, z: 60 })
    for (const k of ['vehicle_chassis', 'freight_container', 'pcb'] as const) w.inventory[k] = (w.inventory[k] ?? 0) + 5
    expect(addRoute(w, a.id, b.id, 'iron_plate', null)).toBe('ok')
    expect(addVehicle(w, w.routes[0].id, 0)).toBe('ok')
    a.input.iron_plate = 25
    expect(dispatch(w, a.id, b.id, { iron_plate: 10 }, 100)).toBe('ok')
    return { w, a }
  }
  const left = make(),
    right = make(),
    far = farDeposit(left.w)
  left.w.inventory.battery_cell = right.w.inventory.battery_cell = 5
  expect(startTrip(left.w, far.x, far.z, cellOfPose(pose))).toBe('ok')
  const snap = (w: SessionWorld, depot: Building) =>
    JSON.stringify({ orders: w.orders, routes: w.routes, vehicles: w.vehicles, nextOrderId: w.nextOrderId, reserved: w.reserved(depot.id), input: depot.input })
  run(left.w, 60)
  run(right.w, 60)
  expect(left.w.trip).not.toBeNull()
  expect(left.w.orders.length).toBeGreaterThan(0)
  expect(snap(left.w, left.a)).toBe(snap(right.w, right.a))
  // Auch Speichern und Laden unterwegs lässt die Fracht unverändert.
  const loaded = decode(encode(left.w, pose)).world
  expect(snap(loaded, loaded.buildings.get(left.a.id)!)).toBe(snap(left.w, left.a))
  expect(loaded.trip).toEqual(left.w.trip)
})

it('Paketprüfung G: auf Bestandskarten gibt es keine Erkundungsfahrt (vollständig entdeckt, keine Batterie verbraucht)', () => {
  const w = new SessionWorld(true, 'industrial', LEGACY_WORLD)
  w.inventory.battery_cell = 3
  expect(startTrip(w, 40, 40, { x: 20, z: 20 })).toBe('explored')
  expect(w.trip).toBeNull()
  expect(w.inventory.battery_cell).toBe(3)
})
