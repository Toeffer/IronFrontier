# Lebender Planet: Vorschläge zur Abnahme, Runde 3

Stand 27.12.2026. Planet, Landschaft, Pflanzen, Tiere, Himmel und Klang für IronFrontier, gebaut im Designlabor. Am Spiel ist nichts geändert.

- **Zuerst umhergehen:** `Landschaft ansehen.cmd` doppelt anklicken. Es öffnet sich ein eigenes Edge-Fenster auf der NVIDIA-Karte. Die Adresse nicht in den normalen Browser kopieren: Der rechnet auf der Prozessorgrafik und schafft nur 2 Bilder je Sekunde. Ein noch offenes Fenster vorher schließen, sonst siehst du den alten Stand. Der allererste Start nach einer Änderung dauert rund 26 Sekunden. Zum Umsehen einmal ins Bild klicken, Esc gibt die Maus wieder frei. Die Tasten stehen unten links im Bild, `M` öffnet die Reiseziele. Diese Datei und die Abnahmeseite verraten, was es zu entdecken gibt.
- **Danach abnehmen:** `Abnahme.html` doppelt anklicken. Seit der Abnahme vom 25.12.2026 hat sich fast alles verändert, darum sind 52 von 69 Vorschlägen offen. Oben steht unter „Das ist neu“ eine Übersicht. Je Vorschlag „Annehmen“ oder „Ändern“ wählen, dann „Ergebnis kopieren“ und in den Chat einfügen.
- **Leitidee:** `VISION.md`. **Verlauf mit allen zehn Urteilen, Änderungen und Annahmen:** `FORTSCHRITT.md`.
- **Frühere Runden:** `runde1/` mit Seite, Bildern und Skripten, `runde2/` mit Bildern und Filmen.

## Der zweite Planet und das Doppelsystem

Stand 28.12.2026, Zweig `zweiter-planet`. Ein zweiter, erdähnlicher Planet umkreist den ersten in gebundener Drehung. Beide laufen im selben Programm. Am Spiel ist nichts geändert.

- **Umhergehen:** `Landschaft ansehen.cmd` starten. `M` öffnet die Reiseziele: „Fahrt hinüber zum Gegenplaneten“, „Gleich zum Gegenplaneten“, „Beide von außen“, „Zum Ankerplatz“.
- **Abnehmen:** `PLANET2_Abnahme.html`, erst nach dem Umhergehen öffnen. Die Seite verrät, was es zu entdecken gibt.
- **Leitidee:** `VISION2.md`. **Verlauf, Urteile und Bildzeiten:** `PLANET2_FORTSCHRITT.md`.

### Aufbau

| Teil | Aufgabe |
|---|---|
| `system.json` | Einzige Quelle für die Lage beider Planeten: Tageslänge, Abstand, Sonne, Mond, Radius, Datenordner und Ankerpunkt je Planet |
| `welt/system.js` | Rechnung dazu ohne Babylon: Sonnenstand, Bedeckung, Phasen, Umrechnung von Orten und Richtungen zwischen den Planeten, Probefahrt. Hängt nur von der Spielzeit ab |
| `welt/fern.js`, `fern.py` | der andere Planet am Himmel und von außen, gerechnet aus den echten Geländedaten |
| `welt/zwei/` | was nur der zweite Planet hat: Oberflächen, Rasen, Tiere, Reichweiten der Arten |
| `planet2.py`, `planet2/` | Gelände, Gebiete, Flüsse, Bewuchs und Herden des zweiten Planeten |
| `flora2.py`, `tiere2.py`, `tierbau.py` | seine Pflanzen und Tiere; `tierbau.py` baut Augen, Maul, Fell und prüft die Füße gegen den Boden |
| `anker.py` | ebnet beide Ankerplätze und setzt die Pflanzen von drüben, schreibt `planet/` und `planet2/` fort |
| `planet2_abnahme.py`, `abnahme2/` | Bilder und Abnahmeseite |

`?planet=2` öffnet den zweiten Planeten, `?system` die Ansicht von außen. Es ist immer nur ein Planet geladen.

Werte in `system.json`: Tag 1.440 s, Abstand der Mittelpunkte 5.600 m, Radius 1.304 m und 1.630 m, Ankerpunkte 0° / 28° Ost und 0° / 0°, freie Strecke zwischen den Ankerplätzen 2.651 m. Wer Radius, Abstand oder Anker ändert, muss danach `anker.py` und `fern.py` für beide Planeten laufen lassen.

### Befehle

| Zweck | Befehl |
|---|---|
| Alles prüfen: System, beide Planeten (rund 15 Minuten) | `node serve.mjs pruefen` |
| Nur das Doppelsystem | `node serve.mjs pruefen system` |
| Nur den zweiten Planeten, auch in Teilen | `PLANET=2 node serve.mjs pruefen [Teile]` |
| Bildzeit einzelner Orte | `ORTE=forst,anger PLANET=2 node serve.mjs pruefen orte` |
| Eine Pflanzenart gründlich auf Durchlaufen prüfen | `ART=spulenbaum PLANET=2 node serve.mjs pruefen hart` |
| Bewegungsstreifen | `PLANET=2 node serve.mjs gang <Tier> <Clip>` |
| Zweiten Planeten neu berechnen (rund 5 Minuten) | `bash planet2.sh && bash leise.sh fern.py -- 2 && python anker.py 2` |
| Abnahmeseite neu | `LISTE=abnahme2/bilder.json node serve.mjs probe`, die Streifen, dann `python planet2_abnahme.py` |

### Gemessen

RTX 5060 Laptop, 1.920 × 1.080, Edge ohne Fenster. Jeder Wert dreimal gemessen, der mittlere zählt, bei mehr als einem Fünftel Streuung ist er ungültig. Die Karte senkt ihren Speichertakt unter Last auf 9.001 MHz, alle Werte gelten dafür. Grenze: 11 ms.

| Planet | ms je Bild (Tag / Abend / Nacht), Lauf vom 28.12.2026 abends |
|---|---|
| Gegenplanet (nach den vier Paketen) | Anger 7,8 / 8,2 / 7,7; Weite Ebene 7,5 / 7,7 / 7,3; Versuchsanlage 6,4 / 6,5 / 6,4; Forst 10,5 / 10,9 / 10,0; Hochland 9,3 / 9,2 / 9,0; Marsch 6,3 / 6,3 / 6,1; Steppe 6,3 / 6,6 / 6,5; Heide 8,8 / 9,1 / 8,7; Firn 6,6 / 6,6 / 6,8; Küste 5,5 / 6,2 / 5,3; Lagune 4,9 / 4,9 / 4,9 |
| Kompassplanet | Grasland 7,3 / 7,5 / 7,4; Wald 10,5 / 10,6 / 10,9; Gebirge 10,4 / 10,3 / 10,7; Wüste 7,5 / 7,5 / 7,4; Küste 6,4 / 6,7 / 6,6; Schwebende Berge 9,2 / 9,4 / 9,5; Nebelmoor 7,4 / 7,7 / 7,2; Glutfelder 9,9 / 9,8 / 9,9; Kristallfelder 7,7 / 8,6 / 8,4; Steinwald 7,9 / 8,2 / 8,1; Polareis 9,2 / 9,1 / 9,4; Riff 7,4 / 7,5 / 7,5; Tiefsee 6,6 / 6,6 / 6,7 |

Anger, Weite Ebene und Hochland haben neue Ankunftsorte, ihre Werte sind nicht mit früheren vergleichbar.

**Selbsttest:** Alle Teile auf beiden Planeten und das Doppelsystem bestanden am 28.12.2026 abends, in Teilen nacheinander gestartet. Auf Planet 1 brauchten „Im Spiel … Bilder je Sekunde“ und „Eisbuch schließt sich“ einen zweiten Lauf: erst 22 bis 54 Bilder je Sekunde, kurz darauf 82 bis 178 mit demselben Programm (Grenze 45). Was den Rechner zeitweise bremst, ist nicht geklärt.

**Danach, mit den neuen Herden:** alle Teile für den Gegenplaneten und das Doppelsystem bestanden, Planet 1 nicht noch einmal geprüft, weil sich an ihm nichts geändert hat. „Im Spiel … Bilder je Sekunde“, „Hüpfer weichen aus“ und „Zweites V“ fielen zuerst durch (25 bis 76 Bilder je Sekunde) und bestanden im zweiten Lauf mit demselben Programm (58 bis 124).

**Nach den vier Paketen (28.12.2026, nachts):** alle Teile auf beiden Planeten und das Doppelsystem bestanden. Vier Fehler fielen dabei auf und sind behoben: zu schwere Büsche (Forst 11,3 ms), eine Herde im Wasser, zu enge Fuchspfoten, eine Prüfung, die zu früh fragte. Auf Planet 1 lagen Gebirge (11,2) und Glutfelder (11,0) im ersten Lauf an oder über der Grenze und bestanden im zweiten mit demselben Programm. Fuchs und Hase bekamen danach nur eine andere Bemalung.

**Nach Schnee und Fels im Firn (29.12.2026):** alle Zählprüfungen auf beiden Planeten und das Doppelsystem bestanden, alle Orte unter 11 ms: Forst 10,5 / 11,0 / 10,1; Hochland 10,3 / 10,3 / 10,0; Firn 7,8 / 7,6 / 8,0; auf Planet 1 höchstens 10,7. Drei Bedienpunkte auf Planet 2 (abtauchen, Hüpfer, Ring der Zottel) fielen im ersten Lauf durch und bestanden im zweiten mit demselben Programm. **Nicht bestanden: „Im Spiel … Bilder je Sekunde“** (Grenze 45) an den meisten Orten beider Planeten. Alter und neuer Stand abwechselnd gemessen, je zweimal: Firn 37 / 35 vorher, 36 / 33 nachher, Hochland 24 / 24 und 23 / 24, Planet 1 ebenso ohne Unterschied. Der Rechner ist also gerade gebremst, die Ursache ist nicht geklärt.

**Stand vom 30.12.2026, abends:** Jeder Teil auf beiden Planeten und das Doppelsystem bestand mindestens einmal mit genau diesem Programm, aber **nicht alles im ersten Lauf**. Bildzeit in Millisekunden (Tag / Abend / Nacht): Forst 10,2 / 10,6 / 9,8; Hochland 10,4 / 10,7 / 10,4; Firn 9,3 / 9,7 / 9,4; Planet 1 höchstens 10,7. Wiederholt werden mussten auf dem Gegenplaneten sechs Orte (bis 16,1 ms), Steine (die Seite lud nicht rechtzeitig), die Bedienung (viermal nicht ganz bestanden, dann 26 von 26) und die Bilder je Sekunde (23 bis 44, dann 74 bis 168), auf Planet 1 das Gebirge (zweimal nachts 11,6 ms, danach 10,5 und 10,1) und die Bilder je Sekunde (24 bis 51, dann bestanden). Der letzte Commit fiel im direkten Vergleich bei Bedienung und Bildern je Sekunde genauso durch. Der Rechner wechselt also zwischen schnell und langsam, die Ursache ist nicht geklärt. Ebenfalls ungeklärt: Am 30.12. stürzte die Seite mehrmals ab, während andere Läufe die Karte mitbenutzten. In den Prüfungen am Abend kam das nicht vor, auch nicht bei 7,7 von 8 GB belegtem Grafikspeicher.

**Nach den neu gebauten Tieren (31.12.2026):** Auf dem Gegenplaneten bestanden Füße (19, jetzt auch die Sprünge von Hase und Hüpfer), Tiere (11), Hindernisse (2), Bedienung (26), Bilder je Sekunde (12) und alle elf Orte, auf Planet 1 Füße (8) und Tiere (15), dazu das Doppelsystem (22). Bildzeit in Millisekunden: Forst 10,3 / 10,7 / 10,0; Hochland 10,0 / 10,9 / 10,7; Firn 10,1 / 10,1 / 10,4. **Nicht alles im ersten Lauf:** Forst (11,1 / 11,3 / 10,2, dann 10,6 / 11,2 / 10,1), Hochland (bis 12,1) und Steppe (11,0) fielen durch, während eine andere Sitzung dieselbe Karte benutzte, ebenso einmal „Hüpfer weichen aus“. Mit freier Karte bestanden Forst, Hochland und die Bedienung, die Steppe schon davor. Marsch, Fabrik, Küste, Lagune und Ebene, dazu Planet 1 ohne die Tiere und das Doppelsystem, wurden vor der letzten Änderung an den Haarbüscheln gemessen. Nicht wiederholt: Steine, Klang, Gürtel und die Orte von Planet 1.

### Was offen bleibt

- **Schnee und Fels im Firn (30.12.2026):** fünfzig Urteile nur zu diesem Teil, alle NEIN. Das letzte: Schnee 6,5, Eis 7, Fels 6,5, Übergänge 5, Nähe 6, Natürlichkeit 6, Gesamt 6. Das Ziel von 7,5 in allen Punkten ist nicht erreicht, der Nutzer hat die Schleife beendet. Danach kamen noch Anwehungen an den Felsblöcken, Körnung auf steilem Schnee und ausgefranste Ränder dazu, ohne neues Urteil. Offen: dünn wirkender Schnee auf flachem Boden, weiche Bergwand im Hochland, gleichmäßige Blockreihen in der Firnwand.
- **Siebtes Urteil des Kritikers über den ganzen Planeten (28.12.2026): Idee 7,5, Ausführung 5,5** (vorher 7 und 5). Seine Fehlerliste steht in `PLANET2_FORTSCHRITT.md` und ist noch nicht bearbeitet.
- **Bilder je Sekunde im Spiel:** schwanken auf diesem Rechner zwischen rund 30 und 150 bei gleichem Programm, siehe oben.
- **Tiere:** Ein zufälliger Blick zeigt in 43 % der Fälle ein Tier, das man erkennt, einmal rundum sind es 89 %. An der Küste 39 und 90 %, im Firn 40 und 84 %. Berechnet aus Gelände und Herden, Bäume nicht mitgerechnet. Im Firn leben eigene Arten: Zottel, Firnfuchs und Schneehase, nach Moschusochse, Polarfuchs und Polarhase.
- **Neu gebaute Tiere (31.12.2026):** nur vom Erbauer an Bildern beurteilt. Aus einer Armlänge sind die Haarbüschel als flache Streifen zu erkennen, Nase und Stirn sind gemalt.
- **Laden im Firn:** Das erste Bild dort braucht 75 bis 135 Sekunden, mit den alten Tiermodellen genauso (86). Mit mehreren Betrachtern zugleich stürzte die Seite dort mehrmals ab. Ursache nicht geklärt.
- **Spiralbäume am Ankerplatz:** höchstens siebenfach groß. Bei neunfach kam die Figur in 2 von 48 Versuchen hindurch.
- **Erste Sekunden nach dem Laden:** Auf etwa jeder vierten frisch geladenen Seite braucht die Karte zunächst 10 bis 15 ms für dasselbe Bild. Die Prüfung misst erst nach dieser Phase. Die Ursache ist nicht geklärt.
- **Nicht geprüft:** Klang nur gemessen, nicht gehört. Das Gehgefühl nur über Prüfungen und Bildfolgen.
- **Größe:** Die Daten des zweiten Planeten belegen rund 117 MB, dazu kommen seine Modelle.

### Was der Fahrstuhl später braucht

- **Fertig:** feste Ankerpunkte in `system.json`, ebene Bauplätze (im Umkreis von 48 m keine Pflanzen und Steine), ein freier Korridor und eine Bahn mit Umkehr der Fallrichtung (`fahrt()` in `welt/system.js`). Alles wird von `pruefen system` überwacht.
- **Beide Welten zugleich:** Bisher wird am Ziel ein Planet entladen und der andere geladen. Die Kabine muss diesen Wechsel verdecken, oder beide brauchen eine ferne Fassung im Speicher.
- **Schwerkraft unterwegs:** Die Probefahrt bewegt nur die Kamera. Für Figur, Ladung und Bänder muss das Spiel festlegen, wo sich die Fallrichtung dreht.
- **Spielstand:** Orte gehören künftig zu einem Planeten. Gespeichert werden muss Planet, Ort und Spielzeit, Sonne und Schatten folgen daraus.
- **Tiere im Korridor:** Vögel kommen bis auf 46 m an die Achse. Für ein breiteres Bauwerk müssen ihre Bahnen verlegt werden.
- **Noch zu entscheiden:** Bauwerk, Kosten, Forschung und Fahrzeit.

## Was in Runde 3 neu war: der Kompassplanet

Der Planet ist ein lebender Magnet. Alles folgt seinem Feld, statt Holz und Grün gibt es Eisen in Anlassfarben. Die Kugel, ihre Größe und die dreizehn Gebiete stammen aus Runde 2, ihr Aussehen ist neu.

| Bereich | Inhalt |
|---|---|
| Landschaften | alle 13 neu gestaltet, jede mit eigener Leitfarbe: Grasland kupfern, Wald stahlblau, Schwebende Berge und Steinwald golden |
| Boden | gefaltete Scheiben, Bügel, Perlenbögen und Reiffächer in Nestern, dazwischen freies Eisen mit Spänen entlang der Feldlinien |
| Himmel und Tageslauf | jadegrüner Himmel, Abende in Kupfer und Indigo, eigener Nachtton je Landschaft, wandernder Eisenregen, Feldlinien bei Nacht, Schacht am Magnetpol |
| Feldumschlag | einmal am Tag läuft eine Welle um den Planeten und dreht für etwa fünf Minuten alle Farben um |
| Ereignisse überall | Eisenblüten steigen vor dem Spieler auf, nachts läuft bei jedem Schritt Licht durch Boden und Pflanzen, Falträder ziehen von Pol zu Pol |
| Schwebende Berge | Stapel aus einzelnen Schollen, ziehen als Gürtel um den Planeten, an einem Grat kann man aufsteigen und mitfahren |
| Wasser | Meer und Flüsse als spiegelndes Metall, Wasserfälle aus Perlenketten, Riff als Irrgarten, leuchtende Schleier in der Tiefsee |
| Eis | gebrochene Platten, hohe Scheiben, 377 schwebende Reifkronen |
| Tiere | 15 Arten in rund 2.500 Herden, mit Ruhezeiten und Reaktionen auf Spieler, Licht und Wetter. Ein Drittel der Herden sind Riesen |
| Pflanzen | 19 Arten auf der Abnahmeseite, drei davon reagieren auf den Spieler |
| Klang | im Browser erzeugt: Grundton des Feldes, Pflanzen, Wetter |
| Figur | Anzug in Weiß und Rostrot, Werkzeuge hinterlassen Spuren im Fels, sichtbares Kabel, Magnetnadel über dem linken Unterarm |

Maße und Dreieckszahlen stehen in `modelle/<name>.json` und auf der Abnahmeseite.

## Was offen bleibt

- **Note 7 statt der gewünschten 9.** Zehn Kritiker ohne Vorwissen haben den Planeten am 26. und 27.12.2026 nacheinander beurteilt. Alle Noten lagen zwischen 6,5 und 7, die letzte ist eine 7: Idee 8,5, Ausführung 6,5, Zusammenhalt 7,5, Bewegung 7, Fremdheit 7,5, Überraschung 8, Stimmung 7,5. Danach ist am Planeten nichts mehr geändert.
- **Der Boden ist die größte Schwäche.** An etwa einem Drittel der ausgelosten Orte sieht man vor allem leeren oder verwaschenen Boden.
- **Bekannte Fehler aus dem letzten Urteil:** Eine Eiswand ist aus der Nähe verwaschen und hat harte schwarze Schatten. Manche Stiele unter Wasser enden auf oder über dem Boden. Terrassenwände im Kristallfeld sind verzogen. Fels wirkt beim Bohren wie ein Flickenteppich. Das Meer endet am Strand als dicker Wulst. Ferne Schwebende Berge zerfallen am Horizont. Der Stapfer tritt in eine Uhrfeder. In der Spiegelung des Flusses steht eine senkrechte Kante. Die ganze Liste steht in `FORTSCHRITT.md` unter „Urteil 10“.
- **Der Ton ist nur gemessen, nicht gehört.** Pegel und Tonhöhen stimmen. Ob er gut klingt, kannst nur du beurteilen.
- **Bewegungen sind an Bildfolgen und Messungen geprüft,** nicht mit der Hand gespielt. Ob sich etwas zäh oder hektisch anfühlt, merkst du erst beim Gehen.
- **Noch zu irdisch:** Schnee und kahle Zweige im Eis, der Wald am Bach, Dünen und Basaltsäulen. Schwebende Berge und Wismutwürfel kennt man aus anderen Spielen und Filmen.
- **Weiche Tiere:** Durch Strähne, Schwärme und den Sandschreiber kann man hindurchgehen, alle anderen Tiere sind fest.
- **Berge über Anlagen:** Der Gürtel zieht nur zwischen 11° Süd und 6° Nord der magnetischen Breite. Die Fabrik im Grasland liegt weit außerhalb. Wer später im Gürtel baut, bekommt Schatten ab. Ob man dort bauen darf, ist eine Entscheidung für das Spiel.

## Aufbau

| Teil | Aufgabe |
|---|---|
| `welt/`, Land | `kugel.js` (Höhen, örtliche Koordinaten), `gelaende.js` (Boden, Wasser), `rasen.js` (Bewuchs), `dinge.js` (Pflanzen, Steine, Inseln), `fest.js` (was die Figur aufhält, auch Tiere), `shader.js` (Oberflächen), `kontakt.js` (weiche Schatten, wo sich Dinge berühren) |
| `welt/`, Leben | `leben.js` (Herden und Figur), `feldtiere.js`, `feldtiere2.js`, `nadelvolk.js` (Tiere), `zug.js` (Falträder) |
| `welt/`, Himmel und Ereignisse | `himmel.js`, `regen.js`, `faeden.js` (Feldlinien), `bluete.js` (Eisenblüten), `glut.js`, `sand.js`, `schlund.js`, `teilchen.js`, `klang.js` |
| `welt/`, Spieler | `main.js` (Steuerung, Reisen, Aufnahmen), `haende.js`, `spaene.js` (Funken und Spuren der Werkzeuge), `kabel.js`, `kompass.js` (Magnetnadel) |
| `planet/` | fertige Planetendaten: sechs Würfelseiten mit Höhe und Boden, Gegenstände, Herden |
| `modelle/` | Modelle als GLB, dazu Maße als JSON. `<name>_1.glb` und `_2.glb` sind vereinfachte Fassungen für die Ferne |
| `koerper.py` | gemeinsame Bibliothek der Modelle: Formen, Texturen, Knochen, Export |
| `bilder.py` | Standorte und Drehbücher aller Bilder und Filme, schreibt `bilder.json` und `clips.json` |
| `kritik.py`, `kritik-auftrag.md`, `leben-kritiker.md` | Bögen, Auftragstext und Maßstab für den Kritiker, in jedem Durchgang gleich |

## Befehle

| Zweck | Befehl |
|---|---|
| Selbsttest, alles nacheinander (rund 10 Minuten) | `node serve.mjs pruefen` |
| Nur einzelne zählende Teile: Steine, Füße, Gürtel, Klang, Tiere, Hindernisse | `node serve.mjs pruefen steine fuesse gurt klang tiere hart` |
| Nur einzelne Teile mit Zeitmessung: Bedienung und Weltumrundung, Bilder je Sekunde im Spiel, Bildzeit je Ort. Daneben darf nichts anderes rechnen, auch kein Blender | `node serve.mjs pruefen tasten`, `fluss` oder `orte` |
| Bewegungsstreifen: zwölf Bilder über einen Zyklus oder eine Zeitspanne, nach `out/` | `node serve.mjs gang <Tier oder Bild> <Sekunden>` |
| Bilder neu | `python bilder.py`, dann `node serve.mjs bilder [Name]` |
| Filme neu | `python bilder.py`, dann `node serve.mjs clips [Name]` |
| Bilder in drei Browsern gleichzeitig, mit Übersichtsblatt `out/blatt.jpg` | `bash blatt.sh bilder 400 4 <Name> …` |
| Filme grob ansehen, vier Standbilder je Film in `out/` | `BPS=4 STREIFEN=1 bash blatt.sh clips 1 1 clip-<Name> …` |
| Bildzeit messen | `node serve.mjs bilder tempo <Name>` |
| Bögen für den Kritiker nach `out/kritik/` | `python kritik.py zufall`, `node serve.mjs probe`, dann `python kritik.py boegen` |
| Planet neu berechnen (rund 3 Minuten) | `bash planet.sh`, danach `python bilder.py`, weil sich Standorte verschieben |
| Nur die Reifkronen neu verteilen (rund 1 Minute) | `bash leise.sh planet.py -- kronen` |
| Modell neu bauen | `N=4 bash alle.sh fauna4.py angler nordling`, ebenso `fauna3.py`, `flora3.py`, `flora4.py`, `flora5.py`, `land.py`, `figur.py` |
| Arme und Werkzeuge neu bauen (Arme rund 5 Minuten) | `N=2 bash alle.sh hand.py arm_r arm_l` |
| Vereinfachte Fassungen großer Steine und Inseln | `bash leise.sh stufen.py -- <name> …` nach jeder Änderung am Modell |

`serve.mjs` stellt alles nur auf diesem Rechner bereit. Blender läuft ohne Fenster.

## Gemessen

RTX 5060 Laptop, Edge ohne Fenster, 1.920 × 1.080, Mittel aus 40 Bildern je Ort und Tageszeit, gemessen am 27.12.2026 gegen 09:00. Das gilt für den Planeten allein, ohne Fabrik und Simulation. Die Grenze liegt bei 11 ms, damit daneben Platz für beides bleibt.

| Ort | Tag / Abend / Nacht, ms je Bild |
|---|---|
| Grasland | 8,1 / 7,3 / 7,2 |
| Wald | 8,9 / 9,3 / 9,1 |
| Gebirge (10:22, nach der letzten Änderung) | 10,1 / 9,7 / 10,2 |
| Wüste | 7,2 / 7,1 / 7,2 |
| Küste | 7,3 / 6,2 / 6,1 |
| Schwebende Berge | 7,6 / 9,5 / 7,3 |
| Schwarzes Moor | 6,7 / 6,7 / 6,5 |
| Glutfelder | 10,2 / 10,1 / 10,0 |
| Kristallfelder | 8,2 / 8,2 / 9,0 |
| Steinwald | 7,0 / 6,9 / 6,7 |
| Polareis | 10,3 / 10,6 / 10,6 |
| Riff | 6,9 / 7,0 / 7,0 |
| Tiefsee | 7,2 / 6,2 / 6,1 |

- **Nach der letzten Änderung** (Boden unter Felswänden 0,4 ms sparsamer) liegt das Gebirge unter der Grenze, vorher waren es am Tag 12,6 ms. Eine vollständig ungestörte Messung aller Orte steht noch aus: Beim Wiederholen lief zeitweise Blender. Grasland, Gebirge, Schwebende Berge, Moor, Kristallfelder, Riff und Tiefsee bestanden trotzdem, die übrigen sechs Orte lagen gestört darüber. Für sie gelten die Werte von 09:00.
- **Schwankung:** Unter Dauerlast senkt die Karte ihren Speichertakt. Dieselbe Szene braucht dann bis zu einem Viertel länger. Einen einzelnen Ausreißer deshalb erst wiederholen.
- **Im laufenden Spiel** waren es zuletzt an allen 13 Orten 68 bis 160 Bilder je Sekunde, gefordert sind 45.
- **Selbsttest am 27.12.2026:** Alle 41 zählenden Prüfungen und alle 27 zur Bedienung bestanden. `orte` und `fluss` sind noch einmal ohne Blender zu wiederholen.

## Herkunft

Formen, Bewegungen, Planet, Sternbilder und Klänge sind selbst erzeugt. Bodenbilder stammen von Poly Haven (CC0). Namen, Autoren und Adressen stehen in `quellen/quellen.json`.

## Für den Einbau ins Spiel zu klären

- **Bauen auf der Kugel:** Das Spiel rechnet mit einem ebenen Raster. Die sechs Würfelseiten lassen sich als sechs Raster nutzen. An den acht Ecken der Würfelseiten (35,3° Nord und Süd, 45°, 135°, 225° und 315° Ost) treffen nur drei Felder zusammen. Dort darf nichts gebaut werden, Förderbänder und Schienen müssen außen herum.
- **Alte Spielstände:** Sie liegen auf der ebenen Karte und müssen weiter laden. Der Planet braucht deshalb einen eigenen Kartentyp.
- **Schwerkraft, Wegfindung, Züge und Minikarte** rechnen bisher mit „oben ist y“.
- **Speicher:** Texturen stecken jetzt in jeder Modelldatei. Für das Spiel sollten Pflanzen sich ein gemeinsames Blattbild teilen.
- **Fernfassungen** gibt es für Pflanzen, große Steine und Inseln, noch nicht für Tiere und Figur.
- **Tiere** gehen feste Wege. Gebauten Anlagen weichen sie noch nicht aus.
- **Klang** entsteht im Browser und ist noch nicht mit den Geräuschen des Spiels abgestimmt.
- **Bauen und bewegte Berge:** Der Gürtel zieht nur zwischen 11° Süd und 6° Nord der magnetischen Breite über das Land. Zu entscheiden ist, ob man dort bauen darf und dann Schatten hinnimmt.
- **Messung** im Spiel mit großer Fabrik steht aus.
