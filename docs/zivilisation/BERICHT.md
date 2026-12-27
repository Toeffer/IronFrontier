# Bericht: erster Umbau „Zivilisation“ (Z0 bis Z6)

Zweig `zivilisation`, 27.12.2026, 12:29 bis 15:35. Auftrag: Teil 2 von `ZIVILISATION.md`. Regeln in [D-100](../DECISIONS.md), Entwurf in [ENTWURF](ENTWURF.md), Verlauf mit Zeiten in [FORTSCHRITT](FORTSCHRITT.md), Spieltest in [SPIELTEST](SPIELTEST.md).

## Ergebnis

Unter „Neue Welt“ gibt es das Regelprofil **Zivilisation · Siedler als Kunden (Vorschau)**. Darin versorgt die Fabrik eine Siedlung am Werk, und die Siedlung gibt **Fachkräfte** zurück. Versorgte Einwohner schalten Forschung frei und beschleunigen sie. Ein automatischer Durchlauf spielt eine neue Partie vom leeren Start bis zur ersten LKW-Lieferung, ohne geschenkte Waren. Alte Spielstände und die Profile Klassik und Industrie laden und spielen wie bisher. Ausnahme ist der Text aus Befund 8, siehe unten.

## Zeitleiste vorher und nachher

Gemessen mit `tests/integration/zivilisation-run.test.ts` (Tutorialkarte, Startwert 7), in Spielminuten.

| Schritt | Vorher (Industrieprofil) | Nachher (Zivilisation) |
|---|---:|---:|
| Erste Lieferung an der Station | 32,2 | 32,2 |
| Siedlung gegründet | nach 28 anderen Forschungen, darunter Elektronik und Schienen | 36,4 |
| Erste versorgte Siedlung | ebenso | 42,0 |
| 40 Fachkräfte, Forschung +40 % | gibt es nicht | 61,0 |
| Stahlwerk läuft | nicht gespielt | 67,1 |
| Chemie (Kautschuk, Kanister) | nicht gespielt | 107,2 |
| Erster LKW | nach „Rechentechnik“, mit Batteriezellen | 158,4 |
| Erste LKW-Lieferung | ebenso | 167,4 |

Die Spalte „vorher“ ist nach der ersten Lieferung aus den Forschungsdaten gerechnet, nicht gespielt.

Wartezeiten über 5 Minuten im Durchlauf: 10,2 min auf die Ware der ersten Lieferung (unverändert seit vorher), 5,2 min auf fünf voll versorgte Minuten, 8,3 min auf 40 Einwohner, 5,4 min auf 45 Stahlträger. Der Durchlauf arbeitet nacheinander, ein Spieler baut in dieser Zeit weiter. Echte Zeit kostet die Handarbeit: 580 Kalkstein und 290 Beton von Hand, weil der Durchlauf keine Betonlinie baut.

Mehrfach gebraucht: die Eisenlinie (dreimal umgestellt), Kalkstein von Hand (viermal), Koks (fünfmal hinübergetragen).

## Was umgesetzt ist

- **Z0:** Entwurf, D-100, eigenes Regelprofil (Inhaltsversion 25), Durchlauf-Gerüst.
- **Z1 Waren müssen ankommen:** Station und Forschung nehmen nur aus Lagern bis 16 m und aus dem Inventar. Schnellreise geht nur mit höchstens 50 Teilen im Inventar.
- **Z2 Frühe Siedlung:** Die Siedlung kommt nach zwei Forschungen. Sie braucht zuerst Kohle und Eisenstangen, Nahrung und Wasser erst später.
- **Z3 Siedlung gibt zurück:** Fachkräfte als Schwelle und Tempo der Forschung. Die Einmalaufträge entfallen in diesem Profil.
- **Z4 Transport zur richtigen Zeit:** Einfacher LKW aus Stahl und Kautschuk, er fährt mit Brennstoffkanistern. Kautschuk aus Leichtöl und Salz. Fahrweg für 1 Beton je Feld.
- **Z5 Energie zählt:** Genutzte Leistung neben Stufe 1 in Station und Statistik. Der Hub zieht 1 kW je Einwohner. Kohlegeneratoren verbrennen Kanister, wenn die Kohle ausgeht.
- **Z6 Rundgang:**
  - Test auf Erreichbarkeit und Zweck jeder Forschung, jedes Gebäudes und jeder Ware.
  - Befund 8 behoben.
  - Kanisterrezepte gibt es nur noch im Zivilisationsprofil. Neu ist ein Rezept aus raffiniertem Brennstoff.
  - Generatoren warnen, bevor der Brennstoff ausgeht.
  - Die Zielzeile nennt im Zivilisationsprofil Siedler statt Chemieauftrag.
- **Gefunden im vollen e2e-Lauf:**
  - Rückschritt aus Z2: Alte Stände verlangten für den planetaren Auftrag einen Hub am Werk, und das Regionsmenü zeigte drei Siedlungen. Behoben, die Heimatsiedlung zählt nur im Zivilisationsprofil.
  - Vorbestehender Fehler: Ein Doppelklick auf „Neues Spiel“ erzeugte die Welt zweimal, der zweite Start nahm die Maus. Er schlug auch auf dem Stand vor Z0 fehl und ist behoben.

## Entscheidungen für den Auftraggeber

1. **D-100 annehmen?** Die Siedlung gibt Fachkräfte zurück. Verworfen sind Abgaben als Währung und Arbeitskräfte als Maschinenbesatzung.
2. **Siedlerbedarf am Anfang:** 4 Kohle und 2 Stangen je 100 Einwohner und Minute statt 10 und 5. Mit 10 und 5 hungerte die Siedlung bei Minute 145, als die Heimatlager leer waren.
3. **Gesenkte Stahlkosten auf dem Weg zum LKW** (126 statt über 200 Stahlteile) und der Fahrweg für 1 Beton. Sonst reichen die Heimatlager nicht bis zum LKW.
4. **Heimatlager nach etwa 90 Minuten leer:** Ist das der gewollte Druck zum LKW, oder sollen sie größer sein?
5. **Kanister im Kohlegenerator** statt eines eigenen Dieselgenerators. Das spart ein neues 3D-Modell.
6. **Befund 8 gilt in allen Profilen:** Nach Phase C steht über dem offenen Chemieauftrag nur „Alle Phasen abgeschlossen“, ohne „Freies Spiel“. Die Meldung nach der letzten Lieferung lautet „… abgeschlossen · Chemieauftrag offen“. Das ist eine Textänderung auch für alte Stände.
7. **Soll „Neues Spiel“ im Zivilisationsprofil starten?** Heute bleibt es beim Industrieprofil.
8. **Grenze von 4.096 Gebäuden:** Vorschlag unten.

## Grenze von 4.096 Gebäuden

Gemessen am 27.12.2026 auf dem Entwicklungsrechner, ohne Browser. Standardkarte (1024 × 1024), Grenzen nur im Messlauf angehoben. Gebaut wurden Lager mit Ausgang und je sechs Bänder dazwischen, ohne Strom, also im Leerlauf. Der Messlauf ist nicht eingecheckt.

| Gebäude | davon Bänder | Simulation je Takt | Spielstand | Speichern | Laden |
|---:|---:|---:|---:|---:|---:|
| 1.004 | 752 | 0,17 ms | 0,16 MB | 28 ms | 0,98 s |
| 4.100 | 3.077 | 1,26 ms | 0,62 MB | 33 ms | 1,23 s |
| 10.006 | 7.492 | 3,11 ms | 1,52 MB | 36 ms | 1,11 s |
| 20.007 | 14.972 | 6,29 ms | 3,04 MB | 44 ms | 1,19 s |

Was begrenzt:
- **Simulation:** Sie wächst gleichmäßig mit, rund 0,3 ms je 1.000 Gebäude und Takt. Bei 10 Takten je Sekunde sind 20.000 Gebäude im Leerlauf 6 % eines Kerns. Laufende Maschinen und Bänder unter Last sind nicht gemessen. Bänder brauchen im Industrieprofil Strom, und das Verkabeln tausender Linien (4 Anschlüsse je Mast) sprengte den Messlauf.
- **Spielstand:** Ein Gebäude kostet tatsächlich etwa 150 Byte, 20.000 passen in 3 MB. Die Bauprüfung rechnet aber mit dem schlimmsten Fall: etwa 520 Byte je Band und 2,4 KB je Lager, mit 1 MiB Reserve. Mit 5 MiB ist darum heute schon bei rund 8.000 Bändern oder 1.700 Lagern Schluss, nicht erst bei 4.096 Gebäuden.
- **Laden:** Etwa 1,1 s, fast nur das Erzeugen der Karte. Die Zahl der Gebäude spielt kaum eine Rolle.
- **Bild:** Nicht gemessen. Ein Spielstand über 4.096 Gebäuden lässt sich im Spiel nicht öffnen.

Vorschlag:
1. Die Grenze für neue Welten auf 20.000 Gebäude heben und den Spielstand auf 16 MiB.
2. Die Bauprüfung mit der tatsächlichen Größe rechnen statt mit dem schlimmsten Fall, etwa geschätzt aus dem letzten Speichern.
3. Vorher zwei Messungen: eine Fabrik unter Last (Strom, laufende Maschinen) und das Bild im Browser mit 20.000 Gebäuden, über einen Testschalter, der die Ladegrenze aufhebt.
4. Danach, wie in `ZIVILISATION.md` vorgesehen: ganze Werke aus gespeicherten Baugruppen setzen.

## Prüfungen nach der letzten Änderung

Geprüft am 27.12.2026, 15:07 bis 15:33, auf dem Stand 8e5f300:
- `npm run typecheck`: ohne Fehler.
- `npm run lint`: ohne Fehler.
- `npm test`: 173 Dateien, 1.243 Tests bestanden, 22 übersprungen. Darin der Durchlauf und der Erreichbarkeitstest.
- `npm run build`: ohne Fehler.
- `npm run test:e2e`: 138 von 138 in Edge.
- Alte Spielstände: `tests/fixtures/saves` ist seit dem Ausgangsstand unverändert. Die 30 Testdateien, die diese Stände laden, bestehen (177 Tests, 6 übersprungen).

Nicht geprüft: `test:playthrough`, `test:desktop`, WebGPU und die Spielerabnahme.

Unterwegs gefunden:
- Der erste volle e2e-Lauf nach Z6 fand vier Fehler. Ein Rückschritt aus Z2 (Heimatsiedlung in alten Ständen) war die Ursache für zwei davon, die doppelte Überschrift aus Befund 8 für einen.
- Der vierte Fehler (Doppelklick) schlug schon vor Z0 fehl.
- Alle vier sind behoben. Kein Test wurde gelöscht, übersprungen oder aufgeweicht. Zwei Erwartungen sind geändert: `complete.spec.ts` (Befund 8, jetzt strenger) und `fluids.test.ts` (zwölf statt elf Fluidrezepte, Planerwahl bei Alternativen).

## Gemessen und menschliches Urteil

Gemessen:
- Zeitleiste und Wartezeiten des Durchlaufs.
- Erreichbarkeit und Zweck aller Forschungen, Gebäude und Waren.
- Speichern und Laden im Durchlauf: Der Stand kommt gleich zurück und läuft zwei Minuten gleich weiter.
- Alte Stände über die bestehenden Tests in `tests/fixtures/saves`.
- Genutzte Leistung am Ende des Durchlaufs: 1.790 kW von 28,4 MW (6,3 % von Stufe 1).

Angesehen, aber nur von mir:
- Siedlerfenster, Zielzeile, Statistik und Warnliste im laufenden Spiel (Edge ohne Fenster, 1280 × 720).

Nicht gemessen, das braucht einen Menschen:
- Macht es Spaß?
- Fühlen sich die Siedler wie Kunden an?
- Ist der Bedarf zu hoch oder zu niedrig?
- Nervt die 16-m-Regel?
- Ist der LKW zur richtigen Zeit gekommen?
- Wird Kernkraft später gebraucht? Der Durchlauf endet beim ersten LKW.
- Klang und Bild der neuen Anzeigen.

## Vorschlag für den nächsten Lauf

1. Den Spieltest auswerten ([SPIELTEST](SPIELTEST.md), 30 Minuten) und den Bedarf danach einstellen.
2. **Entnahme in Mengen:** „Entnehmen“ nimmt heute alles. Mit einer Menge baut der Durchlauf, wie ein Spieler, eine Betonlinie statt 580 Kalkstein von Hand.
3. **Nach dem LKW:** Nahrung und Wasser (Forschung „Wasser und Nahrung“), dann Konsumgüter. Den Durchlauf bis zu 100 Fachkräften verlängern und die Zeitleiste messen.
4. **Energie weiterführen:** Bedarf je Einwohner und Werk so wählen, dass Kernkraft vor 200 Fachkräften nötig wird, und einen Durchlauf bis zum ersten Reaktor.
5. Die Gebäudegrenze nach dem Vorschlag oben anheben.
