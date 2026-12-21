import { deposits as legacyDeposits } from '../core/terrain'
import { deposits } from '../core/terrain-access'
import type { StockBook } from './deposits'
import type { Exploration } from './exploration'
import type { WorldSpec } from '../core/world-spec'
import { catalog, limits, recipes, type Bag, type Item, type Kind, type Recipe } from '../data/catalog'
import { implemented } from '../data/tech'
import { fluidLimits, isFluid, type Fluid, type FluidBag } from '../data/fluids'

const rawItems = new Set<Item>(legacyDeposits.map((d) => d.item))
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
  // V0.8 (D-59): the treatment plant is the only producer of potable water.
  potable_water: 'treat_water',
}

// Default producer: the first recipe whose first output is the item (D-28).
export function defaultRecipe(material: Material, recipeBook = recipes): Recipe | undefined {
  return isFluid(material)
    ? defaultFluidProducer[material]
    : recipeIds.find((id) => Object.keys(recipeBook[id].output)[0] === material)
}

// Materials with at least two released recipes; the planner offers a choice for each.
export function alternatives(recipeBook = recipes) {
  const result: Partial<Record<Material, Recipe[]>> = {}
  for (const id of recipeIds) {
    const r = recipeBook[id]
    if (r.unlock && !implemented.includes(r.unlock)) continue
    for (const material of Object.keys(outputs(r)) as Material[]) (result[material] ??= []).push(id)
  }
  for (const material of Object.keys(result) as Material[]) if (result[material]!.length < 2) delete result[material]
  return result
}

// Public rates are pieces/min or L/min; recipe arithmetic uses pieces and mL.
// site: power per kind, generator size and miner output of the rules profile (D-75, D-76); the defaults are the legacy values.
export function plan(target: Material, perMin: number, choice: Partial<Record<Material, Recipe>> = {}, recipeBook = recipes,
  site = { power: (kind: Kind) => catalog[kind].mw as number, generator: limits.power as number, minerPerMin: 30 }) {
  for (const [material, id] of Object.entries(choice))
    if (!id || !Object.hasOwn(recipeBook, id) || !Object.hasOwn(outputs(recipeBook[id]), material))
      throw Error('Rezept ' + id + ' erzeugt ' + material + ' nicht')
  const producer = (material: Material) => choice[material] ?? defaultRecipe(material, recipeBook)

  // Reverse post-order puts the target first and every item before its inputs.
  const order: Material[] = [],
    state = new Map<Material, 'open' | 'done'>()
  const visit = (material: Material) => {
    const s = state.get(material)
    if (s === 'done') return
    if (s === 'open') throw Error('Zyklus im Rezeptgraph')
    state.set(material, 'open')
    const id = producer(material)
    if (id) for (const input of Object.keys(inputs(recipeBook[id])) as Material[]) visit(input)
    state.set(material, 'done')
    order.push(material)
  }
  visit(target)
  order.reverse()

  const demand: Demand = { [target]: perMin * (isFluid(target) ? 1000 : 1) },
    machines: { recipe: Recipe; count: number; whole: number; utilization: number; mw: number }[] = [],
    raw: { item: Item; perMin: number; miners: number; mw: number }[] = [],
    rawFluids: { fluid: Fluid; perMin: number; pumps: number; mw: number }[] = [],
    byproducts: Bag = {},
    fluidByproducts: FluidBag = {},
    external: Bag = {},
    externalFluids: FluidBag = {}
  for (const material of order) {
    const want = demand[material] ?? 0,
      id = producer(material)
    if (!id) {
      if (material === 'water' || material === 'crude_oil') {
        const pumps = want / (fluidLimits.pump * 600), pump = material === 'water' ? 'water_pump' : 'oil_pump'
        rawFluids.push({ fluid: material, perMin: want / 1000, pumps, mw: Math.ceil(pumps - 1e-6) * site.power(pump) })
      } else if (isFluid(material)) externalFluids[material] = want / 1000
      else if (rawItems.has(material)) {
        const miners = want / site.minerPerMin
        raw.push({ item: material, perMin: want, miners, mw: Math.ceil(miners - 1e-6) * site.power('miner') })
      }
      else if (want) external[material] = want
      continue
    }
    const r = recipeBook[id],
      needed = inputs(r),
      made = outputs(r),
      jobs = want / made[material]!
    const count = (jobs * r.ticks) / 600,
      whole = Math.ceil(count - 1e-6)
    machines.push({ recipe: id, count, whole, utilization: count / whole, mw: whole * site.power(r.machine) })
    for (const input of Object.keys(needed) as Material[])
      demand[input] = (demand[input] ?? 0) + jobs * needed[input]!
    for (const output of Object.keys(made) as Material[]) {
      if (output === material) continue
      const count = jobs * made[output]!
      if (isFluid(output)) fluidByproducts[output] = (fluidByproducts[output] ?? 0) + count / 1000
      else byproducts[output] = (byproducts[output] ?? 0) + count
    }
  }
  const mw = [...machines, ...raw, ...rawFluids].reduce((sum, row) => sum + row.mw, 0)
  return {
    machines,
    raw,
    rawFluids,
    byproducts,
    fluidByproducts,
    external,
    externalFluids,
    power: { mw, generators: Math.ceil(mw / site.generator) },
  }
}

// ---------------------------------------------------------------------------
// V0.10 F06: erreichbare Förderrate, begrenzende Faktoren und Restbestand der Lagerstätten eines Rohstoffs
// (Generator 'world', Regeln D-83). Der Bestand hat unbegrenzte Vorkommen: dort ist nichts begrenzend.
// ---------------------------------------------------------------------------
export type RawForecast = {
  item: Item
  /** Anzahl der beprobten Lagerstätten dieser Ware (0 = keine beprobt; genaue Zahlen nur für beprobte, G01). */
  deposits: number
  /** Anzahl entdeckter, aber noch nicht beprobter Lagerstätten dieser Ware (ohne Zahlen). */
  unsampled: number
  stock: number
  left: number
  yieldable: number
  limitLeft: number
  perMin: number
  /** Wie lange der förderbare Rest bei `perMin` reicht (Minuten); null ohne Rate oder unbegrenzt. */
  minutes: number | null
  limiting: 'unlimited' | 'open' | 'quota' | 'empty' | 'unknown'
  text: string
}
export function rawForecast(w: { spec: WorldSpec; stock: StockBook; exploration: Exploration }, item: Item, perMin: number): RawForecast {
  const all = deposits(w.spec).filter((d) => d.item === item)
  const zero = { item, deposits: 0, unsampled: 0, stock: 0, left: 0, yieldable: 0, limitLeft: 0, perMin, minutes: null }
  if (!all.length) return { ...zero, limiting: 'unlimited', text: 'Unbegrenztes Vorkommen (Bestand)' }
  // V0.10 G01: Zahlen (Vorrat, Rest, förderbar, Reichweite) nur für beprobte Lagerstätten (G00); entdeckte, aber
  // nicht beprobte werden gezählt, ohne Werte zu nennen. Unbekannte Lagerstätten erscheinen nicht.
  const list = all.filter((d) => w.exploration.depositState(d.id) === 'sampled'),
    unsampled = all.filter((d) => w.exploration.depositState(d.id) === 'discovered').length
  if (!list.length)
    return {
      ...zero,
      unsampled,
      limiting: 'unknown',
      text: unsampled
        ? `${unsampled} Lagerstätte${unsampled === 1 ? '' : 'n'} entdeckt, aber nicht beprobt · Konzentration und Tiefe unbekannt`
        : 'Keine bekannte Lagerstätte · mit dem Scanner suchen',
    }
  let stock = 0,
    left = 0,
    yieldable = 0,
    limitLeft = 0
  for (const d of list) {
    stock += d.stock
    left += w.stock.remaining(d.id)
    yieldable += w.stock.yieldable(d.id) ?? 0
    limitLeft += Math.max(0, d.limit - w.stock.taken(d.id))
  }
  const minutes = perMin > 0 ? yieldable / perMin : null,
    limiting = yieldable > 0 ? 'open' : limitLeft <= 0 ? 'quota' : 'empty'
  const text =
    `${list.length} Lagerstätte${list.length === 1 ? '' : 'n'} · Rest ${left} von ${stock} Stück · förderbar ${yieldable} Stück` +
    (minutes !== null ? ` · reicht ${minutes.toFixed(1)} min bei ${perMin} Stück/min` : '') +
    (limiting === 'quota'
      ? ' · Fördergrenze erreicht – anderes Vorkommen derselben Ware nötig'
      : limiting === 'empty'
        ? ' · erschöpft – anderes Vorkommen derselben Ware nötig'
        : '') +
    (unsampled ? ` · ${unsampled} entdeckt, nicht beprobt` : '')
  return { item, deposits: list.length, unsampled, stock, left, yieldable, limitLeft, perMin, minutes, limiting, text }
}
