# Entwurf: Fabrik versorgt Siedlung, Siedlung bringt die Fabrik voran

Stand 27.12.2026, Zweig `zivilisation`. Leitbild: `ZIVILISATION.md` Teil 1. Entscheidung: D-100 (vorgeschlagen).

> **Runde 2:** Mengen, Bedarf, Lagerstätten und Energie neuer Welten sind seit D-101 bis D-104 anders. Die Zahlen unten gelten für Welten der ersten Vorschau. Neuer Stand: [BERICHT2](BERICHT2.md).

## Wo es gilt

Ein neues Regelprofil **Zivilisation** für neue Partien („Neue Welt“ → Regelprofil „Zivilisation · Siedler als Kunden (Vorschau)“). Es baut auf dem Industrieprofil auf (leeres Inventar, Feldwerkstatt, kW). Es wird als eigene Inhaltsversion 25 gespeichert. Klassik- und Industriestände laden und spielen unverändert. Ältere Programmversionen lehnen einen Zivilisationsstand ab, statt ihn falsch zu spielen. „Neues Spiel“ bleibt beim Industrieprofil, bis der Auftraggeber das neue Profil abnimmt.

Alle Regeln hängen an Bauwerken und Entfernungen: Station, Forschungsstation, Versorgungshub und Lager im Umkreis von 16 m. Keine Regel nennt die Regionen „Werk“, „Ost“ oder „Nord“.

## Ablauf der ersten Stunden

| Zeit (Ziel) | Was der Spieler tut | Was es eröffnet |
|---|---|---|
| 0–15 min | Holz schlagen, Erz hauen, Werkbank, erste Barren von Hand | Miner |
| 15–35 min | erste Eisen- und Kupferlinie, Lager | Lieferung an der Station |
| ≈ 35 min | 60 Platten, 30 Stangen, 60 Draht **an die Station bringen** (Lager neben der Station oder von Hand) | Forschungsstation |
| ≈ 40 min | Forschung „Bauwesen“ und „Siedlungsdienste“ mit Waren am Labor | Versorgungshub |
| ≈ 45 min | Hub bauen: **10 Siedler kommen an** | Bedarf pro Minute: Kohle, Eisenstangen, Strom |
| 45–70 min | Kohleminer und Stangenlinie per Band zum Hub, Wohnhaus bauen | Siedlung wächst, Fachkräfte |
| 60–100 min | Koks, Stahlwerk, Beton von Hand; Eisen und Kohle am Werk gehen zur Neige | Stahlteile |
| 100–125 min | Ölpumpe, Raffinerie und zwei Chemiewerke im Westen, Eisenerz zu Fuß aus dem Osten | Kautschuk, Brennstoffkanister |
| ≈ 2 ½ h | Fahrweg West–Werk, **erster LKW** bringt Westkohle zum Hub | Nahrung und Wasser als nächster Bedarf |

Der automatische Durchlauf (`tests/integration/zivilisation-run.test.ts`) spielt genau diesen Weg und schreibt die Zeitleiste.

## Was die Siedlung braucht

Bedarf pro 100 Einwohner und Minute. Er wird jede Spielminute aus dem Vorrat des Hubs gebucht, wie bisher.

| Stufe | ab | Bedarf |
|---|---|---|
| Pionierlager | Gründung | 4 Kohle (Wärme), 2 Eisenstangen (Werkzeug), Strom am Hub (Z4: vorher 10 und 5) |
| Versorgte Siedlung | Forschung „Wasser und Nahrung“ | dazu 10 Nahrung, 20 L Trinkwasser |
| Stadt | Forschung „Zivilindustrie“ | dazu 4 Konsumgüter |

Neue Bedürfnisse kommen erst mit der Technik, die sie erfüllt. Gründung mit 10 Einwohnern, Untergrenze 5. Der Hub bietet Wohnraum für 20, jedes Wohnhaus für 50 mehr. Das Wohnhaus kostet im Zivilisationsprofil Platten, Stangen und Beton statt Baukits. Mangel stoppt das Wachstum und lässt die Bevölkerung langsam bis zur Untergrenze schrumpfen. Bereits Erforschtes geht nie verloren.

Waren kommen per Band, LKW oder **von Hand** zum Hub (E am Hub: Inventar abladen, nur Siedlungswaren).

## Was die Siedlung zurückgibt: drei Ansätze

1. **Abgaben als Währung.** Die Siedlung zahlt für Waren, damit kauft man Bauteile. Verworfen: Das ist ein Laden wie die Gutscheine in Satisfactory. Die Prüffrage aus dem Leitbild schlägt an. Außerdem würde „nichts aus der Ferne“ unterlaufen.
2. **Arbeitskräfte als Maschinenbesatzung.** Jede Maschine braucht Arbeiter aus der Siedlung. Verworfen: Das bestraft große Fabriken, bricht alte Spielstände und nervt beim Bauen. Der Kern „große Produktion“ würde gebremst.
3. **Fachkräfte für Forschung (gewählt).** Versorgte Einwohner sind Fachkräfte:
   - **Freischaltung.** Jede Forschung ab der Industrie nennt eine Mindestzahl versorgter Einwohner, zum Beispiel Stahl 15, Raffinerie 30, Frachtfahrzeuge 40, Elektronik 100. Ohne gewachsene Siedlung geht es nicht weiter. Mit ihr wächst der Bedarf, und eine größere Fabrik wird nötig.
   - **Tempo.** Je 10 versorgte Einwohner läuft die Forschung 10 % schneller, höchstens doppelt so schnell.
   - **Was zählt.** Gezählt wird die Bevölkerung der Siedlungen, deren letzte Minute voll versorgt war. Eine laufende Forschung läuft immer zu Ende.

   Gewählt, weil es die Siedlung zum Motor macht, ohne die Fabrik zu bremsen. Es ist in jeder Anzeige erklärbar („Braucht 30 versorgte Einwohner, du hast 20“) und passt zum Weg zur Stufe 1.

## Waren müssen ankommen (Z1)

- **Station:** Sie nimmt nur aus dem Inventar des Spielers und aus Lagern im Umkreis von 16 m um die Station.
- **Forschung:** Sie nimmt nur aus dem Inventar und aus Lagern im Umkreis von 16 m um die Forschungsstation, an der man sie startet.
- **Schnellreise:** Sie bleibt, trägt aber nur Handgepäck bis 50 Teile. Mit mehr im Inventar weist sie die Reise ab und nennt den Grund. Wer mehr bewegen will, geht zu Fuß, baut Bänder oder einen LKW.

## Transport zur richtigen Zeit (Z4)

- Der **einfache LKW** kostet 4 Stahlträger, 4 Stahlplatten und 4 Kautschuk. Er verbrennt einen Brennstoffkanister je angefangene 100 Wegfelder. Züge und LKW der anderen Profile bleiben bei Batteriezellen und sind die bessere Stufe.
- **Kanister** füllt das Chemiewerk aus Schweröl und Eisenplatten (20 L → 2 Kanister). Raffinierter Brennstoff gibt doppelt so viele (20 L → 4), braucht aber eine zweite Raffinerie (Z6). Beide Rezepte gibt es nur in diesem Profil. Die Raffinerie hat keine Warenanschlüsse. Kautschuk macht das Chemiewerk aus Leichtöl und Salz, ohne Säure.
- Der **Fahrweg** kostet 1 Beton je Feld, die Hälfte des Industriewegs.
- **Einlagern** in ein Lager mit gesetzter Ausgabe nimmt nur diese Ware. So füllt der Spieler eine Maschine von Hand, ohne das ganze Inventar abzuladen.
- Der frühe Bedarf ist **0,4 Kohle und 0,2 Stangen je 10 Einwohner und Minute**. Eisen und Kohle am Werk sind nach etwa 90 Minuten ausgefördert. Ein voller Hub trägt die Siedlung damit über den ersten LKW hinaus.

## Neue Reihenfolge der Forschung

Kosten und Voraussetzungen stehen als Daten in `src/data/civilization.ts`. Das Grundgerüst bleibt, umgestellt wird nur der Weg zum Transport:

1. **Ankunft:** Vermessung, Bauwesen, Logistik I, Siedlungsdienste (Hub), Wohnungsbau (Wohnhaus).
2. **Industrie:** Kohleaufbereitung, Stromnetz, Stahlerzeugung, dann **Fluidtechnik** direkt nach dem Stahl, Ölförderung, Raffination mit Brennstoffkanistern und Kautschuk.
3. **Transport:** **Frachtfahrzeuge** folgen direkt auf die Raffination. Der einfache LKW kostet Stahl und Kautschuk und verbraucht einen Brennstoffkanister je angefangene 100 Wegfelder. Depot und Fahrweg kommen mit derselben Forschung.
4. Danach wie bisher: Montage, Motoren, Kunststoff, Elektronik. Batteriezellen bleiben für Züge, die bessere Stufe. Kernkraft wird über den Strombedarf der Stadt nötig (Z5).

## Energie zählt (Z5)

- **Kennzahl:** Die genutzte Leistung ist die Summe dessen, was Maschinen, Hubs und Wohnhäuser tatsächlich aus dem Netz ziehen. Leerlaufende Kraftwerke zählen nicht.
- **Stufe 1:** Sie gilt bei 1.361 W/m² · π · R². R kommt aus den Planetendaten (1.304 m → rund 7,3 GW).
- **Anzeige:** Das Siedlerfenster der Station und die Statistik (Stromnetze) zeigen genutzte Leistung, Stufe 1 und den Anteil. Darunter steht der nächste Brennstoff auf dem Weg.
- **Brennstoffe nacheinander:** Erst Kohle. Kohlegeneratoren verbrennen im Zivilisationsprofil auch Brennstoffkanister (360 MJ je Kanister, Kohle 262,5 MJ), wenn die Kohle ausgeht. Kohle endet mit ihrem Lager, Öl fördert die Pumpe ohne Ende. Danach kommt Kernkraft (Kernbrennstoff ab 200 Fachkräften).
- **Strombedarf der Siedlung:** Er wächst mit den Einwohnern, im Zivilisationsprofil 1 kW je Einwohner. Eine Stadt von 1.000 Menschen braucht dann so viel wie ein Kohlekraftwerk liefert.

## Prüfungen

- **Automatischer Durchlauf.** Er spielt eine neue Partie von leerem Inventar bis zur ersten versorgten Siedlung und zum ersten LKW. Es gibt keine geschenkten Waren, jede Forschung ist bezahlt, Fußwege kosten Zeit. Am Ende speichert er, lädt den Stand und vergleicht ihn.
- **Erreichbarkeit.** Jede Forschung, jedes Gebäude und jede Ware des Profils ist aus Rohstoffen erreichbar und hat einen Verwendungszweck.
- **Alte Spielstände.** Alle Fixtures laden unverändert, der Goldtest bleibt.
