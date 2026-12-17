import { recipes, type Kind } from './catalog'

export { payloadsFor } from './materials'

export type RulesProfile = 'legacy' | 'industrial'

// Erzgebinde stehen für vorsortiertes Schmelzgut. Die Differenz bei der Schmelze
// umfasst mineralische Rückstände und Prozessverluste außerhalb der Simulation.
// Beim Verkoken entweichen 15 kg flüchtige Anteile pro Charge. Das Stahlwerk liefert
// aus 85 kg Einsatz 50 kg Stahl und 30 kg Schlacke. Beim Brechen fallen 2 kg Feinanteil an.
// Beton steht für eine trockene Mischung. Recyclingbeton verliert 3 kg Feinanteil.
// Bei Bauteilen verbleiben Verschnitt und Ausschuss außerhalb der Simulation.
// Die Aufarbeitung bucht den geborgenen Anteil als Erzgebinde zurück. Spaltprodukte
// und nicht verwertbare Teile bleiben außerhalb des vereinfachten Stoffkreislaufs.
const industrialRecipes: typeof recipes = {
  ...recipes,
  make_plate: { ...recipes.make_plate, input: { iron_ingot: 1 } },
  make_rod: { ...recipes.make_rod, output: { iron_rod: 5 } },
  steel_beam: { ...recipes.steel_beam, input: { steel_ingot: 4 } },
}

// D-76: power demand of the industrial profile in kW, with the process-heat share. Belt drives count with the machine.
// Every consumer of the legacy catalog (mw > 0) has an entry, no other kind does.
export const industrialPower: Partial<Record<Kind, { kw: number; heat: number }>> = {
  miner: { kw: 40, heat: 0 },
  smelter: { kw: 100, heat: 85 },
  constructor: { kw: 30, heat: 0 },
  research_lab: { kw: 50, heat: 0 },
  coke_oven: { kw: 150, heat: 130 },
  steelworks: { kw: 400, heat: 340 },
  assembler: { kw: 60, heat: 0 },
  water_pump: { kw: 30, heat: 0 },
  oil_pump: { kw: 60, heat: 0 },
  refinery: { kw: 400, heat: 300 },
  polymer_plant: { kw: 300, heat: 200 },
  chemical_plant: { kw: 300, heat: 200 },
  silicon_furnace: { kw: 500, heat: 450 },
  wafer_station: { kw: 80, heat: 20 },
  semiconductor_fab: { kw: 200, heat: 40 },
  pcb_line: { kw: 100, heat: 30 },
  electronics_assembler: { kw: 80, heat: 10 },
  aluminum_plant: { kw: 2000, heat: 400 },
  alloy_foundry: { kw: 800, heat: 700 },
  battery_factory: { kw: 300, heat: 60 },
  fuel_plant: { kw: 1000, heat: 600 },
  cooling_station: { kw: 200, heat: 0 },
  farm: { kw: 30, heat: 10 },
  water_treatment: { kw: 60, heat: 0 },
  food_factory: { kw: 100, heat: 60 },
  supply_hub: { kw: 10, heat: 0 },
  housing_module: { kw: 20, heat: 15 },
  consumer_goods_factory: { kw: 120, heat: 30 },
}

export function recipesFor(profile: RulesProfile): typeof recipes {
  return profile === 'industrial' ? industrialRecipes : recipes
}
