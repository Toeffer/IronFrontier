# E · Biome und Einstieg

## E00 Biome reproduzierbar verteilen

Ergänze unter `src/core` die Einteilung in Grasland, Wald, Gebirge, Wüste und Küste aus Höhe, Wasserlage und reproduzierbaren Standortwerten. Definiere pro Biom einen spielerischen Vorteil und passende Übergänge.

**Prüfung** · Teste alle fünf Biome über dokumentierte Seeds. Küsten liegen am Wasser. Prüfe zwei Abschnittsreihenfolgen und unterschiedliche Seeds. Kein Zwang, jedes Biom auf jeder kleinen Karte unterzubringen.

**Danach** · E01

## E01 Vegetation und Nutzung verbinden

Binde E00 an `src/rendering/nature.ts`, `src/rendering/coppice.ts` und `src/simulation/fieldwork.ts`. Leite nutzbare Standorte aus derselben Quelle ab. Sichere stabile IDs für veränderte Bestände und prüfe die Speicherung in einem eigenen Teilschritt.

**Prüfung** · Prüfe `biomass.spec.ts` und den Fall Ernten, Verlassen, Laden und Nachwachsen. Kontrolliere die erkennbaren Standortvorteile und Übergänge im Browser.

**Danach** · E02

## E02 Startversorgung garantieren

Prüfe Start und regionale Ankunft im Generator. Sichere erreichbare Bauflächen, Wasser und sämtliche für die frühe Eisen- und Kupferlinie benötigten Materialien gemäß `industrial-start.test.ts`. Begrenze Wiederholungen und verwende bei Bedarf eine deterministische Korrektur.

**Prüfung** · Neuer Integrationstest mit mehreren festen Seeds je Testgröße, darunter ein schwieriger Küsten- oder Gebirgsstart. Belege beide Linien mit regulären Aktionen. Wiederhole nach F mit endlichen Vorräten.

**Danach** · F00
