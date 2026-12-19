# Arbeitsanweisung für Iron Frontier V0.9.14 – Stabilität und Vorbereitung der Spielwelt

Stand 19.12.2026 · Ausgangspunkt V0.9.13, Commit `90de88a` · Auftrag für die Umsetzung

## Direktauftrag

Arbeite im Projekt `C:\Users\cbluemling\Python\IronFrontier`. Setze V0.9.14 in den Paketen A bis G um. Beginne mit einem reproduzierbaren Test für die Speichergrenze. Schließe jedes Paket in einem lauffähigen Zustand ab. Stoppe nach der Prüfung und lokalen Bereitstellung von V0.9.14. [V0.10 – Living World](ANWEISUNG_V0.10.md) ist ein eigener Folgeauftrag.

Lies vorab [Entwicklungsstand](IMPLEMENTATION_STATUS.md), [Entscheidungen](DECISIONS.md), [Backlog](BACKLOG.md), [Balancebericht](BALANCE_REPORT.md) und [Umsetzungsplan](UMSETZUNGSPLAN.md). Erfasse HEAD und Arbeitsbaum. Bewahre fremde Änderungen, Spielstände, lokale Profile, Referenzbilder, Benchmarkdateien, Goldtests und bisherige Release-Pakete. Verwende den adaptiven Projektworkflow für Datenintegrität, Umsetzung und unabhängige Prüfung. Keine ungefragten Commits, Pushes oder Veröffentlichungen.

**Releaseziel** ist ein verlässlich speicherbarer Spielstand mit korrekten Leistungsanzeigen und überprüfter Versorgung über Regionsgrenzen hinweg. Halte Regelprofile, Produktionsrezepte, Energieparameter, Weltgröße und bestehende gültige Speicherformate stabil. Miner II/III, neue Fahrzeuge, Wetter, neue Produktionsketten und Raumfahrt bleiben außerhalb dieser Version.

## A – Speicherbarkeit und Baugrenzen sichern

**Priorität 1.** In V0.9.13 akzeptiert die Bauprüfung das 4.097. Förderband. Der erzeugte Spielstand ist im reproduzierten Fall nur 594.095 Byte groß. `decode()` lehnt ihn mit „Ungültiger Spielstand · Gebäudeliste“ ab. Auch `writeSlot()` validiert vor dem Schreiben. Der JSON-Export allein sichert in diesem Zustand keinen wieder ladbaren Fortschritt.

1. Reproduziere den Fehler in einer separaten Testwelt mit regulären Platzierungen. Prüfe [world.ts](../src/simulation/world.ts), [schema.ts](../src/persistence/schema.ts), [repository.ts](../src/persistence/repository.ts) und [game.ts](../src/app/game.ts). Prüfe außerdem Linien, Baugruppen, Geschosse, Stromleitungen, Netzwerkzustand, Rückgängig, Import und Export.
2. Führe gemeinsame Grenzen für Bauprüfung, Ausführung und Ladevalidierung ein. Ausgangswerte sind 4.096 Gebäude, 4.096 lokale Leitungen, 4.096 gespeicherte Netzeinträge und 5 MiB UTF-8. Behalte die Grenzen zunächst bei, sofern die Prüfung ihre Eignung bestätigt. Unterscheide Gebäudezahl, Leitungszahl, Netzstatus und Dateigröße. Belege die Erreichbarkeit jeder Grenze oder dokumentiere, wodurch sie bereits begrenzt ist.
3. Lehne eine Überschreitung vor der ersten Änderung ab. Vorschau und Ausführung müssen dasselbe Ergebnis liefern. Keine Teilbauten, Materialabbuchungen, neuen IDs, Restleitungen oder Einträge im Rückgängig-Verlauf bei Ablehnung. Zeige den konkreten Grund, den freien Platz und eine mögliche Abhilfe an. Abriss und Speichern müssen an der Grenze weiter funktionieren.
4. Berücksichtige Wachstum nach dem Bau durch Puffer, Fracht, Reservierungen und laufende Aufträge. Prüfe die Bytegrenze mit realistisch gefüllten großen Welten. Vermeide eine vollständige Serialisierung bei jeder Mausbewegung. Eine reine Erhöhung des Importlimits löst das Problem nicht.
5. Trenne Fehler der Datenvalidierung von gesperrtem oder vollem Browserspeicher. Erhalte bei Fehlschlägen den letzten gültigen Hauptstand und die Sicherung. Kennzeichne einen etwaigen Rettungsexport eindeutig, falls regulärer Import scheitern würde. Prüfe einen sicheren Weg für bereits exportierte übergroße V0.9.13-Dateien, ohne die normale Validierung zu umgehen oder Inhalte abzuschneiden. Dokumentiere verbleibende Grenzen.

**Abnahme**

| Fall bei beibehaltener Gebäudegrenze | Erwartung |
|---|---|
| 4.095 Gebäude und ein Einzelbau | 4.096 Gebäude, Speichern und Laden erfolgreich |
| 4.096 Gebäude und ein weiterer Bau | Verständliche Ablehnung, Welt unverändert, weiterhin speicherbar |
| 4.095 Gebäude und eine Linie oder Baugruppe mit zwei neuen Gebäuden | Vollständig abgelehnt, alle Bestände und IDs unverändert |
| Abriss an der Grenze, anschließend Neubau | Platz korrekt freigegeben und wieder belegt |
| Automatisches Speichern, manuelles Speichern, Export und Import | Gleicher regulärer Spielstand lässt sich fortsetzen |
| Ungültige Eingabe oder fehlgeschlagener Schreibvorgang | Kein Überschreiben des gültigen Bestands |

Teste zusätzlich die jeweilige Grenze und den ersten unzulässigen Wert für Leitungen, Netzeinträge und UTF-8-Größe. Nutze isolierte Browserprofile. Behalte bei einer begründet geänderten Grenze den bisherigen 4.097er-Fall als Regressionstest bei.

## B – Überlandleitungen einheitlich anzeigen

**Priorität 2.** In einer Industriewelt überträgt das Werk 300 kW an einen Batteriefertiger der Ostregion. [grid-links.ts](../src/ui/grid-links.ts) zeigt „Bezug 300 MW“ und „300 / 1 MW“. Die gemessene Übertragung und die beim Laden wiederhergestellte Leistung sind korrekt.

- Übergib die Energieeinheit der Welt an alle betreffenden Formatierungen. Prüfe `transferText`, `lineStatus`, Maschinenfenster, Statistik und Karte. Verwende die vorhandene Formatierung aus [energy.ts](../src/simulation/energy.ts).
- Zeige beispielsweise „Bezug 300 kW“ und „300 kW von 1 MW · 30 %“. Bei gemeinsamer Einheit beide Zahlen zuerst in dieselbe Einheit umrechnen. Die Richtung folgt dem Vorzeichen.
- Prüfe Bezug, Abgabe, 0, Teil- und Volllast, Trennung und Wiederanlauf. Die bisherigen MW-Profile behalten korrekte Werte. Belege die sichtbaren Texte mit Browserprüfungen.

## C – Netzübertragung im Industrieprofil dauerhaft testen

Ergänze die Tests zu [Überlandleitungen](../tests/integration/grid-links.test.ts) um eine verkabelte Industriewelt 25/24. Referenzaufbau mit Masten bei (50, 30) und (76, 30), Kohlegenerator bei (49, 30), Batteriefertiger bei (77, 30). Schalte die benötigte Forschung frei, verbinde beide Ortsnetze und installiere die Überlandleitung mit regulären Spielfunktionen.

Prüfe 300 kW Übertragung, 1.000 kW Leitungslimit, lokale Priorität, Brennstoffabbuchung, Richtungswechsel, Unterbrechung und Wiedereinschalten. Eine reine Anzeigeaktualisierung darf keinen Brennstoff verbrauchen. Vergleiche einen durchgehenden Lauf mit einer während der Übertragung gespeicherten und geladenen Kopie.

## D – Zwei Siedlungen über 20 Spielminuten versorgen

Überführe den im Review geprüften Aufbau in einen dauerhaften Integrationstest. Nutze [V22-Versorgungspakete](../tests/fixtures/saves/v22-230-supply-kits.json) als Vorlage und erstelle einen eigenen Industrieaufbau. Bestehende Fixture unverändert lassen. Keine automatische Umstellung fremder Spielstände vorsehen.

- Starte mit 20 Einwohnern je Siedlung, zwei Lieferstrecken, begrenzten Vorräten und Strom aus der Ostregion. Im Referenzaufbau verbinden lokale Kabel die Gebäude 1–2, 1–4, 1–8, 45–48 und 45–52. Initialisiere die Brennkammer in den gültigen Industrieeinheiten.
- Simuliere 12.000 Ticks. Speichere und lade einen Vergleichslauf nach 6.000 Ticks. Bei unveränderten Anfangsbedingungen ergeben sich je 55 Einwohner nach zehn und 70 nach zwanzig Minuten, volle Versorgung und 30 kW Übertragung.
- Vergleiche Einwohner, alle Versorgungsquoten je Minute, Lager, Fracht und Reservierungen, Wasser, Strom, Brennstoff und Endzustand. Prüfe zusätzlich getrennt einen Netzausfall mit anschließender Erholung. Der Vorratstest belegt keine autonome Paketproduktion.

## E – Tag und Nacht unter gleichen Bedingungen messen

Vergleiche Mittag und Mitternacht im selben laufenden Industrieaufbau mit sichtbaren Arbeitslichtern. Die bisherigen automatisierten Szenen starten mit festem Mittag. Verifiziere die tatsächliche Tagesphase und den sichtbaren Beleuchtungswechsel. Nutze vergleichbare Kameras, Auslastung, Aufwärmzeiten und Messdauern. Prüfe auch den Übergang im normalen 24-Minuten-Verlauf.

Lege neue Messdateien mit Versionsbezug an. Notiere Hardware, Backend, Auflösung, Rendergröße, Stil, Profil, Szene, Tagesphase, FPS, Framezeiten, p95-Tick, verworfene Ticks und Draw Calls. Vergleiche mit den Projektzielen von 60 FPS in der 1080p-Referenzszene, mindestens 30 FPS bei 1.000 Gebäuden, p95-Tick unter 10 ms und null verworfenen Ticks. Fehlende Hardwaremessungen offen benennen.

## F – Planung und Projektstand abgleichen

Aktualisiere den Entwicklungsstand, Backlog, Balancebericht, Release-Hinweise, README und die betroffenen Roadmaps anhand der wirklichen Ergebnisse. Halte die Entscheidung unter der nächsten freien Nummer fest. Verweise für V0.10 auf **Living World**. Bewahre den [älteren Raumfahrtentwurf](../IRON_FRONTIER_MASTER_HANDOVER/versions/V0.10_SPACEFLIGHT.md) als historischen Entwurf für 1.x. Bereinige widersprüchliche aktive Verweise, ohne historische Abnahmen umzuschreiben. Menschliche Spieltests und die vollständige autonome Versorgung getrennt ausweisen.

## G – Unabhängige Prüfung und lokale Freigabe

Führe zunächst die gezielten Regressionstests aus. Verwende anschließend die projektüblichen Prüfungen im Projektordner.

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run balance -- --check
npm.cmd test -- --maxWorkers=2
npm.cmd run build
npm.cmd run test:e2e
npm.cmd run test:playthrough
npm.cmd run review
npm.cmd run test:baseline
```

Schütze vor Bild- und Leistungsläufen die bisherigen Referenzen. Prüfe beide Regelwege, historische Fixtures und den unveränderten 10.000-Tick-Goldstand. Lasse lange Simulationstests getrennt von Browser- und Grafiklast laufen. Prüfe Offline-Neustart, Sicherung und Import/Export. Lasse alle Änderungen einschließlich neuer Dateien unabhängig gegen A bis F prüfen. Behebe belegte Fehler und wiederhole betroffene Checks und Review.

Erstelle nach erfolgreicher Abnahme den lokalen Browserbuild, `iron-frontier-web-0.9.14.zip`, die portable Windows-Fassung und `Vorschau-V0914.cmd` mit eigenem Profil analog V0.9.13. Prüfe Desktop im Entwicklungs- und Paketmodus sowie die Bytegleichheit der Webdateien von ZIP, dist und App. Erhalte die alte Vorschau. Dokumentiere Messwerte, Testzahlen, Reparaturen, offene Risiken und den tatsächlichen Freigabestand. Gib V0.10 erst dann als technisch vorbereitet an, wenn das Speicherproblem und die Leistungsanzeige nachweislich behoben sind.
