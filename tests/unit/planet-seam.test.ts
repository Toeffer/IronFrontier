import { expect, it } from 'vitest'
import { groundOf, nextCell, planetCell, seamCell, sphereOf } from '../../src/core/planet-ground'
import { atlasSpot, frameAt, pointOf } from '../../src/core/sphere'
import type { WorldSpec } from '../../src/core/world-spec'
import { catalog } from '../../src/data/catalog'
import { decode, encode } from '../../src/persistence/schema'
import { spawnPose } from '../../src/core/terrain-access'
import { outsideLinks } from '../../src/simulation/blueprints'
import { neighbours } from '../../src/simulation/inspector'
import { anchor, railBlocks, roadPath } from '../../src/simulation/roads'
import { truckPose } from '../../src/simulation/truck-pose'
import type { SessionWorld } from '../../src/simulation/objectives'
import { buildsOn, type Placement } from '../../src/simulation/world'
import { planet2, planetSpec, smallPlanet } from '../fixtures/planet'
import { put, readyWorld, rows, seamLines, tileOf } from '../fixtures/planet-seam'

// D-115: belts, pipes, roads and rails go over the seams between the charts.
const both = [['Planet 2', planetSpec(planet2())], ['kleiner Planet', planetSpec(smallPlanet())]] as const
const point = (spec: WorldSpec, c: { x: number; z: number }) => {
  const { radius, side } = sphereOf(spec)!, at = atlasSpot(side, (c.x + 0.5) * 4, (c.z + 0.5) * 4)!
  return pointOf(radius, at.face, at.x, 0, at.z)
}
const lay = (w: SessionWorld, line: Placement[]) => line.map((p) => put(w, p.kind, p.x, p.z, p.rotation)!)

it.each(both)('%s: jede Reihe trifft jenseits der Naht ihr Gegenstück, und zurück geht es auf demselben Weg', (_, spec) => {
  let over = 0
  const met = new Set<string>()
  for (const c of rows(spec)) {
    const to = nextCell(spec, c.x, c.z, c.dir)
    if (tileOf(spec, to) === tileOf(spec, c)) {
      // Only in the corner, where the way runs along another seam, does a row end without a counterpart.
      expect(seamCell(spec, to.x, to.z)).toBe(false)
      continue
    }
    over++
    expect(seamCell(spec, to.x, to.z)).toBe(true)
    expect(nextCell(spec, to.x, to.z, (to.dir + 2) % 4)).toEqual({ x: c.x, z: c.z, dir: (c.dir + 2) % 4 })
    const a = point(spec, c), b = point(spec, to)
    expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])).toBeLessThan(4 * 3.2)
    met.add(to.x + ',' + to.z + ',' + to.dir)
  }
  expect(met.size).toBe(over)
  expect(over).toBeGreaterThan(24 * 0.8 * groundOf(spec).radius * 1.4 / 4)
})

it.each(both)('%s: bis an die Naht reicht nur, was in Linien gebaut wird', (_, spec) => {
  const edge = rows(spec).filter((c) => !planetCell(spec, c.x, c.z))
  expect(edge.length).toBeGreaterThan(0)
  for (const c of edge) {
    expect(buildsOn(spec, 'belt', c.x, c.z) && buildsOn(spec, 'road', c.x, c.z)).toBe(true)
    expect(buildsOn(spec, 'smelter', c.x, c.z) || buildsOn(spec, 'curve', c.x, c.z)).toBe(false)
  }
  const w = readyWorld(spec), c = edge[0]!
  w.inventory = w.buildCost('storage', { x: c.x, z: c.z })
  expect(w.check({ kind: 'storage', x: c.x, z: c.z, rotation: 0, left: false }, { x: c.x, z: c.z, range: 3, px: c.x * 4 - 3, pz: c.z * 4 - 3 })).toBe('seam')
})

it.each(both)('%s: ein Band trägt Ware über die Naht, auch nach dem Laden', (_, spec) => {
  // The classic rules, where belts run without power
  let w = readyWorld(spec, true)
  const line = seamLines(spec, w, 'belt')[0]!,
    belts = lay(w, line.slice(0, -1)),
    end = line.at(-1)!,
    store = put(w, 'storage', end.x, end.z, end.rotation)!
  expect(belts.every(Boolean) && Boolean(store)).toBe(true)
  expect(tileOf(spec, line[0]!)).not.toBe(tileOf(spec, end))
  expect(neighbours(w, store).feeds).toHaveLength(0)
  const from = line[0]!, back = nextCell(spec, from.x, from.z, (from.rotation + 2) % 4),
    source = put(w, 'storage', back.x, back.z, from.rotation)
  if (source) source.outlet = 'iron_ore'
  if (source) expect(neighbours(w, store).feeds.map((n) => n.building.id)).toEqual([source.id])
  belts[0]!.slots[0] = 'iron_ore'
  for (let i = 0; i < 20; i++) w.step()
  w = decode(encode(w, spawnPose(spec))).world
  for (let i = 0; i < 200; i++) w.step()
  expect(w.buildings.get(store.id)!.input.iron_ore).toBe(1)
})

it.each(both)('%s: Rohre, Gleise und Straßen hängen über die Naht zusammen', (_, spec) => {
  const w = readyWorld(spec)
  const pipes = lay(w, seamLines(spec, w, 'pipe')[0]!)
  expect(w.fluidNetworks().map((n) => new Set(n.endpoints.map((e) => e.b.id)).size)).toEqual([pipes.length])
  const rails = lay(w, seamLines(spec, w, 'rail_track')[0]!), net = railBlocks(w).net
  expect(net.size).toBe(rails.length)
  expect(new Set(net.values()).size).toBe(1)
  const cable = seamLines(spec, w, 'belt', 3)[0]!, [p, q] = [cable[0]!, cable.at(-1)!].map((c) => put(w, 'power_pole', c.x, c.z, 0)!)
  w.inventory = { copper_wire: 60 }
  expect(w.connect(p!.id, q!.id, 3)).toBe('ok')
  // Two depots at the ends of a road
  const n = catalog.freight_depot.size
  for (const line of seamLines(spec, w, 'road', 8)) {
    const before = [...w.buildings.keys()].length,
      depot = (c: Placement) => {
        for (let r = 0; r < 4; r++) for (let x = c.x - n; x <= c.x + n; x++) for (let z = c.z - n; z <= c.z + n; z++) {
          const at = anchor({ kind: 'freight_depot', x, z, rotation: r, left: false })
          if (at.x === c.x && at.z === c.z) { const b = put(w, 'freight_depot', x, z, r); if (b) return b }
        }
        return null
      },
      road = lay(w, line), a = depot(line[0]!), b = a && depot(line.at(-1)!)
    if (!road.every(Boolean) || !a || !b) { for (const q of [...w.buildings.values()].slice(before)) w.demolish(q.id, 0); continue }
    const path = roadPath(w, a, b)!
    expect(path).toHaveLength(line.length)
    expect(path.map((c) => tileOf(spec, c)).filter((t, i, all) => i && t !== all[i - 1])).toHaveLength(1)
    // A truck on its way back drives evenly over the seam, nose first.
    w.routes.push({ id: 1, source: a.id, destination: b.id } as never)
    const truck = { id: 1, route: 1, order: null, departureTick: 0, arrivalTick: 1000 } as never,
      { radius, side } = sphereOf(spec)!,
      poses = Array.from({ length: 101 }, (_, i) => {
        const p = truckPose(w, truck, i * 10), at = atlasSpot(side, p.x * 4, p.z * 4)!, f = frameAt(radius, at.face, at.x, at.z), l = Math.hypot(p.dx, p.dz)
        return { at: pointOf(radius, at.face, at.x, 0, at.z), nose: [0, 1, 2].map((k) => (f.u[k]! * p.dx + f.v[k]! * p.dz) / l) }
      }),
      mean = ((line.length - 1) * 4) / 100
    poses.slice(1).forEach((p, i) => {
      const step = p.at.map((c, k) => c - poses[i]!.at[k]!), way = Math.hypot(...step)
      expect(way).toBeGreaterThan(mean * 0.7)
      expect(way).toBeLessThan(mean * 3.3)
      expect(step.reduce((n, c, k) => n + c * p.nose[k]!, 0) / way).toBeGreaterThan(0.8)
    })
    return
  }
  throw Error('Kein Platz für zwei Depots an einer Naht')
})

it.each(both)('%s: eine eingefügte Gruppe meldet den Anschluss jenseits der Naht', (_, spec) => {
  for (const kind of ['belt', 'pipe'] as const) {
    const w = readyWorld(spec), line = seamLines(spec, w, kind)[0]!, half = line.length / 2,
      far = put(w, kind, line[half]!.x, line[half]!.z, line[half]!.rotation)!
    expect(tileOf(spec, line[half - 1]!)).not.toBe(tileOf(spec, far))
    expect(outsideLinks(w, [line[half - 1]!]).map((b) => b.id), kind).toEqual([far.id])
    expect(outsideLinks(w, [line[half - 2]!]), kind).toEqual([])
  }
})
