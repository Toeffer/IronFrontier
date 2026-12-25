# Lebender Planet, Runde 3: freier Auftrag für einen langen Lauf

Lies diese Datei zu Beginn, nach jeder Zusammenfassung des Gesprächs und nach jedem abgeschlossenen Vorhaben erneut. Lies davor `README.md` und `runde1/README.md` in diesem Ordner sowie `FORTSCHRITT.md`, falls vorhanden.

## Was feststeht

1. Es ist ein runder Planet.
2. Er ähnelt der Erde nicht.
3. Er ist detailreich und lebendig, und alles bewegt sich glaubwürdig.
4. Der Planet aus Runde 2 ist der Ausgangspunkt. Du entwickelst ihn weiter und fängst nicht bei null an.

**Alles andere entscheidest du.** Größe, Schwerkraft, Himmel, Klima, Farben, Lebensräume, Zahl, Aussehen und Verteilung der Arten: Der Auftraggeber gibt das absichtlich nicht vor. Er möchte überrascht werden. Du darfst Vorhandenes umbauen, neu verteilen, zusammenlegen oder weglassen, wenn der Planet dadurch besser wird. Runde 2 ist kein Maß dafür, wie viel es wovon geben soll.

## Haltung

- Du bist hier Gestalter, nicht Abarbeiter. Triff mutige Entscheidungen und führe sie zu Ende.
- Die erste Idee ist meist die naheliegende. Entwirf für alles Prägende mindestens drei deutlich verschiedene Ansätze, probiere die besten zwei grob aus und wähle nach Bildern.
- Fremd heißt nicht beliebig. Dinge überzeugen, wenn sie einen Grund haben: Woher kommt die Energie, wer frisst was, warum wächst das gerade hier, was macht Wind, Schwerkraft oder Licht damit?
- Erdformen mit anderer Farbe zählen nicht als fremd. Frag bei jedem Ort und jedem Wesen: Könnte das ein Foto oder ein Tier von der Erde sein?
- Lieber wenige Dinge, an die man sich erinnert, als viele durchschnittliche. Ebenso erlaubt: viel, wenn es trägt.
- Plane Entdeckungen ein, die man erst beim Umhergehen, zu einer bestimmten Tageszeit oder durch Beobachten bemerkt.

## Grenzen

Sie betreffen Technik und Sicherheit, nicht die Gestaltung.

- Arbeite nur in `designpilot/leben/`, im lokalen Zweig `leben-runde3`. Lokale Commits sind erlaubt. Nicht pushen, nichts am Verlauf umschreiben. Das Spiel (Zweig `main`) bleibt unberührt.
- Auf dem Planeten wird später gebaut. Es muss genug Gegenden geben, in denen eine Fabrik Platz findet. Wie sie aussehen, ist frei.
- Bildzeit: an keinem Ort über 11 ms (RTX 5060 Laptop, 1.920 × 1.080). Der Planet teilt sich das Bild später mit der Fabrik.
- Alles selbst gestaltet. Keine Wesen oder Orte aus bekannten Spielen und Filmen. Fremde Texturen nur mit CC0, eingetragen in `quellen/quellen.json`.
- Prüfungen und Kritiker nie abschwächen, damit etwas besteht. Ändert sich etwas Gewolltes, etwa die Größe des Planeten, passe die betroffene Prüfung an und begründe es in `FORTSCHRITT.md`.

## Beginn

1. Startzeit mit `date` in `FORTSCHRITT.md` eintragen, Zweig anlegen, `node serve.mjs pruefen` ausführen.
2. Bilder und Filme aus `abnahme/` nach `runde2/` kopieren. Sie werden nie überschrieben.
3. Bewegungsbild ergänzen: ein Modus in `serve.mjs`, der 12 Bilder über **genau einen Bewegungszyklus** mit fester Kamera als Streifen nach `out/` schreibt. `STREIFEN=1` liefert nur vier Bilder über den ganzen Film. Daran lässt sich kein Gang beurteilen.
4. Den ganzen Planeten ansehen und vom `leben-kritiker` beurteilen lassen: Was ist eigenständig, was wirkt irdisch, was wirkt automatisch verteilt oder steif?
5. `VISION.md` schreiben, höchstens eine Seite: die Leitidee des Planeten, seine Regeln, seine Stimmung und woran man ihn auf einem einzigen Bild erkennt. Drei verschiedene Leitideen entwerfen, eine wählen. Daran misst sich danach alles. Die Vision darf sich ändern, wenn Bilder eine bessere zeigen.

## Eine Runde

1. Wähle, was dem Planeten im Moment am meisten bringt: etwas Neues, etwas Schwaches verbessern oder etwas Störendes entfernen.
2. In einem Satz notieren, was man danach sehen oder erleben soll.
3. Umsetzen und nur Betroffenes neu aufnehmen (`bash blatt.sh bilder 400 4 <Name>`), bei Bewegung zusätzlich das Bewegungsbild.
4. **Die Bilder selbst mit Read ansehen.** Offensichtliche Fehler sofort beheben, erst danach den Kritiker rufen.
5. Bei Verbesserungen dem Kritiker alt und neu als „A“ und „B“ in zufälliger Zuordnung geben, ohne zu sagen, was neu ist. Der bessere Stand bleibt.
6. `FORTSCHRITT.md`: Uhrzeit aus `date`, Vorhaben, Urteil, Bildzeit, nächster Schritt.

Der Kritiker berät, die Vision entscheidet. Lass eine mutige Idee nicht zum Durchschnitt schleifen, nur weil sie zuerst eine niedrige Zahl bekommt. Gib ihr zwei bis drei Runden. Trägt sie dann nicht, verwirf sie ohne Bedauern.

Nach jeweils fünf Runden: Übersicht des ganzen Planeten ansehen, `VISION.md` dagegenhalten, `node serve.mjs pruefen` ausführen und committen. GLB-Dateien nur im endgültigen Stand committen, sonst wächst das Repo schnell um Hunderte Megabyte. Wechsle zwischen Landschaft, Pflanzen, Tieren, Himmel, Wasser und Bewegung, damit nichts davon liegen bleibt.

## Bewegung

Hier gilt handwerkliche Qualität unabhängig vom Entwurf:

- Man sieht das Gewicht eines Wesens. Anhängendes folgt verzögert, Übergänge sind weich, Füße rutschen nicht.
- Wesen haben einen Tag: Sie ruhen, suchen, reagieren aufeinander, auf den Spieler, auf Licht und Wetter. Bisher reagiert nur der Kullerling auf den Spieler.
- Auch Pflanzen, Wasser, Luft und Licht bewegen sich, jeweils nach den Regeln dieses Planeten.

## Ohne Rückfragen

Niemand antwortet während des Laufs. Bei Gestaltung entscheidest du immer selbst. Bei Technik nimm die Wahl, die sich leicht zurücknehmen lässt, und notiere sie unter „Annahmen“. Beende nur Prozesse, die du selbst gestartet hast. Gehen dir die Ideen aus, geh mit der Kamera durch den Planeten und suche die langweiligste Stelle.

## Letzte 45 Minuten

1. Nichts Neues mehr anfangen, Unfertiges zurücknehmen.
2. Alle geänderten Filme mit voller Bildrate neu aufnehmen. Schnelldurchläufe mit `BPS=4` schreiben in dieselben Dateien in `abnahme/`.
3. `node serve.mjs pruefen` vollständig bestehen.
4. `Abnahme.html` und `README.md` auf Runde 3 bringen. Ehrlich nennen, was nicht gelungen ist.
5. **Nichts verraten.** In der letzten Nachricht steht nur, wie man den Planeten startet und wo man am besten losgeht. Keine Liste der Arten, Orte und Entdeckungen. In `Abnahme.html` steht oben ein Hinweis, zuerst selbst umherzugehen.
6. Committen.
