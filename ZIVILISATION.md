# Iron Frontier: Spielidee und erster Umbau

Teil 1 ist das Leitbild für alle weiteren Läufe. Teil 2 ist der Auftrag für den ersten langen Lauf ohne Rückfragen. Lies die Datei zu Beginn, nach jeder Zusammenfassung des Gesprächs und nach jedem Paket erneut.

## Startbefehl

```text
/goal Arbeite Teil 2 von ZIVILISATION.md ab, Pakete Z0 bis Z6 der
Reihe nach. Erfüllt ist das Ziel erst, wenn alles davon im Gespräch
sichtbar belegt ist:
1. Ein automatischer Durchlauf spielt eine neue Partie mit den neuen
   Regeln vom leeren Start bis zur ersten versorgten Siedlung und
   weiter bis zum ersten LKW, ohne geschenkte Waren.
2. Ein Test zeigt, dass jede Forschung, jedes Gebäude und jede Ware
   erreichbar ist und einen Verwendungszweck hat.
3. typecheck, lint, npm test, build und test:e2e laufen nach der
   letzten Änderung fehlerfrei, alte Spielstände laden unverändert.
4. docs/zivilisation/BERICHT.md und die Projektdokumente sind
   nachgetragen, `git status` ist sauber.
Oder stoppe, wenn `date` 8 Stunden nach der Startzeit in
docs/zivilisation/FORTSCHRITT.md liegt und der letzte Stand startbar
und committet ist. Keine Rückfragen, nicht pushen, main nicht ändern.
Gib nach jedem Paket `date`, Testergebnis und nächsten Schritt aus.
```

---

# Teil 1: Leitbild

## Der Satz

**Du baust nicht für eine Firma, sondern für Menschen. Aus deiner Fabrik wird eine Zivilisation, die erst einen Planeten, dann ein Sternsystem und vielleicht einmal mehr versorgt.**

Der Aufbau einer großen Produktion bleibt der Kern, wie bei Satisfactory. Eigen wird das Spiel durch das, wofür produziert wird und was daraus entsteht.

## Was fest steht

Vom Auftraggeber entschieden (27.12.2026):

- Der Kern ist der Aufbau einer großen Produktion.
- Der rote Faden ist die Entwicklung zur Zivilisation der Stufe 1, später 2 und vielleicht 3.
- Der Weg ist nachvollziehbar: Kohle, Atomkraft, erneuerbare Energie, Kernfusion, irgendwann eine Dyson-Sphäre.
- Es gibt zwei Planeten, die umeinander kreisen, und einen Weltraumfahrstuhl dazwischen (`PLANET2.md`, `KUGEL.md`).
- Eine Unterwasserwelt gehört dazu, vielleicht unter der Eisdecke eines Eiskörpers.
- Das Spiel soll über Satisfactory hinausgehen und nicht dasselbe in anderer Umgebung sein.

Alles Weitere in Teil 1 ist ein Vorschlag. Du darfst ihn verbessern, wenn du einen Grund nennst.

## Abgrenzung

- Satisfactory hat auch einen Weltraumfahrstuhl. Dort ist er eine Abgabestelle für Bauteile. **Unserer ist ein Verkehrsweg:** Man fährt mit, Waren, Strom und Menschen gehen in beide Richtungen, und drüben wird weitergebaut.
- Dyson Sphere Program hat Dyson-Sphären. Die Sphäre allein macht uns also nicht besonders. **Besonders ist, dass Menschen da sind, die sie brauchen**, und dass man den Weg dorthin zu Fuß in lebendigen Welten geht.
- Prüffrage für jede neue Funktion: Würde sie in Satisfactory genauso funktionieren? Dann fehlt noch die eigene Idee.

## Fünf Regeln

1. **Die Bevölkerung ist der Kunde.** Sie braucht dauerhaft Waren und gibt etwas zurück: Fachkräfte, Forschung, Hilfe beim Bau, neue Bedürfnisse.
2. **Bedarf pro Minute statt einmaliger Mengen.** Einmalige Lieferungen sind für Bauwerke da, die man danach sieht und benutzt.
3. **Nichts geschieht aus der Ferne.** Waren zählen erst, wenn sie angekommen sind.
4. **Jede Stufe ändert, was der Spieler tut,** nicht nur die Zahlen: Handgriffe, Maschinen, Fabriken, Netze, Welten.
5. **Altes bleibt nützlich.** Die erste Eisenlinie steckt noch in der Dyson-Sphäre. Keine Ware und kein Gebäude ohne Verwendung.

## Der Weg

| Zeit | Energie | Was der Spieler lernt | Was es eröffnet |
|---|---|---|---|
| Ankunft | Biomasse | Handarbeit ablösen | erste Linie, erste Siedler |
| Industrie | Kohle, dann Brennstoff | Ketten, Stahl, Transport | Siedlung wächst |
| Hochtechnik | Kernspaltung | Kühlung, Abfall, Sicherheit | genug Strom für das große Bauwerk |
| Verbundene Welten | Wind, Sonne, Erdwärme, Speicher | Schwankung ausgleichen | Fahrstuhl, zweiter Planet |
| Unter dem Eis | Erdwärme am Meeresgrund | Druck, Dunkelheit, Versorgung von außen | Brennstoff für die Fusion |
| Stern im Kraftwerk | Kernfusion | Anfahren mit riesigem Startstrom | Stufe 1, Werften |
| Das System | Sammler, Schwarm, Sphäre | ganze Werke statt einzelner Maschinen setzen | Stufe 2 |
| Darüber hinaus | offen | Welten, die sich selbst versorgen | Stufe 3 als Horizont |

Dazu Ideen, die nur in dieser Welt funktionieren:

- **Der andere Planet verdeckt täglich die Sonne.** Solarkraft fällt dann aus. Die abgewandte Seite des Partners hat genau dann Tag. Eine Leitung durch den Fahrstuhl löst das Problem.
- **Der erste Planet hat eine eigene Kraft** (`designpilot/leben/VISION.md` im Zweig `leben-runde3`). Sie bietet sich als Energiequelle an, die es in keinem anderen Spiel gibt.
- **Man beginnt auf dem fremden Planeten** und sieht den vertrauteren am Himmel. So hat man ab der ersten Minute ein Ziel, das niemand erklären muss.
- **Am Himmel stehen schon zwei Monde.** Einer könnte der Eiskörper mit dem Meer darunter sein. Meerwasser liefert Deuterium, und das braucht die Fusion. So ist die Unterwasserwelt ein Teil des Weges und kein Nebenschauplatz.

## Wie man die Stufe misst

Die Kardaschow-Skala misst, wie viel Energie eine Zivilisation nutzt. Stufe 1 bedeutet: so viel, wie der Planet von seinem Stern erhält. Unsere Planeten sind klein, deshalb wird das ein **ehrliches, erreichbares Spielziel**:

- Leistung = Sonnenleistung je Quadratmeter × π × Radius². Mit 1.361 W/m² wie bei der Erde und R = 1.304 m sind das rund **7,3 GW**.
- Zum Vergleich: Ein Reaktor liefert im heutigen Regelwerk 20 MW, der größte Verbraucher braucht 2 MW. Für Stufe 1 braucht man also Fusion oder eine sehr große Industrie. Genau das ist gewollt.
- Der Wert wird aus den Planetendaten berechnet, weil sich die Größe noch ändern kann.
- Gezählt wird nur **genutzte** Energie: für Menschen, Produktion und Bauwerke. Leer laufende Kraftwerke zählen nicht.
- Dazu gehört immer eine versorgte Bevölkerung (`design/CIVILIZATION_SYSTEM.md`). Erreichte Stufen gehen nicht verloren.
- Stufe 2 wird später im Maßstab des Spiels festgelegt. Stufe 3 bleibt ein Horizont und wird nicht versprochen.

## Größe

Eine große Produktion braucht viele Gebäude. Heute ist bei 4.096 Gebäuden Schluss, Bänder mitgezählt, und ein Spielstand darf 5 MiB groß sein. Für Stufe 1 auf zwei Planeten reicht das nicht. Zwei Wege gehören zusammen: höhere Grenzen und ab einer gewissen Größe das Setzen ganzer Werke aus gespeicherten Baugruppen.

---

# Teil 2: Erster Umbau

## Ziel

Die neue Idee wird im bestehenden Spiel spürbar: **Fabrik versorgt Siedlung, Siedlung bringt die Fabrik voran.** Neue Energiearten, Weltraum und Unterwasserwelt folgen in eigenen Läufen.

## Befund vom 27.12.2026

Im Code gelesen und nachgerechnet, Stand 0.11.5, Industrieprofil:

1. `deliverFromStorage` und `startResearch` nehmen Waren aus jedem Lager der Welt, unabhängig von der Entfernung. `design/TECHNOLOGY_TREE.md` verlangt für Forschung einen örtlichen Vorrat.
2. Schnellreise ist ab Beginn zwischen Werk und Ostregion möglich, sofort und mit bis zu 500 Teilen im Gepäck. Ein LKW lädt 69 Stahlträger.
3. Aufträge verlangen einmalige kleine Mengen, etwa 30 Computer oder 20 Batterien. Dauerbedarf gibt es erst mit der Siedlung, und je eine Linie deckt 100 Einwohner.
4. Alle 39 Forschungen zusammen brauchen in den Maschinen rund 5.800 kWh, das sind etwa 80 Gebinde Kohle. Kernkraft wird von nichts verlangt.
5. Kautschuk und Brennstoff dienen nur einem Auftrag. LKW fahren mit Batteriezellen und kommen erst nach Computern.
6. Die Siedlung wird mit `settlement_services` gegründet, Nahrung und Trinkwasser erst danach mit `water_and_food` möglich. Bis dahin schrumpft sie von 20 auf 10.
7. Einwohnerzahl und Attraktivität haben keine Wirkung außerhalb des Siedlungsziels.
8. Nach Phase C zeigt die Station „Alle Phasen abgeschlossen · Freies Spiel“, während der Chemieauftrag wartet.

Prüfe jeden Punkt am aktuellen Stand, bevor du ihn änderst.

## Grenzen

- Zweig `zivilisation`, abgezweigt von `design/labor-modelle`. Dort sind `main` 0.11.5 und die abgenommenen Gebäude schon enthalten. **Lokale Commits sind in diesem Zweig hiermit freigegeben.** Nicht pushen, nichts zusammenführen, `main` nicht ändern.
- Die neuen Regeln sind ein **eigenes Regelprofil für neue Partien**. Alte Spielstände laden und verhalten sich wie bisher. `tests/fixtures/saves` nur ergänzen.
- `AGENTS.md` gilt. Simulation und Daten kennen weder Babylon noch DOM oder Uhr.
- Das Spiel zieht bald auf Kugeln um, und Regionen können dann anders aussehen. Neue Regeln hängen an Bauwerken und Entfernungen, nicht an den Namen „Werk“, „Ost“ und „Nord“.
- Keine neuen 3D-Modelle. Wo eines fehlt, ein vorhandenes nutzen und in `BERICHT.md` als Wunsch notieren.
- Kein Zwang, der nur nervt: Mangel bremst das Wachstum, zerstört aber keinen Fortschritt.
- Tests nie löschen, überspringen oder aufweichen, damit etwas besteht.

## Pakete

Wie du sie löst, entscheidest du. Nach jedem Paket gibt es einen startbaren Build und einen Commit.

- **Z0 Entwurf.** Auf höchstens drei Seiten in `docs/zivilisation/ENTWURF.md`: Ablauf der ersten Stunden, was die Siedlung braucht und zurückgibt, neue Reihenfolge der Forschung. Drei verschiedene Ansätze für das Zurückgeben entwerfen, einen wählen. Als Eintrag in `docs/DECISIONS.md`, Status „vorgeschlagen“. Dazu den automatischen Durchlauf vorbereiten, der alles Folgende misst.
- **Z1 Waren müssen ankommen.** Station und Forschung verbrauchen nur, was bei ihnen eingetroffen ist, per Band, Fahrzeug oder von Hand. Schnellreise bleibt bequem, ersetzt aber keinen Transport.
- **Z2 Frühe Siedlung.** Die ersten Menschen kommen früh, mit wenigen Bedürfnissen, die der Spieler dann schon erfüllen kann. Weitere Bedürfnisse kommen erst, wenn die nötige Technik da ist.
- **Z3 Die Siedlung gibt etwas zurück.** Wachstum verändert spürbar, was möglich ist. Bedarf steigt mit der Bevölkerung so, dass größere Fabriken nötig werden. Bestehende Aufträge werden zu Dauerbedarf oder zu Bauwerken, die man danach sieht.
- **Z4 Transport zur richtigen Zeit.** Einfache LKW kurz nach der Chemie, mit Brennstoff und Kautschuk. Batteriefahrzeuge und Züge bleiben als bessere Stufe.
- **Z5 Energie zählt.** Verbrauch so abstimmen, dass Kohle, Brennstoff und Kernkraft nacheinander sinnvoll werden. Eine Anzeige nennt genutzte Leistung und den Weg bis Stufe 1.
- **Z6 Rundgang.** Den ganzen Ablauf auf Lücken, falsche Texte, nutzlose Waren und Leerlauf prüfen. Bekannten Textfehler beheben.
- **Danach, falls Zeit bleibt:** Grenze von 4.096 Gebäuden untersuchen. Messen, was Simulation, Bild und Spielstand bei 10.000 und 20.000 Gebäuden begrenzt, und einen Vorschlag schreiben.

## Arbeitsweise

1. Zeiten in `docs/zivilisation/FORTSCHRITT.md` mit `date` festhalten, zuerst die Startzeit.
2. Erst den Test für das Verhalten schreiben, dann umsetzen.
3. Nach jedem Paket den Durchlauf spielen lassen und eine Zeitleiste schreiben: Wann kommt welcher Schritt, wo wartet man länger als fünf Minuten ohne Aufgabe, welche Maschine wird mehrfach gebraucht?
4. Oberfläche im laufenden Spiel aufnehmen und die Bilder mit Read ansehen. Jede Anzeige sagt, was fehlt und was man tun kann.
5. Während der Arbeit nur betroffene Tests ausführen, am Ende jedes Pakets `npm run typecheck`, `npm run lint`, `npm test` und `npm run build`.
6. Nach drei erfolglosen Versuchen am selben Problem den Lösungsweg wechseln.

Niemand antwortet während des Laufs. Triff bei Unklarheit die Wahl, die zum Leitbild passt und sich leicht zurücknehmen lässt, und notiere sie unter „Annahmen“. Beende nur Prozesse, die du selbst gestartet hast.

## Letzte 60 Minuten

1. Nichts Neues beginnen, Unfertiges zurücknehmen.
2. `npm run test:e2e` und den Durchlauf vollständig ausführen.
3. `docs/zivilisation/BERICHT.md`: Zeitleiste vorher und nachher, Entscheidungen für den Auftraggeber, Vorschlag für den nächsten Lauf. Klar trennen, was gemessen ist und was nur ein Mensch beurteilen kann, vor allem ob es Spaß macht.
4. `docs/IMPLEMENTATION_STATUS.md`, `docs/DECISIONS.md`, `docs/RELEASE_NOTES.md` und `IRON_FRONTIER_MASTER_HANDOVER/ROADMAP.md` nachtragen.
5. Eine Anleitung für einen Spieltest von 30 Minuten schreiben, für jemanden, der das Spiel nicht kennt.
6. Committen.
