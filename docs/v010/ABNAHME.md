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
| Unabhängige Prüfung | Pakete A–G und H00/H01a hat ein zweiter Bearbeiter geprüft. H01b–H08: am 22.12.2026 von zwei frischen Instanzen eines anderen Modells (Claude Sonnet) geprüft, zunächst **nicht bestanden** (H01b, H01c, H03). Nach der Behebung am selben Tag nachgeprüft: H01b und H01c **bestanden**, H03 **bestanden mit Hinweis**, siehe unten |
| Persönliche Spielerabnahme | **offen** |

Die Pflichtfehler unten sind behoben (D-89) und nachgeprüft. Die Freigabe hängt noch an der Spielerabnahme. Lokale Testpakete sind nach
bestandener Selbstprüfung zulässig.

## Unabhängige Prüfung H01b–H08 (22.12.2026, Stand 0.10.3, Commit 2a08c52)

Umgesetzt hat Paket H Claude Opus. Geprüft haben zwei Instanzen von Claude Sonnet ohne Kenntnis des Chats, ohne eigene
Browserläufe (dafür die Protokolle des Laufs mit 0.10.3). Die Pflichtfehler hat die umsetzende Instanz nachgestellt.

| Schritt | Urteil |
|---|---|
| H01b (512) | **nicht bestanden**: Startwerte 3 und 15 |
| H01c (1.024) | **nicht bestanden**: Startwert 1 |
| H01d (2.048) | bestanden mit Hinweis: bleibt gesperrt |
| H02 | bestanden mit Hinweis |
| H03 | **nicht bestanden**: Nachweis unvollständig, kein Fehler im Spiel gefunden |
| H04–H08 | bestanden mit Hinweis |

**Pflichtfehler**
1. **Kein Miner am Start-Eisen (E02).** Bei 512/3, 512/15 und 1.024/1 verlangt jede Zelle des nächsten Eisenfelds ein
   Betonfundament. Beton gibt es erst nach **Bauwesen**, also nach der ersten Lieferung aus Handarbeit. Danach lässt er
   sich von Hand mischen, eine Sackgasse ist es nach dem Code nicht. Beim nächsten Kupferfeld gilt dasselbe für 128/62, 512/15,
   1.024/1 und 1.024/14. `startProblem` prüft das nicht, und der Ablauftest E02 läuft auf keiner freigegebenen Größe.
2. **Fortschritt der ersten Fabrik (H03).** Die Tests verlangen nur mehr als 0 Platten. So viele liegen schon bei der
   Abreise im Lager. Eine Gegenprobe zeigt, dass die Fabrik weiterläuft (41 auf 191 Platten in 10 Minuten).
3. **Vergleich nah und fern (H03).** Der nahe Ertrag wird nur protokolliert. Brennstoff und Wege sind nicht verrechnet.

**Behebung (22.12.2026, D-89)**
1. `startProblem` verlangt je zwei betonfreie Eisen- und Kupferzellen am Start. 128/62, 512/3, 512/15, 1.024/1 und 1.024/14
   sind durch 128/99, 512/65, 512/135, 1.024/33 und 1.024/73 ersetzt. E02 samt Startabläufen läuft auf allen zwölf
   angebotenen Startwerten (`integration/world-start`), die Ablehnung prüft `unit/new-world`.
2. `integration/new-world-run` und `playthrough/new-world` vergleichen mit dem Bestand bei der Abreise
   (Simulation: 113 Platten und 184 Draht mehr).
3. Gleicher Stand, gleiche 15 Minuten, gleicher Ablauf mit Nachfüllen und Wegen: nah 240 Erz bei 0,8 km Weg und
   2,0 Gestein je Erz, fern 140 Erz bei 3,3 km Weg und 1,4 Gestein je Erz.

**Nachprüfung (22.12.2026, Claude Sonnet, ohne eigene Browserläufe)**
- Im ersten Durchgang fiel H03 noch einmal durch: Auch mit abgerissenen Minern kamen aus Bändern und Puffern 62 Platten
  und 125 Draht zusammen. Der Test verlangt jetzt zusätzlich neu gefördertes Eisen- und Kupfergestein. Ohne Eisen- oder
  ohne Kupferminer scheitert er.
- Die Startläufe (E02) nehmen für alle angebotenen Startwerte nur noch Erzzellen am Start. Auf 512/3 scheitern sie.
- Hinweis zu H03: Der Durchlauf in `playthrough/new-world` verlangt jetzt 80 statt 20 neue Platten. Mit dieser Schwelle
  lief er noch nicht erneut. Der Lauf davor kam auf 130 (51 auf 181).

**Hinweise**
- Der simulierte Durchlauf löst einige Aktionen aus 7 bis 36 m aus, für die ein Spieler hingehen muss. Seine Zeiten sind
  etwas zu kurz. Im Browser ist nur Kupfererz automatisch belegt, keine Kupferfertigung.
- 1.024/1: Das Kupferfeld bei 75/45 ist zu Fuß, aber nicht mit Fahrweg oder Band erreichbar.
- Die Rechnung zur zerklüfteten Aufdeckung in KARTEN ist zu niedrig: bis 1,6 statt 1,2 MiB (1.024) und 7,2 statt
  4,9 MiB (2.048). Die Reserve beträgt 1 MiB. Im Spiel ist das Muster extrem unwahrscheinlich.
- 0.9.14 überschreibt beim Speichern eine neue Welt im Hauptslot, ohne sie aufzubewahren. Vor einem Wechsel zurück
  den Stand exportieren.
- B07 mit Rückkehr im Browser nutzt das Testgelände, nicht den fertigen Generator. Kein Test löst eine Ablehnung durch
  `startProblem` aus. Der Desktop-Test trennt das Netz nicht.
- Review-Aufnahmen und Bildvergleich sind nur für 0.10.0 belegt, für 0.10.3 liefen sie nicht.
- KARTEN nennt für 128 zwei Messsätze. Klein mit Startwert 7 hat zu wenig Kohle für den ganzen Technologiebaum, das Menü
  sagt es nicht.
