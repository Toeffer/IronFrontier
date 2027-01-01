import { expect, it } from 'vitest'
import { depositAt, deposits, spawnPose } from '../../src/core/terrain-access'
import { oreFields, START_ITEMS } from '../../src/core/world-deposits'
import { WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { createWorldSpec, LEGACY_WORLD, type WorldSpec } from '../../src/core/world-spec'
import { SessionWorld } from '../../src/simulation/objectives'
import { Exploration, REVEAL_RADIUS } from '../../src/simulation/exploration'
import { SectionView } from '../../src/rendering/sections'

// V0.10 G00: Erkundungszustand je Welt. Drei Stufen (unentdeckt, entdeckt, beprobt); nur die Spielerposition deckt
// auf. Regeln: docs/DECISIONS.md D-84.
const worldSpec = (width = 128, depth = 96, seed = 7): WorldSpec =>
  createWorldSpec({ width, depth, seed, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
const flat = createWorldSpec({ width: 64, depth: 64, seed: 3, generator: 'testflat', generatorVersion: 0, layout: 'testgrid' })
const cm = 4
const centre = (i: number) => (i + 0.5) * cm
// Unabhängige Gegenrechnung: alle gültigen Zellen, deren Mitte höchstens r Meter von (x, z) entfernt ist.
function brute(spec: WorldSpec, x: number, z: number, r = REVEAL_RADIUS) {
  const out: [number, number][] = []
  for (let cz = 0; cz < spec.depth; cz++)
    for (let cx = 0; cx < spec.width; cx++)
      if (Math.hypot(centre(cx) - x, centre(cz) - z) <= r) out.push([cx, cz])
  return out
}

it('G00: Start — der Generator world kennt nur die Startfläche, Bestand und Testgitter sind vollständig bekannt', () => {
  const spec = worldSpec(),
    e = new Exploration(spec),
    start = spawnPose(spec),
    // D-113: die Landung hat auch die Startlager erkundet, 10 m um jedes ihrer Felder.
    survey = START_ITEMS.flatMap((item) => {
      const f = oreFields(spec).find((o) => o.item === item)!
      return depositAt(spec, f.x, f.z)!.fields
    }),
    expected = [...new Map([...brute(spec, start.x, start.z), ...survey.flatMap((f) => brute(spec, (f.x + 1) * cm, (f.z + 1) * cm, 10))].map((c) => [c.join(), c])).values()]
  expect(e.revealedCount).toBe(expected.length)
  expect(e.revealedCount).toBeGreaterThan(0)
  expect(e.revealedCount).toBeLessThan((spec.width * spec.depth) / 10)
  // Startzelle und Nachbarn sind entdeckt, der Rest der Karte nicht.
  expect(e.seen(Math.floor(start.x / cm), Math.floor(start.z / cm))).toBe(true)
  for (const [x, z] of expected) expect(e.seen(x, z), `Start ${x},${z}`).toBe(true)
  expect(e.seen(0, 0)).toBe(false)
  expect(e.seen(spec.width - 1, spec.depth - 1)).toBe(false)
  // Eine zweite Aufdeckung an derselben Stelle bringt nichts.
  expect(e.reveal(start.x, start.z)).toBe(0)
  // Bestand und Testgitter: alte Übersicht, alles entdeckt, nichts außerhalb der Karte.
  for (const known of [LEGACY_WORLD, flat]) {
    const all = new Exploration(known)
    expect(all.revealedCount).toBe(known.width * known.depth)
    expect(all.seen(0, 0)).toBe(true)
    expect(all.seen(known.width - 1, known.depth - 1)).toBe(true)
    expect(all.seen(-1, 0)).toBe(false)
    expect(all.seen(known.width, 0)).toBe(false)
    expect(all.seen(0, known.depth)).toBe(false)
    expect(all.seen(1.5, 2)).toBe(false)
  }
  // Der Zustand hängt an der Welt: eine neue Welt beginnt wieder mit der Startfläche.
  expect(new Exploration(spec).revealedCount).toBe(e.revealedCount)
})

it('G00: Überlappung — dieselbe Stelle bringt nichts, eine überlappende Fläche nur den neuen Rand', () => {
  const spec = worldSpec(),
    e = new Exploration(spec),
    before = e.revealedCount
  expect(e.reveal(60, 60)).toBe(brute(spec, 60, 60).length)
  const first = e.revealedCount
  expect(first).toBeGreaterThan(before)
  // Zweimal dieselbe Stelle: keine neue Zelle.
  expect(e.reveal(60, 60)).toBe(0)
  expect(e.revealedCount).toBe(first)
  // 10 m weiter: die Kreise überlappen, nur der neue Rand kommt hinzu.
  const shifted = brute(spec, 70, 60).filter(([x, z]) => Math.hypot(centre(x) - 60, centre(z) - 60) > REVEAL_RADIUS)
  expect(shifted.length).toBeGreaterThan(0)
  expect(e.reveal(70, 60)).toBe(shifted.length)
  expect(e.revealedCount).toBe(first + shifted.length)
  // Die Schnittmenge bleibt entdeckt, nichts wird doppelt gezählt.
  for (const [x, z] of brute(spec, 60, 60)) expect(e.seen(x, z)).toBe(true)
  expect(e.reveal(70, 60)).toBe(0)
})

it('G00: Rand — Aufdeckung über die Karte hinaus wird beschnitten und schreibt nur gültige Zellen', () => {
  const spec = worldSpec(),
    e = new Exploration(spec)
  // Ecke oben links: nur Zellen innerhalb der Karte, exakt die Gegenrechnung.
  expect(e.reveal(0, 0)).toBe(brute(spec, 0, 0).length)
  for (const [x, z] of brute(spec, 0, 0)) expect(e.seen(x, z)).toBe(true)
  expect(e.seen(-1, 0)).toBe(false)
  expect(e.seen(0, -1)).toBe(false)
  // Ecke unten rechts: beschnitten an Breite und Tiefe.
  const ex = spec.width * cm,
    ez = spec.depth * cm,
    corner = brute(spec, ex, ez)
  expect(corner.length).toBeGreaterThan(0)
  expect(e.reveal(ex, ez)).toBe(corner.length)
  for (const [x, z] of corner) expect(e.seen(x, z)).toBe(true)
  expect(e.seen(spec.width, spec.depth - 1)).toBe(false)
  expect(e.seen(spec.width - 1, spec.depth)).toBe(false)
  // Ganz außerhalb: nichts, weder Wurf noch Umbruch auf die andere Seite.
  const count = e.revealedCount
  expect(e.reveal(-1000, 5)).toBe(0)
  expect(e.reveal(5, -1000)).toBe(0)
  expect(e.reveal(ex + 500, ez + 500)).toBe(0)
  expect(e.reveal(1e9, 1e9)).toBe(0)
  expect(e.revealedCount).toBe(count)
  expect(e.seen(0, 0)).toBe(true)
  expect(e.seen(spec.width - 1, spec.depth - 1)).toBe(true)
  // Nicht endliche Werte und negativer Radius ändern nichts.
  expect(e.reveal(Number.NaN, 100)).toBe(0)
  expect(e.reveal(100, Number.POSITIVE_INFINITY)).toBe(0)
  expect(e.reveal(100, 100, -1)).toBe(0)
  expect(e.revealedCount).toBe(count)
})

it('G00: Rückkehr — Weggehen und Zurückkommen deckt nichts Neues auf', () => {
  const spec = worldSpec(),
    e = new Exploration(spec),
    home = { x: 300, z: 220 }
  e.reveal(home.x, home.z)
  const atHome = brute(spec, home.x, home.z)
  for (const [x, z] of atHome) expect(e.seen(x, z)).toBe(true)
  // Fortgehen: unterwegs kommt nur der eigene Weg hinzu.
  const after = e.revealedCount
  expect(e.reveal(home.x + 40, home.z)).toBeGreaterThan(0)
  expect(e.reveal(home.x + 110, home.z + 30)).toBeGreaterThan(0)
  expect(e.revealedCount).toBeGreaterThan(after)
  // Zurück am Ausgangspunkt: alles Bekannte bleibt, nichts kommt hinzu.
  const back = e.revealedCount
  expect(e.reveal(home.x, home.z)).toBe(0)
  expect(e.revealedCount).toBe(back)
  for (const [x, z] of atHome) expect(e.seen(x, z)).toBe(true)
  expect(e.seen(0, 0)).toBe(false)
  expect(e.seen(spec.width - 1, spec.depth - 1)).toBe(false)
})


it('G00: entdeckt und beprobt — nur eine entdeckte Lagerstätte lässt sich beproben, genaue Werte erst danach', () => {
  const spec = worldSpec(),
    e = new Exploration(spec),
    list = deposits(spec)
  expect(list.length).toBeGreaterThan(1)
  // Ein unbekanntes Lager bleibt unbekannt: keine Kenntnis, keine Probe, keine Zelle beprobt.
  const hidden = list.find((d) => e.depositState(d.id) === 'unknown')!
  expect(hidden).toBeDefined()
  expect(e.stateAt(hidden.x, hidden.z)).toBe('unknown')
  expect(e.sample(hidden.id)).toBe(false)
  expect(e.sampleAt(hidden.x, hidden.z)).toBe(false)
  expect(e.probed()).toEqual([])
  expect(e.knownDeposits()).not.toContainEqual(hidden)
  // Näher kommen (Spielerposition auf dem Feld): die Lagerstätte ist entdeckt, ihre Zellen „discovered“.
  e.reveal((hidden.x + 1) * cm, (hidden.z + 1) * cm)
  expect(e.depositState(hidden.id)).toBe('discovered')
  expect(e.knownDeposits()).toContainEqual(hidden)
  for (let dz = 0; dz < 2; dz++)
    for (let dx = 0; dx < 2; dx++) expect(e.stateAt(hidden.x + dx, hidden.z + dz)).toBe('discovered')
  // Weit außerhalb des Aufdeckungsradius bleibt die Karte unbekannt.
  const outside = hidden.x + 12 < spec.width ? hidden.x + 12 : hidden.x - 12
  expect(e.stateAt(outside, hidden.z)).toBe('unknown')
  // Die Probe macht sie beprobt: alle Feldzellen „sampled“, die ID steht in der Liste.
  expect(e.sample(hidden.id)).toBe(true)
  expect(e.sample(hidden.id)).toBe(false)
  expect(e.depositState(hidden.id)).toBe('sampled')
  expect(e.probed()).toEqual([hidden.id])
  expect(e.probedCount).toBe(1)
  for (let dz = 0; dz < 2; dz++) for (let dx = 0; dx < 2; dx++) expect(e.stateAt(hidden.x + dx, hidden.z + dz)).toBe('sampled')
  // Unbekannte IDs bleiben unbekannt (kein Wurf, keine Wirkung).
  expect(e.depositState(123456789)).toBe('unknown')
  expect(e.sample(123456789)).toBe(false)
  // Bestand und Testgitter kennen keine Lagerstätten: nichts zu entdecken, nichts zu beproben.
  for (const known of [LEGACY_WORLD, flat]) {
    const all = new Exploration(known)
    expect(all.knownDeposits()).toEqual([])
    expect(all.depositState(1)).toBe('unknown')
    expect(all.sampleAt(0, 0)).toBe(false)
    expect(all.stateAt(0, 0)).toBe('discovered')
  }
})


it('G00: Kamerafahrt und Laden eines Renderabschnitts verraten keine zusätzlichen Rohstoffe', () => {
  const spec = worldSpec(),
    w = new SessionWorld(true, 'industrial', spec),
    e = w.exploration,
    known = e.knownDeposits().map((d) => d.id),
    count = e.revealedCount,
    all = deposits(spec),
    far = all.find((d) => !known.includes(d.id))!
  // Es gibt ein fernes Lager, das der Spieler am Start nicht kennt.
  expect(far).toBeDefined()
  expect(e.depositState(far.id)).toBe('unknown')
  expect(e.stateAt(far.x, far.z)).toBe('unknown')
  // Die Draufsicht fährt über die ganze Karte; dabei werden Abschnitte geladen und entladen (B02/B06).
  const sections = new SectionView()
  let loaded = 0
  for (let x = 0; x <= spec.width * cm; x += 32)
    for (let z = 0; z <= spec.depth * cm; z += 32) {
      const changes = sections.update(spec, { x, z, reach: 160 })
      if (changes) loaded += changes.enter.length
    }
  expect(loaded).toBeGreaterThan(0)
  expect(sections.active.size).toBeGreaterThan(0)
  // Weder Kamerafahrt noch geladene Abschnitte ändern den Kenntnisstand: kein Rohstoff kommt hinzu.
  expect(e.revealedCount).toBe(count)
  expect(e.knownDeposits().map((d) => d.id)).toEqual(known)
  expect(e.depositState(far.id)).toBe('unknown')
  expect(e.stateAt(far.x, far.z)).toBe('unknown')
  expect(e.probed()).toEqual([])
  // Paketprüfung G: der Zielhinweis (Draufsicht, Mauszeiger unter dem Nebel) nennt den Rohstoff noch nicht.
  expect(e.oreKnown(far.x, far.z)).toBe(false)
  // Erst die Spielerposition deckt auf: dasselbe Lager wird sichtbar, sobald der Spieler davorsteht.
  e.reveal((far.x + 1) * cm, (far.z + 1) * cm)
  expect(e.depositState(far.id)).toBe('discovered')
  expect(e.oreKnown(far.x, far.z)).toBe(true)
  expect(e.knownDeposits().map((d) => d.id)).toContain(far.id)
  expect(e.revealedCount).toBeGreaterThan(count)
})

