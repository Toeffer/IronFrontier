import { items, type Bag, type Item } from './catalog'

export type Payload = Readonly<{ kg: number; litres: number }>

// Transportwerte je Gebinde einschließlich Verpackung. Große Baugruppen
// reisen als Satz, Flüssigkeiten laufen weiterhin über das getrennte Fluidnetz.
export const materialSpecs: Readonly<Record<Item, Payload>> = {
  iron_ore: { kg: 105, litres: 48 },
  copper_ore: { kg: 115, litres: 50 },
  iron_ingot: { kg: 40, litres: 8 },
  copper_ingot: { kg: 45, litres: 8 },
  iron_plate: { kg: 35, litres: 12 },
  iron_rod: { kg: 20, litres: 10 },
  copper_wire: { kg: 8, litres: 9 },
  coal: { kg: 68, litres: 110 },
  limestone: { kg: 86, litres: 55 },
  coke: { kg: 44, litres: 105 },
  concrete: { kg: 72, litres: 34 },
  steel_ingot: { kg: 50, litres: 10 },
  slag: { kg: 34, litres: 45 },
  aggregate: { kg: 80, litres: 55 },
  steel_plate: { kg: 64, litres: 18 },
  steel_beam: { kg: 152, litres: 95 },
  screw: { kg: 2, litres: 2 },
  gear: { kg: 9, litres: 7 },
  frame: { kg: 46, litres: 98 },
  cable: { kg: 15, litres: 23 },
  copper_coil: { kg: 26, litres: 27 },
  rotor: { kg: 38, litres: 20 },
  stator: { kg: 44, litres: 29 },
  electric_motor: { kg: 69, litres: 60 },
  sulfur: { kg: 47, litres: 48 },
  salt: { kg: 65, litres: 56 },
  plastic: { kg: 22, litres: 52 },
  rubber: { kg: 21, litres: 47 },
  quartz: { kg: 70, litres: 46 },
  rare_earth_ore: { kg: 104, litres: 53 },
  silicon: { kg: 24, litres: 22 },
  silicon_wafer: { kg: 5, litres: 12 },
  semiconductor: { kg: 3, litres: 9 },
  pcb: { kg: 3, litres: 12 },
  processor: { kg: 2, litres: 7 },
  computer: { kg: 13, litres: 46 },
  sensor: { kg: 4, litres: 12 },
  controller: { kg: 7, litres: 18 },
  bearing: { kg: 12, litres: 12 },
  vehicle_chassis: { kg: 1450, litres: 4800 },
  battery_cell: { kg: 11, litres: 14 },
  freight_container: { kg: 950, litres: 5400 },
  rail: { kg: 340, litres: 228 },
  locomotive: { kg: 6200, litres: 15000 },
  bauxite: { kg: 85, litres: 57 },
  lithium_ore: { kg: 81, litres: 55 },
  uranium_ore: { kg: 135, litres: 52 },
  aluminum_ingot: { kg: 28, litres: 15 },
  advanced_alloy: { kg: 64, litres: 42 },
  battery: { kg: 36, litres: 45 },
  turbine_component: { kg: 280, litres: 440 },
  shielding: { kg: 350, litres: 125 },
  nuclear_fuel: { kg: 95, litres: 166 },
  spent_fuel: { kg: 95, litres: 166 },
  biomass: { kg: 300, litres: 850 }, // Gepresstes Großgebinde, liefert 1200 MJ elektrisch.
  food: { kg: 25, litres: 38 },
  construction_kit: { kg: 82, litres: 125 },
  consumer_goods: { kg: 21, litres: 64 },
  infrastructure_module: { kg: 390, litres: 640 },
  grid_module: { kg: 240, litres: 320 },
  regional_supply_kit: { kg: 165, litres: 330 },
}

export function cargoLoad(cargo: Bag, reservation?: Bag): Payload {
  let kg = 0, litres = 0
  for (const item of items) {
    const count = (cargo[item] ?? 0) + (reservation?.[item] ?? 0)
    kg += count * materialSpecs[item].kg
    litres += count * materialSpecs[item].litres
  }
  return { kg, litres }
}
