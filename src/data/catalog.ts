export const names = {
  iron_ore: 'Eisenerz',
  copper_ore: 'Kupfererz',
  iron_ingot: 'Eisenbarren',
  copper_ingot: 'Kupferbarren',
  iron_plate: 'Eisenplatte',
  iron_rod: 'Eisenstange',
  copper_wire: 'Kupferdraht',
} as const
export type Item = keyof typeof names
export type Bag = Partial<Record<Item, number>>
export const items = Object.keys(names) as Item[]
export function total(b: Bag) {
  return items.reduce((n, k) => n + (b[k] ?? 0), 0)
}
export function add(b: Bag, delta: Bag, sign = 1) {
  for (const k of items)
    if (delta[k]) {
      const n = (b[k] ?? 0) + sign * delta[k]!
      if (n) b[k] = n
      else delete b[k]
    }
}
export function affords(b: Bag, cost: Bag) {
  return items.every((k) => (b[k] ?? 0) >= (cost[k] ?? 0))
}
export function describe(b: Bag) {
  return (
    items
      .filter((k) => b[k])
      .map((k) => b[k] + ' × ' + names[k])
      .join(' · ') || 'Leer'
  )
}
function recipe(
  label: string,
  machine: 'smelter' | 'constructor',
  input: Bag,
  output: Bag,
  ticks: number,
) {
  return { label, machine, input, output, ticks }
}
export const recipes = {
  smelt_iron: recipe('Eisen schmelzen', 'smelter', { iron_ore: 1 }, { iron_ingot: 1 }, 20),
  smelt_copper: recipe('Kupfer schmelzen', 'smelter', { copper_ore: 1 }, { copper_ingot: 1 }, 20),
  make_plate: recipe('Platten walzen', 'constructor', { iron_ingot: 2 }, { iron_plate: 1 }, 40),
  make_rod: recipe('Stangen ziehen', 'constructor', { iron_ingot: 1 }, { iron_rod: 1 }, 20),
  make_wire: recipe('Draht ziehen', 'constructor', { copper_ingot: 1 }, { copper_wire: 2 }, 20),
}
export type Recipe = keyof typeof recipes
function building(label: string, p: number, r = 0, w = 0, mw = 0) {
  const cost: Bag = { iron_plate: p }
  if (r) cost.iron_rod = r
  if (w) cost.copper_wire = w
  return { label, cost, mw }
}
export const catalog = {
  miner: building('Miner', 8, 4, 0, 5),
  belt: building('Förderband', 1),
  curve: building('Kurvenband', 1),
  smelter: building('Schmelzer', 6, 4, 0, 4),
  constructor: building('Konstruktor', 6, 4, 0, 4),
  storage: building('Lager', 4, 2),
  generator: building('Generator', 8, 4, 6),
  splitter: building('Splitter', 3, 2),
  merger: building('Zusammenführer', 3, 2),
  buffer: building('Durchgangslager', 6, 4),
}
export type Kind = keyof typeof catalog
export const kinds = Object.keys(catalog) as Kind[]
export const starter: Bag = { iron_plate: 80, iron_rod: 45, copper_wire: 30 }
export const limits = {
  player: 500,
  buffer: 20,
  storage: 300,
  transit: 100,
  power: 40,
  radius: 64,
  build: 12,
  interact: 4,
}
export const goal = { iron_plate: 60, iron_rod: 30, copper_wire: 60 } as const
export type Product = keyof typeof goal
export const products = Object.keys(goal) as Product[]
