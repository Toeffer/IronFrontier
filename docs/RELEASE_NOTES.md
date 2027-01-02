# Release Notes

Ältere Browser-ZIPs und Startdateien liegen nur noch in der Git-Historie; die Links zeigen auf den Commit 78f7778 (D-88).

## V0.14.1 · Planet 2 nicht mehr als Besuch · 02.01.2027

Bestanden haben Typecheck, Lint, 36 Vitest-Tests zur Weltauswahl, die drei Edge-Tests zu Planet und Besuch und zwei App-Tests mit der portablen EXE (Start und Besuch), alles mit simulierter Maus. Die übrigen Tests liefen zuletzt für 0.14.0. **Testpaket** im Zweig `kugel-welt`, nicht in `main`.

- **Planeten erkunden** bietet nur noch den magnetischen Kompassplaneten an. Auf dem anderen Planeten beginnt das Spiel ([D-117](DECISIONS.md)).
- **Größe:** Der tragbare Ordner ist rund 280 MB kleiner.

Die portable App liegt in `IronFrontier_Kugel/desktop/out/0.14.1/IronFrontier-win32-x64`.

## V0.14.0 · Startplanet mit Tieren, Siedlern und Regen · 02.01.2027

Bestanden haben Typecheck, Lint, 1.403 Vitest-Tests (23 übersprungen) und alle neun App-Tests mit der portablen EXE (simulierte Maus). Von den 145 Edge-Tests mit simulierter Maus bestanden 99, zwei wurden übersprungen, 44 fielen aus. 42 davon fallen mit demselben Aufbau auch auf 0.12.3 aus, einer bestand danach einzeln, einer (`pilot-valley.spec.ts`, Speichern) fällt ebenso auf 0.13.0 aus. Nicht geprüft sind ein Lauf mit echter Maus und die langen Spieldurchläufe. **Testpaket** im Zweig `kugel-welt`, nicht in `main`.

- **Neues Spiel** beginnt auf dem runden, erdähnlichen Planeten ([D-114](DECISIONS.md), vom Auftraggeber angenommen). Die bisherige Standardkarte bleibt unter „Neue Welt“ wählbar.
- **Tiere:** Zehn Arten leben auf dem Planeten, von den Grasern der Ebene bis zu Hasen und Füchsen im Schnee. Herden weichen der Fabrik aus. Wird ihr ganzer Platz verbaut, ziehen sie ab.
- **Über die Kartennähte:** Bänder, Rohre, Straßen und Gleise lassen sich in einem Zug auf das nächste Kartenblatt ziehen, Stromleitungen auch. Gebäude halten weiter zwei Zellen Abstand ([D-115](DECISIONS.md)).
- **Zivilisation auf dem Planeten:** „Neue Welt → Planet“ nimmt auch das Regelprofil „Zivilisation“, mit großen Lagerstätten wie auf den flachen Karten ([D-116](DECISIONS.md)).
- **Regen:** Mit Tageswechsel zieht nach der täglichen Finsternis ein kurzer Schauer über das Land unter dem Schwesterplaneten. Danach ist der Boden nass und dampft.
- **Ton:** Regen ist zu hören, Wasser auch jenseits einer Naht.
- **Korrektur:** Nach einem Absturz der Grafik sperrte der Ladetext die Knöpfe im Pausenmenü.
- **Bekannt:** Der Regen fällt auch unter Dächern. Der Erkundungswagen bleibt auf seinem Kartenblatt. Ein kompletter Aufbau bis zur Stadt ist auf dem Planeten noch nicht durchgespielt.
- **Spielstände:** Alte Stände laden unverändert. Zivilisationswelten auf dem Planeten und Linien über eine Naht öffnen sich in 0.13.0 nicht.

Verlauf und offene Punkte in [FORTSCHRITT](kugel/FORTSCHRITT.md). Die portable App liegt in `IronFrontier_Kugel/desktop/out/0.14.0/IronFrontier-win32-x64`.

## V0.13.0 · Planet (Vorschau) · 02.01.2027

Bestanden haben Typecheck, Lint, 1.379 Vitest-Tests (23 übersprungen) und alle neun App-Tests mit der portablen EXE (simulierte Maus). Die 145 Edge-Tests liefen ebenfalls nur mit simulierter Maus: 100 bestanden, 2 wurden übersprungen, 43 fielen aus. Zwei davon bestanden danach einzeln, die übrigen 41 fallen mit demselben Aufbau auch auf 0.12.3 aus. Nicht geprüft sind ein Lauf mit echter Maus, die Spieldurchläufe und der WebGPU-Ausfall beim Start: Dieser Test wird mit WebGL 2 als erster Wahl übersprungen und läuft nur in einem Build ohne Planetendaten. **Testpaket** im Zweig `kugel-welt`, nicht in `main`.

- **Neue Welt → „Planet (Vorschau)“:** Die Fabrik steht auf einem runden, erdähnlichen Planeten von rund zehn Kilometern Umfang, mit Bergen, Küsten, Wäldern, Schnee an den Polen und dem Schwesterplaneten am Himmel. Laufen, Abbauen, Bauen, Bänder, Strom, Speichern und Laden funktionieren dort wie gewohnt.
- **Draufsicht (V):** lässt sich bis zur ganzen Kugel herauszoomen.
- **Karte (M):** zeigt auf dem Planeten das Kartenblatt, auf dem du stehst.
- **Laden:** Bei den ersten ein bis zwei Starts bereitet der Grafiktreiber den Planeten vor. Auf dem Testrechner dauert das rund 30 Sekunden, danach etwa 5. So lange steht das Spiel mit einem Hinweis still.
- **Renderer:** „Auto“ nutzt jetzt WebGL 2, weil der Planet unter WebGPU nicht läuft.
- **Noch nicht auf dem Planeten:** Tiere, Regen und schwebende Berge. Gebaut wird nur innerhalb eines Kartenblatts, nicht über dessen Rand.
- **Spielstände:** Alte Stände und die bisherigen Karten bleiben, wie sie sind. „Neues Spiel“ startet weiter auf der bisherigen Karte.

Entscheidung in [D-114](DECISIONS.md), Verlauf und offene Punkte in [FORTSCHRITT](kugel/FORTSCHRITT.md). Die portable App liegt in `IronFrontier_Kugel/desktop/out/0.13.0/IronFrontier-win32-x64`.

## V0.12.3 · Daumen · 01.01.2027

Bestanden haben Typecheck, Lint, die acht Tests der Ich-Ansicht und alle acht App-Tests mit der portablen EXE (simulierte Maus). Die übrigen Tests liefen zuletzt für 0.12.2; geändert ist seitdem nur das Handmodell. **Testpaket** im Zweig `integration`, nicht in `main`.

- **Hände:** Der Daumen hat eine natürliche Länge ([D-112](DECISIONS.md)).

Die portable App liegt in `IronFrontier_Integration/desktop/out/0.12.3/IronFrontier-win32-x64`.

## V0.12.2 · Hände und verteilte Vorkommen · 01.01.2027

Bestanden haben Typecheck, Lint, 1.333 Vitest-Tests (23 übersprungen; fünf liefen unter Last in die Zeitgrenze und bestanden danach einzeln), alle acht App-Tests mit der portablen EXE, 141 Edge-Tests (2 übersprungen, mehrere erst nach Korrektur der simulierten Maus) und alle vier Spieldurchläufe, alles mit simulierter Maus. **Testpaket** im Zweig `integration`, nicht in `main`. Ein Lauf mit echter Maus steht noch aus. Der lange Zivilisationslauf ist nur auf der alten Verteilung gespielt.

- **Hände:** Die Finger schließen sich um die Griffe von Mini-Presslufthammer, Handbohrer und Kabelkassette ([D-112](DECISIONS.md)).
- **Vorkommen (neue Welten):** Eisen, Kupfer, Kalkstein und Kohle liegen am Start in verschiedenen Richtungen, 30 bis 90 m entfernt. Auch in der Ferne liegen verschiedene Rohstoffe nicht mehr nebeneinander.
- **Mengen (neue Welten):** Ein Lager hat meist zwei bis vier Felder statt einem. Eisen, Kalkstein und Kohle sind häufig, Lithium, Seltene Erden und Uran sind selten.
- **Aussehen (alle Welten außer der festen Karte):** Das Erz steht in Spalten zwischen Felsplatten auf felsigem Boden. In neuen Welten erhebt sich dahinter oft ein niedriger Felsen.
- **Einführung:** Der Hinweis „Um die Station“ erscheint nur noch, wenn die Station wirklich im Weg steht.
- **Spielstände:** Alte Stände behalten Orte und Mengen ihrer Vorkommen. Neue Welten öffnen sich in älteren Versionen nicht.

Entscheidungen in [D-112 und D-113](DECISIONS.md). Die portable App liegt in `IronFrontier_Integration/desktop/out/0.12.2/IronFrontier-win32-x64`.

## V0.12.1 · Texte und Reihenfolge vor dem Spieltest · 01.01.2027

Bestanden haben Typecheck, Lint, 1.304 Vitest-Tests (23 übersprungen), der lange Zivilisationslauf bis zum Reaktor und alle acht App-Tests mit der portablen EXE (simulierte Maus). **Testpaket** im Zweig `integration`, nicht in `main`. Edge-Tests und Spieldurchläufe mit echter Maus stehen für diese Version noch aus.

- **Forschungsstation:** Nennt jede Forschung, die du zum Bauen eines freigeschalteten Gebäudes noch brauchst, etwa Bauwesen für den Koksofen.
- **Aufträge (Industrie, Klassik):** Energie-, Siedlungs- und Planetarer Auftrag nennen die nächste mögliche Forschung. Der Versorgungshub wird erst verlangt, wenn du ihn bauen darfst. „Freies Spiel“ erscheint erst nach dem Planetaren Auftrag.
- **Zivilisation:** Siedlungsversorgung und Wohnraum stehen vorn in der Forschungsliste. Drei Forschungstexte passen jetzt zum Profil. Das nutzlose Polymer-Lieferdepot wird nicht mehr angeboten.
- **Statistik (P):** kein seitlicher Rollbalken mehr.
- **Spielstände:** Alle Stände laden wie bisher, auch mit einem Polymer-Lieferdepot.

Entscheidung in [D-111](DECISIONS.md). Die portable App liegt in `IronFrontier_Integration/desktop/out/0.12.1/IronFrontier-win32-x64`.

## V0.12.0 · Gebäude, Zivilisation und Planeten · 01.01.2027

Bestanden haben Typecheck, Lint, Materialbilanz, 1.294 Vitest-Tests (23 übersprungen), alle 4 Spieldurchläufe sowie je acht Tests der Desktop-Hülle und der portablen App. Von 143 Edge-Tests bestanden 141, einer wurde ausgelassen. Ein Tontest fiel bei drei parallelen Browsern aus und bestand danach fünfmal allein. Edge-Tests und Spieldurchläufe liefen am 31.12.2026 auf demselben Spielcode vor der Versionserhöhung. **Lokales Testpaket** ohne Browser-ZIP, die Spielerabnahme steht aus.

- **Gebäude:** Neue Modelle für alle Gebäude, mit Antrieben, die mechanisch zusammenpassen ([D-98](DECISIONS.md)).
- **Station und Werkzeuge:** Versorgungsstation und Feldwerkstatt sind neu gestaltet. Die Figur arbeitet mit Mini-Presslufthammer, Handbohrer und Kabelkassette ([D-108](DECISIONS.md)).
- **Siedlung und Ton:** Drei neue Wohnhäuser, eigene Töne für jedes Werkzeug ([D-109](DECISIONS.md)).
- **Zivilisation (Vorschau):** Unter „Neue Welt“ als Regelprofil wählbar. Siedler ziehen ans Werk und wollen versorgt werden. Einzelheiten stehen in den beiden Abschnitten darunter ([D-100 bis D-107](DECISIONS.md)).
- **Planeten:** Zwei Planeten lassen sich aus dem Hauptmenü besuchen. Gebaut wird dort nicht ([D-110](DECISIONS.md)).
- **Spielstände:** Alte Stände laden wie bisher. Neue Zivilisationswelten öffnen sich in älteren Versionen nicht.

Die portable App liegt in `desktop/out/0.12.0/IronFrontier-win32-x64` und ist mit beiden Planeten knapp 1 GB groß.

## Zweig zivilisation2 · Zivilisation, Runde 2 (Vorschau) · 27.12.2026

Bestanden haben Typecheck, Lint, 1.277 Vitest-Tests (23 übersprungen), 138 von 138 Edge-Tests, alle 4 Spieldurchläufe und der volle Durchlauf bis zum Reaktor. **Kein Release**, im Zweig `zivilisation2`, nicht in `main`. Die Spielerabnahme steht aus, Anleitung in [SPIELTEST](zivilisation/SPIELTEST.md).

Für neue Welten im Profil „Zivilisation“:
- **Rohstoffe:** Lagerstätten reichen für große Fabriken. Reiche Lager in der Ferne fördern schneller.
- **Siedlung:** Bedürfnisse kommen mit der Größe der Stadt. Neu sind Haushaltswaren, Haushaltsgeräte und Kleidung. Hub und Station nennen das nächste Bedürfnis und was es bringt.
- **Wärmepumpen (28.12.2026):** Ab „Programmierbare Steuerung“ fertigst du Wärmepumpen. Der Hub baut jede Minute eine ein. Jede heizt zehn Einwohner mit Strom statt Kohle ([D-105](DECISIONS.md)).
- **Lager:** Waren lassen sich in Mengen entnehmen und einlagern. Der Ausgang „Alle Waren“ gibt der nächsten Maschine, was sie braucht.
- **Nebenprodukte:** Schlacke, Rückstand und überzähliges Öl halten keine Anlage mehr an.
- **Warnungen:** Miner melden sich eine Stunde vor dem Ende ihres Vorkommens. Volle Vorräte sind keine Warnung mehr. Fehlt der Siedlung etwas, steht es als erste Warnung da ([D-107](DECISIONS.md)).
- **Fachkräfte (28.12.2026):** Sie fallen nur noch im Maß des Mangels aus, nicht mehr alle auf einmal.
- **Durchgangslager (28.12.2026):** Logistik I schaltet es frei.
- **Große Fabriken:** bis 8.192 statt 4.096 Gebäude.

Für alle Profile:
- **Einführung (28.12.2026):** In neuen Welten zeigt sie auf den nächsten Niederwald statt auf einen weit entfernten.
- **Reaktorkühlung (28.12.2026):** Kühlstationen bekommen Wasser vor allen anderen Abnehmern ([D-106](DECISIONS.md)).
- **Schneller:** Laufende Fabriken rechnen deutlich schneller. Das automatische Speichern ruckelt auf der Standardkarte nicht mehr.
- **Spielstände:** Alte Stände laden und spielen wie bisher, auch die der ersten Vorschau. Neue Zivilisationswelten öffnen sich in älteren Versionen nicht.

Regeln in [D-101 bis D-104](DECISIONS.md), angenommen.

## Zweig zivilisation · Regelprofil Zivilisation (Vorschau) · 27.12.2026

Bestanden haben Typecheck, Lint, 1.243 bestanden, 22 übersprungen und 138 von 138. **Kein Release**, nur lokale Commits im Zweig `zivilisation`. Die Spielerabnahme steht aus, Anleitung in [SPIELTEST](zivilisation/SPIELTEST.md).

- **Zivilisation:** Unter „Neue Welt“ wählbar. Nach zwei Forschungen kommen Siedler ans Werk. Sie brauchen jede Minute Kohle, Eisenstangen und Strom, später Nahrung, Wasser und Konsumgüter.
- **Fachkräfte:** Versorgte Einwohner schalten Forschung frei und machen sie schneller, bis doppelt so schnell.
- **Waren müssen ankommen:** Station und Forschung nehmen nur aus Lagern bis 16 m und aus dem Inventar. Schnellreise geht nur mit höchstens 50 Teilen im Inventar.
- **Erster LKW:** Aus Stahl und Kautschuk, er fährt mit Brennstoffkanistern aus dem Chemiewerk.
- **Energie:** Station und Statistik zeigen genutzte Leistung und Stufe 1. Kohlegeneratoren verbrennen Kanister, wenn die Kohle ausgeht, und warnen vorher.
- **Alle Profile:** Nach Phase C steht „Freies Spiel“ erst, wenn kein Auftrag mehr offen ist.
- **Spielstände:** Zivilisationsstände haben Inhaltsversion 25 und öffnen sich in älteren Versionen nicht. Alle anderen Stände laden und spielen wie bisher.

Regeln in [D-100](DECISIONS.md), vorgeschlagen.

## V0.11.5 · Schienen, Forschung und neue Startkarte · 24.12.2026

Bestanden haben Typecheck, Lint, Materialbilanz, 1.139 Vitest-Tests (22 übersprungen), 137 Edge-Tests, alle 4 Spieldurchläufe sowie je sieben Tests der Desktop-Hülle und der portablen App. **Lokales Testpaket** ohne Browser-ZIP, die Spielerabnahme steht aus.

- **Schienenverkehr:** Schienen lassen sich ab der Forschung „Frachtfahrzeuge“ walzen. Bisher brauchte „Schienenverkehr“ 40 Schienen, die es erst danach gab. Damit waren elf Forschungen, von der Regionalen Disposition bis zur Planetaren Koordination, nicht erreichbar.
- **Forschungsstation:** Fehlt eine Ware, die du noch nicht herstellen kannst, nennt die Station die Forschung dafür. Das betrifft „Netzspeicher“ und „Schienenverkehr“.
- **Neues Spiel:** Es startet auf einer erzeugten Karte mit 4 × 4 km, Hügeln, Fluss und endlichen Lagerstätten. Das Erzeugen dauert einige Sekunden, das Menü zeigt solange „Welt wird erzeugt …“. Gibt der Browser die Maus danach nicht frei, geht es im Pausenmenü mit „Fortsetzen“ weiter.
- **Feste Karte:** Die bisherige Karte mit unbegrenzten Lagerstätten startest du unter „Neue Welt“ mit **Feste Karte starten**. „Klassik“ läuft weiter dort.
- **Karte „Klein“:** „Neue Welt“ weist darauf hin, dass Eisen und Kohle knapp sind.
- **Spielstände:** Das Format ist unverändert, alte Stände laden. Ein Stand, in dem vor „Schienenverkehr“ schon Schienen gewalzt werden, lässt sich in 0.11.4 nicht öffnen.

Regeln in [D-99](DECISIONS.md), vorgeschlagen. Die portable App liegt in `desktop/out/0.11.5/IronFrontier-win32-x64`.

## V0.11.4 · Karte, Ton, Warnungen und Menüs · 24.12.2026

Bestanden haben Typecheck, Lint, Materialbilanz, 1.135 Vitest-Tests (22 übersprungen), 134 Edge-Tests, alle 4 Spieldurchläufe sowie je sieben Tests der Desktop-Hülle und der portablen App. **Lokales Testpaket** ohne Browser-ZIP, die Spielerabnahme steht aus.

- **Planetenkarte:** Norden liegt oben, wie in der Draufsicht. Bisher war die Karte gespiegelt. Klicks und Wegpunkte treffen weiter dieselbe Stelle, gespeicherte Wegpunkte bleiben gültig.
- **Menüs beim Ziehen:** Öffnest du beim Ziehen einer Linie oder Fläche ein Menü, endet das Ziehen. Beim Loslassen wird dahinter nichts mehr gebaut oder abgerissen.
- **Warnungen:** Biomasse- und Kohlegeneratoren sowie Kleinminer erscheinen in Warnungen und Maschinenliste.
- **Lampen:** Der Kleinminer hat eine Statuslampe. Bei erschöpfter Lagerstätte oder erreichter Fördergrenze warnt die Lampe des Miners, statt auszugehen.
- **Ton:** Kraftwerke, Pumpen und Kleinminer sind im Betrieb zu hören. Das Grundbrummen folgt dem Regler „Maschinen“.
- **Texte:** Die Last im Stromnetz trägt ihre Einheit. Bahnhöfe nennen Züge und den fehlenden zweiten Bahnhof. Unerkundete Regionen melden „noch unbekannt“. Der Importhinweis endet mit dem Spielstart. Der Startknopf heißt nur noch „Klassik“.
- **Baukatalog:** Er passt auch in ein 1024 Pixel breites Fenster.
- **Spielstände:** Das Format ist unverändert.

Regeln in [D-97](DECISIONS.md), angenommen. Die portable App liegt in `desktop/out/0.11.4/IronFrontier-win32-x64`.

## V0.11.3 · Spiel- und Logikfehler · 23.12.2026

Bestanden haben Typecheck, Lint, Materialbilanz, 1.131 Vitest-Tests (22 übersprungen), 133 Edge-Tests, alle 4 Spieldurchläufe sowie je sieben Tests der Desktop-Hülle und der portablen App. **Lokales Testpaket** ohne Browser-ZIP, die Spielerabnahme steht aus.

- **Speichern:** Umbau am Gleis bei fahrenden Zügen und Baugruppen mit zu vielen Reglern blockieren das Speichern nicht mehr. Das Spiel lehnt nur den Bau ab, der zwei Züge in denselben Abschnitt brächte, und nennt den Grund.
- **Lagerstätten:** Miner I und Handabbau holen aus reichen Lagern so viel, wie „förderbar“ anzeigt. Bisher verbrauchten sie je Stück immer zwei Einheiten.
- **Forschung:** Sie ruht, wenn die Forschungsstation vom Netz genommen ist.
- **Folgeauftrag „Sammeltransport“:** Er zählt auch Waren auf Band Mk2.
- **Messstelle und Regler:** Der Kleinminer zeigt seine Auslastung. Die Netzreserve steht im Industrieprofil in kW, Grenzen gehen bis 999.999.
- **Siedlung:** Lieferwege über Lifte und das Obergeschoss werden erkannt.
- **Material aus Lagern:** Im Industrieprofil nehmen auch Stromleitung und „Nachfüllen“ fehlendes Material aus Lagern bis 16 m.
- **Hinweise:** Fehlende Kühlung und abgeschaltete Reaktoren stehen mit Abhilfe in den Warnungen. Die Einführung erkennt auch Band Mk2 vor der Schmelze.
- **Spielstände:** Das Format ist unverändert, alte Stände laden. Stände aus 0.11.3 kann 0.11.2 in Einzelfällen ablehnen (D-96).

Regeln in [D-96](DECISIONS.md), angenommen. Die portable App liegt in `desktop/out/0.11.3/IronFrontier-win32-x64`.

## V0.11.2 · Start neuer Welten · 23.12.2026

Bestanden haben Typecheck, Lint, Materialbilanz, 1.115 Vitest-Tests (22 übersprungen), 133 Edge-Tests, alle 4 Spieldurchläufe sowie je sieben Tests der Desktop-Hülle und der portablen App. **Lokales Testpaket** ohne Browser-ZIP, die Spielerabnahme steht aus.

- **Startbereich:** In neuen Welten lässt sich im Umkreis von 24 Zellen (96 m) um den Start überall bauen. Bisher begann direkt an der Station die gesperrte Nordregion. Das gilt auch für begonnene Welten.
- **Regionssperre:** Gezogene Bänder, Rohre, Gleise und Wege halten die Sperre jetzt ein, bisher nur einzelne Klicks. Schon gebaute Strecken bleiben stehen. Die Meldung nennt die nötige Forschung.
- **Stromleitung:** Der Eintrag steht im Baukatalog direkt nach dem Strommast, auch in der Kategorie Energie und in der Suche.
- **Einführung:** Sie markiert nur noch Plätze, die ohne Beton bebaubar sind. Bei Bergstarts lag der markierte Platz teils am Hang.
- **Spielstände:** Das Format ist unverändert. Stände aus 0.11.0 bis 0.11.2 laden in allen drei Versionen.

Regeln in [D-95](DECISIONS.md), angenommen. Die portable App liegt in `desktop/out/0.11.2/IronFrontier-win32-x64`.

## V0.11.1 · Umgebungsgeräusche · 23.12.2026

Bestanden haben Typecheck, Lint, Materialbilanz, 1.099 Vitest-Tests (22 übersprungen), 132 Edge-Tests, alle 4 Spieldurchläufe sowie je sieben Tests der Desktop-Hülle und der portablen App. **Lokales Testpaket** ohne Browser-ZIP. Der Klang ist vom Auftraggeber abgenommen, die übrige Spielerabnahme steht aus.

- **Umgebung:** Der Wasserfall rauscht aus seiner Richtung, der Fluss plätschert, Wind weht in Böen. Am Tag rufen Vögel, nachts zirpen Grillen, im Wald rascheln Blätter. Wind und Tiere sind auf allen Karten zu hören, Fluss, See und Wasserfall nur dort, wo es sie gibt.
- **Regler:** „Umgebung“ in den Einstellungen regelt die neuen Geräusche.
- **Pause:** In Menüs ist jetzt alles still. Bisher liefen Maschinengeräusche in der Pause weiter.
- **Spielstände:** Das Format ist unverändert. Stände aus 0.11.0 und 0.11.1 laden in beiden Versionen.

Regeln in [D-94](DECISIONS.md), angenommen. Die portable App liegt in `desktop/out/0.11.1/IronFrontier-win32-x64`.

## V0.11.0 · Neues Aussehen, feste Berge, Wasserfall · 23.12.2026

Bestanden haben Typecheck, Lint, Materialbilanz, 1.095 Vitest-Tests (22 übersprungen), 130 Edge-Tests, alle 4 Spieldurchläufe sowie je sieben Tests der Desktop-Hülle und der portablen App. **Lokales Testpaket** ohne Browser-ZIP, die Spielerabnahme steht aus.

- **Aussehen:** Gebäude, Fahrzeuge, Startstation, Wohnhäuser, Erz und Landschaft sind neu gestaltet, mit Rauch über arbeitenden Schornsteinen und einem Planeten am Himmel. Das gilt auf allen Karten in den Profilen Mittel und Hoch. Unter Modellstil bleiben „Concept Atlas (bis 0.10.4)“ und „Klassisch“ wählbar, Profil Niedrig zeichnet weiter die einfacheren Modelle.
- **Feste Berge:** In neuen Welten bleiben Felsen und Felsbögen stehen. Sie sperren Bau, Schritt und Erkundungsfahrt; unter einem Bogen geht man durch. Alle Vorkommen bleiben erreichbar.
- **Wasserfall:** Am See neuer Welten fällt Wasser über eine Felswand. Er ist nur Bild, Pumpen arbeiten wie bisher.
- **Zielen:** Offene Bauten wie Strommast und Presse lassen sich als ganzer Körper anvisieren. Auf „Neue Welt“ liegen Ware, Statuslampen und bewegte Teile auf dem Gelände statt auf Höhe 0.
- **Spielstände:** Begonnene Welten laden unverändert, ohne feste Berge und ohne Wasserfall. Welten, die mit 0.11.0 neu angelegt werden, lassen sich in 0.10.4 und älter nicht laden.

Regeln in [D-90 bis D-93](DECISIONS.md), angenommen. Die portable App liegt in `desktop/out/0.11.0/IronFrontier-win32-x64`.

## V0.10.4 · Mehrere Spielstände · 22.12.2026

Bestanden haben Typecheck, Lint, Materialbilanz, 1.061 Vitest-Tests (22 übersprungen), 128 Edge-Tests, alle 4 Spieldurchläufe sowie je sieben Tests der Desktop-Hülle und der portablen App. **Lokales Testpaket** ohne Browser-ZIP, die Spielerabnahme steht aus.

- **Spielstände:** Jede neue Partie und jeder Import bekommt einen eigenen Platz, höchstens 20. „Spielstände“ im Hauptmenü und in der Pause lädt, benennt, exportiert und löscht sie. In der Pause lässt sich ein neuer Stand anlegen. „Fortsetzen“ lädt den zuletzt gespeicherten. Der bisherige Stand heißt „Spielstand 1“; ältere Versionen sehen nur ihn.
- **Neue Welt:** Am Start gibt es immer Eisen und Kupfer, das ohne Betonfundament erreichbar ist. Andere Startwerte lehnt das Spiel ab. Neu angeboten werden 99 (Tutorial), 65 und 135 (Klein), 33 und 73 (Standard). Begonnene Welten bleiben unverändert.

Regeln in [D-89](DECISIONS.md), angenommen. Die portable App liegt in `desktop/out/0.10.4/IronFrontier-win32-x64`.

## V0.10.3 · Speichern und Aufräumen · 22.12.2026

Bestanden haben Typecheck, Lint, Materialbilanz, 1.056 Vitest-Tests (22 übersprungen), 126 Edge-Tests, alle 4 Spieldurchläufe sowie je sieben Tests der Desktop-Hülle und der portablen App. **Lokales Testpaket** ohne Browser-ZIP, die Spielerabnahme steht aus.

- **Speichern:** Das automatische Speichern prüft den eigenen alten Stand nicht noch einmal. Das spart vor allem auf großen Karten Zeit.
- **Intern:** Speichern und Bauen/Abriss sind aus `game.ts` herausgelöst und einzeln getestet. An der Bedienung ändert sich nichts.

Regeln in [D-88](DECISIONS.md), angenommen. Die portable App liegt in `desktop/out/0.10.3/IronFrontier-win32-x64`.

## V0.10.2 · Abriss und Erkundung · 22.12.2026

Bestanden haben Typecheck, Lint, Materialbilanz, 1.047 Vitest-Tests (22 übersprungen), 126 Edge-Tests, alle 4 Spieldurchläufe sowie je sieben Tests der Desktop-Hülle und der portablen App. **Lokales Testpaket** ohne Browser-ZIP, die Spielerabnahme steht aus.

- **Abriss:** Der Rahmen und Strg+Z nehmen Bühnen samt Aufbau mit. Bei vollem Inventar nutzt der Rahmen im Industrieprofil nahe Lager.
- **Bauen:** Baulinien am Hang nennen auch den Beton für die Fundamente.
- **Erkundung:** Der Erkundungswagen fährt um neue Hindernisse herum. Ohne freien Weg endet die Fahrt mit einer Meldung. „Rückkehr anordnen“ direkt nach dem Start bricht das Spiel nicht mehr ab.
- **Speichern:** Ein unlesbarer Spielstand lässt sich im Hauptmenü exportieren.

Regeln in [D-87](DECISIONS.md), angenommen. Die portable App liegt in `desktop/out/0.10.2/IronFrontier-win32-x64`.

## V0.10.1 · Speichern und Bühnen · 22.12.2026

Bestanden haben Typecheck, Lint, Materialbilanz, 1.044 Vitest-Tests (22 übersprungen; der 10.000-Tick-Test für v14 nur einzeln, unter Last überschreitet er 20 s), 125 Edge-Tests, alle 4 Spieldurchläufe sowie je sieben Tests der Desktop-Hülle und der portablen App. **Lokales Testpaket** ohne Browser-ZIP, die Spielerabnahme steht aus.

- **Speichern:** Ausgelaufenes Öl unter einer Stahlbühne und Zielbestände über 2.400 am Frachtterminal blockieren das Speichern nicht mehr. Das Spiel speichert auch beim Pausieren und Schließen und in Menüs, in denen die Fabrik weiterläuft.
- **Bauen:** Kopierte Einstellungen landen beim Bau auf einer Bühne im neuen Gebäude.
- **Neue Welt:** Das Menü sagt, dass Eisen und Kohle auf der Tutorial-Karte nicht für eine ganze Partie reichen.

Regeln in [D-86](DECISIONS.md), angenommen. Die portable App liegt in `desktop/out/0.10.1/IronFrontier-win32-x64`.

## V0.10.0 · Living World · 22.12.2026

Bestanden haben Typecheck, Lint, Materialbilanz, 1.042 Vitest-Tests (22 übersprungen), 124 Edge-Tests, alle 4 Spieldurchläufe, 17 Review-Aufnahmen sowie je sechs Tests der Desktop-Hülle und der portablen App. **Lokales Testpaket:** Die unabhängige Prüfung von H01b bis H08 und die Spielerabnahme stehen aus. Die Entscheidungen D-82 und D-85 sind angenommen.

- **Neue Welt:** Im Hauptmenü wählst du Kartengröße, Regelprofil und Startwert. Tutorial misst 512 m, Klein 2 km und Standard 4 km Kantenlänge. Für jede Größe gibt es vier geprüfte Startwerte. Andere Startwerte prüft das Spiel vor dem Anlegen. „Neues Spiel“ und „Klassik“ starten weiter auf der bisherigen Karte.
- **Gelände:** Hügel, ein Fluss mit Furt, ein See und fünf Landschaften. An Hängen braucht ein Gebäude ein Betonfundament. Straßen, Gleise, Bänder und Rohre queren den Fluss an der Furt.
- **Lagerstätten:** Erz ist in neuen Welten endlich. Ferne Lager sind reicher als die am Start. Rohöl bleibt unbegrenzt.
- **Erkundung:** Unbekannte Flächen liegen im Nebel. Der Scanner ortet Lager in 160 m Umkreis, **G** nimmt eine Probe, ein Erkundungswagen fährt zu Wegpunkten.
- **Spielstände:** Alle bisherigen Stände laden unverändert. Neue Welten verwenden Schema 26 bis 29 und lassen sich in 0.9.14 nicht öffnen.

[Vorschau mit separatem Profil](../Vorschau-V0100.cmd) · [Browser-ZIP 0.10.0](https://github.com/Toeffer/IronFrontier/blob/78f7778/iron-frontier-web-0.10.0.zip)

Alle 110 Dateien in ZIP, `dist/` und `desktop/out/0.10.0/IronFrontier-win32-x64/resources/app/game` stimmen byteweise überein. Das ZIP hat SHA-256 `81978307c4764008a02da631ff3bfc71043d62a2a3cb23d4de7f612b88eba27c`. Der Offline-Cache `9a350ff1cf66955d016e` enthält 109 Einträge.

## V0.9.14 · Stabilität · 19.12.2026

Bestanden haben Typecheck, Lint, Materialbilanz, 872 Vitest-Tests (21 übersprungen), 108 Edge-Tests, beide Spieldurchläufe, 17 Review-Aufnahmen sowie je sechs Tests der Desktop-Hülle und der portablen App. Regeln, Rezepte, Energieparameter und Spielstandformat bleiben wie in 0.9.13. Die Entscheidung D-81 ist angenommen.

- **Speichergrenzen:** Ein Spielstand fasst höchstens 4.096 Bauwerke und 4.096 Stromleitungen. Der nächste Bau wird vor jeder Änderung abgelehnt, auch als Linie oder Baugruppe, mit Grund, Belegung und freiem Platz. Die Bauprüfung rechnet Lager und Puffer voll gefüllt, damit jeder gespeicherte Stand unter 5 MiB bleibt und wieder ladbar ist. In 0.9.13 ließ sich das 4.097. Band bauen, der Stand war danach nicht mehr ladbar.
- **Speichern:** Ein ungültiger Stand und ein gesperrter oder voller Browserspeicher werden getrennt gemeldet. Der letzte gültige Stand bleibt in beiden Fällen erhalten. Ein Export, den der Import ablehnen würde, heißt „RETTUNG-nicht-importierbar“.
- **Überlandleitungen:** Bezug, Abgabe und Auslastung erscheinen in der Einheit der Welt, im Industrieprofil also „Bezug 300 kW“ und „300 kW von 1 MW · 30 %“.
- **Dauertests:** Netzübertragung im Industrieprofil, zwei Siedlungen über 20 Spielminuten mit Laden zwischendurch und Netzausfall, Grenzfälle der Speichergrenzen.
- **Tag und Nacht:** Mittag und Mitternacht sind gleich schnell. Alle Leistungsziele sind erfüllt ([Messung](PERFORMANCE.md)).
- **Planung:** V0.10 heißt Living World. Der frühere Raumfahrtentwurf bleibt als Entwurf für 1.x erhalten.

[Vorschau mit separatem Profil](https://github.com/Toeffer/IronFrontier/blob/78f7778/Vorschau-V0914.cmd) · [Browser-ZIP 0.9.14](https://github.com/Toeffer/IronFrontier/blob/78f7778/iron-frontier-web-0.9.14.zip)

Alle 110 Dateien in ZIP, `dist/` und `desktop/out/0.9.14/IronFrontier-win32-x64/resources/app/game` stimmen byteweise überein. Das ZIP hat SHA-256 `2bb36cb2d01721c0ad6652e755f21a445d99d70f436ca85830fa47650b12df56`. Der Offline-Cache `31401466e08e574460db` enthält 109 Einträge.

## V0.9.13 · Restarbeiten · 18.12.2026

Bestanden haben Typecheck, Lint, 856 Vitest-Tests (20 übersprungen), 107 Edge-Tests, beide Spieldurchläufe, 17 Review-Aufnahmen sowie je sechs Tests der Desktop-Hülle und der portablen App. Regeln, Balance und Spielstandformat bleiben wie in 0.9.12. Die Entscheidung D-80 ist angenommen.

- **Warnzeile:** Unter Mission und Wegpunkt steht bei Warnungen „⚠ N Warnungen · größte Gruppe · M Karte“.
- **Ursache suchen** folgt jetzt auch Fluiden über Rohre und Tanks bis zur liefernden Anlage oder nennt die fehlende Zuleitung.
- **Handbohrer** erscheint in der Hand als eigener Bohrer mit drehender Spitze.
- **Geschosse:** Bühnenstützen und Wohnhäuser halten die Spielfigur auf, die Treppe ist nur über die Trittfläche begehbar. Freie Deckkanten tragen ein Geländer, der Förderlift zeigt seine Waren im Schacht, der Inspektor sieht über Lifte hinweg.
- **Blocksignale** leuchten rot, solange ein fahrender Zug ihren oder den angrenzenden Abschnitt belegt, sonst grün.
- **Optik:** Generator im Konzeptstil mit Sockel, Gehäuse und Tür, helleres Glas. Der Fluss aus dem Designpass folgt mit V0.10.

[Vorschau mit separatem Profil](https://github.com/Toeffer/IronFrontier/blob/78f7778/Vorschau-V0913.cmd) · [Browser-ZIP 0.9.13](https://github.com/Toeffer/IronFrontier/blob/78f7778/iron-frontier-web-0.9.13.zip)

Alle 110 Dateien in ZIP, `dist/` und `desktop/out/0.9.13/IronFrontier-win32-x64/resources/app/game` stimmen byteweise überein. Das ZIP hat SHA-256 `20900003ae66b429bb9aed6f1c0d3a3a789fbd3b15953b704075dc1bfece5f05`. Der Offline-Cache `17f5eb1a09d3c2ecb791` enthält 109 Einträge.

## V0.9.12 · Industrial Immersion · 18.12.2026

Bestanden haben Typecheck, Lint, 850 Vitest-Tests (20 übersprungen), 106 Edge-Tests, beide Spieldurchläufe, 17 Review-Aufnahmen sowie je sechs Tests der Desktop-Hülle und der portablen App. Regeln und Spielstandformat bleiben wie in 0.9.11. Die Entscheidung D-79 ist angenommen.

- **Betriebszustände:** Bewegte Teile laufen mit dem Arbeitsfortschritt. Stau lässt die gelbe Lampe langsam pulsieren, Stromausfall schaltet Glühen und Arbeitslicht ab und lässt die rote Lampe blinken. Montageanlage und Elektronikfertigung haben einen Greifarm, Kohlegeneratoren einen Lüfter.
- **Tagesverlauf:** Ein Tag dauert 24 Minuten. Die Nacht bleibt als helle blaue Stunde lesbar, arbeitende Maschinen werfen einen warmen Lichtschein auf den Boden. „Tageszeit: fest: Mittag“ in den Einstellungen hält den Mittag. ([Mittag](screenshots/v0912-mittag-1080.jpg) · [Abend](screenshots/v0912-abend-1080.jpg) · [Nacht](screenshots/v0912-nacht-1080.jpg))
- **Bearbeitete Flächen:** Kiesflächen um Maschinen, ausgefahrene Ränder an Straßen und Gleisen (Konzeptstil).
- **Klang:** Stau klopft leise, Stromausfall endet mit einem Abschaltton, fahrende Lkw und Züge sind in der Nähe zu hören, eine neue Warnung ruft kurz (höchstens alle 10 s).
- **Maßstab:** Treppen mit 25-cm-Stufen und Handlauf, Geländer 1,1 m, Türen 2,0 bis 2,1 m.

[Vorschau mit separatem Profil](https://github.com/Toeffer/IronFrontier/blob/78f7778/Vorschau-V0912.cmd) · [Browser-ZIP 0.9.12](https://github.com/Toeffer/IronFrontier/blob/78f7778/iron-frontier-web-0.9.12.zip)

Alle 110 Dateien in ZIP, `dist/` und `desktop/out/0.9.12/IronFrontier-win32-x64/resources/app/game` stimmen byteweise überein. Das ZIP hat SHA-256 `9db96758703fb99144b4ee9a0330cdfcf663a9821047a693b422593e600b1b22`. Der Offline-Cache `bfbd4413106f20995935` enthält 109 Einträge.

## V0.9.11 · Engineering Interface · 18.12.2026

Bestanden haben Typecheck, Lint, 840 Vitest-Tests (20 übersprungen), 105 Edge-Tests, beide Spieldurchläufe, 17 Review-Aufnahmen sowie je sechs Tests der Desktop-Hülle und der portablen App. Regeln und Spielstandformat bleiben wie in 0.9.10. Baugruppen mit Obergeschoss speichern Version 2, die ältere Builds nicht lesen. Die Entscheidung D-78 ist angenommen.

- **Katalogdetails:** Grundrissskizze mit Ein- und Ausgängen, Fluidanschlüssen und Vorderseite, „Drehen“ im Detail, dazu Größe, Strom, Anschlüsse und Freischaltung. Im Industrieprofil zählt „Fehlt“ die Lager bis 16 m mit. ([Bild](screenshots/v0911-katalog-1080.jpg))
- **Maschinenansicht:** Rezeptmaschinen als Fluss von Eingang über Prozess zu Ausgang, mit Pufferbalken, Zyklus, Ist/Soll-Auslastung und Leistung. ([Bild](screenshots/v0911-maschine-720.jpg))
- **Ursache suchen:** Folgt einer stehenden Maschine über Zulieferer, Abnehmer, Strom und Brennstoff bis zur Ursache, höchstens 16 Schritte, mit „Zeigen“ je Schritt.
- **Bauwerkzeuge:** Ein Band mit gehaltener Umschalttaste biegt einmal um die Ecke. Die Linienmeldung nennt die Bauarten. Baugruppen nehmen Geschoss 1 mit.
- **Karte:** M öffnet die Karte als eigene Ansicht mit Regionen, Layern und Wegpunkten links sowie Warnungen, Verkehr und Netzen rechts. Der aktive Wegpunkt steht als Lichtsäule in der Welt. ([Karte](screenshots/v0911-karte-1080.jpg) · [Lichtsäule](screenshots/v0911-lichtsaeule-720.jpg))

[Vorschau mit separatem Profil](https://github.com/Toeffer/IronFrontier/blob/78f7778/Vorschau-V0911.cmd) · [Browser-ZIP 0.9.11](https://github.com/Toeffer/IronFrontier/blob/78f7778/iron-frontier-web-0.9.11.zip)

Alle 110 Dateien in ZIP, `dist/` und `desktop/out/0.9.11/IronFrontier-win32-x64/resources/app/game` stimmen byteweise überein. Das ZIP hat SHA-256 `4e4dad6e702219e2548add2bbc0f8756eea5616805926c67eac79af702d992a8`. Der Offline-Cache `98096cf78287e7bf4eb6` enthält 109 Einträge.

## V0.9.10 · Industrial Rebalance · 18.12.2026

Bestanden haben Typecheck, Lint, die Prüfung der Materialbilanzen, 830 Vitest-Tests (20 übersprungen), 104 Edge-Tests, beide Spieldurchläufe, 17 Review-Aufnahmen sowie je sechs Tests der Desktop-Hülle und der portablen App. „Neues Spiel“ startet mit dem Regelprofil **Industrie** und schreibt Schema 25 mit Inhalt 24; diese Spielstände brauchen mindestens 0.9.10. Klassik-Spielstände (Schema 23) und bisherige Foundations-Spielstände (Schema 25, Inhalt 23) behalten ihre Regeln. Die Entscheidungen D-75 bis D-77 sind angenommen.

- **Materialsystem:** Ein Eisenbarren ergibt eine Platte oder fünf Stangen, ein Stahlträger braucht vier Stahlbarren. Nettomassen und Transportwerte sind getrennt. Die [Industriebilanz](MATERIALBILANZ_INDUSTRIE.md) rechnet alle Rezepte nach.
- **Spielbeginn:** Hammer und Meißel liefern 12 Erz pro Minute, der neue Handbohrer aus der Metallwerkbank 24. Die Einführung zeigt eine Materialcheckliste. Der neue Kleinminer fördert mit Biomasse 30 Erz pro Minute ohne Strom, der Miner I 60.
- **Energie in kW:** Biomassegenerator 250 kW, Kohlegenerator 1 MW, Reaktor 20 MW, Speicher 1 MWh bei 500 kW. Die erste Eisenlinie braucht 170 kW. Der Inspektor zeigt zusätzlich die Prozesswärme.
- **Bauversorgung:** Fehlendes Baumaterial kommt aus Lagern und dem neuen Handwagen bis 16 m um die Baustelle. Ein Abriss legt Überschuss dort ab. „Inventar einlagern“ leert das Inventar ins Lager.
- **Balance:** Den Vergleich mit den bisherigen Regeln zeigt der [Balancebericht](BALANCE_REPORT.md).

[Vorschau mit separatem Profil](https://github.com/Toeffer/IronFrontier/blob/78f7778/Vorschau-V0910.cmd) · [Browser-ZIP 0.9.10](https://github.com/Toeffer/IronFrontier/blob/78f7778/iron-frontier-web-0.9.10.zip)

Alle 110 Dateien in ZIP, `dist/` und `desktop/out/0.9.10/IronFrontier-win32-x64/resources/app/game` stimmen byteweise überein. Das ZIP hat SHA-256 `d560e91c9acef28d74219f3297c42949db9d0d67b22f3c1accf5bf9390599b92`. Der Offline-Cache `1562cc4f3e23d1cc387c` enthält 109 Einträge.

## V0.9.9 · Logistics, Exploration & Polish · 17.12.2026

Bestanden haben 795 Vitest-Tests (20 übersprungen), 102 Edge-Tests, beide Spieldurchläufe, 17 Review-Aufnahmen sowie je sechs Tests der Desktop-Hülle und der portablen App. Klassik-Spielstände bleiben bei Schema 23 und unverändert. Foundations-Spielstände bleiben bei Schema 25; mit Blocksignal oder Frachtterminal lassen sie sich erst ab 0.9.9 öffnen (D-74).

- **Blocksignale (nur Foundations):** Ein Signal ist ein Gleisstück mit Mast und teilt die Strecke in Abschnitte. Mehrere Züge teilen sich so eine Strecke: Folgezüge fahren einen Abschnitt hintereinander, Gegenverkehr wartet am Bahnsteig. Ohne Signal gilt die bisherige Regel: ein Zug je Strecke.
- **Frachtterminal (nur Foundations):** 3 × 3 groß, drei Ladeplätze und 3.600 Stück Lager, verbunden mit Frachtdepots per LKW-Strecke.
- **Ladung sichtbar:** LKW und Waggons fahren leer ohne Container.
- **Planetenkarte:** Layer für Strom, Warenfluss, Schienen, Vorkommen, Siedlung und Warnungen. Ein Klick setzt einen Wegpunkt; das HUD zeigt Richtung und Entfernung zum neuesten. Wegpunkte bleiben im Spielstand.
- **Siedlungen:** Lager, Weiler, Dorf und Kleinstadt je nach Einwohnerzahl, mit wachsenden Wohnhäusern um den Versorgungshub.

[Vorschau mit separatem Profil](https://github.com/Toeffer/IronFrontier/blob/78f7778/Vorschau-V099.cmd) · [Browser-ZIP 0.9.9](https://github.com/Toeffer/IronFrontier/blob/78f7778/iron-frontier-web-0.9.9.zip)

Alle 110 Dateien in ZIP, `dist/` und `desktop/out/0.9.9/IronFrontier-win32-x64/resources/app/game` stimmen byteweise überein. Das ZIP hat SHA-256 `af7b6ac36cdd9e26fa8c7a09f4ed4bc633bb4ce0bac30a7cd8e4b45d95cc82f4`. Der Offline-Cache `8af2adf3140c1969d3e7` enthält 109 Einträge.

## V0.9.8 · Factory Architecture · 17.12.2026

Bestanden haben 771 Vitest-Tests (20 übersprungen), 100 Edge-Tests, beide Spieldurchläufe, 17 Review-Aufnahmen sowie je sechs Tests der Desktop-Hülle und der portablen App. Klassik-Spielstände bleiben bei Schema 23 und unverändert. Neue Foundations-Spielstände schreiben Schema 25 und lassen sich mit älteren Versionen nicht öffnen (D-73).

- **Zweites Geschoss (nur Foundations):** Stahlbühnen tragen Geschoss 1 in 4 m Höhe. Darunter passen Bänder, Rohre, Ventile, Messstellen und Wände. Treppen führen hinauf, Wände sperren eine Zelle. Alles steht im Baukatalog unter **Bauwerk**.
- **Bauen oben:** Wer auf die Oberseite einer Bühne zielt, baut in Geschoss 1, auch als Linie. Miner, Pumpen, Verkehrs- und Siedlungsbauten bleiben am Boden.
- **Förderlift und Steigleitung:** Der Lift hebt Waren vom Boden in Geschoss 1; mit **C** senkt er sie ab. Die Steigleitung verbindet die Rohre beider Geschosse; die Pumpe rechnet die 4 m mit.
- **Draufsicht:** **H** blendet Bühnen und Geschoss 1 aus und wieder ein.
- **Modelle:** Im Konzeptstil haben jetzt alle Gebäude Modelle aus dem Bausatz (Gruppenmigration aus 0.9.7). Ausgenommen sind Straße, Gleis und Bahnübergang.

[Vorschau mit separatem Profil](https://github.com/Toeffer/IronFrontier/blob/78f7778/Vorschau-V098.cmd) · [Browser-ZIP 0.9.8](https://github.com/Toeffer/IronFrontier/blob/78f7778/iron-frontier-web-0.9.8.zip)

Alle 110 Dateien in ZIP, `dist/` und `desktop/out/0.9.8/IronFrontier-win32-x64/resources/app/game` stimmen byteweise überein. Das ZIP hat SHA-256 `eb12b9b19c263c04052a8b699f58947ece08deef12d37569eae40db128e6e311`. Der Offline-Cache `48ce6756ef136b90a5bb` enthält 109 Einträge.

## V0.9.7 · Frontier Visual Overhaul · 16.12.2026

Bestanden haben 757 Vitest-Tests (20 übersprungen), 97 Edge-Tests, beide Spieldurchläufe, 17 Review-Aufnahmen sowie je sechs Tests der Desktop-Hülle und der portablen App. Unter Last liefen einzelne Tests in ihr Zeitlimit und bestanden bei der Wiederholung. Spielregeln und Spielstände sind unverändert (D-72). Mit 1000 Gebäuden sinken die Draw Calls von 526 auf 289.

- **Materialien und Licht:** Im Konzeptstil haben Maschinen auf Medium und High Materialien mit Struktur, Glanz und Licht aus dem Himmelsverlauf. Low und der klassische Stil bleiben wie bisher.
- **Referenzmaschinen:** Miner, Schmelzer, Konstruktor, Lager und Generator sind neu gebaut. Bohrgestänge, Glut, Pressstempel und Schwungrad bewegen sich nur im Betrieb, ein Zeichen über der Lampe zeigt den Status. In den Foundations-Regeln steht neben der Versorgungsstation die Feldwerkstatt.
- **Landschaft:** Der Boden wechselt nach Höhe und Neigung zwischen Gras, Erde und Fels. Vorkommen sind in den Boden gemalt, Erzadern liegen halb im Boden. Felsen sind geschichtet, kleine Pflanzen erscheinen nur in der Nähe.
- **Wasser und Öl:** Teiche und Ölquellen sind rund, mit nassem Ufer, Schilf und Kieseln.
- **Geräusche:** Bis zu sechs Maschinen in der Nähe sind nach Abstand und Richtung zu hören. Ein Doppelton meldet eine Störung. Neue Regler „Maschinen“ und „Bedienung“ in den Einstellungen.

[Vorschau mit separatem Profil](https://github.com/Toeffer/IronFrontier/blob/78f7778/Vorschau-V097.cmd) · [Browser-ZIP 0.9.7](https://github.com/Toeffer/IronFrontier/blob/78f7778/iron-frontier-web-0.9.7.zip)

Alle 110 Dateien in ZIP, `dist/` und `desktop/out/0.9.7/IronFrontier-win32-x64/resources/app/game` stimmen byteweise überein. Das ZIP hat SHA-256 `100a1e512dbcce872cde6b90d40975386e45fa42f2da699b8fd903fe38c2df94`. Der Offline-Cache `91786bde746fdc0b26fa` enthält 109 Einträge.

## V0.9.6 · Construction & Interface · 15.12.2026

Bestanden haben 724 Vitest-Tests (20 übersprungen), 90 Edge-Tests, beide Spieldurchläufe sowie je sechs Tests der Desktop-Hülle und der portablen App. Für die Eisenlinie braucht der neue Bauablauf 14 statt 36 Bauaktionen. Spielregeln und Spielstände sind unverändert (D-71).

- **Baukatalog:** Mit B öffnet sich der Katalog mit Kategorien, Suche, Symbolen und Favoriten. Die Tasten 1 bis 0 lassen sich in den Einstellungen frei belegen.
- **Vorschau:** Eine ungültige Vorschau ist rot, zeigt ein X und nennt den Grund. Pfeile zeigen die Laufrichtung.
- **Linienbau:** Förderbänder, Rohre, Gleise und Fahrwege lassen sich durch Ziehen mit gedrückter Maustaste gerade verlegen. Die ganze Linie wird gebaut oder gar nicht, und eine abgelehnte Linie kostet nichts.
- **Kopieren:** Q übernimmt Gebäudeart und Einstellungen, Shift+Q überträgt die Einstellungen auf ein anderes Gebäude.
- **Sammelabriss und Rückgängig:** Im Abrissmodus wählst du ein Rechteck mit Vorschau. Strg+Z nimmt die letzte Bauaktion zurück, solange noch keine Ware geflossen ist.
- **Baugruppen:** Unter Baugruppen erfasst du einen Bereich, setzt ihn gedreht wieder ein, exportierst ihn als JSON und importierst ihn. Baugruppen liegen im Browser, nicht im Spielstand.
- **Inspektor:** Der Inspektor zeigt Soll und Ist pro Minute, den Grund eines Stillstands mit Hinweis sowie Zuführung und Abnahme mit „Zeigen“. Das Statistikmenü fasst Warnungen nach Ursache zusammen.

[Vorschau mit separatem Profil](https://github.com/Toeffer/IronFrontier/blob/78f7778/Vorschau-V096.cmd) · [Browser-ZIP 0.9.6](https://github.com/Toeffer/IronFrontier/blob/78f7778/iron-frontier-web-0.9.6.zip)

Alle 98 Dateien in ZIP, `dist/` und `desktop/out/0.9.6/IronFrontier-win32-x64/resources/app/game` stimmen byteweise überein. Das ZIP hat SHA-256 `2d53ae3a545fec00c3fd987a498ecd872abcd714531a54c3d54c20a5dc5503ff`. Der Offline-Cache `fe7af3b45778e1bedd84` enthält 97 Einträge.

## V0.9.5 · Industrial Foundations · 15.12.2026

668 bestandene Vitest-Tests, 71 bestandene Edge-Tests, beide Spieldurchläufe und je sechs Tests der Desktop-Hülle und der portablen App. Der neue Durchlauf erreichte den Miner nach 11 Minuten und 56 Sekunden. Die [persönliche Balanceprüfung](IMPLEMENTATION_STATUS.md) steht aus.

- „Neues Spiel“ beginnt mit leeren Taschen. Halte E am Eisenflöz oder an gelbgrünen Sträuchern. Mit Tab baust du die Feldwerkstatt aus. Stelle Holzkohle her und schmelze das erste Eisen.
- Über B baust du den Biomassegenerator und einen Mast. Fülle mit E Biomasse nach. Wähle im Baukatalog „Stromleitung“ und verbinde Generator und Verbraucher jeweils einzeln mit dem Mast. Rechtsklick beendet das Werkzeug.
- Förderbänder benötigen einen versorgten Antrieb. Schwere Gebäude kosten zusätzlichen Beton. Förderhöhe und Nutzlast beeinflussen den Durchsatz.
- Bestehende Spielstände und „Klassik · V0.9“ behalten ihre Spielregeln. Neue Spielstände erfordern V0.9.5. Vor dem Wechsel zwischen Partien kann man den Hauptslot über „JSON exportieren“ sichern.

[Vorschau mit separatem Profil](https://github.com/Toeffer/IronFrontier/blob/78f7778/Vorschau-V095.cmd) · [Browser-ZIP 0.9.5](https://github.com/Toeffer/IronFrontier/blob/78f7778/iron-frontier-web-0.9.5.zip) · [Einstieg mit Bildern](../README.md#neues-spiel-mit-handabbau)

Alle 98 Dateien in ZIP, `dist/` und `desktop/out/0.9.5/IronFrontier-win32-x64/resources/app/game` stimmen byteweise überein. Das ZIP hat SHA-256 `900a2280e4932fed0bf52f495d24221160a369255d3f2d35c3e443a974300d9a`. Der Offline-Cache `91cd68919113b4458c43` enthält 97 Einträge.

## V0.9.0 · Planetary Infrastructure

Release vom 14.12.2026, A bis D auf `main`. Die persönliche Spielerabnahme steht aus.

Das Offline-Update von 0.8.0 übernahm 523 Gebäude und 59 Fahrzeuge. 636 Vitest-Tests, 59 Edge-Tests und je sechs Tests der Desktop-Hülle und der portablen App bestanden. Das [Prüfprotokoll](IMPLEMENTATION_STATUS.md#v09-arbeitspakete) dokumentiert die Wiederholung der Desktop-Tests ohne parallelen Browserlauf und den Umfang der Spieldurchläufe.

Die 98 Spieldateien im [Browser-ZIP](https://github.com/Toeffer/IronFrontier/blob/78f7778/iron-frontier-web.zip), in `dist/` und in der Windows-App unter `desktop/out/0.9.0/IronFrontier-win32-x64` stimmen byteweise überein. Der Offline-Cache `98ac34ce5447381ec458` enthält 97 Einträge. Die SHA-256-Prüfsumme des ZIP lautet `bc57e52fd33dc9c1eae85f877736aaad12a5b28afc6259113c90ed35cb93e4c1`.

Der **Planetare Auftrag** startet nach dem Siedlungsauftrag in der Ostregion, sobald die Forschung **Planetare Koordination** und beide Versorgungshubs vorhanden sind. Versorge beide Siedlungen 20 volle Minuten mit Nahrung, Trinkwasser, Strom und Konsumgütern. Während dieser Zeit müssen drei Regionen über zwei verschiedene Verbindungen Waren oder Strom austauschen.

**M → Planetare Koordination** zeigt die gewerteten Minuten und Verbindungen. Bei Unterversorgung beginnt die Serie neu. Fehlt nur der Austausch, bleiben die letzten 19 Minuten erhalten. Nach dem Abschluss speichert das Spiel den Erfolg und bietet **Weiterspielen** an.

Schema 23 speichert die Serie und die Zeitpunkte des Austauschs. Vorhandene Stände bis Schema 22 laden ohne rückwirkende Wertung. Bewahre vor dem Wechsel eine exportierte Kopie für die bisherige Version auf. Für einen Test mit getrenntem Profil gibt es [Vorschau-V09.cmd](https://github.com/Toeffer/IronFrontier/blob/78f7778/Vorschau-V09.cmd) und einen [Spielstand zehn Sekunden vor dem Abschluss](../tests/fixtures/saves/v23-240-planetary-goal.json).

C4 ergänzt **Planetare Koordination**. Nach der Forschung zeigt **M** den Nachschubbedarf beider Siedlungen für 20 Minuten. Die Montageanlage packt Nahrung und Konsumgüter für eine gemeinsame Lieferung. Stelle am Zieldepot den Ausgang auf **Versorgungspaket** und verbinde ihn per Band mit dem Hub. Dieser öffnet das Paket, sobald Platz für beide Waren ist. Die Grafik lädt nur Anlagen in Regionen im oder nahe am Sichtbereich der Kamera. Produktion und Lieferungen laufen in allen Regionen weiter.

C3 ergänzt den regionalen Stromverbund. Nach „Planetares Netz“ lassen sich zwei Strommasten unterschiedlicher Regionen mit Netzmodulen und Kabeln verbinden. Die Karte zeigt Entfernung, Flussrichtung und Leistung. Jede Verbindung ist einzeln schaltbar. Schema 22 übernimmt ältere Spielstände ohne Überlandleitungen. Die kompaktere Bauleiste zeigt freigeschaltete Zifferntasten und die aktuelle Auswahl. **B** öffnet alle Bauoptionen.

C2 ergänzt den Produktionsplaner und das Regionalterminal auf der Planetenkarte. Ein Infrastrukturmodul ermöglicht den automatischen Nachschub zwischen zwei Regionen. Zielbestand, Zulauf und fehlende Waren stehen direkt bei der Strecke. Schema 21 speichert die Zielbestände. Die beiden Teststände zu C2 enthalten laufende Frachtfahrten.

Mit „Interregionaler Austausch“ lässt sich in der Nordregion eine zweite Siedlung gründen. Auf der Planetenkarte (M) stehen die Einwohner der beiden Regionen und fehlende Lieferstrecken. Jeder Hub verwaltet seine eigene Versorgung. Der Pionierauftrag bleibt bei der Ostregion. Schema 20 übernimmt alte Siedlungen in die Ostregion. Für eine Rückkehr zu 0.8.0 vor dem Import die bisherige JSON-Datei aufbewahren.

## Veröffentlichte Versionen

Versionsverlauf von Iron Frontier mit den damals ausgeführten Abnahmen. Aktueller Stand, Featurematrix und Planung stehen in [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md), Entscheidungen in [DECISIONS](DECISIONS.md).

| Version | Git-Commit | Inhalt |
|---|---|---|
| 0.1.0 = V0.1 | M0 `8b595c6` · M1 `fe30ecc` · M2 `3bdda5a` · M3 `36cbca4` · M4 `09602bd` · M5 `5b6102e` · M6 `4edd0de` · M7 `ae39085` | MVP: Welt, Bauen, zwei Produktionslinien, Lieferziel, Spielstände, Grafik, Offline-Release |
| 0.1.1–0.1.4 | kein eigener Commit, enthalten in `cf860f3` | Einführung, Förderstege, Draufsicht, Grafikstart-Reparatur, Gebäudemenüs, Rezeptwechsel |
| 0.2.0 = V0.2 | `cf860f3` | Drei Folgeaufträge, Zusammenführer, Durchgangslager, Save-Schema 2 |
| 0.3.0 = V0.3 | Vorbereitung `808bea6` · B `210119d` · C `6e0c4bc` · D `f232828` · E `9e96e39` · F `2c877b2` · G Release-Commit „V0.3 Paket G“ | Drei Industriephasen mit Leitfaden, Forschung, Kohle, Kalkstein, Stahl, Stromnetz, Motorenkette, Band Mk2, Statistik, Save-Schema 6 |
| 0.3.1 | `6910089` | Fehlendes Baumaterial wird mit Menge genannt, Esc schließt Menüs ohne Pause |
| 0.3.2 | `7f5910b` | Windows-Desktop-App als Hauptplattform (D-35), tragbares Release mit `IronFrontier.exe` |
| 0.4.0 = V0.4 | A `307d6eb` · B `c0a862d` · C `e730907` · D `7f69ae3` | Chemieindustrie mit Rohrnetzen, Ostregion, Raffinerie, Polymeranlage, Chemiewerk, Forschung, Fluidraten und abschließendem Chemieauftrag |
| 0.4.1 | `6b0f5f6` | Vollständige Produktionsbilanz für Fluide, medienreine Rückgewinnung und direkter Wiedereinstieg nach Desktop-Import |
| 0.5.0 = V0.5 | A `5c6eda8` · B `c7bdc46` · C `44e77f7` · D `f2a73fd` | Elektronik: Datenkatalog, Forschung und Vorkommen von Quarz und Seltenerderz (D-44), baubare Elektronikkette bis zum Computer mit Modellen (D-45), Messstelle und Regler mit Regelengine (D-46), Elektronikauftrag und erweiterter Planer (D-47) |
| 0.6.0 = V0.6 | A `ff003a8` · B `7a21f84` · C `f189710` · D `0253e60` | Regionale Logistik: Regionen, Frachtdepot, Frachtaufträge mit Reservierung und sicherer Rückgabe, V0.6-Daten, Save-Schema 9 (D-48); Fahrwege, Strecken, LKW mit Batterieverbrauch, Logistikkarte, Save-Schema 10 (D-49); Gleise, Bahnübergang, Güterbahnhof, Züge mit Blockreservierung und Fahrplan-Takt, Save-Schema 11 (D-50); Sollbedarf, Priorität und Lieferquote je Strecke, Save-Schema 12 (D-51) |
| 0.7.0 = V0.7 | A `9579be1` · B1 `4d19824` · B2 `53dc00c` · C1 `6f2a4f6` · C2 `2626022` · D `8dca19a` | Material- und Batterieketten, Reaktor mit Kühlung und Brennstofflogistik, Netzdiagnose und Energieauftrag |
| 0.7.2 | N1 `b5b6cf6` · N2 `356e9b4` · `3c7443c` | Netz-Vereinheitlichung: Funkversorgung als Ortsnetz mit Lastabwurf nach Priorität und Baureihenfolge, Strommasten mit Versorgungsfläche (D-57) |
| 0.7.1 | `a5c14d8` | Ein zweiter Funkgenerator versorgt mit, Gebäude lassen sich vom Netz nehmen statt abreißen (D-56) |
| 0.8.0 = V0.8 | A `891196f` · B1 `e9d9054` · B2 `d4a81f7` · C `c95a5c0` · D `1e109b4` | Pioniersiedlung, Versorgungsketten, Stadtplanung und Siedlungsauftrag |

## 0.8.0 – Siedlungen und Zivilisation

Der Versorgungshub gründet in der Ostregion eine Siedlung. Farm, Wasseraufbereitung, Nahrungsmittel- und Konsumgüterfabrik liefern über das Fabriknetz. Zwei Wohnmodule erhöhen die Kapazität auf 120 Plätze. Im Hub sind Bedarf, Vorrat, Restzeit und aktuelle Engpässe sichtbar. Stadtplanung erlaubt bedarfsgesteuerte Strecken und dringende Teillieferungen mit vorhandenen Fahrzeugen. Nach dem Energieauftrag und Ziviler Industrie schließt die Siedlung ihre Wertung mit zehn vollständig versorgten Minuten ab 100 Einwohnern ab.

Mit Schema 18 bleiben Bevölkerung, Vorräte, zugeordnete Strecken, dringende Fracht und Zielserie beim Neuladen erhalten. Das Offline-Upgrade von 0.7.2 auf 0.8.0 übernahm im Edge-Test 523 Gebäude und 59 Fahrzeuge aus einem älteren Spielstand.

Typecheck, Lint, 559 Vitest-Tests, 47 Edge-Tests und je vier Tests in Desktop-Hülle und portabler EXE bestanden. Vierzehn Fixture-Generatoren wurden beim regulären Testlauf übersprungen. Der automatisierte Lauf aus einem neuen Spiel erreichte das Basisziel in 6,4 Minuten. Die gesonderte Siedlungsprüfung baute den Betrieb ab 20 Einwohnern auf, speicherte während der Wertung und prüfte alle vier Engpassarten. [Screenshots](VISUAL_REVIEW.md)

Die 97 Dateien des damaligen Browser-ZIP stimmten byteweise mit dem Inhalt der portablen Windows-App und `dist/` überein. Offline-Cache `d01954e5f477759c9028`, SHA-256 `f0dee2568ef3d56033dfe11c1a3fadba030b43b611bd7c387deac6318f10be88`. Der Windows-Build liegt unter `desktop/out/0.8.0/IronFrontier-win32-x64`. Die persönliche Spielerabnahme steht aus. [Balancebericht](BALANCE_REPORT.md) · [Leistung](PERFORMANCE.md)

## 0.7.2 – Netz-Vereinheitlichung

Funk- und Leitungsnetz folgen jetzt einem Regelwerk (D-57). Funkgeneratoren bilden mit allen Verbrauchern in ihrer Reichweite ein Ortsnetz. Reicht die Leistung nicht, fallen Verbraucher einzeln aus: zuerst die mit der schlechteren Netzpriorität, bei gleicher Priorität die zuletzt gebauten. Netzpriorität und Netzanzeige gibt es jetzt auch für funkversorgte Gebäude; ein überlasteter Generator meldet „Überlast“.

Ein Strommast versorgt alle Gebäude in den 5 × 5 Feldern (20 m) um ihn, ohne eigene Leitung. Eine eigene Leitung geht vor, die Fläche geht vor der Funkversorgung. Liegt ein Gebäude in mehreren Flächen, gilt der älteste Mast. Bauvorschau und Mastmenü zeigen die Fläche, das Gebäudemenü nennt „über Mast m“.

**Alte Spielstände:** Sie werden auf Save-Schema 16 gehoben. Was im letzten Tick versorgt war, bleibt versorgt. Ein bisher funkversorgtes Gebäude in der Fläche eines Mastes gehört nach dem Laden zum Netz dieses Mastes. Hat dieses Netz keinen Generator, ist das Gebäude ohne Strom, bis ein Generator angeschlossen oder der Mast versetzt ist. Ein Reaktor in einer Mastfläche bleibt beim Kappen seiner Leitung am Netz.

Geprüft: Typecheck, Lint, Vitest 519/519 in 69 Dateien (zehn Fixture-Erzeuger übersprungen), Build (Cache `dc8d1f7f5bb487421c6d`, 95 Einträge), Edge-E2E 42/42, Spieldurchlauf 1/1 in 6,3 min, Desktop-Hülle 3/3 und portable EXE 3/3, Produktversion 0.7.2. Release-ZIP mit 96 Dateien, SHA-256 `65fae46423890a6ca89b24c4f4c859ab265fb40e5ab020e06926250aebf57d3f`; ZIP und tragbarer Ordner byteweise gleich mit `dist/`. Die Leistungsmessung entfällt für diese Regeländerung am Stromnetz.

Der portable Windows-Build liegt unter `desktop/out/0.7.2/IronFrontier-win32-x64`. Bild: [Mastfläche in der Bauvorschau](screenshots/v072-mastflaeche.jpg).

## 0.7.1 – Netzkorrektur

Befund aus dem Spieltest von 0.7.0: Ein zweiter Generator trug nicht zur Versorgung bei. Nach dem Bau der Forschungsstation lief keine Forschung, und jeder weitere Miner blieb ohne Strom. Ursache: Jeder Verbraucher hing fest am nächsten Generator im Umkreis, auch wenn dieser voll war. Jetzt nimmt ein Verbraucher den nächsten Generator in Reichweite, der noch Leistung frei hat. Nur wenn keiner frei ist, gilt die Überlast wie bisher (D-56).

Jedes Gebäude mit Strombedarf lässt sich im Gebäudemenü vom Netz nehmen und wieder anschließen. Es braucht dann keinen Strom und arbeitet nicht; Puffer, Rezept und Fortschritt bleiben erhalten. Der Spielstand speichert das (Schema 15).

Geprüft: Typecheck, Lint, Vitest 500/500 in 67 Dateien (acht Fixture-Erzeuger übersprungen), Build (Cache `b12131ae1cdf284895c7`, 95 Einträge), Edge-E2E 40/40, Spieldurchlauf 1/1 in 6,3 min, Desktop-Hülle 3/3 und portable EXE 3/3, Produktversion 0.7.1. Release-ZIP mit 96 Dateien, SHA-256 `04caf2cc5c71d03b2f6d58008275048d6be169937bb8e74dad5b15680463c4b1`; ZIP und tragbarer Ordner byteweise gleich mit `dist/`. Kein Benchmark: die Korrektur ändert nur die Stromzuordnung, nicht die Darstellung.

Der portable Windows-Build liegt unter `desktop/out/0.7.1/IronFrontier-win32-x64`.

## 0.7.0 – Advanced Energy & Materials

Der Energieauftrag liefert nach dem Elektronikauftrag 50 Legierungsmodule und 20 Batterien. Ein 20-minütiger Simulationslauf prüft Brennstoff und Kühlwasser, einen Kühlungsausfall und den Wiederanlauf. Die Netzansicht in der Produktionsstatistik zeigt Leistung, Last, Speicher, Prioritäten und Erzeuger.

Typecheck und Lint bestanden. Vitest besteht 488 Tests in 65 Dateien, acht Fixture-Erzeuger bleiben regulär übersprungen. Edge besteht 38 Browsertests, der Spieldurchlauf ab einem neuen Spiel dauert 6,4 Minuten. Die Desktop-Hülle und die portable EXE bestehen je drei Tests, einschließlich des Energieauftrags. Das echte Browser-Update von 0.6 auf 0.7 bewahrte 523 Gebäude und 59 Fahrzeuge beim Offline-Neustart. Die Leistungsmessung steht in [PERFORMANCE](PERFORMANCE.md).

Der portable Windows-Build liegt unter `desktop/out/0.7.0/IronFrontier-win32-x64`. Die 96 Dateien darin und im [Browser-ZIP](https://github.com/Toeffer/IronFrontier/blob/78f7778/iron-frontier-web.zip) wurden byteweise mit `dist/` verglichen. Offline-Cache `8bbe09416603e2a6ad12`, ZIP-SHA-256 `6d59d57b9f7bf31a4c8a823a6ae6681681c39489c7c3f962621effbe5a7cca2c`. Der menschliche Spieltest für V0.7 steht aus.

## 0.6.0 – Regional Logistics

Die Ostregion wird zur Partnerregion des Werks. Frachtdepots und Güterbahnhöfe führen Bestand, Reservierung und Mindestpuffer. LKW fahren über Fahrwege, Züge mit bis zu vier Waggons über Gleise, mit Blockreservierung und Fahrplan-Takt. Mit Regionaler Disposition bekommt jede Strecke einen Sollbedarf und eine Priorität. Depot-Inspektor und Logistikkarte (M) zeigen die Lieferquote der letzten 15 Minuten. Spielstände bis Schema 11 laden über die Migrationskette.

Der portable Windows-Build hat Produktversion 0.6.0 und liegt unter `desktop/out/0.6.0/IronFrontier-win32-x64`. Das [Release-ZIP](https://github.com/Toeffer/IronFrontier/blob/78f7778/iron-frontier-web.zip) enthält 95 Dateien. Sein Inhalt und die Spieldateien im tragbaren Ordner wurden byteweise gegen `dist/` geprüft. Offline-Cache `3d7acd99a34b331dee4f`, ZIP-SHA-256 `cf619b3d9cf6d1921db8c1fa4dd2f1e1b4baba6211aaad73c7cdcd2722993b1f`.

Geprüft: Typecheck, Lint, Vitest 437/437 in 56 Dateien, Build (Cache `3d7acd99a34b331dee4f`, 94 Cache-Einträge), Edge-E2E 33/33, Spieldurchlauf ab einem neuen Spiel 1/1 in 6,3 min, Desktop-Hülle 2/2 und portable EXE 2/2. Der Abnahmetest liefert über 15 simulierte Minuten Seltenerderz aus der Ostregion per LKW (Quote 100 %) und Stahlträger per Zug zurück (Quote 207 %), mit Neuladen in der Mitte und exakter Materialbilanz. Der menschliche Spieltest für V0.4 bis V0.6 steht aus. [Entwicklungsstand](IMPLEMENTATION_STATUS.md) · [Leistung](PERFORMANCE.md) · [Entscheidungen](DECISIONS.md)

## 0.5.0 – Electronics & Automation

Nach Industriechemie führt ein neuer Forschungszweig von Quarz und Seltenerderz über Silizium, Wafer und Halbleiter zu Leiterplatten, Prozessoren und Computern. Fünf neue Anlagen haben eigene Modelle. Mit Programmierbarer Steuerung kommen Messstelle und Regler dazu: Sie schalten Maschinen, Splitter-Routen und Eingänge von Zusammenführern nach Lagerbestand, Auslastung oder Netzreserve, mit Hysterese, Priorität und Handbetrieb. Nach dem Chemieauftrag nimmt die Station 100 Leiterplatten, 30 Computer und 10 Controller ab. Der Planer zeigt alternative Rezepte, Auslastung und Energiebedarf.

Der portable Windows-Build hat Produktversion 0.5.0 und liegt unter `desktop/out/0.5.0/IronFrontier-win32-x64`. Das [Release-ZIP](https://github.com/Toeffer/IronFrontier/blob/78f7778/iron-frontier-web.zip) enthält 94 Dateien. Sein Inhalt und die Spieldateien im tragbaren Ordner wurden byteweise gegen `dist/` geprüft. Offline-Cache `3d30555dc8f541123015`, ZIP-SHA-256 `23520fd74010df2a9aa05926342ba2f4f4c4768e0dd37179bbb1f48f88231c19`.

Geprüft: Typecheck, Lint, Vitest 351/351 in 45 Dateien, Build (Cache `3d30555dc8f541123015`, 93 Cache-Einträge), Edge-E2E 30/30, Spieldurchlauf ab einem neuen Spiel 1/1 in 6,3 min, Desktop-Hülle 2/2 und portable EXE 2/2. Spielstände bis Schema 7 laden über die Migrationskette; die neue Fixture hält eine laufende Elektronikfabrik mitten im Auftrag fest. Der menschliche Spieltest für V0.4 und V0.5 steht aus. [Entwicklungsstand](IMPLEMENTATION_STATUS.md) · [Leistung](PERFORMANCE.md) · [Entscheidungen D-44 bis D-47](DECISIONS.md)

## 0.4.1 – Stoffbilanz und Desktop-Import

Die Produktionsstatistik rechnet die tatsächliche Förderung ein und zeigt Saldo und Bestand je Fluid. Eine Rückgewinnung befüllt nur Tanks in einem kompatiblen Rohrnetz. Trennt ein Tankabriss das Netz, kann der leere Netzteil die Ware aufnehmen. In der Windows-App führt **Fortsetzen** nach einem Import direkt wieder ins Spiel.

Der portable Windows-Build hat Produktversion 0.4.1 und liegt unter `desktop/out/0.4.1/IronFrontier-win32-x64`. Das [Release-ZIP](https://github.com/Toeffer/IronFrontier/blob/78f7778/iron-frontier-web.zip) enthält 93 Dateien. Sein Inhalt und die Spieldateien im tragbaren Ordner wurden byteweise gegen `dist/` geprüft. Offline-Cache `f6e8d0f63c3cd6e5f42c`, ZIP-SHA-256 `ede83743ddc3a56aab3592205a4156f8505c951073b67a35fcdda90fab5af2ac`.

Das Browser-Upgrade von 0.4.0 auf 0.4.1 behielt im Test die Fabrik, Inventar, Forschung und Teillieferung von 40 Kunststoff und 15,5 L Brennstoff. Der Desktop-Test importiert denselben Spielstand über die Oberfläche und schließt den Auftrag unmittelbar über **Fortsetzen** ab. Der menschliche Spieltest für V0.4 steht aus.

## 0.4.0 – Chemical Industry

Die Versorgungsstation nimmt nach Industriechemie 100 Kunststoff, 50 Kautschuk und 100 L Brennstoff aus den Speziallagern ab. Tankfüllstände und Ventile sind am Modell ablesbar. Der Chemieauftrag lässt sich offline fortsetzen. Die neue Test-Fixture startet mitten in der Lieferung.

Der damalige tragbare Windows-Build liegt unter `desktop/out/0.4.0/IronFrontier-win32-x64` und hat Produktversion 0.4.0. Das ZIP aus Commit `7f69ae3` enthält 93 Dateien. Sein Inhalt und die Spieldateien im tragbaren Ordner wurden byteweise gegen den damaligen Produktionsbuild geprüft. Offline-Cache `336a0f9d1483ada9c8c7`, ZIP-SHA-256 `59c14331531b5f2bf0b6ea26423779d61a51445978cb5fc9fa2e5b25e867e436`.

Die Produktionsprüfung verarbeitet zehn simulierte Minuten lang alle sechs Chemie-Rezepte und bilanziert die Fluide je Sorte. Browser und portable EXE schließen den Auftrag aus einem vorhandenen Spielstand ab. Das echte Browser-Upgrade von 0.3.2 auf 0.4.0 behielt im Test Fabrik, Forschung, Inventar und Lieferstände nach einem Offline-Neustart. Die menschliche V0.4-Abnahme ist offen. [Entwicklungsstand](IMPLEMENTATION_STATUS.md) · [Leistung](PERFORMANCE.md)

## 0.1.0 – MVP (M0–M7)

### Abnahmebefehle für den Release 0.1.0

| Befehl | Ergebnis |
|---|---|
| `npm.cmd ci --offline --no-audit --no-fund` | 153 Pakete reproduzierbar aus dem Lockfile installiert. npm meldete den Supportstatus von ESLint 9 und einen Hinweis zum esbuild-Installationsskript. |
| `npm.cmd run typecheck`, `npm.cmd run lint` | Erfolgreich |
| `npm.cmd test` | 20 Tests in 8 Dateien bestanden. Die Fälle T01–T17 liegen in `tests/unit` und `tests/integration`. |
| `npm.cmd run build` | Statisches Release, 90 vorberechnete Cache-Einträge, zwei lokale WASM-Dateien. Cache-Version `38c20991a6f9fe545700`. |
| `npm.cmd run test:e2e` | 13/13 in Edge 158.0.4370.61, Windows, Headless |
| `$env:IRON_FRONTIER_BROWSER='chrome'` und `npm.cmd run test:e2e` | 13/13 in Chrome 150.0.7871.125, Windows, Headless |
| `npm.cmd run test:playthrough` | 1/1 in Edge. Frischer Start, ungültige Platzierung, Drehung, Werkbank, beide Linien, Stromausfall, Abriss, Save/Reload, alle drei Lieferprodukte und Weiterspielen. Die Spielrunde dauerte 6,7 Minuten. |
| `npm.cmd run benchmark` | 2/2 Messläufe abgeschlossen. Rohdaten, Zielabweichung und Gerätezuordnung in [PERFORMANCE.md](PERFORMANCE.md). |

Die beiden Browser starteten WebGL 2 und WebGPU. Beide luden lokale Spielstände nach einem Offline-Neustart unter `/fabrik/` mit beiden Renderern. Geprüft wurden außerdem die Wiederherstellung aus dem Backup, fehlerhafte Importe, gesperrte Datenbank, Export nach Grafikverlust, Fokusverlust und beide Fallbackpfade. Während eines parallelen Testlaufs überschritt der Szenenstart beim Backup-Test die ursprüngliche Wartezeit von fünf Sekunden. Der Test wartet jetzt auf das sichtbare Startmenü innerhalb des Grafikstart-Zeitbudgets. Die anschließenden vollständigen Läufe bestanden.

Das [Release-ZIP](https://github.com/Toeffer/IronFrontier/blob/78f7778/iron-frontier-web.zip) enthält 91 Dateien, einschließlich Service Worker und Lizenzen. Sämtliche entpackten Inhalte wurden mit `dist/` byteweise verglichen. SHA-256: `d6bc06cebf9ad62d923f48da6db7eb83744c74c6db73f70ffec40c238c60efa0`. Echte Browserbilder liegen unter [docs/screenshots](screenshots).

## M0 – Projektstart
npm ci --offline, Typecheck, ESLint, Vitest (1), Build und Edge-WebGL-2-Smoke (1) bestanden. Der Standardport war belegt, die Browserprüfung nutzt Port 43871. Node 24.18.0, npm 11.16.0. Der Prototyp liegt bytegleich in legacy. Renderer lädt beide Shaderübersetzer lokal. Weiter mit Welt, Bewegung und Fokusprüfung.


## M1 – Begehbare Welt
Terrain, Erz, Station, Randvegetation, Steuerung und Pause in src/core, rendering, player und app. Typecheck, Lint, 3 Unit-Tests, Build und 2 Edge-WebGL-2-Tests bestanden. Der Browsertest deckte eine fehlende Babylon-Renderer-Registrierung auf, jetzt korrigiert. Fokusverlust und Pointer Lock im Browser geprüft, Sprung, Kollision und Diagonaltempo im Unit-Test. WebGPU-Prüfung folgt mit Grafikprofilen. Nächste Schritte sind Bauprüfung, Inventar und Produktionssimulation.


## M2 – Bauen und Inventar
Katalog, Portrotationen, Kosten, Abriss, Baugeister, Grafiken, Erzabbau und Werkbank implementiert. Eingaben aus Menüs landen ausschließlich im Menü. Typecheck, ESLint, 7 Unit-Tests, Build und 3 WebGL-2-Browsertests bestanden. Beim Katalogtest wurde die normalisierte Leerzeichendarstellung des zugänglichen Buttonnamens korrigiert. Weiter mit deterministischen Transfers, Stromzuordnung und beiden Produktionslinien.


## M3 – Automatisierung
10-Hz-Fabrik mit 0,5-s-Transport, Snapshotreservierung, zwei Slots, Rundlaufverteiler, Generatorzuordnung und gepufferten Jobs. src/simulation/production.ts und tests/integration/production.test.ts sind die zentralen Einstiegspunkte. Typecheck, Lint, 14 Tests inklusive 6000-Tick-Durchsatz und 8000-Tick-Materialbilanz, Build sowie 3 Edge-Browsertests bestanden. Status und Rezepte sind bereits per E bedienbar. Nächste Schritte: Station, Tutorial und Lieferabnahme.


## M4 – Spielbares Lieferziel
Station, Lagerlieferungen in Teilmengen, Schichtbuch und Sandbox-Erfolg implementiert. Die frische Welt erfüllt den Auftrag im Integrationstest über reguläre Bau-, Rezept- und Lieferbefehle ohne Ressourceninjektion. Typecheck/Lint, 15 Tests, Build und 3 Browser-Smokes bestanden. Die zusätzliche Echtzeitabnahme per npm run test:playthrough läuft separat. Nächste Schritte: versionierter Spielstand, Backup und Importprüfung.


## M5 – Persistenz
Schema v1 validiert Ressourcen, Jobs, Weltzellen, Typen und IDs vor Übernahme. IndexedDB rotiert Hauptslot und letzte gültige Sicherung in einer Transaktion. Speichern alle 60 aktiven Sekunden, im Pausenmenü und vor dem Hauptmenü. Typecheck, Lint, 17 Tests, Build und 5 Edge-Tests bestanden, darunter JSON-Dateiexport/-import, abgewiesener Import, Fortsetzen und gesperrte Datenbank. Weiter mit lokalen Audioeffekten, Grafikprofilen und Benchmark.


## M6 – Grafik, Audio und Leistung
Eigene Maschinen, seitliche Wartungspaneele, Erzschilder, prozedurale Oberflächen und Himmel, Schatten, instanzierte Vegetation, interpolierte Waren, Antriebe und Betriebsleuchten. WebAudio startet nach Nutzereingabe. Profile und Diagnose sind im Menü. Typecheck/Lint, 19 Tests, Build und 8 Edge-Browsertests bestanden, WebGPU und WebGL 2 beide aktiv. Ein fehlendes WebGPU-Texturmodul wurde beim Gerätetest gefunden und ergänzt. Der M4-Echtzeitdurchlauf bestand in 6,4 Minuten. Erstes Benchmarkpaar mit Standardadapter rdna-2: 57,52 / 58,16 FPS bei 300 / 1.000 Gebäuden, keine verworfenen Ticks. WebGPU fordert nun high-performance an. Die korrigierte Draw-Call-Zählung und endgültigen Gerätewerte stehen in docs/PERFORMANCE.md. Weiter mit Offline-Paket, Unterpfadtest und finalem Spieldurchlauf.


## M7 – Lokaler MVP-Release
Die statische Auslieferung, der Offline-Cache und die Startanleitung sind fertig. Der Release liegt in dist/ und iron-frontier-web.zip. Die lokalen Abnahmen einschließlich der Schlusslieferung sind bestanden. Die drei offenen externen Abnahmen betreffen Ziel-GPU, menschlichen Erstspieltest und freigegebenes HTTPS-Hosting.

## 0.1.1 – Geführter Einstieg

Neue Spiele führen vom Mausrad über die Abrissübung bis zur ersten automatisch eingelagerten Eisenplatte. Die Führung erkennt verbundene Produktionswege anhand der vorhandenen Ports, Rezepte und Stromzuordnung. Zielmarkierungen und Entfernungen leiten durch die Welt. Im Abrissmodus zeigen Umrandung und Vorschau die Rückgabe und gegebenenfalls den fehlenden Inventarplatz.

Tutorialfortschritt und Übungsband werden als optionaler Block im bestehenden Speicherschema abgelegt. Vorhandene Spielstände bleiben ladbar und bieten die Einführung im Pausenmenü an. Der Zoom gilt pro Sitzung und ändert den Sichtwinkel in fünf Stufen zwischen 35° und 85°.

Typecheck, Lint, 24 Unit- und Integrationstests sowie der Produktionsbuild liefen erfolgreich. Edge bestand alle 14 Browsertests. Der neue Test bestand auch in Chrome. Er prüft den vollständigen Einstieg einschließlich Mausrad in Spiel und Menü, Reichweiten, Abriss, Fortsetzung der Übung, falscher Bandausrichtung und tatsächlich eingelagerter Platte.

`npm run test:playthrough` schloss in Edge die gesamte Lieferung über reguläre Eingaben ab. Der Lauf dauerte 6,3 Minuten und umfasste beide Produktionslinien, Stromausfall, Abriss und Neuladen des Spielstands.

Der aktualisierte Build läuft lokal auf Port 43971. Das [Release-ZIP](https://github.com/Toeffer/IronFrontier/blob/78f7778/iron-frontier-web.zip) enthält 91 byteweise gegen `dist/` geprüfte Dateien. Cache-Version `d59f72550446a3b025d9`. SHA-256 `ac9dc5a0a38e76511abe6167e3db839fd866ff36d4496ea25fcedb30ae6d3b30`.

## 0.1.2 – Warenübergabe und Draufsicht

Förderstege entstehen aus gültigen Nachbarports. Die Bauvorschau markiert passende Anschlüsse in Türkis und erklärt bei Fehlstellung, welche Anschlüsse aufeinandertreffen. Verbindungen werden beim Laden, Bauen und Abreißen aus den betroffenen Zellen bestimmt. Die Darstellung liest erfolgreiche Übergaben aus dem letzten Logistikintervall. So erreichen Waren sichtbar sowohl Bänder als auch Maschinen und Lager. Das Tutorial meldet die erste Erzlieferung des Miners.

Die senkrechte Übersichtskamera hat vier Maßstäbe und wird mit dem Mausrad oder V geöffnet. Die Maus bleibt für den Spielcursor erfasst. Der Bauradius und die Sichtlinie gehen von der Figur aus. WASD verschiebt die Karte, während die Position der Figur im bestehenden Spielstandformat gespeichert wird.

Typprüfung, Lint, 26 Unit- und Integrationstests und der Produktionsbuild waren erfolgreich. Alle 15 Edge-Browsertests bestanden. In Chrome bestanden die vier Prüfungen zu Draufsicht, Einführung und Spielständen. Der Rendertest prüft Lage und Abbau des Förderstegs sowie die Bewegung eines Eisenbarrens an der Grenze zwischen Schmelzer und Konstruktor.

Der vollständige Lieferlauf in Edge war nach 6,3 Minuten abgeschlossen. Er umfasst beide Linien, Stromausfall, Abriss, Fortsetzen und die Schlusslieferung. Die lokale Vorschau auf Port 43971 liefert den aktualisierten Build. Die 91 Dateien im [Release-ZIP](https://github.com/Toeffer/IronFrontier/blob/78f7778/iron-frontier-web.zip) wurden byteweise gegen `dist/` geprüft. Cache-Version `733ec095c1724a35491e`. SHA-256 `04a243529c74f9cad0de35280c84bf3719f55fdf2cd1c610323bee744d0c7417`.

Die 256-m-Draufsicht erreichte im Mittel 117,72 FPS bei 300 Gebäuden im Profil High und 177,12 FPS bei 1.000 Gebäuden im Profil Medium auf `rdna-2`. Beide Läufe verzeichneten 0 verworfene Ticks. Messaufbau und Rohdaten sind unter [PERFORMANCE](PERFORMANCE.md) dokumentiert.

## 0.1.3 – Grafikstart und Mauszeiger

Die Renderauflösung wird vor dem ersten Frame eingestellt. Der Grafikstart schließt den ersten Frame vollständig ab und prüft WebGPU-Fehler, bevor das Menü freigegeben wird. Im Automatikmodus führt ein bestätigter Fehler zum einmaligen Neuaufbau mit WebGL 2. In einem sichtbaren Chrome-Testfenster zeigten WebGPU und WebGL 2 die Welt beim Start und in der Draufsicht. Der zuvor beobachtete WebGPU-Fehler mit der freigegebenen Bildtextur trat in diesem Durchlauf nicht auf.

**Grafikstart reparieren** sichert die laufende Partie, prüft und aktiviert ein verfügbares Offline-Update und startet mit WebGL 2 und dem Profil Low. In einem separaten Chrome-Testprofil wurde die veröffentlichte Offline-Version 0.1.2 mit einer gebauten Fabrik auf 0.1.3 aktualisiert. Der anschließende Offline-Reparaturstart erhielt Gebäude und Inventar. Die Abnahme im ursprünglich betroffenen Chrome-Profil steht aus.

Das Fadenkreuz hat eine dunkle Kontur und einen hellen Mittelpunkt. Die Draufsicht verwendet einen beweglichen Pfeil. Pausenmenü und Grafikfehler geben den normalen Mauszeiger frei. Der Bildtest erkennt eine einfarbige Spielfläche auch bei sichtbarem HUD.

Typprüfung, Lint, 26 Unit- und Integrationstests, Produktionsbuild und jeweils 18 Browsertests in Edge und Chrome sind bestanden. Die Browserprüfungen decken den automatischen Wechsel bei einem simulierten WebGPU-Fehler, die Reparatur mit wartendem Offline-Update und den JSON-Export bei einem Speicherfehler ab.

Die lokale Vorschau auf Port 43971 liefert Version 0.1.3. Die 91 Dateien im [Release-ZIP](https://github.com/Toeffer/IronFrontier/blob/78f7778/iron-frontier-web.zip) stimmen byteweise mit `dist/` überein. Cache-Version `f6841eea3575897c3f9f`. SHA-256 `5b145637b3382fc73bd1aa95776530e55399b4d5c7bdc3921a0ec5f3d01e554f`.

## 0.1.4 – Gebäudemenüs, Rezeptwechsel und Mausbewegung

Esc führt vom Gebäudemenü direkt zur Spielfläche zurück. Bei fehlender Browserfreigabe erscheint dort eine Aufforderung zum Klicken. Die Freigabe und das erneute Erfassen des Zeigers werden nacheinander abgewickelt. Gehaltenes Esc löst einen einzelnen Wechsel aus. Mausbewegung mit gedrückter Radtaste bewegt die Figur mit bis zu 14 m/s. In der Draufsicht zieht die Radtaste die Karte.

Schmelzer und Konstruktor geben bei einem bestätigten Rezeptwechsel die Waren in beiden Puffern und die Zutaten des laufenden Auftrags an das Inventar zurück. Der Wechsel prüft den Platz vor der Buchung. Abbruch der Bestätigung und Platzmangel erhalten Auftrag, Puffer und Rezept. Im Simulationstest erfüllte derselbe Konstruktor nach der Umstellung den siebten Schichtbuchauftrag. Spielstände verwenden weiter Schema 1.

Die Einstellungen zeigen die aktive API und den vom Browser gemeldeten Adapter. Im isolierten Chrome-Test meldete Auto **WebGPU · amd · rdna-2**. WebGL 2 meldete **AMD Radeon 610M** über ANGLE und Direct3D 11. Die Adapterauswahl hängt von Browser und Betriebssystem ab.

Typprüfung, Lint, 27 Unit- und Integrationstests, Produktionsbuild, 20 Edge-Browsertests und sieben gezielte Chrome-Browsertests waren erfolgreich. Die Browserprüfungen decken den Rezeptwechsel während eines Auftrags, die Rückkehr zur Spielfläche per Esc bei fehlender Mausfreigabe und den Halt nach dem Loslassen der Radtaste ab.

Die lokale Vorschau auf Port 43971 liefert Version 0.1.4. Die 91 Dateien im [Release-ZIP](https://github.com/Toeffer/IronFrontier/blob/78f7778/iron-frontier-web.zip) stimmen byteweise mit `dist/` überein. Cache-Version `16af5a6c3291113417ca`. SHA-256 `0af9c5592e7301949c0e65788c81aa12dbc657c32a31081deb73225bde11cb09`.

## 0.2.0 – Folgeaufträge für die bestehende Fabrik

Der vollständige Edge-Spielverlauf auf dem Produktionsbuild 0.1.4 bestand vor dem Buildwechsel in 6,3 Minuten. Der lokale Rücksprungpunkt liegt in `.local/iron-frontier-0.1.4.zip`. Der dazugehörige Quellstand lässt sich aus Git-Basiscommit `ae390854e2b9382a16f6c618bf8b46a0eee5f468`, `.local/iron-frontier-0.1.4.patch` und dem pfadtreuen Archiv `.local/iron-frontier-0.1.4-extra.zip` wiederherstellen.

Die drei Folgeaufträge sind nach der ursprünglichen Schlusslieferung freiwillig an der Versorgungsstation verfügbar. Die Auftragsdaten stehen in `src/data/follow-up.ts`. Die Ausbauziele lesen laufende Maschinenaufträge und tatsächliche Warenübergaben. Erfüllte Ausbauziele und Freischaltungen bleiben dauerhaft gespeichert. Die eine Zelle große Zusammenführung bedient ihre Eingänge reihum. Das Durchgangslager puffert bis zu 100 Waren in Eingangsreihenfolge. Beide laufen ohne Strom. Save-Schema 2 speichert den Auftragsfortschritt, die Reihenfolge der Waren und die nächste Eingangsseite des Zusammenführers. Die Anwendung liest vorhandenes Schema 1 und übernimmt es beim Speichern.

Der vollständige Spielverlauf ab einem neuen Spiel bestand auch auf 0.2.0 in 6,3 Minuten in Edge. Die Integrationsprüfung spielt vom ursprünglichen Lieferauftrag bis zum Versandpuffer. Hinzu kommen Materialerhalt bei Rückstau und Abriss, fehlerhafte Importdaten sowie die animierte Übergabe an drei Zellgrenzen. Typprüfung, Lint, 32 Unit- und Integrationstests und der Produktionsbuild waren erfolgreich.

Die abschließende Browserabnahme bestand alle 21 Edge-Tests und fünf gezielte Chrome-Tests. Der Browserfall zu den Folgeaufträgen prüft einen abgeschlossenen V1-Testspielstand, eine offline fortgesetzte Teillieferung, beide Freischaltungen und den Abschluss im Schichtbuch. Er lief mit Edge/WebGL 2 und Chrome/WebGPU. Ein separater Chrome-Test wechselte auf derselben lokalen Adresse vom gesicherten 0.1.4-Release zu 0.2.0. Nach dem Schließen des alten Tabs aktivierte der Service Worker das Update. Der anschließende Offline-Start erhielt Gebäude, Inventar und Lieferstand.

Die lokale Vorschau auf Port 43971 liefert Version 0.2.0. Die 91 Dateien im [Release-ZIP](https://github.com/Toeffer/IronFrontier/blob/78f7778/iron-frontier-web.zip) stimmen byteweise mit `dist/` überein. Cache-Version `ffee141b102c8b4f7699`. SHA-256 `2310a7f81f61c1712b5f31b0fd69b49b3743e1ef382436c32c0ee3ce8e292e79`. Die Balance der Folgeaufträge ist für einen menschlichen Spieltest offen. Die RTX-Messung ist für einen späteren Ausbau zurückgestellt.

## 0.3.0 – Industrial Revolution (V0.3)

Nach der ursprünglichen Schlusslieferung folgen drei Phasen. Ein Leitfaden zeigt in jeder Phase den nächsten Schritt.
- **Phase A „Mechanisierung“:** Kohle und Kalkstein, Scanner, Forschungsstation, Beton und Koks.
- **Phase B „Industrialisierung“:** Stahlwerk mit Schlacke als Nebenprodukt, Stahlträger, Schrauben und Montageanlage für Rahmen.
- **Phase C „Elektromechanik“:** Kabelnetz mit Kohlegenerator und Strommasten, Motorenkette aus Kabel, Spulen, Rotor, Stator und Motor, Band Mk2 und der Stabilitätstest.
- Nach Phase C öffnet sich „Fabrik vollendet“, danach geht es im freien Spiel weiter.
- Alle 12 Forschungsknoten sind erforschbar. Die Produktionsstatistik (Taste P) zeigt 60-s- und 5-min-Fenster, Soll und Ist, Blockierungsgründe und einen Planer.
- Die Paketberichte stehen in [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md), die Entscheidungen D-17 bis D-34 in [DECISIONS](DECISIONS.md).

**Spielstände**
- Schema 1, 2, 4 und 5 werden über die Migrationskette auf Schema 6 gehoben. Die Fixtures liegen in `tests/fixtures/saves/`.
- Der Goldtest über 10.000 Ticks bestätigt, dass gespielte Stände von V0.2 unverändert weiterlaufen.
- Für das Update von 0.2.0 wurde ein Spielstand in Schema 2 mit dem 0.2.0-Release gespeichert, dann auf demselben Origin 0.3.0 ausgeliefert. Nach dem Schließen des alten Tabs aktivierte der Service Worker die neue Version. Gebäude, Inventar und Lieferstand blieben erhalten, und der Offline-Neustart gelang.

### Abnahmebefehle für den Release 0.3.0

| Befehl | Ergebnis |
|---|---|
| `npm.cmd run typecheck`, `npm.cmd run lint` | Erfolgreich |
| `npm.cmd test` | 198 Tests in 32 Dateien bestanden |
| `npm.cmd run build` | 90 vorberechnete Cache-Einträge, Cache-Version `6e1f2403a9747ee7f438` |
| `npm.cmd run test:e2e` | 24/24 in Edge, 24/24 in Chrome (`IRON_FRONTIER_BROWSER=chrome`) |
| `npm.cmd run test:playthrough` | 1/1 in Edge, frisches Spiel bis zum MVP-Lieferziel in 6,3 Minuten |
| `npm.cmd run benchmark` | Paket F, vier Läufe auf `rdna-2`, alle über 60 FPS (siehe [PERFORMANCE](PERFORMANCE.md)) |
| `npm.cmd run review` | Paket F, 16 Ansichten in `art/review/` (siehe [VISUAL_REVIEW](VISUAL_REVIEW.md)) |

Das [Release-ZIP](https://github.com/Toeffer/IronFrontier/blob/78f7778/iron-frontier-web.zip) enthält 91 Dateien. Alle Einträge stimmen byteweise mit `dist/` überein. SHA-256 `bab9715e7ed413a8e4c0f4e24d2af4b866686a3cb222bc5f39726cf128a9ee00`.

**Offen**
- Der menschliche Spieltest: Die Erstspielzeit von 3–5 h ist eine Hypothese. Die Startwerte sind nur rechnerisch geprüft (D-34, [BALANCE_REPORT](BALANCE_REPORT.md)).
- Die Messung auf der RTX 5060.
- Die Auslieferung über HTTPS.

## 0.3.1 – Korrekturen aus dem ersten Spieltest

Zwei Rückmeldungen des Auftraggebers vom 11.12.2026:
- **Fehlendes Baumaterial:** Bauhinweis und Meldung nennen jetzt die fehlenden Mengen, zum Beispiel „Baumaterial fehlt im Inventar: 6 × Kupferdraht“. Gebaut wird nur aus dem Inventar, Lager zählen nicht. Baukatalog (B), Auswahl über die Zifferntasten und die Bauschritte des Leitfadens zeigen die Fehlmenge ebenfalls. Stromleitungen melden fehlenden Kupferdraht genauso.
- **Esc in Menüs:** Esc schloss ein Menü und öffnete gleichzeitig die Pause. Danach reagierte die Maus erst nach einem Klick. Das Spiel nahm die Maus schon beim Drücken von Esc wieder auf, und der Browser gab sie für dieselbe Taste gleich wieder frei. Jetzt nimmt das Spiel die Maus erst beim Loslassen von Esc auf, ohne Klick. Hat dagegen der Browser selbst die Maus per Esc freigegeben (Pause aus dem Spiel heraus), verlangt er weiterhin einen Klick ins Spielfeld oder auf „Fortsetzen“.
- Der Browsertest `power-grid` erwartete „Leitung verlegt“, obwohl die Netzwarnung diese Meldung im nächsten Takt zu Recht ersetzen kann. Er akzeptiert jetzt beide Meldungen.

### Abnahmebefehle für den Release 0.3.1

| Befehl | Ergebnis |
|---|---|
| `npm.cmd run typecheck`, `npm.cmd run lint` | Erfolgreich |
| `npm.cmd test` | 201 Tests in 33 Dateien bestanden |
| `npm.cmd run build` | 90 vorberechnete Cache-Einträge, Cache-Version `f7f123c472ddc1cfdd47` |
| `npm.cmd run test:e2e` | 24/24 in Edge, 24/24 in Chrome (`IRON_FRONTIER_BROWSER=chrome`) |
| `npm.cmd run test:playthrough` | 1/1 in Edge, frisches Spiel bis zum MVP-Lieferziel in 6,3 Minuten |
| `npm.cmd run benchmark` | Lauf des Auftraggebers wieder auf `rdna-2`, nicht übernommen (siehe [PERFORMANCE](PERFORMANCE.md)) |

Im sichtbaren Edge geprüft: Baukatalog mit B öffnen, mit Esc schließen. Die Maus ist danach ohne Klick wieder im Spiel, eine Pause erscheint nicht. Die Tasten kamen dabei von Playwright. Ob sie die browsereigene Esc-Behandlung genauso durchlaufen wie eine echte Tastatur, ist offen. Die Bestätigung im eigenen Edge steht aus. Das Update von 0.2.0 auf 0.3.0 wurde für 0.3.1 nicht wiederholt, weil sich weder Service Worker noch Spielstand geändert haben.

Das [Release-ZIP](https://github.com/Toeffer/IronFrontier/blob/78f7778/iron-frontier-web.zip) enthält 91 Dateien. Alle Einträge stimmen byteweise mit `dist/` überein. SHA-256 `716a3d8d340233466f72025180aa0dedc1135aadeb1497ca38dc87b855c8d05e`.

Nachtrag vom selben Tag: Die Messung auf der RTX 5060 ist nachgeholt. `benchmark.config.ts` startet Edge dafür mit `--force_high_performance_gpu` (siehe [PERFORMANCE](PERFORMANCE.md)).

## 0.3.2 – Windows-Desktop-App

Seit D-35 ist die Windows-Desktop-App die Hauptplattform. Sie ist eine dünne Electron-Hülle um dasselbe Release, das auch im Browser läuft:
- Sie rendert auf Laptops mit zwei Grafikchips auf der starken Grafikkarte, ohne Einstellung durch den Spieler. Auf dem Zielgerät: WebGPU auf der RTX 5060 mit etwa 240 FPS.
- Esc schließt Menüs und die Pause ohne zusätzlichen Klick.
- Spielstände liegen unter `%APPDATA%\iron-frontier-desktop` und überstehen das Löschen von Browserdaten. Spielstände aus dem Browser ziehen per JSON-Export und Import um.
- Das Startmenü meldet „Desktop-App · Alle Dateien lokal“; einen Service Worker braucht die App nicht.
- Das tragbare Release entsteht mit `npm run package` in `desktop/` als Ordner `desktop\out\IronFrontier-win32-x64` mit `IronFrontier.exe` (etwa 362 MB, ohne Installer). Weitergegeben wird der ganze Ordner. Er liegt nicht im Repo.

### Abnahmebefehle für den Release 0.3.2

| Befehl | Ergebnis |
|---|---|
| `npm.cmd run typecheck`, `npm.cmd run lint` | Erfolgreich |
| `npm.cmd test` | 201 Tests in 33 Dateien bestanden |
| `npm.cmd run build` | 90 vorberechnete Cache-Einträge, Cache-Version `dab40eab8724482066cf` |
| `npm.cmd run test:e2e` | 24/24 in Edge, 24/24 in Chrome (`IRON_FRONTIER_BROWSER=chrome`) |
| `npm.cmd run test:playthrough` | 1/1 in Edge, frisches Spiel bis zum MVP-Lieferziel in 6,3 Minuten |
| `npm.cmd run package` in `desktop/` | `IronFrontier.exe` mit Dateiversion 0.3.2 |
| `npm.cmd run test:desktop` | 1/1 mit der Hülle aus `desktop/`, 1/1 mit `IronFrontier.exe` (`IRON_FRONTIER_DESKTOP_EXE`); beide meldeten „Aktive Grafik · WebGPU · nvidia · blackwell“ |

Geprüft wurde außerdem, dass die App nur Dateien aus dem Spielordner ausliefert, auch bei kodierten Pfaden und Laufwerksbuchstaben, und dass die Spielseite keine Node-Rechte hat. Esc und die Grafik hat der Auftraggeber im Prototyp mit echter Tastatur bestätigt.

Das [Release-ZIP](https://github.com/Toeffer/IronFrontier/blob/78f7778/iron-frontier-web.zip) für den Browser enthält 91 Dateien. Alle Einträge stimmen byteweise mit `dist/` überein. SHA-256 `ea1115ff91b8f5157d09797e80a2cdcbbec6a06761c378ca9b6b0e37ec948264`.

Der Auftraggeber meldete den Spieltest am 11.12.2026 als erfolgreich. Damit ist V0.3 abgenommen.

**Offen**
- Codesignatur, automatische Updates, Installer und ein eigenes Programmsymbol.
