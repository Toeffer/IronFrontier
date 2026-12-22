// V0.10 H02: Startprüfung einer neuen Welt vor dem Anlegen (Kriterien aus E02). „Neue Welt“ bietet dokumentierte
// Startwerte an und nimmt jeden anderen nur, wenn er hier besteht — eine Partie ohne Eisen oder Wasser beginnt nie.
import { LATE_ITEMS, oilFields, oreFields, START_ITEMS } from './world-deposits'
import { footprintRise, heightAt, isFordCell, isWaterCell, SLOPE_LIMIT, worldBuildable, worldSpawnCell } from './world-terrain'
import type { WorldSpec } from './world-spec'
import { names } from '../data/catalog'

/** null, wenn die Welt spielbar ist; sonst der Grund in Klartext. */
export function startProblem(spec: WorldSpec): string | null {
  const spawn = worldSpawnCell(spec),
    { width, depth } = spec,
    block: { x: number; z: number }[] = []
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) block.push({ x: spawn.x + dx, z: spawn.z + dz })
  if (
    block.some((c) => !worldBuildable(spec, c.x, c.z) || isWaterCell(spec, c.x, c.z)) ||
    footprintRise(block, spec.cellMeters, (x, z) => heightAt(spec, x, z)) > SLOPE_LIMIT
  )
    return 'keine ebene Baufläche am Start'
  // Ziele: je Rohstoff irgendein Feld, dazu Öl und Wasser. Die Suche endet, sobald alles zu Fuß erreicht ist.
  const open = new Set<string>([...[...START_ITEMS, ...LATE_ITEMS].map((k) => names[k]), 'Rohöl', 'Wasser']),
    goals = new Map<number, string>()
  for (const f of oreFields(spec)) goals.set(f.z * width + f.x, names[f.item])
  for (const f of oilFields(spec)) goals.set(f.z * width + f.x, 'Rohöl')
  const seen = new Uint8Array(width * depth),
    queue = [spawn.z * width + spawn.x]
  seen[queue[0]] = 1
  for (let i = 0; i < queue.length && open.size; i++) {
    const key = queue[i],
      x = key % width,
      z = Math.floor(key / width),
      goal = goals.get(key)
    if (goal) open.delete(goal)
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx,
        nz = z + dz,
        next = nz * width + nx
      if (nx < 0 || nz < 0 || nx >= width || nz >= depth || seen[next]) continue
      seen[next] = 1
      if (isWaterCell(spec, nx, nz)) {
        open.delete('Wasser')
        if (!isFordCell(spec, nx, nz)) continue
      }
      queue.push(next)
    }
  }
  return open.size ? 'vom Start aus nicht erreichbar: ' + [...open].join(', ') : null
}
