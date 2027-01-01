import { expect, it } from 'vitest'
import { deposits, spawnPose } from '../../src/core/terrain-access'
import { WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { createWorldSpec } from '../../src/core/world-spec'
import { SessionWorld } from '../../src/simulation/objectives'
import { SCAN_RANGE, scan, worldScan, WORLD_SCANNED } from '../../src/simulation/scanner'

// Iron ore cell (24, 30) has its centre at (98, 122) m; the other iron cell (24, 31) lies 4 m further north.
const iron = (x: number, z: number) => scan(x, z).find((s) => s.item === 'iron_ore')!

it('misst Entfernung und Richtung zur nächsten Vorkommenszelle (Nord = +z, Ost = +x)', () => {
  expect(iron(98 + 42, 122)).toMatchObject({ item: 'iron_ore', metres: 42, direction: 'W' })
  expect(iron(98 - 42, 122)).toMatchObject({ item: 'iron_ore', metres: 42, direction: 'O' })
  expect(iron(98, 122 - 42)).toMatchObject({ item: 'iron_ore', metres: 42, direction: 'N' })
  // The cell at (24, 31) is 4 m further north, so the southern probe starts at z = 168.
  expect(iron(98, 168)).toMatchObject({ item: 'iron_ore', metres: 42, direction: 'S' })
  // (88, 112) is 14 m from the cell at (98, 122); the other iron field at (54, 58) is far away.
  expect(iron(88, 112)).toMatchObject({ item: 'iron_ore', metres: 14, direction: 'NO' })
  expect(iron(98, 122).metres).toBe(0)
})

it('überspringt bebaute Vorkommenszellen und meldet belegte Rohstoffe (D-03)', () => {
  // With (24, 30) built over, the nearest free iron cell is (24, 31), 4 m further north.
  const free = (x: number, z: number) => !(x === 24 && z === 30)
  expect(scan(98, 122 - 42, free).find((s) => s.item === 'iron_ore')).toMatchObject({
    item: 'iron_ore',
    metres: 46,
    direction: 'N',
  })
  const none = scan(98, 122, () => false)
  expect(none.every((s) => s.metres === Infinity)).toBe(true)
})

it('liefert für jeden Rohstoff einen Eintrag in fester Reihenfolge', () => {
  expect(scan(126, 126).map((s) => s.item)).toEqual([
    'iron_ore',
    'copper_ore',
    'coal',
    'limestone',
    'sulfur',
    'salt',
    'water',
    'crude_oil',
    'quartz',
    'rare_earth_ore',
    'bauxite',
    'lithium_ore',
    'uranium_ore',
  ])
})

it('nennt Schwefel, Salz, Wasser und Rohöl und misst die Ostfelder (D-39)', () => {
  // Cell (75, 36) is centred at (302, 146) m, cell (79, 22) at (318, 90) m.
  const east = scan(302, 146)
  expect(east.find((s) => s.item === 'water')).toMatchObject({ name: 'Wasser', metres: 0 })
  expect(scan(318, 90).find((s) => s.item === 'crude_oil')).toMatchObject({ name: 'Rohöl', metres: 0 })
  expect(east.find((s) => s.item === 'sulfur')).toMatchObject({ name: 'Schwefel' })
  expect(east.find((s) => s.item === 'salt')).toMatchObject({ name: 'Salz' })
  expect(east.find((s) => s.item === 'iron_ore')).toMatchObject({ name: 'Eisenerz' })
})

// V0.10 G02: Vorkommensscanner der neuen Welt (Generator 'world') — gebunden an die Weltabfrage und den Kenntnisstand
// (G00): Reichweite, Richtung, gleiche Entfernung, erschöpftes Ziel; genaue Werte nur für beprobte Lagerstätten.
const worldSpec = createWorldSpec({ width: 128, depth: 96, seed: 7, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
const cm = 4
const ironDeposits = deposits(worldSpec).filter((d) => d.item === 'iron_ore')
const nearest = (d: (typeof ironDeposits)[number], x: number, z: number) => {
  let best = { dx: 0, dz: 0, distance: Infinity }
  for (const f of d.fields)
    for (let dz = 0; dz < 2; dz++)
      for (let dx = 0; dx < 2; dx++) {
        const px = (f.x + dx + 0.5) * cm - x,
          pz = (f.z + dz + 0.5) * cm - z,
          distance = Math.hypot(px, pz)
        if (distance < best.distance) best = { dx: px, dz: pz, distance }
      }
  return best
}
const entry = (w: SessionWorld, x: number, z: number) => worldScan(x, z, w).find((s) => s.item === 'iron_ore')!

it('G02: Welt-Scanner — unbekannt, entdeckt, beprobt; Richtung und Entfernung zur nächsten Zelle', () => {
  const w = new SessionWorld(true, 'industrial', worldSpec),
    start = spawnPose(worldSpec)
  expect(ironDeposits.length).toBeGreaterThanOrEqual(2)
  // Feste Reihenfolge der Waren. Unentdeckte Lagerstätten in Reichweite ortet der Scanner (Richtung und Entfernung,
  // „unerkundet“), ohne sie zu entdecken und ohne Werte; die Startfelder liegen alle in Reichweite (Paketprüfung G).
  const atStart = worldScan(start.x, start.z, w)
  expect(atStart.map((s) => s.item)).toEqual(WORLD_SCANNED)
  const before = w.exploration.knownDeposits().length
  for (const s of atStart.filter((s) => s.knowledge === 'unknown' && s.state !== 'unknown')) {
    expect(s).toMatchObject({ state: 'near', conc: null, depth: null })
    expect(s.metres).toBeLessThanOrEqual(SCAN_RANGE)
    expect(s.text).toContain('unerkundet')
  }
  expect(atStart.some((s) => s.knowledge === 'unknown' && s.state === 'near'), 'mindestens ein Startfeld ist noch unentdeckt').toBe(true)
  expect(w.exploration.knownDeposits().length, 'der Scanner deckt nichts auf').toBe(before)
  // Weiter als SCAN_RANGE von jedem unentdeckten Eisenlager: „unbekannt“ und keine Zahl (Welt ohne jede Aufdeckung).
  const dark = new SessionWorld(true, 'industrial', worldSpec)
  dark.exploration.restore({ seen: [], probed: [] })
  let blind: { x: number; z: number } | null = null
  for (let z = 2; z < worldSpec.depth * cm && !blind; z += 8)
    for (let x = 2; x < worldSpec.width * cm && !blind; x += 8)
      if (ironDeposits.every((d) => nearest(d, x, z).distance > SCAN_RANGE + 1)) blind = { x, z }
  expect(blind, 'Punkt ohne Eisenlager in Reichweite').not.toBeNull()
  expect(entry(dark, blind!.x, blind!.z)).toMatchObject({ state: 'unknown', metres: Infinity, direction: '', deposit: 0, conc: null, depth: null, knowledge: 'unknown' })
  expect(entry(dark, blind!.x, blind!.z).text).toContain('unbekannt')
  // Neben dem Startfeld: entdeckt, Richtung und Entfernung, aber keine Qualität und Tiefe.
  const d = ironDeposits[0],
    east = d.fields.reduce((a, f) => (f.x > a.x ? f : a)),
    pos = { x: (east.x + 1.5) * cm + 20, z: (east.z + 1) * cm }
  w.exploration.reveal(pos.x, pos.z)
  expect(w.exploration.depositState(d.id)).toBe('discovered')
  const seen = entry(w, pos.x, pos.z),
    near = nearest(d, pos.x, pos.z)
  expect(seen.state).toBe('near')
  expect(seen.knowledge).toBe('discovered')
  expect(seen.deposit).toBe(d.id)
  expect(seen.metres).toBe(Math.round(near.distance))
  expect(seen.metres).toBeLessThanOrEqual(24)
  // Der Spieler steht östlich des Felds: das nächste Feld liegt westlich.
  expect(seen.direction).toBe('W')
  expect([seen.conc, seen.depth]).toEqual([null, null])
  expect(seen.text).toContain('unprobt')
  // Beprobt: Konzentration und Tiefe kommen dazu (G00).
  w.exploration.sample(d.id)
  const probed = entry(w, pos.x, pos.z)
  expect(probed.knowledge).toBe('sampled')
  expect([probed.conc, probed.depth]).toEqual([d.conc, d.depth])
  expect(probed.text).toContain(d.conc + ' %')
  expect(probed.text).toContain('Tiefe ' + d.depth + ' m')
})

it('G02: Welt-Scanner — Reichweitengrenze, gleiche Entfernung, erschöpftes Ziel', () => {
  const w = new SessionWorld(true, 'industrial', worldSpec)
  for (const d of ironDeposits) w.exploration.reveal((d.x + 1) * cm, (d.z + 1) * cm)
  // Alle Eisenlager sind bekannt; beprobt sind sie nicht.
  expect(ironDeposits.every((d) => w.exploration.depositState(d.id) !== 'unknown')).toBe(true)
  // Reichweitengrenze: weiter als SCAN_RANGE steht das nächste Lager „außer Reichweite“ — mit Entfernung und Richtung.
  let far: { x: number; z: number } | null = null
  for (let z = 2; z < worldSpec.depth * cm && !far; z += 8)
    for (let x = 2; x < worldSpec.width * cm && !far; x += 8)
      if (Math.min(...ironDeposits.map((d) => nearest(d, x, z).distance)) > SCAN_RANGE + 1) far = { x, z }
  expect(far, 'Punkt außer Reichweite').not.toBeNull()
  const out = entry(w, far!.x, far!.z)
  expect(out.state).toBe('far')
  expect(out.metres).toBeGreaterThan(SCAN_RANGE)
  expect(out.text).toContain('außer Reichweite')
  expect(out.text).toContain(out.direction + ' ')
  // Gleiche (gerundete) Entfernung: die zuerst gelistete Lagerstätte (Ankerzelle) gewinnt, stabil bei jedem Aufruf.
  let tie: { x: number; z: number; metres: number; first: number } | null = null
  for (let z = 2; z < worldSpec.depth * cm && !tie; z += 4)
    for (let x = 2; x < worldSpec.width * cm && !tie; x += 4) {
      const metres = ironDeposits.map((d) => Math.round(nearest(d, x, z).distance)),
        min = Math.min(...metres),
        winners = metres.map((m, i) => (m === min ? i : -1)).filter((i) => i >= 0)
      if (min > 0 && min <= SCAN_RANGE && winners.length >= 2) tie = { x, z, metres: min, first: winners[0] }
    }
  expect(tie, 'Punkt mit gleicher Entfernung').not.toBeNull()
  const tied = entry(w, tie!.x, tie!.z)
  expect([tied.state, tied.metres, tied.deposit]).toEqual(['near', tie!.metres, ironDeposits[tie!.first].id])
  expect(entry(w, tie!.x, tie!.z)).toEqual(tied)
  // Erschöpftes Ziel: die nächste Lagerstätte an der Fördergrenze ist kein Ziel mehr — der Scanner zeigt die nächste.
  const exhausted = ironDeposits[tie!.first]
  w.stock.restore([[exhausted.id, exhausted.stock - exhausted.limit]])
  const rest = ironDeposits
      .filter((d) => d.id !== exhausted.id)
      .map((d) => ({ id: d.id, metres: Math.round(nearest(d, tie!.x, tie!.z).distance) }))
      .sort((a, b) => a.metres - b.metres)[0]
  const next = entry(w, tie!.x, tie!.z)
  expect(next.deposit).toBe(rest.id)
  expect(next.metres).toBe(rest.metres)
  expect(next.state).toBe(rest.metres <= SCAN_RANGE ? 'near' : 'far')
  // Sind alle bekannten Lager erschöpft, nennt der Scanner „erschöpft“ statt eines Ziels.
  for (const d of ironDeposits) w.stock.restore([[d.id, d.stock - d.limit]])
  const none = entry(w, tie!.x, tie!.z)
  expect(none).toMatchObject({ state: 'depleted', metres: Infinity, direction: '', conc: null, depth: null })
  expect(none.text).toContain('erschöpft')
  expect(entry(w, tie!.x, tie!.z)).toEqual(none)
})

