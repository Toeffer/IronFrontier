# A · Weltbeschreibung und Spielstände

## A00 Ausgangslage belegen

Nur lesen und `STAND.md` aktualisieren. Prüfe `git status --short`, `git log -1 --oneline`, `package.json`, den V0.9.14-Abschnitt in `docs/IMPLEMENTATION_STATUS.md` und D-81 in `docs/DECISIONS.md`. Suche in `src/core/terrain.ts`, `src/simulation/world.ts` und `src/persistence/schema.ts` nach Dimensionen, Zellschlüsseln, Konstruktor und Versionsprüfung. Halte die Fundstellen und vorhandene Nutzeränderungen knapp fest.

**Prüfung** · Führe `npm.cmd run typecheck` und `npm.cmd test -- tests/unit/terrain.test.ts tests/integration/save-fixtures.test.ts --maxWorkers=2` aus. Beide müssen grün sein. Bei abweichendem Stand zuerst klären, welche Annahme betroffen ist. Kein Versionswechsel.

**Danach** · A01

## A01 Weltbeschreibung als reinen Datentyp einführen

Neu in `src/core/world-spec.ts` und `tests/unit/world-spec.test.ts`. Entwirf eine unveränderliche `WorldSpec` mit Breite und Tiefe in Feldern, Seed, Generatorversion und Kennung des Regionslayouts. Zellgröße 4 m. Trenne Regelprofil und Weltbeschreibung. Definiere die Bestandswelt mit den Werten aus `src/core/terrain.ts` ohne Importzyklus. Validierung vor jeder Speicherbelegung. Noch keine Aufrufer ändern.

**Prüfung** · Teste 96 × 96 mit Seed 9146, 128 × 96 und 512 × 512. Verwirf 0, negative, gebrochene, nicht endliche oder übergroße Maße und unbekannte Layouts oder Generatoren. Halte Namen und gültige Bereiche in den Verträgen fest.

**Danach** · A02

## A02 Koordinaten eindeutig abbilden

Ergänze in `src/core/world-spec.ts` geprüfte Umrechnungen für Zelle, Meter und Index. Für gültige Zellen gilt `(storey * depth + z) * width + x`. Trenne den flachen Schlüssel vom Geschossschlüssel. Behalte das bestehende Verhalten für Abfragen außerhalb der Karte.

**Prüfung** · Erweitere `world-spec.test.ts`. Prüfe Hin- und Rückweg an vier Ecken, Zeilenwechsel, beide Geschosse und zwei zeitgleich verwendete Größen. Auf 128 × 96 hat (127,95) unten Index 12287 und (0,0) oben 12288. x = 128 darf nicht in die nächste Zeile zeigen.

**Danach** · A03

## A03 Weltinstanzen isolieren

Ergänze in `src/simulation/world.ts` die optionale Weltbeschreibung mit Bestandsstandard. Prüfe die Vererbung über `src/simulation/production.ts` und `src/simulation/objectives.ts`. Erhalte bestehende Konstruktoraufrufe und Profilwahl. Noch keine neue Welt im Menü.

**Prüfung** · Neuer Integrationstest mit zwei gleichzeitigen `SessionWorld`-Instanzen. Dimensionen und Seed bleiben getrennt. Bestehende `industrial-profile.test.ts` und `storeys.test.ts` bleiben grün.

**Danach** · A04

## A04 Testgelände bereitstellen

Ergänze neben `src/core/terrain.ts` einen weltbezogenen Geländezugriff. Delegiere im Bestand an die bisherigen Funktionen einschließlich älterer Terrainversionen. Für den Testgenerator genügen ebene bebaubare Flächen, Start und definierte Erz- und Wasserstellen in zwei entfernten Gebieten. Trenne Testgenerator und spätere freigegebene Generatoren eindeutig.

**Prüfung** · Teste das Bestandsverhalten mit `terrain.test.ts` und `terrain-east.test.ts`. Frage dieselben Punkte der Testwelt in umgekehrter Reihenfolge ab. Prüfe einen gültigen Standort jenseits von Feld 95 und einen ungültigen jenseits des Kartenrands.

**Danach** · A05

## A05 Belegung und Rückbau auf Weltmaße umstellen

Ändere `src/simulation/world.ts`. Verwende A02 und A04 konsistent bei Platzierung, Nachschlagen und Entfernen, einschließlich mehrzelliger Anlagen, Decks, Treppen, provisorischer Böden und verschütteter Güter. Kein pauschales Ersetzen numerischer Konstanten.

**Prüfung** · Ergänze `storeys.test.ts` und prüfe `multi-cell.test.ts`. Baue rechts unten auf einer rechteckigen Testkarte, verhindere Überlappung und räume wieder ab. Ein überstehender Bau darf nichts verändern.

**Danach** · A06

## A06 Regionen und Bauzugang bestimmen

Ergänze in `src/data/regions.ts` das Layout der Testwelt mit gültigen Ankunftsfeldern. Verwende es in `src/simulation/objectives.ts` und `src/simulation/blueprints.ts`. Bestandsgrenzen, Schlüssel und Freischaltungen bleiben gleich.

**Prüfung** · Prüfe `regions.test.ts` und `blueprint-storeys.test.ts`. Teste beide Seiten jeder Grenze, Ecken, Freischaltung und einen Bauplan über eine gesperrte Grenze.

**Danach** · A07

## A07 Verkehrswege und Blockbelegung umstellen

Bearbeite `src/simulation/roads.ts` und `src/simulation/freight.ts`. Benutze die Weltmaße auch für inverse Indizes, Nachbarzellen, Schienenblöcke und Reservierungen.

**Prüfung** · Erweitere `roads.test.ts` um eine Route jenseits x = 95 und zwei unverbundene Zeilenenden. Prüfe `freight.test.ts` und `trains.test.ts` mit Signalhalt und erneuter Fahrt.

**Danach** · A08

## A08 Produktion und Leitungen anbinden

Prüfe `src/simulation/production.ts`, `src/simulation/fluids.ts` und `src/simulation/grid-links.ts` auf globale Gelände-, Regions- oder Zellzugriffe und stelle die betroffenen Pfade um. Erhalte physische Reichweiten und Verlustregeln.

**Prüfung** · Prüfe `fluids.test.ts`, `grid-links.test.ts` und `industrial-energy.test.ts`. Ergänze einen realen Fluss über die frühere Kartengrenze. Eine zu lange Verbindung bleibt ungültig.

**Danach** · A09

## A09 Regionale Bilanz und Fortschritt prüfen

Suche in `src/simulation` nach `regionOf`, `regions` und festen Ankunftsfeldern. Stelle je Durchgang einen zusammengehörigen Pfad um, zuerst Siedlung und Statistik, danach Ziele und Spielhilfen. Erfasse offene Treffer als Teile von A09.

**Prüfung** · Prüfe `regional-statistics.test.ts`, `two-settlements.test.ts`, `planetary-goal.test.ts` und `guide.test.ts`. Eine Lieferung auf der Testkarte wird nur der korrekten Zielregion zugerechnet.

**Danach** · A10

## A10 Bewegung und Ankunft absichern

Stelle `src/player/controller.ts` und die zugehörigen Start-, Reise- und Interaktionspfade in `src/app/game.ts` auf die Weltbeschreibung um. Trenne Meter von Feldern. Prüfe feste Spawnpunkte und Bodenkontakt.

**Prüfung** · Erweitere `controller.test.ts`. Teste Bewegung an allen Rändern, Rückkehr aus einer entfernten Region und unveränderte Interaktionsreichweite. Ein ungültiges Reiseziel darf keine Position überschreiben.

**Danach** · A11

## A11 Karten und Leitungspläne skalieren

Passe `src/ui/logistics.ts` und `src/ui/grid-links.ts` an Breite und Tiefe an. Prüfe SVG-Ansicht, Marker und Trefferflächen. Verwende gemeinsame Umrechnung für Darstellung und Klick.

**Prüfung** · Prüfe `grid-link-text.test.ts` und ergänze Eckpunkt- und Mittelpunktprüfungen für 128 × 96. Ziele dürfen weder gespiegelt noch abgeschnitten sein.

**Danach** · A12

## A12 Übersicht und Wegpunkte skalieren

Prüfe `src/rendering/overview.ts`, `src/rendering/region-view.ts` und `src/rendering/waypoint-beam.ts`. Verwende Weltgrenzen für Zoom und Zielpositionen. Kontrolliere über `rg` weitere Treffer für `WIDTH|DEPTH|384` in `src`. Ordne Resttreffer einem begründeten Bestandspfad oder einem konkreten Teilschritt zu.

**Prüfung** · Prüfe `region-view.test.ts` und `overview.spec.ts`. Ergänze einen Test für Zoom und Zielpunkt am langen Rand. Offene Treffer in der räumlichen Darstellung in B übernehmen.

**Danach** · A13

## A13 Spielstandvertrag vor der Änderung festlegen

Lies gezielt Ein- und Ausgabe in `src/persistence/schema.ts` sowie `src/persistence/repository.ts`. Dokumentiere in `docs/DECISIONS.md` die Matrix für Schema, Inhalt, Gelände, Profil und Generator. Prüfe Bestand 23/22, 24/23, 25/23 und 25/24 samt älteren Lesepfaden. Wähle die nächste freie Schemafassung für neue Welten. Trenne Testdateien von nutzbaren Speicherplätzen. Plane versionierte Ergänzungen für F und G.

**Prüfung** · Für jedes Paar sind Lesen, Schreiben, Ablehnen oder Migration samt Ziel eindeutig. Beschreibe, wie bei ungültigen Daten Original und Sicherung erhalten bleiben. Bei ungeklärtem Datenverlust-Risiko hier stoppen.

**Danach** · A14

## A14 Weltbeschreibung kodieren und prüfen

Implementiere einen isolierten Codec unter `src/persistence` gemäß A13. Prüfe Dimensionen, Layout, Seed, zulässige Versionskombination und Profil vor Aufbau einer Welt. Kein Ableiten der Weltgröße aus vorhandenen Gebäuden.

**Prüfung** · Neuer Unit-Test für verlustfreien Rundlauf, fehlende Felder, unbekannte Versionen, absichtlich riesige Maße und widersprüchliche Paare. Ein beschädigter neuer Kopf darf nicht als Altformat durchgehen.

**Danach** · A15

## A15 Speichern und Laden verbinden

Binde A14 in `src/persistence/schema.ts` ein. Baue zuerst die richtige Welt auf und validiere dann Gebäude, Geschosse, Spielerposition, Wege, Regionen und Leitungen gegen sie. Nutze das konkrete Weltobjekt bei jeder Wiederherstellung. Trenne bei Bedarf nach Objektgruppe in Teilschritte.

**Prüfung** · Prüfe `schema.test.ts`, `schema-regions.test.ts` und `save-fixtures.test.ts`. Lade 512 × 512 mit Position und Anlage außerhalb des alten Rasters. Verwirf ungültige Randpositionen und Kollisionen. Alte Dateien behalten Geometrie, Profil und Fortschritt.

**Danach** · A16

## A16 Speicherbudget und Sicherung prüfen

Prüfe `src/data/catalog.ts`, `src/simulation/world.ts` und `src/persistence/repository.ts`. Erhalte die Grenzen von 4.096 Gebäuden, 4.096 lokalen Leitungen und 4.096 gespeicherten Netzeinträgen sowie das gemeinsame Baubudget mit Reserve für dynamische Daten. Miss UTF-8-Bytes der gesamten Datei gegen 5 MiB. Plane Platz für neue Änderungen vor der Aktion ein.

**Prüfung** · Erweitere `save-limits.test.ts` um gefüllte Lager, Leitungen, Fracht, Grenzfall und Überschreitung. Simuliere fehlgeschlagene Übernahme und beschädigten Import in Testablagen. Original und gültige Sicherung bleiben lesbar.

**Danach** · A17

## A17 Paket A abnehmen

Nur prüfen. Lies Abschnitt A im Gesamtplan und vergleiche ihn mit den Änderungen. Starte die Prüfungen für Bestandswelt, Rechteck und 512 × 512 erneut. Dokumentiere verwendete Testgenerator-ID, Aufruf der Testwelt, Schema und Messwerte.

**Prüfung** · Typecheck, Lint, `npm.cmd test -- --maxWorkers=2` und nach Build `save.spec.ts` sowie `save-limits.spec.ts`. Keine unerklärten Ausfälle oder neuen Überspringungen. B darf mit einer geprüften Testwelt beginnen.

**Danach** · B00
