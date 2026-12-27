# Labormodelle im Spiel

Stand 27.12.2026 · Zweig `gebaeude-runde2-spiel` (zweite Runde der Gebäude), abgezweigt von `design/labor-modelle` auf Stand 0.11.5 (c8a79bd). Nichts davon ist auf `main`, nichts ist veröffentlicht. Die Abnahme der zweiten Runde steht aus.

Regel, Geltung und Laden stehen in [D-98](../DECISIONS.md).

## Was der Export anpasst

Quelle ist `designpilot/spiel.py`, die Zuordnung steht in `spiel.json` daneben, die Bewegungen in `bewegung.py`. `spiel_paket.py <Spielordner>` halbiert danach die Texturen, rundet die Koordinaten auf einen halben Millimeter, packt jede Datei mit gzip und schreibt `lab-models.json`. Die Labormodelle selbst bleiben unverändert.

| Unterschied | Labor | Spiel | Lösung im Export |
|---|---|---|---|
| Drehsinn | rechtshändig, Anschlüsse gespiegelt | linkshändig | Modell gespiegelt, Schrift vorher gegengespiegelt |
| Bandhöhe | 1,38 m | 0,61 m | 0,77 m abgesenkt, Teile im Boden entfernt, Fundament aus Gestein ergänzt (`grund.py`): folgt dem Grundriss, läuft flach aus und reicht 1,3 m in den Boden |
| Lage der Linie | 0,55 m neben der Zellmitte | Zellmitte | verschoben; Gebäude mit einer Zelle werden in der Tiefe bis auf rund 80 % gestaucht |
| Rohrhöhe | 1,06 m | 0,90 m | Rohranschlüsse neu verlegt |
| Fronteinlässe | auf der Laborlinie | Zellmitte | versetzt, Lücke mit einem Bandtrog geschlossen |
| Beschriftung | englisch mit Nummer | keine | entfällt an allen Gebäuden |
| Dreiecke | 30.000 bis 260.000 | höchstens 14.000 / 24.000 / 36.000 für 1 / 4 / 9 Zellen, dazu Leuchten und Glas | Schrauben entfernt, vereinfacht, danach neu gebacken |
| Entfernung | ein Modell | Fernmodell ab 36 / 46 / 56 m | eigenes, einfach gebautes Netz mit eigener Textur (`fern.py`), rund 1.700 / 2.700 / 3.900 Dreiecke, einzelne große Anlagen bis 4.900; das Spiel erlaubt 5.000 |
| Texturen | 4096² | 512² für eine Zelle, sonst 1024² | WebP in der GLB, beim Packen halbiert |
| Hinterer Überstand | ragt über die Grundfläche | endet an der Grundfläche | hinten eingeschoben |

### Fernmodelle

Die Fernmodelle der ersten Runde entstanden durch Ausdünnen des Nahmodells und verloren dabei Flächen. `designpilot/fern.py` baut sie neu: Jedes Bauteil wird durch einen einfachen geschlossenen Körper ersetzt (Quader, Drehkörper, Hülle oder das Bauteil selbst). Ausgewählt wird nach dem, was aus 36 Richtungen zu sehen ist, Umrisse zählen dreifach.

`node aufnahme.mjs pruefen --dir=<Ordner> [Arten]` vergleicht im Labor nah und fern im Umschaltabstand aus 16 Richtungen: Umriss, Löcher, Splitter, feine Teile, Farbe und Lampen. Ein fehlerhaftes Modell beendet den Aufruf mit Fehlercode 1. Vom Stand der ersten Runde fallen 75 von 76 Modellen durch.

### Kleine Bauteile

22 Arten aus `designpilot/bauteile.py`: Bänder, Bögen, Verteiler, Zusammenführer, Förderlift, Rohre, Ventil, Steigleitung, Bühne, Treppe, Wand, Handwagen, Messstelle, Regler, Straße und Gleise. `designpilot/klein/bauten.py` baut sie gleich in den Maßen des Spiels:

- Band bei 0,61 m, Rohr bei 0,90 m. Dazu sind Beine, Kopf der Verteiler und Rahmen des Lifts angepasst.
- Gleise sind auf unter 0,20 m Höhe gestaucht, weil Fahrzeuge auf dem Boden stehen. Die Spur ist jetzt 1,44 m und passt damit unter die Räder.
- Waren und lose Steine fehlen im Modell, die Waren zeichnet das Spiel.
- Linke Bögen entstehen im Spiel durch Spiegeln, der abwärts laufende Lift und Gleise quer durch Drehen. Eigene Dateien haben nur kreuzende Gleise (`C`) und das Signal, dessen Mast sich nicht mitdreht (`X`, `C`).
- Die Stege zwischen den Bändern sind schmaler und ohne Seitenholme.

### Mast, Bohrturm und Fahrzeuge

Auch sie baut `designpilot/klein/bauten.py` in Spielmaßen.

- **Mast:** Die mittlere Klemme sitzt auf 6,30 m, der Leitungshöhe des Spiels. Ein Mast mit Netzkupplung (`power_poleGrid`) trägt einen Trafo auf einer Konsole, mit Zuleitungen vom Querträger. Es gibt keine Kabel am Boden.
- **Freileitungen:** Jedes Labormodell mit Stromanschluss nennt in `lab-models.json` seine drei Klemmen (`head`). Das Spiel zieht drei Leiter von Klemme zu Klemme statt eines Leiters in die Gebäudemitte. `spiel.py` mit Atlasgröße −1 trägt die Klemmen in einen vorhandenen Export nach.
- **Bohrturm:** ersetzt den Miner aus `miner-pilot.glb`, steht ohne Fundament auf dem Vorkommen und kommt seit der zweiten Runde aus `gebaeude21/bauten.py`. Der Auslass liegt auf Bandhöhe. Schnecke und Antrieb bewegen sich nur im Betrieb. Lädt die Datei nicht, bleibt der bisherige Miner.
- **Fahrzeuge:** LKW und Waggon beladen und leer, dazu die Lokomotive, auf 3,6 bis 3,8 m Länge neu aufgebaut, weil die Laborfahrzeuge 5 bis 6,4 m lang sind. Züge stehen auf den Schienen (0,19 m), LKW auf der Fahrbahn (0,105 m). Die Räder rollen nach der gefahrenen Strecke, ihr Umfang steht als `period` in Metern in `lab-models.json`. Alle fünf laden zusammen, sobald ein Fahrzeug zu sehen ist.
- **Geländer der Bühnen:** `deck_rail` ersetzt in `deck-rails.ts` das gelbe Geländer an freien Kanten.
- Wagen, die am Bahnhof noch im Feld ihres Vordermanns stehen (D-50), sind mit Labormodellen ausgeblendet.

### Anzeigen

`designpilot/anzeigen.py` entfernt den aufgemalten Zustand aus dem Modell und schreibt nach `lab-models.json`, wo das Spiel den echten zeichnet (`show`).

| Bauteil | Anzeige |
|---|---|
| Tank | Flüssigkeit steigt mit dem Füllstand, von mehreren Seiten zu sehen |
| Brennstofflager | senkrechter Streifen steigt mit dem Füllstand |
| Speicherbank | 16 Felder an den Türmen, der Reihe nach |
| Abklinglager | Tafel vorn mit vier Feldern, je angefangenes Viertel |
| Versorgungshub | drei Säulen: Nahrung grün, Wasser blau, Güter gelb, je vier Felder |
| Ventil, Blocksignal | Balken auf dem Antrieb, Lampen in den Blenden |

## Im Spiel

- `src/rendering/lab-models.ts` lädt und prüft eine Datei, `lab-models.json` nennt Datei, Lampenfuß und Bewegungen je Art. Ausgepackt wird mit dem `DecompressionStream` des Browsers, ohne neue Bibliothek.
- Die Modelle laden nacheinander. Im Startmenü lädt das Spiel schon die Arten aus dem Spielstand, den „Fortsetzen“ öffnet. Der Ladeweg des Miners (`pilot-miner.ts`) ist dafür in zwei gemeinsame Funktionen aufgeteilt.
- `FactoryView` wechselt nach dem Laden Gebäude und Bauvorschau aus.
- 40 der 42 Arten haben bewegliche Teile, nur Tank und Wohnmodul nicht. Jedes Teil hat Drehpunkt, Achse und eine Bahn aus Stützstellen. Das Spiel fährt sie im Takt des Auftrags oder mit fester Umlaufzeit ab, nur bei arbeitenden Gebäuden und nur im Nahbereich. Lager, Depots und Bahnhof bewegen sich, solange Ware darin liegt. Bei Pause stehen sie still. Bewegungen laufen beim Start an und beim Stillstand aus, statt zu springen.
- Das Spiel stellt die Wasserpumpe auf den Gewässergrund, bis 1,4 m unter den Spiegel. Ihr Labormodell steht deshalb auf langen Beinen im Wasser, das Druckrohr liegt auf der Rohrhöhe des Spiels. Bild mit Ufer und Rohr: `IF_KINDS=water_pump:side,water_pump:out`.
- `AnimatedFactory` zeichnet bei Labormodellen keine Teile des Bausatzes, weil sie an dessen Maßen hängen.
- Bewegungen ohne Texturberechnung ansehen: `spiel.py` mit Atlasgröße 0 zeigt Ruhe- und Endstellung nebeneinander.
- `tests/unit/lab-models.test.ts` prüft für jede Datei Größe, Fernmodell und ob an jedem Anschluss der Porttabelle mittig eine Öffnung sitzt, dazu Bewegungen (Rückkehr in die Ruhestellung, Grundriss), Vorschau, Laden, Wechsel und Ausfall.
- Kleine Bauteile im Verbund: `IF_KINDS=klein:band,klein:lift,klein:rohr,klein:gleis` und weitere Ansichten aus `tests/fixtures/small-parts.ts`.
- Masten, Leitungen und Fahrzeuge: `IF_KINDS=netz:mast,netz:leitung,netz:kupplung,netz:lkw,netz:zug` aus `tests/fixtures/network.ts`, dazu `miner:out` und `miner:side`.
- Bilder: `IF_WORKS=<name> IF_KINDS=smelter:in,smelter:out npx playwright test -c review.config.ts tests/review/works.spec.ts`. `:in`, `:out` und `:side` zeigen das Gebäude allein mit Bändern und Rohren an allen Anschlüssen, `IF_ROTATION` dreht es, `IF_LATER=1` macht zwei Sekunden später ein zweites Bild, `IF_WAIT` verlängert die Wartezeit vor der Messung. `tests/review/lab-loading.spec.ts` misst Aussetzer beim Laden.

## Messung vom 27.12.2026, zweite Gestaltungsrunde

Profil Hoch, 1280 × 720, dicht bebaute Prüfszene, WebGL 2 auf AMD Radeon 610M, 12 s nach Spielbeginn, kein anderer Lauf auf dem Rechner. Median / p95 in ms, je zwei Läufe; „vorher“ ist der Stand vor der zweiten Runde (a637140).

| Zustand | Aluminiumwerk | Stahlwerk | Elektronikassembler |
|---|---|---|---|
| vorher | 18,6–19,6 / 20,0–21,1 | 12,0–12,4 / 12,7–14,4 | 22,7–23,0 / 25,0–26,6 |
| nachher | 18,0–18,1 / 19,0–19,5 | 9,2–9,5 / 10,4–10,5 | 16,7–17,1 / 18,1–18,6 |
| Draw Calls vorher / nachher | 239 / 299 | 168 / 187 | 263 / 287 |

Zuerst war die Bildzeit um 35 bis 75 % gestiegen: 243 statt 75 bewegliche Teile, und jede Lampe, Scheibe und jedes Kleinteil wurde auch in der Schattenkarte gezeichnet. Zwei Änderungen haben das behoben:

- `castsShadow` in `lab-models.ts` hält Lampen, Glas und bewegte Teile unter 0,4 m Radius aus der Schattenkarte.
- Das Leuchten der Fernmodelle steckt in ihrer eigenen Textur (`paint` in `designpilot/fern.py`). Ein Fernmodell ist damit ein Zeichenaufruf, mit Glas zwei. `lab-models.test.ts` prüft beides.

Alle Modelldateien zusammen sind 40 MB groß, vorher 33 MB.

| Prüfung vom 27.12.2026 | Ergebnis |
|---|---|
| typecheck, lint, build | ohne Fehler |
| `npm test` | 1223 bestanden, 22 übersprungen |
| Browsertests, `npx playwright test --fully-parallel --workers=3` | 137 von 138 bestanden, 9,5 min. `energy.spec.ts` scheiterte an einem Wettlauf im Test, den es schon vor der Runde gab (2 von 16 Läufen): „Fortsetzen“ kam vor dem Ende des Imports. Der Test wartet jetzt darauf, danach 20 von 20 |
| Spieldurchlauf, Desktop-Paket | mit den neuen Modellen nicht wiederholt |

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

Mit Mast, Bohrturm und Fahrzeugen nach 6 bis 7 s, je ein Lauf, wo nichts anderes steht:

| Zustand | Masten | Leitungen | LKW | Zug | Bohrturm |
|---|---|---|---|---|---|
| Bausatz | 10,6 / 12,7 | 9,9 / 11,2 | 14,7 / 16,3 | 12,9 / 14,6 | 10,0 / 11,3 |
| Labor | 11,3 / 12,8 | 11,6 / 12,6 | 15,5 / 16,7 | 12,6–14,1 / 13,8–17,6 (zwei Läufe) | 8,9 / 10,0 |

In den Szenen Aluminiumwerk und Elektronikassembler lag p95 nach 7 s noch bei 56 und 62 ms, weil das Laden in die Messung fällt.

Die beiden Zugaufnahmen zeigen verschiedene Zeitpunkte: Bausatz am Startbahnhof, Labor am Ziel.

Die Werte stammen von vor den rollenden Rädern. Mit Rädern, LKW-Szene: Labor 16,3–17,0 / 18,3–19,2 (zwei Läufe), Bausatz 15,0 / 17,8 (ein Lauf). Zug-Szene, Labor: 13,1 / 14,7. Während der Messung liefen auf dem Rechner zeitweise andere Browsertests; davon gestörte Läufe (p95 über 80 ms) sind nicht aufgeführt.

- **Größe der Gebäude:** 33 MB statt 81 MB. Mit vollen Texturen lag die Bildzeit in den ersten Sekunden bei rund 120 ms; halbe Texturen sind in den Nahbildern bei 1280 × 720 nicht davon zu unterscheiden. Höhere Auflösungen sind nicht geprüft.
- **Laden:** 38 Arten sind nach rund 3 s geladen. Wer sofort weiterspielt, sieht in dieser Zeit Aussetzer bis rund 110 ms, in einem Lauf einmal 200 ms. Nach 4 s im Startmenü war das Laden vor Spielbeginn fertig, und die ersten Sekunden liefen ohne Aussetzer (längstes Bild 29 ms).

## Prüfung im ganzen Spiel auf Stand 0.11.5, 24.12.2026

| Prüfung | Aufruf | Ergebnis |
|---|---|---|
| Spieldurchlauf | `npx playwright test -c playthrough.config.ts --fully-parallel --workers=3` | 4 von 4 bestanden, 19 min, WebGL 2 |
| Desktop-Paket | `IF_SIMULATED_MOUSE=1 IRON_FRONTIER_DESKTOP_EXE=<exe> npx playwright test -c desktop.config.ts` | 7 von 7 bestanden, WebGPU |
| WebGPU-Bilder | `IF_RENDERER=webgpu IF_WORKS=<name> IF_KINDS=…` wie oben | alle 41 Gebäude, Netz und kleine Bauteile ohne Fehlermeldung |
| Browsertests | `npx playwright test --fully-parallel --workers=3` | 138 von 138 bestanden, 9 min |

- Ohne `IF_SIMULATED_MOUSE` scheitern Desktop-Tests wechselnd, mit und ohne Labormodelle: Das Spiel startet nur im Fenster mit Fokus. Mit echter Maus bestanden 3 von 7 mit Labormodellen.
- `IF_KIT=1` prüft stattdessen die Modelle aus dem Code-Bausatz (Adresszusatz `?models=bausatz`). Sie bleiben der Ersatz, bis eine Datei geladen ist oder wenn sie fehlt.
- Der erste Browserlauf fand einen Fehler im Modell der Stahlbühne: Durch die Fugen im Belag zielte der Spieler auf die Zelle darunter. Ein Blech unter dem Belag schließt sie, `tests/unit/lab-models.test.ts` prüft das.
- Bildzeit, Median / p95 in ms, je ein Lauf auf der eingebauten AMD Radeon 610M: Aluminiumwerk WebGPU 14,7 / 29,3, WebGL 2 17,9 / 24,5; LKW WebGPU 13,3 / 25,6, WebGL 2 16,1 / 17,2.

## Offen bis zur Übernahme

1. **Bewegung.** Ohne bewegliche Teile sind Tank und Wohnmodul. Lichtbogen und Bänder in den Gebäuden sind unbewegt.
2. **Farbe der Flüssigkeit.** Tank und Rohre zeigen jede Flüssigkeit im selben Blau.
3. **Leitungen.** Sie sind weiterhin ein Pixel breit.
4. **Erstes Gebäude einer Art.** Wer im Spiel eine neue Art baut, sieht beim Laden ihres Modells noch einen kurzen Aussetzer und den Wechsel vom Bausatzmodell.
5. **Quellen.** Skripte und Export liegen im Laborzweig `gebaeude-runde2`. Vor der Übernahme ist zu klären, ob sie nach `art/blender/` gehören.

