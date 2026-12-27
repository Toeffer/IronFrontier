# Fortschritt Gebäude, Runde 2

Start: Sat Dec 26 20:43:25     2026

## Annahmen

- Eigenes Arbeitsverzeichnis `IronFrontier_Gebaeude2` für das Labor, weil im ursprünglichen Ordner ein anderer Lauf (`leben-runde3`) offen ist. Das Spiel liegt in `IronFrontier_Labormodelle`, Zweig `gebaeude-runde2-spiel`.
- Der Agent `gebaeude-kritiker` ist während des laufenden Gesprächs nicht registriert. Ein reiner Leseagent bekommt deshalb genau seine Rollendatei als Auftrag.
- Fernmodelle dürfen 1.700, 2.700 und 3.900 Dreiecke haben (bisher 1.200, 2.000, 3.000). Ob die Bildzeit hält, wird am Ende gemessen.
- Das Fundament ist ein eigenes Netz `_Root`. Es reicht 1,2 m in den Boden und gleicht leichte Unebenheiten aus. Umgebaute Gebäude tragen keine Bodenplatte mehr.
- Wege von Teilen, die am Ende eines Umlaufs an ihren Anfang springen, enden im Export auf der Ruhelage. Der Sprung liegt immer im Verborgenen oder zwischen gleichen Teilen.

- Der Lauf stand vom 26.12., 23:00, bis zum 27.12., 09:20, still (Sitzung unterbrochen). Diese Zeit zählt nicht als Arbeitszeit. Die Uhrzeiten im Protokoll sind echte Ausgaben von `date`.

## Protokoll

| Uhrzeit | Gebäude | Urteil des Kritikers (blind, A/B) | Dreiecke nah / Leuchten+Glas / fern | nächster Schritt |
|---|---|---|---|---|
| 21:33 | Fernmodelle aller 76 Arten | Prüfung alt: 75 von 76 fehlerhaft; neu nach Korrektur alle ok bis auf Einzelfälle in Arbeit | bis 1.700 / 2.700 / 3.900 | große Hallen |
| 21:40 | Montage, Elektronik, Siliziumofen, Wafer | neu gewinnt 4 von 4; Umriss 7, 8, 7, 7 (vorher 6, 4, 4, 2) | 20.000–23.000 / 2.400–4.300 / 2.700 | Material sichtbarer, zweite Fassung |
| 22:02 | Leiterplatten, Halbleiter, Batterien, Konsumgüter, Frachtdepot | neu gewinnt 5 von 5; Umriss 6, 6, 7, 8, 7 (vorher 2, 3, 2, 2, 3) | 15.500–23.200 / 1.100–3.900 / 2.700 | Zu- und Ablauf sichtbar machen, unteres Drittel ist austauschbar |
| 22:02 | Nahrung, Lager, Brennstofflager, Durchgangslager, Speicherbank | neu gewinnt 5 von 5; Umriss 7, 6, 7, 7, 7 (vorher 3, 3, 4, 5, 2) | 12.400–24.000 / 250–1.400 / 1.200–2.700 | Lager breiter als Durchgangslager, Füllstand der Speicherbank größer |
| 22:14 | Alle neuen Gebäude, 2. Fassung | Größere Waren, Tore rund mit Licht (weiß hinein, rot hinaus), Anzeigen größer und von zwei Seiten | wie Tabelle in `spiel/*.json` | Fernmodell der Tore als ein Körper |
| 22:26 | Vollexport 76 Modelle | Fernprüfung: 71 von 76 bestanden, danach Geländer, Treppe, Rohr, T-Stück, Raffinerie nachgebessert: alle bestehen | fern 0,1k bis 4,3k | ins Spiel übernehmen |
| 22:35 | Konstruktor, Tank, Polymerdepot, Kleinminer, Legierungswerk, Frachtterminal, Güterbahnhof | je 3 bis 4 Klotzentwürfe, nach Bild gewählt, gebaut, im Spiel aufgenommen; `lab-models.test.ts` 83 von 83 | 1 Zelle bis 14k, 4 Zellen bis 24k, 9 Zellen bis 36k | Kritiker, dann Brennstoffanlage, Abklinglager, Wasseraufbereitung, Chemiewerk, Reaktor |
| 22:42 | dieselben sieben, Blindvergleich | neu gewinnt 7 von 7; Umriss 6, 7, 8, 7, 7, 8, 8; schwach: Bewegung am Tank und Kleinminer | wie Zeile davor | Gruppe 5 |
| 22:55 | Brennstoffanlage, Reaktor, Abklinglager, Wasseraufbereitung, Chemiewerk | neu gewinnt 5 von 5; Umriss 6, 8, 5, 8, 8; schwach: kaum große Bewegung, Schaltschränke wirken abgestellt | 17.200–28.000 / 2.000–4.300 / 2.000–3.900 | je eine große Bewegung, Stromanschluss für alle neu, Abklinglager in Basalt |
| 23:00 | Aluminiumwerk, Polymeranlage, Versorgungshub, Kühlstation | aus je 3 bis 4 Klotzentwürfen gewählt, erste Fassung gebaut | 15.300–28.100 / 2.600–4.700 / 2.600–3.900 | Pause bis 09:20, dann Feinschliff |
| 09:28 | Stahlwerk, Raffinerie, Kohlegenerator, Generator; Stromanschlüsse aller Gebäude wieder am alten Platz | aus je 3 bis 4 Klotzentwürfen gewählt; Vollexport 76 von 76, Fernprüfung 72 von 76 | 11.600–36.000 / – / 1.700–4.700 | vier Fernmodelle: lange Flächen hinter Ringen wurden für verdeckt gehalten |
| 09:41 | Aluminiumwerk, Polymeranlage, Versorgungshub, Kühlstation, Stahlwerk, Raffinerie, Kohlegenerator, Bohrturm, Generator, Wasserpumpe | neu gewinnt 8 von 10; **Generator und Wasserpumpe verloren** (Biomasse und Strom nicht zu sehen; Tier statt Bauwerk) | wie oben | beide mit anderem Ansatz neu |
| 09:52 | Generator und Wasserpumpe 2. Entwurf; Kühlstation (große Bewegung), Raffinerie (Produkte in Glas), Kohlegenerator (offener Bunker), Bohrturm (kräftiger); Fundamente aller Gebäude laufen flach in den Boden aus | Fernprüfung der sechs besteht; Blindvergleich läuft | 1 Zelle bis 14k, Raffinerie 36k, fern bis 4,7k | Urteil, dann ins Spiel |
| 09:55 | Generator, Wasserpumpe, Kühlstation, Raffinerie, Kohlegenerator, Bohrturm | neu gewinnt 6 von 6, Gesamt 6, 6, 7, 6, 6, 6 (alt 4, 5, 4, 5, 4, 5); damit hat jeder neue Entwurf seinen Vorgänger geschlagen | wie oben | Mängel über alle: Menschenmaß (Stege, Leitern, Fugen), dunkle Scheibe unter dem Gebäude, Zu- und Ablauf |
| 10:02 | alle umgebauten Gebäude | Stege, Geländer und Leitern in Menschengröße an elf Anlagen; Fundament läuft als flache Schürze aus; Vollexport läuft, Stahlwerk/Raffinerie/Reaktor/Güterbahnhof bestehen die Fernprüfung | Stahlwerk fern jetzt 3,4k | mittlere Hallen: Stege und Stromanschluss, dann ins Spiel |
| 10:08 | sieben mittlere Hallen (Stege, Dachgeländer, Stromanschluss), Fundament aller Gebäude | Fernprüfung fand eine Platte, die fälschlich über dem Gleisgraben des Bahnhofs lag (Fehler der Triangulierung, im Nahmodell); behoben, Bahnhof fällt von 3,8 auf 0,7 % | fern bis 5,2k | Vollexport, Übergabe ins Spiel, Bilder im Spiel |
| 10:13 | Schmelzer, Koksofen, Forschungsstation, Ölpumpe, Farm, Wohnmodul (behutsam) | Namensschilder entfernt, Farm mit neuem Stromanschluss; am Koksofen brachen beim Ausdünnen Wandplatten weg, weil der Schriftzug die Dreiecke verbrauchte: jetzt heil. Geländer lassen überall eine Lücke, passend zur Leitidee | wie bisher | Vollexport 25, Fernprüfung, Spiel |
| 10:32 | alle 42 | `lab-models.test.ts` fand sechs echte Fehler (Waren am Tor ragten über die Grundfläche, Ringe der Raffinerie sprangen am Ende, ein Fernmodell zu groß): behoben, 83 von 83. Klemmen der Freileitung wieder am alten Platz (größte Abweichung 5 cm). Zwölf Gebäude im Spiel aufgenommen: stehen im Boden, Pumpe im Wasser, Bohrturm auf dem Erz | Raffinerie fern 5,1k mit Lampen unter 5k im Test | Gesamturteil des Kritikers |
