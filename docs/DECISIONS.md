# Entscheidungen

Dieses Dokument präzisiert und korrigiert den Masterplan in `IRON_FRONTIER_MASTER_HANDOVER/` anhand des tatsächlichen Stands 0.2.0 (Commit `cf860f3`, auditiert am 10.12.2026). Widerspricht ein Plandokument diesem Dokument, gilt dieses Dokument.

Jede Entscheidung trägt einen Status:
- **festgelegt:** durch Code oder Spielstandkompatibilität erzwungen.
- **angenommen:** Vorschlag, vom Auftraggeber bestätigt.
- **vorgeschlagen:** Vorschlag aus der Umsetzung, die Bestätigung des Auftraggebers steht aus.

## D-01 Rangfolge der Dokumente · festgelegt

Es gilt diese Reihenfolge:
1. Anweisungen des Auftraggebers.
2. Dieses Dokument.
3. Die Spezifikation des aktiven Releases (derzeit V0.3).
4. Die gemeinsamen Designdokumente des Masterplans.
5. Die historische MVP-Spezifikation `IRON_FRONTIER_HANDOVER.md`. Sie ist der Regressionsmaßstab für das V0.1-Verhalten, kein Bauauftrag.

Der Planordner bleibt unter `IRON_FRONTIER_MASTER_HANDOVER/`. Unter `reference/` liegen der alte Handover und der HTML-Prototyp ein zweites Mal, bytegleich mit dem Hauptordner bzw. `legacy/`. Die Kopien bleiben wegen der relativen Verweise im Plan bestehen.

## D-02 V0.2 ist Version 0.2.0 · festgelegt

- V0.1 ist 0.1.0 (Commit `ae39085`, M7). V0.2 ist 0.2.0 (`cf860f3`). Die Zwischenstände 0.1.1–0.1.4 haben keine eigenen Commits.
- Releaseversion und Schemaversion sind unabhängig; aktuell gilt Schema 2.
- Paket A ist erledigt: Audit in `IMPLEMENTATION_STATUS.md` und echte Spielstände in `tests/fixtures/saves/` (Schema 1 aus `ae39085`, Schema 2 aus `cf860f3`). `tests/integration/save-fixtures.test.ts` prüft Laden, Migration, Stabilität und Determinismus.

## D-03 Neue Vorkommen dürfen alte Spielstände nicht ungültig machen · festgelegt

**Ist:** Die Vorkommen sind fest codiert (`src/core/terrain.ts`, `ore()`). Die Bauprüfung (`world.ts:114`) und die Ladeprüfung (`schema.ts:73`) verlangen beide: Miner nur auf Erz, alle anderen Gebäude nie auf Erz. Ein neues Kohle- oder Kalkfeld auf einer Zelle, die in einem alten Spielstand bebaut ist, würde diesen Spielstand beim Laden als „Baugrund“ ablehnen. Das wäre ein stiller Breaking Change.

**Entscheidung:**
- Vorkommen werden versionierte Daten. Das vorhandene Save-Feld `terrainVersion` steigt von 1 auf 2 und entspricht `worldGeneratorVersion` im Plan.
- Die Ladeprüfung lehnt andere Gebäude nur auf den V0.2-Feldern (Eisen, Kupfer) ab.
- Ein Bestandsgebäude auf einem neuen Vorkommen bleibt stehen. Das Vorkommen gilt dann als „verdeckt“: Der Scanner überspringt bebaute Zellen, nach dem Abriss ist es wieder nutzbar.
- Neue Platzierungen folgen weiter der strengen Regel.
- Je neuem Rohstoff entstehen mindestens zwei Felder an verschiedenen Orten außerhalb des Startbereichs um Station und Erzfelder.

**Test:** Der Migrationstest setzt in einer Kopie der Schema-2-Fixture Gebäude auf alle neuen Vorkommenszellen. Der Spielstand muss verlustfrei laden.

## D-04 Mehr Erz für die Motorenlinie · angenommen

**Ist:** Es gibt je 2 Eisen- und 2 Kupferzellen, ein Miner fördert 30/min. Damit sind höchstens 60 Eisenerz/min möglich. Die Referenzlinie aus `PRODUCTION_CHAINS.md` (5 Motoren/min) braucht genau 60 Eisenerz/min und lässt keine Reserve für Baumaterial, Forschung und Lieferziele.

**Entscheidung:** V0.3 ergänzt je ein weiter entferntes Eisen- und Kupferfeld mit mindestens 2 Zellen (Designregel 4: nah und knapp gegen fern und ergiebig). Das Pflichtziel von mindestens 1 Motor/min bleibt.

**Verworfene Alternative:** Eine Ausbaustufe für den Miner (P1).

## D-05 Zusammenführer und Durchgangslager wiederverwenden · festgelegt

**Ist:** `merger` und `buffer` gibt es seit 0.2.0.
- `merger` (Zusammenführer): 3 Eingänge, verteilt reihum, Cursor im Spielstand. Er kostet 3 P + 2 R, genau wie im Plan.
- `buffer` (Durchgangslager): FIFO mit 100 Plätzen.
- Beide werden über Folgeaufträge freigeschaltet.

**Entscheidung:**
- Der Plan-Eintrag `merger` meint dieses Gebäude; es gibt keine zweite Implementierung.
- Freischaltungen gelten je Gebäude oder Rezept und bleiben dauerhaft. Ein Inhalt ist frei, sobald irgendeine Quelle ihn freischaltet, egal ob Folgeauftrag oder Technologie.
- `logistics_1` schaltet den Zusammenführer frei, falls er noch gesperrt ist, dazu Lagerausgang und Filter.
- Die Migration erhält vorhandene Freischaltungen.

## D-06 Folgeaufträge bleiben freiwillige Nebenaufträge · angenommen

**Ist:** Nach der MVP-Lieferung bietet die Station drei Folgeaufträge an (`src/data/follow-up.ts`).

**Entscheidung:**
- Sie bleiben freiwillig und laufen parallel zu Phase A; Voraussetzung für Forschung sind sie nicht.
- Phase A beginnt nach der MVP-Lieferung. Migrierte Spielstände mit erfüllter Lieferung (`won`) steigen direkt in Phase A ein.

**Verworfene Alternative:** Die Folgeaufträge werden der Einstieg in Phase A, und die Forschungsstation öffnet erst danach.

## D-07 Lagerausgang standardmäßig aus · festgelegt

**Ist:** Das Lager hat keinen Ausgang (`world.ts`, `outputs()`). Bekäme jedes bestehende Lager beim Laden einen Ausgang, flössen Waren unbemerkt in angrenzende Bänder oder Maschinen.

**Entscheidung:**
- Der Ausgang liegt an der Vorderseite, in Drehrichtung.
- Er ist für migrierte und neu gebaute Lager zunächst „aus“. Der Spieler schaltet ihn im Lagermenü ein und wählt optional einen Warenfilter.
- Der Zustand wird mit dem Gebäude gespeichert (Schema 3).
- Die Kapazität bleibt 300.

## D-08 Lieferdepot ist die Versorgungsstation · angenommen

**Ist:** Lieferungen werden an der Station aus beliebigen Lagern gebucht (`objectives.ts`, `deliverFromStorage`).

**Entscheidung:** „Lieferdepot“ und „Projektdepot“ der Phasenziele nutzen diesen Mechanismus, mit getrennten Zählern je Ziel. In V0.3 gibt es kein neues Depotgebäude.

## D-09 Fundamente nach P1 · angenommen

**Ist:** Die bebaubare Fläche (Zellen 7–56, `buildable()`) ist vollständig eben. Ein Fundament als ebener Bauuntergrund hätte dort keine Funktion und verstieße gegen die Regel „kein dekorativer Katalog ohne Gameplay“.

**Entscheidung:** Fundamente wandern nach P1. Beton bleibt P0, nämlich als Baukosten für Koksofen, Kohlegenerator und Stahlwerk und als Zwischenziel von Phase A.

**Verworfene Alternative für P0:** Fundamente machen einen Ring von Randzellen bebaubar. Das ist ein echter Flächengewinn, verlangt aber eine Anpassung von Höhe, Kollision und Rendering.

## D-10 Band Mk2 mit 120/min · festgelegt (technisch)

**Ist:** Der Transfer läuft alle 5 Ticks (`production.ts`) mit 2 Slots und Snapshotregel. Das ergibt 60/min für Mk1; ein Maschinenport bewegt höchstens 1 Ware je Transferschritt.

**Entscheidung:**
- Mk2 behält die Snapshotregel und die 2 Slots, bekommt aber zusätzliche Transferphasen. Der Abstand wechselt zwischen 2 und 3 Ticks, im Mittel 2,5. Das ergibt 120/min.
- Ports an Mk2-Zellen folgen diesen Phasen. Am Übergang Mk1↔Mk2 begrenzt das langsamere Glied.
- Nachweis ist V0.3-Test T04: eingeschwungener Zustand, deterministisch, keine Mehrfachtransfers.

## D-11 Stromnetz neben der Funkversorgung · festgelegt

**Ist:** Ein Generator liefert 40 MW. Jeder Verbraucher hängt am nächsten Generator im Umkreis von 64 m, Überlast stoppt die ganze Gruppe (`power()`).

**Entscheidung:**
- Die Funkversorgung bleibt unverändert als Legacy- und Schwarzstartquelle.
- Das neue Netz besteht aus Masten mit 32 m Reichweite und expliziten Leitungen, Mast↔Mast oder Mast↔Gebäude. Der Spieler klickt Ende A, dann Ende B; jede Leitung kostet 1 Draht.
- Jeder Verbraucher hat höchstens eine Leitung. Mit Leitung gehört er zum Netz, das Vorrang vor Funk hat, und die UI zeigt den Wechsel. Ohne Leitung bleibt er bei der Funkversorgung.
- Netze sind Zusammenhangskomponenten und werden nicht mit Funkgruppen zusammengelegt.

## D-12 Schema 3 und Migrationskette · festgelegt

**Ist:** `decode()` liest Schema 1 und 2 über Verzweigungen in einer einzigen Funktion. `terrainVersion` und `seed` werden schon gespeichert, `contentVersion` fehlt.

**Entscheidung:**
- V0.3 schreibt Schema 3. Neu sind `contentVersion`, Forschungsstand, Netz, Lagerausgang und Gebäude mit mehreren Zellen; `terrainVersion` steigt auf 2.
- Gelesen wird über reine Migrationen 1→2→3 vor einer einzigen Validierung des aktuellen Schemas.
- Neuere, unbekannte Versionen werden weiter unverändert abgelehnt.
- Die Fixtures in `tests/fixtures/saves/` werden nie verändert, nur ergänzt.
- **Ergänzung (Paket B):** Jedes Paket, das das Speicherformat ändert, erhöht `schemaVersion` um eins und ergänzt eine reine Migration. So bleiben auch Spielstände aus Zwischenständen ladbar. Paket B schreibt Schema 3, neu ist nur `contentVersion`.
- `contentVersion` zählt den Datenkatalog: 1 ist der V0.2-Katalog, 2 der V0.3-Katalog aus Paket B. Ein Spielstand mit höherer Inhaltsversion wird abgelehnt. Ändert sich eine ID, braucht es eine Zuordnungstabelle in der Migration.
- `tests/fixtures/saves/golden-10000-ticks.json` hält den Zustand beider Fixtures nach 10.000 Ticks fest, aufgezeichnet mit dem Code von 0.2.0. Der Goldtest weist nach, dass sich das V0.2-Verhalten nicht ändert.

## D-13 Maschinenpuffer bleibt bei 20 je Warenart · festgelegt

`limits.buffer = 20` reicht für eine volle Charge jedes V0.3-Rezepts; die größte Menge je Eingangsart ist 4. Das Beispiel „40 je Typ“ aus dem Plan entfällt.

## D-14 Keine Welterweiterung in V0.3 · festgelegt

Bebaubar sind 50 × 50 Zellen (200 × 200 m), und der Benchmark lief mit 1.000 Gebäuden. Neue Vorkommen liegen innerhalb dieser Fläche (D-03). Seed und Geländeform bleiben unverändert.

## D-15 Der Miner bleibt universell · festgelegt

Der Miner fördert das Erz seiner Zelle (`production.ts`). Miner auf Kohle und Kalkstein sind deshalb baubar, sobald die Felder existieren. `coal_processing` schaltet nur Koksofen und Koksrezept frei.

## D-16 Prozedurale Modelle · festgelegt bis zur Tool-Freigabe

Blender ist auf diesem Rechner nicht installiert. V0.3-Modelle entstehen wie bisher prozedural in Babylon (`src/rendering/`). Ein GLB-Workflow folgt erst nach einer genehmigten Installation.

## D-17 Mehrzellengebäude und Ports · festgelegt

- Footprints sind quadratisch: 1×1 oder 2×2. Der Ankerpunkt ist die kleinste Ecke (x, z). Die Drehung ändert die belegten Zellen nicht, sondern dreht nur die Ports um die Mitte.
- Lokales System: u zeigt nach rechts, v nach vorn. Lokale Seite 0 ist vorn, 1 rechts, 2 hinten, 3 links. Die lokale Seite s zeigt in Weltrichtung (Drehung + s) mod 4, wie bei der 1×1-Konvention.
- Die Ports der 2×2-Gebäude stehen als Tabelle im Katalog (`portTable`):
  - **Stahlwerk:** zwei Eingänge hinten; Ausgänge vorn, links nur Stahlbarren, rechts nur Schlacke.
  - **Montageanlage:** drei Eingänge (hinten links, hinten rechts, links hinten); ein Ausgang vorn rechts.
- Jeder Eingang nimmt jede Zutat des eingestellten Rezepts an. Ein Ausgang mit Warenfilter gibt nur diese Ware ab, einer ohne Filter die erste vorhandene Ware in Katalogreihenfolge.
- Ein Gebäude gibt je Transferschritt höchstens eine Ware ab, wie bisher. Maschinenpuffer gelten je Warenart (D-13). Ein voller Nebenausgang blockiert den Jobstart, ohne dass Material verloren geht.
- Die alte 1×1-Konvention (`outputs`, `acceptsSide`) bleibt für alle V0.2-Gebäude unverändert.
- Die Stromreichweite wird von Footprint-Mitte zu Footprint-Mitte gemessen. Für 1×1-Gebäude ist das dasselbe wie bisher.

## D-18 V0.3-Katalog bleibt bis zur Forschung gesperrt · festgelegt

Paket B legt die 17 neuen Waren, 15 Rezepte sowie Koksofen, Stahlwerk und Montageanlage als Daten an. Jedes neue Rezept und Gebäude trägt die Tech-ID aus `TECHNOLOGY_TREE.md` als `unlock`.

Bis Paket D die Forschung liefert, gilt:
- `canBuild` und `canUseRecipe` sind für alles mit `unlock` falsch.
- Baukatalog, Werkbank und Maschinenmenü blenden gesperrte Inhalte aus. Das Inventar zeigt neue Waren erst ab einem Bestand.
- Spielstände mit gesperrten Gebäuden oder Rezepten werden abgelehnt.

Die vorhandenen Folgeauftrags-Freischaltungen bleiben unverändert (D-05).


## D-19 Forschung und Phasenrahmen kommen in Paket C · festgelegt

**Ist:** Der Plan legt die Forschung in Paket D. Die Abnahme von Paket C verlangt aber eine durchspielbare mechanische Phase. Deren Ziel (30 Beton, 15 Koks) braucht das Betonrezept (`civil_works`) und den Koksofen (`coal_processing`), also Forschung.

**Entscheidung:**
- Paket C liefert Forschung, Freischaltungen und Phase A.
- Paket D ergänzt Stahl, Netz und Phase B, Paket E die Elektromechanik und Phase C.
- Erforschbar sind nur Knoten, deren Inhalte schon existieren. In Paket C sind das `surveying`, `civil_works`, `logistics_1` und `coal_processing`. Die übrigen Knoten zeigt das Forschungsmenü als „in Vorbereitung“.

## D-20 Forschung · festgelegt

- **Forschungsstation:** `research_lab`, 1×1, 10 P + 8 R + 10 W, 4 MW. Sie ist ab der erfüllten MVP-Lieferung baubar, also mit Beginn von Phase A (D-06).
- **Ablauf:** Es läuft höchstens eine Forschung zugleich, für die ganze Welt. Der Spieler startet sie im Menü einer Forschungsstation.
- **Kosten:** Sie werden beim Start atomar gebucht, zuerst aus dem Inventar, dann aus den Lagern in ID-Reihenfolge, wie bei der Lieferung (D-08). Fehlt etwas, nennt das Menü die Fehlmengen. Den Forschungspuffer aus dem Plan gibt es nicht.
- **Fortschritt:** Die Forschung schreitet um 1 je Tick voran, solange mindestens eine Forschungsstation Strom hat; sonst pausiert sie. Die Dauer beträgt Sekunden × 10 Ticks.
- **Abbruch und Abriss:** Einen Abbruch gibt es in V0.3 nicht. Wird die letzte Station abgerissen, pausiert die Forschung, die Kosten bleiben gebucht.
- **Ergebnis:** Abgeschlossene Knoten bilden eine dauerhafte, nur wachsende Liste. `base_industry` gilt als erforscht. Inhalte sind frei, sobald irgendeine Quelle sie freischaltet (D-05). `logistics_1` schaltet also den Zusammenführer frei, auch ohne Folgeauftrag.
- **Daten:** Der Forschungsgraph steht als Daten in `src/data/tech.ts`. Ein Test prüft eindeutige IDs, existierende Voraussetzungen, Kreisfreiheit und existierende Freischaltziele.

## D-21 Phase A · festgelegt

- Nach der MVP-Lieferung ist Phase A „Mechanisierung“ aktiv. Migrierte Spielstände mit erfüllter Lieferung steigen direkt ein.
- **Ziel:** 30 Beton und 15 Koks, an der Station aus den Lagern geliefert (D-08). Das Ziel hat einen eigenen Zähler, getrennt von Forschung und Folgeaufträgen; die UI zeigt den Restbedarf.
- **Folgeaufträge:** Sie laufen parallel weiter (D-06).
- **Nach Phase A:** Die Station meldet, dass Phase B mit dem nächsten Ausbau folgt (Paket D).

## D-22 Lagerausgang und Scanner · festgelegt

**Lagerausgang (D-07):**
- Jedes Lager hat das Feld `outlet` mit drei Werten:
  - `null`: geschlossen, Standard und Migrationswert.
  - `'all'`: gibt die erste vorhandene Ware in Katalogreihenfolge ab.
  - Eine Ware als Filter: gibt nur diese Ware ab.
- Der Ausgang liegt vorn, in Drehrichtung. Er gibt höchstens eine Ware je Transferschritt ab, wie jedes Gebäude.
- Umstellen lässt er sich erst nach `logistics_1`.

**Scanner:**
- Er wird mit `surveying` verfügbar.
- Die HUD-Zeile nennt je Rohstoff die Richtung und die Entfernung vom Spieler zur nächsten freien Vorkommenszelle; Norden ist +z. Sind alle Zellen eines Rohstoffs bebaut, steht dort „belegt“. Die Reichweite ist die ganze Karte.
- Auch ohne Scanner sind alle Vorkommen im Gelände sichtbar und von Hand abbaubar.

**Speicherformat:** Schema 4 ergänzt den Forschungsstand, die laufende Forschung, den Phasenfortschritt und `outlet` (D-12).

## D-23 Die Montageanlage kommt in Paket D · festgelegt

**Ist:** Der Plan legt die Montageanlage in Paket E. Das Ziel von Phase B (20 Rahmen) braucht aber das Rezept „Rahmen montieren“, und das läuft nur in der Montageanlage.

**Entscheidung:**
- Paket D macht `power_grid`, `steelmaking`, `advanced_fabrication`, `process_recovery` und `assembly` erforschbar und liefert Phase B.
- `assembly` bringt die Montageanlage und „Rahmen montieren“. Die übrigen Montagerezepte kommen mit `industrial_electrics`.
- Paket E liefert `industrial_electrics`, `logistics_2` (Band Mk2), `industrial_mastery`, die Statistik und Phase C.

## D-24 Kohlegenerator, Strommast und Leitung · festgelegt (technisch)

Präzisiert D-11.

**Gebäude:**
- **Kohlegenerator** (`coal_generator`): 1×1, 12 P + 8 R + 10 W + 4 B, liefert 40 MW. Er nimmt Kohle hinten an, wie jede 1×1-Maschine, und hat keinen Ausgang. Sein Brennstoffpuffer fasst 30 Kohle.
- **Strommast** (`power_pole`): 1×1, 2 R + 2 W, ohne Warenanschlüsse.
- Beide schaltet `power_grid` frei.

**Leitung:**
- Eine Leitung verbindet zwei Gebäude. Ein Ende ist immer ein Strommast. Das andere ist ein Strommast, ein Kohlegenerator oder ein Verbraucher, also ein Gebäude mit Stromlast.
- Funkgeneratoren lassen sich nicht anschließen.
- Die Leitung ist höchstens 32 m lang, gemessen von Footprint-Mitte zu Footprint-Mitte.
- Ein Strommast trägt beliebig viele Leitungen, jedes andere Gebäude höchstens eine.
- Jede Leitung kostet 1 Kupferdraht. Beim Trennen und beim Abriss eines Endes kommt der Draht zurück; das Abrissangebot zählt ihn mit.

**Netz und Brennstoff:**
- Ein Netz ist eine Zusammenhangskomponente aus Leitungen.
- **Last:** Sie ist die installierte Last, also die Summe der Stromlasten aller Verbraucher im Netz, ob sie gerade arbeiten oder nicht.
- **Leistung:** 40 MW je Kohlegenerator, der noch brennt oder Kohle im Puffer hat.
- **Betrieb:** Vor der Produktion jedes Ticks läuft ein Netz, wenn die Last über 0 liegt und die Leistung nicht übersteigt.
- **Verbrauch:** Bei laufendem Netz nimmt jeder gezählte Generator, dessen Brennzähler 0 ist, 1 Kohle aus dem Puffer und setzt den Zähler auf 100. Danach sinkt der Zähler jedes gezählten Generators um 1.
  - Eine Kohle brennt also 100 Ticks (10 s), das sind 6 Kohle je Minute.
  - Ein Netz ohne Last oder mit Überlast verbraucht nichts.
- Verbraucher mit Leitung bekommen Strom nur aus ihrem Netz; das Netz hat Vorrang vor der Funkversorgung. Verbraucher ohne Leitung bleiben bei der Funkversorgung.

**Start:**
- **Notstart:** Im Menü des Generators füllt der Spieler Kohle aus dem Inventar nach, bis zu 30 Stück.
- **Schwarzstart:** Ein Kohle-Miner an der Funkversorgung beliefert den Generator über ein Band.

**Speicherformat:** Schema 5 ergänzt die Leitungsliste und den Brennzähler der Kohlegeneratoren. `contentVersion` steigt auf 4.

## D-25 Phase B · festgelegt

- Nach Phase A ist Phase B „Industrialisierung“ aktiv. Spielstände mit abgeschlossener Phase A steigen direkt ein.
- **Ziel:** 20 Rahmen und 30 Stahlträger, an der Station aus den Lagern geliefert. Das Ziel hat einen eigenen Zähler wie in Phase A (D-21).
- **Nach Phase B:** Die Station meldet, dass Phase C mit dem nächsten Ausbau folgt (Paket E).

## D-26 Die Werkbank fertigt nur Schmelzer- und Konstruktorrezepte · angenommen

**Ist:** Die Werkbank bietet jedes freigeschaltete Rezept an. Stahl, Koks und Rahmen ließen sich damit ohne Koksofen, Stahlwerk und Montageanlage von Hand herstellen, und Phase B bräuchte keine Fabrik.

**Entscheidung:** Die Werkbank zeigt nur Rezepte von Schmelzer und Konstruktor. Koks, Stahl und Rahmen entstehen nur in ihrer Maschine.

## D-27 Band Mk2 · festgelegt (technisch)

Präzisiert D-10.

**Gebäude:** `belt_mk2` (Band Mk2) und `curve_mk2` (Kurvenband Mk2), 1×1, je 1 Stahlplatte, freigeschaltet durch `logistics_2`. Beide haben 2 Slots wie Mk1; die Kurve hat eine Richtung wie das Kurvenband.

**Takt:**
- Die Haupt-Transferphase läuft wie bisher bei Tick mod 5 = 0. Eine Zusatzphase läuft bei Tick mod 5 = 2. Der Abstand ist also abwechselnd 2 und 3 Ticks, im Mittel 2,5.
- In der Zusatzphase bewegen sich nur Mk2-Bänder (innerer Slotwechsel und Abgabe) und Abgaben in ein Mk2-Band, außer von einem Mk1-Band. Mk1-Bänder ruhen.
- Snapshot- und Reservierungsregel gelten in jeder Phase einzeln. Eine Ware bewegt sich je Phase höchstens um ein Feld.

**Folge:** Mk1 fördert 60/min, Mk2 120/min. Am Übergang begrenzt das langsamere Glied. Maschinen, Splitter und Lagerausgänge geben an ein Mk2-Band bis zu 120/min ab.

**Speicherformat:** neue Gebäudearten, `contentVersion` 5.

## D-28 Produktionsstatistik und Planer · angenommen

**Ist:** `TECHNOLOGY_TREE.md` nennt die Statistik als Freischaltung von `industrial_mastery`, dem letzten Knoten. Dort nützt sie nicht mehr, und der Stabilitätstest von Phase C braucht sie vorher.

**Entscheidung:** Statistik und Planer sind von Anfang an verfügbar, über Taste P und das Pausemenü.

**Statistik:**
- Grundlage ist ein Ledger der abgeschlossenen Aufträge der letzten 5 Minuten: Tick, Gebäude, Ausgabe, verbrauchte Eingabe. Es wird nicht gespeichert. Nach dem Laden und beim Spielstart zeigen die Fenster „Anlauf“, bis sie einmal voll beobachtet sind. In den ersten 10 Sekunden zeigt die Statistik noch keine gemessenen Raten („–“), weil ein einzelner Auftrag sonst als Hunderte pro Minute erschiene.
- Fenster 60 s und 5 min, jeweils als Rate pro Minute.
  - Je Ware: erzeugt und verbraucht.
  - Je Rezept: Zahl der Maschinen, Sollrate (Maschinen × Nennrate), Istrate, Zustände.
  - Je Maschine: Zustand mit Blockierungsgrund, Strom, Eingangs- und Ausgangspuffer, Istrate.
- Filter nach Maschinenart und nach Ware.
- Blockierungsgründe: „Kein Strom“, „Rezept fehlt“, „Wartet auf Input“, „Output blockiert“ und neu „Ausgang ohne Anschluss“ (Logistik): Eine Ausgabeware blockiert den Jobstart, und kein Ausgang, der diese Ware abgeben darf, hat ein angeschlossenes Gebäude. Ist eines angeschlossen, aber voll, bleibt es bei „Output blockiert“.

**Planer:**
- Eingabe: Zielware und Rate pro Minute. Ausgabe: Maschinen je Rezept (Bruchteil und aufgerundet), Rohstoffe mit Minerzahl (30/min je Miner) und Nebenprodukte.
- Je Ware gilt das Rezept, dessen erste Ausgabe sie ist. Für Beton wählt der Spieler zwischen „Beton mischen“ und „Recyclingbeton“.
- Nebenprodukte (Schlacke) stehen als eigener Bilanzposten. Bedarf an einer Ware ohne Hauptrezept, etwa Schlacke für Zuschlagstoff, steht ebenfalls getrennt. Beides wird nicht gegeneinander verrechnet.

## D-29 Phase C · festgelegt

- Nach Phase B ist Phase C „Elektromechanik“ aktiv. Spielstände mit abgeschlossener Phase B steigen direkt ein.
- **Lieferziel:** 30 Elektromotoren, 60 Rahmen und 100 Kabel, aus den Lagern an der Station. Liefern lässt sich erst nach `industrial_mastery`.
- **Stabilitätstest:**
  - Er läuft ab `industrial_mastery`. Gezählt werden Motoren, die Montageanlagen fertigstellen.
  - Das erste Fenster beginnt mit dem ersten Motor danach; die Zeit davor ist Anlauf.
  - Ein Fenster dauert 3000 Ticks (5 min). Mit mindestens 5 Motoren ist es bestanden, und das nächste beginnt sofort. Sonst fällt die Serie auf 0, und der nächste Motor startet ein neues Fenster.
  - Bestanden ist der Test nach zwei bestandenen Fenstern in Folge, also 10 Minuten mit mindestens 1 Motor pro Minute.
- **Abschluss:** Phase C ist abgeschlossen, wenn Lieferung und Test erfüllt sind, in beliebiger Reihenfolge. Danach ist freies Spiel.
- **Speicherformat:** Schema 6 ergänzt `phases.motorTest` mit `start` (Tick oder `null`), `count` und `streak`.

## D-30 Die Simulation läuft bei offener Produktionsstatistik weiter · angenommen

**Ist:** Jedes Menü pausiert die Simulation. Die Statistik zeigte deshalb einen eingefrorenen Stand, und das Anlauffenster füllte sich nur außerhalb des Menüs.

**Regel:** Solange die Produktionsstatistik offen ist und das Fenster den Fokus hat, läuft die Fabrik weiter. Die Tabellen aktualisieren sich etwa einmal pro Sekunde, Filter, Planer und Bildlauf bleiben dabei stehen. Bauen und Bewegen bleiben gesperrt. Alle anderen Menüs pausieren wie bisher.

## D-31 Statusleuchten mit vier Signalklassen · angenommen

Präzisiert `ART_DIRECTION.md` Abschnitt 6.

- **Cyan, arbeitet:** „Arbeitet“, „Liefert Strom“, Forschungsstation bei laufender Forschung.
- **Gelb, Warnung:** „Wartet auf Input“, „Output blockiert“, „Ausgang ohne Anschluss“, „Kein Brennstoff“, „Ohne Leitung“, „Ohne Verbraucher“.
- **Rot, Störung:** „Kein Strom“, „Überlast“.
- **Grau, Ruhe:** „Rezept fehlt“, „Bereit“, Forschungsstation ohne Forschung.

Leuchten haben alle Maschinen mit Strombedarf sowie Generator und Kohlegenerator. Koksofen, Forschungsstation, Stahlwerk und Montageanlage tragen statt der kleinen Leuchte zwei Signalsäulen auf gegenüberliegenden Dachecken, die mitdrehen; so ist aus jeder Richtung eine zu sehen. Die Farbe steht nie allein: Der Zielhinweis nennt den Zustand als Text, zum Beispiel „Schmelzer · Wartet auf Input“.

## D-32 Leistungsmessung und Screenshot-Set für V0.3 · festgelegt (technisch)

- **Referenzfabrik:** Die Leistungsmessung enthält seit Paket F V0.3-Inhalte, nämlich 2 Stahlwerke, 4 Montageanlagen, einen Koksofen, eine Forschungsstation und 2 Kohlegeneratoren an einem Strommast. Etwa 40–50 % der Bandzellen sind Mk2. Gebäudezahl (300 und 1.000), Bandzahl (220 und 800), Kamera und Messablauf bleiben gleich. Mit den V0.2-Messungen sind die Werte deshalb nur eingeschränkt vergleichbar.
- **Screenshot-Set:** `npm run review` erzeugt die Ansichten aus Spielständen, die Tests bauen: eine Reihe aller Gebäude in vier Drehungen, eine Überlastszene und die Motorenfabrik aus `motor-line.test.ts`. Die Bilder liegen als JPEG in `art/review/`. `manifest.json` nennt je Bild Renderer, Profil und Commit. Sie gehören nicht zum Release-Build.

## D-33 Leitfaden über die Phasen A bis C und Abschluss · angenommen

- **Leitfaden:** Nach der Schlusslieferung zeigt der Hinweiskasten der Einführung den nächsten Schritt der aktiven Phase, zum Beispiel „Kohleaufbereitung erforschen“, „Kohle fördern“ oder „Stahl kochen“, mit Zielmarkierung, wo es eine gibt. Die Schritte ergeben sich aus dem Spielstand: Forschung, gefertigte Waren, Gebäude, Leitungen, Stabilitätstest und Lieferung. Neue Speicherfelder braucht er nicht, und alte Spielstände steigen an ihrem Stand ein.
- **Ausblenden:** „Einführung ausblenden“ im Pausenmenü blendet auch den Leitfaden aus.
- **Schichtbuch:** Die Versorgungsstation zeigt die Schritte der aktiven Phase mit Häkchen.
- **Abschluss:** Mit dem Abschluss von Phase C öffnet sich „Fabrik vollendet“ mit Spielzeit, Gebäuden, Forschung, Phasen und gefertigten Motoren. Danach läuft das freie Spiel weiter.
- Ein zweites Stahlwerk schreibt der Leitfaden nicht vor. Ob Spieler es von selbst bauen, soll der Spieltest zeigen (siehe BALANCE_REPORT).

## D-34 V0.3 erscheint als 0.3.0 mit den Startwerten · angenommen

- Paket G ändert keine Mengen, Raten oder Kosten. Ohne menschlichen Spieltest gäbe es dafür keine Grundlage. Die rechnerischen Untergrenzen je Phase stehen im BALANCE_REPORT.
- Offen bleiben der menschliche Spieltest (Hypothese 3–5 h Erstspielzeit), die Messung auf der RTX 5060 und die Auslieferung über HTTPS.
- Die Anpassungen aus dem Spieltest kommen als 0.3.x.

## D-35 Windows-Desktop-App als Hauptplattform · angenommen

Weicht von der Spezifikation ab: Dort ist die PWA im Browser bevorzugt, eine native Desktop-Hülle ist erst als P1 vorgesehen.

**Ist:** Im Browser zeigten sich am 11.12.2026 drei Grenzen, die das Spiel nicht selbst beheben kann:
- **Grafik:** Edge wählt auf Laptops mit zwei Grafikchips die integrierte Grafik, obwohl das Spiel die Hochleistungs-GPU anfordert. Umstellen lässt sich das nur in den Windows-Einstellungen, auf dem Firmenrechner nur mit Adminrechten.
- **Maus:** Nach Esc im Spiel gibt der Browser die Maus frei und verlangt einen Klick. In Chrome klappt laut Auftraggeber auch das Schließen von Menüs mit Esc nicht ohne Klick; die Korrektur aus 0.3.1 wirkt nur in Edge.
- **Spielstände:** Sie liegen im Browserspeicher. Wer die Browserdaten löscht, löscht sie mit.

**Prototyp:** `desktop/` mit Electron 45.7.0 lädt das unveränderte Release aus `dist/` über ein eigenes sicheres Schema `app://` und startet mit `--force_high_performance_gpu`. Die Seite hat keine Node-Rechte (`contextIsolation`, `sandbox`). Auf dem Zielgerät:
- WebGPU auf der RTX 5060 mit etwa 240 FPS, ohne Einstellung durch den Spieler.
- Esc schließt Menüs und die Pause ohne zusätzlichen Klick. Vom Auftraggeber mit echter Tastatur bestätigt.
- Spielstände überleben den Neustart der App.
- Die unsignierte App startet auf dem Firmenrechner.

**Vorschlag:**
- Die Windows-Desktop-App wird Hauptplattform. Das Browser-Release entsteht weiter aus demselben Build und bleibt für Tests in Edge und Chrome und zur Weitergabe per Link erhalten.
- Die Hülle bleibt dünn: kein Spielcode in Electron, keine Node-Rechte für die Seite.
- Abnahme von V0.3: Die Auslieferung über HTTPS entfällt als Bedingung. An ihre Stelle tritt der Start der Desktop-App auf dem Zielgerät, erfüllt am 11.12.2026. Offen bleibt der menschliche Spieltest.
- Nächster Schritt als eigener Release 0.3.2: Service Worker in der App abschalten (er scheitert unter `app://` und ist dort überflüssig), Statuszeile „Desktop-App“, automatischer Test der App (Start, Grafik, Spielstand nach Neustart) und ein tragbares Release als Ordner mit `IronFrontier.exe`, ohne Installer.
- Offen bleiben Codesignatur, automatische Updates und ein Installer.
- Spielstände ziehen per JSON-Export und Import aus dem Browser in die App.

## D-36 Gebäudegrößen in V0.4 · angenommen

**Frage:** Die Spezifikation nennt Ölpumpe und Tank 4×4, Raffinerie, Polymeranlage und Chemiewerk 8×8, ohne Einheit.

**Befund:** Der Plan meint Meter. Der Assetkatalog rechnet in Metern auf dem 4-m-Raster und führt Stahlwerk und Montageanlage als „8×8 m Footprint“, die Chemie als „4×4 bis 8×8 m“. Wörtlich genommen wären Pumpe und Tank eine Zelle groß, die drei Chemieanlagen 2×2 Zellen und damit so groß wie das Stahlwerk.

**Maßstab heute:**
- **4 m, eine Zelle:** Miner, Schmelzer, Konstruktor, Lager, Koksofen, Kohlegenerator, Forschungsstation, Bänder.
- **8 m, 2×2 Zellen:** Stahlwerk, Montageanlage.

**Vorschlag:**

| Gebäude | Plan | Vorschlag | Vergleich |
|---|---|---|---|
| Rohr, Rohrbogen, T-Stück, Ventil | – | 1×1 Zelle, 4 m | wie die Bänder |
| Wasserpumpe, Ölpumpe | Ölpumpe 4×4 m | 1×1 Zelle, 4 m | wie der Miner, der ebenfalls auf einer Vorkommenszelle fördert |
| Tank | 4×4 m | 1×1 Zelle, 4 m | wie das Lager |
| Raffinerie, Polymeranlage, Chemiewerk | 8×8 m | 3×3 Zellen, 12 m | anderthalbfache Kante und 2,25-fache Fläche des Stahlwerks |

Die drei Chemieanlagen weichen vom Plan ab:
- Eine Raffinerie mit Destillationskolonne ist eine Großanlage. In Fabrikspielen ist sie meist anderthalb- bis zweimal so breit wie eine Montagemaschine. Auf dem 4-m-Raster entspricht das 3×3 Zellen.
- 3×3 Zellen bieten Platz für bis zu fünf getrennte Waren- und Fluidanschlüsse, die das Chemiewerk braucht.
- 4×4 Zellen (16 m) hätten die vierfache Fläche des Stahlwerks; 8×8 Zellen (32 m) belegten 64 Zellen je Anlage.

**Raster und bestehende Gebäude bleiben unverändert:**
- **Raster:** Das 4-m-Raster trägt alle Größen. Ein feineres Raster würde jede Koordinate aller Spielstände verschieben und das Bandtempo je Zelle ändern, ohne etwas zu gewinnen.
- **Bestehende Gebäude:** Ihre Größen passen zu diesem Maßstab. Der einzige Ausreißer ist der Kohlegenerator mit 4 m. Ihn zu vergrößern würde alte Spielstände mit Nachbargebäuden ungültig machen, und die Spezifikation verlangt die V0.3-Feststofflogistik unverändert. Große Kraftwerke kommen mit V0.7.
- **Footprints:** Sie werden allgemein quadratisch n×n (bisher 1×1 und 2×2). D-17 gilt sinngemäß: Anker ist die kleinste Ecke, Ports drehen um die Mitte, bei 3×3 um die Mittelzelle.
- **Welt:** Öl und Wasser liegen laut Spezifikation in einer neuen Region. Dafür wächst in Paket B die Welt, nicht das Raster.

## D-37 Datenkatalog V0.4 · angenommen

Liefert die Daten, die die Spezifikation vor der Implementierung verlangt. Alle Mengen sind Startwerte; die Balance folgt nach Test.

**Fluide:**
- `water` Wasser, `crude_oil` Rohöl, `heavy_oil` Schweröl, `light_oil` Leichtöl, `fuel` Brennstoff, `residue` Restfluid, `acid` Säure.
- Intern in ganzen Millilitern, in der Anzeige in Litern.
- Fluide sind keine Waren. Sie liegen nie im Inventar, in Lagern oder auf Bändern. Auch Brennstoff ist ein Fluid; das Lieferziel nennt ihn in Litern.

**Neue Waren:** `sulfur` Schwefel und `salt` Salz als Rohstoffe für den Miner, `plastic` Kunststoff, `rubber` Kautschuk. `industrial_gas` bleibt reserviert, weil Gase nicht zu P0 gehören.

**Raten:** Ein Tick dauert 0,1 s, 60 L/min sind 100 mL je Tick.
- Ölpumpe 60 L/min bei 8 MW, Wasserpumpe 60 L/min bei 4 MW. Jede Pumpe puffert 1 L.
- Ein Rohrnetz befördert insgesamt höchstens 120 L/min (200 mL je Tick), jeder Anschluss ebenso.
- Ein Tank fasst 1.000 L, ein Ventil puffert 0,2 L.
- Maschinen puffern je Fluid zwei Chargen des eingestellten Rezepts.

**Rezepte:**

| Rezept | Anlage | Zutaten | Produkte | Dauer | Forschung |
|---|---|---|---|---|---|
| Rohöl destillieren | Raffinerie | 30 L Rohöl | 20 L Leichtöl, 10 L Schweröl | 30 s | refining |
| Brennstoff raffinieren | Raffinerie | 20 L Schweröl | 20 L Brennstoff | 20 s | refining |
| Restfluid aufbereiten | Raffinerie | 20 L Restfluid | 10 L Schweröl | 20 s | polymers |
| Kunststoff polymerisieren | Polymeranlage | 20 L Leichtöl | 10 Kunststoff, 5 L Restfluid | 30 s | polymers |
| Säure ansetzen | Chemiewerk | 20 L Wasser, 2 Schwefel | 20 L Säure | 20 s | industrial_chemistry |
| Kautschuk herstellen | Chemiewerk | 10 L Leichtöl, 5 L Säure, 1 Salz | 2 Kautschuk | 30 s | industrial_chemistry |

Jedes Nebenprodukt hat eine Verwendung: Schweröl wird Brennstoff, Restfluid wird Schweröl, Säure geht in den Kautschuk. Beim Kautschuk lässt Salz mit Säure den Latex gerinnen; das ist vereinfachte Spielchemie.

**Gebäude:**

| Gebäude | Größe | Baukosten | Strom | Forschung |
|---|---|---|---|---|
| Rohr, Rohrbogen | 1×1 | 1 Stahlplatte | – | fluid_handling |
| T-Stück | 1×1 | 2 Stahlplatten | – | fluid_handling |
| Ventil | 1×1 | 2 Stahlplatten, 2 Zahnräder | – | fluid_handling |
| Tank | 1×1 | 20 Stahlplatten, 4 Stahlträger | – | fluid_handling |
| Wasserpumpe | 1×1 | 6 Stahlträger, 1 Elektromotor, 4 Kabel | 4 MW | fluid_handling |
| Ölpumpe | 1×1 | 10 Stahlträger, 4 Rahmen, 2 Elektromotoren, 6 Kabel | 8 MW | oil_extraction |
| Raffinerie | 3×3 | 40 Stahlträger, 20 Rahmen, 6 Elektromotoren, 20 Kabel, 20 Beton | 20 MW | refining |
| Polymeranlage | 3×3 | 30 Stahlträger, 15 Rahmen, 8 Elektromotoren, 20 Kabel | 15 MW | polymers |
| Chemiewerk | 3×3 | 30 Stahlträger, 20 Rahmen, 6 Elektromotoren, 30 Kabel, 10 Beton | 15 MW | industrial_chemistry |

Kein Gebäude kostet Kunststoff. Lieferdepot und Brennstofflager kommen mit dem Release-Ziel in Paket D.

**Anschlüsse:** Lokale Lage wie in D-17: Seite 0 vorn, 1 rechts, 2 hinten, 3 links.
- **Rohrteile:** Das Rohr hat Anschlüsse vorn und hinten, der Rohrbogen hinten und rechts (gespiegelt links), das T-Stück hinten, links und rechts.
- **Tank:** vorn und hinten.
- **Rohrteile und Tank** verbinden ihre Anschlüsse intern.
- **Ventil:** Eingang hinten, Ausgang vorn.
- **Pumpen:** Ausgang vorn.
- **Raffinerie:** Fluideingang hinten Mitte, Fluidausgänge vorn links und vorn rechts.
- **Polymeranlage:** Fluideingang hinten Mitte, Warenausgang vorn links, Fluidausgang vorn rechts.
- **Chemiewerk:** Fluideingänge hinten links und hinten rechts, Wareneingang links Mitte, Warenausgang vorn links, Fluidausgang vorn rechts.
- **Zuordnung:** Der k-te Fluideingang gehört zur k-ten Fluidzutat des Rezepts, der k-te Fluidausgang zum k-ten Fluidprodukt. Ein Wareneingang nimmt jede Warenzutat an (D-17).

**Forschung:**

| Knoten | Voraussetzung | Kosten | Dauer |
|---|---|---|---|
| `fluid_handling` Fluidtechnik | industrial_mastery | 30 Stahlplatten, 20 Zahnräder, 20 Kabel | 45 s |
| `oil_extraction` Ölförderung | fluid_handling | 20 Stahlträger, 10 Rahmen, 10 Elektromotoren | 60 s |
| `refining` Raffination | oil_extraction | 20 Rahmen, 10 Elektromotoren, 30 Kabel | 60 s |
| `polymers` Polymere | refining | 30 Stahlplatten, 10 Rahmen, 10 Elektromotoren | 60 s |
| `industrial_chemistry` Industriechemie | polymers | 30 Kunststoff, 10 Elektromotoren, 30 Kabel | 75 s |

Abweichung vom Technologiebaum: Dort sind steelmaking und power_grid die Voraussetzung. Hier setzt fluid_handling industrial_mastery voraus, damit T3 nach dem Abschluss von V0.3 beginnt. Die Baukosten brauchen ohnehin Elektromotoren und Rahmen.

**Freischaltung wie D-18:** Die Daten liegen ab Paket A im Katalog. Die fünf Knoten stehen bis dahin als „in Vorbereitung“ im Forschungsmenü. Erforschbar werden sie mit ihrem Paket: fluid_handling und oil_extraction in B, die übrigen drei in C.

**Durchsatz:** Eine Ölpumpe versorgt eine Raffinerie mit 60 L/min. Deren 40 L/min Leichtöl versorgen eine Polymeranlage, die 20 Kunststoff je Minute liefert.

## D-38 Fluidnetz und Tickmodell · angenommen

**Netz:**
- Zwei Fluidanschlüsse sind verbunden, wenn sie auf benachbarten Zellen einander gegenüberliegen.
- Ein Netz ist eine Zusammenhangskomponente aus solchen Verbindungen und den internen Verbindungen von Rohrteilen und Tanks. Auch zwei Maschinen, deren Anschlüsse sich direkt berühren, bilden ein Netz.
- Die Kennung eines Netzes ist sein kleinster Anschluss, geordnet nach Gebäude-ID und Anschlussnummer.
- Rohre speichern nichts. Fluid liegt nur in Pumpen, Ventilen, Tanks und Maschinen, deshalb lassen sich Rohre ohne Verlust umbauen.

**Medium:**
- Ein Netz führt je Tick genau ein Fluid.
- Hat ein Tank im Netz Inhalt, bestimmt er das Medium. Enthalten Tanks verschiedene Fluide, ist das Netz gemischt und befördert nichts, bis der Spieler es trennt.
- Sonst bestimmt die erste Quelle mit Inhalt das Medium.
- Quellen und Ziele anderer Fluide warten. Nichts vermischt sich.

**Ablauf je Tick,** nach der Produktion:
1. Jede Pumpe mit Strom fördert auf ihrem Vorkommen 100 mL in ihren Puffer.
2. Alle Netze rechnen mit dem Zustand zu Tickbeginn:
   - **Angebot:** Quellen sind Pumpen, Ventilausgänge, Maschinenausgänge und Tanks im Entleerungsmodus, je höchstens 200 mL.
   - **Bedarf:** Ziele sind Maschineneingänge und offene Ventileingänge mit passendem Filter, je bis zur Puffergrenze und höchstens 200 mL.
3. **Fluss:** Direkt fließt das Minimum aus Angebot, Bedarf und 200 mL. Ein Überschuss geht in die Tanks, ein Fehlbedarf kommt aus den Tanks, beides innerhalb der 200 mL.
4. **Reihenfolge:** Quellen und Ziele kommen in der festen Reihenfolge ihrer Anschlüsse dran, Tanks nach ID.
5. **Buchung:** Erst wenn alle Netze gerechnet sind, wird gebucht. So wandert nichts im selben Tick durch ein Ventil weiter.

**Maschinen:**
- Ein Rezept startet nur mit einer vollständigen Charge aller Waren und Fluide und nur, wenn jeder Ausgang Platz für eine Charge hat.
- Ein voller Fluidausgang stoppt das Rezept; so blockieren Nebenprodukte.

**Ventil:** Es fließt nur von hinten nach vorn. Das Ventil ist offen oder geschlossen und kann einen Medienfilter tragen. Es trennt zwei Netze.

**Tank:**
- Er ist Puffer seines Netzes und hält ein Fluid zugleich. Leer nimmt er wieder jedes Fluid an.
- Im Entleerungsmodus gibt er nur ab, an Ziele und andere Tanks.

**Sichere Entleerung (ab Paket B):** Bei Abriss oder Rezeptwechsel wandert Fluid aus dem Puffer in kompatible Tanks der angeschlossenen Netze. Passt es nicht hinein, wird der Abriss oder Wechsel abgelehnt. Fluid verschwindet nie.

**Speicherformat:**
- Schema 7 speichert je Gebäude den Fluidinhalt in mL, beim Ventil Zustand und Filter, beim Tank den Entleerungsmodus und beim laufenden Auftrag die verbrauchten Fluide.
- Netze werden nicht gespeichert, sondern beim Laden neu berechnet.
- `contentVersion` steigt auf 6. Die Migration 6→7 ergänzt nichts.

## D-39 Ostregion mit Öl, Wasser, Schwefel und Salz · angenommen

**Frage:** Die Spezifikation verlangt Öl- und Wasservorkommen in einer neuen, erreichbaren Region. D-36 legt fest, dass dafür die Welt wächst und nicht das Raster.

**Vorschlag:**
- **Welt:** Sie wächst nach Osten von 64 × 64 auf 96 × 64 Zellen, also 384 × 256 m. Alle bisherigen Koordinaten bleiben gleich.
- **Höhenzug und Pass:** Der Höhenzug am bisherigen Ostrand bleibt stehen und trennt die Ostregion vom Werk. Ein Pass in der Verlängerung der Stationsstraße (Zeilen z 28–34) verbindet beide Flächen. Durch ihn laufen Bänder, Rohre und Leitungen. Über den Höhenzug kann man auch zu Fuß gehen, bebauen lässt er sich nicht.
- **Bebaubar:**
  - wie bisher x 7–56,
  - der Pass x 57–70 bei z 28–34,
  - die Ostregion x 71–88,
  - jeweils innerhalb z 7–56.
- **Alte Spielstände:** Neu bebaubar wird nur Land, das bisher nicht bebaubar war. Alte Spielstände bleiben deshalb gültig, ihr Werk bleibt unverändert.
- **Vorkommen:** Sie liegen in der Ostregion und gelten ab `terrainVersion` 3 (D-03). Je Rohstoff gibt es zwei Felder an verschiedenen Orten:

| Rohstoff | Feld 1 (x, z) | Feld 2 (x, z) |
|---|---|---|
| Wasser | 73–75, 36–37 | 85–86, 12–13 |
| Rohöl | 79–80, 22–23 | 83–84, 47–48 |
| Schwefel | 76–77, 44 | 86–87, 30 |
| Salz | 74–75, 12 | 82–83, 38 |

- **Förderung:**
  - Wasser- und Ölpumpe stehen nur auf dem passenden Vorkommen. Andere Gebäude stehen nicht auf Öl oder Wasser.
  - Schwefel und Salz baut der Miner ab (D-15). Man kann sie auch von Hand sammeln.
- **Zugang:** Die Region ist von Anfang an begehbar. Die Pumpen schalten sich erst mit Fluidtechnik und Ölförderung frei.
- **Scanner:** Er zeigt zusätzlich Schwefel, Salz, Wasser und Rohöl.

## D-40 Entleerung, Auslaufen und Reinigung · angenommen

**Frage:** Die Spezifikation verlangt die sichere Entleerung in kompatible Tanks und schließt eine kostenlose Entsorgung aus.

**Vorschlag:**
- **Erst in Tanks:** Beim Abriss fließen Puffer und Fluid eines laufenden Auftrags zuerst in Tanks der angeschlossenen Netze.
  - Ein Tank kommt in Frage, wenn er dasselbe Fluid enthält oder leer ist.
  - Tanks mit demselben Fluid kommen zuerst an die Reihe, danach leere Tanks, jeweils nach Gebäude-ID.
  - Ein leerer Tank nimmt nur ein Fluid auf.
  - Der Tank, der abgerissen wird, ist kein Ziel.
- **Der Rest läuft aus:** Was keinen Tank findet, läuft auf die frei gewordene Grundfläche aus. Das gilt für Tank, Ventil, Pumpe und Chemieanlage.
  - Wasser versickert ohne Folgen.
  - Alle anderen Fluide bilden eine Lache, gleichmäßig verteilt auf die Zellen der Grundfläche.
- **Warnung:** Im Abrissmodus nennt der Hinweis vorher, wie viel Fluid in Tanks fließt und wie viel ausläuft.
- **Lache:**
  - Auf einer Zelle mit Lache kann man nichts bauen. Die Bauprüfung meldet: „Verschmutzte Fläche: erst reinigen.“
  - Die Lache bleibt, bis sie gereinigt ist, und wird im Spielstand gespeichert.
- **Reinigung:**
  - Man zielt auf die Lache und reinigt sie mit derselben Taste wie beim Sammeln von Hand.
  - Als Bindemittel dient Kalkstein. 1 Kalkstein bindet 20 L.
  - Reicht der Kalkstein nicht, wird nur ein Teil der Lache gereinigt.
  - Die Entsorgung kostet also Material und ist nicht kostenlos.
- **Rezeptwechsel:** Eine Maschine bleibt beim Rezeptwechsel stehen, ihr Fluid kann also nicht auslaufen.
  - Das Fluid fließt in passende Tanks.
  - Ohne Platz dort wird der Wechsel abgelehnt mit „Fluid zuerst ablassen: Im angeschlossenen Netz fehlt ein passender Tank mit Platz.“
  - Betrifft erst die Chemieanlagen aus Paket C.
- **Rohre:** Sie speichern nichts (D-38) und laufen nicht aus.
- **Bedienung:**
  - Das Gebäudemenü zeigt den Füllstand in L.
  - Es zeigt für jedes angeschlossene Netz das Medium und den Durchsatz in L/min.
  - Am Ventil stellt man offen oder zu und den Filter ein, am Tank den Ablassmodus. Über den Ablassmodus leert man einen Tank in andere Tanks des Netzes, bevor man ihn abreißt.
- **Bauvorschau und Modelle:**
  - Die Bauvorschau zeigt Fluidanschlüsse in eigener Farbe.
  - Rohr, Rohrbogen, T-Stück, Ventil, Tank und Pumpen kommen als Funktionsmodelle (Blockout). Die Detailmodelle folgen in Paket D.
- **Forschung:** Fluidtechnik und Ölförderung werden erforschbar. Raffination, Polymere und Industriechemie bleiben „in Vorbereitung“ bis Paket C.
- **Spielstand:** Schema 7 erhält das Feld `spills` mit Zelle und Fluidinhalt in mL. Fehlt es in einem Spielstand der Entwicklungsfassung, gilt es als leer. Die Migration 6→7 legt es leer an.

## D-41 Chemieanlagen, Diagnose und Planer · umgesetzt in V0.4 Paket C

- Raffination, Polymere und Industriechemie schalten die drei Anlagen und sechs Rezepte aus D-37 frei. Forschung nutzt das vorhandene Labor und vorhandene Feststofflager. Kunststoff für Industriechemie stammt aus der Polymeranlage.
- Die Inspektoren zeigen die tatsächlichen Rasterzellen der Fluidports, Rezeptmedium, Menge, Kapazität und Netzstatus. Beim Rezeptwechsel zeigt die Bestätigung an, welche Waren und Fluide zurückgegeben werden. Die Entleerung nimmt zuerst Tanks mit passendem Inhalt und bevorzugt unter leeren Tanks die Anschlüsse des bisherigen Rezepts.
- Die Produktionsstatistik wertet abgeschlossene Chargen aus. Sie zeigt Fluidproduktion und -verbrauch je Sorte in L/min sowie Soll- und Ist-Ausstoß aller Fluidprodukte eines Rezepts. Die Förderrate der Pumpen steht im Pumpenmenü, der Netztransport im jeweiligen Inspektor.
- Der Planer rechnet den Bedarf in Stück/min und L/min. Schweröl stammt standardmäßig aus Rohöl und kann alternativ aus Restfluid geplant werden. Nebenprodukte erscheinen separat, wie in D-28. Tankgrößen und Rohrnetzkapazitäten bleiben Teil der Anlagenplanung.
- Schema 7 gilt für die laufenden Chemieanlagen einschließlich aktiver Aufträge und mehrerer Fluide. Die Statistikhistorie entsteht erneut aus dem Betrieb. Paket D bringt das Lieferziel, weitere Modelle für die Infrastruktur und die Release-Abnahme.

## D-42 Chemieauftrag und Speziallager · umgesetzt in V0.4 Paket D

- Nach den drei Industriephasen zeigt das Schichtbuch der Versorgungsstation den Chemieauftrag. Die Abgabe wird mit Industriechemie freigeschaltet. Die Auftragsmengen sind 100 Kunststoff, 50 Kautschuk und 100 L Brennstoff. Teillieferungen bleiben gespeichert. Nach der Schlusslieferung öffnet sich die Zusammenfassung und das freie Spiel geht weiter.
- Das Polymer-Lieferdepot braucht Polymere sowie 12 Stahlplatten, 6 Stahlträger und 4 Rahmen. Es fasst 300 Stück Kunststoff und Kautschuk. Der rückwärtige Eingang bekommt Ware über die vorhandene Feststofflogistik.
- Das Brennstofflager braucht Raffination sowie 20 Stahlplatten, 8 Stahlträger und 4 Rahmen. Es fasst 1.000 L Brennstoff. Es nimmt Brennstoff am rückwärtigen Anschluss auf und kann ihn im Ablassmodus am vorderen Anschluss abgeben. Die Anschlüsse gehören zu getrennten Netzen. Beide Lager sind 1 × 1 Zellen groß und passiv.
- Die Station bucht den Auftrag aus den Speziallagern ab. Der Nachweis von zehn stabilen Minuten wird im Abnahmetest geführt. Die Materialien werden auf Milliliter bzw. Stück genau gebucht.
- Schema 7 bekommt mit Inhaltsversion 7 das additive Feld `chemistry`. Beim Import älterer Spielstände ist der Chemieauftrag leer. Die Validierung prüft Freischaltungen, Lagermedien und Fortschrittsgrenzen.
- Das Rohrmodell erhält Flansche, Stützen und erkennbare Abzweige. Tank und Brennstofflager zeigen den Füllstand am Modell. Der Ventilhebel liegt bei offenem Ventil in Flussrichtung, bei geschlossenem Ventil quer dazu. Die Anzeige ist auch in der Draufsicht lesbar.

## D-43 Abnahme-Korrekturen für V0.4.1

- Die Fluidbilanz zählt die tatsächliche Förderung und abgeschlossene Rezepte in beiden Zeitfenstern. Sie zeigt Erzeugung, Verbrauch und Saldo in L/min sowie den Bestand in Gebäuden und laufenden Chargen. Rohrtransporte sind interne Umbuchungen. Lieferung, Leckagen und Reinigung gehören zu den gesonderten Bestandsvorgängen. Die Messhistorie wird nach dem Laden neu aufgebaut.
- Bei Rückgewinnung zählt das Medium des gesamten Tanknetzes. Die Buchung reserviert das Netzmedium schon beim ersten Tank und überspringt Netze mit anderen oder gemischten Medien. Teilt der Abriss eines Tanks das Netz, bewertet die Buchung die verbleibenden Netzteile einzeln. Der bisherige Ablauf bei fehlendem Platz greift für den Rest.
- Electron konnte nach dem Dateiimport Pointer Lock für das alte Dokument ablehnen. Nach erfolgreicher Übernahme lädt die Desktop-App das Startmenü neu und zeigt die Importbestätigung am bereits geladenen Spielstand. Der App-Test klickt danach direkt auf **Fortsetzen**.

## D-44 Datenkatalog V0.5 · angenommen

Liefert die Daten, die die V0.5-Spezifikation vor der Implementierung verlangt. Alle Mengen sind Startwerte; Paket B prüft sie in der Simulation gegen den Stand von V0.4.

**Neue Waren:**
- Rohstoffe für den Miner: `quartz` Quarz und `rare_earth_ore` Seltenerderz.
- Zwischen- und Endprodukte:
  - `silicon` Silizium;
  - `silicon_wafer` Siliziumwafer;
  - `semiconductor` Halbleiter;
  - `pcb` Leiterplatte;
  - `processor` Prozessor;
  - `computer` Computer;
  - `sensor` Sensor;
  - `controller` Controller.
- Neue Fluide gibt es nicht.

**Vereinfachte Spielchemie:**
- Koks reduziert Quarz zu Silizium.
- Seltenerderz dient beim Wafer als Poliermittel, wie Ceroxid in der Industrie, und liefert im Sensor den Magneten.
- Säure ätzt die Halbleiter.

**Rezepte:**

| Rezept | Anlage | Zutaten | Produkte | Dauer | Forschung |
|---|---|---|---|---|---|
| Silizium reduzieren | Siliziumofen | 2 Quarz, 1 Koks | 1 Silizium | 4 s | silicon_processing |
| Wafer schneiden und polieren | Waferstation | 2 Silizium, 1 Seltenerderz | 4 Siliziumwafer | 12 s | silicon_processing |
| Halbleiter ätzen | Halbleiterfertiger | 1 Siliziumwafer, 5 L Säure | 2 Halbleiter | 8 s | semiconductors |
| Leiterplatte bestücken | Leiterplattenlinie | 1 Kunststoff, 2 Kupferdraht, 1 Halbleiter | 1 Leiterplatte | 6 s | circuit_boards |
| Prozessor fertigen | Elektronikassembler | 1 Leiterplatte, 2 Halbleiter | 1 Prozessor | 12 s | computing |
| Computer montieren | Elektronikassembler | 1 Prozessor, 2 Leiterplatten, 1 Rahmen | 1 Computer | 15 s | computing |
| Sensor bauen | Elektronikassembler | 1 Leiterplatte, 1 Halbleiter, 1 Seltenerderz | 1 Sensor | 10 s | programmable_control |
| Controller bauen | Elektronikassembler | 1 Prozessor, 1 Leiterplatte, 2 Kabel | 1 Controller | 15 s | programmable_control |

**Raten je Anlage und Minute:**
- Siliziumofen: 15 Silizium aus 30 Quarz und 15 Koks. Ein Miner und ein Koksofen versorgen ihn genau.
- Waferstation: 20 Wafer aus 10 Silizium und 5 Seltenerderz.
- Halbleiterfertiger: 15 Halbleiter aus 7,5 Wafern und 37,5 L Säure. Ein Chemiewerk liefert 60 L Säure.
- Leiterplattenlinie: 10 Leiterplatten.
- Elektronikassembler: 5 Prozessoren, 4 Computer, 6 Sensoren oder 4 Controller.

**Gebäude:**

| Gebäude | Größe | Baukosten | Strom | Forschung |
|---|---|---|---|---|
| Siliziumofen | 2×2 | 30 Stahlplatten, 10 Rahmen, 20 Beton, 20 Kabel | 12 MW | silicon_processing |
| Waferstation | 2×2 | 20 Stahlplatten, 10 Rahmen, 4 Elektromotoren, 10 Kunststoff | 6 MW | silicon_processing |
| Halbleiterfertiger | 2×2 | 20 Stahlplatten, 10 Rahmen, 20 Kunststoff, 20 Kabel | 10 MW | semiconductors |
| Leiterplattenlinie | 2×2 | 20 Stahlplatten, 10 Rahmen, 4 Elektromotoren, 20 Kabel | 8 MW | circuit_boards |
| Elektronikassembler | 2×2 | 20 Stahlplatten, 10 Rahmen, 6 Elektromotoren, 30 Kabel, 10 Kunststoff | 8 MW | computing |
| Messstelle | 1×1 | 1 Sensor, 2 Kabel, 2 Stahlplatten | Paket C | programmable_control |
| Regler | 1×1 | 1 Controller, 4 Kabel, 2 Stahlplatten | Paket C | programmable_control |

- Die fünf Maschinen der ersten Elektronikfabrik kosten keine Elektronik. Sensor und Controller stecken nur in Messstelle und Regler, also nach der letzten Forschung.
- 2×2 Zellen sind 8 × 8 m und liegen damit im Rahmen des Assetkatalogs (4 × 4 bis 8 × 8 m).
- Strombedarf und Signalverhalten von Messstelle und Regler legt Paket C fest.
- Eine Linie aus Siliziumofen, Waferstation, zwei Halbleiterfertigern, zwei Leiterplattenlinien und einem Elektronikassembler braucht 62 MW, also zwei Kohlegeneratoren.

**Anschlüsse:** Lokale Lage wie in D-17 (u rechts, v vorn; Seite 0 vorn, 1 rechts, 2 hinten, 3 links). Jeder Wareneingang nimmt jede Warenzutat an (D-17).
- **Siliziumofen und Waferstation:** Wareneingänge hinten links und hinten rechts, Warenausgang vorn rechts.
- **Halbleiterfertiger:** Wareneingang hinten links, Fluideingang für Säure hinten rechts, Warenausgang vorn rechts.
- **Leiterplattenlinie und Elektronikassembler:** wie die Montageanlage, also Wareneingänge hinten links, hinten rechts und links hinten sowie der Warenausgang vorn rechts.
- **Messstelle und Regler:** keine Warenanschlüsse. Was sie messen und schalten, legt Paket C fest.

**Forschung:**

| Knoten | Voraussetzung | Kosten | Dauer |
|---|---|---|---|
| `silicon_processing` Siliziumverarbeitung | industrial_chemistry | 40 Kunststoff, 20 Rahmen, 10 Elektromotoren | 60 s |
| `semiconductors` Halbleiter | silicon_processing | 20 Siliziumwafer, 20 Kunststoff, 30 Kabel | 75 s |
| `circuit_boards` Leiterplatten | semiconductors | 30 Halbleiter, 40 Kupferdraht, 20 Kunststoff | 75 s |
| `computing` Rechentechnik | circuit_boards | 20 Leiterplatten, 20 Halbleiter, 10 Rahmen | 90 s |
| `programmable_control` Programmierbare Steuerung | computing | 10 Prozessoren, 20 Leiterplatten, 30 Kabel | 90 s |

- Die Forschung kostet nur Waren, die frühere Knoten schon herstellbar machen.
- Abweichung vom Technologiebaum: Dort sind polymers und industrial_electrics die Voraussetzung. Hier setzt silicon_processing industrial_chemistry voraus. Der Halbleiterfertiger braucht Säure, und T4 beginnt nach dem Abschluss von V0.4. Beide Knoten des Baums sind darin enthalten.
- Siliziumverarbeitung blendet Quarz und Seltenerderz im Scanner ein.

**Vorkommen:** Mit `terrainVersion` 4 kommen vier Felder in die Ostregion:

| Rohstoff | Feld | Zellen |
|---|---|---|
| Quarz | 1 | x 72–73, z 52–53 |
| Quarz | 2 | x 78–79, z 15–16 |
| Seltenerderz | 1 | x 82–83, z 8 |
| Seltenerderz | 2 | x 77–78, z 54 |

- Die Seltenerden sind bewusst kleiner als die Quarzfelder.
- Die Felder liegen am Nord- und Südrand der Ostregion. Dort stehen weder die Chemieanlagen der Tests noch die Gebäude der Release-Fixture von V0.4.
- Gebäude älterer Spielstände auf diesen Zellen bleiben als „verdeckt“ erhalten (D-03).
- Pflanzen und Steine des bisherigen Geländes bleiben unverändert, weil sie nur am Rand stehen.

**Spielstand:**
- `contentVersion` 8, `terrainVersion` 4.
- Ältere Spielstände laden unverändert.
- Neue Speicherfelder kommen erst mit dem Reglerzustand in Paket C.

**Assetverträge:**
- **Die fünf Maschinen:** saubere Fertigungskammern mit hellem Gehäuse, Sichtfenster und Signalsäule nach D-31, höchstens 8.000 Dreiecke. Jede ist an der Silhouette erkennbar, nicht nur an der Farbe:
  - Siliziumofen: Elektrodenturm und Abzug;
  - Waferstation: Säge- und Polierscheibe;
  - Halbleiterfertiger: Reinraumkasten mit Säureflansch;
  - Leiterplattenlinie: durchlaufendes Band im Gehäuse;
  - Elektronikassembler: Portalgreifer.
- **Messstelle:** Mast mit Anzeigetafel.
- **Regler:** Schaltschrank mit Signalpanel.
- **Paket A** baut nur Funktions-Blockouts mit Anschlussmarkierungen. Detailmodelle folgen nach Spezifikation erst danach.

**Freischaltung wie D-18 und D-37:**
- Die Daten liegen ab Paket A im Katalog. Die fünf Knoten stehen bis dahin als „in Vorbereitung“ im Forschungsmenü.
- Erforschbar werden sie mit ihrem Paket: silicon_processing, semiconductors, circuit_boards und computing in B, programmable_control in C.

**Stoffbilanz des Release-Ziels:** Das Ziel lautet 100 Leiterplatten, 30 Computer und 10 Controller. Rechnerisch braucht es dafür:
- 40 Prozessoren, 210 Leiterplatten, 290 Halbleiter und 145 Wafer;
- 725 L Säure, 72,5 Silizium, 145 Quarz, 72,5 Koks und 36,25 Seltenerderz;
- 210 Kunststoff, 420 Kupferdraht, 30 Rahmen und 20 Kabel.

Mit je einer Anlage begrenzt die Leiterplattenlinie auf etwa 21 Minuten. Der Planer in Paket D schlägt parallele Linien vor.

## D-45 Elektronikkette und gemessene Raten · angenommen

Setzt Paket B von V0.5 um und prüft die Startwerte aus D-44 in der Simulation.

**Freischaltung:**
- Siliziumverarbeitung, Halbleiter, Leiterplatten und Rechentechnik sind erforschbar.
- Programmierbare Steuerung bleibt bis Paket C „in Vorbereitung“. Messstelle und Regler bleiben bis dahin verborgen.
- Wie die Fluidknoten (D-40) gehören die Elektronikknoten zu keiner Phase des Leitfadens.

**Raten:** Voll versorgt liefert jede Anlage in der Simulation genau die Werte aus D-44. Die Werte bleiben unverändert.

| Anlage | Rezept | Stück pro Minute |
|---|---|---|
| Siliziumofen | Silizium reduzieren | 15 Silizium |
| Waferstation | Wafer schneiden und polieren | 20 Siliziumwafer |
| Halbleiterfertiger | Halbleiter ätzen | 15 Halbleiter |
| Leiterplattenlinie | Leiterplatte bestücken | 10 Leiterplatten |
| Elektronikassembler | Prozessor fertigen | 5 Prozessoren |
| Elektronikassembler | Computer montieren | 4 Computer |

**Kette ab dem V0.4-Spielstand:**
- Der Integrationstest lädt die Release-Fixture von V0.4 und baut am Nordrand der Ostregion die Kette von Quarz bis Prozessor auf. Säure kommt aus einem neuen Chemiewerk am nördlichen Wasser.
- Die Forschung bezahlt Wafer, Halbleiter und Leiterplatten aus den Lagern der Kette. Waren früherer Stufen stellt der Test bereit, wie in D-41.
- Gemessen über zehn Minuten nach dem Anlauf:
  - 100 Silizium und 200 Wafer;
  - 150 Halbleiter;
  - 75 Leiterplatten und 37 bis 38 Prozessoren.
- Für Quarz, Seltenerderz, Koks und alle Elektronikwaren stimmt die Änderung des Bestands genau mit den abgeschlossenen Chargen überein.
- Ein Spielstand mitten in der Produktion ergibt nach 100 weiteren Ticks denselben Zustand wie die Vergleichswelt.

**Engpässe dieser Aufstellung:**
- Die Waferstation nimmt 10 Silizium pro Minute ab. Der Siliziumofen läuft deshalb mit zwei Dritteln seiner Rate.
- Ein Halbleiterfertiger liefert 15 Halbleiter pro Minute. Leiterplattenlinie und Prozessorfertigung bräuchten zusammen 20. Beide laufen deshalb unter ihrer vollen Rate.
- Für volle Raten braucht es parallele Anlagen. Diese schlägt der Planer in Paket D vor.

**Fluideingang:** Ein Rezept mit nur einem Fluid nimmt es am ersten Fluideingang an. Beim Chemiewerk ist das hinten links. Eine Pumpe am zweiten Eingang hinten rechts führt zu „Wartet auf Fluid“. Der Inspektor zeigt das Medium je Eingang.

**Modelle:**
- Die fünf Maschinen erfüllen die Assetverträge aus D-44 mit 348 bis 540 Dreiecken je Anlage. Jede trägt zwei Signalsäulen auf gegenüberliegenden Dachecken.
- Die Silhouetten:
  - Siliziumofen: Elektrodenturm und Abzug;
  - Waferstation: senkrechte Sägescheibe und Polierteller;
  - Halbleiterfertiger: Reinraumkasten mit freier Ecke am Säureflansch;
  - Leiterplattenlinie: durchlaufendes Band im Gehäuse;
  - Elektronikassembler: Portalgreifer.
- Messstelle und Regler bleiben bis Paket C Funktions-Blockouts.

**Spielstand:** Das Format ändert sich nicht. Es bleibt bei `contentVersion` 8 und `terrainVersion` 4.

## D-46 Messstelle, Regler und Regelengine · angenommen

Setzt Paket C von V0.5 um. Legt fest, was Messstelle und Regler messen und schalten, wie die Regeln ausgewertet werden und was gespeichert wird (offen seit D-44).

**Freischaltung:** Programmierbare Steuerung ist erforschbar. Sie gibt Messstelle, Regler und die Rezepte „Sensor bauen“ und „Controller bauen“ frei. Wie die anderen Elektronikknoten gehört sie zu keiner Phase des Leitfadens.

**Strom:** Messstelle und Regler brauchen keinen Strom. Im Maßstab der MW-Anlagen wären sie vernachlässigbar. Bei einem Stromausfall bleibt die Steuerung damit lesbar und behält ihren Zustand.

**Messstelle:** Sie misst das Gebäude auf der Zelle vor ihr, also in ihrer Blickrichtung. Was sie misst, hängt vom Ziel ab:

| Ziel | Messwert | Einheit |
|---|---|---|
| Lager | Bestand aller Waren oder einer gewählten Ware | Stück |
| Maschine mit Rezept oder Miner | Auslastung im letzten abgeschlossenen Block von 100 Ticks: Anteil der Ticks mit Auftrag, Strom und Freigabe | % |
| Generator, Kohlegenerator, Strommast im Netz | Netzreserve: Leistung minus Last. Beim Generator 40 MW minus Last. | MW, im Industrieprofil kW |

- Steht etwas anderes oder nichts vor ihr, liefert sie keinen Messwert.
- Die Blöcke beginnen bei jedem Vielfachen von 100 Ticks. Damit ist die Auslastung auch nach dem Laden identisch.

**Regler:** Er schaltet das Gebäude auf der Zelle vor ihm. Bei 2×2- und 3×3-Anlagen genügt jede Zelle ihrer Fläche.
- **Maschine** (Strombedarf über 0 MW, außer der Forschungsstation): Freigabe.
  - Gesperrt heißt: Der laufende Auftrag ruht, es beginnt kein neuer, Pumpen fördern nicht.
  - Eine gesperrte Maschine zieht keinen Strom. So lässt sich bei knapper Netzreserve Last abwerfen.
  - Puffer nehmen weiter Waren an und geben fertige Waren weiter ab. Nach der Freigabe läuft der Auftrag weiter.
- **Splitter:** eine gewählte Route (vorn, links, rechts) sperren. Die übrigen Routen wechseln sich weiter ab.
- **Zusammenführer:** einen gewählten Eingang (hinten, links, rechts) sperren.
- Splitter und Zusammenführer haben vier Seiten, davon belegt der Regler eine. Geschaltet wird also zwischen den beiden übrigen Ausgängen bzw. Eingängen.
- Andere Ziele schaltet er nicht.

**Regel:** Jeder Regler hat genau eine Regel:
- eine Messstelle;
- eine untere und eine obere Grenze als ganze Zahlen von −999999 bis 999999 (seit 0.11.3, D-96; vorher ±9999), die untere kleiner als die obere;
- eine Richtung;
- eine Priorität von 1 (höchste) bis 9;
- eine Betriebsart: Automatik, Hand frei oder Hand gesperrt;
- bei Splitter und Zusammenführer die Route.

Neu gebaut gilt: keine Messstelle, Grenzen 50 und 100, Richtung „Auffüllen“, Priorität 5, Automatik, Route vorn bzw. hinten, Zustand frei.

| Richtung | frei bei | gesperrt bei |
|---|---|---|
| Auffüllen | Messwert ≤ untere Grenze | Messwert ≥ obere Grenze |
| Absichern | Messwert ≥ obere Grenze | Messwert ≤ untere Grenze |

- Dazwischen behält der Regler seinen letzten Zustand. Der Abstand der Grenzen ist die Hysterese und verhindert Flattern.
- Im Handbetrieb rechnet die Automatik weiter. Beim Zurückschalten gilt sofort ihr aktueller Zustand.
- Ohne Messwert behält er seinen Zustand und zeigt die Ursache „Messwert fehlt“. Das gilt auch ohne gewählte Messstelle.
- Wird eine Messstelle abgerissen, verlieren die Regler, die sie lesen, ihre Messstelle.

**Auswertung am Ende jedes Ticks**, nach Produktion, Fluiden und Bändern:
1. Alle Messstellen nehmen in ID-Reihenfolge ihren Messwert auf. Das ist der Snapshot.
2. Alle Regler bestimmen in ID-Reihenfolge ihren Zustand aus dem Snapshot und ihrem letzten Zustand.
3. Schalten mehrere Regler dasselbe Ziel (bei Splitter und Zusammenführer dieselbe Route), entscheidet erst der Handbetrieb vor der Automatik, dann die kleinere Prioritätszahl, dann die kleinere Regler-ID. Der Inspektor nennt die überstimmten Regler.
4. Die Freigaben gelten ab dem nächsten Tick. Das gilt auch für Änderungen im Inspektor.

- Messstellen lesen nie Regler. Signalketten und Zyklen gibt es damit nicht.
- Steuerung bewegt kein Material. Sie hält Maschinen und Routen nur an.
- Höchstens 64 Regler je Spielstand.

**Oberfläche:**
- **Messstelle:** Ziel, Messgröße und aktueller Wert, beim Lager die Warenwahl, dazu die Regler, die sie lesen.
- **Regler:**
  - Ziel, gewählte Messstelle, Grenzen, Richtung, Priorität, Betriebsart und Route;
  - die aktive Regel mit Ursache, zum Beispiel „Lager · Halbleiter 120 Stück ≥ obere Grenze 100 → gesperrt“.
- **Geschaltete Maschine, geschalteter Splitter oder Zusammenführer:** Freigabe oder gesperrte Route mit dem entscheidenden Regler und seiner Ursache.
  - Gesperrte Maschinen melden „Durch Regler gesperrt“.
  - Die Signalsäule des Reglers zeigt frei, gesperrt oder eine Störung (kein Ziel, Messwert fehlt).

**Spielstand:** `schemaVersion` 8.
- Messstellen speichern `item` (Ware oder `null` für alle), `busy` und `level` für die Auslastung.
- Regler speichern `rule` mit den Feldern `sensor`, `low`, `high`, `inverse`, `priority`, `mode` und `route` sowie ihren Zustand `on`.
- Die Freigaben werden beim Laden aus Reglern und Lage neu bestimmt.
- Spielstände mit Schema 7 laden unverändert; sie enthalten weder Messstellen noch Regler.

**Modelle:** Die Messstelle ist ein Mast mit Anzeigetafel und Fühlerarm zum Ziel (384 Dreiecke). Der Regler ist ein Schaltschrank mit Signalpanel und Kabelkanal zum Ziel (348 Dreiecke). Tafel und Panel zeigen nach hinten, also zum Spieler, der hinter dem Gerät steht. Die Signalsäule sitzt oben.

## D-47 Elektronikauftrag, Planer und Release 0.5.0 · angenommen

Setzt Paket D von V0.5 um.

**Elektronikauftrag:**
- Nach dem Chemieauftrag zeigt das Schichtbuch der Versorgungsstation den Elektronikauftrag: 100 Leiterplatten, 30 Computer und 10 Controller.
- Die Station bucht die Waren wie bei den Phasen aus allen normalen Lagern ab. Teillieferungen bleiben gespeichert.
- Eine eigene Forschungsschwelle gibt es nicht: Liefern kann nur, wer die Waren herstellt. Die Station nennt die nächste offene Elektronikforschung.
- Nach der Schlusslieferung öffnet sich die Zusammenfassung, und das freie Spiel geht weiter.

**Planer:**
- **Alternative Rezepte:** Für jede Ware und jedes Fluid mit mehr als einem freigegebenen Herstellrezept zeigt der Planer eine Auswahl. Bisher waren das nur Beton und Schweröl, fest eingebaut.
- **Auslastung:** Je Rezept zeigt er die exakte und die aufgerundete Maschinenzahl. Die Auslastung ist exakt geteilt durch aufgerundet.
- **Energiebedarf:** Je Rezept die aufgerundeten Maschinen mal ihrem Strombedarf, dazu Miner und Pumpen. Die Summe steht mit der Zahl der Generatoren zu je 40 MW darunter. Maschinen ziehen auch im Leerlauf vollen Strom; nur ein Regler schaltet ihn ab (D-46).

**Spielstand:**
- `contentVersion` 9 bringt das additive Feld `electronics` mit den gelieferten Mengen.
- Ältere Spielstände erhalten einen leeren Elektronikauftrag.
- Die Ladeprüfung lässt Lieferungen nur nach abgeschlossenem Chemieauftrag und nur bis zur Auftragsmenge zu.
- Die neue Fixture `v8-070-electronics-contract.json` hält eine laufende Elektronikfabrik mitten im Auftrag fest.

**Abnahmetest:**
- Er lädt die Release-Fixture von V0.4 und schließt den Chemieauftrag ab. Waren früherer Stufen stellt der Test bereit, wie in D-41 und D-45.
- Danach baut er eine Elektronikfabrik:
  - zwei Leiterplattenlinien;
  - einen Assembler für Prozessoren;
  - einen Assembler, der erst Computer und dann Controller baut.
- Halbleiter, Kunststoff, Kupferdraht, Rahmen und Kabel kommen aus Lagern. Die Kette ab Quarz hat Paket B geprüft.
- Eine Messstelle am Leiterplattenlager des Prozessor-Assemblers schaltet die Leiterplattenlinie, die es füllt, mit Hysterese. Am zweiten Assembler stieg der Bestand zu langsam: Der Assembler puffert selbst 20 Leiterplatten und verbraucht fast alles, was seine Linie liefert.
- Der Test liefert 100 Leiterplatten, 30 Computer und 10 Controller über die Station. Er speichert mitten im Lauf, lädt neu und vergleicht den weiteren Verlauf.

**Release 0.5.0:**
- Die Leistungsmessung bekommt das Szenario `electronics` auf Basis der neuen Fixture, analog zur Chemiefabrik von V0.4.
- Dazu kommen Paket für Browser und Desktop, App-Test mit Hülle und tragbarer EXE, Spieldurchlauf und Screenshot-Satz.
- Der menschliche Spieltest bleibt offen. Er misst Dauer und Verständlichkeit des Elektronikauftrags und der Regler.

## D-48 Regionen, Frachtdepot und Frachtaufträge · angenommen

Setzt Paket A von V0.6 um. Die Fahrzeuge folgen in Paket B. Bis dahin entstehen Frachtaufträge nur über die Simulationsschnittstelle der Tests.

**Regionen:**
- Die Karte hat schon zwei Regionen (D-39): das **Werk** und die **Ostregion**. Die Grenze ist der Grat des Höhenzugs bei x 64, also bei 256 m. Jede Hälfte des Passes gehört zu ihrer Seite.
- Die Rohstoffe ergänzen sich bereits. Eisen, Kupfer, Kohle und Kalkstein gibt es nur im Werk. Öl, Wasser, Schwefel, Salz, Quarz und Seltenerderz gibt es nur in der Ostregion. Das Gelände bleibt unverändert.
- Die Adresse eines Gebäudes ist seine Region plus seine Zelle. Sie wird aus der Position berechnet und nicht gespeichert. Sternsystem, Himmelskörper und Ebene stehen bis V2.0 fest. Alte Spielstände haben damit automatisch gültige Adressen.

**Frachtdepot (2 × 2 Zellen, Forschung „Depots“):**
- Hinten nimmt es Waren von zwei Bändern an. Vorne rechts gibt es sie wie ein Lager über einen Ausgang ab: geschlossen, alle Waren oder eine Ware.
- Es fasst 1.200 Stück. Ein Warenfilter beschränkt den Eingang auf eine Ware.
- Der **Mindestpuffer** ist eine Stückzahl je Ware. So viel bleibt für den Ort, Frachtaufträge dürfen diesen Rest nicht reservieren.
- Vorne links liegt der Fahrzeuganschluss. Er hat einen Ladeplatz, der 120 Stück pro Minute bewegt (1 Stück alle 5 Ticks), und wird in Paket B von Fahrzeugen angefahren.
- Depotbestand zählt nicht als Lager für Forschung und Lieferaufträge. Messstellen messen Depots noch nicht.

**Frachtauftrag:**
- Felder:
  - `id`;
  - `route` (in Paket A immer leer);
  - Herkunfts- und Zieldepot;
  - `reservation`: im Herkunftsdepot reservierte, noch nicht geladene Ware;
  - `cargo`: geladene Ware;
  - `travel`: Fahrzeit in Ticks;
  - `departureTick` und `arrivalTick`;
  - `status`.
- **Anlegen:** Herkunft und Ziel sind zwei verschiedene Depots. Die Ware muss frei verfügbar sein: Bestand minus Reservierungen minus Mindestpuffer. Das Ziel muss sie annehmen. Das Anlegen ist atomar, Teilmengen gibt es nicht.
- **Ablauf:**
  1. Beladen: reservierte Ware geht über den Ladeplatz auf die Fracht.
  2. Fahrt: Abfahrt, sobald alles geladen ist. Die Ankunft ist Abfahrt plus Fahrzeit.
  3. Entladen: Ware geht über den Ladeplatz des Ziels ins Depot.
  4. Wenn das Ziel voll ist, wartet der Auftrag. Es geht keine Ware verloren.
- **Ladeplatz:** Je Depot bewegt alle 5 Ticks nur ein Auftrag ein Stück. Es ist der Auftrag mit der kleinsten ID, der gerade etwas bewegen kann. Ein wartender Auftrag blockiert den Platz also nicht.
- **Abbrechen:**
  - Beim Beladen wird die Reservierung frei. Schon geladene Ware geht zurück ins Herkunftsdepot.
  - Unterwegs kehrt die Fracht um und braucht für die Rückfahrt so lange wie die bisherige Fahrt, mindestens einen Tick.
  - Beim Entladen fährt der Rest die volle Strecke zurück.
  - Zurück im Herkunftsdepot wird entladen, sobald Platz ist. Dabei gilt der Warenfilter nicht.
- **Eigentum:**
  - Jede Ware liegt an genau einer Stelle: im Depot oder auf genau einer Fracht.
  - Reservierte Ware bleibt bis zum Laden im Depot. Ausgang und Entnahme geben nur freie Ware heraus.
  - Ein Depot mit offenen Aufträgen lässt sich nicht abreißen.
- **Ablauf im Tick:** Die Frachtphase läuft nach den Bändern und vor den Reglern. Erst kommen die Ankünfte, dann alle 5 Ticks die Ladeplätze.
- **Grenzen:** höchstens 128 offene Aufträge; Fahrzeit 1 bis 36.000 Ticks (1 h).

**Daten für V0.6:**
- **Waren und Rezepte:**
  - Kugellager: Montageanlage, 1 Stahlplatte + 2 Zahnräder → 2, 6 s.
  - Fahrwerk: Montageanlage, 4 Stahlträger + 4 Kugellager + 1 Elektromotor → 1, 24 s.
  - Batteriezelle: Chemiewerk, 1 Salz + 1 Kunststoff + 5 L Säure → 2, 20 s.
  - Frachtcontainer: Montageanlage, 4 Stahlplatten + 1 Rahmen → 1, 12 s.
  - Schiene: Montageanlage, 1 Stahlträger + 1 Kabel → 2, 6 s.
  - Lokomotive: Montageanlage, 2 Fahrwerke + 4 Elektromotoren + 1 Controller → 1, 60 s.
- **Forschung:** Depots → Frachtfahrzeuge → Schienenverkehr → Regionale Disposition.
  - Depots setzt Rechentechnik voraus. Kosten: 30 Stahlträger, 20 Rahmen, 5 Computer; 90 s.
  - Nur Depots ist in Paket A erforschbar. Die anderen drei sind als Daten angelegt und werden mit ihren Paketen freigegeben (D-18).
  - Blueprints sind P1 und noch nicht angelegt.
- **Frachtdepot kostet:** 20 Stahlträger, 20 Stahlplatten, 8 Rahmen und 20 Beton. Es braucht keinen Strom.

**Spielstand:**
- Schema 9 bringt das Feld `freight` mit `nextOrderId` und den offenen Aufträgen. Inhaltsversion 10 bringt die V0.6-Daten.
- Ältere Spielstände erhalten eine leere Auftragsliste.
- Die Ladeprüfung verlangt:
  - die Reservierungen je Depot und Ware liegen nicht über dem Bestand;
  - der Zustand passt zu den Ticks;
  - Herkunft und Ziel sind vorhandene Depots;
  - jede ID ist eindeutig und kleiner als `nextOrderId`.

## D-49 LKW-Strecken, Fahrwege, Batterien und Logistikkarte · angenommen

Setzt Paket B von V0.6 um. Grundlage sind die Frachtaufträge aus D-48.

**Fahrweg (1 × 1 Zelle, Forschung „Frachtfahrzeuge“):**
- Kostet 2 Beton und nimmt keine Waren an.
- Die Zelle vor dem Fahrzeuganschluss eines Depots ist der **Depotanschluss**. Ein Fahrweg muss dort beginnen.
- Der Weg einer Strecke ist der kürzeste Weg über Fahrwegzellen, Nachbarn in fester Richtungsreihenfolge. Diese Zellen sind die Wegpunkte.
- Gibt es keinen Weg, gilt die Strecke als gesperrt. Das ist kein Fehlerzustand.
- Ein Fahrweg, auf dem gerade ein LKW fährt, lässt sich nicht abreißen.

**Strecke (bis 32 je Spielstand):**
- Sie verbindet ein Herkunftsdepot mit einem Zieldepot. Sie wird im Inspektor des Herkunftsdepots angelegt.
- Einstellungen:
  - eine Ware oder alle Waren, die das Ziel annimmt. Batteriezellen gehören nicht zu „alle Waren“, sie sind der Vorrat der LKW. Nur eine Strecke für Batteriezellen fährt sie;
  - **Laderegel:** „voll laden“ oder „nach Wartezeit fahren“ (1 bis 3.600 s). Nach der Wartezeit fährt der LKW mit dem, was frei ist, mindestens einem Stück;
  - gesperrt oder frei.
- Eine Strecke mit LKW lässt sich nicht löschen. Ein Depot mit Strecken lässt sich nicht abreißen.

**LKW (bis 64 je Spielstand):**
- Ein LKW wird einer Strecke zugewiesen und kostet 1 Fahrwerk, 1 Frachtcontainer und 2 Leiterplatten aus dem Inventar.
- Er fasst 100 Stück und fährt 2 Zellen pro Sekunde (8 m/s). Die Fahrzeit sind also 5 Ticks je Wegschritt.
- **Ablauf:**
  1. Der LKW wartet am Herkunftsdepot.
  2. Wenn die Laderegel erfüllt ist, legt er einen Frachtauftrag nach D-48 an.
  3. Nach dem Entladen fährt er leer zurück, so lange wie die Hinfahrt.
  4. Ein abgebrochener Auftrag bringt ihn mit der Fracht zurück.
- Mehrere LKW einer Strecke teilen sich den Ladeplatz. Wer die kleinste Auftragsnummer hat, lädt zuerst.
- **Verbrauch:** Beim Anlegen des Auftrags entnimmt der LKW Batteriezellen aus dem Herkunftsdepot: je angefangene 100 Wegschritte eine, für Hin- und Rückfahrt. Fehlen sie, wartet er mit dem Grund „Keine Batteriezellen im Depot“.
- **Prüfreihenfolge beim Warten:** 128 offene Aufträge erreicht, gesperrt, kein Fahrweg, Ziel nimmt die Ware nicht an, Batteriezellen, Laderegel.
- Verbrauchte Batteriezellen gibt ein Abbruch nicht zurück.
- Abziehen lässt sich nur ein wartender LKW. Seine Kosten gehen ins Inventar zurück.

**Sicht und Karte:**
- Die Simulation bestimmt Abfahrt und Ankunft. Das 3D-Modell fährt den Weg nur interpoliert ab.
- Die Darstellung liest den aktuellen Weg der Strecke. Ändert der Spieler die Fahrwege während einer Fahrt, kann der gezeichnete LKW versetzen. An den Zeiten der Simulation ändert das nichts.
- Fahrwege sind begehbar. Sie liegen flach im Boden und halten den Spieler nicht auf.
- Eine **Logistikkarte** (Taste M) zeigt Regionen, Depots, Fahrwege und LKW in Draufsicht, dazu je Strecke Weg, LKW und Zustand.

**Spielstand:**
- Schema 10 ergänzt `freight` um die Strecken und LKW mit ihren ID-Zählern.
- Ein Auftrag mit Strecke gehört genau einem LKW dieser Strecke. Aufträge ohne Strecke aus D-48 bleiben gültig.
- Ältere Spielstände erhalten leere Listen.

## D-50 Gleise, Güterbahnhof, Züge, Blockreservierung und Fahrplan · angenommen

Setzt Paket C von V0.6 um. Züge nutzen die Frachtaufträge aus D-48 und die Strecken aus D-49.

**Gleis und Bahnübergang (1 × 1, Forschung „Schienenverkehr“):**
- Ein Gleis kostet 1 Schiene und 1 Beton. Ein Bahnübergang kostet 2 Schienen und 2 Beton.
- Beide sind begehbar und nehmen keine Waren an.
- Ein Bahnübergang gehört zum Fahrweg- und zum Gleisnetz. So kann eine Straße eine Bahnlinie kreuzen.

**Güterbahnhof (3 × 3 Zellen):**
- Er ist ein Depot im Sinn von D-48: Bestand, Reservierung, Warenfilter, Mindestpuffer, Ausgang und Inspektor gelten gleich.
- Er fasst 2.400 Stück und nimmt hinten über zwei Bänder an. Vorne rechts gibt er über den Ausgang ab.
- Er hat **zwei Ladeplätze**. Je 5 Ticks bewegt er zwei Stück, also 240 pro Minute. Ein Auftrag darf beide Plätze nutzen.
- Sein Gleisanschluss ist die Zelle vor dem vorderen linken Feld. Das Gleis muss dort beginnen.
- Kosten: 30 Stahlträger, 40 Beton, 12 Schienen und 10 Rahmen.

**Strecken:**
- Eine Strecke zwischen zwei Frachtdepots fährt über Fahrwege, eine zwischen zwei Güterbahnhöfen über Gleise. Gemischte Strecken gibt es nicht.
- **Fahrplan:** Jede Strecke kann einen Takt von 6 bis 3.600 s bekommen, statt „voll laden“ oder „nach Wartezeit“.
  - Abfahrten liegen auf den Ticks, die durch den Takt teilbar sind.
  - Zur Abfahrtszeit nimmt das Fahrzeug, was frei ist, mindestens ein Stück.
  - Ist es nicht bereit, wartet es auf die nächste Abfahrt.
  - Der Zustand zeigt „Nächste Abfahrt in … s“.
  - Ein Zug mit Fahrplan ist nur im Abfahrtstakt bereit. Belegt zu dieser Zeit ein anderer Zug den Block, verpasst er den Takt und fährt zur nächsten Abfahrt. Bei sich überschneidenden Wegen garantiert der Fahrplan also keine Abfahrt.

**Zug:**
- Ein Zug besteht aus einer Lokomotive und 1 bis 4 Waggons. Er kostet 1 Lokomotive plus je Waggon 1 Fahrwerk und 4 Frachtcontainer.
- Er fasst 400 Stück je Waggon und fährt 3 Ticks je Gleisschritt, rund 13 m/s.
- **Verbrauch:** je Waggon eine Batteriezelle je angefangene 200 Gleisschritte. Das ist halb so viel je Stück wie beim LKW.
- Sonst läuft er wie ein LKW: Er wartet am Herkunftsbahnhof, legt den Frachtauftrag an, lädt, fährt, entlädt und fährt leer zurück.

**Blockreservierung:**
- Ein Zug belegt den ganzen Gleisweg seiner Strecke als Block. Die Belegung beginnt, wenn er seinen Auftrag anlegt. Sie endet, wenn er wieder am Herkunftsbahnhof wartet.
- Ein anderer Zug, dessen Gleisweg sich mit einem belegten Weg eine Zelle teilt, wartet am Bahnhof mit „Wartet auf freien Block (Zug #n)“.
- **Vorrang:** Unter den Zügen, die nur der Block aufhält, fährt der zuerst, der am längsten wartet. Bei Gleichstand fährt die kleinere Fahrzeug-ID.
  - So kann ein Zug, der nach der Rückkehr sofort wieder bucht, den anderen nicht aushungern.
  - Ein Zug, dem noch Ware, Batteriezellen oder der Fahrplantakt fehlen, hält niemanden auf.
- Wartende Züge stehen immer im Bahnhof, nie auf der Strecke. So entstehen keine Kollisionen und keine Deadlocks.
- Hängt ein belegender Zug fest, etwa weil das Ziel voll ist, steht der Grund an ihm. Lösen lässt sich das durch Platz am Ziel oder einen Abbruch. Der Abbruch ist die manuelle Bergung: Die Fracht geht zurück ins Herkunftsdepot.
- Ein Gleis, auf dem ein Zug fährt oder das ein Zug belegt, lässt sich nicht abreißen.
- LKW kennen keine Blöcke.

**Spielstand:**
- Schema 11 ergänzt bei Strecken den Takt `every` und bei Fahrzeugen die Waggonzahl `wagons` (0 = LKW). Inhaltsversion 12.
- Ältere Spielstände erhalten `every: null` und `wagons: 0`.

## D-51 Regionale Disposition: Sollbedarf, Priorität und Lieferquote · angenommen

Setzt Paket D1 von V0.6 um. Die Forschung „Regionale Disposition“ (nach Schienenverkehr und Programmiersteuerung) gehört jetzt zur Logistik-Technik und ist erforschbar. Sie braucht Computer, Frachtcontainer und eine Lokomotive wie bisher.

**Sollbedarf und Priorität je Strecke:**
- Jede Strecke hat ein Soll in Stück je Minute (1 bis 2.400) oder kein Soll, und eine Priorität von 1 (höchste) bis 9. Neue Strecken haben kein Soll und Priorität 5.
- Soll und Priorität lassen sich nur nach der Forschung ändern. Gesperrte Strecken dürfen sie ändern.
- Die Priorität wirkt an drei Stellen. Bei gleicher Priorität gilt die alte Reihenfolge nach ID, deshalb bleiben alle bisherigen Tests und der Goldtest unverändert.
  - **Abfahrt:** Wartende LKW und Züge fahren nach Priorität, dann nach Fahrzeug-ID.
  - **Ladeplätze:** Jeder Ladeplatz arbeitet die Aufträge nach Priorität, dann nach Auftrags-ID ab. Ein Auftrag mit Priorität 1 bekommt also jeden Zug, bis er voll ist. Niedrige Priorität kann am Ladeplatz länger warten.
  - **Block:** Unter Zügen, die nur der Block aufhält, fährt zuerst die kleinere Priorität, dann wer am längsten wartet, dann die kleinere ID. Ein Zug, dem Ware, Batteriezellen oder Takt fehlen, hält niemanden auf. Ein Zug mit niedriger Priorität kann dadurch länger am Bahnhof warten als ein älterer Zug.
- Ein Auftrag ohne Strecke oder mit gelöschter Strecke zählt wie Priorität 5.

**Lieferquote:**
- Jede Auslieferung am Zieldepot zählt für ihre Strecke in der Minute, in der sie entladen wird. Rückholungen nach einem Abbruch zählen nicht.
- Die Quote misst nur volle Minuten, höchstens die letzten 15. Vor der ersten vollen Minute steht „misst noch“. Die laufende Minute zählt noch nicht.
- Quote = Lieferungen ÷ (Soll × Minuten). Ist = Lieferungen ÷ Minuten. Ohne Soll gibt es nur den Ist-Wert.
- Unter 90 % erscheint die Quote in der Warnfarbe, im Inspektor, in der Logistikliste und als Linie auf der Logistikkarte.
- Solange der Inspektor eines Depots offen ist, läuft die Fabrik weiter, wie bei Statistik und Logistikkarte. Er aktualisiert seine Statuszeilen alle 500 ms. Eingabefelder und Knöpfe bleiben dabei unverändert, damit halb eingegebene Werte erhalten bleiben. Kommen oder gehen Frachtaufträge, wird nur ihre Liste neu gezeichnet. Kommt eine Strecke oder ein Fahrzeug hinzu oder fällt weg, baut er sich neu auf.

**Spielstand:**
- Schema 12 ergänzt bei Strecken Soll `target`, Priorität `priority`, Anlagetick `created` und das Lieferlog `log` mit `logMinute`. Inhaltsversion 13.
- Ältere Spielstände erhalten Soll `null`, Priorität 5, Anlagetick des Spielstands und ein leeres Log, das beim Spielstand beginnt.

**Abnahme und Stressfixture:**
- Der Abnahmetest liefert über 15 simulierte Minuten Seltenerderz aus der Ostregion per LKW und Stahlträger per Zug zurück, jeweils mit mindestens 90 % des Solls, Neuladen in der Mitte und exakter Materialbilanz.
- Ein Frachtdepot hat nur einen Ladeplatz. Je Depotpaar fahren deshalb höchstens etwa fünf LKW gleichzeitig. Die Stressfixture `v12-110-regional-supply.json` verlangt daher mindestens 20 fahrende Fahrzeuge statt der zuerst geplanten 30 und nutzt zehn zusätzliche Depotpaare.

## D-52 Energieeinheiten, Netzdispatcher, Lastpriorität und Speichervertrag · angenommen

Setzt Paket A1 von V0.7 um. Die Oberfläche folgt in A2.

**Einheiten:**
- Leistung in ganzen MW. Ein Tick sind 0,1 s. Energie wird als ganze kJ gespeichert: 1 MW für einen Tick = 100 kJ (`KJ_PER_MW_TICK`), 1 MWh = 3.600.000 kJ. Keine Gleitkomma-Energie.
- Anzeige in MWh rechnet `mwh(kJ)` nur zur Darstellung.

**Speicherbank:**
- Kapazität 100 MWh, Lade- und Entladeleistung je 40 MW.
- Laden: 1 MW für einen Tick speichert 90 kJ (10 % Verlust). Entladen: 1 MW für einen Tick nimmt 100 kJ. Rundtrip 90 %. Alle Produkte sind ganzzahlig, Rundung erzeugt oder vernichtet also keine Energie.
- Eine Speicherbank nimmt eine Leitung wie ein Verbraucher, verbraucht selbst aber keine Last.

**Dispatch je Netz und Tick (vor der Produktion):**
1. Erzeugung G = 40 MW je Kohlegenerator, der brennt oder Kohle hält. Quellen sind die Kohlegeneratoren, die brennen oder Kohle halten; das Reaktorpaket (Paket C) fügt weitere Quellen hinzu.
2. Verbraucher sind Mitglieder mit Leistung > 0, die nicht gesperrt sind. Jeder hat eine Lastpriorität `gridPriority` von 1 (höchste) bis 9, Standard 5. Klassen werden nach aufsteigender Prioritätsnummer bedient. Eine Klasse läuft nur, wenn ihre ganze Last in den Rest von G + D passt. D ist die Summe über die Speicherbanken von min(40 MW, floor(Ladung / 100 kJ)). Die erste Klasse, die nicht passt, und jede spätere werden abgeschaltet. Es gibt keine Teilklasse und keine doppelte Versorgung.
3. Versorgte Last L: Ist L ≤ G, lädt der Überschuss G − L die Banken in aufsteigender ID, je höchstens min(40 MW, Rest, floor((Kapazität − Ladung) / 90)). Ist L > G, decken die Banken das Defizit L − G in aufsteigender ID, je höchstens min(40 MW, floor(Ladung / 100), Rest).
4. Kohle brennt nach der Regel D-24 unverändert, wenn das Netz L > 0 versorgt oder eine Bank lädt. Bei Last 0 und voller Bank brennt nichts. Ohne Erzeugung kann die Bank allein Klassen versorgen (Schwarzstart), dann brennt nichts.
5. Ein Verbraucher im Netz ist versorgt, wenn das Netz L > 0 versorgt und seine Priorität ≤ der tiefsten versorgten Klasse ist. Verbraucher ohne Leitung behalten die Funkversorgung nach D-11.

**Alte Netze bleiben gleich:** Ohne Speicherbank und mit allen Prioritäten 5 gibt es genau eine Klasse. Ein Netz läuft dann genau dann, wenn 0 < Last ≤ G. Der Goldtest und `power-grid.test.ts` bleiben unverändert.

**Trockenlauf:** `power()` plant für die Anzeige mit `fuel(false)`. Dabei ändern sich keine Ladung und kein Brennzähler. Die Ladung ändert nur der Tick.

**Hysterese beim Zuschalten (Paket A3):** Ohne sie flattert eine Klasse bei wenig Speicher: Die Banken laden ein paar Ticks, D deckt die abgeworfene Klasse, sie läuft, die Bank ist nach wenigen Ticks leer, sie wird wieder abgeworfen. Die Regel in Schritt 2 wird deshalb nach Klasse unterschieden:
- Eine Klasse, die im letzten Tick versorgt war (Priorität ≤ dessen tiefster versorgter Klasse), hält sich mit D_halten = Σ min(40 MW, floor(Ladung / 100 kJ)).
- Eine abgeworfene Klasse kommt nur mit D_zuschalten = Σ min(40 MW, floor(Ladung / 60.000 kJ)) zurück, also erst, wenn die Banken ihre Last eine Minute lang (600 Ticks) tragen können.
- Ohne Speicherbank sind beide Werte 0. Alte Netze bleiben also gleich.
- Die tiefste versorgte Klasse je Netz (`servedClass` des letzten Ticks) wird im Spielstand gespeichert: Schema 13 bekommt das optionale Feld `grid` mit `[Netz-ID, Klasse]`-Paaren, nur geschrieben, wenn nicht leer; fehlt es, ist es leer. Ohne diese Speicherung wäre nach dem Laden die erste Entscheidung eine andere als im Originallauf. Einträge verschwundener Netze verwirft der nächste Tick.
- Grund: Ein Netz mit wenig Speicher schaltet nicht mehr im Takt von wenigen Ticks um, sondern nach einer Minute Speicher wieder zu.
- Grenze: Der Eintrag hängt an der Netz-ID, der kleinsten Gebäude-ID im Netz. Wird ein Netz geteilt oder mit einem anderen verbunden, kann die ID wechseln, und der Eintrag fehlt. Das nächste Zuschalten folgt dann einmal der Minutenregel, auch wenn die Klasse eben noch lief.

**Spielstand:**
- Schema 13 ergänzt Gebäude um `gridPriority` (1 bis 9, nur geschrieben, wenn ungleich 5) und `charge` (nur Speicherbanken, ganzzahlig 0 bis Kapazität). Neue Banken starten bei 0.
- Ältere Spielstände brauchen keine Umwandlung, fehlende Felder bedeuten die Standardwerte. Inhaltsversion 14.

**V0.7-Daten (Paket A1, Auszug):**
- Waren: Bauxit, Lithiumerz, Uranerz (Rohstoffe); Aluminiumbarren, Legierungsmodul, Batterie, Turbinenteil, Abschirmung, Brennelement, Abgebranntes Brennelement.
- Maschinen: Aluminiumwerk (3 × 3, 60 MW), Legierungswerk (2 × 2, 30 MW), Batteriefertiger (2 × 2, 20 MW), Speicherbank (2 × 2, 0 MW), Brennstoffanlage (3 × 3, 40 MW), Reaktor (3 × 3, 0 MW, Quelle in Paket C), Kühlstation (2 × 2, 10 MW), Abklinglager (2 × 2, 0 MW).
- Rezepte: Aluminium schmelzen, Legierungsmodul gießen, Turbinenteil fertigen, Batterie fertigen, Abschirmung gießen, Brennelement herstellen, Brennelement aufarbeiten.

**Technik-Kette:** Fortgeschrittene Legierungen (nach Chemie-Technik und Rechentechnik) → Netzspeicher → Kernbrennstoff → Kernspaltung. Netzspeicher steht direkt nach den Legierungen, weil Batterien Legierungen brauchen und keine Reaktoren. Diese vier Techniken sind noch nicht in `implemented`. Sie kommen mit den Paketen B und C.

**Bedienung (Paket A2):**
- Netzpriorität setzt man im Menü eines Verbrauchers mit Leistung an einer Leitung: Auswahl 1 bis 9 und „Priorität übernehmen“. Die Auswahl 5 löscht das Feld. Funkversorgte Gebäude haben keine Auswahl, dort wirkt keine Priorität.
- Das Menü eines Generators und eines Strommastes zeigt aus `grid(b)`: die Zahl der Generatoren (davon mit Brennstoff) und der Verbraucher oder „ohne Verbraucher“, Leistung, Last, versorgt und abgeworfen in MW, die Reserve, je Prioritätsklasse MW und „versorgt“, „abgeworfen“ oder, wenn das Netz nicht läuft, „kein Strom“, und bei Speicherbanken den Ladezustand in MWh mit Lade- oder Entladeleistung oder „ruht“. Die Werte gelten für das ganze Netz.
- Reserve = G − V (V = versorgte Last), falls V ≤ G (sonst 0), plus die Restentladung der Banken nach dem Tick: Summe von min(40 MW, floor(Ladung / 100 kJ)). Nie negativ. Die Funktion `gridReserve` in `src/simulation/energy.ts` hält die Formel. Ist eine Klasse abgeworfen, fehlt die Zeile: Die freie Leistung reicht dann nicht für diese Klasse, eine Zahl würde mehr versprechen, als das Netz zuschaltet.
- Ein Verbraucher, dessen Klasse abgeworfen ist, zeigt „Abgeworfen (Priorität n)“. Läuft das Netz nicht (Überlast, keine Erzeugung), bleibt „Kein Strom“.
- Das Speicherbank-Menü zeigt Ladezustand (MWh und %), Fluss im Netz, Netz (oder „Ohne Leitung“) und die Bankdaten.

## D-53 Materialketten, Batterien und Netzspeicher spielbar · angenommen

Setzt Paket B1 von V0.7 um: Simulation, Daten und Tests. Modelle und Baumenü-Visuals folgen in B2; die neuen Gebäude erscheinen bis dahin mit der generischen Darstellung.

**Vorkommen (Gelände 5, `TERRAIN_VERSION` 5):**
- Bauxit im Werk: Zellen 14–15 × 28–29 und 33–34 × 44–45.
- Lithiumerz im Osten, nahe dem Salz: Zellen 74–75 × 14–15 (bei Salz 74–75 × 12) und 76–77 × 7–8.
- Uranerz in den fernen Ecken der Ostregion: Zellen 86–87 × 52–53 und 72–73 × 55–56.
- Je Rohstoff zwei Felder à 2 × 2 Zellen, ab `since: 5`. Alte Stände (Gelände 1 bis 4) bekommen sie über die Standardversion wie Quarz und Seltenerde bei Version 4. Bestandsgebäude bleiben unberührt.
- Prüfung: Ein Skript dekodierte alle Speicherstände unter `tests/fixtures/saves` und listete belegte Zellen. Alle gewählten Zellen waren in allen Ständen frei. Danach hat der Test-Lauf gezeigt, dass zwei Zellen mit Tests kollidieren (Förderband-Mk2-Test und Fluidtest bei 12–13 × 20–21, Ostaufstellung der Bildszenen bei 80–81 × 40–41). Sie wurden auf die oben genannten Zellen verlegt.

**Technologien:** `advanced_alloys` und `grid_storage` in `implemented`. `nuclear_fuel` und `fission` bleiben bis Paket C gesperrt.

**Scanner:** Bauxit und Lithiumerz werden nach Fortgeschrittenen Legierungen angezeigt, Uranerz nach Kernbrennstoff.

**Raten (aus `catalog.ts`, 600 / Takte je Minute; Takt = 0,1 s, eine Maschine läuft ohne Geschwindigkeitsfaktor):**
- Aluminiumwerk, `smelt_aluminum` (60 Takte): 10 Barren/min aus 40 Bauxit und 10 Koks. 60 MW.
- Legierungswerk, `make_alloy` (120 Takte): 5 Module/min aus 10 Aluminium, 5 Stahl und 5 Kupfer. 30 MW.
- Batteriefertiger, `make_battery` (240 Takte): 2,5 Batterien/min aus 10 Lithium, 2,5 Aluminium, 5 Batteriezellen und 2,5 Leiterplatten. 20 MW.
- Miner 5 MW, Kohlegenerator 40 MW, Speicherbank 0 MW Last, 100 MWh, 40 MW Lade- und Entladeleistung.
- Die Zahlen aus der Vorgabe (10, 5, 2,5) stimmen mit dem Katalog überein.

**Ports (Datenänderung):** Die Rezepte haben drei bzw. vier Zutaten, die Porttabelle hatte aber nur zwei Eingänge am Legierungswerk und zwei am Batteriefertiger. Ergänzt: Legierungswerk ein Eingang links (wie `pcb_line`), Batteriefertiger zwei Eingänge links. Die Gebäude sind neu, keine Spielstände enthalten sie.

**Testkette `tests/integration/energy-materials.test.ts`:** Startstand `v8-070-electronics-contract.json`. Beide Technologien werden über die Regeln erforscht, die Kosten liegen in einem eigenen Lager. Zehn Minuten (6000 Takte) nach 600 Takten Anlauf:
- Netz A: Aluminiumwerk (60 MW) und zwei Bauxitminer (je 5 MW) mit zwei Kohlegeneratoren (80 MW) über einen Verteiler, Speicherbank. Last 70 MW, Überschuss 10 MW je Takt.
- Netz B: Legierungswerk (30 MW) mit einem Generator (40 MW).
- Netz C: Batteriefertiger (20 MW) und ein Lithiumminer (5 MW) mit einem Generator (40 MW).
- Messung: Aluminiumbarren 100 (Soll 100), Legierungsmodule 50 (Soll 50), Batterien 25 (Soll 25).
- Materialbilanz (Lagerbestand inkl. Belegung Ende − Anfang = produziert − verbraucht, pro Takt aus dem Auftragsbuch): Bauxit, Lithiumerz, Aluminiumbarren, Legierungsmodul und Batterie stimmen exakt.
- Energiebilanz: Ladung der Bank gewonnen 5.400.000 kJ = 90 × 60.000 MW·Takte geladen (10 MW × 6000 Takte).
- Neuladen nach 3000 Takten: Der Spielstand wird gespeichert, geladen und 3000 Takte lang mit dem Original verglichen, jeder Takt als Objekt (die Schlüsselreihenfolge eines geladenen Auftrags ändert sich).
- Planer: `plan` liefert für 5 Module/min das Legierungswerk (1 Maschine, 30 MW), für 10 Barren/min das Aluminiumwerk (1, 60 MW), für 2,5 Batterien/min den Batteriefertiger (1, 20 MW).

**Spielstand v13:** `v13-120-energy-materials.json` (Generator `IRON_FRONTIER_ENERGY_FIXTURE=1`), 50.122 Bytes, 298 Gebäude, Tick 65.401, Gelände 5, Inhalt 14. Speicherbank mit 5.958.900 kJ Ladung.

**Netzregeln:** Unverändert nach D-52. Die Speicherbank lädt mit 10 MW je Takt aus dem Überschuss, die Generatoren brennen nach D-24.

**Offene Punkte für Paket C:**
- Uran wird vor `nuclear_fuel` nirgends verbraucht. Die Uranminer haben deshalb in Paket B keinen Nutzen.
- Netz B und C haben je einen Generator ohne Reserve, bei Ausfall des Kohlestroms fällt das Legierungswerk bzw. der Batteriefertiger aus.
- Das Lithiumfeld hat nur einen Miner in der Testkette (30/min gegenüber 10/min Bedarf).
- Die zweite Lithiumzelle 76–77 × 7–8 ist in keiner Kette genutzt.
- Gespeicherte Ladung wird im Test nicht entladen; das Entladen mit Bilanz prüft erst Paket D.

**Modelle (Paket B2):**
- Aluminiumwerk als Elektrolysehalle mit sechs Zellen, Stromschiene und Abluftkamin; Legierungswerk als Ofenhalle mit Gießpfanne im offenen Gestell daneben; Batteriefertiger als Reinraumhalle mit sichtbarem Zellenregal; Speicherbank als zwei Schrankreihen unter einem Dach mit Trafo.
- Jedes Modell bleibt in seiner Grundfläche und deckt mindestens 70 % davon in beiden Richtungen; ein Test prüft das.
- Die Ladeanzeige der Speicherbank hat vier Felder: keines bei 0, eines ab 1 kJ, zwei ab 25 %, drei ab 50 %, vier ab 75 %. Sie dreht sich mit dem Gebäude.
- Die Lampe der Speicherbank zeigt „läuft“, solange das Netz sie lädt oder entlädt, sonst „ruht“. Der Statustext bleibt „Passiv“.

## D-54 Reaktor, Kühlung und Brennstoffkreislauf · angenommen

Setzt Paket C1 von V0.7 um: Simulation, Daten, Speicherstand und Tests. Modelle der vier Kernkraftgebäude folgen in C2; bis dahin erscheinen sie mit der generischen Darstellung. Das Menü öffnet sich trotzdem.

**Regeln:**
1. Reaktor: bereit und brennend liefert er 200 MW ins Netz. Ein Brennelement brennt 3000 Takte (5 min). Danach liegt ein abgebranntes Element im Ausgang. Der Reaktor nimmt nur dann ein neues Element, wenn der Ausgang weniger als 2 abgebrannte Elemente hält.
2. Lagerkapazität abgebrannter Brennelemente: 40 Stück in der Lagerzelle (`spent_fuel_store`). Ist sie voll, meldet der Reaktor „Ausgang voll“ und läuft nicht weiter.
3. Kühlung: Eine Kühlstation (2 × 2, 10 MW, Wasseranschluss) ist bereit, wenn ihr Netz in der letzten Verteilung mindestens bis zu ihrer Netzpriorität versorgt war, sie nicht blockiert ist und mindestens 100 mL Wasser im Puffer hat. Bereite Stationen decken Reaktoren je einen, in Objekt-ID-Reihenfolge. Ein brennender Reaktor entnimmt der deckenden Station 100 mL je Takt.
4. Kühlverlust: Fehlt die Kühlung, während ein Reaktor brennt, schaltet er ab (`tripped`). Der Verlust tritt erst ein, wenn der Puffer der Station unter 100 mL fällt (etwa 10 brennende Takte nach Rohrtrennung), nicht sofort.
5. Wiederanlauf: nur manuell über den Knopf „Wiederanlauf“ im Reaktormenü, wenn `tripped` gesetzt ist. Kein automatischer Neustart. `restartReactor` liefert `missing` (kein Reaktor), `running` (nicht abgeschaltet), `cooling` (Kühlung fehlt) oder `ok` (Flag gelöscht).
6. Trockenlauf: `fuel(false)` plant Abschaltungen und Bereitschaft, verändert aber keinen Zustand.
7. Dispatcher: unverändert in `Factory.fuel()`. Reaktoren sind Kapazität je Netz. Bereitschaft der Kühlung leitet sich nur aus gespeichertem Zustand (`lastServed`, Netzpriorität, Puffer) ab.
8. Netzpriorität: Pumpe und Kühlstation Priorität 1 (14 MW), Brennstoffwerk und Miner Priorität 2. Kohlegeneratoren tragen den Anlauf, Speicherbanken fangen Lücken auf. Begründung: Die Bankentladung (40 MW je Takt) reicht für Klasse 1 allein nicht aus, wenn der Reaktor steht, und ein zu großes Kühlnetz würde nie anlaufen. Das ist eine Ergänzung, die der Spezifikation fehlte.

**Speicherstand:** Schema 14 (`schemaVersion: 14`, Inhalt 15). Gespeicherte Felder: `burn` (Brennzähler, 0 bis 3000, bei Reaktoren wiederverwendet), `tripped` (nur `true` oder fehlend), `grid` (`lastServed` je Netz). Migration `from13` setzt keine neuen Felder. Validierung je Gebäudeart: Reaktor nimmt nur `nuclear_fuel` im Eingang und höchstens 2 abgebrannte Elemente im Ausgang; abgebrannte Elemente nur im Lagerausgang `spent_fuel`.

**Gemessen (Test a, 6000 brennende Takte, Vorlauf 1 Start):**
- Leistung 200 MW je Takt bereit (6000 von 6000 Takten bereit).
- Brennende Takte 6000. Starts im Fenster 2, abgeschlossene Elemente 2.
- Wasser 600.000 mL = 100 mL × 6000 Takte.
- Bilanz: Uranerz erzeugt 177 = 67 Lager + 10 × 11 Brennelemente; Brennelemente erzeugt 11 = Lager 8 + Starts 2 + Vorlauf 1; abgebrannte Elemente im Lager 2 = abgeschlossene 2.

**Spielstand v14:** `v14-130-nuclear.json` (Generator `IRON_FRONTIER_NUCLEAR_FIXTURE=1`), 47.117 Bytes, 280 Gebäude, Tick 63.756, Gelände 5, Inhalt 15. Reaktor 277 läuft mit 2 Elementen (Brennzähler 1799). Reaktor 282 ist abgeschaltet, Brennzähler 1800, ein Element im Eingang, ohne Kühlung. Kühlstation 281 hat 1000 mL, Pumpe 279 hat 900 mL. Netze [24, 5] und [259, 5].

**Offene Punkte:**
- Keine Reihenfolge (Merit Order) zwischen Netzen; Priorität nur über die Zahl.
- Kein automatischer Neustart; nach Abschaltung braucht es Speicher oder Kohle und den Knopf.
- Kühlung 1:1 nach ID; ein Reaktor pro bereiter Station.
- Modelle der vier Kernkraftgebäude in C2.

**Ergänzung zur Prüfung von C1:** Reaktorausgänge mit bis zu zwei abgebrannten Elementen sind im Spielstand zulässig. Beim Abriss wird ein angebrochenes Element als abgebrannt zurückgegeben und benötigt Inventarplatz. Ein brennender Reaktor ohne Netzverbindung schaltet im nächsten Tick ab und muss nach Wiederherstellung der Kühlung manuell gestartet werden. Die Statistik erfasst den Brennstoffstart, abgebrannte Elemente und das verbrauchte Kühlwasser. Das Pumpenmenü erlaubt die Netzpriorität, das Abklinglager zeigt Füllstand und Rückgewinnungspfad.

## D-55 Energieauftrag und Netzdiagnose · angenommen

Nach dem Elektronikauftrag nimmt die Station 50 Legierungsmodule und 20 Batterien aus normalen Lagern entgegen. Die Lieferung allein schließt den Auftrag. Der 20-Minuten-Betrieb und die Ausfallbehandlung werden automatisiert geprüft. Inhaltsversion 16 ergänzt `energy.delivered`, ältere Spielstände beginnen mit leerer Lieferung. Die Produktionsstatistik zeigt zusätzlich die Netze mit Leistung, Verbrauch, Reserve, Speicher, Prioritäten und Erzeugern. Neue Abschaltungen und Lastabwürfe erzeugen eine einmalige Warnung.

## D-56 Generatoren füllen sich der Reihe nach, Gebäude vom Netz nehmen · angenommen

**Spielerbefund (Test von 0.7.0):** Ein zweiter Generator trug nicht zur Versorgung bei. Nach dem Bau der Forschungsstation war keine Forschung möglich, deshalb musste ein Gebäude abgerissen werden; auch der nächste Miner lief nicht. Der Spieler wünscht sich, ein Gebäude vom Netz nehmen zu können, statt es abzureißen.

**Ursache:** Die Funkversorgung ordnete jeden Verbraucher nur dem nächsten Generator in Reichweite zu. Überschritt dieser 40 MW, stand die ganze Gruppe in Überlast, auch wenn ein anderer Generator in Reichweite Leistung frei hatte.

**Regel Generatorzuordnung (0.7.1):** Verbraucher in ID-Reihenfolge. Für jeden Verbraucher gilt: die Generatoren in Reichweite nach Entfernung, dann nach ID, sortieren. Der nächste Generator, dessen Last mit diesem Verbraucher höchstens 40 MW (`limits.power`) ergibt, nimmt ihn. Hat keiner Platz, nimmt der nächste Generator ihn wie bisher, und seine Gruppe steht in Überlast. Ein gesperrter Verbraucher zählt wie bisher 0 MW.

**Regel Vom Netz nehmen:** Das Feld `off: true` steht an Gebäuden mit Leistungsbedarf (`mw > 0`), gleich ob Funk- oder Leitungsversorgung. Ein Gebäude mit `off` gilt als gesperrt, bevor der Regler geprüft wird. Anzeigequirk: Ein abgeschalteter Verbraucher zählt 0 MW und wird deshalb an dem Generator angezeigt, der ihm am nächsten ist, auch wenn dieser ihn nicht versorgt. Es zählt 0 MW, arbeitet nicht, nimmt keine Flüssigkeit auf, und Sensoren sehen es als untätig. Puffer, Rezept und Auftragsfortschritt bleiben erhalten. Status: "Vom Netz genommen" (vor "Durch Regler gesperrt"). Lampe: untätig, nicht Fehler. In jedem Gebäudemenü, das einen Verbraucher zeigen kann (allgemeines Menü, Forschungsstation, Pumpen, Kühlstation): Schaltfläche "Vom Netz nehmen" beziehungsweise "Wieder ans Netz" mit einem Hinweissatz. Der Status "Vom Netz genommen" steht im Menü, solange das Gebäude abgeschaltet ist.

**Speicherstand:** Schema 15 (`schemaVersion: 15`, Inhalt unverändert). Gespeichert wird `off: true` nur, wenn gesetzt. Validiert wird nur `true` und nur an Gebäuden mit `mw > 0`. Migration `from14` setzt keine neuen Felder.

**Was unverändert bleibt:** Eine einzelne Überlast eines Generators stoppt weiterhin die ganze Gruppe, ohne Abwurf-Ersatz. Der Abwurf nach Netzpriorität im Leitungsnetz (D-52) und die Regeln für Leitungsnetze bleiben unverändert. Die Goldens und die Spielstand-Fixtures bleiben unverändert.

## D-57 Netz-Vereinheitlichung · angenommen

**Anlass:** Im Spielbericht zu 0.7.0 hat ein Spieler Funkversorgung und Leitungsnetz als zwei Welten erlebt. Eine Überlast eines Funkgenerators stoppte die ganze Gruppe, ein Leitungsnetz warf dagegen nach Klassen ab. Für denselben Verbraucher galten zwei Regeln, und die Gruppe stand bei jeder Überschreitung vollständig still (D-11, D-52).

**Regel 1, Ortsnetz:** Funkgeneratoren (`generator`) und Verbraucher mit Leistungsbedarf (`mw > 0`), die an keinem Leitungsnetz hängen, bilden einen Graphen. Ein Generator und ein Verbraucher sind benachbart, wenn der Verbraucher in der Reichweite des Generators liegt (die bestehende 64-m-Metrik aus `power()`). Jede zusammenhängende Gruppe mit mindestens einem Generator ist ein Ortsnetz. Seine Nummer ist die kleinste Generator-ID; sie kann keiner Leitungsnetz-Nummer gleichen, weil Funkgeneratoren nicht verdrahtet werden. Leistung: 40 MW je Funkgenerator, ohne Brennstoff. Leitungsnetze haben Vorrang vor der Funkversorgung (D-11). Verbraucher außerhalb jeder Reichweite: "Keine Versorgungszone" wie bisher.

**Regel 2, ein Dispatcher:** Ortsnetze laufen durch `fuel()` wie Leitungsnetze. In ihnen gibt es noch keine Speicherbanken und keine Reaktoren.

**Regel 3, Abwurf als Präfix (ändert D-52 für alle Netze):** Die Verbraucher eines Netzes werden nach (Priorität aufsteigend, ID aufsteigend) geordnet. In dieser Reihenfolge wird jeder Verbraucher versorgt, solange er passt: `mw ≤ Kapazität − versorgt + (Verbraucher ≤ gehaltener Schlüssel ? halten : zuschalten)`. Der erste, der nicht passt, und alle späteren werden abgeworfen. Die versorgte Menge ist immer ein Präfix dieser Reihenfolge: zuerst die höhere Priorität, innerhalb einer Priorität bleiben die älteren Gebäude am Netz, die neuesten fallen zuerst. Ein zusätzlicher Verbraucher wirft damit nur sich selbst (und die später folgenden) ab, nicht die ganze Gruppe. Damit entfällt "Überlast stoppt die ganze Gruppe" aus D-11.

**Regel 4, Hysterese am Präfix:** Der Klassenmerker `servedClass` entfällt. Gespeichert wird der Schlüssel des zuletzt versorgten Verbrauchers `[Priorität, ID]`. "Halten" und "zuschalten" gelten je Verbraucher: Ist sein Schlüssel kleiner oder gleich dem Schlüssel des Vortickes, gilt Halten, sonst Zuschalten. Die Kühlbereitschaft (D-54) und `powered()` nutzen "Schlüssel ≤ gespeicherter Schlüssel" statt "Priorität ≤ servedClass". Die Speicherung erfolgt im Feld `grid` als `[Netz-ID, Priorität, ID]`, sortiert, nur wenn nicht leer.

**Regel 5, unverändert:** Ganzzahlige Energie, Reihenfolge von Laden und Entladen der Banken, Reaktoren, Kühlung, Auslöseregeln, "Vom Netz nehmen" (gesperrte Verbraucher zählen 0 MW und werden übersprungen), Trockenlauf `fuel(false)` ohne Änderung, Kohle brennt, wenn ein Netz versorgt oder eine Bank lädt.

**Regel 6, Status:** Ein abgeworfener Verbraucher an einem laufenden Netz (Leitung oder Ortsnetz) zeigt "Abgeworfen (Priorität n)". Ein Funkgenerator zeigt "Liefert Strom", oder "Überlast", solange sein Ortsnetz etwas abwirft. Ein Kohlegenerator in einem laufenden Netz mit Abwurf zeigt ebenfalls "Überlast". Die Klassenzeilen im Netzblock zeigen je Priorität "versorgt", "teilweise (x von y MW)" oder "abgeworfen" ("kein Strom", wenn das Netz nicht läuft). Die Zeile mit der Anzahl der Verbraucher aus D-52 bleibt.

**Speicherstand:** Schema 16 (`schemaVersion: 16`, Inhalt bleibt 16). Feld `grid`: `[Netz-ID, Priorität, ID]`, validiert als Ganzzahlen, Priorität 1 bis 9. Migration `from15`: jeder Eintrag `[ID, Klasse]` wird `[ID, Klasse, nächste ID − 1]`. Damit gilt jeder bestehende Verbraucher der Klasse und darunter als versorgt, und ein später gebauter Verbraucher braucht die Zuschalt-Regel, was genau gemeint ist.

**Ausgelassen:** Die Verbraucherliste im Menü zeigt weiterhin nur den Netzblock, nicht den Leistungsanteil je Generator. Die Signalmessung "Reserve" eines Funkgenerators liest nun die Netzreserve (Kapazität − Last) wie bei Kohlegeneratoren, nicht mehr die eigene Füllung.

**Was N2 hinzufügt:** Strommasten mit einem eigenen Versorgungsbereich. Sie verbinden Ortsnetze ohne Kabel und bleiben beim Regelsatz von D-57; N1 ändert dafür nichts an den Feldern außer dem Schlüssel `grid`.

**Was unverändert bleibt:** Die Goldens und die Spielstand-Fixtures bleiben in ihren Daten unverändert. Die Fixture `v16-140-local-grid.json` ist neu und kommt aus diesem Paket.

**Masten mit Versorgungsfläche (Paket N2):**

**Regel 1, Versorgungsfläche:** Ein Strommast versorgt jedes Gebäude aus `linkable()` (Verbraucher mit `mw > 0`, Kohlegeneratoren, Speicherbanken, Reaktoren), dessen Footprint eine der 5 × 5 Zellen um den Mast überlappt: Mastzelle ± 2 Zellen, ein 20-m-Quadrat, Randzellen eingeschlossen. Dafür sind weder Leitung noch Kupferdraht nötig.

**Regel 2, Netzzugehörigkeit:** Ein Gebäude mit eigener Leitung gehört zum Netz dieser Leitung. Liegt es sonst in einer oder mehreren Flächen, gehört es zum Netz des Mastes mit der kleinsten ID unter ihnen. Ein Flächenmitglied verbindet nie zwei Netze und fügt keine Mastnetze zusammen; nur Leitungen verbinden Maste. Ein Mast ohne Leitung bildet ein Netz mit seinen Flächenmitgliedern.

**Regel 3, Vorrang:** Leitung oder Fläche zählt als verdrahtet und geht der Funkversorgung vor (D-11). Die Funkversorgung bleibt der Weg für Gebäude außerhalb jeder Fläche und vor dem Stromnetz-Forschungsstand.

**Regel 4, Leitungen unverändert:** Mast zu Mast und Mast zu Gebäude, 32 m, eine Leitung je Nicht-Mast-Gebäude, 1 Kupferdraht. Eine Leitung von einem Mast zu einem Gebäude in seiner eigenen Fläche ist erlaubt.

**Regel 5, Alte Spielstände:** Kein neues Speicherfeld. Die Flächenzugehörigkeit wird beim Laden abgeleitet (`areaPole`, nicht gespeichert). Gebäude, die in der Fläche eines Mastes lagen und bisher per Funk versorgt wurden, gehören nach dem Laden mit 0.7.2 zum Mastnetz. Das gehört in den Release-Hinweis.

**Regel 6, unverändert:** Dispatcher aus N1 (Präfix-Abwurf, Halten und Zuschalten, Feld `grid`), Reaktoren und Kühlung (D-54), „Vom Netz nehmen“ (D-56), ganzzahlige Energie, Trockenlauf `fuel(false)` ohne Änderung. Folge für Reaktoren: Ein Reaktor in einer Mastfläche bleibt beim Kappen seiner Leitung am Netz; erst ohne Leitung und ohne Fläche schaltet er ab (D-54).

**Umsetzung:** `power()` in `src/simulation/production.ts` baut die Netze; die Fläche wird dort aus den Positionen abgeleitet. Bauvorschau und Inspektion eines Mastes zeigen die 5 × 5-Fläche. Die Fläche ist hell getönt und gerandet. Maschinen- und Speicherbankmenü nennen „über Mast m“, das Mastmenü „Versorgt n Gebäude in der Fläche“. Tests: `tests/integration/pole-area.test.ts`, Fixture `v16-150-pole-area.json`.

## D-58 Siedlungsmodell · angenommen

**Paket A (V0.8):** Daten, Bedarfsmodell und Spielstand 17. Techniken stehen nicht in `implemented`: im normalen Spiel ist nichts davon baubar. Tests setzen `researched` selbst.

**Daten.** Güter: Biomasse `biomass`, Nahrung `food`, Baukit `construction_kit`, Konsumgüter `consumer_goods`. Fluid: Trinkwasser `potable_water` (mL). Rezepte und Gebäude in `src/data/catalog.ts`:

| Rezept | Maschine | Ein → Aus | Ticks |
|---|---|---|---|
| Biomasse anbauen | Farm | Wasser 1000 mL → 4 Biomasse | 240 |
| Wasser aufbereiten | Wasseraufbereitung | Wasser 2400 mL → Trinkwasser 2000 mL | 60 |
| Nahrung herstellen | Nahrungsmittelfabrik | 4 Biomasse, 1 Salz → 4 Nahrung | 240 |
| Baukit fertigen | Montageanlage | 2 Stahlplatten, 2 Beton, 1 Rahmen → 1 Baukit | 120 |
| Konsumgüter fertigen | Konsumgüterfabrik | 2 Kunststoff, 1 Aluminiumbarren, 1 Leiterplatte → 2 Konsumgüter | 300 |

| Gebäude | Kosten | MW | Größe | Freischaltung |
|---|---|---|---|---|
| Farm | 20 Eisenplatte, 20 Eisenstange, 20 Beton | 6 | 3 | Wasser und Nahrung |
| Wasseraufbereitung | 10 Stahlplatte, 20 Beton, 2 Elektromotor, 1 Controller | 8 | 2 | Wasser und Nahrung |
| Nahrungsmittelfabrik | 10 Stahlplatte, 6 Rahmen, 2 Elektromotor | 10 | 2 | Wasser und Nahrung |
| Versorgungshub | 30 Stahlträger, 40 Beton, 10 Rahmen, 4 Controller | 1 | 3 | Siedlungsversorgung |
| Wohnmodul | 50 Baukit, 10 Stahlträger | 1 | 2 | Wohnraum |
| Konsumgüterfabrik | 20 Stahlplatte, 10 Rahmen, 4 Controller, 10 Kabel | 12 | 2 | Zivile Industrie |

Ausbeute je Minute (600 Ticks): eine Farm plus eine Nahrungsmittelfabrik gibt 10 Nahrung; eine Wasseraufbereitung 20 L Trinkwasser; eine Konsumgüterfabrik 4 Konsumgüter. Jede Kette versorgt 100 Einwohner.

**Techniken** (`settlementTechs`, Reihenfolge): Siedlungsversorgung (benötigt Regionale Disposition und Netzspeicher; `reliable_power` aus dem Baum gibt es nicht, `grid_storage` steht dafür), Wasser und Nahrung, Wohnraum, Zivile Industrie, Stadtplanung. Kosten und Ticks wie in der Spezifikation.

**Siedlung** (`src/simulation/settlement.ts`, Feld `SessionWorld.settlement`, null bis zur Gründung):
- Der erste Versorgungshub gründet sie: Bevölkerung 20, Attraktivität 100. Er steht nur in der Ostregion (`regionOf` der Ankerzelle, x ≥ 64) und nur einmal. Abriss setzt `hub` auf null; die Siedlung bleibt. Ein neuer Hub hängt sie wieder an, ohne neue Gründung.
- Wohnraum: 20 mit Hub, 50 je Wohnmodul in der Ostregion. Abgeleitet, nicht gespeichert.
- Strom je Tick: zählt `powered` +1, wenn Hub und alle Wohnmodule der Ostregion versorgt sind (Abschaltung D-56 oder Blockade zählt als unversorgt).
- Jede Minute (`tick % 600 === 0`, nach der Produktion): Bedarf je Klasse `floor((Bevölkerung × Rate + Rest) / 100)`, Rest `mod 100`. Die Buchung entnimmt dem Hub höchstens den Vorrat (nie negativ) und schreibt sie als Verbrauch in das Ledger (Art `supply_hub`), damit die Statistik sie zeigt. Quote je Klasse `floor(gebucht × 100 / Bedarf)`, ohne Bedarf 100. Stromquote `floor(versorgte Ticks × 100 / 600)`. Konsumgüter nur nach Ziviler Industrie.
- Voll (alle Quoten 100): Attraktivität +5 (höchstens 100); ab 5 vollen Minuten in Folge wächst die Bevölkerung um `min(5, Wohnraum − Bevölkerung)`.
- Knapp (eine Quote unter 100) ab 5 Minuten in Folge: Attraktivität −10 (nicht unter 0), Bevölkerung −2 (nicht unter 10). Liegt die Bevölkerung über dem Wohnraum, fällt sie sonst um 2 je Minute, nie unter den Wohnraum und nie unter 10.
- Konstanten: `settlementSpec`. Stock-Obergrenzen: 400 je Gut, 200000 mL Trinkwasser (noch nicht durchgesetzt; Paket B nimmt Vorrat an).

**Festlegungen:** Die Stromaufnahme ist fest je Hub und Wohnmodul (1 MW je Baustein). Eine bevölkerungsabhängige Last würde die 32 Stellen berühren, die `catalog[kind].mw` lesen; sie ist auf später verschoben.

**Spielstand 17:** `settlement` wird nur geschrieben, solange eine Siedlung existiert (wie `grid`); Schema 16 erhält `settlement: null`. Prüfung: Stichproben der Felder, höchstens ein Hub, Hub nur in der Ostregion, die Hub-Kennung ist der vorhandene Versorgungshub; ein Hub ohne Siedlung wird abgelehnt. Testspielstand `v17-160-settlement.json`.

**Was B und C ergänzen:** B: Anschlüsse am Hub (Band, Fahrzeug, Fluidzufuhr für Trinkwasser), Vorratsgrenzen beim Einlagern, eine Liste der Wohnmodule statt der Suche über alle Gebäude in jedem Tick; Trinkwasser erscheint erst dann im Planer. C: Lieferaufträge, Prioritäten, Notversorgung (Stadtplanung).

## D-59 Spielbare Versorgung der Pioniersiedlung · angenommen

Fahrzeuge liefern an bestehende Depots. Die Ware läuft vom Zieldepot per Förderband zum Hub. Der Hub nimmt Nahrung und Konsumgüter über drei rückseitige Anschlüsse an, bis zu 400 Stück je Gut. Der seitliche Rohranschluss nimmt nur Trinkwasser bis 200 Liter an. Die Konsumgüterfabrik hat für ihre drei Zutaten dieselben Eingangszellen wie die Montageanlage. Der Hub und die Wohnmodule haben eigene Inspektoren. Die Liste der Wohnmodule wird nach Änderungen an der Fabrik neu aufgebaut.

## D-60 Siedlungsverwaltung und Abschlusswertung · angenommen

Stadtplanung erlaubt je eine Versorgungsstrecke für Nahrung und Konsumgüter. Auf der Strecke ist die Ware fest eingestellt. Der entsprechend konfigurierte Auslass des Zieldepots führt über eine zusammenhängende Förderlinie zum Hub. Die Disposition prüft den Bedarf an jeder Minutengrenze. Sie deckt bis zu zehn Minuten Bedarf und zieht Vorräte im Hub, entlang der Förderlinie und im Zieldepot sowie dorthin reservierte und noch nicht entladene Waren ab. Normale Strecken behalten ihre Abfahrtsregeln. Eine dringende Teillieferung deckt bis zu eine Minute offenen Bedarf. Sie wird direkt über ein verfügbares Fahrzeug gebucht und erhält Vorrang an der Laderampe. Sperren, freie Ladefläche, Batteriezellen und Gleisblöcke gelten weiter.

Nach Energieauftrag und Ziviler Industrie startet das nächste volle Zeitfenster ab 100 Einwohnern mit genügend Wohnraum. Zehn vollständige aufeinanderfolgende Versorgungsminuten schließen den Auftrag ab. Eine Unterbrechung setzt die laufende Serie zurück. Der erreichte Abschluss bleibt gespeichert. Schema und Inhaltsversion 18 speichern Streckenzuordnungen, laufende Notlieferungen, gewertete Minuten und die Eignung des laufenden Fensters. Ältere Spielstände starten mit leeren Zuordnungen und ohne gewertete Minuten.

## D-61 Planetare Infrastruktur in einer wachsenden Welt · angenommen

V0.9 behält eine einzige simulierte Welt, die wächst (wie D-39 mit der Ostregion). Neue Regionen sind neue Kartenflächen hinter Graten. Die Gesamtplanung ist in fünf Pakete geteilt.

**Architektur:**
- Jede Region wird in jedem Tick vollständig simuliert, gezeichnet oder nicht. Es gibt keine Aggregation in V0.9, außer Paket D zeigt, dass sie nötig ist (headless detaillierte Simulation als sichere P0-Basis).
- Eine Regionsreise ist eine Schnellreise des Spielers zur Ankunftszelle der Region. Sie geschieht nur zwischen zwei Ticks. Die Welt ändert sich dabei nicht. Paket C blendet die Modelle inaktiver Regionen aus.
- Adressen bleiben aus den Positionen berechnet (D-48). System und Himmelskörper sind bis V2.0 feste Konstanten (`world`: Heimatsystem, Grenzwelt). Eigene Welten für andere Himmelskörper gehören zu V2.0 und sind nicht Teil von V0.9.
- Regionsübergreifender Transport und Energie nutzen Depots, Fahrzeuge, Gleise und Stromleitungen. Paket C ergänzt Infrastrukturmodule mit Kapazität (geplant: regionales Terminal für Waren, Überlandleitung für Strom).

**Paketplan:**
- A: Regionsregister, Adressen, Reisen, regionale Statistik, Spielstand 19 (dieser Abschnitt).
- B: dritte Region „Nordregion“ mit ergänzenden Rohstoffen (Geländeversion 6, die Welt wächst), Planetenkarte, Freischaltung per Forschung „regionales Kartieren“, Übersicht über Waren und Energie je Region.
- C: zweite Siedlung, regionsübergreifende Aufträge und Infrastrukturmodule, Ausblenden inaktiver Regionen, Gleichheit aktiv gegen headless.
- D: Profiling mit zehn Regionen, End-to-End-Ziel, Release 0.9.0.

**Reisen (Paket A):**
- `requestTravel(region)` wird nur für eine freigeschaltete Region angenommen, die nicht die aktuelle ist (Region der Spielerposition).
- Die Anwendung geschieht am Anfang des nächsten Frames, also zwischen zwei Ticks. Die Spielerpose geht auf die Ankunftszelle (Bodenhöhe aus dem Gelände, Blick zum Mittelpunkt der Region). Sonst wird nichts aufgezeichnet. Bei Pause greift die Reise sofort.
- Die Logistikkarte (M) zeigt je freigeschaltete Region eine Zeile mit Namen, Gebäudeanzahl und der Schaltfläche „Hinreisen“. Für die aktuelle Region steht „Hier“ und die Schaltfläche ist gesperrt.
- Keine Kosten und keine Reisezeit in V0.9. Der Spieler ist Planer, kein Fahrzeug.
- Die Logistikkarte läuft weiter (D-49). Eine Reise bei laufender Fabrik verändert also Ticks, nicht die Gebäude.

**Regionale Statistik ohne Doppelzählung:**
- Jeder Ledger-Eintrag und jede Pumpenförderung trägt die Region des Gebäudes zum Zeitpunkt der Buchung. Ein abgerissenes Gebäude behält seine vergangenen Einträge in seiner Region.
- `statistics(w, fenster, { region })` zählt nur diese Region. Die Summe über alle Regionen ergibt für jede Ware und jedes Fluid die Gesamtstatistik (Test).
- Das Statistikmenü hat einen Regionenfilter „Alle Regionen“ wie die übrigen Filter.
- Stromnetze bleiben im Statistikmenü auch mit Regionenfilter vollständig: Ein Netz kann über den Pass in beide Regionen reichen und gehört keiner Region allein.
- Die Ablehnung einer gesperrten Region ist in A nur im Code geprüft, weil beide Regionen immer offen sind. Paket B bekommt dafür einen Test, sobald die Nordregion gesperrt beginnt.

**Spielstand 19:**
- `regionsUnlocked` wird nur geschrieben, wenn die Liste vom Standard abweicht (wie `grid` und `settlement`). Schema 18 lädt mit dem Standard (beide Regionen offen).
- Prüfung: nur bekannte Kennungen, keine Dubletten, Werk und Ostregion immer enthalten.
- Inhaltsversion und Geländeversion bleiben unverändert. Festgelegt durch Paket A allein: keine Daten ändern sich.
- Die festen Versionsangaben 18 in den Tests wurden auf 19 gesetzt. Sonst gibt es keine Teständerung.

## D-62 Nordregion und Freischaltung · angenommen

Setzt Paket B von V0.9 um. Grundlage ist die wachsende Welt aus D-61.

**Regeln:**
1. **Welt wächst nach Norden:** `DEPTH` steigt von 64 auf 96 Zellen (384 m), `WIDTH` bleibt 96. Der Zellindex `z * WIDTH + x` bestehender Zellen bleibt gleich. `TERRAIN_VERSION` ist 6.
2. **Relief:** Der Außenrand liegt am neuen Nordrand. Ein Grat bei z 256 m läuft über die ganze Breite, mit einem Pass bei x 126 m (gleiche Form 16/12 m wie der Ostpass, gespiegelt auf x). Der Ostgrat klingt nördlich von z 256 m aus, damit der Norden ein zusammenhängendes Tal ist. Die Höhe bleibt für alle Punkte mit z ≤ 228 m und für alle vorher bebaubaren Punkte gleich. Der Test rechnet die alte Formel als Referenz über die alte 96 × 64 Fläche. Ausgenommen ist der neue Nordpass mit der Rampe, also x 98–154 m bei z 228–256 m (siehe Abweichungen). Props: Die alten Ströme behalten ihre Ziehungen, der Filter bleibt auf den festen 256-m-Zahlen. Props im neuen Pass entfallen. Ein dritter Strom (Seed + 2) besetzt den Nordrand. Die Bodenfarbe der neuen Nordzeilen zieht aus einem eigenen Strom (Seed + 3), sonst verschieben sich alle späteren Zufallsziehungen der Szene, etwa die Erzbrocken, auf die der Durchspieltest zielt.
3. **Region Nordregion:** Grenzen x 0–95, z 64–95. `Region` ist `'home' | 'east' | 'north'`. `regionOf(x, z)` prüft z ≥ 64 zuerst, dann x ≥ 64 für den Osten. Passhälften gehören zu ihrer Seite (z ≤ 63 Werk). Ankunftszelle (31, 74).
4. **Bebaubar** kommt hinzu: Nordtal x 7–88, z 71–88 und Nordpass x 28–34, z 57–70. Nur vorher unbebaubares Land wird bebaubar, alte Spielstände bleiben gültig (D-03, D-39).
5. **Vorkommen** ab Version 6, alle im Nordtal, keines auf dem Pass oder der Ankunftszelle: Wasser 20–22 × 76–77 und 70–71 × 84–85, Kohle 12–13 × 80–81, Eisenerz 40–41 × 74–75, Kalkstein 60–61 × 82–83. Die Ergänzung ist beabsichtigt: Der Norden hat Wasser, Kohle, Eisen und Kalkstein, aber kein Kupfer, Salz, Öl, Quarz, Bauxit, Lithium oder Uran.
6. **Technologien** (Daten in `src/data/tech.ts`, `regionTechs` wie `settlementTechs`): `regional_mapping` „Regionale Kartierung“ verlangt Stadtplanung und Schienentransport, Kosten Computer 20, Frachtcontainer 10, Baukit 20, 1800 Ticks, Zusätze „Nordregion erschließen“ und „Planetare Karte“. Nur sie ist implementiert. Nur Daten, für Paket C: „Interregionaler Austausch“ (Regionalterminal), „Planetares Netz“ (Überlandleitung), „Planetare Koordination“ (Zweite Siedlung, Planetarer Auftrag) mit den in der Spezifikation genannten Kosten und Zeiten.
7. **Freischaltung:** Der Norden beginnt gesperrt (`startRegions` ist Werk und Ostregion). Mit abgeschlossener Regionaler Kartierung kommt er hinzu. Ein Bau, dessen Grundfläche eine gesperrte Region berührt, liefert `regionLocked` mit „Region noch nicht erschlossen“. Das gilt für jede Zelle innerhalb der Karte, nicht nur für den Anker, damit ein Bau auf dem Pass nicht über die Grenze ragt. Zellen jenseits des Kartenrands behalten ihre eigene Meldung. Die Schnellreise prüft `canTravel(unlocked, current, target)`. Gehen ist erlaubt, es gibt keine unsichtbaren Wände.
8. **Spielstände:** Gelände 5 wird weiter akzeptiert, die aktuelle Welt wird wie bisher genutzt (D-03). Die freigeschalteten Regionen folgen allein der Forschung (Werk und Ostregion immer, der Norden mit Regionaler Kartierung) und werden nicht mehr geschrieben; das ersetzt die gespeicherte Liste aus D-61. Das Schema bleibt 19, weil nichts erzwingt, es zu erhöhen. Ein vorhandenes Schema-19-Feld wird weiter geprüft; nennt es den Norden ohne erforschte Regionale Kartierung, wird der Spielstand abgelehnt. Alte Spielstände sehen die Nordvorkommen sofort, weil dort vorher nichts gebaut werden konnte (D-03).
9. **Oberfläche:** Die Regionsliste (M) zeigt den Norden als „Nordregion · gesperrt · Regionale Kartierung“, nach der Freischaltung wie die anderen. Die Logistikkarte zeigt die größere Welt. Die Settlement-Regeln bleiben: Der Versorgungshub steht nur im Osten.

**Abweichungen von der Spezifikation:**
- Die Höhen-Referenz schließt die Rampe des Nordpasses (x 98–154 m, nicht nur 110–142 m) bei z 228–256 m aus. Die Rampe nutzt dieselbe 16/12-m-Form wie der Ostpass, dort weicht die Höhe bewusst ab.
- Der Result-Schlüssel heißt `regionLocked`, weil `locked` schon für Folgeaufträge vergeben ist.

**Offen:** Die Welt wächst auf 96 × 96. Messung und Profiling mit zehn Regionen folgen in Paket D.

## D-63 Planetenkarte · angenommen

Setzt Paket B2 von V0.9 um. Die Logistikkarte (M) heißt jetzt Planetenkarte und zeigt je Region einen Überblick.

**Regeln:**
1. **Freischaltung in der Registry:** Jede Region trägt optional `unlock`, der Norden `regional_mapping`. `regionsUnlocked` ergibt sich daraus: eine Region ist offen, wenn sie keinen Tech verlangt oder der Tech erforscht ist. Das Ergebnis bleibt wie bisher. Die gesperrte Zeile nennt den Tech aus der Registry statt eines festen Namens.
2. **Überblick je Region** (`regionOverview` in `src/simulation/planet.ts`, reine Daten): Vorkommen (Erze und Fluide mit Vorkommen in der Region, aktuelle Geländeversion, Reihenfolge der Katalogliste), Gebäude, Depots, Bahnhöfe, die drei Waren mit der höchsten Produktionsrate je Minute aus `statistics(w, 3000, { region })` (nur Raten über null) und Strom in MW. Erzeugung gilt wie in `grid().capacity`: 40 MW je Generator, der läuft oder Kohle hält, 200 MW je bereitem Reaktor. Bedarf ist die Summe der Verbraucher der Region ohne abgeschaltete Verbraucher (`!w.blocked(b)`).
3. **Karte:** Die Regionsgrenzen kommen aus der Registry, mit Namen. Vorkommen erscheinen als kleine Felder (Erz und Fluid je eine Farbe). Eine gesperrte Region liegt unter einem grauen Schleier mit dem Hinweis „gesperrt“; ihre Vorkommen bleiben darunter sichtbar. Spielermarke und Routen bleiben.
4. **Aufbau des Menüs:** Zuerst die Übersichtstabelle (eine Zeile je Region: Region, Zustand, Vorkommen, Gebäude, Waren, Strom), danach Karte und Routenliste. Die Tabelle wird nur neu gebaut, wenn sich Aufbau oder Zustand ändern (Schaltflächen, Vorkommen). Die Zahlen setzt der 500-ms-Takt als Text, damit ein Klick auf „Hinreisen“ nicht verloren geht. Eine gesperrte Zeile zeigt ihre Vorkommen, aber keine Zahlen.
5. **Taste M** bleibt die einzige Öffnung. Keine neuen Tasten.

**Warum die Summen je Region gebildet werden:** Die Übersicht soll zeigen, was in einer Region passiert. Eine Region hat Gebäude, Waren und Vorkommen, die sich der Region eindeutig zuordnen lassen. Die Strom-Netze bleiben global (D-61), deshalb ist die Strom-Zahl eine Summe je Region und kein Netz. Ein Netz über den Pass würde sonst einer Region zugeschlagen, die es nur zum Teil versorgt.

**Abweichungen:** Keine Simulation und kein Spielstand geändert. Schema 19 und die Testdaten bleiben.

## D-64 Zweite Siedlung · angenommen

Setzt Paket C1 von V0.9 um. Grundlage sind D-58 bis D-63.

**Regeln:**
1. **Technik:** `interregional_exchange` „Interregionaler Austausch“ ist umgesetzt (Voraussetzung Regionale Kartierung, Kosten unverändert). Zusatz: „Zweiter Versorgungshub in der Nordregion“. `planetary_grid` und `planetary_coordination` bleiben reine Daten. „Zweite Siedlung“ entfällt aus den Zusätzen der Planetaren Koordination, „Planetarer Auftrag“ bleibt.
2. **Eine Siedlung je Region:** `Settlement.region` ist `'east' | 'north'`. `SessionWorld.settlements` enthält höchstens eine Siedlung je Region, Ostregion vor Nordregion. Ein Versorgungshub steht in der Ostregion oder, mit Interregionalem Austausch, in der Nordregion, je Region nur einer. Er gründet die Siedlung seiner Region. Ein neuer Hub hängt sie wieder an, ein abgerissener Hub lässt sie ohne Hub (wie D-58).
3. **Alles je Siedlung:** Die Funktionen in `src/simulation/settlement.ts` nehmen die Siedlung `s` entgegen, statt `w.settlement` zu lesen. Wohnraum zählt die Wohnmodule der Region der Siedlung. Der Strom prüft diese Module, das Förderband endet am Hub der Siedlung, Strecken, Zuordnung, Notversorgung und Abbuchung nutzen `s.routes`. `settlementAllowance(w, route, urgent)` sucht die Siedlung, deren `routes` die Strecke enthält. `advanceSettlement` läuft über die Siedlungen in Reihenfolge. Die Platzierungsregel für Wohnmodule bleibt unverändert: Ein Modul außerhalb der Region einer Siedlung wohnt wie bisher niemandem.
4. **Ziel:** Das Siedlungsziel (D-60) gehört nur der Ostsiedlung. Die Nordsiedlung hat kein `goal`, ihre planetare Ordnung folgt in C3. Die Regeln des Ziels bleiben unverändert.
5. **Fehlende Strecke sichtbar:** Für jede Siedlung mit Hub und jede Ware mit Bedarf über null, die keine Strecke zum Hub liefert (`missingSettlementRoutes`), steht „Keine Strecke liefert <Ware> zur Siedlung <Region>“ im Hub-Inspektor und im Regionsblock der Planetenkarte, eine Zeile je Ware. Trinkwasser wird nicht geprüft, weil es keinen Lieferpfad-Test gibt. Geprüft werden Nahrung und Konsumgüter.
6. **Spielstand 20:** `settlements` ersetzt `settlement`. Die Liste fehlt, solange keine Siedlung existiert. Migration 19 → 20: ein altes `settlement` wird `[{ ...settlement, region: 'east' }]`. Prüfung: höchstens eine Siedlung je Region, Ostregion vor Nordregion, jeder Hub ist der Versorgungshub seiner Region, jeder Versorgungshub gehört zu genau einer Siedlung, eine Nordsiedlung verlangt Interregionalen Austausch, das Ziel gehört nur der Ostregion. Inhaltsversion 19. Testspielstand `v20-190-two-settlements.json`.
7. **Oberfläche:** Jede Siedlung wird mit ihrer Region benannt („Siedlung Ostregion“, „Siedlung Nordregion“). Der Hub-Inspektor zeigt die Siedlung seines Hubs. Die Phasenführung und die Zielzeile nennen weiter die Ostsiedlung. Der Regionsblock der Planetenkarte zeigt „Siedlung: <Einwohner> Einwohner“ für eine Region mit Siedlung. Die Meldung zu einem Hub in falscher Region nennt beide Regionen.

**Warum je Region eine Siedlung:** Ein Versorgungshub bindet Wohnraum, Strom und Lieferwege an eine Region. Zwei Siedlungen in derselben Region würden dieselben Wohnmodule und Stromnetze teilen, deshalb gibt es je Region höchstens eine. Die Siedlungen sind sonst unabhängig: Die Ostsiedlung rechnet dieselben Zahlen wie ohne Norden (Test).

**Warum das Ziel Ost bleibt:** Das Ziel (D-60) ist der Abschluss der Pioniersiedlung und hängt an Energieauftrag und Ziviler Industrie. Eine zweite Zielreihe würde den Abschluss doppelt werten. Wie der Norden zum Ziel beiträgt, entscheidet die planetare Ordnung (C3). Bis dahin hat der Norden kein Ziel.

Nach einem Bandumbau kann eine Strecke einen anderen Hub erreichen. Eine gültige neue Zuordnung löst die alte in derselben Aktion. Eine abgelehnte Zuordnung ändert nichts. Der Import weist doppelte Streckenzuordnungen zurück, damit die Reihenfolge der Siedlungen keinen Einfluss auf die Disposition hat.

**Abweichungen:** Keine.

## D-65 Regionalterminal und Produktionsplaner · angenommen

V0.9 C2 nutzt das vorhandene Straßen- und Schienensystem. Ein Regionalterminal ist ein nachrüstbares Modul einer Fernstrecke. Die Strecke behält ihre Depots, ihre Fahrzeuge und ihre Fahrzeit. Ein zusätzlicher Gebäudetyp würde dieselben Umschlagplätze ein zweites Mal modellieren.

1. Nach Interregionalem Austausch verarbeitet die Montageanlage zwei Baukits, einen Controller und vier Kabel in 300 Ticks zu einem `infrastructure_module`. Das Einrichten eines Zielbestands auf der Planetenkarte kostet ein Modul. Ändern ist kostenlos. Beim Abbau muss ein Platz im Inventar frei sein. Ein eingebautes Terminal blockiert den Warenwechsel und das Löschen der Strecke.
2. Der Zielbestand ist eine ganzzahlige Stückzahl zwischen eins und der Depotkapazität. Pro Zieldepot und Ware ist ein Terminal möglich. Die Strecke muss zwei verschiedene Regionen und eine feste Ware haben. Eine am Hub disponierte Strecke kann erst nach Aufheben der Zuordnung ein Terminal bekommen. Der umgekehrte Wechsel erfordert den Abbau.
3. Ein Terminal prüft jede volle Spielminute. Der Fehlbestand ergibt sich aus dem Zielbestand abzüglich Lager, reservierter und geladener Ware aller ankommenden Aufträge. Rückfahrten zählen nicht. Alle eingehenden Waren belegen Platz. Quellreserve, Batterien, Fahrzeugkapazität, Gleisblock, Sperre und Umschlag gelten wie bisher. Laufende Aufträge bleiben nach Ändern oder Abbau erhalten. Die ursprüngliche Abfahrtsregel gilt nach Abbau wieder. D-51 misst weiterhin die tatsächlichen Entladungen.
4. Der Planer zeigt den Bedarf einer lokal aufgebauten Kette mit den Standardrezepten, vergleicht ihn mit vorhandenen Rezepten und zeigt Rohstoffquellen in erschlossenen Regionen. Produktionsraten stammen aus der regionalen Statistik der letzten fünf Minuten. Transport hat sein eigenes Fenster aus D-51. Eine importierte Ware zählt am Ziel nicht als Produktion.
5. Schema 21, Inhalt 20, Gelände 6. Nur Strecken mit Terminal enthalten `stockGoal`. Ältere Spielstände haben kein Terminal und behalten ihre ursprüngliche Disposition. Neue Teststände v21-200 und v21-210. Zum Testen benutzt `Vorschau-V09.cmd` ein getrenntes Profil im ignorierten Verzeichnis `.local`.

Die drei Regionen laufen auf derselben Tickfolge. Das Entfernen entfernter Objekte aus der Darstellung, regionale Stromleitungen und der planetare Auftrag sind eigene Folgearbeiten.

## D-66 Planetares Netz · angenommen

V0.9 C3 ergänzt die vorhandenen Strommasten um eine schaltbare Verbindung zwischen Regionen. Die örtlichen Netze bleiben eigenständig. Das ermöglicht eine begrenzte Übertragung und erhält die bisherigen Leitungen am Pass.

1. Nach der Forschung „Planetares Netz“ fertigt die Montageanlage in 300 Ticks ein Netzmodul (`grid_module`) aus zwei Legierungsmodulen, vier Kupferspulen und einem Controller. Zwei Netzmodule und je ein Kabel pro angefangene 40 m verbinden zwei freie Masten in verschiedenen Regionen. Die Kosten folgen der Luftlinie. Die Leitung verläuft unterirdisch. Die Karte zeichnet die Trasse, die Welt zeigt an beiden Masten einen Transformator.
2. Die Übertragung ist verlustfrei und je Leitung auf 20 MW begrenzt. Die lokale Erzeugung deckt zuerst den gesamten lokalen Bedarf. Ein Überschuss kann Verbraucher anderer Netze versorgen. Erst danach laden lokale Speicher. Es gibt keine Weiterleitung von Importen und keinen Handel mit Speicherenergie. Ausfälle an einer Seite können die Richtung umkehren.
3. Das System prüft pro Tick die verfügbare Leistung vor der Brennstoffbuchung. Mehrere Leitungen zu einem Empfänger werden gemeinsam auf die nächste schaltbare Last geprüft. Die bekannte Reihenfolge nach Priorität und Gebäude-ID bleibt erhalten. Bei konkurrierenden Empfängern bestimmt die kleinste Mast-ID der jeweils ersten geeigneten Leitung die Reihenfolge. Gebucht wird nur die tatsächlich nutzbare Leistung. Eine reine Abgabe ohne lokalen Verbrauch benötigt Brennstoff.
4. Trennen erhält die Module, der Abbau gibt sie samt Kabeln ins Inventar zurück. Reicht der Platz nicht, bleibt die Leitung erhalten. Solange eine Leitung existiert, kann keiner der beiden Masten abgerissen werden. Fehlt der lokale Anschluss oder gehören beide Masten nach einem Umbau demselben Netz an, ruht der Austausch.
5. Schema 22 mit Inhaltsversion 21 speichert die sortierten Mastpaare und den Schaltzustand in `gridLinks`. Alte Stände laden ohne Verbund. Die tatsächliche Übertragung wird bei der Vorschau und nach dem Laden ohne Energieverbrauch neu berechnet. Der Teststand v22-220 baut auf v21-210 auf und enthält im Norden keinen Kohlevorrat mehr.
6. Im fortgeschrittenen Spiel verdeckten bei 1280 × 720 die Bauoptionen den unteren Teil des Masts. Die Leiste zeigt die freigeschalteten Zifferntasten und die aktuelle Auswahl aus dem Baukatalog. Alle Gebäude bleiben über B erreichbar.

## D-67 Regionale Darstellung und Planetare Koordination · angenommen

1. Die aktuelle Kamera bestimmt die sichtbaren Regionen. Die Ansicht lädt Fabrikmodelle bei einem Abstand des Sichtbereichs zur Region von höchstens 20 m und behält sie bis 32 m. Das deckt auch die Länge eines Zuges am Pass ab. Die große Draufsicht kann alle drei Regionen zeigen. Gelände und Landschaft bleiben durchgehend sichtbar. Die Simulation läuft für jede Region detailliert weiter. Der Spielstand enthält keine Kamerafilter.
2. „Planetare Koordination“ kostet nach „Planetares Netz“ 40 Computer, 40 Baukits, 20 Batterien und 2.400 Forschungsticks. Die Montageanlage bündelt fünf Nahrung und zwei Konsumgüter in 150 Ticks zu einem Versorgungspaket (`regional_supply_kit`). Inhaltsversion 22 nutzt die vorhandenen Waren-, Rezept- und Forschungsfelder von Schema 22.
3. Ein Paket beansprucht einen Frachtplatz. Am Hub wird es in einem Schritt ausgepackt, sobald Platz für beide Waren ist. Bis dahin bleibt es auf dem Förderweg. Der Hub bucht das Paket einmal aus. Das Auspacken erhöht den Vorrat, ohne lokale Produktion vorzutäuschen. Die Regionalterminals können Pakete bestellen. Die Notversorgung bleibt bei den einzeln zugeordneten Waren.
4. Die Karte zeigt den Bedarf der nächsten 20 Minuten bei voller Versorgung, unverändertem Wohnraum und dem daraus folgenden Wachstum. Grundlage sind Einwohner, bisherige volle Minuten, Verbrauchsreste und Hubvorräte. Fahrten und künftige Wasserzuflüsse bleiben offen, bis die Ware eintrifft. Die angezeigte Paketmenge deckt den größeren der beiden Warenfehlbeträge. Trinkwasser und Strom brauchen weiterhin eigene Anschlüsse. Die Prognose ist keine Auftragswertung. Das Endziel folgt in D.

## D-68 Planetarer Auftrag · angenommen

1. Nach dem Ostziel aus V0.8, „Planetare Koordination“ und dem Bau beider Hubs beginnt die Wertung mit der nächsten vollständigen Spielminute. Nahrung, Trinkwasser, Strom und Konsumgüter müssen in beiden Siedlungen 20 Minuten in Folge zu 100 % gedeckt sein. Der frühere Erfolg mit 100 Einwohnern bleibt gültig. Für den planetaren Auftrag gibt es keine weitere Einwohnergrenze.
2. Alle drei Regionen müssen während dieser 20 Minuten am Austausch beteiligt sein. Dazu zählen tatsächlich entladene Waren zwischen Regionen oder übertragene Leistung über eine Überlandleitung. Zwei verschiedene Regionspaare genügen, unabhängig von der Richtung. Rücktransport, Streckenplanung, ein geladener LKW auf dem Weg zum Ziel und die Netzvorschau lösen keine Wertung aus.
3. Ein Ausfall setzt Serie und Nachweise zurück. Fehlt bei voller Versorgung der zweite Austausch, bleiben die letzten 19 Minuten mit ihren Nachweisen für die nächste Auswertung erhalten. Die Karte zeigt die beteiligten Paare und den letzten Engpass. Bei Abschluss speichert das Spiel und bietet Weiterspielen an.
4. Schema 23, Inhalt 22, Gelände 6. Das optionale Feld `planetaryGoal` enthält die Zahl voller Minuten und je Regionspaar die letzte belegte Spielminute. Beim Abschluss werden die Endminute und die dazugehörigen Belege dauerhaft festgehalten. Der Import prüft Zeitfenster, Voraussetzungen und Plausibilität. Diese Prüfung kann die Herkunft frei bearbeitbarer JSON-Dateien nicht garantieren. Ältere Stände erhalten keine rückwirkende Wertung.
5. Zehn Regionen werden für die Messung mit drei unabhängigen Spielständen zu je drei Regionen und einem zusätzlichen Werk simuliert. Die Ergebnisse begründen vorerst keine Aggregation. Die spielbare Karte bleibt bei drei Regionen.
6. Die zehn vollen Minuten des Ostziels müssen vor der planetaren Serie liegen. Frühester Wertungsbeginn ist deshalb Tick 6.001, die erste mögliche Austauschminute ist 11 und der früheste Abschluss liegt am Ende der Minute 30. Bei einem bereits abgeschlossenen Auftrag dürfen spätere Engpässe die aktuelle Serie unterbrechen. Reicht die aktuelle Versorgungsserie noch bis zur Abschlussminute zurück, muss sie auch die 20 gewerteten Minuten umfassen. Bei älteren Spielständen ohne laufenden Auftrag begrenzt der erste Tick einen zu hohen Stromzähler auf die tatsächlich verstrichene Zeit.

## D-69 Concept-Atlas-Modelle · angenommen

Setzt das erste Designpaket K1 des Concept Atlas um. Grundlage ist das Konzeptblatt `docs/concepts/04_elektronik.jpg` und die Übergabe in `docs/concepts/ARTWORK_HANDOVER.md`. Die sieben Elektronik- und Automatisierungsmodelle (Siliziumofen, Waferstation, Halbleiterfertiger, Leiterplattenlinie, Elektronikassembler, Messstelle, Regler) erhalten ein neues Erscheinungsbild. Die übrigen Typen bleiben unverändert.

**Regeln:**
1. **Modellstil mit Rückfall:** Die Einstellung „Modellstil beim Neustart“ wählt zwischen „Concept Atlas“ (Standard) und „Klassisch“. Sie gilt wie der Renderer ab dem nächsten Start. Der klassische Pfad bleibt unverändert. Die Modelle liegen in `src/rendering/concept.ts`. `conceptModel(kind, kit)` fügt die Teile über `box()` und `cyl()` der Fabrik hinzu und meldet, ob es ein Konzeptmodell für die Art gibt. Die Fabrik ruft das im Konzeptstil vor dem klassischen Zweig auf. Arten ohne Konzeptmodell behalten ihr klassisches Aussehen.
2. **Palette:** Industrieorange `#D88A2D`, Graphit `#29343A`, Stahl `#849398`, Petrol `#32666A`, Betriebslicht `#53CFD0` und Prozesshitze `#FF9B42` (leuchtend), Keramik `#CFD3CC` und Leiterplatte `#2E7D4F`. Diese Materialien gibt es nur für Konzeptmodelle. Die klassischen Materialien bleiben unverändert.
3. **Bausatz:** Gemeinsame Hilfsfunktionen in `concept.ts`: Graphitplatte (3,7 m bzw. 7,6 m, Höhe 0,3 m) mit Stahlkante, vier orangefarbene Eckpads, Keramikdach mit Graphitrand, schmaler Betriebslichtstreifen, Lamellenpaneel aus dünnen Stahllamellen, einfacher Roboterarm und kurzer Stahlstutzen mit orangefarbenem Ring.
4. **Modelle:** Jedes Modell bleibt im Grundriss, Front ist +z bei Drehung 0 (wie die klassischen Modelle). Stutzen und Flansche werden wie bisher danach gezeichnet und bleiben erreichbar. Die Modelle wurden anhand des Konzeptblatts gebaut (Siliziumofen: orangefarbene Hochkammer mit Prozesshitzetür, Keramikdach mit drei Stutzen, Annex mit Lamellen; Waferstation: Graphithalle mit Polierteller zwischen zwei Armen; Halbleiterfertiger: geschlossene Halle mit drei Petrolfenstern und Säurerohr; Leiterplattenlinie: Halle mit Förderbett, grünen Platinen und drei Armen; Elektronikassembler: Halle mit Petrolglas, zwei Armen, zwei Gerätekästen; Messstelle: orangefarbener Sockel, Stahlmast, Messkopf mit Cyan-Linse; Regler: Schrank mit Keramikdach, Anzeige mit vier Balken, drei Tasten, Signalleuchte).
5. **Statusleuchten und Antriebsbalken:** Im Konzeptstil stammen Position und Höhe dieser sieben Arten aus einer Konzepttabelle in `concept.ts` (gleiche Form wie `animated.ts`). Die klassischen Werte bleiben unverändert.

**Warum ein Schalter statt einer Ersetzung:** Der klassische Stil ist Rückfall für ältere Geräte und für den Vergleich. Der Schalter wirkt wie der Renderer beim Neustart, damit die Fabrik nicht während des Spiels umgebaut wird.

**K3 Chemie:** Wasserpumpe, Ölpumpe, Raffinerie, Polymeranlage, Chemiewerk, Polymer-Lieferdepot und Brennstofflager folgen `docs/concepts/03_chemie.jpg`. Im Konzeptstil ersetzen die Konzeptteile den klassischen Rumpf dieser Arten; Stutzen und Flansche bleiben unverändert. Statusleuchten und Antriebshöhen stehen in den Konzepttabellen.

**Warum eine Leuchte je Gebäude:** Die klassische Leuchtenschleife setzt zwei diagonal gegenüberliegende Säulen. Die Konzeptdächer decken nur eine Hälfte des Grundrisses, die zweite Säule stünde frei in der Luft. Im Konzeptstil steht deshalb eine Säule auf dem Dach oder der Oberseite des Schranks.

**K4 Logistik & Fluid:** Zwölf Modelle folgen `docs/concepts/01_logistik.jpg`: Förderband und Förderband Mk2, Kurvenband und Kurvenband Mk2 (beide Hände), Verteiler, Zusammenführer, Durchgangslager, Rohr, Rohrbogen, T-Stück, Ventil und Tank. Die Bandoberfläche liegt auf `beltTop` (0,61 m) in `concept.ts`; `animated.ts` rechnet die Höhe der Felsbrocken davon ab (`beltTop + 0,03`); im klassischen Stil ändert sich keine Höhe. Die übrigen Güter behalten ihre Höhe wie bisher. Stutzen, Flansche und Füllstandsanzeige bleiben unverändert. Das Ventil erhält eine Statusleuchte auf dem Sockel, einen Antriebsbalken hat es nicht.

**Abweichungen:** Keine Simulation, keine Katalogmaße, keine Ports und keine Spielstände geändert. Die Testfixtures bleiben unberührt. Die Grafik-Tests pinnen den klassischen Stil fest, wo sie klassische Leuchtenpositionen prüfen. Die Modelle sind bisher nur in den gezeigten Winkeln geprüft. K3 bis K5 folgen.

**K2 Schwerindustrie & Energie:** Sechs weitere Konzeptmodelle (Koksofen, Stahlwerk, Montageanlage, Forschungsstation, Kohlegenerator, Strommast) folgen dem Konzeptblatt `docs/concepts/02_industrie.jpg`. Sie nutzen denselben Bausatz und die Tabellen in `concept.ts` für Statusleuchte und Antriebshöhe. Der Strommast behält seinen Leitungsansatz bei 6,3 m. Die Variante „Grid“ zeigt dasselbe Konzeptmodell ohne Transformatorschrank. Die Trommel des Kohlegenerators ist statisch wie im klassischen Modell, es gibt keine animierte Turbine. Im Konzeptstil zeichnet die Fabrik für diese Arten keine klassischen Grundplatten, Stützen und Schienen mehr; der klassische Stil bleibt unverändert.

**K5 Natur & Landschaft:** Die Landschaft folgt `docs/concepts/05_natur.jpg` und `06_landschaft.jpg` (Handover, Abschnitt Natur und Weltgestaltung, Punkt 4). Im Konzeptstil wird die Vertexfarbe des Geländes gesetzt: gelbgrüner Talboden, graue Felsränder und Flanken nach Höhe und Steigung. Bäume bekommen drei Familien: Kompakttanne (gestufte Kegel), Hochlandnadelbaum (schmaler, mit Spitze, auf Höhe über 6 m) und Flussuferlaubbaum (runde Krone, nur nahe Wasservorkommen). Die Baumpositionen aus `props()` bleiben, dazu kommen zusätzliche Bäume am freien Rand. Unterholz aus Grasbüscheln, Farnen und Sträuchern sowie die Vorkommen (Quarz blaugrau, Seltenerde violettgrau, Salz hell) sind rein optisch: Instanzen ohne Pick und ohne Kollision, mit drei zusätzlichen Zeichenaufrufen. Auf Bauland, Pässen, Vorkommen und im Stationshof wächst nichts; Bauland-Nachbarkacheln nur zu einem Drittel. Die neuen Zufallsströme (SEED + 30, SEED + 31) ziehen getrennt; Erzader-Positionen und die Klassisch-Geometrie bleiben unverändert.
**Fluss offen:** Der Fluss (ENV 07 auf `06_landschaft.jpg`, Flusslauf und Uferzone) ist nicht umgesetzt. Er braucht eine eigene Geländespezifikation und Migration laut Übergabe, weil er Höhen und Bauland berührt.

## D-70 Industrial Foundations · 15.12.2026

**Regelwahl und Spielstände.** „Neues Spiel“ legt eine leere Welt mit Feldwerkstatt an (Schema 24, Inhalt 23, Gelände 6). „Klassik · V0.9“ sowie die alten Spielstände behalten Starter, kostenlose Funkversorgung, Mastflächen, Bandbetrieb und Brennticks nach D-11, D-24 und D-57. Sie schreiben weiter Schema 23, Inhalt 22. Die Versionspaare werden vor dem Aufbau der Gebäude geprüft. Kein automatischer Umbau alter Fabriken. Die Anleitung steht in [Industrial Foundations](INDUSTRIAL_FOUNDATIONS.md).

**Handarbeit.** E auf einem freien Flöz halten. Alle sechs Ticks beginnt ein Schlag. Kalkstein, Kohle und Salz brauchen zwei Schläge, Eisen und Kupfer drei, andere Vorkommen fünf. Loslassen oder Zielwechsel beendet die laufende Sequenz. Geerntete Sträucher liefern acht Biomasseeinheiten und wachsen nach 900 Ticks nach. Klappwerkbank, Feldofen mit Meiler und Metallwerkbank sind tragbare Ausbaustufen im Inventar. Der Meiler liefert zehn Portionen Holzkohle je Biomasse. Schmelzen kostet je eine Portion. Serien bis zehn Stück laufen im Spiel und bei offener Werkstatt weiter. Kosten und Ausgabe werden gemeinsam beim Abschluss jedes einzelnen Stücks gebucht. Ein Miner erfordert handgesammeltes Eisenerz, selbst geschmolzenes Eisen und die ausgerüstete Metallwerkbank.

**Energie.** Der Mast ist von Beginn an verfügbar und hat vier lokale Anschlüsse. Andere Geräte haben einen. Leitungen dürfen höchstens 32 m lang sein und kosten einen Draht je angefangene 8 m. Abriss und Trennen erstatten exakt diese Menge. Es gibt weder Funk noch automatische Mastflächen. Biomasse liefert höchstens 15 MW je Generator, Kohle 40 MW. Eine Einheit hat 1.200 bzw. 400 MJ elektrisch nutzbare Energie. Der Rest wird in ganzen kJ gespeichert. Der Dispatcher rechnet die versorgte Last einschließlich lokaler Speicherladung und Nettoexport ab. Er beachtet Import und Entladung. Verbraucher ziehen auch im Leerlauf ihre Nennleistung, bis sie abgeschaltet werden. Reaktoren behalten ihre bisherigen Brennzyklen und Kühlanforderungen.

**Vereinfachungen.** Förderabschnitte nutzen einen elektrisch versorgten Maschinenanschluss oder ein angeschlossenes Erzeugernetz mit versorgtem Verbraucher. Ihr Antrieb ist in der Maschinenlast enthalten. Reine Lagerstrecken ohne Antrieb stehen. Ab 3 × 3 Feldern ist ein Fundament mit einem zusätzlichen Beton pro Feld in den Baukosten enthalten. Die Pumpe verliert linear bis 12 m Förderhöhe an Durchsatz. Maßgeblich ist der höchste Punkt des gemeinsamen Netzes inklusive Tankfüllhöhe bis 4 m. Das Modell bildet keine einzelnen Druckverluste an Abzweigen ab. LKW und Züge beachten Stückzahl, Masse und Ladevolumen. Die Transportwerte in `src/data/materials.ts` gelten für Spielgebinde, nicht für den Rucksack oder eine vollständige chemische Massenbilanz. Das MW-System, die Fördermengen und die Regeneration sind Spielwerte.

## D-71 V0.9.6 Construction & Interface · angenommen

**Paketplan.** V0.9.6 folgt ROADMAP_V09X.md: A Ausgangsbasis (Screenshot-Satz, Benchmark-Stil, Bewuchsabstand), B Baukatalog und Schnellwahl, C Bauvorschau und Linienbau, D Kopieren, Sammelabriss und Rückgängig, E Baugruppen, F Inspektor. A bis F sind umgesetzt und als 0.9.6 veröffentlicht.

**Screenshot-Satz (0.9.6-A).** `npm run test:baseline` (baseline.config.ts, Verzeichnis tests/baseline) ist nicht Teil von test:e2e. Er zeigt neun feste Szenen: Spawn, Handarbeit, Eisenlinie, Stromnetz, Chemie, Zug, Siedlung, Karte und voller Baukatalog. Jede 3D-Szene läuft in beiden Modellstilen, bei 1920×1080. Spawn, Karte und Katalog zusätzlich bei 1280×720. Dateiname `<Szene>-<Regeln>-<Stil>-<Breite>.png`. Regeln sind Foundations (Spawn und Handarbeit) oder Klassik (Spielstände). Die Bilder liegen in test.info().outputPath und in `.local/baseline/<Kurz-Hash>/` mit index.md. `.local/` ist ignoriert. Keine Bilder in git.

**Bekannte Grenzen des Satzes.** Der Logistikplan (M) hält die Fabrik laufend (D-49, D-51), daher ist dieser Schuss nicht eingefroren. Die Handarbeit hat keinen festen Zeitpunkt des Schlags. Die Tageszeit der Szene ist nicht fixiert. Die übrigen Szenen sind eingefroren, indem Esc die Simulation anhält, bevor der Schuss fällt. Die Tickzahl kann dabei um wenige Ticks schwanken.

**Benchmark-Stil.** Die Ergebnis-JSON enthält `modelStyle` (Stil der laufenden App, aus den Einstellungen) und `ruleMode` (`foundations` oder `classic`, aus dem Welt-Flag). `IRON_FRONTIER_BENCHMARK_STYLE=classic|concept` setzt den Stil vor dem Laden; Standard ist Konzept. Die Dateinamen der Ergebnisse bleiben gleich. Die committeten Referenzdateien wurden in diesem Schritt nicht neu geschrieben, weil sie ohne Stilangabe gemessen wurden.

**Messstreuung.** Derselbe Stand liefert im Logistikszenario zwischen 85 und 101 FPS (Laptop, WebGPU). Leistungsvergleiche nehmen deshalb den Median aus mindestens drei Läufen je Stand und nennen die Spannweite; Unterschiede unter 15 % gelten aus Einzelläufen nicht als Rückschritt.

**Bewuchsabstand.** Unterholz und zusätzliche Bäume (nur Konzeptstil) halten 1,5 m plus eigenen Radius von jeder gesperrten Zelle und jedem Pass. Gesperrt sind Bauland, Vorkommen, Flüssigkeitsvorkommen und der Stationshof. Der Klassikstil bleibt unverändert. Der Test in tests/unit/natur-concept.test.ts prüft das per Abtastung.

**Baukatalog und Schnellwahl (0.9.6-B).** Jeder Gebäudetyp hat eine von elf Kategorien und Suchbegriffe (`kindMeta` in `catalog.ts`). Die Suche `searchCatalog` ignoriert Groß- und Kleinschreibung, setzt ae, oe, ue und ss gleich ä, ö, ü und ß und ordnet nach Namensanfang, Namensteil und Suchbegriff. Das Baumenü (B) hat Suchfeld, Kategoriechips, Favoriten (Stern, erst ab einem Favoriten als eigener Chip) und je Eintrag ein im Code gezeichnetes Kategoriesymbol. Die zehn Schnellwahlplätze (`quickSlots`) und die Favoriten stehen in den Einstellungen, nicht im Spielstand. Standard sind die ersten zehn Katalogeinträge, die Tasten 1–0 verhalten sich in einem neuen Profil also wie bisher. Belegt wird im Baumenü: Eintrag wählen, Ziffer drücken. Die Leiste zeigt immer alle zehn Plätze; gesperrte Plätze sind abgeblendet statt ausgeblendet, leere zeigen „frei“. Eine Auswahl außerhalb der Plätze erscheint als elfter Eintrag. Das Inventar (Tab) gruppiert nach Rohstoffen, Zwischenprodukten, Bauteilen und Werkzeugen; leere Gruppen bleiben verborgen.

**Bauvorschau und Linienbau (0.9.6-C).** Eine ungültige Vorschau ist rot und trägt ein rotes X über der Mitte; der Grund steht in der Hinweiszeile. Jede Ausgangsrichtung (Band, Kurve, Verteiler, Maschinenausgang) zeigt einen flachen Pfeil auf der Vorschau. Platzierte Gebäude bekommen keine Pfeile. Linienarten sind Förderband, Band Mk2, Rohr, Gleis und Fahrweg; alle anderen Arten bleiben beim Einzelklick. Geste: linke Taste auf einer gültigen Zelle halten, zur Endzelle zielen, loslassen. Ohne Bewegung ist es ein normaler Einzelbau. Die Linie läuft entlang der dominanten Achse und hat höchstens 32 Felder. Förderband und Gleis folgen der Zugrichtung (bei einem Gleis wählt die Drehung das Achsmodell). Rohr und Fahrweg behalten die Drehung aus R. Rechtsklick bricht eine Linie ab; Esc tut es in der Übersicht ebenso, in der Egoansicht kann der Browser Esc bei gesperrtem Mauszeiger abfangen. Mit der Mitteltaste schwenkt man die Übersicht immer. Eine Linie beginnt nur, wenn eine Linienart gewählt ist und der Druck auf einer gültigen Zelle liegt. Reichweite: nur die Startzelle muss im Bauradius von 12 m um den Spieler liegen, wie bei einem Einzelbau. Die übrigen Zellen werden nicht gegen die Reichweite geprüft, damit lange Linien in der Übersicht möglich sind. Alle anderen Zellregeln gelten je Zelle. Der Bau ist atomar: `placeLine` prüft alle Zellen und die Summe der Kosten, bevor etwas gebaut wird. Scheitert eine Zelle, wird nichts gebaut, und die Meldung nennt die erste Zelle. Ein Ton je Linie. Der Spielstand ändert sich nicht.
**Kopieren, Sammelabriss und Rückgängig (0.9.6-D).** Q kopiert bei einem Gebäude die Art und seine Einstellungen: Rezept, Ausgang und Filter eines Lagers oder Depots, Mindestpuffer eines Depots, Ventil offen und Filter, Ablass eines Tanks, Item einer Messstelle und die Reglerregel. Die Regel übernimmt Grenzen, Priorität, Modus und Route, aber keinen Messstellen-Verweis. Shift+Q fügt die Einstellungen auf ein Gebäude derselben Art ein. Ein Rezeptwechsel läuft über denselben Pfad wie im Inspektor, mit Bestätigung und Rückgabe der Puffer. Beim Platzieren übernimmt ein neues Gebäude die Einstellungen nur, wenn sein Rezept freigeschaltet ist; sonst entsteht es ohne Einstellungen, und die Hinweiszeile sagt es. Nie kopiert werden Inventar, Puffer, Aufträge, Energie, Strecken und IDs. Esc und eine neue Auswahl löschen die Kopie. Die Hinweiszeile zeigt sie, zum Beispiel „Einstellungen: Schmelzer · Eisenbarren“. Sammelabriss: Im Abrissmodus (F) hält man die linke Taste und zieht ein Rechteck von höchstens 16 × 16 Feldern. Die Vorschau markiert jedes Gebäude im Rechteck; die Hinweiszeile nennt Anzahl, Rückgabe und Ausflüsse. Beim Loslassen werden alle Quoten vorab geprüft, bevor etwas entfernt wird. Scheitert eines (etwa Inventar voll), bleibt alles stehen, und der erste Grund steht in der Hinweiszeile. Die Rückgabe der Leitungen zwischen zwei abgerissenen Gebäuden zählt einmal. Nur das Startfeld braucht die Reichweite. Ein Klick auf ein einzelnes Feld bleibt der Einzelabriss; er wird beim Loslassen ausgeführt. Rückgängig (Strg+Z) nimmt nur die letzte Bauaktion zurück, also ein Feld, eine Linie oder ein eingefügtes Gebäude, und gibt genau deren Baukosten zurück. Es ist nur erlaubt, solange keines dieser Gebäude Ware, Flüssigkeit, einen Auftrag oder Energie hatte, keines in einer Strecke, einem Auftrag, einer Leitung oder einem Reglerverweis steht und höchstens 600 Ticks (10 s) vergangen sind. Versorgungsstation und Übungsband werden nicht zurückgenommen, weil dabei Siedlung und Tutorial berührt würden. Jeder andere Bau, Abriss oder Einfügen löscht die Rückgängig-Möglichkeit. Sie liegt nur im Speicher und wird beim Laden gelöscht; der Spielstand ändert sich nicht. Die Logik liegt in src/simulation/buildTools.ts. Die Simulation selbst wurde nicht verändert; das Modul nutzt nur bestehende Befehle.
**Baugruppen (0.9.6-E).** Eine Baugruppe ist eine lokale JSON-Datei `iron-frontier-blueprint`, Version 1, mit Name, Größe `w` × `d` und Gebäuden in relativen Koordinaten (`dx`, `dz` ab der Ecke mit der kleinsten Koordinate). Jedes Gebäude hat Art, Drehung 0 bis 3, Richtung links und optional `settings` in derselben Form wie das Kopieren aus D. Nie gespeichert werden IDs, Inventar, Puffer, Aufträge, Fluide, Strecken, Verbindungen oder absolute Positionen. Das Feld `level` ist für die Ebenen des Stockwerkbaus (0.9.8) reserviert und muss 0 sein; jeder andere Wert wird abgelehnt. Grenzen: höchstens 16 × 16 Felder, 256 Gebäude je Baugruppe, 32 gespeicherte Baugruppen, Name 1 bis 40 Zeichen. Erfassen: Im Baukatalog (B) gibt es den Reiter „Baugruppen“ mit „Neue Baugruppe“. Danach zieht man ein Rechteck mit der linken Taste, höchstens 16 × 16 Felder. Vollständig im Rechteck liegende Gebäude werden mit ihren Einstellungen übernommen. Teilweise liegende werden übersprungen, und die Hinweiszeile zählt sie. Nie übernommen werden Frachtdepots und der Güterbahnhof (Depots), der Versorgungshub, die Siedlungsgebäude Farm, Wasseraufbereitung, Nahrungsmittelfabrik, Wohnmodul und Konsumgüterfabrik sowie das Übungsband (über seine ID). Der Name kommt aus einem eigenen Dialog im Spiel, nicht aus einem Browserdialog. Platzieren: „Bauen“ wählt die Baugruppe, ihre Vorschau folgt dem Ziel. R dreht die ganze Baugruppe um 90°. Dabei wird jede relative Zelle (x, z) zu (d − 1 − z, x) mit der ursprünglichen Tiefe d, jede Gebäudedrehung wandert um 3 (mod 4), und der Anker eines Fußabdrucks mit n Feldern wird zu (d − dz − n, dx), damit er innerhalb der gedrehten Grenzen bleibt. Der Test prüft alle vier Drehungen für Gebäude mit 2 × 2 und 3 × 3 Feldern. Beim Platzieren braucht nur die Ankerzelle Baureichweite. Jede Zelle gilt nach den Regeln einer Linie, die Kosten werden summiert, jede Art und jede Region muss freigeschaltet sein. Alles oder nichts: `placeGroup` prüft alle Zellen, bevor etwas gebaut wird, und die Meldung nennt die erste Zelle. Einstellungen gelten nach den Einfügeregeln aus D. Ein Rezept, das noch nicht erforscht ist, bleibt ohne Einstellung, und die Hinweiszeile sagt es. Das Platzieren ist eine Bauaktion für Strg+Z. Keine stille Außenverbindung: Verbindet sich ein Anschluss der Kante mit einem vorhandenen Gebäude, auch über einen Flüssigkeitsanschluss, warnt der erste Klick mit „Verbindet sich mit N vorhandenen Gebäuden · erneut klicken zum Bauen“ und markiert diese Gebäude. Erst ein zweiter Klick auf dieselbe Zelle baut. Bewegt man das Ziel, wird die Warnung zurückgesetzt. Speicher: der Browser-Schlüssel `iron-frontier.blueprints`, neben den Einstellungen und getrennt vom Spielstand. Beschädigter Inhalt lädt als leere Liste mit einem Hinweis und bringt das Spiel nicht zum Absturz. Export: `<Name>.iffb.json`. Import über die Dateiwahl wird streng geprüft: Format und Version, bekannte Arten, ganze Koordinaten innerhalb der Größe, Drehung 0 bis 3, keine überlappenden Fußabdrücke, die Grenzen und die ausgeschlossenen Arten. Einstellungen werden wie beim Einfügen geprüft. Eine ungültige Einstellung wird verworfen und in einer Notiz genannt, das Gebäude bleibt. Eine abgelehnte Datei nennt den Grund und ändert nichts. Der Spielstand ändert sich nicht. Die Simulation bekam nur `placeGroup` und `checkGroup`; `checkLine` teilt dieselbe Zellprüfung.
**Inspektor (0.9.6-F).** Die Regeln liegen in `src/simulation/inspector.ts`, das Menü nur rendert. Soll je Minute ist das Rezept bei voller Geschwindigkeit nach der Planer-Formel (600 Ticks je Minute, Ausgangsmenge je Auftrag mal 600 durch Zykluslänge). Ist je Gebäude kommt aus dem Statistik-Ledger, das schon Gebäude-Ids führt. Das Ledger hält 3000 Ticks, also zählt Ist über 50 s (das längste Statistikfenster) und nicht über 60 s; ein 60-s-Fenster bräuchte eine längere Aufbewahrung des Ledgers. Der Anteil steht in Prozent. Die Eingänge und Ausgänge nennen Soll je Minute und Pufferbestand je Ware. Der Statusgrund steht im Text der Lampen unverändert; darunter steht ein kurzer deutscher Hinweis je Grund, zum Beispiel „Ausgang blockiert → Band oder Lager anschließen“. Nachbarn: Zuführung und Abnahme folgen Ports und Anschlüssen (`outPorts`, `accepts`, Flüssigkeitsports). Bänder, Kurven, Verteiler und Zusammenführungen werden bis 64 Felder verfolgt; Rohre und Tanks wie Flüssigkeitsverbindungen. Eine Schleife endet an der Besuchsmenge, ein Gebäude wird je Richtung einmal genannt, mit der kürzeren Kette. Zeigen markiert das Gebäude fünf Sekunden lang über den Abrissrahmen (dieselbe Farbe, keine neue). In der Übersicht zentriert es die Ansicht, in der Egoansicht nennt die Hinweiszeile Richtung und Meter. Ohne Teleport: die Spielerposition bleibt. Warnungen stehen im Statistikmenü (P) als Gruppen nach Grund, mit Anzahl, erstem Gebäude und Hinweis; ein Klick auf Zeigen wandert durch die Gebäude der Gruppe. Die Hinweiszeile im Spiel hat keine eigene Warnliste, deshalb gibt es nur die Statistik. Der Spielstand ändert sich nicht. Richtung: Norden ist +z, wie in `scanner.ts` (`atan2(dx, dz)`). Abnahmetest der Bauinteraktionen (`tests/e2e/interaction-count.spec.ts`): gezählt werden nur Bauhandlungen, also Tastendrücke (B, Ziffern, R, Q, E, Esc, Menütasten), Mausdrücke (ein Klick; ein Ziehen als Drücken plus Loslassen zählt 1) und Klicks auf Menüschaltflächen. Nicht gezählt werden Gehen und die Mausbewegungen zum Zielen. Beide Läufe gehen dieselbe Route über dieselben Standpunkte mit `walk()`, das Gehen kürzt sich also heraus; derselbe Zählhelfer gilt für beide. Abnahme: neu ≤ 0,7 × alt. Beide Läufe müssen in derselben Welt enden (Arten, Positionen, Drehungen, Rezept). Ergebnis: alt 36, neu 14. Die Ankunftsprüfung bleibt nicht als Barrenprüfung: das Skriptspeicherstand hat keinen Strom, deshalb entsteht kein Barren. Ersatz: das Lager wird über den Schmelzer gespeist, der Schmelzer über den Miner, und der Schmelzer hat das Rezept. Timeout 8 min.

## D-72 V0.9.7 Frontier Visual Overhaul · angenommen

**Paketplan.** V0.9.7 folgt ROADMAP_V09X.md: A Material- und Lichtkit, B Referenzmaschinen, C Landschaft, D Wasser, E Audio, F Abnahme und Gruppenmigration.

**Material- und Lichtkit (0.9.7-A).** Der Konzeptstil nutzt auf Medium und High für seine acht Kitfarben PBR-Materialien. Low und der klassische Stil behalten StandardMaterial und sehen aus wie bisher. Die Entscheidung fällt einmal beim Szenenstart (`materialQuality` in `src/rendering/pbr.ts`). Ein Profilwechsel wirkt bei den Materialien erst nach dem Neustart; Skalierung, Schatten und Sichtweite bleiben live.

**Texturen.** Je Familie gibt es drei im Code erzeugte Texturen mit 128 px: Detail, Normal und ORM (`src/rendering/textures.ts`). Sie sind deterministisch, aus festem Seed und ohne Canvas. Die Familien sind Orange, Graphit, Stahl, Petrol, Keramik, Leiterplatte und Leuchtfarben. Lack hat eine feine Körnung mit halber Relieftiefe. Kitquader und -zylinder bekommen UVs nach Flächengröße, eine Wiederholung je 2 m. Gummi, Beton und Glas folgen mit Paket B.

**Umgebungslicht.** Quelle ist ein 32-px-Würfel aus den Himmelsfarben von sky.ts mit warmem Boden, RGBA8 mit Mip-Kette. Das diffuse Licht kommt als sphärisches Polynom aus den CPU-Daten. Babylons HDRFiltering wird nicht genutzt: Sein WGSL-Vorfilter bricht in Babylon 8.26.0 den WebGPU-Start ab. environmentIntensity ist 1, das Halbkugellicht sinkt mit PBR auf 0,8 (bis 0.9.7-F: 0,6 und 0,5). Scheitert der Würfel, bleibt die Szene beim StandardMaterial und meldet einmal eine Warnung.

**Schatten.** Die Größen bleiben die des Profils. Mit PBR gelten bias 0,0006, normalBias 0,02 und darkness 0,3; High filtert mit QUALITY_MEDIUM.

**Kein Glow.** Ein GlowLayer kostete in der Logistikszene zusätzlich etwa 8 % (WebGL2) bis 12 % (WebGPU). Zusammen mit PBR lag das außerhalb der 15-%-Grenze. Er ist deshalb entfernt. Die Leuchtfarben bleiben emissiv. Ein günstigerer Glanz (etwa eigene Leuchtflächen) wäre eine eigene Entscheidung.

**Messung.** Konzeptstil, High, Klassik-Regeln, Median aus drei Läufen, vorher 51a3020:
- Logistik WebGPU: 82,4 → 76,6 FPS (−7 %).
- Logistik WebGL2: 107,4 → 95,5 FPS (−11 %).
- Planetar: WebGPU 237,7 → 237,7 FPS, WebGL2 239,5 → 239,5 FPS.
- Draw Calls in beiden Szenen unverändert.

Der Offline-Cache wächst durch die PBR-Shader von 97 auf 109 Dateien.

**Review-Szene 06.** Die Szene zielte aus mehr als 4 m auf die Maschine; die Zielposition ist korrigiert. Das war schon in 5902e9b so und ist kein Spielfehler.

**Referenzmaschinen (0.9.7-B).** Miner, Schmelzer, Konstruktor, Lager und Generator (normal und Bio) haben Konzeptmodelle aus dem Bausatz: Graphitplatte, oranges Gehäuse, Keramikdach, Betriebslicht. Bewegte Teile sind gepoolte Instanzen in `animated.ts`: Bohrgestänge und Gehäuse, Schmelzglut, Pressstempel, Schwungrad. Sie bewegen sich nur im Status Betrieb und folgen dem Simulationstick. Über der Lampe steht im Konzeptstil ein Statuszeichen: Punkt für Betrieb, Dreieck für Warnung, Kreuz für Fehler, Strich für Leerlauf. Neue Kitmaterialien sind Gummi, Beton und Glas (Glas mit 55 % Deckkraft und ohne Körnung). Der klassische Stil ist unverändert.

Offene Modelle müssen auf 1,2 m Höhe und innerhalb der Reichweite anwählbar bleiben, weil Fadenkreuz und E dorthin zielen. Deshalb hat der Konstruktor seitliche Riegel zwischen den Pfosten und einen Matrizenblock unter dem Stempel, der Miner einen Bohrkopfkragen und das Lager geschlossene Seitenwände. Die Port-Markierungen bleiben, wie sie sind. Eine Schablone hat dadurch bis zu acht Teilgruppen; die Modelle selbst nutzen höchstens fünf Materialien.

**Feldwerkstatt.** In den Foundations-Regeln zeigt die Zelle östlich der Versorgungsstation die Werkstattstufe als Dekor: Stufe 1 Klappwerkbank, Stufe 2 dazu Feldofen und Meiler, Stufe 3 Metallwerkbank statt Klappwerkbank. Rund um den Spawn ist jede Zelle bebaubar. Das Dekor weicht deshalb, solange dort ein Gebäude steht. Es hat keine Kollision, ist nicht anwählbar und wird nicht gespeichert.

**Messung (0.9.7-B).** Konzeptstil, High, Median aus drei Läufen, vorher cd58db8: Logistik WebGPU 74,1 → 73,9 FPS, WebGL2 94,4 → 93,4 FPS, Draw Calls 2487 → 2510 (+0,9 %). Planetar unverändert (237 und 239 FPS, Draw Calls 427 → 430). Gemessen vor Riegeln und Matrizenblock des Konstruktors; beide hängen an vorhandenen Materialgruppen.

**Landschaft, Boden (0.9.7-C1).** Im Konzeptstil färbt eine Bodenkarte den Boden statt der Vertexfarben (`src/rendering/groundmap.ts`). Sie hat 1024 px, rund 0,375 m je Texel, und wird einmal beim Start auf der CPU gebacken (etwa 160 ms). Gras, trockene Erde und Fels mischen sich nach Höhe und Neigung; ein Rauschen in zwei Stufen bricht die Ränder auf. Steiler Fels bekommt feine Schichtbänder. Eine schwache Körnung liegt als Detailmap darüber; stärkere Werte erzeugten helle Glanzflecken. Erzvorkommen sind als weiche Flecken in die Karte gemalt statt als Kästen. Ihre Erzadern sind Thin Instances je Vorkommensart und sitzen halb im Boden. Positionen und Zufallsziehungen bleiben die der Klassik. `ore`, `fluidAt`, `buildable`, `ground` und der Niederwald sind unverändert, ebenso der klassische Stil. Fluidfelder folgen mit Paket D.

**Messung (0.9.7-C1).** Konzeptstil, High, Median aus drei Läufen, vorher 5298357. Der Rechner begrenzte an diesem Tag auf etwa 60 FPS. Ein FPS-Vergleich ist deshalb nur grob möglich: Logistik WebGPU 59,7 → 58,9 FPS, WebGL2 59,1 → 58,6 FPS, Planetar bei 59,9. Die Draw Calls sinken: Logistik 2510 → 2280 (−9 %), Planetar 430 → 217 (−50 %).

**Felsen und Vegetation (0.9.7-C2).** Im Konzeptstil besteht ein Fels aus zwei bis vier geschichteten Platten in zwei Steintönen. Form und Drehung kommen aus einem Hash der Position, nicht aus dem gemeinsamen Zufallsstrom. Kollision, Strahltreffer und Klassik bleiben unverändert. Gras, Büschel, Farne und Sträucher liegen in Blöcken von 64 m mit je einem Thin-Instance-Mesh (`src/rendering/vegetation-lod.ts`). Ein Block wird gezeichnet, solange sein nächster Punkt innerhalb der Grenze liegt: 0,45 × Sichtweite für Gras, Büschel und Farne, 0,7 × Sichtweite für Sträucher. 8 m Hysterese verhindern Flackern an der Grenze. Neu berechnet wird erst nach mehr als 4 m Kamerabewegung. Die Sichtweite folgt dem aktiven Profil; die Draufsicht nutzt ihre eigene Kamera.

**Wasser und Ölfelder (0.9.7-D).** Teiche und Ölquellen sind im Konzeptstil runde Scheiben je Zelle mit 4,7 m Durchmesser, knapp über dem Boden. Sie sind anwählbar und tragen ihr Vorkommen. Die Bodenkarte malt darunter einen nassen Grund und bis 1,5 m hinaus ein Ufer, hell bei Wasser und dunkel bei Öl. Schilf und Kiesel am Ufer kommen aus einem eigenen Zufallsstrom. Das Wasser ist deckend: Die Scheiben überlappen sich, und durchscheinende Überlappungen hätten dunklere Ringe gebildet. Der Ölfeld-Kasten entfällt im Konzeptstil; die Ölblase bleibt. `fluidAt`, `buildable` und die Klassik sind unverändert.

**Maschinengeräusche (0.9.7-E).** Bis zu sechs Maschinen in der Nähe sind gleichzeitig hörbar (`src/audio/machines.ts`). Die Stimmen gehen an die nächsten laufenden Maschinen; eine Stimme bleibt bei ihrer Maschine, solange diese unter den nächsten ist. Lautstärke (1 − d/24)² mit einem Grundpegel je Klasse, Stereoposition nach Richtung. Klassen sind Bohrer, Ofen, Presse, Generator und allgemein; Wechsel blenden in 0,15 s. Eine Störung meldet ein kurzer Doppelton, je Gebäude höchstens alle 10 s. Neue Regler „Maschinen“ (Standard 0,8) und „Bedienung“ (Standard 1) in den Einstellungen. Ob Pegel, Richtung und Übergänge gut klingen, kann kein Test prüfen; das bleibt für die Spielerabnahme.

**Messung (0.9.7-C2 bis E).** Konzeptstil, High, Median aus drei Läufen, vorher 0672062. Die FPS waren weiter auf etwa 60 begrenzt (Logistik 58,9 → 59,9 FPS auf WebGPU, 58,6 → 59,9 FPS auf WebGL2; Planetar 59,9). Die Draw Calls bleiben: Logistik 2280 → 2279, Planetar 217 → 216. Die p95-Renderzeit auf der CPU sinkt in der Logistik von 14,6 auf 11,7 ms (WebGPU) und von 15,2 auf 9,9 ms (WebGL2).

**Vorher-nachher-Vergleich (0.9.7-F).** `IRON_FRONTIER_BASELINE_PROFILES=1 npm run test:baseline` nimmt den Baseline-Satz mit 1920×1080 auf High und 1280×720 auf Medium auf, in `.local/baseline/<hash>-profiles`. Derselbe Satz lief auf 51a3020 (0.9.6) in einem eigenen Arbeitsbaum und auf 8b7e198. Die Gegenüberstellung liegt nur lokal in `.local/compare-097/index.html`. Messung mit 1000 Gebäuden, Konzeptstil, Medium, WebGPU: 0.9.6 und 8b7e198 bei 59,9 FPS (Rechner auf 60 begrenzt), p95-Tick 0,9 ms, keine verworfenen Ticks, Draw Calls 526 → 289. Die Leistungsziele aus ROADMAP_V09X Abschnitt 4 sind erfüllt. Gras, Büschel und Farne zeichnen als Thin Instances je Block, nicht je Halm.

**Aufhellung (0.9.7-F).** Im Vergleich wirkten die Konzeptmaschinen dunkler und weniger farbig als in 0.9.6: Auf der sonnenabgewandten Seite wurde Keramik grau und Graphit schwarz. Auf Wunsch des Auftraggebers ist das vor dem Release behoben. Mit PBR gelten jetzt environmentIntensity 1 und Halbkugellicht 0,8. Das PBR-Graphit ist heller (#3B4850 statt #29343A); Low und der klassische Stil behalten #29343A. Rück- und Seitenwände des Lagers sind Petrol statt Graphit. Die Sonnenseite überstrahlt nicht (Szene Stromnetz geprüft).

**Gruppenmigration.** Die übrigen Gebäudegruppen (Schwerindustrie, Chemie, Elektronik, Energie, Logistik, Siedlung) folgen nach dem Release 0.9.7 in eigenen Paketen, jeweils mit Baseline-Vergleich.

**Schwerindustrie (0.9.7-G1).** Zur Gruppe gehören Kokerei, Stahlwerk, Aluminiumwerk und Legierungswerk. Aluminiumwerk und Legierungswerk zeichnete der Konzeptstil bisher klassisch. Beide haben jetzt Konzeptmodelle aus dem Bausatz, mit Grundplatte, Graphit-Unterbau, orangem Oberbau und Keramikdach. Die Anordnung folgt den klassischen Modellen: beim Aluminiumwerk Ofenhalle, sechs Zellen davor, Stromschiene dahinter und Tonerdesilo; beim Legierungswerk Ofenhalle mit Schornstein und Pfannengerüst. Die Ofenglut hängt wie beim Schmelzer am Status. Die Glutflächen sind gepoolte Instanzen in `animated.ts` und leuchten nur im Status Betrieb. Bei der Kokerei sind das die drei Ofentüren, beim Stahlwerk das Ofentor, beim Aluminiumwerk die sechs Hallenfenster über den Zellen und beim Legierungswerk das Ofentor. Kokerei und Stahlwerk verlieren dafür ihr dauerhaft glühendes Material. Jedes Modell der Gruppe nutzt höchstens fünf Materialien. Eine Gussform unter der Pfanne hält das offene Pfannengerüst auf Zielhöhe anwählbar. Der Glutpool skaliert jetzt auch in der Breite, und die bewegten Teile richten sich nach der Mitte des Grundrisses, nicht mehr nach der Mitte einer Zelle. Der klassische Stil ist unverändert.

**Chemie (0.9.7-G2).** Alle Chemiegebäude hatten schon Konzeptmodelle (K3). Neu ist, dass sich je Gebäude ein Teil mit dem Status bewegt:
- Der Schwengel der Ölpumpe ist ein gepooltes Teil. Er ist immer sichtbar und wippt im Betrieb alle zwei Sekunden um ±0,22 rad.
- Wasserpumpe, Chemiewerk und Polymeranlage haben Rührwerke auf Dach, Tank und Silos. Sie sind immer sichtbar und drehen sich nur im Betrieb.
- Die Raffinerie hat ein Fackelrohr auf dem höchsten Turm. Darauf brennt im Betrieb eine Flamme aus zwei gekreuzten Glutflächen.

Dafür kann ein Poolteil jetzt auch um seine eigene z-Achse kippen. Der Tank des Chemiewerks ist Graphit statt Petrol, damit das Modell höchstens fünf Materialien nutzt. Das Ventil bleibt bei der Grundrissprüfung außen vor, weil seine Flansche die Nachbarrohre über die Zellkante hinweg treffen.

**Elektronik (0.9.7-G3).** Der Siliziumofen verliert sein dauerhaft glühendes Tor. Es ist jetzt Stahl, und die gepoolte Glut liegt nur im Betrieb davor. Auf dem Poliertisch der Waferstation dreht sich im Betrieb ein Polierkopf, auf dem Dach der Halbleiterfabrik ein Abluftlüfter. Beide nutzen das Rührwerksteil aus G2. Leiterplattenlinie und Elektronikmontage zeigen den Betrieb wie bisher über den Antriebsbalken. Die Halbleiterfabrik (Stahl- statt Petrolringe) und die Elektronikmontage (Stahl- statt Cyanflächen auf den Werkbänken) nutzen jetzt höchstens fünf Materialien. Forschungslabor und Regler aus „Forschung und Steuerung“ haben weiter sechs Materialien und gehören zu keiner der sechs Gruppen.

**Energie (0.9.7-G4).** Sechs Energiegebäude zeichnete der Konzeptstil bisher klassisch: Batteriefabrik, Speicherbank, Brennelementwerk, Reaktor, Kühlstation und Abklingbecken. Alle haben jetzt Konzeptmodelle aus dem Bausatz, mit Grundplatte, Graphit, Orange, Keramik und je höchstens fünf Materialien. Die Anordnung folgt den klassischen Modellen. Die Ladeanzeige der Speicherbank und die Füllmarken des Abklingbeckens sitzen an denselben Stellen wie vorher, damit `animated.ts` sie unverändert zeichnet. Im Mund des Kühlturms dreht sich im Betrieb ein Lüfter (Rührwerksteil aus G2). Generator, Kohlekraftwerk und Strommast hatten schon Konzeptmodelle; Reaktor, Brennelementwerk, Batteriefabrik, Speicherbank und Abklingbecken zeigen den Status über Lampe, Zeichen und ihre bisherigen Anzeigen.

**Logistik (0.9.7-G5).** Frachtdepot und Güterbahnhof haben Konzeptmodelle aus dem Bausatz, die der klassischen Anordnung folgen.

Beim Frachtdepot:
- Die Platte hat keine Eckblöcke, damit die LKW-Fläche vorn links frei bleibt. Ein Test prüft, dass dort zwischen 0,4 und 2,4 m nur die Pfosten des Kranportals stehen.
- Der Kranträger liegt auf 3,8 m. Bei 3,6 m hatte das Depot dieselbe Silhouette wie die Waferstation, und der Größentest aus D-48 schlug an.

Beim Güterbahnhof:
- Das Abstellgleis behält die klassische Lage, damit Züge passen.
- Das Gleisbett ist Graphit, die Schwellen sind Beton.

Straße, Gleis und Bahnübergang bleiben flache Beläge wie bisher; sie haben kein Petrol und schließen an ihre Nachbarn an. Der Zusammenführer trägt eine orange statt einer glühenden Marke (Verteiler: cyan) und nutzt damit fünf Materialien. Kurven bleiben bei der Grundrissprüfung außen vor, weil ihr Band zur Nachbarzelle reicht.

**Siedlung (0.9.7-G6).** Alle sechs Siedlungsgebäude haben jetzt Konzeptmodelle aus dem Bausatz, nach der klassischen Anordnung und mit je höchstens fünf Materialien: Farm, Wasseraufbereitung, Nahrungsmittelfabrik, Wohnmodul, Versorgungsstation und Konsumgüterfabrik. Die Pflanzenreihen der Farm nutzen das grüne Platinenmaterial des Bausatzes. Status im Betrieb:
- Die Räumerbrücken der Wasseraufbereitung (neues Poolteil) drehen sich einmal in 20 s.
- Der Regner auf der Bewässerungspumpe der Farm dreht sich (Rührwerksteil aus G2).
- Die Fenster der Mitteletage des Wohnmoduls leuchten nur, solange es bewohnt ist. Klassisch glühen sie immer.

Die Füllmarken der Versorgungsstation sitzen wie vorher vor den drei Tafeln auf der Front.

**Abschluss der Gruppenmigration.** Mit G6 zeichnet der Konzeptstil alle Gebäude aus dem Bausatz. Ausnahmen sind Straße, Gleis und Bahnübergang, die als flache Beläge bleiben, wie sie sind. Forschungslabor und Regler nutzen weiter sechs Materialien. Der Konzeptstil verwendet kein dauerhaft glühendes Material mehr.

## D-73 V0.9.8 Factory Architecture · angenommen

**Paketplan.** V0.9.8 folgt ROADMAP_V09X.md: A Datenmodell, B Bühnen, Treppen und Wände mit Kollision je Geschoss, C Förderlift und Rohrsteigleitung, D zweigeschossige Eisenhalle als Abnahme. Die Gruppenmigration aus 0.9.7-G1 bis G6 erscheint mit dem Release 0.9.8 und bekommt keine eigene Nummer.

**Name.** Das Gebäudefeld heißt `storey` (Geschoss). `level` ist schon der Messwert der Messstelle (D-46), und das Feld `level` einer Baugruppe bleibt 0 (D-71, 0.9.6-E). Die tragende Fläche heißt Stahlbühne, nicht Fundament: `foundations` ist der Regelmodus, und das Fundament ist ein Betonzuschlag ab 3 × 3 Feldern (D-70).

**Höhenraster.** Ein Geschoss ist 4 m hoch, so hoch wie eine Zelle breit ist. 0.9.8 kennt Geschoss 0 (Boden) und Geschoss 1. Ein fehlendes Feld bedeutet Geschoss 0 und wird nicht geschrieben.

**Regelmodus und Spielstände.** Geschosse gibt es nur in den Foundations-Regeln. Klassik schreibt weiter Schema 23, Inhalt 22, und ändert seine Bedeutung nicht. Foundations schreibt ab A Schema 25, Inhalt 23, und liest Schema 24 und 25. Ein Stand mit Schema 24 liegt vollständig auf Geschoss 0; eine Migration ist dafür nicht nötig. Der neue Schemawert ist nötig, weil ältere Fassungen unbekannte Felder ohne Fehler übergehen: Ein Gebäude auf Geschoss 1 stünde dort sonst auf dem Boden. Ältere Fassungen lehnen Schema 25 ab.

**Belegung.** Die Belegung führt Zellen je Geschoss. `at(x, z)` meint Geschoss 0; jede Nachbarsuche von Bändern, Rohren, Ports und Leitungen sucht im Geschoss des fragenden Gebäudes. Nur der Förderlift und die Steigleitung verbinden zwei Geschosse.

**Tragwerk (B).**
- Die Stahlbühne ist 1 × 1 groß und bildet den Boden einer Zelle in Geschoss 1. Sie belegt nicht die Zelle in Geschoss 1, sondern liegt in einer eigenen Bodenschicht.
- Ein Gebäude in Geschoss 1 braucht unter jeder Zelle seines Fußabdrucks eine Bühne.
- Unter einer Bühne sind in Geschoss 0 nur flache Arten erlaubt: Bänder, Kurven, Verteiler, Zusammenführungen, Rohre, Ventile, Messstellen und Wände. Maschinen sind dort nicht erlaubt, weil die Konzeptmodelle höher als 4 m sind.
- Eine Bühne lässt sich nur abreißen, wenn auf ihr nichts steht.
- Die Treppe ist 1 × 1 groß. Sie belegt die Zelle in beiden Geschossen, steht nur auf dem Boden und steigt in Blickrichtung um 4 m. Über ihr liegt keine Bühne.
- Die Wand ist 1 × 1 groß und sperrt die Zelle in ihrem Geschoss.

**Kollision.** Die Figur steht in dem Geschoss, in dem ihre Füße sind. Gesperrt sind die belegten Zellen dieses Geschosses, ausgenommen Treppen. Der Boden ist die Bühne, wenn die Füße höchstens 0,5 m darunter liegen, sonst das Gelände. Am Rand einer Bühne fällt die Figur. Auf einer Treppe steigt der Boden linear über die Zelle. Vereinfachungen: Die Stützen einer Bühne haben keine Kollision, und eine Treppe lässt sich auch von der Seite betreten.

**Zielen (B).** Trifft der Blick die Oberseite einer Bühne, gilt das Ziel als Boden von Geschoss 1. Der Linienbau übernimmt das Geschoss seiner Startzelle. Bühne, Treppe und Wand stehen im Baukatalog unter der neuen Kategorie Bauwerk.

**Aufzug und Steigleitung (C).** Der Förderlift ist 1 × 1 groß und belegt beide Geschosse. Er nimmt hinten in Geschoss 0 auf und gibt vorn in Geschoss 1 ab; die Richtung links (`left`) kehrt das um. Sein Durchsatz entspricht dem eines Bandes Mk1. Die Steigleitung verbindet die Rohrnetze beider Geschosse zu einem Netz. Sie zählt für die Förderhöhe der Pumpe mit 4 m (D-70). Umsetzung (C): Der Lift steht auf dem Boden, belegt die Zelle in beiden Geschossen und hat zwei Bandplätze. Waren im Schacht werden nicht gezeichnet. Die Taste C (links) macht ihn zum Abwärtslift. Eine Ware, die im falschen Geschoss ankommt, nimmt er nicht an (`World.receiver`). Die Steigleitung steht auf dem Boden und hat zwei Anschlüsse auf ihrer Rückseite, einen je Geschoss. Lift und Steigleitung gibt es nur in den Foundations-Regeln; die Steigleitung braucht wie das Rohr die Fluidtechnik.

**Baugruppen, Übersicht, Abnahme.** Baugruppen erfassen in 0.9.8 nur Geschoss 0; ihr `level` bleibt 0. Die Draufsicht zeigt Geschoss 1 über Geschoss 0. In der Draufsicht blendet H Bühnen und Geschoss 1 aus und wieder ein. Beim Wechsel in die Egoansicht ist Geschoss 1 immer sichtbar. Die Abnahme ist eine zweigeschossige Halle mit Eisenförderung und -verhüttung in einem Fixture-Test und einem E2E-Lauf.

## D-74 V0.9.9 Logistics, Exploration & Polish · angenommen

**Paketplan.** V0.9.9 folgt ROADMAP_V09X.md in fünf Paketen: A Ladung und Ladeplätze, B Signale und Blockabschnitte, C Karte mit Layern und Wegpunkten, D sichtbare Wachstumsstufen der Siedlung, E Abnahme-Fixtures und Release 0.9.9. Die Abstimmung des Einstiegs braucht eine Messung mit Menschen und bleibt bis dahin offen; sie ist kein Teil des Releases.

**Regelmodus und Spielstände.** Neue Gebäudearten gibt es nur in den Foundations-Regeln. Klassik ändert seine Bedeutung nicht und schreibt weiter Schema 23. Foundations bleibt bei Schema 25: Die neuen Arten brauchen kein neues Feld, und eine ältere Fassung lehnt eine unbekannte Art mit einem Fehler ab, statt sie still zu übergehen. Wegpunkte (C) sind ein optionales Feld, das nur geschrieben wird, wenn es Wegpunkte gibt; eine ältere Fassung verliert dabei nur die Markierungen.

**Ladung (A).** Waggons und LKW zeigen ihre Ladung: Beladen tragen sie Container, leer fahren sie ohne. Grundlage ist `loaded` aus der Fahrzeugpose, die Simulation ändert sich dabei nicht.

**Ladeplätze (A).** Das Frachtterminal ist ein größeres Frachtdepot für LKW mit drei Ladeplätzen und 3.600 Stück Lager (Frachtdepot: ein Platz, 1.200 Stück). Ein Ladeplatz bewegt wie bisher ein Stück je Zyklus (D-48). Das Terminal ist 3 × 3 groß, nutzt dieselbe Forschung wie das Frachtdepot und gibt es nur in den Foundations-Regeln. Der Güterbahnhof behält zwei Ladeplätze.

**Signale und Blockabschnitte (B).**
- Das Blocksignal ist ein Gleisstück mit Signal (1 × 1, nur Foundations). Züge fahren darüber wie über ein Gleis.
- Ein Gleisnetz ohne Signal behält die Regel aus D-50: Ein Zug wartet, solange ein anderer aktiver Zug einen Weg mit gemeinsamer Zelle hat.
- In einem Gleisnetz mit mindestens einem Signal teilen die Signale den Weg in Abschnitte. Ein fahrender Zug belegt einen Abschnitt von der Einfahrt der Lok bis zur Ausfahrt des letzten Waggons (Länge 1 + 0,9 Zellen je Waggon). Ein stehender Zug belegt keinen Abschnitt, er steht am Bahnsteig.
- Ein Zug fährt nur ab, wenn sich seine Belegung auf dem ganzen Weg zeitlich mit keiner bekannten Belegung eines anderen fahrenden Zugs überschneidet. Das gilt für die Hinfahrt, die Leerfahrt zurück und den Abbruch. Weil Fahrzeiten fest sind, kann sich kein Zug auf der Strecke festfahren.
- Nach dem Entladen wartet ein Zug am Ziel, bis die Rückfahrt frei ist („Wartet auf freien Block für Rückfahrt“). Folgezüge in derselben Richtung fahren mit Abschnittsabstand hintereinander.
- Ein Abbruch während der Fahrt wird abgelehnt, wenn die Rückfahrt einen belegten Abschnitt kreuzt.
- Es gibt kein neues Feld; die Belegung folgt aus den Abfahrts- und Ankunftszeiten der Aufträge und Fahrzeuge.

**Karte (C).** Die Logistikkarte bekommt schaltbare Layer: Strom, Warenfluss, Schienen, Vorkommen, Siedlung und Warnungen. Ein Klick auf die Karte setzt einen Wegpunkt; es gibt höchstens acht. Der gewählte Wegpunkt erscheint im HUD mit Richtung und Entfernung. Wegpunkte gibt es in beiden Regelmodi, weil sie keine Spielregel ändern.

**Siedlung (D).** Die Siedlung zeigt ihre Stufe am Versorgungshub: Lager unter 40 Einwohnern, Weiler ab 40, Dorf ab 100, Kleinstadt ab 200. Mit der Stufe wachsen die Wohnhäuser um den Hub. Die Stufe folgt aus der Einwohnerzahl und wird nicht gespeichert.

**Abnahme (E).** Je ein Fixture-Test für Chemie, Elektronik, Zug (mit Signal), Energie, Siedlung und den Planetaren Auftrag, soweit noch keiner besteht. Danach Release 0.9.9 mit der vollen Prüfreihe.

## D-75 V0.9.10 C Spielbeginn im Industrieprofil · angenommen

Gilt nur für das Industrieprofil (Schema 25, Inhalt 24). Klassik und bisherige Foundations-Partien behalten Handabbau, Miner und Feldwerkstatt unverändert.

**Handabbau.** Ein Stück kostet Schläge mal Schlagdauer. Erz braucht fünf Schläge, Kalkstein, Kohle und Salz drei, anderes acht. Mit Hammer und Meißel dauert ein Schlag 1 s, also 12 Erz/min. Der Handbohrer halbiert die Schlagdauer auf 24 Erz/min. Er ist die vierte Ausbaustufe der Feldwerkstatt, kostet eine Eisenplatte und fünf Stangen und ist für den Miner nicht nötig. Der Hinweis am Flöz nennt das aktive Werkzeug.

**Checkliste.** Die Einführung zeigt unter dem Auftrag die Materialien des nächsten Ziels mit Bestand und Bedarf: zuerst die Ausbaustufen, danach Generator, Miner und Strommast. Sie gilt für alle Foundations-Partien und ändert keine Regel.

**Kleinminer.** Neue Gebäudeart, 1 × 1 Feld auf einem Vorkommen, ab der Metallwerkbank wie der Miner. Kosten zwei Platten, fünf Stangen, vier Kalkstein. Er verbrennt ein Biomassegebinde für fünf Erz in 10 s (30 Erz/min) und braucht keinen Strom. Biomasse kommt von Hand oder per Band von hinten, bis 30 Gebinde. Ältere Versionen lehnen Spielstände mit Kleinminer über die unbekannte Gebäudeart ab.

**Miner I.** Fördert im Industrieprofil 60 Erz/min statt 30. Miner II und III sowie der Leistungsbedarf folgen mit Paket D und späteren Versionen.

**Messung.** Ein skriptgesteuerter Start ohne Laufwege misst die reine Handlungszeit. Die menschliche Messung bleibt offen.

## D-76 V0.9.10 D Energie im Industrieprofil · angenommen

Gilt nur für das Industrieprofil. Klassik und bisherige Foundations-Partien rechnen weiter in MW und kJ.

**Einheit.** Das Netz rechnet in ganzen kW statt MW. Die Rechnung bleibt gleich: Eine Leistungseinheit für einen Tick sind 100 Energieeinheiten. Im Industrieprofil speichern Generatoren und Speicher deshalb J statt kJ. Die Anzeige wechselt ab 1.000 kW auf MW und bei Speichern ab 1.000 kWh auf MWh.

**Erzeuger.** Der Biomassegenerator liefert 250 kW. Ein Biomassegebinde enthält 37,5 MJ (10 kg, 15 MJ/kg, 25 % elektrischer Wirkungsgrad), das reicht 150 s bei Volllast. Der Kohlegenerator liefert 1 MW. Ein Kohlegebinde enthält 262,5 MJ (25 kg, 30 MJ/kg, 35 %). Der Reaktor liefert 20 MW.

**Verbraucher.** Plan-Versuchswerte: Miner 40 kW, Schmelzer 100 kW, Konstruktor 30 kW, Forschungsstation 50 kW. Alle übrigen 24 Verbraucher haben abgeleitete Werte in `src/data/industrial.ts`. Jeder Wert nennt seinen Anteil an Prozesswärme, der Inspektor zeigt ihn an. Der Anteil ist eine Angabe und ändert keine Regel. Bandantriebe sind in der Leistung der Maschinen enthalten, Bänder brauchen weiter keinen Anschluss.

**Speicher und Leitungen.** Die Speicherbank fasst 1 MWh und lädt oder entlädt bis 500 kW, beim Laden mit 90 % Wirkungsgrad. Eine Überlandleitung überträgt bis 1 MW.

**Planer.** Der Planer rechnet mit den Werten des Profils, mit 60 Erz/min je Miner im Industrieprofil und dem Kohlegenerator als Bezugsgröße.

**Folge.** Industrie-Spielstände aus dem Entwicklungsbuild vor D-76 speichern Generatorenergie in kJ. Nach dem Laden gelten diese Werte als J; ein Rest im Brennraum ist damit kleiner. Weitere Folgen gibt es nicht, und kein veröffentlichter Build schreibt das Industrieprofil.

## D-77 V0.9.10 E Bauversorgung im Industrieprofil · angenommen

Gilt nur für das Industrieprofil. Klassik und bisherige Foundations-Partien bauen weiter nur aus dem Inventar.

**Lager in Reichweite.** Bauen nimmt das Material zuerst aus dem Inventar, dann aus Lagern und Handwagen, deren Mitte höchstens 16 m von der Mitte der Baustelle entfernt ist, ältestes Lager zuerst. Linien und Baupläne nutzen alle Lager in Reichweite eines ihrer Felder als gemeinsamen Vorrat, alle Felder oder keins.

**Abriss.** Die Rückgabe geht zuerst ins Inventar, der Rest in Lager in Reichweite. Passt sie nirgends hin, bleibt das Gebäude stehen wie bisher. Es geht nichts verloren.

**Handwagen.** Neue Gebäudeart, 1 × 1 Feld, zwei Platten und vier Stangen. Er fasst 100 Stück, hat keine Bandanschlüsse und wird von Hand befüllt („Inventar einlagern“) und geleert. Versetzen heißt abreißen und neu bauen; der Inhalt kommt dabei mit. Lager haben im Industrieprofil denselben Knopf.

**Traglast.** Das Inventar bleibt bei 500 Stück. Eine Trennung von persönlichem Inventar und Baumaterial folgt mit späteren Transportstufen (Bauwagen, Baulogistik, Drohnen).

## D-78 V0.9.11 Engineering Interface · angenommen

Grundlage ist der Abschnitt 0.9.11 im [Umsetzungsplan](UMSETZUNGSPLAN.md). Kategorien, Suche, Favoriten, Schnellwahl, Kopieren (Q), Sammelabriss, Rückgängig, Baugruppen und Ist/Soll im Inspektor gibt es seit 0.9.6 (D-71). 0.9.11 ergänzt nur, was fehlt. Spielregeln und Spielstandformat bleiben unverändert: Klassik 23, Foundations 25 mit Inhalt 23, Industrie 25 mit Inhalt 24.

**A · Katalogdetails.** Neben der Liste zeigt eine Detailspalte zum Eintrag unter Maus oder Tastaturfokus Abmessungen in Metern, Strombedarf oder -leistung in der Einheit des Profils, Anschlüsse in Worten und die Freischaltung. Kosten und Fehlmengen bleiben im Eintrag selbst. Im Industrieprofil zählen die Fehlmengen die Lager in 16 m um die Spielfigur mit, auch in der Meldung beim Auswählen. Die drehbare Vorschau ist eine Grundrissskizze mit Anschlusspfeilen und markierter Vorderseite. „Drehen“ dreht sie und zugleich die Bauausrichtung, wie R im Spiel. Eine zweite 3D-Szene kostet zu viel Leistung. Für die Schnellwahl 1–0 gilt der Eintrag, den Maus oder Tastatur zuletzt berührt hat.

**B · Maschinenansicht.** Der Inspektor zeigt eine Maschine als Fluss: Eingänge mit Puffer und Soll, der Prozess mit Fortschritt, Ist/Soll, Auslastung und Leistung, danach die Ausgänge. Er nutzt nur vorhandene Werte. Eine übliche Maschine passt bei 1280 × 720 ohne Scrollen.

**C · Engpassverfolgung.** Steht eine Maschine, folgt „Ursache suchen“ der Kette: bei fehlendem Eingang zur Maschine, die diesen Stoff liefert, bei vollem Ausgang zur Abnahme, bei fehlendem Strom zu den Generatoren des Netzes und bei fehlendem Brennstoff zu deren Zuführung. Die Kette endet bei der ersten Ursache, die kein Warten auf eine andere Maschine ist, oder nach 16 Schritten. Eine Maschine, die schon in der Kette vorkommt, beendet sie als Kreislauf. Jeder Schritt hat „Zeigen“. Die Verfolgung liest nur und ändert nichts. Ein Zulieferer, der arbeitet, aber zu wenig liefert, ist die Ursache. Ein Lager, das den Stoff noch hat, beendet die Kette mit „Weitergabe prüfen“.

**D · Bauwerkzeuge.** Hält der Spieler beim Ziehen eines Bandes die Umschalttaste, entsteht eine L-Strecke: gerade, eine Kurve, gerade, höchstens 32 Felder. Ohne Umschalt bleibt die gerade Linie wie seit 0.9.6. Kosten, Platz und Freischaltung werden wie beim Linienbau für alle Felder gemeinsam geprüft. Baugruppen erfassen Geschoss 1. Eine Bühne der Gruppe trägt beim Prüfen die Gebäude, die in der Liste nach ihr kommen. Eine Gruppe mit Geschoss 1 wird als Version 2 gespeichert, eine ohne bleibt Version 1, damit ältere Stände sie lesen. Die Bauvorschau ohne Material gab es schon. Ihre Fehlmenge zählt im Industrieprofil jetzt die Lager am Bauort mit, ebenso bei Linien und Baugruppen. Pipette und Einstellungsübernahme bleiben Q und Shift+Q.

**E · Karte.** M öffnet die Planetenkarte als eigene Ansicht mit der Karte in der Mitte. Regionen, Layer, Verkehr, Netze und gruppierte Warnungen stehen am Rand. Wegpunkte erscheinen zusätzlich als Lichtsäule in der 3D-Welt.

**F · Freigabe.** Bilder der neuen Ansichten in 1280 × 720 und 1920 × 1080, Bedienung mit Tastatur und Maus in Ego- und Draufsicht, danach die vollständige Release-Prüfung.


## D-79 V0.9.12 Industrial Immersion · angenommen

Grundlage ist der Abschnitt 0.9.12 im [Umsetzungsplan](UMSETZUNGSPLAN.md). Statuslampen, bewegte Teile der Referenzmaschinen, Ofenglühen, Geländekarte, Felsen, Teiche, Vegetation und Maschinengeräusche gibt es seit 0.9.7 (D-72). 0.9.12 ergänzt nur, was fehlt. Spielregeln, Simulation und Spielstandformat bleiben unverändert; alles ist Darstellung und Klang. Das Vier-Meter-Raster bleibt.

**A · Betriebszustände.** Bewegte Teile folgen dem Fortschritt des laufenden Auftrags statt einer festen Uhr: ein Hub, eine Bohrdrehung oder ein Schwung je Zyklus. Drei Zustände sind ohne Inspektor unterscheidbar: Stau (Eingang fehlt oder Ausgang voll) hält die Teile an und lässt die gelbe Lampe langsam pulsieren, Stromausfall schaltet Glühen und Arbeitslicht ab und lässt die rote Lampe schnell blinken, Stillstand (vom Netz genommen, gesperrt) bleibt ruhig grau. Montageanlagen und Elektronikfertigung bekommen einen Greifarm, Pumpen und Generatoren einen Lüfter.

**B · Tagesverlauf und Licht.** Ein Tag dauert 24 Minuten Spielzeit und folgt dem Spieltick, ein angehaltenes Spiel steht still. Sonnenstand, Licht- und Nebelfarbe, Himmel und Schattenrichtung ändern sich. Die Nacht bleibt eine helle blaue Stunde, in der Wege und Maschinen lesbar sind. Arbeitende Maschinen werfen nachts einen warmen Lichtschein auf den Boden um ihren Grundriss. Beleuchtete Fenster je Maschine entfallen, weil alle Gebäude einer Art dieselbe Vorlage teilen. In den Einstellungen gibt es „Tageszeit: Verlauf“ oder „fest: Mittag“. Messungen, Review und Bildvergleich laufen mit fester Mittagszeit, damit Bilder vergleichbar bleiben.

**C · Bearbeitete Flächen.** Um gebaute Maschinen erscheint ein Arbeitsplatz aus Schotter und Beton auf der Geländekarte, entlang von Fahrwegen und Gleisen ein ausgefahrener Randstreifen. Die Karte wird beim Bauen und Abreißen gesammelt neu gezeichnet, nicht in jedem Bild.

**D · Klang.** Stau klingt als leises, unregelmäßiges Klopfen, Stromausfall als kurzer Abschaltton der Maschine. Lkw und Züge haben einen eigenen Motor- und Fahrklang mit Entfernung. Eine neue Warnungsgruppe meldet sich mit einem kurzen Ton, höchstens alle zehn Sekunden.

**E · Freigabe.** Maßstabsprüfung von Augenhöhe, Türen, Treppen, Geländern und Bandbreite an den Konzeptmodellen, Abweichungen werden behoben oder benannt. Abnahme in Ego- und Draufsicht, in beiden Modellstilen und den drei Grafikprofilen mit Bildvergleich gegen 0.9.11 und Leistungsmessung, danach die vollständige Release-Prüfung.

## D-80 V0.9.13 Restarbeiten · angenommen

Grundlage sind die offenen Punkte der Backlog-Abschnitte zu V0.9.6 bis V0.9.12. Der Nutzer hat am 18.12.2026 entschieden, vor V0.10 diese Reste abzuarbeiten. Spielregeln, Balance und Spielstandformat bleiben unverändert.

**A · Bedienlücken.** Eine Warnzeile im HUD nennt Anzahl und größte Gruppe aus denselben Warngruppen wie Karte und Warnruf und erscheint nur bei Warnungen (offen seit 0.9.6-F). „Ursache suchen“ folgt auch Fluiden: ein leerer Fluideingang führt über das Rohrnetz zur Quelle, ein voller Fluidausgang zum Abnehmer (offen seit 0.9.11). Der Handbohrer erscheint in der Hand als eigenes Werkzeug statt Hammer und Meißel (offen seit 0.9.10). Ein Test deckt Fluidanschlüsse in Baugruppen ab (offen seit 0.9.6-E).

**B · Geschosse und Kollision.** Bühnenstützen und Wohnhäuser bekommen Kollision. Die Treppe ist nur in Laufrichtung begehbar. Freie Deckkanten bekommen ein Geländer von 1,1 m. Waren im Förderlift sind durch ein Sichtfenster zu sehen. Der Inspektor zeigt Nachbarn über einen Abwärtslift hinweg. Die Steigleitung bekommt einen Browser-Test.

**C · Logistik-Anzeige.** Blocksignale zeigen ihre Stellung rot oder grün aus dem Blockzustand. Die Review-Szene `08_overload` wartet, bis die Ansicht nach dem Pointer-Lock ruht.

**D · Optik.** Der Generator im Schatten wird heller, Glas deutlicher. Der Fluss aus dem Designpass entfällt: Die nicht bebaubaren Streifen sind Bergkämme, ein Flusstal würde Geländehöhen, Bebaubarkeit und Goldtests ändern. Er gehört zu V0.10.

**Umsetzung B:** Das Deckgeländer ist nur Darstellung ohne Kollision, damit niemand auf einem Deck ohne Treppe festsitzt.

**E · Freigabe.** Bildvergleich gegen 0.9.12, abwechselnde Leistungsmessung alt/neu, vollständige Release-Prüfung.

**Nicht in 0.9.13:** Miner II und III mit Industriewerten und die Balance von Kohlegenerator und Reaktor warten auf einen Spieltest. Bauwagen, Baustellenlager und Lieferdrohnen gehören zu V0.14, Signale für LKW-Strecken und Ladeplatz-Anbauten zu V0.13. Geschoss 2 und die Trennung von Inventar und Baumaterial brauchen eine eigene Entscheidung.

## D-81 V0.9.14 Stabilität und Vorbereitung der Spielwelt · angenommen

Grundlage ist die [Arbeitsanweisung V0.9.14](ANWEISUNG_V0.9.14.md) vom 19.12.2026. Regelprofile, Rezepte, Energieparameter, Weltgröße und die gültigen Spielstandformate bleiben unverändert. V0.10 heißt künftig **Living World** ([Anweisung](ANWEISUNG_V0.10.md)).

**A · Speichergrenzen.** Bauprüfung, Bau und Ladeprüfung teilen sich eine Grenzentabelle (`limits` in `catalog.ts`): 4.096 Gebäude, 4.096 Stromleitungen, 4.096 Netzeinträge, 5 MiB UTF-8. Die Bauprüfung lehnt das 4.097. Gebäude ab, auch in Linien und Baugruppen und vor jeder Änderung (`full`). Die 4.097. Leitung wird abgelehnt (`lineLimit`). Netzeinträge gibt es höchstens einen je Netz, also nie mehr als Gebäude; dafür braucht es keine eigene Prüfung. Die 5-MiB-Grenze bleibt. Jede Gebäudeart bekommt eine Obergrenze dafür, wie viele Bytes ihr Eintrag mit vollen Puffern, Lagern, Aufträgen und Fluiden höchstens belegt (`entryBytes`). Die Bauprüfung zählt diese Obergrenzen zusammen, ohne zu serialisieren, und lehnt ab, wenn die Summe 4 MiB übersteigt (`saveSize`). Das letzte MiB deckt Lachen, Leitungen, Netze, Fracht und den Rest. Ein angenommener Stand bleibt damit auch nach späterem Füllen ladbar. Die 4.096 Gebäude bleiben, weil 4.096 Bänder nur 0,6 MB belegen und die Messszene mit 1.000 Gebäuden die Leistungsziele hält.

**Umsetzung A:** Speichern unterscheidet einen ungültigen Stand („Speichern abgelehnt …“) von gesperrtem oder vollem Browserspeicher. In beiden Fällen bleiben Hauptstand und Sicherung erhalten. Ein Export, den der Import ablehnen würde, heißt `iron-frontier-RETTUNG-nicht-importierbar.json`. Übergroße Dateien aus V0.9.13 lehnt der Import mit der Zahl der Gebäude ab, statt zu kürzen. Einen sicheren Weg, sie zu laden, gibt es ohne gelockerte Prüfung nicht. Die Datei bleibt unverändert, bis eine spätere Version sie lesen kann.

**B · Leistungsanzeige.** Überlandleitungen zeigen Bezug, Abgabe und Auslastung in der Einheit der Welt, also „Bezug 300 kW“ und „300 kW von 1 MW · 30 %“. Jeder Wert trägt seine eigene Einheit.

**C · Industrie-Netztest.** Die Überlandleitung wird in einer verkabelten Industriewelt 25/24 dauerhaft getestet: 300 kW Übertragung, Grenze 1.000 kW, lokale Priorität, Brennstoff wie bei lokaler Last, Trennen, Wiedereinschalten, Richtungswechsel, eine Anzeige ohne Brennstoffverbrauch sowie Speichern und Laden während der Übertragung.

**D · Zwei Siedlungen.** Der geprüfte Paketaufbau läuft als Industrieaufbau 25/24 mit lokalen Kabeln dauerhaft über 20 Spielminuten, mit einem Vergleichslauf nach Speichern und Laden und einem getrennten Netzausfall. Er belegt volle Versorgung und Wachstum aus begrenzten Vorräten, aber keine autonome Paketproduktion.

## D-82 V0.10 A Weltbeschreibung und Spielstandvertrag · angenommen

Grundlage ist die [Arbeitsanweisung V0.10](ANWEISUNG_V0.10.md), Schritt A13. Diese Entscheidung hält den Spielstandvertrag fest, bevor A14/A15 das Format ändern. Bis dahin gelten die Regeln aus D-81 und dem Code von `src/persistence/schema.ts` unverändert.

**Ist (V0.10 vor A13).** `encode` schreibt drei Paare aus Schemaversion und Inhaltsversion: Klassik `23/22`, Foundations mit klassischen Regeln `25/23`, Foundations mit Industrieprofil `25/24`. Dazu schreibt es `terrainVersion: 6` (`TERRAIN_VERSION`) und `seed: 9146`; die Welt ist immer die Bestandskarte 96 × 96 (Generator `terrain`, Layout `legacy`). Eine Weltbeschreibung gibt es im Spielstand nicht. `decode` baut den `SessionWorld` allein aus `foundations` und dem Profil.

**Matrix (gelesen, geschrieben, abgelehnt, migriert).** „Inhalt“ ist `contentVersion`, „Gelände“ `terrainVersion`.

| Schema | Inhalt | Profil | Welt und Gelände | gelesen | geschrieben | Migration oder Ablehnung |
|---|---|---|---|---|---|---|
| 1, 2 | fehlt = 1 (nur 1) | Klassik | `terrain`, Seed 9146, Gelände 1–6 | ja | nie | `from1`, `from2` → Schema 3 (Inhalt 1); Rückschreiben als 23/22 |
| 3–21 | 1–22 | Klassik | `terrain`, Seed 9146, Gelände 1–6 | ja | nie | `from3` … `from19` schrittweise bis Schema 20; Rückschreiben als 23/22 |
| 22 | 1–22 | Klassik | `terrain`, Seed 9146, Gelände 1–6 | ja | nie | keine Migrationsfunktion nötig; Rückschreiben als 23/22 |
| 23 | **nur 22** | Klassik | `terrain`, Seed 9146, Gelände 1–6 | ja | 23/22 | keine; `work` muss fehlen |
| 24 | **nur 23** | Foundations, klassische Regeln | `terrain`, Seed 9146, Gelände **muss 6 sein** | ja | nie | wird als 25/23 zurückgeschrieben |
| 25 | **nur 23** | Foundations, klassische Regeln | wie 24 | ja | 25/23 | keine |
| 25 | **nur 24** | Foundations, Industrieprofil | wie 24 | ja | 25/24 | keine |
| 0, 26+ (bis A14), gebrochen | beliebig | – | – | nein | – | „Schemaversion X“, unverändert abgelehnt |
| 1–25 | außerhalb der Zeile | – | – | nein | – | „Inhaltsversion“ |
| 23–25 | Zeile passt | – | `terrainVersion` 0 oder über 6 | nein | – | „Geländeversion“ |
| 1–25 | Zeile passt | – | `seed` ≠ 9146 | nein | – | „Geländeversion“ |
| beliebig | beliebig | – | Datei über 5 MiB (Zeichen oder UTF-8-Bytes) | nein | – | „Dateigröße“ |

`foundations` folgt heute allein der Schemaversion (24 oder 25); das Profil folgt aus Inhaltsversion 24 = `industrial`, sonst `legacy`. Dass Industrie Foundations voraussetzt, erzwingt der Konstruktor von `World`. Geschrieben werden nur 23/22, 25/23 und 25/24.

**Abnahme des Bestands.** Die Paare 23/22 (`v23-240-planetary-goal.json`, `v23-0914-limit-4096.json`), 24/23 (`v24-097-foundations-iron.json`), 25/23 (`v25-098-iron-hall.json`, `v25-099-rail-signals.json`) und 25/24 (in `industrial-energy.test.ts`, `grid-links.test.ts`, `two-settlements.test.ts` und `save-limits.test.ts` erzeugt) laden mit `schema.test.ts`, `schema-dispatch.test.ts`, `schema-energy.test.ts`, `schema-fluids.test.ts`, `schema-regions.test.ts`, `schema-settlement.test.ts`, `save-fixtures.test.ts` und `save-limits.test.ts` (73 bestanden, 2 übersprungen). Die älteren Lesepfade 1–22 decken dieselben Dateien ab, dazu `schema-regions.test.ts` (Schema 18 → 19) und die Fixtures `v1` bis `v22`.


**Nächste freie Schemafassung: 26.** Neue Spielstände schreiben ab A15 `schemaVersion: 26` mit einem Weltkopf `world: { width, depth, seed, generator, generatorVersion, layout }`. `contentVersion` bleibt 22, 23 oder 24 und bezeichnet weiter Profil und Regelsatz; `seed` und `terrainVersion` wandern in den Kopf und werden oben nicht mehr geschrieben. Regeln für 26:

- 26 mit fehlendem, unvollständigem oder ungültigem `world` wird als „Weltbeschreibung“ abgelehnt und niemals als altes Format gelesen.
- Der Kopf wird mit `createWorldSpec` geprüft: `width`/`depth` 1–512, `seed` 0–2³²−1, `generator` aus `GENERATOR_IDS`, `layout` aus `LAYOUT_IDS`, `generatorVersion` ganzzahlig; für `terrain` zusätzlich 1–`TERRAIN_VERSION`. Widersprüchliche Paare (etwa `testflat` mit `legacy`-Layout oder `terrain` mit Maßen ≠ 96 × 96) werden abgelehnt, nicht zurechtgebogen.
- Erst wird die Welt gebaut, dann werden Gebäude, Geschosse, Spielerposition, Wege, Regionen und Leitungen gegen genau diese Welt geprüft (A15).
- Alte Stände (≤ 25) behalten ihre Paare und werden als `LEGACY_WORLD` gelesen (96 × 96, Seed 9146, Generator `terrain`, Version 6, Layout `legacy`); erneutes Speichern eines alten Stands schreibt weiter sein altes Paar. Es gibt keine automatische Migration von Spielständen.
- Neue Welten sind bis Paket H nur im Test erreichbar; `testflat` wird vom Codec angenommen, damit Tests ihn speichern und laden können.

**Testdateien und Speicherplätze.** Nutzbare Spielstände liegen ausschließlich in IndexedDB `iron-frontier`, Speicher `slots`, mit den beiden Schlüsseln `main` und `backup` (`repository.ts`). Testdateien liegen unter `tests/fixtures/saves/` (nur Eingabe für Tests; Generatoren schreiben dorthin nur mit ausdrücklicher Umgebungsvariable) und unter `.local/` für Läufe; sie sind keine Spielstände und werden nie aus dem Browserspeicher gelesen oder dorthin geschrieben. Import und Export berühren die Speicherplätze erst beim Speichern.

**Original und Sicherung bei ungültigen Daten.** `writeSlot` entschlüsselt den neuen Stand vor jeder Schreiboperation; ein ungültiger Stand wirft und öffnet keine Transaktion. In einer einzigen `readwrite`-Transaktion wird ein gültiger alter `main` zu `backup`, danach der neue Stand als `main` geschrieben; bricht die Transaktion ab, bleibt beides wie vorher. `readSlot` schreibt nie und liefert bei ungültigem `main` die Sicherung als „beschädigt“ oder meldet beide als beschädigt. Ein abgelehnter Import oder eine abgelehnte Migration lässt den Speicherplatz unberührt; kein beschädigter Stand wird durch eine neue Welt ersetzt. Unbekannte Versionen werden abgelehnt, ohne die Datei zu ändern.

**Plan für F und G.** Jede neue Zustandsart erhält eine eigene Schemaversion, nicht nur eine neue Inhaltsversion, weil ältere Leser unbekannte Schemaversionen klar ablehnen und nichts still verlieren dürfen. Lagerstätten (F: Vorrat, Konzentration, Tiefe, Fördergrenze, Erschöpfung) kommen als optionales Objekt `deposits` mit Schemaversion 27; fehlt es, gilt der volle Vorrat des Generators (D-03: keine rückwirkende Erschöpfung). Erkundung (G: Aufdeckung, Proben, Scanner, Wegpunkte) kommt als eigenes optionales Objekt `exploration` mit Schemaversion 28; Wegpunkte werden bereits seit 0.9.9 geschrieben (D-74). Beide Objekte werden nur geschrieben, wenn sie vom Standard abweichen.

**Status:** angenommen (22.12.2026); A14 und A15 setzen den Vertrag um.


## D-83 V0.10 F Förderregeln für Lagerstätten · festgelegt

Grundlage ist die [Arbeitsanweisung V0.10](ANWEISUNG_V0.10.md), Schritt F00. Die Regeln gelten für den Generator `'world'`; Bestand (`'terrain'`) und Testgitter (`'testflat'`) behalten unbegrenzte Vorkommen. Umsetzung: `src/core/world-deposits.ts` (F01), `src/simulation/deposits.ts` (F02), `src/persistence/schema.ts` (F03), `src/simulation/world.ts`/`production.ts` (F04/F05), `planner.ts`/`inspector.ts` (F06).

**Einheiten.** Vorrat, Verbrauch, Fördergrenze und Rest sind ganze *Stück Gestein* (Vorratseinheiten); Ertrag und Bestand sind ganze *Stück Erz* (Ware). Flüssigkeiten (Wasser, Öl) sind keine Lagerstätten: Pumpen bleiben unbegrenzt (D-01/D-38), es gibt keinen Vorrat und keine Fördergrenze. Andere abbaubare Rohstoffe (Kalkstein, Kohle) folgen wie Eisen und Kupfer denselben Regeln.

**Daten je Lagerstätte** (aus der Weltbeschreibung rekonstruierbar, F01): `id` (Zellschlüssel des Ankerfelds, `z · 4096 + x`, dauerhaft), `item`, Felder (2×2, mehrere Felder derselben Art innerhalb von 16 Zellen teilen sich Vorrat und ID), `stock` (Vorrat), `conc` (Konzentration in Prozent), `depth` (Tiefe in Metern, 1–6), `limit` (Fördergrenze in Vorratseinheiten). Formeln: `stock = round(BASIS[Ware] · Felder · (1 + 0,1 · (depth − 1)) · Standortfaktor)` mit BASIS Eisen 2400, Kupfer 1800, Kalkstein 2800, Kohle 2800 (Paketprüfung F: 20-fach gegenüber dem ersten Entwurf, Entscheidung des Auftraggebers 21.12.2026); Standortfaktor 1,0 (Vorland/Start, `conc` 50 %), 1,5 (Gebirge, `conc` 80 %), 1,25 (Wüste, `conc` 70 %); `limit = floor(stock · 0,8)` — 20 % des Vorrats bleiben als Fördergrenze im Boden. **Ferne Lagerstätte je Ware:** hat eine Ware der frühen Linie außer der Start-Lagerstätte keine eigene Lagerstätte außerhalb der anfangs gesperrten Nordregion (kleine Karten), setzt der Generator deterministisch ein fernes Feld (mindestens 20 Zellen von der Startzelle, weiter als 16 Zellen von jedem Feld derselben Ware; bevorzugt außerhalb der Nordregion, dann im passenden Biom, dann nahe 40 % der längeren Kartenseite, höchstens 80 Zellen). Es trägt den Standortvorteil seiner Ware (Eisen/Kupfer wie Gebirge, Kalkstein/Kohle wie Wüste).

**Rundung und Restmenge.** *Seit 0.11.3 gilt die Rundung aus D-96; dieser Absatz beschreibt die Regel davor.* Ein Fördervorgang über `m` Stück verbraucht `ceil(m · 100 / conc)` Vorratseinheiten; förderbar sind `floor(verfügbar · conc / 100)` Stück. Aufgerundet wird der Verbrauch, abgerundet der Ertrag. Beispiel Einzelstück bei 80 %: `ceil(100/80) = 2` Einheiten für 1 Stück; fünf Stück kosten `ceil(500/80) = 7` Einheiten (1,4 je Stück). Eine Restmenge, die kein ganzes Stück mehr hergibt (`verfügbar · conc < 100`), bleibt liegen: `vorrat − förderbar` bzw. `stock − limit`. Der letzte unvollständige Fördervorgang liefert die *Teilladung*: bei 6 verfügbaren Einheiten und 50 % sind 3 Stück förderbar; ein Kleinminer (will 5) erhält einen Auftrag über 3 Stück und bucht 6 Einheiten.

**Aufwand** (unverändert aus D-75, nur zur Rechnung): Handabbau 1 Schlagfolge je Stück (Industrie Eisen 5 Schläge × 10 Ticks = 50 Ticks), Miner 10 Ticks je Stück, Kleinminer 100 Ticks je 5 Stück (1 Biomasse).

**Reservieren, Buchen, Freigeben.** *Reserviert* wird beim Beginn eines Vorgangs (`reserve`: Vorrat, Fördergrenze und Speicherbudget prüfen, laufende Nummer vergeben, nichts abbuchen); *gebucht* wird erst beim Abschluss (`commit`: Vorrat abbuchen, Ertrag liefern — beim Handabbau sofort, bei Maschinen beim Auftragsende); *freigegeben* wird bei Abbruch (`release`: nichts gebucht, Vorrat wieder frei — Abriss, Rezeptwechsel, Auftragsabbruch). Doppelte Bestätigung bucht nichts (`duplicate`, Ertrag 0). Nach der Buchung gibt es keine Rückgabe. Gleichzeitige Anfragen werden in der Reihenfolge ihrer laufenden Nummer gebucht (`settle`). Das Speicherbudget ist der Platz für den Ertrag (Inventar beim Handabbau, Ausgang bei Maschinen): 0 → `space`, knapp → Teilladung, nie mehr als das Budget.

**Rechenbeispiele.** *Nahe arme Lagerstätte* (Eisen-Startfeld, Seed 7, 128 × 96): depth 1, Vorland → `stock` 2400, `conc` 50 %, `limit` 1920 → förderbar `floor(1920 · 0,5) = 960` Stück, Verbrauch 2 Einheiten je Stück, Weg 0 m; das trägt einen Miner I (60/min) 16 min, die frühe Linie (E02: höchstens ~25 Stück Eisen, 8 Kupfer, 8 Kalkstein) braucht davon nur einen kleinen Teil. *Ferne reiche Lagerstätte* (Gebirge, depth 4, ein Feld): `stock = round(2400 · 1 · 1,3 · 1,5) = 4680`, `conc` 80 %, `limit` 3744 → förderbar `floor(3744 · 0,8) = 2995` Stück (≈ 50 min Miner I), Verbrauch 1,4 Einheiten je Stück in Fünferchargen; auf Seed 7 (128 × 96) liegt die ferne Eisen-Lagerstätte 39 Zellen (≈ 156 m) von der Startzelle, dazwischen Transportaufwand (Fahrzeug, Strecke, Energie). Entscheidung: die nahe arme deckt Start und ersten Ausbau; die ferne reiche lohnt für Dauerbetrieb und rechtfertigt eine eigene Strecke, sobald Transport und Strom stehen — der Planer nennt beide Zahlen (F06). *Letzter Vorgang*: 6 Einheiten übrig, 50 % → Kleinminer liefert 3 statt 5, danach `Fördergrenze erreicht`, der Rest (24 Einheiten) bleibt im Boden. *Konkurrenz*: zwei Bewerber auf 94 verfügbare Einheiten: der erste erhält 48 Einheiten (24 Stück), der zweite die Teilladung 46 Einheiten (23 Stück), ein dritter `limit`. **Alte unbegrenzte Vorkommen**: ohne Lagerstätte (Bestand, Testgitter) kostet jedes Stück genau 1 Einheit, es gibt keinen Vorrat, keine Fördergrenze und nichts wird gespeichert; alle Bestandszahlen (B07, `npm run balance -- --check`) bleiben gleich.

**Spielstand (F03, Schema 27 nach D-82).** Geschrieben wird nur die Abweichung: `deposits: [[id, Rest], …]` für Lagerstätten mit verändertem Rest (Schema 26, wenn keine Abweichung besteht). Laufende Förderaufträge tragen ihre Reservierung im Auftrag (`job.deposit`); beim Laden wird sie in ID-Reihenfolge neu vorgemerkt. Geprüft wird gegen die rekonstruierte Welt: bekannte ID, keine Doppelung, `stock − limit ≤ Rest ≤ stock`, `units` passend zu `planned` und `conc` (seit 0.11.3 nach D-96), `owner = building:<id>`; Unmögliches wird abgelehnt, nie still zurechtgebogen.

**Status und Anzeige (F04–F06).** Handabbau nennt den Rest (`+1 Eisen · Lager 118 übrig`) und bei leerem Stand `Lagerstätte erschöpft`/`Fördergrenze der Lagerstätte erreicht`; Miner und Kleinminer zeigen `Lagerstätte erschöpft` bzw. `Fördergrenze erreicht` mit Abhilfe-Hinweis, der Inspektor zusätzlich Konzentration, Tiefe, Rest und Fördergrenze; der Planer zeigt je Rohstoff Zahl der Lagerstätten, Rest, förderbaren Vorrat und Reichweite bei der geplanten Rate. Die Kenntnis aus G (Erkundung) wird später vorgeschaltet.

**Status:** festgelegt durch die Umsetzung F00–F06 (21.12.2026); Vorratsgrößen und ferne Lagerstätte je Ware vom Auftraggeber bei der Paketprüfung F bestätigt (21.12.2026), die übrigen Regeln am 22.12.2026 angenommen.


## D-84 V0.10 G Erkundung und Wissen · festgelegt

Grundlage ist die [Arbeitsanweisung V0.10](ANWEISUNG_V0.10.md), Schritte G00–G06, und der Plan für F und G in D-82 (`exploration` als eigenes optionales Objekt mit Schemaversion 28). Umsetzung: `src/simulation/exploration.ts` (G00), Darstellung und Karte (G01), Scanner und Probe (G02), Wegpunkte (G03), Spielstand (G04), Erkundungsfahrzeug (G05), Browserfall (G06).

**Drei Stufen (G00).** Je Zelle gilt `unknown` (unentdeckt), `discovered` (entdeckt) oder `sampled` (beprobt: Zelle einer beprobten Lagerstätte). Je Lagerstätte gilt derselbe Kenntnisstand: unbekannt, entdeckt (mindestens eine Feldzelle gesehen) oder beprobt. Entdeckt wird nur, was der Spieler gesehen hat; beprobt nur eine entdeckte Lagerstätte (G02). Die Kenntnis ist ein Zustand der Welt (`World.exploration`), kein Darstellungszustand.

**Aufdeckung allein über die Spielerposition (G00).** `Exploration.reveal(x, z)` markiert jede Zelle, deren Mitte höchstens `REVEAL_RADIUS = 24` m vom Spieler entfernt ist (ein Kreis, beschnitten an der Karte; nie Umbruch auf die andere Seite, nie Wurf). Die Übersichtskamera, eine Kamerafahrt, ein geladener Renderabschnitt oder ein Blick in die Ferne decken nichts auf: `game.ts` ruft `reveal` nur mit `player.pose` auf, nie mit `overview.camera` oder `content.camera`. Ein neuer Stand beginnt für den Generator `'world'` mit der Startfläche um `spawnPose(spec)` (A10); Bestandskarten (`'terrain'`) und Testgitter (`'testflat'`) sind vollständig entdeckt (alte Übersicht bleibt, D-83: keine endlichen Lagerstätten).

**Kompakt (G00).** Ein Bit je Zelle (`width · depth / 8` Bytes; 512 × 512 = 32 KiB) und die Menge der beprobten Lagerstätten-IDs. Keine Zellobjekte; die Kenntnis einer Lagerstätte wird aus ihren Feldzellen abgeleitet, nicht gespeichert.

**Darstellung (G01).** *Karte* (`ui/logistics.ts`): die Vorkommen-Ebene zeigt für neue Welten nur die Zellen bekannter Lagerstätten (`Exploration.knownCells`), unbekannte Flächen liegen unter einem Nebel aus Zellenläufen je Zeile (`<g data-fog="1">`); Bestandskarten behalten ihre festen Vorkommen und tragen keinen Nebel. *Draufsicht* (`rendering/overview.ts`): ein Kartennebel-Viereck über der Karte (Höhe 52 m, unter der Draufsichtkamera, über dem Gelände; ein Texel je Zelle aus `fogBytes` in `rendering/groundmap.ts`, Farbe RGB 20/26/29, Deckkraft 235/255; entdeckte Zellen durchsichtig; Textur wird nur bei geändertem `revealedCount` neu gebacken); nur in der Draufsicht und nur für `'world'`, in der Ich-Ansicht aus. *Erzfelder* (`WorldOreView` in `rendering/landscape.ts`): je Feldzelle eine flache Erzplatte in der Konzeptfarbe ihrer Ware (`depositPatch`), nur für bekannte Lagerstätten; Bestand und Testgitter behalten ihre festen Erzadern. *Weitere Quellen*: `inspector.depositNote` nennt Konzentration, Tiefe und Zahlen erst für eine beprobte Lagerstätte (vorher Name und Kenntnisstand, `conc`/`depth` null); `planner.rawForecast` zählt und rechnet nur beprobte Lagerstätten, entdeckte ohne Werte stehen als `unsampled` im Text, ohne Kenntnis gilt `limiting: 'unknown'`. Der Scanner wird in G02 gebunden.

**Scanner und Probe (G02).** *Scanner* (`src/simulation/scanner.ts`, `worldScan(x, z, world)`): gebunden an die Weltabfrage (`deposits(spec)`/`depositAt`) und den Kenntnisstand (G00), nur für `'world'`; der Bestandsscanner `scan` bleibt unverändert (ganze Karte, feste Lager). Reichweite `SCAN_RANGE = 160` m. Waren in fester Reihenfolge: Eisen, Kupfer, Kohle, Kalkstein. Je Ware nennt der Scanner die nächste freie Zelle einer nicht erschöpften Lagerstätte: `near` (≤ 160 m) mit gerundeter Entfernung und Richtung (`N`, `NO`, `O`, … wie im Bestand, Nord = +z), `far` (bekannte Lagerstätte weiter als 160 m: „außer Reichweite“ mit Entfernung und Richtung), `depleted` (alle bekannten Lager an der Fördergrenze: „erschöpft“, keine Zahl), `unknown` (nichts in Reichweite und nichts bekannt: „unbekannt“). Unentdeckte Lagerstätten ortet der Scanner nur in Reichweite („unerkundet“, Kenntnisstand bleibt `unknown`, keine Werte); entdeckt werden sie erst, wenn der Spieler hingeht (Paketprüfung G: vorher nannte der Scanner nur schon gesehene Lager und konnte nichts finden). Konzentration und Tiefe stehen nur bei beprobten Lagerstätten im Text (`… · 50 % · Tiefe 2 m`), sonst „unprobt“. Gleiche gerundete Entfernung: die zuerst gelistete Lagerstätte (Ankerzelle) gewinnt, stabil bei jedem Aufruf; bebaute Zellen sind kein Ziel. *Probe* (`World.sample(x, z, range)`, Taste G in `game.ts`): beprobt die Lagerstätte einer Zelle in Reichweite (`limits.interact = 4` m) — nur wenn sie entdeckt und noch nicht beprobt ist; nichts wird abgebucht (kein Material, kein Vorrat, keine Reservierung). Ergebnisse: `ok`, `range`, `probe` (keine oder unbekannte Lagerstätte), `probed` (schon beprobt). Der Zielhinweis nennt „G Probe“, solange die Lagerstätte nicht beprobt ist; die Rückmeldung nennt Ware, Konzentration und Tiefe. Der Zielhinweis nennt einen Rohstoff nur, wenn er bekannt ist (`Exploration.oreKnown`): in der Draufsicht zielt der Mauszeiger auch unter den Nebel.

**Wegpunkte und Draufsicht (G03).** Wegpunkte sind Zellen mit höchstens acht Einträgen, der erste ist das HUD-Ziel (`waypointHint`: Pfeilrichtung relativ zur Blickrichtung bzw. Norden oben in der Draufsicht, Entfernung zur Zellmitte in Metern, ab 4 m „erreicht“); der Spielstand trägt sie wie seit D-74 oben (`waypoints`). „Ansteuern“ macht einen Wegpunkt zum Ziel; in der Draufsicht springt die Kamera zusätzlich auf seine Zellmitte (`overview.centre`), in der Ich-Ansicht führt der HUD-Hinweis. Die Draufsicht übernimmt mit `overview.useSpec(spec)` Maße und Zoomstufen jeder geladenen Welt (rechteckige Karten wie 128 × 96 halten ihre Ecken und begrenzen das Ansteuern am richtigen Rand — vorher blieb die Draufsicht auf 96 × 96). Das `WaypointBeam` zeigt in der Ich-Ansicht die Lichtsäule, in der Draufsicht eine flache Marke (Durchmesser 9 m) an derselben Zellmitte. Die Karte zeichnet im Maß der Welt (`viewBox 0 0 width depth`): ein Klick im Osten landet bei großer x und kleiner z, nie vertauscht (`mapCell`).

**Spielstand (G04, Schema 28).** `exploration` ist ein eigenes optionales Objekt mit Schemaversion 28 (`EXPLORATION_SCHEMA_VERSION`), nur für Generator `'world'` und nur mit Weltkopf: `seen` = Zellenläufe `[z, x0, x1]` je Zeile, aufsteigend nach `(z, x0)`, ohne Überlappung, in der Karte; `probed` = beprobte Lagerstätten-IDs aufsteigend, jede bekannt und in der Aufdeckung entdeckt. Geschrieben wird nur die Abweichung von der Startfläche (`Exploration.snapshot()` gegen eine frische `Exploration(spec)`); ohne Abweichung und ohne Proben bleibt Schema 26/27. Reihenfolge der Fassungen: Erkundung → 28, sonst Lagerstätten-Abweichung → 27, sonst 26; 28 trägt `deposits` weiter. Fehlerhafte Läufe, unbekannte oder doppelte IDs, Erkundung in Schema 27 oder mit einer Welt ohne `'world'` werden als „Erkundung“ abgelehnt. Alte Spielstände ohne `exploration` (Schema 27 und früher) beginnen mit der Startfläche; steht der Spieler woanders, deckt seine gespeicherte Position die Umgebung auf (wie im laufenden Spiel, G00). Maximal erkundete Welt: ein Lauf je Zeile (64 × 48 = 48 Läufe), keine Auffüllung nach dem Laden.

**Erkundungsfahrt (G05).** Der Erkundungswagen nutzt das vorhandene Fahrzeugmaß (`truck.ticksPerStep = 5` Ticks je Zelle, `truck.stepsPerBattery = 100`: eine Batteriezelle aus dem Inventar je angefangene 100 Wegschritte) und die vorhandene Wegsuche-Art (Breitensuche in Richtungsreihenfolge wie `roads.ts`), fährt aber über befahrbare Zellen statt nur über Wege: Land ohne Wasser (Furten sind flach und befahrbar) und ohne blockierendes Gebäude (`blocksWalk`; Wege und Schienen sind frei). Start ist die Spielerzelle, Ziel der aktive Wegpunkt (Kartenklick, `mapCell`); der Weg wird beim Start berechnet und als Zellenliste geführt. Je erreichte Zelle deckt der Wagen 16 m auf (`TRIP_REVEAL_RADIUS`, Sichtgewinn, G00). Am Ziel wendet er und kehrt auf demselben Weg zurück; am Start endet die Fahrt. Hindernisse: kein Weg (Wasser, Mauer, Ziel außerhalb) → `blocked`; ein Gebäude auf der nächsten Zelle (auch während der Fahrt) hält an (`tripBlocked`, Text „Hindernis · wartet“), bis die Zelle frei ist — nichts wird dabei verbraucht. Zustand `World.trip = { x, z, path, phase: 'out' | 'back', at, since }` ist ein eigener Zustand und berührt Aufträge, Reservierungen, Fahrzeuge, Strecken und Bestände nicht. Bedienung: Karte (M) → Wegpunkt setzen → „Erkundungsfahrt starten“ (Kartenfenster „Erkundung“) bzw. „Rückkehr anordnen“ (vorzeitig umkehren); die Karte zeigt den Wagen als Marke (`data-trip`), die Statuszeile Phase, Zellen und Restzeit. Spielstand: Schema 29 (`TRIP_SCHEMA_VERSION`) = Schema 28 plus optionales `trip` (`x`, `z`, `path` als Zellenpaare, `phase`, `at`, `since`), nur solange eine Fahrt läuft und mit Weltkopf; geprüft werden Ziel, benachbarte Schritte, letzte Zelle = Ziel, Phase, Stand und `since ≤ tick`; ohne Fahrt bleibt 28/27/26. Nur auf neuen Welten (`'world'`): Bestandskarten und Testgitter sind vollständig entdeckt, dort lehnt `startTrip` mit `explored` ab, statt Batterien zu verbrauchen (Paketprüfung G). Keine Drohnen, keine Satelliten.

**Durchlauf (G06).** Browserfall `tests/e2e/exploration.spec.ts`: der Scanner ortet ein fernes Eisenlager („unerkundet“), die Erkundungsfahrt deckt es auf (Sichtgewinn), der Spieler markiert es, geht zu Fuß hin, nimmt die Probe (G), geht zurück, speichert und lädt neu, steht an derselben Stelle und folgt dem Wegpunkt erneut zu Fuß bis „erreicht“; belegt identische Position, Probenergebnis, Restvorrat (`stock.remaining = stock`) und ein weiterhin unbekanntes Lager. Die Speichergrenze mit Beständen aus F und Erkundungsdaten aus G zusammen prüft `tests/integration/exploration-save.test.ts` (alle Lager an der Fördergrenze, ganze Welt aufgedeckt, Proben, Wegpunkt, laufende Fahrt auf 256 × 256: Länge ≤ `MAX_BYTES`, gleicher Stand nach dem Laden, keine Auffüllung).

**Status:** festgelegt durch die Umsetzung G00–G06 (22.12.2026), Scannerortung in Reichweite ergänzt bei der Sichtung durch Claude; Erkundungsfahrt und Durchlauf bei der Paketprüfung G (22.12.2026) ergänzt (nur neue Welten; Browserfall zu Fuß statt per Export); alle Regeln am 22.12.2026 angenommen.



## D-85 V0.10 H Einstieg, Karten und lokale Freigabe · angenommen

Grundlage ist die [Arbeitsanweisung V0.10](ANWEISUNG_V0.10.md), Schritte H00–H08, sowie „Kartenstufen und Freigabe“ im Gesamtplan.

**Einstieg und Hilfe an die Welt binden (H00).** `src/core/terrain-access.ts` liefert `depositCells(deposit)` (jedes Feld 2 × 2 Zellen, F01). Die Führung nennt Ziele je Welt und Kenntnisstand: der Bestand (`'terrain'`) behält seine festen Flöze (24,31)/(24,30) für Eisen, 40,20 für Kalkstein, 38,31 für Kupfer und die Versorgungsstation (29,31). Neue Welten (`'world'`) nennen nur Zellen einer *bekannten*, freien und nicht erschöpften Lagerstätte (`Exploration.depositState`, `StockBook.yieldable`, `!World.at`), nie eine leere oder unbekannte: `guide.ts` führt zur Start-Eisenlagerstätte (`guideIron`), baut Generator und Miner an deren Zellen (`buildable`/`ore` jetzt weltbezogen über `terrain-access`) und weist bei fehlender Kenntnis mit „Eisenlager suchen“ zuerst zur Erkundung; `field-guide.ts` wählt für Eisen, Kalkstein und Kupfer die nächste bekannte freie Zelle zur Startzelle (`oreCell`) und nennt ohne Vorkommen „Vorkommen suchen“; `phase-guide.ts` nennt für `mine` nur bekannte, nicht erschöpfte Lagerstätten und lässt das Ziel ohne Kenntnis leer, und `deliver` setzt das Stationsziel nur, wenn die Welt eine Station kennt (`stationCell`). `rendering/guide-view.ts` nimmt die Weltbeschreibung (`show(step, pose, overhead, spec)`): Marke auf der Bodenhöhe der Welt, Zellmaß für Meter, der Umweg „Um die Station“ nur auf Bestandskarten. Alte Karten behalten Einstieg und Wortlaut unverändert.

**Kartengrößen (H01).** Freigegeben sind Tutorial 128, Klein 512 und Standard 1.024 mit je vier geprüften Startwerten ([KARTEN](v010/KARTEN.md)). Groß 2.048 bleibt gesperrt: Eine zerklüftete Aufdeckung könnte dort rechnerisch fast den ganzen 5-MiB-Spielstand füllen. `MAX_SIDE` steht deshalb auf 1.024.

**Vollständige Rohstoffe und Station (H02).** Neue Welten hatten bis Paket G nur Eisen, Kupfer, Kohle und Kalkstein und keine Versorgungsstation. Ohne Station gab es keine Lieferung, keine Forschungsstation und damit kein Ende der ersten Phase. Jetzt steht die Station zwei Zellen westlich vom Start (`worldStationCell`), und der Generator legt Schwefel, Salz, Quarz, Seltene Erden, Bauxit, Lithium, Uran und zwei Ölfelder an. Die Lage der bisherigen Felder ändert sich nicht. Die Generatorversion bleibt 1, weil bis H02 niemand eine solche Welt regulär beginnen konnte. Von jedem Rohstoff liegt mindestens ein Feld außerhalb der gesperrten Nordregion. Öl ist unbegrenzt wie im Bestand.

**„Neue Welt“ im Startmenü (H02).** „Neues Spiel“ und „Klassik“ bleiben unverändert auf der bisherigen Karte. „Neue Welt“ fragt Kartengröße, Regelprofil und Startwert getrennt ab. Angeboten werden nur freigegebene Größen; jeder eingegebene Startwert durchläuft vor dem Anlegen `startProblem` (ebene Baufläche, alle Rohstoffe, Öl und Wasser zu Fuß erreichbar). Der Testgenerator ist nicht wählbar.

**Leitungen über die Furt (H04).** Die Furt galt als Wasser und war damit für jeden Bau gesperrt. Auf dem Tutorial waren so alle Lager der Ostregion von Straßen, Gleisen und Bändern abgeschnitten. Fahrweg, Gleis, Bänder und Rohre dürfen sie jetzt queren (`fluidFits`), andere Gebäude nicht. Bauprüfung und Laden nutzen dieselbe Regel.

**Verworfen.** Brücken als eigenes Bauteil (größerer Eingriff, die Furt reicht für die Verbindung), automatisch gewählte Startwerte (nicht nachvollziehbar) und eine Freigabe von 2.048 mit Warnhinweis (Spielstände könnten unspeicherbar werden).

**Status:** H00–H08 umgesetzt (22.12.2026), Regeln angenommen. Die drei Pflichtfehler der unabhängigen Prüfung von H01b–H08 sind behoben und nachgeprüft ([ABNAHME](v010/ABNAHME.md)), die Spielerabnahme steht aus.


## D-86 Nacharbeit zu 0.10.0: Speichern und Bauen auf Bühnen · angenommen

**Lache unter einer Bühne (ergänzt D-40 und D-73).** Läuft ein Tank auf Geschoss 1 beim Abriss aus, liegt die Lache am Boden darunter. In Foundations- und Industriewelten darf sie im Spielstand deshalb unter den flachen Arten liegen, die unter einer Bühne erlaubt sind. Eine Zelle fasst höchstens zwei Tankinhalte. Vorher lehnte die Prüfung den Stand ab, und jedes Speichern scheiterte. Zum Reinigen muss das Gebäude über der Lache weichen.

**Zielbestand (D-65).** Der Spielstand erlaubt Ziele bis zur Kapazität des Frachtterminals (3.600), wie die Eingabe.

**Speicherzeitpunkte.** Das Spiel speichert zusätzlich beim Pausieren und beim Verbergen des Fensters. Die 60 Sekunden laufen auch in Menüs weiter, in denen die Fabrik arbeitet. Die Desktop-App speichert vor dem Schließen. Gelingt das nicht oder antwortet das Spiel fünf Sekunden lang nicht, fragt sie nach.

**Unlesbarer Hauptstand.** Er kann aus einer neueren Version stammen. Vor dem Überschreiben wird er unter dem Schlüssel `unreadable` aufgehoben. Eine Oberfläche dafür gibt es nicht.

**Tutorial-Karte.** Forschung und Aufträge brauchen mehr Eisen und Kohle, als die 128er-Karte hat. Das Menü weist darauf hin und empfiehlt „Standard“. **Verworfen:** größere Vorräte. Sie würden bereits begonnene Tutorial-Welten ungültig machen, weil der Spielstand den Rest gegen den berechneten Vorrat prüft.


## D-87 Nacharbeit zu 0.10.1: Abriss, Erkundungsfahrt und Tests · angenommen

**Flächenabriss auf zwei Geschossen (ergänzt 0.9.6-D und D-73).** Der Rahmen erfasst Boden, Bühne und Geschoss 1. Sind Bühnen in der Draufsicht mit **H** ausgeblendet, erfasst er nur den Boden. Bühnen werden zuletzt entfernt, und was im selben Zug verschwindet, zählt nicht als Hindernis. Das gilt auch für Strg+Z.

**Platz beim Flächenabriss (ergänzt D-77).** Im Industrieprofil nimmt er nahe Lager wie der Einzelabriss, aber keine, die selbst im Rahmen liegen. Die Vorprüfung bucht den Platz in derselben Reihenfolge wie der Abriss. Er entfernt weiterhin alles oder nichts.

**Kosten einer Baulinie.** Die Summe enthält den Fundamentbeton am Hang.

**Erkundungsfahrt (ersetzt das Warten aus D-84).** Steht ein Hindernis im Weg, sucht der Wagen ab seiner Zelle einen neuen Weg. Umwege kosten keine weitere Batterie. Gibt es keinen Weg, endet die Fahrt mit einer Meldung, die Batterien sind verbraucht. „Rückkehr anordnen“ auf der Startzelle beendet die Fahrt; vorher brach die Simulation dabei ab.

**Unlesbarer Stand (ergänzt D-86).** Das Hauptmenü bietet „Unlesbaren Stand exportieren“ an, solange einer vorliegt. Eine passende Version kann die Datei importieren.

**Tests.** Das Zeitlimit für Vitest beträgt 60 s. Der längste Tick in `kartenstufe.test.ts` wird nur noch protokolliert, weil er unter Last die übrigen Testdateien misst; die Grenze von 10 ms für p95 bleibt.


## D-88 Aufräumen nach 0.10.2: Speicherprüfung, game.ts und alte Pakete · angenommen

**Speichern.** Vor dem Überschreiben prüft das Spiel den alten Hauptstand nur, wenn er nicht Zeichen für Zeichen dem Stand entspricht, den dieses Fenster zuletzt geprüft hat. Der neue Stand wird weiterhin vor jedem Schreiben vollständig geprüft. Hat ein anderes Fenster geschrieben, wird der alte Stand wie bisher geprüft.

**game.ts.** Speichern steht in `src/app/saving.ts`, Bauen und Abriss samt Hinweistexten in `src/app/build-actions.ts`. Beide laufen ohne Szene und Seite und haben eigene Tests. Ziel, Auswahl und Ziehen mit der Maus bleiben in `game.ts`. Menüs werden erst herausgelöst, wenn sie ohnehin geändert werden.

**Alte Pakete.** Browser-ZIPs gehören nicht mehr ins Repo. Von den Startdateien bleibt `Vorschau-V0100.cmd`; alle starteten denselben aktuellen Build, nur mit anderem Profilordner. Die alten Dateien stehen in Commit 78f7778. **Verworfen:** die Historie umzuschreiben. Das würde alle Commit-Nummern ändern.


## D-89 Startwerte ohne Beton und mehrere Spielstände · angenommen

**Startwerte (ergänzt D-85).** „Neue Welt“ lehnt einen Startwert ab, wenn Eisen oder Kupfer am Start weniger als zwei Zellen ohne Betonfundament hat. Beton gibt es erst nach der ersten Lieferung, und Kleinminer und Miner sollen nebeneinander passen. Fünf angebotene Startwerte sind ersetzt ([KARTEN](v010/KARTEN.md)). Spielstände auf den alten Startwerten laden unverändert. Die Einführung zeigt zuerst auf Eisenzellen ohne Fundament. **Verworfen:** den Generator zu ändern. Das würde begonnene Welten verändern.

**Mehrere Spielstände.** Jede neue Partie und jeder Import bekommt einen eigenen Platz, höchstens 20. „Fortsetzen“ lädt den zuletzt gespeicherten Stand. „Spielstände“ steht im Hauptmenü und in der Pause: laden, umbenennen, exportieren, löschen und in der Pause als neuen Stand speichern. Danach spielt man im neuen Stand weiter. „Laden“ in der Pause speichert zuerst die laufende Partie und lädt die Seite neu. Der laufende Stand lässt sich nicht löschen.

**Ablage.** Datenbank und Version bleiben gleich, damit ältere Versionen sie weiter öffnen. Der erste Stand behält die Schlüssel `main`, `backup` und `unreadable`, weitere heißen `main:2` usw. `index` enthält nur Namen, Zeit und Kurzinfo. Geht er verloren, bleiben alle Stände sichtbar. Nummern gelöschter Stände werden nicht wieder vergeben, damit ein zweites Fenster keine fremde Partie überschreibt. Ältere Versionen sehen nur den ersten Stand. **Verworfen:** eine eigene Datenbankversion, weil ältere Versionen dann gar nicht mehr starten könnten.

**Status:** umgesetzt (0.10.4).


## D-90 Designpilot: Gebäude aus einem Code-Bausatz · angenommen

**Modelle.** Alle Gebäude außer dem Miner und alle Fahrzeuge entstehen beim Start aus einem Bausatz (`src/rendering/pilot-kit.ts`) mit höchstens fünf gemeinsamen Materialien und je einem Fernmodell. **Verworfen:** je Gebäude ein Blender-Modell. Das würde den Download nach grober Schätzung um 15 bis 30 MB vergrößern.

**Geltung.** Sie galten zuerst wie der Pilot-Miner nur mit `?pilot=valley`, seit D-91 ohne Zusatz. Ob sie das bisherige Aussehen ersetzen, entscheidet die Sichtabnahme ([Ergebnis](../art/qa/bausatz/ERGEBNIS.md)).

**Status:** umgesetzt, am 23.12.2026 vom Auftraggeber angenommen.

## D-91 Neues Aussehen als Standard · angenommen

**Anlass.** Der Auftraggeber hat am 23.12.2026 beauftragt, alle Designanpassungen umzusetzen und die Designsprache fortzuführen.

**Standard.** Modellstil „Tal (neu)“ (`concept`) zeigt das neue Aussehen auf allen Karten in den Profilen Mittel und Hoch. Das alte Aussehen bleibt als „Concept Atlas (bis 0.10.4)“ (`previous`) und „Klassisch“ wählbar. Profil Niedrig zeichnet weiter die alten, einfacheren Modelle. Der Adresszusatz `?pilot=valley` entfällt. Wer bisher den voreingestellten Stil nutzte, sieht nach dem Update das neue Aussehen.

**Neu im Stil.** Startstation, Feldwerkstatt, Wohnhäuser, Deckgeländer, Erz auf Bändern, Fernmodell des Miners, glatter Lack mit Kratzern statt körniger Oberfläche, Rauch über arbeitenden Schornsteinen (läuft mit dem Spieltakt, höchstens 36 Schornsteine bis 95 m), Nachbarplanet am Himmel, Felsbögen in der Ferne.

**Zielen.** Wer durch einen Gittermast oder ein offenes Portal blickt, wählt dieses Gebäude. Die Reichweite zählt bis zum Baukörper, nicht bis zu einem Teil tief im Rahmen. Beim Bauen bleibt der freie Boden dahinter das Ziel, Bühnen, Treppen und Wände sind ausgenommen.

**Grenze.** Spielregeln, Kollision und Spielstandformat sind unverändert. Felsen und Felsbögen weichen wie bisher beim Näherkommen zurück. Ein Wasserfall fehlt, weil er feste Steilhänge braucht.

**Status:** umgesetzt, am 23.12.2026 vom Auftraggeber angenommen.

## D-92 Feste Felsen in neuen Welten · angenommen

**Anlass.** Der Auftraggeber hat am 23.12.2026 beauftragt, die Berge fest zu machen. Bisher wichen sie beim Näherkommen zurück.

**Regel.** Felsen und Felsbögen stehen an festen Stellen, in jedem Modellstil und jeder Qualität. Auf Felszellen lässt sich nicht bauen, der Spieler läuft nicht hindurch, und die Erkundungsfahrt fährt außen herum. Unter einem Bogen geht man durch, gebaut wird dort nicht. Karte und Draufsicht zeigen die Flächen als gesperrt.

**Menge.** Fels steht auf Höhenrücken und bedeckt bei den geprüften Startwerten 6 bis 15 % der Karte. Start, Ankünfte, Ufer, Erz und Öl bleiben frei. Jedes Vorkommen bleibt per Fahrweg erreichbar: Felsen auf dem Weg dorthin entfallen.

**Alte Welten.** Die Generatorversion steigt auf 2. Begonnene Welten (Version 1) behalten ihr Verhalten, weil dort Gebäude auf späteren Felsstellen stehen können. Gelände und Vorkommen sind in beiden Versionen gleich. Ältere Programmversionen können neue Welten nicht laden. **Verworfen:** feste Felsen auch in alten Welten, mit Ausnahmen für belegte Zellen. Dann kämen Felsen nach einem Abriss zurück, und Spielstände bräuchten zwei Bauregeln.

**Quelle.** `src/core/world-rocks.ts` liefert Lage und Grundriss für Bauregel, Laufsperre, Fahrt, Karte und Bild.

**Status:** umgesetzt, am 23.12.2026 vom Auftraggeber angenommen.

## D-93 Wasserfall am See neuer Welten · angenommen

**Anlass.** Der Auftraggeber hat am 23.12.2026 den Wasserfall beauftragt. Er braucht feste Steilhänge (D-92).

**Ort.** Am See steht eine Felswand, rund 65 m breit und 34 m hoch. Das Wasser fällt in den See. Bevorzugt steht sie dem Start gegenüber, damit das Wasser zu ihm hin fällt. Vorkommen, Start, Ankünfte, Flusstal und Furt bleiben frei. Passt keine Seite, hat die Welt keinen Wasserfall; alle geprüften Startwerte haben einen.

**Regel.** Die Wand sperrt wie jeder Fels Bau, Schritt und Fahrt. Wasser, Schaum und Gischt sind nur Bild: Pumpen und Wassermenge sind unverändert. Das Wasser läuft mit dem Spieltakt und ruht in der Pause. Es ist in jedem Modellstil und jeder Qualität zu sehen.

**Alte Welten.** Die Generatorversion steigt auf 3. Welten der Versionen 1 und 2 bleiben, wie sie sind. **Verworfen:** den Wasserfall in Version 2 nachzutragen. Dort können seit dem 23.12.2026 schon Gebäude am Seeufer stehen.

**Status:** umgesetzt, am 23.12.2026 vom Auftraggeber angenommen.

## D-94 Umgebungsgeräusche · angenommen

**Anlass.** Der Auftraggeber hat am 23.12.2026 ein Geräusch für den Wasserfall und allgemein Umgebungsgeräusche beauftragt.

**Was zu hören ist.** Der Wasserfall rauscht bis 170 m weit, aus seiner Richtung; aus der Ferne bleibt nur das Grollen. Der Fluss plätschert bis 40 m vom Ufer, der See leiser. Wind weht überall, am stärksten im Gebirge. Blätter rascheln und Vögel rufen am Tag, vor allem im Wald; nachts zirpen Grillen. In Wüste und Gebirge gibt es keine Vögel. Auf der bisherigen Karte gelten die Geräusche von Grasland, ohne Wasser.

**Regel.** Alles wird wie die Maschinengeräusche im Code erzeugt, ohne Klangdateien (`src/audio/ambience.ts`). Neben laufenden Maschinen treten Wind und Tiere zurück, damit die Fabrik hörbar bleibt. In jedem Menü schweigen Umgebung und Maschinen, auch wenn die Fabrik dort weiterläuft. Neuer Regler „Umgebung“ (Standard 0,7) in den Einstellungen; „Stumm“ gilt auch hier. Spielregeln und Spielstandformat sind unverändert.

**Prüfung.** Pegel, Richtung und Pause sind gemessen, der Klang ist am 23.12.2026 vom Auftraggeber abgenommen.

**Status:** umgesetzt, am 23.12.2026 vom Auftraggeber angenommen.

## D-95 Bauen rund um den Start neuer Welten · angenommen

**Anlass.** Der Auftraggeber konnte am 23.12.2026 neben der Versorgungsstation kein Förderband bauen. Neue Welten starten in der Kartenmitte, und dort beginnt mit der Startzeile die gesperrte Nordregion.

**Regel.** In neuen Welten ist ein Quadrat von 24 Zellen (96 m) in jede Richtung um die Startzelle von Anfang an bebaubar, auch auf der Seite der Nordregion. Weiter nördlich gilt die Sperre bis **Regionale Kartierung**. Die Karte zeigt den freien Bereich, die Meldung nennt die nötige Forschung. Einzelbau, gezogene Linien und Baugruppen prüfen die Sperre gleich; Linien haben sie bis 0.11.1 umgangen.

**Alte Welten.** Die Regel gilt auch in begonnenen Partien. Regionsgrenzen, Vorkommen, Spielstandformat und die bisherige Karte sind unverändert. Statistik und Versorgungshub rechnen den nördlichen Teil weiter zur Nordregion. **Verworfen:** die Grenze zu verschieben. Die Vorkommen begonnener Welten hängen von ihr ab.

**Status:** umgesetzt, am 23.12.2026 vom Auftraggeber angenommen.

## D-96 Rundung im Lager, Umbau am Gleis, Reglergrenzen · angenommen

**Anlass.** Die Prüfung vom 23.12.2026 fand acht Spiel- und Logikfehler. Drei Korrekturen ändern Regeln.

**Rundung im Lager.** Gerundet wird über alles, was ein Lager bisher hergegeben hat, nicht mehr je Vorgang: Aus `n` geförderten Einheiten werden `floor(n · conc / 100)` Stück. Ein Vorgang kostet die Einheiten, die bis zur neuen Summe fehlen. Bei 80 % kosten fünf Einzelstücke 2, 1, 1, 1 und 2 Einheiten, zusammen 7, genau wie ein Fünferauftrag. Hand, Miner I und Kleinminer holen damit gleich viel, und die Anzeige „förderbar“ stimmt. Bei 50 % ändert sich nichts. Der Rest folgt aus dem Lagerbestand, der Spielstand braucht keinen neuen Wert. Begonnene Lager rechnen ab ihrem jetzigen Bestand weiter.

**Umbau am Gleis.** Gleis, Übergang und Blocksignal lassen sich nicht bauen oder abreißen, wenn dadurch zwei fahrende Züge in denselben Abschnitt oder ohne Signale auf dieselbe Strecke kämen. Die Meldung bittet um kurzes Warten. Jeder andere Umbau bleibt bei laufendem Verkehr möglich. Bauprüfung und Spielstandprüfung nutzen dieselbe Regel. Züge auf getrennten Wegen eines Netzes ohne Signale verhindern das Speichern nicht mehr. **Verworfen:** jeden Umbau an einem befahrenen Netz zu sperren; mit mehreren Zügen fährt fast immer einer.

**Reglergrenzen.** Sie reichen von −999999 bis 999999. Im Industrieprofil zählt die Netzreserve in kW, ein Reaktor allein liefert 20.000 kW.

**Spielstand.** Das Format ist unverändert, alte Stände laden. Stände aus 0.11.3 mit laufendem Förderauftrag in einem reichen Lager oder mit Reglergrenzen über 9.999 kann 0.11.2 ablehnen.

**Status:** umgesetzt. Die Rundung hat der Auftraggeber am 23.12.2026 angenommen und die Behebung aller Punkte beauftragt.

## D-97 Kartenrichtung, Warnungen und Maschinenton · angenommen

**Anlass.** Die Prüfung vom 24.12.2026 fand zwölf Fehler in Karte, Grafik, Ton und Menüs. Der Auftraggeber hat ihre Behebung beauftragt. Drei Korrekturen ändern Regeln der Anzeige.

**Kartenrichtung.** Die Planetenkarte zeigt Norden oben, wie Draufsicht und HUD. Gedreht wird nur das Bild; Zellen, Regionen und gespeicherte Wegpunkte bleiben gleich. **Verworfen:** die Weltachse zu drehen. Sie steckt in jedem Spielstand.

**Warnungen.** Generatoren, Kohlegeneratoren und Kleinminer zählen wie Maschinen und Reaktoren. Maschinenliste, Karte, HUD und Warnton nutzen dieselbe Auswahl (`monitored` in `src/simulation/statistics.ts`). Beim Kleinminer steht unter Strom ein Strich, weil er keinen braucht.

**Maschinenton.** Zu hören ist, was arbeitet: Maschinen mit laufendem Auftrag, dazu Kraftwerke und Pumpen. Der Ton kommt aus der Gebäudemitte. Das Grundbrummen folgt dem Regler „Maschinen“ und ist mit dessen Standardwert etwas leiser als bisher.

**Status:** umgesetzt.

## D-98 Gebäudemodelle aus dem Designlabor · angenommen

**Anlass.** Der Auftraggeber hat am 24.12.2026 beauftragt, die Modelle aus dem Designlabor ins Spiel zu übernehmen, und sie nach der Sichtprüfung abgenommen.

**Regel.** Gebäude, kleine Bauteile, Masten und Fahrzeuge tragen je Art eine gepackte Modelldatei (`public/models/labor/`, 76 Dateien, 38 MB). Das gilt im Modellstil „Tal (neu)“ mit Profil Mittel oder Hoch. Bis eine Datei geladen ist und wenn sie fehlt, zeigt das Spiel das Modell aus dem Code-Bausatz (D-90). Simulation, Kollision, Anschlüsse und Spielstand sind unverändert. Das ersetzt den Punkt in D-90, der Modelldateien je Gebäude wegen der Paketgröße verworfen hat.

**Laden bei Bedarf.** Im Browser lädt eine Datei erst, wenn ihre Art zum ersten Mal zu sehen ist oder im Spielstand des Startmenüs vorkommt. Danach bleibt sie auch offline erhalten. Ein Update lädt nur geänderte Modelle neu. Offline erscheint eine nie geladene Art mit dem Modell aus dem Bausatz. Die Desktop-Version bringt alle Dateien mit. **Verworfen:** alle 38 MB mit dem Offline-Paket zu laden; das träfe auch Spieler, die die Modelle nie sehen.

**Technik und Prüfung.** [Labormodelle im Spiel](labor-modelle/INTEGRATION.md).

**Status:** umgesetzt, am 24.12.2026 vom Auftraggeber angenommen.

## D-99 Schienen, verdeckte Voraussetzungen und Karte für „Neues Spiel“ · vorgeschlagen

**Anlass.** Die Prüfung des Spielaufbaus vom 24.12.2026 zeigte, dass elf der 39 Forschungen im normalen Spiel unerreichbar waren. „Schienenverkehr“ kostet 40 Schienen, das Rezept dafür schaltete aber erst „Schienenverkehr“ frei. Der Auftraggeber hat die Behebung vor dem neuen Design beauftragt.

**Schienen.** „Schienen walzen“ gehört jetzt zu „Frachtfahrzeuge“. Kosten und Reihenfolge der Forschungen bleiben gleich. Ein Test geht den Baum in beiden Regelprofilen von den Rohstoffen aus durch und verlangt, dass jede Forschung, jedes Gebäude und jede Ware erreichbar ist. **Verworfen:** Schienen aus den Kosten zu streichen. Das hätte die Forschung deutlich verbilligt.

**Verdeckte Voraussetzungen.** „Netzspeicher“ kostet Batteriezellen und Controller, „Schienenverkehr“ kostet Controller. Die Forschungsstation nennt jetzt neben den eingetragenen Voraussetzungen auch die Forschung, ohne die sich eine fehlende Ware nicht herstellen lässt (`itemTechs` in `src/data/tech.ts`). Liegt die Ware schon im Inventar oder Lager, bleibt die Forschung startbar. Nicht erfasst ist Baumaterial der Maschinen: Dass etwa der Bau eines Stahlwerks Beton verlangt, steht weiter nur im Baukatalog. **Verworfen:** `requires` zu erweitern. Das Laden prüft diese Liste, und ältere Stände mit „Netzspeicher“ ließen sich dann nicht mehr öffnen.

**„Neues Spiel“.** Es startet auf der geprüften Standardkarte (1.024 × 1.024 Zellen, Startwert 2, Industrieprofil) statt auf der festen Karte mit 96 × 96 Zellen. Damit beginnt eine normale Partie in der Landschaft, für die Gebäude und Umgebung gestaltet werden, und die Rohstoffe reichen für den ganzen Baum. Der Startwert ist fest, damit jeder Start geprüft und nachvollziehbar ist; andere Welten gibt es unter „Neue Welt“. Die feste Karte bleibt dort mit dem gewählten Regelprofil und unter „Klassik“ erhalten. Das ersetzt die Regel aus D-85, nach der „Neues Spiel“ auf der bisherigen Karte bleibt. Das Erzeugen dauert auf dem Entwicklungsrechner etwa vier Sekunden, „Fortsetzen“ mit einer erzeugten Standardwelt ebenso lang; das Menü zeigt solange einen Hinweis. Klicks in dieser Zeit zählen nicht. Verweigert der Browser danach die Maus, steht die Partie im Pausenmenü und „Fortsetzen“ startet sie; bisher blieb das Startmenü offen, und die neue Welt war nicht erreichbar.

**Karte „Klein“.** „Neue Welt“ weist wie beim Tutorial darauf hin, dass Eisen und Kohle knapp sind.

**Spielstand.** Das Format ist unverändert, alte Stände laden. Ein Stand, in dem vor „Schienenverkehr“ schon Schienen gewalzt werden, lässt sich in 0.11.4 nicht öffnen.

**Status:** umgesetzt.

## D-100 Regelprofil Zivilisation: Siedler als Kunden · vorgeschlagen

**Anlass.** Der Auftraggeber hat am 27.12.2026 das Leitbild „Fabrik versorgt Siedlung, Siedlung bringt die Fabrik voran“ (`ZIVILISATION.md`) beschlossen und den ersten Umbau beauftragt, Pakete Z0 bis Z6.

**Regel.** Ein eigenes Regelprofil „Zivilisation“ für neue Welten. Es baut auf dem Industrieprofil auf und wird mit Inhaltsversion 25 gespeichert. Klassik- und Industriestände laden und spielen unverändert. Ältere Programmversionen lehnen Zivilisationsstände ab. „Neues Spiel“ bleibt beim Industrieprofil. Unter „Neue Welt“ heißt das Profil „Zivilisation · Siedler als Kunden (Vorschau)“. Auf der festen Karte gilt dafür das Industrieprofil.

**Inhalt.**
- **Ablauf, Bedarf und Reihenfolge der Forschung:** [Entwurf](zivilisation/ENTWURF.md).
- **Abweichungen vom Industrieprofil:** stehen als Daten in `src/data/civilization.ts`.
- **Neue Ware „Brennstoffkanister“:** Das Chemiewerk füllt sie ab, aus Schweröl (20 L → 2 Kanister) oder aus raffiniertem Brennstoff (20 L → 4 Kanister). Die Ware gibt es in allen Profilen, die beiden Rezepte nur im Zivilisationsprofil. Kanister treiben den einfachen LKW an und brennen im Kohlegenerator, wenn die Kohle ausgeht.
- **Energie (Z5):** Die Station und die Statistik zeigen die genutzte Leistung neben Stufe 1 (1.361 W/m² · π · R², R aus der Kartenbreite). Der Versorgungshub zieht 10 kW und 1 kW je Einwohner.
- **Station nach den Phasen (Z6, alle Profile):** Nach der letzten Phase steht „Freies Spiel“ erst, wenn kein Auftrag mehr offen ist. Die Meldung nach der letzten Lieferung nennt den offenen Auftrag (Befund 8).

**Was die Siedlung zurückgibt.** Fachkräfte: Forschung verlangt eine Mindestzahl versorgter Einwohner und läuft mit mehr Einwohnern schneller. Verworfen wurden Abgaben als Währung (ein Laden wie in Satisfactory) und Arbeitskräfte als Maschinenbesatzung (bestraft große Fabriken, bricht alte Stände).

**Status:** vorgeschlagen. Z0 bis Z6 sind am 27.12.2026 umgesetzt, Bericht in [BERICHT](zivilisation/BERICHT.md). Die Spielerabnahme steht aus.

## D-101 Stadtregeln: große Lager, wachsender Bedarf · angenommen

**Anlass.** Nach der ersten Runde war die Welt für eine große Fabrik zu arm, und 100 Einwohner ließen sich mit einem Miner und einem Konstruktor versorgen (`ZIVILISATION2.md`).

**Geltung.** Nur für neue Welten im Zivilisationsprofil. Sie tragen die Generatorversion 4. Klassik, Industrieprofil und Welten der ersten Vorschau (Version 3) spielen und laden unverändert.

**Regel.**
- **Lagerstätten:** Grundmenge 180.000 (frühe) und 120.000 (späte Rohstoffe). Orte, Gehalt und Tiefe bleiben. Reiche Lager fördern schneller: 60 je Minute bei 50 % Gehalt, 86 bei 70 %, 100 bei 80 %.
- **Kohle im Generator:** 8 MJ je Stück, also 7,5 Kohle je Minute und MW. Ein Kanister gibt 11 MJ.
- **Bedarf:** Bedürfnisse beginnen mit der Einwohnerzahl. Ein neues ist erst Wunsch, dann Bedarf. Drei neue Waren: Haushaltswaren, Haushaltsgerät, Kleidung. Zahlen in `src/data/civilization.ts` (`cityNeeds`).
- **Mangel:** Fehlt eine spätere Ware, zählen die Einwohner bis zu ihrer Schwelle weiter als Fachkräfte.
- **Lager am Hub:** Der Hub nimmt aus Lagern bis 16 m.
- **Strom:** Je Einwohner Einwohnerzahl ÷ 10 kW.
- **Lagerausgang „Alle Waren“:** gibt die erste Ware, die das nächste Gebäude annimmt.

**Verworfen.** Dauerhafter Grundertrag nach dem Leeren (ein Startfeld hat nur vier Zellen, die Fabrik schrumpft trotzdem) und tiefere Förderung mit mehr Strom (verfehlt beide Zielwerte). Höhere Mengen derselben Ware statt neuer Waren: Das hieße, dieselbe Linie zehnmal zu bauen.

**Status:** angenommen am 28.12.2026, umgesetzt am 27.12.2026. Messwerte in [FORTSCHRITT2](zivilisation/FORTSCHRITT2.md).

## D-102 Nebenprodukte, Sockel und Stahlkosten der Stadtregeln · angenommen

**Anlass.** Der Durchlauf bis zur Stadt fand vier Stellen, an denen eine Partie ohne erkennbaren Grund steht: volle Schlacke hielt das Stahlwerk an, voller Rückstand den Kunststoff, ein volles Öl die ganze Raffinerie, und ein mit Ware volles Depot nahm keine Kanister für die LKW mehr an. Ein Stromausfall löschte außerdem die Siedlung aus.

**Geltung.** Nur Welten nach den Stadtregeln (D-101).

**Regel.**
- **Nebenprodukte halten das Hauptprodukt nicht an.** Volle Schlacke geht auf die Halde. Voller Rückstand der Polymeranlage brennt in der Fackel. In der Raffinerie brennt das volle Öl, solange das andere noch Platz hat; sind beide voll, hält sie an.
- **Platz für Kanister:** Bänder lassen in einem Depot 100 Plätze für Brennstoffkanister frei.
- **Sockel:** Mangel nimmt der Siedlung höchstens so viele Einwohner, dass 30 bleiben.
- **Stahlkosten:** Ölpumpe, Raffinerie, Chemiewerk und Frachtdepot kosten wieder mehr Stahl (`cityCosts`). Die Kosten waren in der ersten Vorschau gesenkt, weil die Lager leer liefen. Gemessen: erster LKW in Minute 85,9 mit den alten und 92,7 mit den neuen Kosten.

**Verworfen.** Nebenprodukte verkaufen oder verschwinden lassen, auch wenn Platz ist: Dann lohnt sich Aufbereiten nicht mehr. Die vollen Kosten des Industrieprofils: Sie verlangen Rahmen und Motoren, die es vor dem LKW nicht gibt.

**Status:** angenommen am 28.12.2026, umgesetzt am 27.12.2026.

## D-103 Gebäudegrenze 8.192 in Stadtwelten · angenommen

**Anlass.** Eine Stadt mit großer Fabrik stößt an 4.096 Gebäude. Der Auftraggeber will die Grenze heben, so weit eine Messung trägt.

**Regel.** Stadtwelten (D-101) tragen 8.192 Gebäude, Leitungen und Netze und Spielstände bis 32 MiB. Alle anderen Welten behalten 4.096 und 5 MiB. Die Platzprüfung rechnet in Stadtwelten mit der wirklichen Größe der Gebäude (etwa 160 Byte je Gebäude) statt mit vollen Lagern. Selbst 8.192 Gebäude mit den größten möglichen Einträgen passen in die Dateigrenze, gebaute Welten laden also immer.

**Für alle Welten schneller, ohne Regeländerung.** Dieselbe Weltbeschreibung liefert dasselbe Objekt, deshalb entsteht die Karte beim Prüfen jedes Autosaves nicht neu (Standardkarte 1.000 → 30 ms). Der Status der Generatoren baut nicht mehr je Bild die ganze Netzliste. Stehende Gebäude rechnen ihre Lage einmal.

**Verworfen.** 16.384 Gebäude: Der Simulationsschritt schafft es, das Bild nicht. Messwerte in [BERICHT2](zivilisation/BERICHT2.md).

**Status:** angenommen am 28.12.2026, umgesetzt am 27.12.2026.

## D-104 Warnungen in Stadtwelten · angenommen

**Regel.** Ein Miner warnt, wenn sein Vorkommen mit allen Minern darauf keine Stunde mehr reicht. Eine Maschine, die nur ruht, weil ihr angeschlossener Vorrat voll ist, erscheint nicht mehr in den Warnungen, das gilt auch für Fluide. Klemmt weiter hinten etwas, warnt dort die Ursache. Führt der Ausgang nirgends hin, warnt die Maschine selbst. Die Statistik fasst Generatoren desselben Netzes nach Zustand zusammen. Andere Welten warnen wie bisher.

**Status:** angenommen am 28.12.2026, umgesetzt am 27.12.2026.

## D-105 Wärmepumpen lösen die Kohle ab · Auftrag angenommen, Zahlen vorgeschlagen

**Anlass.** Der Auftraggeber (28.12.2026): Anfangs heizen die Siedler mit Kohle, später sollen sie wie in der Wirklichkeit zu Wärmepumpen wechseln, mit eigener Produktion.

**Geltung.** Nur Welten nach den Stadtregeln (D-101). Bestehende Stadtwelten bekommen die Regel dazu, andere Welten kennen Waren und Rezepte nicht.

**Regel.**
- **Kette:** Kältemittel (Chemiewerk: 1 Eisenplatte und 10 L Leichtöl → 2), Wärmetauscher (Montage: 2 Kupferspulen und 1 Eisenplatte), Wärmepumpe (Montage: Elektromotor, 2 Wärmetauscher, Kältemittel, Controller). Alle drei kommen mit „Programmierbare Steuerung“, also ab 140 Fachkräften.
- **Einbau:** Der Hub baut jede Minute eine Wärmepumpe aus seinem Vorrat ein, auch aus Lagern bis 16 m. Er tut das nur nach einer Minute mit vollem Strom und wenn das Netz die Leistung für die nächste Pumpe frei hat (100 kW), damit der Einbau den Hub nicht selbst abschaltet.
- **Wirkung:** Eine Wärmepumpe heizt 10 Einwohner dauerhaft. Für sie entfällt die Kohle, dafür brauchen sie 10 kW mehr Strom je Kopf. Schrumpft die Stadt, bleiben die Pumpen und gelten für neue Einwohner.
- **Zahlen:** 100 Einwohner verheizen 30 Kohle je Minute, das sind 4 MW. Bei 75 % Wirkungsgrad des Ofens und einer Arbeitszahl von 3 braucht die Wärmepumpe 1 MW. Selbst mit Kohlestrom sind das nur 7,5 Kohle je Minute, ein Viertel.
- **Freiwillig:** Wer nicht umrüstet, liefert weiter Kohle. Die Pumpen sind kein neues Bedürfnis und halten das Wachstum nicht auf.

**Verworfen.** Wärmepumpe als laufender Verbrauch (sie hält in der Wirklichkeit rund 20 Jahre) und Pflicht ab einer Größe (dann stünde eine Stadt, deren Netz noch zu klein ist).

**Status:** umgesetzt am 28.12.2026, Zahlen zur Abnahme im Spieltest.

## D-106 Kühlstationen bekommen Wasser zuerst · angenommen

**Anlass.** Teilte sich eine Kühlstation ein knappes Wassernetz mit Höfen, trank sie als zuletzt gebautes Gebäude auch zuletzt. Ein Reaktor schaltet ohne Kühlwasser nach einer Sekunde ab.

**Regel.** In jedem Wassernetz bekommen Kühlstationen zuerst Wasser, höchstens bis ihr Puffer voll ist. Alle anderen Abnehmer folgen wie bisher in der Reihenfolge ihres Baus. Das gilt in allen Profilen.

**Status:** angenommen und umgesetzt am 28.12.2026.

## D-107 Mangel sichtbar und anteilig · angenommen

**Anlass.** Ein Kritikerdurchgang vor dem Spieltest (28.12.2026, 6 von 10): Der Stadt fehlten drei Waren, die Warnungen nannten nur „Wartet auf Input“. Bei 84 % Kohle fielen alle 233 Fachkräfte aus. Die Einführung zeigte auf Sträucher in 2.744 m Entfernung, und das Durchgangslager ließ sich nie freischalten.

**Regel.**
- **Warnung (Stadtregeln, D-101):** Fehlte der Siedlung in der letzten Minute etwas, steht das als erste Warnung im Spielbild, auf der Karte und in der Statistik, mit allen fehlenden Waren. „Zeigen“ führt zum Hub.
- **Fachkräfte (Stadtregeln):** Sie fallen im Maß des Mangels aus. 84 % Kohle ergeben 84 % der Fachkräfte. Bei einer späteren Ware zählt nur, wer über ihrer Schwelle wohnt, bei Kohle nur, wer keine Wärmepumpe hat. Der größte Mangel entscheidet. Abwanderung und Wachstum bleiben, wie sie waren.
- **Durchgangslager (Zivilisationsprofil):** Logistik I schaltet es frei, weil es in diesem Profil keine Folgeaufträge gibt.
- **Einführung (alle neuen Welten):** Sie zeigt den freien Niederwald, der dem Start am nächsten liegt.

**Verworfen.** Vorwarnung bei kleinem Vorrat: Ein Hub am laufenden Band hat immer wenig Vorrat und würde ständig warnen.

**Offen, nach dem Spieltest:** Nutzen des ersten LKW, die lange Strecke zwischen Kleidung und Konsumgütern, ein Zusatznutzen der Wärmepumpe, Kartenzoom, Wohnmodule jenseits der Regionsgrenze.

**Status:** angenommen und umgesetzt am 28.12.2026.

## D-108 Versorgungsstation, Feldwerkstatt und Handwerkzeuge · vorgeschlagen

**Anlass.** Der Auftraggeber hat am 31.12.2026 beauftragt, die Versorgungsstation an die neue Designsprache anzupassen und der Spielfigur modernere Werkzeuge mit gleichem Zweck zu geben. (D-100 bis D-107 liegen auf anderen Branches.)

**Regel.** Station und die drei Ausbaustufen der Feldwerkstatt haben eigene Modelle aus dem Designlabor; fehlt eine Datei, bleibt das bisherige Modell. Aus „Hammer und Meißel“ wird der Presslufthammer mit eingebautem Meißel. Der Handbohrer hat ein festes Bohrfutter mit Wendel, die Kabelrolle ist eine geschlossene Kassette, das Kabelende eine Kupplung. Fördermenge, Schlagzahl, Kosten, Bedienung und Spielstand sind unverändert.

**Status:** umgesetzt.

## D-109 Wohnhäuser der Siedler und Töne der Werkzeuge · vorgeschlagen

**Anlass.** Auftrag vom 31.12.2026: Die Häuser der Siedler sollen ebenfalls den neuen Stil bekommen, die neuen Werkzeuge passende Töne.

**Häuser.** Um einen Versorgungshub stehen drei Haustypen aus dem Designlabor: Kuppel, Halbtonne und zweistöckiger Turm. Welcher Typ auf einem Feld steht, folgt aus dem Feld, deshalb wechselt ein Haus seine Form nicht. Anzahl, Plätze und Kollision (D-74, D-80 B) sind unverändert. Fehlt eine Datei, bleibt das bisherige Haus.

**Töne.** `src/audio/tools.ts` erzeugt sie beim Hören, ohne Tondateien. Der Presslufthammer schlägt zu den vier sichtbaren Hüben und lässt danach Luft ab. Der Bohrer läuft an, greift ins Gestein und läuft aus. Die Kabelkassette ratscht beim Beginn einer Leitung, die Kupplung rastet beim Verbinden ein und löst sich beim Trennen. Kein Schlag klingt genau wie der vorige. Sie hängen am Regler für Bedientöne. Die Planeten im Designlabor nutzen dieselbe Datei (`scripts/tool-sound.mjs`).

**Status:** umgesetzt.

## D-110 Planeten als Pakete neben dem Spiel · abgelehnt

**Ausgangslage.** Beide Planeten sind im Designlabor entstanden: eigene Seiten mit eigener Steuerung, eigener Babylon-Version und rund 290 MB Daten je Planet. Die Laborzweige haben keinen gemeinsamen Ursprung mit `main`.

**Entscheidung.** Das Hauptmenü bietet „Planeten erkunden“ an. Jeder Planet öffnet sich als eigene Seite, „Zurück zum Spiel“ führt ins Hauptmenü. Der Besuch liest und schreibt keinen Spielstand.

`npm run planets` holt die fertigen Planeten aus den Laborzweigen nach `public/planeten/`. Der Ordner steht nicht in Git, damit `main` klein bleibt. Fehlt ein Planet beim Bauen, fehlt auch sein Menüeintrag.

**Verworfen.** Die Daten in `main` ablegen: Jede Änderung an einem Planeten würde das Repository dauerhaft um bis zu 290 MB vergrößern. Auf den Planeten Fabriken bauen: Raster, Bänder, Schienen und Spielstände setzen eine ebene Karte voraus, das wäre ein eigenes Projekt.

**Status:** abgelehnt vom Auftraggeber am 02.01.2027, weil die Partie jetzt auf dem Planeten beginnt (D-114). Ersetzt durch D-117.

## D-111 Texte und Reihenfolge vor dem Spieltest 0.12 · angenommen

**Anlass.** Die Prüfung von 0.12.0 am 01.01.2027 fand keine Sackgasse, aber Texte und Hinweise, die in die falsche Richtung schicken. Der Auftraggeber hat die Korrektur beauftragt.

**Alle Profile.**
- **Bauhinweis:** Die Forschungsstation nennt unter „Zum Bauen brauchst du auch“ jede Forschung, ohne die ein freigeschaltetes Gebäude nicht bezahlbar ist, etwa Bauwesen beim Koksofen. Die Voraussetzungen selbst bleiben, weil ältere Stände sonst nicht mehr laden (D-99).
- **Statistik (P):** kein seitlicher Rollbalken mehr.

**Industrie und Klassik.**
- **Nächste Forschung:** Energieauftrag, Siedlungsauftrag und Planetarer Auftrag nennen die Forschung, die jetzt möglich ist, mit dem Ziel dahinter: „Depots erforschen (für Siedlungsversorgung)“. Der Versorgungshub steht erst in der Missionszeile, wenn er gebaut werden darf.
- **„Freies Spiel“** steht erst nach dem Planetaren Auftrag, wie in D-100 festgelegt.

**Zivilisation.**
- **Forschungsliste:** sortiert nach benötigten Fachkräften. Siedlungsversorgung und Wohnraum stehen damit auf Platz 4 und 7 statt 31 und 33. Voraussetzungen, Kosten und Schwellen bleiben gleich.
- **Texte:** Siedlungsversorgung, Industrielle Meisterschaft und Zivile Industrie beschreiben, was sie in diesem Profil tun.
- **Polymer-Lieferdepot:** Baukatalog und Forschung bieten es nicht mehr an, weil es hier keinen Polymerauftrag gibt. Stände mit einem Depot laden weiter.

**Status:** angenommen am 02.01.2027, umgesetzt im Zweig `zivilisation2`.

## D-112 Hände greifen die Werkzeuge · angenommen

**Anlass.** Der Auftraggeber fand die Hände am Mini-Presslufthammer merkwürdig. Die Prüfung aller Werkzeuge zeigte dieselbe Ursache: Die Hand war ein offener Handschuh, der neben dem Griff stand, und die Finger liefen durch das Werkzeug.

- **Faust statt Handschuh:** Finger und Daumen haben Gelenke und schließen sich um den Griff. Die offene Hand bleibt für das Aufheben.
- **Daumen (Nachtrag 01.01.2027):** Er war so lang wie die Hand. Der Ballen gehört jetzt zur Handfläche, frei stehen nur zwei kurze Glieder, die neben dem ersten Zeigefingergelenk enden.
- **Seitengriff:** Presslufthammer und Bohrer haben links einen zweiten Griff. Die linke Hand bleibt daran, auch im Schlag und beim Gehen.
- **Kabelrolle:** Die Trommel hängt an einem Bügelgriff, der Stecker ist eine Kupplung mit Pistolengriff.
- **Arme:** schlanker, mit Ellbogen außerhalb des Bilds.

**Status:** angenommen am 02.01.2027, umgesetzt im Zweig `gebaeude-runde2-spiel`.

## D-113 Verteilte Vorkommen in Felsspalten · angenommen

**Anlass.** Dem Auftraggeber war unrealistisch, dass alle Rohstoffe auf einem Platz liegen und das Erz als Platte auf der Wiese steht. Ursache war die Platzsuche: Sie nahm für Eisen, Kalkstein, Kupfer und Kohle nacheinander den nächsten freien Platz in derselben Ecke, oft nur 8 m auseinander.

**Verteilung.**
- **Start:** Eisen liegt 30 bis 65 m vom Start, Kalkstein, Kupfer und Kohle 40 bis 90 m, jedes in einer anderen Richtung und mindestens 36 m vom nächsten. Gewählt wird das felsigste Gelände. Der gerade Weg kreuzt kein Wasser, und neben dem Eisen ist Platz für die erste Fertigungslinie ohne Beton.
- **Ferne:** Lager verschiedener Waren halten Abstand. Vorher standen sechs bis acht Waren in einer Reihe nebeneinander.
- **Bekannt ab Beginn:** die vier Startlager. Sonst hätte die Einführung kein Ziel.

**Aussehen.** Um jedes Lager tritt Fels zutage. In den Spalten zwischen den Platten steht das Erz, alle Spalten eines Lagers laufen in dieselbe Richtung. Dahinter steht ein niedriger, fester Felsen; zum Start hin bleibt das Lager offen. Unter einer Anlage wird der Fels flach. Eisen ist jetzt rostrot, weil Grau zwischen den Steinen nicht zu sehen war.

**Mengen.** Ein Lager hat meist zwei bis vier Felder statt einem; wo der Platz fehlt, bleibt es bei einem. Je Feld, in Stück Gestein:

| Ware | vorher | jetzt |
|---|---|---|
| Kalkstein | 2.800 | 3.200 |
| Kohle | 2.800 | 3.000 |
| Salz | 2.400 | 2.800 |
| Eisen, Quarz | 2.400 | 2.600 |
| Bauxit | 2.400 | 2.400 |
| Kupfer | 1.800 | 1.800 |
| Schwefel | 2.400 | 1.800 |
| Lithium | 2.400 | 1.500 |
| Seltene Erden | 2.400 | 1.300 |
| Uran | 2.400 | 1.200 |

Zivilisationswelten haben das Fünfzigfache. Die Ziele aus D-101 gelten weiter. Auf der Karte „Klein“ reichen Eisen und Kohle jetzt, der Hinweis im Menü entfällt.

**Folgen für die Partie.** Im nachgespielten Anfang (Tutorial, Startwert 7) läuft Eisen nach 19,1 statt 17,9 Minuten automatisch, Kupfer nach 23,5 statt 21,6. Von 175 zufälligen Startwerten sind alle spielbar, vorher waren es 134.

**Bildrate.** Die Erzfelder werden je Kartenabschnitt gezeichnet, Schatten nur in der Nähe der Kamera. Auf einer voll erkundeten Standardkarte dauert ein Bild 1,5 ms (95 % unter 2,2 ms, RTX 5060), auch in der dichtesten Gegend.

**Alte Spielstände** behalten ihre Vorkommen an denselben Orten mit denselben Mengen. Nur das Aussehen ändert sich. Neue Welten tragen die Generatorversion 5, Zivilisationswelten 6.

**Nicht geändert:** die „Feste Karte“ mit ihren unbegrenzten Flözen.

**Verworfen.** Startlager außerhalb des Startbereichs: Dort darf am Anfang nicht gebaut werden. Erz, das erst beim Näherkommen erkannt wird: Das nähme der Einführung das Ziel.

**Status:** angenommen am 02.01.2027, umgesetzt im Zweig `vorkommen`.

## D-114 Die Fabrik steht auf dem runden Planeten · angenommen

**Anlass.** Der Auftraggeber hat am 01.01.2027 nach dem Spieltest von 0.12.2 entschieden: Gespielt wird auf der echten Kugel, und Startplanet ist der erdähnliche Planet 2. Grundlage ist sein Auftrag vom 25.12.2026 (`designpilot/leben/KUGEL.md` im Zweig `zweiter-planet`).

**Verglichen** wurden drei Bauraster mit denselben Gebäuden an der günstigsten und der ungünstigsten Stelle, Radius 1.630 m ([von oben](kugel/k0-oben.jpg), [aus Augenhöhe](kugel/k0-auge.jpg)):

| Raster | Ungünstigste Stelle | Folge |
|---|---|---|
| Würfelseiten mit gleichen Winkeln | Achsen stehen im Winkel von 118 statt 90 Grad | Gebäude und Bänder sind sichtbar schief |
| Örtliche Raster, 512 × 512 m | 89,7 Grad, 3,99 m | sauber, aber der Spieler müsste Raster anlegen, und zwischen ihnen passt nichts zusammen |
| **Sechs winkeltreue Karten** | 90 Grad, Zelle 3,2 statt 4 m | sauber, der ganze Planet ist ein festes Raster |

**Entscheidung.** Sechs stereografische Karten, eine um jede Achse. Zellen bleiben überall quadratisch, nur ihre Größe ändert sich: 1 in der Kartenmitte, 0,854 in der Mitte einer Naht, 0,789 in der Ecke. Gebäude, Spieler und Schrittweite ändern sich im selben Maß, deshalb ist davon beim Spielen nichts zu sehen.

- **Simulation:** rechnet je Karte weiter mit ganzzahligen `x` und `z`. Bänder, Rohre, Strom und die vorhandenen Tests bleiben gültig.
- **Darstellung:** Die Szene bleibt flach, erst der Shader setzt jeden Punkt auf die Kugel, vom Auge aus gerechnet. In Reichweite der Hände ist die Abweichung kleiner als 4 cm.
- **Naht:** Zwischen zwei Karten passen die Zellen nicht aufeinander. Dort stehen keine Gebäude; man geht ohne Sprung hinüber. Die nächste Naht liegt rund 1.280 m von der Kartenmitte entfernt. Bänder, Rohre, Straßen und Gleise führen hinüber (D-115).

**Verworfen:** Würfelseiten, weil die Schieflage auf jedem Planeten bleibt. Örtliche Raster, weil sie dem Spieler Arbeit machen und Lücken lassen.

**Bild (Ergänzung vom 02.01.2027).** Gelände, Pflanzen, Himmel und Licht kommen aus dem Designlabor und stehen in wahren Koordinaten in derselben Szene wie die gebogene Fabrik. Beide teilen sich Sonne, Dunst und einen Schatten. Die Shader dafür laufen nur unter WebGL 2; die Einstellung „auto“ wählt deshalb WebGL 2 vor WebGPU. Beim ersten Start übersetzt der Grafiktreiber sie bis zu einer Minute lang, solange steht das Spiel mit einem Ladetext still.

**Entfernungen** zwischen zwei Orten rechnet `wayTo` in `src/core/planet-ground.ts`: auf einem Kartenblatt wie bisher in Kartenmetern, darüber hinaus auf dem kurzen Weg über die Naht.

**Vom Auftraggeber angenommen am 02.01.2027:** „Neues Spiel“ beginnt auf dem Planeten, im Industrieprofil mit Startwert 1. Die Standardkarte aus D-99 bleibt unter „Neue Welt“ wählbar und springt ein, wenn die Bilddaten fehlen oder WebGPU fest eingestellt ist. „Auto“ startet alle Welten zuerst mit WebGL 2.

**Tiere (Ergänzung vom 02.01.2027).** Zehn Arten aus dem Designlabor leben an ihren 5.070 festen Plätzen. Ihre Wege sind reine Darstellung: Sie stehen nicht im Spielstand und halten niemanden auf. Wird auf ihrem Weg gebaut, nehmen sie einen anderen; ist kein Platz mehr, zieht die Herde ab, bis wieder abgerissen wird.

**Status:** angenommen am 02.01.2027. Rechnung in `src/core/sphere.ts`, Fortschritt in [kugel/FORTSCHRITT.md](kugel/FORTSCHRITT.md).

## D-115 Bänder, Rohre, Straßen und Gleise führen über die Kartennähte · angenommen

**Anlass.** Nach D-114 endete jede Linie zwei Zellen vor einer Naht. Der Auftraggeber hat am 02.01.2027 die Reihenfolge Tiere, danach die übrigen Punkte freigegeben.

**Befund.** Zwei benachbarte Karten sind Spiegelbilder voneinander an ihrer Naht. Deshalb trifft jede Reihe, die auf eine Naht zuläuft, drüben genau ein Gegenstück, und der Rückweg führt wieder in dieselbe Zelle.

**Entscheidung.** Kein eigenes Bauteil. `nextCell` in `src/core/planet-ground.ts` nennt zu jeder Zelle und Richtung die nächste, auch jenseits der Naht. Förderung, Rohrnetze, Straßen- und Gleiswege, Inspektor und Siedlungslieferung fragen alle dort.

- **Bauen:** Band, Band Mk2, Rohr, Straße und Gleis dürfen bis an die Naht. Alles andere hält weiter zwei Zellen Abstand und nennt den Grund. Eine Linie zieht man in einem Zug auf die andere Seite.
- **Bild:** Den Streifen von höchstens zwei Zellen dazwischen schließt jede Seite mit einem Stück desselben Modells. Waren und Fahrzeuge bewegen sich gleichmäßig hinüber. In der Mitte einer Naht läuft die Linie gerade weiter, zur Ecke hin knickt sie.
- **Strom:** Leitungen zwischen zwei Masten gelten über die Naht mit derselben Länge wie sonst.
- **Grenzen:** In den acht Ecken, wo drei Karten zusammenstoßen, enden einzelne Reihen ohne Gegenstück. Der Erkundungswagen bleibt auf seinem Kartenblatt. Baugruppen passen nicht über eine Naht.

**Verworfen:** ein Übergangsbauteil, weil die Nachbarschaft ohne es eindeutig ist; gerundete Nahtstreifen zum Bebauen, weil dort keine Zellen zweier Karten aufeinander passen.

**Status:** angenommen am 02.01.2027. Tests mit zwei Planetengrößen in `tests/unit/planet-seam.test.ts`.

## D-116 Zivilisationsprofil auf dem Planeten · angenommen

**Anlass.** Nach D-114 gab es auf dem Planeten nur Industrie und Klassik. Der Auftraggeber hat die übrigen Punkte am 02.01.2027 in der besten Reihenfolge freigegeben.

**Regel.** „Neue Welt → Planet“ nimmt auch das Regelprofil „Zivilisation“. Es gelten die Stadtregeln (D-101 bis D-107) ohne Abweichung. Die Lagerstätten liegen an denselben Orten wie in den anderen Profilen und sind so groß wie auf den flachen Karten.

- **Kennzeichen im Spielstand:** Der Weltkopf nennt das Layout `planet_city` statt `planet`. Die Generatorversion eines Planeten nennt sein Gelände und kann die Lagergröße nicht mittragen. Ein Industriestand mit diesem Layout wird abgelehnt.
- **Energie der Stufe 1** rechnet auf dem Planeten mit seinem wirklichen Radius (1.630 m, also 11,4 GW) statt mit der Kartenbreite.
- **Wege gemessen (Startwerte 1 bis 4):** Eisen, Kupfer, Kalkstein und Kohle liegen höchstens 88 m vom Start, Wasser 132 m (Standardkarte 543 m), Öl 319 bis 374 m (Standardkarte 375 m). Am weitesten ist Uran mit 722 bis 1.140 m (Standardkarte 621 m).

**Nicht geprüft:** ein durchgespielter Aufbau bis zur Stadt auf dem Planeten. Der vorhandene Durchlauf ist an die Standardkarte gebunden.

**Status:** angenommen am 02.01.2027. Tests mit zwei Planetengrößen in `tests/unit/planet-city.test.ts`.

## D-117 Nur der magnetische Planet bleibt als Besuch · angenommen

**Anlass.** Mit D-110 ließen sich beide Planeten aus dem Hauptmenü besuchen. Auf Planet 2 steht jetzt die Fabrik (D-114), ein Besuch dort ist überflüssig.

**Entscheidung.** „Planeten erkunden“ bietet nur noch Planet 1 an, den magnetischen Kompassplaneten, bis er selbst bespielbar ist. Das fertige Paket von Planet 2 liegt als Quelle für `scripts/planet-picture.mjs` unter `.local/planeten/2` und kommt nicht mehr in die App. Sie wird dadurch rund 280 MB kleiner.

**Status:** angenommen vom Auftraggeber am 02.01.2027.
