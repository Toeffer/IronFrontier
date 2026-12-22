# V0.10 Living World · Anforderungen und Belege (H06)

Zuordnung je Schritt zu den tragenden Dateien und Tests. Pfade relativ zum Projektordner, Tests ohne `tests/`.
Messwerte stehen in [PERFORMANCE](../PERFORMANCE.md) und [KARTEN](KARTEN.md), Entscheidungen in [DECISIONS](../DECISIONS.md) D-82 bis D-85.

| Schritt | Umsetzung | Beleg |
|---|---|---|
| A00–A02 Weltbeschreibung, Koordinaten | `src/core/world-spec.ts`, `terrain-access.ts` | `unit/world-spec`, `unit/terrain-access`, `integration/world-flat-keys` |
| A03–A05 Instanzen, Testgelände, Belegung | `src/core/test-terrain.ts`, `src/simulation/world.ts` | `integration/world-instances`, `unit/world-build` |
| A06–A09 Regionen, Verkehr, Produktion, Bilanz | `src/data/regions.ts`, `roads.ts`, `production.ts`, `regional.ts` | `unit/regions`, `unit/roads`, `integration/regional-statistics` |
| A10–A12 Bewegung, Karten, Übersicht | `src/player/controller.ts`, `src/ui/logistics.ts`, `src/rendering/overview.ts` | `unit/controller`, `integration/map-layers`, `e2e/overview`, `e2e/waypoint` |
| A13–A17 Spielstandvertrag, Codec, Budget | `src/persistence/world-codec.ts`, `schema.ts` | `unit/world-codec`, `unit/schema`, `integration/save-limits` |
| B00–B01, B07 Referenzwelt, Dauerlauf | `tests/integration/twin.ts` | `integration/twin`, `twin-continue`, `twin-world` (Generator `world`) |
| B02–B06 Abschnitte | `src/rendering/sections.ts`, `src/rendering/ground-sections.ts` | `unit/sections`, `unit/ground-sections`, `integration/factory-sections`, `e2e/sections` |
| B08 Ausfälle über Grenzen | `production.ts`, `freight.ts` | `integration/twin-outage` |
| B09 Technische Abnahme | – | PERFORMANCE, Abschnitt B09 |
| C00–C03 Generator, Höhen, Baugrund | `src/core/world-terrain.ts` | `unit/world-terrain`, `integration/terrain-render`, `e2e/terrain` |
| D00–D02 Gewässer, Ufer, Querung | `world-terrain.ts`, `src/rendering/landscape.ts` | `unit/world-water`, `e2e/water` |
| E00–E02 Biome, Vegetation, Startversorgung | `world-biome.ts`, `world-deposits.ts`, `nature.ts` | `unit/world-biome`, `unit/world-biome-bind`, `integration/world-start`, `e2e/biome` |
| F00–F06 Lagerstätten, Förderung | `world-deposits.ts`, `src/simulation/deposits.ts` | `unit/deposit-book`, `integration/deposits`, `integration/world-mining` |
| G00–G04 Wissen, Karte, Scanner, Speichern | `exploration.ts`, `scanner.ts`, `logistics.ts` | `unit/exploration`, `unit/exploration-map`, `unit/scanner`, `integration/exploration-save` |
| G05–G06 Erkundungsfahrt, Durchlauf | `exploration-trip.ts` | `integration/exploration-trip`, `e2e/exploration` |
| H00 Einstieg und Hilfe | `guide.ts`, `field-guide.ts`, `phase-guide.ts` | `unit/guide`, `unit/phase-guide`, `e2e/guide` |
| H01 Kartengrößen | `src/data/maps.ts` | `integration/kartenstufe`, `e2e/kartenstufe`, `e2e/new-world`, KARTEN |
| H02 Neue Partie | `src/ui/new-world.ts`, `src/core/world-check.ts`, `game.ts` | `unit/new-world`, `e2e/new-world` |
| H03 Durchgängiger Ablauf | `tests/fixtures/new-world-run.ts` | `integration/new-world-run`, `playthrough/new-world` |
| H04 Kompatibilität | `schema.ts`, `fluidFits` in `world.ts` | `integration/save-fixtures`, `save-limits`, `twin-world`, `e2e/save`, `e2e/offline`; Rückkehr zu 0.9.14 siehe unten |

## Rückkehr zur V0.9.14

Die 30 Bestandsstände aus `tests/fixtures/saves` (Schema 1 bis 25) wurden mit 0.10 geladen und neu geschrieben. Der
Quellcode von 0.9.14 (Commit `f68c7fc`) lädt alle 30 und schreibt sie byteweise gleich zurück. Auch die unveränderten
Originale lädt er. Einen Stand mit Weltkopf (ab Schema 26, also jede „Neue Welt“) lehnt er mit „Ungültiger Spielstand ·
Schemaversion 26“ ab. Wer zurück will, braucht für neue Welten also 0.10. Der Vergleich war ein einmaliger lokaler
Lauf am 22.12.2026 und ist kein Teil der Testsuite.

## Drei getrennte Prüfungen

| Prüfung | Stand |
|---|---|
| Selbstprüfung (Claude, 22.12.2026) | Ergebnisse je Befehl in [IMPLEMENTATION_STATUS](../IMPLEMENTATION_STATUS.md) |
| Unabhängige Prüfung | Pakete A–G und H00/H01a hat ein zweiter Bearbeiter geprüft. **H01b–H08 sind offen**: umgesetzt und geprüft von derselben Instanz |
| Persönliche Spielerabnahme | **offen** |

Die Freigabe von 0.10.0 bleibt offen, bis die unabhängige Prüfung von H01b–H08 vorliegt. Lokale Testpakete sind nach
bestandener Selbstprüfung zulässig.
