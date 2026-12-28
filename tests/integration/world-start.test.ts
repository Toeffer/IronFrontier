import { expect, it } from 'vitest'
import { buildable, fluid, footprintRise, ore } from '../../src/core/terrain-access'
import { biomeAtCell } from '../../src/core/world-biome'
import { oreFields, START_RING_MAX } from '../../src/core/world-deposits'
import {
  FOUNDATION_RISE,
  isFordCell,
  isWaterCell,
  SLOPE_LIMIT,
  WORLD_GENERATOR_VERSION,
  worldSpawnCell,
} from '../../src/core/world-terrain'
import { createWorldSpec, type WorldSpec } from '../../src/core/world-spec'
import type { Item, Kind } from '../../src/data/catalog'
import { enabledMapSizes } from '../../src/data/maps'
import { regionOf, regionsFor } from '../../src/data/regions'
import { blows, blowTicks, harvest, standAt, standsOf, startWork } from '../../src/simulation/fieldwork'
import { fieldGuide } from '../../src/simulation/field-guide'
import { SessionWorld } from '../../src/simulation/objectives'

// V0.10 E02: Startversorgung des Generators 'world'. Start und regionale Ankunft sichern erreichbare Bauflächen,
// Wasser und alle Materialien der frühen Eisen- und Kupferlinie; die Startfelder entstehen deterministisch in festen
// Ringen um die Startzelle (begrenzte Wiederholungen). Beide Linien aus industrial-start.test.ts (direkte
// Elektrifizierung und Kleinminer) laufen auf dem neuen Gelände mit regulären Aktionen.
const worldSpec = (width: number, depth: number, seed: number): WorldSpec =>
  createWorldSpec({ width, depth, seed, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
const cases: [number, number, number[]][] = [
  // 128 × 96: Seeds 7 (Wald), 3 (Wüste), 9146 (Gebirgsstart: Startzelle im Gebirge) und 45 (Gebirgsstart).
  [128, 96, [7, 3, 9146, 45]],
  // V0.10 H01a: Kartengröße Tutorial 128 × 128 — Seeds 7 (Wald), 3 (Wüste), 2 und 99 (Gebirgsstart, schwieriger Randfall).
  [128, 128, [7, 3, 2, 99]],
  [256, 256, [7, 9146]],
  // V0.10 H01b: Kartengröße Klein — Seeds 7 (Wald), 4 (Wüste), 65 und 135 (Gebirgsstart); 1 aus E02.
  [512, 512, [7, 1, 4, 65, 135]],
  // H01c: Standard.
  [1024, 1024, [2, 15, 33, 73]],
]

// Begehbare Zellen ab Start: in der Karte, kein Wasser außer der flachen Furt (dieselbe Regel wie der Regler, D02).
function reachable(spec: WorldSpec, start: { x: number; z: number }) {
  const seen = new Set<number>(),
    queue = [start.z * spec.width + start.x]
  seen.add(queue[0])
  while (queue.length) {
    const key = queue.pop()!,
      x = key % spec.width,
      z = Math.floor(key / spec.width)
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx,
        nz = z + dz
      if (nx < 0 || nz < 0 || nx >= spec.width || nz >= spec.depth) continue
      const nk = nz * spec.width + nx
      if (seen.has(nk) || (isWaterCell(spec, nx, nz) && !isFordCell(spec, nx, nz))) continue
      seen.add(nk)
      queue.push(nk)
    }
  }
  return seen
}

// 3×3-Block um eine Zelle: bebaubar, trocken und in der ganzen Grundfläche flach genug (SLOPE_LIMIT).
function flatBlock(spec: WorldSpec, x: number, z: number): boolean {
  const cells = []
  for (let dz = -1; dz <= 1; dz++)
    for (let dx = -1; dx <= 1; dx++) {
      const cx = x + dx,
        cz = z + dz
      if (!buildable(spec, cx, cz) || fluid(spec, cx, cz) !== null) return false
      cells.push({ x: cx, z: cz })
    }
  return footprintRise(spec, cells) <= SLOPE_LIMIT
}

// Eine erreichbare Uferzelle: begehbare Zelle, deren orthogonale Nachbarin Wasser ist.
function shoreReachable(spec: WorldSpec, reached: ReadonlySet<number>): boolean {
  for (const key of reached) {
    const x = key % spec.width,
      z = Math.floor(key / spec.width)
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => isWaterCell(spec, x + dx, z + dz))) return true
  }
  return false
}

it('E02: Start und regionale Ankunft sichern Bauflächen, Wasser und die Materialien der frühen Linien', () => {
  const need: Item[] = ['iron_ore', 'copper_ore', 'limestone', 'coal']
  for (const [width, depth, seeds] of cases)
    for (const seed of seeds) {
      const spec = worldSpec(width, depth, seed),
        spawn = worldSpawnCell(spec),
        tag = `${width}x${depth} Seed ${seed}`
      // Erreichbare Baufläche: ein 3×3-Block um die Startzelle ist eben und frei; die Startzelle ist trocken.
      expect(flatBlock(spec, spawn.x, spawn.z), `Baufläche ${tag}`).toBe(true)
      expect(fluid(spec, spawn.x, spawn.z), `trocken ${tag}`).toBeNull()
      // Erreichbarkeit ab Start zu Fuß.
      const reached = reachable(spec, spawn)
      expect(shoreReachable(spec, reached), `Wasser erreichbar ${tag}`).toBe(true)
      // Materialien: je Materialart ein Startfeld (2×2) und zu Fuß erreichbar; alle vier Arten sind vorhanden.
      const fields = oreFields(spec)
      for (const item of need) {
        const field = fields.find((f) => f.item === item)
        expect(field, `${item} ${tag}`).toBeDefined()
        expect(reached.has(field!.z * spec.width + field!.x), `${item} erreichbar ${tag}`).toBe(true)
      }
      // Biomasse: mindestens fünf Niederwald-Standorte sind erreichbar (Start-Hain).
      let stands = 0
      for (const [x, z] of standsOf(spec)) if (reached.has(z * spec.width + x)) stands++
      expect(stands, `Niederwald ${tag}`).toBeGreaterThanOrEqual(5)
      // Regionale Ankunft: je Ankunftszelle ein ebener 3×3-Block und ein zu Fuß erreichbares Ufer.
      for (const id of ['home', 'east', 'north'] as const) {
        const arrival = regionsFor(spec)[id]?.arrival
        if (!arrival || arrival.x >= spec.width || arrival.z >= spec.depth) continue
        expect(flatBlock(spec, arrival.x, arrival.z), `Ankunft ${id} ${tag}`).toBe(true)
        expect(shoreReachable(spec, reachable(spec, arrival)), `Wasser ab Ankunft ${id} ${tag}`).toBe(true)
      }
      // Schwieriger Start: der Gebirgsstart liegt wirklich im Gebirge (Seeds 9146/45 auf 128 × 96, 2/99 auf 128 × 128).
      if (width === 128 && depth === 96 && (seed === 9146 || seed === 45)) expect(biomeAtCell(spec, spawn.x, spawn.z)).toBe('mountains')
      if (width === 128 && depth === 128 && (seed === 2 || seed === 99)) expect(biomeAtCell(spec, spawn.x, spawn.z)).toBe('mountains')
      if (width >= 512 && [65, 135, 33, 73].includes(seed)) expect(biomeAtCell(spec, spawn.x, spawn.z), tag).toBe('mountains')
    }
})


type Milestone = 'ore' | 'bench' | 'ingot' | 'auto' | 'electric'

it('D-107: die Einführung zeigt den nächsten freien Niederwald, auch auf der Standardkarte', () => {
  const spec = worldSpec(1024, 1024, 2),
    w = new SessionWorld(true, 'industrial', spec),
    spawn = worldSpawnCell(spec),
    away = ([x, z]: readonly [number, number]) => Math.hypot(x - spawn.x, z - spawn.z)
  Object.assign(w.guide, { enabled: true, zoomed: true })
  w.flags.gathered = true
  const first = fieldGuide(w)!.target!
  expect(first.label).toBe('Niederwald')
  expect(away([first.x, first.z])).toBeLessThanOrEqual(Math.min(...standsOf(spec).map(away)) + 1)
  // Abgeerntet: Der Schritt nennt den nächsten.
  w.work.cuts[standAt(first.x, first.z, spec)] = w.tick + 900
  const second = fieldGuide(w)!.target!
  expect([second.x, second.z]).not.toEqual([first.x, first.z])
  expect(away([second.x, second.z])).toBeLessThan(20)
}, 60_000)

// Dieselbe Ablauffolge wie in industrial-start.test.ts, aber auf den Zellen der neuen Welt: Erz und Niederwald aus
// den Startfeldern bzw. dem Start-Hain, Bauplätze in der Nähe des Eisenfelds (frei, trocken, eben, ohne Erz).
function start(kleinminer: boolean, spec: WorldSpec) {
  const w = new SessionWorld(true, 'industrial', spec)
  w.guide.enabled = false
  const spawn = worldSpawnCell(spec),
    fields = oreFields(spec),
    cellsOf = (item: Item) => {
      const out: { x: number; z: number }[] = []
      for (const f of fields)
        if (f.item === item) for (let dz = 0; dz < 2; dz++) for (let dx = 0; dx < 2; dx++) out.push({ x: f.x + dx, z: f.z + dz })
      return out
    },
    // Flache Erzzelle am Start (kein Fundament nötig) für Miner und Kleinminer; ohne eine solche scheitert der Lauf.
    // Ernten und Sammeln gehen an jeder Zelle.
    // Die Testkarte 128 × 96 bietet „Neue Welt“ nicht an; dort darf die Zelle weiter weg liegen.
    old = spec.depth === 96,
    flatOf = (item: Item) => cellsOf(item).find((c) => (old || Math.max(Math.abs(c.x - spawn.x), Math.abs(c.z - spawn.z)) <= START_RING_MAX + 1) && footprintRise(spec, [c]) <= FOUNDATION_RISE)!,
    iron = flatOf('iron_ore'),
    copper = flatOf('copper_ore'),
    lime = cellsOf('limestone')[0],
    stands = standsOf(spec).filter(([x, z]) => Math.abs(x - spawn.x) <= 12 && Math.abs(z - spawn.z) <= 12)
  const times: Partial<Record<Milestone, number>> = {}
  const mark = (m: Milestone) => (times[m] ??= w.tick)
  const run = (n: number) => {
    for (let i = 0; i < n; i++) w.step()
  }
  function mine(x: number, z: number, n: number) {
    for (let i = 0; i < n; i++) {
      run(blows(w, ore(spec, x, z)!) * blowTicks(w))
      expect(w.gather(x, z, 2), 'Erz schlagen').toBe('ok')
    }
  }
  function cut(n: number) {
    let done = 0
    for (const [x, z] of stands) {
      if (done >= n) break
      run(10)
      if (w.work.cuts[standAt(x, z, spec)] > w.tick) continue
      expect(harvest(w, x, z, 2), 'ernten').toBe('ok')
      done++
    }
    expect(done, 'Niederwald-Standorte').toBe(n)
  }
  function make(id: string, n = 1) {
    for (let left = n; left > 0; left -= 10) {
      expect(startWork(w, id, Math.min(10, left)), id).toBe('ok')
      const job = w.work.job!
      run(job.ticks * job.count)
      expect(w.work.job, id).toBeNull()
    }
  }
  const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot((a.x - b.x) * 4, (a.z - b.z) * 4)
  // Freie, trockene, ebene Zelle (kein Fundament) in Drahtreichweite (≤ 24 m, drei Drähte) zu allen Bezugszellen.
  function spot(near: { x: number; z: number }, far: { x: number; z: number }[]): { x: number; z: number } {
    for (let r = 1; r <= 7; r++)
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue
          const c = { x: near.x + dx, z: near.z + dz }
          if (!buildable(spec, c.x, c.z) || fluid(spec, c.x, c.z) !== null || ore(spec, c.x, c.z) || w.at(c.x, c.z)) continue
          if (footprintRise(spec, [c]) > FOUNDATION_RISE || standAt(c.x, c.z, spec) >= 0) continue
          if (!w.regionsUnlocked.includes(regionOf(c.x, c.z, spec))) continue
          if (far.some((f) => dist(c, f) > 24)) continue
          return c
        }
    throw Error('Kein Bauplatz in Reichweite')
  }
  function build(kind: Kind, at: { x: number; z: number }) {
    expect(
      w.place({ kind, x: at.x, z: at.z, left: false, rotation: 0 }, { x: at.x, z: at.z, px: at.x * 4 - 2, pz: at.z * 4, range: 3 }),
      kind,
    ).toBe('ok')
    return w.at(at.x, at.z)!
  }
  function until(done: () => boolean) {
    for (let i = 0; i < 3000 && !done(); i++) run(1)
    expect(done()).toBe(true)
  }
  // Arbeitsbank 2, Kleinminer 3, dann 16 Platten und 10 Stangen für Generator, Miner und Mast: 23 Eisenbarren.
  const hand = kleinminer ? 5 : 20
  mine(iron.x, iron.z, 1)
  mark('ore')
  cut(5)
  make('bench')
  mark('bench')
  mine(lime.x, lime.z, kleinminer ? 8 : 4)
  make('kiln')
  make('charcoal', 4)
  mine(iron.x, iron.z, 1)
  make('smelt_iron')
  mark('ingot')
  mine(iron.x, iron.z, hand - 2)
  make('smelt_iron', hand - 1)
  make('forge')
  let machine = { x: iron.x, z: iron.z }
  if (kleinminer) {
    make('make_plate', 2)
    make('make_rod')
    const k = build('fuel_miner', { x: iron.x, z: iron.z })
    expect(w.status(k)).toBe('Wartet auf Input')
    expect(w.refuel(k)).toBe('ok')
    until(() => Boolean(k.job))
    mine(copper.x, copper.z, 8)
    until(() => (k.output.iron_ore ?? 0) >= 5)
    mark('auto')
    until(() => (k.output.iron_ore ?? 0) >= 20)
    expect(w.status(k)).toBe('Ausgang ohne Anschluss')
    expect(w.withdraw(k)).toBe('ok')
    make('smelt_iron', 18)
    // Der Miner steht auf einer zweiten Erzelle desselben Felds (der Kleinminer belegt die erste).
    machine =
      cellsOf('iron_ore').find((c) => (c.x !== iron.x || c.z !== iron.z) && footprintRise(spec, [c]) <= FOUNDATION_RISE) ??
      cellsOf('iron_ore').find((c) => c.x !== iron.x || c.z !== iron.z)!
  } else mine(copper.x, copper.z, 8)
  make('smelt_copper', 8)
  make('make_wire', 8)
  make('make_plate', 16)
  make('make_rod', 2)
  const generator = build('generator', spot(iron, [iron])),
    mast = build('power_pole', spot(iron, [iron, { x: generator.x, z: generator.z }])),
    miner = build('miner', machine)
  expect(w.refuel(generator)).toBe('ok')
  for (const b of [generator, miner]) expect(w.connect(mast.id, b.id, 3)).toBe('ok')
  until(() => Boolean(miner.output.iron_ore))
  mark('electric')
  // Miner I fördert 60 Erz/min: ein Erz je Sekunde.
  expect(w.process(miner)!.ticks).toBe(10)
  return { w, times: times as Record<Milestone, number> }
}

it(
  'E02: beide Startlinien (direkt und Kleinminer) laufen auf dem neuen Gelände mit regulären Aktionen',
  () => {
    // Die Abläufe laufen auch auf jedem Startwert, den „Neue Welt“ anbietet (unabhängige Prüfung H01b, D-89).
    const offered = enabledMapSizes().flatMap((m) => m.seeds.map((seed) => [m.width, m.depth, seed] as const))
    for (const [width, depth, seed] of [[128, 96, 7], [128, 96, 9146], ...offered] as const) {
      const spec = worldSpec(width, depth, seed),
        tag = `${width}x${depth} Seed ${seed}`,
        direct = start(false, spec).times,
        { times: prototype } = start(true, spec)
      // Ziele wie im Bestand (industrial-start.test.ts): Rohstoff < 1 min, Werkbank 3 min, Barren 5 min,
      // automatische Förderung vor der direkten Elektrifizierung, Elektrifizierung unter 15 min.
      expect(direct.ore, `Erz ${tag}`).toBeLessThan(600)
      expect(direct.bench, `Werkbank ${tag}`).toBeLessThan(1800)
      expect(direct.ingot, `Barren ${tag}`).toBeLessThan(3000)
      expect(prototype.auto, `Kleinminer automatisch ${tag}`).toBeLessThan(direct.electric)
      expect(prototype.electric, `Elektrifizierung Kleinminer ${tag}`).toBeLessThan(9000)
      expect(direct.electric, `Elektrifizierung direkt ${tag}`).toBeLessThan(9000)
    }
  },
  180000,
)

