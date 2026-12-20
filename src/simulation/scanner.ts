import { deposits, fluidDeposits, CELL, TERRAIN_VERSION } from '../core/terrain'
import { names, type Item } from '../data/catalog'
import { fluidNames, type Fluid } from '../data/fluids'

export const scanned: (Item | Fluid)[] = [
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
]
const points = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW']
export type Scan = { item: Item | Fluid; name: string; metres: number; direction: string }

// North is +z: the overview camera pitches down with yaw 0, so the top of the map is +z and the right edge is +x (east).
// Input x/z in metres; deposit cells are CELL metres wide and measured from their centre.
// Built-over cells (D-03) are skipped; metres is Infinity when every cell of a resource is taken.
export function scan(
  x: number,
  z: number,
  free: (x: number, z: number) => boolean = () => true,
  cellMeters = CELL,
  version = TERRAIN_VERSION,
): Scan[] {
  return scanned.map((item) => {
    let best = { dx: 0, dz: 0, distance: Infinity }
    const cells = [
      ...deposits.filter((d) => d.item === item && d.since <= version),
      ...fluidDeposits.filter((d) => d.fluid === item && d.since <= version),
    ].flatMap((d) => d.cells)
    for (const [cx, cz] of cells) {
      if (!free(cx, cz)) continue
      const dx = (cx + 0.5) * cellMeters - x,
        dz = (cz + 0.5) * cellMeters - z,
        distance = Math.hypot(dx, dz)
      if (distance < best.distance) best = { dx, dz, distance }
    }
    const sector = Math.round((Math.atan2(best.dx, best.dz) * 4) / Math.PI)
    return {
      item,
      name: Object.hasOwn(fluidNames, item) ? fluidNames[item as Fluid] : names[item as Item],
      metres: Math.round(best.distance),
      direction: points[(sector + 8) % 8],
    }
  })
}
