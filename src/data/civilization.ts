// D-100: the civilization rules profile (ZIVILISATION.md, part 2). It builds on the industrial profile and changes only
// what is listed here: research order and costs, skilled workers per research, a few unlocks and building costs, the
// recipe for rubber and the needs of the settlers. Everything else reads the shared tables.
import { catalog, items, type recipes, type Bag, type Item, type Kind, type Recipe, type Tech } from './catalog'
import { techs } from './tech'
import { recipesFor } from './industrial'

type TechEntry = (typeof techs)[Tech]
type Override = Partial<Pick<TechEntry, 'requires' | 'cost' | 'ticks' | 'extras'>> & { people?: number }

// Supplied inhabitants a research needs (D-100: the settlement gives back skilled workers). Missing = 0.
const techChanges: Partial<Record<Tech, Override>> = {
  // Ankunft: the first settlers and their housing.
  settlement_services: { requires: ['civil_works'], cost: { iron_plate: 20, iron_rod: 20 }, ticks: 300, extras: ['Versorgungshub gründet die Siedlung, auch direkt am Werk'] },
  housing: { requires: ['settlement_services'], cost: { iron_plate: 20, iron_rod: 10, concrete: 10 }, ticks: 300, people: 10 },
  // Industrie: coal and steel, then fluids, oil and fuel right after the steel.
  coal_processing: { people: 10 },
  power_grid: { people: 10 },
  steelmaking: { people: 15 },
  advanced_fabrication: { people: 15 },
  process_recovery: { people: 20 },
  fluid_handling: { requires: ['advanced_fabrication', 'civil_works'], cost: { steel_ingot: 20, iron_plate: 20 }, people: 20 },
  oil_extraction: { cost: { steel_beam: 5, steel_plate: 5, concrete: 10 }, people: 25 },
  refining: { cost: { steel_plate: 10, steel_beam: 5, concrete: 10 }, people: 30 },
  // Transport right after the refinery: the simple truck runs on canisters and rubber tyres.
  freight_vehicles: { requires: ['refining', 'logistics_1'], cost: { steel_beam: 10, rubber: 10, fuel_canister: 5 }, people: 40 },
  water_and_food: { requires: ['fluid_handling', 'housing'], cost: { concrete: 40, steel_plate: 10, iron_rod: 20 }, people: 30 },
  assembly: { people: 30 },
  logistics_2: { people: 30 },
  industrial_electrics: { people: 40 },
  // The orders of the other profiles do not exist here, so the text names what the research is good for.
  industrial_mastery: { people: 50, extras: ['Voraussetzung für ' + techs.polymers.label] },
  polymers: { requires: ['refining', 'industrial_mastery'], people: 60 },
  industrial_chemistry: { people: 70 },
  silicon_processing: { people: 80 },
  semiconductors: { people: 90 },
  circuit_boards: { people: 100 },
  computing: { people: 120 },
  programmable_control: { people: 140 },
  civic_industry: { requires: ['water_and_food', 'circuit_boards', 'advanced_alloys'], people: 150 },
  depots: { people: 120 },
  rail_transport: { people: 150 },
  regional_dispatch: { people: 160 },
  advanced_alloys: { people: 140 },
  grid_storage: { people: 150 },
  nuclear_fuel: { people: 200 },
  fission: { people: 250 },
  urban_planning: { people: 200 },
  regional_mapping: { people: 200 },
  interregional_exchange: { people: 250 },
  planetary_grid: { people: 300 },
  planetary_coordination: { people: 400 },
}

export type CivTech = TechEntry & { people: number }
// In the order of the skilled workers they need: the settlement comes first here, not after the reactor (D-111).
export const civilizationTechs = Object.fromEntries(
  (Object.keys(techs) as Tech[]).map((t) => {
    const { people = 0, ...change } = techChanges[t] ?? {}
    return [t, { ...techs[t], ...change, people }] as const
  }).sort(([, a], [, b]) => a.people - b.people),
) as Record<Tech, CivTech>

// Unlocks that move with the new order: the depot comes with the trucks, the chemical plant with the refinery (rubber).
// A Map, because an object literal answers 'constructor' with Object.prototype.constructor.
export const civilizationUnlocks = new Map<Kind, Tech>([
  ['freight_depot', 'freight_vehicles'],
  ['chemical_plant', 'refining'],
])

// The home iron deposit yields about 1,300 ore pieces; the way to the first truck must fit into it (D-100, Z4).
// Buildings of the early settlement and the first chemistry are made of what the factory has by then (no frames,
// motors or controllers). Foundations under 3 × 3 buildings come on top as before.
export const civilizationCosts = new Map<Kind, Bag>([
  ['supply_hub', { iron_plate: 40, iron_rod: 30, concrete: 10 }],
  ['housing_module', { iron_plate: 20, iron_rod: 20, concrete: 10 }],
  ['water_pump', { steel_beam: 4, iron_rod: 6, copper_wire: 6 }],
  ['oil_pump', { steel_beam: 4, steel_plate: 4, iron_rod: 10 }],
  ['refinery', { steel_beam: 12, steel_plate: 12, concrete: 20 }],
  ['chemical_plant', { steel_beam: 8, steel_plate: 8, concrete: 10 }],
  ['fuel_storage', { steel_plate: 20, steel_beam: 8 }],
  ['freight_depot', { steel_beam: 4, steel_plate: 4, concrete: 10 }],
  // A simple road for the first trucks: half the concrete of the industrial road.
  ['road', { concrete: 1 }],
  ['farm', { iron_plate: 20, iron_rod: 20, concrete: 20 }],
  ['water_treatment', { steel_plate: 10, concrete: 20, iron_rod: 10 }],
  ['food_factory', { steel_plate: 10, iron_plate: 10, concrete: 10 }],
])
// D-102: the first preview lowered the steel for the way to the truck because the deposits ran empty. With the large
// deposits of the city rules most of it comes back; the truck still drives well before minute 100.
export const cityCosts = new Map<Kind, Bag>([
  ...civilizationCosts,
  ['oil_pump', { steel_beam: 6, steel_plate: 6, iron_rod: 10 }],
  ['refinery', { steel_beam: 20, steel_plate: 20, concrete: 20 }],
  ['chemical_plant', { steel_beam: 12, steel_plate: 12, concrete: 10 }],
  ['freight_depot', { steel_beam: 8, steel_plate: 8, concrete: 10 }],
])

// Rubber without acid: light oil and salt, so that the first truck needs no sulfur from far away.
export function civilizationRecipes(base: typeof recipes): typeof recipes {
  return {
    ...base,
    make_rubber: { ...base.make_rubber, unlock: 'refining', fluidIn: { light_oil: 10000 } },
  }
}

// The simple truck: steel and rubber, one fuel canister per started 100 path steps (instead of battery cells).
// Recipes that only the civilization profile offers: the canister is of no use without the simple truck (Z6).
export const civilizationOnly = new Set<Recipe>(['fill_canister', 'fill_canister_fuel'])
export const civilizationTruck = { cost: { steel_beam: 4, steel_plate: 4, rubber: 4 } as Bag, fuel: 'fuel_canister' as Item }

// Z5: Kardashev stage 1 of the planet in kW: 1 361 W/m² on its cross-section π R². The map wraps the equator, so
// R = map width / 2π (Groß: 8 192 m → R = 1 304 m → 7.3 GW). Counted from the planet data, because its size may change.
export const solarConstant = 1361
export function stageOneKw(spec: { width: number; cellMeters: number }) {
  const r = (spec.width * spec.cellMeters) / (2 * Math.PI)
  return (solarConstant * Math.PI * r * r) / 1000
}
// Needs of the settlers per 100 inhabitants and minute, by the research that brings them (D-100).
export const civilizationSettlement = {
  start: 10,
  floor: 5,
  // The early needs: heat and tools. Food and water come with water_and_food, consumer goods with civic_industry.
  // Z4: small enough that a full hub (400 each) carries 70 settlers well past the first truck; the home deposits
  // are exhausted around minute 90, and carrying coal and rods by hand until the truck comes only annoys.
  early: { coal: 4, iron_rod: 2 } as Partial<Record<Item, number>>,
  // Electric demand per inhabitant in kW (Z5); the hub draws it on top of its own 10 kW.
  kwPerPerson: 1,
  // Research speed: +10 % per 10 supplied inhabitants, at most double.
  speedPerPerson: 1,
  speedMax: 100,
}

// D-101: the needs of a growing town (city rules only). A need begins once the settlement is larger than `from`. Until its
// goods are in stock the settlement simply stops growing there: a new wish is no shortage. Rates are pieces (water: mL) per
// 100 inhabitants and minute; above 100 inhabitants simple goods are needed less, because better ones replace them.
export type CityNeed = { good: Item | 'potable_water'; from: number; per100: number; above100?: number; tech?: Tech; use: string }
export const cityNeeds: readonly CityNeed[] = [
  { good: 'coal', from: 0, per100: 30, use: 'Wärme' },
  { good: 'iron_rod', from: 0, per100: 20, use: 'Werkzeug' },
  { good: 'concrete', from: 20, per100: 30, above100: 10, tech: 'civil_works', use: 'Wege und Häuser' },
  { good: 'household_goods', from: 30, per100: 30, above100: 10, tech: 'housing', use: 'Haushalt' },
  { good: 'food', from: 60, per100: 12, tech: 'water_and_food', use: 'Mahlzeiten' },
  { good: 'potable_water', from: 60, per100: 20_000, tech: 'water_and_food', use: 'Küche und Bad' },
  { good: 'appliance', from: 100, per100: 5, tech: 'industrial_electrics', use: 'Komfort' },
  { good: 'clothing', from: 150, per100: 6, tech: 'polymers', use: 'Kleidung' },
  { good: 'consumer_goods', from: 200, per100: 4, tech: 'civic_industry', use: 'Wohlstand' },
]
// With the city rules consumer goods are a need of large towns only; the first preview asks for them at once.
export const cityTechs: Record<Tech, CivTech> = {
  ...civilizationTechs,
  civic_industry: {
    ...civilizationTechs.civic_industry,
    extras: ['Siedlungen über ' + cityNeeds.find((n) => n.good === 'consumer_goods')!.from + ' Einwohner verlangen Konsumgüter'],
  },
}
// Minutes of stock a new need must have before the settlement grows into it.
export const cityReserve = 5
// Inhabitants who stay in every shortage.
export const cityHold = 30
// The larger the town, the more power each inhabitant uses: population / 10 kW, at least 1 kW (40 → 160 kW, 250 → 6.25 MW).
export const cityPower = (people: number) => Math.max(people, Math.floor((people * people) / 10))
// D-105: one heat pump heats ten inhabitants for good, so they need no more coal. It is installed from the stock of the hub.
// 30 coal per 100 inhabitants are 4 MW of heat in the stove; with 75 % stove efficiency and a COP of 3 that is 1 MW electric.
export const heatPump = { people: 10, kwPerPerson: 10 }
// Recipes for goods that only settlers under the city rules ask for.
export const cityOnly = new Set<Recipe>(['make_household_goods', 'make_appliance', 'make_clothing', 'fill_refrigerant', 'make_heat_exchanger', 'make_heat_pump'])
const cityGoods = new Set<Item>(['household_goods', 'appliance', 'clothing', 'refrigerant', 'heat_exchanger', 'heat_pump'])
// The recipes a world shows; the goods of the city rules stay hidden everywhere else.
export const worldRecipes = (table: typeof recipes, cityRules: boolean) =>
  (cityRules ? table : Object.fromEntries(Object.entries(table).filter(([id]) => !cityOnly.has(id as Recipe)))) as typeof recipes
// The goods a world knows, for every list the player chooses from.
export const worldItems = (cityRules: boolean) => (cityRules ? items : items.filter((k) => !cityGoods.has(k)))

export function civilizationUnlock(kind: Kind): Tech | undefined {
  return civilizationUnlocks.has(kind) ? civilizationUnlocks.get(kind) : catalog[kind].unlock
}
export const civilizationTable = civilizationRecipes(recipesFor('industrial'))
export function civilizationRecipe(id: Recipe) {
  return civilizationTable[id]
}
// The shared table with no skilled-worker threshold, for the other profiles.
export const plainTechs = Object.fromEntries((Object.keys(techs) as Tech[]).map((t) => [t, { ...techs[t], people: 0 }])) as Record<Tech, CivTech>
