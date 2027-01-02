import { nextCell } from '../core/planet-ground'
import { cellOf, flatIndex } from '../core/world-spec'
import { catalog } from '../data/catalog'
import { directions, toWorld, type Building, type Placement, type World } from './world'

type Cell = { x: number; z: number }

// D-49/D-50: the depot connection is the cell in front of the front-left cell of the depot (u 0, v size - 1).
export function anchor(d: Placement): Cell {
  const c = toWorld(d, 0, catalog[d.kind].size - 1),
    [dx, dz] = directions[d.rotation]
  return { x: c.x + dx, z: c.z + dz }
}

// Roads and rails are flat, so the player walks over them; every other building blocks the way (D-49, D-50).
export function blocksWalk(b: Building | undefined) {
  return Boolean(b) && b!.kind !== 'road' && b!.kind !== 'rail_track' && b!.kind !== 'rail_crossing' && b!.kind !== 'rail_signal' && b!.kind !== 'stairs'
}

export function steps(path: Cell[]) {
  return path.length - 1
}

// D-50: a crossing belongs to both networks; road routes walk roads, rail routes walk tracks.
const networks = {
  road: new Set<string>(['road', 'rail_crossing']),
  rail: new Set<string>(['rail_track', 'rail_crossing', 'rail_signal']),
}

// Shortest road or rail between two depot connections, cached until the next change to the world (D-49).
const cache = new WeakMap<World, { revision: number; paths: Map<string, Cell[] | null> }>()

export function roadPath(w: World, from: Building, to: Building): Cell[] | null {
  let entry = cache.get(w)
  if (!entry || entry.revision !== w.revision) cache.set(w, (entry = { revision: w.revision, paths: new Map() }))
  const key = from.id + '>' + to.id
  if (!entry.paths.has(key)) entry.paths.set(key, search(w, anchor(from), anchor(to), networks[from.kind === 'rail_station' ? 'rail' : 'road']))
  return entry.paths.get(key)!
}

// 0.9.9-B (D-74): signals cut a rail network into blocks; a signal cell is a block of its own. Per rail cell
// (flat key of the world spec): its network and its block; signalled holds the networks with at least one signal.
type Blocks = { revision: number; net: Map<number, number>; block: Map<number, number>; signalled: Set<number> }
const blockCache = new WeakMap<World, Blocks>()

export function railBlocks(w: World): Blocks {
  const cached = blockCache.get(w)
  if (cached && cached.revision === w.revision) return cached
  const e: Blocks = { revision: w.revision, net: new Map(), block: new Map(), signalled: new Set() }
  const kind = (i: number) => { const c = cellOf(w.spec, i); return c ? w.at(c.x, c.z)?.kind ?? '' : '' }
  const fill = (map: Map<number, number>, start: number, id: number, joins: (i: number) => boolean) => {
    const queue = [start]
    map.set(start, id)
    for (let q = 0; q < queue.length; q++) {
      const c = queue[q], { x, z } = cellOf(w.spec, c)!
      for (let dir = 0; dir < 4; dir++) {
        const to = nextCell(w.spec, x, z, dir),
          n = flatIndex(w.spec, 0, to.x, to.z)
        if (n === null || map.has(n) || !joins(n)) continue
        map.set(n, id)
        queue.push(n)
      }
    }
  }
  const cells = [...w.buildings.values()].filter((b) => networks.rail.has(b.kind)).map((b) => flatIndex(w.spec, 0, b.x, b.z)!).sort((a, b) => a - b)
  for (const c of cells) {
    if (!e.net.has(c)) fill(e.net, c, c, (i) => networks.rail.has(kind(i)))
    if (kind(c) === 'rail_signal') e.signalled.add(e.net.get(c)!)
    if (!e.block.has(c)) {
      if (kind(c) === 'rail_signal') e.block.set(c, c)
      else fill(e.block, c, c, (i) => networks.rail.has(kind(i)) && kind(i) !== 'rail_signal')
    }
  }
  blockCache.set(w, e)
  return e
}

// 0.9.9-B (D-74): whether a rail path lies in a network with a signal.
export function signalled(w: World, path: Cell[]) {
  const e = railBlocks(w)
  return e.signalled.has(e.net.get(flatIndex(w.spec, 0, path[0].x, path[0].z)!) ?? -1)
}

// Breadth-first search over the cells of one network; neighbours in direction order.
function search(w: World, start: Cell, end: Cell, net: Set<string>): Cell[] | null {
  const road = (c: Cell) => net.has(w.at(c.x, c.z)?.kind ?? '')
  if (!road(start) || !road(end)) return null
  const index = (c: Cell) => flatIndex(w.spec, 0, c.x, c.z)!,
    parent = new Map<number, number>([[index(start), -1]]),
    queue = [start]
  for (let i = 0; i < queue.length && !parent.has(index(end)); i++) {
    const c = queue[i]
    for (let dir = 0; dir < 4; dir++) {
      const n = nextCell(w.spec, c.x, c.z, dir)
      if (!road(n) || parent.has(index(n))) continue
      parent.set(index(n), index(c))
      queue.push(n)
    }
  }
  if (!parent.has(index(end))) return null
  const path: Cell[] = []
  for (let i = index(end); i >= 0; i = parent.get(i)!) { const c = cellOf(w.spec, i)!; path.unshift({ x: c.x, z: c.z }) }
  return path.length > 1 ? path : null
}
