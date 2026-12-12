import { WIDTH } from '../core/terrain'
import { directions, toWorld, type Building, type Placement, type World } from './world'

type Cell = { x: number; z: number }

// D-49: the depot connection is the cell in front of the vehicle bay (front-left cell, u 0 / v 1).
export function anchor(d: Placement): Cell {
  const c = toWorld(d, 0, 1),
    [dx, dz] = directions[d.rotation]
  return { x: c.x + dx, z: c.z + dz }
}

// Roads are flat, so the player walks over them; every other building blocks the way (D-49).
export function blocksWalk(b: Building | undefined) {
  return Boolean(b) && b!.kind !== 'road'
}

export function steps(path: Cell[]) {
  return path.length - 1
}

// Shortest road between two depot connections, cached until the next change to the world (D-49).
const cache = new WeakMap<World, { revision: number; paths: Map<string, Cell[] | null> }>()

export function roadPath(w: World, from: Building, to: Building): Cell[] | null {
  let entry = cache.get(w)
  if (!entry || entry.revision !== w.revision) cache.set(w, (entry = { revision: w.revision, paths: new Map() }))
  const key = from.id + '>' + to.id
  if (!entry.paths.has(key)) entry.paths.set(key, search(w, anchor(from), anchor(to)))
  return entry.paths.get(key)!
}

// Breadth-first search over road cells; neighbours in direction order.
function search(w: World, start: Cell, end: Cell): Cell[] | null {
  const road = (c: Cell) => w.at(c.x, c.z)?.kind === 'road'
  if (!road(start) || !road(end)) return null
  const index = (c: Cell) => c.z * WIDTH + c.x,
    parent = new Map<number, number>([[index(start), -1]]),
    queue = [start]
  for (let i = 0; i < queue.length && !parent.has(index(end)); i++) {
    const c = queue[i]
    for (const [dx, dz] of directions) {
      const n = { x: c.x + dx, z: c.z + dz }
      if (!road(n) || parent.has(index(n))) continue
      parent.set(index(n), index(c))
      queue.push(n)
    }
  }
  if (!parent.has(index(end))) return null
  const path: Cell[] = []
  for (let i = index(end); i >= 0; i = parent.get(i)!) path.unshift({ x: i % WIDTH, z: Math.floor(i / WIDTH) })
  return path.length > 1 ? path : null
}
