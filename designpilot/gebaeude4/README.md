# Ölpumpe, Tank und Raffinerie

Stand 23.12.2026, abgenommen. Bilder: [Vergleich.html](Vergleich.html).

Reihenfolge nach dem Technologiebaum des Spiels: Nach der Wasserpumpe folgen Tank, Ölpumpe und Raffinerie. Alle drei haben nur Rohranschlüsse, keine Bänder.

| Gebäude | Aufbau | Fläche | Dreiecke | Höhe |
|---|---|---|---|---|
| Ölpumpe, `OIL PUMP 12` | Tiefpumpe mit Servoantrieb: Bohrlochkopf links, Schwinge mit Gegengewichten, Abscheider mit Schauglas, Ausgang mit Schieber rechts. | 4 × 4 m | 44.396 | 3,6 m |
| Tank, `TANK 13` | Stehender Behälter mit hohem Fenster, Skala und Schwimmer zeigt den Füllstand. Anschluss links und rechts, kein Strom nötig. | 4 × 4 m | 34.877 | 4,7 m |
| Raffinerie, `REFINERY 14` | Siehe Ablauf. | 12 × 12 m | 197.438 | 9,5 m |

Ablauf der Raffinerie: Rohöl kommt links an und läuft durch den elektrischen Heizer in die große Kolonne. Leichtes steigt nach oben, wird im Luftkühler flüssig, sammelt sich im liegenden Behälter und verlässt vorn rechts die Anlage; ein Teil geht über die kleine Pumpe zurück auf die Kolonne. Schweres fließt unten in die zweite Kolonne, dann in den stehenden Tank und hinten rechts hinaus. Farbringe: braun Rohöl, gelb Leichtöl, rotbraun Schweröl. Kein Schornstein, keine Fackel, kein Dampf.

Ein Eingang links Mitte, zwei Ausgänge rechts vorn und hinten, wie in der Anschlusstabelle des Spiels. Strom kommt nur über Masten und Freileitungen.

## Bauen

`bauten.py` enthält die Formen und nutzt die `bauten.py` aus `../gebaeude3`, `../gebaeude2` und `../gebaeude`; `variant.py` ruft den Szenenbau von `../gebaeude` auf. Nach einer Änderung an `bauten.py` die Teile `Oelpumpe`, `Tank`, `Raffinerie` und `Band` neu backen, sonst bricht der Szenenbau ab. Änderungen an den gemeinsamen Dateien erkennt er hier nicht.

`blender --background --factory-startup --python-exit-code 1 --python gebaeude4/bauten.py -- Tank`

Danach wie in [../miner2/README.md](../miner2/README.md), mit `gebaeude4` statt `miner2`. Interaktiv: `node .\babylon.mjs --dir=gebaeude4 --view`, Kameras mit den Tasten 1 bis 6.

## Messwerte

Ein Lauf auf der RTX 5060, 1280 × 720: Godot 5,5 bis 6,1 ms je Bild (Median), Babylon.js 3,9 bis 8,5 ms (Mittel, `mean_drained_ms`). Szene: 2.232.004 Dreiecke, GLB 257 MB.

## Offen für eine Übernahme ins Spiel

- Bewegliche Teile (Schwinge, Kurbeln, Lüfter) und der Füllstand sind noch nicht getrennt, einfachere Fernmodelle fehlen.
- Rohrhöhe: Das Labor nutzt 1,06 m, mit dem Spiel nicht abgeglichen.
