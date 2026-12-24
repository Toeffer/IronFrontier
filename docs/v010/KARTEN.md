# Kartengrößen · Qualifizierung (V0.10 H01)

Grundlage: „Kartenstufen und Freigabe“ im [Gesamtplan](../ANWEISUNG_V0.10.md) und [H01](H.md). Je Durchgang wird genau
eine Größe geprüft; nur bestandene Größen sind für „Neue Partie“ freigegeben ([maps.ts](../../src/data/maps.ts)).
Ungeprüfte oder gescheiterte größere Stufen bleiben deaktiviert.

| Karte | Raster | Kantenlänge | Stand | Seeds |
|---|---:|---:|---|---|
| Bestand | 96 × 96 | 384 m | Kompatibilitätsprüfung, unverändert | 9146 |
| Tutorial | 128 × 128 | 512 m | **freigegeben (H01a, 22.12.2026)** | 7, 3, 2, 99 |
| Klein | 512 × 512 | 2.048 m | **freigegeben (H01b, 22.12.2026)** | 7, 4, 65, 135 |
| Standard | 1.024 × 1.024 | 4.096 m | **freigegeben (H01c, 22.12.2026)** | 2, 15, 33, 73 |
| Groß | 2.048 × 2.048 | 8.192 m | deaktiviert — H01d nicht bestanden (Speicherbudget); Kante über `MAX_SIDE = 1.024` | – |

Seit dem 23.12.2026 legt „Neue Welt“ Generatorversion 3 mit festen Felsen ([D-92](../DECISIONS.md)) und einem Wasserfall am See ([D-93](../DECISIONS.md)) an. Startwerte, Gelände und
Vorkommen sind gleich. Die Messwerte unten stammen aus Version 1. Der Aufbau der Felsen kostet je Welt einmalig rund 1 s bei
Standard, 0,25 s bei Klein und 0,05 s beim Tutorial.

## H01a · Tutorial 128 × 128 (22.12.2026)

**Seeds.** 7 (Wald), 3 (Wüste), 2 und 99 (Gebirgsstart — schwieriger Randfall; Startzelle liegt im Gebirge). Eine
Sonde über die Seeds 1–80 zeigte für alle 80 die E02-Eigenschaften (ebene Baufläche, trockenes Startfeld, erreichbares
Ufer, erreichbare Startfelder aller vier Materialien, mindestens fünf erreichbare Niederwald-Standorte, ebene
Ankunftszellen). Dokumentiert sind vier Startwerte, darunter zwei Gebirgsstarts. 99 ersetzt seit D-89 den Startwert 62.

**Wiederholte Prüfungen je Seed.**
- E02 (`tests/integration/world-start.test.ts`, Fälle um `[128, 128, [7, 3, 2, 99]]` erweitert): alle vier Seeds bestehen; für 2 und 99 ist die Startzelle nachweislich Gebirge.
- F06/G06 (`tests/integration/kartenstufe.test.ts`, „H01a: F06 und G06 … je geprüftem Seed“): je Ware der frühen Linie mindestens eine Start- und eine ferne Lagerstätte; Planerzahlen erst nach Kenntnis (G00/G01), Handabbau bucht über dieselbe Lagerstätte ab; fernes Eisenlager per Erkundungsfahrt entdeckt, Probe genommen, Wegpunkt gesetzt, Schema 28 gespeichert und geladen — Probe, Aufdeckung, Kenntnis und Wegpunkt identisch, weitere Lager bleiben unbekannt.
- G06 im Browser (`tests/e2e/kartenstufe.spec.ts`, Seed 7): Karte im Maß 128 × 128, Klick auf die Ankerzelle als Wegpunkt, Erkundungsfahrt (Sichtgewinn), Scanner nennt das Lager mit Entfernung/Richtung „unprobt“, Probe mit G, Speichern, Neustart, Fortsetzen: identische Position, „Wegpunkt 1 · erreicht“, Probe und Restvorrat gleich, weiterhin unbekannte Gebiete; Laufzeit ~17 s.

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
- Stand H01a; die größeren Stufen stehen unten, die Auswahl im Startmenü kam mit H02.
- Browser-FPS und Ladezeit im Browser (Import bis erster Abschnitt) wurden für 128 × 128 nicht eigenständig gemessen; der G06-Browserfall belegt Import und Spielbarkeit.

## H01b bis H01d · 512, 1.024 und 2.048 (22.12.2026)

**Seeds.** Klein: 7 (Wald), 4 (Wüste), 65 und 135 (Gebirgsstart). Standard: 2 (Wald), 15 (Wüste), 33 und 73
(Gebirgsstart). Sie ersetzen seit D-89 die Startwerte 3 und 15 sowie 1 und 14. Die Startprüfung `startProblem` (ebene Baufläche, alle elf Rohstoffe, Rohöl und Wasser zu Fuß
erreichbar) besteht für 128 × 128 mit den Seeds 1–200, für 512 mit 1–40, für 1.024 und 2.048 mit je 1–30.
Seit D-89 verlangt sie außerdem je zwei Eisen- und Kupferzellen am Start ohne Betonfundament. Das erfüllen 77 von 100
Startwerten auf 128, 47 von 50 auf 512 und 24 von 30 auf 1.024.

**Wiederholt je Seed.** F06/G06 in `tests/integration/kartenstufe.test.ts`, E02 für alle Größen in
`tests/integration/world-start.test.ts`, G06 im Browser je Größe in `tests/e2e/kartenstufe.spec.ts`, Start aus dem Menü
mit Ich-Ansicht, Karte und Draufsicht bis zur ganzen Karte in `tests/e2e/new-world.spec.ts`.

**Messungen (Node, vitest; Tick-Werte als p95 in ms für 0 / 300 / 1.000 Bänder).**

| Größe | Tick p95 | Dichtester Stand | Laden (`decode`) |
|---|---|---:|---:|
| 128 | 0,003 / 0,040 / 0,047 | 4.558 Bytes | 12 ms |
| 512 | 0,002 / 0,043 / 0,052 | 10.939 Bytes | 22 ms |
| 1.024 | 0,003 / 0,045 / 0,072 | 24.522 Bytes | 61 ms |
| 2.048 | 0,003 / 0,072 / 0,111 | 64.810 Bytes | 244 ms |

Kein Tick lag über 4,2 ms, das B09-Ziel sind 10 ms p95.

**Messungen im Browser (WebGL 2, Profil Low, leere Welt).**

| Größe | Start aus dem Menü | Karte öffnen | Ich-Ansicht | Draufsicht, ganze Karte |
|---|---:|---:|---:|---:|
| 512 | 0,7 s | 33 ms | 179 FPS, p95 6,1 ms | 179 FPS, p95 6,2 ms |
| 1.024 | 2,6 s | 48 ms | 178 FPS, p95 6,1 ms | 179 FPS, p95 6,1 ms |

**Warum 2.048 gesperrt bleibt.** Die Aufdeckung wird je Zeile als Läufe gespeichert. Eine ganz aufgedeckte Karte ist
klein (65 KB). Bei einer stark zerklüfteten Aufdeckung ergibt die Rechnung aber bis zu 7,2 MiB und damit mehr
als den ganzen Spielstand von 5 MiB; 1 MiB ist dafür reserviert (D-81). Bei 1.024 sind es rechnerisch höchstens etwa
1,6 MiB. Dieser Wert setzt ein Muster voraus, das mit 24 m Sichtweite nicht entsteht. Für 2.048 braucht es zuerst ein
kompakteres Format.

**Grenzen.**
- 5.000 und 10.000 Gebäude sind nicht speicherbar, das Baulimit beträgt 4.096. Gemessen wurden 1.000.
- Bildraten in dicht bebauten großen Welten sind nicht gemessen; die B09-Szene mit 1.000 Gebäuden auf 512 × 512 gilt als Referenz.
- Die Planetenkarte hat keinen Zoom. Auf 1.024 deckt ein Bildpunkt zwei bis drei Zellen ab, Wegpunkte landen entsprechend grob.
- Tutorial reicht nach Rohstoffmenge für die Fabrik bis zu den LKW, nicht für den ganzen Technologiebaum. Startwert 7 auf Klein hat weniger Kohle (5.544) als der ganze Baum braucht (8.958). Seit 0.11.5 weist „Neue Welt“ bei beiden Größen darauf hin ([D-99](../DECISIONS.md)).
