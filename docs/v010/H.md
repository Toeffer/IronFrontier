# H · Spielablauf und lokale Freigabe

## H00 Einstieg und Hilfe an die Welt binden

Prüfe `src/simulation/field-guide.ts`, `src/simulation/guide.ts` und `src/simulation/phase-guide.ts` auf feste Koordinaten und Verweise auf leere oder unbekannte Lagerstätten. Verwende erreichbare Ziele passend zur Welt und zum aktuellen Wissen.

**Prüfung** · Prüfe `guide.test.ts`, `phase-guide.test.ts` und `guide.spec.ts`. Ein Spieler kann ohne Kenntnis der alten Startkoordinaten beginnen. Alte Karten behalten ihren bisherigen Einstieg.

**Danach** · H01

## H01 Kartengrößen einzeln qualifizieren

Lies „Kartenstufen und Freigabe“ im Gesamtplan. Prüfe je Durchgang genau eine Größe, zuerst 128 × 128, dann 512 × 512. Teste 1.024 und danach 2.048 nur nach bestandener kleinerer Stufe und eigener Lastprüfung. Nutze den finalen Generator. Dokumentiere je Größe mehrere Seeds einschließlich eines schwierigen Randfalls.

**Prüfung** · Vergleiche leere, dünn besiedelte und dicht bebaute Karten mit den Kriterien aus B09. Wiederhole E02, F06 und G06 je Kandidat. Miss Speichergröße und Ladezeit mit gefüllten Lagern, Fahrzeugen, veränderten Lagerstätten und aufgedeckter Karte. 5.000 und 10.000 Gebäude erst bei belegter Speicherbarkeit. Ungeprüfte oder gescheiterte größere Stufen bleiben deaktiviert.

**Danach** · H02

## H02 Neue Partie anbieten

Passe den Start in `src/app/game.ts` und die zugehörige Oberfläche an. Biete nur nach H01 bestandene Größen und validierte Seeds an. Trenne Regelprofil und Kartenwahl. Zeige Maße, Startwert und eine verständliche Fehlermeldung. Der interne Testgenerator bleibt unerreichbar.

**Prüfung** · Prüfe `start.spec.ts` und `industrial-profile.spec.ts`. Gleicher Seed und gleiche Optionen erzeugen dieselbe Welt. Teste ungültige Eingabe, Abbruch, bestehende Speicherplätze und Fortsetzen einer alten Partie.

**Danach** · H03

## H03 Durchgängigen Spielablauf belegen

Ergänze die bestehende Playthrough-Suite um eine regulär gestartete Partie. Beginne mit Handabbau, richte automatische Eisen- und Kupferfertigung ein und erschließe eine zweite Region. Vergleiche Aufwand und Nettoertrag der nahen und fernen Quelle im selben Zeitraum.

**Prüfung** · Belege mindestens zwei erfolgreiche Entladungen mit anschließendem Verbrauch. Speichere unterwegs, lade, kehre zur ersten Fabrik zurück und prüfe ihren Fortschritt. Keine vorbereiteten Bestände oder Testfreischaltungen für diesen Spielnachweis.

**Danach** · H04

## H04 Kompatibilität und Wiederherstellung abnehmen

Prüfe alle dokumentierten Versionspaare aus A13 einschließlich Ergänzungen aus F und G. Nutze Testkopien für Altstände, Import, Export, lokale Sicherung und Wiederherstellung nach ungültigem Import. Wiederhole B07 mit dem fertigen Generator.

**Prüfung** · Prüfe `save-fixtures.test.ts`, `save-limits.test.ts`, `save.spec.ts`, `offline.spec.ts` und den unveränderten 10.000-Tick-Goldstand. Alte Welten behalten Fortschritt und Geometrie. Belege die Rückkehr zur vorherigen Version mit unveränderter alter Sicherung.

**Danach** · H05

## H05 Vollständige Prüfreihe ausführen

Falls das Spiel inzwischen einen [GLB-Versuch](../blender/IRON_FRONTIER.md) enthält, prüfe zusätzlich beide Darstellungswege samt Regionswechsel, fehlender Datei, Offline-Neustart und Rücknahme. Bei rein prozeduraler Darstellung entfällt dieser Zusatz.

Bereite die Versionsangabe gemäß bestehender Releasepraxis für 0.10.0 vor. Nutze Abschnitt G in `docs/ANWEISUNG_V0.9.14.md` für die genauen Befehle. Führe Typecheck, Lint, Materialprüfung, Vitest, Build, E2E, Playthrough, Review und Baseline nacheinander aus. Sichere Referenzdaten vor Bild- und Leistungsläufen.

**Prüfung** · Dokumentiere je Befehl Status, Testzahlen, übersprungene Tests und Fehler. Vergleiche mit D-81. Prüfe betroffene Fälle nach Reparaturen erneut. Keine Freigabe bei offenem Pflichtfehler.

**Danach** · H06

## H06 Änderungen überprüfen lassen

Erstelle eine knappe Zuordnung der Anforderungen A bis H zu geänderten und neuen Dateien, Tests und Messwerten. Prüfe in einem frischen Chat je Durchgang ein Paket. Gib einer unabhängigen Prüfinstanz dieselben Belege ohne vorweggenommenes Urteil.

**Prüfung** · Dokumentiere Selbstprüfung, unabhängige Prüfung und persönliche Spielerabnahme getrennt. Behebe belegte Fehler im betroffenen Schritt und wiederhole dessen Folgeprüfungen. Solange die unabhängige Prüfung fehlt, bleibt die Freigabe offen. Lokale Testpakete können nach bestandener Selbstprüfung geprüft werden.

**Danach** · H07

## H07 Lokale Pakete prüfen

Nach erfolgreicher technischer Prüfung lokal Browserbuild, `iron-frontier-web-0.10.0.zip`, portable Windows-Fassung und `Vorschau-V0100.cmd` mit eigenem Profil analog V0.9.14 erstellen. Nutze `desktop/package.json` und die bestehenden Desktoptests. Erhalte frühere Vorschauen und Releases.

**Prüfung** · Führe `npm.cmd run test:desktop` zuerst ohne `IRON_FRONTIER_DESKTOP_EXE` aus. Setze die Variable danach für den zweiten Lauf auf den vollständigen Pfad der neu gebauten EXE und stelle anschließend den ursprünglichen Wert wieder her. Vergleiche die Webdateien von ZIP, dist und App byteweise. Prüfe Offline-Neustart und Testprofil. Kein Upload.

**Danach** · H08

## H08 Ergebnis dokumentieren

Aktualisiere `docs/IMPLEMENTATION_STATUS.md`, `docs/RELEASE_NOTES.md` und `docs/PERFORMANCE.md` anhand tatsächlicher Ergebnisse. Ergänze bei Bedarf Entscheidungen und offene Arbeiten in einem eigenen Teilschritt.

**Prüfung** · Nenne spielbare Größen, reproduzierbare Seeds, Messwerte, Kompatibilität, Reparaturen und offene Einschränkungen. Kennzeichne den Stand der persönlichen Spielerabnahme ausdrücklich. Vergleiche die Nachweise mit dem Gesamtplan. Schließe nur die tatsächlich erledigte Arbeit ab.

**Danach** · ENDE
