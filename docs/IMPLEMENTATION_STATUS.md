# Entwicklungsstand

Für die Weiterentwicklung gilt [MASTER_HANDOVER](../IRON_FRONTIER_MASTER_HANDOVER/MASTER_HANDOVER.md). Aktiver Release ist [V0.5 Electronics & Automation](../IRON_FRONTIER_MASTER_HANDOVER/versions/V0.5_ELECTRONICS.md). Korrekturen und Präzisierungen zum Plan stehen in [DECISIONS](DECISIONS.md) und haben Vorrang vor den Plandokumenten. Frühere Abnahmen und der Versionsverlauf stehen in [RELEASE_NOTES](RELEASE_NOTES.md).

## Aktueller Stand (11.12.2026)

| Punkt | Stand |
|---|---|
| Version | 0.4.1 „Chemical Industry“ als Browser- und Windows-Build. Paket D ist als 0.4.0 in Commit `7f69ae3` gesichert. |
| Aktiver Release | V0.5 „Electronics & Automation“, am 11.12.2026 vom Auftraggeber freigegeben. Paket A ist umgesetzt (D-44, angenommen), Paket B ebenfalls (D-45, angenommen), Paket C ebenfalls (D-46, vorgeschlagen). V0.4 ist mit den Paketen A bis D und 0.4.1 umgesetzt; dessen menschlicher Spieltest steht aus. Die Windows-Desktop-App ist die Hauptplattform (D-35). |
| Save-Schema | 8 mit `contentVersion` 8 und `terrainVersion` 4. Schema 1–7 werden über die Migrationskette gelesen; Schema 8 bringt den Zustand von Messstelle und Regler (D-46). Spielstände aus Schema 7 mit Inhaltsversion 6 erhalten einen leeren Chemieauftrag. |
| Letzte vollständige Prüfung | Am 11.12.2026 auf 0.4.1 bestanden: Typecheck, Lint, Vitest 303/303 in 39 Dateien, Build (Cache `f6e8d0f63c3cd6e5f42c`, 92 Cache-Einträge), Edge 27/27, Chrome 27/27, Spieldurchlauf ab einem neuen Spiel 1/1 in 6,3 min, Desktop-Hülle 2/2 und portable EXE 2/2. Das Offline-Upgrade von 0.4.0 behielt den laufenden Chemieauftrag. Der Desktop-Test setzt den Auftrag unmittelbar nach dem Import fort und schließt ihn ab. |
| V0.5 Paket A | Am 11.12.2026 geprüft: Typecheck, Lint, Vitest 314/314 in 40 Dateien, Build (Cache `25854bd5cc83402c63dd`, 92 Einträge), Edge-E2E 27/27. Neu sind:<br>• 10 Waren, 8 Rezepte, 5 Maschinen mit 2 × 2 Zellen, Messstelle und Regler sowie 5 Forschungsknoten als gesperrte Daten (D-44). Das Forschungsmenü zeigt die Knoten als „in Vorbereitung“, Bauleiste und Planer blenden die Inhalte aus.<br>• Je zwei Felder Quarz und Seltenerderz am Nord- und Südrand der Ostregion mit `terrainVersion` 4. Der Scanner nennt sie erst nach Siliziumverarbeitung.<br>• Funktions-Blockouts für die neuen Gebäude.<br>• Test `catalog-v05` mit Erreichbarkeit im Forschungsgraph, Stoffbilanz des Release-Ziels, Hersteller und Verwendung jeder Ware sowie den Vorkommen.<br>Im laufenden Spiel in Edge geprüft (1280 × 720): Forschungsmenü mit 22 Knoten, ausgeblendete Bauleiste, die vier Felder mit Schild, Scanner vor und nach Siliziumverarbeitung, Speichern und Laden in der Ostregion. Gegenprobe: Die Tests schlagen fehl, wenn eine Maschine Elektronik kostet, ein Feld ein anderes Vorkommen überdeckt oder die Waferstation weniger Wafer liefert. Die Farbe der Quarzfelder wurde danach von Hellgrau auf Blaugrau geändert, damit sie sich vom Salz abheben. Spieldurchlauf und App-Test nicht wiederholt, weil Paket A nichts Baubares ändert. |
| V0.5 Paket C | Am 11.12.2026 geprüft: Typecheck, Lint, Vitest 343/343 in 44 Dateien, Build (Cache `1e8af5650690698b7182`, 92 Einträge), Edge-E2E 29/29, Spieldurchlauf 1/1 in 6,3 min. Gegenprobe: Die Tests schlagen fehl, wenn die Regel erst über statt an der Grenze schaltet, der Handbetrieb nicht vor der Automatik entscheidet, gesperrte Maschinen weiter Strom ziehen oder die Regler vor der Produktion statt am Tickende rechnen. Im Spiel in Edge geprüft: Messstelle an Lager, Maschine, Generator und ohne Ziel; zwei Regler an einer Maschine mit überstimmtem Regler; gesperrte Splitter-Route mit leerem Abzweig; beide Modelle mit Signalsäule in den drei Zuständen. Der Desktop-Test ist nicht wiederholt. Neu sind:<br>• Programmierbare Steuerung ist erforschbar. Messstelle und Regler sind baubar, mit Modellen (D-46).<br>• Die Regelengine wertet am Tickende einen Snapshot der Messwerte aus und schaltet Maschinen, Splitter-Routen und Eingänge von Zusammenführern ab dem nächsten Tick. Gesperrte Maschinen ziehen keinen Strom.<br>• Schema 8 speichert Regel und Zustand der Regler sowie Warenwahl und Auslastungsblock der Messstellen.<br>• `signals.test.ts` deckt Hysterese, Wirkung im nächsten Tick, Neuladen, Stromausfall, fehlenden Halbleiter, blockierte Senke, widersprüchliche Regeln, Lastabwurf, Splitter und Zusammenführer, abgerissene Messstelle und Ladeprüfung ab. Der Browsertest prüft Bauleiste und Regler-Inspektor. |
| V0.5 Paket B | Am 11.12.2026 geprüft: Typecheck, Lint, Vitest 323/323 in 42 Dateien, Build (Cache `afdfb190ab6465fa0ef2`, 92 Einträge), Edge-E2E 28/28, Spieldurchlauf 1/1 in 6,3 min. Gegenprobe: Die Tests schlagen fehl, wenn die Leiterplattenlinie einen Tick langsamer arbeitet, ein Rohrbogen der Säureleitung fehlt oder die Elektronikforschung nicht freigeschaltet ist. Im Spiel in Edge geprüft: die fünf Modelle aus mehreren Blickwinkeln, Signalsäulen, Anschlussstutzen und Säureflansch. Der Desktop-Test ist nicht wiederholt. Neu sind:<br>• Siliziumverarbeitung, Halbleiter, Leiterplatten und Rechentechnik sind erforschbar. Die fünf Maschinen sind mit Modellen baubar (D-45).<br>• Der Integrationstest baut die Kette ab der V0.4-Fixture auf und bezahlt die Forschung aus eigener Produktion. Raten und Engpässe stehen im [Balancebericht](BALANCE_REPORT.md).<br>• Der Browsertest prüft Bauleiste, Inspektor des Halbleiterfertigers und Planer. |
| Prüfungen für 0.3.2 | Am 11.12.2026 bestanden: Typecheck, Lint, Vitest 201/201 in 33 Dateien, Build (Cache `dab40eab8724482066cf`, 90 Dateien), E2E 24/24 in Edge und 24/24 in Chrome, Spieldurchlauf in 6,3 min, App-Test 1/1 mit `start.cmd`-Hülle und 1/1 mit dem tragbaren `IronFrontier.exe`. Das Release-ZIP ist byteweise gleich mit `dist/`. Das Update von 0.2.0 auf 0.3.0 behielt den Spielstand und startete danach offline. |
| V0.4 Paket A | Am 11.12.2026 geprüft: Typecheck, Lint, Vitest 259/259 in 36 Dateien, Build (Cache `97e8a2ff71ebf9d2268c`, 90 Dateien), Edge-E2E 24/24. Gegenprobe: Die Speichertests schlagen fehl, sobald Rohre wieder ein Fluidfeld erhalten oder Maschinen ohne Rezept Fluid abgeben. Spieldurchlauf und App-Test sind nicht wiederholt, weil Paket A im Spiel nichts Baubares ändert. |
| V0.4 Paket B | Am 11.12.2026 geprüft: Typecheck, Lint, Vitest 291/291 in 38 Dateien, Build (Cache `7193b9903b6c8dea3a7e`, 90 Dateien), Edge-E2E 24/24, Spieldurchlauf 1/1 in 6,3 min. Im Spiel in Edge geprüft: Pass und Ostregion, Pumpe → Rohr → Tank mit 60 L/min, Ventil, Filter, Ablassmodus, Lache mit Bausperre und Reinigung, Speichern und Laden in der Ostregion. Gegenprobe: Die Tests schlagen fehl, wenn die Bausperre auf Lachen fehlt, der Rest beim Auslaufen falsch verteilt wird oder die Positionsgrenze im Spielstand wieder bei 256 m liegt. Das bisherige Gebiet sieht pixelgleich aus wie in Paket A, nur der Höhenzug im Osten reicht weiter. Die Statusleuchte der Pumpen kam nach dieser Prüfung dazu (nur Typecheck, Lint, Vitest und Build wiederholt). App-Test nicht wiederholt. |
| V0.4 Paket C | Raffinerie, Polymeranlage und Chemiewerk mit 3 × 3 Zellen, separaten Waren- und Fluidanschlüssen und aktiven Statusleuchten. Die drei Forschungsknoten und sechs Rezepte aus D-37 sind spielbar. Inspektor, Statistik und Planer zeigen Fluide in L bzw. L/min. Rezeptwechsel führt vorhandene Fluide in passende Tanks zurück oder wird abgelehnt. Start über `desktop\start.cmd` oder die lokale Vorschau auf Port 43971. |
| Prüfungen für Paket C | `npm run typecheck`, `npm run lint`, `npm test` (295/295 in 39 Dateien), `npm run build` (Offline-Cache `b40d823035fdff4f7bff`, 90 Einträge), `npm run test:e2e` (Edge 25/25, Chrome 7 gezielte Fälle), `npm run test:playthrough` (Edge 1/1 in 6,3 min), `npm run test:desktop` (1/1, WebGPU, temporäres Profil und Fortsetzen nach Neustart). Für den App-Test wurde das geerbte `ELECTRON_RUN_AS_NODE` im Testprozess entfernt. |
| V0.4 Paket D | Chemieauftrag an der Station, Polymer-Lieferdepot, Brennstofflager, überarbeitete Rohr- und Tankmodelle, sichtbarer Ventilhebel und Füllstand. Schema-7-Release-Fixture und Offline-Upgrade von 0.3.2 geprüft. |
| Prüfungen für Paket D | Typecheck, Lint, Vitest 299/299 in 39 Dateien, Edge 27/27, Chrome 27/27, Spieldurchlauf ab einem neuen Spiel 1/1 in 6,3 min, Desktop-Hülle 2/2 und portable EXE 2/2 mit temporären Profilen. Der Desktop-Test lädt nach dem Dateiimport neu und schließt anschließend den Chemieauftrag ab. Beide Benchmarks der Chemiefabrik bestanden. Paketierung und Dateiverifikation siehe [RELEASE_NOTES](RELEASE_NOTES.md). |
| 0.3.2 | Der App-Test läuft mit einem temporären Profil und prüft Statuszeile, fehlenden Service Worker, WebGPU (gemeldet: „Aktive Grafik · WebGPU · nvidia · blackwell“) und den Spielstand nach einem Neustart. Pfade außerhalb des Spielordners beantwortet die App mit 403 oder gar nicht, auch kodiert (`%2e%2e`, `%5c`) und mit Laufwerksbuchstaben. Neu sind:<br>• In der Desktop-App meldet das Startmenü „Desktop-App · Alle Dateien lokal“. Es registriert keinen Service Worker und entfernt einen alten aus dem Prototyp. Im Browser bleibt alles wie bisher.<br>• Die App speichert immer unter `%APPDATA%\iron-frontier-desktop`, über `start.cmd` und das tragbare Release gleich. Tests nutzen über `IRON_FRONTIER_USER_DATA` ein eigenes Profil.<br>• Tragbares Release mit `npm run package` in `desktop/` (@electron/packager 20.3.1): Ordner `desktop\out\IronFrontier-win32-x64` mit `IronFrontier.exe`, Dateiversion 0.3.2, etwa 362 MB, ohne Installer. Der Ordner liegt nicht im Repo.<br>• App-Test `tests/desktop/app.spec.ts` mit `npm run test:desktop`; `IRON_FRONTIER_DESKTOP_EXE` prüft das tragbare Release. |
| 0.3.1 | Am 11.12.2026 geprüft: die Befehle der damaligen vollständigen Prüfung. Im sichtbaren Edge geprüft: Esc aus dem Baukatalog, fehlende Mengen in Bauhinweis und Baukatalog. Neu sind:<br>• Bauhinweis, Meldung, Baukatalog, Auswahl und die Bauschritte des Leitfadens nennen fehlendes Baumaterial mit Menge, etwa „Baumaterial fehlt im Inventar: 6 × Kupferdraht“. Gebaut wird nur aus dem Inventar.<br>• Esc schließt ein Menü, ohne die Pause zu öffnen. Das Spiel nimmt die Maus erst beim Loslassen von Esc auf, sonst gab der Browser sie für dieselbe Taste gleich wieder frei.<br>• Der Browsertest `power-grid` akzeptiert die Netzwarnung, die „Leitung verlegt“ im nächsten Takt ersetzen kann. |
| Paket G | Am 11.12.2026 geprüft: die Befehle der damaligen vollständigen Prüfung, dazu das Update von 0.2.0 auf 0.3.0. Für das Update wurde ein importierter Spielstand in Schema 2 mit dem 0.2.0-Release gespeichert, dann auf demselben Origin das neue Release ausgeliefert. Gebäude, Inventar und Lieferstand blieben erhalten, der Stand wurde auf Schema 6 gehoben, und der Offline-Neustart gelang. Dieser Test lief auf dem Build vor den letzten kleinen Korrekturen (Cache `11fdc2c8b7f677fae520`); diese betreffen weder Service Worker noch Spielstand. Im laufenden Spiel geprüft (Edge, 1280 × 720 und 1920 × 1080): Leitfaden in den Phasen A, B und C, Schichtbuch an der Station, „Fabrik vollendet“ nach der letzten Motorlieferung, Weiterspielen und der Umschalter im Pausenmenü. Neu sind:<br>• Leitfaden für die Phasen A bis C. Er leitet jeden Schritt aus dem Spielstand ab: Forschung, gefertigte Waren, Gebäude, Leitungen, Stabilitätstest und Lieferung. Es gibt keine neuen Speicherfelder, und alte Spielstände steigen an ihrem Stand ein (D-33).<br>• Schichtbuch der Station mit den Schritten der aktiven Phase.<br>• Abschlussbildschirm „Fabrik vollendet“ mit Spielzeit, Gebäuden, Forschung, Phasen und Motoren, danach freies Spiel.<br>• Fixture `v6-050-phase-c-delivery.json` (Phase C vor der letzten Lieferung) und Browsertest `complete.spec.ts` für den Abschluss.<br>• Balancebericht mit rechnerischen Untergrenzen je Phase. Die Startwerte bleiben unverändert (D-34).<br>• Version 0.3.0, Release-ZIP und Backlog für 0.3.x und V0.4. |
| Paket F | Am 10.12.2026 geprüft: Typecheck, Lint, Vitest 185/185 in 31 Dateien, Build (Cache `d345bbd1b5f2ea9a6d3a`), Edge-E2E 23/23, Leistungsmessung in vier Läufen (siehe [PERFORMANCE](PERFORMANCE.md)) und Screenshot-Set mit 16 Ansichten (siehe [VISUAL_REVIEW](VISUAL_REVIEW.md)). Im laufenden Spiel geprüft: Waren an den Anschlüssen von 2×2-Maschinen in drei der vier Drehungen, Signalsäulen auf Koksofen und Montageanlage, Warenformen, Statistik bei laufender Fabrik, Layout bei 1280 × 720 und 1920 × 1080, Zielhinweis mit Zustand. Neu sind:<br>• Waren laufen an der echten Anschlusszelle ein und aus, auch bei 2×2-Maschinen. Wartende Ware erscheint an jedem Ausgang, auch am offenen Lagerausgang.<br>• Statusleuchten mit vier Signalklassen. Koksofen, Forschungsstation, Stahlwerk und Montageanlage tragen Signalsäulen auf zwei Dachecken (D-31). Der Zielhinweis nennt den Zustand als Text.<br>• Eigene Formen für die V0.3-Waren.<br>• `tests/unit/port-markers.test.ts` prüft die Anschlussmarkierungen aller Gebäude in allen vier Drehungen gegen die Simulation.<br>• Oberfläche überarbeitet: zentrierte Menüs, 14 px Kleinschrift, umbrechende Bauleiste bei 720p, Maschinenmenü mit Rezept, Leistungsbedarf und Ist/Soll.<br>• Töne für abgeschlossene Forschung und Phase sowie für Überlast und Blackout im Netz, jeweils mit sichtbarer Meldung.<br>• Statistik live; die Fabrik läuft bei offener Statistik weiter (D-30).<br>• Referenzfabrik der Leistungsmessung mit V0.3-Inhalten und `npm run review` für das Screenshot-Set (D-32). |
| Paket E | Am 10.12.2026 geprüft: Typecheck, Lint, Vitest 160/160 in 28 Dateien, Build (Cache `8bde9714fd959f750a0d`), Edge-E2E 23/23. Im laufenden Spiel geprüft: Produktionsstatistik mit Planer bei 1280 × 720 und 1920 × 1080, Band Mk2 und Kurvenband Mk2 mit durchlaufenden Waren, Phase C an der Station. Neu sind:<br>• Industrielle Elektrik, Logistik II und Industrielle Meisterschaft sind erforschbar, damit alle 12 Knoten (D-23).<br>• Motorenkette mit Kabel, Spulen, Rotor, Stator und Motor in Konstruktor und Montageanlage.<br>• Band Mk2 und Kurvenband Mk2 mit 120/min über eine zweite Transferphase (D-27).<br>• Produktionsstatistik (Taste P) mit 60-s- und 5-min-Fenster, Filter nach Maschine und Ware, Soll und Ist je Rezept, Zustand je Maschine und dem Zustand „Ausgang ohne Anschluss“, dazu ein Planer (D-28).<br>• Phase C mit 30 Motoren, 60 Rahmen und 100 Kabeln und einem Stabilitätstest über zwei 5-min-Fenster mit je mindestens 5 Motoren (D-29).<br>• Schema 6, `contentVersion` 5, Fixture `v5-040-phase-b.json` (Schema 5, Ende von Phase B).<br>• Tests `belt-mk2`, `statistics`, `planner`, `motor-test`, `phase-c` und `motor-line`. `motor-line.test.ts` spielt Phase C ab dem Fixture nur mit Spielbefehlen durch, von den Rohstoffen bis zum Abschluss, und misst den Ist-Durchsatz der Motorenlinie. E2E `statistics`. |
| Paket D | Am 10.12.2026 geprüft: Typecheck, Lint, Vitest 124/124 in 22 Dateien, Build (Cache `7ebbbac80524d09ef7b5`), Edge-E2E 22/22. Im laufenden Spiel geprüft: Modelle von Stahlwerk, Montageanlage, Kohlegenerator und Strommast, Leitungen, 2×2-Bauvorschau mit einrastendem Anschluss, Generatormenü mit Netzdiagnose, Phase B an Station und HUD. Neu sind:<br>• Kohlegenerator, Strommast und Leitungen als eigenes Netz neben der Funkversorgung; eine Kohle brennt 100 Ticks (D-24).<br>• Erforschbar sind zusätzlich Stromnetz, Stahlerzeugung, Fortgeschrittene Fertigung, Rückgewinnung und Montage, also 9 von 12 Knoten (D-23).<br>• Phase B mit 20 Rahmen und 30 Stahlträgern (D-25).<br>• Die Werkbank fertigt nur Schmelzer- und Konstruktorrezepte (D-26, angenommen).<br>• Schema 5, `contentVersion` 4, Fixture `v4-030-phase-a.json` (Schema 4, Ende von Phase A).<br>• Tests `power-grid` (Leitungsregeln, Brennstoffende, Notstart, Überlast, Netztrennung, Schwarzstart, Funkvorrang, Speichern mitten im Brennintervall) und `phase-b` (spielt Phase B ab dem Fixture nur mit Spielbefehlen durch, mit dem Stahlwerk am Kohlenetz); E2E `power-grid`. |
| Paket C | Am 10.12.2026 geprüft: Typecheck, Lint, Vitest 104/104 in 20 Dateien, Build, Edge-E2E 21/21. Im laufenden Spiel geprüft: neue Felder, Forschungsmenü, Forschung bis zum Scanner, Phase-A-Anzeige an Station und HUD, Lagermenü, Modelle von Koksofen und Forschungsstation. Neu sind:<br>• 6 Vorkommen mit `terrainVersion` 2: je 2 Kohle und Kalkstein, je 1 fernes Eisen- und Kupferfeld (D-03, D-04).<br>• Forschung mit Forschungsstation und Graph aus 12 Knoten; erforschbar sind Vermessung, Bauwesen, Logistik I und Kohleaufbereitung (D-19, D-20).<br>• Scanner, Lagerausgang mit Filter (D-22), Phase A mit eigenem Lieferzähler (D-21).<br>• Schema 4.<br>• Tests `deposits`, `research`, `tech`, `scanner`, `storage-outlet` und `phase-a`; `phase-a.test.ts` spielt Phase A nur mit Spielbefehlen durch, vom gewonnenen V0.2-Stand bis zur Lieferung.<br>• Der Goldtest prüft zusätzlich, dass migrierte Spielstände leere Forschung, leere Phasen und geschlossene Lagerausgänge haben. |
| Paket B | Am 10.12.2026 geprüft: Typecheck, Lint, Vitest 68/68 in 14 Dateien, Build, Edge-E2E 21/21. Im laufenden Spiel zeigen Baukatalog, Werkbank und Inventar nur V0.2-Inhalte. Neu sind:<br>• V0.3-Katalog (17 Waren, 15 Rezepte, Koksofen, Stahlwerk, Montageanlage), gesperrt.<br>• 2×2-Gebäude mit Porttabellen (D-17) und Maschinenpuffer je Warenart (D-13).<br>• Vorkommen als Daten mit Ladeprüfung nach D-03.<br>• Schema 3 mit Migrationskette.<br>• Goldtest: Beide Fixtures laufen 10.000 Ticks und müssen genau den mit 0.2.0 aufgezeichneten Zustand erreichen.<br>• Tests `footprint.test.ts` (Ports in allen 4 Drehungen, Platzierung, Abriss) und `multi-cell.test.ts` (Stahl und Schlacke getrennt, Stau und Wiederanlauf, Montageanlage, 10.000 Ticks deterministisch, Speichern und Laden mitten im Lauf). |
| Paket A | Neu sind `tests/fixtures/saves/` mit echten Spielständen in Schema 1 (erzeugt aus Commit `ae39085`) und Schema 2 (aus `cf860f3`) sowie `tests/integration/save-fixtures.test.ts`. Vitest besteht jetzt 38/38 Tests in 12 Dateien. |

## Start und Prüfung

```powershell
npm.cmd ci
npm.cmd run dev        # Entwicklung
npm.cmd run build      # Release nach dist/
npm.cmd run preview    # Release lokal ausliefern
npm.cmd run typecheck; npm.cmd run lint; npm.cmd test; npm.cmd run build; npm.cmd run test:e2e
npm.cmd run test:playthrough   # vollständige Spielrunde in Echtzeit, etwa 7 min
npm.cmd run test:desktop       # Desktop-App mit temporärem Profil
cd desktop; npm.cmd run package   # tragbares Release nach desktop\out\IronFrontier-win32-x64
```

`npm run benchmark` überschreibt `docs/benchmark-*.json`. Starte den Benchmark nur, wenn eine Messung gewollt ist. Die Browserprüfungen verwenden das installierte Edge. Mit `IRON_FRONTIER_BROWSER=chrome` verwenden sie Chrome.

## V0.2-Featurematrix (Audit 10.12.2026)

Status: **vorhanden** · **teilweise** · **fehlt** · **nicht prüfbar**.

| Bereich | Status und Ist-Werte | Code | Testbeleg |
|---|---|---|---|
| Welt | **vorhanden** · 256 × 256 m, 64 × 64 Zellen zu 4 m, bebaubar sind die Zellen 7–56 (eben), zum Rand steigt das Gelände an. Seed 9146, Station auf Zelle (29, 31). | `src/core/terrain.ts` | `tests/unit/terrain.test.ts` |
| Vorkommen | **vorhanden, fest codiert** · Eisen auf x = 24 und Kupfer auf x = 38, jeweils z = 30–31, also je 2 Zellen. Unerschöpflich. | `terrain.ts` `ore()` | `build.test.ts` T02 |
| Steuerung | **vorhanden** · Egoansicht und Draufsicht (V, Mausrad), Pointer Lock, Pause bei Fokusverlust, Bewegung mit gedrückter Radtaste | `src/player/controller.ts`, `src/app/game.ts` | E2E movement, overview, machine-menu |
| Items und Rezepte | **vorhanden** · 7 Items, 5 Rezepte mit je einer Eingangsart bei 10 Hz (20/40 Ticks) | `src/data/catalog.ts` | `production.test.ts` T05/T12 |
| Gebäude | **vorhanden** · 10 Typen, alle 1 × 1: Miner, Band, Kurve, Schmelzer, Konstruktor, Lager, Generator, Splitter, Zusammenführer, Durchgangslager. Baukosten nur aus Platten, Stangen und Draht. | `catalog.ts` | `build.test.ts` T01–T04 |
| Ports | **vorhanden** · Ausgang vorn, Eingang hinten. Der Splitter hat 3 Ausgänge, der Zusammenführer 3 Eingänge, die Kurve biegt links oder rechts ab. Lager und Generator haben keinen Ausgang. | `src/simulation/world.ts` | T01, `transport-view.test.ts` |
| Logistik | **vorhanden** · Transfer alle 5 Ticks, 2 Slots je Band, Snapshot-Reservierung: Band 60/min, Maschinenport bis 120/min. Splitter und Zusammenführer verteilen reihum, das Durchgangslager arbeitet FIFO mit 100 Plätzen. Lager fassen 300 Stück, Maschinenpuffer 20 je Warenart. | `src/simulation/production.ts` | T06–T10, T17 |
| Energie | **teilweise** · Nur Funkversorgung: Generator mit 40 MW. Verbraucher hängen am nächsten Generator im Umkreis von 64 m, bei Überlast stoppt die ganze Gruppe. Kein Netz, kein Brennstoff. | `production.ts` `power()` | T08 |
| Forschung | **fehlt** | – | – |
| Ziele | **vorhanden** · Lieferziel 60 P / 30 R / 60 W aus Lagern an der Station, Schichtbuch, geführte Einführung, 3 Folgeaufträge mit Freischaltungen, danach Sandbox | `src/simulation/objectives.ts`, `guide.ts`, `src/data/follow-up.ts` | T15, `follow-up.test.ts`, `guide.test.ts`, E2E guide/follow-up, Spieldurchlauf |
| Statistik | **teilweise** · Inspektor mit Puffern, Strom, Zyklus und Ausstoß der letzten 60 s je Maschine. Es fehlen das 5-min-Fenster, Filter, Soll/Ist je Rezept und der Planer. Stand V0.2, seit Paket E vorhanden. | `production.ts` (`history`) | – |
| Spielstand | **vorhanden** · Schema 2 mit vollständiger Validierung. IndexedDB hält Hauptslot und letzte gültige Sicherung, Export und Import bis 5 MiB, Autosave alle 60 aktiven Sekunden. | `src/persistence/` | T13, T14, E2E save/offline, `save-fixtures.test.ts` |
| Rendering | **vorhanden** · Auto wählt WebGPU und fällt auf WebGL 2 zurück. 3 Profile, Instancing für Vegetation und Waren. | `src/rendering/` | E2E graphics/fallback/loss, Benchmark |
| Assets | **teilweise** · Alle Modelle prozedural in Babylon, keine GLB-Dateien. Blender ist auf dem Rechner nicht installiert. | `src/rendering/factory.ts`, `landscape.ts` | `docs/screenshots/` |
| Offline | **vorhanden** · Service Worker mit inhaltlich versioniertem Precache, Unterpfad-Hosting, Reparaturstart | `scripts/offline.mjs`, `src/app/offline.ts` | E2E offline, repair |
| Audio | **vorhanden** · WebAudio-Effekte nach der ersten Eingabe | `src/audio/sound.ts` | – |
| Performance | **nicht prüfbar auf der Ziel-GPU** · Messungen nur auf AMD `rdna-2` | `src/app/measurement.ts` | [PERFORMANCE](PERFORMANCE.md) |

### V0.3-Anforderungen im Ist-Stand

| V0.3-Punkt | Ist | Folge |
|---|---|---|
| Merger | vorhanden als Zusammenführer mit denselben Kosten | wiederverwenden, D-05 |
| Lagerausgang mit Filter | vorhanden seit Paket C, D-22; die wartende Ware am offenen Ausgang ist seit Paket F sichtbar | Das Lagermodell zeigt keinen Ausgangspfeil, weil das gemeinsame Modell nicht vom Ausgangszustand abhängt |
| Tutorial, Sandbox nach Abschluss | vorhanden. Seit Paket G gibt es den Leitfaden über die Phasen A bis C und den Abschlussbildschirm (D-33). | – |
| Statistik | vorhanden seit Paket E, D-28; seit Paket F live, die Fabrik läuft bei offener Statistik weiter (D-30) | – |
| Kohle, Kalkstein, Scanner | vorhanden seit Paket C | – |
| Fundamente | fehlt | nach P1 verschoben, D-09 |
| Mehrfacheingang, 2 × 2-Gebäude | vorhanden: Simulation und Spielstand seit Paket B (D-17), Modelle, Bauvorschau und Anschlüsse seit Paket D, Warenanimation an den echten Anschlusszellen seit Paket F | – |
| Forschung | vorhanden seit Paket C, alle 12 Knoten erforschbar seit Paket E | – |
| Kabelnetz, Kohlegenerator | vorhanden seit Paket D, D-11 und D-24 | – |
| Band Mk2 | vorhanden seit Paket E, D-10 und D-27 | – |

## Save-Schema 7

Das JSON-Objekt enthält diese Felder: `schemaVersion` (8), `contentVersion` (8), `terrainVersion` (4, entspricht `worldGeneratorVersion` im Plan), `seed`, `tick`, `nextBuildingId`, `buildings`, `inventory`, `delivered`, `completedFollowUps`, `followUp`, `researched`, `research`, `phases`, `chemistry`, `lines`, `spills`, `tutorial`, `guide`, `produced`, `stored` und `player`. Lager speichern zusätzlich `outlet`, Kohlegeneratoren ihren Brennzähler `burn`. `lines` enthält die Leitungen als Paare von Gebäude-IDs, die kleinere zuerst; beim Laden gelten dieselben Regeln wie beim Verlegen (D-24). `phases` enthält abgeschlossene Phasen, die Lieferung der laufenden Phase und den Motortest `motorTest` mit Fensterbeginn, Zählung und Serie (D-29); die Ladeprüfung lässt nur Zustände zu, die das Spiel selbst erreichen kann. Jedes Gebäude speichert Typ, Zelle, Drehung, Kurvenrichtung, Rezept, Ein- und Ausgangspuffer, laufenden Auftrag, Bandslots, Cursor und gegebenenfalls die Warteschlange. `chemistry` enthält den Fortschritt des Chemieauftrags mit Liefermengen und Abschlussstatus (D-42). Seit Schema 7 speichern Tanks, Ventile, Pumpen und die drei Chemieanlagen ihren Fluidinhalt `fluid` in mL, Ventile zusätzlich `open` und `filter`, Tanks `drain`. Ein laufender Auftrag mit Fluidzutaten hält sie in `job.fluid`. Rohre speichern nichts. `spills` enthält ausgelaufene Lachen als Zelle mit Fluidinhalt in mL; fehlt das Feld, gilt es als leer (D-40). `terrainVersion` 3 bringt die Ostregion (D-39), `terrainVersion` 4 die Felder für Quarz und Seltenerderz (D-44). `contentVersion` 8 kennzeichnet die Elektronikdaten. Seit Schema 8 speichern Messstellen `item`, `busy` und `level`, Regler `rule` und `on`; die Freigaben werden beim Laden neu bestimmt (D-46). Fluidnetze werden beim Laden neu berechnet (D-38).

Die Ladeprüfung verlangt, dass Miner auf einem Vorkommen stehen. Andere Gebäude dürfen nur nicht auf den V0.2-Feldern stehen; auf später hinzugekommenen Vorkommen bleiben sie als „verdeckt“ erhalten (D-03).

## Bekannte Grenzen und offene Abnahmen

- **Menschlicher Spieltest:** Am 11.12.2026 vom Auftraggeber als erfolgreich gemeldet. Vorher behoben: fehlende Materialangaben und das Esc-Verhalten (0.3.1). Spielzeiten je Phase wurden nicht erfasst, die Startwerte von V0.3 bleiben deshalb rechnerisch begründet (D-34, [BALANCE_REPORT](BALANCE_REPORT.md)).
- **Abschluss über den Stabilitätstest:** Phase C kann auch erst schließen, wenn nach vollständiger Lieferung der Stabilitätstest besteht. Den Abschlussbildschirm auf diesem Weg prüft kein Browsertest. Geprüft ist der Weg über die letzte Lieferung.
- **Desktop-App (D-35):** Der Prototyp in `desktop/` läuft auf dem Zielgerät mit WebGPU auf der RTX 5060, Esc ohne Klick und erhaltenen Spielständen. Seit 0.3.2 gibt es das tragbare Release und einen App-Test. Offen sind Codesignatur, automatische Updates, ein Installer und ein eigenes Programmsymbol.
- **Auslieferung über HTTPS:** Seit D-35 keine Abnahmebedingung mehr. Lokal wurde der Build unter `/fabrik/` geprüft.
- **RTX 5060:** Am 11.12.2026 gemessen, alle vier Läufe zwischen 147 und 226 FPS (siehe [PERFORMANCE](PERFORMANCE.md)). Edge nutzt die RTX nur mit dem Startschalter `--force_high_performance_gpu`, den `benchmark.config.ts` setzt. Im normalen Browser kann das Spiel auf Laptops mit zwei Grafikchips auf der integrierten Grafik laufen.
- **Esc mit echter Tastatur:** Die Korrektur aus 0.3.1 ist mit Playwright-Tasten geprüft. Die Bestätigung im eigenen Edge steht aus.
- **Grafikstart reparieren:** Die Abnahme im ursprünglich betroffenen Chrome-Profil steht seit 0.1.3 aus.
- **V0.4:** Die Dauer und Verständlichkeit des Chemieauftrags sind im menschlichen Spieltest zu prüfen. Die Benchmarks messen getrennt die CPU-Zeit und die GPU-Zeit, wenn der Browser einen GPU-Zeitstempel liefert.
- **V0.5:**
  - Der Scanner-Filter für Quarz und Seltenerderz steht in `game.ts` und ist nur im Spiel geprüft, nicht durch einen Test.
  - Das Forschungsmenü zeigt 22 Knoten und muss bei 720 Pixel Höhe gescrollt werden.
  - Die Schilder der neuen Felder sind aus der Nähe nicht gesondert geprüft.
  - Ein Halbleiterfertiger versorgt Leiterplattenlinie und Prozessorfertigung nicht gleichzeitig mit voller Rate (D-45).
  - Ein Rezept mit nur einem Fluid nimmt es nur am ersten Fluideingang an. Ob Spieler das verstehen, zeigt der Spieltest.
  - Die Sägescheibe der Waferstation ist von vorn durch das Gehäuse verdeckt. Die Signalsäulen des Elektronikassemblers stehen auf der Bodenplatte unter dem Portal.
  - Am Splitter und Zusammenführer belegt der Regler eine der vier Seiten. Geschaltet wird zwischen den beiden übrigen Routen (D-46).
  - Der Regler-Inspektor muss bei 720 Pixel Höhe gescrollt werden.
  - Die Auslastung misst Blöcke von 100 Ticks. Eine Regel darauf reagiert bis zu 10 s verzögert.
- **Hauptchunk:** Der Paket-C-Build umfasst 1,60 MB (gzip 408 kB, überwiegend Babylon).

## V0.5-Arbeitspakete

Am 11.12.2026 vom Auftraggeber freigegeben, obwohl der menschliche Spieltest von V0.4 noch aussteht.

| Paket | Inhalt | Status |
|---|---|---|
| A | Waren, Rezepte, Gebäude, Anschlüsse und Forschung der Elektronik als gesperrte Daten; Quarz und Seltenerderz mit `terrainVersion` 4; Assetverträge (D-44) | **erledigt** am 11.12.2026, D-44 angenommen |
| B | Elektronikkette baubar und getestet: Siliziumofen bis Elektronikassembler, Modelle, silicon_processing bis computing (D-45) | **erledigt** am 11.12.2026, D-45 angenommen |
| C | Messstelle und Regler, deterministische Regelengine mit Schwelle, Hysterese, Priorität und Übersteuerung, UI, programmable_control (D-46) | **erledigt** am 11.12.2026, D-46 vorgeschlagen |
| D | Planer mit alternativen Rezepten, Auslastung und Energiebedarf; Release-Ziel 100 Leiterplatten, 30 Computer, 10 Controller; Spielstand und Regression | offen |

## V0.4-Arbeitspakete

| Paket | Inhalt | Status |
|---|---|---|
| A | Footprints bis 3 × 3, Datenkatalog, Fluidnetz, Schema 7 (D-36 bis D-38) | **erledigt** am 11.12.2026; D-36 bis D-38 angenommen |
| B | Neue Region mit Öl, Wasser, Schwefel und Salz; Pumpen, Tanks, Rohre, Ventile und UI; Entleerung, Auslaufen und Reinigung; fluid_handling und oil_extraction (D-39, D-40) | **erledigt** am 11.12.2026 |
| C | Raffinerie, Polymeranlage, Chemiewerk, Nebenprodukte; refining, polymers, industrial_chemistry; Fluidstatistik und Planer (D-41) | **erledigt** am 11.12.2026 |
| D | Release-Ziel mit Lieferdepot und Brennstofflager, Rohr- und Tankmodelle, Messungen, Migration (D-42) | **erledigt** am 11.12.2026, Release-Commit `7f69ae3`; Korrekturen 0.4.1 `6b0f5f6` (D-43) |

Der Paket-C-Integrationstest baut die Chemiefabrik auf Basis des migrierten V0.3-Testspielstands, startet die Forschung über reguläre Befehle und verwendet tatsächlich gelagerten Kunststoff für Industriechemie. Die Anlage produziert über zehn simulierte Minuten 200 Kunststoff und 40 Kautschuk. Die Stoffbilanz stimmt je Fluid, und ein Spielstand mitten in der Produktion hat nach weiteren Ticks denselben Zustand wie die Vergleichswelt. Der Browserfall prüft Baufreigaben, Portzuordnung, Schutz beim Rezeptwechsel und den Planer. Die Auswertung steht im [Balancebericht](BALANCE_REPORT.md).

## V0.3-Arbeitspakete

| Paket | Inhalt | Status |
|---|---|---|
| A | V0.2-Audit, Fixtures, Regression | **erledigt** am 10.12.2026 |
| B | Kataloge, Mehrfach-Ein- und Ausgänge, 2 × 2-Gebäude, Schema 3 mit Migrationskette, versionierte Vorkommen | **erledigt** am 10.12.2026 |
| C | Kohle, Kalkstein, Scanner, Lagerausgang, Freischaltlogik, dazu Forschung und Phase A (D-19) | **erledigt** am 10.12.2026 |
| D | Stahl, Stromnetz, Kohlegenerator, Montageanlage, Phase B (D-23) | **erledigt** am 10.12.2026 |
| E | Motorenkette, Band Mk2, Statistik, Phase C | **erledigt** am 10.12.2026 |
| F | Vertical Slice, UI und Audio, Performance | **erledigt** am 10.12.2026 |
| G | Einführung, Abschluss, Balance, Regression, Release | **erledigt** am 11.12.2026 |

### V0.3-Abnahmetests T01–T11

Die Fälle stehen in Abschnitt 8 der V0.3-Spezifikation. Ältere Testnamen tragen eigene T-Nummern aus der MVP-Spezifikation.

| Fall | Belegt durch | Lücke |
|---|---|---|
| T01 alter Spielstand | `integration/save-fixtures.test.ts` (Schema 1, 2, 4, 5, 6 und Goldstand), `unit/schema.test.ts`, E2E `follow-up`, `save`, `offline` | Das Update von 0.2.0 auf 0.3.0 ist von Hand geprüft, nicht automatisiert |
| T02 Mehrfacheingang, Nebenausgang | `integration/multi-cell.test.ts` (Schlackestau, Output blockiert), `integration/production.test.ts` | kein eigener Fall „zwei Eingangsarten plus voller Nebenausgang“, die Stahlwerksfälle decken es ab |
| T03 Merger, Drehungen, Abriss | `integration/follow-up.test.ts`, `integration/production.test.ts`, `integration/multi-cell.test.ts`, `unit/footprint.test.ts`, `integration/storage-outlet.test.ts` | Splitter und Filter nicht in allen vier Drehungen |
| T04 Band Mk1 und Mk2 | `integration/belt-mk2.test.ts` | – |
| T05 Forschung | `unit/tech.test.ts`, `integration/research.test.ts` | – |
| T06 Kohlegenerator, Netze | `integration/power-grid.test.ts`, E2E `power-grid` | – |
| T07 Motorenlinie | `integration/motor-line.test.ts`, `integration/phase-c.test.ts`, `unit/motor-test.test.ts` | – |
| T08 Start bis Ziel | Spieldurchlauf `playthrough/contract.spec.ts` bis zum MVP-Ziel, `integration/phase-a/b/c.test.ts`, `unit/guide.test.ts`, `unit/phase-guide.test.ts`, E2E `guide`, `complete` | Kein durchgehender Lauf von einem neuen Spiel bis „Fabrik vollendet“. Die Kette ist aus Fixtures zusammengesetzt |
| T09 Statistik | `integration/statistics.test.ts`, `unit/planner.test.ts`, E2E `statistics` | – |
| T10 Prüfbefehle, Offline | alle Prüfbefehle, E2E `offline` und `repair` | siehe T01 |
| T11 Grafik und Leistung | `npm run benchmark`, `npm run review` (siehe [PERFORMANCE](PERFORMANCE.md), [VISUAL_REVIEW](VISUAL_REVIEW.md)) | Die RTX 5060 ist headless gemessen, nicht im sichtbaren Browser |

### Nächste drei Aufgaben

1. **V0.5 Paket D:** Planer mit alternativen Rezepten, Auslastung und Energiebedarf; Release-Ziel 100 Leiterplatten, 30 Computer und 10 Controller; Spielstand-Fixture, Regression und Release 0.5.0.
2. **V0.4-Spielerabnahme:** Den Chemieauftrag mit einer bestehenden V0.3-Fabrik spielen und Bauzeit, Lagerführung und Engpässe erfassen.
3. **Balance:** Nach dem Spieltest die 50 Kautschuk und die Kosten für parallele Linien bewerten.

## Architektur (Ist)

Die Simulation liegt in `src/simulation`, die Zahlen und Rezepte in `src/data/catalog.ts`. Die UI ruft typisierte Methoden der Session auf. Der Zellindex beschleunigt Nachbarschaftsabfragen. Reine Darstellungsdaten zur Interpolation und die letzte Ausstoßminute werden nach dem Laden neu aufgebaut. Der Spielstand enthält alle für die weitere Produktion erforderlichen Mengen, Restzeiten und Ports in Form von Typ, Drehung und Kurvenrichtung. Der Service Worker und sein inhaltlich versionierter Precache entstehen ohne zusätzliche Laufzeitabhängigkeit aus dem gebauten Verzeichnis. Ein kontrollierter Wechsel ins Hauptmenü speichert und lädt das Dokument neu.

Einen früheren Stand öffnest du in einem separaten Git-Worktree mit dem gewünschten Commit (siehe [RELEASE_NOTES](RELEASE_NOTES.md)). Dort `npm ci`, `npm run build` und `npm run preview` ausführen.
