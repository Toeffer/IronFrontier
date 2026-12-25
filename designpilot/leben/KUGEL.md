# Das Spiel kommt auf den runden Planeten: Auftrag für einen langen Lauf ohne Rückfragen

Lies diese Datei zu Beginn, nach jeder Zusammenfassung des Gesprächs und nach jedem Paket erneut. Lies davor `AGENTS.md` und die dort genannten Dokumente, `docs/BACKLOG.md` sowie `docs/kugel/FORTSCHRITT.md`, falls vorhanden.

## Entscheidung des Auftraggebers (25.12.2026)

IronFrontier findet künftig auf einem runden Planeten statt. Die ebene Karte war der einfache Anfang. Vorlage ist der „Lebende Planet“ im Zweig `designlabor`, Ordner `designpilot/leben`. Vorhandene Regeln, Gebäude, Forschung und Aufträge bleiben und ziehen um. Es wird **weiterentwickelt, nicht neu geschrieben**.

## Ziel dieses Laufs

Eine spielbare Kugelwelt als eigener Welttyp: starten, um den Planeten gehen, die erste Eisenlinie bauen, speichern, laden, weiterspielen. Weniger Umfang, dafür vollständig und geprüft.

## Was offen ist

Fest steht nur: Es ist ein runder Planet, der der Erde nicht ähnelt. Größe, Lebensräume, Arten und Verteilung kann der Designzweig jederzeit ändern. Deshalb:

- Radius, Zahl der Gebiete, Arten, Dichten und Farben kommen aus den Planetendaten, nie fest aus dem Code. Tests laufen mit mindestens zwei verschieden großen Planeten.
- Ein neuer Stand aus dem Designzweig muss sich durch Austausch der Daten übernehmen lassen.
- Sieh vor Beginn nach, welcher Stand der neueste ist (`leben-runde3` oder `designlabor`), und nimm diesen.

## Wie gebaut wird, entscheidest du nach dem Versuch

Ziel ist möglichst freies Bauen auf dem ganzen Planeten. Bekannt ist:

- **Würfelseiten als Raster** (Vorschlag der Labor-README): Bei 512 Zellen je Seite und R = 1.304 m sind die Zellen in der Mitte 4,00 m breit, an den Kanten nur 2,83 m, und in den Ecken stehen die Achsen im Winkel von 60 statt 90 Grad. Diese Verzerrung verschwindet auch auf einem größeren Planeten nicht.
- **Örtliche Raster** um einen Mittelpunkt, wie `Ort` in `welt/kugel.js`: Bei 512 × 512 m und R = 1.304 m fehlen in der äußersten Ecke rund 5 cm je Zelle. Auf einem größeren Planeten wird das weniger. Der Spieler könnte solche Raster selbst an fast jeder Stelle beginnen.
- Andere Lösungen sind erlaubt.

Vergleiche in K0 mindestens zwei Ansätze im Bild. Wähle den, der dem Spieler am meisten Freiheit lässt, ohne sichtbare Lücken und ohne die Simulation umzuschreiben. Die Simulation soll innerhalb eines Rasters weiter mit ganzzahligen `x`/`z` rechnen, damit Bänder, Rohre, Strom und vorhandene Tests gültig bleiben.

## Grenzen

- Arbeite im lokalen Zweig `kugel-welt`, abgezweigt vom aktuellen `main`. **Lokale Commits in diesem Zweig sind hiermit freigegeben.** Nicht pushen, nicht nach `main` zusammenführen.
- Die Kugel ist ein neuer Generator neben `terrain`, `testflat` und `world`, mit eigener Versionsnummer und eigenem Spielstandschema. Alte Spielstände laden weiter, `tests/fixtures/saves` wird nur ergänzt.
- „Neues Spiel“ startet weiter auf der bisherigen Karte. Die Kugel erscheint unter „Neue Welt“ als „Planet (Vorschau)“, bis der Auftraggeber sie abnimmt.
- Architekturregeln aus `AGENTS.md` gelten: Simulation und Daten kennen weder Babylon noch DOM oder Uhr. Kugelmathematik gehört als reine Funktionen nach `src/core/`.
- Der Laborcode ist Vorlage, keine Bibliothek. Er läuft mit Babylon 9.40, das Spiel mit 8.26. Kein Versionswechsel in diesem Lauf. Was Babylon 9 braucht, notieren und in 8.26 lösen oder weglassen.
- Planetendaten und Modelle nur so viel übernehmen, wie dieser Lauf braucht. Im Labor sind es rund 300 MB Modelle, das Spiel muss weiter offline und als Desktop-App laufen.
- Tests nie löschen, überspringen oder aufweichen, damit etwas besteht.

## Pakete

Nach jedem Paket gibt es einen startbaren Build und einen Commit. Reihenfolge einhalten.

- **K0 Versuch und Messung.** Kleine Szene je Ansatz: Miner, Bänder, Schmelzer und Lager an der günstigsten und an der ungünstigsten Stelle des Rasters. Bilder aus Augenhöhe: Sitzen Gebäude auf dem Boden, schließen Bänder ohne Lücke an? Ergebnis als neuer Eintrag in `docs/DECISIONS.md`, Status „vorgeschlagen“.
- **K1 Rechnen auf der Kugel.** Reine Funktionen für Richtung, Höhe, Raster zu Kugel und zurück, Entfernung entlang der Oberfläche. Tests: Hin- und Rückweg, Pole, Nahtstellen der Würfelseiten, Vergleich mit `kugel.js`.
- **K2 Welttyp.** Generator, Bodenabfragen über `src/core/terrain-access.ts`, Startplatz mit Eisen, Kupfer, Kalkstein, Kohle und Wasser in Reichweite und genug flachem Land für eine Fabrik.
- **K3 Spieler und Kamera.** Oben ist die Richtung vom Mittelpunkt weg. Gehen, Springen, Kollision und Zielen, auch an den Polen und einmal um den Planeten, ohne Ruckeln, Kippen oder Verdrehen.
- **K4 Darstellung.** Boden in Detailstufen, Himmel, Sonne mit örtlicher Tageszeit, Wasser, Bewuchs. Gebäude, Bänder, Items, Leitungen, Rauch und Bauvorschau sitzen richtig auf der Kugel. Weltkoordinaten nahe am Spieler halten, damit nichts zittert.
- **K5 Spielen.** Neue Welt anlegen, Eisenlinie bauen, versorgen, speichern, laden. Browsertest dafür nach dem Muster in `tests/e2e/new-world.spec.ts`.
- **K6 Karte und Wege.** Karte und Wegpunkte auf der Kugel, danach eine zweite Fabrik an einem fernen Ort mit einer Straße dazwischen.

K0 bis K5 sind das Ziel. K6 nur, wenn alles davor steht. Tiere, Züge, schwebende Berge und Unterwasserwelt folgen in eigenen Läufen.

## Arbeitsweise

1. Vor jedem Paket in `docs/kugel/FORTSCHRITT.md` festhalten: Uhrzeit aus `date`, was danach zu sehen oder zu prüfen ist, betroffene Dateien.
2. Erst den Test für das Verhalten schreiben, dann umsetzen.
3. Alles Sichtbare im laufenden Spiel aufnehmen und die Bilder mit Read ansehen. Feste Blickpunkte: günstigste und ungünstigste Stelle des Rasters, Pol, Nahtstelle, Übersicht aus der Höhe. `tests/review/valley.spec.ts` ist das Muster.
4. Während der Arbeit nur betroffene Tests ausführen. Am Ende jedes Pakets: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` und die betroffenen Browsertests.
5. Nach drei erfolglosen Versuchen am selben Problem den Lösungsweg wechseln. Nach zwei weiteren als offen notieren und mit dem fortfahren, was nicht davon abhängt.

Niemand antwortet während des Laufs. Triff bei Unklarheit die Wahl, die sich leicht zurücknehmen lässt, und notiere sie unter „Annahmen“. Beende nur Prozesse, die du selbst gestartet hast.

## Letzte 60 Minuten

1. Nichts Neues beginnen, Unfertiges zurücknehmen.
2. `npm run test:e2e` vollständig ausführen und prüfen, dass bisherige Karten unverändert funktionieren.
3. Bildzeit auf der Kugel mit der Eisenlinie messen, Hardware und Auflösung nennen. Ziel: mindestens 60 Bilder je Sekunde bei 1.920 × 1.080.
4. `docs/IMPLEMENTATION_STATUS.md`, `docs/DECISIONS.md` und `docs/RELEASE_NOTES.md` nachtragen. Nicht geprüftes ausdrücklich nennen.
5. In `docs/kugel/FORTSCHRITT.md` oben: was spielbar ist, wie man es startet, welche Entscheidungen der Auftraggeber treffen muss.
6. Committen.
