# Fortschritt Gebäude, Runde 2

Start: Sat Dec 26 20:43:25     2026

## Annahmen

- Eigenes Arbeitsverzeichnis `IronFrontier_Gebaeude2` für das Labor, weil im ursprünglichen Ordner ein anderer Lauf (`leben-runde3`) offen ist. Das Spiel liegt in `IronFrontier_Labormodelle`, Zweig `gebaeude-runde2-spiel`.
- Der Agent `gebaeude-kritiker` ist während des laufenden Gesprächs nicht registriert. Ein reiner Leseagent bekommt deshalb genau seine Rollendatei als Auftrag.
- Fernmodelle dürfen 1.700, 2.700 und 3.900 Dreiecke haben (bisher 1.200, 2.000, 3.000). Ob die Bildzeit hält, wird am Ende gemessen.
- Das Fundament ist ein eigenes Netz `_Root`. Es reicht 1,2 m in den Boden und gleicht leichte Unebenheiten aus. Umgebaute Gebäude tragen keine Bodenplatte mehr.
- Wege von Teilen, die am Ende eines Umlaufs an ihren Anfang springen, enden im Export auf der Ruhelage. Der Sprung liegt immer im Verborgenen oder zwischen gleichen Teilen.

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
