# Lebender Planet: Vorschläge zur Abnahme, Runde 3

Stand 25.12.2026. Planet, Landschaft, Pflanzen, Tiere, Himmel und Klang für IronFrontier, gebaut im Designlabor. Am Spiel ist nichts geändert.

- **Zuerst umhergehen:** `Landschaft ansehen.cmd` doppelt anklicken. Es öffnet sich ein eigenes Edge-Fenster auf der NVIDIA-Karte. Die Adresse nicht in den normalen Browser kopieren: Der rechnet auf der Prozessorgrafik und schafft nur 2 Bilder je Sekunde. Zum Umsehen einmal ins Bild klicken, Esc gibt die Maus wieder frei. Die Tasten stehen unten links im Bild, `M` öffnet die Reiseziele. Diese Datei und die Abnahmeseite verraten, was es zu entdecken gibt.
- **Danach abnehmen:** `Abnahme.html` doppelt anklicken, je Vorschlag „Annehmen“ oder „Ändern“ wählen, dann „Ergebnis kopieren“ und in den Chat einfügen.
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
| Figur | unverändert aus Runde 2 |

Maße und Dreieckszahlen stehen in `modelle/<name>.json` und auf der Abnahmeseite.

## Was nicht gelungen ist

- **Das Schlussurteil des Kritikers ist gemischt.** Idee 8, Fremdheit 7, Überraschung 7, aber Ausführung 5, Zusammenhalt 6, Stimmung 6. Bewegung 6, nur nach Standbildern und deshalb vorläufig. Repariert nach dem Urteil und vom Kritiker bestätigt: Rauschen an Felswänden und knickende Bögen beim Puls.
- **Eisplatten:** Ihr Fuß endet weiter in einer geraden Schnittkante, das ist laut Kritiker der schlimmste verbliebene Fehler. Die schwarzen Flecken dort sind weg. Reifhügel als Übergang habe ich gebaut und verworfen, sie sahen aus wie Papierkappen. Große Platten können außerdem in einen tief hängenden schwebenden Berg ragen.
- **Harte Kanten am Boden:** Seegras und die Bogenfüße an der Küste stecken im Boden, wirken aber abgeschnitten.
- **Der Ton ist nur gemessen, nicht gehört.** Pegel und Tonhöhen stimmen, ob er gut klingt, kannst nur du beurteilen.
- **Bewegungen sind an Bildfolgen und Messungen geprüft,** nicht mit der Hand gespielt. Ob sich etwas zäh oder hektisch anfühlt, merkst du erst beim Gehen.
- **Der Planet von außen überzeugt nicht.** Die Wolken stehen wie Borsten ab, und der Gürtel der schwebenden Berge ist aus dem All kaum zu erkennen. Auch vom Boden wirken die Wolken wie wiederholte Pinselstriche. Ein Versuch mit mehr Abwechslung brachte zu wenig.
- **Manche Nächte sind zu dunkel,** vor allem im Riff, im Wald und in der Wüste. In der Wüstennacht stehen die schwebenden Berge als flache helle Umrisse vor den Sternen.
- **Lava:** Ihre Ufer sind kantig. Wo sie das Wasser erreicht, endet sie hart, ohne Dampf und ohne Erstarren.
- **Der Waldfluss** trägt zwei auffällig regelmäßige Reihen kleiner Kämme und wölbt sich in Kurven zu stark.
- **Gegen die eigene Leitidee:** Die Teller des Tontellers und viele untere Blätter im Wald wirken grünlich. Magentafarbene Abende sieht man deutlich nur an der Küste.
- **Noch zu bekannt:** Die schwebenden Berge mit Wasserfällen erinnern an einen berühmten Film, der Ringplanet an Saturn. Seeigel, Korallen und Seegras sind Erdformen in anderer Farbe, ebenso Basaltsäulen und Wismutwürfel.
- **Gegenlicht brennt aus.** Am Meer, im Moor und auf den Glutplatten werden große Flächen fast weiß.
- **Wenig Luft im Grasland:** 9 bis 11 ms je Bild, je nach Messung. Bei 60 Bildern je Sekunde bleiben für Fabrik und Simulation rund 6 ms.
- **Hände und Figur** sind bis auf neue Reaktionen des Sandes und der Tiere unverändert aus Runde 2.
- **Schwebende Berge ziehen über gebaute Anlagen hinweg.** Sie bleiben über dem Land, werfen aber Schatten.
- **Aufräumen fehlt teilweise:** Code und Skripte der alten Tiere aus Runde 2 liegen noch in `leben.js` und `fauna*.py`, ihre Modelle sind gelöscht.

## Aufbau

| Teil | Aufgabe |
|---|---|
| `welt/` | Viewer: `kugel.js` (Höhen, örtliche Koordinaten), `gelaende.js` (Boden, Wasser), `dinge.js` (Pflanzen, Steine, Inseln), `fest.js` (was die Figur aufhält), `feldtiere.js`, `feldtiere2.js`, `nadelvolk.js` (Tiere), `leben.js` (Herden und Figur), `shader.js` (Oberflächen), `himmel.js`, `regen.js`, `faeden.js`, `glut.js`, `sand.js`, `schlund.js` (Himmel, Wetter, Orte), `klang.js`, `haende.js`, `teilchen.js`, `main.js` (Steuerung, Reisen, Aufnahmen) |
| `planet/` | fertige Planetendaten: sechs Würfelseiten mit Höhe und Boden, Gegenstände, Herden |
| `modelle/` | Modelle als GLB, dazu Maße als JSON. `<name>_1.glb` und `_2.glb` sind vereinfachte Fassungen für die Ferne |
| `koerper.py` | gemeinsame Bibliothek der Modelle: Formen, Texturen, Knochen, Export |

## Befehle

| Zweck | Befehl |
|---|---|
| Selbsttest: Tasten und Maus, Weltumrundung, Hindernisse, Steine, Gürtel, Füße, Tierwege, Klang, Bildzeit an allen Orten | `node serve.mjs pruefen` |
| Nur Füße und Bodenkontakt, nur Gürtel, nur Klang | `node serve.mjs pruefen fuesse`, `gurt` oder `klang` |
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
| Grasland | 10,9 / 9,1 / 8,7 |
| Wald | 8,7 / 8,5 / 8,5 |
| Gebirge | 8,1 / 7,8 / 7,6 |
| Wüste | 8,0 / 6,6 / 7,2 |
| Küste | 6,3 / 6,2 / 6,2 |
| Schwebende Berge | 8,9 / 9,1 / 8,6 |
| Schwarzes Moor | 7,6 / 7,5 / 7,3 |
| Glutfelder | 6,9 / 6,6 / 6,5 |
| Kristallfelder | 6,6 / 7,5 / 7,1 |
| Steinwald | 9,3 / 9,1 / 9,5 |
| Polareis | 7,9 / 8,3 / 7,7 |
| Riff | 8,1 / 8,1 / 7,9 |
| Tiefsee | 10,4 / 7,5 / 7,1 |

Selbsttest am 25.12.2026: 73 von 73 Prüfungen bestanden. Die Werte schwanken von Messung zu Messung um etwa 1 ms, die ersten Bilder an einem Ort dauern länger. Die Grenze liegt bei 11 ms, damit neben dem Planeten Platz für Fabrik und Simulation bleibt.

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
- **Bauen und bewegte Berge:** Der Gürtel der schwebenden Berge zieht über gebaute Anlagen hinweg. Er bleibt über dem Land, wirft aber Schatten.
- **Messung** im Spiel mit großer Fabrik steht aus.
