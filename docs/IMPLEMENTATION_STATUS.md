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

## 0.1.1 – Geführter Einstieg

Neue Spiele führen vom Mausrad über die Abrissübung bis zur ersten automatisch eingelagerten Eisenplatte. Die Führung erkennt verbundene Produktionswege anhand der vorhandenen Ports, Rezepte und Stromzuordnung. Zielmarkierungen und Entfernungen leiten durch die Welt. Im Abrissmodus zeigen Umrandung und Vorschau die Rückgabe und gegebenenfalls den fehlenden Inventarplatz.

Tutorialfortschritt und Übungsband werden als optionaler Block im bestehenden Speicherschema abgelegt. Vorhandene Spielstände bleiben ladbar und bieten die Einführung im Pausenmenü an. Der Zoom gilt pro Sitzung und ändert den Sichtwinkel in fünf Stufen zwischen 35° und 85°.

Typecheck, Lint, 24 Unit- und Integrationstests sowie der Produktionsbuild liefen erfolgreich. Edge bestand alle 14 Browsertests. Der neue Test bestand auch in Chrome. Er prüft den vollständigen Einstieg einschließlich Mausrad in Spiel und Menü, Reichweiten, Abriss, Fortsetzung der Übung, falscher Bandausrichtung und tatsächlich eingelagerter Platte.

`npm run test:playthrough` schloss in Edge die gesamte Lieferung über reguläre Eingaben ab. Der Lauf dauerte 6,3 Minuten und umfasste beide Produktionslinien, Stromausfall, Abriss und Neuladen des Spielstands.

Der aktualisierte Build läuft lokal auf Port 43971. Das [Release-ZIP](../iron-frontier-web.zip) enthält 91 byteweise gegen `dist/` geprüfte Dateien. Cache-Version `d59f72550446a3b025d9`. SHA-256 `ac9dc5a0a38e76511abe6167e3db839fd866ff36d4496ea25fcedb30ae6d3b30`.

## 0.1.2 – Warenübergabe und Draufsicht

Förderstege entstehen aus gültigen Nachbarports. Die Bauvorschau markiert passende Anschlüsse in Türkis und erklärt bei Fehlstellung, welche Anschlüsse aufeinandertreffen. Verbindungen werden beim Laden, Bauen und Abreißen aus den betroffenen Zellen bestimmt. Die Darstellung liest erfolgreiche Übergaben aus dem letzten Logistikintervall. So erreichen Waren sichtbar sowohl Bänder als auch Maschinen und Lager. Das Tutorial meldet die erste Erzlieferung des Miners.

Die senkrechte Übersichtskamera hat vier Maßstäbe und wird mit dem Mausrad oder V geöffnet. Die Maus bleibt für den Spielcursor erfasst. Der Bauradius und die Sichtlinie gehen von der Figur aus. WASD verschiebt die Karte, während die Position der Figur im bestehenden Spielstandformat gespeichert wird.

Typprüfung, Lint, 26 Unit- und Integrationstests und der Produktionsbuild waren erfolgreich. Alle 15 Edge-Browsertests bestanden. In Chrome bestanden die vier Prüfungen zu Draufsicht, Einführung und Spielständen. Der Rendertest prüft Lage und Abbau des Förderstegs sowie die Bewegung eines Eisenbarrens an der Grenze zwischen Schmelzer und Konstruktor.

Der vollständige Lieferlauf in Edge war nach 6,3 Minuten abgeschlossen. Er umfasst beide Linien, Stromausfall, Abriss, Fortsetzen und die Schlusslieferung. Die lokale Vorschau auf Port 43971 liefert den aktualisierten Build. Die 91 Dateien im [Release-ZIP](../iron-frontier-web.zip) wurden byteweise gegen `dist/` geprüft. Cache-Version `733ec095c1724a35491e`. SHA-256 `04a243529c74f9cad0de35280c84bf3719f55fdf2cd1c610323bee744d0c7417`.

Die 256-m-Draufsicht erreichte im Mittel 117,72 FPS bei 300 Gebäuden im Profil High und 177,12 FPS bei 1.000 Gebäuden im Profil Medium auf `rdna-2`. Beide Läufe verzeichneten 0 verworfene Ticks. Messaufbau und Rohdaten sind unter [PERFORMANCE](PERFORMANCE.md) dokumentiert.

## 0.1.3 – Grafikstart und Mauszeiger

Die Renderauflösung wird vor dem ersten Frame eingestellt. Der Grafikstart schließt den ersten Frame vollständig ab und prüft WebGPU-Fehler, bevor das Menü freigegeben wird. Im Automatikmodus führt ein bestätigter Fehler zum einmaligen Neuaufbau mit WebGL 2. In einem sichtbaren Chrome-Testfenster zeigten WebGPU und WebGL 2 die Welt beim Start und in der Draufsicht. Der zuvor beobachtete WebGPU-Fehler mit der freigegebenen Bildtextur trat in diesem Durchlauf nicht auf.

**Grafikstart reparieren** sichert die laufende Partie, prüft und aktiviert ein verfügbares Offline-Update und startet mit WebGL 2 und dem Profil Low. In einem separaten Chrome-Testprofil wurde die veröffentlichte Offline-Version 0.1.2 mit einer gebauten Fabrik auf 0.1.3 aktualisiert. Der anschließende Offline-Reparaturstart erhielt Gebäude und Inventar. Die Abnahme im ursprünglich betroffenen Chrome-Profil steht aus.

Das Fadenkreuz hat eine dunkle Kontur und einen hellen Mittelpunkt. Die Draufsicht verwendet einen beweglichen Pfeil. Pausenmenü und Grafikfehler geben den normalen Mauszeiger frei. Der Bildtest erkennt eine einfarbige Spielfläche auch bei sichtbarem HUD.

Typprüfung, Lint, 26 Unit- und Integrationstests, Produktionsbuild und jeweils 18 Browsertests in Edge und Chrome sind bestanden. Die Browserprüfungen decken den automatischen Wechsel bei einem simulierten WebGPU-Fehler, die Reparatur mit wartendem Offline-Update und den JSON-Export bei einem Speicherfehler ab.

Die lokale Vorschau auf Port 43971 liefert Version 0.1.3. Die 91 Dateien im [Release-ZIP](../iron-frontier-web.zip) stimmen byteweise mit `dist/` überein. Cache-Version `f6841eea3575897c3f9f`. SHA-256 `5b145637b3382fc73bd1aa95776530e55399b4d5c7bdc3921a0ec5f3d01e554f`.

## 0.1.4 – Gebäudemenüs, Rezeptwechsel und Mausbewegung

Esc führt vom Gebäudemenü direkt zur Spielfläche zurück. Bei fehlender Browserfreigabe erscheint dort eine Aufforderung zum Klicken. Die Freigabe und das erneute Erfassen des Zeigers werden nacheinander abgewickelt. Gehaltenes Esc löst einen einzelnen Wechsel aus. Mausbewegung mit gedrückter Radtaste bewegt die Figur mit bis zu 14 m/s. In der Draufsicht zieht die Radtaste die Karte.

Schmelzer und Konstruktor geben bei einem bestätigten Rezeptwechsel die Waren in beiden Puffern und die Zutaten des laufenden Auftrags an das Inventar zurück. Der Wechsel prüft den Platz vor der Buchung. Abbruch der Bestätigung und Platzmangel erhalten Auftrag, Puffer und Rezept. Im Simulationstest erfüllte derselbe Konstruktor nach der Umstellung den siebten Schichtbuchauftrag. Spielstände verwenden weiter Schema 1.

Die Einstellungen zeigen die aktive API und den vom Browser gemeldeten Adapter. Im isolierten Chrome-Test meldete Auto **WebGPU · amd · rdna-2**. WebGL 2 meldete **AMD Radeon 610M** über ANGLE und Direct3D 11. Die Adapterauswahl hängt von Browser und Betriebssystem ab.

Typprüfung, Lint, 27 Unit- und Integrationstests, Produktionsbuild, 20 Edge-Browsertests und sieben gezielte Chrome-Browsertests waren erfolgreich. Die Browserprüfungen decken den Rezeptwechsel während eines Auftrags, die Rückkehr zur Spielfläche per Esc bei fehlender Mausfreigabe und den Halt nach dem Loslassen der Radtaste ab.

Die lokale Vorschau auf Port 43971 liefert Version 0.1.4. Die 91 Dateien im [Release-ZIP](../iron-frontier-web.zip) stimmen byteweise mit `dist/` überein. Cache-Version `16af5a6c3291113417ca`. SHA-256 `0af9c5592e7301949c0e65788c81aa12dbc657c32a31081deb73225bde11cb09`.

## 0.2.0 – Folgeaufträge für die bestehende Fabrik

Der vollständige Edge-Spielverlauf auf dem Produktionsbuild 0.1.4 bestand vor dem Buildwechsel in 6,3 Minuten. Der lokale Rücksprungpunkt liegt in `.local/iron-frontier-0.1.4.zip`. Der dazugehörige Quellstand lässt sich aus Git-Basiscommit `9608e48662395b3a80715c8af02b8146e5183592`, `.local/iron-frontier-0.1.4.patch` und dem pfadtreuen Archiv `.local/iron-frontier-0.1.4-extra.zip` wiederherstellen.

Die drei Folgeaufträge sind nach der ursprünglichen Schlusslieferung freiwillig an der Versorgungsstation verfügbar. Die Auftragsdaten stehen in `src/data/follow-up.ts`. Die Ausbauziele lesen laufende Maschinenaufträge und tatsächliche Warenübergaben. Erfüllte Ausbauziele und Freischaltungen bleiben dauerhaft gespeichert. Die eine Zelle große Zusammenführung bedient ihre Eingänge reihum. Das Durchgangslager puffert bis zu 100 Waren in Eingangsreihenfolge. Beide laufen ohne Strom. Save-Schema 2 speichert den Auftragsfortschritt, die Reihenfolge der Waren und die nächste Eingangsseite des Zusammenführers. Die Anwendung liest vorhandenes Schema 1 und übernimmt es beim Speichern.

Der vollständige Spielverlauf ab einem neuen Spiel bestand auch auf 0.2.0 in 6,3 Minuten in Edge. Die Integrationsprüfung spielt vom ursprünglichen Lieferauftrag bis zum Versandpuffer. Hinzu kommen Materialerhalt bei Rückstau und Abriss, fehlerhafte Importdaten sowie die animierte Übergabe an drei Zellgrenzen. Typprüfung, Lint, 32 Unit- und Integrationstests und der Produktionsbuild waren erfolgreich.

Die abschließende Browserabnahme bestand alle 21 Edge-Tests und fünf gezielte Chrome-Tests. Der Browserfall zu den Folgeaufträgen prüft einen abgeschlossenen V1-Testspielstand, eine offline fortgesetzte Teillieferung, beide Freischaltungen und den Abschluss im Schichtbuch. Er lief mit Edge/WebGL 2 und Chrome/WebGPU. Ein separater Chrome-Test wechselte auf derselben lokalen Adresse vom gesicherten 0.1.4-Release zu 0.2.0. Nach dem Schließen des alten Tabs aktivierte der Service Worker das Update. Der anschließende Offline-Start erhielt Gebäude, Inventar und Lieferstand.

Die lokale Vorschau auf Port 43971 liefert Version 0.2.0. Die 91 Dateien im [Release-ZIP](../iron-frontier-web.zip) stimmen byteweise mit `dist/` überein. Cache-Version `ffee141b102c8b4f7699`. SHA-256 `2310a7f81f61c1712b5f31b0fd69b49b3743e1ef382436c32c0ee3ce8e292e79`. Die Balance der Folgeaufträge ist für einen menschlichen Spieltest offen. Die RTX-Messung ist für einen späteren Ausbau zurückgestellt.

