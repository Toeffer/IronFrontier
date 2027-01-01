# Fabrik auf dem runden Planeten: Fortschritt

Auftrag: `designpilot/leben/KUGEL.md` im Zweig `zweiter-planet`. Zweig hier: `kugel-welt`, abgezweigt von `integration` (0.12.3), nicht gepusht, nicht in `main`.

| Paket | Inhalt | Stand |
|---|---|---|
| K0 | Vergleich der Bauraster | erledigt 01.01.2027, D-114 |
| K1 | Rechnen auf der Kugel | erledigt 01.01.2027, `src/core/sphere.ts`, 14 Tests mit zwei Radien |
| K2 | Welttyp mit dem Gelände von Planet 2 | offen |
| K3 | Spieler und Kamera | offen |
| K4 | Darstellung: Boden, Himmel, Wasser, Bewuchs, Gebäude auf der Kugel | offen |
| K5 | Neue Welt, Eisenlinie, Speichern, Laden | offen |
| K6 | Karte, Wegpunkte, zweite Fabrik, Straße über die Naht | offen |

Tiere, Züge über Nähte und der Weltraumfahrstuhl folgen danach.

## Annahmen

- **Vorlage ist Planet 2** (R = 1.630 m), nicht mehr der „Lebende Planet“ aus dem Auftrag. So hat es der Auftraggeber am 01.01.2027 festgelegt.
- **Abgezweigt von `integration`** statt von `main`, weil dort der neueste geprüfte Stand liegt.
- Bis zur Abnahme startet „Neues Spiel“ weiter auf der bisherigen Karte. Die Kugel erscheint unter „Neue Welt“ als „Planet (Vorschau)“.
