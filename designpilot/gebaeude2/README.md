# Forschungsstation, Koksofen und Stahlwerk

Stand 23.12.2026, zweite Fassung, abgenommen. [Vergleich.html](Vergleich.html) zeigt sie zusammen mit den Gebäuden 09 bis 11 aus [../gebaeude3](../gebaeude3/README.md), darunter die vorherige Fassung (Bilder in `alt/`).

| Gebäude | Aufbau | Fläche | Dreiecke | Höhe |
|---|---|---|---|---|
| Forschungsstation, `RESEARCH 06` | Glaskapsel zwischen weißen Rippen. Eine Erzprobe schwebt zwischen zwei Feldspulen in drei Kardanringen, dahinter projizierte Anzeigen. Schleuse rechts. | 4 × 4 m | 57.146 | 4,38 m |
| Koksofen, `COKE OVEN 07` | Eine große gewölbte Backsteinkammer mit Eisenreifen und genieteter Hubtür. Elektrisch beheizt, Beschickung von oben, der Koks rutscht vorn in die Wanne. | 4 × 4 m | 91.742 | 4,62 m |
| Stahlwerk, `STEELWORKS 08` | Von links nach rechts: zwei Becherwerke (Eisenbarren, Koks), Rutschen in den stehenden Ofen, vorn Rinne, Verteiler, Kupferkokille, Strang, Kühlung und Schere bis zum Ausgang, hinten Schlackenrinne, Abschreckbecken und Band zum zweiten Ausgang. | 8 × 8 m | 145.304 | 6,49 m |

Strom kommt nur über Masten und Freileitungen. Der Mast stammt aus `../gebaeude/modelle/`.

## Bauen

`bauten.py` enthält die Formen und nutzt gemeinsame Teile aus `../gebaeude/bauten.py`; `variant.py` ruft den Szenenbau von `../gebaeude` auf. Nach einer Änderung an `bauten.py` die Teile `Forschung`, `Koksofen`, `Stahlwerk` und `Band` neu backen, sonst bricht der Szenenbau ab. Eine Änderung an `../gebaeude/bauten.py` wirkt auf beide Ordner; dort erkennt der Szenenbau veraltete Modelle, hier nur den Mast.

`blender --background --factory-startup --python-exit-code 1 --python gebaeude2/bauten.py -- Koksofen`

Danach wie in [../miner2/README.md](../miner2/README.md), mit `gebaeude2` statt `miner2`. Interaktiv: `node .\babylon.mjs --dir=gebaeude2 --view`, Kameras mit den Tasten 1 bis 6.

## Messwerte

Ein Lauf auf der RTX 5060, 1280 × 720: Godot 5,0 bis 6,8 ms je Bild (Median), Babylon.js 2,4 bis 4,4 ms (Mittel, `mean_drained_ms`). Szene: 1.905.726 Dreiecke, GLB 220 MB.

## Offen für eine Übernahme ins Spiel

- Bandhöhe: Das Labor nutzt 1,06 m am Ausgang und 1,58 m am Eingang, das Spiel 0,61 m.
- Bewegliche Teile (Ringe, Ofentür, Becherwerke, Lanze, Schere) sind noch nicht getrennt, einfachere Fernmodelle fehlen.
- Glas, Projektionen und Feld sind durchscheinende Materialien und müssen im Spiel richtig sortiert werden.
