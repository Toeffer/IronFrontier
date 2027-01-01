# Iron Frontier
Ein deutschsprachiges 3D-Fabrikspiel für Maus und Tastatur. Nach der ersten Lieferung entwickelt sich dein Werk über Stahl, Elektromotoren und Forschung bis zur chemischen Industrie, Elektronik und Versorgung ganzer Siedlungen.

![Startmenü im laufenden Spiel](docs/screenshots/titel.jpg)

## Starten

**V0.12.0** bringt neue Gebäude, Werkzeuge mit eigenen Tönen, das Regelprofil „Zivilisation“ und zwei Planeten zum Besuchen im Hauptmenü ([Release Notes](docs/RELEASE_NOTES.md)).

**V0.11.5** startet „Neues Spiel“ auf einer erzeugten Karte mit 4 × 4 km und macht Schienenverkehr und alle folgenden Forschungen erreichbar ([Release Notes](docs/RELEASE_NOTES.md)).

**V0.11.0** zeigt Gebäude, Fahrzeuge und Landschaft in neuem Aussehen; in neu angelegten Welten sind Berge fest, und am See fällt ein Wasserfall ([Release Notes](docs/RELEASE_NOTES.md)).

**V0.10.0 Living World** startet über [Vorschau-V0100.cmd](Vorschau-V0100.cmd) mit einem eigenen Profil in `.local\v0100-spielprofil`. **Neue Welt** im Hauptmenü fragt Kartengröße, Regelprofil und Startwert ab und legt eine Welt mit Hügeln, Fluss, endlichen Lagerstätten und unerkundeten Flächen an. Seit V0.11.5 nimmt „Neues Spiel“ die Standardkarte mit Startwert 2. Die bisherige Karte startest du mit „Klassik“ oder unter **Neue Welt → Feste Karte starten**. Neue Welten lassen sich in 0.9.14 nicht öffnen. Es ist ein lokales Testpaket, die Spielerabnahme steht aus.

Seit V0.9.14 fasst ein Spielstand höchstens 4.096 Bauwerke und 4.096 Stromleitungen; die Bauprüfung lehnt jeden weiteren Bau mit Grund und freiem Platz ab, sodass jeder gespeicherte Stand wieder ladbar bleibt. Überlandleitungen zeigen ihre Leistung in der Einheit der Welt, im Industrieprofil also in kW. Regeln und Spielstandformat bleiben wie in 0.9.13.

Seit V0.9.13 nennt eine Warnzeile im HUD die Zahl der Warnungen und die größte Gruppe. „Ursache suchen“ folgt auch Rohrleitungen. Der Handbohrer liegt als eigenes Werkzeug in der Hand. Treppen sind nur von vorn begehbar, Bühnenstützen und Wohnhäuser halten auf, freie Deckkanten tragen ein Geländer und der Förderlift zeigt seine Waren. Blocksignale zeigen rot oder grün. Regeln und Spielstandformat bleiben wie in 0.9.12.

Seit V0.9.12 dauert ein Tag 24 Minuten. Nachts werfen arbeitende Maschinen einen warmen Lichtschein auf den Boden. Unter **Einstellungen · Tageszeit** lässt sich der Verlauf auf „fest: Mittag“ stellen. Bewegte Teile folgen dem Arbeitsfortschritt. Bei Stau pulsiert die gelbe Lampe langsam und klopft leise, bei Stromausfall erlischt das Licht, die rote Lampe blinkt und ein kurzer Abschaltton ist zu hören. Um Maschinen liegt im Konzeptstil eine Kiesfläche, an Straßen und Gleisen ein ausgefahrener Rand. Fahrende Lkw und Züge sind in der Nähe zu hören, und eine neue Warnung meldet sich mit einem kurzen Ruf. Regeln und Spielstandformat bleiben wie in 0.9.11.

Seit V0.9.11 zeigt der Baukatalog zu jedem Eintrag eine Grundrissskizze mit Ein- und Ausgängen, dazu Größe, Strom und Freischaltung. Der Inspektor zeigt Rezeptmaschinen als Fluss von Eingang über Prozess zu Ausgang, und **Ursache suchen** verfolgt eine stehende Maschine bis zum Engpass. Ein Band mit gehaltener Umschalttaste biegt einmal um die Ecke, Baugruppen nehmen das Obergeschoss mit. Die Planetenkarte (**M**) ist eine eigene Ansicht mit Warnungen am Rand, und der aktive Wegpunkt steht als Lichtsäule in der Welt. Regeln und Spielstandformat bleiben wie in 0.9.10.

Seit V0.9.10 startet „Neues Spiel“ mit dem Regelprofil **Industrie**. Ein Eisenbarren ergibt eine Platte oder fünf Stangen. Für einen Stahlträger brauchst du vier Stahlbarren. Von Hand brichst du mit dem kleinen Presslufthammer 12 Erz pro Minute, mit dem Handbohrer aus der Metallwerkbank 24. Der Kleinminer fördert mit Biomasse 30 Erz pro Minute ohne Strom, der Miner 60. Die Einführung zeigt eine Materialcheckliste für das nächste Ziel. Fehlendes Baumaterial kommt aus Lagern und dem neuen Handwagen bis 16 m um die Baustelle. Das Stromnetz rechnet im Industrieprofil in kW: Der Biomassegenerator liefert 250 kW, die erste Eisenlinie braucht 170 kW. Das Pausenmenü zeigt das aktive Profil. Neue Industrie-Spielstände (Schema 25, Inhalt 24) brauchen mindestens V0.9.10. Vorhandene Foundations- und Klassikpartien behalten ihre bisherigen Rezepte, Frachtgrenzen und MW-Werte. Zum Vergleichen stehen die [Industriebilanz](docs/MATERIALBILANZ_INDUSTRIE.md), die [bisherige Bilanz](docs/MATERIALBILANZ.md), der [Balancebericht](docs/BALANCE_REPORT.md) und der [Umsetzungsplan](docs/UMSETZUNGSPLAN.md) bereit. `npm.cmd run balance` erzeugt beide Bilanzen, `npm.cmd run balance -- --check` prüft sie ohne Überschreiben.

Seit V0.9.9 gibt es Blocksignale, mit denen sich mehrere Züge eine Strecke teilen, ein Frachtterminal mit drei Ladeplätzen und Fahrzeuge, die leer ohne Container fahren. Die Planetenkarte (**M**) hat schaltbare Layer, und ein Klick setzt einen Wegpunkt, den das HUD mit Richtung und Entfernung anzeigt. Siedlungen wachsen sichtbar vom Lager über Weiler und Dorf zur Kleinstadt. Seit V0.9.8 gibt es ein zweites Geschoss in den Foundations-Regeln: Stahlbühnen, Treppen und Wände unter **Bauwerk** im Baukatalog, ein Förderlift (**C** macht ihn zum Abwärtslift) und eine Steigleitung für Rohre. Zielt man auf die Oberseite einer Bühne, baut man in Geschoss 1. In der Draufsicht blendet **H** Geschoss 1 aus. Im Konzeptstil haben jetzt alle Gebäude Modelle aus dem Bausatz. In V0.9.7 kamen Materialien mit Struktur und Himmelslicht, Referenzmaschinen mit bewegten Teilen, ein gemalter Boden, Teiche und Maschinengeräusche dazu. Wähle **Neues Spiel** für Handabbau und Kabelstrom oder **Klassik** für die bisherigen Regeln. Der Hauptslot wird zwischen den beiden Modi geteilt. Exportiere eine bestehende Partie vor dem Wechsel als JSON. Importierte ältere Spielstände bleiben bei ihren bisherigen Regeln. Bisherige Foundations-Spielstände bleiben bei Schema 25 mit Inhalt 23 und laden weiter ab V0.9.8, mit Blocksignalen oder Frachtterminal ab V0.9.9. Klassik-Spielstände bleiben bei Schema 23.

Nach einem frischen Checkout im Projektordner `npm.cmd ci` und `npm.cmd run build` sowie in `desktop` einmal `npm.cmd ci` ausführen. Nach Änderungen den Build erneuern.

**Endauftrag testen** – [v23-240-planetary-goal.json](tests/fixtures/saves/v23-240-planetary-goal.json) importieren, **Fortsetzen** wählen und **M → Planetare Koordination** öffnen. Nach zehn Spielsekunden erreicht die Versorgung 20/20 Minuten. **Weiterspielen** behält den Erfolg dauerhaft. Die Testvorräte reichen nur für kurze Zeit. Der Import ersetzt den Hauptspielstand im gewählten Profil.

**Versorgung testen** – [v22-230-supply-kits.json](tests/fixtures/saves/v22-230-supply-kits.json) importieren und **Fortsetzen** wählen. Unter **M → Planetare Koordination** siehst du den Nachschubbedarf beider Siedlungen für die nächsten 20 Minuten. Zwei LKW sind bereits mit Paketen unterwegs. Unter **Regionalaufträge und Produktionsplaner** siehst du die Fahrten und kannst den Zielbestand ändern. Der Teststand hat begrenzte Vorräte.

**Stromverbund testen** – [v22-220-grid-link.json](tests/fixtures/saves/v22-220-grid-link.json) importieren, **Fortsetzen** wählen und **M → Planetares Netz** öffnen. Die Ostregion liefert 2 MW in den Norden. Mit **Trennen** fällt die Stromversorgung des Nordens aus. **Einschalten** stellt sie wieder her. Über **Leitung abbauen** erhältst du beide Netzmodule und sieben Kabel zurück und kannst die Verbindung neu bauen.

Im eigenen Spiel erforschst du **Planetares Netz** und stellst in der Montageanlage zwei Netzmodule her. Wähle auf der Planetenkarte je einen Strommast in zwei Regionen. Die Leitung überträgt maximal 20 MW für Verbraucher. Überschuss fließt automatisch in die benötigte Richtung. Du kannst einen angeschlossenen Mast nach Abbau der Überlandleitung entfernen.

Für einen schnellen Test über **Spielstand importieren** die Datei [v21-210-three-regions.json](tests/fixtures/saves/v21-210-three-regions.json) auswählen, **Fortsetzen** und **M** drücken. Beide LKW sind unterwegs. Unter **Regionalaufträge und Produktionsplaner** den Zielbestand der Nordregion ändern. Die Ostregion bestellt am eigenen Hub. Die Hubs starten mit Trinkwasser und Konsumgütern auf Vorrat. Für den Dauerbetrieb diese Waren nachliefern.

Im eigenen Spiel öffnet **Regionale Kartierung** das Nordtal. **Interregionaler Austausch** schaltet die zweite Siedlung und den Planer frei. Ein Infrastrukturmodul entsteht in der Montageanlage aus zwei Baukits, einem Controller und vier Kabeln. Für den automatischen Nachschub zwei Depots verschiedener Regionen per Fahrweg oder Gleis verbinden, eine feste Ware auf der Strecke wählen, Fahrzeug und Batteriezellen bereitstellen und auf der Karte den Zielbestand übernehmen. **Terminal abbauen** gibt das Modul zurück.

Die Browser-ZIPs von 0.9.0 bis 0.10.0 liegen in der Git-Historie, verlinkt in den [Release Notes](docs/RELEASE_NOTES.md). Den aktuellen Browserbuild erzeugt `npm.cmd run build` in `dist`. Die portable Windows-App liegt unter `desktop\out\0.12.0\IronFrontier-win32-x64\IronFrontier.exe`. Zum Übertragen den gesamten Ordner `IronFrontier-win32-x64` kopieren. Aus dem Quellcode zuerst `npm.cmd run build` ausführen und danach `desktop\start.cmd` starten. Im Browser liefert `npm.cmd run preview` denselben Build aus.

Für V0.8 erforschst du **Siedlungsversorgung** und baust einen Versorgungshub in der Ostregion. Führe Nahrung und Konsumgüter per Förderband zu. Die Wasseraufbereitung liefert Trinkwasser an den seitlichen Rohranschluss. Wohnmodule in der Ostregion erhöhen den Wohnraum. Öffne den Hub mit **E**, um Bedarf, Vorrat und Ausfälle zu prüfen. Nach **Stadtplanung** kannst du Lieferstrecken zuordnen und kurzfristige Teillieferungen anfordern. Stelle dafür die Ware in der Strecke und am Auslass des Zieldepots ein und verbinde das Depot per Förderband mit dem Hub.

Nach dem Energieauftrag und der Forschung **Zivile Industrie** startet die Wertung, sobald mindestens 100 Einwohner in der Siedlung leben und genügend Wohnraum haben. Zehn aufeinanderfolgende Spielminuten mit vollständiger Versorgung schließen den Siedlungsauftrag ab.

Für den **Planetaren Auftrag** brauchst du danach die Forschung **Planetare Koordination** und einen Hub in jeder der beiden Siedlungen. Versorge beide 20 volle Spielminuten ohne Unterbrechung. Binde in dieser Zeit alle drei Regionen über zwei verschiedene Verbindungen ein. Eine entladene Warenlieferung oder tatsächlich übertragener Strom zählt. Eine Versorgungsunterbrechung startet die Serie neu. Fehlt bei voller Versorgung nur eine Verbindung, bleiben die letzten 19 Minuten erhalten.

In V0.7 erschließt du Bauxit, Lithium und Uran. Aluminiumwerk, Legierungswerk und Batteriefertiger bauen die Materialkette auf. Speicherbanken gleichen Stromlücken aus. Für den Reaktor fertigt die Brennstoffanlage Brennelemente. Eine mit Wasser und Strom versorgte Kühlstation hält den Reaktor in Betrieb. Nach Kühlungsausfall stellst du die Versorgung wieder her und betätigst im Reaktormenü **Wiederanlauf**. Abgebrannte Elemente gehen ins Abklinglager und können in der Brennstoffanlage aufgearbeitet werden. Die Statistik mit **P** zeigt die Stromnetze. Nach dem Elektronikauftrag nimmt die Versorgungsstation 50 Legierungsmodule und 20 Batterien entgegen.
**Spieler** öffnen die Adresse des statisch bereitgestellten Builds in einem Desktop-Browser. Aktuelle Windows-Versionen von Edge und Chrome sind die Zielbrowser. Ein Klick auf **Neues Spiel** oder **Fortsetzen** aktiviert die Maussteuerung. Verweigert der Browser Pointer Lock, zeigt das Spiel den Grund an. Für Spieler genügen Browser und freigegebene HTTPS-Adresse.

**Entwicklung** wurde mit Node 24.18.0 und npm 11.16.0 unter Windows geprüft. Im Projektordner ausführen:

```powershell
npm.cmd ci
npm.cmd run dev
```

Die im Terminal ausgegebene localhost-Adresse öffnen. Für den Produktionsbuild:

```powershell
npm.cmd run build
npm.cmd run preview
```

Der komplette Inhalt von `dist/` kann durch einen autorisierten Betreiber unter HTTPS bereitgestellt werden, auch in einem Unterverzeichnis mit abschließendem Schrägstrich. Für JS, JSON, Manifest und WASM die passenden MIME-Typen ausliefern. Beim Update alle Dateien eines Builds gemeinsam austauschen. Die HTML-Datei benötigt einen HTTP-Origin. Private Nutzung und Hosting auf Unternehmensgeräten zuvor mit dem Eigentümer klären.

## Steuerung
| Eingabe | Aktion |
|---|---|
| WASD, Maus | In der Egoansicht laufen und umsehen. In der Draufsicht die Karte verschieben und den Cursor bewegen. |
| Mausrad | Vorwärts für Details, rückwärts bis zur Draufsicht mit 32, 64, 128 oder 256 m Bildausschnitt |
| Radtaste halten und ziehen | In der Egoansicht mit bis zu 14 m/s bewegen, in der Draufsicht die Karte ziehen |
| V | Zwischen Egoansicht und Draufsicht wechseln |
| M | Logistikkarte mit Depots, Bahnhöfen, Fahrwegen, Gleisen, LKW und Zügen öffnen (ab der Forschung Frachtfahrzeuge) |
| Umschalt, Leertaste | Sprinten, springen |
| E | Maschine oder Station innerhalb von 4 m öffnen. Zum Abbauen eines Flözes E halten. |
| Tab | Inventar und Feldwerkstatt, mit Dauer je Arbeitsschritt |
| B oder 1–8 | Baukatalog oder direkt einen Gebäudetyp wählen |
| 9 oder 0 | Zusammenführer oder Durchgangslager nach der Freischaltung wählen |
| R, C | Ausgang um 90° drehen, Kurvenrichtung wechseln |
| Linksklick | Grüne Vorschau innerhalb von 12 m bauen, im Abrissmodus abbauen |
| Linksklick ziehen | Bänder, Rohre, Gleise und Fahrwege als gerade Linie bauen. Mit gehaltener Umschalttaste biegt ein Band einmal um die Ecke. |
| F, Rechtsklick | Abrissmodus umschalten, Werkzeug ablegen. Im Baukatalog steht auch **Gebäude entfernen**. |
| Esc | Gebäude- oder Werkzeugmenü schließen und zur Spielfläche zurückkehren. Auf der Spielfläche pausieren. |

Esc und Fokusverlust pausieren das Spiel. Während eines Werkstattauftrags laufen im Inventar auch Produktion und Brennstoffverbrauch weiter. **Zur Startzone** versetzt den Spieler ohne Materialverlust an einen freien Platz. F5 behält die normale Browserfunktion.

Ziehe in der Egoansicht nach oben, um vorwärts zu laufen. Die Auslenkung bestimmt das Tempo. Beim Loslassen endet die Mausbewegung. Falls der Browser nach **Esc** eine neue Mausfreigabe verlangt, klicke einmal ins sichtbare Spielfeld.

In der Draufsicht markiert der türkisfarbene Pfeil deine Figur und der gelbe Ring ihren 12-m-Bauradius. Ziele mit dem Cursor auf eine freie Zelle oder ein Gebäude. Wenn du aus der Draufsicht weiter heranzoomst oder **V** drückst, kehrst du zur Figur zurück.

## Die erste Linie

### Neues Spiel mit Handabbau

1. Zoome mit dem Mausrad. Das Eisenflöz liegt rund 20 m südwestlich vom Start, die Einführung zeigt Richtung und Entfernung. Halte **E** am Erz. Drei Hammerschläge lösen eine Einheit. Halte die Taste für weitere Einheiten gedrückt.
2. Ernte mit **E** einen gelbgrünen Strauch. Öffne mit **Tab** die Feldwerkstatt. Montiere die Klappwerkbank und sammle vier Kalksteine für Feldofen und Meiler. Eine Einheit Biomasse liefert zehn Portionen Holzkohle. Schmilz zwei Eisenbarren und rüste die Werkbank zur Metallwerkbank auf.
3. Fertige Platten, Stangen und Kupferdraht. Das Kupferflöz liegt gleich hinter der Station. **Bis zu 10 ×** wiederholt einen Arbeitsschritt, solange die Zutaten und der Platz reichen.
4. Eine kompakte Startlinie führt vom Miner auf Eisenerz über ein gerades Band zum Schmelzer, Konstruktor und Lager. Achte auf die Ausgangsrichtung. Wähle mit **E** die Rezepte **Eisen schmelzen** und **Platten walzen**.
5. Baue einen Biomassegenerator neben der Linie und fülle ihn mit **E**. Baue über **B** einen Strommast. Wähle **Stromleitung**, klicke den Mast und dann den Generator an. Verbinde auf dieselbe Weise Miner, Schmelzer und Konstruktor einzeln mit dem Mast. Rechtsklick beendet die Verkabelung.
6. Die erste Linie braucht 170 der 250 kW des Generators. Das Band wird über die versorgte Maschine angetrieben. Bei Stillstand prüfe Brennstoff, Kabel und die Anzeige am Mast. Ein weiterer Mast braucht einen freien Anschluss an beiden Enden.

![Handabbau am Eisenflöz](docs/screenshots/v095-handabbau.jpg)

[Biomassegenerator und Kabelrolle](docs/screenshots/v095-biomasse.jpg) · [Erste automatisch eingelagerte Platte](docs/screenshots/v095-erste-platte.jpg)

### Klassik

Die klassische Einführung führt vom Eisenflöz über eine Abrissübung bis zur ersten automatisch eingelagerten Eisenplatte. Die Markierung und das HUD zeigen den nächsten Schritt. Im Pausenmenü kannst du die Einführung ausblenden, fortsetzen oder in einem älteren Spielstand starten. Das Schichtbuch begleitet dich anschließend bis zur Lieferung.

Visiere für den Abriss ein eigenes Gebäude in höchstens 12 m Entfernung an. Aktiviere den Modus mit **F**, lies die Rückgabevorschau und bestätige mit **Linksklick**. **Rechtsklick** legt das Werkzeug ab. Reicht der Inventarplatz für die Rückgabe nicht aus, zeigt das Spiel den fehlenden Platz an.
1. Vom Start aus liegt das Eisenflöz westlich der Station, Kupfer östlich. Gehe um das Stationsgebäude herum. Visier die Ader an, halte E und schmelze das erste Erz an der Werkbank unter Tab.
2. Baue einen Generator zwischen den Flözen. Sein Vorschauring zeigt die 64-m-Versorgung. Ein Miner gehört direkt auf Erz. Beide Eisen-/Kupferlinien zusammen benötigen 26 seiner 40 MW.
3. Ein einfacher gerader Aufbau führt vom Miner über **Band → Schmelzer → Konstruktor → Lager**. Die Erzzelle bei Raster-Z 31 bietet Platz in Richtung +Z. Drehung 0 führt nach +Z. Wenn Ausgang und Eingang benachbarter Zellen aufeinander zeigen, erscheint ein Fördersteg. In der Bauvorschau markiert ihn Türkis. Beobachte die Waren bis in den Eingang des nächsten Gebäudes.
4. Wähle im Schmelzer per E das passende Schmelzrezept. Stelle den Eisen-Konstruktor auf Platten, den Kupfer-Konstruktor auf Draht. In den Inspektoren stehen Pufferfüllung, Stromstatus, Zyklus und Ausstoß in der letzten Minute.
5. Liefere an der Station beliebige Teilmengen. Für Stangen kannst du einen zweiten Eisenstrang aufbauen oder am bestehenden Konstruktor **Stangen ziehen** wählen. Beim bestätigten Wechsel kommen Pufferwaren und Zutaten des laufenden Auftrags ins Inventar. Das Menü nennt den fehlenden Platz, wenn die Rückgabe zu groß ist.
6. Ein volles Lager staut die Bänder zurück. Bei fehlendem Strom prüfe Entfernung und Last des nächstgelegenen Generators. Überlast pausiert seine gesamte Verbrauchergruppe.

## Folgeaufträge

Nach der Schlusslieferung kannst du an der Versorgungsstation den ersten Folgeauftrag annehmen. Die Station zeigt Liefermengen und Ausbauziel. Das HUD meldet den Fortschritt im laufenden Spiel. Vorhandene Bestände in Endlagern zählen zur Lieferung. Der Nachweis für das Ausbauziel beginnt mit der Annahme.

| Auftrag | Ausbau und Freischaltung |
|---|---|
| Zweite Eisenlinie | Lass zwei versorgte Konstruktoren gleichzeitig Platten und Stangen fertigen. Nach Abschluss steht der Zusammenführer zur Verfügung. |
| Sammeltransport | Fördere Waren aus zwei Richtungen durch denselben Zusammenführer. Nach Abschluss steht das Durchgangslager zur Verfügung. |
| Versandpuffer | Verbinde Zusammenführer, Durchgangslager und Endlager in benachbarten Zellen. Gib jeweils mindestens zehn Stück an den nächsten Anschluss weiter. |

Der Zusammenführer bündelt bis zu drei Eingänge auf einen Ausgang. Er bedient die verfügbaren Eingänge reihum. Das Durchgangslager puffert bis zu 100 Stück und gibt sie in Eingangsreihenfolge aus. **E** zeigt Füllstand, nächste Ware und Ausgangsstatus. Lieferungen an der Station kommen aus Endlagern. Beide Gebäude übernehmen bei passender Drehung Waren von benachbarten Anschlüssen und brauchen keinen Strom.

## Chemische Industrie

Nach **Industrielle Meisterschaft** erforschst du Fluidtechnik, Ölförderung, Raffination und Polymere. Die Ostregion hinter dem Pass bietet Wasser, Rohöl, Schwefel und Salz. Eine Ölpumpe mit 60 L/min versorgt eine Raffinerie. Führe Leichtöl zur Polymeranlage und Schweröl zu einem Tank oder einer Brennstoffraffinerie. Leite auch das Restfluid der Polymeranlage ab. Beim Rückgewinnen entsteht daraus Schweröl. Volle Ausgänge halten die nächste Charge an.

Mit 30 Kunststoff aus dem Lager kannst du zusammen mit den übrigen Forschungskosten **Industriechemie** starten. Ein Chemiewerk stellt aus Wasser und Schwefel Säure her. Ein zweites bekommt Leichtöl, Säure und Salz und produziert Kautschuk. Die Chemieanlagen sind über **B** baubar. **E** zeigt Rezept, Anschlusszellen, Füllstände und Netzraten. **P** öffnet die Statistik und den Planer. Fluidziele gibst du in Litern pro Minute ein.

Die **Stoffbilanz** zeigt die Förderung aus Vorkommen, die Erzeugung und den Verbrauch in Rezepten sowie den aktuellen Bestand in Gebäuden und laufenden Chargen.

Fördere Kunststoff und Kautschuk mit Bändern ins **Polymer-Lieferdepot**. Leite Brennstoff über Rohre ins **Brennstofflager**. An der Versorgungsstation gibst du daraus **100 Kunststoff, 50 Kautschuk und 100 L Brennstoff** ab. Die Station speichert Teillieferungen und zeigt nach der Schlusslieferung den Abschluss. [Chemiefabrik](docs/screenshots/v04-chemiefabrik.jpg) · [Auftrag an der Station](docs/screenshots/v04-chemieauftrag.jpg)

## Elektronik (V0.5)

Nach **Industriechemie** erforschst du Siliziumverarbeitung, Halbleiter, Leiterplatten und Rechentechnik. Am Nord- und Südrand der Ostregion liegen Quarz und Seltenerderz.
- Der **Siliziumofen** macht aus Quarz und Koks Silizium.
- Die **Waferstation** schneidet daraus mit Seltenerderz als Poliermittel Wafer.
- Der **Halbleiterfertiger** ätzt Wafer mit Säure aus dem Chemiewerk zu Halbleitern.
- Die **Leiterplattenlinie** bestückt Leiterplatten aus Kunststoff, Kupferdraht und Halbleitern.
- Der **Elektronikassembler** baut daraus Prozessoren und Computer.

Die Forschung bezahlst du mit Wafern, Halbleitern und Leiterplatten aus deinen Lagern. Ein Halbleiterfertiger reicht nicht für Leiterplattenlinie und Assembler zugleich. Plane dafür parallele Anlagen.

Mit **Programmierbarer Steuerung** baut der Elektronikassembler Sensoren und Controller. Daraus entstehen zwei kleine Geräte:
- Die **Messstelle** misst das Gebäude direkt vor ihr: den Bestand eines Lagers, die Auslastung einer Maschine oder die Reserve eines Stromnetzes.
- Der **Regler** schaltet die Maschine, den Splitter oder den Zusammenführer direkt vor ihm. Im Inspektor wählst du die Messstelle, eine untere und eine obere Grenze, die Richtung, die Priorität und Automatik oder Handbetrieb.

Zwischen den Grenzen behält der Regler seinen Zustand, so flattert nichts. Schalten mehrere Regler dasselbe Ziel, entscheidet der Handbetrieb vor der Automatik, dann die Priorität. Eine gesperrte Maschine zieht keinen Strom. So lässt sich bei knapper Netzreserve Last abwerfen.

Nach dem Chemieauftrag wartet an der Station der **Elektronikauftrag**: 100 Leiterplatten, 30 Computer und 10 Controller aus deinen Lagern. Der **Planer** in der Produktionsstatistik rechnet dafür Maschinen, Auslastung und Energiebedarf aus und lässt dich zwischen alternativen Rezepten wählen.

![Elektronikfabrik mit Messstelle und Regler](docs/screenshots/v05-elektronikfabrik.jpg)

In V0.6 entsteht die regionale Logistik. Mit **Depots** baust du Frachtdepots: Sie nehmen Waren über Bänder an, halten einen Mindestpuffer für ihre Region zurück und zeigen Bestand, reservierte Ware und was unterwegs ist. Mit **Frachtfahrzeugen** verbindest du zwei Depots über einen **Fahrweg** und legst im Inspektor des Herkunftsdepots eine **Strecke** an. LKW fassen 100 Stück, fahren „voll“ oder nach einer Wartezeit ab und verbrauchen Batteriezellen aus dem Depot. Die **Logistikkarte** (M) zeigt alle Strecken und Fahrzeuge. Mit **Schienenverkehr** verbindest du zwei **Güterbahnhöfe** über **Gleise**; ein **Bahnübergang** kreuzt einen Fahrweg. Ein Zug zieht 1 bis 4 Waggons zu je 400 Stück und belegt seinen ganzen Gleisweg als Block, bis er zurück ist. Andere Züge auf überschneidenden Wegen warten im Bahnhof. Jede Strecke kann statt einer Laderegel einen festen Takt fahren. Mit **Regionaler Disposition** gibst du jeder Strecke einen Sollbedarf in Stück pro Minute und eine Priorität von 1 bis 9. Depot-Inspektor und Logistikkarte zeigen, wie viel in den letzten 15 Minuten ankam, und markieren Strecken unter 90 %. Die höhere Priorität fährt zuerst ab, belädt zuerst und bekommt zuerst den Gleisblock.

![Logistikkarte mit regionaler Versorgung](docs/screenshots/v06-logistikkarte.jpg)

[Depot mit Sollbedarf](docs/screenshots/v06-depot-disposition.jpg) · [LKW](docs/screenshots/v06-lkw.jpg) · [Güterbahnhof](docs/screenshots/v06-bahnhof.jpg) · [Zug](docs/screenshots/v06-zug.jpg)

## Spielstände und Offlinebetrieb
Das Pausenmenü speichert lokal in IndexedDB. Zusätzlich speichert das Spiel alle 60 aktiven Sekunden und vor der Rückkehr ins Hauptmenü. Jede neue Partie und jeder Import bekommt einen eigenen Spielstand, höchstens 20. **Spielstände** im Hauptmenü und in der Pause lädt, benennt, exportiert und löscht sie. Je Stand bleibt die letzte gültige Vorgängerversion als Sicherung erhalten. Bei einem beschädigten Stand bietet das Startmenü sie an. Der Export erzeugt eine lokale JSON-Datei. Der Import prüft Größe, Schema, Gebäude und Materialbestände vor der Übernahme. Für wichtige Fabriken einen Export aufbewahren. Browserdaten und private Sitzungen können gelöscht werden.

Version 0.2.0 lädt bisherige Spielstände. Der nächste Speichervorgang übernimmt sie in Schema 2. Die Auftragsannahme, Lieferungen und Abschlüsse der Folgeaufträge werden automatisch gespeichert.

Nach dem ersten vollständigen Laden meldet der Produktionsbuild **Offline bereit**. Anschließend lässt er sich unter derselben Adresse offline neu öffnen, einschließlich lokaler Spielstände. Die Gebäudemodelle (zusammen 38 MB) lädt der Browser erst, wenn eine Art zum ersten Mal zu sehen ist; danach bleiben sie auch offline erhalten. Bis dahin steht dort ein einfacheres Modell. Der Browser entscheidet, ob er eine App-Installation anbietet. Ein wartendes Update wird beim Schließen und erneuten Öffnen aller Fenster dieser App aktiv. Ohne Service Worker kann man online spielen.

## Grafik und Diagnose
Auto versucht zuerst WebGPU und verwendet bei einem Initialisierungsfehler WebGL 2. Unter **Einstellungen** zeigt **Aktive Grafik** die verwendete API und den vom Browser gemeldeten Adapter. Beide APIs können die GPU nutzen. Die Einstellungen bieten drei Grafikprofile, Render-Skalierung, Sichtweite, Schatten, Maus-Empfindlichkeit, Lautstärke und eine optionale FPS-Anzeige. **Speichern und neu starten** wendet eine Rendereränderung an.

Wenn nur das HUD erscheint oder die 3D-Ansicht ausfällt, öffne mit **Esc** das Pausenmenü und wähle **Grafikstart reparieren**. Die Aktion steht auch im Hauptmenü. Sie sichert eine laufende Partie, prüft auf ein Spielupdate und öffnet das Spiel mit **WebGL 2** im Profil **Low**. Bei einem Speicherfehler steht **JSON exportieren** im Pausenmenü zur Verfügung. Beim Einstieg siehst du ein Fadenkreuz. Mit **V** wechselst du zur Draufsicht mit beweglichem Pfeil, **Esc** gibt den normalen Mauszeiger frei.

### Blender und 3D-Modelle

Das [Projektprofil für Blender](docs/blender/IRON_FRONTIER.md) verbindet den [lokalen Gebäudebau](art/blender/README.md) mit den [Arbeitsaufträgen](docs/blender/AUFTRAEGE.md) und den Prüfungen für V0.10. Der Koksofen ist eine Exportstudie. Der [Miner](docs/blender/MINER_PILOT.md) ist für den ersten Vergleich im Spiel vorgesehen. Das bisherige Spiel lässt sich ohne Blender bauen, testen und spielen.

## Prüfungen
```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
npm.cmd run test:e2e
npm.cmd run test:playthrough
npm.cmd run benchmark
```

Die Browserprüfungen starten eigene lokale Server und verwenden das installierte Edge. Über die Umgebungsvariable `IRON_FRONTIER_BROWSER=chrome` lässt sich installiertes Chrome verwenden. Eine zusätzliche Browserinstallation ist bei vorhandenem Zielbrowser entbehrlich. Der vollständige Spieldurchlauf bewegt den Spieler mit regulären Eingaben und wartet auf die echte Fabrikproduktion. Die Benchmarks laufen getrennt vom Spielstand. Der reproduzierbare Screenshot-Satz läuft mit `npm.cmd run test:baseline` (nicht Teil von test:e2e, Bilder unter `.local/baseline/`, nicht in git). Ergebnisse, bekannte Grenzen und offene Abnahmen stehen in [IMPLEMENTATION_STATUS](docs/IMPLEMENTATION_STATUS.md) und [PERFORMANCE](docs/PERFORMANCE.md). Maßgebliche Spezifikation ist [IRON_FRONTIER_HANDOVER.md](IRON_FRONTIER_HANDOVER.md).

Mit `IRON_FRONTIER_BENCHMARK_VIEW=overview` misst der Benchmark die Draufsicht bei maximalem Zoomabstand.
