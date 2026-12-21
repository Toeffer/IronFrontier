# Übergabe für den nächsten lokalen Chat

Aktiv = G00

- Status = Paket F abgenommen am 21.12.2026; als Nächstes Paket G, Abschnitt G00
- Teil = gesamter Schritt
- Letzter belegter Schritt = F06 (21.12.2026; neu `src/simulation/deposits.ts`, `tests/unit/deposit-book.test.ts`, `tests/integration/world-mining.test.ts`; geändert `src/core/world-deposits.ts`, `src/core/terrain-access.ts`, `src/simulation/world.ts`, `src/simulation/production.ts`, `src/simulation/planner.ts`, `src/simulation/inspector.ts`, `src/persistence/schema.ts`, `src/persistence/world-codec.ts`, `src/app/game.ts`, `tests/integration/industrial-profile.test.ts`, `docs/DECISIONS.md` D-83). Förderregeln und Verträge: Abschnitt „Dauerhafte Verträge“ unten.
- Offene Fehler = keine erfasst; Restrisiko: endliche Lagerstätten gibt es nur für Generator 'world' (Bestand/Testgitter bleiben unbegrenzt, alle Bestandszahlen gleich); Lagerstätten sind im Browser nicht markiert (Bodenkarte/Aufdeckung folgen mit G01); laufende Förderaufträge halten ihre Reservierung im Auftrag (`job.deposit`, nur 'world'), Bestand/Testgitter schreiben weiterhin kein `deposit` (B07-Referenzstand unverändert); Schema 27 nimmt der Bestandscodec an, schreibt es aber nur für Welten mit Weltkopf; Spielstände des Generators 'world' von vor Paket E laden nicht mehr (Schnittliste, unverändert seit E); Kenntnisstand aus G (Erkundung) ist noch nicht vorgeschaltet
- Unabhängige Prüfung = B00–B09 und Paketprüfung B durch Claude am 21.12.2026; Paket C (C00–C03) durch Claude am 21.12.2026; Paket D (D00–D02) durch Claude am 21.12.2026; Paket E (E00–E02) durch Claude am 21.12.2026 (vitest 143/990, Build, E2E 114/114); Paket F (F00–F06) durch Claude am 21.12.2026 (vitest 145/997, Balance-Prüfung, Build, E2E 114/114)
- Persönliche Spielerabnahme = offen

## Dauerhafte Verträge

- Ausgangspunkt laut Projektdokumentation ist V0.9.14, Entscheidung D-81. Lokale Prüfung steht aus.
- Hier nur vereinbarte Typen, Einheiten, Invarianten, Versionspaare und Pfade zu Tests ergänzen. Technische Entscheidungen mit längerer Begründung in [DECISIONS.md](../DECISIONS.md) verlinken.
- V0.10 C00: Generatorkennung `'world'`, Generatorversion `WORLD_GENERATOR_VERSION = 1` (getrennt von `'terrain'` mit `TERRAIN_VERSION` und `'testflat'`). Teilwerte: `sample(seed, purpose, x, z, channel)` in `src/core/world-terrain.ts` — reine Funktion, kein Zustand, Reihenfolge egal; Höhen in Metern (`HEIGHT_UNIT = 'm'`).
- V0.10 C01: Gitterknoten `heightVertex(spec, ix, iz)` auf globalen Vielfachen des Zellmaßes (4 m); `heightAt(spec, x, z)` bilinear mit derselben Dreiecksteilung wie das Boden-Mesh (`u + v ≤ 1`). Start- und Ankunftsflächen (Startzelle und Ankunftszellen der Regionen) sind reserviert: bis `RESERVED_FLAT = 8 m` genau eben, bis `RESERVED_BLEND = 20 m` weich eingebettet.
- V0.10 C02: Grenzwerte am 4-m-Raster: `SLOPE_LIMIT = 1,2 m` Höhenunterschied über die ganze Grundfläche (30 % → sonst `'ground'`, Vorschau und Ausführung gleich); `FOUNDATION_RISE = 0,3 m` je Zelle (7,5 % → ein Beton je betroffener Zelle über `buildCost(kind, at)`); `SPAN_GRADE = 0,5` und `TUNNEL_RISE = 4 m` als Hinweise aus `edgeProfile(spec, x, z, dx, dz)`. Bestand (`'terrain'`) und Testwelt (`'testflat'`) sind eben: Nachweis `footprintRise = 0` auf allen 3.000+ bebaubaren Zellen, Kosten unverändert (Raffinerie 29 Beton im Foundations-Profil).
- V0.10 C03: Bauhöhe = Bodenhöhe des Grundflächenmittelpunkts (`ground(spec, …)`) für Anlagen, Vorschau, Ring, Bereich, Fahrzeuge, Förderstege und Lachen; Bodenkollision des Spielers nutzt dieselbe `ground`-Funktion; Bestandsdekoration blockiert nur in der Welt mit Generator `'terrain'`.
- V0.10 D00: Gewässer des Generators `'world'`: Fluss von West nach Ost, Mittellinie `riverCenter(spec, x)` (0,36 · Tiefe ± 6 %), Spiegel `riverLevel(spec, x)` linear fallend von `RIVER_SOURCE = 2,0 m` auf `RIVER_MOUTH = 0,2 m` (nie bergauf); Becken `basinLevel(spec, x, z)`: Flusstal bis `RIVER_HALF + SHORE_WIDTH = 25 m` von der Mittellinie (Spiegel an x), See bis `LAKE_RADIUS + LAKE_RIM = 52 m` um `lakeCentre` (0,72 · Breite / 0,66 · Tiefe, fester `lakeLevel`); Wasserzelle = Boden der Zellmitte unter dem Spiegel ihres Beckens, außer in reservierten Flächen (Paketprüfung D, vorher fester 7-m-Streifen mit trockenem Graben daneben); an Ecken trockener Uferzellen höchstens 0,7 m Wasser; Bett `RIVER_DEPTH = 1,4 m` bzw. `LAKE_DEPTH = 1,2 m` unter dem Spiegel, Uferböschung `SHORE_WIDTH = 18 m` / `LAKE_RIM = 16 m` (≈ 13 % → Uferzellen bleiben mit Fundament bebaubar), Talbreite `VALLEY_WIDTH = 26 m`, Uferkante `BANK_RISE = 0,8 m`; Furt bei 0,62 · Breite, `FORD_HALF = 8 m`, Wassertiefe `FORD_DEPTH = 0,25 m` (hebt nur das Flussbett auf die Schwelle; Furtzellen nur im Flusstal, nie im See). Jede Abfrage kostet feste Rechenschritte (kein Kartendurchlauf).
- V0.10 D01: Wasserzellen nur für Pumpen: `fluid(spec, x, z)` liefert für `'world'` `'water'` auf Fluss-/Seezellen (die bestehende Fluidregel in `world.ts` lässt dort nur `water_pump` zu, alles andere `'ore'`); alte Karten behalten ihre Wasser- und Ölstellen (`terrain`/`testflat` unverändert). Uferzellen sind Land und bebaubar; `terrain-access` bietet `waterCell`, `fordCell`, `waterSurface`.
- V0.10 D02: Wasser sperrt den Fußweg (`Controller.blocked` für Generator `'world'`, außer Furtzellen `fordCell`); Bestandswasser bleibt wie bisher begehbar. Wasserflächen/Uferkanten zeichnet `ShoreView` in `src/rendering/landscape.ts` abschnittsweise wie den Boden (lückenloses Viereck je Zelle mit Wasser darunter: Wasserzelle oder Uferzelle mit einer Ecke unter dem Spiegel; Ecken auf dem Beckenspiegel `basinSurface`, das Gelände verdeckt den Rest; `metadata { water: true }`; Bestand/Testgitter: leer).
- V0.10 E00: Biome des Generators `'world'` (`src/core/world-biome.ts`): `BIOMES = ['grassland','forest','mountains','desert','coast']`, `BIOME_INFO` mit Name und spielerischem Vorteil (Grasland/Wald: Niederwald, Gebirge: Eisen/Kupfer, Wüste: Kalkstein/Kohle, Küste: Wasserzugang). `biomeAtCell`: Küste im Gewässerbecken (`basinLevel`), Gebirge über `MOUNTAIN_HEIGHT = 3,6 m`, sonst Wald (`valueNoise` 128 m > `FOREST_LEVEL = 0,06`), Wüste (`valueNoise` 176 m > `DESERT_LEVEL = 0,24`), sonst Grasland; eigene Hashebenen `BIOME_PURPOSE { forest: 7, desert: 8, shade: 9, tree: 10 }`. `biomeGround` (RGB je Biom), `biomeEdge` (Biomgrenze). Standortregeln für Niederwald: `STAND_STEP = 12`, `STAND_CHANCE` (Wald 0,6, Grasland 0,22, Küste 0,15, sonst 0), Start-Hain `HOME_STANDS = 8` aus `HOME_STAND_OFFSETS`, stabile ID `standCellKey(x, z) = z · 4096 + x`.
- V0.10 E01: Niederwald-Standorte einer Welt: `standsOf(spec)` (Bestand/`testflat`: feste Liste `stands`, `'world'`: Start-Hain + Rasterzellen nach Biom, aufsteigend nach (z, x)); `standAt(x, z, spec)`; `work.cuts` steht in derselben Reihenfolge (Schema prüft die Länge gegen `standsOf(w.spec).length`); `fieldWork(spec)` in `SessionWorld`. Darstellung: `biomeTrees(spec, rect)` in `nature.ts` (Dichte und Nadelanteil je Biom, Wasser und reservierte Flächen frei), `NatureView` in `landscape.ts` (dünn instanzierte Stämme/Kronen je aktivem Abschnitt, `metadata { nature: true, section }`), Biomen-Bodenfarben als Scheitelpunktfarben in `ground-sections.ts` (auch im Konzeptstil), `dataset.natureTrees` im Browser. Paketprüfung E: `biomeTrees` lässt Erzfelder und Niederwald-Standorte frei (`WorldTree` trägt die Zelle `cx`/`cz`); `NatureView.update(spec, camera, reach, occupied)` blendet Bäume bebauter Zellen aus (Maßstab 0, neu gesetzt bei geänderter `world.revision`); im Konzeptstil zeichnet `GroundSections.worldMaterial` das neue Gelände ohne die Bodenkarte des Bestands, die Farbe kommt aus `biomeGround` an den Scheitelpunkten.
- V0.10 E02: Erzlager des Generators `'world'` (`src/core/world-deposits.ts`): Startfelder (2×2) für `iron_ore`, `limestone`, `copper_ore`, `coal` in festen Ringen `START_RING_MIN = 4` bis `START_RING_MAX = 16` um die Startzelle, nur in der Heimatregion, außerhalb reservierter Flächen (`RESERVED_FLAT + 8 m`), des Start-Hains und fremder Felder, flach genug ≤ `SLOPE_LIMIT`; Biome-Felder auf Raster `FIELD_STEP = 30` (Gebirge Eisen/Kupfer, Wüste Kalkstein/Kohle, Chance `FIELD_CHANCE = 0,45`). `ore(spec, x, z)` für `'world'` → `worldOre`; Auftragsmerkmale in `objectives.ts` nutzen für `'world'` dasselbe Lager (`oreAt`), Bestand und Testgitter behalten die Bestandsregel (B07-Referenzstand unverändert).
- V0.10 F00: Förderregeln in [DECISIONS.md](../DECISIONS.md) D-83: Einheiten (Vorrat/Verbrauch/Fördergrenze/Rest in Stück Gestein, Ertrag/Bestand in Stück Ware; Flüssigkeiten bleiben unbegrenzt), Formeln für Vorrat, Konzentration, Tiefe, Fördergrenze, Aufwand, Rundung (Verbrauch `ceil(m·100/conc)`, Ertrag `floor(verfügbar·conc/100)`) und Restmenge; Reservieren → Buchen → Freigeben; Rechenbeispiele nahe arme (48 Stück, 2 Einheiten/Stück) gegen ferne reiche Lagerstätte (149 Stück, 1,4 Einheiten/Stück in Fünferchargen, ~300 m Weg), letzter unvollständiger Vorgang, konkurrierende Abnehmer, alte unbegrenzte Vorkommen.
- V0.10 F01: Lagerstätten des Generators `'world'` (`src/core/world-deposits.ts`): `depositsOf(spec)`, `depositAt(spec, x, z)`, `depositOf(spec, id)` (auch über `terrain-access`: `deposits`, `depositAt`, `depositOf`). Gleichartige Felder innerhalb `DEPOSIT_SPAN = 16` Zellen teilen sich eine Lagerstätte; ID = Zellschlüssel des Ankerfelds (kleinste Zelle nach (z, x), `z · 4096 + x`, dauerhaft). `stock = round(BASE_STOCK[item] · Felder · (1 + DEPTH_STOCK·(depth−1)) · Standortfaktor)` (Basis Eisen 2400, Kupfer 1800, Kalkstein 2800, Kohle 2800 — Paketprüfung F, vorher ein Zwanzigstel; `DEPTH_STOCK = 0,1`; Faktor 1,0/1,5/1,25 nach Biom, `conc` 50/80/70 %; `depth` 1..6); `limit = floor(stock · RECOVERY)` mit `RECOVERY = 0,8`. Ferne Lagerstätte je Ware (Paketprüfung F): fehlt einer Ware der frühen Linie eine eigene Lagerstätte außerhalb der Nordregion, setzt `world-deposits` ein Feld mit `far: true` (≥ `FAR_MIN = 20` Zellen von der Startzelle, > `DEPOSIT_SPAN` von Feldern derselben Ware, Wunschabstand `FAR_TARGET = 0,4` der längeren Seite, höchstens `FAR_TARGET_MAX = 80`); Standortvorteil nach `ITEM_BIOME` (Eisen/Kupfer Gebirge, Kalkstein/Kohle Wüste). Bestand/Testgitter: keine Lagerstätten (leer, `depositAt` null = unbegrenzt).
- V0.10 F02: `StockBook` in `src/simulation/deposits.ts`, erreichbar als `World.stock`: `reserve(x, z, item, want, owner, budget)`, `reserveDeposit(id, want, owner, budget)`, `commit(res)`, `release(res)`, `releaseOwner(owner)`, `settle(reservations)` (Buchung nach laufender Nummer), `probe`, `remaining/taken/yieldable`, `snapshot()/restore()`. `Reservation = { id, deposit, item, units, planned, owner, state }`; doppelte Bestätigung liefert `duplicate` (Ertrag 0), Abbruch nach Buchung `booked`, zweiter Abbruch `duplicate`; Speicherbudget in Stück Ertrag (0 → `space`, knapp → Teilladung); Einheiten ohne Lagerstätte: 1:1, unbegrenzt.
- V0.10 F03: Spielstand Schema 27 (`DEPOSIT_SCHEMA_VERSION = 27` in `world-codec.ts`): Schema 26 plus optionales `deposits: [[id, Rest], …]` nur für Lagerstätten mit verändertem Rest; ohne Abweichung bleibt Schema 26. Prüfung gegen die rekonstruierte Welt: bekannte ID, keine Doppelung, `stock − limit ≤ Rest ≤ stock`; `job.deposit` (laufende Reservierung, nur `miner`/`fuel_miner` auf endlichen Lagerstätten) mit `owner = building:<id>`, `units = ceil(planned·100/conc)`, wird nach dem Laden in ID-Reihenfolge neu vorgemerkt. `Höhe` des Spielers: Bestand weiter 0..50 m, neue Welten −10..50 m (Gelände bis −2,8 m).
- V0.10 F04: Handabbau (`World.gather`) reserviert 1 Stück mit Speicherbudget (Inventarplatz) und bucht sofort; neue Ergebnisse `empty` („Lagerstätte erschöpft“) und `quota` („Fördergrenze der Lagerstätte erreicht“); nur gebuchter Ertrag erhöht das Inventar und setzt Fortschritt (`objectives.gather` unverändert über `'ok'`); `game.ts` nennt beim Erfolg den Rest (`+1 … · Lager N übrig`) und im Zielhinweis „Lagerstätte erschöpft“/„Fördergrenze erreicht“.
- V0.10 F05: Miner und Kleinminer (`production.ts`): Auftragsbeginn reserviert `want` (Miner 1, Kleinminer 5; Teilladung bis zum förderbaren Rest/Platz im Ausgang) nur auf endlichen Lagerstätten (`depositAt`), Buchung beim Auftragsende (`job.deposit`), Ausgang = gebuchter Ertrag; `job` wird gelöscht und Reservierung freigegeben bei Abriss (`demolish`) und Rezeptwechsel (`setRecipe`); Status `Lagerstätte erschöpft`/`Fördergrenze erreicht`; Bestand/Testgitter setzen kein `deposit` (unverändert).
- V0.10 F06: `inspector.depositNote(w, b)` (Konzentration, Tiefe, Rest, förderbar, Fördergrenze am Miner), Hinweise für `Lagerstätte erschöpft` und `Fördergrenze erreicht` mit Abhilfe (auch in `groupWarnings`/`traceCause`), `planner.rawForecast(w, item, perMin)` (Zahl der Lagerstätten, Rest, förderbar, Reichweite in Minuten, begrenzender Faktor `open`/`quota`/`empty`/`unlimited`); `game.ts` zeigt die Vorhersage im Planer und die Lagerstätten-Zeile im Maschinen-Inspektor.

## Letzte Übergabe

F06 erledigt am 21.12.2026 (geändert `src/simulation/planner.ts`, `src/simulation/inspector.ts`, `src/app/game.ts`; Tests in `tests/integration/world-mining.test.ts`). `inspector.depositNote(w, b)` liefert für Miner und Kleinminer auf endlichen Lagerstätten Konzentration, Tiefe, Rest, förderbar und Fördergrenze (`null` für Bestand/Testgitter und andere Gebäude). Neue Hinweise mit Abhilfe: „Lagerstätte erschöpft“ → anderes Vorkommen derselben Ware oder neues Feld mit dem Handbohrer; „Fördergrenze erreicht“ → der Rest bleibt im Boden; sie laufen über `statusHint`, `groupWarnings` und `traceCause` mit. `planner.rawForecast(w, item, perMin)` fasst je Rohstoff zusammen: Zahl der Lagerstätten, Vorrat, Rest, förderbare Stück, Reichweite in Minuten bei der geplanten Rate und den begrenzenden Faktor (`open`, `quota`, `empty`, `unlimited` beim Bestand) samt Text mit Abhilfe. `game.ts` zeigt die Vorhersage in der Planer-Rohstoffliste (nur wenn endlich) und die Lagerstätten-Zeile im Maschinen-Inspektor. Tests (F06): Planer offen (48 Stück, 0,8 min bei 60/min), erschöpft (`empty`, „erschöpft“), an der Fördergrenze (`quota`, „Fördergrenze erreicht“ und „anderes Vorkommen“); Bestand `unlimited` und `depositNote` null; Miner-Status „Lagerstätte erschöpft“ bei Restmenge 1 Einheit und „Fördergrenze erreicht“ an der Grenze; Warnungsgruppe trägt den Hinweis; Lagerstätten-Zeile am Miner nennt Konzentration 50 %, Rest 24 von 120, Fördergrenze 96/96. `planner.test.ts`, `inspector.test.ts`, `world-start.test.ts` (E02), `twin-continue.test.ts` (B07) und `npm.cmd run balance -- --check` grün.

F05 erledigt am 21.12.2026 (geändert `src/simulation/production.ts`, `src/simulation/world.ts`, `src/persistence/schema.ts`; Tests in `tests/integration/world-mining.test.ts`). `produce`: Miner und Kleinminer reservieren am Auftragsbeginn ihren Ertrag (`want` 1 bzw. 5; Teilladung, wenn der förderbare Rest oder der Platz im Ausgang kleiner ist); scheitert die Reservierung, startet kein Auftrag und der Brennstoff bleibt unangetastet. Beim Auftragsende wird gebucht (`commit(job.deposit)`) und der gebuchte Ertrag in Ausgang, Produktion, Buchführung und Verlauf geschrieben. Nur endliche Lagerstätten (`depositAt`) setzen `job.deposit`; Bestand und Testgitter behalten ihren Auftrag ohne Reservierung (B07-Referenzstand grün). `demolish` und `setRecipe` geben offene Reservierungen frei. Status: `Lagerstätte erschöpft` bzw. `Fördergrenze erreicht`. Tests (F05): Reservierung beim Start mindert `yieldable` um 1, `taken` bleibt 0; Strommangel hält den Auftrag an, ohne zu buchen; danach bucht er 2 Einheiten für 1 Stück; voller Ausgang liefert nur den laufenden Auftrag; Abriss mitten im Auftrag gibt die Reservierung frei; Teilladung an der Fördergrenze (6 Einheiten = 3 Stück) → Kleinminer liefert 3 statt 5 und bucht 6; Neustart mitten im Auftrag liefert nach 200 Ticks dieselben Mengen und Restbestände; Gegenrechnung nach D-83: `taken = 2 · produzierte Stück`.

F04 erledigt am 21.12.2026 (geändert `src/simulation/world.ts`, `src/app/game.ts`; Tests in `tests/integration/world-mining.test.ts`). `World.gather` bucht über `World.stock` (F02): Inventarplatz als Speicherbudget, Reservierung von 1 Stück, sofortige Buchung, nur der gebuchte Ertrag erhöht das Inventar; neue Ergebnisse `empty` und `quota`. `objectives.gather` setzt den Fortschritt weiter nur bei `'ok'`; `game.ts` meldet beim Erfolg den Restbestand (`+1 Eisen · Lager 118 übrig`) und zeigt im Zielhinweis auf erschöpfte Lagerstätten „Lagerstätte erschöpft“ bzw. „Fördergrenze erreicht – Rest bleibt im Boden“. Tests (F04): zu weit → `range`; Erfolg kostet 2 Einheiten (50 %) und setzt `gathered`; volle Tasche → `space` ohne Buchung; bis zur Fördergrenze 47 weitere Stück, dann `quota` (zusammen 48 = `floor(96 · 0,5)`), Rest 24 Einheiten bleiben im Boden; erneuter Versuch und Laden (Schema 27) füllen nichts auf und setzen keinen Fortschritt.

F03 erledigt am 21.12.2026 (geändert `src/persistence/world-codec.ts`, `src/persistence/schema.ts`, `tests/integration/industrial-profile.test.ts`; Tests in `tests/integration/world-mining.test.ts`). `DEPOSIT_SCHEMA_VERSION = 27`: Schema 26 plus optionales `deposits` (Abweichungen `[ID, Rest]`), nur geschrieben, wenn eine Lagerstätte nicht mehr den vollen Vorrat hat (sonst Schema 26 ohne Objekt). Prüfung gegen die rekonstruierte Welt: bekannte ID, keine Doppelung, `stock − limit ≤ Rest ≤ stock`; Schema 27 verlangt wie 26 einen Weltkopf (ohne: „Weltbeschreibung“), das Objekt ist nur mit Schema 27 und nur bei Welten mit endlichen Lagerstätten erlaubt. `job.deposit` (laufende Reservierung) wird in `building()` geprüft (`units = ceil(planned·100/conc)`, `owner = building:<id>`, Lagerstätte zur Zelle) und nach dem Laden in ID-Reihenfolge neu vorgemerkt; scheitert das, wird der Stand abgelehnt. `Höhe` des Spielers: Bestand 0..50 m, neue Welten −10..50 m (Gelände bis −2,8 m; ein Start in einem Tal war sonst nicht speicherbar). Tests (F03): frisch → 26 ohne `deposits`; nach einem Abbau → 27 mit `[[id, 118]]`; Laden mit laufendem Auftrag stellt Rest, Reservierung (`planned` 1 und 5) und `yieldable` wieder her; erschöpft geladen bleibt der Rest; abgelehnt werden unbekannte ID, Doppelung, Rest über dem Vorrat, Rest unter der Fördergrenze, `deposits` in Schema 26 und mit Bestandskopf; Dateigröße 256er-Welt mit 10 geänderten Lagerstätten 1243 → 1385 Bytes (+142). `save-limits.test.ts` und `save-fixtures.test.ts` 49 bestanden / 2 übersprungen; `industrial-profile.test.ts` erwartet bei unbekannter Version jetzt 28 und prüft Schema 27 ohne Kopf als „Weltbeschreibung“.

F02 erledigt am 21.12.2026 (neu `src/simulation/deposits.ts`, `tests/unit/deposit-book.test.ts`; geändert `src/simulation/world.ts`). `StockBook` als `World.stock`: Reservieren prüft Vorrat, Fördergrenze und Speicherbudget und vergibt eine laufende Nummer, ohne abzubuchen; Buchen bucht Vorrat ab und liefert den Ertrag (doppelte Bestätigung `duplicate`, Ertrag 0); Freigeben gibt eine offene Reservierung frei (nach Buchung `booked`, zweimal `duplicate`); `releaseOwner` gibt alle offenen Reservierungen eines Besitzers frei; `settle` bucht gleichzeitige Anfragen in Reihenfolge der laufenden Nummer; `snapshot`/`restore` tauschen nur Abweichungen ([ID, Rest]) und lehnen Rest unter `stock − limit` ab. Ohne Lagerstätte (Bestand, Testgitter): 1:1 und unbegrenzt, nichts wird gespeichert. Tests (F02): Handabbau kostet 2 Einheiten für 1 Stück, doppelte Bestätigung bucht nichts, Abbruch liefert keinen Ertrag, Speicherbudget 0 → `space`, Budget 2 → Teilladung 2 Stück (4 Einheiten), zwei Konkurrenten auf 94 verfügbare Einheiten (48 + 46 Einheiten = 24 + 23 Stück, dritter `limit`), Fördergrenze erreicht → Rest 24 bleibt im Boden, Restmenge unter einem Stück → `empty` ohne negativen Bestand, Bestand unbegrenzt ohne Speicherung, Runde über `snapshot`/`restore` identisch.

F01 erledigt am 21.12.2026 (geändert `src/core/world-deposits.ts`, `src/core/terrain-access.ts`; Tests in `tests/unit/deposit-book.test.ts`). Lagerstätten über den E02-Feldern: gleichartige Felder innerhalb von 16 Zellen teilen sich eine Lagerstätte mit dauerhafter ID (Zellschlüssel des Ankerfelds); Vorrat = Basis je Ware · Felder · Tiefenzuschlag (10 % je Meter über 1) · Standortfaktor (Gebirge 1,5 / 80 %, Wüste 1,25 / 70 %, sonst 1,0 / 50 %); Fördergrenze 80 % des Vorrats; Tiefe 1..6 m deterministisch je Ankerfeld. Abfragen `deposits(spec)`, `depositAt(spec, x, z)`, `depositOf(spec, id)` über `terrain-access`; Bestand/Testgitter: leer bzw. null. Tests (F01): Kohlelagerstätte mit zwei Feldern über die Abschnittsgrenze x = 64 (Seed 13) teilt ID und Vorrat, alle vier Zellen jedes Felds zeigen darauf; vier getrennte Startlagerstätten (Seed 7) mit eigenen IDs; Formeln für Vorrat und Fördergrenze gehen für jede Lagerstätte auf; frische Weltbeschreibung liefert dieselben Lagerstätten (ID, Ware, Vorrat, Konzentration, Tiefe, Fördergrenze); anderer Seed andere IDs; Bestand ohne Lagerstätten.

F00 erledigt am 21.12.2026 (geändert `docs/DECISIONS.md`). D-83 „V0.10 F Förderregeln für Lagerstätten“: Einheiten (Stück Gestein für Vorrat/Verbrauch/Fördergrenze/Rest, Stück Ware für Ertrag/Bestand; Flüssigkeiten bleiben unbegrenzt), Daten und Formeln je Lagerstätte, Rundung (`ceil` Verbrauch, `floor` Ertrag) und Restmenge, Aufwand nach D-75, Reservieren/Buchen/Freigeben mit doppelter Bestätigung und stabiler Reihenfolge, Rechenbeispiele nahe arme (Seed 7: Vorrat 120, 50 %, Grenze 96 → 48 Stück, 2 Einheiten je Stück, Weg 0 m) gegen ferne reiche Lagerstätte im Gebirge (Tiefe 4: Vorrat 234, 80 %, Grenze 187 → 149 Stück, 1,4 Einheiten je Stück in Fünferchargen, ~300 m Weg), letzter unvollständiger Vorgang (6 Einheiten → 3 Stück beim Kleinminer, Rest 24 bleibt), konkurrierende Abnehmer (48 + 46 Einheiten), Behandlung alter unbegrenzter Vorkommen (1:1, kein Vorrat, nichts gespeichert), Spielstand Schema 27 und Anzeige.

E02 erledigt am 21.12.2026 (neu `src/core/world-deposits.ts`, `tests/integration/world-start.test.ts`; geändert `src/core/terrain-access.ts`, `src/simulation/objectives.ts`, `tests/unit/world-water.test.ts`). Erzlager des Generators `'world'`: je Materialart der frühen Linie (Eisen, Kalkstein, Kupfer, Kohle) ein 2×2-Startfeld in festen Ringen (4 bis 16 Zellen) um die Startzelle — nur in der Heimatregion (dort darf sofort gebaut werden), außerhalb reservierter Flächen, des Start-Hains und fremder Felder, trocken und flach genug (≤ `SLOPE_LIMIT`); begrenzte Wiederholungen, rein deterministisch. Dazu Biomenfelder auf 30-Zellen-Raster (Gebirge Eisen/Kupfer, Wüste Kalkstein/Kohle; E00-Standortvorteile). `ore(spec, …)` liefert für `'world'` diese Felder (Testgitter unverändert), die Auftragsmerkmale (`gathered`, `miner`) prüfen für `'world'` dasselbe Lager, Bestand und Testgitter behalten die Bestandsregel. Tests `world-start.test.ts` 2/2: (1) Start und regionale Ankunft sichern für 128 × 96 (Seeds 7, 3, 9146 Gebirgsstart, 45 Gebirgsstart), 256 × 256 (7, 9146) und 512 × 512 (7, 1): ebener 3×3-Block, trockene Startzelle, zu Fuß erreichbares Ufer, je Materialart ein erreichbares Startfeld, ≥ 5 erreichbare Niederwald-Standorte, je Ankunft ein ebener Block und ein erreichbares Ufer; (2) beide Startlinien aus `industrial-start.test.ts` (direkte Elektrifizierung und Kleinminer) laufen auf 128 × 96 (Seeds 7 und 9146) mit regulären Aktionen (`gather`, `harvest`, `startWork`, `place`, `refuel`, `connect`) und halten die Ziele des Bestands (Erz < 1 min, Werkbank < 3 min, Barren < 5 min, Kleinminer vor direkter Elektrifizierung, Elektrifizierung < 15 min). Dabei behoben: `objectives.ts` prüfte Erz noch fest im Bestandsgelände (Bauliste „Miner“ blieb auf neuem Gelände gesperrt). Risiko: keine erschöpfbaren Lager (F); Biomenfelder können in gesperrten Regionen liegen (dort erst nach Regionalforschung bebaubar).

E01 erledigt am 21.12.2026 (neu `tests/unit/world-biome-bind.test.ts`, `tests/e2e/biome.spec.ts`; geändert `src/simulation/fieldwork.ts`, `src/simulation/objectives.ts`, `src/simulation/field-guide.ts`, `src/rendering/coppice.ts`, `src/rendering/nature.ts`, `src/rendering/ground-sections.ts`, `src/rendering/landscape.ts`, `src/persistence/schema.ts`, `src/app/game.ts`). Standortquelle: `standsOf(spec)` liefert Bestand/Testgitter die feste Liste, `'world'` den Start-Hain (feste Offsets, `HOME_STANDS = 8`) und Rasterzellen nach Biom (Wald dicht, Grasland/Küste verstreut), sortiert nach (z, x); `standCellKey` ist die stabile ID, `work.cuts` und `fieldWork(spec)` folgen derselben Reihenfolge, das Schema prüft die Länge gegen `standsOf(w.spec).length` (Speicherung: Ernten, Verlassen, Laden, Nachwachsen im Test belegt — Schnittstand nach Laden am selben Standort). `Coppice` nimmt die Standorte der geladenen Welt (Weltwechsel entsorgt und baut neu), `field-guide` und `game.ts` übergeben die Welt. Vegetation: `biomeTrees(spec, rect)` (Dichte/Nadelanteil je Biom, Wasser und reservierte Flächen frei, Determinismus über `sample`), `NatureView` zeichnet Stämme/Nadel-/Laubkronen dünn instanziert je aktivem Abschnitt (`dataset.natureTrees`), Boden-Mesh trägt Biomenfarben (`biomeGround`) als Scheitelpunktfarben. Tests `world-biome-bind.test.ts` 4/4: Standorte nur auf trockenen, erzfrei-en, bebaubaren Zellen in Grasland/Wald/Küste oder im Start-Hain, stabile Liste/Schlüssel/Sortierung, Bestand/Testgitter fest, andere Seeds anders; Ernten → 8 Biomasse → `missing` → nach 900 Ticks wieder `ok`, Speichern/Laden erhält den Schnittstand und wächst danach nach; `Coppice` folgt den Welt-Standorten (541 auf 512/Seed 7, geschnitten 540, Bestand 10); `biomeTrees` deterministisch, Wald deutlich dichter als Wüste, kein Baum im Wasser. E2E `biome.spec.ts` 1/1 (20,5 s): 256er-Welt (Seed 7), Wald-Standort geschnitten, Figur davor: Biomvegetation und Niederwald stehen im Browser (`dataset.natureTrees`, `coppiceActive`), Hinweis „Nachwuchs in … s“ → „Biomasse · E zum Ernten halten“, „E halten“ gibt +8 Biomasse, Pause/Export prüft `cuts`; Neuladen mit gesetztem Schnittstand → erneut Nachwuchs und +8 Biomasse. Bestand: `vegetation-lod.test.ts`, `biomass.spec.ts` grün. Risiko: Bestandsdekoration und Siedlungshäuser bleiben auf dem Bestandsgelände.

E00 erledigt am 21.12.2026 (neu `src/core/world-biome.ts`, `tests/unit/world-biome.test.ts`). Biome aus Höhe, Wasserlage und Standortwerten: Küste im Gewässerbecken (`basinLevel`), Gebirge über 3,6 m, sonst Wald (Wertrauschen 128 m > 0,06), Wüste (176 m > 0,24), Grasland; `BIOME_INFO` nennt je Biom den spielerischen Vorteil (Grasland/Wald Niederwald, Gebirge Eisen/Kupfer, Wüste Kalkstein/Kohle, Küste Wasserzugang), `biomeGround` je Biom eine Bodenfarbe, `biomeEdge` die Biomgrenze; Standortregeln (Raster, Chancen, Start-Hain, Zellschlüssel) liegen hier für Simulation, Startversorgung und Darstellung. Tests 2/2: vier dokumentierte Seeds (7, 1, 9146, 1234567 auf 512 × 512) zeigen alle fünf Biome, Küsten im Becken, Gebirge über der Schwelle, Binnenland trocken und unter der Schwelle, Wasserzellen sind Küste, fünf eigene Bodenfarben; Übergänge: 97 % gleiche Nachbarn, < 3 % einzelne Zellen, Grenzen vorhanden und selten; Abfragen vorwärts/rückwärts gleich, außerhalb der Karte Grasland, anderer Seed anders, kleine Karte (64 × 48) gültig ohne Zwang zu allen fünf Biomen.

D02 erledigt am 21.12.2026 (neu `tests/e2e/water.spec.ts`; geändert `src/player/controller.ts`, `src/rendering/landscape.ts`, `src/core/world-terrain.ts`, `src/core/terrain-access.ts`, `src/app/game.ts`; Tests in `tests/unit/world-water.test.ts`). Bewegung: `Controller.blocked` sperrt Wasserzellen des Generators `'world'` (Körpermitte und Eckpunkte, ±0,32 m); Furtzellen (`fordCell`, 0,25 m tief) bleiben durchwatbar; Bestand und Testgitter behalten ihre Regeln. Darstellung: `ShoreView` in `landscape.ts` zeichnet je aktivem Abschnitt ein Viereck pro Wasserzelle auf ihrem Spiegel (Fluss: fallender Spiegel an x, See: fester Spiegel; Normalen nach oben; `metadata { water: true, section }`), entsorgt beim Verlassen und baut nichts für Bestand/Testgitter; `game.ts` ruft `content.water.update(world.spec, view)` neben den Bodenabschnitten, `landscape().dispose()` gibt die Wasserflächen frei. Erreichbarkeit (`world-water.test.ts`, vier Seeds): BFS über begehbare Zellen (in der Karte, kein Wasser außer Furt) ab Startzelle erreicht eine Uferzelle, das Eisenfeld (10, 10) und Zellen auf beiden Flussufern (Süden z < 140, Norden z > 230) — die Furt trägt über den Fluss, ohne Brücken anzunehmen. Reglertest: Läuft bis zur Uferkante, wird gestoppt (`z < Grenze − 0,3 m`) und bleibt stehen; über die Furt 16 s nach Norden auf die andere Seite. E2E `water.spec.ts` 1/1 (17,7 s): Import der 512er-Welt (Generator 'world', Seed 7) mit Pumpe auf dem Fluss, Rohr, Tank und Generator im Umkreis; Tank füllt Wasser (2500 ms), Figur läuft bis zur Uferkante (`z = Grenze − 0,33 m`, Zelle voraus Wasser), Speichern, Neuladen, Fortsetzen (Lage gleich, Tankwasser wächst weiter), Rückkehr nach Süden. Bestandsprüfungen: `fluids.test.ts` 32/32, `water.test.ts` 3/3 (Teiche Bestand), E2E `water`/`terrain`/`sections`/`movement`/`foundations` 8/8 (1,4 min); komplette Suite 140 Dateien, 979 bestanden, 22 übersprungen. Risiko: `ShoreView` zeichnet nur Flächen, keine Ufer-Dekoration (Schilf/Kiesel bleiben Bestandsgelände); Bestandswasser bleibt zu Fuß begehbar.

D01 erledigt am 21.12.2026 (geändert `src/core/terrain-access.ts`; Tests in `tests/unit/world-water.test.ts`). `fluid(spec, x, z)` liefert für Generator `'world'` Wasser auf Fluss- und Seezellen (`worldFluid`), Bestand (`terrain`) und Testgitter (`testflat`) bleiben unverändert (alte Öl- und Wasserstellen erhalten: Legacy-Wasser (73, 36), Öl (79, 22), Testwasser (10, 500)); die Testwassertümpel im Südwesten gehören nicht mehr zu `'world'`. Bauregeln ohne Änderung an `world.ts`: die bestehende Fluidregel lässt auf Wasserzellen nur Pumpen zu (`water_pump` 'ok', `storage` 'ore') und weist Pumpen auf Land ab ('ore'); Uferzellen sind Land und bebaubar (Böschung ≈ 13 %, Fundament aus C02). Tests: Pumpe auf Flusszelle mit Rohr und Tank daneben, Generator im Umkreis (Bestandsregel Radiusnetz) — nach 120 Ticks versorgt (`powered`), Tank gefüllt (Wasserentnahme mit Verbraucher); `terrain-access` neu: `waterCell`, `fordCell`, `waterSurface`.

D00 erledigt am 21.12.2026 (geändert `src/core/world-terrain.ts`; Tests in `tests/unit/world-water.test.ts`). Gewässerverlauf des Generators `'world'`: Fluss von West nach Ost (Mittellinie aus zwei Sinuswellen mit Seed-Phasen, `riverCenter`), Spiegel linear fallend von 2,0 m auf 0,2 m (`riverLevel`, in +x monoton fallend → kein bergauf fließendes Wasser), ein runder See abseits des Flusses mit festem Spiegel (`lakeLevel`), Talprofil (Bett, Uferböschung, Talboden mit weichem Übergang ins Gelände), Furt als seichte Schwelle quer zum Fluss (`FORD_HALF = 8 m`, `FORD_DEPTH = 0,25 m`; Wasser bleibt Wasser, der Verlauf bleibt zusammenhängend). Alle Werte hängen nur von Seed und globaler Koordinate ab; jede Abfrage kostet feste Rechenschritte (20.000 Zellen deutlich unter 1,5 s, Test). Fluss- und Seezellen weichen reservierten Flächen aus (Start/Ankunft bleiben trocken). Tests (4 Seeds): Fluss von West- bis Ostkante 4-zusammenhängend, See zusammenhängend mit einheitlichem Spiegel, Spiegel fällt monoton, Bett unter dem Spiegel, See ≥ 60 m abseits des Flusses; Abfragen vorwärts/rückwärts identisch (Abschnittskanten x = 32, z = 32, Kartenränder, Flussmitte), außerhalb der Karte keine Wasserzellen.

C03 erledigt am 21.12.2026 (neu `tests/integration/terrain-render.test.ts`, `tests/e2e/terrain.spec.ts`; geändert `src/rendering/factory.ts`, `src/rendering/connections.ts`, `src/player/controller.ts`). Darstellung, Bodenkollision und Bauhöhe hängen an derselben `ground(spec, …)`: `GroundSections` schneidet den Boden weiter aus `ground` (B03), `FactoryView.base` setzt Anlagen, Vorschau, Ring, Bereich und Lachen auf die Bodenhöhe, `attach`/`moveTrucks` setzen Leitungen und Fahrzeuge darauf, `Connections` die Förderstege (Bestand und Testwelt: 0, unverändert). `Controller.blocked` prüft Bestandsprops nur bei Generator `'terrain'`, damit auf neuem Gelände keine unsichtbaren Bestandsbäume blockieren. Tests: `terrain-render.test.ts` 2/2 (Kanten zweier Nachbarabschnitte bei x = 128 m samt Relief identisch, kein Spalt; Anlage auf einem Hang steht auf `ground(spec, …) > 1`, im Bestand weiter auf 0); E2E `terrain.spec.ts` 1/1 (20,2 s): Import der 512er-Welt mit Generator 'world' (Seed 7) mit `?graphics=low`, Start 8 m westlich der Abschnittsgrenze x = 128 m, Gehen mit Umschalttaste bis x > 160 m (Abschnitt (2, 3) kommt in Sicht, `sectionsCreated` steigt), dort Pause, Speichern, Neuladen, Fortsetzen (Lage innerhalb 0,5 m, Höhe folgt dem Boden), zurück bis x < 128 m (Abschnitt (2, 3) entsorgt). Bestandsprüfungen: `movement.spec.ts`, `sections.spec.ts`, `foundations.spec.ts` 6/6 (49,6 s); `terrain.test.ts`, `terrain-east.test.ts`, `terrain-access.test.ts`, `world-spec.test.ts`, `industrial-foundations.test.ts` 44/44; komplette Suite 139 Dateien, 971 bestanden, 22 übersprungen. Risiko: Bestandsdekoration, Vegetation und Siedlungshäuser bleiben auf dem alten Gelände.

C02 erledigt am 21.12.2026 (geändert `src/core/terrain-access.ts`, `src/simulation/world.ts`; neu `tests/unit/world-build.test.ts`). `world.ts`: `cellResult` prüft die Neigung über der ganzen Grundfläche (`footprintRise` > `SLOPE_LIMIT` → `'ground'`, Vorschau `check` und Ausführung `place` durch dieselbe Prüfung), `buildCost(kind, at?)` ergänzt den Fundamentbedarf aus der Grundfläche (Zellen mit Höhenunterschied > `FOUNDATION_RISE` → ein Beton je Zelle, `max` mit dem bisherigen Foundations-Fundament ab Größe 3; ohne `at` unveränderter Grundpreis; Abriss erstattet standortbezogen); Aufrufer in `check`, `checkCells`, `build`, `demolitionQuote` reichen den Standort durch. `terrain-access` bietet `footprintRise`, `foundationCells`, `footprintBuildable`, `edgeProfile` an der Weltbeschreibung. Grenzwerte und Begründung am 4-m-Raster stehen im Kopf von `src/core/world-terrain.ts`. Tests `world-build.test.ts` 3/3: flach, genau der Grenzwert (1,2 m → bebaubar, ohne Fundament), knapp darüber (1,24 m → `'ground'`), 0,2 m/0,4 m je Zelle ohne/mit Fundament (mehrzellig je Zelle gezählt), Übergangsprofil (6-m-Stufe: Überführung und Tunnel; 2,5-m-Stufe: nur Überführung); Bestand eben (alle bebaubaren Zellen `footprintRise = 0`, Raffinerie 29 Beton, auch mit Standort) und Testwelt ohne Aufschlag; neue Welt: steile Zelle → `check` = `place` = `'ground'`, Zelle mit Fundamentbedarf → Kosten `Grundpreis + Zellen`, Bau klappt, Abriss erstattet gleich, 2×2-Depot über die Abschnittskante (Zellen 31/32) mit Fundamentzählung gebaut. `industrial-foundations.test.ts` 4/4 grün.

C01 erledigt am 21.12.2026 (neu `src/core/world-terrain.ts`; geändert `src/core/terrain-access.ts`). Höhen für Ebenen, Täler und Berge in Metern auf dem 4-m-Gitter in globalen Koordinaten (Wertrauschen aus `sample`, Maschen 64/160/128/16 m: Ebenen ±1,1 m, Berge bis +8 m, Täler bis −2,6 m, Korn ±0,3 m); Startzelle und Ankunftszellen der Regionen sind reserviert (bis 8 m eben, bis 20 m weich eingebettet). `terrain-access.ground` delegiert für `'world'` an `heightAt` (bilineare Fläche mit derselben Dreiecksteilung wie das Boden-Mesh), `spawnPose` an `worldSpawnCell` (Kartenmitte), `buildable` an `worldBuildable` (Randregel wie Testgelände); Erz/Flüssigkeit vorläufig wie Testfelder. Tests `world-terrain.test.ts` (C01-Fälle): Kantenwerte der Abschnitte (0,0)/(1,0)/(0,1) identisch, auch rückwärts gebaut; äußere Kartenecke und Knoten (−1, −1) endlich; alle 129 × 97 Knoten einer 128 × 96-Welt endlich; Relief über vier feste Seeds (Spanne > 4 m, Tal < 1,5 m, Berg > 4 m); Start und Rückkehr (Startzelle und alle drei Ankunftsfelder) für vier Seeds eben (`footprintRise = 0`), bebaubar, Startpose = Boden + 1,75 m; Legacy-Startpose unverändert.

C00 erledigt am 21.12.2026 (neu `src/core/world-terrain.ts`; geändert `src/core/world-spec.ts`). Eigener, versionierter Generator `'world'` neben `'testflat'` und dem Bestand `'terrain'` (`GENERATOR_IDS` erweitert, `WORLD_GENERATOR_VERSION = 1`, unveränderliche Bestands- und Testkennungen). Teilwerte aus `sample(seed, purpose, x, z, channel)` in [0, 1): 32-Bit-Mischung über `Math.imul` und Xor-Shifts, reine Funktion ohne Zustand — gleiche Eingaben liefern gleiche Werte unabhängig von Abruf- oder Ladereihenfolge. Test `world-terrain.test.ts` (C00-Fall): Stichprobe vorwärts, rückwärts und wiederholt gleich; alle Werte in [0, 1); anderer Seed ändert über 50 von 64 Stichproben; Zweck und Kanal trennen die Ebenen; Bestand und Testgitter bleiben unberührt.

B09 (teilweise belegt) am 20.12.2026 · `docs/PERFORMANCE.md` Abschnitt „V0.10 B09 · Erste technische Abnahme“: Node-Messwerte (Twin 982 Gebäude, Schritt-p95 0,292 ms, Maximum 4,69 ms; 1.000er-Welt p95 0,508 ms; Spielstand 136.416 Bytes; Kandidaten 16 → 1.024, 32 → 256 Abschnitte; 20 Rundfahrten: aktiv 4 konstant, 160 erzeugt / 156 entsorgt), Nachweistabelle B00–B08 mit Befehlen. **B09 bleibt aktiv**, weil die GPU-/FPS-Messung im Browser (60 FPS 1080p, ≥ 30 FPS bei 1.000 Gebäuden) und die getrennte V0.9.14-Referenz in diesem Lauf nicht ausgeführt wurden.

B08 erledigt am 20.12.2026 (neu `tests/integration/twin-outage.test.ts`). Leitung über `changeGridLink(…, 'disable'|'enable')` trennen und wieder anschließen — im Ausfall kein Phantomstrom (Summe `linkFlow` = 0, Norden unversorgt, Barrenzahl unverändert), die Referenz läuft weiter, Wiederanschluss bringt 140 kW und Produktion zurück; Ausfallstand als Schema-26-Spielstand gespeichert und geladen (`decode(encode())`) ist deckungsgleich und bleibt es nach dem Wiederanschluss (gleicher Befehl in beiden Welten) — keine doppelte Lieferung (genau 100 Eisenplatten im Nord-Depot). Blockierter Ausgang: Band (14, 10) abgerissen → Konstruktor füllt seinen Puffer und steht, Reservierung + Fracht bleiben zusammen 100; Band neu gebaut → Linie läuft wieder. Zwei Siedlungen (Mast, Kohlegenerator, Versorgungshub, Wohnmodul, verkabelt) in Ost- und Nordregion, Hubs in verschiedenen Abschnitten (`cellOwner`), nach 12.000 Ticks beide `last = { food: 100, potable_water: 100, consumer_goods: 100, power: 100 }`. 3/3 grün (6,5 s).

B07 erledigt am 20.12.2026 (neu `tests/integration/twin-continue.test.ts`). Referenz und Vergleichslauf über 18.000 Ticks nur über `w.step()` gesteuert; der Vergleichsstand wechselt alle 300 Ticks den Standort (Bodenabschnitte am Werk 44 m/44 m und im Norden 2004 m/2000 m, `GroundSections`), wird bei voll beladenem LKW (100 Eisenplatten) aus einem echten Spielstand geladen (`decode(encode(w, CAMERA))`) und nach jedem Übergang, vor/nach dem Laden, bei der Entladung und nach 18.000 Ticks mit `firstDifference` verglichen (jeweils `null`). Positivnachweise aus B00 erneut in beiden Läufen (448/899 produziert, 140 kW, Lieferung 100). 1/1 grün (6,8 s). Browser-Teil: siehe B06 (Rückkehr an den Standort belegt; die Fabrik läuft in der Logistikkarte weiter).

B06 erledigt am 20.12.2026 (geändert `src/app/game.ts`, `src/player/controller.ts`; neu `tests/e2e/sections.spec.ts`). `game.ts` ruft je Bild `content.sections.update(world.spec, kamera)` und schreibt echte Zähler nach `document.body.dataset`: `sections` (aktive Schlüssel), `sectionsActive`, `sectionsCreated`, `sectionsDisposed`, dazu `vegetationBuilt/Disposed/Active` und `coppiceBuilt/Disposed/Active`. Testumgebung: `?sections=reference` hält alle Abschnitte geladen (`GroundSections.updateAll`, kein Startmenü-Eintrag); die kontrollierte 512er-Testwelt kommt als Spielstand (Schema 26) aus dem Test, ebenfalls kein Menüeintrag. `Controller.spec` ist jetzt veränderlich und wird beim Neustart/Fortsetzen auf `world.spec` gesetzt (vorher blieb der Spieler in den Maßen der Legacy-Welt gefangen und die Reise auf 510 m wurde verworfen). E2E `sections.spec.ts` 2/2 (6,7 s): Import, Hin- und Rückreise über die Logistikkarte (Werk ↔ Nordregion) zweimal; Abschnitt (3,3) Schlüssel 195 am Werk, (3,11) Schlüssel 707 im Norden; `sectionsDisposed`/`sectionsCreated` steigen bei jeder Reise, aktive Liste wechselt entsprechend; Referenzlauf: 256 Abschnitte aktiv, `sectionsDisposed` bleibt nach dem Laden unverändert. Voraussetzung: `npm run build` vor `npx playwright test`.

B05 erledigt am 20.12.2026 (geändert `src/rendering/factory.ts`, `src/rendering/region-view.ts`; neu `tests/integration/factory-sections.test.ts`). `FactoryView.inView` prüft alle vier Grundrissecken (`regions.includes`), damit eine Anlage über der Regionsgrenze sichtbar bleibt; Lachen nutzen `w.spec.width` statt der Legacy-Breite; `RegionView.use(spec)` setzt Regionen und aktive Menge beim Weltwechsel zurück und wird von `FactoryView.sync` mit `w.spec` aufgerufen. Test (NullEngine, klassischer Stil): 2×2-Depot auf Zelle (255, 100) über der Grenze Heimat/Ost erscheint einmal in der Ostsicht; eine Straße im Norden erscheint mit der Nordregion und ist nach Verlassen aus der Szene entsorgt (`getMeshByName` → null, kein Mesh mit dieser Kennung); LKW wechselt von Heimat in den Norden → in der Heimat entsorgt, in der Nordansicht einmal neu; reiner Kamerawechsel lässt `stateOf(w)` unverändert (Tick, Aufträge, Bestände, Kennungen). 1/1 grün.

B04 erledigt am 20.12.2026 (geändert `src/rendering/vegetation-lod.ts`, `src/rendering/coppice.ts`, `src/app/game.ts`; `tests/unit/vegetation-lod.test.ts` erweitert). `VegetationLod` speichert je Abschnitt die Einträge und baut das Mesh erst mit der Sicht (`built`), entsorgt es beim Verlassen (`disposed`) und baut beim Zurückkehren neu; Hysterese 8 m, Bewegungsgrenze 4 m, Schattencaster werden mit ab- und angemeldet. `coppice` ist jetzt die Klasse `Coppice` mit Vorlage + Instanzen je Standort; `update(w, view)` entsorgt Instanzen außerhalb der aktiven Abschnitte und setzt die Sichtbarkeit allein aus `w.work.cuts`/`w.at` (Simulation). Prüfung: angepasste Fälle (Meshes entstehen erst mit der Sicht, ferne Abschnitte entsorgt, Rückkehr genau einmal) und neuer Fall mit abgeerntetem Bestand: verlassen → Instanz weg, zurück → weiter abgeerntet (kein sofortiges Nachwachsen), ein Standort eine Instanz, `built = Stände + 1`, `disposed = 1`; nach Ablauf von `cuts[0]` steht der Bestand wieder. 6/6 grün.

B03 erledigt am 20.12.2026 (neu `src/rendering/ground-sections.ts`, `tests/unit/ground-sections.test.ts`; geändert `src/rendering/landscape.ts`, `src/rendering/groundmap.ts`, `src/app/game.ts`, `src/app/measurement.ts`, `tests/unit/groundmap.test.ts`). `GroundSections` schneidet je Abschnitt (B02, 32 Felder) ein Boden-Mesh aus einem einmal je Welt gebauten Gitter (gleiche Formeln und Zufallsfolgen wie der frühere eine Mesh; `advanceTerrainStreams` hält die Folgen in `landscape.ts` für Gräser/Kämme/Erzadern in Schritt), zählt `created`/`disposed` und kennt `update(spec, kamera)`, `updateAll(spec)` (Referenz) und `includes(spec, x, z)`; `dispose()` gibt Material-/Texturressourcen über die Lease in `groundmap.ts` frei (`acquireGroundResources`/`releaseGroundResources`, `groundResourceLog`, `groundResourceLeases`). `landscape()` liefert `sections`, `resources` und `dispose()`; die Bodenkarte lebt bis zum letzten Nutzer und backt nach völliger Freigabe mit identischen Bytes neu. Prüfung: `ground-sections.test.ts` 2/2 (Kanten- und Normalenwerte zweier Nachbarabschnitte gleich `vertexHeight`; gleiche Sicht kein Neuaufbau; Teleport entsorgt 4/5; Rückkehr bitgleich; 512er-Testwelt flach in 16 × 16, klassische Scheitelpunktfarben; Weltwechsel); `groundmap.test.ts` 7/7 inkl. Lease-Fall (zwei Nutzer, Freigabe bis zum letzten, Neuladen mit gleichem Hash).

B02 erledigt am 20.12.2026 (neu `src/rendering/sections.ts`, `tests/unit/sections.test.ts`).

Vertrag in `src/rendering/sections.ts` (B02):

- `SECTION_CANDIDATES = [16, 32]`, gewählt `SECTION_SIZE = 32` Felder (128 m). `candidateSurvey(spec)` vergleicht beide: 512 × 512 → 16: 32 × 32 = 1.024 Abschnitte, 32: 16 × 16 = 256; 128 × 96 → 48 gegen 12.
- `sectionKey({sx, sz})` / `sectionOfKey(key)` sind eindeutige Gegenpaare (Schritt 64, Spalten bis 32); `sectionGrid(spec, size)` liefert Spalten und Zeilen (aufgerundet).
- `cellOwner(spec, x, z, size)`: Besitzer einer gültigen Zelle; außerhalb der Karte, nicht ganzzahlig oder ungültige Größe → `null`. `sectionRect(spec, id, size)` beschneidet am Kartenrand (Restspalten/-zeilen schmaler), außerhalb des Rasters `null`; `sectionRects(spec)` listet alle.
- `viewRect(spec, {x, z, reach})` rechnet eine Sicht in Metern auf Zellgrenzen um und beschneidet an der Karte; `sectionsCovering`/`sectionsInView` liefern nur Abschnittsschlüssel (`Set<number>`), keine Zellobjekte — leere Bereiche kosten nur ihren Schlüssel.
- `sectionChanges(active, wanted)` → `{enter, leave}` sortiert oder `null` bei gleicher Menge; `SectionView.update(spec, view)` hält die aktive Menge und meldet `null`, wenn sich nichts ändert (kein Neuaufbau bei gleicher Sicht).
- Das Modul importiert nur `core/world-spec` — keine Spielregionen, keine Gebäude (Renderabschnitte ≠ Spielregionen).

Prüfung (B02):

- `tests/unit/sections.test.ts` 5/5: Ecken (0,0)/(31,31)/(32,31)/(511,511), Außerhalb/nicht ganzzahlig → `null`, Restmaße 100 × 50 (Spalte 96..99, Zeile 32..49), Schlüssel-Gegenpaare; Besitzerzählung über die ganze Karte für 512 × 512, 128 × 96, 100 × 50 (Größe 32 und 16) und Bestand — jede Zelle genau ein Besitzer, Stichprobe Zellbesitzer = Rechteckbesitzer; Sichtweite (Mitte 256 m ± 70 m → Zellen 46..81 → vier Abschnitte), Randbeschnitt (1 m ± 5 m → nur (0,0)), außerhalb/negativ/Infinity → leer, Restkante (392 m ± 4 m → (3,0)); gleiche Kamera zweimal und kleine Bewegung → `null`, Teleport (0,0) → (15,15), überlappender Wechsel meldet nur die Differenz, `clear()`; Kandidatenvergleich 16/32.

Nächstes Lesen: Der Abschnitt B03 in `docs/v010/B.md` (Boden abschnittsweise darstellen; `src/rendering/landscape.ts`, `src/rendering/groundmap.ts`).

---

B01 erledigt am 20.12.2026 (Testhilfe `tests/integration/twin.ts` um Vergleiche erweitert; Test in `tests/integration/twin.test.ts`).

Vertrag (B01):

- `stateOf(w)` liefert den Vergleichszustand in fester Reihenfolge, nach stabilen IDs geordnet: alles aus `encode(w, CAMERA)` (Tick, Inventar, produzierte/eingelagerte Mengen, Gebäude mit Puffern, Aufträgen/Restzeiten, Bandplätzen, Fluiden, Brennstoffen, Speicherladung, Aufträge mit Reservierungen und Fracht, Strecken, Fahrzeuge, Siedlungen, Auftragsstand) plus abgeleitete Netzaustände: `linkFlow`, `powered` je Verbraucher/Erzeuger/Speicher, Fahrzeugpositionen (`truckPose`). Kamera/Spielerpose wird entfernt — nur Darstellung.
- `firstDifference(tick, a, b)` vergleicht rekursiv und nennt den ersten abweichenden Feldpfad, z. B. `freight.orders.3.reservation.iron_plate` oder `buildings.12.job.remaining`; gleiche Zustände → `null`.

Prüfung (B01):

- `tests/integration/twin.test.ts` „B01“: zwei identische Abläufe stimmen bei Tick 0 und an den Kontrollpunkten 600, 1.800, 3.600, 6.000, 9.000, 12.000, 18.000 überein (`firstDifference` jeweils `null`). Negativtest Reservierung: sobald der LKW im Werk lädt, wird `reservation.iron_plate` um 1 erhöht → `{ tick, field: 'freight.orders.<id>.reservation.iron_plate' }`; Negativtest Restzeit: `job.remaining` um 1 verringert → `{ tick: 300, field: 'buildings.<id>.job.remaining' }`.

Nächstes Lesen: Der Abschnitt B02 in `docs/v010/B.md` (Abschnittsgrenzen berechnen; `src/rendering`).

---

B00 erledigt am 20.12.2026 (neu `tests/integration/twin.ts`, `tests/integration/twin.test.ts`).

Vertrag der Testhilfe `tests/integration/twin.ts` (B00):

- Welt `TWIN`: 512 × 512, Seed 7, Generator `testflat` (versionslos), Layout `testgrid` (Werk/Ostregion bis x 256, Norden ab z 256); 4 m Raster; Tickrate 10/s (1 Tick = 0,1 s), `LONG_RUN` = 18.000 Ticks = 30 Spielminuten.
- Werk am Eisenfeld (10..11 × 10..11): Miner (11, 10) → Schmelzer (12, 10, `smelt_iron`) → Konstruktor (13, 10, `make_plate`, 40 Ticks je Platte) → Band (14, 10) → Kurve (15, 10, links) → Werk-Depot (15, 11, Drehung 0); Mast (12, 11) über `connect` an Miner, Schmelzer, Konstruktor und Kohlegenerator (12, 12); 15 Platten/min (gemessen 448 in 18.000 Ticks).
- Norden am Kupferfeld (500..501 × 500..501): Miner (501, 500) → Schmelzer (501, 499, `smelt_copper`, 20 Ticks je Barren) → Nord-Depot (500, 497, Drehung 2); Mast (499, 499) verkabelt beide; 30 Barren/min (gemessen 899); keine eigene Erzeugung.
- Tatsächliche Überlandleitung (`installGridLink`, 2758 m, 2 Netzmodule, 69 Kabel): Werk-Last 170 kW, Nord-Last 140 kW → 140 kW Übertragung in jedem der 18.000 Ticks.
- Frachtstrecke: Werk-Depot → Nord-Depot über einen BFS-Fahrweg (970 Zellen), ein LKW (`addVehicle`), Ware `iron_plate`, Abfahrt bei voller Ladung; erste Entladung bei Tick 9.600 (100 Platten).
- Startbestände (vorbereitet, keine Waren): 100 Batteriezellen im Werk-Depot, 30 Kohle im Kohlegenerator (78.750 Ticks Brenndauer); Bauvorräte nur in Höhe der Baukosten. `run(w, ticks, check)` schaltet nur `step()`; alle Bauten, Kabel, Wege, Strecke und Leitung entstehen über die regulären Funktionen.

Prüfung (B00):

- `tests/integration/twin.test.ts` „B00“ (3,3 s ohne Ausladen): beide Betriebe haben produziert (`produced.iron_plate = 448`, `produced.copper_ingot = 899`), Strom floss in allen 18.000 Ticks (am Ende 140 kW, `grid(Nord-Mast).transfer = 140`), Fracht nachweislich entladen (`delivered = 100`, Eisenplatten im Nord-Depot), Norden in jedem Tick versorgt.

Nächstes Lesen: Der Abschnitt B01 in `docs/v010/B.md` (Vergleichszustand definieren).

---

A17 erledigt am 20.12.2026 (Paketprüfung; Befund behoben: `encode` prüft den Weltkopf jetzt wie `decode`; Beleg in `docs/IMPLEMENTATION_STATUS.md`, Abschnitt „V0.10 Living World · Paket A“).

Abnahme (A17): Abschnitt A der [Anweisung](../ANWEISUNG_V0.10.md) mit den Änderungen verglichen. Bestandskarte, Rechteck 128 × 96 und 512 × 512 erneut geprüft; Testgenerator `testflat` (versionslos), Layouts `legacy` (nur 96 × 96) und `testgrid`, Aufruf `createWorldSpec(...)` + `new SessionWorld(foundations, profile, spec)`.

- `npm.cmd run typecheck` → grün; `npm.cmd run lint` → grün.
- `npm.cmd test -- --maxWorkers=2` → 130 Dateien, 945 bestanden, 21 übersprungen, 0 fehlgeschlagen.
- Bestandswelt (`terrain`, `terrain-east`, `world-spec`, `save-fixtures` inkl. 10.000-Tick-Goldstand) → 4 Dateien, 65 bestanden, 1 übersprungen.
- Rechteck 128 × 96 → 11 Dateien, 72 bestanden, 1 übersprungen. 512 × 512 (`schema`, `world-codec`, `save-limits`) → 3 Dateien, 29 bestanden, 1 übersprungen.
- Messwerte: Bestand leer 826 Bytes (23/22); 128 × 96 `testflat`/`testgrid` leer 902, mit Lager 1004 Bytes (26/22); 512 × 512 leer 903, mit Lager 1006 Bytes (26/22).
- `npm.cmd run build` → grün (Offline-Paket, 109 Dateien); danach `npm.cmd run test:e2e -- tests/e2e/save.spec.ts tests/e2e/save-limits.spec.ts --output=.local/v010-A17` → 3 von 3 bestanden.
- Befund und Behebung: `encode` konnte für ein 128 × 96-Testgelände mit `legacy`-Layout einen Stand schreiben, den `decode` ablehnt. `encode` prüft den Weltkopf jetzt über `decodeWorld` und verweigert den Widerspruch schon beim Speichern (Test in `schema.test.ts`). Keine neuen Überspringungen; übersprungene Tests sind die bekannten Fixture-Generatoren (21).
- Offen: unabhängige Prüfung, persönliche Spielerabnahme, vollständiger E2E-Lauf; 3D-Darstellung mit Bestandsraster (Paket B); Foundations-Inhalt 23 auf Nicht-Bestandskarte ungetestet.

Nächstes Lesen: Das Paket B in `docs/v010/B.md` (Abschnitte laden, entfernte Industrie weiterbetreiben; `src/rendering/landscape.ts`, `src/simulation/production.ts`, `src/simulation/freight.ts`, `src/simulation/grid-links.ts`).

---

A16 erledigt am 20.12.2026 (keine Produktionsdatei geändert; Tests `tests/integration/save-limits.test.ts` erweitert).

Geprüfter Vertrag (A16):

- `limits` (`src/data/catalog.ts`): 4.096 Gebäude, 4.096 Leitungen, 4.096 Netzeinträge, `saveBytes` 5 MiB. `src/simulation/world.ts`: `entryBytes(kind)` als Obergrenze je Gebäudeeintrag, `saveReserve` 1 MiB, `saveBytes()` als Summe, `room()` lehnt ab, wenn `bytes > limits.saveBytes − saveReserve` (`saveSize`), `free(kind)` als verbleibende Einträge. `encode` schreibt kompakt; `decode` misst Zeichen **und** UTF-8-Bytes gegen `MAX_BYTES`.
- `src/persistence/repository.ts`: `writeSlot` prüft `decode(raw)` vor jeder Transaktion; in einer `readwrite`-Transaktion wird ein gültiger alter `main` zu `backup` und der neue Stand zu `main`; ein Abbruch lässt beides unverändert. `readSlot` schreibt nie, fällt bei ungültigem `main` auf `backup` zurück (`backup: true, damaged: true`) oder meldet `raw: null, damaged: true`.

Prüfung (A16):

- `tests/integration/save-limits.test.ts` 17 bestanden, 1 übersprungen (vorher 10 + 1). Neu: **A11 Fracht** (v12-110: 59 Fahrzeuge, 53 Aufträge, 14 Strecken, 27 Lager voll bis 300 Stück, Puffer bis 100 → `saveBytes ≤ 4 MiB`, Datei ≤ 5 MiB, Laden liefert Aufträge, Fahrzeuge, Strecken und Leitungen identisch); **A12 UTF-8-Grenzfall** (genau 5 MiB mit Zweibyte-Zeichen angenommen, ein Byte mehr „Dateigröße“; Zeichenzahl bleibt unter der Grenze); **A13 Baubudget-Grenzfall** (Füllung bis `saveSize`, `saveBytes + entryBytes('buffer') > Budget`, `saveBytes + entryBytes('belt') ≤ Budget`, Welt unverändert und ladbar, `free('buffer') = 0`); **Testablage** mit In-Memory-IndexedDB: gültige Übernahme + Sicherung, ungültige Übernahme unberührt, Quota-Abbruch unberührt, beschädigter Import unberührt, beide Stände beschädigt → `raw: null, damaged: true`.
- `npm.cmd run lint` → grün; komplette Suite und E2E siehe A17.

Nächstes Lesen: Der Abschnitt A17 in `docs/v010/A.md` (Paket A abnehmen).

---

A15 erledigt am 20.12.2026 (geändert `src/persistence/schema.ts`; Test `tests/unit/schema.test.ts`).

Vertrag in `src/persistence/schema.ts` (A15):

- `encode`: Welten außerhalb der Bestandskarte (`needsWorldHeader(w.spec)`: Maße, Generator, Layout oder Startwert weichen von `LEGACY_WORLD` ab) schreiben `schemaVersion: 26` und einen Weltkopf `world: encodeWorld(w.spec)`; `terrainVersion` und `seed` stehen dann nicht mehr oben. Die Bestandskarte schreibt unverändert 23/22, 25/23, 25/24 mit `terrainVersion` und `seed`. Lachen werden über `cellOf(w.spec, key)` in x/z zerlegt (nicht mehr `key % WIDTH`).
- `decode`: erlaubt zusätzlich Schema 26. `contentVersion` bleibt der Träger von Profil und Regelsatz (22 Klassik, 23 Foundations klassisch, 24 Foundations Industrie). Reihenfolge: Inhaltsversion prüfen → `decodeWorldSave(o.world, contentVersion)` (Kopf, Paar, Profil) → `new SessionWorld(foundations, profile, spec)` → danach Zustand gegen genau diese Welt. Ein 26er-Stand mit `seed`/`terrainVersion` oben oder beschädigtem Kopf wirft „Weltbeschreibung“ und fällt nie auf 96 × 96 zurück.
- Alle Zustandsprüfungen laufen gegen `w.spec`: `building()` (Rastergrenzen, `buildable(spec…)`, `fluidAt(spec…)`, `ore(spec…)`), Lachen (`buildable(spec…)`, `flatIndex(spec…)`), Wegpunkte (`spec.width/depth − 1`), Spielerposition (`0,3 … spec.width * cellMeters − 0,3`), Regionen in Siedlungen (`regionOf(…, w.spec)`); `canInstall`, `freeGridLink`, `linkable`, `signalled` waren bereits spec-fähig.
- Alte Dateien (≤ 25) laufen unverändert durch ihre Migrationskette und werden als `LEGACY_WORLD` geladen; 24/23 wird weiter als 25/23 zurückgeschrieben. `restorePlanetaryGoal`, Regionalterminal und Überlandleitung akzeptieren Schema 26.

Prüfung (A15):

- `tests/unit/schema.test.ts` 6/6 (3 neue A15-Fälle): 512 × 512 `testflat`/`testgrid` schreibt 26/22 mit Kopf; Laden ergibt dieselbe Welt, Anlage (400, 100) und Position (1602 m, 402 m) außerhalb des alten Rasters; Hin- und Rückspeichern identisch. Randpositionen 2047,8 m und 0,2 m, Gebäude bei x = 512 und doppelte Zelle werden abgelehnt. Kaputte Köpfe (fehlend, leer, Generator `moon`, `width: 1e6`, Layout `legacy`) und alte Kopfschlüssel im 26er-Stand werfen „Weltbeschreibung“; Inhaltsversion 21/25/`'22'` wirft „Inhaltsversion“; ein Industrie-26er-Stand lädt mit Industrieprofil und derselben Welt. Bestand schreibt weiter 23/22 bzw. 25/24 ohne Kopf und klemmt bei 384 m.
- `schema.test.ts`, `schema-dispatch.test.ts`, `schema-energy.test.ts`, `schema-fluids.test.ts`, `schema-regions.test.ts`, `schema-settlement.test.ts`, `save-fixtures.test.ts`, `save-limits.test.ts` → 8 Dateien, 73 bestanden, 2 übersprungen.
- `npm.cmd run typecheck` → grün; `npm.cmd run lint` → grün.

Nächstes Lesen: Der Abschnitt A16 in `docs/v010/A.md` (Speicherbudget und Sicherung prüfen; `src/data/catalog.ts`, `src/simulation/world.ts`, `src/persistence/repository.ts`).

---

A14 erledigt am 20.12.2026 (neu `src/persistence/world-codec.ts`, `tests/unit/world-codec.test.ts`).

Vertrag in `src/persistence/world-codec.ts` (A14, D-82):

- `WORLD_SCHEMA_VERSION = 26`; `WORLD_CONTENTS = [22, 23, 24]`; `profileFor(contentVersion)`: 22 → legacy/Klassik, 23 → legacy/Foundations, 24 → industrial/Foundations, sonst `null`.
- `encodeWorld(spec)` schreibt genau die sechs Kopffelder `{ width, depth, seed, generator, generatorVersion, layout }`.
- `decodeWorld(value)` prüft: Objekt mit genau diesen sechs Feldern (fehlende und fremde Felder werfen), `createWorldSpec` (Ganzzahlen, Listen, 1–512, Seed 0–2³²−1), dann den Zusammenhang: `layout: 'legacy'` nur 96 × 96; `generator: 'terrain'` nur 96 × 96, Seed 9146, Layout `legacy`, Version 1–`TERRAIN_VERSION`; `testflat` versionslos (0) und Maße ≥ 24. Ergebnis ist eingefroren; die Bestandskarte kommt als `LEGACY_WORLD` selbst zurück.
- `decodeWorldSave(world, contentVersion)` prüft Paar und Kopf gemeinsam vor jedem Weltaufbau; `needsWorldHeader(spec)` vergleicht die Weltmaße mit `LEGACY_WORLD`.
- Kein Import aus `schema.ts` (Zyklus frei); `schema.ts` bindet den Codec in A15 ein.

Prüfung (A14):

- `tests/unit/world-codec.test.ts` 6/6: verlustfreier Rundlauf für Bestand, 128 × 96 und 512 × 512 (eingefroren, Bestand identisch zurück); fehlende und fremde Felder; unbekannte Generatoren, Layouts, Versionen und Seeds; riesige Maße (1e6, 513, `MAX_SAFE_INTEGER`, `MAX_VALUE`, Infinity, 0, negativ, gebrochen); widersprüchliche Paare (terrain ≠ 96 × 96, falscher Seed, falsches Layout, Testgelände unter 24, fremde Testversion); Profil und Inhaltsversion inklusive `decodeWorldSave`.
- `npm.cmd run typecheck` → grün; `npm.cmd run lint` → grün.

Nächstes Lesen: Der Abschnitt A15 in `docs/v010/A.md` (Speichern und Laden verbinden; `src/persistence/schema.ts`).

---

A13 erledigt am 20.12.2026 (nur Dokumentation: `docs/DECISIONS.md` um D-82 ergänzt; keine Produktionsdatei geändert).

Vertrag (D-82 „V0.10 A Weltbeschreibung und Spielstandvertrag“):

- Matrix Schema/Inhalt/Profil/Welt: geschrieben werden 23/22 (Klassik), 25/23 (Foundations klassisch), 25/24 (Foundations Industrie); 24/23 wird als 25/23 zurückgeschrieben; 1–22 lesen über `from1` … `from19` und schreiben als 23/22; unbekannte Schemaversionen, Inhalte außerhalb der Zeile, `terrainVersion` außerhalb 1–6, `seed` ≠ 9146 und Dateien über 5 MiB werden unverändert abgelehnt.
- Nächste freie Schemafassung: 26 mit Weltkopf `world`; `contentVersion` bleibt 22/23/24; alte Stände lesen als `LEGACY_WORLD`; kein automatisches Upgrade, kein Zurückfallen von 26 auf Altformat. (A15 schärft: Schema 26 schreiben nur Welten, die sich von der Bestandskarte unterscheiden; die Bestandskarte behält 23/22, 25/23, 25/24.)
- Testdateien (`tests/fixtures/saves/`, `.local/`) getrennt von den Speicherplätzen (IndexedDB `slots`: `main`, `backup`); Original und Sicherung bleiben bei Ablehnung unberührt (`writeSlot` dekodiert zuerst, eine Transaktion `main` → `backup`, neuer Stand → `main`).
- Plan F/G: `deposits` mit Schema 27, `exploration` mit Schema 28, jeweils optional und nur geschrieben, wenn vom Standard abweichend.

Prüfung (A13):

- Bestandspaare in den Fixtures geprüft (Kopfzeilen): 23/22 (`v23-240`, `v23-0914-limit-4096`), 24/23 (`v24-097`), 25/23 (`v25-098`, `v25-099`), 25/24 in Tests erzeugt; ältere Pfade 1–22 in `v1` … `v22`.
- `schema.test.ts`, `schema-dispatch.test.ts`, `schema-energy.test.ts`, `schema-fluids.test.ts`, `schema-regions.test.ts`, `schema-settlement.test.ts`, `save-fixtures.test.ts`, `save-limits.test.ts` → 8 Dateien, 73 bestanden, 2 übersprungen.
- Kein offenes Datenverlust-Risiko: keine Migration echter Speicherplätze, Versionspaare vor jeder Übernahme, Original und Sicherung bleiben erhalten.

Nächstes Lesen: Der Abschnitt A14 in `docs/v010/A.md` (Weltbeschreibung kodieren und prüfen; `src/persistence`).

---

A12 erledigt am 20.12.2026 (geändert `src/rendering/overview.ts`, `src/rendering/region-view.ts`, `src/rendering/waypoint-beam.ts`; Test `tests/unit/region-view.test.ts`).

Vertrag (A12):

- `zoomSpans(spec = LEGACY_WORLD)` (`overview.ts`): Zoomstufen 32, 64, 128, 256 unterhalb der längeren Weltkante plus die längere Kante selbst. Bestand 96 × 96 mit 4 m → [32, 64, 128, 256, 384] unverändert; 128 × 96 → [32, 64, 128, 256, 512].
- `Overview(scene, spec = LEGACY_WORLD)`: Kamerastart in der Kartenmitte (`width × cellMeters / 2`), `pan`-Grenzen und `ground(spec, …)` folgen dem `spec`; die Pfeilskalierung `max(1, span / 96)` bleibt reine Skalenkonstante.
- `RegionView(spec = LEGACY_WORLD)`: Regionskästen aus `regionsFor(spec)` × `spec.cellMeters` (Eintritt 20 m, Behalten 32 m Rand), `includes(x, z)` prüft `regionOf(…, spec)`.
- `WaypointBeam(scene, spec = LEGACY_WORLD)`: `show({x, z})` setzt die Säule auf die Zellmitte in Metern und `ground(spec, …) + 30`.
- Alle drei Konstruktoren haben `LEGACY_WORLD` als Default; `game.ts` und `FactoryView` bleiben ohne Änderung gültig (Bestandswelt).

Resttreffer `WIDTH|DEPTH|384` in `src` nach A12 (jeweils zugeordnet):

- `src/persistence/schema.ts` (13): Speichern/Laden von Lachen, Position, Wegpunkten, Rastergrenzen → A15.
- `src/rendering/factory.ts` (3): Lachentexte/Position aus flachen Schlüsseln (`key % WIDTH`) → Paket B (räumliche Darstellung; bis H läuft nur die Bestandswelt).
- `src/rendering/deck-rails.ts` (4): Geländer aus `floors`-Schlüsseln → B.
- `src/rendering/groundmap.ts` (15): Geländekarte über `WIDTH * CELL` → B.
- `src/rendering/landscape.ts` (13): Geländenetz und Randmauern → B.
- `src/rendering/nature.ts` (6): Vegetationsstreuung über `WIDTH * CELL` → B.
- `src/core/world-spec.ts` (LEGACY_WORLD) und `src/core/terrain.ts` sind der begründete Bestandspfad.

Prüfung (A12):

- `tests/unit/region-view.test.ts` 3/3 (neu: `zoomSpans` Bestand [32 … 384] und Testkarte [32 … 512]; Zoom bis 512 m und zurück auf 32 m; `centre(510, 194)` bleibt über 384 m, die Bestandsübersicht klemmt bei ≤ 384 m; `RegionView(grid)` hält (127, 48) und (30, 50) [testgrid Norden] sichtbar, (0, 0) nicht; Lichtsäule bei (127, 48) steht auf (510, 30, 194)).
- Komplette Suite `npm.cmd test -- --maxWorkers=2` → 129 Dateien, 929 bestanden, 21 übersprungen, 0 fehlgeschlagen.
- `npm.cmd run typecheck` → grün; `npm.cmd run lint` → grün.

Nächstes Lesen: Der Abschnitt A13 in `docs/v010/A.md` (Spielstandvertrag vor der Änderung festlegen; `src/persistence/schema.ts`, `src/persistence/repository.ts`).

---

A11 erledigt am 20.12.2026 (geändert `src/ui/logistics.ts`, `src/ui/grid-links.ts`, `src/app/game.ts`; Tests `tests/unit/grid-link-text.test.ts`, `tests/integration/map-layers.test.ts`).

Vertrag in `src/ui/logistics.ts` (A11):

- `logisticsMap(w, …)` zeichnet in Feldern mit `viewBox="0 0 width depth"` der Welt (`w.spec`); Hintergrundreck und Bauland (`landRects(spec)`, je Spec einmal in einer WeakMap) folgen Breite/Tiefe und `buildable(spec, …)`.
- Regionsrahmen, Schleier und Beschriftungen kommen aus `regionsFor(w.spec)`; die Bestands-Vorkommenslisten (`deposits`/`fluidDeposits`) gehören zum Generator 'terrain' und werden nur dort und nur innerhalb der Karte gezeichnet.
- `mapCell(spec, x, z)`: gemeinsame Umrechnung für Darstellung und Klick — Kartenpunkt (viewBox-Einheiten = Felder) → Zelle über `Math.floor`, außerhalb `null`; `game.ts#setWaypoint` nutzt sie.
- `waypointList`, `waypointHint`, `regionRows`, `regionSettlement` tragen optional `spec: WorldSpec = LEGACY_WORLD` als letzten Parameter; `logisticsList` nutzt `regionsFor(w.spec)` und `regionOf(…, w.spec)`. Alle Bestandsaufrufe bleiben gültig.

Vertrag in `src/ui/grid-links.ts` (A11):

- Mastbeschriftungen und Richtungsanzeigen nutzen `regionsFor(w.spec)`/`regionOf(…, w.spec)` (`region(w, pole)`, `label(w, pole)`).

Vertrag in `src/app/game.ts` (A11):

- Kartenposition des Spielers in Feldern (`c.x / world.spec.cellMeters`), `regionTable()` = `regionsFor(world.spec)` für alle Regionsnamen der Oberfläche, `waypointList`/`waypointHint`/`regionRows`/`regionSettlement` erhalten `world.spec`, `setWaypoint` rechnet mit `mapCell`.

Prüfung (A11):

- `tests/unit/grid-link-text.test.ts` 2/2 (neu: Mastliste auf 128 × 96 `testflat`/`testgrid` an vier Ecken (0, 0), (127, 0), (0, 95), (127, 95), Kartenmitte (64, 48) und im Nordband (30, 50): Regionen Werk/Ostregion/Nordregion und Zellen `(x, z)` vollständig, nicht gespiegelt).
- `tests/integration/map-layers.test.ts` 5/5 (neu: `logisticsMap`-viewBox „0 0 128 96“, Wegpunktmarken (0, 0)/(64, 48)/(127, 95) bei cx/cy = +0,5, Regionsrahmen 64 × 48 bzw. 128 × 48, `mapCell` an Ecken/Mitte/außerhalb, `waypointList`/`waypointHint` mit den 4-m-Zellen der Testwelt — 508 m nach Osten statt gespiegelt).
- `npm.cmd run typecheck` → grün; `npm.cmd run lint` → grün.

Nächstes Lesen: Der Abschnitt A12 in `docs/v010/A.md` (Übersicht und Wegpunkte skalieren; `src/rendering/overview.ts`, `src/rendering/region-view.ts`, `src/rendering/waypoint-beam.ts`).

---

A10 erledigt am 20.12.2026 (geändert `src/core/terrain-access.ts`, `src/player/controller.ts`, `src/app/game.ts`; Tests `tests/unit/controller.test.ts`).

Vertrag in `src/core/terrain-access.ts` (A10):

- `spawnPose(spec)`: 'terrain' → `terrain.spawn` unverändert (126 m, Blick -1,6/0,06); 'testflat' → Zellmitte der Startzelle (Kartenmitte), 1,75 m über Grund, gleiche Blickrichtung.
- `stationCell(spec)`: 'terrain' → `terrain.station` (29, 31); 'testflat' → null (Testgelände hat keine Versorgungsstation).

Vertrag in `src/player/controller.ts` (A10):

- Konstruktor um optionales letztes Argument `spec: WorldSpec = LEGACY_WORLD` erweitert; Bestandsaufrufe mit 3–5 Argumenten bleiben gültig und bit-identisch (dort ist `cellMeters` 4).
- `ground(this.spec, …)`, Grenzen (`0,4 … spec.width * cellMeters − 0,4`), Zellbildung (`Math.floor((m ± 0,32) / cellMeters)`), Stationszelle, Start (`restore()`-Default) und Rückfallsuche nahe dem Start folgen dem `spec`; Körperradius 0,32 m, Randabstand 0,4 m, Augenhöhe 1,75 m, Geschossgrenze 3,5 m und Sprung bleiben Meter.
- `travelPose(spec, region)`: Ankunftspose aus `regionsFor(spec)` (Zellmitte in Metern, Blick zur Regionsmitte); `null` bei unbekannter Region oder Ankunftsfeld außerhalb der Welt — der Aufrufer überschreibt dann keine Position.

Vertrag in `src/app/game.ts` (A10):

- Controller erhält `world.spec`; `playerRegion()` rechnet Meter → Feld mit `world.spec.cellMeters` und `regionOf(…, world.spec)`; `requestTravel`/`applyTravel` nutzen `playerRegion()` und `travelPose` (ungültiges Ziel: keine Positionsänderung, `pendingTravel` wird verbraucht).
- Interaktionspfade: `ore(world.spec, …)` (aus `terrain-access` statt `terrain`), Lache-Schlüssel über `flatIndex(world.spec, 0, …) ?? -1`, Wegpunkt-Grenzen über `inBounds(world.spec, …)`, Zielzelle unter dem Cursor, Bauvorrat, Kabel-Hinweis, Maschinenabstand und Fahrzeuggeräusche rechnen mit `world.spec.cellMeters`.
- Interaktionsreichweite bleibt 4 m (`current.range <= 4`, `limits.interact` unverändert 4).
- Offen für A11/A12: `logisticsMap(world, { x: c.x / 4, …})` (Kartenansicht, `src/ui/logistics.ts` hat viewBox 96 × 96), `regions[...]`-Labels (reine Anzeige), Kamera-/Stationsgeometrie in `src/rendering/landscape.ts` und `guide-view.ts`; `src/persistence/schema.ts` nutzt weiter `WIDTH`/`DEPTH` (A15).

Prüfung (A10):

- `tests/unit/controller.test.ts` um 5 Fälle erweitert (128 × 96 `testflat`/`testgrid`): Start/Bodenkontakt (Kartenmitte 258/194 m, 1,75 m, Stationszelle frei, Bestandswelt unverändert), Bewegung an allen vier Rändern (Ostgrenze 512 m, Südgrenze 384 m, Lauf bis an den Rand mit Bodenkontakt), Reise Norden → Werk → Lauf über die alte Kartengrenze bei 384 m, ungültiges Reiseziel (64 × 64 „legacy“ und unbekannte Region) liefert `null`, Interaktionsreichweite unverändert 4 m (`gather` bei 4 m `ok`, bei 4,01 m `range`).
- `tests/unit/controller.test.ts` 9/9; `tests/unit/terrain-access.test.ts` 7/7; komplette Suite `npm.cmd test -- --maxWorkers=2` → 129 Dateien, 925 bestanden, 21 übersprungen, 0 fehlgeschlagen.
- `npm.cmd run typecheck` → grün; `npm.cmd run lint` → grün; `npm.cmd run build` → grün (Offline-Paket gebaut).
- E2E-Läufe (Playwright) wurden nicht ausgeführt.

Nächstes Lesen: Der Abschnitt A11 in `docs/v010/A.md` (Karten und Leitungspläne skalieren; `src/ui/logistics.ts`, `src/ui/grid-links.ts`).

---

A09 erledigt am 20.12.2026 (geändert `src/simulation/settlement.ts`, `src/simulation/regional.ts`, `src/simulation/planetary-goal.ts`, `src/simulation/planet.ts`; Tests `tests/integration/regional-statistics.test.ts`).

Vertrag (A09): jede Regionsprüfung in `src/simulation` nimmt die Regionstabelle der Instanz (`regionOf(…, w.spec)`); kein Aufruf ohne spec mehr in `src/simulation`.

- `settlement.ts`: Wohnraum (`settlementHousing`), Siedlungsgebäude (`settlementBuildings`), Versorgungsprüfung (`poweredNow`) und der Minuten-Ledgereintrag des Hubs (`settleMinute`) rechnen mit `w.spec`.
- `regional.ts`: `regionalEndpoints` (from/to der Strecke) und die Herkunftsregionen im Produktionsplan (`regionalProduction`) rechnen mit `w.spec`; `regionalPlan` nutzt bereits `cellMeters` für die Distanz.
- `planetary-goal.ts`: `recordPlanetaryExchange` ordnet das Regionspaar über `w.spec` zu.
- `planet.ts`: `regionOverview` zählt Gebäude und Rohstoffe über `regionOf(…, w.spec)`; Lagerstättenlisten bleiben Bestand (`deposits`/`fluidDeposits` aus `terrain.ts`, Testgelände hat keine).
- Offene Treffer nur noch in `src/app/game.ts` (dort Aufgabe A10); `regions`-Labels in `src/ui/*` sind reine Anzeige.

Prüfung (A09):

- Neu in `tests/integration/regional-statistics.test.ts` (128 × 96 `testflat`/`testgrid`; Bestandstabelle kennt den Norden erst ab z 64): (1) ein Schmelzer bei (30, 50) bucht nur in der Zielregion `north`, `home` und `east` bleiben leer; (2) eine Strecke (30, 30) → (30, 50) erscheint in `regionalPlan` mit `from: 'home', to: 'north'` (vor der Umstellung wäre sie als „gleiche Region“ verschwunden); (3) ein Wohnmodul bei (35, 50) hebt den Wohnraum der Nordsiedlung auf 70 (20 + 50).
- `tests/integration/regional-statistics.test.ts` 6/6; `two-settlements.test.ts`, `planetary-goal.test.ts`, `regional.test.ts`, `regional-supply.test.ts`, `settlement.test.ts`, `settlement-chain.test.ts`, `settlement-stages.test.ts`, `tests/unit/guide.test.ts` zusammen 75 bestanden, 10 übersprungen.
- `npm.cmd run typecheck` → grün; `npm.cmd run lint` → grün.

Nächstes Lesen: Der Abschnitt A10 in `docs/v010/A.md` (Bewegung und Ankunft absichern; `src/player/controller.ts`, `src/app/game.ts`).

---

A08 erledigt am 20.12.2026 (Code für `production.ts`, `fluids.ts`, `grid-links.ts` lag aus Commit 3207726 vor und wurde gegen die Kriterien geprüft; neu: A08-Fall in `tests/integration/grid-links.test.ts`).

Vertrag in `src/simulation/fluids.ts` (A08):

- `pumpRate(pump, net, spec = LEGACY_WORLD)` und `flowNetwork(net, foundations, recipeBook, spec = LEGACY_WORLD)` beziehen den Pumpenhub über `ground(spec, …)` aus `terrain-access` und rechnen die Zellmitten mit `spec.cellMeters`; die lineare Pumpenkennlinie (`fluidLimits.pump`, 12-m-Hub) bleibt unverändert.
- `Factory.moveFluid` reicht `this.spec` an `flowNetwork` weiter; bestehende Aufrufer ohne `spec` behalten den Bestand.

Vertrag in `src/simulation/grid-links.ts` (A08):

- `gridLinkQuote` prüft die Regionsgrenze mit `regionOf(…, w.spec)` und misst die Entfernung mit `w.spec.cellMeters`; Kosten bleiben `grid_module: 2` plus ein Kabel je angefangene 40 m.
- `planTransfers` bleibt rein datengetrieben (unabhängig von der Weltgröße).

Vertrag in `src/simulation/production.ts` (A08):

- Erz- und Fluidquellen laufen über `ore(spec, …)`/`fluid(spec, …)` aus `terrain-access`; alle Ledger-`region`-Felder nutzen `regionOf(…, this.spec)`; Verschüttung (`spills`) nutzt `flatIndex(this.spec, …)`.
- Physische Reichweiten bleiben: Bauradius 12 m (`checkGroup`), Kabel `limits.line = 32 m` (`linkable`), Versorgungsradius 16 m (`supplyStores`), Generatorradius 64 m (`localNetworks`).

Prüfung (A08):

- Neu in `tests/integration/grid-links.test.ts`: 192 × 96 `testflat`/`testgrid` legt die Regionsgrenze auf die frühere Kartengrenze x = 95 | 96; Mast (90, 20) im Werk und Mast (100, 20) in der Ostregion liefern 20 MW echten Stromfluss (`linkFlow`, `grid().transfer`, `powered`, Kohleabbrand 99). Das direkte Kabel über 40 m bleibt `'reach'`; `gridLinkQuote` liefert `{ distance: 40, cost: { grid_module: 2, cable: 1 } }`.
- `tests/integration/grid-links.test.ts` 10 bestanden, 1 übersprungen; `tests/unit/fluids.test.ts` 32/32; `tests/integration/industrial-energy.test.ts` 5/5; `tests/unit/roads.test.ts` 10/10; `tests/integration/trains.test.ts` 18 bestanden, 1 übersprungen.
- `npm.cmd run typecheck` → grün; `npm.cmd run lint` → grün.

Nächstes Lesen: Der Abschnitt A09 in `docs/v010/A.md` (Regionale Bilanz und Fortschritt prüfen; `regionOf`, `regions`, feste Ankunftsfelder in `src/simulation`).

---

A07 erledigt am 20.12.2026 (Code lag aus Commit 3207726 vor; in diesem Durchgang nur gegen die Kriterien geprüft und belegt, nichts neu geschrieben — `src/simulation/roads.ts`, `src/simulation/freight.ts`, `tests/unit/roads.test.ts`).

Vertrag in `src/simulation/roads.ts` (A07):

- Alle Zellschlüssel der Verkehrswege stammen aus `w.spec`: `railBlocks` bildet Netz- und Blockkennungen mit `flatIndex(w.spec, 0, x, z)`, zerlegt sie mit `cellOf(w.spec, i)` und prüft Nachbarzellen gegen die Karte (`null` = kein Nachbar, kein Zeilenwechsel).
- `search` (Fahrweg- und Gleissuche) indexiert Start, Ziel und Nachbarn über `flatIndex` und baut den Weg über `cellOf` zurück — `x = width` zeigt nicht in die nächste Zeile.
- `signalled` liest das Netz der Pfadzelle über `flatIndex(w.spec, …)`.

Vertrag in `src/simulation/freight.ts` (A07):

- `holds` (Blockreservierung je Fahrt) und `redSignals` (Signalhalt) nutzen dieselben spec-Schlüssel; Nachbarzellen einer Signalzelle außerhalb der Karte werden verworfen (`filter(c => c !== null)`), nicht in die nächste Zeile gebogen.
- Warenreservierungen (`w.reserved`, `order.reservation`, `order.cargo`) bleiben unverändert Bestand; die Blockreservierung der Fahrt läuft vollständig über die spec-Schlüssel.

Prüfung (A07):

- `tests/unit/roads.test.ts` um zwei Fälle erweitert: eine Route jenseits x = 95 auf 128 × 96 (`testflat`) mit `steps = 20`, und zwei unverbundene Gleiszeilen (x 90–110 auf z 12, x 0–10 auf z 13), die zwei Netze bilden und trotz Signal in Zeile 13 unsignalisiert bleiben.
- `tests/integration/freight.test.ts` 10 bestanden, 1 übersprungen; `tests/integration/trains.test.ts` 18 bestanden, 1 übersprungen (Blockwartezeit und erneute Fahrt in „Zwei Züge auf einer Strecke wechseln sich ab“ und „zwei Züge auf Gegenstrecken …“); `tests/integration/rail-signals.test.ts` 8/8 (Signalhalt, Gegenverkehr mit Signalen, Speichern/Laden).
- `npm.cmd run typecheck` → grün; `npm.cmd run lint` → grün; komplette Suite `npm.cmd test -- --maxWorkers=2` → 129 Dateien, 916 bestanden, 21 übersprungen, 0 fehlgeschlagen.

Nächstes Lesen: Der Abschnitt A08 in `docs/v010/A.md` (Produktion und Leitungen anbinden; `src/simulation/production.ts`, `src/simulation/fluids.ts`, `src/simulation/grid-links.ts`).

---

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
- A07 (20.12.2026): typecheck, lint, roads.test.ts (10/10, 2 neue A07-Fälle), freight.test.ts (10 bestanden, 1 übersprungen), trains.test.ts (18 bestanden, 1 übersprungen), rail-signals.test.ts (8/8), komplette Suite (129 Dateien, 916 bestanden, 21 übersprungen) — Risiko: `roads.ts` nutzt `flatIndex(w.spec, …)!` an Stellen, die nur durch vorherige `w.at`-Prüfung sicher sind (außerhalb der Karte liefert `at` undefined, `road(c)` ist dann false); `redSignals` prüft Signal-Nachbarn nur noch innerhalb der Karte. Kein Code in diesem Durchgang geschrieben (nur geprüft).
- A08 (20.12.2026): typecheck, lint, grid-links.test.ts (10 bestanden, 1 übersprungen; neuer A08-Fall „echter Stromfluss über die frühere Kartengrenze“ 192 × 96 `testflat`/`testgrid`), fluids.test.ts (32/32), industrial-energy.test.ts (5/5) — Risiko: `pumpRate`/`flowNetwork` tragen `spec = LEGACY_WORLD` als Default; ein künftiger Aufrufer ohne spec auf einer Testwelt bekäme still Bestandshub. Ein Flusstest über die alte Kartengrenze (Wasser) fehlt bewusst: `testflat` hat Wasser nur bei (8, 8)–(9, 9); der A08-Nachweis läuft über den Stromfluss der Überlandleitung und die 32-m-Kabelgrenze.
- A09 (20.12.2026): typecheck, lint, regional-statistics.test.ts (6/6, 3 neue A09-Fälle auf 128 × 96 `testflat`/`testgrid`), Zielbatch Siedlung/Region/Planet/Guide 75 bestanden, 10 übersprungen — Risiko: `planet.ts` und `regional.ts` lesen Lagerstätten weiterhin aus den Bestandslisten `deposits`/`fluidDeposits` (`terrain.ts`); Testgelände hat keine Vorkommen, die Herkunftsanzeige bleibt dort leer (Thema Paket F). `game.ts` ruft `regionOf` noch ohne spec (A10).
- A10 (20.12.2026): typecheck, lint, build, controller.test.ts (9/9, 5 neue A10-Fälle), terrain-access.test.ts (7/7), komplette Suite (129 Dateien, 925 bestanden, 21 übersprungen) — Risiko: `travelPose` prüft nur die Ankunftszelle gegen die Karte, nicht Belegung durch Gebäude (dort greift weiter `restore` mit Rückfallsuche nahe dem Start); `src/persistence/schema.ts` (Spills, Position, Wegpunkte), `src/ui/logistics.ts` (viewBox 96 × 96) und `src/rendering/landscape.ts`/`guide-view.ts` rechnen noch fest mit 4 m bzw. 96 Feldern (A11/A12/A15); E2E-Läufe nicht ausgeführt.
- A11 (20.12.2026): typecheck, lint, grid-link-text.test.ts (2/2, neuer A11-Fall), map-layers.test.ts (5/5, 2 neue A11-Fälle) — Risiko: E2E `map-layers.spec.ts` erwartet weiterhin einen Klick bei ¼ der Kartenbreite auf Zelle ~24 (Bestandskarte unverändert, da viewBox dort weiter 96 × 96); die Marken an den Kartenrändern ragen mit ihrem Radius (1,2 Felder) leicht über die viewBox hinaus, die Zielfelder selbst liegen vollständig darin. `src/rendering/*` (Übersicht, Regionssicht, Lichtsäule) und `src/persistence/schema.ts` rechnen noch fest mit 4 m/96 Feldern (A12/A15).
- A12 (20.12.2026): typecheck, lint, region-view.test.ts (3/3, neuer A12-Fall), komplette Suite (129 Dateien, 929 bestanden, 21 übersprungen) — Risiko: `FactoryView` erzeugt seine `RegionView()` weiterhin mit dem Legacy-Default; zusammen mit den Treffern in `factory.ts`/`deck-rails.ts`/`groundmap.ts`/`landscape.ts`/`nature.ts` (WIDTH/DEPTH) läuft die 3D-Darstellung bis H nur mit der Bestandswelt (Paket B). `overview.spec.ts` (E2E) wurde nicht ausgeführt; die Zoomstufen der Bestandskarte sind unverändert [32 … 384].
- A13 (20.12.2026): nur Dokumentation (`docs/DECISIONS.md` D-82); Persistenz-Zielbatch 8 Dateien, 73 bestanden, 2 übersprungen — Risiko: D-82 ist „vorgeschlagen“; A15 schärft die Regel für Schema 26 auf Welten außerhalb der Bestandskarte (dokumentiert in D-82 nicht nachgetragen, sondern hier und in A15). F/G-Schemaversionen 27/28 sind Plan, nicht Code.
- A14 (20.12.2026): typecheck, lint, world-codec.test.ts (6/6 neu) — Risiko: Der Codec lehnt `terrain`-Welten mit Maßen ≠ 96 × 96 ab; synthetische Konstruktor-Tests (`world-instances.test.ts`) nutzen solche Specs weiter, sie sind aber nicht speicherbar. `testflat` bleibt bis H nur im Test erreichbar.
- A15 (20.12.2026): typecheck, lint, schema.test.ts (6/6, 3 neue A15-Fälle), Persistenz-Zielbatch 8 Dateien 73 bestanden/2 übersprungen — Risiko: Foundations-Regeln auf einer Nicht-Bestandswelt (Inhaltsversion 23 mit 512 × 512) sind noch nicht getestet; `w.work`/Gehölzstände (`stands`) sind feste Bestandskoordinaten (Paket B/F). `spills`/Wegpunkte/Position nutzen jetzt `spec`; die 3D-Darstellung liest flache Schlüssel weiter mit `WIDTH` (Paket B). `industrial-profile.test.ts` prüft jetzt Schema 27 als unbekannt und Schema 26 ohne Kopf als „Weltbeschreibung“ (Vertrag aus A15, keine gelockerte Prüfung).
- A16 (20.12.2026): lint grün, save-limits.test.ts 17 bestanden/1 übersprungen (7 neue A16-Fälle), komplette Suite siehe A17 — Risiko: Die Testablage bildet nur die von `repository.ts` genutzten IndexedDB-Wege nach (get/put, Transaktion, Abbruch); ein echtes Quota-Verhalten prüft weiterhin nur der Browser. `free(kind)` und `saveBytes()` bleiben konservativ (Obergrenzen je Eintrag), die Datei kann deutlich kleiner sein als das Budget.
- A17 (20.12.2026): Paket A abgenommen — typecheck, lint, komplette Suite (130 Dateien, 945 bestanden, 21 übersprungen), Zielbatches Bestand 65/1, Rechteck 72/1, 512 29/1, Build, E2E `save.spec.ts` + `save-limits.spec.ts` 3/3 — Risiko: E2E nur für die zwei Speicherdateien gelaufen; 3D-Darstellung, Gehölzstände und Feldwerkstatt noch im Bestandsraster (B); Foundations-Inhalt 23 auf Nicht-Bestandskarte ungetestet; D-82 und die lokale Abnahme warten auf Bestätigung.
- **Paket A (20.12.2026): bestanden (lokale Prüfung).** A01–A17 belegt; Nachweise je Schritt oben und in `docs/IMPLEMENTATION_STATUS.md` („V0.10 Living World · Paket A“). Offen: unabhängige Prüfung, persönliche Spielerabnahme, vollständiger E2E-Lauf. Paket B darf mit dem geprüften Testgelände (`testflat`, `testgrid`, Schema 26) beginnen.
- B00 (20.12.2026): typecheck, lint, twin.test.ts (B00-Fall 3,3 s; B01-Fall 11,6 s), komplette Suite (132 Dateien, 952 bestanden, 21 übersprungen) — Risiko: Der Frachtweg hat 970 Zellen; bei 969 × 5 Ticks Fahrzeit je Richtung gibt es in 18.000 Ticks genau eine Entladung (Tick 9.600). Die Nord-Linie endet im Nord-Depot (1.200 Stück); 899 Barren + 100 Platten füllen es nicht, längere Läufe als 18.000 Ticks füllen es und halten die Linie an. Der LKW ist auf volle Ladung (100 Stück) gestellt.
- B01 (20.12.2026): typecheck, lint, twin.test.ts (B01-Fall) — Risiko: `stateOf` vergleicht über `encode` und damit auch Felder, die nur mittelbar Zustand sind (z. B. `produced`, `stored`); abgeleitete Werte (`linkFlow`, `powered`, `truckPose`) werden zusätzlich geprüft. Der Vergleich liest nur, er verändert keine Welt.
- B02 (20.12.2026): typecheck, lint, sections.test.ts (5/5), komplette Suite (132 Dateien, 952 bestanden, 21 übersprungen) — Risiko: Das Modul ist noch von keinem Renderer benutzt (B03); gewählt ist 32 Felder, 16 nur als Kandidat geprüft; die Messung der Abschnittsgröße folgt in B09.
- B03 (20.12.2026): typecheck, lint, ground-sections.test.ts (2/2), groundmap.test.ts (7/7), komplette Suite (136 Dateien, 961 bestanden, 21 übersprungen) — Risiko: `landscape()` baut weiterhin Bäume, Felsen, Gräser, Station und Flächen als eine gemeinsame Dekoration (nicht abschnittsweise); die Bodenkarte ist weiterhin eine gemeinsame 1024er-Textur aus dem Bestandsraster (für die 512er-Testwelt nur grob stimmig); `measurement.ts` lädt den Boden nur einmal nach der Messkamera.
- B04 (20.12.2026): typecheck, lint, vegetation-lod.test.ts (6/6) — Risiko: Gras-Büschel-Abschnitte sind 64-m-Raster (Bestand), nicht das 32er-Bodenraster; Blütenstand/Bestand außerhalb des Bestandsrasters (`nature.ts` Gräserverteilung) bleibt unverändert legacy.
- B05 (20.12.2026): typecheck, lint, factory-sections.test.ts (1/1) — Risiko: Die Regionssicht (`RegionView`) ist gröber als das Abschnittsraster; Leitungen entstehen nur, wenn beide Enden sichtbar sind; die Siedlungshäuser (`settlement-decor.ts`) hängen weiter am Zellset, nicht an Abschnitten.
- B06 (20.12.2026): typecheck, lint, build, E2E sections.spec.ts (2/2, 6,7 s) — Risiko: `?sections=reference` und der Spielstand-Import sind Testwege ohne Menüeintrag; der E2E braucht einen frischen `npm run build`; im Referenzlauf werden alle 256 Abschnitte dauerhaft gehalten (Speicherbedarf).
- B07 (20.12.2026): typecheck, lint, twin-continue.test.ts (1/1, 6,8 s) — Risiko: Der Standortwechsel im Vergleichslauf nutzt `GroundSections` mit NullEngine, nicht den Browser; der Browserbeleg der Rückkehr steckt in B06 (Regionenreise), nicht in einem eigenen Speichern-und-Laden-E2E.
- B08 (20.12.2026): typecheck, lint, twin-outage.test.ts (3/3, 6,5 s) — Risiko: Die Siedlungen versorgen sich über Hub-Auffüllung im Testlauf (wie `two-settlements.test.ts`); eine Versorgung allein über Frachtstrecken über Abschnittsgrenzen ist nicht Teil dieses Falls.
- B09 (20.12.2026): teilweise belegt — Node-Messwerte und Rundfahrtstabilität in `docs/PERFORMANCE.md`; offen: GPU-/FPS-Messung im Browser (`npm run benchmark`, 1080p und 1.000 Gebäude), getrennte V0.9.14-Referenz, RAM-/Draw-Call-Zähler. **B09 bleibt aktiv.**
- B09 (21.12.2026, Claude): Browsermessung Edge 159/WebGPU/1080p — Referenz 300/1.000 Gebäude mittags und um Mitternacht gleichauf mit V0.9.14 (≈ 180 FPS, Bildrate begrenzt; p95-Tick ≤ 0,6 ms; 0 verworfene Ticks; +5 bis 9 Draw Calls durch Bodenabschnitte); Testwelt 512 × 512 mit 982 Gebäuden ≈ 178 FPS an Werk und Norden, Tag und Nacht, p95-Tick ≤ 0,4 ms, 0 verworfene Ticks, Abschnitte konstant 4/16. Befund JS-Heap +19 MB je Rundreise (Babylon 8.26 WebGPU hält Instanzlisten je Render-Durchgang; schon in V0.9.14, dort +0,85 MB) — behoben in `src/rendering/engine.ts`, danach +0,25 MB je Rundreise (Babylon-Caches). Review-Aufnahmen mit/ohne Abhilfe gleich. typecheck, lint, vitest 136/961, `npm run build`, E2E 110/110. Rohdaten `docs/v010/b09-messung/` — Risiko: eine GPU, ein Browser; Restanstieg 0,25 MB je Rundreise; 16er-Abschnitte nicht im Browser gemessen.
- Paket B (21.12.2026, Claude): Paketprüfung gegen `docs/v010/B.md` — B00 (zwei Betriebe, Leitung, Fracht, Vorräte getrennt), B01 (Kontrollpunkte, Negativtests Reservierung und Restzeit), B02 (Ecken, Besitzer, Sicht, Teleport, 16/32), B03 (Laden/Entfernen/Neuladen mit gleichen Kanten, gemeinsame Ressourcen), B04 (abgeernteter Bestand), B05 (Anlage über der Grenze, querender LKW, Kamerawechsel ohne Zustandsänderung), B06 (E2E Abschnittswechsel), B07, B08 (Phantomstrom, blockierter Ausgang, Reservierung, Neustart, zwei Siedlungen) und B09 erfüllt. Lücke behoben: B07 verlangte einen Browserbeleg für die Rückkehr zur weitergelaufenen Fabrik; neu in `sections.spec.ts` (Import der Referenzwelt, Reise Norden ↔ Werk, gleiche Anlagen wieder aufgebaut, Export mit fortgeschrittenem Tick und mehr Produktion; 3 × wiederholt grün). typecheck, lint, vitest 136 Dateien/962 bestanden/22 übersprungen, `sections.spec.ts` 3/3 — Risiko: B05 prüft Freigaben mit NullEngine; das WebGPU-Instanzleck aus B09 war dort unsichtbar. B01 meldet den Tick, an dem verglichen wird, der Aufrufer muss also tickweise vergleichen, um den ersten betroffenen Tick zu finden.

- C00 (21.12.2026): typecheck, lint, world-terrain.test.ts (C00-Fall), world-spec/terrain-access/terrain/terrain-east unverändert grün — Risiko: 'world' ist nur im Test erreichbar (Spielstand-Import); Bestand und Testgitter bleiben unberührt.
- C01 (21.12.2026): typecheck, lint, world-terrain.test.ts (C01-Fälle: Kanten, 128 × 96, äußere Ecke, Start/Rückkehr für vier Seeds) — Risiko: Erz/Flüssigkeit des Generators sind vorläufig die Testfelder; Dekoration und Vegetation stehen noch nicht auf dem neuen Gelände.
- C02 (21.12.2026): typecheck, lint, world-build.test.ts (3/3), industrial-foundations.test.ts (4/4) — Risiko: Fundamentbedarf erhöht den Baupreis standortbezogen (`buildCost(kind, at)`); Kostenhinweise im HUD nutzen den Standort bereits, Blaupausen- und Führungshinweise rechnen ohne Standort (Grundpreis). Grenzwerte sind vereinbarte Verträge (SLOPE_LIMIT 1,2 m, FOUNDATION_RISE 0,3 m, SPAN_GRADE 0,5, TUNNEL_RISE 4 m).
- C03 (21.12.2026): typecheck, lint, build, terrain-render.test.ts (2/2), E2E terrain.spec.ts (1/1, 20,2 s), E2E movement/sections/foundations (6/6, 49,6 s), komplette Suite (139 Dateien, 971 bestanden, 22 übersprungen) — Risiko: Bestandsdekoration, Vegetation und Siedlungshäuser bleiben auf dem alten Gelände; Brücken/Tunnel sind nur als `edgeProfile`-Hinweise abfragbar, es gibt noch keine Bauteile dafür; Paketprüfung C steht aus (Selbstprüfung).
- Paket C (21.12.2026, Claude): Paketprüfung gegen `docs/v010/C.md` — C00 (zustandslose Teilwerte, Reihenfolge egal, Seeds unterscheiden sich), C01 (Meter, gemeinsame Randknoten in globalen Koordinaten, Dreiecksteilung von `heightAt` = Boden-Mesh, 128 × 96 und äußere Ecke endlich, Start/Ankunft eben für vier Seeds), C02 (Neigung und Fundament aus der ganzen Grundfläche, Vorschau = Ausführung, Grenzwerte begründet, `edgeProfile`), C03 (Bauhöhe, Fahrzeuge, Förderstege, Kollision an `ground`) erfüllt. Lücke behoben: ein Spielstand mit Generator 'world' und unbekannter Version wurde still mit dem Gelände der Version 1 geladen; `decodeWorld` lehnt ihn jetzt ab (`tests/unit/world-codec.test.ts`). typecheck, lint, vitest 139 Dateien/972 bestanden/22 übersprungen, `npm run build`, E2E `terrain`/`movement`/`sections`/`foundations` 7/7, komplette E2E-Suite 112/112 — Risiko: Bäume, Vegetation, Niederwald und Siedlungshäuser (`settlement-decor.ts`, `coppice.ts` lesen `core/terrain` direkt) stehen auf neuem Gelände noch auf Bestandshöhen; Vegetation folgt in E01, Siedlungshäuser sind keinem Paket ausdrücklich zugeordnet. Kein Browserbeleg mit Gebäuden auf einem Hang (nur NullEngine in `terrain-render.test.ts`).


- D00 (21.12.2026): typecheck, lint, world-water.test.ts (D00-Fälle, 4 Seeds) — Risiko: Gewässer nur im Generator 'world'; Bestand/Testgitter unverändert; Uferkante einheitlich ≈ 13 % Gefälle, keine felsigen Steilufer.
- D01 (21.12.2026): typecheck, lint, world-water.test.ts (D01-Fälle), fluids.test.ts (32/32), water.test.ts (3/3) — Risiko: Wasserpumpe braucht wie im Bestand Versorgung (Generator im Umkreis bzw. Netz); Uferzellen werden durch die Böschung teurer (Fundament aus C02); Erzfelder des Generators bleiben vorläufig die Testfelder.
- D02 (21.12.2026): typecheck, lint, build, world-water.test.ts (7/7), E2E water.spec.ts (1/1, 17,7 s), E2E water/terrain/sections/movement/foundations (8/8, 1,4 min), komplette Suite (140 Dateien, 979 bestanden, 22 übersprungen) — Risiko: `ShoreView` zeichnet Flächen ohne Uferdekoration (Schilf/Kiesel bleiben Bestandsgelände); Bestandswasser bleibt zu Fuß begehbar (Bestandsregel); Brücken sind nicht Teil des Pakets, die Furt sichert die Querung; Paketprüfung D steht aus (Selbstprüfung).
- D00–D02 Sichtung (21.12.2026, Claude): Wasser stand nur in einem 7-m-Streifen um die Flussmitte (See: 36 m), das Gelände lag daneben bis ≈ 17 m (See: ≈ 45 m) bis zu 1,2 m unter dem Spiegel trocken, die Wasserfläche endete darüber frei mit 10-cm-Fugen zwischen den Zellen; die Furtschwelle lag über die ganze Talbreite (≈ 50 m je Seite) 0,25 m unter dem Spiegel; der Furtstreifen machte auf 128 × 96 auch Seezellen begehbar. Behoben in `world-terrain.ts` (`basinLevel`, Wasserzelle nach Höhe, Furt nur im Bett, Furtzelle nur im Tal) und `ShoreView`; Tests: Graben-Regressionsfall, Engpass 128 × 96, `water.spec.ts` sucht das Südufer selbst. vitest 140/980 — Risiko: Browserteil steht aus; Uferzellen dürfen bebaut werden, auch wenn eine Ecke bis 0,7 m unter dem Spiegel liegt.
- Paket D (21.12.2026, Claude): Paketprüfung gegen `docs/v010/D.md` — D00 (feste Seeds, verbundener Fluss, fester Seespiegel, fallender Flussspiegel, gleiche Werte in umgekehrter Reihenfolge, feste Rechenschritte je Abfrage), D01 (Pumpe nur auf Wasser, normaler Bau im Wasser und Pumpe an Land abgewiesen, Entnahme mit Verbraucher, alte Wasser- und Ölstellen erhalten), D02 (Erreichbarkeit von Wasser, Rohstoff und beiden Ufern für vier Seeds und den Engpass 128 × 96, Uferkante stoppt die Figur, Furt trägt, nach Laden Uferkante und Entnahme erhalten, keine Brücken angenommen) erfüllt nach den Korrekturen der Sichtung. typecheck, lint, vitest 140 Dateien/980 bestanden/22 übersprungen, `npm run build`, E2E 113/113 — Risiko: Gewässer sind schematisch (ein Fluss, ein See, eine Furt an festen Anteilen der Karte); Straßen und Bänder können den Fluss nicht queren, bis es Brücken gibt; auf sehr kleinen Karten (24 × 24) nimmt der See einen großen Teil ein.


- E00 (21.12.2026): typecheck, lint, world-biome.test.ts (2/2) — Risiko: Biome nur im Generator 'world'; Küste ist die ganze Uferzone (Flusstal/Seerand), nicht nur ein schmaler Streifen; kleine Karten tragen nicht zwangsläufig alle fünf Biome.
- E01 (21.12.2026): typecheck, lint, build, world-biome-bind.test.ts (4/4), E2E biome.spec.ts (1/1, 20,5 s), E2E biomass/foundations/movement/sections/terrain/water (9/9) — Risiko: Niederwald- und Biomenvegetation nur für Generator 'world'; `B07`-Referenzstand verlangte, dass die Auftragsmerkmale für Bestand und Testgitter die Bestandsregel behalten (`oreAt`); Biomenfarben färben im Konzeptstil auch die Bodenkarte ein.
- E02 (21.12.2026): typecheck, lint, build, world-start.test.ts (2/2), world-water/world-terrain/world-build/terrain-render/vegetation-lod (23/23), E2E biome/biomass/water/terrain/sections/movement/foundations (10/10, 1,7 min), komplette Suite (143 Dateien, 988 bestanden, 22 übersprungen) — Risiko: Startfelder nur in der Heimatregion (Ringe 4..16; auf sehr kleinen Karten ohne Platz entfällt ein Feld), Biome-Felder können in der gesperrten Nordregion liegen; keine endlichen Vorräte (Wiederholung nach F); Paketprüfung E steht aus (Selbstprüfung).
- E00–E02 Sichtung (21.12.2026, Claude): Die Biom-Bäume standen auf jeder Zelle, auch auf Erzfeldern, Niederwald-Standorten und mitten in später gebauten Maschinen; jetzt bleiben Erz- und Niederwaldzellen frei und bebaute Zellen blenden ihren Baum aus. Im Konzeptstil lag die Bodenkarte des Bestands (96 × 96, auf die neue Welt gestreckt) über den Biomfarben, Wüste und Küste waren im Bild nicht zu erkennen; das neue Gelände nutzt jetzt ein eigenes Material nur mit Korn. Neue Fälle in `tests/unit/world-biome-bind.test.ts` (6/6), Bildkontrolle im Browser (Ego- und Draufsicht an Wald, Grasland, Küste und Wüste).
- Paket E (21.12.2026, Claude): Paketprüfung gegen `docs/v010/E.md` — E00 (fünf Biome über vier dokumentierte Seeds, Küste nur im Gewässerbecken, Vorwärts- und Rückwärtsabfrage gleich, anderer Seed andere Verteilung, kleine Karte ohne Zwang), E01 (Niederwald, Vegetation und Startversorgung aus derselben Biomquelle, stabile Standort-IDs, Ernten/Verlassen/Laden/Nachwachsen im Browser, `biomass.spec.ts`, Übergänge im Bild sichtbar), E02 (Start und Ankunft: ebene Baufläche, Wasser und alle vier Materialien zu Fuß erreichbar für acht Seeds in drei Größen samt zwei Gebirgsstarts; beide Startlinien mit regulären Aktionen; Wiederholung mit endlichen Vorräten steht nach F aus) erfüllt nach den Korrekturen der Sichtung. typecheck, lint, vitest 143 Dateien/990 bestanden/22 übersprungen, `npm run build`, E2E 114/114 — Risiko: Erzfelder auf neuem Gelände im Bild nicht markiert (G01); Spielstände des Generators 'world' von vor Paket E laden nicht mehr; Bestandsdekoration (Bäume, Gräser, Erzadern, Messpfähle, Siedlungshäuser) steht auf neuem Gelände weiter auf Bestandspositionen und -höhen; E02 nach F mit endlichen Vorräten wiederholen.

- F00 (21.12.2026): DECISIONS.md D-83 geschrieben (Einheiten, Formeln, Beispiele nahe arm / fern reich, letzter Vorgang, Konkurrenz, alte unbegrenzte Vorkommen) — Risiko: Regeln gelten nur für Generator 'world'; Flüssigkeiten bleiben unbegrenzt.
- F01 (21.12.2026): typecheck, lint, deposit-book.test.ts (F01) — Risiko: Ankerfeld bestimmt ID; ändert sich die Feldlage eines Generators, ändern sich IDs (Generatorversion bleibt 1, neue Welten erst mit H).
- F02 (21.12.2026): typecheck, lint, deposit-book.test.ts (F02) — Risiko: Reservierungen leben in der Welt (nicht threadsicher, Simulation ist einsträngig); Bestand/Testgitter unbegrenzt.
- F03 (21.12.2026): typecheck, lint, world-mining.test.ts (F03), save-limits.test.ts + save-fixtures.test.ts (49 bestanden / 2 übersprungen), industrial-profile.test.ts (8/8) — Risiko: Schema 27 nur mit Weltkopf; Spielerhöhe neuer Welten −10..50 m; `deposits` nur mit Schema 27.
- F04 (21.12.2026): typecheck, lint, world-mining.test.ts (F04), world-start.test.ts (E02, 2/2) — Risiko: `empty`/`quota` sind neue Ergebnisse (Anzeige über `errors`); Bestand unverändert.
- F05 (21.12.2026): typecheck, lint, world-mining.test.ts (F05), twin-continue.test.ts (B07, 2/2) — Risiko: `job.deposit` nur auf endlichen Lagerstätten (Bestand/Testgitter ohne); Teilladung verbraucht beim Kleinminer weiter 1 Biomasse je Auftrag.
- F06 (21.12.2026): typecheck, lint, build, world-mining.test.ts (4/4), deposit-book.test.ts (2/2), planner/inspector/world-start/twin-continue, `npm run balance -- --check`, E2E biome/biomass/water/terrain/sections/movement/foundations (10/10, 2,0 min), komplette Suite (145 Dateien, 996 bestanden, 22 übersprungen) — Risiko: Kenntnisstand aus G (Erkundung) noch nicht vorgeschaltet; Lagerstätten im Browser nicht markiert; Paketprüfung F steht aus (Selbstprüfung).
- F00–F06 Sichtung (21.12.2026, Claude): Kriterien aus `docs/v010/F.md` durch die neuen Tests belegt (IDs und gemeinsamer Vorrat, Reservieren/Buchen/Freigeben mit Konkurrenz, Doppelbestätigung, Abbruch und Speicherbudget, Hand und zwei Maschinen auf einem Vorrat mit Strommangel, vollem Ausgang, Abriss, Teilladung und Neustart, Schema 27 mit Abweichungen, Reservierungen, abgelehnten unmöglichen Werten und Dateigröße, Planer- und Inspektortext); Bestand und Testgitter unverändert (Goldtest, B07, `npm run balance -- --check`). Korrigiert: Handabbau zählte `world.revision` hoch und löste damit bei jedem Schlag auch auf Bestandskarten das Neusetzen der Gebäudedarstellung, der Bodenkarte und der Biom-Bäume aus. Befund zur Entscheidung (nicht geändert): die Vorräte nach D-83 sind für eine Partie sehr klein — das Eisen-Startfeld gibt 48 Stück her (Miner I mit 60/min: unter 1 min), eine reiche Gebirgslagerstätte ≈ 150 Stück, die ganze 512 × 512-Welt 1000–1500 Stück Eisen; auf 128 × 96 gibt es außer den vier Startfeldern keine Lagerstätte. Eine eigene Transportstrecke zur fernen Lagerstätte (Spielziel der ANWEISUNG) lohnt damit nicht.
- Paket F (21.12.2026, Claude): Paketprüfung gegen `docs/v010/F.md` — F00 (D-83 mit Einheiten, Rundung, Restmenge, Rechenbeispiel nah/arm und fern/reich samt Transport, letztem Vorgang, Konkurrenz und alten unbegrenzten Vorkommen), F01 (dauerhafte IDs, gemeinsamer Vorrat über die Abschnittsgrenze, getrennte Lagerstätten, gleiche Werte nach erneutem Generieren), F02 bis F05 (siehe Sichtung), F06 (Planer und Inspektor, E02, B07 und `npm run balance -- --check` wiederholt) erfüllt. Auf Entscheidung des Auftraggebers geändert: Grundvorräte 20-fach (Eisen-Startfeld 960 Stück ≈ 16 min Miner I, reiche Lagerstätte ≈ 2000–3500 Stück) und je Ware der frühen Linie mindestens eine ferne, reiche Lagerstätte außerhalb der Nordregion, auch auf 128 × 96 (neuer Fall in `tests/unit/deposit-book.test.ts`; Tests wählen das Startfeld jetzt ausdrücklich über `oreFields`). typecheck, lint, vitest 145 Dateien/997 bestanden/22 übersprungen, `npm run build`, E2E 114/114 — Risiko: Lagerstätten im Bild nicht markiert (G01); auf Karten unter etwa 64 × 48 fehlt teils das ferne Feld; Spielstände des Generators 'world' aus E/F vor dieser Prüfung passen nicht mehr (Felder, IDs und Schnittliste geändert, Generatorversion blieb 1, Generator noch nicht im Startmenü).


