# Generator, Presse und Lager

Stand 23.12.2026, abgenommen; danach Stromanschluss auf Masten und Freileitungen umgestellt. [Vergleich.html](Vergleich.html) zeigt die drei Gebäude und darunter die bisherige Linie im selben Renderer.

Der Spielleitfaden baut nach der Schmelze Konstruktor und Lager; der Generator versorgt die Linie. Grundlage waren die Bildvorlagen 03 bis 05, ohne deren Kamine und Orange.

| Gebäude | Aufbau | Dreiecke | Höhe |
|---|---|---|---|
| Generator, `BIOGEN 05` | Trichter mit Biomasse, Förderschnecke, leuchtender Zellstapel mit Kupferwicklungen, Umrichter oben, Batterien vorn. Kein Kessel, kein Dampf. | 86.244 | 4,16 m |
| Konstruktor, `SERVO PRESS 03` | Elektrische Presse: zwei Servomotoren, Rollenspindeln, Stößel, Werkzeugmagazin, glühendes Werkstück, Bedienfeld | 67.781 | 4,88 m |
| Lager, `DEPOT 04` | Offenes Regal mit nummerierten Behältern und Lift, Rolltor unter dem Dach, geschlossener Bandausgang rechts | 76.313 | 4,83 m |
| Strommast | Stahlmast mit drei Isolatoren, Leitungshöhe 6,30 m wie im Spiel | 17.040 | 6,54 m |

Strom kommt nur über Masten und Freileitungen, jedes Gebäude hat dafür drei Isolatoren. Am Boden liegen keine Kabel.

Jedes Gebäude liegt einzeln in `modelle/`, Ursprung in der Zellenmitte, mit eigenem 4K-Texturatlas. Alle bleiben in der 4 × 4 m großen Zelle; nur einzelne Halme des Ballens am Generator ragen 5 cm darüber hinaus.

## Bauen

`bauten.py` enthält die Formen, `variant.py` setzt sie ins Tal. Nach einer Änderung an `bauten.py` alle fünf Teile neu backen (`Generator`, `Presse`, `Lager`, `Mast`, `Band`), sonst bricht der Szenenbau mit einem Hinweis ab:

`blender --background --factory-startup --python-exit-code 1 --python gebaeude/bauten.py -- Presse`

Danach wie in [../miner2/README.md](../miner2/README.md), mit `gebaeude` statt `miner2`. Interaktiv: `node .\babylon.mjs --dir=gebaeude --view`, Kameras mit den Tasten 1 bis 6.

## Messwerte

Ein Lauf auf der RTX 5060, 1280 × 720: Godot 4,1 bis 5,9 ms je Bild (Median), Babylon.js 2,3 bis 4,0 ms (Mittel, `mean_drained_ms`). Szene: 1.562.835 Dreiecke, GLB 184 MB.

## Offen für eine Übernahme ins Spiel

- Bandhöhe: Das Labor nutzt 1,06 m am Ausgang und 1,58 m am Eingang, das Spiel 0,61 m.
- Bewegliche Teile (Stößel, Lift, Lüfter) sind noch nicht getrennt, einfachere Fernmodelle fehlen.
- Der Füllstand von Lager und Trichter ist fest modelliert.
