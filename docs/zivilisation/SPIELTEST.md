# Spieltest Zivilisation · 30 Minuten

Du prüfst, ob sich „Fabrik versorgt Siedlung, Siedlung bringt die Fabrik voran“ beim Spielen so anfühlt. Drei Abschnitte zu je etwa 10 Minuten. Notiere nach jedem Abschnitt kurz deine Antworten auf die Fragen.

Vorbereitung: Spiel starten (`npm run dev` oder die Desktop-App aus diesem Zweig). Die Spielstände für Abschnitt 2 und 3 liegen in `docs/zivilisation/spielstaende/`.

## 1 · Neuer Start (10 Minuten)

1. Hauptmenü → **Neue Welt** → Karte **Tutorial**, Startwert **7**, Regelprofil **Zivilisation · Siedler als Kunden (Vorschau)** → starten.
2. Spiele den Anfang wie gewohnt: Erz und Biomasse sammeln, Feldofen, erste Maschinen.
3. Öffne die Versorgungsstation (E). Sie zeigt den Lieferauftrag und unten: „Die Station nimmt aus deinem Inventar und aus Lagern bis 16 m um die Station.“

Fragen:
- Ist klar, dass Waren an der Station ankommen müssen und Lager weit weg nicht zählen?
- Stört dich die Entfernungsregel, oder hilft sie dir beim Planen?

## 2 · Die erste Siedlung (10 Minuten)

1. Hauptmenü → **Spielstand importieren** → `siedlung.json` (Spielminute 42, die Siedlung am Werk ist gerade versorgt).
2. Oben links steht „Siedler · 15 Einwohner · 15 Fachkräfte · …“. Geh zur Versorgungsstation (orange, Schild „VERSORGUNG“) und öffne sie mit E. Das Fenster „Siedler“ nennt Einwohner, Fachkräfte und die nächste Schwelle.
3. Öffne den Versorgungshub. Er braucht jede Minute Kohle und Eisenstangen und zieht Strom.
4. Erforsche **Wohnraum** und baue ein Wohnhaus. Sieh zu, wie die Siedlung wächst.
5. Öffne die Forschungsstation. Gesperrte Forschungen nennen den Grund: „Braucht N versorgte Einwohner, du hast M.“

Fragen:
- Merkst du, dass die Siedlung dir etwas zurückgibt (schnellere Forschung, neue Forschungen)?
- Ist der Bedarf der Siedler zu hoch, zu niedrig oder passend?
- Wartest du irgendwo, ohne etwas Sinnvolles tun zu können?

## 3 · Der erste LKW und die Energie (10 Minuten)

1. **Spielstand importieren** → `lkw.json` (Spielminute 168, der erste LKW hat Kohle vom Westen ans Werk gebracht).
2. Drücke M für die Karte und sieh den Fahrweg West–Werk. Öffne ein Depot und die Route.
3. Öffne einen Kohlegenerator. Er zeigt Kohle und Brennstoffkanister. Ohne Kohle verbrennt er Kanister.
4. Drücke P (Statistik). Oben bei „Stromnetze“ steht: „Energie · genutzt … · Stufe 1: … · … %“, darunter der nächste Brennstoff.
5. Öffne die Warnungen in der Statistik. Am Ende des Durchlaufs steht die Raffinerie im Westen, weil dem Kautschukwerk das Salz fehlt. Bring Salz hin und sieh, ob sie wieder läuft.

Fragen:
- Ist der LKW mit Kanistern und Kautschuk zur richtigen Zeit gekommen?
- Verstehst du die Energiezeile? Weckt „Stufe 1“ den Wunsch, mehr Strom zu erzeugen?
- Welche Stelle hat dich am meisten genervt?

## Zum Schluss

- Was soll die nächste Runde zuerst angehen?
- Soll „Neues Spiel“ künftig im Zivilisationsprofil starten?
