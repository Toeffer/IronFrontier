# Iron Frontier – Concept Atlas / Artwork-Übergabe

Stand: 11.12.2026 · Repository `Toeffer/IronFrontier`, `main`, Commit `c7bdc46440abdccd9395710e7460f3774b2bf12d`.

## Status und Verwendung

V0.4.1 ist der letzte ausgewiesene Build; V0.5 Paket A/B ist umgesetzt. Fünf Elektronikmaschinen sind baubar; Messstelle und Regler gehören zu Paket C und sind noch nicht freigegeben. Der Katalog enthält 37 Typen inklusive Logistikmodule. Für die fünf bereits illustrierten Typen Miner, Schmelzer, Konstruktor, Generator und Lager sind frühere Artworks vorgesehen. Die vorliegende Serie ergänzt alle übrigen 32 Typen.

Die 39 JPGs sind eigenständig prozedural gerenderte 3D-Konzeptentwürfe (32 Gebäude/Module, 7 Umweltmotive), keine fotorealistischen KI-Bilder, keine produktionsfertigen GLB-Modelle und keine Screenshots des Spiels. Die Silhouetten sind Vorschläge; Maße im Kopf der Bilder sind **Grundflächen des Baurasters**, nicht exakte Modellabmessungen. Die Modelle enthalten illustrative Flansche und Anschlüsse; bei Konflikten hat der aktuelle Code Vorrang. Kein Repository wurde verändert.

### Quellen (auf den geprüften Commit festgelegt)

- [package.json](https://github.com/Toeffer/IronFrontier/blob/c7bdc46440abdccd9395710e7460f3774b2bf12d/package.json)
- [docs/IMPLEMENTATION_STATUS.md](https://github.com/Toeffer/IronFrontier/blob/c7bdc46440abdccd9395710e7460f3774b2bf12d/docs/IMPLEMENTATION_STATUS.md)
- [src/data/catalog.ts](https://github.com/Toeffer/IronFrontier/blob/c7bdc46440abdccd9395710e7460f3774b2bf12d/src/data/catalog.ts)
- [src/data/fluids.ts](https://github.com/Toeffer/IronFrontier/blob/c7bdc46440abdccd9395710e7460f3774b2bf12d/src/data/fluids.ts)
- [src/core/terrain.ts](https://github.com/Toeffer/IronFrontier/blob/c7bdc46440abdccd9395710e7460f3774b2bf12d/src/core/terrain.ts)
- [src/rendering/landscape.ts](https://github.com/Toeffer/IronFrontier/blob/c7bdc46440abdccd9395710e7460f3774b2bf12d/src/rendering/landscape.ts)
- [src/rendering/factory.ts](https://github.com/Toeffer/IronFrontier/blob/c7bdc46440abdccd9395710e7460f3774b2bf12d/src/rendering/factory.ts)
- [src/rendering/ports.ts](https://github.com/Toeffer/IronFrontier/blob/c7bdc46440abdccd9395710e7460f3774b2bf12d/src/rendering/ports.ts)
- [docs/VISUAL_REVIEW.md](https://github.com/Toeffer/IronFrontier/blob/c7bdc46440abdccd9395710e7460f3774b2bf12d/docs/VISUAL_REVIEW.md)

## Visuelle Regeln

- Frontier Industrial: Industrieorange `#D88A2D`, Graphit `#29343A`, Stahl `#849398`, Petrol `#32666A`, Betriebslicht `#53CFD0`, Prozesshitze `#FF9B42`. Keramikfarbene Gehäuse kennzeichnen Elektronik und Forschung; sie sind ein neuer Art-Direction-Vorschlag.
- Die bisherigen heroischen Artworks bleiben Stilreferenz, aber die kleineren Modelle müssen in die reale Belegung passen. 4-m-Zelle; 1×1 = 4×4 m, 2×2 = 8×8 m, 3×3 = 12×12 m.
- Sichtbare Maschinenbewegungen: Pressen/Roboter nur bei Produktion, Turbine nur bei Betrieb, getrennte Statussignale für blockiert/wartend/aktiv entsprechend vorhandener Logik.
- Orange und Cyan sind Designfarben, keine alleinige Kennzeichnung von Betriebszustand oder Fluidtyp. Bestehende Status- und Anschlusskonventionen beibehalten.
- Für tatsächliche GLB-Modelle korrekte Einheiten, Pivot, Ports, Kollisionen, LODs, Materialien und Animationen aus dem Repository übernehmen. Assetwechsel dürfen Produktionslogik, Speicherstände und Bauraster nicht ändern.

## Gebäude und Logistikelemente

| ID | Name | Grundfläche | Designidee | Artwork |
|---|---|---:|---|---|
| `belt` | Förderband | 4 × 4 m | Offener Rollengurt · orange Schutzschiene | [JPG](buildings/belt.jpg) |
| `curve` | Kurvenband | 4 × 4 m | 90°-Bogen · sichtbarer Materialpfad | [JPG](buildings/curve.jpg) |
| `splitter` | Splitter | 4 × 4 m | Ein Eingang / bis zu drei Ausgänge | [JPG](buildings/splitter.jpg) |
| `merger` | Zusammenführer | 4 × 4 m | Mehrere Eingänge / gemeinsamer Ausgang | [JPG](buildings/merger.jpg) |
| `buffer` | Durchgangslager | 4 × 4 m | Zwischenpuffer · Ein- und Ausgang | [JPG](buildings/buffer.jpg) |
| `belt_mk2` | Förderband Mk2 | 4 × 4 m | Verstärkter Stahlrahmen · hohe Förderleistung | [JPG](buildings/belt_mk2.jpg) |
| `curve_mk2` | Kurvenband Mk2 | 4 × 4 m | Verstärkte Bogenführung | [JPG](buildings/curve_mk2.jpg) |
| `coke_oven` | Koksofen | 4 × 4 m | Kohle → Koks · feuerfeste Kammer | [JPG](buildings/coke_oven.jpg) |
| `steelworks` | Stahlwerk | 8 × 8 m | Zwei Eingänge · Stahl und Schlacke getrennt | [JPG](buildings/steelworks.jpg) |
| `assembler` | Montageanlage | 8 × 8 m | Roboterzelle · drei Wareneingänge | [JPG](buildings/assembler.jpg) |
| `research_lab` | Forschungsstation | 4 × 4 m | Geschütztes Labor · Funkmast und Fensterband | [JPG](buildings/research_lab.jpg) |
| `coal_generator` | Kohlegenerator | 4 × 4 m | Kessel, Turbine und Abgasführung | [JPG](buildings/coal_generator.jpg) |
| `power_pole` | Strommast | 4 × 4 m | Stahlmast · Isolatoren und Statussignal | [JPG](buildings/power_pole.jpg) |
| `pipe` | Rohr | 4 × 4 m | Flanschanschlüsse · Stahlrohr auf Stütze | [JPG](buildings/pipe.jpg) |
| `pipe_curve` | Rohrbogen | 4 × 4 m | 90°-Bogen · modulare Flansche | [JPG](buildings/pipe_curve.jpg) |
| `pipe_tee` | T-Stück | 4 × 4 m | Dreifachverteiler · gleiche Anschlussnorm | [JPG](buildings/pipe_tee.jpg) |
| `valve` | Ventil | 4 × 4 m | Erkennbares Handrad · gerichteter Durchfluss | [JPG](buildings/valve.jpg) |
| `tank` | Tank | 4 × 4 m | Vertikaler Druckbehälter · Füllstandsanzeige | [JPG](buildings/tank.jpg) |
| `water_pump` | Wasserpumpe | 4 × 4 m | Kompakte Kreiselpumpe · Ansaugstutzen | [JPG](buildings/water_pump.jpg) |
| `oil_pump` | Ölpumpe | 4 × 4 m | Fördergestänge · Rohölanschluss | [JPG](buildings/oil_pump.jpg) |
| `refinery` | Raffinerie | 12 × 12 m | Drei Destillationstürme · ein Eingang, zwei Ausgänge | [JPG](buildings/refinery.jpg) |
| `polymer_plant` | Polymeranlage | 12 × 12 m | Extruder · Kunststoffausgabe und Restfluid | [JPG](buildings/polymer_plant.jpg) |
| `chemical_plant` | Chemiewerk | 12 × 12 m | Reaktionsbehälter · getrennte Feststoff- und Fluidports | [JPG](buildings/chemical_plant.jpg) |
| `polymer_depot` | Polymer-Lieferdepot | 4 × 4 m | Versandmodul · Kunststoff- und Kautschukbehälter | [JPG](buildings/polymer_depot.jpg) |
| `fuel_storage` | Brennstofflager | 4 × 4 m | Abgesetzter Brennstofftank · Füllstand | [JPG](buildings/fuel_storage.jpg) |
| `silicon_furnace` | Siliziumofen | 8 × 8 m | Hochtemperaturkammer · Quarz und Koks | [JPG](buildings/silicon_furnace.jpg) |
| `wafer_station` | Waferstation | 8 × 8 m | Polierteller · geschützte Präzisionsmechanik | [JPG](buildings/wafer_station.jpg) |
| `semiconductor_fab` | Halbleiterfertiger | 8 × 8 m | Gekapselte Prozesskammern · Säureanschluss | [JPG](buildings/semiconductor_fab.jpg) |
| `pcb_line` | Leiterplattenlinie | 8 × 8 m | Bestückungsroboter · sichtbarer Leiterplattenpfad | [JPG](buildings/pcb_line.jpg) |
| `electronics_assembler` | Elektronikassembler | 8 × 8 m | Montagezellen · fertige Rechentechnik | [JPG](buildings/electronics_assembler.jpg) |
| `signal_sensor` | Messstelle | 4 × 4 m | Optischer Messkopf · Paket C / in Vorbereitung | [JPG](buildings/signal_sensor.jpg) |
| `signal_controller` | Regler | 4 × 4 m | Steuerpult · Paket C / in Vorbereitung | [JPG](buildings/signal_controller.jpg) |

## Natur und Weltgestaltung

Die aktuelle Spielwelt misst 384 × 256 m (96 × 64 Zellen), `terrainVersion` 4. Das Layout der Entwürfe ist **nicht** geografisch maßstäblich und darf bestehende Savegames nicht verändern. Die Flussdarstellung ist ein Vorschlag für eine zukünftige Erweiterung, keine bereits implementierte Flussmechanik. Derzeit existieren Wasser- und Rohölvorkommen als definierte Zellen.

| Motiv | Umsetzungshinweis | Artwork |
|---|---|---|
| Baumfamilien | Tannen und Hochlandnadelbäume aus bestehender Formensprache entwickeln; Laubbäume am Wasser als optionale Variante. | [JPG](environment/01_baeume.jpg) |
| Bodenvegetation | Gras, Farn und Sträucher als instanzierte Vegetation; nahe Bauflächen ausdünnen. | [JPG](environment/02_pflanzen.jpg) |
| Gestein und Vorkommen | Granit, Quarz blaugrau, seltene Erden violettgrau; Salz separat hell/weiß halten. | [JPG](environment/03_geologie.jpg) |
| Startregion | Breite, ebene Bauflächen; Wälder und felsige Höhenzüge am Rand; freie Sicht auf Versorgungsstation. | [JPG](environment/04_startregion.jpg) |
| Gebirgspass | Freie Logistikachse; keine neuen Props auf der passierbaren Strecke oder in bestehenden Bauzellen. | [JPG](environment/05_gebirgspass.jpg) |
| Östliche Industrieregion | Rohöl, Wasser, Schwefel, Salz, Quarz und seltene Erden visuell unterscheidbar; vorhandene Koordinaten erhalten. | [JPG](environment/06_ostregion.jpg) |
| Fluss und Ufer | Natürliche Mäander, Ufervegetation und geringe Strömungsvisualisierung. Neue wasserführende Zellen nur nach eigener Spiel-/Terrain-Spezifikation und Migration. | [JPG](environment/07_fluss.jpg) |

## Empfohlene Implementierung

1. V0.5 Paket C und laufenden Releaseplan nicht verändern. Priorität: fünf vorhandene Elektronikmaschinen grafisch aufwerten, Messstelle und Regler vorbereiten, danach Chemie und Schwerindustrie.
2. Die Codebasis `src/rendering/factory.ts`, `ports.ts` und `src/data/catalog.ts` ist verbindlich für Grundflächen, Stutzen und Orientierung. Für Flüssigkeiten zusätzlich `src/data/fluids.ts`. Keine frei erfundenen Anschlüsse übernehmen.
3. Modelle im Babylon.js-Renderer zunächst als separate optionale Mesh-Variante integrieren. Bestehende prozedurale Modelle als Fallback erhalten. Keine externen Laufzeit-CDNs.
4. Vegetation und Landschaft zunächst rein visuell verbessern; Terrainhöhen, `ground()`, Buildability, Scanner und gespeicherte Zellen erhalten. Flüsse erst nach separatem Designentscheid.
5. Reproduzierbare Screenshots mit `npm run review`, Maschinenaufstellung in vier Drehungen, Materialanschlüsse, Statusleuchten, Kollisionen und Performance prüfen. Typecheck, Lint, Vitest, Build und relevante E2E-Tests ausführen.
6. Dieses Artwork-Paket nicht ungefiltert in `public/` einchecken; Konzeptreferenzen unter `art/concepts/` oder `docs/concepts/` ablegen.

## Übersichten


- [01_logistik](overview/01_logistik.jpg)
- [02_industrie](overview/02_industrie.jpg)
- [03_chemie](overview/03_chemie.jpg)
- [04_elektronik](overview/04_elektronik.jpg)
- [05_natur](overview/05_natur.jpg)
- [06_landschaft](overview/06_landschaft.jpg)
