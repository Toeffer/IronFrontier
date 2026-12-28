# B · Entfernte Betriebe und Darstellung

## B00 Referenzbetrieb aufbauen

Erstelle unter `tests/integration` eine gemeinsame Testhilfe für zwei identische industrielle 512 × 512-Welten aus A. Nutze reguläre Bau- und Verbindungsfunktionen für zwei entfernte produzierende Betriebe, Frachtstrecke, tatsächliche Überlandleitung und laufenden Verbrauch am Ziel. Dokumentiere Startbestände und Tickrate.

**Prüfung** · Neuer Integrationstest ohne Ausladen. Nach 18.000 Ticks haben beide Betriebe produziert, Strom ist über die Verbindung geflossen und mindestens eine Fracht wurde nachweisbar entladen. Vorbereitete Vorräte getrennt ausweisen.

**Danach** · B01

## B01 Vergleichszustand definieren

Ergänze die Testhilfe um nach stabilen IDs geordnete Zustandsvergleiche. Berücksichtige Tick, Rohstoffe, Aufträge und Restzeiten, Mengen, Puffer, Fracht, Reservierungen, Fahrzeugpositionen, Netzflüsse, Brennstoffe, Speicher und Siedlungen. Ignoriere ausschließlich Kamera und reine Darstellung.

**Prüfung** · Zwei identische Abläufe stimmen an Kontrollpunkten überein. Ändere in einem Negativtest gezielt eine Reservierung oder Restzeit. Der Vergleich muss den ersten betroffenen Tick und das Feld erkennen.

**Danach** · B02

## B02 Abschnittsgrenzen berechnen

Erstelle ein reines Modul unter `src/rendering` für Abschnitts-ID, Randbeschnitt und Änderungen der aktiven Menge. Trenne Renderabschnitte von Spielregionen. Vergleiche zunächst 16 und 32 Felder als Kandidaten. Lege für leere Bereiche keine vollständigen Zellobjekte an.

**Prüfung** · Neuer Unit-Test für Ecken, rechteckige Restabschnitte, Sichtweite, Teleport und mehrfach dieselbe Kamera. Jede gültige Zelle hat genau einen Besitzer. Gleiche Sicht löst keine Neuaufbauten aus.

**Danach** · B03

## B03 Boden abschnittsweise darstellen

Binde B02 in `src/rendering/landscape.ts` und `src/rendering/groundmap.ts` ein. Erzeuge und entsorge Bodenressourcen je Abschnitt. Prüfe Resttreffer aus A12. Halte gemeinsam genutzte Materialien bis zum letzten Nutzer am Leben.

**Prüfung** · Prüfe `groundmap.test.ts` und ergänze Laden, Entfernen und erneutes Laden mit identischen Kantenwerten. Protokolliere aktive und freigegebene Ressourcen.

**Danach** · B04

## B04 Vegetation und Dekoration abgrenzen

Bearbeite `src/rendering/nature.ts`, `src/rendering/coppice.ts` und bei Bedarf `src/rendering/settlement-decor.ts`. Binde Instanzen an die Abschnittslebensdauer. Nachwachsen und Zustand verbleiben in der Simulation.

**Prüfung** · Prüfe `vegetation-lod.test.ts`. Ergänze einen Wechsel mit abgeerntetem Bestand. Weder sofortiges Nachwachsen noch doppelte Instanzen sind erlaubt.

**Danach** · B05

## B05 Fabrikgrafik von der Simulation trennen

Bearbeite `src/rendering/factory.ts` und zugehörige Darstellungsaufrufer. Löse beim Verlassen Meshes, Lichter und Beobachter. Berücksichtige Anlagen über Abschnittsgrenzen, bewegte Fahrzeuge und Leitungen. Erzeuge sie beim Zurückkehren aus dem aktuellen Zustand.

**Prüfung** · Prüfe eine teilweise sichtbare Anlage und ein querendes Fahrzeug. Keine Doppelbilder oder verwaisten Ressourcen. Ein reiner Kamerawechsel verändert weder Tick noch Aufträge, Bestände oder IDs.

**Danach** · B06

## B06 Echte Abschnittswechsel im Browser nachweisen

Binde die Aktualisierung in `src/app/game.ts` an die Kamera. Ermögliche der bestehenden Testumgebung eine kontrollierte Testwelt, eine Referenz ohne Ausladen und messbare Ressourcen pro Abschnitt. Keine Freischaltung im normalen Startmenü.

**Prüfung** · Neuer E2E-Test unter `tests/e2e`. Fahre mehrfach zwischen beiden Fabriken. Belege über reale Szenenobjekte, dass entfernte Ressourcen freigegeben und korrekt wieder aufgebaut wurden. Ein Sichtbarkeitsflag genügt nicht.

**Danach** · B07

## B07 Dauerlauf mit Speichern während der Fahrt

Verbinde B00, B01 und B06 im Test. Lasse die Referenz durchlaufen. Wechsle im Vergleich mehrfach den Standort und lade bei tatsächlich beladener Fracht aus einem echten Spielstand neu. Steuere beide Läufe über Simulationsticks. Nutze dieselben Spielaktionen.

**Prüfung** · Vergleiche vor und nach jedem Übergang, vor und nach dem Laden, bei Entladung und nach 18.000 Ticks. Prüfe die Positivnachweise aus B00 erneut. Der Browser muss die Rückkehr zur inzwischen weitergelaufenen Fabrik belegen.

**Danach** · B08

## B08 Ausfälle über Grenzen prüfen

Erweitere die Tests um Trennung und Wiederanschluss der Überlandleitung sowie einen blockierten und später freien Ausgang. Wiederhole die Versorgung zweier Siedlungen nach `two-settlements.test.ts` über Abschnittsgrenzen.

**Prüfung** · Vergleiche mit der Referenz auch während des Ausfalls und nach einem Neustart. Keine doppelte Lieferung, kein Phantomstrom, keine verlorene Reservierung. Prüfe `grid-links.test.ts` und `industrial-energy.test.ts`.

**Danach** · B09

## B09 Technische Abnahme vor dem Geländeausbau

Verwende für die Referenz den bisherigen prozeduralen Modellbestand. Falls ein [Blender-Vergleich](../blender/IRON_FRONTIER.md) beauftragt ist, führe dessen Aufnahmen und Messungen getrennt. Weder ein Modellimport noch ein Blender-Render zählt als B09-Nachweis.

Lies im Gesamtplan „Erste technische Abnahme“. Miss mit `src/app/measurement.ts` und den bestehenden Benchmarks Ladezeit, RAM, Grafikressourcen, Tickzeiten und Dateigröße. Vergleiche Abschnittsgrößen bei gleicher Route, wiederholten Wechseln und Tag/Nacht. Trenne die vergleichbare V0.9.14-Szene von der industriellen Testwelt. Protokolliere in `docs/PERFORMANCE.md`.

**Prüfung** · Belege B00 bis B08 mit Befehlen und Werten. Kein fortlaufender Ressourcenanstieg bei wiederholter Rundfahrt. Prüfe 60 FPS in der 1080p-Referenz, mindestens 30 FPS bei 1.000 Gebäuden, p95-Tick unter 10 ms und null verlorene Ticks. Bei fehlendem Vergleich oder Abweichung bleibt B09 aktiv.

**Danach** · C00
