# Spieltest Zivilisation, Runde 2 · 40 Minuten

Du prüfst, ob die Fabrik mit der Siedlung groß werden darf und ob es dabei immer etwas Sinnvolles zu tun gibt. Vier Abschnitte zu je etwa 10 Minuten. Notiere nach jedem Abschnitt kurz deine Antworten.

Vorbereitung: Spiel starten (`npm run dev` oder die Desktop-App aus dem Zweig `zivilisation2`). Die Spielstände liegen in `docs/zivilisation/spielstaende/`. Du lädst sie über Hauptmenü → **Spielstand importieren**.

| Datei | Spielminute | Stand |
|---|---:|---|
| `siedlung-2.json` | 44 | erste versorgte Siedlung, Haushaltswaren laufen |
| `lkw-2.json` | 94 | zwei Stahlwerke, Chemie am Ölfeld, erster LKW |
| `stadt.json` | 995 | 1.275 Gebäude, 34 Kohlegeneratoren, der erste Reaktor läuft |

`siedlung.json` und `lkw.json` stammen aus Runde 1. Sie laden weiter und spielen nach den alten Regeln.

## 1 · Neuer Start (10 Minuten)

1. Hauptmenü → **Neue Welt** → Karte **Standard**, Startwert **2**, Regelprofil **Zivilisation · Siedler als Kunden (Vorschau)** → starten.
2. Sammle Erz und Holz, baue Feldofen und erste Maschinen.
3. Öffne ein Lager mit E. Neben jeder Ware stehen Mengen: 10, 50 oder alle.
4. Sieh dir einen Miner an. Er nennt, wie viel sein Vorkommen noch hergibt.

Fragen:
- Helfen dir die Mengen, oder fehlt eine?
- Gibt es am Anfang eine Stelle, an der du nur wartest?

## 2 · Die erste Siedlung (10 Minuten)

1. Lade `siedlung-2.json` und geh zum Versorgungshub. Öffne ihn mit E.
2. Er nennt das nächste Bedürfnis, den nötigen Vorrat und was du dafür bekommst.
3. Sorge für die nächste Ware und sieh zu, wie die Siedlung wächst.
4. Nimm dem Hub kurz die Kohle weg. Sie wächst nicht weiter, aber niemand zieht weg. Erst über 30 Einwohnern schrumpft sie bei Mangel, höchstens bis auf 30.

Fragen:
- Weißt du immer, was die Siedlung als Nächstes braucht und warum sich das lohnt?
- Fühlt sich der Bedarf nach einer wachsenden Fabrik an oder nach Pflicht?

## 3 · Der erste LKW (10 Minuten)

1. Lade `lkw-2.json`. Drücke M und folge dem Fahrweg vom Ölfeld zum Werk.
2. Öffne ein Depot und die Strecke. Bänder lassen dort immer Platz für 100 Kanister, damit die LKW nicht stehen bleiben.
3. Als Nächstes will die Siedlung Nahrung und Wasser. Plane, wo Farm und Wasserleitung hin sollen.

Fragen:
- Kommt der LKW zur richtigen Zeit?
- Ist klar, was nach dem LKW kommt?

## 4 · Die Stadt und ihr Reaktor (10 Minuten)

1. Lade `stadt.json`. Die Kohle am Werk ist leer. Der Reaktor am See trägt das Netz, die Kohle aus dem Osten geht an die Siedler.
2. Drücke P. Oben stehen genutzte Leistung und Stufe 1, darunter das Netz mit allen Kraftwerken nach Zustand.
3. Scrolle zu **Warnungen**. Volle Vorräte stehen dort nicht mehr, nur was wirklich klemmt.
4. Nimm die Kühlstation am See in ihrem Fenster vom Netz. Der Reaktor schaltet ab, und nach etwa einer Viertelstunde reicht die Kohle nicht mehr. Schließe sie wieder an und fahre ihn im Reaktorfenster an.
5. Die Siedlung wünscht sich wieder Konsumgüter. Bring sie ihr aus der Werkstatt nördlich der Forschungsstation, oder plane eine eigene Linie dafür.
6. Öffne den Hub und lies die Zeile **Heizung**. Fertige ein paar Wärmepumpen (Kältemittel, Wärmetauscher, Elektromotor, Controller) und bring sie zum Hub. Der Kohlebedarf sinkt je Pumpe um 3 je Minute, der Strombedarf steigt um 100 kW. In diesem Spielstand ist Stahl knapp, weil die Kohle am Werk leer ist: Leg Koks aus dem Lager an Stahlwerk 1 nach.

Fragen:
- Lohnt sich die Umrüstung für dich, und ist die Kette zu lang oder zu kurz?
- Verstehst du, warum die Stadt den Reaktor braucht?
- Welche Handgriffe würdest du hier gern automatisch haben?
- Läuft das Bild flüssig, auch in der Draufsicht?

## Zum Schluss

- Welche Stelle hat dich am meisten genervt?
- Soll „Neues Spiel“ künftig im Zivilisationsprofil starten?
- Was soll die nächste Runde zuerst angehen?
