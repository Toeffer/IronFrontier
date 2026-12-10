# Spielstand-Fixtures

Synthetische Spielstände für Regressionstests des Speicherformats (`src/persistence/schema.ts`). Keine echten Spielerdaten: alle Dateien wurden in einer Testwelt über reguläre Befehle erzeugt (Startinventar, Sammeln, Schmelzen, Platzieren, Liefern, Folgeauftrag annehmen, `step()`-Ticks).

| Datei | Quelle | schemaVersion | Szenario |
|---|---|---|---|
| `v1-m7-running-factory.json` | Commit `ae390854` („M7 – Lokaler MVP-Release“), Schema V0.1 | 1 | Laufende Fabrik mit Generator, zwei Eisen-/Kupferlinien (Miner, Band, Schmelzer, Konstrukteur, Lager). Nach 1505 Ticks: Bänder mit Ware, Lager mit Produkten, sechs Maschinen mit laufendem Auftrag. Noch nichts geliefert. |
| `v2-020-follow-up.json` | Commit `cf860f3` („0.2.0 – Einführung, Draufsicht und Folgeaufträge“), Schema V0.2 | 2 | Gleiche Fabrik, Grundauftrag erfüllt (`won`), Folgeauftrag „Zweite Eisenlinie“ angenommen und mit Teillieferung von 5 Platten begonnen. Einführungsstatus wie im Spiel entstanden. Nach 3805 Ticks: Bänder mit Ware, Lager mit Produkten, laufende Aufträge. |

Beide Dateien sind rohe Ausgaben von `encode(world, pose)` ohne Nachbearbeitung. Die Testdatei `tests/integration/save-fixtures.test.ts` lädt beide.
