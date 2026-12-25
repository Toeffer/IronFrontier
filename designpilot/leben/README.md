# Lebender Planet: Vorschläge zur Abnahme, Runde 3

Stand 25.12.2026. Planet, Landschaft, Pflanzen, Tiere, Himmel und Klang für IronFrontier, gebaut im Designlabor. Am Spiel ist nichts geändert.

- **Zuerst umhergehen:** `Landschaft ansehen.cmd` doppelt anklicken. Es öffnet sich ein eigenes Edge-Fenster auf der NVIDIA-Karte. Die Adresse nicht in den normalen Browser kopieren: Der rechnet auf der Prozessorgrafik und schafft nur 2 Bilder je Sekunde. Zum Umsehen einmal ins Bild klicken, Esc gibt die Maus wieder frei. Die Tasten stehen unten links im Bild, `M` öffnet die Reiseziele. Diese Datei und die Abnahmeseite verraten, was es zu entdecken gibt.
- **Danach abnehmen:** `Abnahme.html` doppelt anklicken. Nach der Abnahme vom 25.12.2026 sind nur noch die fünfzehn geänderten Vorschläge offen, sie stehen oben unter „Das ist neu“. Dort je Vorschlag „Annehmen“ oder „Ändern“ wählen, dann „Ergebnis kopieren“ und in den Chat einfügen.
- **Leitidee:** `VISION.md`. **Verlauf mit Urteilen und Annahmen:** `FORTSCHRITT.md`.
- **Frühere Runden:** `runde1/` mit Seite, Bildern und Skripten, `runde2/` mit Bildern und Filmen.

## Was neu ist

Der Planet ist ein lebender Magnet. Alles folgt seinem Feld, statt Holz und Grün gibt es Eisen in Anlassfarben. Die Kugel, ihre Größe und die dreizehn Gebiete stammen aus Runde 2, ihr Aussehen ist neu.

| Bereich | Inhalt |
|---|---|
| Landschaften | alle 13 neu gestaltet, am stärksten Gebirge, Kristallfelder, Polareis, Glutfelder, Moor, Wüste und Riff |
| Himmel und Tageslauf | jadegrüner Himmel, gekämmte Wolken, täglicher Feldumschlag, wandernder Eisenregen, Feldlinien bei Nacht, Schacht am Magnetpol |
| Schwebende Berge | ziehen als Gürtel um den Planeten, an einem Grat kann man aufsteigen und mitfahren |
| Wasser | See in Kämmen, Meeresboden mit glühender Naht und Streifen, Riff als Irrgarten |
| Tiere | 15 neue Arten mit Ruhezeiten und Reaktionen auf Spieler, Licht und Wetter. Die 15 Arten aus Runde 2 sind entfernt |
| Pflanzen | 19 Arten auf der Abnahmeseite, drei davon reagieren auf den Spieler |
| Klang | im Browser erzeugt: Grundton des Feldes, Pflanzen, Wetter |
| Figur | Formen aus Runde 2 in Weiß und Rostrot, eigene Haltung beim Fliegen |

Maße und Dreieckszahlen stehen in `modelle/<name>.json` und auf der Abnahmeseite.

## Was offen bleibt

- **Kein neues Urteil des Kritikers.** Seine Noten (Idee 8, Ausführung 5, Stimmung 6, Fremdheit 7) gelten für den Stand vor dieser Nachbesserung. Danach habe nur ich die Bilder angesehen.
- **Der Ton ist nur gemessen, nicht gehört.** Pegel und Tonhöhen stimmen. Ob er gut klingt, kannst nur du beurteilen.
- **Bewegungen sind an Bildfolgen und Messungen geprüft,** nicht mit der Hand gespielt. Ob sich etwas zäh oder hektisch anfühlt, merkst du erst beim Gehen.
- **Unverändert, weil du es angenommen hast:** Korallen und Wismutwürfel haben weiter Formen, die es auf der Erde gibt. Auch schwebende Berge kennt man aus einem Film, nur das Wasser fällt hier anders.
- **Weiche Tiere:** Durch Strähne, Schwärme und den Sandschreiber kann man hindurchgehen, alle anderen Tiere sind fest.
- **Berge über Anlagen:** Der Gürtel zieht nur zwischen 11° Süd und 6° Nord der magnetischen Breite. Die Fabrik im Grasland liegt weit außerhalb. Wer später im Gürtel baut, bekommt Schatten ab. Ob man dort bauen darf, ist eine Entscheidung für das Spiel.

## Aufbau

| Teil | Aufgabe |
|---|---|
| `welt/` | Viewer: `kugel.js` (Höhen, örtliche Koordinaten), `gelaende.js` (Boden, Wasser), `dinge.js` (Pflanzen, Steine, Inseln), `fest.js` (was die Figur aufhält, auch Tiere), `feldtiere.js`, `feldtiere2.js`, `nadelvolk.js` (Tiere), `leben.js` (Herden und Figur), `shader.js` (Oberflächen), `himmel.js`, `regen.js`, `faeden.js`, `glut.js`, `sand.js`, `schlund.js` (Himmel, Wetter, Orte), `klang.js`, `haende.js`, `teilchen.js`, `main.js` (Steuerung, Reisen, Aufnahmen) |
| `planet/` | fertige Planetendaten: sechs Würfelseiten mit Höhe und Boden, Gegenstände, Herden |
| `modelle/` | Modelle als GLB, dazu Maße als JSON. `<name>_1.glb` und `_2.glb` sind vereinfachte Fassungen für die Ferne |
| `koerper.py` | gemeinsame Bibliothek der Modelle: Formen, Texturen, Knochen, Export |

## Befehle

| Zweck | Befehl |
|---|---|
| Selbsttest: Tasten und Maus, Weltumrundung, Hindernisse, Steine, Gürtel, Füße, Tierwege, Klang, Bildzeit an allen Orten | `node serve.mjs pruefen` |
| Nur Füße und Bodenkontakt, nur Gürtel, nur Klang, nur Hindernisse | `node serve.mjs pruefen fuesse`, `gurt`, `klang` oder `hart` |
| Bewegungsstreifen: zwölf Bilder über einen Zyklus oder eine Zeitspanne, nach `out/` | `node serve.mjs gang <Tier oder Bild> <Sekunden>` |
| Bilder neu | `python bilder.py`, dann `node serve.mjs bilder [Name]` |
| Filme neu | `python bilder.py`, dann `node serve.mjs clips [Name]` |
| Bilder in drei Browsern gleichzeitig, mit Übersichtsblatt `out/blatt.jpg` | `bash blatt.sh bilder 400 4 <Name> …` |
| Filme grob ansehen, vier Standbilder je Film in `out/` | `BPS=4 STREIFEN=1 bash blatt.sh clips 1 1 clip-<Name> …` |
| Bildzeit messen | `node serve.mjs bilder tempo <Name>` |
| Planet neu berechnen (rund 3 Minuten) | `bash planet.sh`, danach `python bilder.py`, weil sich Standorte verschieben |
| Modell neu bauen | `N=4 bash alle.sh fauna4.py angler nordling`, ebenso `flora3.py`, `flora4.py`, `land.py`, `figur.py` |
| Arme und Werkzeuge neu bauen (Arme rund 5 Minuten) | `N=2 bash alle.sh hand.py arm_r arm_l` |
| Vereinfachte Fassungen großer Steine und Inseln | `bash leise.sh stufen.py -- <name> …` nach jeder Änderung am Modell |

`serve.mjs` stellt alles nur auf diesem Rechner bereit. Blender läuft ohne Fenster.

## Gemessen

RTX 5060 Laptop, Edge ohne Fenster, 1.920 × 1.080, Mittel aus 40 Bildern je Ort und Tageszeit. Das gilt für den Planeten allein, ohne Fabrik und Simulation. Beim Gehen im sichtbaren Fenster waren es am 25.12.2026 rund 70 Bilder je Sekunde mit einzelnen Aussetzern bis 140 ms, während ein zweiter Planet im normalen Browser die Prozessorgrafik auslastete.

| Ort | Tag / Abend / Nacht, ms je Bild |
|---|---|
| Grasland | 8,9 / 10,4 / 9,8 |
| Wald | 9,0 / 8,7 / 8,8 |
| Gebirge | 8,6 / 8,6 / 8,3 |
| Wüste | 6,5 / 7,5 / 5,7 |
| Küste | 5,7 / 5,9 / 5,6 |
| Schwebende Berge | 9,4 / 9,5 / 9,2 |
| Schwarzes Moor | 8,7 / 7,9 / 7,8 |
| Glutfelder | 7,4 / 7,1 / 7,1 |
| Kristallfelder | 7,4 / 8,9 / 7,4 |
| Steinwald | 8,5 / 8,3 / 8,1 |
| Polareis | 6,3 / 7,0 / 7,2 |
| Riff | 6,5 / 6,6 / 6,3 |
| Tiefsee | 6,8 / 5,8 / 5,9 |

Selbsttest am 25.12.2026: 77 von 77 Prüfungen bestanden. Die Werte schwanken von Messung zu Messung um etwa 1 ms, die ersten Bilder an einem Ort dauern länger. Die Grenze liegt bei 11 ms, damit neben dem Planeten Platz für Fabrik und Simulation bleibt.

## Herkunft

Formen, Bewegungen, Planet, Sternbilder und Klänge sind selbst erzeugt. Bodenbilder stammen von Poly Haven (CC0). Namen, Autoren und Adressen stehen in `quellen/quellen.json`.

## Für den Einbau ins Spiel zu klären

- **Bauen auf der Kugel:** Das Spiel rechnet mit einem ebenen Raster. Die sechs Würfelseiten lassen sich als sechs Raster nutzen. An den acht Ecken der Würfelseiten (35,3° Nord und Süd, 45°, 135°, 225° und 315° Ost) treffen nur drei Felder zusammen. Dort darf nichts gebaut werden, Förderbänder und Schienen müssen außen herum.
- **Alte Spielstände:** Sie liegen auf der ebenen Karte und müssen weiter laden. Der Planet braucht deshalb einen eigenen Kartentyp.
- **Schwerkraft, Wegfindung, Züge und Minikarte** rechnen bisher mit „oben ist y“.
- **Speicher:** Texturen stecken jetzt in jeder Modelldatei. Für das Spiel sollten Pflanzen sich ein gemeinsames Blattbild teilen.
- **Fernfassungen** gibt es nur für große Steine und Inseln, noch nicht für Tiere und Figur.
- **Tiere** gehen feste Wege. Gebauten Anlagen weichen sie noch nicht aus.
- **Klang** entsteht im Browser und ist noch nicht mit den Geräuschen des Spiels abgestimmt.
- **Bauen und bewegte Berge:** Der Gürtel zieht nur zwischen 11° Süd und 6° Nord der magnetischen Breite über das Land. Zu entscheiden ist, ob man dort bauen darf und dann Schatten hinnimmt.
- **Messung** im Spiel mit großer Fabrik steht aus.
