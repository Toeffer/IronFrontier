# Spielstand-Fixtures

Synthetische Spielstände für Regressionstests des Speicherformats (`src/persistence/schema.ts`). Keine echten Spielerdaten: alle Dateien wurden in einer Testwelt über reguläre Befehle erzeugt (Startinventar, Sammeln, Schmelzen, Platzieren, Liefern, Folgeauftrag annehmen, `step()`-Ticks).

| Datei | Quelle | schemaVersion | Szenario |
|---|---|---|---|
| `v1-m7-running-factory.json` | Commit `ae390854` („M7 – Lokaler MVP-Release“), Schema V0.1 | 1 | Laufende Fabrik mit Generator, zwei Eisen-/Kupferlinien (Miner, Band, Schmelzer, Konstrukteur, Lager). Nach 1505 Ticks: Bänder mit Ware, Lager mit Produkten, sechs Maschinen mit laufendem Auftrag. Noch nichts geliefert. |
| `v2-020-follow-up.json` | Commit `cf860f3` („0.2.0 – Einführung, Draufsicht und Folgeaufträge“), Schema V0.2 | 2 | Gleiche Fabrik, Grundauftrag erfüllt (`won`), Folgeauftrag „Zweite Eisenlinie“ angenommen und mit Teillieferung von 5 Platten begonnen. Einführungsstatus wie im Spiel entstanden. Nach 3805 Ticks: Bänder mit Ware, Lager mit Produkten, laufende Aufträge. |

| `v4-030-phase-a.json` | Commit `6e0c4bc` („V0.3 Paket C: Rohstoffe, Forschung, Phase A“), Schema 4 | 4 | Endstand des Phase-A-Durchlaufs aus `tests/integration/phase-a.test.ts` auf Basis von `v2-020-follow-up.json`: Forschungsstation, Vermessung, Bauwesen und Kohleaufbereitung erforscht, Koks- und Betonlinie, Phase A geliefert. Danach 300 weitere Ticks, damit Bänder und Maschinen Ware tragen. Tick 6045, 20 Gebäude. |

| `v5-040-phase-b.json` | Commit `f232828` („V0.3 Paket D: Stahl, Koks, Netz, Forschung, Phase B“), Schema 5 | 5 | Endstand des Phase-B-Durchlaufs aus `tests/integration/phase-b.test.ts` auf Basis von `v4-030-phase-a.json`: Phasen A und B geliefert, 8 Technologien erforscht. Danach 300 weitere Ticks. Tick 14205, 74 Gebäude, 3 Stromleitungen. |
| `v6-050-phase-c-delivery.json` | Arbeitsstand Paket G auf Basis von `2c877b2`, erzeugt aus `tests/integration/motor-line.test.ts` | 6 | Endstand direkt vor der letzten Lieferung von 30 Elektromotoren: Phasen A und B geliefert, Phase C mit Fracht 60/60 und Kabel 100/100 geliefert, Stabilitätstest bestanden (Streak 2). Tick 36591, 182 Gebäude. Spielerposition x 121,5, z 126, Blickrichtung −π/2. |
| `v7-060-chemistry-delivery.json` | V0.4 Paket D, erzeugt aus `tests/integration/chemistry.test.ts` | 7, Inhalt 7 | Abgeschlossene V0.3-Phasen, laufende Öl-, Wasser- und Polymerproduktion, alle Chemieknoten erforscht, 40 Kunststoff und 15,5 L Brennstoff bereits geliefert. 235 Gebäude. Spieler an der Station. |
| `v8-070-electronics-contract.json` | V0.5 Paket D, erzeugt aus `tests/integration/electronics-contract.test.ts` | 8, Inhalt 9 | Chemieauftrag abgeschlossen, die fünf Elektronikforschungen erforscht, Elektronikfabrik mit Messstelle und Regler läuft, 10 von 30 Computern geliefert. 254 Gebäude. Spielerposition x 121,5, z 126, Blickrichtung −π/2. |
| `v9-080-freight-transit.json` | V0.6 Paket A1, erzeugt aus `tests/integration/freight.test.ts` mit `IRON_FRONTIER_FREIGHT_FIXTURE=1` auf Basis von `v8-070-electronics-contract.json` | 9, Inhalt 10 | Depots erforscht. Frachtdepot im Werk (Zelle 8, 10) mit 191 Stahlträgern, Frachtdepot in der Ostregion (Zelle 71, 10) mit 10 Stahlplatten und 1 Rahmen. Drei Frachtaufträge: Nr. 1 im Beladen (9 von 20 Stück), Nr. 2 auf der Rückfahrt (3 Rahmen), Nr. 3 in der Fahrt (2 Rahmen). Tick 57346, 257 Gebäude. Inventar leer, Spielerposition wie in `v8-070`. |

Alle Dateien sind rohe Ausgaben von `encode(world, pose)` ohne Nachbearbeitung. Die Testdatei `tests/integration/save-fixtures.test.ts` lädt sie.

Die V0.4-Fixture entsteht mit `$env:IRON_FRONTIER_CHEMISTRY_FIXTURE='.local/chemistry-delivery.json'` und `npm.cmd test -- tests/integration/chemistry.test.ts`.

Die V0.5-Fixture entsteht mit `$env:IRON_FRONTIER_ELECTRONICS_FIXTURE='.local/electronics-contract.json'` und `npm.cmd test -- tests/integration/electronics-contract.test.ts`. Die Datei wird danach unverändert nach `v8-070-electronics-contract.json` kopiert.
