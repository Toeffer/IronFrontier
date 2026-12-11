import { deposits } from '../core/terrain'
import { recipes, type Bag, type Item, type Recipe } from '../data/catalog'
import { fluidLimits, isFluid, type Fluid, type FluidBag } from '../data/fluids'

const rawItems = new Set<Item>(deposits.map((d) => d.item))
const recipeIds = Object.keys(recipes) as Recipe[]
export type Material = Item | Fluid
type Demand = Partial<Record<Material, number>>
type RecipeDef = (typeof recipes)[Recipe]
const inputs = (r: RecipeDef): Demand => ({ ...r.input, ...r.fluidIn })
const outputs = (r: RecipeDef): Demand => ({ ...r.output, ...r.fluidOut })
const defaultFluidProducer: Partial<Record<Fluid, Recipe>> = {
  light_oil: 'refine_crude',
  heavy_oil: 'refine_crude',
  fuel: 'make_fuel',
  residue: 'make_plastic',
  acid: 'make_acid',
}

// Public rates are pieces/min or L/min; recipe arithmetic uses pieces and mL.
export function plan(target: Material, perMin: number, choice: Partial<Record<Material, Recipe>> = {}) {
  for (const [material, id] of Object.entries(choice))
    if (!id || !Object.hasOwn(recipes, id) || !Object.hasOwn(outputs(recipes[id]), material))
      throw Error('Rezept ' + id + ' erzeugt ' + material + ' nicht')
  // Default producer: the first recipe whose first output is the item (D-28).
  const producer = (material: Material) =>
    choice[material] ?? (isFluid(material)
      ? defaultFluidProducer[material]
      : recipeIds.find((id) => Object.keys(recipes[id].output)[0] === material))

  // Reverse post-order puts the target first and every item before its inputs.
  const order: Material[] = [],
    state = new Map<Material, 'open' | 'done'>()
  const visit = (material: Material) => {
    const s = state.get(material)
    if (s === 'done') return
    if (s === 'open') throw Error('Zyklus im Rezeptgraph')
    state.set(material, 'open')
    const id = producer(material)
    if (id) for (const input of Object.keys(inputs(recipes[id])) as Material[]) visit(input)
    state.set(material, 'done')
    order.push(material)
  }
  visit(target)
  order.reverse()

  const demand: Demand = { [target]: perMin * (isFluid(target) ? 1000 : 1) },
    machines: { recipe: Recipe; count: number }[] = [],
    raw: { item: Item; perMin: number; miners: number }[] = [],
    rawFluids: { fluid: Fluid; perMin: number; pumps: number }[] = [],
    byproducts: Bag = {},
    fluidByproducts: FluidBag = {},
    external: Bag = {},
    externalFluids: FluidBag = {}
  for (const material of order) {
    const want = demand[material] ?? 0,
      id = producer(material)
    if (!id) {
      if (material === 'water' || material === 'crude_oil')
        rawFluids.push({ fluid: material, perMin: want / 1000, pumps: want / (fluidLimits.pump * 600) })
      else if (isFluid(material)) externalFluids[material] = want / 1000
      else if (rawItems.has(material)) raw.push({ item: material, perMin: want, miners: want / 30 })
      else if (want) external[material] = want
      continue
    }
    const r = recipes[id],
      needed = inputs(r),
      made = outputs(r),
      jobs = want / made[material]!
    machines.push({ recipe: id, count: (jobs * r.ticks) / 600 })
    for (const input of Object.keys(needed) as Material[])
      demand[input] = (demand[input] ?? 0) + jobs * needed[input]!
    for (const output of Object.keys(made) as Material[]) {
      if (output === material) continue
      const count = jobs * made[output]!
      if (isFluid(output)) fluidByproducts[output] = (fluidByproducts[output] ?? 0) + count / 1000
      else byproducts[output] = (byproducts[output] ?? 0) + count
    }
  }
  return { machines, raw, rawFluids, byproducts, fluidByproducts, external, externalFluids }
}
