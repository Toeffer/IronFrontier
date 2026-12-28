import type { FluidBag } from './fluids'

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
  sulfur: 'Schwefel',
  salt: 'Salz',
  plastic: 'Kunststoff',
  rubber: 'Kautschuk',
  quartz: 'Quarz',
  rare_earth_ore: 'Seltenerderz',
  silicon: 'Silizium',
  silicon_wafer: 'Siliziumwafer',
  semiconductor: 'Halbleiter',
  pcb: 'Leiterplatte',
  processor: 'Prozessor',
  computer: 'Computer',
  sensor: 'Sensor',
  controller: 'Controller',
  bearing: 'Kugellager',
  vehicle_chassis: 'Fahrwerk',
  battery_cell: 'Batteriezelle',
  freight_container: 'Frachtcontainer',
  rail: 'Schiene',
  locomotive: 'Lokomotive',
  bauxite: 'Bauxit',
  lithium_ore: 'Lithiumerz',
  uranium_ore: 'Uranerz',
  aluminum_ingot: 'Aluminiumbarren',
  advanced_alloy: 'Legierungsmodul',
  battery: 'Batterie',
  turbine_component: 'Turbinenteil',
  shielding: 'Abschirmung',
  nuclear_fuel: 'Brennelement',
  spent_fuel: 'Abgebranntes Brennelement',
  biomass: 'Biomasse',
  food: 'Nahrung',
  construction_kit: 'Baukit',
  consumer_goods: 'Konsumgüter',
  infrastructure_module: 'Infrastrukturmodul',
  grid_module: 'Netzmodul',
  regional_supply_kit: 'Versorgungspaket',
  // D-100: fuel of the simple truck in the civilization profile, filled at the chemical plant.
  fuel_canister: 'Brennstoffkanister',
  // D-101: goods for the settlers of a growing town.
  household_goods: 'Haushaltswaren',
  appliance: 'Haushaltsgerät',
  clothing: 'Kleidung',
  // D-105: heat pumps replace the settlers' coal.
  refrigerant: 'Kältemittel',
  heat_exchanger: 'Wärmetauscher',
  heat_pump: 'Wärmepumpe',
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
  | 'fluid_handling'
  | 'oil_extraction'
  | 'refining'
  | 'polymers'
  | 'industrial_chemistry'
  | 'silicon_processing'
  | 'semiconductors'
  | 'circuit_boards'
  | 'computing'
  | 'programmable_control'
  | 'depots'
  | 'freight_vehicles'
  | 'rail_transport'
  | 'regional_dispatch'
  | 'advanced_alloys'
  | 'grid_storage'
  | 'nuclear_fuel'
  | 'fission'
  | 'settlement_services'
  | 'water_and_food'
  | 'housing'
  | 'civic_industry'
  | 'urban_planning'
  | 'regional_mapping'
  | 'interregional_exchange'
  | 'planetary_grid'
  | 'planetary_coordination'
function recipe(
  label: string,
  machine: 'smelter' | 'constructor' | 'coke_oven' | 'steelworks' | 'assembler' | 'refinery' | 'polymer_plant' | 'chemical_plant' | 'silicon_furnace' | 'wafer_station' | 'semiconductor_fab' | 'pcb_line' | 'electronics_assembler' | 'aluminum_plant' | 'alloy_foundry' | 'battery_factory' | 'fuel_plant' | 'farm' | 'water_treatment' | 'food_factory' | 'consumer_goods_factory',
  input: Bag,
  output: Bag,
  ticks: number,
  unlock?: Tech,
  fluids: { fluidIn?: FluidBag; fluidOut?: FluidBag } = {},
) {
  return { label, machine, input, output, ticks, unlock, fluidIn: fluids.fluidIn ?? {}, fluidOut: fluids.fluidOut ?? {} }
}
export const kitContents = { food: 5, consumer_goods: 2 } as const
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
  refine_crude: recipe('Rohöl destillieren', 'refinery', {}, {}, 300, 'refining', {
    fluidIn: { crude_oil: 30000 },
    fluidOut: { light_oil: 20000, heavy_oil: 10000 },
  }),
  make_fuel: recipe('Brennstoff raffinieren', 'refinery', {}, {}, 200, 'refining', {
    fluidIn: { heavy_oil: 20000 },
    fluidOut: { fuel: 20000 },
  }),
  // D-100: heavy oil filled into canisters at the chemical plant (item ports), the fuel of the simple truck (civilization profile).
  fill_canister: recipe('Brennstoff abfüllen', 'chemical_plant', { iron_plate: 1 }, { fuel_canister: 2 }, 200, 'refining', {
    fluidIn: { heavy_oil: 20000 },
  }),
  recover_residue: recipe('Restfluid aufbereiten', 'refinery', {}, {}, 200, 'polymers', {
    fluidIn: { residue: 20000 },
    fluidOut: { heavy_oil: 10000 },
  }),
  make_plastic: recipe('Kunststoff polymerisieren', 'polymer_plant', {}, { plastic: 10 }, 300, 'polymers', {
    fluidIn: { light_oil: 20000 },
    fluidOut: { residue: 5000 },
  }),
  make_acid: recipe('Säure ansetzen', 'chemical_plant', { sulfur: 2 }, {}, 200, 'industrial_chemistry', {
    fluidIn: { water: 20000 },
    fluidOut: { acid: 20000 },
  }),
  make_rubber: recipe('Kautschuk herstellen', 'chemical_plant', { salt: 1 }, { rubber: 2 }, 300, 'industrial_chemistry', {
    fluidIn: { light_oil: 10000, acid: 5000 },
  }),
  make_silicon: recipe('Silizium reduzieren', 'silicon_furnace', { quartz: 2, coke: 1 }, { silicon: 1 }, 40, 'silicon_processing'),
  make_wafer: recipe('Wafer schneiden und polieren', 'wafer_station', { silicon: 2, rare_earth_ore: 1 }, { silicon_wafer: 4 }, 120, 'silicon_processing'),
  make_semiconductor: recipe(
    'Halbleiter ätzen',
    'semiconductor_fab',
    { silicon_wafer: 1 },
    { semiconductor: 2 },
    80,
    'semiconductors',
    { fluidIn: { acid: 5000 } },
  ),
  make_pcb: recipe('Leiterplatte bestücken', 'pcb_line', { plastic: 1, copper_wire: 2, semiconductor: 1 }, { pcb: 1 }, 60, 'circuit_boards'),
  make_processor: recipe('Prozessor fertigen', 'electronics_assembler', { pcb: 1, semiconductor: 2 }, { processor: 1 }, 120, 'computing'),
  make_computer: recipe('Computer montieren', 'electronics_assembler', { processor: 1, pcb: 2, frame: 1 }, { computer: 1 }, 150, 'computing'),
  make_sensor: recipe(
    'Sensor bauen',
    'electronics_assembler',
    { pcb: 1, semiconductor: 1, rare_earth_ore: 1 },
    { sensor: 1 },
    100,
    'programmable_control',
  ),
  make_controller: recipe(
    'Controller bauen',
    'electronics_assembler',
    { processor: 1, pcb: 1, cable: 2 },
    { controller: 1 },
    150,
    'programmable_control',
  ),
  make_bearing: recipe('Kugellager fertigen', 'assembler', { steel_plate: 1, gear: 2 }, { bearing: 2 }, 60, 'freight_vehicles'),
  make_chassis: recipe('Fahrwerk montieren', 'assembler', { steel_beam: 4, bearing: 4, electric_motor: 1 }, { vehicle_chassis: 1 }, 240, 'freight_vehicles'),
  make_battery_cell: recipe(
    'Batteriezellen herstellen',
    'chemical_plant',
    { salt: 1, plastic: 1 },
    { battery_cell: 2 },
    200,
    'freight_vehicles',
    { fluidIn: { acid: 5000 } },
  ),
  make_container: recipe('Frachtcontainer bauen', 'assembler', { steel_plate: 4, frame: 1 }, { freight_container: 1 }, 120, 'depots'),
  make_rail: recipe('Schienen walzen', 'assembler', { steel_beam: 1, cable: 1 }, { rail: 2 }, 60, 'freight_vehicles'),
  make_locomotive: recipe(
    'Lokomotive montieren',
    'assembler',
    { vehicle_chassis: 2, electric_motor: 4, controller: 1 },
    { locomotive: 1 },
    600,
    'rail_transport',
  ),
  smelt_aluminum: recipe('Aluminium schmelzen', 'aluminum_plant', { bauxite: 4, coke: 1 }, { aluminum_ingot: 1 }, 60, 'advanced_alloys'),
  make_alloy: recipe(
    'Legierungsmodul gießen',
    'alloy_foundry',
    { aluminum_ingot: 2, steel_ingot: 1, copper_ingot: 1 },
    { advanced_alloy: 1 },
    120,
    'advanced_alloys',
  ),
  make_turbine_component: recipe(
    'Turbinenteil fertigen',
    'alloy_foundry',
    { advanced_alloy: 2, steel_beam: 2 },
    { turbine_component: 1 },
    180,
    'advanced_alloys',
  ),
  make_battery: recipe(
    'Batterie fertigen',
    'battery_factory',
    { lithium_ore: 4, aluminum_ingot: 1, battery_cell: 2, pcb: 1 },
    { battery: 1 },
    240,
    'grid_storage',
  ),
  make_shielding: recipe('Abschirmung gießen', 'assembler', { concrete: 10, steel_plate: 4, advanced_alloy: 1 }, { shielding: 1 }, 240, 'nuclear_fuel'),
  make_nuclear_fuel: recipe('Brennelement herstellen', 'fuel_plant', { uranium_ore: 10, advanced_alloy: 1 }, { nuclear_fuel: 1 }, 600, 'nuclear_fuel'),
  recover_fuel: recipe('Brennelement aufarbeiten', 'fuel_plant', { spent_fuel: 2 }, { uranium_ore: 5 }, 600, 'fission'),
  // V0.8 (D-58): settlement chain. One farm and one food factory make 10 food/min; one treatment plant 20 L/min; one goods factory 4/min.
  grow_biomass: recipe('Biomasse anbauen', 'farm', {}, { biomass: 4 }, 240, 'water_and_food', { fluidIn: { water: 1000 } }),
  treat_water: recipe('Wasser aufbereiten', 'water_treatment', {}, {}, 60, 'water_and_food', {
    fluidIn: { water: 2400 },
    fluidOut: { potable_water: 2000 },
  }),
  make_food: recipe('Nahrung herstellen', 'food_factory', { biomass: 4, salt: 1 }, { food: 4 }, 240, 'water_and_food'),
  make_construction_kit: recipe('Baukit fertigen', 'assembler', { steel_plate: 2, concrete: 2, frame: 1 }, { construction_kit: 1 }, 120, 'housing'),
  make_consumer_goods: recipe(
    'Konsumgüter fertigen',
    'consumer_goods_factory',
    { plastic: 2, aluminum_ingot: 1, pcb: 1 },
    { consumer_goods: 2 },
    300,
    'civic_industry',
  ),
  make_infrastructure_module: recipe(
    'Infrastrukturmodul fertigen', 'assembler', { construction_kit: 2, controller: 1, cable: 4 },
    { infrastructure_module: 1 }, 300, 'interregional_exchange',
  ),
  make_grid_module: recipe(
    'Netzmodul fertigen', 'assembler', { advanced_alloy: 2, copper_coil: 4, controller: 1 },
    { grid_module: 1 }, 300, 'planetary_grid',
  ),
  make_regional_supply_kit: recipe(
    'Versorgungspaket packen', 'assembler', kitContents, { regional_supply_kit: 1 }, 150, 'planetary_coordination',
  ),
  // D-100 (Z6), last so that the older recipes keep their order: refined fuel fills twice as many canisters; the second refinery pays off, but is no must.
  fill_canister_fuel: recipe('Raffinierten Brennstoff abfüllen', 'chemical_plant', { iron_plate: 2 }, { fuel_canister: 4 }, 200, 'refining', {
    fluidIn: { fuel: 20000 },
  }),
  // D-101: goods for the settlers, only with the city rules.
  make_household_goods: recipe('Haushaltswaren pressen', 'constructor', { iron_plate: 1 }, { household_goods: 1 }, 120, 'housing'),
  make_appliance: recipe('Haushaltsgerät montieren', 'assembler', { copper_coil: 1, steel_plate: 1, cable: 1 }, { appliance: 1 }, 120, 'industrial_electrics'),
  make_clothing: recipe('Kleidung aus Kunstfaser nähen', 'constructor', { plastic: 2 }, { clothing: 1 }, 120, 'polymers'),
  // D-105: heat pumps for the city: propane from light oil, a copper heat exchanger, the motor as compressor and a controller.
  fill_refrigerant: recipe('Kältemittel abfüllen', 'chemical_plant', { iron_plate: 1 }, { refrigerant: 2 }, 200, 'programmable_control', {
    fluidIn: { light_oil: 10000 },
  }),
  make_heat_exchanger: recipe('Wärmetauscher löten', 'assembler', { copper_coil: 2, iron_plate: 1 }, { heat_exchanger: 1 }, 120, 'programmable_control'),
  make_heat_pump: recipe('Wärmepumpe montieren', 'assembler', { electric_motor: 1, heat_exchanger: 2, refrigerant: 1, controller: 1 }, { heat_pump: 1 }, 240, 'programmable_control'),
}
export type Recipe = keyof typeof recipes
// The workbench only crafts what smelter and constructor make (D-26).
export function handCraftable(id: Recipe) {
  return recipes[id].machine === 'smelter' || recipes[id].machine === 'constructor'
}
function building(label: string, cost: Bag, mw = 0, size: 1 | 2 | 3 = 1, unlock?: Tech) {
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
  pipe: building('Rohr', { steel_plate: 1 }, 0, 1, 'fluid_handling'),
  pipe_curve: building('Rohrbogen', { steel_plate: 1 }, 0, 1, 'fluid_handling'),
  pipe_tee: building('T-Stück', { steel_plate: 2 }, 0, 1, 'fluid_handling'),
  valve: building('Ventil', { steel_plate: 2, gear: 2 }, 0, 1, 'fluid_handling'),
  tank: building('Tank', { steel_plate: 20, steel_beam: 4 }, 0, 1, 'fluid_handling'),
  water_pump: building('Wasserpumpe', { steel_beam: 6, electric_motor: 1, cable: 4 }, 4, 1, 'fluid_handling'),
  oil_pump: building('Ölpumpe', { steel_beam: 10, frame: 4, electric_motor: 2, cable: 6 }, 8, 1, 'oil_extraction'),
  refinery: building('Raffinerie', { steel_beam: 40, frame: 20, electric_motor: 6, cable: 20, concrete: 20 }, 20, 3, 'refining'),
  polymer_plant: building('Polymeranlage', { steel_beam: 30, frame: 15, electric_motor: 8, cable: 20 }, 15, 3, 'polymers'),
  chemical_plant: building('Chemiewerk', { steel_beam: 30, frame: 20, electric_motor: 6, cable: 30, concrete: 10 }, 15, 3, 'industrial_chemistry'),
  polymer_depot: building('Polymer-Lieferdepot', { steel_plate: 12, steel_beam: 6, frame: 4 }, 0, 1, 'polymers'),
  fuel_storage: building('Brennstofflager', { steel_plate: 20, steel_beam: 8, frame: 4 }, 0, 1, 'refining'),
  silicon_furnace: building('Siliziumofen', { steel_plate: 30, frame: 10, concrete: 20, cable: 20 }, 12, 2, 'silicon_processing'),
  wafer_station: building('Waferstation', { steel_plate: 20, frame: 10, electric_motor: 4, plastic: 10 }, 6, 2, 'silicon_processing'),
  semiconductor_fab: building('Halbleiterfertiger', { steel_plate: 20, frame: 10, plastic: 20, cable: 20 }, 10, 2, 'semiconductors'),
  pcb_line: building('Leiterplattenlinie', { steel_plate: 20, frame: 10, electric_motor: 4, cable: 20 }, 8, 2, 'circuit_boards'),
  electronics_assembler: building(
    'Elektronikassembler',
    { steel_plate: 20, frame: 10, electric_motor: 6, cable: 30, plastic: 10 },
    8,
    2,
    'computing',
  ),
  signal_sensor: building('Messstelle', { sensor: 1, cable: 2, steel_plate: 2 }, 0, 1, 'programmable_control'),
  signal_controller: building('Regler', { controller: 1, cable: 4, steel_plate: 2 }, 0, 1, 'programmable_control'),
  freight_depot: building('Frachtdepot', { steel_beam: 20, steel_plate: 20, frame: 8, concrete: 20 }, 0, 2, 'depots'),
  // 0.9.9-A (D-74): a larger truck depot with three bays, Foundations only.
  freight_terminal: building('Frachtterminal', { steel_beam: 40, steel_plate: 30, frame: 16, concrete: 40 }, 0, 3, 'depots'),
  road: building('Fahrweg', { concrete: 2 }, 0, 1, 'freight_vehicles'),
  rail_track: building('Gleis', { rail: 1, concrete: 1 }, 0, 1, 'rail_transport'),
  rail_crossing: building('Bahnübergang', { rail: 2, concrete: 2 }, 0, 1, 'rail_transport'),
  // 0.9.9-B (D-74): a track piece with a block signal, Foundations only.
  rail_signal: building('Blocksignal', { rail: 1, concrete: 1, steel_plate: 2, cable: 2 }, 0, 1, 'rail_transport'),
  rail_station: building('Güterbahnhof', { steel_beam: 30, concrete: 40, rail: 12, frame: 10 }, 0, 3, 'rail_transport'),
  aluminum_plant: building('Aluminiumwerk', { steel_beam: 40, concrete: 30, cable: 30, electric_motor: 6 }, 60, 3, 'advanced_alloys'),
  alloy_foundry: building('Legierungswerk', { steel_beam: 20, frame: 10, cable: 20, electric_motor: 4 }, 30, 2, 'advanced_alloys'),
  battery_factory: building('Batteriefertiger', { steel_plate: 20, frame: 10, controller: 4, cable: 20 }, 20, 2, 'grid_storage'),
  storage_bank: building('Speicherbank', { battery: 20, frame: 10, cable: 20, controller: 2 }, 0, 2, 'grid_storage'),
  fuel_plant: building('Brennstoffanlage', { steel_beam: 40, concrete: 40, advanced_alloy: 10, controller: 6 }, 40, 3, 'nuclear_fuel'),
  reactor: building('Reaktor', { shielding: 40, advanced_alloy: 30, turbine_component: 10, concrete: 60, controller: 10 }, 0, 3, 'fission'),
  cooling_station: building('Kühlstation', { steel_beam: 20, frame: 10, electric_motor: 6, cable: 10 }, 10, 2, 'fission'),
  spent_fuel_store: building('Abklinglager', { shielding: 20, concrete: 40, steel_beam: 10 }, 0, 2, 'fission'),
  // V0.8 (D-58): settlement buildings. The hub founds the settlement; the housing module adds 50 places.
  farm: building('Farm', { iron_plate: 20, iron_rod: 20, concrete: 20 }, 6, 3, 'water_and_food'),
  water_treatment: building('Wasseraufbereitung', { steel_plate: 10, concrete: 20, electric_motor: 2, controller: 1 }, 8, 2, 'water_and_food'),
  food_factory: building('Nahrungsmittelfabrik', { steel_plate: 10, frame: 6, electric_motor: 2 }, 10, 2, 'water_and_food'),
  supply_hub: building('Versorgungshub', { steel_beam: 30, concrete: 40, frame: 10, controller: 4 }, 1, 3, 'settlement_services'),
  housing_module: building('Wohnmodul', { construction_kit: 50, steel_beam: 10 }, 1, 2, 'housing'),
  consumer_goods_factory: building('Konsumgüterfabrik', { steel_plate: 20, frame: 10, controller: 4, cable: 10 }, 12, 2, 'civic_industry'),
  // 0.9.8-B (D-73): storey structure, Foundations rules only (canBuild).
  deck: building('Stahlbühne', { iron_plate: 2, iron_rod: 2 }),
  stairs: building('Treppe', { iron_plate: 3, iron_rod: 2 }),
  wall: building('Wand', { iron_plate: 2 }),
  // 0.9.8-C (D-73): link storey 0 and storey 1.
  lift: building('Förderlift', { iron_plate: 6, iron_rod: 4 }),
  pipe_riser: building('Steigleitung', { steel_plate: 2 }, 0, 1, 'fluid_handling'),
  // D-75: fuel-driven prototype miner of the industrial profile; burns biomass, needs no power.
  fuel_miner: building('Kleinminer', { iron_plate: 2, iron_rod: 5, limestone: 4 }),
  // D-77: small movable site store of the industrial profile; no belt ports, filled and emptied by hand.
  hand_cart: building('Handwagen', { iron_plate: 2, iron_rod: 4 }),
}
export type Kind = keyof typeof catalog
export const kinds = Object.keys(catalog) as Kind[]
// Baukatalog (V0.9.6-B): one category and German search tags per kind, next to the catalog data.
export const categories = [
  'Abbau',
  'Verarbeitung',
  'Montage',
  'Chemie und Fluide',
  'Elektronik',
  'Energie',
  'Logistik',
  'Verkehr',
  'Lager und Depots',
  'Siedlung',
  'Forschung und Steuerung',
  'Bauwerk',
] as const
export type Category = (typeof categories)[number]
const meta = (category: Category, tags: string[]) => ({ category, tags })
export const kindMeta: Record<Kind, { category: Category; tags: string[] }> = {
  miner: meta('Abbau', ['Erz', 'Bergbau', 'Eisenerz', 'Kupfererz', 'Kohle', 'Kalkstein']),
  belt: meta('Logistik', ['Transportband', 'Band', 'Fördern']),
  curve: meta('Logistik', ['Kurve', 'Band', 'Eck']),
  smelter: meta('Verarbeitung', ['Schmelze', 'Eisenbarren', 'Kupferbarren', 'Barren', 'Erz schmelzen']),
  constructor: meta('Verarbeitung', ['Eisenplatte', 'Eisenstange', 'Kupferdraht', 'Beton', 'Schraube', 'Zahnrad']),
  storage: meta('Lager und Depots', ['Lagerhaus', 'Speicher', 'Kiste']),
  generator: meta('Energie', ['Strom', 'Kraftwerk', 'Biomasse', 'Stromerzeugung']),
  splitter: meta('Logistik', ['Verteiler', 'Aufteilen', 'Weiche']),
  merger: meta('Logistik', ['Zusammenführen', 'Vereinigen', 'Verbinden']),
  buffer: meta('Lager und Depots', ['Durchlauf', 'Zwischenlager', 'Puffer', 'Versandpuffer']),
  coke_oven: meta('Verarbeitung', ['Koks', 'Koks brennen', 'Kokerei', 'Kohle']),
  steelworks: meta('Verarbeitung', ['Stahl', 'Stahlbarren', 'Stahlträger', 'Stahlschmelze']),
  assembler: meta('Montage', ['Montieren', 'Rahmen', 'Elektromotor', 'Spule', 'Rotor', 'Stator']),
  research_lab: meta('Forschung und Steuerung', ['Forschung', 'Technologie', 'Labor']),
  coal_generator: meta('Energie', ['Kohle', 'Kraftwerk', 'Strom']),
  power_pole: meta('Energie', ['Strom', 'Mast', 'Stromleitung', 'Leitung', 'Kabel']),
  belt_mk2: meta('Logistik', ['Band', 'Mk2', 'Stahlband', 'Schnellband']),
  curve_mk2: meta('Logistik', ['Kurve', 'Mk2', 'Stahlband', 'Eck']),
  pipe: meta('Chemie und Fluide', ['Rohr', 'Leitung', 'Fluid', 'Wasser', 'Öl']),
  pipe_curve: meta('Chemie und Fluide', ['Rohr', 'Bogen', 'Kurve', 'Fluid']),
  pipe_tee: meta('Chemie und Fluide', ['Rohr', 'Abzweig', 'Verzweigung', 'Fluid']),
  valve: meta('Chemie und Fluide', ['Absperren', 'Hahn', 'Fluid']),
  tank: meta('Chemie und Fluide', ['Behälter', 'Flüssigkeit', 'Fluid']),
  water_pump: meta('Chemie und Fluide', ['Pumpe', 'Wasser', 'Fluid']),
  oil_pump: meta('Chemie und Fluide', ['Pumpe', 'Öl', 'Rohöl', 'Fluid']),
  refinery: meta('Chemie und Fluide', ['Rohöl', 'Destillation', 'Brennstoff', 'Heizöl']),
  polymer_plant: meta('Chemie und Fluide', ['Kunststoff', 'Plastik', 'Polymer']),
  chemical_plant: meta('Chemie und Fluide', ['Säure', 'Kautschuk', 'Batteriezelle', 'Chemie']),
  polymer_depot: meta('Lager und Depots', ['Kunststoff', 'Polymer', 'Depot', 'Lieferdepot']),
  fuel_storage: meta('Lager und Depots', ['Brennstoff', 'Tanklager', 'Lager']),
  silicon_furnace: meta('Elektronik', ['Silizium', 'Quarz', 'Ofen', 'Silizium reduzieren']),
  wafer_station: meta('Elektronik', ['Wafer', 'Siliziumwafer', 'Polieren', 'Schneiden']),
  semiconductor_fab: meta('Elektronik', ['Halbleiter', 'Ätzen', 'Chip']),
  pcb_line: meta('Elektronik', ['Leiterplatte', 'Platine', 'Bestücken', 'PCB']),
  electronics_assembler: meta('Elektronik', ['Prozessor', 'Computer', 'Sensor', 'Controller', 'Rechentechnik']),
  signal_sensor: meta('Forschung und Steuerung', ['Messstelle', 'Sensor', 'Messung', 'Signal']),
  signal_controller: meta('Forschung und Steuerung', ['Regler', 'Controller', 'Steuerung', 'Signal']),
  freight_depot: meta('Lager und Depots', ['Fracht', 'Frachtcontainer', 'Depot', 'Güterlager']),
  freight_terminal: meta('Lager und Depots', ['Fracht', 'Terminal', 'Depot', 'Ladeplatz', 'LKW', 'Güterlager']),
  road: meta('Verkehr', ['Straße', 'LKW', 'Fahrweg', 'Lastwagen']),
  rail_track: meta('Verkehr', ['Schiene', 'Gleis', 'Bahn', 'Schienen']),
  rail_crossing: meta('Verkehr', ['Bahnübergang', 'Schiene', 'Kreuzung', 'Gleis']),
  rail_signal: meta('Verkehr', ['Signal', 'Blocksignal', 'Abschnitt', 'Gleis', 'Schiene', 'Zug']),
  rail_station: meta('Verkehr', ['Güterbahnhof', 'Bahnhof', 'Zug', 'Lokomotive', 'Schiene']),
  aluminum_plant: meta('Verarbeitung', ['Bauxit', 'Aluminium', 'Aluminiumbarren', 'Schmelze']),
  alloy_foundry: meta('Verarbeitung', ['Legierung', 'Legierungsmodul', 'Turbinenteil', 'Gießerei']),
  battery_factory: meta('Energie', ['Batterie', 'Akku', 'Batteriezelle', 'Speicher']),
  storage_bank: meta('Energie', ['Akku', 'Batterie', 'Speicher', 'Strom']),
  fuel_plant: meta('Energie', ['Brennelement', 'Uran', 'Kernbrennstoff', 'Atom']),
  reactor: meta('Energie', ['Kernkraft', 'Atom', 'Kernreaktor', 'Strom', 'Uran']),
  cooling_station: meta('Energie', ['Kühlung', 'Kühlwasser', 'Reaktor']),
  spent_fuel_store: meta('Energie', ['Abklingbecken', 'Atommüll', 'Brennelement', 'Abgebrannt']),
  farm: meta('Siedlung', ['Biomasse', 'Landwirtschaft', 'Anbau', 'Felder']),
  water_treatment: meta('Siedlung', ['Wasser', 'Trinkwasser', 'Aufbereitung']),
  food_factory: meta('Siedlung', ['Nahrung', 'Lebensmittel', 'Essen']),
  supply_hub: meta('Siedlung', ['Versorgung', 'Siedlung', 'Station']),
  housing_module: meta('Siedlung', ['Wohnen', 'Wohnung', 'Bewohner']),
  consumer_goods_factory: meta('Siedlung', ['Konsumgüter', 'Konsum', 'Verbrauchsgüter', 'Waren']),
  deck: meta('Bauwerk', ['Bühne', 'Geschoss', 'Ebene', 'Boden', 'Laufsteg', 'Stockwerk']),
  stairs: meta('Bauwerk', ['Treppe', 'Geschoss', 'Ebene', 'Aufgang', 'Stockwerk']),
  wall: meta('Bauwerk', ['Wand', 'Mauer', 'Halle']),
  lift: meta('Logistik', ['Lift', 'Aufzug', 'Förderlift', 'Geschoss', 'Ebene', 'Stockwerk']),
  pipe_riser: meta('Chemie und Fluide', ['Steigleitung', 'Rohr', 'Steigrohr', 'Geschoss', 'Ebene']),
  fuel_miner: meta('Abbau', ['Kleinminer', 'Erz', 'Bergbau', 'Biomasse', 'Brennstoff', 'Prototyp']),
  hand_cart: meta('Lager und Depots', ['Handwagen', 'Wagen', 'Baustelle', 'Baulager', 'Kiste']),
}
// Umlaut-tolerant: ä, ö, ü and ß match their ae, oe, ue and ss spelling on both sides.
const foldText = (s: string) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
// Empty query: all of the given kinds. Otherwise prefix of the name, then name contains, then tag contains; ties keep list order.
export function searchCatalog(query: string, list: Kind[]): Kind[] {
  const q = foldText(query.trim())
  if (!q) return list
  const rank = (k: Kind) => {
    const name = foldText(catalog[k].label)
    if (name.startsWith(q)) return 0
    if (name.includes(q)) return 1
    return kindMeta[k].tags.some((t) => foldText(t).includes(q)) ? 2 : -1
  }
  return list
    .map((k, i) => ({ k, i, r: rank(k) }))
    .filter((x) => x.r >= 0)
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.k)
}
// Inventory groups (V0.9.6-B): display only, the inventory logic stays unchanged.
export const itemGroups: [string, Item[]][] = [
  ['Rohstoffe', ['iron_ore', 'copper_ore', 'coal', 'limestone', 'sulfur', 'salt', 'quartz', 'rare_earth_ore', 'bauxite', 'lithium_ore', 'uranium_ore', 'biomass']],
  [
    'Zwischenprodukte',
    ['iron_ingot', 'copper_ingot', 'iron_plate', 'iron_rod', 'copper_wire', 'coke', 'concrete', 'steel_ingot', 'slag', 'aggregate', 'steel_plate', 'steel_beam', 'aluminum_ingot', 'cable', 'screw', 'gear', 'frame', 'copper_coil', 'rotor', 'stator', 'bearing', 'silicon', 'silicon_wafer', 'semiconductor', 'plastic', 'rubber', 'pcb', 'advanced_alloy', 'turbine_component', 'shielding', 'spent_fuel', 'nuclear_fuel'],
  ],
  ['Bauteile', ['processor', 'computer', 'sensor', 'controller', 'electric_motor', 'battery_cell', 'battery', 'vehicle_chassis', 'freight_container', 'rail', 'locomotive', 'food', 'consumer_goods', 'fuel_canister', 'household_goods', 'appliance', 'clothing', 'refrigerant', 'heat_exchanger', 'heat_pump']],
  ['Fluide/Kanister', []], // fluids are not inventory items; the group stays empty and is hidden
  ['Werkzeuge', ['construction_kit', 'infrastructure_module', 'grid_module', 'regional_supply_kit']],
]
// 1 = V0.2 content, 2 = V0.3 content of package B, 3 = research lab (package C),
// 4 = coal generator and power pole (package D), 5 = Mk2 belts (package E), 6 = V0.4 data, package A,
// 7 = V0.4 chemistry order, 8 = V0.5 data, package A, 9 = V0.5 electronics order,
// 10 = V0.6 data and freight orders, package A, 11 = V0.6 trucks and roads, package B,
// 12 = V0.6 rails, stations and trains, package C, 13 = V0.6 regional dispatch, package D,
// 14 = V0.7 grid dispatcher, 15 = reactors and cooling, 16 = energy delivery,
// 17 = V0.8 settlement data, package A (D-58), 18 = V0.9 regions (D-61),
// 19 = V0.9 interregional exchange and the second settlement, package C1 (D-64).
// 20 = V0.9 regional terminals (D-65).
// 21 = V0.9 grid modules and regional power links (D-66).
// 22 = V0.9 planetary coordination and packed supplies (D-67).
export const CONTENT_VERSION = 22
export type PortDef = { u: number; v: number; side: 0 | 1 | 2 | 3; io: 'in' | 'out'; item?: Item }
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
  polymer_plant: [{ u: 0, v: 2, side: 0, io: 'out' }],
  chemical_plant: [
    { u: 0, v: 1, side: 3, io: 'in' },
    { u: 0, v: 2, side: 0, io: 'out' },
  ],
  silicon_furnace: [
    { u: 0, v: 0, side: 2, io: 'in' },
    { u: 1, v: 0, side: 2, io: 'in' },
    { u: 1, v: 1, side: 0, io: 'out' },
  ],
  wafer_station: [
    { u: 0, v: 0, side: 2, io: 'in' },
    { u: 1, v: 0, side: 2, io: 'in' },
    { u: 1, v: 1, side: 0, io: 'out' },
  ],
  semiconductor_fab: [
    { u: 0, v: 0, side: 2, io: 'in' },
    { u: 1, v: 1, side: 0, io: 'out' },
  ],
  pcb_line: [
    { u: 0, v: 0, side: 2, io: 'in' },
    { u: 1, v: 0, side: 2, io: 'in' },
    { u: 0, v: 0, side: 3, io: 'in' },
    { u: 1, v: 1, side: 0, io: 'out' },
  ],
  electronics_assembler: [
    { u: 0, v: 0, side: 2, io: 'in' },
    { u: 1, v: 0, side: 2, io: 'in' },
    { u: 0, v: 0, side: 3, io: 'in' },
    { u: 1, v: 1, side: 0, io: 'out' },
  ],
  freight_depot: [
    { u: 0, v: 0, side: 2, io: 'in' },
    { u: 1, v: 0, side: 2, io: 'in' },
    { u: 1, v: 1, side: 0, io: 'out' },
  ],
  freight_terminal: [
    { u: 0, v: 0, side: 2, io: 'in' },
    { u: 2, v: 0, side: 2, io: 'in' },
    { u: 2, v: 2, side: 0, io: 'out' },
  ],
  rail_station: [
    { u: 0, v: 0, side: 2, io: 'in' },
    { u: 2, v: 0, side: 2, io: 'in' },
    { u: 2, v: 2, side: 0, io: 'out' },
  ],
  aluminum_plant: [
    { u: 0, v: 0, side: 2, io: 'in' },
    { u: 2, v: 0, side: 2, io: 'in' },
    { u: 1, v: 2, side: 0, io: 'out' },
  ],
  // V0.7 (D-53): the recipes take three and four ingredients, so the ports of pcb_line are added.
  alloy_foundry: [
    { u: 0, v: 0, side: 2, io: 'in' },
    { u: 1, v: 0, side: 2, io: 'in' },
    { u: 0, v: 0, side: 3, io: 'in' },
    { u: 1, v: 1, side: 0, io: 'out' },
  ],
  battery_factory: [
    { u: 0, v: 0, side: 2, io: 'in' },
    { u: 1, v: 0, side: 2, io: 'in' },
    { u: 0, v: 0, side: 3, io: 'in' },
    { u: 0, v: 1, side: 3, io: 'in' },
    { u: 1, v: 1, side: 0, io: 'out' },
  ],
  fuel_plant: [
    { u: 0, v: 0, side: 2, io: 'in' },
    { u: 2, v: 0, side: 2, io: 'in' },
    { u: 1, v: 2, side: 0, io: 'out' },
  ],
  reactor: [
    { u: 1, v: 0, side: 2, io: 'in' },
    { u: 1, v: 2, side: 0, io: 'out' },
  ],
  spent_fuel_store: [
    { u: 0, v: 0, side: 2, io: 'in' },
    { u: 1, v: 0, side: 2, io: 'in' },
    { u: 1, v: 1, side: 0, io: 'out' },
  ],
  // V0.8 (D-58): the hub takes items on three ports; it has no item output.
  farm: [{ u: 1, v: 2, side: 0, io: 'out' }],
  food_factory: [
    { u: 0, v: 0, side: 2, io: 'in' },
    { u: 1, v: 0, side: 2, io: 'in' },
    { u: 1, v: 1, side: 0, io: 'out' },
  ],
  consumer_goods_factory: [
    { u: 0, v: 0, side: 2, io: 'in' },
    { u: 1, v: 0, side: 2, io: 'in' },
    { u: 0, v: 0, side: 3, io: 'in' },
    { u: 1, v: 1, side: 0, io: 'out' },
  ],
  supply_hub: [
    { u: 0, v: 0, side: 2, io: 'in' },
    { u: 1, v: 0, side: 2, io: 'in' },
    { u: 2, v: 0, side: 2, io: 'in' },
  ],
}
export const starter: Bag = { iron_plate: 80, iron_rod: 45, copper_wire: 30 }
export const limits = {
  /** Largest bound of a controller rule, also negative (D-96): grid reserves are kW in the industrial profile. */
  rule: 999_999,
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
  controllers: 64,
  depot: 1200,
  orders: 128,
  travel: 36000,
  routes: 32,
  vehicles: 64,
  // D-81 A: one set of save limits for the build check, the build itself and the load check.
  buildings: 4096,
  lines: 4096,
  networks: 4096,
  saveBytes: 5 * 1024 * 1024,
}
// D-103: civilization worlds of round 2 carry large factories; the numbers are measured under load (BERICHT2.md).
export const cityLimits = { buildings: 8192, lines: 8192, networks: 8192, saveBytes: 32 * 1024 * 1024 }
export const goal = { iron_plate: 60, iron_rod: 30, copper_wire: 60 } as const
export type Product = keyof typeof goal
export const products = Object.keys(goal) as Product[]
