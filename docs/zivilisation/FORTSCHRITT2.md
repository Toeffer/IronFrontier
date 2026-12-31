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
| 20:34 | G5: Messung unter Last, 8.192 Gebäude, schnellerer Takt; Stadtregeln D-102 bis D-104 |
| 20:58 | G4: Durchlauf erreicht den ersten Reaktor |
| 21:17 | Fund: Der Reaktor schaltet nach einer Sekunde ab; eigene Kühlleitung |
| 22:12 | G4: voller Durchlauf vom leeren Start bis zum Reaktor, 944,3 Spielminuten |
| 22:15 | `test:e2e` 138 von 138 |
| 22:22 | G6: Warnungen, Listen, Spieltest und Spielstände |
| 22:31 | `npm test`: 1.277 bestanden, 23 übersprungen |
| 23:18 | `test:playthrough` 4 von 4; zweiter voller Durchlauf bestanden, gleiche Zeitleiste |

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

## G4 · Von der Siedlung zur Stadt

Der Durchlauf spielt jetzt vom leeren Start bis zum ersten nötigen Reaktor, auf der Standardkarte und ohne geschenkte Waren. Gemessen mit `IRON_FRONTIER_CIV_FULL=1`, Zeiten in Spielminuten, ohne die Forschungsbeginne:

| Spielminute | Schritt |
|---:|---|
| 17,5 | Feldwerkstatt und erste Teile von Hand |
| 18,0 | erste automatische Eisenplatte |
| 24,3 | zweite Eisenlinie mit Stangen, Kupferlinie |
| 26,1 | erste Lieferung an der Station |
| 26,6 | Forschungsstation läuft |
| 30,1 | Betonlinie läuft |
| 31,5 | Versorgungshub steht · 10 Siedler kommen an |
| 37,0 | erste versorgte Siedlung · 15 Einwohner |
| 38,4 | Kohlekraftwerk läuft |
| 42,4 | Haushaltswaren laufen |
| 43,8 | Wohnhaus steht |
| 49,1 | Stahlwerk 1 läuft |
| 52,0 | 40 versorgte Einwohner · Forschung +40 % |
| 53,7 | Stahlwerk 2 läuft |
| 55,8 | Ölförderung begonnen |
| 72,1 | Stromleitung zum Ölfeld |
| 79,2 | Chemie am Ölfeld läuft |
| 81,8 | erster Kautschuk, erste Kanister |
| 92,7 | Fahrweg Ölfeld–Werk · 116 Zellen |
| 92,7 | erster LKW |
| 94,4 | erste LKW-Lieferung am Werk |
| 99,4 | Kraftwerk 2 läuft |
| 108,2 | Stahlwerk 3 läuft |
| 131,5 | Wasserleitung · 154 Teile |
| 154,2 | Außenposten Salz |
| 161,0 | Nahrung und Wasser · 65 Einwohner |
| 181,1 | Werkstatt für Motoren |
| 197,4 | Haushaltsgeräte laufen |
| 244,5 | Kraftwerk am Ostfeld schont die Kohle am Werk |
| 323,9 | Kunststoff kommt per LKW |
| 334,2 | Kleidung läuft |
| 353,9 | Außenposten Quarz |
| 361,7 | Außenposten Schwefel |
| 405,2 | Seltene Erden geholt |
| 453,8 | Halbleiter laufen |
| 566,2 | Kraftwerk am Ostfeld · 34 MW |
| 610,2 | Aluminium und Legierung laufen |
| 818,2 | Konsumgüter laufen · 200 Einwohner |
| 829,0 | 250 versorgte Einwohner |
| 854,5 | Außenposten Uranerz |
| 934,4 | Reaktor gebaut |
| 944,3 | erster Reaktor läuft |
| 959,3 | Kohle aus dem Osten für die Siedler |
| 995,2 | Stadt mit Reaktor versorgt · 200 Einwohner |

Kein Warten über 5 Minuten im ganzen Lauf. Gehen und Hantieren zählen seit diesem Paket nicht mehr als Warten.

Neue Zeitleiste neben den vorigen:

| Schritt | vorher (861a4df) | nach G3 | nach G4 |
|---|---:|---:|---:|
| erste Lieferung an der Station | 32,2 | 26,3 | 26,1 |
| erste versorgte Siedlung | 42,0 | 38,0 | 37,0 |
| Stahlwerk läuft | 67,1 | 57,2 | 49,1 |
| 40 versorgte Einwohner | 61,0 | 59,0 | 52,0 |
| erster LKW | 171,4 | 97,3 | **92,7** (mit höheren Stahlkosten) |
| Nahrung und Wasser | nicht erreicht | nicht erreicht | 161,0 |
| 250 versorgte Einwohner | nicht erreicht | nicht erreicht | 829,0 |
| erster Reaktor läuft | nicht erreicht | nicht erreicht | **944,3** |

**Kohle.** Das Feld am Werk (93.600 Stück) reicht bis Minute 940. Ein Ostkraftwerk ab Minute 244 streckt es. Der Reaktor wird wirklich gebraucht: Dieselbe Stadt ohne ihn hat nach 20 Minuten zu wenig Strom. Mit ihm bleibt das Netz voll versorgt, und die Kohle aus dem Osten geht an die Siedler.

**Kernkraft lohnt sich.** Bei gleicher Leistung (netto 18,73 MW) braucht Kohle 140,5 Stück Rohstoff je Minute, Kernkraft 5,0. Der Bau kostet 5.458 statt 566 Rohstoffe. Der Mehraufwand ist nach 36 Minuten zurück (`zivilisation-nuclear.test.ts`).

**Lücken, die der Durchlauf fand, und was daraus wurde:**

| Lücke | Lösung |
|---|---|
| Volle Schlacke hält das Stahlwerk an, voller Rückstand den Kunststoff, ein volles Öl die Raffinerie (kostete rund 12 Minuten bis zum LKW) | D-102 |
| Volles Depot nimmt keine Kanister mehr, die LKW stehen | D-102, 100 Plätze frei |
| Ein Stromausfall löscht die Siedlung aus | D-102, 30 Einwohner bleiben |
| Ein Vorkommen geht ohne Warnung zu Ende | D-104 |
| Volle Vorräte stehen als Fehler in den Warnungen | D-104 |
| Der Reaktor lief an und schaltete nach einer Sekunde ab: Höfe und Aufbereitung am selben Wassernetz trinken zuerst | eigene Pumpen und Leitung im Durchlauf, keine Regel geändert, siehe Bericht |
| Die Kohle der Siedler endet mit dem Feld am Werk | Band aus dem Osten im Durchlauf |

## G5 · Große Fabriken

Messwelt: laufende Schmelzen und Konstruktoren mit vollen Bändern und Strom (`tests/fixtures/load-world.ts`). Jeder Wert dreimal, während nebenher ein zweiter Lauf Blender und Browser nutzte. Angaben als Median / 95-%-Wert je Simulationsschritt.

| Gebäude | vorher | nach der Änderung |
|---:|---:|---:|
| 1.000 | 0,9 / 3,9 ms | 0,23 / 0,9 ms |
| 4.096 | 3,7 / 17 ms | 1,4 / 6,0 ms |
| 8.192 | 7 / 33 ms | 1,8–2,1 / 8,3–9,9 ms |

- Ursache: In der laufenden Sitzung gebaute Gebäude hatten ihre Felder in wechselnder Reihenfolge. `build()` legt sie jetzt immer gleich an. Das gilt für alle Profile und ändert keine Regel.
- Spielstand mit 8.192 Gebäuden: 1,33 MB, Schreiben 50–60 ms, Lesen rund 90 ms.
- Automatisches Speichern ruckelte auf der Standardkarte rund eine Sekunde, weil die Welt jedes Mal neu berechnet wurde. Jetzt rund 30 ms.

Bild im Browser (1920×1080, Fabrik im Blick, Grafikkarte mit dem zweiten Lauf geteilt), Median / 95-%-Wert:

| Gebäude | beim Gehen | Übersicht, ganz herausgezoomt |
|---:|---:|---:|
| 1.000 | 12,6–16,7 / 29 ms | 42–50 ms |
| 4.096 | 16,7 / 20,9 ms | rund 118 ms |
| 8.192 | 25–29 / 38–50 ms | rund 215 ms |

**Grenze: 8.192 Gebäude, Leitungen und Netze** in Welten der Generatorversion 4, sonst weiter 4.096. Beim Gehen bleibt das Bild bei 34 bis 40 Bildern je Sekunde. Mehr trägt die Messung nicht: Die Übersicht fällt bei 8.192 schon auf rund 5 Bilder je Sekunde. Die Platzprüfung rechnet mit der tatsächlichen Größe des Spielstands, die Dateigrenze liegt dort bei 32 MiB.

## G6 · Rundgang

- **Warnungen:** Die Statistik zeigt jetzt dieselben Warnungen wie Karte und Spielbild. Eine Maschine, deren Ausgang ins Leere führt, warnt weiter.
- **Stromnetz:** In Stadtwelten steht eine Zeile je Kraftwerksart und Zustand statt 40 einzelner Zeilen.
- **Warenlisten:** Haushaltswaren, Haushaltsgerät und Kleidung standen auch in den Auswahllisten von Klassik, Industrieprofil und alter Vorschau. Behoben.
- **Netzlast:** Sie folgt jetzt jeder Siedlung einzeln. Vorher blieb sie alt, wenn eine Siedlung so viel wuchs wie eine andere schrumpfte.
- **Tote Waren:** Keine. Brennelement, Infrastrukturmodul, Netzmodul und Versorgungspaket haben kein Rezept, das sie verbraucht, aber je einen Zweck (Reaktor, Terminal, Netzkopplung, Hub).
- **Spieltest:** [SPIELTEST](SPIELTEST.md) ist neu, mit `siedlung-2.json`, `lkw-2.json` und `stadt.json`. Die beiden Stände aus Runde 1 laden weiter. Ein Test prüft alle fünf.
- **Angesehen im laufenden Spiel:** Statistik, Warnungen, Hub, Station und Reaktor in der Stadt.
- Die Befunde stammen zum Teil aus einer unabhängigen Durchsicht des Quelltexts (sieben Punkte, alle behoben).

## Annahmen

- Mengenknöpfe erscheinen nur im Zivilisationsprofil, damit Klassik und Industrieprofil unverändert bleiben.
- Die alte Vorschau (Generatorversion 3) behält ihre Bedürfnisse, ihren Kohleverbrauch und ihre Vorräte.
- Mangel senkt die Einwohnerzahl nicht unter 30. Vorher konnte eine Siedlung ganz aussterben.
- Ein volles Nebenprodukt hält in Welten der Version 4 keine Anlage an: Schlacke fällt weg, Rückstand und das volle Öl der Raffinerie (solange das andere noch Platz hat) werden abgefackelt (D-102).
- Stahlkosten für Ölpumpe, Raffinerie, Chemieanlage und Güterdepot sind für Version 4 neu festgelegt (`cityCosts`, D-102), höher als in der ersten Vorschau.
- Im Depot bleibt immer Platz für 100 Kanister Treibstoff, damit eine Lieferung den LKW nicht aussperrt.
- Der Durchlauf arbeitet nach Plan und kennt alle Orte. Ein Mensch braucht länger; die Zeiten sind Vergleichswerte.
- Der volle Durchlauf dauert rund 25 Minuten Rechenzeit und läuft nur mit `IRON_FRONTIER_CIV_FULL=1`. In jedem Testlauf prüft ein Test die Zielwerte am abgelegten Endstand.
