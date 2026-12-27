# Zivilisation, Runde 2: Fortschritt

Auftrag: `ZIVILISATION2.md` (Pakete G0 bis G6), Zweig `zivilisation2` (von `zivilisation`, 861a4df), Arbeitsordner `IronFrontier_Zivilisation`.

**Startzeit:** 2026-12-27 17:06:33
**Ende spätestens:** 2026-12-28 01:06:33

## Zeitleiste

| Zeit | Schritt |
|---|---|
| 2026-12-27 17:06:33 | Start, Zweig angelegt, Dokumente und Code gelesen |
| 17:13 | G0: Durchlauf auf der Standardkarte gemessen, Zielwerte als Test |
| 17:22 | G1: große Lagerstätten, Kohleverbrauch, Ladefehler bei Kanistern behoben |
| 17:47 | G2 und G3: Mengen, Betonlinie, Bedarf nach Größe; neuer Durchlauf `city-run.ts` |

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

## G1 · Rohstoffe

Drei Ansätze, gerechnet auf der Standardkarte (48 Eisenlager, 192 Minerzellen, bisher 138.876 Erz, Startlager 1.344):

| Ansatz | Startlager mit vier Minern | ganze Karte bei 600 Erz/min | Bewertung |
|---|---|---|---|
| A · große endliche Lager, 75-fach | 7,0 h | 289 h | Lager bleiben ein Ort mit Vorrat; ferne sind reicher |
| B · dauerhafter Grundertrag 10/25/50 % nach dem Leeren | endlos, aber langsam | 100/40/20 Miner nötig | Heimatlager hat nur vier Zellen; die Fabrik schrumpft trotzdem |
| C · tiefere Förderung, 2/3/5-fach, 80/120/200 kW je Miner | 0,2/0,3/0,5 h | 7,7/11,6/19,3 h | verfehlt beide Ziele |

**Gewählt: A.** Damit Erkunden sich lohnt, fördern reiche Lager schneller: 60 je Minute bei 50 % Gehalt (Startfelder), 86 bei 70 %, 100 bei 80 %. Ein Startfeld hat vier Zellen und gibt höchstens 240 je Minute. Wer mehr will, geht hinaus.

- Neue Zivilisationswelten tragen die Generatorversion 4. Gelände und Orte sind gleich, ältere Welten behalten ihre Vorräte.
- Kohle im Generator: 8 MJ statt 262,5 MJ je Stück, also 7,5 Kohle je Minute und MW. Vorher brauchte ein Kraftwerk mit 20 MW fünf Kohle je Minute, Kernkraft konnte sich nie lohnen.
- Behoben: Ein Spielstand mit Kanistern im Kohlegenerator ließ sich nicht laden („Ungültiger Spielstand · Eingangsware“), Fehler aus Runde 1.
- Zeitleiste nach G1: bis Minute 71,1 (erste Stahlplatten) dieselben Zeiten wie vorher. Danach fällt die Siedlung aus, weil der von Hand gefüllte Generator am Wohnhaus leer ist. Der Durchlauf braucht ab hier Kohle per Band; das kommt mit G2.
- Der Durchlauf der ersten Vorschau (Tutorialkarte, Version 3) bleibt als Test erhalten.

## G2 · Bedienung

- Entnehmen und Einlagern in Mengen: je Ware 10, 50 oder alle. Das gibt es in Lagern, Maschinen, Depots und am Hub, nur im Zivilisationsprofil.
- Lagerausgang „Alle Waren“: gibt der nächsten Maschine, was sie braucht. Vorher blockierte die erste Ware der Liste den Ausgang.
- Die Betonlinie (ein Miner, zwei Konstruktoren) steht im Durchlauf in Minute 30,9, noch vor dem Hub. Von Hand bleiben 14 Kalksteine für Brennofen und Esse, kein Beton.
- Ein Spielstand mit 30 Kohle und 30 Kanistern im Generator lädt wieder.

## G3 · Bedarf wächst mit

Bedürfnisse beginnen mit der Größe der Siedlung, nicht mit der Forschung. Ein neues Bedürfnis ist zuerst ein Wunsch: Die Siedlung bleibt zufrieden bei ihrer Größe stehen, bis ein Vorrat für fünf Minuten da ist. Fehlt später eine Ware, fallen nur die Fachkräfte aus, die mit ihr kamen, und die Siedlung schrumpft höchstens bis zu dieser Schwelle.

| ab Einwohnern | Ware | je 100 Einwohner und Minute | über 100 |
|---:|---|---:|---:|
| 0 | Kohle · Eisenstangen | 30 · 20 | gleich |
| 20 | Beton | 30 | 10 |
| 30 | Haushaltswaren (neu: Eisenplatte) | 30 | 10 |
| 60 | Nahrung · Trinkwasser | 12 · 20 L | gleich |
| 100 | Haushaltsgeräte (neu: Kupferspule, Stahlplatte, Kabel) | – | 5 |
| 150 | Kleidung (neu: Kunststoff) | – | 6 |
| 200 | Konsumgüter | – | 4 |

- Der Hub nimmt Waren auch aus Lagern bis 16 m, wie Station und Forschungsstation.
- Strom je Einwohner: Einwohnerzahl ÷ 10 in kW (40 Einwohner 160 kW, 250 Einwohner 6,25 MW).
- Hub und Station nennen das nächste Bedürfnis, den nötigen Vorrat und was der Spieler dafür bekommt (Wachstum und Forschungen).

Neue Zeitleiste neben der vorigen, Standardkarte:

| Schritt | vorher | nach G3 |
|---|---:|---:|
| erste Lieferung an der Station | 32,2 | 26,3 |
| Versorgungshub steht | 36,4 | 32,2 |
| erste versorgte Siedlung | 42,0 | 38,0 |
| Stahlwerk läuft | 67,1 | 57,2 |
| 40 versorgte Einwohner | 61,0 | 59,0 |
| Chemie am Ölfeld läuft | 116,2 | 82,8 |
| Forschung Frachtfahrzeuge begonnen | – | 88,2 |
| erster LKW | 171,4 | **97,3** |
| erste LKW-Lieferung | 184,6 | **99,0** |
| Wartezeiten über 5 Minuten | 4 | **0** |
| Kalkstein und Beton von Hand | 580 + 290 (Tutorial) | **14 + 0** |

Der Durchlauf ist neu geschrieben (`tests/fixtures/city-run.ts`): Er baut Bandlinien und holt sein Material aus Lagern. Das Ziel „LKW vor Minute 100“ prüft `zivilisation-city-run.test.ts`.

## Annahmen

- Mengenknöpfe erscheinen nur im Zivilisationsprofil, damit Klassik und Industrieprofil unverändert bleiben.
- Die alte Vorschau (Generatorversion 3) behält ihre Bedürfnisse, ihren Kohleverbrauch und ihre Vorräte.

