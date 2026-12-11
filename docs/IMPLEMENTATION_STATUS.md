# Entwicklungsstand

Für die Weiterentwicklung gilt [MASTER_HANDOVER](../IRON_FRONTIER_MASTER_HANDOVER/MASTER_HANDOVER.md). Aktiver Release ist [V0.3 Industrial Revolution](../IRON_FRONTIER_MASTER_HANDOVER/versions/V0.3_INDUSTRIAL_REVOLUTION.md). Korrekturen und Präzisierungen zum Plan stehen in [DECISIONS](DECISIONS.md) und haben Vorrang vor den Plandokumenten. Frühere Abnahmen und der Versionsverlauf stehen in [RELEASE_NOTES](RELEASE_NOTES.md).

## Aktueller Stand (10.12.2026)

| Punkt | Stand |
|---|---|
| Version | 0.2.0 = V0.2, Commit `cf860f3` auf `main`, nach GitHub gepusht |
| Aktiver Release | V0.3 in Arbeit. Erledigt sind Paket A (Audit, Fixtures, Regression), B (Datenmodell), C (Rohstoffe, Forschung, Phase A), D (Stahl, Stromnetz, Phase B), E (Elektromechanik, Band Mk2, Statistik, Phase C) und F (Vertical Slice, UI und Audio, Performance). Offen ist Paket G. Nach der MVP-Lieferung sind die Phasen A „Mechanisierung“, B „Industrialisierung“ und C „Elektromechanik“ spielbar, danach folgt das freie Spiel. Alle 12 Forschungsknoten sind erforschbar. |
| Save-Schema | 6 mit `contentVersion` 5 und `terrainVersion` 2. Schema 1–5 werden über reine Migrationen 1→2→3→4→5→6 gelesen und beim nächsten Speichern als Schema 6 geschrieben (D-12). |
| Letzte vollständige Prüfung | Am 10.12.2026 auf 0.2.0 bestanden: Typecheck, Lint, Vitest 32/32, Build (Cache `ffee141b102c8b4f7699`), Edge-E2E 21/21, Spieldurchlauf in 6,3 min. Das Release-ZIP ist byteweise gleich mit `dist/`. |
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
| Tutorial, Sandbox nach Abschluss | vorhanden | um die Phasen A–C erweitern |
| Statistik | vorhanden seit Paket E, D-28; seit Paket F live, die Fabrik läuft bei offener Statistik weiter (D-30) | – |
| Kohle, Kalkstein, Scanner | vorhanden seit Paket C | – |
| Fundamente | fehlt | nach P1 verschoben, D-09 |
| Mehrfacheingang, 2 × 2-Gebäude | vorhanden: Simulation und Spielstand seit Paket B (D-17), Modelle, Bauvorschau und Anschlüsse seit Paket D, Warenanimation an den echten Anschlusszellen seit Paket F | – |
| Forschung | vorhanden seit Paket C, alle 12 Knoten erforschbar seit Paket E | – |
| Kabelnetz, Kohlegenerator | vorhanden seit Paket D, D-11 und D-24 | – |
| Band Mk2 | vorhanden seit Paket E, D-10 und D-27 | – |

## Save-Schema 6

Das JSON-Objekt enthält diese Felder: `schemaVersion` (6), `contentVersion` (5), `terrainVersion` (2, entspricht `worldGeneratorVersion` im Plan), `seed`, `tick`, `nextBuildingId`, `buildings`, `inventory`, `delivered`, `completedFollowUps`, `followUp`, `researched`, `research`, `phases`, `lines`, `tutorial`, `guide`, `produced`, `stored` und `player`. Lager speichern zusätzlich `outlet`, Kohlegeneratoren ihren Brennzähler `burn`. `lines` enthält die Leitungen als Paare von Gebäude-IDs, die kleinere zuerst; beim Laden gelten dieselben Regeln wie beim Verlegen (D-24). `phases` enthält abgeschlossene Phasen, die Lieferung der laufenden Phase und den Motortest `motorTest` mit Fensterbeginn, Zählung und Serie (D-29); die Ladeprüfung lässt nur Zustände zu, die das Spiel selbst erreichen kann. Jedes Gebäude speichert Typ, Zelle, Drehung, Kurvenrichtung, Rezept, Ein- und Ausgangspuffer, laufenden Auftrag, Bandslots, Cursor und gegebenenfalls die Warteschlange.

Die Ladeprüfung verlangt, dass Miner auf einem Vorkommen stehen. Andere Gebäude dürfen nur nicht auf den V0.2-Feldern stehen; auf später hinzugekommenen Vorkommen bleiben sie als „verdeckt“ erhalten (D-03).

## Bekannte Grenzen und offene Abnahmen

- **Menschlicher Spieltest:** Für 0.2.0 offen. Er ist die Grundlage für die Balance von V0.3 (siehe [BALANCE_REPORT](BALANCE_REPORT.md)).
- **Auslieferung über HTTPS:** Steht auf einem freigegebenen Origin noch aus. Lokal wurde der Build unter `/fabrik/` geprüft.
- **RTX 5060:** Die Messung im sichtbaren Browser steht aus (siehe [PERFORMANCE](PERFORMANCE.md)).
- **Grafikstart reparieren:** Die Abnahme im ursprünglich betroffenen Chrome-Profil steht seit 0.1.3 aus.
- **Hauptchunk:** Er ist 1,5 MB groß (gzip 382 kB, fast ganz Babylon). Für Offline-Cache und Ladezeit ist das unkritisch.

## V0.3-Arbeitspakete

| Paket | Inhalt | Status |
|---|---|---|
| A | V0.2-Audit, Fixtures, Regression | **erledigt** am 10.12.2026 |
| B | Kataloge, Mehrfach-Ein- und Ausgänge, 2 × 2-Gebäude, Schema 3 mit Migrationskette, versionierte Vorkommen | **erledigt** am 10.12.2026 |
| C | Kohle, Kalkstein, Scanner, Lagerausgang, Freischaltlogik, dazu Forschung und Phase A (D-19) | **erledigt** am 10.12.2026 |
| D | Stahl, Stromnetz, Kohlegenerator, Montageanlage, Phase B (D-23) | **erledigt** am 10.12.2026 |
| E | Motorenkette, Band Mk2, Statistik, Phase C | **erledigt** am 10.12.2026 |
| F | Vertical Slice, UI und Audio, Performance | **erledigt** am 10.12.2026 |
| G | Einführung, Abschluss, Balance, Regression, Release | offen, als Nächstes |

### Nächste drei Aufgaben

1. **Vor Paket G:** Ein menschlicher Spieltest von 0.2.0 und später von V0.3, mit Zeiten im Balancebericht. Er liefert die Zahlen, die Paket G für die Balance braucht.
2. **Paket G:** Einführung über alle drei Phasen, Abschluss, Balance nach Spieltest, Regression, Offline- und Release-Prüfung.
3. **Hardware-Abnahmen:** Benchmark auf der RTX 5060 in einem sichtbaren Browser und Auslieferung über HTTPS (siehe [PERFORMANCE](PERFORMANCE.md)).

## Architektur (Ist)

Die Simulation liegt in `src/simulation`, die Zahlen und Rezepte in `src/data/catalog.ts`. Die UI ruft typisierte Methoden der Session auf. Der Zellindex beschleunigt Nachbarschaftsabfragen. Reine Darstellungsdaten zur Interpolation und die letzte Ausstoßminute werden nach dem Laden neu aufgebaut. Der Spielstand enthält alle für die weitere Produktion erforderlichen Mengen, Restzeiten und Ports in Form von Typ, Drehung und Kurvenrichtung. Der Service Worker und sein inhaltlich versionierter Precache entstehen ohne zusätzliche Laufzeitabhängigkeit aus dem gebauten Verzeichnis. Ein kontrollierter Wechsel ins Hauptmenü speichert und lädt das Dokument neu.

Einen früheren Stand öffnest du in einem separaten Git-Worktree mit dem gewünschten Commit (siehe [RELEASE_NOTES](RELEASE_NOTES.md)). Dort `npm ci`, `npm run build` und `npm run preview` ausführen.
