# Roadmap V0.9.6 bis V0.9.9 · Abgleich mit dem Design- und Feature-Review

Stand: 15.12.2026, `main` bei `5902e9b` (0.9.5 Industrial Foundations). Grundlage ist der externe Review „IRON_FRONTIER_V095_DESIGN_FEATURE_REVIEW“ (Basis derselbe Commit). Er wurde mit dem Quelltext auf diesem Rechner abgeglichen.

Release-Nummern, Reihenfolge und Zielwerte sind **Vorschläge**. Sie gelten erst nach Freigabe durch den Auftraggeber. Nach dieser Reihe folgen V0.9.13 Restarbeiten, V0.9.14 Stabilität ([Anweisung](ANWEISUNG_V0.9.14.md)) und V0.10 Living World ([Anweisung](ANWEISUNG_V0.10.md)). Die frühere Raumfahrtplanung für V0.10 ist ein Entwurf für 1.x (D-81).

## 1. Korrekturen zum Review

- **Entscheidungsnummer und Schema sind belegt.** V0.9.5 nutzt D-70 und Spielstand 24. Der unveröffentlichte V0.10-Entwurf (Paket A) muss vor dem Start neu nummeriert werden. Er wechselt auf die nächste freie D-Nummer und das nächste freie Schema.
- **Modellstil.** Seit D-69 ist der Stil „Concept Atlas“ voreingestellt. „Klassisch“ ist in den Einstellungen wählbar und wird beim Neustart wirksam.
  - Der Modellstil ist etwas anderes als die zwei Regelmodi von V0.9.5 (Foundations und Klassik).
  - Screenshots, Benchmarks und Abnahmen müssen deshalb beides angeben: den Regelmodus und den Modellstil.
- **Benchmarks.** Die Ergebnisdateien enthalten den Modellstil nicht.
  - Die Messung vom 15.12. im Logistikszenario ergab 79 FPS mit Concept Atlas und 81 FPS mit Klassisch, auf derselben Maschine und am selben Tag.
  - Die eingecheckte Messung vom 12.12. zeigt 116 FPS. Der Rückgang um rund 30 % liegt also nicht am Design, die Ursache ist offen.
  - Das Planetenszenario lief am 15.12. ungedrosselt mit etwa 230 FPS. Die eingecheckte Messung war bei 60 FPS gedeckelt.
- **Bildprüfung.** `npm run review` ist für die Agenten in diesem Projekt bisher gesperrt. Die Bildprüfung läuft deshalb über eigene E2E-Screenshot-Spezifikationen, bis der Auftraggeber `review` freigibt.
- **Texturen und Assets.** Das Projekt hat bisher keine Bild- oder Modelldateien. Alles ist prozedural (`src/rendering/concept.ts`, `landscape.ts`, `nature.ts`).
  - Vorschlag: Für PBR prozedurale Texturen verwenden, die im Code erzeugt werden.
  - GLB-Import kommt nur, wenn lizenzierte Modelle bereitstehen.

## 2. Ist/Soll-Matrix

Legende: **da** = vorhanden · **teils** = Grundlage vorhanden · **fehlt** = nicht vorhanden.

### Bauen und Oberfläche (V0.9.6)

| Vorschlag | Ist | Stand |
|---|---|---|
| Baukatalog mit Kategorien, Suche, Favoriten, Icons | Flache Liste in Katalogreihenfolge mit Kosten, Fehlmengen und Sperrgrund. Keine Kategorien, keine Suche, keine Icons ([game.ts](../src/app/game.ts) `buildMenu`). | teils |
| 10 konfigurierbare Schnellwahl-Slots | Die Tasten 1–0 sind fest an die ersten zehn Katalogeinträge gebunden. | teils |
| Bauvorschau, gültig/ungültig | Die Bauvorschau als Geistmodell ist vorhanden ([factory.ts](../src/rendering/factory.ts), „Bauvorschau“). Fehlertexte kommen aus der Fehlertabelle ([world.ts](../src/simulation/world.ts)). Eine Formkennzeichnung für ungültig fehlt. | teils |
| Anschlussvorschau, Ausrichtungspfeile | Bis zu acht Anschlussvorschauen ([connections.ts](../src/rendering/connections.ts)). Portmarker sind an den Modellen. | teils |
| Linie ziehen, mehrere Segmente atomar | Es gibt kein Bauen durch Ziehen. Das Ziehen mit der Maus bewegt nur die Kamera. | fehlt |
| Pfad zwischen zwei Ports | – | fehlt |
| Einstellungen kopieren, Sammelabriss, Rückgängig | Nur Einzelabriss mit F. | fehlt |
| Baugruppen als 2D-Blaupausen | – | fehlt |
| Inspektor mit Ist-/Soll-Rate je Maschine, Statusgrund, Navigation | Der Inspektor bietet Rezeptwahl, Ein- und Ausgang und Fluidzeilen. Ist und Soll gibt es nur je Rezept in der Statistik und im Planer ([planner.ts](../src/simulation/planner.ts)). | teils |
| Inventar nach Kategorien | Nicht geprüft, wird mit Paket B erhoben. | ? |

### Grafik (V0.9.7)

| Vorschlag | Ist | Stand |
|---|---|---|
| PBR-Materialkit | Überall StandardMaterial ([landscape.ts](../src/rendering/landscape.ts) `material`, Kit in [concept.ts](../src/rendering/concept.ts)). | fehlt |
| Referenzmaschinen mit Statusanimation | Konzeptmodelle für die Gebäude der Blätter 01–04 (D-69, K1–K4). Lampen und Arme zeigen den Status ([animated.ts](../src/rendering/animated.ts)). Der Status ist nur farbcodiert. | teils |
| Landschaft: Biome, Vegetation, Felsen | K5: Vertexfarben, drei Baumfamilien, Bodenbewuchs ([nature.ts](../src/rendering/nature.ts)). Der Übergang vom Tal zum Hang wirkt matschig, Felsen sind einfache Polyeder. Kein LOD, keine Texturmischung. | teils |
| Wasser als Teiche mit Ufer | Flache Boxen auf den Fluidfeldern. | fehlt |
| Licht: IBL, weiche Schatten, Bloom | Halbkugellicht und Sonne, Schatten 1024 mit PCF, Exp2-Nebel. Kein IBL, kein Glow. | teils |
| Audio: Maschinenloops, Distanz | Nur synthetische Töne für Bedienung, Bauen und Musik ([sound.ts](../src/audio/sound.ts)). | fehlt |

### Architektur, Logistik und Leistung (V0.9.8, V0.9.9)

| Vorschlag | Ist | Stand |
|---|---|---|
| Ebenen und Geschosse | Die Belegung kennt nur X und Z. Die Spielfigur steht immer auf `ground()` ([controller.ts](../src/player/controller.ts)). | fehlt |
| Signale, mehrere Ladeplätze | In [BACKLOG](BACKLOG.md) Abschnitt 7 offen. | fehlt |
| Karte mit Layern und Wegpunkten | Die SVG-Logistikkarte zeigt Regionen, Gebäude, Strecken, Fahrzeuge und Spieler ([ui/logistics.ts](../src/ui/logistics.ts)). Es gibt eine Regionsübersicht, aber keine Layer und keine Wegpunkte. | teils |
| Siedlungsbelebung | Die Simulation ist vorhanden ([settlement.ts](../src/simulation/settlement.ts)). Die Darstellung ist einfach. | teils |
| Leistungsmessung | [measure.spec.ts](../tests/benchmark/measure.spec.ts) mit sieben Szenarien. Der Modellstil wird nicht erfasst, und die Tickzeit fehlt in der Darstellung je Stil. | teils |

## 3. Reihenfolge

Jedes Paket endet als lauffähiger, gepushter Stand mit Tests. Spielstände bleiben in ihrer Bedeutung unverändert.

### V0.9.6 Construction & Interface

**0.9.6-A Ausgangsbasis**
- E2E-Screenshot-Satz mit festen Kameras: Spawn, Handarbeit, Eisenlinie, Stromnetz, Chemie, Zug, Siedlung, Karte und voller Baukatalog.
  - Jeweils in beiden Regelmodi und beiden Modellstilen, bei 1080p und 720p.
- Der Modellstil kommt in die Benchmark-Ergebnisse.
- Der Benchmark erzwingt den Stil.
- Die Ursache des Logistik-Rückgangs vom 12.12. wird per Bisektion gesucht.
- Bewuchs hält Abstand zum Rand bebaubarer Zellen.
- *Abnahme:*
  - Der Screenshot-Satz ist reproduzierbar, mit derselben Kamera bei jedem Lauf.
  - Die Ursache des Rückgangs ist benannt oder als Messumgebung belegt.

**0.9.6-B Baukatalog und Schnellwahl**
- Kategorie und Suchbegriffe als Daten im Katalog.
- Suche nach deutschem Namen.
- Favoriten und zehn belegbare Slots, gespeichert in den Einstellungen statt im Spielstand.
- Ein einfaches Icon je Eintrag.
- *Abnahme:*
  - Alle Katalogeinträge bleiben erreichbar, die Tasten 1–0 behalten ihre Standardbelegung.
  - Ohne Abschneiden bei 720p und 1080p.

**0.9.6-C Bauvorschau und Linienbau**
- Ungültig wird mit Form und Text gekennzeichnet.
- Ausrichtungspfeile.
- Bänder, Rohre und Gleise lassen sich gerade ziehen.
- Kosten, Platz und Freischaltung werden vor dem Bau für die ganze Linie atomar geprüft.
- *Abnahme:*
  - Eine fehlgeschlagene Linie kostet nichts.
  - Drehung und Kurvenports stimmen.

**0.9.6-D Kopieren, Sammelabriss, Rückgängig**
- Kopiert werden nur Rezept und Einstellungen, keine Waren.
- Sammelabriss mit Vorschau und den bisherigen Rückgaberegeln.
- Rückgängig nur, solange keine Waren, Energie oder Aufträge betroffen sind. Sonst wird mit klarem Hinweis abgebrochen.

**0.9.6-E Baugruppen**
- Lokales, versioniertes JSON mit relativen Koordinaten.
- Ein Feld für die Ebene ist reserviert.
- Größenbegrenzung und Importprüfung.
- Keine stille Außenverbindung.
- *Abnahme:* Speichern, Laden und Export funktionieren, und ein ungültiger Import wird abgelehnt.

**0.9.6-F Inspektor**
- Ist- und Soll-Rate je Maschine.
- Statusgrund.
- Sprung zur vorgeschalteten Maschine.
- Gruppierte Warnungen.
- Statistik und Planer werden weiterverwendet.
- *Abnahme Release:* Messung derselben Eisenlinie vorher und nachher, mit mindestens 30 % weniger Bauinteraktionen. Danach die vollständige Release-Prüfung.

### V0.9.7 Frontier Visual Overhaul

Der Release ist ein Vertical Slice zuerst, danach folgt die Migration in Gruppen.

**0.9.7-A Material- und Lichtkit**
- PBR-Materialien mit prozeduralen Texturen für Graphit, Orange, Stahl, Gummi, Keramik, Beton, Glas und Emission.
- Umgebungslicht (IBL), abgestimmte Schatten und sparsamer Glow.
- Das Profil Low bleibt ohne teure Effekte.
- StandardMaterial bleibt als Rückfall erhalten.

**0.9.7-B Referenzmaschinen**
- Miner, Schmelzer, Konstruktor, Biomassegenerator, Lager, Band, Werkbank und Strommast.
- Animationen sind an den Simulationsstatus gekoppelt.
- Die Statusleuchte bekommt zusätzlich ein Icon.

**0.9.7-C Landschaft**
- Der Hangübergang wird als Mischung nach Neigung und Höhe neu gebaut.
- Geschichtete Felsen, Vegetations-LOD und organisch eingebettete Vorkommen.
- `ore`, `fluidAt`, `buildable` und `ground` bleiben unverändert.
- Der Niederwald bleibt synchron.

**0.9.7-D Wasser**
- Die vorhandenen Fluidfelder werden als Teiche und Quellen mit Ufer dargestellt.
- Der Fluss bleibt offen, wie in D-69 festgehalten.

**0.9.7-E Audio**
- Maschinenloops mit Pooling.
- Abhängig von Distanz und Status.
- Lautstärkekategorien; die Stummschaltung wird respektiert.

**0.9.7-F Abnahme und Gruppenmigration**
- Vorher-nachher-Vergleich: derselbe Stand, dieselbe Kamera, bei 1080p High und 720p Medium.
- Danach die übrigen Gebäudegruppen in eigenen Paketen: Schwerindustrie, Chemie, Elektronik, Energie, Logistik, Siedlung.
- *Abnahme:*
  - Offline in beiden Renderern.
  - Gleicher Spielzustand bei einem Rendererwechsel.
  - Kein zusätzlicher Draw Call pro Grashalm.
  - Leistungsziele aus Abschnitt 4.

### V0.9.8 Factory Architecture

Dieser Release hat ein hohes Risiko. Er darf in 0.9.8a/b aufgeteilt werden.

- **Vor dem Code:** eine Entscheidung zum Höhenraster, zur Speichermigration und zur Kollision. Eine Namenskollision mit dem Regelmodus `foundations` muss vermieden werden.
- **Phasen:**
  - A: Datenmodell mit `level`. Alte Stände liegen auf Ebene 0.
  - B: Fundamente, Wände, Treppen und Laufstege mit Mehrflächen-Kollision.
  - C: Förderlift über ein Geschoss, danach eine Rohrsteigleitung.
  - D: zweigeschossige Halle mit echter Eisenproduktion.
- *Abnahme:* wie im Review, Abschnitt 3.

### V0.9.9 Logistics, Exploration & Polish

- **Logistik:** Blockabschnitte und Signale, mehrere Ladeplätze und Ladungsdarstellung aus dem Backlog.
- **Karte:** als räumliche Hauptansicht mit Layern für Strom, Warenfluss, Schienen, Vorkommen, Siedlung und Warnungen, dazu Wegpunkte.
- **Siedlungen:** sichtbare Wachstumsstufen.
- **Einstieg:** nach menschlicher Messung abstimmen.
- *Abnahme:* persönlicher Spieltest und je ein Fixture-Test für Chemie, Elektronik, Zug, Energie, Siedlung und den Planetaren Auftrag.

Danach folgen **V0.9.13** und **V0.9.14**, anschließend **V0.10 Living World** nach der [Anweisung](ANWEISUNG_V0.10.md), mit neuen Nummern für Entscheidung und Schema.

## 4. Gates für jedes Paket

- **Vor dem Start:** HEAD und Git-Status notieren.
- **Prüfungen:**
  - Typecheck, Lint, Vitest, Build und E2E.
  - Beim Durchspielen sowohl der klassische als auch der Foundations-Lauf.
  - Für einen Release zusätzlich die Desktop-App doppelt und der ZIP-Bytevergleich.
- **Bestand:** Goldtests und alte Fixtures bleiben unverändert. Neue Fixtures kommen nur als neue Dateien dazu.
- **Leistung:** Die Referenzdateien werden nicht überschrieben. Neue Messungen nennen den Modellstil, den Regelmodus, die Szene und das Backend.
  - Ziele: Referenzszene 1080p mit 60 FPS, 1000 Gebäude mit mindestens 30 FPS, p95-Tick unter 10 ms, keine verworfenen Ticks.
- **Bild:** E2E-Screenshots bei 720p und 1080p, in der Ego- und der Draufsicht, in beiden Stilen. Die visuelle Abnahme nimmt ein Mensch vor.
- **Rückfall:** Jedes Paket ist ein eigener, lauffähiger Commit. Der klassische Modus ändert seine Bedeutung nicht.

## 5. Offene Freigaben

1. Release-Nummern und Reihenfolge (V0.9.6 Bedienung vor V0.9.7 Grafik, wie im Review).
2. Freigabe von `npm run review` für die Bildprüfung oder dauerhaft E2E-Screenshots.
3. PBR mit prozeduralen Texturen statt externer Assets.
4. Zeitpunkt der persönlichen Spieltests (V0.4 bis V0.9.5 offen).
