# Lebender Planet: Vorschläge zur Abnahme, Runde 2

Stand 25.12.2026. Planet, Landschaft, Pflanzen, Tiere und Spielfigur für IronFrontier, gebaut im Designlabor. Am Spiel ist nichts geändert.

- **Abnahme:** `Abnahme.html` doppelt anklicken, je Vorschlag „Annehmen“ oder „Ändern“ wählen, dann „Ergebnis kopieren“ und in den Chat einfügen.
- **Umhergehen:** `Landschaft ansehen.cmd` doppelt anklicken. Die Tasten stehen unten links im Bild, `M` öffnet die Reiseziele.
- **Runde 1:** Seite, Bilder und Skripte liegen in `runde1/`.

## Inhalt

| Bereich | Vorschläge |
|---|---|
| Planet | Kugel mit 1.304 m Radius und 8.193 m Umfang, 13 Lebensräume, Höhen von −102 bis +140 m, eigene Drehung mit Tag und Nacht |
| Himmel | 9 Sternbilder, Milchstraße, Ringplanet, 2 Monde, Polarlicht, Wolken, die man von oben und unten sieht |
| Schwebende Berge | 34 Inseln mit Bewuchs, Ranken und Wasserfällen, begehbar |
| Wasser | Flüsse mit Strömung, Brandung, Wasserfälle, Unterwasserwelt mit Riff und Tiefsee, Lava |
| Felsen | 10 neue Formen, jede in ihrem Gebiet |
| Pflanzen | 12 Arten aus Runde 1, 15 neue |
| Tiere | 7 überarbeitete Arten, 8 neue |
| Figur | neue Hände mit Knochen, neue Bewegungen, Schwimmen, Anzug A (weiß, rostrot) und B (orange) |

Maße und Dreieckszahlen stehen in `modelle/<name>.json` und auf der Abnahmeseite.

## Aufbau

| Teil | Aufgabe |
|---|---|
| `welt/` | Viewer: `kugel.js` (Höhen, örtliche Koordinaten), `gelaende.js` (Boden, Wasser), `dinge.js` (Pflanzen, Steine, Inseln), `leben.js` (Tiere), `haende.js`, `himmel.js`, `teilchen.js`, `main.js` (Steuerung, Reisen, Aufnahmen) |
| `planet/` | fertige Planetendaten: sechs Würfelseiten mit Höhe und Boden, Gegenstände, Herden |
| `modelle/` | Modelle als GLB, dazu Maße als JSON. `<name>_1.glb` und `_2.glb` sind vereinfachte Fassungen für die Ferne |
| `koerper.py` | gemeinsame Bibliothek der Modelle: Formen, Texturen, Knochen, Export |

## Befehle

| Zweck | Befehl |
|---|---|
| Selbsttest: Tasten, Weltumrundung, Steine, Füße, Tierwege, Bildzeit an allen Orten | `node serve.mjs pruefen` |
| Bilder neu | `python bilder.py`, dann `node serve.mjs bilder [Name]` |
| Filme neu | `python bilder.py`, dann `node serve.mjs clips [Name]` |
| Bilder in drei Browsern gleichzeitig, mit Übersichtsblatt `out/blatt.jpg` | `bash blatt.sh bilder 400 4 <Name> …` |
| Filme grob ansehen, vier Standbilder je Film in `out/` | `BPS=4 STREIFEN=1 bash blatt.sh clips 1 1 clip-<Name> …` |
| Bildzeit messen | `node serve.mjs bilder tempo <Name>` |
| Planet neu berechnen (rund 2 Minuten) | `bash planet.sh`, danach `python bilder.py`, weil sich Standorte verschieben |
| Modell neu bauen | `N=4 bash alle.sh fauna.py kullerling moosruecken`, ebenso `fauna2.py`, `flora.py`, `flora2.py`, `land.py`, `figur.py` |
| Arme und Werkzeuge neu bauen (Arme rund 5 Minuten) | `N=2 bash alle.sh hand.py arm_r arm_l` |
| Vereinfachte Fassungen großer Steine und Inseln | `bash leise.sh stufen.py -- <name> …` nach jeder Änderung am Modell |

`serve.mjs` stellt alles nur auf diesem Rechner bereit. Blender läuft ohne Fenster.

## Gemessen

RTX 5060 Laptop, Edge ohne Fenster, 1.920 × 1.080, Mittel aus 40 Bildern je Ort und Tageszeit. Das gilt für den Planeten allein, ohne Fabrik und Simulation.

| Ort | Tag / Abend / Nacht, ms je Bild |
|---|---|
| Grasland | 9,6 / 9,2 / 9,1 |
| Wald | 9,4 / 10,0 / 9,6 |
| Gebirge | 6,8 / 7,4 / 6,7 |
| Wüste | 5,4 / 5,9 / 5,2 |
| Küste | 8,9 / 8,7 / 10,0 |
| Schwebende Berge | 9,2 / 9,8 / 9,8 |
| Nebelmoor | 7,1 / 7,7 / 7,8 |
| Glutfelder | 6,0 / 6,0 / 5,6 |
| Kristallfelder | 5,5 / 5,8 / 5,4 |
| Steinwald | 7,8 / 7,9 / 7,9 |
| Polareis | 7,0 / 6,9 / 6,4 |
| Korallenriff | 9,0 / 9,5 / 8,4 |
| Tiefsee | 6,3 / 7,0 / 7,0 |

Selbsttest am 25.12.2026: 74 von 74 Prüfungen bestanden.

## Herkunft

Formen, Bewegungen, Planet und Sternbilder sind selbst erzeugt. Bodenbilder stammen von Poly Haven (CC0). Namen, Autoren und Adressen stehen in `quellen/quellen.json`.

## Für den Einbau ins Spiel zu klären

- **Bauen auf der Kugel:** Das Spiel rechnet mit einem ebenen Raster. Die sechs Würfelseiten lassen sich als sechs Raster nutzen. An den acht Ecken der Würfelseiten (35,3° Nord und Süd, 45°, 135°, 225° und 315° Ost) treffen nur drei Felder zusammen. Dort darf nichts gebaut werden, Förderbänder und Schienen müssen außen herum.
- **Alte Spielstände:** Sie liegen auf der ebenen Karte und müssen weiter laden. Der Planet braucht deshalb einen eigenen Kartentyp.
- **Schwerkraft, Wegfindung, Züge und Minikarte** rechnen bisher mit „oben ist y“.
- **Speicher:** Texturen stecken jetzt in jeder Modelldatei. Für das Spiel sollten Pflanzen sich ein gemeinsames Blattbild teilen.
- **Fernfassungen** gibt es nur für große Steine und Inseln, noch nicht für Tiere und Figur.
- **Tiere** gehen feste Wege. Gebauten Anlagen weichen sie noch nicht aus.
- **Geräusche** der Tiere, des Wassers und der neuen Gebiete fehlen.
- **Messung** im Spiel mit großer Fabrik steht aus.
