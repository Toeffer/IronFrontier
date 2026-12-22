# Priorisierter Backlog

V0.3 ist am 11.12.2026 abgenommen. V0.4 ist als 0.4.1 gebaut, die Pakete A bis D sind umgesetzt. Die menschliche Spielerabnahme ist offen. V0.5 ist am 11.12.2026 freigegeben, Paket A ist umgesetzt. [DECISIONS](DECISIONS.md) präzisiert den Plan. Den Stand zeigt [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md).

## 0. V0.10.0 Living World (lokales Testpaket, 22.12.2026)

Die Pakete A bis H sind umgesetzt ([Belege](v010/ABNAHME.md)). Offen sind:
- **Pflichtfehler der unabhängigen Prüfung** von H01b bis H08 ([Befunde](v010/ABNAHME.md)): Startwerte ohne betonfreies Eisen- oder Kupferfeld und zwei Nachweislücken in H03. Danach Nachprüfung.
- **Spielerabnahme**: Einstieg in eine neue Welt, Hänge und Fundamente, Furt, Nebel, Scanner, Reichweite der Startlager.
- **Startlage:** Die Startzelle grenzt an die gesperrte Nordregion.
- **Karte 2.048:** braucht ein kompakteres Format für die Aufdeckung.
- **Planetenkarte:** Zoom für 512 und 1.024 fehlt.
- **Erkundungswagen:** früher Antrieb ohne Batteriezellen und 3D-Modell sind nicht entschieden.
- **Messung:** dicht bebaute Welten auf 512 und 1.024 im Browser.

## 0i. V0.9.14 Stabilität (Release 0.9.14, 19.12.2026)

Die Pakete A bis G sind umgesetzt (D-81, angenommen). Erledigt sind die Speichergrenze (4.097. Band), die kW-Anzeige der Überlandleitung, Dauertests für die Netzübertragung im Industrieprofil und für zwei Siedlungen über 20 Minuten sowie die Messung von Tag und Nacht. V0.10 heißt jetzt **Living World** ([Anweisung](ANWEISUNG_V0.10.md)), der Raumfahrtentwurf gehört zu 1.x.
- **Spielerabnahme:** Meldung an der Baugrenze, kW-Anzeige im Maschinenfenster, in der Statistik und im Planetennetz. Menschliche Spieltests sind weiterhin offen.
- **Autonome Versorgung:** Die Siedlungstests starten mit Paketen im Depot. Eine vollständige autonome Versorgung mit eigener Paketproduktion ist nicht belegt.
- **Grenzen:** Übergroße Exporte aus 0.9.13 mit mehr als 4.096 Gebäuden lassen sich nicht laden; die Datei bleibt erhalten. Die Größenobergrenze je Gebäudeart ist vorsichtig gerechnet. Eine Welt voller Lager oder Puffer erreicht sie vor 4.096 Gebäuden. Die Reserve von 1 MiB für Lachen, Leitungen, Netze und Fracht ist geschätzt; ein Test mit Fracht an allen Grenzen fehlt.
- **Messung:** Tag und Nacht nur in der klassischen Referenzfabrik und nur auf einer Grafikkarte (WebGPU) gemessen.

## 0h. V0.9.13 Restarbeiten (Release 0.9.13, 18.12.2026)

Pakete A bis E sind umgesetzt (D-80, angenommen). Erledigt sind die offenen Punkte Warnliste im HUD (0.9.6-F), Test für Fluidanschlüsse in Baugruppen (0.9.6-E), Generator im Schatten und Glas (0.9.7-B), Review-Szene `08_overload` (0.9.7), Stützenkollision, seitlich begehbare Treppe, Waren im Lift, Steigleitung im Browser, Inspektor über den Abwärtslift (0.9.8), Signalstellung und Kollision der Wohnhäuser (0.9.9), Handbohrer in der Hand (0.9.10), „Ursache suchen“ mit Fluiden (0.9.11) und Deckgeländer (0.9.12). Offen:
- **Spielerabnahme:** Warnzeile, Handbohrer, Treppen- und Stützenkollision, Deckgeländer, offener Lift und Signallampen im Spiel beurteilen.
- **Vereinfachungen:** Das Deckgeländer ist nur Darstellung, man kann vom Deck steigen. Signale zeigen den Blockzustand, nicht die Fahrtrichtung. „Ursache suchen“ folgt je Schritt weiter nur einem Zulieferer.
- **Verschoben:** Der Fluss aus dem Designpass braucht ein Flusstal und gehört zu V0.10 Living World (neue Welten). Weiter offen und späteren Versionen zugeordnet bleiben Miner II/III, Bauwagen, Baustellenlager und Lieferdrohnen (V0.14), Signale für LKW-Strecken und Ladeplatz-Anbauten (V0.13), Geschoss 2 und die Trennung von Inventar und Baumaterial.

## 0g. V0.9.12 Industrial Immersion (Release 0.9.12, 18.12.2026)

Pakete A bis E sind umgesetzt (D-79, angenommen). Offen:
- **Spielerabnahme:** Tagesverlauf über einen ganzen Tag (24 Minuten) mit Arbeitslicht in der Nacht, Stau- und Stromausfallanzeige an echten Maschinen, Kiesflächen und Wegränder, Klang von Stau, Stromausfall, Lkw, Zug und Warnruf beurteilen. Die Lautstärken sind nur nach Gehör am Entwicklungsrechner gesetzt.
- **Vereinfachungen:** Fenster leuchten nachts nicht, weil sich alle Gebäude einer Bauart ein Modell teilen; das Arbeitslicht liegt als warmer Schein auf dem Boden. Bearbeitete Flächen gibt es nur im Konzeptstil und nur im Erdgeschoss. Ebenen-Decks haben keine Absturzsicherung. Die Kamera steht auf 1,75 m Augenhöhe.
- **Messungen:** Benchmarks, Review und Bildvergleich laufen fest am Mittag; die Nacht ist nicht gemessen.

## 0f. V0.9.11 Engineering Interface (Release 0.9.11, 18.12.2026)

Pakete A bis F sind umgesetzt (D-78, angenommen). Offen:
- **Spielerabnahme:** Katalogdetails mit Skizze, Maschinenfluss, „Ursache suchen“ an einer echten Engpasskette, Band um die Ecke mit Umschalt, Karte mit Seitenspalten und Lichtsäule beurteilen.
- **Vereinfachungen:** „Ursache suchen“ folgt je Schritt nur einem Zulieferer oder Abnehmer und prüft Fluide nicht. Die L-Strecke biegt genau einmal und nur bei Förderbändern. Die Lichtsäule zeigt nur den aktiven Wegpunkt.
- **Kompatibilität:** Baugruppen mit Obergeschoss speichern Version 2; ältere Builds lehnen sie beim Import ab.

## 0e. V0.9.10 Industrial Rebalance (Release 0.9.10, 17.12.2026)

Pakete A bis F sind umgesetzt (D-75 bis D-77, angenommen). Offen:
- **Spielerabnahme:** Start im Industrieprofil mit Laufwegen messen (Ziel: erster automatischer Abbau nach 10 bis 15 Minuten), Handbohrer, Kleinminer, Handwagen und kW-Anzeige beurteilen.
- **Balance:** Kohlegenerator und Reaktor sind im Industrieprofil verhältnismäßig stärker als der Biomassegenerator (siehe [Balancebericht](BALANCE_REPORT.md)). Werte erst nach einem Spieltest ändern.
- **Ungetestet im Industrieprofil:** Überlandleitungen sowie Lieferziele und Versorgungspakete in einer vollständig gespielten Partie.
- **Vereinfachungen:** Die Fehlmengenanzeige im Baukatalog zählt seit 0.9.11 die Lager in Reichweite mit. Der Lagerbereich von 16 m gilt geschossübergreifend. Inventar und Baumaterial sind noch nicht getrennt, die Traglast bleibt 500. Der Handbohrer zeigt in der Hand noch Hammer und Meißel.
- **Nicht in 0.9.10:** Miner II und III mit Industriewerten, Bauwagen, Baustellenlager und Lieferdrohnen.

## 0d. V0.9.9 Logistics, Exploration & Polish (Release 0.9.9, 17.12.2026)

Pakete A bis E sind umgesetzt (D-74, angenommen). Offen:
- **Spielerabnahme:** Signalstrecke mit mehreren Zügen bauen, Frachtterminal, Kartenlayer und Wegpunkte, Siedlungsstufen beurteilen.
- **Einstieg:** Die Abstimmung des Einstiegs braucht eine Messung mit Menschen (Zeit bis zur ersten Platte, Abbruchstellen) und bleibt bis dahin offen.
- **Vereinfachungen aus D-74:** Ein stehender Zug belegt keinen Abschnitt (Bahnsteig-Abstraktion); Signale zeigen keine Schaltstellung; Wohnhäuser haben keine Kollision; die Karte steht unter der Regionsübersicht, nicht als eigene Vollbildansicht.
- **Nicht in 0.9.9:** Wegpunkte im 3D-Bild, Ladeplatz-Anbauten für bestehende Depots, Signale für LKW-Strecken.

## 0c. V0.9.8 Factory Architecture (Release 0.9.8, 17.12.2026)

Pakete A bis D sind umgesetzt (D-73, angenommen). Offen:
- **Spielerabnahme:** Treppe, Bühnen und Lift selbst begehen und bauen; Höhe von 4 m je Geschoss und die Taste H in der Draufsicht beurteilen.
- **Vereinfachungen aus D-73:** Bühnenstützen ohne Kollision, Treppe auch von der Seite begehbar, Waren im Liftschacht unsichtbar, die Steigleitung ist nicht im Browser geprüft.
- **Nicht in 0.9.8:** Geschoss 2, Baugruppen mit Geschossen (ihr `level` bleibt 0), Inspektor-Nachbarn über einen Abwärtslift hinweg.

## 0b. V0.9.7 Frontier Visual Overhaul (Release 0.9.7, 16.12.2026)

Pakete A bis F1 sind umgesetzt (D-72). Offen:
- **Gruppenmigration (umgesetzt, D-72):** G1 Schwerindustrie bis G6 Siedlung, erschienen mit dem Release 0.9.8. Forschungslabor und Regler nutzen weiter sechs Materialien.
- **Review-Szene `08_overload` schwankt:** In zwei von vier Läufen am 16.12. traf das Fadenkreuz den Generator nicht; die Wiederholung bestand jeweils. Vermutlich dreht sich die Ansicht nach dem Pointer-Lock noch.
- **Spielerabnahme:** Maschinengeräusche anhören (Pegel, Richtung, Übergänge), Teiche und Ölquellen aus der Nähe ansehen, Helligkeit der Konzeptmaschinen beurteilen.
- **Aus Paket B:** Generator wirkt im Schatten dunkel, Glas kaum sichtbar.

## 0a. V0.9.6 Construction & Interface (Release 0.9.6, 15.12.2026)

- **A Ausgangsbasis (umgesetzt, D-71):** Screenshot-Satz mit festen Szenen je Regelmodus und Modellstil (`npm run test:baseline`), Modellstil in den Benchmark-Ergebnissen, Bewuchsabstand 1,5 m plus Radius. Logistik-Rückgang vom 12.12. per Bisektion geprüft: im Rahmen der Messstreuung von rund ±15 %, kein Rückschritt im Code nachweisbar.
- **B Baukatalog und Schnellwahl (umgesetzt):** Kategorien und Suchbegriffe als Katalogdaten, Suche nach deutschem Namen, Favoriten und zehn belegbare Slots in den Einstellungen, ein Icon je Eintrag. Abnahme: alle Einträge erreichbar, Tasten 1–0 behalten die Standardbelegung, kein Abschneiden bei 720p und 1080p.
- **C Bauvorschau und Linienbau (umgesetzt, Reichweite nur an der Startzelle):** Ungültig mit Form und Text kennzeichnen, Ausrichtungspfeile, Bänder, Rohre und Gleise gerade ziehen, Kosten, Platz und Freischaltung für die ganze Linie atomar prüfen. Abnahme: eine fehlgeschlagene Linie kostet nichts, Drehung und Kurvenports stimmen.
- **D Kopieren, Sammelabriss, Rückgängig (umgesetzt):** Kopiert werden nur Rezept und Einstellungen. Sammelabriss mit Vorschau. Rückgängig nur, solange keine Waren, Energie oder Aufträge betroffen sind.
- **E Baugruppen (umgesetzt; offen: Übungsband beim Platzieren, Test für Fluidanschlüsse):** lokales, versioniertes JSON mit relativen Koordinaten, reserviertes Ebenenfeld, Größenbegrenzung, Importprüfung, keine stille Außenverbindung. Abnahme: Speichern, Laden und Export funktionieren, ungültiger Import wird abgelehnt.
- **F Inspektor (umgesetzt, 36 → 14 Bauaktionen; offen: Warnliste im HUD):** Ist- und Soll-Rate je Maschine, Statusgrund, Sprung zur vorgeschalteten Maschine, gruppierte Warnungen. Abnahme Release: dieselbe Eisenlinie vorher und nachher gemessen, mindestens 30 % weniger Bauinteraktionen.

## 1. Externe Abnahmen von V0.3

Alle erledigt oder entfallen. V0.4 ist am 11.12.2026 freigegeben.
- **Menschlicher Spieltest:** am 11.12.2026 vom Auftraggeber als erfolgreich gemeldet. Spielzeiten je Phase wurden nicht erfasst (siehe [BALANCE_REPORT](BALANCE_REPORT.md)).
- **Messung auf der RTX 5060:** erledigt am 11.12.2026, siehe [PERFORMANCE](PERFORMANCE.md).
- **Auslieferung über HTTPS:** seit D-35 keine Abnahmebedingung mehr; nur noch nötig, falls das Browser-Release öffentlich ausgeliefert wird.

## 2. 0.3.x bei Bedarf

Der Spieltest ergab keinen Änderungsbedarf. Die Punkte kommen, sobald Spielzeiten oder Beobachtungen vorliegen.

1. **Balance:** Phase B und C hängen am Stahl, mit einem Stahlwerk sind es zusammen mindestens etwa 45 Minuten Maschinenzeit. Mengen von Phase C, Stabilitätstest und Forschungskosten anhand der gemessenen Zeiten anpassen (D-34).
2. **Leitfaden:** Wortlaut und Reihenfolge der Schritte nach den Beobachtungen im Spieltest (D-33). Klären, ob er das zweite Stahlwerk vorschlagen soll.
3. **Grafik, offene Punkte aus [VISUAL_REVIEW](VISUAL_REVIEW.md):**
   - Das rote Geistbild ist auf manchen Untergründen schwach.
   - Überlast sieht man am Modell nur an der Leuchte.
   - Ruhende Signalsäulen wirken fast weiß.
   - Der Lagerausgang hat keinen Pfeil am Modell.
   - Der Messhinweis verdeckt in Ansicht 09 die Fabrik.
4. **Leistung:** Die Draw Calls haben sich mit Paket F verdreifacht. Vor V0.4 auf der Zielhardware messen und Leuchten, Säulen und Warenformen bündeln, falls die 60 FPS dort nicht erreicht werden.

## 3. Desktop-App (D-35)

- **Programmsymbol:** eigenes `.ico` statt des Electron-Symbols.
- **Codesignatur:** ohne Signatur warnt Windows, auf fremden Firmenrechnern kann die IT die App sperren.
- **Updates und Installer:** bisher wird der ganze Ordner ersetzt; die Spielstände im Profil bleiben dabei erhalten.
- **Electron-Version:** 45.7.0 ist fest eingetragen; Sicherheitsupdates von Electron regelmäßig übernehmen.

## 4. P1 aus V0.3

Diese Punkte kommen nur, wenn der Spieltest einen echten Mehrwert zeigt:
- Fundamente (D-09).
- Weitere Rohstoffe, Rezepte und Forschungsknoten über den P0-Umfang hinaus.

## 5. V0.4 „Chemical Industry“

[Spezifikation](../IRON_FRONTIER_MASTER_HANDOVER/versions/V0.4_CHEMICAL_INDUSTRY.md). Stand nach Paket D:
- **Welt:** erledigt in Paket B. Die Ostregion mit Öl, Wasser, Schwefel und Salz liegt hinter einem Pass; alte Zellen und Gebäude bleiben unverändert (D-39).
- **Footprints:** erledigt in Paket A. Die Spezifikation meint Meter; die drei Chemieanlagen werden 3 × 3 Zellen groß, Pumpen und Tank eine Zelle (D-36).
- **Fluidnetz:** Bau und Bedienung sind geprüft. Paket D ergänzt Rohrdetails, sichtbare Tankfüllstände und Ventilhebel für Ego- und Draufsicht.
- **Chemieanlagen, Statistik und Planer:** Paket C hat alle drei Anlagen und die sechs Rezepte freigeschaltet. Die Produktion ist über zehn simulierte Minuten einschließlich Stoffbilanz geprüft.
- **Spielerabnahme:** Chemieauftrag mit bestehendem Spielstand durchspielen. Fertigung und Lagerführung sowie die benötigte Zeit bis zur Schlusslieferung erfassen.

## 6. V0.5 „Electronics & Automation“

[Spezifikation](../IRON_FRONTIER_MASTER_HANDOVER/versions/V0.5_ELECTRONICS.md). Als 0.5.0 umgesetzt:
- **Daten:** erledigt in Paket A. Waren, Rezepte, Gebäude, Anschlüsse, Forschung und Assetverträge stehen gesperrt im Katalog (D-44).
- **Vorkommen:** erledigt in Paket A. Quarz und Seltenerderz liegen am Nord- und Südrand der Ostregion (`terrainVersion` 4).
- **Paket B:** erledigt. Die Elektronikkette ist bis zum Computer baubar, mit Modellen, und ab dem V0.4-Spielstand in der Simulation geprüft (D-45).
- **Paket C:** erledigt. Messstelle und Regler schalten Maschinen, Splitter-Routen und Eingänge von Zusammenführern mit Hysterese, Priorität und Handbetrieb (D-46).
- **Paket D:** erledigt. Elektronikauftrag nach dem Chemieauftrag, Planer mit alternativen Rezepten, Auslastung und Energiebedarf, Fixture und Messung der Elektronikfabrik (D-47).
- **Spielerabnahme:** Elektronikauftrag mit bestehendem Spielstand durchspielen. Bauzeit, Engpässe und die Verständlichkeit von Messstelle und Regler erfassen.

## 7. V0.6 „Regional Logistics“

[Spezifikation](../IRON_FRONTIER_MASTER_HANDOVER/versions/V0.6_LOGISTICS.md). Stand:
- **Paket A:** erledigt. Regionen, Frachtdepot, Frachtaufträge mit Reservierung, Abbruch und Rückgabe, V0.6-Daten und Save-Schema 9 (D-48).
- **Paket B:** erledigt. Fahrweg, Strecken mit Laderegel und Sperre, LKW mit Batterieverbrauch, Logistikkarte (D-49).
- **Paket C:** erledigt. Gleis, Bahnübergang, Güterbahnhof mit zwei Ladeplätzen, Züge mit 1–4 Waggons, Blockreservierung mit Vorrang und Fahrplan-Takt (D-50).
- **Paket D:** erledigt als Release 0.6.0. Sollbedarf, Priorität und Lieferquote je Strecke, Live-Inspektor, Abnahmetest mit zwei Regionen, Stressfixture und Messszenario `logistics` (D-51).
- **Offen aus D:** mehrere Ladeplätze oder größere Stufen für Frachtdepots; Regionalauftrag als Spielziel (P1); Lieferquote je Region; Strecken als Linie entlang des Wegs statt Luftlinie; Fahrzeuge als Instanzen zeichnen, weil 59 geklonte Fahrzeuge rund 1.700 Draw Calls kosten.
- **Offen aus C:** Signale und Blockabschnitte, damit mehrere Züge einen Weg teilen; beladene und leere Waggons im 3D-Modell unterscheiden; Züge auf der Karte als Kette zeigen.
- **Offen aus A und B:** Depotbestand für Forschung und Lieferaufträge nutzen; Messstellen an Depots; LKW nur mit Ladung als Container zeigen; Randsteine des Fahrwegs dämpfen; Test-Hook für die Spielerposition.

## 8. V0.7 „Advanced Energy & Materials“

[Spezifikation](../IRON_FRONTIER_MASTER_HANDOVER/versions/V0.7_ADVANCED_ENERGY.md). Stand:
- **Paket A:** erledigt. Energieeinheiten, Netzdispatcher mit Lastklassen 1–9, Speicherbank mit Hysterese, Netzanzeige, V0.7-Daten und Save-Schema 13 (D-52).
- **Paket B1:** erledigt. Felder für Bauxit, Lithium- und Uranerz (Terrainversion 5), Forschung Fortgeschrittene Legierungen und Netzspeicher, Aluminium-, Legierungs- und Batteriekette mit Kettentest (D-53).
- **Paket B2:** erledigt. Modelle für Aluminiumwerk, Legierungswerk, Batteriefertiger und Speicherbank, Ladeanzeige mit vier Feldern, eigene Bild-Review-Szene.
- **Paket C:** Brennstoffanlage, Reaktor, Kühlstation und Abklinglager mit Modellen, Abschaltung und Wiederanlauf umgesetzt (D-54).
- **Paket D:** Energieauftrag, Netzdiagnose, 20-Minuten-Simulation und Release 0.7.0 umgesetzt (D-55).
- **Spielerabnahme:** Energieauftrag, Stromnetzdiagnose und Wiederanlauf mit einer bestehenden Fabrik prüfen.
- **Offen aus B1 und B2:** Scanner-Freigabe als testbare Funktion; Schilder der neuen Felder im Spiel prüfen; Test für verdeckte Bauteile; Statustext der Speicherbank nach Lade- oder Entladefluss statt „Passiv“.
- **Offen aus A:** Hysterese-Eintrag bei Netzteilung erhalten; Netzpriorität für funkversorgte Gebäude; Klassenlogik von Simulation und Anzeige an einer Stelle; Dispatcher ohne neue Listen je Tick.

## 9. 0.7.2 „Netz-Vereinheitlichung“

Vom Auftraggeber am 12.12.2026 beauftragt, vor V0.8. Stand:
- **0.7.1:** erledigt. Zweiter Funkgenerator versorgt mit, Gebäude vom Netz nehmen (D-56).
- **Paket N1:** erledigt. Ortsnetze für die Funkversorgung im gemeinsamen Dispatcher, Lastabwurf nach Priorität und Baureihenfolge (D-57).
- **Paket N2:** erledigt. Strommasten mit Versorgungsfläche; Leitungen nur noch zwischen Masten und zu Gebäuden außerhalb der Fläche nötig.
- **Release 0.7.2:** erledigt am 12.12.2026.
- **Später, wenn es Spieltiefe bringt:** Spannungsebenen mit Leitungskapazität und Umspannwerk für die Ostregion (passt zu V0.8/V0.9); Einsatzreihenfolge der Kraftwerke (Reaktor Grundlast, Kohle bei Bedarf, Speicher für Spitzen); Anfahrzeiten. Bewusst nicht: Leitungsverluste, Frequenz, Blindleistung.

## 10. V0.8 „Settlements & Civilization“

- **Pakete A bis D** bilden Release 0.8.0 mit Siedlung, Versorgungsketten, Stadtplanung und Siedlungsauftrag.
- **Spielerabnahme** prüft die erste Gründung, Verständlichkeit der Lieferkonfiguration, Notversorgung und Wiederanlauf im eigenen Spielstand.
- **P1, später:** Medizinbedarf und Servicemodule, bevölkerungsabhängiger Strombedarf.

## 11. V0.9 „Planetary Infrastructure“

Die Entscheidungen D-61 bis D-68 sind angenommen.
- **Paket A:** erledigt. Regionsregister, Adressen, Schnellreise, Statistik je Region, Save-Schema 19.
- **Paket B1:** erledigt. Nordregion mit Wasser, Kohle, Eisen und Kalkstein, Freischaltung durch Regionale Kartierung.
- **Paket B2:** erledigt. Planetenkarte mit Überblick je Region oben im Menü, Regionsgrenzen, Vorkommen und gesperrte Regionen auf der Karte. Die Übersicht rechnet alle 500 ms drei Regionen über das Statistikbuch, solange die Karte offen ist.
- **Paket C1** ist umgesetzt. Zwei Siedlungen mit unabhängiger Versorgung und eindeutiger Zuordnung der Lieferstrecken.
- **Paket C2** ist auf main. Regionalterminal, Infrastrukturmodul, Produktionsplaner, Engpassanalyse und 20-Minuten-Lauf mit zwei echten LKW-Fahrwegen. Der Edge-Export nach drei Reisen entspricht dem Lauf ohne Grafik.
- **Paket C3** ist erledigt. Netzmodule, schaltbare Überlandleitungen mit 20 MW, Lastverteilung und Spielstand v22-220.
- **Paket C4** ist erledigt. Kamerabasierte Darstellung, Planetare Koordination, Versorgungspakete und Vergleich des Exports nach Reisen mit dem Lauf ohne Grafik.
- **Paket D** ist erledigt. Planetarer Auftrag mit Schema 23, Messung mit zehn Regionen und Releaseprüfung für 0.9.0. Prüfergebnisse stehen in [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md#v09-arbeitspakete).
- **Spieltest** mit einer bestehenden Fabrik. Prüfen, ob die Nachschubprognose, der Verlust des Versorgungsfortschritts bei Engpässen und das Zeitfenster der Verbindungen verständlich sind.
