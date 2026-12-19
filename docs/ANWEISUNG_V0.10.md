# Arbeitsanweisung für Iron Frontier V0.10 – Living World

Stand 19.12.2026 · Folgeauftrag nach [V0.9.14](ANWEISUNG_V0.9.14.md) · Ergänzung zum [Umsetzungsplan](UMSETZUNGSPLAN.md#v010--living-world)

## Was sich durch das Review ändert

Der Funktionsumfang von Living World bleibt bestehen. Die Ergebnisse von V0.9.14 werden zur Grundlage für die erste größere Welt. Prüfe deshalb zuerst die Speichergrenzen, die Darstellung entfernter Betriebe und die korrekte regionale Versorgung. Der [frühere Raumfahrtentwurf](../IRON_FRONTIER_MASTER_HANDOVER/versions/V0.10_SPACEFLIGHT.md) bleibt für 1.x erhalten.

## Direktauftrag

Arbeite im Projekt `C:\Users\cbluemling\Python\IronFrontier`. Prüfe den tatsächlichen Abschlussstand von V0.9.14, [Entscheidungen](DECISIONS.md), [Entwicklungsstand](IMPLEMENTATION_STATUS.md) und [Leistungsprotokolle](PERFORMANCE.md). Bewahre bestehende Nutzeränderungen, Spielstände, Fixtures, Goldtests und frühere Releases. Verwende den adaptiven Projektworkflow. Kläre offene Architekturfragen zu Weltdaten, Speicherformat und Migration vor der Implementierung. Setze zuerst A und B mit der folgenden Abnahme um. Arbeite bei Erfolg anschließend C bis H in dieser Reihenfolge ab. Keine ungefragten Commits oder Veröffentlichungen.

**Spielziel** ist die Wahl zwischen einem nahe gelegenen, ertragsärmeren Vorkommen und einer entfernten Lagerstätte, deren Erschließung eine neue Transportstrecke rechtfertigt. Der Spieler soll beide Betriebe besuchen, die Lieferungen beobachten und die Partie überall fortsetzen können.

## A – Weltbeschreibung und kompatible Spielstände

- Trenne Weltgröße, Startwert, Generatorversion und Regionseinteilung von den Spielregeln. Behalte das Vier-Meter-Raster bei. Prüfe insbesondere [terrain.ts](../src/core/terrain.ts), [regions.ts](../src/data/regions.ts), [world.ts](../src/simulation/world.ts), [schema.ts](../src/persistence/schema.ts), [logistics.ts](../src/ui/logistics.ts) und [overview.ts](../src/rendering/overview.ts).
- Bestehende Karten behalten 96 × 96 Felder, Startwert 9146, bisherige Vorkommen, Höhen, Bauflächen, Regionen, Wege und Regelprofile. Keine neuen Flüsse durch alte Fabriken und keine rückwirkende Erschöpfung alter Lagerstätten. Alte Welten anhand ihrer bisherigen Daten reproduzieren.
- Neue Welten erhalten eine eindeutig versionierte Beschreibung. Verwende die nächste freie Schemaversion bei Strukturänderungen. Prüfe Versionspaare vor dem Weltaufbau. Schütze Original und Sicherung vor jeder Migration. Weise unbekannte Versionen und fehlerhafte Koordinaten verständlich zurück.
- Leite Zellschlüssel, Regionsgrenzen, Bau- und Bewegungslimits, Kartenmaßstab, Wegpunkte, Zoom und Reichweiten aus der jeweiligen Welt ab. Prüfe Randzellen, Übergänge, Geschosse und Überschneidungen. Teste auch eine nicht quadratische Testkarte, um vertauschte Breite und Tiefe zu erkennen.
- Übernimm die gemeinsam geprüften Bau- und Speichergrenzen aus V0.9.14. Miss Speicherbedarf und Dateigröße bei gefüllten Lagern, Leitungen, Fahrzeugen und veränderten Vorkommen. Plane ausreichend Platz für spätere Zustandsänderungen. Erhöhe Grenzen nur mit Last-, Speicher- und Wiederherstellungstests. Bekannte Referenzwerte aus V0.9.13 sind 4.096 Gebäude und 5 MiB je Datei.
- Erzeuge für die erste Prüfung eine kontrollierte 512 × 512-Testwelt. Dafür genügen einfaches Gelände, sichere Startflächen und definierte Rohstoffe.

## B – Abschnitte laden, entfernte Industrie weiterbetreiben

Teile Gelände, Vegetation und sichtbare Anlagen räumlich auf. Miss den Aufwand der gewählten Abschnittsgröße. Leere Bereiche sollen wenig Speicher und Rechenzeit beanspruchen. Das Ausblenden eines Abschnitts darf keine Produktion entfernen oder neu starten. Halte Zeit, Reihenfolge und Bestände der Simulation unabhängig von der Kamera. Prüfe insbesondere [landscape.ts](../src/rendering/landscape.ts), [production.ts](../src/simulation/production.ts), [freight.ts](../src/simulation/freight.ts) und [grid-links.ts](../src/simulation/grid-links.ts).

### Erste technische Abnahme vor dem weiteren Weltenausbau

1. Erzeuge zwei identische Welten mit 512 × 512 Feldern. Errichte in weit voneinander entfernten Abschnitten zwei produzierende Fabriken. Verbinde sie durch eine tatsächliche Frachtstrecke und eine Überlandleitung zwischen den Regionen. Plane laufenden Verbrauch am Ziel und genügend Betriebsmittel ein.
2. Betreibe die Referenz ohne Ausblendung. Entferne im Vergleichslauf nur die grafischen Ressourcen der entfernten Fabrik aus der aktiven Szene. Belege über sichtbare Abschnitte oder Renderdaten, dass sie wirklich ausgeladen ist. Fahre oder wechsle mehrfach über Abschnittsgrenzen.
3. Simuliere mindestens 30 Spielminuten, aktuell 18.000 Ticks. Speichere und lade im Vergleichslauf auch bei unterwegs befindlicher Fracht. Wechsle zurück zur entfernten Fabrik und kontrolliere ihre Darstellung.
4. Vergleiche bei gleichen Ticks Rohstoffstände, laufende Aufträge samt Restzeit, Produktionsmengen, Puffer, Fracht, Reservierungen, Fahrzeuge, Stromflüsse, Brennstoff und Speicherladung. Schließe reine Kamera- und Darstellungsdaten vom Vergleich aus. Fordere nachweisbare Produktion und mindestens eine erfolgreiche Entladung, damit zwei untätige Welten die Prüfung nicht bestehen.
5. Wiederhole die Netz- und Siedlungstests aus V0.9.14 über Abschnittsgrenzen. Prüfe das Abschalten und Wiederverbinden der Leitung, einen blockierten Ausgang sowie die Rückkehr nach erneutem Laden.
6. Miss Ladezeiten, RAM, Grafikressourcen, Tickzeiten und Dateigröße. Prüfe bei wiederholtem Ortswechsel, dass ausgemusterte Darstellungsressourcen freigegeben werden. Vergleiche Tag und Nacht mit V0.9.14.

**Bestanden** ist die Abnahme bei übereinstimmenden Simulationszuständen, erfolgreichem Speichern und Laden, funktionierender Rückkehr und nachvollziehbaren Messwerten. Bei Abweichungen zuerst die Ursache beheben. Die bisherige Welt bleibt während der Entwicklung spielbar.

## C bis H – Funktionsumfang und Abnahme

| Paket | Umsetzen | Nachweis |
|---|---|---|
| C · Gelände | Reproduzierbare Höhen, Täler, Berge, Steigungen, Baugrund und Fundamente. Übergänge für spätere Tunnel und Brücken berücksichtigen. | Gleiche Generatorversion und gleicher Startwert liefern unabhängig von der Ladereihenfolge identisches Gelände ohne Lücken an Abschnittsgrenzen. |
| D · Gewässer | Flüsse mit Flusstälern, Seen, Ufer, Baugrenzen und erreichbare Wasserentnahme. | Wasserzugang und Querungsmöglichkeiten prüfen. Die Startregion darf nicht durch unpassierbares Gelände isoliert werden. |
| E · Biome | Grasland, Wald, Gebirge, Wüste und Küste mit erkennbaren Standortvorteilen und Übergängen. | Mehrere Startwerte erlauben eine vollständige frühe Eisen- und Kupferlinie. |
| F · Lagerstätten | Vorrat, Konzentration, Tiefe, Fördergrenze und Erschließungsaufwand. Definiere die Ausbeute und die Folgen einer Erschöpfung. | Handabbau und Maschinen buchen dieselbe Lagerstätte korrekt ab. Keine negativen Vorräte, doppelte Förderung oder Auffüllung nach Ausblenden und Laden. |
| G · Erkundung | Kartenaufdeckung, Probennahme, Scanner und Wegpunkte. Erkundungsfahrzeuge an vorhandene Fahrzeugtechnik anbinden. | Ein entferntes Vorkommen lässt sich finden, markieren, erreichen und nach Neustart wiederfinden. Drohnen und Satelliten bleiben spätere Erweiterungen. |
| H · Integration | Spielbare Startregion, entfernte Rohstoffversorgung, Bedienung, Balance, Leistung und Kompatibilität zusammen prüfen. | Eine neue Partie führt von Handabbau über automatische Fertigung bis zur regelmäßigen Lieferung aus einer zweiten Region. |

## Kartenstufen und Freigabe

| Karte | Raster | Kantenlänge | Verwendung |
|---|---:|---:|---|
| Bestand | 96 × 96 | 384 m | Kompatibilitätsprüfung |
| Tutorial | 128 × 128 | 512 m | Einstieg und Orientierung |
| Klein | 512 × 512 | 2.048 m | Erste technische Abnahme |
| Standard | 1.024 × 1.024 | 4.096 m | Nach erfolgreichem Abschnittstest und Lastprüfung |
| Groß | 2.048 × 2.048 | 8.192 m | Nach eigenem Nachweis für Leistung, Speicher und Ladezeit |

Prüfe für jede angebotene Größe mehrere dokumentierte Startwerte, darunter einen schwierigen Randfall. Vergleiche leere, dünn besiedelte und dicht bebaute Welten. Erhalte die bestehenden Leistungsziele und prüfe zusätzlich 5.000 beziehungsweise 10.000 Gebäude erst bei nachgewiesener Speicherbarkeit dieser Größen. Dokumentiere mögliche Grenzen ehrlich.

Verwende die [Prüfreihe aus V0.9.14](ANWEISUNG_V0.9.14.md#g--unabhängige-prüfung-und-lokale-freigabe) mit passenden Versionsnamen. Ergänze Tests für Weltgenerierung, Abschnittswechsel und fortgesetzte Produktion. Berichte je Paket Änderungen, Prüfergebnisse, unabhängige Abnahme, offene Risiken und reproduzierbare Spielbeispiele. Kennzeichne nicht geprüfte Kartengrößen und persönliche Spielerabnahmen als offen.
