# Balancebericht

Stand 0.2.0, 10.12.2026. Die Zahlen stammen aus `src/data/catalog.ts` und `src/data/follow-up.ts`. Spielzeiten gibt es bisher nur aus automatisierten Läufen.

## Gemessene Spielzeiten

| Lauf | Ergebnis |
|---|---|
| `npm run test:playthrough`: frisches Spiel bis zur Schlusslieferung, Edge, 10.12.2026 | 6,3 min. Ein Testskript mit optimalen Eingaben spielt, kein Mensch. |
| Menschlicher Erstspieltest | **offen** |
| Rückmeldung des Auftraggebers laut Masterplan | Der MVP ist „schnell durchgespielt“. |

## Kernwerte 0.2.0

| Wert | Stand |
|---|---|
| Raten je Maschine | Miner 30 Erz/min, Schmelzer 30 Barren/min, Konstruktor 15 Platten, 30 Stangen oder 60 Draht pro Minute |
| Logistik | Band 60/min, Lager 300 Stück, Maschinenpuffer 20 je Warenart, Durchgangslager 100 |
| Strom | Generator 40 MW. Verbrauch: Miner 5 MW, Schmelzer und Konstruktor je 4 MW. Beide Startlinien zusammen brauchen 26 MW. |
| Startinventar | 80 Platten, 45 Stangen, 30 Draht |
| Lieferziel | 60 Platten, 30 Stangen, 60 Draht |
| Folgeaufträge | 30 P + 30 R, dann 60 R + 120 W, dann 90 P + 90 R + 180 W |
| Erzkapazität | 2 Eisen- und 2 Kupferzellen, also höchstens 60 Eisen- und 60 Kupfererz pro Minute |

## V0.3-Hypothesen (ungeprüft)

- Die Erstspielzeit soll 3–5 h betragen. Das ist eine Hypothese, kein Pflichtwert.
- Die Referenzlinie mit 5 Motoren/min braucht 60 Eisenerz, 30 Kohle (nur für Koks) und 25 Kupfererz pro Minute. Das ist die gesamte Eisenkapazität von 0.2.0; zusätzliche Felder sind vorgeschlagen (D-04). Das Pflichtziel von mindestens 1 Motor/min braucht etwa ein Fünftel davon.
- Die Ziel- und Forschungsmengen aus `TECHNOLOGY_TREE.md` und `V0.3_INDUSTRIAL_REVOLUTION.md` sind Startwerte. Nach dem ersten Spieltest wird hier mit Begründung festgehalten, was sich ändert.

## Gemessene Motorenlinie (Paket E, Simulation)

`tests/integration/motor-line.test.ts` baut Phase C ab dem Ende von Phase B nur mit Spielbefehlen auf. Gemessen wird die Simulation, keine Spielzeit eines Menschen.
- Ein Stahlwerk liefert 20 Stahl/min, also 10 Platten/min. Ein Motor braucht 3 Platten, die Linie ist damit stahlbegrenzt bei 10/3 ≈ 3,33 Motoren/min.
- Gemessen sind 2 aufeinanderfolgende 5-min-Fenster mit je 50/3 Motoren ±1. Die Statistik zeigt für „Motor montieren“ 3,33/min ±0,2.
- Für 5 Motoren/min nennt der Planer 1,5 Stahlwerke, also ein zweites. Der Stabilitätstest von Phase C verlangt nur 1 Motor/min.
- Die Schlacke wird zu Zuschlag verarbeitet und eingelagert, damit das Stahlwerk nicht stehen bleibt.

## Im Spieltest zu erfassen

Grundlage ist `MASTER_GAME_DESIGN.md`, die Daten bleiben lokal ohne Telemetrie:
- Zeit bis zum ersten Miner, zur ersten Platte, zum Lieferziel und in V0.3 zum ersten Stahl, zum ersten Motor und zum Abschluss.
- Anzahl der Fehlplatzierungen.
- Leerlaufphasen ohne sinnvolle Entscheidung.
- Gründe für einen Abbruch.
- Verständnis von Anschlüssen, Rezepten und Folgeaufträgen.

Getestet werden sowohl ein neuer Spieler als auch der Einstieg mit einem bestehenden Spielstand.
