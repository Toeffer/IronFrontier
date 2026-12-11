# Entscheidungen

Dieses Dokument präzisiert und korrigiert den Masterplan in `IRON_FRONTIER_MASTER_HANDOVER/` anhand des tatsächlichen Stands 0.2.0 (Commit `cf860f3`, auditiert am 10.12.2026). Widerspricht ein Plandokument diesem Dokument, gilt dieses Dokument.

Jede Entscheidung trägt einen Status:
- **festgelegt:** durch Code oder Spielstandkompatibilität erzwungen.
- **angenommen:** Vorschlag, vom Auftraggeber am 10.12.2026 bestätigt.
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
