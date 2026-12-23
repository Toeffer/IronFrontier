// V0.10 H02: Startprüfung einer neuen Welt vor dem Anlegen (Kriterien aus E02). „Neue Welt“ bietet dokumentierte
// Startwerte an und nimmt jeden anderen nur, wenn er hier besteht — eine Partie ohne Eisen oder Wasser beginnt nie.
import { FIELD_SIZE, LATE_ITEMS, oilFields, oreFields, START_ITEMS, START_RING_MAX } from './world-deposits'
import { footprintRise, foundationCells, heightAt, isFordCell, isWaterCell, SLOPE_LIMIT, worldBuildable, worldSpawnCell } from './world-terrain'
import { rockCell } from './world-rocks'
import type { WorldSpec } from './world-spec'
import { names } from '../data/catalog'
import { regionOf } from '../data/regions'

const fieldCells = (f: { x: number; z: number }) =>
  Array.from({ length: FIELD_SIZE ** 2 }, (_, i) => ({ x: f.x + (i % FIELD_SIZE), z: f.z + Math.floor(i / FIELD_SIZE) }))

/** null, wenn die Welt spielbar ist; sonst der Grund in Klartext. */
export function startProblem(spec: WorldSpec): string | null {
  const spawn = worldSpawnCell(spec),
    { width, depth } = spec,
    block: { x: number; z: number }[] = []
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) block.push({ x: spawn.x + dx, z: spawn.z + dz })
  if (
    block.some((c) => !worldBuildable(spec, c.x, c.z) || rockCell(spec, c.x, c.z) || isWaterCell(spec, c.x, c.z)) ||
    footprintRise(block, spec.cellMeters, (x, z) => heightAt(spec, x, z)) > SLOPE_LIMIT
  )
    return 'keine ebene Baufläche am Start'
  // Beton gibt es erst nach der ersten Lieferung: Eisen und Kupfer am Start brauchen je zwei Zellen ohne Fundament,
  // für Kleinminer und Miner nebeneinander (Prüfung H01b, D-89). Nur die Heimatregion ist am Anfang offen.
  for (const item of ['iron_ore', 'copper_ore'] as const) {
    let flat = 0
    for (const f of oreFields(spec))
      if (f.item === item && regionOf(f.x, f.z, spec) === 'home' && Math.max(Math.abs(f.x - spawn.x), Math.abs(f.z - spawn.z)) <= START_RING_MAX)
        flat += FIELD_SIZE ** 2 - foundationCells(fieldCells(f), spec.cellMeters, (x, z) => heightAt(spec, x, z))
    if (flat < 2) return names[item] + ' am Start liegt zu steil für Miner ohne Betonfundament'
  }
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
      if (rockCell(spec, nx, nz)) continue
      if (isWaterCell(spec, nx, nz)) {
        open.delete('Wasser')
        if (!isFordCell(spec, nx, nz)) continue
      }
      queue.push(next)
    }
  }
  return open.size ? 'vom Start aus nicht erreichbar: ' + [...open].join(', ') : null
}
