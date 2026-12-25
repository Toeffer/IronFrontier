# Montageanlage, Kohlegenerator und Wasserpumpe

Stand 24.12.2026. Abgenommen am 23.12.; danach bekam die Montageanlage einen Tisch hinter dem vorderen Eingang (noch nicht abgenommen). Gemeinsame Vergleichsseite: [../gebaeude2/Vergleich.html](../gebaeude2/Vergleich.html).

Reihenfolge nach dem Spielleitfaden: Nach dem Stahlwerk kommen Montageanlage und Kohlegenerator. Die Wasserpumpe ist das erste Gebäude der Fluidtechnik.

| Gebäude | Aufbau | Fläche | Dreiecke | Höhe |
|---|---|---|---|---|
| Montageanlage, `ASSEMBLER 09` | Offene Halle. Träger und Schrauben kommen links an, ein drittes Teil vorn. Drei Roboter schrauben, schweißen und setzen Träger am Drehtisch, der fertige Rahmen läuft hinten rechts hinaus. | 8 × 8 m | 141.239 | 5,18 m |
| Kohlegenerator, `CARBON CELL 10` | Kohlenstoff-Brennstoffzelle: Schnecke im Glasrohr, drei glühende Zellstapel, Kupferschienen, Umrichter, Tanks für das Abgas. Kein Kessel, kein Schornstein. | 4 × 4 m | 75.341 | 4,64 m |
| Wasserpumpe, `HYDRO PUMP 11` | Filter links, stehende Turbinenpumpe mit Schauglas, Druckleitung mit Schieber rechts. Die Saugleitung führt hinten in den Fluss. | 4 × 4 m | 50.566 | 4,56 m |

Strom kommt nur über Masten und Freileitungen. Ein- und Ausgänge der Montageanlage liegen wie in der Anschlusstabelle des Spiels: zwei hinten, einer seitlich, ein Ausgang vorn (im Labor nach links gedreht).

## Bauen

`bauten.py` enthält die Formen und nutzt `../gebaeude2/bauten.py` und `../gebaeude/bauten.py`; `variant.py` ruft den Szenenbau von `../gebaeude` auf. Nach einer Änderung an `bauten.py` die Teile `Montage`, `Kohlekraft`, `Pumpe` und `Band` neu backen, sonst bricht der Szenenbau ab. Änderungen an den gemeinsamen Dateien erkennt er hier nicht.

`blender --background --factory-startup --python-exit-code 1 --python gebaeude3/bauten.py -- Pumpe`

Danach wie in [../miner2/README.md](../miner2/README.md), mit `gebaeude3` statt `miner2`. Interaktiv: `node .\babylon.mjs --dir=gebaeude3 --view`, Kameras mit den Tasten 1 bis 6.

## Messwerte

Ein Lauf auf der RTX 5060, 1280 × 720: Godot 4,2 bis 6,0 ms je Bild (Median), Babylon.js 2,2 bis 4,2 ms (Mittel, `mean_drained_ms`). Szene: 1.869.564 Dreiecke, GLB 217 MB.

## Offen für eine Übernahme ins Spiel

- Bandhöhe: Das Labor nutzt 1,06 m am Ausgang und 1,58 m am Eingang, das Spiel 0,61 m.
- Bewegliche Teile (Roboter, Drehtisch, Schnecke, Pumpenwelle) sind noch nicht getrennt, einfachere Fernmodelle fehlen.
- Die Saugleitung gehört zur Szene, nicht zum Pumpenmodell.
