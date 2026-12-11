import { deposits } from '../core/terrain'
import { recipes, type Bag, type Item, type Recipe } from '../data/catalog'

const rawItems = new Set<Item>(deposits.map((d) => d.item))
// Fluid recipes have no item output yet; the planner skips them until the fluid UI (package B).
const recipeIds = (Object.keys(recipes) as Recipe[]).filter(
  (id) =>
    Object.keys(recipes[id].output).length &&
    !Object.keys(recipes[id].fluidIn).length &&
    !Object.keys(recipes[id].fluidOut).length,
)

// Bag values are fractional here: machine counts and rates per minute, not whole items.
export function plan(target: Item, perMin: number, choice: Partial<Record<Item, Recipe>> = {}) {
  for (const [item, id] of Object.entries(choice))
    if (!Object.hasOwn(recipes, id) || !Object.hasOwn(recipes[id as Recipe].output, item))
      throw Error('Rezept ' + id + ' erzeugt ' + item + ' nicht')
  // Default producer: the first recipe whose first output is the item (D-28).
  const producer = (item: Item) =>
    choice[item] ?? recipeIds.find((id) => Object.keys(recipes[id].output)[0] === item)

  // Reverse post-order puts the target first and every item before its inputs.
  const order: Item[] = [],
    state = new Map<Item, 'open' | 'done'>()
  const visit = (item: Item) => {
    const s = state.get(item)
    if (s === 'done') return
    if (s === 'open') throw Error('Zyklus im Rezeptgraph')
    state.set(item, 'open')
    const id = producer(item)
    for (const input of Object.keys(id ? recipes[id].input : {}) as Item[]) visit(input)
    state.set(item, 'done')
    order.push(item)
  }
  visit(target)
  order.reverse()

  const demand: Bag = { [target]: perMin },
    machines: { recipe: Recipe; count: number }[] = [],
    raw: { item: Item; perMin: number; miners: number }[] = [],
    byproducts: Bag = {},
    external: Bag = {}
  for (const item of order) {
    const want = demand[item] ?? 0,
      id = producer(item)
    if (!id) {
      if (rawItems.has(item)) raw.push({ item, perMin: want, miners: want / 30 })
      else if (want) external[item] = want
      continue
    }
    const r = recipes[id],
      jobs = want / r.output[item]!
    machines.push({ recipe: id, count: (jobs * r.ticks) / 600 })
    for (const [k, n] of Object.entries(r.input))
      demand[k as Item] = (demand[k as Item] ?? 0) + jobs * n!
    for (const [k, n] of Object.entries(r.output))
      if (k !== item) byproducts[k as Item] = (byproducts[k as Item] ?? 0) + jobs * n!
  }
  return { machines, raw, byproducts, external }
}
