import { natural } from '../core/world-spec'
import { deposits, fluidDeposits, TERRAIN_VERSION } from '../core/terrain'
import { deposits as worldDeposits, waterCell } from '../core/terrain-access'
import { catalog, items, names, type Item } from '../data/catalog'
import { fluidNames, fluids, type Fluid } from '../data/fluids'
import { regionOf, type Region } from '../data/regions'
import { isDepot } from '../data/vehicles'
import type { SessionWorld } from './objectives'
import { missingSettlementRoutes } from './settlement'
import { statistics } from './statistics'
import type { World } from './world'

const rawItems = items.filter((k) => deposits.some((d) => d.item === k)),
  rawFluids = fluids.filter((f) => fluidDeposits.some((d) => d.fluid === f))

// V0.10 H02: where a resource lies, per world. The legacy map lists its fixed deposits; a new world only what the player
// knows (G00): known deposits, known oil and seen water; the test grid lists nothing.
const waterSeen = new WeakMap<object, { revealed: number; regions: Set<Region> }>()
export function sourceRegions(w: World, material: Item | Fluid): Set<Region> {
  const found = new Set<Region>()
  if (w.spec.generator === 'terrain') {
    for (const d of [...deposits.filter((d) => d.item === material), ...fluidDeposits.filter((d) => d.fluid === material)])
      if (d.since <= TERRAIN_VERSION) for (const [x, z] of d.cells) found.add(regionOf(x, z, w.spec))
  } else if (natural(w.spec)) {
    if (material === 'crude_oil') for (const c of w.exploration.knownOil()) found.add(regionOf(c.x, c.z, w.spec))
    else if (material === 'water') {
      const hit = waterSeen.get(w.exploration)
      if (hit?.revealed === w.exploration.revealedCount) return hit.regions
      for (let z = 0; z < w.spec.depth; z++)
        for (let x = 0; x < w.spec.width; x++) {
          if (!w.exploration.seen(x, z)) continue
          const r = regionOf(x, z, w.spec)
          if (!found.has(r) && waterCell(w.spec, x, z)) found.add(r)
        }
      waterSeen.set(w.exploration, { revealed: w.exploration.revealedCount, regions: found })
    } else
      for (const d of worldDeposits(w.spec))
        if (d.item === material && w.exploration.depositState(d.id) !== 'unknown')
          for (const f of d.fields) found.add(regionOf(f.x, f.z, w.spec))
  }
  return found
}

// V0.9 (D-63): the planetary overview of one region as plain data. The sums are per region; the grids stay global (D-61).
// V0.9 (D-64): a region with a settlement also gets its population and the goods without a supply route.
export function regionOverview(w: SessionWorld, region: Region) {
  const inRegion = (x: number, z: number) => regionOf(x, z, w.spec) === region
  const own = w.sorted().filter((b) => inRegion(b.x, b.z))
  const settlement = w.settlements.find((s) => s.region === region)
  let generation = 0,
    demand = 0
  for (const b of own) {
    if (b.kind === 'generator' || b.kind === 'coal_generator' || b.kind === 'reactor') generation += w.generationCapacity(b)
    if (catalog[b.kind].mw > 0 && !w.blocked(b)) demand += w.loadOf(b)
  }
  return {
    resources: [...rawItems.filter((k) => sourceRegions(w, k).has(region)).map((k) => names[k]), ...rawFluids.filter((f) => sourceRegions(w, f).has(region)).map((f) => fluidNames[f])],
    buildings: own.length,
    depots: own.filter((b) => isDepot(b.kind)).length,
    stations: own.filter((b) => b.kind === 'rail_station').length,
    goods: statistics(w, 3000, { region })
      .items.filter((r) => r.produced > 0)
      .sort((a, b) => b.produced - a.produced)
      .slice(0, 3)
      .map((r) => ({ label: names[r.item], perMin: Math.round(r.produced * 10) / 10 })),
    power: { generation, demand, spec: w.energySpec },
    settlement: settlement ? { population: settlement.population, missing: missingSettlementRoutes(w, settlement).map((g) => names[g]) } : null,
  }
}
export type RegionOverview = ReturnType<typeof regionOverview>
