export const names = {
  iron_ore: 'Eisenerz',
  copper_ore: 'Kupfererz',
  iron_ingot: 'Eisenbarren',
  copper_ingot: 'Kupferbarren',
  iron_plate: 'Eisenplatte',
  iron_rod: 'Eisenstange',
  copper_wire: 'Kupferdraht',
  coal: 'Kohle',
  limestone: 'Kalkstein',
  coke: 'Koks',
  concrete: 'Beton',
  steel_ingot: 'Stahlbarren',
  slag: 'Schlacke',
  aggregate: 'Zuschlagstoff',
  steel_plate: 'Stahlplatte',
  steel_beam: 'Stahlträger',
  screw: 'Schraube',
  gear: 'Zahnrad',
  frame: 'Rahmen',
  cable: 'Kabel',
  copper_coil: 'Kupferspule',
  rotor: 'Rotor',
  stator: 'Stator',
  electric_motor: 'Elektromotor',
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
export function shortfall(have: Bag, need: Bag): Bag {
  const short: Bag = {}
  for (const k of items) if ((need[k] ?? 0) > (have[k] ?? 0)) short[k] = need[k]! - (have[k] ?? 0)
  return short
}
export function listing(b: Bag) {
  return items
    .filter((k) => b[k])
    .map((k) => b[k] + ' × ' + names[k])
    .join(', ')
}
export type Tech =
  | 'surveying'
  | 'civil_works'
  | 'logistics_1'
  | 'coal_processing'
  | 'power_grid'
  | 'steelmaking'
  | 'advanced_fabrication'
  | 'assembly'
  | 'industrial_electrics'
  | 'logistics_2'
  | 'process_recovery'
  | 'industrial_mastery'
function recipe(
  label: string,
  machine: 'smelter' | 'constructor' | 'coke_oven' | 'steelworks' | 'assembler',
  input: Bag,
  output: Bag,
  ticks: number,
  unlock?: Tech,
) {
  return { label, machine, input, output, ticks, unlock }
}
export const recipes = {
  smelt_iron: recipe('Eisen schmelzen', 'smelter', { iron_ore: 1 }, { iron_ingot: 1 }, 20),
  smelt_copper: recipe('Kupfer schmelzen', 'smelter', { copper_ore: 1 }, { copper_ingot: 1 }, 20),
  make_plate: recipe('Platten walzen', 'constructor', { iron_ingot: 2 }, { iron_plate: 1 }, 40),
  make_rod: recipe('Stangen ziehen', 'constructor', { iron_ingot: 1 }, { iron_rod: 1 }, 20),
  make_wire: recipe('Draht ziehen', 'constructor', { copper_ingot: 1 }, { copper_wire: 2 }, 20),
  make_concrete: recipe('Beton mischen', 'constructor', { limestone: 2 }, { concrete: 1 }, 30, 'civil_works'),
  make_coke: recipe('Koks brennen', 'coke_oven', { coal: 2 }, { coke: 1 }, 40, 'coal_processing'),
  make_steel: recipe(
    'Stahl kochen',
    'steelworks',
    { iron_ingot: 2, coke: 1 },
    { steel_ingot: 2, slag: 1 },
    60,
    'steelmaking',
  ),
  make_aggregate: recipe('Schlacke brechen', 'constructor', { slag: 1 }, { aggregate: 1 }, 30, 'process_recovery'),
  concrete_recovery: recipe(
    'Recyclingbeton',
    'constructor',
    { aggregate: 1, limestone: 1 },
    { concrete: 1 },
    30,
    'process_recovery',
  ),
  steel_plate: recipe('Stahlplatten walzen', 'constructor', { steel_ingot: 2 }, { steel_plate: 1 }, 40, 'advanced_fabrication'),
  steel_beam: recipe('Stahlträger formen', 'constructor', { steel_ingot: 2 }, { steel_beam: 1 }, 40, 'advanced_fabrication'),
  make_screw: recipe('Schrauben drehen', 'constructor', { iron_rod: 1 }, { screw: 4 }, 40, 'advanced_fabrication'),
  make_gear: recipe('Zahnräder fräsen', 'constructor', { iron_rod: 2 }, { gear: 1 }, 40, 'advanced_fabrication'),
  make_frame: recipe('Rahmen montieren', 'assembler', { steel_beam: 2, screw: 4 }, { frame: 1 }, 80, 'assembly'),
  make_cable: recipe('Kabel isolieren', 'constructor', { copper_wire: 2 }, { cable: 1 }, 30, 'industrial_electrics'),
  make_coil: recipe(
    'Spulen wickeln',
    'assembler',
    { copper_wire: 4, iron_rod: 1 },
    { copper_coil: 1 },
    60,
    'industrial_electrics',
  ),
  make_rotor: recipe('Rotor bauen', 'assembler', { steel_plate: 2, gear: 2 }, { rotor: 1 }, 80, 'industrial_electrics'),
  make_stator: recipe(
    'Stator bauen',
    'assembler',
    { steel_plate: 1, copper_coil: 2 },
    { stator: 1 },
    80,
    'industrial_electrics',
  ),
  make_motor: recipe(
    'Motor montieren',
    'assembler',
    { rotor: 1, stator: 1, cable: 1 },
    { electric_motor: 1 },
    120,
    'industrial_electrics',
  ),
}
export type Recipe = keyof typeof recipes
// The workbench only crafts what smelter and constructor make (D-26).
export function handCraftable(id: Recipe) {
  return recipes[id].machine === 'smelter' || recipes[id].machine === 'constructor'
}
function building(label: string, cost: Bag, mw = 0, size: 1 | 2 = 1, unlock?: Tech) {
  return { label, cost, mw, size, unlock }
}
export const catalog = {
  miner: building('Miner', { iron_plate: 8, iron_rod: 4 }, 5),
  belt: building('Förderband', { iron_plate: 1 }),
  curve: building('Kurvenband', { iron_plate: 1 }),
  smelter: building('Schmelzer', { iron_plate: 6, iron_rod: 4 }, 4),
  constructor: building('Konstruktor', { iron_plate: 6, iron_rod: 4 }, 4),
  storage: building('Lager', { iron_plate: 4, iron_rod: 2 }),
  generator: building('Generator', { iron_plate: 8, iron_rod: 4, copper_wire: 6 }),
  splitter: building('Splitter', { iron_plate: 3, iron_rod: 2 }),
  merger: building('Zusammenführer', { iron_plate: 3, iron_rod: 2 }),
  buffer: building('Durchgangslager', { iron_plate: 6, iron_rod: 4 }),
  coke_oven: building('Koksofen', { iron_plate: 8, iron_rod: 6, concrete: 4 }, 5, 1, 'coal_processing'),
  steelworks: building('Stahlwerk', { iron_plate: 20, iron_rod: 12, concrete: 10 }, 10, 2, 'steelmaking'),
  assembler: building('Montageanlage', { steel_ingot: 12, iron_plate: 8, copper_wire: 10 }, 8, 2, 'assembly'),
  research_lab: building('Forschungsstation', { iron_plate: 10, iron_rod: 8, copper_wire: 10 }, 4),
  coal_generator: building('Kohlegenerator', { iron_plate: 12, iron_rod: 8, copper_wire: 10, concrete: 4 }, 0, 1, 'power_grid'),
  power_pole: building('Strommast', { iron_rod: 2, copper_wire: 2 }, 0, 1, 'power_grid'),
  belt_mk2: building('Band Mk2', { steel_plate: 1 }, 0, 1, 'logistics_2'),
  curve_mk2: building('Kurvenband Mk2', { steel_plate: 1 }, 0, 1, 'logistics_2'),
}
export type Kind = keyof typeof catalog
export const kinds = Object.keys(catalog) as Kind[]
// 1 = V0.2 content, 2 = V0.3 content of package B, 3 = research lab (package C),
// 4 = coal generator and power pole (package D), 5 = Mk2 belts (package E).
export const CONTENT_VERSION = 5
export type PortDef = { u: 0 | 1; v: 0 | 1; side: 0 | 1 | 2 | 3; io: 'in' | 'out'; item?: Item }
// Local frame: u = right, v = forward; side 0 = forward, 1 = right, 2 = back, 3 = left.
export const portTable: Partial<Record<string, PortDef[]>> = {
  steelworks: [
    { u: 0, v: 0, side: 2, io: 'in' },
    { u: 1, v: 0, side: 2, io: 'in' },
    { u: 0, v: 1, side: 0, io: 'out', item: 'steel_ingot' },
    { u: 1, v: 1, side: 0, io: 'out', item: 'slag' },
  ],
  assembler: [
    { u: 0, v: 0, side: 2, io: 'in' },
    { u: 1, v: 0, side: 2, io: 'in' },
    { u: 0, v: 0, side: 3, io: 'in' },
    { u: 1, v: 1, side: 0, io: 'out' },
  ],
}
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
  fuel: 30,
  burn: 100,
  line: 32,
}
export const goal = { iron_plate: 60, iron_rod: 30, copper_wire: 60 } as const
export type Product = keyof typeof goal
export const products = Object.keys(goal) as Product[]
