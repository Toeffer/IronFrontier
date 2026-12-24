# Labormodelle im Spiel · Vorbereitung

Stand 24.12.2026 · Zweig `design/labor-modelle`, abgezweigt von 0.11.3 (546b3d7). Nichts davon ist auf `main`.

## Entwurf für D-98 · vorgeschlagen

**Anlass.** Der Auftraggeber hat am 24.12.2026 beauftragt, die Gebäude aus dem Designlabor (`IronFrontier_Godot_Lab/designpilot`) für das Spiel vorzubereiten.

**Regel.** Ein Gebäude oder kleines Bauteil kann ein Modell aus dem Labor tragen: eine gepackte GLB-Datei (`.glbz`) je Art in `public/models/labor/`. Das Spiel lädt sie, sobald die Art zum ersten Mal zu sehen ist. Bis dahin und bei einem Fehler bleibt das Modell aus dem Code-Bausatz (D-90). Simulation, Kollision, Anschlüsse und Spielstand sind unverändert.

**Geltung.** Bis zur Sichtabnahme nur mit dem Adresszusatz `?models=labor`, Modellstil „Tal (neu)“, Profil Mittel oder Hoch.

**Folge für D-90.** D-90 hat Blender-Modelle je Gebäude wegen der Paketgröße verworfen. Wird D-98 angenommen, ersetzt es diesen Punkt. Die 67 Dateien belegen 36 MB, davon die 26 der kleinen Bauteile rund 3 MB; D-90 rechnete mit 15 bis 30 MB.

Der Eintrag kommt erst beim Zusammenführen nach `docs/DECISIONS.md`, weil dort D-97 noch in Arbeit ist.

## Was der Export anpasst

Quelle ist `designpilot/spiel.py`, die Zuordnung steht in `spiel.json` daneben, die Bewegungen in `bewegung.py`. `spiel_paket.py <Spielordner>` halbiert danach die Texturen, rundet die Koordinaten auf einen halben Millimeter, packt jede Datei mit gzip und schreibt `lab-models.json`. Die Labormodelle selbst bleiben unverändert.

| Unterschied | Labor | Spiel | Lösung im Export |
|---|---|---|---|
| Drehsinn | rechtshändig, Anschlüsse gespiegelt | linkshändig | Modell gespiegelt, Schrift vorher gegengespiegelt |
| Bandhöhe | 1,38 m | 0,61 m | 0,77 m abgesenkt, Teile im Boden entfernt, flache Bodenplatte ergänzt |
| Lage der Linie | 0,55 m neben der Zellmitte | Zellmitte | verschoben; Gebäude mit einer Zelle werden in der Tiefe bis auf rund 80 % gestaucht |
| Rohrhöhe | 1,06 m | 0,90 m | Rohranschlüsse neu verlegt |
| Fronteinlässe | auf der Laborlinie | Zellmitte | versetzt, Lücke mit einem Bandtrog geschlossen |
| Beschriftung | englisch mit Nummer | deutsch | Name aus dem Katalog |
| Dreiecke | 30.000 bis 260.000 | höchstens 14.000 / 24.000 / 36.000 für 1 / 4 / 9 Zellen, dazu Leuchten und Glas | Schrauben entfernt, vereinfacht, danach neu gebacken |
| Entfernung | ein Modell | Fernmodell ab 36 / 46 / 56 m | zweites Netz mit denselben Texturen |
| Texturen | 4096² | 512² für eine Zelle, sonst 1024² | WebP in der GLB, beim Packen halbiert |
| Hinterer Überstand | ragt über die Grundfläche | endet an der Grundfläche | hinten eingeschoben |

### Kleine Bauteile

22 Arten aus `designpilot/bauteile.py`: Bänder, Bögen, Verteiler, Zusammenführer, Förderlift, Rohre, Ventil, Steigleitung, Bühne, Treppe, Wand, Handwagen, Messstelle, Regler, Straße und Gleise. `designpilot/klein/bauten.py` baut sie gleich in den Maßen des Spiels:

- Band bei 0,61 m, Rohr bei 0,90 m. Dazu sind Beine, Kopf der Verteiler und Rahmen des Lifts angepasst.
- Gleise sind auf unter 0,20 m Höhe gestaucht, weil Fahrzeuge auf dem Boden stehen. Die Spur ist jetzt 1,44 m und passt damit unter die Räder.
- Waren und lose Steine fehlen im Modell, die Waren zeichnet das Spiel.
- Linke Bögen entstehen im Spiel durch Spiegeln, der abwärts laufende Lift und Gleise quer durch Drehen. Eigene Dateien haben nur kreuzende Gleise (`C`) und das Signal, dessen Mast sich nicht mitdreht (`X`, `C`).
- Die Stege zwischen den Bändern sind schmaler und ohne Seitenholme.

### Anzeigen

`designpilot/anzeigen.py` entfernt den aufgemalten Zustand aus dem Modell und schreibt nach `lab-models.json`, wo das Spiel den echten zeichnet (`show`).

| Bauteil | Anzeige |
|---|---|
| Tank | Flüssigkeit hinter dem Fenster steigt mit dem Füllstand |
| Brennstofflager | Streifen in der oberen Trommel, die untere verdecken Rohre |
| Speicherbank | je Turm fünf Felder, eines je angefangenes Fünftel |
| Abklinglager | ein Licht über jedem der vier Fenster, je angefangenes Viertel |
| Versorgungshub | Tafel neben der Treppe: Nahrung grün, Wasser blau, Güter gelb, je vier Felder |
| Ventil, Blocksignal | Balken auf dem Antrieb, Lampen in den Blenden |

## Im Spiel

- `src/rendering/lab-models.ts` lädt und prüft eine Datei, `lab-models.json` nennt Datei, Lampenfuß und Bewegungen je Art. Ausgepackt wird mit dem `DecompressionStream` des Browsers, ohne neue Bibliothek.
- Die Modelle laden nacheinander. Im Startmenü lädt das Spiel schon die Arten aus dem Spielstand, den „Fortsetzen“ öffnet. Der Ladeweg des Miners (`pilot-miner.ts`) ist dafür in zwei gemeinsame Funktionen aufgeteilt.
- `FactoryView` wechselt nach dem Laden Gebäude und Bauvorschau aus.
- 34 der 41 Arten haben bewegliche Teile: Lüfter, Roboter, Krane, Regalbediengeräte, Rührer, Schnecken, Presse, Elektroden, Ofentür, Karusselle, Pumpengestänge und weitere. Jedes Teil hat Drehpunkt, Achse und eine Bahn aus Stützstellen. Das Spiel fährt sie im Takt des Auftrags oder mit fester Umlaufzeit ab, nur bei arbeitenden Gebäuden und nur im Nahbereich. Lager, Depots und Bahnhof bewegen sich, solange Ware darin liegt. Bei Pause stehen sie still.
- `AnimatedFactory` zeichnet bei Labormodellen keine Teile des Bausatzes, weil sie an dessen Maßen hängen.
- Bewegungen ohne Texturberechnung ansehen: `spiel.py` mit Atlasgröße 0 zeigt Ruhe- und Endstellung nebeneinander.
- `tests/unit/lab-models.test.ts` prüft für jede Datei Größe, Fernmodell und ob an jedem Anschluss der Porttabelle mittig eine Öffnung sitzt, dazu Bewegungen (Rückkehr in die Ruhestellung, Grundriss), Vorschau, Laden, Wechsel und Ausfall.
- Kleine Bauteile im Verbund: `IF_KINDS=klein:band,klein:lift,klein:rohr,klein:gleis` und weitere Ansichten aus `tests/fixtures/small-parts.ts`.
- Bilder: `IF_LAB=1 IF_WORKS=<name> IF_KINDS=smelter:in,smelter:out npx playwright test -c review.config.ts tests/review/works.spec.ts`. `:in`, `:out` und `:side` zeigen das Gebäude allein mit Bändern und Rohren an allen Anschlüssen, `IF_ROTATION` dreht es, `IF_LATER=1` macht zwei Sekunden später ein zweites Bild, `IF_WAIT` verlängert die Wartezeit vor der Messung. `tests/review/lab-loading.spec.ts` misst Aussetzer beim Laden.

## Messung vom 24.12.2026

Profil Hoch, 1280 × 720, dicht bebaute Prüfszene, Median / p95 in ms. Welche der beiden Grafikkarten des Rechners der Prüfbrowser benutzt, ist nicht festgestellt.

| Zustand | Aluminiumwerk | Stahlwerk | Elektronikassembler |
|---|---|---|---|
| Bausatz, 6 s nach Spielbeginn (zwei Läufe) | 28,4–28,7 / 32,5–33,1 | 15,7–15,8 / 17,5–17,7 | 27,2–27,6 / 30,8–31,5 |
| Labor mit Bewegung, 12 s (ein Lauf) | 22,4 / 24,9 | 14,5 / 16,6 | 24,6 / 27,7 |
| Draw Calls Bausatz / Labor | 399 / 281 | 220 / 193 | 352 / 291 |

Mit kleinen Bauteilen und Anzeigen, je ein Lauf; Bausatz nach 7 s, Labor in den ersten beiden Szenen nach 13 s, sonst nach 7 s:

| Zustand | Aluminiumwerk | Elektronikassembler | Bandanlage mit Lift | Gleise |
|---|---|---|---|---|
| Bausatz | 28,6 / 34,3 | 27,2 / 30,4 | 15,3 / 17,3 | 11,2 / 13,0 |
| Labor | 17,9 / 20,7 | 22,3 / 24,6 | 14,6 / 16,9 | 11,1 / 12,1 |

In den ersten beiden Szenen lag p95 nach 7 s noch bei 56 und 62 ms, weil das Laden in die Messung fällt.

- **Größe der Gebäude:** 33 MB statt 81 MB. Mit vollen Texturen lag die Bildzeit in den ersten Sekunden bei rund 120 ms; halbe Texturen sind in den Nahbildern bei 1280 × 720 nicht davon zu unterscheiden. Höhere Auflösungen sind nicht geprüft.
- **Laden:** 38 Arten sind nach rund 3 s geladen. Wer sofort weiterspielt, sieht in dieser Zeit Aussetzer bis rund 110 ms, in einem Lauf einmal 200 ms. Nach 4 s im Startmenü war das Laden vor Spielbeginn fertig, und die ersten Sekunden liefen ohne Aussetzer (längstes Bild 29 ms).

## Offen bis zur Übernahme

1. **Bewegung.** Ohne bewegliche Teile sind Tank, Brennstofflager, Polymerdepot, Siliziumofen, Reaktor, Wohnmodul und Durchgangslager. Lichtbogen, Glut und Bänder in den Gebäuden sind unbewegt.
2. **Farbe der Flüssigkeit.** Tank und Rohre zeigen jede Flüssigkeit im selben Blau.
3. **Mast, Bohrturm und Fahrzeuge.** Sie behalten ihre bisherigen Modelle, ebenso das Geländer der Bühnen.
4. **Erstes Gebäude einer Art.** Wer im Spiel eine neue Art baut, sieht beim Laden ihres Modells noch einen kurzen Aussetzer und den Wechsel vom Bausatzmodell.
5. **Offline-Paket.** `scripts/offline.mjs` nimmt jede Datei aus `dist` auf. Nach dem Zusammenführen laden also alle Browser-Spieler die 36 MB, auch ohne eingeschaltete Labormodelle. Vorher entscheiden, ob das so bleiben soll.
6. **Quellen.** Das Labor ist kein Git-Repository. Vor der Übernahme gehören Skripte und Export nach `art/blender/`.
7. **Abnahme.** Sichtprüfung der Wasserpumpe im Spiel, `test:e2e`, Durchspieltest, Desktop-Paket und WebGPU-Bilder mit eingeschaltetem Labor.

