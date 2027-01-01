import { expect, it } from 'vitest'
import { depositAt, deposits, ore } from '../../src/core/terrain-access'
import { BASE_STOCK, DEPTH_STOCK, depositsOf, oreFields, RECOVERY, START_ITEMS } from '../../src/core/world-deposits'
import { WORLD_GENERATOR_VERSION, worldSpawnCell } from '../../src/core/world-terrain'
import { regionOf } from '../../src/data/regions'
import { createWorldSpec, LEGACY_WORLD } from '../../src/core/world-spec'
import { StockBook } from '../../src/simulation/deposits'

// V0.10 F01/F02: Lagerstätten mit dauerhafter ID, gemeinsamem Vorrat und Standortvorteil; die gemeinsame
// Bestandsverwaltung (Reservieren, Buchen, Freigeben, Fördergrenze, Speicherbudget, stabile Reihenfolge).
// Regeln und Rechenbeispiele: docs/DECISIONS.md D-83.
// Zahlen und Orte stammen aus der Verteilung vor D-113 (Version 3); die neue prüft verteilte-vorkommen.test.ts.
const worldSpec = (seed: number, width = 128, depth = 96, version = 3) =>
  createWorldSpec({ width, depth, seed, generator: 'world', generatorVersion: version, layout: 'testgrid' })
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z))
// Lagerstätte des Startfelds einer Ware (Startfelder stehen in oreFields vorn; ferne Felder können früher sortiert sein).
const startDeposit = (spec: Parameters<typeof oreFields>[0], item: string) => {
  const f = oreFields(spec).find((o) => o.item === item)!
  return depositAt(spec, f.x, f.z)!
}

it('F01: Lagerstätten haben dauerhafte IDs, teilen ihren Vorrat über Felder und tragen den Standortvorteil', () => {
  // Seed 13 (128 × 96): eine Kohlelagerstätte mit zwei Feldern beiderseits der Abschnittsgrenze x = 64 (Zellen 64/65).
  const spec = worldSpec(13),
    coal = depositsOf(spec).find(
      (d) => d.item === 'coal' && d.fields.length > 1 && d.fields.some((f) => f.x < 64) && d.fields.some((f) => f.x >= 64),
    )
  expect(coal, 'Lagerstätte über die Abschnittsgrenze').toBeDefined()
  for (const f of coal!.fields)
    for (let dz = 0; dz < 2; dz++)
      for (let dx = 0; dx < 2; dx++) {
        expect(depositAt(spec, f.x + dx, f.z + dz)?.id, `Zelle ${f.x + dx},${f.z + dz}`).toBe(coal!.id)
        expect(ore(spec, f.x + dx, f.z + dz)).toBe('coal')
      }
  // Zwei voneinander getrennte Lagerstätten: eigene IDs und eigene Vorräte (Seed 7, 128 × 96: vier Startfelder).
  const seed7 = worldSpec(7),
    all = depositsOf(seed7)
  expect(all.length, 'Lagerstätten Seed 7').toBeGreaterThanOrEqual(4)
  expect(new Set(all.map((d) => d.id)).size).toBe(all.length)
  const items = all.map((d) => d.item)
  for (const item of ['iron_ore', 'copper_ore', 'limestone', 'coal']) expect(items, item).toContain(item)
  for (const d of all) {
    const left = depositAt(seed7, d.x, d.z)!
    expect(left.id, `${d.item}`).toBe(d.id)
    // Standortvorteil: Konzentration 50 % (Vorland/Start), 80 % (Gebirge), 70 % (Wüste); Vorrat und Fördergrenze
    // folgen der Formel aus D-83 (Basis je Ware · Felder · Tiefe · Standortfaktor).
    expect([50, 70, 80]).toContain(d.conc)
    const richness = d.conc === 80 ? 1.5 : d.conc === 70 ? 1.25 : 1
    expect(d.stock, `${d.item} Vorrat`).toBe(
      Math.round((BASE_STOCK[d.item] ?? 120) * d.fields.length * (1 + DEPTH_STOCK * (d.depth - 1)) * richness),
    )
    expect(d.limit, `${d.item} Fördergrenze`).toBe(Math.floor(d.stock * RECOVERY))
    expect(d.depth).toBeGreaterThanOrEqual(1)
    expect(d.depth).toBeLessThanOrEqual(6)
  }
  // Standortvorteil nach erneutem Generieren: frische Weltbeschreibung liefert dieselben Lagerstätten.
  const copy = worldSpec(13)
  expect(depositsOf(copy)).toEqual(depositsOf(spec))
  expect(deposits(copy).map((d) => [d.id, d.item, d.stock, d.conc, d.depth, d.limit])).toEqual(
    deposits(spec).map((d) => [d.id, d.item, d.stock, d.conc, d.depth, d.limit]),
  )
  // Ein anderer Seed hat andere Lagerstätten; Bestand und Testgitter kennen keine (unbegrenzte Vorkommen).
  expect(depositsOf(worldSpec(7)).map((d) => d.id)).not.toEqual(depositsOf(spec).map((d) => d.id))
  expect(deposits(LEGACY_WORLD)).toEqual([])
  expect(depositAt(LEGACY_WORLD, 24, 31)).toBeNull()
})

it('F02: die Bestandsverwaltung reserviert, bucht und gibt frei — nie negativer Bestand, nie Ertrag aus Abbruch', () => {
  const spec = worldSpec(7)
  const iron = startDeposit(spec, 'iron_ore'),
    book = new StockBook(spec),
    at = (want: number, owner: string, budget = want) => book.reserve(iron.x, iron.z, 'iron_ore', want, owner, budget)
  expect([iron.conc, iron.stock, iron.limit]).toEqual([50, 2400, 1920])
  // Ausgangslage: von 2400 Vorratseinheiten sind höchstens 1920 förderbar; bei 50 % Konzentration sind das 960 Stück.
  expect(book.yieldable(iron.id)).toBe(960)
  // Handabbau: 1 Stück kostet ceil(100 / c) = 2 Vorratseinheiten.
  const hand = at(1, 'hand', 1),
    first = hand.ok ? hand.res : (null as never)
  expect(hand.ok && [hand.res.units, hand.res.planned]).toEqual([2, 1])
  expect(book.commit(first)).toEqual({ ok: true, yield: 1, duplicate: false, left: 2398 })
  expect(book.remaining(iron.id)).toBe(2398)
  // Doppelte Bestätigung bucht nichts.
  expect(book.commit(first)).toEqual({ ok: true, yield: 0, duplicate: true, left: 2398 })
  expect(book.remaining(iron.id)).toBe(2398)
  // Abbruch: Freigeben ohne Ertrag; zweimal freigeben und nach der Buchung freigeben werden abgelehnt.
  const cancel = at(3, 'hand', 3),
    held = cancel.ok ? cancel.res : (null as never)
  expect(cancel.ok).toBe(true)
  expect(book.release(held)).toEqual({ ok: true })
  expect(book.remaining(iron.id)).toBe(2398)
  expect(book.release(held)).toEqual({ ok: false, reason: 'duplicate' })
  expect(book.commit(held)).toEqual({ ok: false, reason: 'released' })
  expect(book.release(first)).toEqual({ ok: false, reason: 'booked' })
  // Speicherbudget: ohne Platz keine Reservierung, mit knappem Platz eine Teilladung (nie mehr als das Budget).
  expect(at(5, 'b:1', 0)).toEqual({ ok: false, reason: 'space' })
  const partial = at(5, 'b:1', 2)
  expect(partial.ok && [partial.res.planned, partial.res.units]).toEqual([2, 4])
  if (partial.ok) book.release(partial.res)
  // Letzter Vorrat mit zwei Konkurrenten: zusammen genau bis zur Fördergrenze (94 Einheiten übrig), der dritte nicht mehr.
  book.restore([[iron.id, iron.stock - iron.limit + 94]])
  const c1 = at(24, 'b:2', 24),
    c2 = at(24, 'b:3', 24)
  expect(c1.ok && [c1.res.units, c1.res.planned]).toEqual([48, 24])
  // Der zweite Bewerber bekommt nur die Teilladung, die noch in die Fördergrenze passt: 46 Einheiten = 23 Stück.
  expect(c2.ok && [c2.res.units, c2.res.planned]).toEqual([46, 23])
  expect(at(1, 'b:4', 1), 'dritter Bewerber').toEqual({ ok: false, reason: 'limit' })
  // Gleichzeitige Anfragen werden in stabiler Reihenfolge (laufende Nummer) gebucht.
  const results = book.settle([c2.ok ? c2.res : (null as never), c1.ok ? c1.res : (null as never)])
  expect(results.map((r) => (r.ok ? r.yield : -1))).toEqual([24, 23])
  expect(book.taken(iron.id), 'Fördergrenze').toBe(iron.limit)
  expect(book.remaining(iron.id), 'Rest bleibt im Boden').toBe(iron.stock - iron.limit)
  expect(book.yieldable(iron.id)).toBe(0)
  expect(at(1, 'hand', 1)).toEqual({ ok: false, reason: 'limit' })
  // Erschöpft: eine Restmenge unter einem förderbaren Stück bleibt liegen, kein negativer Bestand.
  // Gerundet wird über das ganze Lager (D-96); die verschobene Grenze macht die letzte Einheit wertlos.
  const small = new StockBook(spec),
    limit = iron.limit
  iron.limit = 1919
  small.restore([[iron.id, iron.stock - iron.limit + 1]])
  expect(small.yieldable(iron.id), 'Restmenge unter einem Stück').toBe(0)
  expect(small.reserve(iron.x, iron.z, 'iron_ore', 1, 'hand', 1)).toEqual({ ok: false, reason: 'empty' })
  expect(small.remaining(iron.id)).toBe(iron.stock - iron.limit + 1)
  iron.limit = limit
  // Mehr als die Fördergrenze lässt sich nicht wiederherstellen (unmöglicher Wert).
  expect(() => new StockBook(spec).restore([[iron.id, 1]])).toThrow('Fördergrenze')
  // Unbegrenzte Vorkommen (Bestand): 1 Vorratseinheit je Stück, nichts wird gespeichert.
  const legacy = new StockBook(LEGACY_WORLD),
    free = legacy.reserve(24, 31, 'iron_ore', 1, 'hand', 1)
  expect(free.ok && legacy.commit(free.ok ? free.res : (null as never))).toEqual({ ok: true, yield: 1, duplicate: false, left: 0 })
  expect(legacy.snapshot()).toEqual([])
  // Abweichungen: nur Lagerstätten mit verändertem Rest werden gespeichert und wiederhergestellt.
  expect(book.snapshot()).toEqual([[iron.id, iron.stock - iron.limit]])
  const round = new StockBook(spec)
  round.restore(book.snapshot())
  expect(round.snapshot()).toEqual(book.snapshot())
  expect(round.remaining(iron.id)).toBe(iron.stock - iron.limit)
})

it('Paketprüfung F: jede Ware der frühen Linie hat neben dem Startfeld eine ferne, reiche Lagerstätte', () => {
  for (const version of [3, WORLD_GENERATOR_VERSION]) for (const [width, depth, seed] of [[128, 96, 7], [128, 96, 3], [128, 96, 9146], [128, 96, 45], [128, 96, 13], [256, 256, 7]] as const) {
    const spec = worldSpec(seed, width, depth, version),
      spawn = worldSpawnCell(spec),
      list = depositsOf(spec),
      tag = `${width}x${depth} Seed ${seed} v${version}`
    for (const item of START_ITEMS) {
      const own = list.filter((d) => d.item === item),
        near = own.reduce((a, b) => (dist(a, spawn) <= dist(b, spawn) ? a : b))
      const far = own.filter((d) => d !== near && d.conc >= 70 && regionOf(d.x, d.z, spec) !== 'north')
      expect(far.length, `${item} fern ${tag}`).toBeGreaterThan(0)
      // Ferne reiche Lagerstätte trägt einen Miner I (60/min) mindestens 25 min, das Eisen-Startfeld mindestens 15 min.
      const yieldOf = (d: (typeof own)[number]) => Math.floor((d.limit * d.conc) / 100)
      expect(Math.max(...far.map(yieldOf)) / 60, `${item} reich ${tag}`).toBeGreaterThanOrEqual(25)
      if (item === 'iron_ore') expect(yieldOf(near) / 60, `Eisen-Startfeld Minuten ${tag}`).toBeGreaterThanOrEqual(15)
    }
  }
})
