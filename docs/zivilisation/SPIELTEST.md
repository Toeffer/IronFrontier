# Spieltest Zivilisation, Runde 2 · 50 Minuten

Du prüfst, ob die Fabrik mit der Siedlung groß werden darf und ob es dabei immer etwas Sinnvolles zu tun gibt. Vier Abschnitte zu je etwa 10 Minuten, der zweite dauert rund 20. Notiere nach jedem Abschnitt kurz deine Antworten.

Vorbereitung: Spiel starten (`npm run dev` oder die Desktop-App aus dem Zweig `zivilisation2`). Die Spielstände liegen in `docs/zivilisation/spielstaende/`. Du lädst sie über Hauptmenü → **Spielstand importieren**.

| Datei | Spielminute | Stand |
|---|---:|---|
| `siedlung-2.json` | 44 | erste versorgte Siedlung, Haushaltswaren laufen |
| `lkw-2.json` | 94 | zwei Stahlwerke, Chemie am Ölfeld, erster LKW |
| `stadt.json` | 1.000 | 1.279 Gebäude, 34 Kohlegeneratoren, der erste Reaktor läuft |

`stadt.json` hat für den Test geschenkte Vorräte: Uran, Legierung, Haushaltsgeräte, Konsumgüter, Kohle und die Zutaten für acht Wärmepumpen. Alles andere hat der automatische Durchlauf selbst gebaut.

Himmelsrichtungen und Meter unten gelten ab dem genannten Gebäude. Mit einem Wegpunkt auf der Karte (M) findest du leichter hin.

`siedlung.json` und `lkw.json` stammen aus Runde 1. Sie laden weiter und spielen nach den alten Regeln.

## 1 · Neuer Start (10 Minuten)

1. Hauptmenü → **Neue Welt** → Karte **Standard**, Startwert **2**, Regelprofil **Zivilisation · Siedler als Kunden (Vorschau)** → starten.
2. Sammle Erz und Holz, baue Feldofen und erste Maschinen.
3. Öffne ein Lager mit E. Neben jeder Ware stehen Mengen: 10, 50 oder alle.
4. Sieh dir einen Miner an. Er nennt, wie viel sein Vorkommen noch hergibt.

Fragen:
- Helfen dir die Mengen, oder fehlt eine?
- Gibt es am Anfang eine Stelle, an der du nur wartest?

## 2 · Die erste Siedlung (20 Minuten)

1. Lade `siedlung-2.json` und geh zum Versorgungshub. Öffne ihn mit E. In der ersten Minute fehlt noch Strom, weil das Wohnhaus gerade erst ans Netz kam. Danach verschwindet die Warnung.
2. Er nennt das nächste Bedürfnis, den nötigen Vorrat und was du dafür bekommst.
3. Beton und Haushaltswaren laufen schon. Sieh zu, wie die Siedlung in etwa 13 Minuten von allein auf 60 Einwohner wächst. Dort wartet sie auf Nahrung und Trinkwasser. Überlege, was du dafür erforschen und bauen musst.
4. Nimm ihr die Kohle weg: Reiß das Band vor dem Kohlelager am Hub ab und entnimm dort alle Kohle. Nach spätestens einer Minute steht oben „Siedlung fehlt Kohle“, und die Fachkräfte fallen weg. Bis 30 Einwohner zieht niemand fort. Darüber schrumpft sie nach fünf Minuten Mangel, höchstens bis auf 30.
5. Leg die Kohle zurück und bau das Band wieder an.

Fragen:
- Weißt du immer, was die Siedlung als Nächstes braucht und warum sich das lohnt?
- Fühlt sich der Bedarf nach einer wachsenden Fabrik an oder nach Pflicht?

## 3 · Der erste LKW (10 Minuten)

1. Lade `lkw-2.json`. Drücke M und folge dem Fahrweg vom Ölfeld zum Werk.
2. Der LKW entlädt noch und steht dann, weil dem Kautschukwerk am Ölfeld Salz fehlt. Hol 20 Salz vom Vorkommen rund 390 m westlich vom Start und leg es am Ölfeld in das leere Lager westlich am Kautschukwerk. Danach fährt er alle zweieinhalb Minuten.
3. Öffne ein Depot und die Strecke. Bänder lassen dort immer Platz für 100 Kanister, damit die LKW nicht stehen bleiben.
4. Als Nächstes will die Siedlung Nahrung und Wasser. Plane, wo Farm und Wasserleitung hin sollen.

Fragen:
- Kommt der LKW zur richtigen Zeit, und lohnt er sich für dich?
- Ist klar, was nach dem LKW kommt?

## 4 · Die Stadt und ihr Reaktor (10 Minuten)

1. Lade `stadt.json`. Die Kohle am Werk ist leer. Der Reaktor am See trägt das Netz, die Kohle aus dem Osten geht an die Siedler.
2. Drücke P. Oben stehen genutzte Leistung und Stufe 1, darunter das Netz mit allen Kraftwerken nach Zustand.
3. Scrolle zu **Warnungen**. Volle Vorräte stehen dort nicht mehr, nur was wirklich klemmt.
4. Öffne den Hub. Alles ist versorgt, die Stadt wächst. Eigene Linien für Haushaltsgeräte und Konsumgüter bis zum Hub fehlen noch: Ihr Vorrat reicht knapp eine halbe Stunde. Überlege, wie du sie liefern würdest.
5. Lies dort die Zeile **Heizung**. Die Kohle aus dem Osten reicht für die wachsende Stadt nur noch etwa 18 Minuten. Rund 60 m östlich und 120 m nördlich vom Hub steht ein Montagewerk, das gerade acht Wärmepumpen fertigt. Hol sie aus dem Lager östlich daneben und bring sie in den ersten zehn Minuten zum Hub. Er baut jede Minute eine ein. Der Kohlebedarf sinkt je Pumpe um 3 je Minute, der Strombedarf steigt um 100 kW.
6. Sieh dir im Baukatalog und in der Forschung an, was in einer Wärmepumpe steckt: Kältemittel, Wärmetauscher, Elektromotor und Controller. Diese Zutaten selbst herzustellen dauert länger als dieser Abschnitt.
7. Zum Schluss der Reaktor, rund 200 m östlich und 420 m südlich vom Hub. Nimm die Kühlstation daneben in ihrem Fenster vom Netz. Der Reaktor schaltet sofort ab, und Kohle trägt das Netz nur noch rund 4 Minuten. Schließe die Kühlstation nach höchstens 3 Minuten wieder an, warte ein paar Sekunden und drücke im Reaktorfenster **Wiederanlauf**. Wartest du länger, fehlt auch der Kühlstation der Strom.

Fragen:
- Lohnt sich die Umrüstung für dich, und ist die Kette zu lang oder zu kurz?
- Verstehst du, warum die Stadt den Reaktor braucht?
- Welche Handgriffe würdest du hier gern automatisch haben?
- Läuft das Bild flüssig, auch in der Draufsicht?

## Zum Schluss

- Welche Stelle hat dich am meisten genervt?
- Soll „Neues Spiel“ künftig im Zivilisationsprofil starten?
- Was soll die nächste Runde zuerst angehen?
