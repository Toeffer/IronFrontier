# Ressourcen- und Itemkatalog

Stabile englische IDs, deutsche Lokalisierung, Icon-ID, Stack-/Lagerklasse, Quelle, Freischalttech, optionale Energie-/Transportparameter. Vorhandene V0.2 IDs nicht umbenennen. Mengen in Stück; Fluidmengen in mL intern, UI in L; Strom separat. Rohstoffvorkommen haben `resourceId`, Koordinate, Förderlimit, optional purity/remaining; early game unerschöpflich, später Endlichkeit nur mit Wiederherstellung. Beispiel-IDs der Zukunft sind reservierte Vorschläge, keine Aufforderung, leere Definitionen in aktiven Katalog zu laden.

| Release | Rohstoffe/Quellen (IDs) | Zwischen-/Endprodukte (IDs) |
|---|---|---|
| V0.1/0.2 | `iron_ore`, `copper_ore` | `iron_ingot`, `copper_ingot`, `iron_plate`, `iron_rod`, `copper_wire`; weitere tatsächliche V0.2-Inhalte auditieren |
| V0.3 | `coal`, `limestone`, `stone` (optional separates Vorkommen), `biomass` (optional) | `coke`, `concrete`, `steel_ingot`, `slag`, `steel_plate`, `steel_beam`, `screw`, `gear`, `frame`, `cable`, `copper_coil`, `rotor`, `stator`, `electric_motor`, `aggregate` |
| V0.4 | `crude_oil`, `water`, `sulfur`, `salt` | `heavy_oil`, `light_oil`, `fuel`, `plastic`, `rubber`, `acid`, `residue`, `industrial_gas` |
| V0.5 | `quartz`, `rare_earth_ore` | `silicon`, `silicon_wafer`, `semiconductor`, `pcb`, `processor`, `computer`, `sensor`, `controller` |
| V0.6 | bestehende Rohstoffe räumlich verteilt | `rail`, `bearing`, `vehicle_chassis`, `freight_container`, `locomotive`, `battery_cell` |
| V0.7 | `uranium_ore`, `bauxite`, `lithium_ore`, ggf. `deuterium` | `aluminum_ingot`, `advanced_alloy`, `nuclear_fuel`, `spent_fuel`, `shielding`, `battery`, `turbine_component` |
| V0.8 | fruchtbare Böden, Wasser, erneuerbare Biomasse | `food`, `potable_water`, `construction_kit`, `consumer_goods`, `medical_supplies`, `service_module` |
| V0.9 | regionale Ressourcenvarianten | `grid_module`, `infrastructure_module`, `regional_supply_kit` |
| 1.x (früher V0.10) | atmosphärische/orbitale Quellen optional | `rocket_fuel`, `rocket_stage`, `payload_module`, `orbital_frame`, `solar_panel`, `life_support` |
| V1.0 | etablierte planetare Quellen | `planetary_core_module`, `resilience_kit` |
| V2.0 | `asteroid_ore`, `ice`, `regolith`, `helium3` (fiktionalisierte Nutzung) | `space_alloy`, `spacecraft`, `habitat_module`, `solar_collector`, `swarm_controller` |
| V3.0 | verteilte Quellen auf unterschiedlichen Welten, optional exotische Materialien | `interstellar_drive`, `colony_seed`, `autonomous_factory_kit`, `relay_core`, `megastructure_segment` |

## Implementierungsregeln

- Jede neue Ressource hat sichtbare Quelle, Scanner-/Karteninformation, mindestens eine sinnvolle Verwendung und eine vorher erreichbare Abbauart. Kein dekorativer Katalog ohne Gameplay.
- Rohstoffe für V0.3: Eisen/Kupfer/Kohle/Kalkstein P0, weitere 10–15 Grundrohstoffe aus früherer Vision sind Stretch und nur bei neuen Entscheidungen sinnvoll. Kein nutzloses Item um Zielzahlen zu erfüllen. Kohle und Kalkstein manuell verfügbar vor Unlock; mindestens zwei erreichbare Vorkommen, Startseed und alte Saves separat prüfen.
- Produktionsgüter werden nach Kategorien Rohstoff / verarbeitet / Komponente / Bau / Energie / Versorgung / Megaprojekt gruppiert. Farben nie alleinige Identifikation. Jedes Item hat Icon, Namen, Herkunft/Verwendungsübersicht.
- Nebenprodukte echte Waren mit Kapazität und Rezept; Lagerung, Verarbeitung oder explizite Entsorgung mit nachvollziehbarer Buchung. Spätere Gefahrenstoffe als abstrahierte Spielmechanik, nicht reale Industrieanleitungen.
