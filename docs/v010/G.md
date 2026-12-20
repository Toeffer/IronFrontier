# G · Erkundung

## G00 Sicht und Wissen trennen

Erstelle unter `src/simulation` einen kompakten Erkundungszustand je Welt. Trenne unentdeckt, entdeckt und beprobt. Bestimme aufgedeckte Flächen über die Spielerposition. Die Position der Übersichtskamera darf nichts aufdecken.

**Prüfung** · Neuer Unit-Test für Start, Überlappung, Rand und Rückkehr. Kamerafahrt und Laden eines Renderabschnitts verraten keine zusätzlichen Rohstoffe.

**Danach** · G01

## G01 Kartenaufdeckung darstellen

Nutze G00 in `src/rendering/overview.ts` und `src/rendering/groundmap.ts`. Prüfe pro Teilschritt weitere Informationsquellen wie Kartenebenen, Hinweise und Inspektor auf ungewollte Offenlegung. Erhalte die alte Übersicht auf Bestandskarten.

**Prüfung** · Prüfe `overview.spec.ts` und `map-layers.spec.ts`. Ein unbekanntes Vorkommen bleibt beim Zoomen und Umschalten der Ebenen verborgen.

**Danach** · G02

## G02 Probennahme und Scanner unterscheiden

Binde den vorhandenen `src/simulation/scanner.ts` an die Weltabfrage und eine lokale Probenaktion in `src/app/game.ts` an. Definiere Reichweite und Informationsgehalt. Gib genaue Qualitäts- und Tiefenwerte erst gemäß G00 frei.

**Prüfung** · Erweitere `scanner.test.ts` um Reichweitengrenze, Richtung, gleiche Entfernung und erschöpftes Ziel. Teste eine erfolgreiche und eine abgelehnte Probe ohne Rohstoffabbuchung.

**Danach** · G03

## G03 Wegpunkt setzen und wiederfinden

Verbinde Auswahl und Navigation in `src/rendering/overview.ts`, `src/rendering/waypoint-beam.ts` und `src/app/game.ts`. Prüfe Zielkoordinaten, Entfernung in Metern und Löschen.

**Prüfung** · Ergänze einen Browsertest für Finden, Markieren, Anreisen und Entfernen an einem entfernten Standort. Kontrolliere die Orientierung auf einer rechteckigen Karte.

**Danach** · G04

## G04 Erkundung speichern

Erweitere den Codec und `src/persistence/schema.ts` nach A13 um kompakte Aufdeckung, Proben und Wegpunkte. Prüfe Felder, Größen, Versionen und das gemeinsame Speicherbudget vor jeder Erweiterung.

**Prüfung** · Neuer Rundlauftest für unbekanntes, entdecktes und beprobtes Gebiet mit Wegpunkt. Prüfe maximal erkundete Welt, fehlerhafte IDs und alte Spielstände. Keine Aufdeckung durch Neustart.

**Danach** · G05

## G05 Erkundungsfahrzeug einbinden

Prüfe `src/data/vehicles.ts` und `src/simulation/freight.ts`. Verwende passende vorhandene Fahrzeug- und Bewegungslogik für eine steuerbare Erkundungsfahrt oder einen Erkundungsauftrag. Dokumentiere die gewählte Bedienung. Trenne Fahrzeugzustand, Speicherung und UI bei Bedarf in Teilschritte. Keine Drohnen oder Satelliten.

**Prüfung** · Prüfe Fahrt, Hindernis, Sichtgewinn, Speichern unterwegs, Neustart und Rückkehr. Bestehende Fracht und Reservierungen bleiben unverändert. Prüfe `freight.test.ts` und `trucks.spec.ts`.

**Danach** · G06

## G06 Erkundung als Spieler durchlaufen

Erstelle einen durchgängigen Browserfall unter `tests/e2e`. Finde ein fernes Vorkommen mit Scanner und Fahrzeug, nimm eine Probe, markiere es, speichere und reise nach Neustart wieder dorthin.

**Prüfung** · Belege identische Position, Probenergebnis, tatsächlichen Restvorrat und weiterhin unbekannte Gebiete. Wiederhole die Speichergrenzentests mit Beständen aus F und Erkundungsdaten aus G zusammen.

**Danach** · H00
