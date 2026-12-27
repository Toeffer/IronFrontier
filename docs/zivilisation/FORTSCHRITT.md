# Zivilisation: Fortschritt des ersten Umbaus

Auftrag: `ZIVILISATION.md` Teil 2 (Pakete Z0 bis Z6), Zweig `zivilisation` (von `design/labor-modelle`, a637140), Arbeitsordner `IronFrontier_Zivilisation`.

**Startzeit:** 2026-12-27 12:29:32
**Ende spätestens:** 8 Stunden nach der Startzeit.

## Zeitleiste

| Zeit | Schritt |
|---|---|
| 2026-12-27 12:29:32 | Start, Zweig angelegt, Dokumente und Code gelesen |
| 12:41 | Z0: Entwurf, D-100, Profil „Zivilisation“ (Inhaltsversion 25), Durchlauf bis zur Forschungsstation |
| 12:44 | Z1: Waren müssen ankommen (Station, Forschung, Schnellreise) |
| 12:48 | Z2: frühe Siedlung am Werk |
| 13:03 | Z3: Siedlung gibt zurück (Fachkräfte) |
| 13:33 | Z4: einfacher LKW mit Kanistern und Kautschuk, Durchlauf bis zur ersten LKW-Lieferung |
| 13:41 | Z5: Energie zählt (genutzte Leistung, Stufe 1, Kanister im Kohlegenerator, Hublast mit Einwohnern) |
| 13:55 | Z6 Teil 1: Erreichbarkeit und Zweck, Befund 8, Kanister nur im Zivilisationsprofil |
| 13:59 | Z6 Teil 2: Zielzeile im Zivilisationsprofil, Aufnahmen aus dem laufenden Spiel |
| 14:31 | Z6 Teil 3: Brennstoff knapp, Rückschritt Heimatsiedlung in alten Ständen, Befund-8-Überschrift |
| 14:38 | Spieltest-Spielstände, Messung der Gebäudegrenze |
| 15:07 | Doppelklick auf „Neues Spiel“ erzeugte die Welt zweimal (vorbestehend) |
| 15:33 | Schlussprüfung: typecheck, lint, npm test (1.243), build, test:e2e 138 von 138; Bericht und Projektdokumente nachgetragen |

### Z6 · Rundgang

Zu prüfen danach:
- `tests/unit/zivilisation-reachability.test.ts`: Im Zivilisationsprofil ist aus Rohstoffen jede Forschung, jedes Gebäude, jede Ware und jedes Fluid erreichbar. Jede Ware und jedes Fluid hat einen Verbraucher: ein Rezept, Baukosten, Forschung, Fahrzeug, Brennstoff, Siedlerbedarf oder Region (Terminal, Überlandleitung, Versorgungspaket). Herstellende Gebäude haben ein Rezept. Die Aufträge der Station zählen nicht, denn das Zivilisationsprofil zeigt sie nicht.
- Fachkräfte-Schwellen steigen entlang der Voraussetzungen nie ab.
- Befund 8: Nach der letzten Phase heißt die Überschrift unter dem offenen Auftrag nur „Alle Phasen abgeschlossen“. „· Freies Spiel“ kommt erst dazu, wenn kein Auftrag mehr offen ist. Die Meldung nach der letzten Lieferung nennt den offenen Auftrag („Chemieauftrag offen“). `tests/e2e/complete.spec.ts` erwartete den alten Text und prüft jetzt Chemieauftrag und Überschrift, ohne „Freies Spiel“. Der erste Entwurf nannte den Auftrag in der Überschrift noch einmal. Das war doppelt, und `electronics-contract.spec.ts` fand dadurch zwei Überschriften.
- Rückschritt aus Z2, gefunden im ersten vollen e2e-Lauf: Die Heimatsiedlung stand in der gemeinsamen Liste der Siedlungsregionen. Alte Stände verlangten dadurch einen Hub am Werk für den planetaren Auftrag, und das Regionsmenü zeigte drei Siedlungen. Jetzt gilt `settlementRegionsOf(w)`, das Werk zählt nur im Zivilisationsprofil (`tests/unit/zivilisation-legacy.test.ts` mit `v23-240-planetary-goal.json`).
- Vorbestehender Fehler, behoben: `new-world.spec.ts` „Neues Spiel bleibt nach Doppelklick …“ scheiterte auch auf dem Ausgangsstand vor Z0 (eigener Arbeitsbaum, gleicher Rechner). Ursache: Beide Klicks eines Doppelklicks kommen an, bevor das Erzeugen beginnt. Die Welt wurde zweimal erzeugt, und der zweite Start nahm die Maus. Jetzt nimmt `afterNote` keinen zweiten Start an, solange einer aussteht.
- Brennstoff (Fluid) hatte im Zivilisationsprofil keinen Zweck. Neu: „Raffinierten Brennstoff abfüllen“ im Chemiewerk, 20 L Brennstoff + 2 Eisenplatten → 4 Kanister. Aus Schweröl direkt sind es 2 Kanister je 20 L. Die zweite Raffinerie lohnt sich also, ist aber keine Pflicht.
- Die Kanisterrezepte gibt es nur im Zivilisationsprofil. Seit Z0 bot das Chemiewerk sie auch in Industrie- und Altpartien an, und der Planer listete Kanister, die dort niemand braucht.
- Kohlegenerator: Das Fenster zeigt die Kanister. Der Notstart nimmt Kohle oder Kanister. Der Hinweis „Brennstoff fehlt“ kommt nicht mehr, solange Kanister im Generator liegen.
- Generator läuft leer (Z4-Fund 2): Im Zivilisationsprofil meldet ein laufender Generator „Brennstoff knapp“, wenn sein Vorrat bei voller Leistung keine 2 Minuten mehr reicht. Die Meldung steht in Warnzeile und Warnliste, mit Hinweis. Sein Zustand bleibt „Liefert Strom“, Lampen und andere Profile ändern sich nicht (`tests/integration/zivilisation-energy.test.ts`).
- Zielzeile oben links: Im Zivilisationsprofil stand nach der ersten Lieferung „Chemieauftrag · Kunststoff 0/100 …“, obwohl das Profil keine Aufträge zeigt. Jetzt: „Siedler · 70 Einwohner · 70 Fachkräfte · Siliziumverarbeitung ab 80“.

Rundgang im laufenden Spiel (Spielstand vom Ende des Durchlaufs, Edge headless, 1280 × 720): Siedlerfenster, Zielzeile, Statistik mit Stromnetzen und Warnungen angesehen.
- Siedlerfenster: Siedlung, Fachkräfte, nächste Schwelle, Energiezeile und Weg zum nächsten Brennstoff sind lesbar. „Stufe 1 28,39 MW“ las sich wie eine Zahl und heißt jetzt „Stufe 1: 28,39 MW“.
- Warnungen am Ende des Durchlaufs: Die Raffinerie im Westen steht („Fluidausgang blockiert“), weil dem Kautschukwerk das Salz ausging und das Leichtöl sich staut. Damit steht auch das Kanisterwerk. Die Warnliste nennt Grund und Abhilfe. Das ist bestehende Spielmechanik und bleibt so.
- Fünf Schmelzer ohne Strom stehen am erschöpften Heimatfeld. Der Durchlauf baut sie nicht ab.

Leerlauf im Durchlauf: Der Durchlauf arbeitet nacheinander, ein Spieler arbeitet nebeneinander. Die Wartezeiten über 5 Minuten (40 Einwohner 8,3, 45 Stahlträger 5,4, fünf volle Minuten 5,2) füllt ein Spieler mit Bauen. Die Handarbeit ist dagegen echte Zeit: 580 Kalkstein und 290 Beton von Hand (84,8 → 99,2 und vor dem Fahrweg). Eine Betonlinie spart sie. Der Durchlauf baut keine, weil „Entnehmen“ alles aus dem Lager nimmt und das Inventar (500) dann voll ist.

### Z5 · Energie zählt

Zu prüfen danach:
- Die genutzte Leistung ist die Summe des versorgten Netzbedarfs. Ein Kraftwerk ohne Verbraucher zählt 0, ein laufender Schmelzofen 100 kW.
- Der Versorgungshub zieht 10 kW und 1 kW je Einwohner. Bei 40 Einwohnern sind es 50 kW.
- Kohlegeneratoren nehmen im Zivilisationsprofil auch Brennstoffkanister. Kohle geht vor. Im Industrieprofil lehnen sie Kanister weiter ab.
- Stufe 1 ist 1.361 W/m² · π · R². Das sind 28,4 MW auf der Tutorialkarte und 7,27 GW auf der großen Karte.
- Anzeige im Siedlerfenster und in der Statistik: „Energie · genutzt … · Stufe 1 … · … %“, darunter der nächste Brennstoff.
- Tests: `tests/integration/zivilisation-energy.test.ts` (4 Tests); der Durchlauf prüft genutzte Leistung > 0 und < Stufe 1.
- Betroffen: `src/data/civilization.ts`, `src/simulation/world.ts` (Brennstoffe, Last), `production.ts`, `objectives.ts` (Hublast), `planet.ts`, `src/app/game.ts`.

Durchlauf nach Z5: Die Zeitleiste ist gleich wie nach Z4 (erste versorgte Siedlung 42,0, erster LKW 158,4, erste LKW-Lieferung 167,4). Am Ende nutzt die Partie 1.790 kW von 28.391 kW, also 6,3 % von Stufe 1. Wartezeiten über 5 Minuten bleiben: Ware für die erste Lieferung (10,2), fünf voll versorgte Minuten (5,2), 40 Einwohner (8,3), 45 Stahlträger (5,4).

### Z4 · Transport zur richtigen Zeit

Zu prüfen danach:
- Im Zivilisationsprofil kostet der LKW 4 Stahlträger, 4 Stahlplatten und 4 Kautschuk. Er verbrennt einen Brennstoffkanister je angefangene 100 Wegfelder. „Alle Waren“ lässt die Kanister im Depot.
- Züge und das Industrieprofil bleiben bei Batteriezellen (`tests/integration/zivilisation-freight.test.ts`).
- Kanister füllt das Chemiewerk aus Schweröl und Eisenplatten.
- Der Fahrweg kostet 1 Beton.
- Einlagern in ein Lager mit Ausgabe nimmt nur die Ausgabeware.
- Der frühe Siedlerbedarf sinkt auf 4 Kohle und 2 Stangen je 100 Einwohner und Minute.
- Betroffen: `src/simulation/freight.ts`, `regional.ts`, `objectives.ts` (Einlagern), `src/data/civilization.ts`, `catalog.ts`, `src/app/game.ts` (LKW-Kosten im Routenfenster).
- Der Durchlauf speichert am Ende, lädt und läuft zwei Minuten gleich weiter.

Zeitleiste nachher (Durchlauf, Spielminuten):

| Spielminute | Schritt |
|---:|---|
| 61,0 | 40 versorgte Einwohner · Forschung +40 % |
| 64,6 | Koksofen läuft (zweiter Kohleminer) |
| 67,1 | Stahlwerk läuft (zweite Eisenlinie, Koks von Hand hinübergetragen) |
| 70,4 | Forschung Fluidtechnik |
| 99,7 | Forschung Ölförderung (dazwischen Stahl und 95 Beton von Hand) |
| 100,6 | erschöpfte Miner abgebaut (Eisen und Kohle am Werk ausgefördert) |
| 107,2 | Chemie im Westen läuft: Ölpumpe, Raffinerie, Kautschuk- und Kanisterwerk |
| 107,8 | erster Kautschuk, erster Brennstoffkanister |
| 114,7 | 70 Eisenerz von Hand aus dem Osten |
| 124,5 | Forschung Frachtfahrzeuge |
| 158,4 | Fahrweg West–Werk (104 Felder) und erster LKW |
| 165,7 | erster LKW fährt ab (Westkohle, Kanister aus dem Westdepot) |
| 167,4 | erste LKW-Lieferung am Werk (Kohle über ein Band in den Hub) |

Wartezeiten über 5 Minuten: 5,4 min auf 45 Stahlträger. Länger als jede Wartezeit ist die Handarbeit:
- 29 Minuten zwischen Fluidtechnik und Ölförderung, davon 190 Kalkstein von Hand.
- 34 Minuten zwischen Frachtfahrzeugen und LKW: 390 Kalkstein von Hand und 104 Felder Fahrweg.

Mehrfach gebraucht: die Eisenlinie (dreimal umgestellt), der Kalkstein von Hand (viermal), der Koks (fünfmal hinübergetragen).

Durchlauf-Funde (gemessen):
1. **Die Heimatlager sind nach etwa 90 Minuten leer.** Das Eisenfeld am Werk gibt 1 344 Erz her (Fördergrenze 2 688 × 50 %), das Kohlefeld ebenso viel. Bis dahin hat der Hub rund 300 Stangen gehortet, der Rest ging in Gebäude und Stahl. Danach kommt Eisen nur noch zu Fuß aus dem Osten (75/12), Kohle aus dem Westen (9/12). Darum sind die Stahlkosten auf dem Weg zum LKW gesenkt (Annahme unten).
2. **Biomassegeneratoren laufen still leer.** Ohne Nachlegen fielen bei Minute 70 Forschungsstation und Hub aus (Fachkräfte 0). Der Durchlauf ersetzt den Generator durch das Kohlenetz. Für Z6: Warnung, bevor ein Generator leer ist.
3. **„Entnehmen“ nimmt alles.** Aus dem Betonlager kamen 220 Beton und füllten das Inventar (500 Teile). Die Betonlinie wurde darum wieder abgebaut und Beton von Hand gemacht. Für Z6 oder später: Entnahme in Mengen.
4. **Die Raffinerie hat keine Warenanschlüsse**, das Kanisterrezept stand im Z0-Entwurf dort. Es ist ins Chemiewerk gezogen. Jedes Chemiewerk nimmt sein Öl am ersten Fluideingang; das stand nirgends im Spiel.
5. **Ein Kohlegenerator reicht im Westen nicht** (1 060 kW Last). Das zweite Chemiewerk wurde abgeworfen („Abgeworfen (Priorität 5)“), zwei Generatoren laufen.

### Z3 · Siedlung gibt zurück

Zu prüfen danach: Versorgte Einwohner sind Fachkräfte. Eine Siedlung zählt, sobald sie fünf volle Minuten in Folge versorgt war. Spätere Forschungen brauchen eine Mindestzahl Fachkräfte (z. B. Wohnraum 10, Frachtfahrzeuge 40, Polymere 60, Zivilindustrie 150, planetare Koordination 400). Jede Fachkraft beschleunigt die Forschung um 1 %, höchstens um 100 %. Die einmaligen Aufträge entfallen im Zivilisationsprofil. Die Station zeigt dafür die Siedlungen, die Fachkräfte und die nächste Schwelle („Alle Phasen abgeschlossen“ erscheint dort nicht mehr). Das Forschungsfenster nennt den Grund: „Braucht N versorgte Einwohner, du hast M“. Betroffen: `src/simulation/objectives.ts`, `settlement.ts`, `world.ts`, `src/app/game.ts`; Test `tests/integration/zivilisation-return.test.ts`.

Zeitleiste nachher (Durchlauf, Spielminuten):

| Spielminute | Schritt |
|---:|---|
| 42,0 | erste versorgte Siedlung · 15 Einwohner |
| 47,2 | Forschung Wohnraum (braucht 10 Fachkräfte) |
| 49,7 | Forschung Kohleaufbereitung |
| 52,3 | Forschung Stromnetz |
| 52,6 | Wohnhaus und Kohlegenerator stehen, Wohnraum 70 |
| 61,0 | 40 versorgte Einwohner · Forschung +40 % |

Wartezeiten über 5 Minuten: 10,2 min auf die erste Lieferung (Z0, unverändert), 5,2 min auf fünf versorgte Minuten, 8,4 min auf das Wachstum von 15 auf 40. Die beiden letzten sind gewollt: Der Spieler kann in der Zeit den Westen erkunden. Mehrfach gebraucht: die Eisenlinie (Platten und Stangen im Wechsel, dreimal umgestellt) und der Kalkstein von Hand (30 + 60). Beides ist ein Kandidat für Z6: eine zweite Eisenlinie oder ein Kalksteinminer früher.

Durchlauf-Fund: Ein Strommast hat nur 4 Anschlüsse. Der Mast an der Forschungsstation ist mit Generator, Labor, Kohleminer und Hub voll, das Wohnhaus bekommt ein eigenes Netz mit dem Kohlegenerator.

### Z2 · Frühe Siedlung

Zu prüfen danach: Im Zivilisationsprofil steht der Hub auch in der Heimatregion. Er kommt mit „Siedlungsdienste“ (braucht nur „Bauwesen“), und 10 Siedler kommen an. Sie brauchen Kohle, Eisenstangen und Strom. Nahrung und Wasser kommen erst mit „Wasser und Nahrung“. Waren kommen per Band oder von Hand in den Hub („Siedlungswaren abladen“). Betroffen: `src/simulation/settlement.ts`, `objectives.ts`, `production.ts`, `src/persistence/schema.ts`, `src/app/game.ts` (Siedlungsanzeige, Abladen).

Zeitleiste nachher (Durchlauf, Spielminuten):

| Spielminute | Schritt |
|---:|---|
| 32,5 | Forschungsstation läuft |
| 33,1 | Forschung Bauwesen |
| 33,6 | Forschung Siedlungsversorgung |
| 36,4 | Versorgungshub steht · 10 Siedler kommen an |
| 36,8 | erste Kohle per Band am Hub |
| 42,0 | erste versorgte Siedlung (5 volle Minuten) · 15 Einwohner |

Bekannt: `tests/integration/world-start.test.ts` (E02) überschreitet unter Volllast der ganzen Reihe gelegentlich 60 s (gemessen 65 s), einzeln 22 s. Das gab es schon vor diesem Lauf (Gedächtnisnotiz zu 0.11.4).

### Z1 · Waren müssen ankommen

Zu prüfen danach: Die Station und die Forschung nehmen im Zivilisationsprofil nur aus dem Inventar und aus Lagern bis 16 m. Die Schnellreise lehnt mehr als 50 Teile im Inventar ab. Industrie und Klassik bleiben, wie sie waren (`tests/integration/zivilisation-arrival.test.ts`). Betroffen: `src/simulation/objectives.ts`, `src/app/game.ts` (Hinweise im Stations- und Forschungsfenster, Reiseabweisung).

### Z0 · Zeitleiste vorher (Industrieprofil = Zivilisation bis zur ersten Lieferung)

Gemessen mit `tests/integration/zivilisation-run.test.ts` (Startwert 7, Tutorialkarte), Spielminuten:

| Spielminute | Schritt |
|---:|---|
| 17,5 | Feldwerkstatt und erste Teile von Hand |
| 17,9 | erste automatische Eisenplatte |
| 21,6 | erster automatischer Kupferdraht |
| 32,2 | erste Lieferung an der Station |
| 32,5 | Forschungsstation läuft |

Leerlauf: 21,6 bis 31,8 wartet der Spieler 10,2 Minuten auf die Ware für die Lieferung, ohne andere Aufgabe.

Weiter im Industrieprofil (gerechnet aus den Forschungsdaten, nicht gespielt): Siedlung erst mit „Siedlungsdienste“, das 28 andere Forschungen voraussetzt, darunter Elektronik und Schienenverkehr. LKW erst nach „Rechentechnik“, mit Batteriezellen.

Geprüft nach Z0: `ENTWURF.md`, D-100, Auswahl „Zivilisation“ unter „Neue Welt“, Speichern und Laden von Inhaltsversion 25. Betroffene Dateien: `src/data/civilization.ts`, `src/simulation/world.ts`, `src/simulation/objectives.ts`, `src/persistence/*`, `src/ui/new-world.ts`, `src/app/game.ts`, `tests/fixtures/civilization-run.ts`.

## Annahmen

- Z4: Die Stahlkosten von Ölförderung, Raffination, Frachtfahrzeugen, Ölpumpe, Raffinerie, Chemiewerk, Depot und LKW sind im Zivilisationsprofil gesenkt, damit der Weg zum ersten LKW in die Heimatlager passt (126 statt über 200 Stahlteile).
- Z4: Der Fahrweg kostet im Zivilisationsprofil 1 Beton; 104 Felder zu 2 Beton wären 416 Kalkstein von Hand.
- Z4: Der frühe Siedlerbedarf (Kohle 10 → 4, Stangen 5 → 2 je 100 Einwohner) ist eine Abwägung gegen „Zwang, der nur nervt“; der Auftraggeber sollte das im Spieltest beurteilen.
- Z5: Der Kanister brennt im vorhandenen Kohlegenerator statt in einem neuen Dieselgenerator. So braucht es kein neues 3D-Modell.
- Z5: Gemessen ist der Verbrauch nur bis zum ersten LKW (6,3 % von Stufe 1). Ob Kernkraft später wirklich gebraucht wird, zeigt erst eine längere Partie.
- Z6: Ein Stationsauftrag zählt im Zivilisationsprofil nicht als Verwendungszweck, weil die Station dort keine Aufträge zeigt.
- Z6: Die alte Erwartung in `tests/e2e/complete.spec.ts` („Freies Spiel“ nach Phase C) war genau der Fehler aus Befund 8. Sie prüft jetzt den richtigen Text, ebenso streng.

- Auf der festen Karte (96 × 96) gibt es kein Zivilisationsprofil. Der Weltkopf fehlt dort, und die Inhaltsversion 25 bleibt neuen Welten vorbehalten. Wer dort „Zivilisation“ wählt, spielt Industrie.
- Der Brennstoffkanister ist eine Ware, kein Fluid. So kann der LKW ihn wie bisher die Batteriezelle aus dem Depot laden, ohne Fluidanschluss am Depot.

