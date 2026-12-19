# Technologiebaum und Forschung

Alle Technologien als gerichteter azyklischer Graph mit stabilen IDs, Voraussetzungen, Kosten, Forschungszeit und freigeschalteten Definitionen. Eine Technologie darf keine Ressource voraussetzen, die erst durch dieselbe Technologie freigeschaltet wird. Starttech und V0.2 vorhandene Inhalte werden migriert, nicht wieder gesperrt. Forschungslabor wird mit Basismaterial gebaut; Forschung nimmt Waren aus lokalem Puffer/Inventar (automatisierbar über Ports), verbraucht Kosten atomar, pausiert bei Stromverlust; keine doppelte Buchung. UI zeigt Pfad, gesperrte Voraussetzungen, fehlende Waren und Rezeptverweise. Abbruch: Fortschritt pausieren oder definierte Rückerstattung vor Start; nach Start keine stillen Verluste.

## V0.3 — verbindlicher erster DAG (Balance-Startwerte)

Kosten sind zusätzlich zu Baukosten, IDs/Zeiten ggf. an kompatible V0.2-Daten anpassen. `base_industry` aus altem Spiel automatisch freigeschaltet; Forschungsstation, manuelle Stein-/Kohle-Gewinnung und Grundmetallurgie sind erreichbar ohne Forschungskosten.

| Tech-ID | Voraussetzung | Kosten | Zeit | Unlock |
|---|---|---|---:|---|
| `surveying` | base_industry | 10 Platten, 10 Draht | 20 s | Vorkommensscanner, Kalkstein/Kohle markieren |
| `civil_works` | base_industry | 10 Platten, 10 Stangen | 20 s | Betonrezept, Fundamente |
| `logistics_1` | base_industry | 15 Platten, 10 Stangen | 30 s | Merger, Lagerausgang, Filteroption |
| `coal_processing` | surveying | 20 Eisenerz, 10 Draht | 30 s | Kohleminer (bei vorherigem universellem Miner bereits möglich), Koks, Koksofen |
| `power_grid` | coal_processing | 20 Draht, 10 Eisenplatten, 10 Kohle | 40 s | Mast/Kabel, Kohlegenerator, Netzdiagnose |
| `steelmaking` | coal_processing | 20 Eisenbarren, 10 Koks | 40 s | Stahlwerk, Stahlbarren, Schlacke |
| `advanced_fabrication` | steelmaking | 20 Stahlbarren, 20 Stangen | 45 s | Stahlträger, Stahlplatten, Schrauben, Zahnräder |
| `assembly` | logistics_1 + advanced_fabrication | 10 Stahlplatten, 20 Schrauben | 45 s | Assembler mit Mehrfacheingang, Rahmen |
| `industrial_electrics` | assembly + power_grid | 10 Rahmen, 30 Draht | 60 s | Kabel, Spulen, Rotor, Stator, Motor |
| `logistics_2` | assembly | 10 Rahmen, 10 Zahnräder | 45 s | schnellere Bänder (120/min) |
| `process_recovery` | steelmaking + civil_works | 20 Beton, 10 Stahlbarren | 30 s | Schlacke zu Zuschlag/Beton |
| `industrial_mastery` | industrial_electrics + logistics_2 + process_recovery | 10 Motoren, 20 Rahmen, 30 Kabel | 60 s | industrielles Lieferziel/Statistik, keine Pflicht für Sandbox |

P1 bis 30–40 Knoten nur bei sinnvollen neuen Entscheidungen (z.B. alternative Stahlausbeute, Energieeffizienz, bessere Scanner, Förderer, Lager). Bestehende 5 Grundrezepte bleiben zugänglich; Übergang alter Forschung falls vorhanden explizit mappen.

## Spätere Äste (konzeptionell, pro Release verfeinern)

| Version | Tech-Kette | Zusätzliche Abhängigkeit |
|---|---|---|
| V0.4 | fluid_handling → oil_extraction → refining → polymers → industrial_chemistry | steelmaking, power_grid |
| V0.5 | silicon_processing → semiconductors → circuit_boards → computing → programmable_control | polymers, industrial_electrics |
| V0.6 | depots → freight_vehicles → rail_transport → regional_dispatch → blueprints | motor, computing |
| V0.7 | advanced_alloys → nuclear_fuel → fission → grid_storage → fusion_research (P1) | industrial_chemistry, computing |
| V0.8 | settlement_services → water_and_food → housing → civic_industry → urban_planning | regional_dispatch, reliable_power |
| V0.9 | regional_mapping → interregional_exchange → planetary_grid → planetary_coordination | urban_planning, rail_transport |
| 1.x (früher V0.10) | rocketry → launchpad → orbital_docking → orbital_manufacturing | advanced_alloys, computing, planetary_coordination |
| V1.0 | planetary_resilience → planetary_megaproject → civilization_1 | orbital_manufacturing, stable_settlements |
| V2.0 | deep_space_transport → asteroid_mining → offworld_settlement → solar_collectors → dyson_swarm → civilization_2 | civilization_1 |
| V3.0 | interstellar_drive → autonomous_colonies → galactic_dispatch → megastructure_network → civilization_3 | civilization_2 |

Spätere Kosten und Zeiten aus tatsächlicher Wirtschaft kalibrieren. Erst Release-spezifische Daten festlegen, dann Assets erstellen. Alternative Rezepte an Nebenbedingungen koppeln (Energie, Rohstoffersparnis, Nebenprodukte), nie einfach zwingende Upgrade-Inflation.
