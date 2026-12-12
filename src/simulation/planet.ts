import { deposits, fluidDeposits, TERRAIN_VERSION } from '../core/terrain'
import { catalog, items, limits, names, type Item } from '../data/catalog'
import { fluidNames, fluids, type Fluid } from '../data/fluids'
import { regionOf, type Region } from '../data/regions'
import { isDepot } from '../data/vehicles'
import { reactorMW } from './energy'
import { supplies, type Factory } from './production'
import { statistics } from './statistics'

// V0.9 (D-63): the planetary overview of one region as plain data. The sums are per region; the grids stay global (D-61).
export function regionOverview(w: Factory, region: Region) {
  const inRegion = (x: number, z: number) => regionOf(x, z) === region
  const ores = new Set<Item>(),
    liquids = new Set<Fluid>()
  for (const d of deposits) if (d.since <= TERRAIN_VERSION && d.cells.some(([x, z]) => inRegion(x, z))) ores.add(d.item)
  for (const d of fluidDeposits) if (d.since <= TERRAIN_VERSION && d.cells.some(([x, z]) => inRegion(x, z))) liquids.add(d.fluid)
  const own = w.sorted().filter((b) => inRegion(b.x, b.z))
  let generation = 0,
    demand = 0
  for (const b of own) {
    if (supplies(b) && (b.kind === 'generator' || b.kind === 'coal_generator')) generation += limits.power
    else if (b.kind === 'reactor' && w.grid(b)?.ready.includes(b)) generation += reactorMW
    if (catalog[b.kind].mw > 0 && !w.blocked(b)) demand += catalog[b.kind].mw
  }
  return {
    resources: [...items.filter((k) => ores.has(k)).map((k) => names[k]), ...fluids.filter((f) => liquids.has(f)).map((f) => fluidNames[f])],
    buildings: own.length,
    depots: own.filter((b) => isDepot(b.kind)).length,
    stations: own.filter((b) => b.kind === 'rail_station').length,
    goods: statistics(w, 3000, { region })
      .items.filter((r) => r.produced > 0)
      .sort((a, b) => b.produced - a.produced)
      .slice(0, 3)
      .map((r) => ({ label: names[r.item], perMin: Math.round(r.produced * 10) / 10 })),
    power: { generation, demand },
  }
}
export type RegionOverview = ReturnType<typeof regionOverview>
