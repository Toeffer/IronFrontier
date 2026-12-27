# Zweiter Planet und Doppelsystem: freier Auftrag für einen langen Lauf

Lies diese Datei zu Beginn, nach jeder Zusammenfassung des Gesprächs und nach jedem abgeschlossenen Vorhaben erneut. Lies davor `README.md` in diesem Ordner, `VISION.md`, in `FORTSCHRITT.md` die Urteile 7 bis 10 und `PLANET2_FORTSCHRITT.md` (falls vorhanden).

## Startbefehl

```text
/goal Arbeite designpilot/leben/PLANET2.md ab. Die Gestaltung
entscheidest du selbst, ich möchte überrascht werden. Erfüllt ist
das Ziel erst, wenn alles davon im Gespräch sichtbar belegt ist:
1. Die Ausgabe von `date` liegt mindestens 8 Stunden nach der
   Startzeit in PLANET2_FORTSCHRITT.md.
2. `node serve.mjs pruefen` ist nach der letzten Änderung für beide
   Planeten und das Doppelsystem ohne FALSCH durchgelaufen.
3. Der planet2-kritiker hat den zweiten Planeten nach dem ersten
   begehbaren Stand und am Ende beurteilt.
4. Bilder zeigen jeden Planeten vom anderen aus und beide von außen
   an vier Stellen eines Umlaufs.
5. PLANET2_Abnahme.html und README.md sind fertig, `git status` ist
   sauber.
Vorher nicht aufhören: Ist ein Vorhaben fertig, wähle selbst das
nächste. Keine Rückfragen, nicht pushen, main nicht anfassen. Gib
nach jeder Runde `date`, Urteil und nächsten Schritt aus. Die
letzte Nachricht verrät nichts über Arten, Orte und Entdeckungen.
```

## Was feststeht

1. Es gibt einen zweiten runden Planeten. Er ist **erdähnlicher** als der erste, der bewusst fremd ist.
2. Beide Planeten kreisen umeinander und wenden sich dabei **immer dieselbe Seite** zu.
3. An den beiden Orten, die sich genau gegenüberliegen, kann später im Spiel ein **Weltraumfahrstuhl** gebaut werden, der sie verbindet.
4. Beide sind gleich detailreich und lebendig, und alles bewegt sich glaubwürdig.

**Alles andere entscheidest du.** Größe, Abstand, Umlaufzeit, Klima, Landschaften, Zahl, Aussehen und Verteilung der Arten gibt der Auftraggeber absichtlich nicht vor. Er möchte überrascht werden.

## Was „erdähnlicher“ heißt

- Man fühlt sich sofort heimisch: Wasser, Wetter, Boden, Pflanzen und Tiere folgen einer vertrauten Logik. Nach dem ersten Planeten soll die Ankunft wie Aufatmen wirken.
- Es ist trotzdem nicht die Erde. Keine Kontinente zum Wiedererkennen und keine Sammlung bekannter Postkartenmotive. Wie weit die Arten von irdischen abweichen, entscheidest du.
- Vertraut darf nicht langweilig heißen. Gesucht sind Orte, an die man sich erinnert, und Dinge, die erst auf den zweiten Blick ungewöhnlich sind.
- Der größte Unterschied zur Erde hängt am Himmel: der andere Planet. Überlege, was er mit Licht, Gezeiten, Wetter, Pflanzen und Tieren macht.
- Beide Planeten gehören zusammen, sind aber keine Varianten voneinander. Auf einem Bild muss sofort klar sein, auf welchem man steht. Modelle des ersten Planeten nur wiederverwenden, wenn es dafür einen Grund in der Welt gibt.

## Lehren aus Runde 3

Zehn unabhängige Kritiker gaben dem ersten Planeten 6,5 bis 7. Die Idee bekam 8,5 bis 9, die Ausführung nur 6 bis 6,5. Gebremst haben immer dieselben Dinge:

- **Boden zuerst.** An etwa einem Drittel der ausgelosten Orte sah man leeren oder verwaschenen Boden. Baue Boden, Fels aus der Nähe, Ufer und die Berührung von Dingen mit dem Boden, bevor du Arten und Ereignisse sammelst.
- **Beliebige Orte zählen, nicht nur schöne Standpunkte.** Nutze das Verfahren aus `kritik.py` mit 24 ausgelosten Orten in Augenhöhe von Anfang an.
- **Lieber weniger Gebiete fertig als viele halb.** Wie viele es sind, entscheidest du.
- **Keiner Note hinterherlaufen.** Bleibt sie dreimal gleich, liegt es nicht mehr an Kleinigkeiten. Dann etwas Grundsätzliches ändern oder zum nächsten Vorhaben gehen.

## Das Doppelsystem

### Der zweite Planet ersetzt den Ringplaneten

Der Ringplanet des ersten Planeten steht schon fest am Himmel und verdeckt einmal am Tag die Sonne. Das löst den Puls aus, um den sich dort alles dreht (`VISION.md`). Genau diese Rolle hat ein gebundener Partner. **Der zweite Planet ist deshalb dieser Himmelskörper**, kein weiterer daneben. Der Puls muss danach weiter einmal am Tag kommen, ausgelöst durch die echte Verdeckung.

Ob er einen Ring behält, entscheidest du. Ein Ring darf den Weg des Fahrstuhls nicht kreuzen und muss von beiden Planeten und von außen gleich aussehen. Erkläre in `VISION2.md`, was sein Zug am eisernen Kern für ihn selbst bedeutet. Der heutige Ringplanet ist am Himmel rund 18 Grad breit und steht bei 10 Grad Nord, 64 Grad West über einem See. Beides ändert sich.

Das folgt aus der gebundenen Drehung und muss stimmen:

- Beide drehen sich in derselben Zeit um sich selbst wie umeinander. **Ein Tag ist ein Umlauf**, auf beiden gleich lang.
- Von jedem Ort aus steht der andere Planet **fest am Himmel**. Er geht nie auf oder unter. Von der abgewandten Seite sieht man ihn nie. Dort lohnt sich eine eigene Stimmung.
- Er zeigt immer dieselbe Seite, aber wechselnde Phasen. Nachts beleuchtet er die zugewandte Seite.
- Sonne und Sterne ziehen darüber hinweg. Mittags kann der andere Planet die Sonne verdecken. Das ergibt sich aus der Rechnung und wird nicht eigens inszeniert.
- Die Ankerpunkte liegen auf der Verbindungslinie der Mittelpunkte. Ohne Achsneigung sind das Punkte am Äquator. Die Drehachse des ersten Planeten ist in `planet.py` die y-Achse.

### Empfohlener Weg

Rechne in einem Raum, der sich mitdreht: Darin stehen **beide Planeten und der spätere Fahrstuhl still**, nur Sonne und Sterne bewegen sich. Von der Oberfläche sieht das genauso aus wie ein echter Umlauf. Fabriken, Spielstände und Fahrstuhl bleiben dadurch einfach. Für die Ansicht von außen dreht sich das Bild so, dass die Sterne stehen und man die Planeten kreisen sieht.

Die Stellung ist eine reine Funktion der Spielzeit, ohne fortlaufend aufsummierte Bewegung. So bleibt sie nach Speichern und Laden exakt gleich.

### Größe und Abstand

Du wählst sie nach Bildern. Zur Einordnung, für zwei gleich große Planeten mit dem heutigen Radius von 1.304 m, gesehen vom Ankerpunkt:

| Abstand der Mittelpunkte | Strecke des Fahrstuhls | Breite des anderen am Himmel | Sonne verdeckt, bei heutiger Sonnenbahn |
|---|---|---|---|
| 3 Radien | 1.304 m | 60 Grad | rund ein Sechstel des Tages |
| 4 Radien | 2.608 m | 39 Grad | rund ein Elftel des Tages |

Der Anblick soll überwältigen, ohne dass es dort ständig dunkel ist oder der Himmel verstopft wirkt. Die Bahn darf vereinfacht sein, aber nicht widersprüchlich. Der heutige Himmel hat außerdem zwei Monde. Entscheide, ob sie bleiben, und zeige auf beiden Planeten denselben Himmel.

## Die beiden Ankerplätze

- Je Planet ein Platz genau auf der Verbindungslinie, eben und tragfähig, mit genug Raum für ein großes Bauwerk und eine Fabrik daneben. Man soll zu Fuß oder mit Fahrzeug gut hinkommen.
- Es sind besondere Orte: Der andere Planet steht hier senkrecht über einem. Man soll spüren, dass hier etwas möglich ist, ohne dass ein Schild es sagt.
- **Erster Planet:** 63 Prozent seines Äquators sind Meer. Zusammenhängendes Land für einen Bauplatz von 256 m gibt es nach den Höhendaten vom 27.12.2026 nur an zwei Stellen:
  - **26 bis 46 Grad Ost, Wüste.** Am ebensten bei rund 28 Grad Ost: 10 m Höhenunterschied auf 120 m, 16 m auf 256 m. Magnetische Breite dort 21 Grad Nord, also klar außerhalb des ziehenden Berggürtels (11 Grad Süd bis 6 Grad Nord). **Empfohlen.**
  - 144 bis 134 Grad West, Steinwald. Unebener und direkt am Rand des Gürtels.
- Den eigentlichen Platz darfst du dort sanft einebnen. Prüfe danach Herden, Pflanzen und Steine in der Nähe.
- Der Korridor dazwischen bleibt frei von schwebenden Bergen, Tieren und anderem.
- Lage, Richtung und Streckenlänge kommen in eine gemeinsame Datei, zum Beispiel `system.json`, die das Spiel später direkt lesen kann.

**Der Fahrstuhl selbst gehört nicht zu diesem Lauf.** Er bekommt einen eigenen Auftrag für Bauwerk, Kosten und Forschung. Hier zählt nur, dass er möglich ist. Belege das mit einer Probefahrt der Kamera von Anker zu Anker: Unterwegs wechselt die Richtung, in die man fällt. Dieser Übergang soll weich sein und niemandem übel werden lassen.

## Grenzen

Sie betreffen Technik und Sicherheit, nicht die Gestaltung.

- Arbeite nur in `designpilot/leben/`, im lokalen Zweig `zweiter-planet`, abgezweigt von `leben-runde3`. Lokale Commits sind erlaubt. Nicht pushen. Das Spiel bleibt unberührt.
- **Der erste Planet bleibt, wie er ist.** Ausnahmen sind der andere Planet am Himmel, das Licht davon, der angepasste Tageslauf und der Ankerplatz. Seine offenen Mängel aus Urteil 10 gehören nicht in diesen Lauf.
- Ein gemeinsames Programm für beide statt einer Kopie. Heute geht der Code von einem Planeten aus: Der Radius 1304 steht fest in `planet.py`, `himmel.js`, `regen.js`, `faeden.js`, `schlund.js` und an vielen Stellen in `shader.js`. Dazu kommen die Magnetachse `MAG` in `kugel.js`, die Orte einzelner Gebiete in `shader.js` und die Pfade `/planet/` und `/modelle/`. Was für jeden Planeten gilt, wird zu Daten. Was nur den ersten ausmacht, etwa Feld, Puls, Gürtel und Schlund, wird nur für ihn geladen.
- **Bildzeit:** Auf beiden Planeten höchstens 11 ms je Ort (RTX 5060 Laptop, 1.920 × 1.080). Eis, Glutfelder und Gebirge des ersten liegen schon bei 10,1 bis 10,6 ms, dort darf der neue Himmel fast nichts kosten. Zeiten nur messen, wenn daneben kein Blender und kein zweiter Browser läuft, sonst sind sie ungültig.
- Der ferne Planet zeigt sein echtes Gelände in einfacher Fassung, mit Wolken und Nachtseite, nicht ein beliebiges Bild. Voll geladen ist immer nur der Planet, auf dem man steht.
- Auf dem neuen Planeten gibt es genug Gegenden, in denen eine Fabrik Platz findet.
- Alles selbst gestaltet, keine Wesen oder Orte aus bekannten Spielen und Filmen. Fremde Texturen nur mit CC0, eingetragen in `quellen/quellen.json`.
- Prüfungen und Kritiker nie abschwächen, damit etwas besteht.

## Beginn

1. Startzeit mit `date` in `PLANET2_FORTSCHRITT.md` eintragen, Zweig anlegen, `node serve.mjs pruefen` ausführen, Bilder und Bildzeit des ersten Planeten als Vergleich sichern.
2. Den Kritiker anlegen (Abschnitt unten).
3. `VISION2.md` schreiben, höchstens eine Seite: Leitidee, Stimmung, Verhältnis zum ersten Planeten, woran man ihn auf einem Bild erkennt. Drei verschiedene Leitideen entwerfen, eine wählen.
4. **Zuerst das System in Grau:** zwei schlichte Kugeln, Umlauf, Sonne, Phasen, Verdeckung, Ankerpunkte. Größe und Abstand hier festlegen, denn alles Weitere hängt daran.
5. Das Programm für zwei Planeten umbauen. Der erste muss danach dieselben Bilder liefern wie vorher. Prüfen, dann committen.
6. Den neuen Planeten grob, aber vollständig begehbar machen: Gelände, Wasser, Himmel, erste Pflanzen und Tiere. Vom Kritiker beurteilen lassen.

Ziel ist, Schritt 1 bis 6 in der ersten Hälfte der Zeit abzuschließen. Danach wird in Runden verbessert.

## Eine Runde

1. Wähle, was am meisten bringt: etwas Neues, etwas Schwaches verbessern oder etwas Störendes entfernen. Notiere in einem Satz, was man danach erleben soll.
2. Bei allem Prägenden mehrere deutlich verschiedene Ansätze grob ausprobieren und nach Bildern wählen.
3. Nur Betroffenes neu aufnehmen. Bewegung an Streifen mit 12 Bildern über einen Zyklus prüfen (`node serve.mjs gang <Tier oder Bild> <Sekunden>`).
4. **Die Bilder selbst mit Read ansehen.** Offensichtliche Fehler sofort beheben, erst danach den Kritiker rufen.
5. Bei Verbesserungen alt und neu als „A“ und „B“ in zufälliger Zuordnung zeigen, ohne zu sagen, was neu ist. Der bessere Stand bleibt. Eine mutige Idee bekommt zwei bis drei Runden.
6. `PLANET2_FORTSCHRITT.md`: Uhrzeit aus `date`, Vorhaben, Urteil, Bildzeit, nächster Schritt.

Nach jeweils fünf Runden: beide Planeten und das System ansehen, `VISION2.md` dagegenhalten, `pruefen` ausführen und committen. GLB-Dateien nur im endgültigen Stand. Nach drei erfolglosen Versuchen am selben Problem den Lösungsweg wechseln.

## Neue Prüfungen in `serve.mjs pruefen`

- Alle bisherigen Prüfungen laufen für beide Planeten.
- Über einen ganzen Umlauf bleibt die Richtung zum Partner an jedem festen Ort gleich, und beide zeigen einander dieselbe Seite.
- Die Ankerpunkte liegen auf der Verbindungslinie, der Boden dort ist eben genug, der Korridor ist frei.
- Dieselbe Spielzeit ergibt immer dieselbe Stellung, auch nach sehr vielen Umläufen und nach einem Neustart.
- Der Puls auf dem ersten Planeten kommt genau einmal je Umlauf, ausgelöst durch die Verdeckung.
- Phase, Schatten und Verdeckung passen zur Richtung der Sonne, von beiden Seiten gesehen.
- Die Probefahrt kommt ohne Sprung in Lage oder Blickrichtung an, in beide Richtungen.

## Kritiker

Der vorhandene Kritiker (`leben-kritiker.md` in diesem Ordner) wertet Erdähnlichkeit ab und passt deshalb nur zum ersten Planeten. Lege `.claude/agents/planet2-kritiker.md` an, mit `name: planet2-kritiker`, `tools: Read, Glob` und dem Auftrag unten. Die Bögen baut `kritik.py`, dafür erweiterst du es um den Planeten. Jedes Urteil bekommt einen neuen Kritiker ohne Vorwissen und neue Lose, wie in `kritik-auftrag.md`.

> Du bist Art Director und siehst die Arbeit eines anderen Teams. Du änderst nichts und urteilst nur nach Bildern, die du selbst geöffnet hast. Lies `designpilot/leben/VISION2.md`: Du prüfst, ob die Bilder sie einlösen. Anzahl und Verteilung schreibst du nicht vor. Maßstab ist ein aktuelles Erkundungsspiel von einem erfahrenen Studio: 5 ist ordentlich, 8 könnte so verkauft werden, 10 vergibst du praktisch nie. Im Zweifel die niedrigere Zahl.
>
> - **Vertrautheit:** Fühlt man sich hier heimisch? Wirken Wasser, Licht, Boden und Bewuchs glaubwürdig?
> - **Eigenständigkeit:** Erinnert man sich an diesen Ort, oder ist es eine beliebige Landschaft?
> - **Unterschied:** Erkennt man sofort, welcher der beiden Planeten es ist?
> - **Boden und Nähe:** Hält die Umgebung an den ausgelosten Orten auch auf Armlänge stand?
> - **Natürlichkeit:** Gruppen statt Raster, keine sichtbare Wiederholung, keine gestreckten Texturen, sauberer Kontakt zum Boden.
> - **Tiere:** stimmiger Körperbau, Gewicht, saubere Fortbewegung, nachvollziehbares Verhalten. Bewegung nur an Streifen mit 12 Bildern bewerten.
> - **Der andere Planet am Himmel:** Wirkt er wie ein echter, riesiger Körper oder wie ein aufgeklebtes Bild? Passen Licht und Schatten zur Sonne?
> - **Ankerplatz:** Spürt man, dass dieser Ort besonders ist?
>
> Bewerte Idee und Ausführung getrennt. Bei A und B frag nicht, was neu ist. Nenne den Gewinner oder „kein klarer Unterschied“, die entscheidenden Stellen im Bild und was schlechter geworden ist. Schließe mit den drei wichtigsten Schwächen als sichtbares Ziel, nicht als technischen Weg.

## Ohne Rückfragen

Niemand antwortet während des Laufs. Bei Gestaltung entscheidest du selbst. Bei Technik nimm die Wahl, die sich leicht zurücknehmen lässt, und notiere sie unter „Annahmen“. Beende nur Prozesse, die du selbst gestartet hast.

Wird die Zeit knapp, gilt diese Reihenfolge: Doppelsystem stimmt, neuer Planet ganz begehbar, Ankerplätze, Qualität weniger Orte, Menge.

## Letzte 45 Minuten

1. Nichts Neues mehr anfangen, Unfertiges zurücknehmen.
2. `node serve.mjs pruefen` vollständig bestehen, Bildzeit beider Planeten messen.
3. `PLANET2_Abnahme.html` erstellen, mit „Annehmen“ oder „Ändern“ je Vorschlag. Oben steht der Hinweis, zuerst selbst umherzugehen.
4. `README.md` nachtragen: Aufbau, `system.json`, Messung, offene Punkte und was der Fahrstuhl später braucht. Ehrlich nennen, was nicht gelungen ist.
5. **Nichts verraten.** Die letzte Nachricht nennt nur, wie man startet, wo man losgeht und wie man zwischen den Planeten wechselt.
6. Committen.
