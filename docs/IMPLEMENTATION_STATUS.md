# Entwicklungsstand
Verbindliche Quelle ist IRON_FRONTIER_HANDOVER.md. Ausgangslage am 09.12.2026 waren ein leeres Git-Repository mit unversionierter Spezifikation und dem HTML-Prototyp.
## M0 in Arbeit
Lokales Vite-Projekt mit separatem Renderer und Prüfbefehlen. Einstieg über npm ci und npm run dev. M1–M7 sind offen.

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

