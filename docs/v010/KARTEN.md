# Kartengrößen · Qualifizierung (V0.10 H01)

Grundlage: „Kartenstufen und Freigabe“ im [Gesamtplan](../ANWEISUNG_V0.10.md) und [H01](H.md). Je Durchgang wird genau
eine Größe geprüft; nur bestandene Größen sind für „Neue Partie“ freigegeben ([maps.ts](../../src/data/maps.ts)).
Ungeprüfte oder gescheiterte größere Stufen bleiben deaktiviert.

| Karte | Raster | Kantenlänge | Stand | Seeds |
|---|---:|---:|---|---|
| Bestand | 96 × 96 | 384 m | Kompatibilitätsprüfung, unverändert | 9146 |
| Tutorial | 128 × 128 | 512 m | **freigegeben (H01a, 22.12.2026)** | 7, 3, 2, 62 |
| Klein | 512 × 512 | 2.048 m | deaktiviert — Prüfung folgt (H01b) | – |
| Standard | 1.024 × 1.024 | 4.096 m | deaktiviert — erst nach bestandener kleiner Stufe und Lastprüfung; Kante über `MAX_SIDE = 512` (A01) | – |
| Groß | 2.048 × 2.048 | 8.192 m | deaktiviert — erst nach eigenem Nachweis für Leistung, Speicher und Ladezeit; Kante über `MAX_SIDE = 512` (A01) | – |

## H01a · Tutorial 128 × 128 (22.12.2026)

**Seeds.** 7 (Wald), 3 (Wüste), 2 und 62 (Gebirgsstart — schwieriger Randfall; Startzelle liegt im Gebirge). Eine
Sonde über die Seeds 1–80 zeigte für alle 80 die E02-Eigenschaften (ebene Baufläche, trockenes Startfeld, erreichbares
Ufer, erreichbare Startfelder aller vier Materialien, mindestens fünf erreichbare Niederwald-Standorte, ebene
Ankunftszellen). Dokumentiert sind vier davon, darunter zwei Gebirgsstarts.

**Wiederholte Prüfungen je Seed.**
- E02 (`tests/integration/world-start.test.ts`, Fälle um `[128, 128, [7, 3, 2, 62]]` erweitert): alle vier Seeds bestehen; für 2 und 62 ist die Startzelle nachweislich Gebirge.
- F06/G06 (`tests/integration/kartenstufe.test.ts`, „H01a: F06 und G06 … je geprüftem Seed“): je Ware der frühen Linie mindestens eine Start- und eine ferne Lagerstätte; Planerzahlen erst nach Kenntnis (G00/G01), Handabbau bucht über dieselbe Lagerstätte ab; fernes Eisenlager per Erkundungsfahrt entdeckt, Probe genommen, Wegpunkt gesetzt, Schema 28 gespeichert und geladen — Probe, Aufdeckung, Kenntnis und Wegpunkt identisch, weitere Lager bleiben unbekannt.
- G06 im Browser (`tests/e2e/karte-128.spec.ts`, Seed 7): Karte im Maß 128 × 128, Klick auf die Ankerzelle als Wegpunkt, Erkundungsfahrt (Sichtgewinn), Scanner nennt das Lager mit Entfernung/Richtung „unprobt“, Probe mit G, Speichern, Neustart, Fortsetzen: identische Position, „Wegpunkt 1 · erreicht“, Probe und Restvorrat gleich, weiterhin unbekannte Gebiete; Laufzeit ~17 s.

**Messungen (Node, vitest, Windows; `tests/integration/kartenstufe.test.ts`, Seed 7).**

| Größe | Wert |
| --- | --- |
| Simulationsschritt p95, leere Karte (1.200 Ticks) | 0,002 ms (Maximum 0,034 ms) |
| Simulationsschritt p95, dünn besiedelt (300 Bänder) | 0,032 ms (Maximum 1,25 ms) |
| Simulationsschritt p95, dicht bebaut (1.000 Bänder, B09-Ziel) | 0,039 ms (Maximum 2,68 ms) |
| Verlorene Ticks | 0 (Uhr läuft in jedem Schritt genau um eins) |
| Spielstand dichtester Zustand (ganze Karte aufgedeckt, alle Lager an der Fördergrenze, Probe, volles Lager, Fahrzeug mit Auftrag, Wegpunkt, laufende Erkundungsfahrt) | 5.428 Bytes (5 KiB), Schema 29 |
| Ladezeit `decode` (Median aus drei Läufen) | 121,3 ms |

Alle Tick-Werte liegen deutlich unter dem B09-Ziel von 10 ms p95; der Spielstand liegt weit unter `MAX_BYTES` (5 MiB).
Die Browser-Bildrate der Tutorial-Karte ist nicht gesondert gemessen; die B09-Referenz (≈ 180 FPS, 1.000 Gebäude ≈ 180 FPS,
p95-Tick 0,5 ms) gilt für die 512er-Testwelt und die Vergleichsszenen (siehe [PERFORMANCE](../PERFORMANCE.md)).

**Grenzen und offene Punkte.**
- 5.000 und 10.000 Gebäude wurden nicht geprüft; auf 128 × 128 begrenzt das Baulimit (4.096) die Dichte, gemessen wurde das B09-Ziel von 1.000 Gebäuden.
- 1.024 und 2.048 sind nicht nur ungeprüft, sondern überschreiten `MAX_SIDE = 512` (A01) und bleiben deaktiviert.
- Die Größe ist noch nicht im Startmenü wählbar; das folgt mit H02 („Neue Partie anbieten“).
- Browser-FPS und Ladezeit im Browser (Import bis erster Abschnitt) wurden für 128 × 128 nicht eigenständig gemessen; der G06-Browserfall belegt Import und Spielbarkeit.
