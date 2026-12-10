# Skalierbare Simulationsarchitektur

## Systemgrenzen und evolutionärer Umbau

Bestehende Implementierung V0.2 zuerst lesen. Erhalte getestete APIs, IDs und Daten, führe Adapter ein statt Big-Bang-Rewrite. Babylon.js ist Darstellung, nicht Quelle von Materialmengen. CPU-Simulation bleibt unabhängig von Frames, Browser, DOM und Rendering. Datenregistrierung (Items, Gebäude, Rezepte, Technologie, Energie, Transport, Region) validiert alle Querverweise beim Start. In V0.3 nur die tatsächlich benötigten Module ergänzen; Worker, Regionaggregation und Sternkarten erst bei gemessenem Bedarf beziehungsweise vorgesehenem Release.

```text
Input/UI -> Commands -> Validation -> Simulation -> Events/Snapshots -> Renderer/UI
                            |             |
                         Catalog       Save codec -> IndexedDB
                                         |
                                   Tests/diagnostics
```

## Datenvertrag (Beispiel; bestehende Namen adaptieren)

```ts
type Id = string;
type ItemId = Id;
type EntityId = string;
type Quantity = number; // sichere Ganzzahl; Fluide separat in mL, Energie in J oder definierter Ganzzahl-Unit
interface Stack { itemId: ItemId; quantity: Quantity }
interface RecipeDef { id: Id; machineId: Id; durationTicks: number; inputs: Stack[]; outputs: Stack[]; unlockId?: Id }
interface BuildingDef { id: Id; footprint: { x: number; z: number }; buildCost: Stack[]; powerW: number; portDefs: PortDef[]; assetId: Id; unlockId?: Id }
interface PortDef { id: Id; cellX: number; cellZ: number; face: 'N'|'E'|'S'|'W'; direction: 'in'|'out'|'both'; medium: 'item'|'fluid'|'power'; capacityPerTick: number }
interface Job { recipeId: Id; remainingTicks: number; reservedOutputs: Stack[]; consumedInputs: Stack[] }
interface TechnologyDef { id: Id; prerequisites: Id[]; cost: Stack[]; durationTicks: number; unlocks: Id[] }
interface WorldAddress { systemId: Id; bodyId: Id; regionId: Id; cellX: number; cellZ: number; level: number }
```

Stabile IDs, keine Anzeigezeichenketten als Schlüssel. Default-Adresse für alte Welt. Ganzzahlige Mengen, sichere Grenzen und keine NaN/Infinity; später große Mengen in segmentierten Lagern oder explizit serialisierbaren BigInt-Einheiten, nur mit Migration. Strom und Flüssigkeit getrennte Einheiten, dokumentierte Umrechnung. Jede Katalogänderung versionieren. Asset-Metadaten dürfen logische Footprints/Ports referenzieren, nicht überschreiben. Validierung: einzigartige IDs, existierende Inputs/Outputs/Unlocks, keine Technologiekreise, gültige Kosten, positive Dauer, kompatible Ports, erreichbare Rohstoffquellen, Erzeugungsrezepte ohne gratis Material außer expliziten Quellen. Rezepte mit mehreren Inputs und Outputs sind ab V0.3 generisch; Ausgabeplätze vor Start reservieren.

## Autoritative Simulation und Tick-Reihenfolge

10 Hz als bestehendes Ziel; tatsächlichen V0.2-Takt prüfen und kompatibel halten. Pro Tick stabil geordnete Commands, Topologie dirty aktualisieren, Energie budgetieren, laufende Jobs fortschreiben und abschließen, neue Jobs starten, Logistik anhand Snapshot und Reservierungen in fester Reihenfolge, Forschung/Lieferung/Statistik; später Transportankünfte vor Jobstart oder in dokumentierter Phase. Keine Bewegung eines Items über mehrere Kanten im gleichen Transferslot. Konflikte über deterministische Entity-/Port-IDs. Simulation bei Pause/Hintergrundtab anhalten; keine Offline-Produktion. Renderer interpoliert Visuals, liest begrenzte immutable snapshots/deltas. UI-Commands sind validiert und atomar. Bei Save/Laden keine abgeschlossenen Jobs doppelt buchen. RNG seeded und gespeichert, keine Uhrzeit im Simulationskern.

Invarianten: Summe Bestand + Transit + Input im laufenden Job + ausdrücklich verbrauchte/gelieferte Mengen entspricht gebuchten Quellen und Outputs unter Beachtung Rezeptumwandlung; nie negative Menge, keine Überbuchung, jede Ware hat genau einen Eigentümer. Produktionsumwandlungen als explizite Buchungsereignisse (kein naiver Summenvergleich unterschiedlicher Items). Blockierte Ausgänge stoppen Jobs ohne Verlust. Abriss erst nach gesicherter Rückgabe, ggf. ablehnen oder sichtbare Rückgewinnungskiste. Forschung und Lieferung atomar, Freischaltungen idempotent. Stromausfall pausiert Maschinen; Schwarzstart verfügbar. Mehrere Eingänge bevorzugen definierte Filter oder explizite Portregeln; keine unbegrenzten Puffer.

## Performance und Skalierung

- V0.3: Spatial hash / Rasterindex, gecachte Adjazenz, dirty graph, stabile ID-Arrays, keine all-pairs-Suche pro Tick. GPU-Instancing für statische Maschinenkomponenten/Items/Vegetation; LOD, Frustum-Culling, gemeinsame Materialien; begrenzte Partikel, keine Rigidbody-Instanz pro Item. Worker nur wenn Profiling Main-Thread-Engpass belegt.
- V0.6: Regionale Transportaufträge mit endlichen Fahrzeugkapazitäten, diskreten Abfahrts-/Ankunftsticks und Reservierungen. Eindeutige Eigentumsübertragung Depot -> Fracht -> Zieldepot. Transportdauer unabhängig von Kamera.
- V0.9: Genau eine autoritative Simulationsrepräsentation pro Region. Zunächst aktive Region detailliert; entfernte Regionen weiter mit gleicher Kernlogik ohne Rendering, danach optional gemessene aggregierte Betriebsmodelle. Aggregation nur bei validiertem Modell, das Kapazität, Inputs, Outputbackpressure, Energie, laufende Jobs und Transport berücksichtigt. Kein idealisierter kostenloser Durchsatz bei leeren Inputs. Tick-Grenze beim Wechsel; vollständiger Checkpoint mit Puffern, Slot-/Jobzustand, Restzeit und Buchungsledger; entweder exakte Wiederherstellung oder dokumentierte verlustfreie Abbildung mit Recovery-Puffer. Test aktiv↔fern in beiden Richtungen. Bei unklarer Konsistenz zunächst detailliert headless bleiben.
- V2.0/V3.0: Netzwerk aus Regionen, Himmelskörpern und Sternsystemen. Event-Queue für Transporte, planbare begrenzte Aktualisierungsfrequenzen, feste Reihenfolge gleichzeitiger Ereignisse. UI aggregiert, aber keine zweite Materialbuchhaltung. Keine Simulation jeder Galaxienoberfläche; instanziierte Orte bei Bedarf.

Benchmarks als Ziele: V0.3 300 Gebäude inklusive 220 Bandzellen, 200 sichtbare Items, 1.000 Deko-Instanzen: 1080p High, median ≥60 FPS; Stress 1.000 Gebäude: Medium median ≥30 FPS. CPU-Simulationsschritt p95 möglichst ≤5 ms bei Standardfixture, <100 ms als absolute Tickfrist. V0.6 mindestens 2 Regionen, V0.9 10 Regionen, V2.0 5 Himmelskörper und V3.0 10 Systeme als zunächst synthetische Fixtures; messen statt Zielgarantie. Separat Median/p95 Framezeit, Tickzeit, Drawcalls, Objektzahl, Speicher und Engine-Modus protokollieren; Headless-Software-Renderer kein RTX-5060-Beleg.

## Save, Migration und Distribution

Versionierte Save-Hülle (`schemaVersion`, `contentVersion`, `worldGeneratorVersion`, `tick`, `seed`, `nextIds`, Zustand, Einstellungen separat). Releaseversion ist nicht Schema-Version. Baseline-Fixtures anonymisiert aus Testspielständen; niemals echte Nutzersaves ohne Zustimmung ins Repository. Migrationen n→n+1 rein, deterministisch und getestet; vor Migration Originalexport und Backup. IDs nur durch dokumentierte Mapping-Tabelle ändern; unbekannte Inhalte nicht still entfernen. Erst validieren, dann live übernehmen; fehlerhafte oder neuere unbekannte Saves ohne Änderung ablehnen. Stabile Datenserialisierung, Limits für Importgröße/Tiefe, keine Ausführung von Text. Speicherkapazität bei größeren Welten messen. IndexedDB Transaktionen, Export/Import, Backup; keine Serverdaten. Service Worker aktualisiert Assets separat, niemals Saves löschen; atomarer Versionswechsel, kein Mischbetrieb inkompatibler Assets. Offline-Start nach vollständigem Cache auf demselben Origin testen.

## Tests und Engineering-Gates

Unit: Rezepte, Materialtransaktionen, Unlock-DAG, Stromzuordnung, Topologie, Portrotation, Statistik. Integration: 10.000 Ticks gleiche Inputs => gleicher serialisierter Zustand, Jobpause und Save mitten im Transport, Abriss bei vollem Inventar, volles Lager, Rezeptwechsel, Ketten- und Migrationsfixture, validierte Datentabellen. E2E: Spielstart, Bauen, Interaktion, Forschung, Abschlussziel, Reload, Export/Import, Renderer-Fallback, Offline. Browserautomation kann Logik mit Testhooks prüfen; Pointer-Lock und echte GPU zusätzlich manuell prüfen. Testhooks nur Dev/Test. Typecheck, Lint, Vitest, Playwright, Build; existierende Befehle nutzen oder dokumentieren. Keine Checks entfernen, um Grün zu erzwingen.
