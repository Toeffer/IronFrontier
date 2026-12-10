# Entwicklungsstand
Verbindliche Quelle ist IRON_FRONTIER_HANDOVER.md. Ausgangslage am 09.12.2026 waren ein leeres Git-Repository mit unversionierter Spezifikation und dem HTML-Prototyp.
## Übergabe

Der funktionale MVP ist am 10. Dezember 2026 lokal abgenommen. Der Release wird über `npm ci`, `npm run build` und `npm run preview` gestartet. Die deutschsprachige [README](../README.md) beschreibt Steuerung, Lieferziel und Offlinebetrieb. Die Meilensteine sind einzeln in Git gesichert.

| Stand | Zwischenstand / Git-Commit | Funktionsumfang |
|---|---|---|
| M0 abgenommen | `022d221` | Lokaler Engine-Start, Lockfile, Build und erster Smoke |
| M1 abgenommen | `65bb995` | Terrain, Kollision, Bewegung, Fokusverlust |
| M2 abgenommen | `86aa5ab` | Inventar, Platzierung, Werkbank, Rückerstattung |
| M3 abgenommen | `c73087d` | Deterministische Produktion, Strom und Fördertechnik |
| M4 abgenommen | `14552c6` | Lieferauftrag und Tutorial, vollständige reguläre Spielrunde |
| M5 abgenommen | `e791914` | Validierter Import/Export, IndexedDB und Sicherung |
| M6 implementiert und lokal gemessen | `48ff57f` | Grafik, Audio, Referenzfabriken. RTX-Abnahme offen. |
| M7 lokal abgenommen | Git-Commit „M7 – Lokaler MVP-Release“ | Geprüftes ZIP, Unterpfad, PWA, Offline- und Browserabnahme |

### Architektur und Entscheidungen

Die Simulation liegt in `src/simulation`, die Zahlen und Rezepte in `src/data/catalog.ts`. Die UI ruft typisierte Methoden der Session auf. Der Zellindex beschleunigt Nachbarschaftsabfragen. Reine Darstellungsdaten zur Interpolation und die letzte Ausstoßminute werden nach dem Laden neu aufgebaut. Der Spielstand enthält alle für die weitere Produktion erforderlichen Mengen, Restzeiten und Ports in Form von Typ, Drehung und Kurvenrichtung. Der Service Worker und sein inhaltlich versionierter Precache entstehen ohne zusätzliche Laufzeitabhängigkeit aus dem gebauten Verzeichnis. Ein kontrollierter Wechsel ins Hauptmenü speichert und lädt das Dokument neu.

### Übergabe nach Priorität

Für einen früheren Zwischenstand einen separaten Git-Worktree mit dem gewünschten Commit öffnen. Dort `npm ci`, `npm run build` und `npm run preview` ausführen. Die zugehörigen Prüfungen liegen jeweils im selben Commit.

1. Leistungsabnahme auf der tatsächlich aktiven RTX 5060 Laptop GPU wiederholen. Messablauf und Vergleichswerte stehen in [PERFORMANCE.md](PERFORMANCE.md).
2. Eine menschliche Erstspielrunde durchführen und Zeit bis zur ersten Platte, Verständlichkeit der Anschlüsse und Zeit bis zum Lieferziel erfassen.
3. Sobald ein freigegebener HTTPS-Origin vorliegt, Auslieferung, Browserrichtlinien und optionale Installation dort prüfen. Lokal wurde der Produktionsbuild unter `/fabrik/` serviert.

## Meilensteinprotokoll

### Abnahmebefehle für den Release

| Befehl | Ergebnis |
|---|---|
| `npm.cmd ci --offline --no-audit --no-fund` | 153 Pakete reproduzierbar aus dem Lockfile installiert. npm meldete den Supportstatus von ESLint 9 und einen Hinweis zum esbuild-Installationsskript. |
| `npm.cmd run typecheck`, `npm.cmd run lint` | Erfolgreich |
| `npm.cmd test` | 20 Tests in 8 Dateien bestanden. Die Fälle T01–T17 liegen in `tests/unit` und `tests/integration`. |
| `npm.cmd run build` | Statisches Release, 90 vorberechnete Cache-Einträge, zwei lokale WASM-Dateien. Cache-Version `38c20991a6f9fe545700`. |
| `npm.cmd run test:e2e` | 13/13 in Edge 158.0.4370.61, Windows, Headless |
| `$env:IRON_FRONTIER_BROWSER='chrome'` und `npm.cmd run test:e2e` | 13/13 in Chrome 150.0.7871.125, Windows, Headless |
| `npm.cmd run test:playthrough` | 1/1 in Edge. Frischer Start, ungültige Platzierung, Drehung, Werkbank, beide Linien, Stromausfall, Abriss, Save/Reload, alle drei Lieferprodukte und Weiterspielen. Die Spielrunde dauerte 6,7 Minuten. |
| `npm.cmd run benchmark` | 2/2 Messläufe abgeschlossen. Rohdaten, Zielabweichung und Gerätezuordnung in [PERFORMANCE.md](PERFORMANCE.md). |

Die beiden Browser starteten WebGL 2 und WebGPU. Beide luden lokale Spielstände nach einem Offline-Neustart unter `/fabrik/` mit beiden Renderern. Geprüft wurden außerdem die Wiederherstellung aus dem Backup, fehlerhafte Importe, gesperrte Datenbank, Export nach Grafikverlust, Fokusverlust und beide Fallbackpfade. Während eines parallelen Testlaufs überschritt der Szenenstart beim Backup-Test die ursprüngliche Wartezeit von fünf Sekunden. Der Test wartet jetzt auf das sichtbare Startmenü innerhalb des Grafikstart-Zeitbudgets. Die anschließenden vollständigen Läufe bestanden.

Das [Release-ZIP](../iron-frontier-web.zip) enthält 91 Dateien, einschließlich Service Worker und Lizenzen. Sämtliche entpackten Inhalte wurden mit `dist/` byteweise verglichen. SHA-256: `d6bc06cebf9ad62d923f48da6db7eb83744c74c6db73f70ffec40c238c60efa0`. Echte Browserbilder liegen unter [docs/screenshots](screenshots).

## M0 – Projektstart
npm ci --offline, Typecheck, ESLint, Vitest (1), Build und Edge-WebGL-2-Smoke (1) bestanden. Der Standardport war belegt, die Browserprüfung nutzt Port 43871. Node 24.18.0, npm 11.16.0. Der Prototyp liegt bytegleich in legacy. Renderer lädt beide Shaderübersetzer lokal. Weiter mit Welt, Bewegung und Fokusprüfung.


## M1 – Begehbare Welt
Terrain, Erz, Station, Randvegetation, Steuerung und Pause in src/core, rendering, player und app. Typecheck, Lint, 3 Unit-Tests, Build und 2 Edge-WebGL-2-Tests bestanden. Der Browsertest deckte eine fehlende Babylon-Renderer-Registrierung auf, jetzt korrigiert. Fokusverlust und Pointer Lock im Browser geprüft, Sprung, Kollision und Diagonaltempo im Unit-Test. WebGPU-Prüfung folgt mit Grafikprofilen. Nächste Schritte sind Bauprüfung, Inventar und Produktionssimulation.


## M2 – Bauen und Inventar
Katalog, Portrotationen, Kosten, Abriss, Baugeister, Grafiken, Erzabbau und Werkbank implementiert. Eingaben aus Menüs landen ausschließlich im Menü. Typecheck, ESLint, 7 Unit-Tests, Build und 3 WebGL-2-Browsertests bestanden. Beim Katalogtest wurde die normalisierte Leerzeichendarstellung des zugänglichen Buttonnamens korrigiert. Weiter mit deterministischen Transfers, Stromzuordnung und beiden Produktionslinien.


## M3 – Automatisierung
10-Hz-Fabrik mit 0,5-s-Transport, Snapshotreservierung, zwei Slots, Rundlaufverteiler, Generatorzuordnung und gepufferten Jobs. src/simulation/production.ts und tests/integration/production.test.ts sind die zentralen Einstiegspunkte. Typecheck, Lint, 14 Tests inklusive 6000-Tick-Durchsatz und 8000-Tick-Materialbilanz, Build sowie 3 Edge-Browsertests bestanden. Status und Rezepte sind bereits per E bedienbar. Nächste Schritte: Station, Tutorial und Lieferabnahme.


## M4 – Spielbares Lieferziel
Station, Lagerlieferungen in Teilmengen, Schichtbuch und Sandbox-Erfolg implementiert. Die frische Welt erfüllt den Auftrag im Integrationstest über reguläre Bau-, Rezept- und Lieferbefehle ohne Ressourceninjektion. Typecheck/Lint, 15 Tests, Build und 3 Browser-Smokes bestanden. Die zusätzliche Echtzeitabnahme per npm run test:playthrough läuft separat. Nächste Schritte: versionierter Spielstand, Backup und Importprüfung.


## M5 – Persistenz
Schema v1 validiert Ressourcen, Jobs, Weltzellen, Typen und IDs vor Übernahme. IndexedDB rotiert Hauptslot und letzte gültige Sicherung in einer Transaktion. Speichern alle 60 aktiven Sekunden, im Pausenmenü und vor dem Hauptmenü. Typecheck, Lint, 17 Tests, Build und 5 Edge-Tests bestanden, darunter JSON-Dateiexport/-import, abgewiesener Import, Fortsetzen und gesperrte Datenbank. Weiter mit lokalen Audioeffekten, Grafikprofilen und Benchmark.


## M6 – Grafik, Audio und Leistung
Eigene Maschinen, seitliche Wartungspaneele, Erzschilder, prozedurale Oberflächen und Himmel, Schatten, instanzierte Vegetation, interpolierte Waren, Antriebe und Betriebsleuchten. WebAudio startet nach Nutzereingabe. Profile und Diagnose sind im Menü. Typecheck/Lint, 19 Tests, Build und 8 Edge-Browsertests bestanden, WebGPU und WebGL 2 beide aktiv. Ein fehlendes WebGPU-Texturmodul wurde beim Gerätetest gefunden und ergänzt. Der M4-Echtzeitdurchlauf bestand in 6,4 Minuten. Erstes Benchmarkpaar mit Standardadapter rdna-2: 57,52 / 58,16 FPS bei 300 / 1.000 Gebäuden, keine verworfenen Ticks. WebGPU fordert nun high-performance an. Die korrigierte Draw-Call-Zählung und endgültigen Gerätewerte stehen in docs/PERFORMANCE.md. Weiter mit Offline-Paket, Unterpfadtest und finalem Spieldurchlauf.


## M7 – Lokaler MVP-Release
Die statische Auslieferung, der Offline-Cache und die Startanleitung sind fertig. Der Release liegt in dist/ und iron-frontier-web.zip. Die lokalen Abnahmen einschließlich der Schlusslieferung sind bestanden. Die drei offenen externen Abnahmen betreffen Ziel-GPU, menschlichen Erstspieltest und freigegebenes HTTPS-Hosting.

