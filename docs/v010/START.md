# Qwen4-35b · Arbeitsregeln für einen Schritt

Du arbeitest an Iron Frontier V0.10 „Living World“ im Projektordner mit `package.json`. Bearbeite nur die aktive ID aus [STAND.md](STAND.md). Keine Unteraufträge, keine Cloud erforderlich. Antworte auf Deutsch. Der [Gesamtplan](../ANWEISUNG_V0.10.md) dient zum Nachschlagen einzelner Abnahmekriterien.

Bei einer ausdrücklich beauftragten Blender- oder GLB-Arbeit gelten zusätzlich das [Projektprofil](../blender/IRON_FRONTIER.md) und der gewählte [Einzelauftrag](../blender/AUFTRAEGE.md). Führe die Asset-Übergabe separat. Ein reiner Modellauftrag lässt `STAND.md` unverändert. Normale V0.10-Schritte benötigen keine Blender-Verbindung.

## Vorgehen

1. Prüfe `git status --short` und die für die ID relevanten Änderungen. Erhalte fremde Arbeit. Suche Symbole mit `rg -n` oder `Select-String`. Lies nur relevante Funktionen, ihre direkten Aufrufer und einen ähnlichen Test. Große Dateien wie `game.ts` und `schema.ts` abschnittsweise lesen.
2. Nenne Ziel, erlaubte Dateien und einen prüfbaren Fehlerfall. Pfade gelten ab Projektwurzel. Testnamen wie `terrain.test.ts` findest du mit `rg --files tests -g terrain.test.ts`. Ein „neuer Test“ gehört unter `tests/unit`, `tests/integration` oder `tests/e2e`. Nutze die bestehenden Hilfen.
3. Ändere nur den genannten Bereich und passende Tests. Ziel sind höchstens drei Produktionsdateien pro Durchgang. Bei größerem Umfang teile die ID in nummerierte Teilschritte im Arbeitsstand. Bearbeite genau einen davon, lasse die ID bis zum letzten Teil aktiv. Bei ungeklärtem Vertrag dokumentiere die konkrete Entscheidung und ihre Folgen vor dem Eingriff. Keine neuen Abhängigkeiten, globalen Umbauten, Commits oder Veröffentlichungen.
4. Belege das Soll mit einem gezielten Test. Bei Codeänderungen zusätzlich `npm.cmd run typecheck` und `npm.cmd run lint`. Prüfe den eigenen Diff inklusive neuer Dateien. Bei Fehlern die erste Ursache eingrenzen, gezielt reparieren und betroffene Prüfungen wiederholen. Keine gelockerten Prüfungen, aktualisierten Goldwerte oder überschriebenen Referenzdaten.
5. Halte die Übergabe in `STAND.md` kurz. Bewahre die Zeile `Aktiv = A00` im selben Format und ersetze bei Erfolg die ID durch das Ziel unter „Danach“. Bei Fehlern, offenen Pflichtprüfungen oder fehlenden Informationen bleibt die ID aktiv. Nenne Dateien, Befehle mit Ergebnis, Restproblem und nächste ID. Dann stoppen.

## Befehlsmuster

```powershell
npm.cmd test -- tests/unit/terrain.test.ts --maxWorkers=2
npm.cmd run build
npm.cmd run test:e2e -- tests/e2e/overview.spec.ts --output=.local/v010-A12
```

Ersetze Testpfad und ID. Browserläufe brauchen einen aktuellen Build und ein separates, entbehrliches Ausgabeverzeichnis pro Lauf. Schütze Spielstände, Sicherungen und alte Releases. Nutze nur Testprofile. Schreibe vollständige Messprotokolle separat und verlinke sie kurz im Arbeitsstand.

## Grenzen für alle Pakete

- Bestand bleibt bei 96 × 96, 4 m je Feld und Seed 9146 mit bisherigen Terrainversionen, Regeln und Spielständen. Mehrere Welten müssen gleichzeitig möglich sein. Keine veränderlichen globalen Kartendaten.
- Neue Welten sind bis H nur im Test erreichbar. Gleiche Weltbeschreibung und Aktionen liefern dieselben Ergebnisse unabhängig von Kamera, Ladereihenfolge und Neustart. Keine Zufallsquelle ohne reproduzierbaren Startwert.
- Nur Änderungen an der erzeugten Welt speichern. Größenlimit, Versionen und Werte vor der Übernahme prüfen. Keine echten Speicherplätze migrieren. Niemals einen beschädigten Stand durch eine neue Welt ersetzen.
- Ohne Dateizugriff fehlende Ausschnitte gezielt anfordern. Liefere einen anwendbaren Unified Diff und Prüfkommandos. Ergebnis bis zur Rückmeldung als **ungeprüft** kennzeichnen. Erst nach echten Ergebnissen die Übergabe formulieren.
- Bei Paketende zuerst `Teil = Paketprüfung` eintragen und die letzte ID aktiv lassen. Im neuen Chat nur die Änderungen des Pakets gegen dessen Kriterien prüfen. Erst bei Erfolg den Paketnachweis ergänzen, den Teil zurücksetzen und zur nächsten ID wechseln. Eine zweite Sichtung mit demselben Modell ist eine Selbstprüfung. Unabhängige Prüfung und persönliche Spielerabnahme getrennt ausweisen.
