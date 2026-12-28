import { items, type Bag, type Item } from './catalog'
import type { RulesProfile } from './industrial'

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
  fuel_canister: { kg: 19, litres: 25 },
  household_goods: { kg: 24, litres: 40 },
  appliance: { kg: 95, litres: 180 },
  clothing: { kg: 2, litres: 12 },
  refrigerant: { kg: 15, litres: 25 },
  heat_exchanger: { kg: 80, litres: 120 },
  heat_pump: { kg: 240, litres: 600 },
}

type MaterialClass = 'Erz' | 'Mineral' | 'Brennstoff' | 'Metall' | 'Baustoff' | 'Bauteil' | 'Baugruppe' |
  'Elektronik' | 'Chemie' | 'Kernmaterial' | 'Lebensmittel'
type StorageForm = 'Schüttbox' | 'Sack' | 'Stapel' | 'Palette' | 'Spule' | 'Kiste' | 'Gestell' |
  'Magazin' | 'Schutzbehälter' | 'Ballen' | 'Mehrwegbox'

type IndustrialMaterial = Readonly<{
  netGrams: number
  packagingGrams: number
  grossGrams: number
  volumeMl: number
  unitsPerBundle: number
  materialClass: MaterialClass
  storage: StorageForm
}>

function bundle(netGrams: number, packagingGrams: number, volumeMl: number, unitsPerBundle: number,
  materialClass: MaterialClass, storage: StorageForm): IndustrialMaterial {
  return { netGrams, packagingGrams, grossGrams: netGrams + packagingGrams, volumeMl, unitsPerBundle, materialClass, storage }
}

// Alle Werte gelten je Spielgebinde. Bei Schüttgut bezeichnet eine Einheit eine Füllung.
// Das Ladevolumen umfasst Verpackung und Stapelraum. Stückzahlen im Gebinde dienen der Beschreibung.
export const industrialMaterials: Readonly<Record<Item, IndustrialMaterial>> = {
  iron_ore: bundle(50_000, 2_000, 30_000, 1, 'Erz', 'Schüttbox'),
  copper_ore: bundle(50_000, 2_000, 30_000, 1, 'Erz', 'Schüttbox'),
  iron_ingot: bundle(25_000, 1_000, 6_000, 1, 'Metall', 'Stapel'),
  copper_ingot: bundle(25_000, 1_000, 6_000, 1, 'Metall', 'Stapel'),
  iron_plate: bundle(25_000, 1_000, 8_000, 1, 'Metall', 'Stapel'),
  iron_rod: bundle(5_000, 500, 4_000, 1, 'Metall', 'Stapel'),
  copper_wire: bundle(12_000, 1_000, 10_000, 1, 'Metall', 'Spule'),
  coal: bundle(25_000, 1_000, 40_000, 1, 'Brennstoff', 'Sack'),
  limestone: bundle(25_000, 1_000, 20_000, 1, 'Mineral', 'Sack'),
  coke: bundle(35_000, 1_000, 85_000, 1, 'Brennstoff', 'Sack'),
  concrete: bundle(50_000, 2_000, 27_000, 1, 'Baustoff', 'Sack'),
  steel_ingot: bundle(25_000, 1_000, 6_000, 1, 'Metall', 'Stapel'),
  slag: bundle(30_000, 1_000, 24_000, 1, 'Mineral', 'Schüttbox'),
  aggregate: bundle(28_000, 1_000, 20_000, 1, 'Baustoff', 'Sack'),
  steel_plate: bundle(50_000, 1_000, 14_000, 1, 'Metall', 'Stapel'),
  steel_beam: bundle(100_000, 3_000, 65_000, 1, 'Baustoff', 'Gestell'),
  screw: bundle(1_200, 300, 1_000, 24, 'Bauteil', 'Kiste'),
  gear: bundle(8_500, 500, 6_000, 1, 'Bauteil', 'Kiste'),
  frame: bundle(200_000, 6_000, 600_000, 1, 'Baugruppe', 'Gestell'),
  cable: bundle(23_500, 500, 21_000, 1, 'Bauteil', 'Spule'),
  copper_coil: bundle(52_000, 2_000, 35_000, 1, 'Bauteil', 'Kiste'),
  rotor: bundle(114_000, 4_000, 58_000, 1, 'Bauteil', 'Kiste'),
  stator: bundle(150_000, 5_000, 76_000, 1, 'Bauteil', 'Kiste'),
  electric_motor: bundle(282_000, 8_000, 150_000, 1, 'Baugruppe', 'Palette'),
  sulfur: bundle(10_000, 500, 12_000, 1, 'Chemie', 'Sack'),
  salt: bundle(900, 100, 1_000, 1, 'Mineral', 'Sack'),
  plastic: bundle(900, 100, 2_000, 1, 'Chemie', 'Sack'),
  rubber: bundle(3_500, 500, 7_000, 1, 'Chemie', 'Kiste'),
  quartz: bundle(25_000, 1_000, 20_000, 1, 'Mineral', 'Sack'),
  rare_earth_ore: bundle(2_000, 500, 2_000, 1, 'Erz', 'Kiste'),
  silicon: bundle(24_000, 1_000, 14_000, 1, 'Metall', 'Kiste'),
  silicon_wafer: bundle(12_000, 1_000, 10_000, 96, 'Elektronik', 'Magazin'),
  semiconductor: bundle(5_500, 500, 6_000, 256, 'Elektronik', 'Magazin'),
  pcb: bundle(30_000, 1_000, 36_000, 48, 'Elektronik', 'Magazin'),
  processor: bundle(40_000, 1_000, 42_000, 48, 'Elektronik', 'Magazin'),
  computer: bundle(290_000, 8_000, 680_000, 1, 'Elektronik', 'Gestell'),
  sensor: bundle(36_000, 1_000, 40_000, 48, 'Elektronik', 'Kiste'),
  controller: bundle(114_000, 4_000, 110_000, 1, 'Elektronik', 'Kiste'),
  bearing: bundle(33_000, 1_000, 15_000, 8, 'Bauteil', 'Kiste'),
  vehicle_chassis: bundle(795_000, 15_000, 3_400_000, 1, 'Baugruppe', 'Gestell'),
  battery_cell: bundle(2_000, 500, 3_000, 1, 'Bauteil', 'Kiste'),
  freight_container: bundle(390_000, 8_000, 2_800_000, 1, 'Baugruppe', 'Gestell'),
  rail: bundle(60_000, 2_000, 42_000, 1, 'Baustoff', 'Gestell'),
  locomotive: bundle(2_750_000, 25_000, 10_000_000, 1, 'Baugruppe', 'Gestell'),
  bauxite: bundle(18_000, 1_000, 16_000, 1, 'Erz', 'Sack'),
  lithium_ore: bundle(12_000, 1_000, 12_000, 1, 'Erz', 'Sack'),
  uranium_ore: bundle(50_000, 5_000, 24_000, 1, 'Erz', 'Schutzbehälter'),
  aluminum_ingot: bundle(25_000, 1_000, 14_000, 1, 'Metall', 'Stapel'),
  advanced_alloy: bundle(98_000, 3_000, 38_000, 1, 'Metall', 'Palette'),
  battery: bundle(102_000, 4_000, 95_000, 1, 'Baugruppe', 'Palette'),
  turbine_component: bundle(385_000, 10_000, 440_000, 1, 'Baugruppe', 'Gestell'),
  shielding: bundle(780_000, 12_000, 370_000, 1, 'Baustoff', 'Gestell'),
  nuclear_fuel: bundle(140_000, 18_000, 166_000, 1, 'Kernmaterial', 'Schutzbehälter'),
  spent_fuel: bundle(140_000, 18_000, 166_000, 1, 'Kernmaterial', 'Schutzbehälter'),
  biomass: bundle(10_000, 500, 55_000, 1, 'Brennstoff', 'Ballen'),
  food: bundle(9_500, 500, 15_000, 10, 'Lebensmittel', 'Mehrwegbox'),
  construction_kit: bundle(390_000, 10_000, 740_000, 1, 'Baugruppe', 'Gestell'),
  consumer_goods: bundle(27_500, 1_500, 40_000, 8, 'Bauteil', 'Kiste'),
  infrastructure_module: bundle(970_000, 20_000, 1_400_000, 1, 'Baugruppe', 'Gestell'),
  grid_module: bundle(510_000, 10_000, 310_000, 1, 'Baugruppe', 'Palette'),
  // Fünf Lebensmittelboxen und zwei Konsumgüterkisten behalten ihre Verpackung. Dazu kommen 2 kg Ladungsträger.
  regional_supply_kit: bundle(102_500, 7_500, 170_000, 1, 'Baugruppe', 'Palette'),
  fuel_canister: bundle(17_000, 2_000, 25_000, 1, 'Brennstoff', 'Kiste'),
  household_goods: bundle(22_000, 2_000, 40_000, 20, 'Bauteil', 'Kiste'),
  appliance: bundle(90_000, 5_000, 180_000, 1, 'Bauteil', 'Palette'),
  clothing: bundle(1_500, 500, 12_000, 8, 'Bauteil', 'Sack'),
  refrigerant: bundle(13_000, 2_000, 25_000, 1, 'Chemie', 'Kiste'),
  heat_exchanger: bundle(115_000, 5_000, 180_000, 1, 'Baugruppe', 'Gestell'),
  heat_pump: bundle(600_000, 20_000, 1_200_000, 1, 'Baugruppe', 'Palette'),
}

const industrialPayloads: typeof materialSpecs = Object.fromEntries(items.map((item) => {
  const { grossGrams, volumeMl } = industrialMaterials[item]
  return [item, { kg: grossGrams / 1000, litres: volumeMl / 1000 }]
})) as typeof materialSpecs

export function payloadsFor(profile: RulesProfile): typeof materialSpecs {
  return profile === 'industrial' ? industrialPayloads : materialSpecs
}

export function cargoLoad(cargo: Bag, reservation?: Bag, profile: RulesProfile = 'legacy'): Payload {
  const payloads = payloadsFor(profile)
  let kg = 0, litres = 0
  for (const item of items) {
    const count = (cargo[item] ?? 0) + (reservation?.[item] ?? 0)
    kg += count * payloads[item].kg
    litres += count * payloads[item].litres
  }
  return { kg, litres }
}
