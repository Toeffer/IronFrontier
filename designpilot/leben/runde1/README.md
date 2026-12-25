# Lebende Landschaft: Vorschläge zur Abnahme

Stand 24.12.2026. Landschaft, Pflanzen, Tiere und Spielfigur für IronFrontier, gebaut im Designlabor. Am Spiel ist nichts geändert.

- **Abnahme:** `Abnahme.html` doppelt anklicken, je Vorschlag „Annehmen“ oder „Ändern“ wählen, dann „Ergebnis kopieren“ und in den Chat einfügen.
- **Umhergehen:** `Landschaft ansehen.cmd` doppelt anklicken. Die Tasten stehen unten links im Bild.

## Inhalt

| Bereich | Vorschläge |
|---|---|
| Landschaft | Grasland, Wald, Gebirge, Wüste, Küste, Himmel mit Ringplanet und Mond, je Tag und Abend |
| Felsen | Wand, Nadel, Bogen, Platten, zwei Blöcke, Basaltsäulen; je Lebensraum eingefärbt |
| Pflanzen | 9 Arten, Niederwald in 3 Stufen, 3 Gräser |
| Tiere | Moosrücken, Kullerling, Gratläufer, Uferstelzer, Segelrochen, Dünenpflug, Glimmer |
| Figur | Anzug A (weiß, rostrot) und B (orange); Handschuhe, Ärmel, Hammer, Meißel, Handbohrer, Kabelrolle, Stecker |

Maße und Dreieckszahlen stehen in `modelle/<name>.json` und auf der Abnahmeseite.

## Befehle

| Zweck | Befehl |
|---|---|
| Selbsttest: Tasten, Laufwege, rutschende Füße, alle zehn Szenen | `node serve.mjs pruefen` |
| Bilder neu | `python bilder.py`, dann `node serve.mjs bilder [Teil des Namens]` |
| Filme neu | `node serve.mjs clips [Teil des Namens]` |
| Bildzeit messen | `node serve.mjs bilder tempo <Name>` |
| Modell neu bauen | `N=4 bash alle.sh fauna.py kullerling moosruecken` (ebenso `flora.py`, `figur.py`, `land.py`) |

`koerper.py` ist die gemeinsame Bibliothek (Formen, Texturen, Knochen, Export). `viewer.js` zeigt die Szenen, `serve.mjs` stellt sie nur auf diesem Rechner bereit. Die Szenen liegen als JSON und Höhenraster in `szenen/`. Blender läuft dabei ohne Fenster.

## Gemessen

RTX 5060 Laptop, 1.920 × 1.080, Edge ohne Fenster, Mittel aus 90 Bildern: Grasland 11 ms, Wald 11 ms, Gebirge 11 ms, Wüste 6 ms, Küste 6 ms je Bild. Das gilt für diese Szenen allein, ohne Fabrik und Simulation.

## Herkunft

Formen und Bewegungen sind selbst erzeugt. Bodenbilder und Himmel stammen von Poly Haven (CC0); Namen, Autoren und Adressen stehen in `quellen/quellen.json`. Ringplanet und Mond sind in den Himmel gerechnet.

## Fehlt noch für das Spiel

- einfachere Fernmodelle für Pflanzen, Tiere und Figur
- ein gemeinsames Blattbild: Jetzt steckt es in jeder Pflanzendatei (je rund 3,4 MB)
- Anschluss an die Karte des Spiels: Boden, Felsen und Bewuchs aus den Kartendaten statt aus festen Szenen
- Wege der Tiere um gebaute Anlagen; hier stehen die Wege vorher fest
- Geräusche der Tiere
- Messung im Spiel mit großer Fabrik
