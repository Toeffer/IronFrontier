# Visuelle Prüfung (Screenshot-Set)

## V0.9 D · Planetarer Auftrag

Edge mit WebGL 2 bei 1280 × 720. In [Planetare Koordination](screenshots/v09-planetarer-auftrag.png) zeigen der Balken und die Zahl 19/20 den bisherigen Fortschritt. Die drei Häkchen belegen den Austausch zwischen den Regionen. Die beiden Spalten darunter zeigen die Bedarfsprognose für die nächsten 20 Minuten bei je 70 Einwohnern. Nach 100 weiteren Ticks öffnet der [Abschluss](screenshots/v09-planetarer-abschluss.png) die Möglichkeit zum Weiterspielen. Zum Nachstellen den [Spielstand v23-240](../tests/fixtures/saves/v23-240-planetary-goal.json) importieren, fortsetzen und **M → Planetare Koordination** öffnen.

## V0.9 C3 · Stromverbund

Edge mit WebGL 2 bei 1280 × 720. Der [ausgerüstete Strommast](screenshots/v09-netzmast.png) zeigt Gehäuse, Kühlrippen und zwei Anschlüsse. Die kompakte Bauleiste lässt den Mastfuß sichtbar. In der [Planetenkarte](screenshots/v09-ueberlandleitung.png) zeigt die gestrichelte Trasse die Verbindung. Der Text nennt 275 m, 2 von 20 MW und die Richtung von der Ostregion in die Nordregion. Trennen, erneutes Einschalten, Abbau und Neubau funktionierten im Browser.

## V0.9 C2 · Planetenkarte

Edge mit WebGL 2 bei 1280 × 720. Die [Regionsübersicht](screenshots/v09-drei-regionen.png) zeigt nach der Reise in den Norden beide Siedlungen und die fehlenden Konsumgüterstrecken. Im [Regionalterminal](screenshots/v09-regionalterminal.png) sind von 24 Stück zwölf im Zulauf und zwölf offen. Im selben Bild zeigt der Planer den Bedarf an zwei Montageanlagen für vier Infrastrukturmodule pro Minute. Beide Ansichten lassen sich vertikal scrollen.

## V0.8 Pioniersiedlung

Edge mit WebGL 2. Die Siedlungsmodelle werden in allen vier Drehungen aus Spielerhöhe und in der Draufsicht geladen. Bauteilgeometrie, freie Leuchten und die Lage der Waren- und Rohranschlüsse sind über die Modell- und Porttests abgesichert. Browser- und Desktop-Test starten die letzte gewertete Minute aus demselben Referenzspielstand.

- [Sechs Siedlungsgebäude in der Draufsicht](screenshots/v08-siedlungsgebaeude.png)
- [Versorgungshub mit Bedarf, Bestand und Quoten](screenshots/v08-siedlungsversorgung.png)
- [Siedlungsauftrag abgeschlossen](screenshots/v08-siedlungsabschluss.png)

## V0.7 Energieauftrag und Reaktor

Edge, WebGL 2, synthetische Testspielstände mit Seed 9146. Die Bilder zeigen den Auftrag bei 1280 × 720, den Abschluss bei 1920 × 1080 und den abgeschalteten Reaktor bei 1280 × 720. Die Energiegebäude wurden automatisiert in vier Drehungen aus Vorder-, Seiten- und Draufsicht geladen.

- [Energieauftrag](screenshots/v07-energieauftrag-720.png)
- [Auftragsabschluss](screenshots/v07-energieabschluss-1080.png)
- [Abgeschalteter Reaktor](screenshots/v07-reaktor-abgeschaltet.png)

Die Prüfung erzeugt reproduzierbare Bilder der Spielwelt für die Sichtprüfung nach ART_DIRECTION.md, Abschnitt 12.1. Sie läuft nur auf Abruf und ist **nicht** Teil von `npm test` oder `npm run test:e2e`.

## Ausführen

```powershell
Set-Location C:\Users\cbluemling\Python\IronFrontier
npm run review
```

Der Lauf erzeugt in dieser Reihenfolge:

1. Spielstände für die Szenen (`tests/integration/motor-line.test.ts` und `tests/integration/review-scenes.test.ts`) in einen Temp-Ordner unter `test-results/review-saves/` (git-ignoriert). Die Fixture-Dateien in `tests/fixtures/saves` werden nicht verändert.
2. `npm run build` (der Ordner `art/` liegt außerhalb von `public/` und gehört nicht zum Release-Bundle).
3. Playwright mit `review.config.ts` auf einem Vorschau-Server (Port 43874, Edge) macht die Aufnahmen aus `tests/review/review.spec.ts`.

Ausgabe: `art/review/*.jpg` (JPEG, Qualität 80) und `art/review/manifest.json`. Jeder Eintrag nennt Datei, Ansicht, Auflösung, Renderer, Grafikprofil und Commit (`+ Arbeitsstand`, wenn der Arbeitsbaum geändert ist).

Ein Fehler in einem Schritt bricht den Lauf mit Exit-Code ungleich 0 ab.

## Ansichten

| Datei | Ansicht | Auflösung |
|---|---|---|
| `01_spawn` | Neues Spiel, erste Person am Startpunkt | 1920 × 1080 |
| `02_machine_lineup` | Maschinenaufstellung: alle Arten in vier Drehungen, Überblick | 1920 × 1080 |
| `02b_machine_lineup_close` | Maschinenaufstellung aus der Nähe: 2 × 2 Maschinen und Koksofen mit Statuslampen | 1920 × 1080 |
| `03_active_iron_line` | Laufende Eisenlinie im Phase-B-Stand (Fixture v5) | 1920 × 1080 |
| `04_belt_curve_splitter` | Förderbänder, Kurven und Splitter der Plattenlinie | 1920 × 1080 |
| `05_build_ghost_invalid` | Bauvorschau auf belegte Zelle: rotes Geistbild mit Grund | 1920 × 1080 |
| `06_machine_panel` | Maschinenmenü des laufenden Stahlwerks | 1920 × 1080 |
| `07_inventory_720p` | Inventar | 1280 × 720 |
| `08_overload` | Generator mit über 40 MW Verbrauch, Hinweis „Überlast“ | 1920 × 1080 |
| `09_benchmark_300` | Leistungsmessung, 300 Gebäude, nach 15 s Aufwärmen (ohne vollständige Messung, keine `docs/benchmark-*.json`) | 1920 × 1080 |
| `10_webgl_fallback` | WebGL-2-Fallback mit dem Phase-B-Stand | 1920 × 1080 |
| `11_research` | Forschungsmenü an der Forschungsstation | 1920 × 1080 |
| `12_statistics_bottleneck` | Produktionsstatistik mit wartenden und blockierten Maschinen | 1920 × 1080 |
| `13_motor_plant` | Fertige Phase-C-Motorenfabrik im Betrieb | 1920 × 1080 |
| `14_station_phase_c` | Versorgungsstation in Phase C | 1920 × 1080 |
| `15_hud_720p` | HUD im Phase-B-Stand | 1280 × 720 |

## Befunde

Bewertung je Ansicht: Silhouette (Umriss der Maschinen gegen den Hintergrund), Bodenkontakt (Fußpunkte und Schatten am Boden), Lichtrichtung (Schatten und Lichtseite passen zur Sonne), Lesbarkeit der UI (Text, Kontrast, Clipping), Befund (Kurzurteil und nächste Korrektur).

| Datei | Silhouette | Bodenkontakt | Lichtrichtung | Lesbarkeit der UI | Befund |
|---|---|---|---|---|---|
| `01_spawn` | Station und Mast klar | stehen auf | weiches Licht von links, Schatten passend | HUD und Hinweis lesbar | in Ordnung |
| `02_machine_lineup` | alle Maschinenarten unterscheidbar | liegen auf | stimmig | Bauleiste mit 17 Einträgen lesbar | Signalsäulen aus dieser Entfernung nur als kleine Punkte |
| `02b_machine_lineup_close` | Koksofen mit Schornstein klar | liegt auf | stimmig | „Koksofen · Rezept fehlt“ lesbar | Signalsäulen auf beiden Dachecken sichtbar; das Ruhegrau wirkt fast weiß |
| `03_active_iron_line` | Fabrik am Horizont lesbar | in Ordnung | in Ordnung | Phasenkopf lesbar | in Ordnung, Kamera wie beim Start |
| `04_belt_curve_splitter` | Bänder, Kurven und Splitter erkennbar | in Ordnung | in Ordnung | Hinweis „Splitter“ | flache Perspektive, der Splitter ist erkennbar, aber klein |
| `05_build_ghost_invalid` | rotes Geistbild über einem Lager | sitzt auf | in Ordnung | Grund „Zelle belegt“ lesbar | Geistbild nur mittelmäßig kontrastreich |
| `06_machine_panel` | Panel klar | Brocken liegen auf dem Band | in Ordnung | Panel vollständig | in Ordnung |
| `07_inventory_720p` | – | – | Hintergrund abgedunkelt | passt in 1280 × 720, Kontrast gut | in Ordnung |
| `08_overload` | Generator klar | steht auf | in Ordnung | „Generator · Überlast“ im Hinweis | am Modell zeigt nur die rote Leuchte die Überlast, aus dieser Entfernung kaum sichtbar |
| `09_benchmark_300` | Maschinen klein | – | flach, Dunst | Messhinweis verdeckt die Fabrikmitte | richtige Szene, geringe Lesbarkeit |
| `10_webgl_fallback` | andere Ansicht als 03, mit Forschungsstation | in Ordnung | in Ordnung | Diagnosezeile nennt WebGL 2 | in Ordnung |
| `11_research` | Panel klar | – | Hintergrund abgedunkelt | lange Liste, unten Bildlauf nötig | in Ordnung |
| `12_statistics_bottleneck` | Tabelle sauber | – | – | „Output blockiert“ bei Kupfer schmelzen, Stangen ziehen und Draht ziehen | in Ordnung, unten Bildlauf nötig |
| `13_motor_plant` | Montageanlagen, Bänder und Plattenvorrat erkennbar, cyanfarbene Signalsäule | in Ordnung | in Ordnung | HUD lesbar | weite Übersicht, keine Nahaufnahme |
| `14_station_phase_c` | Panel klar | – | – | Phase C, Lieferknopf markiert | in Ordnung |
| `15_hud_720p` | wie 03 | in Ordnung | in Ordnung | HUD und Bauleiste passen in 1280 × 720 | in Ordnung |

## Ist-Stand, Abweichungen und nächste Korrektur

Stand 10.12.2026, Paket F, Arbeitsstand nach Commit `9e96e39`. Renderer laut `manifest.json`: WebGPU auf dem Browseradapter `rdna-2` mit Profil Medium. Ausnahmen sind 09 (High, von der Leistungsmessung erzwungen) und 10 (WebGL 2 über ANGLE).

Gesichtet haben:
- 02b und 13 der Orchestrator selbst.
- 04, 05 und 10 nach ihrer Korrektur der Implementierer von F4.
- Alle übrigen Ansichten der Verifier.

Im ersten Lauf zeigten 04, 05, 10 und 13 nicht ihr Thema, und die Statusleuchten der großen Maschinen waren unsichtbar. Beides ist korrigiert:
- Die Leuchten von Koksofen, Forschungsstation, Stahlwerk und Montageanlage sind jetzt Signalsäulen auf zwei gegenüberliegenden Dachecken (D-31). `tests/unit/lamp-spot.test.ts` prüft, dass sie frei auf dem Dach stehen.
- Die Szenen prüfen ihre Spielerposition über die Diagnosezeile. `player.restore` verschiebt eine Position in einem belegten Feld an den Startpunkt, das war die Ursache bei 13.

Offen für Paket G oder später:
- Das rote Geistbild ist auf manchen Untergründen schwach (05).
- Eine Überlast ist am Modell nur über die kleine Leuchte zu sehen (08).
- Ruhende Signalsäulen wirken fast weiß.
- Der Messhinweis verdeckt in 09 die Fabrik.

## V0.4 – Chemiefabrik

Die Aufnahmen stammen aus den Browserprüfungen in Edge mit dem laufenden Schema-7-Testspielstand. Die Ego- und Draufsicht wurden in WebGPU bei 1920 × 1080 aufgenommen. Die Station und der Abschluss liefen in WebGL 2 bei 1280 × 720.

- [Raffinerien und Polymeranlage mit Rohrflanschen](screenshots/v04-chemiefabrik.jpg)
- [Draufsicht auf die Produktionslinie](screenshots/v04-chemiefabrik-draufsicht.jpg)
- [Chemieauftrag an der Versorgungsstation](screenshots/v04-chemieauftrag.jpg)
- [Abschluss nach der letzten Lieferung](screenshots/v04-chemie-abschluss.jpg)
