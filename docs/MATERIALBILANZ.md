# Materialbilanz bis V0.9.9 und für bestehende Partien

Für neue Partien gilt die [Industriebilanz](MATERIALBILANZ_INDUSTRIE.md).

## Mengen und Transportgewichte

Ein- und Ausgänge gelten je Maschinenzyklus und enthalten alle Katalogausgaben einschließlich Nebenprodukten.
Die Kilogrammwerte sind Transportgewichte je Gebinde einschließlich Verpackung. Das Delta ist Ausgang minus Eingang.
Alle positiven Gebindedifferenzen sind hervorgehoben. Zunahmen und Verluste sind Prüfhinweise, solange Nettomassen fehlen.
Fluide stehen separat in ml. Ohne Dichten bleibt die Massenbilanz bei jedem Rezept mit Fluidein- oder -ausgang offen.

Die Zykluszeit basiert auf zehn Ticks pro Sekunde. Die Nennenergie ergibt sich aus der Maschinenleistung (MW) × der Zykluszeit (s).
Die Ausstoßraten gelten theoretisch für eine Maschine im Dauerbetrieb und sind auf bis zu drei Nachkommastellen gerundet.

- 63 Katalogrezepte
- 13 offene Massenbilanzen mit Fluiden
- 10 positive Gebindedifferenzen ohne Fluide (`make_steel`, `make_aggregate`, `steel_beam`, `make_chassis`, `make_container`, `make_rail`, `make_locomotive`, `recover_fuel`, `make_infrastructure_module`, `make_grid_module`)

| Rezept-ID | Rezept | Feststoffe ein | Feststoffe aus | Gebinde ein (kg) | Gebinde aus (kg) | Δ Gebinde (kg) | Fluide ein | Fluide aus | Massenbilanz mit Fluiden | Zykluszeit (s) | Nennenergie (MJ) | Feststoffausstoß | Fluidausstoß |
| --- | --- | --- | --- | ---: | ---: | ---: | --- | --- | --- | ---: | ---: | --- | --- |
| `smelt_iron` | Eisen schmelzen | Eisenerz (1 Stück) | Eisenbarren (1 Stück) | 105 | 40 | -65 (Verlust) | – | – | – | 2 | 8 | Eisenbarren (30 Stück/min) | – |
| `smelt_copper` | Kupfer schmelzen | Kupfererz (1 Stück) | Kupferbarren (1 Stück) | 115 | 45 | -70 (Verlust) | – | – | – | 2 | 8 | Kupferbarren (30 Stück/min) | – |
| `make_plate` | Platten walzen | Eisenbarren (2 Stück) | Eisenplatte (1 Stück) | 80 | 35 | -45 (Verlust) | – | – | – | 4 | 16 | Eisenplatte (15 Stück/min) | – |
| `make_rod` | Stangen ziehen | Eisenbarren (1 Stück) | Eisenstange (1 Stück) | 40 | 20 | -20 (Verlust) | – | – | – | 2 | 8 | Eisenstange (30 Stück/min) | – |
| `make_wire` | Draht ziehen | Kupferbarren (1 Stück) | Kupferdraht (2 Stück) | 45 | 16 | -29 (Verlust) | – | – | – | 2 | 8 | Kupferdraht (60 Stück/min) | – |
| `make_concrete` | Beton mischen | Kalkstein (2 Stück) | Beton (1 Stück) | 172 | 72 | -100 (Verlust) | – | – | – | 3 | 12 | Beton (20 Stück/min) | – |
| `make_coke` | Koks brennen | Kohle (2 Stück) | Koks (1 Stück) | 136 | 44 | -92 (Verlust) | – | – | – | 4 | 20 | Koks (15 Stück/min) | – |
| `make_steel` | Stahl kochen | Eisenbarren (2 Stück), Koks (1 Stück) | Stahlbarren (2 Stück), Schlacke (1 Stück) | 124 | 134 | **+10 (Zunahme)** | – | – | – | 6 | 60 | Stahlbarren (20 Stück/min), Schlacke (10 Stück/min) | – |
| `make_aggregate` | Schlacke brechen | Schlacke (1 Stück) | Zuschlagstoff (1 Stück) | 34 | 80 | **+46 (Zunahme)** | – | – | – | 3 | 12 | Zuschlagstoff (20 Stück/min) | – |
| `concrete_recovery` | Recyclingbeton | Zuschlagstoff (1 Stück), Kalkstein (1 Stück) | Beton (1 Stück) | 166 | 72 | -94 (Verlust) | – | – | – | 3 | 12 | Beton (20 Stück/min) | – |
| `steel_plate` | Stahlplatten walzen | Stahlbarren (2 Stück) | Stahlplatte (1 Stück) | 100 | 64 | -36 (Verlust) | – | – | – | 4 | 16 | Stahlplatte (15 Stück/min) | – |
| `steel_beam` | Stahlträger formen | Stahlbarren (2 Stück) | Stahlträger (1 Stück) | 100 | 152 | **+52 (Zunahme)** | – | – | – | 4 | 16 | Stahlträger (15 Stück/min) | – |
| `make_screw` | Schrauben drehen | Eisenstange (1 Stück) | Schraube (4 Stück) | 20 | 8 | -12 (Verlust) | – | – | – | 4 | 16 | Schraube (60 Stück/min) | – |
| `make_gear` | Zahnräder fräsen | Eisenstange (2 Stück) | Zahnrad (1 Stück) | 40 | 9 | -31 (Verlust) | – | – | – | 4 | 16 | Zahnrad (15 Stück/min) | – |
| `make_frame` | Rahmen montieren | Stahlträger (2 Stück), Schraube (4 Stück) | Rahmen (1 Stück) | 312 | 46 | -266 (Verlust) | – | – | – | 8 | 64 | Rahmen (7,5 Stück/min) | – |
| `make_cable` | Kabel isolieren | Kupferdraht (2 Stück) | Kabel (1 Stück) | 16 | 15 | -1 (Verlust) | – | – | – | 3 | 12 | Kabel (20 Stück/min) | – |
| `make_coil` | Spulen wickeln | Kupferdraht (4 Stück), Eisenstange (1 Stück) | Kupferspule (1 Stück) | 52 | 26 | -26 (Verlust) | – | – | – | 6 | 48 | Kupferspule (10 Stück/min) | – |
| `make_rotor` | Rotor bauen | Stahlplatte (2 Stück), Zahnrad (2 Stück) | Rotor (1 Stück) | 146 | 38 | -108 (Verlust) | – | – | – | 8 | 64 | Rotor (7,5 Stück/min) | – |
| `make_stator` | Stator bauen | Stahlplatte (1 Stück), Kupferspule (2 Stück) | Stator (1 Stück) | 116 | 44 | -72 (Verlust) | – | – | – | 8 | 64 | Stator (7,5 Stück/min) | – |
| `make_motor` | Motor montieren | Rotor (1 Stück), Stator (1 Stück), Kabel (1 Stück) | Elektromotor (1 Stück) | 97 | 69 | -28 (Verlust) | – | – | – | 12 | 96 | Elektromotor (5 Stück/min) | – |
| `refine_crude` | Rohöl destillieren | – | – | 0 | 0 | 0 | Rohöl (30.000 ml) | Leichtöl (20.000 ml), Schweröl (10.000 ml) | Offen | 30 | 600 | – | Leichtöl (40.000 ml/min), Schweröl (20.000 ml/min) |
| `make_fuel` | Brennstoff raffinieren | – | – | 0 | 0 | 0 | Schweröl (20.000 ml) | Brennstoff (20.000 ml) | Offen | 20 | 400 | – | Brennstoff (60.000 ml/min) |
| `fill_canister` | Brennstoff abfüllen | Eisenplatte (1 Stück) | Brennstoffkanister (2 Stück) | 35 | 38 | **+3 (Zunahme)** | Schweröl (20.000 ml) | – | Offen | 20 | 300 | Brennstoffkanister (6 Stück/min) | – |
| `recover_residue` | Restfluid aufbereiten | – | – | 0 | 0 | 0 | Restfluid (20.000 ml) | Schweröl (10.000 ml) | Offen | 20 | 400 | – | Schweröl (30.000 ml/min) |
| `make_plastic` | Kunststoff polymerisieren | – | Kunststoff (10 Stück) | 0 | 220 | **+220 (Zunahme)** | Leichtöl (20.000 ml) | Restfluid (5.000 ml) | Offen | 30 | 450 | Kunststoff (20 Stück/min) | Restfluid (10.000 ml/min) |
| `make_acid` | Säure ansetzen | Schwefel (2 Stück) | – | 94 | 0 | -94 (Verlust) | Wasser (20.000 ml) | Säure (20.000 ml) | Offen | 20 | 300 | – | Säure (60.000 ml/min) |
| `make_rubber` | Kautschuk herstellen | Salz (1 Stück) | Kautschuk (2 Stück) | 65 | 42 | -23 (Verlust) | Leichtöl (10.000 ml), Säure (5.000 ml) | – | Offen | 30 | 450 | Kautschuk (4 Stück/min) | – |
| `make_silicon` | Silizium reduzieren | Quarz (2 Stück), Koks (1 Stück) | Silizium (1 Stück) | 184 | 24 | -160 (Verlust) | – | – | – | 4 | 48 | Silizium (15 Stück/min) | – |
| `make_wafer` | Wafer schneiden und polieren | Silizium (2 Stück), Seltenerderz (1 Stück) | Siliziumwafer (4 Stück) | 152 | 20 | -132 (Verlust) | – | – | – | 12 | 72 | Siliziumwafer (20 Stück/min) | – |
| `make_semiconductor` | Halbleiter ätzen | Siliziumwafer (1 Stück) | Halbleiter (2 Stück) | 5 | 6 | **+1 (Zunahme)** | Säure (5.000 ml) | – | Offen | 8 | 80 | Halbleiter (15 Stück/min) | – |
| `make_pcb` | Leiterplatte bestücken | Kunststoff (1 Stück), Kupferdraht (2 Stück), Halbleiter (1 Stück) | Leiterplatte (1 Stück) | 41 | 3 | -38 (Verlust) | – | – | – | 6 | 48 | Leiterplatte (10 Stück/min) | – |
| `make_processor` | Prozessor fertigen | Leiterplatte (1 Stück), Halbleiter (2 Stück) | Prozessor (1 Stück) | 9 | 2 | -7 (Verlust) | – | – | – | 12 | 96 | Prozessor (5 Stück/min) | – |
| `make_computer` | Computer montieren | Prozessor (1 Stück), Leiterplatte (2 Stück), Rahmen (1 Stück) | Computer (1 Stück) | 54 | 13 | -41 (Verlust) | – | – | – | 15 | 120 | Computer (4 Stück/min) | – |
| `make_sensor` | Sensor bauen | Leiterplatte (1 Stück), Halbleiter (1 Stück), Seltenerderz (1 Stück) | Sensor (1 Stück) | 110 | 4 | -106 (Verlust) | – | – | – | 10 | 80 | Sensor (6 Stück/min) | – |
| `make_controller` | Controller bauen | Prozessor (1 Stück), Leiterplatte (1 Stück), Kabel (2 Stück) | Controller (1 Stück) | 35 | 7 | -28 (Verlust) | – | – | – | 15 | 120 | Controller (4 Stück/min) | – |
| `make_bearing` | Kugellager fertigen | Stahlplatte (1 Stück), Zahnrad (2 Stück) | Kugellager (2 Stück) | 82 | 24 | -58 (Verlust) | – | – | – | 6 | 48 | Kugellager (20 Stück/min) | – |
| `make_chassis` | Fahrwerk montieren | Stahlträger (4 Stück), Kugellager (4 Stück), Elektromotor (1 Stück) | Fahrwerk (1 Stück) | 725 | 1.450 | **+725 (Zunahme)** | – | – | – | 24 | 192 | Fahrwerk (2,5 Stück/min) | – |
| `make_battery_cell` | Batteriezellen herstellen | Salz (1 Stück), Kunststoff (1 Stück) | Batteriezelle (2 Stück) | 87 | 22 | -65 (Verlust) | Säure (5.000 ml) | – | Offen | 20 | 300 | Batteriezelle (6 Stück/min) | – |
| `make_container` | Frachtcontainer bauen | Stahlplatte (4 Stück), Rahmen (1 Stück) | Frachtcontainer (1 Stück) | 302 | 950 | **+648 (Zunahme)** | – | – | – | 12 | 96 | Frachtcontainer (5 Stück/min) | – |
| `make_rail` | Schienen walzen | Stahlträger (1 Stück), Kabel (1 Stück) | Schiene (2 Stück) | 167 | 680 | **+513 (Zunahme)** | – | – | – | 6 | 48 | Schiene (20 Stück/min) | – |
| `make_locomotive` | Lokomotive montieren | Fahrwerk (2 Stück), Elektromotor (4 Stück), Controller (1 Stück) | Lokomotive (1 Stück) | 3.183 | 6.200 | **+3.017 (Zunahme)** | – | – | – | 60 | 480 | Lokomotive (1 Stück/min) | – |
| `smelt_aluminum` | Aluminium schmelzen | Bauxit (4 Stück), Koks (1 Stück) | Aluminiumbarren (1 Stück) | 384 | 28 | -356 (Verlust) | – | – | – | 6 | 360 | Aluminiumbarren (10 Stück/min) | – |
| `make_alloy` | Legierungsmodul gießen | Aluminiumbarren (2 Stück), Stahlbarren (1 Stück), Kupferbarren (1 Stück) | Legierungsmodul (1 Stück) | 151 | 64 | -87 (Verlust) | – | – | – | 12 | 360 | Legierungsmodul (5 Stück/min) | – |
| `make_turbine_component` | Turbinenteil fertigen | Legierungsmodul (2 Stück), Stahlträger (2 Stück) | Turbinenteil (1 Stück) | 432 | 280 | -152 (Verlust) | – | – | – | 18 | 540 | Turbinenteil (3,333 Stück/min) | – |
| `make_battery` | Batterie fertigen | Lithiumerz (4 Stück), Aluminiumbarren (1 Stück), Batteriezelle (2 Stück), Leiterplatte (1 Stück) | Batterie (1 Stück) | 377 | 36 | -341 (Verlust) | – | – | – | 24 | 480 | Batterie (2,5 Stück/min) | – |
| `make_shielding` | Abschirmung gießen | Beton (10 Stück), Stahlplatte (4 Stück), Legierungsmodul (1 Stück) | Abschirmung (1 Stück) | 1.040 | 350 | -690 (Verlust) | – | – | – | 24 | 192 | Abschirmung (2,5 Stück/min) | – |
| `make_nuclear_fuel` | Brennelement herstellen | Uranerz (10 Stück), Legierungsmodul (1 Stück) | Brennelement (1 Stück) | 1.414 | 95 | -1.319 (Verlust) | – | – | – | 60 | 2.400 | Brennelement (1 Stück/min) | – |
| `recover_fuel` | Brennelement aufarbeiten | Abgebranntes Brennelement (2 Stück) | Uranerz (5 Stück) | 190 | 675 | **+485 (Zunahme)** | – | – | – | 60 | 2.400 | Uranerz (5 Stück/min) | – |
| `grow_biomass` | Biomasse anbauen | – | Biomasse (4 Stück) | 0 | 1.200 | **+1.200 (Zunahme)** | Wasser (1.000 ml) | – | Offen | 24 | 144 | Biomasse (10 Stück/min) | – |
| `treat_water` | Wasser aufbereiten | – | – | 0 | 0 | 0 | Wasser (2.400 ml) | Trinkwasser (2.000 ml) | Offen | 6 | 48 | – | Trinkwasser (20.000 ml/min) |
| `make_food` | Nahrung herstellen | Biomasse (4 Stück), Salz (1 Stück) | Nahrung (4 Stück) | 1.265 | 100 | -1.165 (Verlust) | – | – | – | 24 | 240 | Nahrung (10 Stück/min) | – |
| `make_construction_kit` | Baukit fertigen | Stahlplatte (2 Stück), Beton (2 Stück), Rahmen (1 Stück) | Baukit (1 Stück) | 318 | 82 | -236 (Verlust) | – | – | – | 12 | 96 | Baukit (5 Stück/min) | – |
| `make_consumer_goods` | Konsumgüter fertigen | Kunststoff (2 Stück), Aluminiumbarren (1 Stück), Leiterplatte (1 Stück) | Konsumgüter (2 Stück) | 75 | 42 | -33 (Verlust) | – | – | – | 30 | 360 | Konsumgüter (4 Stück/min) | – |
| `make_infrastructure_module` | Infrastrukturmodul fertigen | Baukit (2 Stück), Controller (1 Stück), Kabel (4 Stück) | Infrastrukturmodul (1 Stück) | 231 | 390 | **+159 (Zunahme)** | – | – | – | 30 | 240 | Infrastrukturmodul (2 Stück/min) | – |
| `make_grid_module` | Netzmodul fertigen | Legierungsmodul (2 Stück), Kupferspule (4 Stück), Controller (1 Stück) | Netzmodul (1 Stück) | 239 | 240 | **+1 (Zunahme)** | – | – | – | 30 | 240 | Netzmodul (2 Stück/min) | – |
| `make_regional_supply_kit` | Versorgungspaket packen | Nahrung (5 Stück), Konsumgüter (2 Stück) | Versorgungspaket (1 Stück) | 167 | 165 | -2 (Verlust) | – | – | – | 15 | 120 | Versorgungspaket (4 Stück/min) | – |
| `fill_canister_fuel` | Raffinierten Brennstoff abfüllen | Eisenplatte (2 Stück) | Brennstoffkanister (4 Stück) | 70 | 76 | **+6 (Zunahme)** | Brennstoff (20.000 ml) | – | Offen | 20 | 300 | Brennstoffkanister (12 Stück/min) | – |
| `make_household_goods` | Haushaltswaren pressen | Eisenplatte (1 Stück) | Haushaltswaren (1 Stück) | 35 | 24 | -11 (Verlust) | – | – | – | 12 | 48 | Haushaltswaren (5 Stück/min) | – |
| `make_appliance` | Haushaltsgerät montieren | Kupferspule (1 Stück), Stahlplatte (1 Stück), Kabel (1 Stück) | Haushaltsgerät (1 Stück) | 105 | 95 | -10 (Verlust) | – | – | – | 12 | 96 | Haushaltsgerät (5 Stück/min) | – |
| `make_clothing` | Kleidung aus Kunstfaser nähen | Kunststoff (2 Stück) | Kleidung (1 Stück) | 44 | 2 | -42 (Verlust) | – | – | – | 12 | 48 | Kleidung (5 Stück/min) | – |
| `fill_refrigerant` | Kältemittel abfüllen | Eisenplatte (1 Stück) | Kältemittel (2 Stück) | 35 | 30 | -5 (Verlust) | Leichtöl (10.000 ml) | – | Offen | 20 | 300 | Kältemittel (6 Stück/min) | – |
| `make_heat_exchanger` | Wärmetauscher löten | Kupferspule (2 Stück), Eisenplatte (1 Stück) | Wärmetauscher (1 Stück) | 87 | 80 | -7 (Verlust) | – | – | – | 12 | 96 | Wärmetauscher (5 Stück/min) | – |
| `make_heat_pump` | Wärmepumpe montieren | Elektromotor (1 Stück), Wärmetauscher (2 Stück), Kältemittel (1 Stück), Controller (1 Stück) | Wärmepumpe (1 Stück) | 251 | 240 | -11 (Verlust) | – | – | – | 24 | 192 | Wärmepumpe (2,5 Stück/min) | – |

## Quellen und Vorgänge außerhalb des Rezeptkatalogs

- Handabbau und Miner fördern Rohstoffe aus Lagerstätten. Wasser- und Ölpumpen fördern Fluide aus Vorkommen.
- Die Ernte im Niederwald liefert Biomasse. Das Farmrezept für Biomasse steht in der Tabelle.
- Die Feldwerkstatt hat eigene Vorgänge für Ausrüstung und Meiler. Für dort nutzbare Katalogrezepte zeigt die Tabelle die Werte der Maschine.
- Startbestände und abgebrannte Brennelemente aus dem Reaktorbetrieb liegen ebenfalls außerhalb der Rezeptbilanz.
- Der Versorgungshub entpackt Versorgungspaket (1 Stück) mit 165 kg Transportgewicht zu Nahrung (5 Stück), Konsumgüter (2 Stück) mit insgesamt 167 kg Transportgewicht.
