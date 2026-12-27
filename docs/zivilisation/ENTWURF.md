# Entwurf: Fabrik versorgt Siedlung, Siedlung bringt die Fabrik voran

Stand 27.12.2026, Zweig `zivilisation`. Leitbild: `ZIVILISATION.md` Teil 1. Entscheidung: D-100 (vorgeschlagen).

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
| 70–120 min | Stahl, Rohre, zweiter Standort am Ölfeld | Brennstoff, Kautschuk |
| ≈ 2 h | **erster LKW** bringt Kanister und Kautschuk ins Werk | Nahrung und Wasser als nächster Bedarf |

Der automatische Durchlauf (`tests/integration/zivilisation-run.test.ts`) spielt genau diesen Weg und schreibt die Zeitleiste.

## Was die Siedlung braucht

Bedarf pro 100 Einwohner und Minute. Er wird jede Spielminute aus dem Vorrat des Hubs gebucht, wie bisher.

| Stufe | ab | Bedarf |
|---|---|---|
| Pionierlager | Gründung | 10 Kohle (Wärme), 5 Eisenstangen (Werkzeug), Strom am Hub |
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

## Neue Reihenfolge der Forschung

Kosten und Voraussetzungen stehen als Daten in `src/data/civilization.ts`. Das Grundgerüst bleibt, umgestellt wird nur der Weg zum Transport:

1. **Ankunft:** Vermessung, Bauwesen, Logistik I, Siedlungsdienste (Hub), Wohnungsbau (Wohnhaus).
2. **Industrie:** Kohleaufbereitung, Stromnetz, Stahlerzeugung, dann **Fluidtechnik** direkt nach dem Stahl, Ölförderung, Raffination mit Brennstoffkanistern und Kautschuk.
3. **Transport:** **Frachtfahrzeuge** folgen direkt auf die Raffination. Der einfache LKW kostet Stahl und Kautschuk und verbraucht einen Brennstoffkanister je angefangene 100 Wegfelder. Depot und Fahrweg kommen mit derselben Forschung.
4. Danach wie bisher: Montage, Motoren, Kunststoff, Elektronik. Batteriezellen bleiben für Züge, die bessere Stufe. Kernkraft wird über den Strombedarf der Stadt nötig (Z5).

## Energie zählt (Z5)

- **Kennzahl:** Die genutzte Leistung ist die Summe dessen, was Maschinen, Hubs und Wohnhäuser tatsächlich aus dem Netz ziehen. Leerlaufende Kraftwerke zählen nicht.
- **Stufe 1:** Sie gilt bei 1.361 W/m² · π · R². R kommt aus den Planetendaten (1.304 m → rund 7,3 GW).
- **Anzeige:** Die Statistik zeigt beides und den Anteil.
- **Strombedarf der Siedlung:** Er wächst mit den Einwohnern, im Zivilisationsprofil 1 kW je Einwohner. Eine Stadt von 1.000 Menschen braucht dann so viel wie ein Kohlekraftwerk liefert.

## Prüfungen

- **Automatischer Durchlauf.** Er spielt eine neue Partie von leerem Inventar bis zur ersten versorgten Siedlung und zum ersten LKW. Es gibt keine geschenkten Waren, jede Forschung ist bezahlt, Fußwege kosten Zeit. Am Ende speichert er, lädt den Stand und vergleicht ihn.
- **Erreichbarkeit.** Jede Forschung, jedes Gebäude und jede Ware des Profils ist aus Rohstoffen erreichbar und hat einen Verwendungszweck.
- **Alte Spielstände.** Alle Fixtures laden unverändert, der Goldtest bleibt.
