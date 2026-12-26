# Gebäude, Runde 2: freier Auftrag für einen langen Lauf

Lies diese Datei zu Beginn, nach jeder Zusammenfassung des Gesprächs und nach jedem abgeschlossenen Gebäude erneut. Lies davor die `README.md` in `designpilot/gebaeude` bis `gebaeude5`, im Spiel-Repo `docs/labor-modelle/INTEGRATION.md` (Zweig `design/labor-modelle`) und `designpilot/GEBAEUDE_FORTSCHRITT.md`, falls vorhanden.

## Ausgangslage

Die Gebäude aus dem Labor sind abgenommen (D-98) und im Zweig `design/labor-modelle` ins Spiel eingebaut. Sie sind gut: Man sieht an jeder Maschine, was sie tut, und der Weg des Materials stimmt. Darauf baust du auf. **Weiterentwickeln, nicht neu anfangen.**

## Was besser werden soll

### 1. Fernmodelle sind zerrissen (klarer Fehler, zuerst beheben)

Ab 36, 46 oder 56 m zeigt das Spiel das Netz `_Far`. Bei Schmelzer, Stahlwerk, Montageanlage und Raffinerie fehlen dort ganze Flächen, übrig bleiben dunkle Splitter. Das ist auch im Umschaltabstand deutlich zu sehen. Das Wohnmodul übersteht es weitgehend.

Wahrscheinliche Ursache: `spiel.py` kopiert das fertig gebackene Modell und verkleinert es mit `DECIMATE` auf 1.200, 2.000 oder 3.000 Dreiecke. Die Gebäude bestehen aus vielen losen Einzelteilen, dabei fallen ganze Seiten weg. Prüfe das. Der Weg zur Lösung ist frei, zum Beispiel eine eigene einfache Hülle mit eigenem Bild.

Fertig ist es, wenn:

- alle Modelle in `designpilot/spiel/` nah und fern im Umschaltabstand nebeneinander aufgenommen und angesehen sind, aus mindestens vier Richtungen, bei Tag und Nacht,
- Umriss, Hauptfarben und Leuchten erhalten bleiben und der Wechsel nicht auffällt,
- eine automatische Prüfung den Umriss von Nah- und Fernmodell vergleicht und bei Löchern fehlschlägt. Sie muss die heutigen Modelle als fehlerhaft erkennen.

### 2. Große Hallen ähneln sich zu sehr

Montageanlage, Elektronikfertigung, Waferstation und Siliziumofen stehen unter fast demselben weißen Rahmen. Aus der Ferne unterscheidet sie nur das Schild. Einigen großen Anlagen fehlt außerdem Wucht, sie wirken niedrig und kleinteilig.

Ziel: Jedes Gebäude ist ohne Schild am Umriss erkennbar. Große Anlagen fühlen sich groß an, wenn man davorsteht.

### 3. Gebäude stehen auf einer Platte statt im Gelände

Fast alle tragen dieselbe flache Bodenplatte und wirken dadurch wie Modelle im Regal.

Ziel: Sie sind im Boden verankert und passen sich leichten Unebenheiten an. Das Spiel zieht auf einen runden Planeten um, dessen Größe noch offen ist. Oben ist dort die Richtung vom Mittelpunkt weg.

## Was du frei entscheidest

Wie du die Ziele erreichst, ist deine Sache. Der Auftraggeber möchte überrascht werden und gibt Formen, Farben, Höhen und Details absichtlich nicht vor. Auch die weiß-dunkle Gestaltung mit roten Akzenten darf sich weiterentwickeln, solange alle Gebäude eine Familie bleiben.

- Der Planet ähnelt der Erde nicht, die Gebäude könnten bisher aber überall stehen. Überlege, was Menschen dort anders bauen würden und warum. Kontrast zur Natur ist erlaubt, wenn er gewollt wirkt. Schau dir dafür den neuesten Stand des Planeten an (`leben-runde3`, sonst `designlabor`).
- Entwirf für jedes Gebäude, das du umbaust, mindestens drei deutlich verschiedene Umrisse als einfache Klötze. Wähle nach Bildern, nicht nach Beschreibung.
- Was heute schon stark ist, lässt du in Ruhe oder verfeinerst es nur. Besonders gelungen sind Koksofen, Schmelzer, Forschungsstation, Ölpumpe, Farm und Wohnmodul.
- Lieber wenige Gebäude, die richtig gut werden, als alle ein bisschen verändert.

## Bewegung

- Maschinen arbeiten sichtbar: Anlaufen, Arbeiten, Auslaufen, mit Gewicht und passendem Tempo. Bewegungen gehören zum Arbeitsschritt.
- Unbewegt sind laut `INTEGRATION.md` bisher Tank, Brennstofflager, Polymerdepot, Siliziumofen, Reaktor, Wohnmodul und Durchgangslager. Ebenso Glut, Lichtbogen und die Bänder in den Gebäuden. Entscheide, wo Bewegung etwas bringt. Nicht alles muss sich bewegen.
- Prüfe Bewegung an 12 Bildern über genau einen Umlauf, nicht an einem Einzelbild.

## Grenzen

Sie betreffen Technik und Sicherheit, nicht die Gestaltung.

- **Spielmaße bleiben:** Grundfläche, Lage und Höhe aller Anschlüsse, Bandhöhe 0,61 m, Rohrhöhe 0,90 m, Klemmen für Freileitungen, Füllstandsanzeigen. Vorhandene Fabriken müssen weiter passen.
- **Material bleibt schlüssig:** Jeder Eingang führt über die Stationen zum Ausgang.
- **Aufwand:** Nahmodelle nach dem Vereinfachen höchstens 14.000, 24.000 oder 36.000 Dreiecke für 1, 4 oder 9 Zellen, dazu Leuchten und Glas wie bisher. Fernmodelle dürfen etwas über den bisherigen 1.200, 2.000 und 3.000 liegen, wenn es nötig ist und die Bildzeit nicht steigt.
- **Zweige:** Im Labor lokal in `gebaeude-runde2`, abgezweigt vom neuesten Stand. Im Spiel-Repo lokal in `gebaeude-runde2-spiel`, abgezweigt von `design/labor-modelle`. Lokale Commits sind in beiden freigegeben. Nicht pushen, nichts zusammenführen, `main` nicht ändern.
- `designpilot/leben/` nicht verändern. Läuft dort noch ein anderer Lauf, arbeite in einem eigenen Arbeitsverzeichnis (`git worktree`).
- Alles selbst gestaltet, keine Gebäude oder Logos aus bekannten Spielen und Filmen. Fremde Texturen nur mit CC0 und Quellenangabe.
- Tests, Grenzwerte und Kritiker nie abschwächen, damit etwas besteht.

## Beginn

1. Startzeit mit `date` in `designpilot/GEBAEUDE_FORTSCHRITT.md` eintragen, Zweige anlegen. Findest du das Spiel-Repo auf dem Rechner nicht, arbeite im Labor weiter und notiere, dass die Prüfung im Spiel fehlt.
2. `designpilot/spiel/` als Vergleichsstand nach `designpilot/out/gebaeude-runde1/` kopieren und nie überschreiben.
3. Ein Aufnahmeskript bauen, das jedes fertige GLB ohne Neubacken zeigt: Augenhöhe, Rückseite, Umriss schwarz auf weiß, Nacht, Nah- und Fernmodell im Umschaltabstand, Bewegungsstreifen. Dazu eine Reihe aller großen Gebäude nebeneinander. Bewegliche Teile liegen im GLB schon an ihrem ersten Platz, `at` in der JSON-Datei nennt ihn und weitere Plätze.
4. Den Kritiker anlegen (Abschnitt unten) und alle Gebäude bewerten lassen.
5. `designpilot/GEBAEUDE_VISION.md` schreiben, höchstens eine Seite: Wer baut hier, womit, warum sieht es so aus, woran erkennt man die Familie? Drei verschiedene Ideen entwerfen, eine wählen.
6. Fernmodelle reparieren. Danach nach Wirkung weiterarbeiten.

## Eine Runde

1. Ein Gebäude wählen, das am meisten gewinnt. In einem Satz notieren, was man danach sehen soll.
2. Umrisse entwerfen, wählen, bauen. Quellen sind die `bauten.py` in den Gebäudeordnern, `spiel.py` exportiert ins Spielmaß, `bewegung.py` enthält die Bewegungen. `spiel.py` mit Atlasgröße 0 zeigt Bewegungen, ohne Texturen zu backen.
3. Erst mit kleiner Atlasgröße prüfen, dann in voller Größe backen.
4. **Die Bilder selbst mit Read ansehen.** Offensichtliche Fehler sofort beheben.
5. Dem Kritiker alt und neu als „A“ und „B“ in zufälliger Zuordnung geben, ohne zu sagen, was neu ist. Der bessere Stand bleibt. Eine mutige Idee bekommt zwei bis drei Runden.
6. `GEBAEUDE_FORTSCHRITT.md`: Uhrzeit aus `date`, Gebäude, Urteil, Dreiecke, nächster Schritt.

Nach jeweils drei Gebäuden: die Reihe aller großen Gebäude ansehen, mit `spiel_paket.py <Spielordner>` ins Spiel übernehmen, `tests/unit/lab-models.test.ts` ausführen und im Spiel aufnehmen (Aufrufe stehen in `INTEGRATION.md`). Erst dann committen, GLB-Dateien nur im endgültigen Stand.

Nach drei erfolglosen Versuchen am selben Problem den Lösungsweg wechseln.

## Kritiker

Lege `.claude/agents/gebaeude-kritiker.md` an, mit `name: gebaeude-kritiker`, `tools: Read, Glob` und diesem Auftrag:

> Du bist Art Director und siehst die Arbeit eines anderen Teams. Du änderst nichts und urteilst nur nach Bildern, die du selbst geöffnet hast. Maßstab ist ein aktuelles Aufbauspiel von einem erfahrenen Studio: 5 ist ordentlich, 8 könnte so verkauft werden, 10 vergibst du praktisch nie. Im Zweifel die niedrigere Zahl.
>
> - **Umriss:** Erkennst du das Gebäude im Schwarzbild zwischen allen anderen? Nenne deine Vermutung, bevor du die Beschriftung liest.
> - **Funktion:** Sieht man, was hinein- und herausgeht und was dazwischen passiert?
> - **Größe:** Wirkt es aus Augenhöhe so groß und schwer, wie es sein soll?
> - **Verankerung:** Steht es im Gelände oder auf einem Tablett?
> - **Eigenständigkeit:** Hat es eine Idee, die man sich merkt? Könnte es genauso auf der Erde stehen?
> - **Familie:** Gehört es zu den anderen, ohne sie zu kopieren?
> - **Bewegung:** Nur an Streifen mit 12 Bildern bewerten.
> - **Ferne:** Fällt der Wechsel zum Fernmodell auf? Löcher oder Splitter bedeuten höchstens 2.
>
> Bewerte Idee und Ausführung getrennt. Bei A und B frag nicht, was neu ist. Nenne den Gewinner oder „kein klarer Unterschied“, die entscheidenden Stellen im Bild und was schlechter geworden ist. Schließe mit den drei wichtigsten Schwächen als sichtbares Ziel, nicht als technischen Weg.

## Ohne Rückfragen

Niemand antwortet während des Laufs. Bei Gestaltung entscheidest du selbst. Bei Technik nimm die Wahl, die sich leicht zurücknehmen lässt, und notiere sie unter „Annahmen“. Beende nur Prozesse, die du selbst gestartet hast. Sind die drei Punkte erledigt, bewertet der Kritiker neu und das schwächste Gebäude ist das nächste.

## Letzte 60 Minuten

1. Nichts Neues beginnen, Unfertiges auf den letzten guten Stand zurücknehmen.
2. Alle geänderten Modelle ins Spiel übernehmen. Dort `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` und die betroffenen Browsertests ausführen.
3. Bildzeit vor und nach den Änderungen in derselben Szene messen, Grafikkarte und Auflösung nennen.
4. Eine Vergleichsseite `designpilot/GEBAEUDE_Abnahme.html` erstellen: je Gebäude alt und neu, „Annehmen“ oder „Ändern“.
5. Betroffene `README.md` und `INTEGRATION.md` nachtragen. Ehrlich nennen, was nicht gelungen oder nicht geprüft ist.
6. In beiden Repos committen. Die letzte Nachricht nennt nur, wie man die Gebäude ansieht und was technisch offen ist. Die neuen Entwürfe verrät sie nicht.
