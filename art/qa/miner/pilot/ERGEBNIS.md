# Designpilot · Miner im Tal

Stand 22.12.2026 · Basis 0.10.4 (67ca1aa) plus lokaler Arbeitsstand · Auftrag und Bildvorlagen liegen nur lokal vor

## Testszene öffnen

1. Im Projektordner `npm.cmd run build` und danach `npm.cmd run preview` starten.
2. Die angezeigte Adresse mit `?pilot=valley` öffnen, zum Beispiel `http://127.0.0.1:4173/?pilot=valley`.
3. „Spielstand importieren“ wählen und `art/qa/miner/pilot/Tal.json` laden, danach „Fortsetzen“.

Voraussetzung: Modellstil Konzept und Profil Medium oder High. Ohne `?pilot=valley` läuft das Spiel mit der bisherigen Darstellung. Das ist auch der Rückweg. Der Spielstand funktioniert in beiden Fällen.

Szene: Tutorial-Welt 128 × 128, Startwert 27, Miner auf Zelle 60/60. Bilder: 1280 × 720, High, WebGL 2, Mittag (E: Dämmerung).

## Bilder

[Vergleich mit Schieberegler](Vergleich.html) · Ordner `vorher`, `nachher` (Zwischenrunden nur lokal)

| Runde | Größte Abweichungen von der Vorlage | Korrektur |
|---|---|---|
| runde1-codex | Felsen als graue Säulen; Boden in der Dämmerung überstrahlt | Tafelberge mit Schutthang, Bruchkanten und grüner Kuppe; Arbeitslicht von 0,7 auf 0,22 |
| runde2 | Ufer im Vordergrund kahl; Bandübergänge fast weiß | Gras auch am Ufer; Markierungen lackiert statt leuchtend |
| nachher | siehe „Verbleibende Abweichungen“ | offen |

Außerdem: Graphit und Stahl wärmer, Bohrspirale breiter, Hammer tiefer, Wolken ohne Raster, Biomasse-Pflanzen weniger grell.

## Messung

Gleiche Standorte und Auflösung, AMD Radeon 610M. Bildzeit p95 in ms und Draw Calls. Einzelne Läufe, daher nur grob vergleichbar.

| Ansicht | p95 vorher | p95 nachher | Draw Calls vorher | Draw Calls nachher |
|---|---|---|---|---|
| A | 12,5 | 14,8 | 231 | 154 |
| B | 14,0 | 15,1 | 203 | 127 |
| C | 14,6 | 15,0 | 251 | 168 |
| D | 13,2 | 16,2 | 252 | 169 |
| E | 12,0 | 14,9 | 232 | 156 |

Build: 6,02 MB vorher, 6,81 MB nachher (GLB-Loader und Modell).

## Prüfungen

- Bestanden: Typecheck, Lint, Vitest, Build, fünf Bildaufnahmen ohne Konsolenfehler, Blender-Reimport.
- Bestanden am 22.12.2026 mit dem jetzigen Stand: `test:e2e` 130 von 130, Desktop-Tests (Entwicklungsstart) und Spieldurchlauf „Neue Welt“ (ohne Pilotansicht).
- Nicht geprüft: Pilotansicht in der Desktop-App und mit WebGPU, viele Miner gleichzeitig, längere Rundgänge.

## Verbleibende Abweichungen

- **Felswände weichen zurück.** Sie stehen auf Bauland. Unter etwa 80 m schrumpfen sie, unter 48 m sind sie weg. Der Weltgenerator kennt keine unbebaubaren Steilhänge. Feste Felsen brauchen eine Änderung an Bauregeln und Kollision, die der Pilotauftrag ausschließt.
- Der Wasserfall fehlt aus demselben Grund. Felsbögen weichen wie die Felswände zurück.
- Nachtrag 23.12.2026: Startstation, Erz auf dem Band, Himmel mit Planet, Felsbögen und Rauch sind umgesetzt, `?pilot=valley` ist nicht mehr nötig ([Bausatz](../../bausatz/ERGEBNIS.md)). Die Bilder oben zeigen den Stand davor.
- Der Miner hat weniger Schläuche, Bleche und Abnutzung als die Vorlage.
- Das Modell hat 5.276 Dreiecke, der Richtwert liegt bei 4.000. Ab 40 m zeigt das Spiel ein Fernmodell mit 438 Dreiecken.
