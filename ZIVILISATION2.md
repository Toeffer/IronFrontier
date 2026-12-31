# Zivilisation, Runde 2: Die Fabrik darf groß werden

Auftrag für einen langen Lauf ohne Rückfragen. Lies diese Datei zu Beginn, nach jeder Zusammenfassung des Gesprächs und nach jedem Paket erneut. Davor `ZIVILISATION.md` Teil 1 (Leitbild), `docs/zivilisation/BERICHT.md`, `ENTWURF.md` und `AGENTS.md`.

## Startbefehl

```text
/goal Arbeite ZIVILISATION2.md ab, Pakete G0 bis G6 der Reihe nach.
Teil 1 von ZIVILISATION.md ist das Leitbild, die Umsetzung
entscheidest du selbst. Erfüllt ist das Ziel erst, wenn alles davon
im Gespräch sichtbar belegt ist:
1. Der automatische Durchlauf spielt auf der Standardkarte vom
   leeren Start bis zum ersten Reaktor, der gebraucht wird, ohne
   geschenkte Waren. Die Zeitleiste vorher und nachher ist
   ausgegeben.
2. Ein Test belegt die Zielwerte aus dem Abschnitt „Messbare Ziele“.
3. typecheck, lint, npm test, build und test:e2e laufen nach der
   letzten Änderung fehlerfrei, alte Spielstände laden unverändert.
4. docs/zivilisation/BERICHT2.md und die Projektdokumente sind
   nachgetragen, `git status` ist sauber.
Oder stoppe, wenn `date` 8 Stunden nach der Startzeit in
docs/zivilisation/FORTSCHRITT2.md liegt und der letzte Stand
startbar und committet ist. Keine Rückfragen, nicht pushen, main
nicht ändern. Gib nach jedem Paket `date`, Testergebnis und nächsten
Schritt aus.
```

## Rückmeldung aus dem Spieltest

*(Hier trägt der Auftraggeber seine Notizen aus `SPIELTEST.md` ein. Sie haben Vorrang vor allem, was unten steht. Bleibt der Abschnitt leer, gilt der Rest.)*

-

## Entscheidungen zum Bericht der ersten Runde

*(Vorschläge. Sie gelten, wenn der Auftraggeber sie nicht ändert.)*

1. **D-100:** Fachkräfte als Gegenleistung bleiben.
2. **Bedarf der Siedler:** nicht so niedrig lassen. Er wurde gesenkt, weil die Lager leer liefen. Das Problem sind die Lager, siehe Befund 1.
3. **Gesenkte Stahlkosten:** neu festlegen, sobald die Lager stimmen.
4. **Heimatlager nach 90 Minuten leer:** nein. Neue Orte sollen locken, weil sie besser sind, nicht weil zu Hause nichts mehr da ist.
5. **Kanister im Kohlegenerator:** bleibt.
6. **Textänderung aus Befund 8:** bleibt.
7. **„Neues Spiel“ im Zivilisationsprofil:** erst nach dem Spieltest des Auftraggebers. Bis dahin nicht umstellen.
8. **Grenze von 4.096 Gebäuden:** anheben, siehe G5.

## Befund vom 27.12.2026

Nachgerechnet auf Stand 861a4df. Prüfe die Zahlen, bevor du etwas änderst.

**1. Die Welt ist für eine große Produktion zu arm.**

| Karte | Eisenerz insgesamt | nächstes Eisenlager | ein Miner leert es in |
|---|---:|---:|---:|
| Tutorial, Startwert 7 | 4.108 | 1.344 | 22 Minuten |
| Standard, Startwert 2 | 138.876 in 48 Lagern | 1.344 | 22 Minuten |

Zehn Miner mit zusammen 600 Erz je Minute hätten die ganze Standardkarte in unter vier Stunden leer. Alle 39 Forschungen brauchen im Industrieprofil rund 6.500 Eisenerz, mehr als die Tutorialkarte hat. Bei den übrigen Rohstoffen sieht es ähnlich aus. Die heutigen Mengen stammen aus einer Entscheidung vom 21.12.2026, vor dem Leitbild.

**2. Die Siedlung verlangt keine große Fabrik.** 100 Einwohner brauchen am Anfang 4 Kohle und 2 Stangen je Minute. Ein Miner fördert 60, ein Konstruktor walzt 150 Stangen. Ein einziger Miner und ein einziger Konstruktor könnten so über 1.000 Menschen versorgen. Regel 2 des Leitbilds ist damit noch nicht erfüllt.

**3. Die Mitte ist Handarbeit.** Bis zum ersten LKW vergehen 158 Minuten. Darin stecken 580 Kalkstein und 290 Beton von Hand, weil „Entnehmen“ immer das ganze Lager nimmt.

**4. Nach dem LKW ist nichts geprüft.** Nahrung, Wasser, Stadt und Kernkraft hat noch kein Durchlauf erreicht.

## Messbare Ziele

- **Rohstoffe:** Eine Fabrik mit 600 Eisenerz je Minute läuft auf der Standardkarte mindestens 20 Stunden. Das Startlager trägt eine wachsende Fabrik mindestens fünf Stunden.
- **Bedarf:** Die dauerhafte Versorgung beschäftigt bei 40 Einwohnern mindestens 5 Maschinen, bei 100 mindestens 15 und bei 400 mindestens 50, jeweils gut ausgelastet und ohne Transport und Kraftwerke gezählt.
- **Tempo:** Erster LKW im Durchlauf vor Minute 100. Höchstens 100 Teile Kalkstein und Beton von Hand.
- **Energie:** Kohle reicht bis zur Stadt, danach lohnt sich Kernkraft nachweisbar, bevor der Durchlauf endet.
- **Leerlauf:** Nirgends mehr als fünf Minuten Warten ohne sinnvolle Aufgabe. Das gilt auch für die 10,2 Minuten vor der ersten Lieferung.

Erweist sich ein Zielwert als falsch, begründe es mit einer Messung, setze einen besseren und notiere ihn im Bericht. Nicht stillschweigend senken.

## Grenzen

- Zweig `zivilisation2`, abgezweigt von `zivilisation`. **Lokale Commits sind hier freigegeben.** Nicht pushen, nichts zusammenführen, `main` nicht ändern.
- Klassik und Industrieprofil spielen wie bisher. Bestehende Welten behalten ihre Vorräte. Neue Mengen gelten nur für neue Zivilisationswelten, mit eigener Versionsnummer.
- `lkw.json` und `siedlung.json` sowie andere Partien aus der Vorschau laden weiter.
- Regeln hängen an Bauwerken und Entfernungen, nicht an Regionsnamen. Das Spiel zieht später auf zwei Planeten um.
- Mehr Bedarf darf nicht mehr Strafe heißen. Mangel bremst, zerstört aber nichts.
- Mehr Bedarf heißt auch nicht dieselbe Linie zehnmal. Neue Bedürfnisse bringen neue Ketten.
- Keine neuen 3D-Modelle, fehlende im Bericht als Wunsch notieren.
- Tests nie löschen, überspringen oder aufweichen, damit etwas besteht.

## Pakete

Wie du sie löst, entscheidest du. Nach jedem Paket ein startbarer Build und ein Commit.

- **G0 Ausgangswerte.** Durchlauf auf der Standardkarte messen, Zielwerte als Test anlegen, der heute fehlschlägt. Den Lauf am Ende einer Etappe speichern, damit spätere Messungen dort beginnen können.
- **G1 Rohstoffe.** Lagerstätten so gestalten, dass große Fabriken möglich sind und Erkunden sich trotzdem lohnt. Mindestens zwei Ansätze vergleichen, etwa große endliche Lager, ein dauerhafter Grundertrag oder tiefere Förderung mit mehr Strom.
- **G2 Bedienung.** Entnehmen in Mengen. Handgriffe streichen, die der Durchlauf oft wiederholt. Eine Betonlinie muss leichter sein als Beton von Hand.
- **G3 Bedarf wächst mit.** Bedarf und Bedürfnisse nach den Zielwerten abstimmen. Die Siedlung sagt immer, was sie als Nächstes braucht und was der Spieler dafür bekommt.
- **G4 Von der Siedlung zur Stadt.** Durchlauf über Nahrung, Wasser und Konsumgüter bis zum ersten nötigen Reaktor verlängern und die Lücken schließen, die er findet.
- **G5 Große Fabriken.** Zuerst unter Last messen, mit Strom, laufenden Maschinen und vollen Bändern, auch das Bild im Browser. Danach die Grenze so weit heben, wie die Messung trägt. Die Platzprüfung des Spielstands rechnet mit der tatsächlichen Größe.
- **G6 Rundgang.** Texte, Warnungen, tote Waren und Leerlauf prüfen. `SPIELTEST.md` auf den neuen Stand bringen, mit neuen Spielständen für Siedlung, LKW und Stadt.

Reicht die Zeit nicht, gilt diese Reihenfolge: G1, G2, G3, G4, G5.

## Arbeitsweise

1. Startzeit und jedes Paket mit `date` in `docs/zivilisation/FORTSCHRITT2.md`.
2. Erst der Test für das Verhalten, dann die Umsetzung.
3. Nach jedem Paket den Durchlauf spielen und die Zeitleiste neben die vorige stellen.
4. Oberfläche im laufenden Spiel aufnehmen und die Bilder mit Read ansehen.
5. Während der Arbeit nur betroffene Tests, am Ende jedes Pakets `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.
6. Nach drei erfolglosen Versuchen am selben Problem den Lösungsweg wechseln.

Niemand antwortet während des Laufs. Triff bei Unklarheit die Wahl, die zum Leitbild passt und sich leicht zurücknehmen lässt, und notiere sie unter „Annahmen“. Beende nur Prozesse, die du selbst gestartet hast.

## Letzte 60 Minuten

1. Nichts Neues beginnen, Unfertiges zurücknehmen.
2. `npm run test:e2e`, `npm run test:playthrough` und den Durchlauf vollständig ausführen.
3. `docs/zivilisation/BERICHT2.md`: Zeitleiste, Zielwerte mit Messung, Entscheidungen für den Auftraggeber, nächster Schritt.
4. `docs/IMPLEMENTATION_STATUS.md`, `docs/DECISIONS.md` und `docs/RELEASE_NOTES.md` nachtragen.
5. Committen.
