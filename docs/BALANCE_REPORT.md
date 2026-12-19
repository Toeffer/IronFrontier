# Balancebericht

## V0.9.14 · Netzübertragung und zwei Siedlungen im Industrieprofil (D-81)

Keine Wertänderung. Die Dauertests messen den Ist-Zustand im Industrieprofil 25/24.

| Messung | Ergebnis |
|---|---|
| Überlandleitung, Kohlegenerator West an Batteriefertiger Ost | 300 kW, im Osten als Bezug, im Westen als Abgabe angezeigt |
| Vier Batteriefertiger im Osten (1.200 kW Bedarf) | 900 kW, nur die ersten drei werden versorgt, Grenze 1.000 kW |
| Legierungswerk (800 kW) am Generator | Lokale Last zuerst, die Leitung bleibt leer |
| Brennstoff | Je Tick gleich viel wie bei derselben Last am eigenen Mast; reines Anzeigen verbraucht nichts |
| Richtungswechsel | Generator Ost an Legierungswerk West: −800 kW |
| Zwei Siedlungen mit Versorgungspaketen, 12.000 Ticks | Alle Quoten jede Minute 100 %, 30 kW Übertragung, Einwohner je 50 nach Tick 6.000, 55 nach Tick 6.690, 70 ab Tick 8.400 |
| Netzausfall der Leitung über zwei Minuten | Nur die Nordsiedlung verliert Strom, zwei Minuten nach dem Wiedereinschalten ist sie wieder voll versorgt |

Die Siedlungsläufe starten mit Paketen im Depot und belegen keine autonome Paketproduktion. Die Werte von Kohlegenerator und Reaktor im Industrieprofil (V0.9.10 D) bleiben offen bis zum Spieltest.

## V0.9.10 F · Gesamtabnahme

**Erreichbarkeit:** Jedes Produkt im Rezeptbuch des Industrieprofils ist planbar. Der Planer liefert für alle einen endlichen Leistungsbedarf und mindestens einen Generator (`tests/integration/industrial-reach.test.ts`).

**Späte Ketten bei 10 Stück pro Minute:**

| Produkt | Bisherige Foundations | Industrie | Anteil |
|---|---:|---:|---:|
| Elektromotor | 204 MW | 2.880 kW | 1,4 % |
| Hochleistungslegierung | 243 MW | 6.700 kW | 2,8 % |
| Batterie | 380 MW | 7.300 kW | 1,9 % |
| Versorgungspaket | 418 MW | 6.720 kW | 1,6 % |
| Kernbrennstoff | 1.443 MW | 36.700 kW | 2,5 % |

**Erzeuger im Verhältnis:**
- Der Biomassegenerator liefert 1,7 % seines bisherigen Werts.
- Der Kohlegenerator liefert 2,5 %, der Reaktor 10 %.
- Kohle und Reaktor sind damit im Industrieprofil verhältnismäßig stärker als bisher.
- Für die Kernbrennstoffkette reichen rechnerisch zwei Reaktoren statt acht.
- Ob das die späten Stufen zu leicht macht, zeigt erst ein Spieltest. Bis dahin bleiben die Werte stehen.

**Abgedeckt:**
- Beide Regelmodi laufen im Spieldurchlauf mit regulären Eingaben. Klassik läuft bis zum Lieferziel. „Neues Spiel“ läuft im Industrieprofil von der leeren Welt bis zur ersten automatisch gefertigten Eisenplatte an der verkabelten Linie.
- Alte Spielstände laden über die unveränderten Fixtures von Schema 1 bis 25.
- Klassik-Spielstände mit Schema 23 verlangen weiter Inhaltsversion 22.
- Lager, Energie und Transport prüfen die Tests aus C bis E.

**Nicht abgedeckt:**
- Überlandleitungen im Industrieprofil.
- Lieferziele und Versorgungspakete mit kW-Werten in einer vollständig gespielten Partie.
- Zeitmessung mit Menschen.

## V0.9.10 D · Energie (D-76)

Das Industrieprofil rechnet in kW. Die Tests stehen in `tests/integration/industrial-energy.test.ts`.

| Prüfgröße | Bisherige Foundations | Industrie |
|---|---:|---:|
| Biomassegenerator | 15 MW | 250 kW |
| Erste Eisenlinie (Miner, Schmelzer, Konstruktor) | 13 MW (87 %) | 170 kW (68 %) |
| Ein Biomassegebinde an der ersten Linie | 92 s | 220 s |
| Volle Brennkammer (30 Gebinde) bei Volllast | 40 min | 75 min |
| Kohlegebinde bei Volllast des Kohlegenerators | 10 s | 262 s |
| Speicherbank | 100 MWh · 40 MW | 1 MWh · 500 kW |

Ein Biomassegenerator trägt die erste Linie mit 80 kW Reserve. Ein zweiter Schmelzer überlastet ihn: Der neueste Verbraucher wird abgeworfen, über die Netzpriorität lässt sich die Reihenfolge ändern. Ohne Brennstoff bricht das Netz nach 220 s ab und läuft nach dem Nachfüllen im nächsten Tick wieder an. Kohle trägt im Industrieprofil pro Gebinde deutlich länger als bisher, weil das Gebinde jetzt 25 kg Kohle mit realistischem Heizwert darstellt. Ob das die Kohle zu billig macht, zeigt erst die Gesamtabnahme in Paket F.

## V0.9.10 C · Spielbeginn (D-75)

Ein Testskript spielt den Start im Industrieprofil ohne Laufwege und ohne parallele Handgriffe (`tests/integration/industrial-start.test.ts`). Gemessen wird reine Handlungs- und Wartezeit ab Spielbeginn. Die Planziele enthalten zusätzlich Laufwege und Orientierung.

| Meilenstein | Planziel | Direkte Elektrifizierung | Mit Kleinminer |
|---|---:|---:|---:|
| Erstes Erz | < 1 min | 5 s | 5 s |
| Klappwerkbank | 3 min | 13 s | 13 s |
| Erster Barren | 5 min | 54 s | 66 s |
| Erster automatischer Abbau | 10–15 min | 5:27 min (Miner I) | 2:23 min (Kleinminer) |
| Miner I fördert | – | 5:27 min | 4:40 min |

Ohne Kleinminer schlägt der Spieler 20 Eisenerz von Hand, mit Kleinminer fünf. Der Kleinminer liefert die übrigen 20 Erz, während der Spieler Kupfer abbaut. Das kostet vier zusätzliche Kalksteine und vier Biomasse. Der Kleinminer fördert damit drei Minuten vor dem Miner I und verkürzt den Weg zum Miner I um 47 s. Ob die Zeitziele mit Laufwegen erreicht werden, zeigt erst die menschliche Messung.

## V0.9.10 B · Entwicklungsstand

Die [Industriebilanz](MATERIALBILANZ_INDUSTRIE.md) rechnet mit Nettomassen in Gramm. [Ältere Partien](MATERIALBILANZ.md) verwenden weiter die bisherigen Gebinde. Alle Angaben sind Modellwerte. Bei 45 Rezepten ohne Fluide überschreitet die feste Ausgabemasse in keinem Fall die feste Eingabemasse. Die übrigen zehn Fälle sind offen. Die Farm abstrahiert beispielsweise Wachstum und weitere natürliche Zuflüsse. Die Brennstoffenergie pro Biomassegebinde bleibt bis zur Energieabstimmung in Paket D unverändert.

| Prüfgröße | Bisherige Foundations | Industrie |
|---|---:|---:|
| Erz für Metallwerkbank, 34 Platten und 20 Stangen | 90 | 40 |
| Erzbedarf für 150 Eisenplatten/min | 300/min | 150/min |
| Stangen/min je Konstruktor mit freiem Ausgang | 30 | 150 |
| Stahlbarren je Träger | 2 | 4 |
| Stahlträger je LKW | 47 | 69 |
| Stahlträger je Waggon | 184 | 271 |

Der Vergleich der Startlinie umfasst zwei Barren für die Werkbank. Kupfer, Brennstoff, Kabel und Laufwege kommen hinzu. Die Produktionsraten sind theoretische Maschinenwerte. Der Abtransport kann die Leistung begrenzen. Lager und Maschinenpuffer zählen weiterhin Spielgebinde. Bei Fahrzeugen begrenzen zusätzlich Bruttomasse und Volumen die Beladung, auch für reservierte Ware.

Ein Träger hat 100 kg netto und wiegt auf dem Gestell 103 kg. Beim Versorgungspaket bleiben die 102,5 kg Inhalt erhalten. Die Einzelgebinde wiegen zusammen 108 kg, der Ladungsträger erhöht das Transportgewicht auf 110 kg. Verpackungen werden außerhalb der Produktion bereitgestellt und beim Entpacken abgegeben.

## V0.9 D · Planetarer Auftrag

Der Abnahmelauf übernimmt den erreichten Ostauftrag aus dem bis Tick 18.600 weitergespielten Stand v18-180 in den vorbereiteten Aufbau mit drei Regionen. Die beiden Siedlungen werden anschließend von Tick 18.601 bis 30.600 aus den endlichen Vorräten des C4-Aufbaus versorgt. Der Austausch umfasst das Werk und beide Siedlungsregionen. Die letzte Entladung auf beiden Strecken erfolgt in Minute 37. Die Verbindung Ost–Nord liefert auch noch in Minute 51 Strom. Alle Nachweise liegen im selben Zeitfenster von Minute 32 bis 51. Der Spielstand v23-240 bei Tick 30.500 liegt zehn Spielsekunden vor dem Abschluss. Er enthält keine laufende autonome Produktion neuer Pakete.

## V0.9 C4 · Versorgungspakete

Bei 100 Einwohnern decken zwei Pakete pro Minute den Bedarf an Nahrung und Konsumgütern. Eine Montageanlage schafft bei voller Auslastung vier Pakete pro Minute. Zwei Siedlungen mit je 100 Einwohnern benötigen dafür insgesamt 20 Nahrung und acht Konsumgüter je Minute. Wasser und Strom bleiben separat.

Im Test für v22-230 starten die Hubs mit je fünf Nahrung, zwei Konsumgütern und 200 L Trinkwasser. Bei Wachstum von 20 auf 70 Einwohner ergeben sich in 20 Minuten 925 Personenminuten. Pro Hub werden 92 Nahrung, 37 Konsumgüter und 185 L Trinkwasser abgebucht. Die Prognose ergibt zu Beginn je 18 benötigte Pakete. Die zwei Regionalterminals bestellen mit einem Zielbestand von je vier Paketen und befördern alle 20 vorbereiteten Pakete je Strecke. Am Ende liegen je 13 Nahrung, fünf Konsumgüter und 15 L Wasser im Hub. Der Strom kommt aus der Ostregion. Dieser Aufbau prüft endliche Lagerbestände und reale Transporte. Die Paketfertigung mit zwei Zuläufen und laufendem Auftrag beim Laden hat einen eigenen Test.

## V0.9 C3 · Stromverbund

Die Montageanlage fertigt zwei Netzmodule pro Minute. Zwei Module reichen für eine Leitung. Die 275 m zwischen Mast 1 und Mast 45 im Teststand kosten zusätzlich sieben Kabel. Die Leistung ist zunächst auf 20 MW begrenzt, die Hälfte eines Kohlegenerators. Das reicht für einen Batteriefertiger. Für ein Legierungswerk mit 30 MW braucht es eine zweite Leitung, lokale Erzeugung oder einen ausreichend geladenen Speicher. Der Integrationstest prüft bei 30 MW lokaler Last am 40-MW-Erzeuger, dass nur 10 MW exportiert werden und die Speicherbank des Empfängers 20 MW übernimmt.

Im Teststand v22-220 deckt die Ostregion neben ihren 2 MW Eigenbedarf die 2 MW der Nordsiedlung. Der Verbund übernimmt ab Tick 691 die Versorgung des Nordens. Bis Tick 12.000 erreichen beide Siedlungen 20 aufeinanderfolgende vollständige Minuten einschließlich der ersten Minute vor dem Umbau.

## V0.9 C2 · Nachschub

Eine Montageanlage verarbeitet je 300 Ticks zwei Baukits, einen Controller und vier Kabel zu einem Infrastrukturmodul. Das ergibt bei durchgehendem Betrieb zwei Module je Spielminute. Ein Modul steuert genau eine Fernstrecke. Die Kapazitäten bleiben bei 1200 Stück je Straßendepot und 2400 je Bahnhof. Ein niedriger Zielbestand kann bei langer Umlaufzeit zu Lücken führen. Der Planer zeigt die einfache Fahrzeit. Be- und Entladung, Rückfahrt und die nächste Prüfung zur vollen Minute kommen hinzu.

Im Teststand v21-210 starten beide Siedlungen mit 20 Einwohnern, sechs Nahrung, 200 L Trinkwasser und 40 Konsumgütern. Je ein Kohlelager versorgt einen Generator. Beide Quelldepots im Werk starten mit je 200 Nahrung und 30 Batteriezellen. Der Ost-Hub bestellt nach Bedarf. Im Norden hält das Terminal zwölf Stück im Zieldepot vor, dessen Band den Hub beliefert. Nach 12.000 Ticks ohne Nachfüllen von außen leben in jeder Siedlung 70 Einwohner. In jeder der 20 Minuten wurden alle vier Bedarfe vollständig gedeckt. Der Test belegt den Transport und die Versorgung mit endlichen Startvorräten. Für eine dauerhaft autarke Fabrik fehlen in diesem Teststand die Erzeuger.

## V0.8 Siedlungen

Eine Farm und eine Nahrungsmittelfabrik liefern rechnerisch 10 Nahrung pro Minute. Eine Wasseraufbereitung liefert 20 L Trinkwasser pro Minute. Eine Konsumgüterfabrik liefert 4 Stück pro Minute. Jede dieser Linien deckt den Bedarf von 100 Einwohnern. Hub und Wohnmodule belasten das Stromnetz mit je 1 MW. Die Verbrauchsbuchung führt Reste über Minutengrenzen fort. Mit zwei Wohnmodulen stehen 120 Plätze bereit.

Der Abnahmetest baut die Versorgung in der Ostregion ab 20 Einwohnern auf. Pumpen, Leitung, Förderbänder, Einlagerung und Verbrauch laufen regulär. Die Anfangsvorräte in den Zubringerlagern sind Testbedingungen. Die automatische Versorgung erreicht neun gewertete Minuten bis zum Referenzspielstand und schließt die zehnte Minute nach dem Laden ab. Mit 120 Einwohnern benötigt der laufende Betrieb zusätzliche Produktionskapazität, sobald der während des Wachstums angesammelte Vorrat sinkt. Der Test unterbricht Strom und die drei Produktionszweige einzeln und prüft den Wiederanlauf. Die menschliche Abnahme kann zeigen, wie gut der Hub diese Kapazitätsgrenze vermittelt.

## V0.7 Energie und Materialien

Der Integrationstest betreibt den Reaktor 12.000 Takte über 20 simulierte Minuten. Er verbraucht in diesem Fenster vier Brennelemente und 1.200 Liter Kühlwasser. Nach einer Rohrtrennung schaltet er ab und lässt sich nach dem Neuladen und der Wiederherstellung der Kühlung manuell starten. Der Lieferauftrag verlangt 50 Legierungsmodule und 20 Batterien. Ein Legierungswerk benötigt dafür bei 5 Stück pro Minute rechnerisch 10 Minuten, ein Batteriefertiger bei 2,5 Stück pro Minute 8 Minuten. Die Werte setzen eine durchgehend versorgte Anlage voraus.

## V0.6 Paket A · Startwerte der Logistik

Noch ungemessen, aus der Spezifikation abgeleitet (D-48):
- Ladeplatz 120 Stück pro Minute, also 1 Stück alle 5 Ticks. Eine LKW-Ladung mit 100 Stück braucht damit 50 s zum Beladen und 50 s zum Entladen.
- Frachtdepot 1.200 Stück: das sind zwölf LKW-Ladungen oder drei Waggons mit je 400 Stück.
- Forschung Depots: 30 Stahlträger, 20 Rahmen, 5 Computer, 90 s. Das Depot selbst kostet 20 Stahlträger, 20 Stahlplatten, 8 Rahmen und 20 Beton.
- Fahrwerk aus 4 Stahlträgern, 4 Kugellagern und einem Elektromotor in 24 s; Lokomotive aus 2 Fahrwerken, 4 Elektromotoren und einem Controller in 60 s.

Fahrzeiten, Verbrauch und Kapazitäten werden in Paket B an der Strecke Werk–Ostregion gemessen.

## V0.6 Paket D · regionale Versorgung im Abnahmetest

Im Abnahmetest fördern zwei Miner am Seltenerdfeld der Ostregion 60 Erz pro Minute ins Ostdepot (D-51):
- LKW-Strecke Ost → Werk mit Soll 60 Stück/min: 1 LKW erreicht 49 %, 2 LKW 98 %, 3 LKW 100 %. Der Test fährt mit 3 LKW.
- Zugstrecke Werk → Ost mit Soll 50 Stahlträger/min und 2 Waggons: Ein Umlauf mit 800 Stück deckt die 750 Stück eines 15-Minuten-Fensters. Im Messfenster kamen 1.552 an, also 207 %.
- Ein Frachtdepot schafft an seinem einzigen Ladeplatz 120 Stück pro Minute für Beladen und Entladen zusammen. Je Depotpaar fahren so nur 4–5 LKW gleichzeitig. Mehr Durchsatz bringen weitere Depotpaare. Die Stressfixture hat 14 Strecken, 53 LKW und 6 Züge, davon 21 in Fahrt.

## V0.6 Paket C · gemessene Bahnstrecke

Im Kalibriertest stehen die Bahnhöfe bei Zelle 7/13 und 71/13, das Gleis führt in 94 Gleisschritten über den Pass (D-50):
- Fahrzeit 282 Ticks je Richtung, also 28,2 s.
- Ein voller Umlauf mit 2 Waggons und 800 Stück dauert 4.561 Ticks, gut 7,6 min: je 200 s Beladen und Entladen an zwei Ladeplätzen, dazu zweimal 28,2 s Fahrt.
- Ein Zug mit 2 Waggons bewegt so etwa 105 Stück pro Minute, gut das Zweieinhalbfache eines LKW, und verbraucht 2 Batteriezellen je Umlauf.
- Laden und Entladen bestimmen den Takt. Mehr Waggons verlängern den Umlauf fast im selben Maß; mehr Züge auf einem Weg helfen nicht, weil der Block nur einen Zug fahren lässt.

## V0.6 Paket B · gemessene LKW-Strecke

Im Kalibriertest stehen die Depots am Pass, der Fahrweg führt in 47 Wegschritten durch den Pass (D-49):
- Fahrzeit 235 Ticks je Richtung, also 23,5 s bei 8 m/s.
- Ein voller Umlauf mit 100 Stück dauert 1.464 Ticks, also gut 2,4 min: 50 s Beladen, 23,5 s Hinfahrt, 50 s Entladen, 23,5 s Leerfahrt, dazu das Warten auf den Ladeplatztakt.
- Ein LKW bewegt so etwa 41 Stück pro Minute und verbraucht eine Batteriezelle je Umlauf. Ein Chemiewerk mit Batteriezellen-Rezept (2 Zellen je 20 s) liefert 6 Zellen pro Minute, genug für 360 LKW-Umläufe pro Stunde.
- Beladen und Entladen bestimmen den Takt. Ab drei LKW je Strecke ist der Ladeplatz mit 120 Stück pro Minute ausgelastet, weitere LKW warten.

## V0.5 Paket D · Elektronikauftrag im Abnahmetest

Der Abnahmetest startet an der V0.4-Fixture und stellt Waren früherer Stufen sowie Halbleiter aus Lagern bereit (D-47). Gezählt in Simulationsticks ab dem Laden, 600 Ticks sind eine Minute:
- Forschung von Siliziumverarbeitung bis Programmierbare Steuerung: 3.900 Ticks, also 6,5 min.
- Erster Computer nach 5.100 Ticks, 30 Computer nach 9.309, 10 Controller nach 11.709.
- 100 Leiterplatten liegen nach 19.048 Ticks bereit; damit ist der Auftrag nach etwa 32 min abgeschlossen.

Den Takt bestimmen die Leiterplatten. Der Regler hält das Lager des Prozessor-Assemblers zwischen 10 und 25 Stück und schaltet die Linie dabei dreimal ab und wieder an. Die übrigen Leiterplatten liefert die ungeregelte zweite Linie. Der Planer zeigt für 4 Computer pro Minute die ganze Kette ab Erz mit 209 MW, also 6 Generatoren. Die Dauer für Spieler misst der Spieltest.

## V0.5 Paket B · gemessene Elektronikkette

Die Startwerte aus D-44 sind im Spiel und in D-45 bestätigt.

**Einzelne Anlagen:** Voll versorgt liefert jede Anlage in vier simulierten Minuten genau ihre Rate:
- Siliziumofen 15 Silizium/min, Waferstation 20 Wafer/min, Halbleiterfertiger 15 Halbleiter/min;
- Leiterplattenlinie 10 Leiterplatten/min;
- Elektronikassembler 5 Prozessoren/min oder 4 Computer/min.

**Kette ab dem V0.4-Spielstand:**
- Der Integrationstest beginnt mit der Release-Fixture von V0.4. Er erforscht die vier Knoten mit Wafern, Halbleitern und Leiterplatten aus der eigenen Produktion.
- Am Nordrand der Ostregion laufen:
  - je ein Miner für Quarz und Seltenerderz;
  - Siliziumofen, Waferstation und Halbleiterfertiger;
  - ein Chemiewerk für Säure;
  - eine Leiterplattenlinie und ein Elektronikassembler für Prozessoren.
- Zehn Minuten nach dem Anlauf ergeben 100 Silizium, 200 Wafer, 150 Halbleiter, 75 Leiterplatten und 37 bis 38 Prozessoren.

**Engpässe:**
- Die Waferstation nimmt nur 10 Silizium/min ab. Der Ofen könnte 15 liefern.
- Der eine Halbleiterfertiger teilt seine 15 Halbleiter/min zwischen Leiterplattenlinie und Assembler auf. Diese bräuchten zusammen 20.
- Das Chemiewerk liefert mehr Säure, als der Fertiger verbraucht, und staut sich zurück.

**Release-Ziel:** Für 100 Leiterplatten, 30 Computer und 10 Controller braucht es parallele Halbleiterfertiger und Leiterplattenlinien. Bau- und Laufzeiten erfasst der menschliche Spieltest.

## V0.4 Paket C · gemessener Simulationslauf

Die Startwerte aus D-37 sind im Spiel. Der Integrationstest lädt einen V0.3-Stand vor der Schlusslieferung, schließt diese ab und betreibt in der Ostregion Öl- und Wasserpumpen, Schwefel- und Salzminer sowie Anlagen für alle sechs Rezepte. Der Zeitraum von zehn simulierten Minuten nach dem Anlauf ergibt **200 Kunststoff und 40 Kautschuk**. Im Brennstofftank liegen am Ende mehr als 100 L und die Restfluid-Rückgewinnung füllt einen eigenen Schweröltank. Die Rechnung mit Startbestand, Fördermenge, Rezeptverbrauch und Rezeptprodukten stimmt für jedes Fluid auf den Milliliter mit dem Endbestand überein. Laufende Chargen zählen zum Bestand.

Die gemessenen Raten für die beiden Raffinerien zusammen liegen bei 60 L/min Leichtöl und 30 L/min Schweröl. Die Polymeranlage verwendet 40 L/min Leichtöl. Die Kautschuklinie verwendet 20 L/min Leichtöl. Ihr Bedarf drosselt die zweite Raffinerie nach dem Auffüllen der Puffer. Ein menschlicher Spieltest mit Bau- und Laufzeiten steht aus.

In Paket D hat der gleiche Test nach dem stabilen Fenster das Lieferdepot und das Brennstofflager weiter befüllt und 100 Kunststoff, 50 Kautschuk und 100 L Brennstoff abgegeben. Eine Polymeranlage benötigt bei 20 Kunststoff/min rechnerisch 5 min für die Liefermenge. Ein Chemiewerk benötigt bei 4 Kautschuk/min 12,5 min. Die Werte gelten nach Anlauf der jeweiligen Linie und bei freien Ausgängen. Parallele Linien können die Produktionszeit verkürzen.

Stand V0.3, Paket G, 11.12.2026. Die Zahlen stammen aus `src/data/`. Spielzeiten gibt es nur aus automatisierten Läufen. Den menschlichen Spieltest meldete der Auftraggeber am 11.12.2026 als erfolgreich, ohne Zeiten je Phase. An den Startwerten ändert sich deshalb nichts.

## Gemessene Spielzeiten

| Lauf | Ergebnis |
|---|---|
| `npm run test:playthrough`: frisches Spiel bis zur Schlusslieferung, Edge, 10.12.2026 | 6,3 min. Ein Testskript mit optimalen Eingaben spielt, kein Mensch. |
| Menschlicher Erstspieltest | **offen** |
| Rückmeldung des Auftraggebers laut Masterplan | Der MVP ist „schnell durchgespielt“. |

## Kernwerte 0.2.0

| Wert | Stand |
|---|---|
| Raten je Maschine | Miner 30 Erz/min, Schmelzer 30 Barren/min, Konstruktor 15 Platten, 30 Stangen oder 60 Draht pro Minute |
| Logistik | Band 60/min, Lager 300 Stück, Maschinenpuffer 20 je Warenart, Durchgangslager 100 |
| Strom | Generator 40 MW. Verbrauch: Miner 5 MW, Schmelzer und Konstruktor je 4 MW. Beide Startlinien zusammen brauchen 26 MW. |
| Startinventar | 80 Platten, 45 Stangen, 30 Draht |
| Lieferziel | 60 Platten, 30 Stangen, 60 Draht |
| Folgeaufträge | 30 P + 30 R, dann 60 R + 120 W, dann 90 P + 90 R + 180 W |
| Erzkapazität | 2 Eisen- und 2 Kupferzellen, also höchstens 60 Eisen- und 60 Kupfererz pro Minute |

## V0.3-Hypothesen (ungeprüft)

- Die Erstspielzeit soll 3–5 h betragen. Das ist eine Hypothese, kein Pflichtwert.
- Die Referenzlinie mit 5 Motoren/min braucht 60 Eisenerz, 30 Kohle (nur für Koks) und 25 Kupfererz pro Minute. Das ist die gesamte Eisenkapazität von 0.2.0; zusätzliche Felder sind vorgeschlagen (D-04). Das Pflichtziel von mindestens 1 Motor/min braucht etwa ein Fünftel davon.
- Die Ziel- und Forschungsmengen aus `TECHNOLOGY_TREE.md` und `V0.3_INDUSTRIAL_REVOLUTION.md` sind Startwerte. Nach dem ersten Spieltest wird hier mit Begründung festgehalten, was sich ändert.

## Gemessene Motorenlinie (Paket E, Simulation)

`tests/integration/motor-line.test.ts` baut Phase C ab dem Ende von Phase B nur mit Spielbefehlen auf. Gemessen wird die Simulation, keine Spielzeit eines Menschen.
- Ein Stahlwerk liefert 20 Stahl/min, also 10 Platten/min. Ein Motor braucht 3 Platten, die Linie ist damit stahlbegrenzt bei 10/3 ≈ 3,33 Motoren/min.
- Gemessen sind 2 aufeinanderfolgende 5-min-Fenster mit je 50/3 Motoren ±1. Die Statistik zeigt für „Motor montieren“ 3,33/min ±0,2.
- Für 5 Motoren/min nennt der Planer 1,5 Stahlwerke, also ein zweites. Der Stabilitätstest von Phase C verlangt nur 1 Motor/min.
- Die Schlacke wird zu Zuschlag verarbeitet und eingelagert, damit das Stahlwerk nicht stehen bleibt.

## V0.3: rechnerische Untergrenzen je Phase (Paket G)

Die Werte sind aus `src/data/catalog.ts`, `src/data/tech.ts` und `src/data/phases.ts` gerechnet. Sie geben die reine Maschinenzeit an. Bauen, Laufwege und Planung kommen beim Menschen hinzu, deshalb ist das keine Spielzeit. An den Startwerten hat Paket G nichts geändert (D-34).

**Forschung**
- Es läuft immer nur eine Forschung, und nur bei Strom an einer Forschungsstation.
- Phase A braucht 70 s (Vermessung, Bauwesen, Kohleaufbereitung).
- Phase B braucht 160 s (Stahlerzeugung, Fortgeschrittene Fertigung, Logistik I, Montage).
- Phase C braucht 235 s (Stromnetz, Industrielle Elektrik, Logistik II, Rückgewinnung, Industrielle Meisterschaft).
- Zusammen sind das knapp 8 Minuten.

| Phase | Was die Menge bestimmt | Untergrenze |
|---|---|---|
| A · Mechanisierung | 30 Beton und 15 Koks. Ein Kalkstein-Miner liefert 30/min, das reicht für 15 Beton/min. Ein Koksofen braucht 30 Kohle/min für 15 Koks/min. | etwa 2 min Produktion, dazu 70 s Forschung |
| B · Industrialisierung | Stahl: 70 Träger (30 geliefert, 40 in 20 Rahmen), dazu Forschung und eine Montageanlage, zusammen etwa 190 Stahl. Ein Stahlwerk liefert 20 Stahl/min. | etwa 10 min mit einem Stahlwerk, dazu 160 s Forschung |
| C · Elektromechanik | Stahl: 100 Rahmen (60 geliefert, 40 für Forschung) brauchen 400 Stahl. 40 Motoren (30 geliefert, 10 für Forschung) brauchen je 3 Stahlplatten, zusammen 240 Stahl. Mit Forschung und weiteren Montageanlagen sind es etwa 690 Stahl. | etwa 35 min mit einem, etwa 17 min mit zwei Stahlwerken. Der Stabilitätstest dauert mindestens 10 min nach Industrieller Meisterschaft und läuft parallel zur Produktion |

**Folgen für den Spieltest**
- Phasen B und C sind stahlgebunden, zusammen etwa 880 Stahl.
- Jeder Stahlbarren braucht ein Eisenerz und eine halbe Einheit Koks, also eine Kohle.
- Mit einem Stahlwerk brauchen B und C zusammen mindestens 45 Minuten Maschinenzeit. Hat der Spieler in dieser Zeit nichts mehr zu bauen, wartet er nur. Das widerspräche der Vorgabe „kein Zwang, bei laufender Fabrik nur zu warten“.
- Der Spieltest muss deshalb zeigen, ob Spieler das zweite Stahlwerk von selbst bauen. Der Leitfaden nennt es nicht, der Planer zeigt es bei 5 Motoren/min.
- Erst danach werden die Mengen von Phase C angepasst.

## Im Spieltest zu erfassen

Grundlage ist `MASTER_GAME_DESIGN.md`, die Daten bleiben lokal ohne Telemetrie:
- Zeit bis zum ersten Miner, zur ersten Platte, zum Lieferziel und in V0.3 zum ersten Stahl, zum ersten Motor und zum Abschluss.
- Anzahl der Fehlplatzierungen.
- Leerlaufphasen ohne sinnvolle Entscheidung.
- Gründe für einen Abbruch.
- Verständnis von Anschlüssen, Rezepten und Folgeaufträgen.

Getestet werden sowohl ein neuer Spieler als auch der Einstieg mit einem bestehenden Spielstand.
