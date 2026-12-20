# Übergabe für den nächsten lokalen Chat

Aktiv = A06

- Status = erledigt (lokale Prüfung grün; Freigabe durch Nutzer steht aus)
- Teil = gesamter Schritt
- Letzter belegter Schritt = A06 (19.12.2026, geändert `src/data/regions.ts`, `src/simulation/objectives.ts`, `src/simulation/blueprints.ts`, `tests/unit/regions.test.ts`; neu `tests/integration/blueprint-region-border.test.ts`)
- Offene Fehler = keine erfasst
- Unabhängige Prüfung = offen
- Persönliche Spielerabnahme = offen

## Dauerhafte Verträge

- Ausgangspunkt laut Projektdokumentation ist V0.9.14, Entscheidung D-81. Lokale Prüfung steht aus.
- Hier nur vereinbarte Typen, Einheiten, Invarianten, Versionspaare und Pfade zu Tests ergänzen. Technische Entscheidungen mit längerer Begründung in [DECISIONS.md](../DECISIONS.md) verlinken.

## Letzte Übergabe

A06 erledigt am 19.12.2026 (`src/data/regions.ts` memoisiert `regionsFor(spec = LEGACY_WORLD)` über einen `WeakMap`-Cache; `src/simulation/objectives.ts` und `src/simulation/blueprints.ts` leiten Regionsgrenzen aus `this.spec` ab; `src/core/world-spec.ts` um `LAYOUT_IDS` ergänzt; neu: `tests/integration/blueprint-region-border.test.ts`, 3 Tests; `tests/unit/regions.test.ts` um 6 A06-Fälle erweitert).

Vertrag in `src/data/regions.ts` (A06):

- `regionsFor(spec = LEGACY_WORLD)` liefert das Regionslayout **aus der Weltbeschreibung**: Grenzen werden aus `spec.width`/`spec.depth` abgeleitet statt aus absoluten Konstanten; Ergebnis ist pro `spec` memoisiert (`WeakMap`, identische Instanz bei gleichem spec).
- Regionsprüfung in `objectives.ts`/`blueprints.ts` nutzt `this.spec` (via `regionsFor`), nicht mehr globale `WIDTH`/`DEPTH`-Ableitungen; Legacy-Verhalten bleibt bit-identisch (Standard bleibt `LEGACY_WORLD`, 96×96).
- Bauzugang/Ankunftsprüfung folgt dem Build-Radius-Vertrag aus `src/data/catalog.ts` (`build: 12`): `checkGroup` in `src/simulation/world.ts` (L572–574) verlangt `Math.hypot((anchor.x+0.5)*4 - px, (anchor.z+0.5)*4 - pz) <= limits.build`; Test-Fixtures müssen den Spieler innerhalb dieses Radius **und** außerhalb der gebauten Zelle positionieren (Belegungsregel `'player'`, `world.ts` L478).
- `footprint()` behandelt den Anker als **Mindest-Ecke** (`{x: p.x+dx, z: p.z+dz}`); nur Katalog-Typen mit explizitem `size` (steelworks, assembler = 2) können von einem niedrigen Anker aus über Grenzen ragen. Die `4` in `building('Schmelzer', {…}, 4)` ist **MW, nicht Größe** — der Schmelzer ist 1×1.

Bekannte Eigenart (vorbestehend, nicht A06): `tests/integration/chemistry.test.ts` und `tests/integration/trains.test.ts` timeouts unter Volllast-Parallelbetrieb (jeweils `Test timed out in 5000ms`, Default-`testTimeout`, keine vitest.config). isoliert laufen beide grün; der reine HEAD-Baseline-Lauf (A06 ge stash't) ist mit 11 Timeout-Fehlern in 5 Dateien **schlechter** als der Arbeitsbaum mit A06 (2 Fehlerte timeout). Ursache ist Maschinenlast unter 129 parallelen Dateien, kein Regressionsfonds.

Befehle und Ergebnisse:

- `npm.cmd run typecheck` → grün (Exit 0).
- `npm.cmd run lint` → grün (Exit 0).
- Zielbatch regions/region-border-Test-Files (16 Dateien) → grün: 106 bestanden, 2 übersprungen (regions.test.ts 6 neue A06-Fälle; blueprint-region-border.test.ts 3/3 neu).
- Komplette Suite `npx vitest run` → 912 bestanden, 21 übersprungen, 2 fehlgeschlagen (beide vorbestehende 5s-Timeouts, s. oben;Baseline HEAD: 11 fehlgeschlagen).

Nächstes Lesen: Der Abschnitt A07 in `docs/v010/A.md` (Verkehrswege und Blockbelegung umstellen; `src/simulation/roads.ts`, `src/simulation/freight.ts`).

---

A05 erledigt am 19.12.2026 (`src/simulation/world.ts`, `src/simulation/production.ts`, `src/simulation/objectives.ts` umgestellt; neu: `tests/integration/world-flat-keys.test.ts`; geändert: `tests/integration/storeys.test.ts`).

Vertrag in der Simulation (A05):

- Alle flachen Zellschlüssel werden aus `this.spec` abgeleitet (`flatIndex(this.spec, storey, x, z)`), nicht mehr aus globalen `WIDTH`/`DEPTH`. `src/simulation/world.ts`, `src/simulation/production.ts` und `src/simulation/objectives.ts` sind frei von den Imports `WIDTH`/`DEPTH`.
- Schlüssel-Schema: `cells`/`at` = `(storey * depth + z) * width + x`; `floors` und `spills` sind Schlüssel von Geschoss 0; `spans` führt den Schlüssel von Geschoss 1. `spills`-Räumung in `world.ts` und `production.ts` nutzen denselben Storey-0-Schlüssel — Rückbau und Verschüttung teilen exakt eine Ableitung.
- Platzierung (`world.ts` L404–406) und Entfernen (L720–722) leiten denselben Tripel-Schlüssel (`floor`, `cell`, `upper`) ab; Überlappung prüft denselben Satz.
- Regionsgrenze in `objectives.ts` nutzt `this.spec.depth` (`c.z < this.spec.depth`) statt `DEPTH`.

Bekanne Eigenart: Mehrzellige Platzierung hat vier orthogonale Tore, die nacheinander greifen — Regions-Sperre, Zielgleichheit (`Aim` ist eine einzelne Zelle, kein Ursprung mit Radius), Bezahlbarkeit, Tech-Freischaltung. Der Überhang-Test in `world-flat-keys.test.ts` braucht daher `refining` als freigeschaltete Technik, sonst kommt `'locked'` statt `'overhang'`.

Befehle und Ergebnisse:

- `npm.cmd run typecheck` → grün (Exit 0).
- `npm.cmd run lint` → grün (Exit 0).
- Zielbatch `world-spec` + `terrain-access` (unit) + `world-instances` + `storeys` + `multi-cell` + `world-flat-keys` → grün: 53 bestanden (world-spec 17/17, terrain-access 7/7, world-instances 5/5, storeys 6/6, world-flat-keys 4/4 neu, multi-cell 14/14 inkl. Byt-Identität und Save/Load-Roundtrip).
- Komplette Suite `npm.cmd test -- --maxWorkers=2` → grün: 128 Dateien, 905 bestanden, 21 übersprungen, 0 fehlgeschlagen.

Restbreite feste `WIDTH`/`DEPTH`-Nutzer (Backlog, bewusst nicht in A05): `src/app/game.ts` (L986, 2608, 2922, 2941), `src/persistence/schema.ts` (L100, 1044, 1051, 1054 + Clamps), `src/rendering/deck-rails.ts` (L15–21). `src/data/regions.ts` nutzt absolute Extents — nicht-legacy Welten bekommen aktuell ein inkohärentes Regionslayout; das ist Aufgabe A06.

Nächstes Lesen: Der Abschnitt A06 in `docs/v010/A.md` (Regionen und Bauzugang bestimmen).

---

A04 erledigt am 19.12.2026 (neu: `src/core/test-terrain.ts`, `src/core/terrain-access.ts`, `tests/unit/terrain-access.test.ts`; geändert: `src/core/world-spec.ts` — `TEST_GENERATOR_IDS`/`GENERATOR_IDS` ergänzt; `src/core/terrain.ts` unverändert, Legacy-Pfad bit-identisch).

Vertrag in `src/core/test-terrain.ts` (Generator `testflat`, rein aus `WorldSpec`/Seed abgeleitet, kein Import aus `terrain.ts`):

- Bebaubarer Rand `MARGIN = 8` Zellen um die gesamte Karte (auch in den Ecken); alles innerhalb des Randes ist bebaubar.
- Spawn = Kartenmitte `(floor(width/2), floor(depth/2))` in Zelle 0, ground dort 0.
- Exact-Query-Layout: 2×2-Erzfeld Eisen oben links (ab Zelle 8,8), 2×2-Erzfeld Kupfer unten rechts (ab width-10, depth-10), 2×2-Wasser unten links (ab 8, depth-10); Abfragen außerhalb 0..width-1 / 0..depth-1 liefern `null`, ohne Wurf.
- Layout-Annahme dokumentiert: `width, depth ≥ 24`, damit die drei 2×2-Felder nicht überlappen; `createWorldSpec` prüft das nicht (bewusst, A04 bleibt datengetrieben).

Dispatch in `src/core/terrain-access.ts` (weltbezogener Terrain-Dispatch, einzige Stelle, die `spec.generator` auflöst):

- `buildable(spec, x, z)` / `ore(spec, x, z, version?)` / `fluid(spec, x, z, version?)` / `ground(spec, x, z)`.
- `generator: 'terrain'` delegiert 1:1 an `terrain.ts`; das optionale `version`-Argument wird im Legacy-Zweig an das D-03-Tor durchgereicht (Deposits mit `since > version` existieren nicht).
- `generator: 'testflat'` delegiert an `test-terrain.ts` (kein Versionsargument — Testgeneratoren sind versionslos by design).
- Unbekannte Generator-ID wirft `Error('Unbekannter Weltgenerator: …')`, statt still zu delegieren.
- Abhängigkeit einweilig: beide neuen Module → `world-spec`; `terrain.ts` kennt world-spec nicht (kein Zyklus).

Befehle und Ergebnisse:

- `npm.cmd run typecheck` → grün (Exit 0).
- `npm.cmd run lint` → grün (Exit 0).
- `npm.cmd run test -- tests/unit/terrain-access.test.ts tests/unit/terrain.test.ts tests/unit/terrain-east.test.ts tests/unit/world-spec.test.ts tests/integration/world-instances.test.ts --maxWorkers=2` → grün: 45 bestanden (terrain-access 7/7 neu; Regression terrain 7/7, terrain-east 9/9, world-spec 17/17, world-instances 5/5).
- Komplette Suite `npm.cmd run test -- --maxWorkers=2` → grün: 127 Dateien, 901 bestanden, 21 übersprungen, 0 fehlgeschlagen.

Nächstes Lesen: Der Abschnitt A05 in `docs/v010/A.md`.

---

A03 erledigt am 19.12.2026 (`src/simulation/world.ts`: Konstruktor um optionales drittes Argument `spec: WorldSpec = LEGACY_WORLD` ergänzt; neu angelegt: `tests/integration/world-instances.test.ts`; keine weitere Bestandsdatei geändert).

Vertrag in `src/simulation/world.ts`:

- `World`-Konstruktor: `(readonly foundations = false, profile: RulesProfile = 'legacy', readonly spec: WorldSpec = LEGACY_WORLD)`. `spec` ist öffentliches readonly-Feld und wird per Vererbung von `Factory` und `SessionWorld` geerbt (beide deklarieren keinen eigenen Konstruktor).
- Bestandsverhalten unverändert: Standard bleibt `LEGACY_WORLD` (96×96, Seed 9146); alle vorhandenen Aufrufe mit 0–2 Argumenten bleiben gültig; die Legacy-Profil-Prüfung wirft weiterhin „Klassik erfordert das Regelprofil legacy“.
- A03 ist nur diequippen: `WIDTH`/`DEPTH` in `src/simulation/world.ts` sind noch nicht umgestellt (A05). Geometrie, `cells`-Schlüssel und `floors`-Stride bleiben bis dahin bei 96×96, unabhängig vom `spec`.
- Neue Integrationstests (`tests/integration/world-instances.test.ts`, 5): Standardkonstrukte 0/1/2 Argumente zeigen auf `LEGACY_WORLD`; zwei gleichzeitige Instanzen halten Dimensionen/Seed getrennt (96×96/9146 vs. 128×96/4242); Legacy-Profil-Zwang bleibt; `Factory`/`SessionWorld` reichen das spec durch; Instanzzustand bleibt isoliert.

Befehle und Ergebnisse:

- `npm.cmd run typecheck` → grün (Exit 0).
- `npm.cmd run lint` → grün (Exit 0).
- `npm.cmd run test -- --maxWorkers=2` → grün: 126 Dateien, 894 bestanden, 21 übersprungen, 0 fehlgeschlagen (inkl. world-instances 5/5, industrial-profile 8/8, storeys 6/6, world-spec 17/17).

Nächstes Lesen: Der Abschnitt A04 in `docs/v010/A.md` (Testgelände bereitstellen).

---

A02 erledigt am 19.12.2026 (`src/core/world-spec.ts` um Koordinaten-Funktionen erweitert, `tests/unit/world-spec.test.ts` um 7 Tests ergänzt; keine weitere Bestandsdatei geändert).

Vertrag in `src/core/world-spec.ts` (A02, bestehendes Verhalten bleibt: Abfragen außerhalb der Karte liefern null, es wird nicht geworfen):

- `inBounds(spec, x, z)`: true nur für ganzzahlige `x` in 0..width-1 und `z` in 0..depth-1.
- `flatIndex(spec, storey, x, z)`: flacher Schlüssel `(storey * depth + z) * width + x` — identisch zur de-facto-Nutzung in `SessionWorld.at` / `src/simulation/world.ts`; er ersetzt dort nichts. `null` bei außerhalb der Karte, negativem/gebrochenem/NaN-Geschoss. `x = width` zeigt bewusst NICHT in die nächste Zeile.
- `cellOf(spec, index)`: Zerlegung zurück in `{ storey, x, z }`; `null` bei negativen/nicht ganzzahligen Indizes. Geschossschlüssel und Flachschlüssel sind über diese Gegenpaare eindeutig getrennt.
- `cellToMeters(cell)` = `cell * CELL_METERS` (null bei nicht ganzzahliger Zelle); `metersToCell(m)` = `floor(m / CELL_METERS)` (null bei nicht endlichen Metern).
- 128×96 belegte Grenzen: `(127,95)` Geschoss 0 → 12287; `(0,0)` Geschoss 1 → 12288.

Befehle und Ergebnisse:

- `npm.cmd run typecheck` → grün (Exit 0).
- `npm.cmd run lint` → grün (Exit 0).
- `npm.cmd test -- tests/unit/world-spec.test.ts --maxWorkers=2` → grün: 17 bestanden (10 aus A01 + 7 neue A02-Tests: vier Ecken, 128×96-Grenzen 12287/12288, kein Zeilenwechsel bei x = width, Ablehnung von negativ/gebrochen/NaN/±Infinity, zwei zeitgleich genutzte Größen 96×96 und 128×96, Zelle↔Meter-Roundtrip, Frozen-Check).
- Regressionsschutz `npm.cmd test -- tests/unit/terrain.test.ts tests/integration/save-fixtures.test.ts --maxWorkers=2` → grün: 39 bestanden, 1 übersprungen.

Nächstes Lesen: Der Abschnitt A03 in `docs/v010/A.md` (Weltbeschreibung als optionales Feld der SessionWorld mit Bestandsstandard; `src/simulation/world.ts`).

---

A01 erledigt am 19.12.2026 (neu angelegt: `src/core/world-spec.ts`, `tests/unit/world-spec.test.ts`; keine Bestandsdatei geändert).

Vertrag in `src/core/world-spec.ts`:

- `WorldSpec` = `{ width, depth, seed, generator, generatorVersion, layout, cellMeters }`, alle Felder `readonly`, Ergebnis von `createWorldSpec()` ist `Object.freeze`-gestumpft (Schreibversuche werfen TypeError).
- Grenzen: `width`/`depth` Ganzzahl 1..`MAX_SIDE` (512), `seed` Ganzzahl 0..`SEED_MAX` (0xFFFFFFFF, passend zu `Math.imul` in terrain.ts), `generatorVersion` Ganzzahl ≥ 0, `generator`/`layout` nur IDs aus `GENERATOR_IDS` bzw. `LAYOUT_IDS` (aktuell je eine ID: `terrain` / `legacy`). `cellMeters` ist nicht Parametersfeld, sondern contract-seitig `CELL_METERS = CELL = 4`.
- Regelprofil bleibt Separatum: `RulesProfile` steht unverändert in `src/data/industrial.ts` und taucht nicht in `WorldSpec` auf (Test „trennt Regelprofil und Weltbeschreibung“).
- `LEGACY_WORLD` importiert `SEED, WIDTH, DEPTH, CELL, TERRAIN_VERSION` one-way aus `src/core/terrain.ts` (kein Zyklus: terrain.ts kennt world-spec nicht).

Befehle und Ergebnisse:

- `npm.cmd run typecheck` → grün.
- `npm.cmd run lint` → grün.
- `npm.cmd test -- tests/unit/world-spec.test.ts --maxWorkers=2` → grün: 10 bestanden (Annahmen 96×96/9146, 128×96, 512×512; Ablehnung von 0, negativ, gebrochen, NaN/±Infinity, >512, unbekannte Generatoren/Layouts, ungültiger Seed/Version; Unveränderlichkeit; Profil-Trennung).
- Regressionsschutz `npm.cmd test -- tests/unit/terrain.test.ts tests/integration/save-fixtures.test.ts --maxWorkers=2` → grün: 39 bestanden, 1 übersprungen.

Nächstes Lesen: Der Abschnitt A02 in `docs/v010/A.md` (Zellen-/Meter-/Index-Umrechnungen, flacher Schlüssel `(storey * depth + z) * width + x`, getrennt flach vs. Geschoss, Bestandsverhalten erhalten).

---

A00 erledigt am 19.12.2026 (nur gelesen, keine Produktionsdateien geändert; ausgenommen diese Datei).

Befehle und Ergebnisse:

- `npm.cmd run typecheck` → grün (tsc --noEmit ohne Fehler).
- `npm.cmd test -- tests/unit/terrain.test.ts tests/integration/save-fixtures.test.ts --maxWorkers=2` → grün: 39 bestanden, 1 übersprungen (terrain.test.ts 7 Tests; save-fixtures.test.ts 33 Tests, 1 übersprungen).

Fundstellen (Dimensionen, Zellschlüssel, Konstruktor, Versionsprüfung):

- `src/core/terrain.ts`: `SEED = 9146`, `WIDTH = DEPTH = 96`, `CELL = 4`, `station {29,31}`, `spawn {126,1.75,126}` (Meter), `TERRAIN_VERSION = 6`. Lagerstätten als Daten mit `since`-Tor (D-03); `ore()`/`fluidAt()` cachen pro Version. `buildable()` kodiert die Bauregionen hart; `vertexHeight()`/`pass()` nutzen Meterkoordinaten mit `WIDTH*4`/`DEPTH*4` und feste Achsen (x 256 m, z 256 m).
- `src/simulation/world.ts`: `SessionWorld`-Konstruktor `(foundations = false, profile = 'legacy')`. Zellschlüssel flach als `z * WIDTH + x` (u. a. `cells`, `obstacles`, `blocked`, `spillCells`); Mehrzege `storey?: number` (D-73, undefined == 0), `liftStoreys()`, `floors: Set<c.z * WIDTH + c.x>`.
- `src/persistence/schema.ts`: schreibt `schemaVersion: foundations ? 25 : 23`, `contentVersion` je Profil (industrial / legacyFoundations / `CONTENT_VERSION` aus catalog), `terrainVersion: TERRAIN_VERSION`. Migrationen als gestufte Funktionen (Stand 25); Import liest `schemaVersion`/`contentVersion`/`terrainVersion` und lehnt unbekannte Werte ab. Zellen werden mit `WIDTH`/`DEPTH` in x/z zerlegt (`key % WIDTH`, `Math.floor(key / WIDTH)`).
- `docs/v010/A.md` ist die Paketliste A00–A14+, `docs/ANWEISUNG_V0.10.md` der Gesamtplan, `docs/v010/START.md` die Arbeitsregeln. D-81 in `docs/DECISIONS.md` dokumentiert V0.9.14 (Grenzen: 4.096 Gebäude, 5 MiB).

Vorhandene Nutzeränderungen (unberührt gelassen, laut `git status --short`): `AGENTS.md` gelöscht; `Vorschau-V0913.cmd`, `Vorschau-V0914.cmd`, `docs/ANWEISUNG_V0.10.md`, `docs/benchmark-*.json` geändert; `design/` und `docs/v010/` unbeobachtet.

Nächstes Lesen: Der Abschnitt A01 in `docs/v010/A.md` (Weltbeschreibung als reiner Datentyp in `src/core/world-spec.ts` + `tests/unit/world-spec.test.ts`).


## Paketnachweise

Je abgeschlossenem Paket eine Zeile mit geprüften IDs, Verweis auf Ergebnisse und verbleibenden Risiken ergänzen. Keine langen Logs einfügen. Beim letzten erfolgreichen Schritt `Aktiv = ENDE` setzen.

- A01 (19.12.2026): typecheck, lint, world-spec.test.ts (10/10), terrain.test.ts + save-fixtures.test.ts (39 bestanden, 1 übersprungen) — Risiko: `MAX_SIDE = 512` und die ID-Registern sind neue Verträge, noch nicht nutzerabgenommen.
- A02 (19.12.2026): typecheck, lint, world-spec.test.ts (17/17), terrain.test.ts + save-fixtures.test.ts (39 bestanden, 1 übersprungen) — Risiko: Aufrufer in `src/simulation/world.ts` nutzen weiterhin direkt `z * WIDTH + x`; die Anbindung an die neuen Funktionen ist noch offen (A03 ff.).
- A03 (19.12.2026): typecheck, lint, world-instances.test.ts (5/5), industrial-profile/storeys/world-spec-Tests grün, komplette Vitest-Suite (126 Dateien, 894 bestanden, 21 übersprungen) — Risiko: Geometrie in `src/simulation/world.ts` nutzt weiterhin hart 96×96; `spec` wird noch nicht für Belegung/Rückbau ausgewertet (A05).
- A04 (19.12.2026): typecheck, lint, terrain-access.test.ts (7/7), terrain/terrain-east/world-spec/world-instances grün, komplette Vitest-Suite (127 Dateien, 901 bestanden, 21 übersprungen) — Risiko: `testflat` setzt width/depth ≥ 24 voraus (nicht erzwungen); `terrain-access` wird von der Simulation noch nicht consumerseitig genutzt (Anbindung folgt in A05 ff.).
- A05 (19.12.2026): typecheck, lint, Zielbatch 53/53 (world-flat-keys 4/4 neu; world-spec 17/17, terrain-access 7/7, world-instances 5/5, storeys 6/6, multi-cell 14/14), komplette Vitest-Suite (128 Dateien, 905 bestanden, 21 übersprungen) — Risiko: `src/data/regions.ts` bleibt absolut (A06); `src/app/game.ts`, `src/persistence/schema.ts`, `src/rendering/deck-rails.ts` nutzen weiterhin globale `WIDTH`/`DEPTH` (Backlog A09/Backlog).
- A06 (19.12.2026): typecheck, lint, Zielbatch 106 bestanden/2 übersprungen (regions.test.ts +6, blueprint-region-border.test.ts 3/3 neu), komplette Vitest-Suite (912 bestanden, 21 übersprungen, 2 vorbestehende Parallel-Timeouts in chemistry/trains; HEAD-Baseline ohne A06: 11 Timeout-Fehler) — Risiko: `regionsFor`-Memoisierung hält jede `WorldSpec`-Instanz lebend (WeakMap, aber kein Eviction); Build-Radius-Geometrie in Fixtures ist kommentarlos fragil (Doku steht jetzt hier).
