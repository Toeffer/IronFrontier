import { recipes } from './catalog'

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

export function recipesFor(profile: RulesProfile): typeof recipes {
  return profile === 'industrial' ? industrialRecipes : recipes
}
