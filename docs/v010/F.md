# F · Lagerstätten und Förderung

## F00 Förderregeln festlegen

Prüfe `src/simulation/world.ts`, `src/simulation/production.ts` und `src/simulation/planner.ts`. Dokumentiere in `docs/DECISIONS.md` Einheiten und Rechenbeispiele für Vorrat, Konzentration, Tiefe, Fördergrenze, Aufwand, Rundung und Restmenge. Entscheide, wann Material reserviert, abgebucht oder freigegeben wird. Unterscheide Erz, weitere abbaubare Rohstoffe und Wasser.

**Prüfung** · Rechne eine nahe arme und eine entfernte reiche Lagerstätte einschließlich Transport vor. Zeige den letzten unvollständigen Fördervorgang, konkurrierende Abnehmer und die Behandlung alter unbegrenzter Vorkommen.

**Danach** · F01

## F01 Stabile Vorkommen generieren

Ergänze unter `src/core` den Generator und die Abfrage aus A04. Ordne jeder Lagerstätte eine dauerhafte Identität zu. Mehrere Felder derselben Lagerstätte teilen sich den Vorrat. Grunddaten bleiben aus der Weltbeschreibung rekonstruierbar.

**Prüfung** · Neuer Unit-Test mit zwei Feldern über eine Abschnittsgrenze und zwei voneinander getrennten Lagerstätten. Prüfe IDs, Ausgangsmenge und erwarteten Standortvorteil nach erneutem Generieren.

**Danach** · F02

## F02 Gemeinsame Abbuchung implementieren

Implementiere unter `src/simulation` eine einzige weltbezogene Bestandsverwaltung gemäß F00. Prüfe verfügbare Menge und Speicherbudget vor Änderungen. Behandle gleichzeitige Anfragen in stabiler Reihenfolge. Definiere die Rückgabe bei Abbruch.

**Prüfung** · Teste den letzten Vorrat mit zwei Konkurrenten, doppelte Bestätigung, Abbruch, Fördergrenze und ausgeschöpftes Speicherbudget. Kein negativer Bestand und kein Ertrag aus einer abgelehnten Aktion.

**Danach** · F03

## F03 Änderungen und laufende Reservierungen sichern

Erweitere `src/persistence/schema.ts` und den Codec aus A14 gemäß A13. Speichere nur Abweichungen und notwendige laufende Zustände. Prüfe IDs, Duplikate, Mengen, Besitzer und Versionen gegen die rekonstruierte Welt.

**Prüfung** · Prüfe `save-limits.test.ts` und `save-fixtures.test.ts`. Lade teilabgebaute, erschöpfte und reservierte Bestände. Verwirf unmögliche Werte ohne Verlust der Sicherung. Miss die zusätzliche Dateigröße bei vielen Änderungen.

**Danach** · F04

## F04 Handabbau anbinden

Verbinde `gather` in `src/simulation/world.ts` und `src/simulation/objectives.ts` mit F02. Prüfe die Rückmeldung in `src/app/game.ts` für den letzten erfolgreichen Abbau und den leeren Standort.

**Prüfung** · Prüfe volle Tasche, zu große Entfernung, letzten Fund und erneuten Versuch. Nur erfolgreiche Entnahme erhöht das Inventar und löst Fortschritt aus. Laden füllt nichts auf.

**Danach** · F05

## F05 Maschinelle Förderung anbinden

Binde `miner` und `fuel_miner` in `src/simulation/production.ts` an F02. Prüfe Auftragsbeginn, Fortschritt, Abschluss, Abriss, Brennstoff und blockierte Ausgabe. Verwende für Hand und Maschine denselben Vorrat.

**Prüfung** · Neuer Integrationstest mit Handabbau und zwei Maschinen auf demselben Vorkommen. Vergleiche simulierte Mengen mit F00, auch bei Strommangel, vollem Ausgang, Teilladung, Abriss und Neustart mitten im Auftrag.

**Danach** · F06

## F06 Ertrag und Erschöpfung erklären

Passe `src/simulation/planner.ts`, `src/simulation/inspector.ts` und die zugehörige Anzeige in `src/app/game.ts` an. Zeige die tatsächlich erreichbare Förderrate, begrenzende Faktoren, Restbestand und Abhilfe nach Erschöpfung. Berücksichtige später den Kenntnisstand aus G.

**Prüfung** · Prüfe `planner.test.ts` und `inspector.test.ts` gegen gemessene Produktion. Wiederhole E02, B07 und `npm.cmd run balance -- --check`. Belege die Entscheidung zwischen naher und entfernter Förderung.

**Danach** · G00
