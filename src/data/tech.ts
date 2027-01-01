import { catalog, recipes, type Bag, type Item, type Kind, type Tech } from './catalog'

// ticks = seconds × 10. base_industry is implicit: requires [] means only base_industry.
export const techs: Record<Tech, { label: string; requires: Tech[]; cost: Bag; ticks: number; extras: string[] }> = {
  surveying: { label: 'Vermessung', requires: [], cost: { iron_plate: 10, copper_wire: 10 }, ticks: 200, extras: ['Vorkommensscanner'] },
  civil_works: { label: 'Bauwesen', requires: [], cost: { iron_plate: 10, iron_rod: 10 }, ticks: 200, extras: [] },
  logistics_1: {
    label: 'Logistik I',
    requires: [],
    cost: { iron_plate: 15, iron_rod: 10 },
    ticks: 300,
    extras: ['Zusammenführer', 'Lagerausgang mit Filter'],
  },
  coal_processing: {
    label: 'Kohleaufbereitung',
    requires: ['surveying'],
    cost: { iron_ore: 20, copper_wire: 10 },
    ticks: 300,
    extras: [],
  },
  power_grid: {
    label: 'Stromnetz',
    requires: ['coal_processing'],
    cost: { copper_wire: 20, iron_plate: 10, coal: 10 },
    ticks: 400,
    extras: ['Stromleitung', 'Netzdiagnose'],
  },
  steelmaking: { label: 'Stahlerzeugung', requires: ['coal_processing'], cost: { iron_ingot: 20, coke: 10 }, ticks: 400, extras: [] },
  advanced_fabrication: {
    label: 'Fortgeschrittene Fertigung',
    requires: ['steelmaking'],
    cost: { steel_ingot: 20, iron_rod: 20 },
    ticks: 450,
    extras: [],
  },
  assembly: {
    label: 'Montage',
    requires: ['logistics_1', 'advanced_fabrication'],
    cost: { steel_plate: 10, screw: 20 },
    ticks: 450,
    extras: [],
  },
  industrial_electrics: {
    label: 'Industrielle Elektrik',
    requires: ['assembly', 'power_grid'],
    cost: { frame: 10, copper_wire: 30 },
    ticks: 600,
    extras: [],
  },
  logistics_2: {
    label: 'Logistik II',
    requires: ['assembly'],
    cost: { frame: 10, gear: 10 },
    ticks: 450,
    extras: [],
  },
  process_recovery: {
    label: 'Rückgewinnung',
    requires: ['steelmaking', 'civil_works'],
    cost: { concrete: 20, steel_ingot: 10 },
    ticks: 300,
    extras: [],
  },
  industrial_mastery: {
    label: 'Industrielle Meisterschaft',
    requires: ['industrial_electrics', 'logistics_2', 'process_recovery'],
    cost: { electric_motor: 10, frame: 20, cable: 30 },
    ticks: 600,
    extras: ['Industrielles Lieferziel'],
  },
  fluid_handling: {
    label: 'Fluidtechnik',
    requires: ['industrial_mastery'],
    cost: { steel_plate: 30, gear: 20, cable: 20 },
    ticks: 450,
    extras: ['Rohrnetz mit Netzstatus'],
  },
  oil_extraction: {
    label: 'Ölförderung',
    requires: ['fluid_handling'],
    cost: { steel_beam: 20, frame: 10, electric_motor: 10 },
    ticks: 600,
    extras: [],
  },
  refining: {
    label: 'Raffination',
    requires: ['oil_extraction'],
    cost: { frame: 20, electric_motor: 10, cable: 30 },
    ticks: 600,
    extras: [],
  },
  polymers: {
    label: 'Polymere',
    requires: ['refining'],
    cost: { steel_plate: 30, frame: 10, electric_motor: 10 },
    ticks: 600,
    extras: [],
  },
  industrial_chemistry: {
    label: 'Industriechemie',
    requires: ['polymers'],
    cost: { plastic: 30, electric_motor: 10, cable: 30 },
    ticks: 750,
    extras: [],
  },
  silicon_processing: {
    label: 'Siliziumverarbeitung',
    requires: ['industrial_chemistry'],
    cost: { plastic: 40, frame: 20, electric_motor: 10 },
    ticks: 600,
    extras: ['Scanner zeigt Quarz und Seltenerderz'],
  },
  semiconductors: {
    label: 'Halbleiter',
    requires: ['silicon_processing'],
    cost: { silicon_wafer: 20, plastic: 20, cable: 30 },
    ticks: 750,
    extras: [],
  },
  circuit_boards: {
    label: 'Leiterplatten',
    requires: ['semiconductors'],
    cost: { semiconductor: 30, copper_wire: 40, plastic: 20 },
    ticks: 750,
    extras: [],
  },
  computing: {
    label: 'Rechentechnik',
    requires: ['circuit_boards'],
    cost: { pcb: 20, semiconductor: 20, frame: 10 },
    ticks: 900,
    extras: [],
  },
  programmable_control: {
    label: 'Programmierbare Steuerung',
    requires: ['computing'],
    cost: { processor: 10, pcb: 20, cable: 30 },
    ticks: 900,
    extras: ['Sensoren und Regler'],
  },
  depots: {
    label: 'Depots',
    requires: ['computing'],
    cost: { steel_beam: 30, frame: 20, computer: 5 },
    ticks: 900,
    extras: ['Depotbuchhaltung: Bestand, reserviert, unterwegs'],
  },
  freight_vehicles: {
    label: 'Frachtfahrzeuge',
    requires: ['depots'],
    cost: { freight_container: 10, electric_motor: 20, pcb: 10 },
    ticks: 900,
    extras: ['LKW-Strecken', 'Logistikkarte (Taste M)'],
  },
  rail_transport: {
    label: 'Schienenverkehr',
    requires: ['freight_vehicles'],
    cost: { vehicle_chassis: 4, rail: 40, controller: 5 },
    ticks: 1200,
    extras: ['Güterzüge mit Blockreservierung', 'Fahrplan-Takt für Strecken'],
  },
  regional_dispatch: {
    label: 'Regionale Disposition',
    requires: ['rail_transport', 'programmable_control'],
    cost: { computer: 10, freight_container: 20, locomotive: 1 },
    ticks: 1200,
    extras: ['Sollbedarf und Lieferquote je Strecke', 'Priorität 1–9 für Strecken und Züge'],
  },
  advanced_alloys: {
    label: 'Fortgeschrittene Legierungen',
    requires: ['industrial_chemistry', 'computing'],
    cost: { steel_beam: 40, computer: 5, plastic: 20 },
    ticks: 1200,
    extras: [],
  },
  grid_storage: {
    label: 'Netzspeicher',
    requires: ['advanced_alloys'],
    cost: { aluminum_ingot: 40, battery_cell: 40, controller: 10 },
    ticks: 1200,
    extras: [],
  },
  nuclear_fuel: {
    label: 'Kernbrennstoff',
    requires: ['advanced_alloys'],
    cost: { advanced_alloy: 20, computer: 10, concrete: 50 },
    ticks: 1200,
    extras: [],
  },
  fission: {
    label: 'Kernspaltung',
    requires: ['nuclear_fuel'],
    cost: { turbine_component: 10, shielding: 20, computer: 20 },
    ticks: 1800,
    extras: [],
  },
  // V0.8 (D-58): settlement techs. grid_storage stands in for reliable_power.
  settlement_services: {
    label: 'Siedlungsversorgung',
    requires: ['regional_dispatch', 'grid_storage'],
    cost: { steel_beam: 40, battery: 10, computer: 10 },
    ticks: 1200,
    extras: ['Versorgungshub gründet die Pioniersiedlung in der Ostregion'],
  },
  water_and_food: {
    label: 'Wasser und Nahrung',
    requires: ['settlement_services'],
    cost: { concrete: 40, pcb: 10, electric_motor: 10 },
    ticks: 1200,
    extras: [],
  },
  housing: {
    label: 'Wohnraum',
    requires: ['water_and_food'],
    cost: { steel_beam: 40, concrete: 60, frame: 20 },
    ticks: 1200,
    extras: [],
  },
  civic_industry: {
    label: 'Zivile Industrie',
    requires: ['housing'],
    cost: { plastic: 40, aluminum_ingot: 20, controller: 10 },
    ticks: 1200,
    extras: ['Komfortstufe 2: die Siedlung verlangt Konsumgüter'],
  },
  urban_planning: {
    label: 'Stadtplanung',
    requires: ['civic_industry'],
    cost: { computer: 20, advanced_alloy: 10, concrete: 80 },
    ticks: 1800,
    extras: ['Notversorgung und Priorität für die Siedlung'],
  },
  // V0.9: the four regional technologies.
  regional_mapping: {
    label: 'Regionale Kartierung',
    requires: ['urban_planning', 'rail_transport'],
    cost: { computer: 20, freight_container: 10, construction_kit: 20 },
    ticks: 1800,
    extras: ['Nordregion erschließen', 'Planetare Karte'],
  },
  interregional_exchange: {
    label: 'Interregionaler Austausch',
    requires: ['regional_mapping'],
    cost: { locomotive: 2, controller: 20, steel_beam: 80 },
    ticks: 1800,
    extras: ['Zweiter Versorgungshub in der Nordregion', 'Regionalterminal und Produktionsplaner auf der Planetenkarte'],
  },
  planetary_grid: {
    label: 'Planetares Netz',
    requires: ['interregional_exchange', 'grid_storage'],
    cost: { battery: 20, cable: 100, advanced_alloy: 20 },
    ticks: 1800,
    extras: ['Überlandleitung zwischen Regionsnetzen'],
  },
  planetary_coordination: {
    label: 'Planetare Koordination',
    requires: ['planetary_grid'],
    cost: { computer: 40, construction_kit: 40, battery: 20 },
    ticks: 2400,
    extras: ['Versorgungsübersicht auf der Planetenkarte', 'Pakete am Versorgungshub entladen'],
  },
}

/**
 * Unresearched technologies without which none of these items can be made. `requires` cannot name them:
 * older saves hold grid_storage without them and would stop loading (D-99).
 */
export function itemTechs(items: Bag, researched: readonly Tech[], table: typeof recipes = recipes): Tech[] {
  const open = (Object.keys(items) as Item[]).flatMap((item) => {
    const made = Object.values(table).filter((r) => item in r.output)
    return made.some((r) => !r.unlock || researched.includes(r.unlock)) ? [] : made.slice(0, 1).map((r) => r.unlock!)
  })
  return [...new Set(open)]
}

/**
 * The next research on the way to these goals, prerequisites first: what `requires` names and what makes the goods it costs.
 * Undefined once all goals are researched.
 */
export function nextTech(goals: readonly Tech[], researched: readonly Tech[], table: typeof recipes = recipes, tree: Record<Tech, { requires: Tech[]; cost: Bag }> = techs): Tech | undefined {
  for (const goal of goals) {
    if (researched.includes(goal)) continue
    return nextTech([...tree[goal].requires, ...itemTechs(tree[goal].cost, researched, table)], researched, table, tree) ?? goal
  }
}

/** Research that the buildings of a tech cost, beyond the tech itself and everything it requires. */
export function buildingTechs(tech: Tech, costs: readonly Bag[], researched: readonly Tech[], table: typeof recipes = recipes, tree: Record<Tech, { requires: Tech[] }> = techs): Tech[] {
  const known = new Set<Tech>([...researched, tech])
  for (const t of known) for (const p of tree[t].requires) known.add(p)
  return [...new Set(costs.flatMap((cost) => itemTechs(cost, [...known], table)))]
}

export const chemistryTechs: readonly Tech[] = [
  'fluid_handling', 'oil_extraction', 'refining', 'polymers', 'industrial_chemistry',
]
export const electronicsTechs: readonly Tech[] = ['silicon_processing', 'semiconductors', 'circuit_boards', 'computing', 'programmable_control']
// V0.6: packages C and D add rail_transport and regional_dispatch (D-48, D-49).
export const logisticsTechs: readonly Tech[] = ['depots', 'freight_vehicles', 'rail_transport', 'regional_dispatch']
// V0.7 (D-52): grid_storage follows advanced_alloys (D-53); nuclear_fuel and fission become implemented in package C1 (D-54).
export const energyTechs: readonly Tech[] = ['advanced_alloys', 'grid_storage', 'nuclear_fuel', 'fission']

export const settlementTechs: readonly Tech[] = ['settlement_services', 'water_and_food', 'housing', 'civic_industry', 'urban_planning']
export const settlementPlayableTechs = settlementTechs
// V0.9 (D-62 to D-67).
export const regionTechs: readonly Tech[] = ['regional_mapping', 'interregional_exchange', 'planetary_grid', 'planetary_coordination']

// Only technologies with playable unlocks are researchable (D-18).
export const implemented: Tech[] = [
  'surveying',
  'civil_works',
  'logistics_1',
  'coal_processing',
  'power_grid',
  'steelmaking',
  'advanced_fabrication',
  'process_recovery',
  'assembly',
  'industrial_electrics',
  'logistics_2',
  'industrial_mastery',
  ...chemistryTechs,
  ...electronicsTechs,
  ...logisticsTechs,
  'advanced_alloys',
  'grid_storage',
  'nuclear_fuel',
  'fission',
  ...settlementPlayableTechs,
  ...regionTechs,
]

// What a tech opens: catalog buildings and recipes with this unlock, plus the extras text.
// D-100: the civilization profile passes its own unlocks, recipe table and extras.
export function unlocks(tech: Tech, unlockOf = (k: Kind) => catalog[k].unlock, table: typeof recipes = recipes, extras = techs[tech].extras): string[] {
  const buildings = (Object.keys(catalog) as Kind[]).filter((k) => unlockOf(k) === tech).map((k) => catalog[k].label)
  const rec = Object.values(table).filter((r) => r.unlock === tech).map((r) => r.label)
  return [...buildings, ...rec, ...extras]
}
