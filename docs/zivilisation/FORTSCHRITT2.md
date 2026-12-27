# Zivilisation, Runde 2: Fortschritt

Auftrag: `ZIVILISATION2.md` (Pakete G0 bis G6), Zweig `zivilisation2` (von `zivilisation`, 861a4df), Arbeitsordner `IronFrontier_Zivilisation`.

**Startzeit:** 2026-12-27 17:06:33
**Ende spätestens:** 2026-12-28 01:06:33

## Zeitleiste

| Zeit | Schritt |
|---|---|
| 2026-12-27 17:06:33 | Start, Zweig angelegt, Dokumente und Code gelesen |
| 17:13 | G0: Durchlauf auf der Standardkarte gemessen, Zielwerte als Test |

## G0 · Ausgangswerte

Der bisherige Durchlauf läuft jetzt auch auf der Standardkarte (`civilizationRun('standard')`): Die Startfelder liegen dort gleich um den Start, nur um 448 Zellen versetzt. Öl, Salz, Kohle und fernes Eisen haben eigene Orte.

Zeitleiste vorher, Standardkarte, Startwert 2, Regeln vom Stand 861a4df:

| Spielminute | Schritt |
|---:|---|
| 32,2 | erste Lieferung an der Station |
| 36,4 | Versorgungshub steht |
| 42,0 | erste versorgte Siedlung |
| 61,0 | 40 versorgte Einwohner |
| 67,1 | Stahlwerk läuft |
| 99,2 | 95 Beton von Hand |
| 100,6 | Heimatlager Eisen und Kohle leer, Miner abgebaut |
| 116,2 | Chemie am Ölfeld läuft |
| 135,5 | Forschung Frachtfahrzeuge |
| 171,4 | erster LKW |
| 184,6 | erste LKW-Lieferung |

Wartezeiten über 5 Minuten: 10,2 (Ware für die erste Lieferung), 5,2 (fünf versorgte Minuten), 8,3 (40 Einwohner), 5,4 (45 Stahlträger). Danach endet der Durchlauf.

Die Befunde 1 bis 4 aus dem Auftrag sind damit bestätigt. `tests/integration/zivilisation-goals.test.ts` hält die Zielwerte für Rohstoffe und Bedarf fest, vorerst als `it.fails`: Sie sind heute nachweislich nicht erfüllt.

## Annahmen

