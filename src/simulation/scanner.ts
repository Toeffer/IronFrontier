import { deposits, CELL, TERRAIN_VERSION } from '../core/terrain'
import type { Item } from '../data/catalog'

export const scanned: Item[] = ['iron_ore', 'copper_ore', 'coal', 'limestone']
const points = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW']
export type Scan = { item: Item; metres: number; direction: string }

// North is +z: the overview camera pitches down with yaw 0, so the top of the map is +z and the right edge is +x (east).
// Input x/z in metres; deposit cells are CELL metres wide and measured from their centre.
// Built-over cells (D-03) are skipped; metres is Infinity when every cell of a resource is taken.
export function scan(
  x: number,
  z: number,
  free: (x: number, z: number) => boolean = () => true,
  version = TERRAIN_VERSION,
): Scan[] {
  return scanned.map((item) => {
    let best = { dx: 0, dz: 0, distance: Infinity }
    for (const d of deposits)
      if (d.item === item && d.since <= version)
        for (const [cx, cz] of d.cells) {
          if (!free(cx, cz)) continue
          const dx = (cx + 0.5) * CELL - x,
            dz = (cz + 0.5) * CELL - z,
            distance = Math.hypot(dx, dz)
          if (distance < best.distance) best = { dx, dz, distance }
        }
    const sector = Math.round((Math.atan2(best.dx, best.dz) * 4) / Math.PI)
    return {
      item,
      metres: Math.round(best.distance),
      direction: points[(sector + 8) % 8],
    }
  })
}
