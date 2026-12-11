import { ore } from '../core/terrain'
import { add, catalog, items, recipes, total, type Bag, type Item, type Kind, type Recipe } from '../data/catalog'
import type { Factory } from './production'

export const windows = [600, 3000] as const
export type StatWindow = (typeof windows)[number]
export type StatFilter = { kind?: Kind; item?: Item }

// Ledger counts become rates per minute (600 ticks). span is the observed part of the window.
export function statistics(w: Factory, window: StatWindow, filter: StatFilter = {}) {
  const observed = w.ledgerStart === null ? 0 : w.tick - w.ledgerStart
  const span = Math.min(window, observed)
  const rate = (count: number) => (span ? (count * 600) / span : 0)
  const entries = w.ledger.filter(
    (e) => e.tick > w.tick - window && (!filter.kind || e.kind === filter.kind),
  )
  const made: Bag = {},
    used: Bag = {}
  for (const e of entries) {
    add(made, e.output)
    add(used, e.consumed)
  }
  const itemRows = items
    .filter((k) => (!filter.item || k === filter.item) && (made[k] || used[k]))
    .map((k) => ({ item: k, produced: rate(made[k] ?? 0), consumed: rate(used[k] ?? 0) }))

  const building = w.sorted()
  const byRecipe = new Map<Recipe, typeof building>()
  for (const b of building)
    if (b.recipe && (!filter.kind || b.kind === filter.kind))
      byRecipe.set(b.recipe, [...(byRecipe.get(b.recipe) ?? []), b])
  // Fluid recipes have no item output yet; their rates come with the fluid UI (package B).
  const recipeRows = (Object.keys(recipes) as Recipe[])
    .filter(
      (id) =>
        Object.keys(recipes[id].output).length &&
        !Object.keys(recipes[id].fluidIn).length &&
        !Object.keys(recipes[id].fluidOut).length &&
        byRecipe.has(id),
    )
    .filter((id) => !filter.item || recipes[id].input[filter.item] || recipes[id].output[filter.item])
    .map((id) => {
      const r = recipes[id],
        main = Object.keys(r.output)[0] as Item,
        list = byRecipe.get(id)!,
        states: Record<string, number> = {}
      for (const b of list) {
        const s = w.status(b)
        states[s] = (states[s] ?? 0) + 1
      }
      const actual = entries
        .filter((e) => e.recipe === id)
        .reduce((n, e) => n + (e.output[main] ?? 0), 0)
      return {
        recipe: id,
        machines: list.length,
        target: (list.length * (r.output[main] ?? 0) * 600) / r.ticks,
        actual: rate(actual),
        states,
      }
    })

  const madeBy = new Map<number, number>()
  for (const e of entries) madeBy.set(e.id, (madeBy.get(e.id) ?? 0) + total(e.output))
  const machines = building
    .filter((b) => catalog[b.kind].mw > 0 && b.kind !== 'research_lab')
    .filter((b) => {
      if (filter.kind && b.kind !== filter.kind) return false
      if (!filter.item) return true
      if (b.kind === 'miner') return ore(b.x, b.z) === filter.item
      const r = b.recipe ? recipes[b.recipe] : null
      return Boolean(r && (r.input[filter.item] || r.output[filter.item]))
    })
    .map((b) => ({
      id: b.id,
      kind: b.kind,
      recipe: b.recipe,
      status: w.status(b),
      powered: w.powered(b),
      input: { ...b.input },
      output: { ...b.output },
      actual: rate(madeBy.get(b.id) ?? 0),
    }))

  return {
    window,
    observed,
    warming: observed < window,
    items: itemRows,
    recipes: recipeRows,
    machines,
  }
}
