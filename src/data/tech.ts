import { catalog, recipes, type Bag, type Tech } from './catalog'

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
}

export const chemistryTechs: readonly Tech[] = [
  'fluid_handling', 'oil_extraction', 'refining', 'polymers', 'industrial_chemistry',
]
// programmable_control follows in V0.5 package C with sensors and controllers (D-44).
export const electronicsTechs: readonly Tech[] = ['silicon_processing', 'semiconductors', 'circuit_boards', 'computing']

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
]

// What a tech opens: catalog buildings and recipes with this unlock, plus the extras text.
export function unlocks(tech: Tech): string[] {
  const buildings = Object.values(catalog).filter((b) => b.unlock === tech).map((b) => b.label)
  const rec = Object.values(recipes).filter((r) => r.unlock === tech).map((r) => r.label)
  return [...buildings, ...rec, ...techs[tech].extras]
}
