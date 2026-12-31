import { ore } from '../core/terrain-access'
import { regionOf, type Region } from '../data/regions'
import type { WorldSpec } from '../core/world-spec'
import { add, catalog, items, total, type Bag, type Item, type Kind, type Recipe } from '../data/catalog'
import { addFluid, fluids, pumpFluid, type Fluid, type FluidBag } from '../data/fluids'
import type { Factory } from './production'
import type { Building } from './world'

export const windows = [600, 3000] as const
export type StatWindow = (typeof windows)[number]
// V0.9 (D-61): region counts the ledger entries and buildings of one region; the regions add up to the whole.
export type StatFilter = { kind?: Kind; item?: Item; fluid?: Fluid; region?: Region }

// Buildings with a working state: the machine table and every warning list use the same set.
export const monitored = (kind: Kind) =>
  (catalog[kind].mw > 0 && kind !== 'research_lab') || ['reactor', 'generator', 'coal_generator', 'fuel_miner'].includes(kind)

// Ledger counts become rates per minute (600 ticks). span is the observed part of the window.
export function statistics(w: Factory, window: StatWindow, filter: StatFilter = {}, status = (b: Building) => w.status(b)) {
  const recipes = w.recipes
  const spec: WorldSpec = w.spec
  const observed = w.ledgerStart === null ? 0 : w.tick - w.ledgerStart
  const span = Math.min(window, observed)
  const rate = (count: number) => (span ? (count * 600) / span : 0)
  const entries = w.ledger.filter(
    (e) => e.tick > w.tick - window && (!filter.kind || e.kind === filter.kind) && (!filter.region || e.region === filter.region),
  )
  const made: Bag = {},
    used: Bag = {},
    fluidMade: FluidBag = {},
    fluidUsed: FluidBag = {}
  for (const e of entries) {
    // Unpacking at a hub releases previously produced goods. Only a
    // manufacturing job counts as production of food or consumer goods.
    if (e.kind !== 'supply_hub') add(made, e.output)
    add(used, e.consumed)
    if (e.fluidOut) addFluid(fluidMade, e.fluidOut)
    if (e.fluidIn) addFluid(fluidUsed, e.fluidIn)
  }
  const itemRows = items
    .filter((k) => !filter.fluid && (!filter.item || k === filter.item) && (made[k] || used[k]))
    .map((k) => ({ item: k, produced: rate(made[k] ?? 0), consumed: rate(used[k] ?? 0) }))
  const building = w.sorted().filter((b) => !filter.region || regionOf(b.x, b.z, spec) === filter.region)
  const fluidStock: FluidBag = {}
  for (const b of building) {
    if (filter.kind && b.kind !== filter.kind) continue
    if (b.fluid) addFluid(fluidStock, b.fluid)
    if (b.job?.fluid) addFluid(fluidStock, b.job.fluid)
  }
  const involves = (r: (typeof recipes)[Recipe]) =>
    (!filter.item || r.input[filter.item] || r.output[filter.item]) &&
    (!filter.fluid || r.fluidIn[filter.fluid] || r.fluidOut[filter.fluid])
  const byRecipe = new Map<Recipe, typeof building>()
  for (const b of building)
    if (b.recipe && (!filter.kind || b.kind === filter.kind))
      byRecipe.set(b.recipe, [...(byRecipe.get(b.recipe) ?? []), b])
  const recipeRows = (Object.keys(recipes) as Recipe[])
    .filter((id) => byRecipe.has(id) && involves(recipes[id]))
    .map((id) => {
      const r = recipes[id],
        main = Object.keys(r.output)[0] as Item,
        list = byRecipe.get(id)!,
        states: Record<string, number> = {}
      for (const b of list) {
        const s = status(b)
        states[s] = (states[s] ?? 0) + 1
      }
      const completed = entries.filter((e) => e.recipe === id).length
      const perMin = (amount: number) => ({
        target: (list.length * amount * 600) / r.ticks,
        actual: rate(completed * amount),
      })
      return {
        recipe: id,
        machines: list.length,
        ...perMin(r.output[main] ?? 0),
        fluidRates: (Object.keys(r.fluidOut) as Fluid[]).map((fluid) => ({
          fluid,
          ...perMin(r.fluidOut[fluid]! / 1000),
        })),
        states,
      }
    })

  const madeBy = new Map<number, number>()
  const fluidBy = new Map<number, FluidBag>()
  for (const e of entries) {
    madeBy.set(e.id, (madeBy.get(e.id) ?? 0) + total(e.output))
    if (e.fluidOut && Object.keys(e.fluidOut).length) {
      const bag = fluidBy.get(e.id) ?? {}
      addFluid(bag, e.fluidOut)
      fluidBy.set(e.id, bag)
    }
  }
  for (const { id, fluid, ml, region } of w.pumpProduction(window, filter.kind)) {
    if (filter.region && region !== filter.region) continue
    addFluid(fluidMade, { [fluid]: ml })
    fluidBy.set(id, { [fluid]: ml })
  }
  const fluidRows = fluids
    .filter((f) => !filter.item && (!filter.fluid || f === filter.fluid) &&
      (fluidMade[f] || fluidUsed[f] || fluidStock[f]))
    .map((fluid) => {
      const made = fluidMade[fluid] ?? 0, used = fluidUsed[fluid] ?? 0
      return {
        fluid,
        produced: rate(made / 1000),
        consumed: rate(used / 1000),
        balance: rate((made - used) / 1000),
        stockMl: fluidStock[fluid] ?? 0,
      }
    })
  const machines = building
    .filter((b) => monitored(b.kind))
    .filter((b) => {
      if (filter.kind && b.kind !== filter.kind) return false
      if (!filter.item && !filter.fluid) return true
      if (filter.item && (w.fuelItem(b) ?? (b.kind === 'fuel_miner' ? 'biomass' : null)) === filter.item) return true
      if (b.kind === 'miner' || b.kind === 'fuel_miner') return Boolean(filter.item && ore(spec, b.x, b.z) === filter.item)
      if (b.kind === 'reactor' && filter.item) return filter.item === 'nuclear_fuel' || filter.item === 'spent_fuel'
      if (filter.fluid && pumpFluid[b.kind] === filter.fluid) return true
      return Boolean(b.recipe && involves(recipes[b.recipe]))
    })
    .map((b) => ({
      id: b.id,
      kind: b.kind,
      recipe: b.recipe,
      status: status(b),
      // null: the Kleinminer runs without electricity.
      powered: b.kind === 'fuel_miner' ? null : b.kind === 'reactor' ? Boolean(w.grid(b)?.ready.includes(b))
        : b.kind === 'generator' || b.kind === 'coal_generator' ? w.status(b) === 'Liefert Strom' : w.powered(b),
      input: { ...b.input },
      output: { ...b.output },
      actual: rate(madeBy.get(b.id) ?? 0),
      fluid: { ...b.fluid },
      fluidRates: Object.entries(fluidBy.get(b.id) ??
        (pumpFluid[b.kind] ? { [pumpFluid[b.kind]!]: 0 } : {})).map(([fluid, ml]) => ({
        fluid: fluid as Fluid, actual: rate(ml / 1000),
      })),
    }))

  return {
    window,
    observed,
    warming: observed < window,
    items: itemRows,
    fluids: fluidRows,
    recipes: recipeRows,
    machines,
  }
}
