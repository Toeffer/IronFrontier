import { expect, it } from 'vitest'
import { buildable, deposits, fluid, footprintRise, oilFields, ore, stationCell, waterCell } from '../../src/core/terrain-access'
import { startProblem } from '../../src/core/world-check'
import { createWorldSpec } from '../../src/core/world-spec'
import { LATE_ITEMS, oreFields, START_ITEMS } from '../../src/core/world-deposits'
import { SEED_MAX } from '../../src/core/world-spec'
import { SLOPE_LIMIT, worldBuildable, worldSpawnCell } from '../../src/core/world-terrain'
import type { Kind } from '../../src/data/catalog'
import { regionOf } from '../../src/data/regions'
import { enabledMapSizes } from '../../src/data/maps'
import { newGameSpec, newWorldDraft, newWorldPanel, readNewWorld } from '../../src/ui/new-world'
import { planet2, planetSpec } from '../fixtures/planet'
import { decode, encode } from '../../src/persistence/schema'
import { spawnPose } from '../../src/core/terrain-access'
import { SessionWorld } from '../../src/simulation/objectives'
import { sourceRegions } from '../../src/simulation/planet'
import { worldScan } from '../../src/simulation/scanner'
import { fluidFits } from '../../src/simulation/world'

// V0.10 H02: „Neue Welt“ — nur freigegebene Größen, geprüfte Startwerte, verständliche Fehler.
it('H02: gleiche Eingaben ergeben dieselbe Welt, ungültige einen klaren Fehler', () => {
  const draft = newWorldDraft(),
    read = readNewWorld(draft)
  expect(read).toEqual(readNewWorld({ ...draft }))
  expect('spec' in read && read.spec).toMatchObject({ width: 128, depth: 128, seed: 7, generator: 'world' })
  for (const seed of ['', '-1', '1,5', 'abc', '1e3', String(SEED_MAX + 1)])
    expect(readNewWorld({ ...draft, seed }), seed).toMatchObject({ error: expect.stringContaining('ganze Zahl von 0 bis') })
  // Gesperrte Größen und der Testgenerator sind nicht erreichbar.
  expect(readNewWorld({ ...draft, size: 'large' })).toMatchObject({ error: expect.stringContaining('nicht freigegeben') })
  const html = newWorldPanel({ ...draft, seed: '"><b>' })
  expect(html).not.toMatch(/testflat|large|<b>/)
  // Das Tutorial hat zu wenig Eisen und Kohle für eine ganze Partie; Klein (seit D-113) und Standard reichen.
  expect(html).toContain('Eisen und Kohle reichen hier nicht')
  expect(newWorldPanel({ ...draft, size: 'small' })).not.toContain('Eisen und Kohle')
  expect(newWorldPanel({ ...draft, size: 'standard' })).not.toContain('Eisen und Kohle')
})

it('D-99, D-114: „Neues Spiel“ beginnt auf dem Planeten und ohne ihn auf der geprüften Standardkarte', () => {
  const flat = { width: 1024, depth: 1024, seed: 2, generator: 'world' }
  expect(newGameSpec()).toMatchObject(flat)
  const spec = planetSpec(planet2(), 1)
  expect(newGameSpec()).toEqual(spec)
  expect(newGameSpec('Der Planet braucht WebGL 2.')).toMatchObject(flat)
})

it('H02: jeder geprüfte Startwert hat Station, alle Rohstoffe und Öl; das Regelprofil bleibt getrennt', () => {
  for (const size of enabledMapSizes())
    for (const seed of size.seeds) {
      const read = readNewWorld({ size: size.id, profile: 'industrial', seed: String(seed) })
      if ('error' in read) throw Error(read.error)
      const { spec } = read,
        found = new Set(oreFields(spec).map((f) => f.item)),
        oil = oilFields(spec),
        station = stationCell(spec)!
      expect(startProblem(spec)).toBeNull()
      expect([...START_ITEMS, ...LATE_ITEMS].filter((k) => !found.has(k))).toEqual([])
      expect(oil.length).toBeGreaterThan(0)
      expect(fluid(spec, oil[0].x, oil[0].z)).toBe('crude_oil')
      expect(worldBuildable(spec, station.x, station.z), 'Stationszelle bleibt frei').toBe(false)
    }
  const read = readNewWorld(newWorldDraft())
  if ('error' in read) throw Error(read.error)
  for (const w of [new SessionWorld(true, 'industrial', read.spec), new SessionWorld(false, 'legacy', read.spec)]) {
    const back = decode(encode(w, spawnPose(read.spec))).world
    expect(back.profile).toBe(w.profile)
    expect(back.foundations).toBe(w.foundations)
    expect(back.spec).toEqual(w.spec)
  }
})

// Unabhängige Prüfung H01b (D-89): Beton gibt es erst nach der ersten Lieferung, der erste Miner muss ohne ihn stehen.
// D-113: Seit die Startlager verteilt sind, sucht der Generator ebene Zellen; diese Startwerte waren vorher abgelehnt.
it('H02: Eisen und Kupfer am Start gehen ohne Beton, auch auf Startwerten, die vorher abgelehnt wurden', () => {
  for (const [size, seed] of [['small', 3], ['small', 15], ['standard', 1], ['tutorial', 62], ['standard', 242]] as const)
    expect(readNewWorld({ size, profile: 'industrial', seed: String(seed) }), size + ' ' + seed).toHaveProperty('spec')
  // Die Prüfung selbst gilt weiter: dieselbe Welt mit der alten Verteilung fällt durch.
  expect(startProblem(createWorldSpec({ width: 512, depth: 512, seed: 3, generator: 'world', generatorVersion: 3, layout: 'testgrid' }))).toContain('Eisenerz am Start liegt zu steil')
  for (const size of enabledMapSizes())
    for (const seed of size.seeds) {
      const read = readNewWorld({ size: size.id, profile: 'industrial', seed: String(seed) })
      if ('error' in read) throw Error(read.error)
      const w = new SessionWorld(true, 'industrial', read.spec),
        step = w.guidance()
      // Die Führung zeigt als erste Zelle eine ohne Fundament.
      expect(step?.target, size.id + ' ' + seed).toBeDefined()
      expect(w.buildCost('miner', step!.target).concrete, size.id + ' ' + seed).toBeUndefined()
    }
}, 60000)

// V0.10 H04: ohne befahrbare Furt trennt der Fluss Straßen, Gleise und Bänder vollständig (Tutorial: alle Lager der
// Ostregion). Leitungen queren sie; alles andere bleibt auf trockenem Grund.
it.each(enabledMapSizes().flatMap((size) => size.seeds.map((seed) => ({ id: size.id, seed }))))(
  'H04: jede Lagerstätte ist vom Start per Fahrweg über die Furt erreichbar, Gebäude stehen nicht in ihr · $id $seed',
  ({ id, seed }) => {
    const read = readNewWorld({ size: id, profile: 'industrial', seed: String(seed) })
    if ('error' in read) throw Error(read.error)
    const { spec } = read,
      { x: sx, z: sz } = worldSpawnCell(spec),
      open = (x: number, z: number) =>
        buildable(spec, x, z) && fluidFits(spec, 'road', x, z) && !ore(spec, x, z) && footprintRise(spec, [{ x, z }]) <= SLOPE_LIMIT,
      seen = new Uint8Array(spec.width * spec.depth),
      queue = [sz * spec.width + sx]
    seen[queue[0]] = 1
    for (let i = 0; i < queue.length; i++)
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = (queue[i] % spec.width) + dx,
          z = Math.floor(queue[i] / spec.width) + dz
        if (x < 0 || z < 0 || x >= spec.width || z >= spec.depth || seen[z * spec.width + x] || !open(x, z)) continue
        seen[z * spec.width + x] = 1
        queue.push(z * spec.width + x)
      }
    const cut = deposits(spec).filter((d) => {
      for (let dz = -2; dz < 4; dz++) for (let dx = -2; dx < 4; dx++) if (seen[(d.z + dz) * spec.width + d.x + dx]) return false
      return true
    })
    expect(cut.map((d) => d.item), id + ' ' + seed).toEqual([])
    const w = new SessionWorld(true, 'industrial', spec),
      ford = queue.find((k) => waterCell(spec, k % spec.width, Math.floor(k / spec.width)))!,
      at = { x: ford % spec.width, z: Math.floor(ford / spec.width) },
      check = (kind: Kind) => w.check({ kind, ...at, rotation: 0, left: false }, { ...at, range: 1, px: 0, pz: 0 })
    expect(check('belt')).toBe('cost')
    expect(check('storage')).toBe('ore')
  },
  60000,
)

it('H02: Öl und späte Rohstoffe erscheinen in Scanner und Regionsübersicht erst nach dem Entdecken', () => {
  const read = readNewWorld(newWorldDraft())
  if ('error' in read) throw Error(read.error)
  const w = new SessionWorld(true, 'industrial', read.spec),
    oil = oilFields(read.spec)[0],
    region = regionOf(oil.x, oil.z, read.spec),
    x = (oil.x + 1) * 4,
    z = (oil.z + 1) * 4,
    entry = () => worldScan(x, z, w).find((s) => s.item === 'crude_oil')!
  expect(sourceRegions(w, 'crude_oil').size).toBe(0)
  expect(entry().text).toContain('unerkundet')
  w.exploration.reveal(x, z)
  expect(sourceRegions(w, 'crude_oil')).toEqual(new Set([region]))
  expect(entry()).toMatchObject({ state: 'near', metres: expect.any(Number) })
  expect(entry().text).not.toContain('unerkundet')
  const sulfur = deposits(read.spec).find((d) => d.item === 'sulfur')!
  expect(sourceRegions(w, 'sulfur').size).toBe(0)
  w.exploration.reveal((sulfur.x + 1) * 4, (sulfur.z + 1) * 4)
  expect(sourceRegions(w, 'sulfur').size).toBe(1)
})
