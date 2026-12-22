import { expect, it } from 'vitest'
import { percentile } from '../../src/core/metrics'
import { buildable, depositCells, deposits, fluid, footprintRise, spawnPose } from '../../src/core/terrain-access'
import { FOUNDATION_RISE, WORLD_GENERATOR_VERSION, worldSpawnCell } from '../../src/core/world-terrain'
import { biomeAtCell } from '../../src/core/world-biome'
import { startProblem } from '../../src/core/world-check'
import { createWorldSpec, type WorldSpec } from '../../src/core/world-spec'
import { limits } from '../../src/data/catalog'
import type { Deposit } from '../../src/core/world-deposits'
import { enabledMapSizes, MAP_SIZES, type MapSize } from '../../src/data/maps'
import { implemented } from '../../src/data/tech'
import { decode, encode, MAX_BYTES } from '../../src/persistence/schema'
import { startTrip, tripPath } from '../../src/simulation/exploration-trip'
import { addRoute, addVehicle, dispatch } from '../../src/simulation/freight'
import { SessionWorld } from '../../src/simulation/objectives'
import { rawForecast } from '../../src/simulation/planner'

// V0.10 H01: jede freigegebene Kartengröße einzeln qualifizieren. Geprüft werden E02 (world-start.test.ts), F06 und
// G06 je dokumentiertem Seed sowie Messungen nach B09: leere, dünn besiedelte und dicht bebaute Karte, Spielstandgröße
// und Ladezeit mit vollen Lagern, Fahrzeugen, veränderten Lagerständen und aufgedeckter Karte.
const sizes = enabledMapSizes()
const cm = 4
const worldSpec = (seed: number, size: MapSize): WorldSpec =>
  createWorldSpec({ width: size.width, depth: size.depth, seed, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
const session = (spec: WorldSpec) => {
  const w = new SessionWorld(true, 'industrial', spec)
  w.guide.enabled = false
  w.researched = [...implemented]
  return w
}
// Nächste Lagerstätte zuerst (die Liste selbst ist nach Ankerzelle geordnet, auf großen Karten also vom Nordrand der Welt her).
const byDistance = (spec: WorldSpec, list: readonly Deposit[]) => {
  const s = worldSpawnCell(spec)
  return [...list].sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))
}
// Bauplatz: ganze Grundfläche frei, trocken, eben genug, Region offen; Kosten aus dem Inventar (Hilfe für die Messung).
function place(w: SessionWorld, kind: 'storage' | 'freight_depot', near: { x: number; z: number }) {
  const spec = w.spec,
    cellsOf = (x: number, z: number) => {
      const out: { x: number; z: number }[] = []
      for (let dz = 0; dz < 3; dz++) for (let dx = 0; dx < 3; dx++) out.push({ x: x + dx, z: z + dz })
      return out
    }
  for (let r = 0; r <= 24; r++)
    for (let z = near.z - r; z <= near.z + r; z++)
      for (let x = near.x - r; x <= near.x + r; x++) {
        if (Math.max(Math.abs(x - near.x), Math.abs(z - near.z)) !== r) continue
        const cells = cellsOf(x, z)
        if (!cells.every((c) => buildable(spec, c.x, c.z) && fluid(spec, c.x, c.z) === null && !w.at(c.x, c.z))) continue
        if (footprintRise(spec, cells) > FOUNDATION_RISE) continue
        const cost = w.buildCost(kind, { x, z })
        for (const [k, n] of Object.entries(cost)) {
          const key = k as keyof typeof w.inventory
          w.inventory[key] = (w.inventory[key] ?? 0) + n!
        }
        expect(w.place({ kind, x, z, rotation: 0, left: false }, { x, z, px: x * cm - 2, pz: z * cm, range: 6 }), kind).toBe('ok')
        return w.at(x, z)!
      }
  throw Error('kein Bauplatz für ' + kind)
}
// Bänder auf freie, trockene Zellen setzen (dicht bebaute Karte); Kosten werden vorab ins Inventar gelegt.
function placeMany(w: SessionWorld, n: number) {
  const spec = w.spec,
    cost = w.buildCost('belt', { x: 0, z: 0 })
  for (const [k, v] of Object.entries(cost)) {
    const key = k as keyof typeof w.inventory
    w.inventory[key] = (w.inventory[key] ?? 0) + v! * n
  }
  let placed = 0
  for (let z = 1; z < spec.depth - 1 && placed < n; z++)
    for (let x = 1; x < spec.width - 1 && placed < n; x++) {
      if (!buildable(spec, x, z) || fluid(spec, x, z) !== null || w.at(x, z)) continue
      if (w.place({ kind: 'belt', x, z, rotation: 0, left: false }, { x, z, px: x * cm - 2, pz: z * cm, range: 6 }) === 'ok') placed++
    }
  return placed
}

it('H01: jede freigegebene Größe nennt mindestens drei geprüfte Seeds mit Gebirgsstart; jeder besteht die Startprüfung', () => {
  expect(sizes.map((m) => m.id).slice(0, 2)).toEqual(['tutorial', 'small'])
  for (const size of MAP_SIZES) {
    // Ungeprüfte oder gescheiterte größere Stufen bleiben deaktiviert und nennen keine Seeds.
    if (!size.enabled) {
      expect(size.seeds, size.id).toEqual([])
      continue
    }
    expect(size.seeds.length, size.id).toBeGreaterThanOrEqual(3)
    const specs = size.seeds.map((seed) => worldSpec(seed, size))
    for (const spec of specs) expect(startProblem(spec), size.id + ' ' + spec.seed).toBeNull()
    expect(specs.some((spec) => biomeAtCell(spec, worldSpawnCell(spec).x, worldSpawnCell(spec).z) === 'mountains'), size.id).toBe(true)
  }
})

it.each(sizes)('H01: F06 und G06 auf $label je geprüftem Seed', (size) => {
  for (const seed of size.seeds) {
    const spec = worldSpec(seed, size), tag = 'Seed ' + seed, all = deposits(spec)
    // F06: Start- und ferne Lagerstätten je Ware der frühen Linie; Zahlen erst nach Kenntnis, Handabbau bucht ab.
    for (const item of ['iron_ore', 'copper_ore', 'limestone', 'coal'] as const)
      expect(all.filter((d) => d.item === item).length, item + ' ' + tag).toBeGreaterThanOrEqual(2)
    const w = session(spec), iron = all.filter((d) => d.item === 'iron_ore')
    expect(rawForecast(w, 'iron_ore', 60).limiting, tag).toBe('unknown')
    for (const d of iron) {
      w.exploration.reveal((d.x + 0.5) * cm, (d.z + 0.5) * cm)
      expect(w.exploration.sample(d.id), tag).toBe(true)
    }
    const forecast = rawForecast(w, 'iron_ore', 60)
    expect([forecast.limiting, forecast.deposits], tag).toEqual(['open', iron.length])
    const cell = depositCells(iron[0])[0], before = w.stock.remaining(iron[0].id)
    expect(w.gather(cell.x, cell.z, 3), tag).toBe('ok')
    expect(w.stock.remaining(iron[0].id), tag).toBe(before - Math.ceil(100 / iron[0].conc))
    // G06: fernes Lager per Erkundungsfahrt finden (Sichtgewinn), Probe nehmen, markieren, speichern und laden.
    const g = session(spec), from = worldSpawnCell(spec),
      known = g.exploration.knownDeposits().map((d) => d.id),
      far = byDistance(spec, all).find((d) => d.item === 'iron_ore' && !known.includes(d.id))!
    expect(far, 'fernes Eisenlager ' + tag).toBeDefined()
    const path = tripPath(g, from, { x: far.x, z: far.z })
    expect(path, 'Fahrweg zum fernen Lager ' + tag).not.toBeNull()
    g.inventory.battery_cell = 10
    expect(startTrip(g, far.x, far.z, from), tag).toBe('ok')
    for (let i = 0; i < (path!.length + 4) * 12 && g.trip; i++) g.step()
    expect(g.trip, tag).toBeNull()
    expect(g.exploration.depositState(far.id), tag).toBe('discovered')
    expect(g.exploration.sample(far.id), tag).toBe(true)
    g.waypoints.push({ x: far.x, z: far.z, label: 'Wegpunkt 1' })
    const saved = JSON.parse(encode(g, spawnPose(spec))),
      back = decode(JSON.stringify(saved)).world
    expect(saved.schemaVersion, tag).toBe(28)
    expect(back.exploration.probed(), tag).toEqual([far.id])
    expect(back.exploration.depositState(far.id), tag).toBe('sampled')
    expect(back.exploration.revealedCount, tag).toBe(g.exploration.revealedCount)
    expect(back.waypoints, tag).toEqual(g.waypoints)
    // Weiterhin unbekannte Gebiete bleiben unbekannt; die Probe bleibt auf das eine Lager beschränkt, die Kenntnis
    // wächst nur um das, was die Fahrt tatsächlich gesehen hat (kein Sprung, keine Auffüllung nach dem Laden).
    expect(all.some((d) => back.exploration.depositState(d.id) === 'unknown'), tag).toBe(true)
    expect(back.exploration.knownDeposits().map((d) => d.id), tag).toEqual(g.exploration.knownDeposits().map((d) => d.id))
    expect(known.length, tag).toBeLessThanOrEqual(back.exploration.knownDeposits().length)
  }
})

it.each(sizes)('H01: Messung auf $label — leere, dünn besiedelte und dicht bebaute Karte (B09-Kriterien)', (size) => {
  const spec = worldSpec(size.seeds[0], size)
  const stepTimes = (w: SessionWorld, ticks: number) => {
    const times: number[] = []
    for (let i = 0; i < ticks; i++) {
      const t0 = performance.now()
      w.step()
      times.push(performance.now() - t0)
    }
    return { p95: Math.round(percentile(times, 0.95) * 1000) / 1000, max: Math.round(Math.max(...times) * 1000) / 1000 }
  }
  // Leer, dünn besiedelt (300 Bänder) und dicht bebaut (1.000 Bänder, B09-Ziel). 5.000/10.000 Gebäude sind nicht speicherbar:
  // das Baulimit (limits.buildings = 4.096) gilt auf jeder Karte.
  const empty = session(spec),
    sparse = session(spec),
    dense = session(spec)
  expect(placeMany(sparse, 300)).toBe(300)
  expect(placeMany(dense, 1000)).toBe(1000)
  const e = stepTimes(empty, 1200), s = stepTimes(sparse, 1200), d = stepTimes(dense, 1200)
  console.log('H01 Messung ' + JSON.stringify({ karte: size.id, seed: size.seeds[0], leer: e, duenn: s, dicht: d }))
  // Der längste Tick steht nur im Protokoll: Er misst hier vor allem die anderen Testdateien auf derselben CPU.
  for (const [name, m] of [['leer', e], ['dünn', s], ['dicht', d]] as const) {
    expect(m.p95, name + ': p95-Tick unter 10 ms (B09)').toBeLessThan(10)
  }
  // Null verlorene Ticks: die Uhr läuft in jedem Schritt genau um eins weiter.
  expect([empty.tick, sparse.tick, dense.tick]).toEqual([1200, 1200, 1200])
})


it.each(sizes)('H01: Spielstandgröße und Ladezeit auf $label mit vollen Lagern, Fahrzeugen, geänderten Lagerständen und aufgedeckter Karte', (size) => {
  const spec = worldSpec(size.seeds[0], size), w = session(spec), pose = spawnPose(spec), all = deposits(spec),
    near = (dx: number, dz: number) => ({ x: worldSpawnCell(spec).x + dx, z: worldSpawnCell(spec).z + dz })
  // Ganze Karte aufgedeckt, Probe, alle Lager an der Fördergrenze (F), gefülltes Lager, Fahrzeug mit Auftrag,
  // Wegpunkt und laufende Erkundungsfahrt (G) — der dichteste Zustand, den eine Partie speichern kann.
  w.exploration.restore({ seen: Array.from({ length: spec.depth }, (_, z) => [z, 0, spec.width - 1]), probed: [] })
  w.stock.restore(all.map((d) => [d.id, d.stock - d.limit]))
  expect(w.exploration.sample(all[0].id)).toBe(true)
  const store = place(w, 'storage', near(-24, -24))
  store.input = { iron_plate: limits.storage }
  const depotA = place(w, 'freight_depot', near(-6, -24)),
    depotB = place(w, 'freight_depot', near(6, -8))
  for (const k of ['vehicle_chassis', 'freight_container', 'pcb'] as const) {
    const key = k as keyof typeof w.inventory
    w.inventory[key] = (w.inventory[key] ?? 0) + 5
  }
  expect(addRoute(w, depotA.id, depotB.id, 'iron_plate', null)).toBe('ok')
  expect(addVehicle(w, w.routes[0].id, 0)).toBe('ok')
  depotA.input.iron_plate = 25
  expect(dispatch(w, depotA.id, depotB.id, { iron_plate: 10 }, 100)).toBe('ok')
  const from = worldSpawnCell(spec),
    target = byDistance(spec, all).find((d) => !w.exploration.probed().includes(d.id) && tripPath(w, from, { x: d.x, z: d.z }))!
  expect(target, 'Ziel mit Fahrweg').toBeDefined()
  w.waypoints.push({ x: target.x, z: target.z, label: 'Wegpunkt 1' })
  w.inventory.battery_cell = 10
  expect(startTrip(w, target.x, target.z, from)).toBe('ok')
  expect(w.orders).toHaveLength(1)
  expect(w.vehicles).toHaveLength(1)
  const raw = encode(w, pose), bytes = raw.length
  expect(bytes).toBeLessThanOrEqual(MAX_BYTES)
  // Ladezeit: Welt aufbauen, prüfen und Zustand wiederherstellen (decode), Median aus drei Läufen.
  const times: number[] = []
  let back = decode(raw).world
  for (let i = 0; i < 3; i++) {
    const t0 = performance.now()
    back = decode(raw).world
    times.push(performance.now() - t0)
  }
  const loadMs = Math.round(percentile(times, 0.5) * 10) / 10
  console.log('H01 Spielstand ' + JSON.stringify({ karte: size.id, seed: size.seeds[0], bytes, kib: Math.round(bytes / 1024), loadMs, buildings: w.buildings.size, schema: JSON.parse(raw).schemaVersion }))
  expect(loadMs).toBeLessThan(2500)
  // Rundlauf: Aufdeckung, Proben, Bestände, Fracht, Fahrt und Wegpunkt kommen unverändert zurück.
  expect(back.exploration.revealedCount).toBe(spec.width * spec.depth)
  expect(back.exploration.probed()).toEqual([all[0].id])
  expect(back.stock.snapshot()).toEqual(w.stock.snapshot())
  expect(back.orders).toHaveLength(1)
  expect(back.vehicles).toHaveLength(1)
  expect(back.trip).toEqual(w.trip)
  expect(back.waypoints).toEqual(w.waypoints)
  expect(back.buildings.get(store.id)!.input).toEqual({ iron_plate: limits.storage })
})

