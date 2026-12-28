# Bericht: Runde 2 „Die Fabrik darf groß werden“ (G0 bis G6)

Zweig `zivilisation2`, 27.12.2026, Beginn 17:06. Auftrag: `ZIVILISATION2.md`. Regeln in [D-101 bis D-104](../DECISIONS.md), Verlauf mit Zeiten in [FORTSCHRITT2](FORTSCHRITT2.md), Spieltest in [SPIELTEST](SPIELTEST.md).

## Ergebnis

Ein automatischer Durchlauf spielt die Standardkarte vom leeren Start bis zum ersten Reaktor, den die Stadt wirklich braucht, ohne geschenkte Waren. Der erste LKW fährt in Minute 92,7 statt 171,4. Alle Zielwerte sind erreicht, keiner wurde gesenkt.

Alles gilt nur für neue Welten im Zivilisationsprofil. Klassik, Industrieprofil und die Partien der ersten Vorschau behalten Regeln und Vorräte.

## Zeitleiste vorher und nachher

Standardkarte, Startwert 2, in Spielminuten.

| Schritt | vorher | nachher |
|---|---:|---:|
| Erste Lieferung an der Station | 32,2 | 26,1 |
| Versorgungshub steht | 36,4 | 31,5 |
| Erste versorgte Siedlung | 42,0 | 37,0 |
| Stahlwerk läuft | 67,1 | 49,1 |
| 40 versorgte Einwohner | 61,0 | 52,0 |
| Chemie am Ölfeld | 116,2 | 79,2 |
| **Erster LKW** | 171,4 | **92,7** |
| Erste LKW-Lieferung | 184,6 | 94,4 |
| Nahrung und Wasser | nicht erreicht | 161,0 |
| Haushaltsgeräte | gab es nicht | 197,4 |
| Kleidung | gab es nicht | 334,2 |
| Strom auf 34 MW ausgebaut | nicht erreicht | 566,2 |
| Aluminium und Legierung | nicht erreicht | 610,2 |
| Konsumgüter, 200 Einwohner | nicht erreicht | 818,2 |
| 250 versorgte Einwohner | nicht erreicht | 829,0 |
| **Erster Reaktor läuft** | nicht erreicht | **944,3** |

Die vollständige Zeitleiste steht in [FORTSCHRITT2](FORTSCHRITT2.md), Abschnitt G4.

## Zielwerte

| Ziel | verlangt | gemessen | Test |
|---|---|---|---|
| Eisenerz bei 600 je Minute | 20 h | 289 h (10,4 Mio. Erz) | `zivilisation-goals` |
| Startlager mit vier Minern | 5 h | 7,0 h | `zivilisation-goals` |
| Maschinen bei 40 / 100 / 400 Einwohnern | 5 / 15 / 50 | 5,1 / 16,7 / 79,6 voll ausgelastet | `zivilisation-goals` |
| Erster LKW | vor Minute 100 | 92,7 | `zivilisation-city-run` |
| Kalkstein und Beton von Hand | höchstens 100 | 14 + 0 | `zivilisation-city-run` |
| Kohle reicht bis zur Stadt | ja | 250 Einwohner in Minute 829, Feld am Werk leer um Minute 940 | `zivilisation-city-run` |
| Kernkraft lohnt sich vor dem Ende | nachweisbar | Mehraufwand nach 36 Minuten zurück; ohne Reaktor fehlt derselben Stadt nach 20 Minuten Strom | `zivilisation-nuclear`, `zivilisation-city-run` |
| Warten ohne Aufgabe | höchstens 5 min | nirgends | `zivilisation-city-run` |

Bei 40 Einwohnern ist das Ziel nur knapp erreicht. Der volle Durchlauf braucht rund 25 Minuten Rechenzeit und läuft auf Wunsch (`IRON_FRONTIER_CIV_FULL=1`). In jedem Testlauf spielt der Weg bis zum LKW, und die übrigen Werte werden am abgelegten Endstand geprüft.

## Was sich geändert hat

- **Rohstoffe (G1):** Große endliche Lager an denselben Orten. Reiche ferne Lager fördern bis zu 100 statt 60 je Minute, Erkunden lohnt sich also. Verworfen: Grundertrag nach dem Leeren und tiefere Förderung.
- **Bedienung (G2):** Entnehmen und Einlagern in Mengen (10, 50, alle). Der Lagerausgang „Alle Waren“ gibt der nächsten Maschine, was sie braucht. Eine Betonlinie steht in Minute 30.
- **Bedarf (G3):** Er wächst mit der Einwohnerzahl und bringt neue Ketten statt größerer Mengen: Haushaltswaren, Haushaltsgerät, Kleidung. Hub und Station nennen das nächste Bedürfnis und seinen Nutzen.
- **Stadt (G4):** Schlacke, Rückstand und volles Öl halten nichts mehr an. Im Depot bleibt Platz für Kanister. Mangel lässt immer 30 Einwohner übrig.
- **Große Fabriken (G5):** 8.192 statt 4.096 Gebäude. Ein Takt mit 4.096 laufenden Gebäuden braucht 1,4 statt 3,7 ms. Das Ruckeln beim automatischen Speichern (rund 1 s) ist weg. Beides hilft auch den anderen Profilen.
- **Rundgang (G6):** Miner warnen eine Stunde vor dem Ende ihres Vorkommens, volle Vorräte gelten nicht mehr als Fehler.

## Entscheidungen für den Auftraggeber

**Antworten vom 28.12.2026:** Punkt 1 angenommen. Punkt 2: Die Dauer ist gewollt. Punkt 3: Kühlstationen bekommen jetzt zuerst Wasser (D-106). Punkt 4: Kohle am Anfang, später Wärmepumpen mit eigener Produktion (D-105). Punkte 5 und 6 sind offen.

1. **D-101 bis D-104 annehmen?** Lager und Bedarf, Nebenprodukte und Stahlkosten, Gebäudegrenze, Warnungen.
2. **Dauer bis zur Kernkraft:** Rund 16 Spielstunden, davon 14 nach dem LKW. Der längste Abschnitt sind Computer, Legierung und Konsumgüter (Minute 440 bis 830). Dort arbeitet der Durchlauf in Handwerkstätten. Ist das gewollt, oder sollen diese Ketten kürzer werden?
3. **Reaktorkühlung:** Teilt sich die Kühlstation ein Wassernetz mit Höfen, bekommt sie zuletzt Wasser und der Reaktor schaltet nach einer Sekunde ab. Das Spiel meldet den Grund, der Spieler muss eine eigene Leitung legen. Ich habe die Regel nicht geändert, weil sie in allen Profilen gilt. Vorschlag: Kühlstationen zuerst versorgen.
4. **Kohle als Bedürfnis:** Die Siedler brauchen auch in der Stadt Kohle (60 je Minute bei 200 Einwohnern). Soll Strom sie ab einer Größe ersetzen?
5. **Gebäudegrenze:** 8.192 laufen beim Gehen mit 34 bis 40 Bildern je Sekunde, in der ganz herausgezoomten Draufsicht mit rund 5. Mehr geht erst, wenn die Draufsicht vereinfacht zeichnet.
6. **„Neues Spiel“ im Zivilisationsprofil?** Nach deinem Spieltest.

## Bekannte Grenzen

- Der Durchlauf kennt die Karte und plant fehlerfrei. Ein Mensch braucht länger.
- Haushaltsgeräte, Konsumgüter und einige Zutaten trägt der Durchlauf von Hand. Bleibt der Spieler weg, schrumpft die Stadt langsam, höchstens bis auf 30.
- Leere Werkbänke erscheinen als „Wartet auf Input“ in den Warnungen, in der Stadt rund 30.
- Splitter halbieren den Durchsatz eines Bandes auf rund 60 je Minute. Generatoren brennen in der Reihenfolge ihres Baus, nicht nach Entfernung oder Vorrat.
- Bildzeiten sind gemessen, während ein zweiter Lauf dieselbe Grafikkarte nutzte.

**Wunsch für neue 3D-Modelle:** Haushaltswaren, Haushaltsgerät und Kleidung haben nur eine eigene Farbe, kein eigenes Modell.

## Prüfungen nach der letzten Änderung

Der Quelltext ist seit 21:24 unverändert, alle Läufe unten sind neuer.

- `npm run typecheck`, `npm run lint`, `npm run build`: ohne Fehler.
- `npm test`: 180 Dateien, 1.277 Tests bestanden, 23 übersprungen (22 wie bisher, dazu der volle Durchlauf auf Wunsch). Im Lauf davor überschritt ein Test (E02) unter Last seine Zeitgrenze von 60 Sekunden. Einzeln brauchte er 21.
- `npm run test:e2e`: 138 von 138.
- `npm run test:playthrough`: 4 von 4.
- Voller Durchlauf vom leeren Start: bestanden, 21,5 Minuten Rechenzeit. Zwei Läufe ergaben dieselbe Zeitleiste.
- Alte Spielstände: `tests/fixtures/saves`, `siedlung.json` und `lkw.json` sind unverändert und laden.
- Kein bestehender Test wurde gelöscht, übersprungen oder aufgeweicht.

Nicht geprüft: `test:desktop`, WebGPU und die Spielerabnahme.

## Nächster Schritt

1. Den [Spieltest](SPIELTEST.md) spielen, etwa 40 Minuten, vier Abschnitte.
2. Danach die Strecke vom LKW zur Stadt nach deinen Notizen kürzen und Bedarf einstellen.
3. Ganze Werke aus gespeicherten Baugruppen setzen, damit große Fabriken weniger Handgriffe kosten.
