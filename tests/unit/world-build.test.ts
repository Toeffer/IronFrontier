import { expect, it } from 'vitest'
import { add, catalog, type Kind } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { footprint } from '../../src/simulation/world'
import {
  buildable,
  edgeProfile,
  footprintBuildable,
  footprintRise,
  foundationCells,
} from '../../src/core/terrain-access'
import {
  edgeProfile as pureEdge,
  footprintRise as pureRise,
  foundationCells as pureFoundation,
  FOUNDATION_RISE,
  SLOPE_LIMIT,
  SPAN_GRADE,
  TUNNEL_RISE,
  WORLD_GENERATOR_VERSION,
} from '../../src/core/world-terrain'
import { createWorldSpec, LEGACY_WORLD } from '../../src/core/world-spec'
import { SessionWorld } from '../../src/simulation/objectives'

// V0.10 C02: Neigung und Fundamentbedarf aus der ganzen Grundfläche, Höhenübergänge für spätere Brücken und Tunnel.
// Grenzwerte am 4-m-Raster: SLOPE_LIMIT 1,2 m (30 %), FOUNDATION_RISE 0,3 m (7,5 %), SPAN_GRADE 0,5, TUNNEL_RISE 4 m.
const worldSpec = (seed: number) =>
  createWorldSpec({ width: 512, depth: 512, seed, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
const aim = (x: number, z: number) => ({ x, z, range: 3, px: -1000, pz: -1000 })

it('C02: Grenzwerte — flach, genau der Grenzwert, knapp darüber, Fundament und Übergänge', () => {
  const cm = 4,
    cells = [{ x: 10, z: 10 }],
    flat = () => 0
  expect(pureRise(cells, cm, flat)).toBe(0)
  expect(pureFoundation(cells, cm, flat)).toBe(0)
  // Genau der Grenzwert: 1,2 m Höhenunterschied über eine 4-m-Zelle (30 %) → noch bebaubar, ohne Fundament.
  const atLimit = (x: number) => (SLOPE_LIMIT / cm) * x
  expect(pureRise(cells, cm, atLimit)).toBeLessThanOrEqual(SLOPE_LIMIT)
  expect(pureRise(cells, cm, atLimit)).toBeCloseTo(SLOPE_LIMIT, 9)
  // Knapp darüber (0,31 m je Meter → 1,24 m je Zelle): über dem Grenzwert.
  const above = (x: number) => (SLOPE_LIMIT / cm + 0.01) * x
  expect(pureRise(cells, cm, above)).toBeGreaterThan(SLOPE_LIMIT)
  // Fundamentbedarf: 0,2 m je Zelle ohne, 0,4 m je Zelle mit Fundament; mehrzellig zählt je Zelle.
  const gentle = (x: number) => 0.05 * x
  const sloped = (x: number) => 0.1 * x
  expect(pureFoundation(cells, cm, gentle)).toBe(0)
  expect(pureFoundation(cells, cm, sloped)).toBe(1)
  const pair = [{ x: 10, z: 10 }, { x: 11, z: 10 }]
  expect(pureFoundation(pair, cm, gentle)).toBe(0)
  expect(pureFoundation(pair, cm, sloped)).toBe(2)
  // Grundfläche über zwei Zellen: der Unterschied zählt über die ganze Fläche, nicht nur je Zelle.
  expect(pureRise(pair, cm, above)).toBeGreaterThan(SLOPE_LIMIT)
  expect(FOUNDATION_RISE).toBe(0.3)
  // Höhenübergänge: flach ohne Kunstbau; eine 6-m-Stufe über eine Zelle braucht Überführung und Tunnel.
  expect(pureEdge(10, 10, 1, 0, cm, flat)).toMatchObject({ rise: 0, run: cm, grade: 0, span: false, tunnel: false })
  const cliff = (x: number) => (x >= 48 ? 6 : 0)
  const up = pureEdge(11, 10, 1, 0, cm, cliff)
  expect(up.rise).toBe(6)
  expect(up.grade).toBe(1.5)
  expect(up.span).toBe(true)
  expect(up.tunnel).toBe(true)
  const down = pureEdge(12, 10, -1, 0, cm, cliff)
  expect(down.rise).toBe(-6)
  expect(down.span).toBe(true)
  // Eine 2,5-m-Stufe: Überführung ja, Tunnel nein (unter TUNNEL_RISE).
  const bank = (x: number) => (x >= 48 ? 2.5 : 0)
  const step = pureEdge(11, 10, 1, 0, cm, bank)
  expect(step.span).toBe(step.grade > SPAN_GRADE)
  expect(step.tunnel).toBe(false)
  expect(TUNNEL_RISE).toBe(4)
})

it('C02: Bestand und Testgitter bleiben eben — keine Neigungsprüfung, gleiche Kosten', () => {
  let checked = 0,
    allFlat = true
  for (let z = 7; z <= 88; z++)
    for (let x = 7; x <= 88; x++) {
      if (!buildable(LEGACY_WORLD, x, z)) continue
      checked++
      if (footprintRise(LEGACY_WORLD, [{ x, z }]) !== 0 || !footprintBuildable(LEGACY_WORLD, [{ x, z }]) ||
        foundationCells(LEGACY_WORLD, [{ x, z }]) !== 0) allFlat = false
    }
  expect(checked).toBeGreaterThan(3000)
  expect(allFlat).toBe(true)
  // Foundations-Profil: Betonfundament ab Größe 3 bleibt wie bisher (20 + 3² = 29 für die Raffinerie), auch mit Standort.
  const legacy = new SessionWorld(true)
  expect(legacy.buildCost('refinery').concrete).toBe(29)
  expect(legacy.buildCost('refinery', { x: 30, z: 30 }).concrete).toBe(29)
  const industrial = new SessionWorld(true, 'industrial')
  expect(industrial.buildCost('storage', { x: 20, z: 20 })).toEqual(industrial.buildCost('storage'))
  expect(industrial.buildCost('storage', { x: 20, z: 20 }).concrete ?? 0).toBe(0)
})

it('C02: neue Welt — Vorschau und Ausführung gleich, Fundament aus der Grundfläche, mehrzellig über die Abschnittskante', () => {
  const spec = worldSpec(7)
  const w = new SessionWorld(true, 'industrial', spec)
  w.researched = [...implemented]
  // Zellen mit Gefälle suchen: steil (über dem Grenzwert) und sanft mit Fundamentbedarf.
  let steep: { x: number; z: number } | null = null,
    need: { x: number; z: number } | null = null
  for (let z = 40; z < 320 && (!steep || !need); z += 2)
    for (let x = 40; x < 320 && (!steep || !need); x += 2) {
      const rise = footprintRise(spec, [{ x, z }])
      if (!steep && rise > SLOPE_LIMIT) steep = { x, z }
      if (!need && rise > FOUNDATION_RISE && rise <= SLOPE_LIMIT && foundationCells(spec, [{ x, z }]) > 0) need = { x, z }
    }
  expect(steep, 'steile Zelle').not.toBeNull()
  expect(need, 'Zelle mit Fundamentbedarf').not.toBeNull()
  // Steile Zelle: Vorschau (check) und Ausführung (place) liefern dasselbe, nichts entsteht.
  const p = { kind: 'storage' as Kind, x: steep!.x, z: steep!.z, rotation: 0, left: false }
  add(w.inventory, w.buildCost('storage', p))
  expect(w.check(p, aim(p.x, p.z))).toBe('ground')
  expect(w.place(p, aim(p.x, p.z))).toBe('ground')
  expect(w.at(p.x, p.z)).toBeUndefined()
  // Sanfte Zelle mit Fundamentbedarf: die Grundfläche verlangt Beton, ohne Standort bleibt der Grundpreis.
  const q = { kind: 'storage' as Kind, x: need!.x, z: need!.z, rotation: 0, left: false }
  const cost = w.buildCost('storage', q)
  expect(cost.concrete ?? 0).toBeGreaterThanOrEqual(1)
  expect(w.buildCost('storage')).toEqual(catalog.storage.cost)
  expect(cost.concrete).toBe((catalog.storage.cost.concrete ?? 0) + foundationCells(spec, [{ x: q.x, z: q.z }]))
  add(w.inventory, cost)
  expect(w.check(q, aim(q.x, q.z))).toBe('ok')
  expect(w.place(q, aim(q.x, q.z))).toBe('ok')
  const built = w.at(q.x, q.z)!
  expect(built.kind).toBe('storage')
  // Der Abriss erstattet denselben standortbezogenen Preis.
  expect(w.buildCost(built.kind, built)).toEqual(cost)
  expect(w.demolish(built.id, 12)).toBe('ok')
  // Höhenübergänge der neuen Welt sind abfragbar und endlich (für spätere Brücken und Tunnel).
  for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]] as const) {
    const e = edgeProfile(spec, q.x, q.z, dx, dz)
    expect(Number.isFinite(e.rise) && Number.isFinite(e.grade) && e.run === 4).toBe(true)
    expect(typeof e.span).toBe('boolean')
    expect(typeof e.tunnel).toBe('boolean')
  }
  // Mehrzellige 2×2-Anlage über eine Abschnittskante (32 Zellen = 128 m): Zellen 31 und 32.
  expect(catalog.freight_depot.size).toBe(2)
  let spot: { x: number; z: number } | null = null
  for (const bx of [31, 63, 95]) {
    for (let z = 40; z < 320 && !spot; z++) {
      const cells = footprint({ kind: 'freight_depot', x: bx, z })
      if (cells.every((c) => buildable(spec, c.x, c.z)) && footprintRise(spec, cells) <= SLOPE_LIMIT && footprintRise(spec, cells) < 0.8)
        spot = { x: bx, z }
    }
    if (spot) break
  }
  expect(spot, 'Platz über der Abschnittskante').not.toBeNull()
  const cells = footprint({ kind: 'freight_depot', x: spot!.x, z: spot!.z })
  expect(cells.some((c) => c.x === 31) && cells.some((c) => c.x === 32)).toBe(true)
  const depot = { kind: 'freight_depot' as Kind, x: spot!.x, z: spot!.z, rotation: 0, left: false }
  const depotCost = w.buildCost('freight_depot', depot)
  expect(depotCost.concrete ?? 0).toBe((catalog.freight_depot.cost.concrete ?? 0) + foundationCells(spec, cells))
  add(w.inventory, depotCost)
  expect(w.check(depot, aim(depot.x, depot.z))).toBe('ok')
  expect(w.place(depot, aim(depot.x, depot.z))).toBe('ok')
  expect(w.at(spot!.x, spot!.z)?.kind).toBe('freight_depot')
  expect(w.at(spot!.x + 1, spot!.z)?.kind).toBe('freight_depot')
  expect(w.at(spot!.x, spot!.z + 1)?.kind).toBe('freight_depot')
  expect(w.at(spot!.x + 1, spot!.z + 1)?.kind).toBe('freight_depot')
})

