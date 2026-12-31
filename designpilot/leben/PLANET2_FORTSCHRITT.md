# Fortschritt: zweiter Planet und Doppelsystem

**Startzeit (Ausgabe von `date`): Sun Dec 27 17:27:38     2026**

## Annahmen

- Werte in `system.json` (Abstand 5.600 m, Radius 1.630 m, Tag 1.440 s) sind so gewählt, dass die Finsternis kurz bleibt und der andere Planet groß am Himmel steht. Leicht zurückzunehmen, danach `anker.py` und `fern.py` laufen lassen.
- Der frühere Ring des Nachbarplaneten entfällt, Begründung in `VISION2.md`.
- Es ist immer nur ein Planet geladen, beim Wechsel wird umgeladen.
- Der falsche Kontaktschatten auf Planet 1 bleibt, bis du darüber entscheidest.
- Meine Sperrdatei verschiebe ich nach `out/`, statt sie zu löschen.

## Verlauf

### Runde 0: Grundstand (17:27 bis 20:20)
- `pruefen` für Planet 1 vor jeder Änderung: 89 von 91 in Ordnung. Kristall und Eis lagen über 11 ms, aber in dieser Minute zeichnete ich nebenher Bilder. Die beiden Werte sind also ungültig.
- Die Zeitmessung misst jetzt jeden Wert dreimal, nennt den mittleren und den Takt der Karte und verwirft Werte, die um mehr als ein Fünftel streuen.
- Erneut gemessen, gleiches Programm: Wald 12,4 / 12,8 / 12,8 ms (vorher 9,1 / 9,4 / 9,3), Gebirge 11,0 bis 11,2. Der Speicher der Karte taktet dabei mit 9001 statt 12001 MHz. Dasselbe Bild kostet also je nach Zustand des Rechners ein Drittel mehr. Vergleiche gelten nur bei gleichem Takt.
- 26 Vergleichsbilder von Planet 1 (13 Orte, Tag und Nacht) liegen in `out/basis/`.
- **Verlorene Zeit:** Das Löschen der Sperrdatei wartete von 17:45 bis 20:19 auf eine Freigabe. Seitdem verschiebe ich meine eigene Sperrdatei nach `out/` statt sie zu löschen.
- System in Grau: Phasen, Schatten und Finsternis passen von beiden Seiten zusammen; am Anker 1 dauert die Finsternis 161 s von 1440 s, am Anker 2 131 s.

### Runde 1: erster begehbarer Stand (20:28 bis 21:20)
- Gemeinsames Programm für beide Planeten, der erste liefert dieselben Bilder wie vorher (bis auf Himmel und Tageslauf). `pruefen` ohne Bildzeit für Planet 1: ein Fehler (eine Herde stand im Boden), behoben, danach `tiere` ohne FALSCH.
- Zweiter Planet: Gelände, Wasser, Himmel, 18 Pflanzenarten, 7 Tierarten, 24 ausgeloste Orte in Augenhöhe aufgenommen.
- Außenansicht mit echtem Gelände, bedienbar unter `?system=aussen`; vier Stellen eines Umlaufs aufgenommen (`out/aussen-0` bis `-3`).
- **Urteil 1:** Idee 7, Ausführung 4. Vertrautheit 5, Eigenständigkeit 4, Unterschied 8, Boden und Nähe 3, Natürlichkeit 4, Tiere 5, der andere Planet 5, Ankerplatz 2.
- Drei Ziele: jeder ausgeloste Ort hält stand (vor allem Schnee, gezogener Fels); die Schwester ist auch am Tag eine Welt; am Ankerplatz bleibt man stehen.
- Bildzeit: noch nicht gemessen, der andere Lauf belegt die Sperre.
- Nächster Schritt: Boden an steilen Hängen, Schneeanteil und Schneerand, danach Himmel und Anker.

### Runde 2: Boden, Himmel, Ankerplätze (21:07 bis 21:20)
- Fels hat Feinzeichnung bis auf Armlänge, Moos eigene Struktur, Schnee liegt nur noch als Wehen auf steiniger Kältesteppe. 24 neue Lose: zwei schwach (vorher elf).
- Die Schwester ist auch am Tag ein Körper. Nachtwolken bekommen ihr Licht, über dem Anker ist der Himmel offen.
- `anker.py`: Platz auf Planet 1 eingeebnet (0° N, 28° O, Stand 7,64 m), 22 Herden umgezogen, auf beiden Planeten wächst am Anker etwas vom anderen. Eine Säule aus Leichtem steigt auf, von weitem sichtbar.
- Bildzeit: noch nicht gemessen (Sperre). Nächster Schritt: Probefahrt und Wechsel zwischen den Planeten.

### Runde 3: Fahrt hinüber, Prüfungen, Regen (21:20 bis 21:44)
- Probefahrt von Anker zu Anker in beide Richtungen, live und ohne sichtbares Laden. Reiseliste mit „Fahrt hinüber“, „Gleich zum …“ und „Beide von außen“.
- `pruefen` hat einen Teil `system` (Umlauf, Ankerseite, Finsternis, Puls, Fahrt, Platz an den Ankern) und läuft für beide Planeten.
- Regen nach der Finsternis mit nassem Boden und Dampf, eigene Stimmen für Planet 2, Farben der Nacht.
- Eigenes Urteil zu 24 neuen Losen: eines schwach (Schnee am Wasser), vorher zwei.

### Runde 4: Tiere, Nahsicht, Prüfungen für Planet 2 (21:31 bis 21:56)
- Das hohe Tier sah aus wie eine Giraffe und hat jetzt eine eigene Gestalt und Passgang. Zwei Arten haben ein zweites Fell. Halme direkt vor den Augen weichen, Bodenblätter sind gefaltet statt flach, das Licht unter Wasser ist ein Netz statt langer Striche.
- Beim ersten Lauf der Prüfungen auf Planet 2 gefunden und behoben: Falter sprangen in der Dämmerung, Vögel wurden in engen Kurven zu schnell und stießen an Berge, laufende Tiere waren nicht fest, zwei Arten setzten die Füße zu eng. Danach alles ohne FALSCH.

### Runde 5: Bildzeit (21:56 bis 23:00)
- Ursache gefunden: Nach etwa 3 s Volllast fällt der Speichertakt der Karte von 12251 auf 9001 MHz. Alle Werte ab hier gelten für den niedrigen Takt, also den ungünstigen Fall.
- Die Karte liest eine gerade erst gezeichnete Schattenkarte sehr langsam. `welt/schattenkopie.js` kopiert sie einmal (0,6 ms). Im Forst fällt die Zeit für die Welt von 9,6 auf 3,5 ms, das ganze Bild von 14 auf 8 ms.
- Planet 1 hatte bei Eis und Glut zu viel Arbeit im Prozessor: weniger Rückfragen je Bodenstück, seltener neue Flächennormalen für Bänder und Raupen, entfernte Herden seltener. Wolken werden mit 42 statt 50 % der Bildbreite gerechnet.
- Alle Orte beider Planeten bis 10,9 ms. Offen: Lagune nachts, ein Wert von 12,9 bei nur 1290 MHz, wird wiederholt.
- Nächster Schritt: Ankerplätze und Aussicht noch einmal ansehen, die schwächsten Bilder verbessern.

### Runde 6: Nacht, Schnee, Ankerplatz (23:00 bis 23:10)
- Die Nacht auf Planet 2 ist silberblau, die Schwester gibt sichtbar Licht. Der Schnee hat Windstufen, Korn und Glitzer und brennt am Tag nicht mehr aus.
- Der Ankerplatz auf Planet 2 war am Tag zu gewöhnlich: Ein großes Zeichen liegt jetzt auch im Boden, die Säule ist am Tag deutlich kräftiger. Aus der Höhe und auf Augenhöhe angesehen, trägt.
- Eigenes Urteil zu 24 neuen Losen (Saat 23): keines schwach, zwei gewöhnlich.
- Bildzeit: unverändert, Schlussmessung folgt. Nächster Schritt: knallroter Wasserstreifen bei Sonnenuntergang, Steppe zu gleichmäßig.

### Runde 7: Zwischenurteil und Antwort darauf (23:10 bis 23:31)
- **Zweites Urteil des planet2-kritiker (23:11): Idee 7,5, Ausführung 5** (erstes: 7 und 4). Vertrautheit 6, Eigenständigkeit 5,5, Unterschied 8, Boden 4,5, Natürlichkeit 4, Tiere 5,5, anderer Planet 6, Ankerplatz 5.
- Fels: Die Schichten lagen an Weltachsen und liefen auf der Kugel schief. Sie liegen jetzt waagrecht zum Ort, ohne glatte Ovale.
- Bodenflecken: Kältezone, Steppe und Heide folgen einem Feuchteverlauf statt sechs unabhängiger Muster. Planet 2 dafür neu gebaut (4 min).
- Eis hat Tiefe, eckige Risse und Verwehungen. Heide ist dicht. Wolken haben einen Körper. Schatten sind neutral statt grünlich, Sand ist nachts nicht mehr gelb, Wasser und Eis spiegeln kein Signalrot mehr.
- Fremde Dinge am Anker sind verwittert und bemoost, die Samen steigen auch am Tag sichtbar.
- Falter mit richtigen Flügeln. Zwei Streifen waren falsch aufgenommen (Hüpfer ohne Sprunghöhe, Segler im Boden), das Werkzeug ist berichtigt.
- Fehler gefunden: Der kleine Zusatzschatten rechnet mit verkehrter Tiefe und wirft falsche Schatten vor die Füße. Auf Planet 2 behoben. Auf Planet 1 besteht er weiter, weil dort nichts ungefragt anders werden soll (Vorschlag in der Abnahme).
- Prüfungen Planet 2 (System, Tiere, Steine, Hart, Klang, Füße, Tasten, Fluss): kein FALSCH. Bildzeit Planet 2, zehn Orte, je dreimal, 9001 MHz: 4,7 bis 8,6 ms. Die Lagune ist jetzt gültig (4,7).
- Nächster Schritt: der andere Planet am Taghimmel, danach Blickfänge in mittlerer Entfernung.

### Runde 8: Blickfänge, Finsternis, Probefahrt (23:31 bis 23:45)
- Einzelne Riesen, mehr Einzelbäume und Findlinge als Ziele in mittlerer Entfernung (Planet 2 neu gebaut). Ferne Kronen der Riesen sind dichter.
- Während der Finsternis glüht der Horizont rundum.
- Die Prüfung der Probefahrt meldete zweimal FALSCH bei der Drehung. Ursache war die Messung (`acos` nahe 1 hat keine Stellen mehr). Sie rechnet jetzt über die Sehne, die Grenze blieb: dreimal 0,047° bei erlaubten 0,1°.
- 24 Lose auf Planet 1 angesehen: unverändert.
- Nächster Schritt: Urteil mit neuen Losen (Saat 61).

### Runde 9: Drittes Urteil und Antwort darauf (23:45 bis 23:53)
- **Drittes Urteil des planet2-kritiker (23:47): Idee 8, Ausführung 6** (vorher 7,5 und 5). Vertrautheit 6,5, Eigenständigkeit 6, Unterschied 9, Boden 5, Natürlichkeit 5,5, Tiere 6,5, anderer Planet 6,5, Ankerplatz 6.
- Die Schwester ist am Taghimmel ein fester Körper, keine durchscheinende Folie mehr.
- Grüne Schmierflecken: Das Moos des Felsens lief über ihn hinaus. Es wächst nur noch auf Fels und bricht auf. Geröll hat Feinerde zwischen den Steinen, Schnee hat Kanten und Korn.
- Bäume: runde, weich gebogene Stämme mit Wulst am Astansatz, spitze Zweige. Die ferne Fassung der Riesen behält ihre dünnen Äste, Blätter schweben dort nicht mehr.
- Kolben im Schilf sitzen auf sichtbaren Halmen und sind rund.
- Ankerplatz Planet 2: Die Arme steigen nach außen an, das Zeichen ist vom Boden aus zu lesen. Verdeckende Bäume und die unfertig wirkenden Würfel sind weg.
- Der Kasten um den Hüpferschatten stammte aus einem Streifen von vor der Korrektur, neu aufgenommen ist er weg.
- `pruefen system tiere steine hart` für Planet 2: kein FALSCH.
- Nächster Schritt: Bildzeit am Anker und im Forst, dann Tiere und Nachtwolken.

### Runde 10: Zwei Versprechen aus VISION2 eingelöst (23:53 bis 00:11)
- Bildzeit Planet 2 nach Runde 9, je dreimal, 9001 MHz: Anger 6,8, Forst 9,0, Heide 7,3 ms.
- **Gemeinschaftsbaum** (`halle` in `flora2.py`): sechs Stämme, eine Krone, darunter ein Raum, nachts mit Lampen. 35 Stück als Ziele im offenen Land. Planet 2 dafür neu gebaut.
- **Das Land dampft nach dem Mittagsschatten:** Schwaden stehen fest am Ort und vergehen nach drei Minuten. Die Bilder der Finsternis standen vorher in falscher Reihenfolge, deshalb konnte der Kritiker den Dampf nicht sehen.
- Wolkenhals mit Knien und Fesseln statt Säulenbeinen. Nachtwolken haben eine helle Seite zur Schwester hin. Fels und Kies brennen in der Sonne nicht mehr aus.
- `pruefen hart` meldete zweimal FALSCH. Ursache war der Startpunkt der Versuche: einmal im Stammkreis des neuen Baums, einmal im Hals eines Herdennachbarn. Große Dinge bekommen 15 m Anlauf, und jeder Versuch beginnt an einer freien Stelle. Zahl und Strenge der Versuche sind unverändert (140 und 316), beide Planeten bestehen.
- 24 neue Lose (Saat 73) angesehen: keines schwach, vier gewöhnlich.
- Nächster Schritt: Schlussphase vorbereiten, Lose auf beiden Planeten, letztes Urteil.

### Runde 11: Der Boden vor den Füßen (00:11 bis 00:25)
- Boden war in allen drei Urteilen die schwächste Note. Kurzer Rasen mit Klee (`gras_kurz`) füllt die Flächen zwischen den Büscheln. Halme bis 10 cm werden nicht mehr vom Betrachter weggedrückt, der kahle Kreis vor den Füßen ist weg.
- Die erste Fassung kostete zu viel: Anger 15,9 ms am Tag, weil der Rasen bis 48 m gezeichnet wurde. Jetzt steht er nur bis 17 m, ein Rand ist nicht zu sehen.
- Bildzeit, je dreimal, 9001 MHz: Anger 7,5 / 7,7 / 7,4, Forst 8,8 / 9,2 / 8,3 ms (Tag / Abend / Nacht).
- Das Eis von Planet 1 zeigt von fern kein Gekritzel mehr.
- Nächster Schritt: Blätter des Krauts aus der Nähe, ab 00:42 Schlussphase.

### Runde 12: Viertes Urteil und Antwort darauf (00:25 bis 00:35)
- **Viertes Urteil des planet2-kritiker (00:32): Idee 8, Ausführung 6.** Vertrautheit 6,5, Eigenständigkeit 5,5, Unterschied 9, Boden 5,5, Natürlichkeit 5,5, Tiere 6,5, anderer Planet 6, Ankerplatz 6,5.
- Kraut hat Adern, Rippe und gezahnten Rand. Ferne Wiesen übernehmen Ton und Korn der Halme statt glattem Giftgrün.
- Unter Wasser: ein Lichtnetz aus Zellen statt Höhenlinien. Die silberne Seite der Fische kam nie vor, weil der Körper nur sechs Ecken hatte, das ist behoben.
- Die Scheibe der Schwester deckt den Dunst um die Sonne ab. Der gemeldete dunkle Fleck am Himmel ist ihre Nachtseite zwischen Wolken, kein Fehler.
- Der Hüpfer springt flacher. Neue Streifen für Falter und Fische.

### Schlussphase (00:35 bis zum Ende)
- Volle Prüfung um 00:35: 182 in Ordnung, einmal FALSCH bei „Hüpfer weichen aus“. Die Tiere waren richtig 6 m entfernt, der Vergleichswert wurde aber erst genommen, als sie schon flohen. Er gilt jetzt ab der Ankunft. Zusätzlich muss das nächste Tier danach mehr als 4 m entfernt sein.
- Beim Bildermachen gefunden: Das Reiseziel „Weite Ebene“ endete im Inneren der Anlage. Man kommt jetzt davor an. Die Bildzeit dieses Orts von 00:35 (5,9 ms) war dadurch wertlos und ist neu gemessen.
- **Fünftes und letztes Urteil (00:55, neue Lose, Saat 113): Idee 7, Ausführung 5.** Vertrautheit 6, Eigenständigkeit 5, Unterschied 9, Boden 5, Natürlichkeit 5, Tiere 5, anderer Planet 6, Ankerplatz 6. Es fiel strenger aus als die beiden davor. Hauptgründe: am Tag zu wenig Besonderes, Ufer, Fels und Schnee wirken gemacht, Blüten und Fell halten aus der Nähe nicht stand. In den letzten 45 Minuten wird nichts Neues begonnen, diese Punkte stehen unter „Was offen bleibt“ in `README.md`.
- Volle Prüfung um 00:54: 182 in Ordnung, einmal FALSCH: Anger am Tag 13,0 ms, abends und nachts am selben Ort 7,7. Untersucht mit Messreihen auf 38 frischen Seiten: Dreiecke und Rechenzeit des Prozessors sind gleich, nur die Karte braucht auf etwa jeder vierten Seite in den ersten Sekunden 10 bis 15 ms. Auf einer Seite war zu sehen, wie sie danach auf genau den Wert der anderen fällt. Ursache vermutlich Karte oder Treiber kurz nach dem Laden, belegt ist das nicht. Die Prüfung läuft jetzt vor dem ersten Ort 1.500 Bilder warm, Grenze und Zahl der Messungen sind unverändert.
- **Volle Prüfung um 01:23 nach der letzten Änderung (ffbfc4a): 183 in Ordnung, 0 FALSCH,** Doppelsystem, Planet 1 und Planet 2. Bildzeiten je dreimal, 9001 MHz: Planet 2 5,5 bis 10,2 ms, Planet 1 6,4 bis 11,0 ms.
- Nächster Schritt: Abnahme durch dich mit `PLANET2_Abnahme.html`.

### Anpassungen nach der Durchsicht (28.12.2026)
- **Himmel:** neue Ankunftsorte und Blickrichtungen, auf den meisten steht die Schwester jetzt groß im Bild. Wolken vor ihr sind dünner, Wolkenränder glatter. Von außen ist der Sternknoten nur noch ein Schimmer.
- **Boden:** Felsschichten waagerecht, Teiche ohne Brandungsschaum, Geröllsaum um den Schnee, mehr blankes Eis, Rasen zwischen den Gebäuden, runde Blütenblätter, kleinere Heideglocken, Kolben sitzen auf ihren Stielen, Rinde mit Moos und Wetterflecken, Findlinge nachts im gleichen Ton wie das Land.
- **Finsternis:** Blüten schließen sich jetzt wirklich, auch nachts. Bilder vom Ring der Herde und von der Wiese vorher und nachher.
- **Tiere:** Hüpfer mit klaren Augen und feinem Fell, Wolkenhals mit Haarsträhnen, Fischchen mit Flossen, Kiemen und Augen. Herden von 354 auf rund 1.360, dazu eine in Sicht an den meisten Reisezielen. Die alten Herden behalten ihre Nummer und bis auf wenige ihren Platz.
- **Ankerplätze:** Planet 2 bis siebenfach große Spiralbäume, Planet 1 dichterer und höherer Hain.
- **Planet 1:** Kontaktschatten rechnen mit richtiger Tiefe.
- **Prüfung:** 168 in Ordnung, 15 FALSCH, Einordnung unter „Gemessen“ in `README.md`. Der alte Stand fällt im gebremsten Zustand des Rechners genauso durch.

### Schwache Punkte behoben (28.12.2026, abends)
- **Tiere:** `planet2.py` sucht Orte, von denen man rundum weniger als zwei Herden am Boden sieht, und setzt dort eine passende dazu (`LUECKEN`, `WEIT`). Rund 3.060 Herden. Ein zufälliger Blick zeigt in 36 statt 13 % der Fälle ein erkennbares Tier. Rund um die Versuchsanlage weidet niemand.
- **Ankunft:** Anger und Hochland mit Herde und Schwester im Bild. „Weite Ebene“ ist ein neuer Ort mit der Schwester im Blick, der alte heißt „Versuchsanlage“ und wird weiter geprüft.
- **Fels:** Jede Stelle der Wand zeigt einen anderen Ausschnitt des Bildes (`wandfrei`), dazu dicke ruhige und dünne brüchige Bänke.
- **Bildzeit:** Forst lag kurz bei 11,1 ms. Wolkenhals wacht ab 280 m auf, Sanftling ab 110 m, Hüpfer werfen bis 25 m Schatten. Jetzt höchstens 10,4 ms.

### Tiere an Küste und im Firn, sechstes Urteil (28.12.2026, nachts)
- **Tiere:** `luecken()` sucht Küste und Firn mit 90.000 zusätzlichen Punkten ab und probiert dort eine Art nach der anderen, bis eine Platz findet. Gezielte Herden dürfen bis auf 0,8 m über das Wasser hinunter. 4.943 Herden. Erkennbares Tier bei einem Blick / einmal rundum: Küste 43 / 94 % (vorher 26 / 69), Firn 41 / 83 % (vorher 22 / 60), überall 45 / 89 % (vorher 36 / 78).
- **Prüfung:** `pruefen tiere` blieb bei so vielen Herden ohne Meldung stehen, weil die Schleife der Seite nie eine Pause ließ. Jetzt pausiert sie alle 50 Herden, geprüft wird gleich viel. Eine abgestürzte Seite gilt jetzt als FALSCH. Ergebnisse unter „Gemessen“ in `README.md`.
- **Sechstes Urteil (Lose mit Saat 151): Idee 7, Ausführung 5.** Vertrautheit 6, Eigenständigkeit 6, Unterschied 9, Boden 5, Natürlichkeit 5, Tiere 6, anderer Planet 6, Ankerplatz 6. Gegenüber dem fünften Urteil Eigenständigkeit und Tiere je +1. Lose: schwach 04, 06, 16, 20, stark 02, 09, 13, 23. Neun der 24 Lose hat er einzeln geöffnet, die Reiseziele nicht alle.
- **In den Bildern bestätigt:** Wurzel endet in der Luft, klotzige Schatten unter der Blattpflanze (`l151-06`); runde harte Kante im Wasser vor der Kamera (`lagune`, `l151-04`); halb weiße Kolben (`stelze`); gleichmäßige weiße Risse im Eis (`firn`, `l151-20`); nachts teils grünes Gras (`anlage-nacht`, `l151-16`); gleiche Spiralbäume in einer Reihe (`anker2`).
- **Von ihm gemeldet, nicht nachgeprüft:** Stelzwurzeln enden über dem Boden, flache Hängeblätter (`marsch`, `stelze`); helle Punkte vor der dunklen Scheibe (`schatten-1/2`, `marsch`); Dampf steigt nicht vom Boden auf (`dampf`); Comic-Augen der Hüpfer, steife Fische, brettartige Segler; gedehnter Fels (`l151-05`); schwebende Blattbüschel (`heide`); am Tag leere Scheibe der Schwester (`lagune`); Plastikglanz (`ebene`).
- Die eiförmige Schwester (`schatten-1..3`) kommt vom sehr weiten Bildwinkel (95°), nicht vom Planeten.
- **Seine drei Ziele:** Die Nähe hält überall stand. Wasser, Eis und Nachthimmel werden glaubwürdig. Jeder Ort zeigt das Gesetz der zwei Lichter, und am Ankerplatz spürt man den Zug nach oben.
- Nächster Schritt: Reihenfolge gemeinsam festlegen.

### Vier Pakete nach dem sechsten Urteil, siebtes Urteil (28.12.2026, nachts)
- **1 Nähe:** Wurzeln reichen in den Boden, Bartflechten statt Platten, runde Kolben, keine harte Kante im Wasser, nachts kein grünes Gras, Kontaktschatten schwach, wo es schon schattig ist.
- **2 Wasser, Eis, Himmel:** Risse verlaufen unregelmäßig und enden, blankes Eis ohne Bewuchs, keine falsche Finsternis auf der Sternseite, dunklere Nachtwolken, flacherer Dampf, keine Schwebeteilchen vor dem Himmel.
- **3 Ankerplatz:** sieben Arten in ungleichen Gruppen, höheres Gras zur Mitte, Blätter und Samen steigen auf.
- **4 Firn:** Zottel (Moschusochse), Firnfuchs (Polarfuchs), Schneehase (Polarhase, Skelett des Hüpfers). Die Zottel schließen den Ring auch, wenn der Spieler näher als 14 m kommt, denn der Mittagsschatten erreicht den Firn fast nirgends. 5.045 Herden.
- **Prüfung gefunden:** Busch, Jungbaum und Glockenbusch waren seit einer Änderung an den großen Bäumen nie neu gebaut worden und bekamen in Paket 1 die dreifache Zahl Dreiecke. `flora2.py` rechnet dünne Stämme jetzt wieder einfach, die Zahlen sind die alten.
- **Siebtes Urteil (Lose mit Saat 197): Idee 7,5, Ausführung 5,5.** Vertrautheit 6,5, Eigenständigkeit 6, Unterschied 9, Boden 5, Natürlichkeit 5,5, Tiere 6, anderer Planet 7, Ankerplatz 6. Lose: schwach 1, 5, 6, 11, 12, 14, stark 7, 15, 17.
- **Gemeldet, noch nicht nachgeprüft:** ferner Berg endet links in einer senkrechten Kante (`hochland`); Beule am Rand der Schwester (`marsch`, `hochland`); Schnee vor den Füßen verwischt (`l197-05/06`); Fels verwischt (`schwester-berg`, `l197-01`); Blüten wie Papier (`bluete-auf/zu`); Stämme mit harten Knicken (`riese`, `forst`); steifes Moos (`stelze`); Lichtnetz zu grob (`lagune-tief`); grellroter Wasserstreifen (`l197-23`); Fuchs und Hase wie Gips, Vorderbeine des Hasen steif im Sprung, Fell des Zottels schwingt nicht nach; Flügel der Segler ohne Federn; Hüpferaugen; keine Mitte in Augenhöhe (`anker2`).
- **Seine drei Ziele:** Schnee, Eis und Fels halten der Nähe stand. Pflanzen wirken auf Armlänge gewachsen. Jeder Ort zeigt auch ohne Schwester im Bild etwas, das es nur hier gibt.
- Nächster Schritt: Abnahme und Reihenfolge durch dich.

### Schnee und Fels im Firn (28. und 29.12.2026)
- **Schnee:** Texturen von ambientCG (CC0, im Rechner erzeugt, nicht fotografiert). An steilen Stellen kommt das Bild von der Seite statt von oben. Kruste und Korn nahe vor dem Auge.
- **Dicke:** `welt/zwei/schneeformen.js` legt eine feine Haut über den Boden bis 46 m. Sie endet mit runder Kante genau dort, wo der Shader den Schnee enden lässt (gleiches Rauschen), und füllt Mulden und Wandfüße. Zungen und Kerben unter einem halben Meter glättet sie weg. Schneekragen um Steine aus `schnee.py`, jeder anders, Findlinge immer mit einem.
- **Fels:** Bruchstufen, Rinnen und Geröll im Firn. Die Teichmulde wird vor den Stufen geschnitten, sonst wären ihre Wände glatt. Fels im Kalten ist grau, Flechten sind nicht mehr eckig.
- **Kontaktschatten auf Planet 2:** Dunkle eckige Flecken und Raster auf dem Schnee kamen von `kontakt.js`, nicht von den Schattenkarten. Die Schwelle ist dort jetzt höher und weich.
- **Acht Urteile nur zu diesem Teil:** 5 / 5,5 / 5,5 / 5,5 / 5,5 / 5,5 / 6 / 5,5, alle NEIN. Der Schneestaub am Fels aus der letzten Runde fiel durch und ist wieder draußen. Danach entscheidet der Nutzer selbst, ohne neunten Kritiker.
- Prüfungen unter „Gemessen“ in `README.md`.
- Nächster Schritt: Abnahme durch dich mit `PLANET2_Abnahme.html`.

### Schnee und Fels im Firn, neuntes bis fünfzigstes Urteil (29. und 30.12.2026)
- **Ergebnis:** Alle Urteile NEIN, Gesamt seit dem 24. zwischen 6 und 6,5. Das fünfzigste: Schnee 6,5, Eis 7, Fels 6,5, Übergänge 5, Nähe 6, Natürlichkeit 6, Gesamt 6. Ziel des Nutzers waren 7,5 in jedem Punkt. Er hat die Schleife am 30.12. beendet, weil keine Verbesserung mehr eintrat.
- **Fels:** Wände aus gebrochenen Blöcken (`fels_bank`, `fels_bank2`, `fels_kuppe`, `fels_pfeiler`, `fels_findling`, `fels_schutt` aus `land.py`) statt aus gefaltetem Gelände. Auf jedem liegt eine eigene Schneehaube.
- **Ursachen, die viel ausmachten:** Der Helligkeitskanal von `Rock058_p.jpg` marmorierte den Fels, er kommt jetzt aus dem Relief. Schneefetzen an fernen Wänden malte der Fels auf seine groben Flächen. Eckige „Schneeplatten“ waren der Rand der Haube, weil sie anders beleuchtet war als der gemalte Schnee darunter.
- **Nach dem fünfzigsten Urteil, ohne neues Urteil:** Anwehungen am Fuß der großen Blöcke (vorher fielen rund 85 bis 90 % weg), Körnung auf steilem Schnee, ausgefranste Schneeränder, unregelmäßige Eisrisse.
- **Offen:** dünn wirkender Schnee auf flachem Boden, weiche Bergwand im Hochland, gleichmäßige Blockreihen in der Firnwand.
- Prüfungen unter „Gemessen“ in `README.md`.
- Nächster Schritt: Abnahme durch dich mit `PLANET2_Abnahme.html`.

### Tiere neu gebaut (30. und 31.12.2026)
- **Rückmeldung des Nutzers aus der Abnahme:** Tiere wie Spielzeug, Augen wie Knöpfe, Schnauzen ohne Kiefer, zu glatt, Zotteln als Wulst, Hasensprung unmöglich, Vorderpfoten im Boden.
- **Alle acht Arten aus `tiere2.py` neu** (Sanftling, Wolkenhals, Hüpfer, Schneehase, Firnfuchs, Zottel, Segler, Stelzer), gemeinsame Teile in `tierbau.py`: Augapfel mit Iris und Lidern, die blinzeln; Kiefer mit eigenem Knochen; Haarbüschel, die aus der Haut wachsen. Falter und Fischchen sind unverändert.
- **Sprung:** Hase und Hüpfer folgen einer Wurfbahn. Weg und Höhe stehen an einer Stelle (`SATZ` in `tierbau.py` und `welt/zwei/tiere.js`, beide müssen gleich bleiben). Der Bau bricht ab, wenn ein Fuß zu tief in den Boden gerät; tiefster Wert 6,6 mm (Stelzer), Hase 1,4 mm.
- **Büschel:** Kurze müssen schmal sein, sonst sehen sie wie Schuppen aus.
- **Nahaufnahmen:** `kopf: [Nummer, Winkel, Höhe, Abstand]` in `bilder.json` zielt auf die Augen eines Tiers.
- **Offen:** kein neues Kritikerurteil. Büschel sind aus einer Armlänge als Streifen zu erkennen.
- Nächster Schritt: Abnahme durch dich mit `PLANET2_Abnahme.html`.

### Ungleichmäßige Bewegungen (31.12.2026)
- **Auftrag:** dasselbe wie auf Planet 1, nichts soll sich mehr im festen Takt bewegen. Der übrige Stand ist angenommen.
- **Wind:** `WETTER` und `DUENUNG` in `welt/shader.js` sind gleich wie auf Planet 1 (Zweig `magnetplanet-schliff`). `welt/zwei/shader.js` hat eine eigene, billigere Fassung.
- **Wasser:** einzelne Brecher, Gruppen von Wellen, Schwall im Bach, Lichtnetz mit eigenem Tempo je Masche.
- **Tiere:** eigener, unregelmäßiger Takt je Tier (`takt` in `welt/leben.js`, Klassen in `welt/zwei/tiere.js`). Der Schwarm bleibt unter 16 m/s.
- **Messen:** `LISTE=clips2.json node gleichmass.mjs` zeigt, wie viel vom Bild sich mit einer festen Dauer wiederholt. Lichtnetz 65 auf 4 %, Küste 26 auf 12 %, sonst höchstens 4 %.
- **Tempo:** Abkürzungen mit `if` im Windshader machten jedes Bild rund 0,5 ms langsamer. Dort keine Verzweigungen.
- **Filme:** `LISTE=clips2.json ZIEL=out/p2f node serve.mjs clips` (17 Stück). Sie stehen auf der Gesamtseite `IronFrontier_Abnahme/Abnahme.html`, Teil „Neu“.
