# Produktionsketten und Rezeptvertrag

## Allgemein

Inputs/Outputs pro Job, Dauer in Sekunden (in ganzzahlige Ticks umrechnen), Raten = Menge × 60 / Dauer. Maschinenlast in Gebäudedaten, nicht doppelt in Rezepten verbuchen. Alle Werte sind fiktive Spielbalance, keine realen Verfahren. Fünf MVP-Rezepte aus Referenz erhalten, sofern V0.2 sie nicht bewusst geändert hat. Für V0.3 sind die folgenden Werte ein konsistenter Startvorschlag; P0 kleiner spielbarer Kern, 40–60 Gesamt-Rezepte als optionales Ausbauziel.

| Rezept-ID | Maschine | Input | Output | s | Output/min |
|---|---|---|---|---:|---|
| smelt_iron | smelter | 1 iron_ore | 1 iron_ingot | 2 | 30 |
| smelt_copper | smelter | 1 copper_ore | 1 copper_ingot | 2 | 30 |
| make_plate | constructor | 2 iron_ingot | 1 iron_plate | 4 | 15 |
| make_rod | constructor | 1 iron_ingot | 1 iron_rod | 2 | 30 |
| make_wire | constructor | 1 copper_ingot | 2 copper_wire | 2 | 60 |
| make_concrete | constructor | 2 limestone | 1 concrete | 3 | 20 |
| make_coke | coke_oven | 2 coal | 1 coke | 4 | 15 |
| make_steel | steelworks | 2 iron_ingot + 1 coke | 2 steel_ingot + 1 slag | 6 | 20 Stahl + 10 Schlacke |
| make_aggregate | constructor | 1 slag | 1 aggregate | 3 | 20 |
| concrete_recovery | constructor | 1 aggregate + 1 limestone | 1 concrete | 3 | 20 |
| steel_plate | constructor | 2 steel_ingot | 1 steel_plate | 4 | 15 |
| steel_beam | constructor | 2 steel_ingot | 1 steel_beam | 4 | 15 |
| make_screw | constructor | 1 iron_rod | 4 screw | 4 | 60 |
| make_gear | constructor | 2 iron_rod | 1 gear | 4 | 15 |
| make_frame | assembler | 2 steel_beam + 4 screw | 1 frame | 8 | 7.5 |
| make_cable | constructor | 2 copper_wire | 1 cable | 3 | 20 |
| make_coil | assembler | 4 copper_wire + 1 iron_rod | 1 copper_coil | 6 | 10 |
| make_rotor | assembler | 2 steel_plate + 2 gear | 1 rotor | 8 | 7.5 |
| make_stator | assembler | 1 steel_plate + 2 copper_coil | 1 stator | 8 | 7.5 |
| make_motor | assembler | 1 rotor + 1 stator + 1 cable | 1 electric_motor | 12 | 5 |

Miner: je 30/min Eisen/Kupfer/Kohle/Kalkstein bei Basispurity; Kohlegenerator 40 MW als Startwert, verbraucht 6 coal/min (1 Stück je 10 s bei aktiver Erzeugung, Energie auch bei Stillstand anderer Maschinen konsistent buchen); alter Generator bleibt als Schwarzstartquelle. Assembler mit mindestens 3 unterschiedlichen Input-Ports oder 2 Ports mit expliziter Filter-/Mischlogik für 3 Inputtypen; P0 bevorzugt 3 Ports. Stahlwerk mit getrenntem Output für Schlacke; jede Maschine kann pro Itemtyp mehrere Stück puffern, Mindestkapazität mindestens eine komplette Rezeptcharge, z.B. 40 je Typ. Stahlwerk und Assembler haben 2×2 Rasterzellen; Portkoordinaten explizit; Abweichung bei bestehendem Footprint nur dokumentiert.

## Beispiel: 5 Motoren/min ohne Nebenbedarf

Motor-Assembler 5/min benötigt 5 Rotoren, 5 Statoren, 5 Kabel/min. Das ergibt 15 Stahlplatten/min (10 Rotor, 5 Stator), 10 Zahnräder/min, 10 Spulen/min und 5 Kabel/min. Stahlplatten brauchen 30 Stahlbarren/min, Spulen und Kabel 50 Draht/min; Zahnräder und Spulen zusammen 30 Eisenstangen/min. Die 30 Stahlbarren/min benötigen 30 Eisenbarren + 15 Koks/min und erzeugen 15 Schlacke/min; zusätzlich 30 Eisenbarren/min für Stangen. Folglich mindestens 60 Eisenerz/min, 30 Kohle/min nur für Koks (plus Generatorbrennstoff), 25 Kupfererz/min. Zwei Eisenminer und zwei Stahlwerke (ein Werk reicht nicht), ein Kupferminer, zusätzliche Kohleförderung und getrennte Schlackeabfuhr. Dimensioniere mit ganzen Maschinen, gedrosselten Rezepten oder Staupuffern. Prüfe Kabel-/Spulen-/Stahlplatten-Verteilung über Splitter/Merger; keine Annahme unbegrenzter Bandkapazität. Werte sind idealisiert ohne Anlaufzeit, Forschung und sonstige Bauproduktion.

## Spätere Kernketten

- V0.4: Rohöl → Raffinerie → Schwer-/Leichtöl → Brennstoff/Kunststoff/Kautschuk; Wasser + Schwefel → Säure; Abfall/Nebenprodukt sichtbar und nutzbar. Flüssigkeitsflüsse mit Tanks und Pumpen, keine Feststoff-/Fluid-Vermischung.
- V0.5: Quarz → Silizium → Wafer → Halbleiter; Kunststoff + Kupfer + Halbleiter → Leiterplatte → Prozessor/Computer → Sensor/Controller. Steuerlogik eröffnet Auslastungs- und Prioritätsregeln.
- V0.6: Stahlträger + Lager + Motor → Fahrwerk; Stahl + Kabel → Schienen; Container als Transportkapazität, nicht kostenloser Itemteleport.
- V0.7: Erz → abstrakter Kernbrennstoff → Reaktor → Strom + verbrauchter Brennstoff; Abwärme/Kühlwasser optional als Spielsystem, Entsorgung/Recycling begrenzt. Bauxit → Aluminium → Legierung; Energiespeicher mit Verlusten.
- V0.8: Wasseraufbereitung + Anbau → Trinkwasser/Nahrung; Rahmen + Beton + Kabel → Baukit; Kunststoff + Elektronik → Konsumgüter. Nachfrage aus realen Bewohnerzahlen und Servicelevels.
- V0.9: regionale Spezialisierung → Infrastrukturmodule → Netzausbau; interregionale Nachfrage/Angebot über Transport.
- 1.x Space Age (früher V0.10/V1.0): Treibstoff + Legierungen + Rechner → Raketenstufen; orbitaler Rahmen + Solarpanel → Station; planetare Module als Abschlussprojekt.
- V2.0: Asteroidenerz/Eis → Weltraumwerkstoffe und Treibstoff → Raumfahrzeuge → Solarkollektor/Schwarmcontroller → Energie und Expansion.
- V3.0: mehrere spezialisierte Systeme → Relais, Koloniekeim, Antrieb → autonome Fabrik → Megastrukturmodule. Reisezeit und Kapazität bleiben echte Einschränkungen.

Spätere exakte Rezeptmengen nach vorangegangenem Playtest definieren; keine willkürlichen finalen Zahlen Jahre im Voraus. Release-Spezifikationen enthalten testbare Kernketten und Akzeptanzkriterien.
