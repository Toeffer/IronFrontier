# IRON FRONTIER – Entwicklerübergabe für Codex & Claude Code

**Status:** Implementierungsauftrag / MVP, Version 1.0  
**Ziel:** Eigenständiges 3D-First-Person-Fabrikspiel für Windows-Desktop-Browser, inspiriert von Satisfactory.  
**Zielhardware:** NVIDIA GeForce RTX 5060; CPU, RAM und Browserrichtlinien unbekannt.  
**Dokument:** Diese Datei enthält den vollständigen Auftrag einschließlich MVP-Spezifikation und ist ohne den vorherigen Chat verständlich.

## A. Schnellstart für den Auftraggeber

1. Erstelle einen Projektordner `iron-frontier` in einer zugelassenen Entwicklungsumgebung.
2. Lege diese Datei als `IRON_FRONTIER_HANDOVER.md` in den Projektordner. Der bisherige Prototyp `iron_frontier.html` ist optional.
3. Öffne den Ordner in Codex oder Claude Code und übergib den folgenden Startprompt.
4. Lass den Agenten einen startbaren Build und die ausgeführten Tests nach jedem Meilenstein dokumentieren. Beurteile die Zwischenstände im Browser, nicht nur anhand der Agentenberichte.

### Startprompt (kopieren und an den Coding-Agenten senden)

```text
Du übernimmst die technische Leitung und Implementierung von Iron Frontier.
Lies IRON_FRONTIER_HANDOVER.md vollständig. Die darin enthaltene MVP-Spezifikation ist verbindlich.
Prüfe zuerst den Workspace, bestehende Dateien, Git-Status und Projektregeln.
Lege AGENTS.md, CLAUDE.md (kurzer Verweis auf AGENTS.md), docs/IMPLEMENTATION_STATUS.md und einen priorisierten Backlog an. Verweise in diesen Dateien auf IRON_FRONTIER_HANDOVER.md als einzige maßgebliche Spezifikation.
Beginne unmittelbar mit M0 und implementiere anschließend die Meilensteine in Reihenfolge, soweit die Umgebung und deine Ausführungszeit es zulassen.
Erstelle echten, lauffähigen Code; beschränke dich nicht auf Planung oder Pseudocode. Führe Typecheck, Lint, Tests und Produktionsbuild durch und behebe gefundene Fehler. Hinterlasse nach jedem Meilenstein einen testbaren Zustand.
Priorisiere P0, eine vollständig spielbare Produktionskette und robuste Spielstände vor optionalen Funktionen. Verwende den optionalen HTML-Prototyp nur als Referenz.
Dokumentiere Entscheidungen, echte Testergebnisse, nicht geprüfte Ziele, bekannte Fehler und nächste Aufgaben. Wenn du nicht fertig wirst, hinterlasse einen startbaren Zwischenstand.
Keine kostenpflichtigen Ressourcen, externen Deployments, globalen Installationen oder Änderungen an Unternehmensrichtlinien ohne Freigabe. Verwende nur eigene oder passend lizenzierte Assets.
Beginne jetzt mit der Umsetzung von M0.
```

## B. Ausgangslage und bereits vorhandene Dateien

| Datei / Komponente | Status / Verwendung |
|---|---|
| `IRON_FRONTIER_HANDOVER.md` | Vollständiger Implementierungsauftrag (diese Datei). |
| `iron_frontier.html` | Optionaler früher HTML-Prototyp mit einfachen 3D-Modellen und Produktionslogik. Nicht als Produktionsarchitektur übernehmen. |
| TypeScript-/Vite-Projekt | Nicht als vorhanden vorausgesetzt; Workspace prüfen und gegebenenfalls initialisieren. |
| Browser-, GPU- und Performance-Abnahme | Offen; der Prototyp wurde nicht auf dem Zielgerät praktisch getestet. |
| Hosting und private Nutzung des Firmenrechners | Nicht geklärt; Genehmigung erforderlich. |

**Prioritäten:** Spielbarkeit → korrekte Simulation → robuste Persistenz → Browser-/Offline-Abnahme → Grafik und Performance → optionale Erweiterungen. Die Meilensteine legen die konkrete Reihenfolge fest.

**Entscheidungen:** Babylon.js, TypeScript, Vite, WebGPU mit WebGL-2-Fallback, lokale Spielstände und statisches Hosting. PWA als bevorzugte App-Option; native Windows-App erst nach MVP. Leistungswerte sind Ziele und keine Messwerte. Die Spezifikation ist ein Entwicklungsentwurf, nicht der Nachweis eines fertigen Spiels.

## C. Fortsetzung oder Wechsel des Coding-Agenten

Bei einer neuen Codex-/Claude-Code-Sitzung diesen Prompt verwenden:

```text
Lies IRON_FRONTIER_HANDOVER.md, AGENTS.md und docs/IMPLEMENTATION_STATUS.md sowie den aktuellen Git-Status. Prüfe, welche Meilensteine anhand der Abnahmekriterien tatsächlich abgeschlossen sind. Verifiziere den letzten lauffähigen Stand mit den verfügbaren Tests. Setze bei der höchstpriorisierten offenen P0-Aufgabe fort. Bewahre vorhandene Nutzeränderungen, aktualisiere die Fortschrittsdokumentation und berichte echte Testergebnisse sowie verbleibende Blocker. Implementiere tatsächlich; plane nicht nur erneut.
```

### Fortschrittsbericht nach jedem Meilenstein

Der Agent pflegt `docs/IMPLEMENTATION_STATUS.md` mit mindestens:

- Meilenstein und Status (offen / in Arbeit / implementiert / abgenommen / blockiert).
- Fertiggestellte P0-Funktionen und geänderte Dateien.
- Ausgeführte Befehle, Ergebnisse und nicht ausgeführte Prüfungen samt Grund.
- Startanleitung für den tatsächlich vorhandenen Zwischenstand.
- Architektur- und Balanceentscheidungen, bekannte Fehler und offene Abnahmen.
- Nächste drei priorisierte Aufgaben; bei Agentenwechsel exakter Einstiegspunkt.

## D. Vollständige MVP-Spezifikation (verbindlich)

Die folgenden Abschnitte enthalten die zuvor ausgearbeitete MVP-Spezifikation. Wo ein separater Spezifikationsdateiname genannt wird, ist bei dieser Einzeldatei `IRON_FRONTIER_HANDOVER.md` gemeint. Der Agent soll keine zweite unabhängig gepflegte Spezifikation anlegen.

### IRON FRONTIER — verbindliche MVP-Spezifikation

**Version:** 1.0 (Planungsstand 9. Dezember 2026)  
**Adressaten:** Codex, Claude Code oder ein vergleichbarer Coding-Agent  
**Produkt:** Eigenständiger, von Factory-Automation-Spielen inspirierter 3D-Fabriksimulator für Desktop-Browser  
**Sprache:** Deutsche Spieloberfläche und README; englische Bezeichner im Code.  
**Normative Begriffe:** MUSS = MVP-Pflicht (P0), SOLL = optionaler Ausbau (P1), NICHT = ausdrücklich außerhalb des MVP. Alle Zahlen sind bewusst gesetzte Startwerte; Balanceänderungen nur zentral in Datendateien und mit dokumentiertem Grund.

### 0. Arbeitsauftrag an den Coding-Agenten

Implementiere das nachfolgende Spiel in einem Git-Projekt, nicht nur einen Entwurf oder ein Mock-up. Arbeite die Meilensteine in Reihenfolge ab. Nach jedem Meilenstein muss ein startbarer, testbarer Zwischenstand vorliegen. Prüfe vorhandene Dateien und Git-Status, bevor du Änderungen vornimmst. Überschreibe keine fremden Änderungen. Nutze bestehende Projektrichtlinien. Wenn ein Ordner leer ist, initialisiere das Projekt. Wenn `iron_frontier.html` beiliegt, lege eine unveränderte Kopie in `legacy/` ab und behandle sie nur als Verhaltensreferenz: Babylon-CDN, einfache Rasterwelt, freie Gebäude, Materialwarteschlangen, lokales Speichern, Ziel 20 Platten. Diese monolithische Implementierung nicht als Produktionsarchitektur übernehmen. Wenn sie nicht beiliegt, ist die Spezifikation vollständig genug für einen Neubau.

- Lege `AGENTS.md` mit Architekturregeln, Build-/Testbefehlen und Verweis auf diese Spezifikation an. Für Claude Code kann `CLAUDE.md` kurz auf `AGENTS.md` und die Spezifikation verweisen.
- Lege `docs/IMPLEMENTATION_STATUS.md` an: Meilensteinstatus, tatsächlich ausgeführte Befehle und Ergebnisse, offene Defekte, Entscheidungen und nächste Schritte.
- Installiere nur notwendige, kompatible Abhängigkeiten in einer genehmigten Entwicklungsumgebung; pinne Versionen über Lockfile, dokumentiere Node-Version. Keine globalen Installationen nötig. Keine Unternehmensrichtlinien umgehen.
- Implementiere echte End-to-End-Funktionalität. Keine Buttons ohne Verhalten, keine simulierten Erfolgsmeldungen, keine TODO-Platzhalter für P0. Bei externen Blockern dokumentiere exakt, was nicht geprüft werden konnte; arbeite an unabhängigen Aufgaben weiter.
- Führe nach Änderungen Typecheck, Tests und Produktionsbuild aus. Keine Tests löschen, abschwächen oder still überspringen, um Erfolg zu melden. Keine echten GPU-Benchmarks vortäuschen.
- Wenn Kontext oder Ausführungszeit endet, hinterlasse einen startbaren Zwischenstand und konkrete nächste Schritte. Keine Veröffentlichung, kein externer Dienst, keine kostenpflichtige Ressource und keine Änderung an Unternehmensgeräten ohne Freigabe.

### 1. Produktvision und Umfang

Der Spieler beginnt an einer kleinen Versorgungsstation in einer natürlichen, begehbaren Landschaft. Er sammelt Erz, fertigt erste Teile, baut Miner, Schmelzer, Konstruktoren, Förderbänder und Generatoren. Er sieht Material auf den Bändern fließen, kann Engpässe analysieren und erweitert die Fabrik bis zu einem Lieferziel. Danach kann er frei weiterbauen. Die erste Runde soll etwa 30–60 Minuten unter realistischen Spielbedingungen motivieren; dies ist ein Playtest-Ziel, keine harte Zeitvorgabe.

P0:
- Singleplayer in Desktop-Ego-Perspektive, Maus/Tastatur, Pause, Einstellungen.
- Endliche handgestaltete/prozedural dekorierte 256 × 256 m große Welt mit reproduzierbarem Seed, flacher Startzone und sichtbaren Eisen-/Kupfer-Vorkommen.
- Rasterbasierte, drehbare Gebäude, Baukosten, Vorschau, Abriss mit Rückerstattung.
- Manuelles Sammeln, Inventar, manuelle Herstellung und echte automatisierte Produktionsketten.
- Gerade und gekrümmte Förderbandzellen, Splitter, Lager, Produktionsauswahl und lokale Stromversorgung.
- Klarer Tutorial- und Meilensteinfortschritt, Lieferziel, Sandbox nach Abschluss.
- Lokale persistente Spielstände, Import/Export, Browserbuild ohne Backend und ohne Laufzeit-CDN.
- Grafikeinstellungen, GPU-Fallback, FPS/Simulation-Diagnose und grundlegende Audioeffekte.

P1 erst nach P0-Abnahme: Merger, frei gezogene mehrzellige Bandwege, Fundamente auf mehreren Höhen, Kabel/Strommasten, Brennstoff, weitere Rohstoffe/Rezepte, mehrere Seeds, Tag/Nacht, zusätzliche Audioeffekte, native Desktop-Hülle.

Nicht im MVP: Multiplayer, Konten, Cloud-Saves, Backend, unendliche Welt, Fahrzeuge, Kämpfe, Kreaturen-KI, komplexe Physik, Flüssigkeiten, Drohnen, Züge, Modding, Echtgeldsysteme, fotorealistische AAA-Grafik, vollständiger Satisfactory-Nachbau.

### 2. Technische Zielplattform und Bereitstellung

| Bereich | Entscheidung |
|---|---|
| Sprache | TypeScript strict, ES modules |
| Engine | `@babylonjs/core`; bei Bedarf `@babylonjs/loaders` |
| Rendering | WebGPU bevorzugt, WebGL 2 als vollständiger Fallback |
| Tooling | Vite, npm, Git, ESLint, Vitest, Playwright |
| UI | DOM/CSS, kein zusätzliches UI-Framework erforderlich |
| Simulation | CPU, deterministischer Fix-Tick, keine Abhängigkeit von Babylon.js |
| Persistenz | IndexedDB (optional kleine Settings in localStorage); JSON-Import/Export |
| Distribution | Statisches `dist/` per HTTPS, optional installierbare PWA |
| Backend | Keines; keine Telemetrie, keine externen API-Aufrufe zur Laufzeit |

Renderer-Start: In Auto-Modus WebGPU-Verfügbarkeit prüfen, initialisieren und bei Fehler sauber auf WebGL 2 zurückfallen, bevor Szene und GPU-Ressourcen erstellt werden. Falls der Fehler erst beim Szenenaufbau auftritt, alte Ressourcen vollständig entsorgen und Szene einmal neu mit WebGL 2 erstellen. Erzwungener Modus WebGPU/WebGL 2 zur Diagnose; verständlicher Fehler statt Endlosladebildschirm. Hardwarebeschleunigung bevorzugen (`high-performance` nur wo die API dies unterstützt); keine Garantie, dass der Browser die RTX 5060 auswählt. GPU-Name nur anzeigen, wenn Browser ihn offenlegt; sonst „nicht verfügbar“. Renderer, FPS, Framezeit und Simulationszeit immer anzeigen können. Bei WebGL-Kontextverlust/WebGPU-Geräteverlust pausieren, Wiederherstellung oder Speichern/Neuladen anbieten; kein stiller Spielstandverlust.

Zielbrowser: unterstützte aktuelle Desktop-Versionen von Chrome und Edge auf Windows. Spielauflösung 1920 × 1080; UI auch bei 1280 × 720 nutzbar. Andere Browser best effort. HTTPS ist der reguläre Auslieferungsweg; localhost ist für Entwicklung zulässig. Keine Annahme, dass `file://` einen Vite-/PWA-Build ausführen kann. Spielgerät benötigt weder Node.js noch Adminrechte oder einen lokalen Entwicklungsserver. Hosting und private Nutzung müssen durch Eigentümer/IT erlaubt sein. Auf einem verwalteten Gerät kann WebGPU, Pointer Lock, IndexedDB, Service Worker oder App-Installation eingeschränkt sein. Kein Versuch, Sperren zu umgehen.

PWA (P0: Offline-Browser, Installation optional und abhängig von Browser/Policy): Manifest, eigene Icons, Service Worker (z.B. `vite-plugin-pwa`), versionierter Precache sämtlicher für den Start und das Spiel benötigter Assets inkl. benötigter WebGPU-WASM-/Shader-Hilfsdateien. Keine CDN-Fallbacks. Nach einmaligem vollständigem HTTPS-Laden und erfolgreicher Cache-Installation muss ein Offline-Neustart unter demselben Origin funktionieren. Updates erst nach Zustimmung/Neustart; Spielstand getrennt vom Asset-Cache; bei Update nicht löschen. Bei deaktiviertem SW bleibt das Online-Spiel spielbar. Native .exe / Electron / Tauri nur P1; keine Pflichtinstallation. Statische Dateien müssen auch unter einem konfigurierten Unterpfad funktionieren.

### 3. Gameplay, Welt und Steuerung

#### 3.1 Welt

- 64 × 64 Bauzellen, 4 m Kantenlänge, Weltgrenzen x/z in [0,63]. Eine Einheit = 1 m. Gebäude in P0 belegen genau eine Zelle. Bodenhöhen in der Start-/Bauzone eben; Hügel, Felsen und Bäume am Rand. Kein Bauen auf nicht bebaubaren oder blockierten Zellen. Terrain-Kollisionen; kein Durchlaufen von Maschinen oder großen Felsen. Weltgrenze klar erkennbar.
- Seed und Terrainversion speichern. Startposition, Erz-Zellen und Pfad zwischen ihnen deterministisch. Mindestens je zwei nutzbare Eisen- und Kupferzellen. Vorschlag: Eisen bei (24,30)/(24,31), Kupfer bei (38,30)/(38,31), Start bei (31,31); eine separate freie Zelle für die Startstation reservieren. Je ein ausreichend freier Korridor für mindestens 12 zusammenhängende Bauzellen. Vorkommen unerschöpflich, nur Miner darf auf Erz stehen; andere Gebäude nicht auf Erz.
- Umgebungsgras, Bäume, Felsformationen, Himmel, Nebel, statische Sonne und Schatten; keine geladenen Originalspiel-Assets. Spawn nicht in Hindernissen. Respawn-Funktion in Pause bei Feststecken; kein Inventarverlust.

#### 3.2 Steuerung

| Eingabe | Aktion |
|---|---|
| WASD | Bewegen (4,5 m/s), diagonale Geschwindigkeit normalisieren |
| Maus | Umsehen, Pointer Lock nach ausdrücklichem Klick auf Spielen |
| Shift / Leertaste | Sprint (7 m/s) / Sprung; Schwerkraft und Bodenkontakt |
| E | Interagieren: Maschine/Lager/Station oder Erz sammeln |
| Tab | Inventar und manuelle Herstellung |
| B | Baumenü |
| 1–8 | Schnellleiste, Standardbelegung siehe Gebäude-Tabelle |
| R | Vorschau um 90° drehen |
| Linksklick | Aktives Bauwerk platzieren, ansonsten keine Aktion |
| F | Abrissmodus ein/aus; Linksklick bestätigt Ziel |
| Rechtsklick | Baumodus/Abriss abbrechen; Browser-Kontextmenü nur im Spielcanvas unterdrücken |
| Esc | Pointer Lock verlassen, Pause / oberstes UI schließen |
| F5 | Browserfunktion nicht überschreiben; Speichern über Pause/HUD |

Maus-Empfindlichkeit einstellbar. Blick-Pitch begrenzen, Yaw frei. Reichweite 12 m zum tatsächlich anvisierten Bodenpunkt für Bauen/Abriss, 4 m für Interaktion. Raycast aus Kameramitte; kein Bauen durch Wände oder Gebäude. Keine Spielaktionen bei geöffnetem Menü, Tab-Wechsel, Fensterfokusverlust oder Pointer-Lock-Verlust. Kein ungewolltes Weiterlaufen durch hängen gebliebene Tasten. Rückkehr in Spiel nur per Nutzerinteraktion. Wenn Pointer Lock gesperrt: klare Fehlermeldung; optional Drag-Look (P1), kein Umgehen von Richtlinien.

#### 3.3 Inventar, Rohstoffe, Rezepte

Inventar: Mengenzähler je Item, 500 Stück Gesamtkapazität, keine Gewichtssimulation. Alle Mengen ganzzahlig, nie negativ. Startinventar: 80 Eisenplatten, 45 Eisenstangen, 30 Draht. Genug für zwei einfache Produktionslinien mit Bändern und Reserve. Manuelles Sammeln: E auf Erz (4 m), 1 Erz pro 1 s Halten, stoppt bei vollem Inventar oder Fokusverlust. Herstellung im Inventar: 1 Rezept pro Sekunde, verfügbare Zutaten atomar abziehen und Outputplatz prüfen, keine parallele Craft-Warteschlange nötig. Alle fünf untenstehenden Rezepte manuell verfügbar (kein Fuel/Power im Handcrafting); Maschinenrezepte sind an Maschinentyp gebunden.

| Item-ID | Anzeige |
|---|---|
| iron_ore | Eisenerz |
| copper_ore | Kupfererz |
| iron_ingot | Eisenbarren |
| copper_ingot | Kupferbarren |
| iron_plate | Eisenplatte |
| iron_rod | Eisenstange |
| copper_wire | Kupferdraht |

| Rezept-ID | Maschine | Input | Output | Dauer | Rate Output/min |
|---|---|---|---|---:|---:|
| smelt_iron | Schmelzer | 1 Eisenerz | 1 Eisenbarren | 2 s | 30 |
| smelt_copper | Schmelzer | 1 Kupfererz | 1 Kupferbarren | 2 s | 30 |
| make_plate | Konstruktor | 2 Eisenbarren | 1 Eisenplatte | 4 s | 15 |
| make_rod | Konstruktor | 1 Eisenbarren | 1 Eisenstange | 2 s | 30 |
| make_wire | Konstruktor | 1 Kupferbarren | 2 Kupferdraht | 2 s | 60 |

Miner produziert alle 2 s ein zum Vorkommen passendes Erz (30/min). Schmelzer und Konstruktor haben je 20 Stück Input- und Output-Kapazität; Miner hat nur 20 Stück Output. Rezepte per E-Menü auswählbar. Kein automatischer Wechsel; nur Wechsel bei leeren Puffern und ohne laufende Arbeit oder explizit vorheriges Leeren in Inventar. Keine stillen Verluste. Produktion startet nur bei Strom, Input und reservierbarer Outputkapazität. Zutaten werden bei Start in den aktiven Auftrag übernommen, Fortschritt bleibt bei Stromausfall stehen. Bei Abschluss atomare Outputbuchung, nie Überfüllung. Status: kein Strom, wartet auf Input, arbeitet, Output blockiert, Rezept fehlt. Anzeigen in UI inkl. Ist-/Sollrate und Inventarpuffer.

#### 3.4 Gebäude und Baukosten

P = Eisenplatten, R = Eisenstangen, W = Kupferdraht. Alle P0-Gebäude sind von Anfang an baubar. Fortschritt führt durch Inhalte statt sie zu sperren; Tutorial darf übersprungen werden.

| Taste | Gebäude | Kosten | Strom | Ports / Besonderheit |
|---|---|---|---|---|
| 1 | Miner | 8 P, 4 R | 5 MW | 1 Ausgang, auf Erz |
| 2 | Förderband gerade | 1 P | 0 | 1 Eingang, 1 Ausgang gegenüber |
| 3 | Förderband Kurve | 1 P | 0 | 1 Eingang, Ausgang links/rechts (UI-Schalter in der Bauvorschau) |
| 4 | Schmelzer | 6 P, 4 R | 4 MW | 1 Eingang, 1 Ausgang gegenüber |
| 5 | Konstruktor | 6 P, 4 R | 4 MW | 1 Eingang, 1 Ausgang gegenüber |
| 6 | Lager | 4 P, 2 R | 0 | 1 Eingang, kein Ausgang; 300 Stück gesamt |
| 7 | Generator | 8 P, 4 R, 6 W | liefert 40 MW | Radius 64 m, kein Brennstoff im MVP |
| 8 | Splitter | 3 P, 2 R | 0 | 1 Eingang hinten, Ausgänge vorn/links/rechts |

Bauprüfung: im Raster, passender Untergrund, frei, kein Spieler im Volumen, Reichweite, Kosten, gültige Rotation. Vorschau grün/rot mit Grund bei ungültig; transparente Geometrie, Ports und Pfeile sichtbar. Nach Platzieren Inventar genau einmal abbuchen. Abriss erst in explizitem Modus; 100 % Baukosten plus gesamte gespeicherte Ware, laufender Auftragsinput und Bandinhalt ins Inventar zurück; bei zu wenig Platz Abriss ablehnen und erklären. Automatische Nachbarschaftsverbindungen sofort neu berechnen. Kosten, Rezeptdaten und Modelle entkoppeln. Maschinen können direkt aneinander anschließen; Tutorial verlangt sichtbare Förderbänder.

#### 3.5 Förderbänder, Ports und Logistik

- Rasterports: lokale Nord-/Süd-/Ost-/West-Seite mit Typ `in`/`out`; Rotation transformiert Ports nach Weltkoordinaten. Standardrotation Ausgang nach +z, Eingang nach -z. Verbindungen nur zu direkt angrenzenden Zellen mit gegenüberliegenden kompatiblen Ports. Kein Überspringen von Zellen, keine diagonalen oder unterirdischen Ports.
- Band hat 2 logische Slots (0 am Eingang, 1 am Ausgang), jeder hält höchstens ein Item. Alle 5 Ticks = 0,5 s darf jedes Item höchstens einen Slot vorrücken oder eine Kante zum Nachbarn überqueren. Bewegung anhand Start-Snapshot und Reservierungen; ein neu angekommenes Item kann nicht im selben Transferschritt weiterwandern. Ein Band schafft bei konservativer Snapshot-Reservierung 60/min im eingeschwungenen Zustand; für P0 keine höhere Geschwindigkeit erforderlich. Maschinenports höchstens ein Item pro Transferintervall (max. 120/min). Teste insbesondere die Draht-Rate 60/min ohne Stau bei freiem Lager.
- Backpressure: bei vollem/inkompatiblem Ziel warten Items, ohne Verlust/Duplikation. Nichtkompatible Rohstoffe werden von Maschinen nicht angenommen. Lager akzeptiert alle Items bis zur Gesamtkapazität. Lager kann Items nur entnehmen (kein manuelles Einlagern, kein Ausgang in P0).
- Splitter: ein FIFO-Slot, Round-Robin über drei gültige, freie Ausgänge; überspringt blockierte Ziele, bei allen blockiert wartet er. Cursor bei erfolgreichem Transfer fortschalten und speichern. Deterministische Konfliktauflösung anhand stabil sortierter IDs/Ports. Keine Abhängigkeit von Objekt- oder Map-Insertionsreihenfolge.
- Physische Items sind Darstellung des logischen Zustands, keine Rigidbody-Objekte. Interpolation entlang gerader/gebogener Pfade. Maschinenanimationen spiegeln Status wider. Rendering niemals autoritativ für Materialmengen.

#### 3.6 Strom

P0 bewusst kabellos: Generatoren bilden eine lokale Versorgungszone mit 64 m horizontaler Distanz vom Zellzentrum. Reichweite als Vorschau-Ring anzeigen. Jeder Verbraucher gehört genau einem erreichbaren Generator (nächster, bei Gleichstand stabile ID); keine automatische Umverteilung bei Überlast. Generator versorgt alle ihm zugeordneten Verbraucher oder keinen, wenn Summe der installierten Last > 40 MW. Last unabhängig von Leerlauf, damit Verhalten nachvollziehbar bleibt. Mehrere Generatoren möglich, keine Netzkopplung. Berechnung bei Platzierung/Abriss und vor nächstem Produktionstick. Keine Brennstoffe, keine Batterien, keine Kabel im MVP. UI zeigt MW Bedarf/Kapazität und Status/Grund. Zwei vollständige Linien brauchen 26 MW und können mit einem korrekt platzierten Generator versorgt werden (Distanz im Startgebiet prüfen; sonst zweiter Generator).

#### 3.7 Tutorial, Ziel und Motivation

Startstation ist festes Weltobjekt, interaktiv per E, nicht abreißbar. Schrittweise Hinweise mit automatisch erkannten Bedingungen; keine Zwangsführung. Checkliste:
1. Ein Eisenerz manuell sammeln, einen Barren herstellen.
2. Generator und korrekt platzierten, versorgten Eisen-Miner bauen.
3. Mindestens ein Band und einen versorgten Schmelzer so anschließen, dass ein Barren entsteht.
4. Konstruktor auf Platten stellen, Lager anschließen; erste 10 automatisch gelagerte Platten.
5. Kupferlinie mit Schmelzer, Konstruktor und Lager in Betrieb nehmen; ersten Draht lagern.
6. Eisenstangen automatisieren (zweite Linie oder Rezeptwechsel nach Leeren).
7. Lieferauftrag: 60 Platten, 30 Stangen, 60 Draht aus Lagern liefern.

Station kann per Button je Item beliebige bis zur Restanforderung verfügbare Menge aus allen Lagern abbuchen (P0 abstrahiert Lieferlogistik bewusst). Inventar und Handcrafting zählen nicht, Lager sind nur über Fabrikports beschickbar. Lieferzähler dauerhaft gespeichert. Lieferung atomar, nie über Ziel. Bei Abschluss sichtbare Erfolgsmeldung, Produktionsübersicht und „Weiterspielen“; kein erzwungenes Ende. Tutorialzustand und Lieferung getrennt, Lieferung jederzeit möglich, kein Softlock durch übersprungene Schritte. Automatisch erzeugte Lagerfüllstände nach Bau/Abriss aktualisieren. Manuelles Crafting und unendliche Erze verhindern Ressourcen-Softlock.

### 4. Grafik und UX

Art direction: eigene industrielle Designs in Ocker, dunklem Stahl, Petrol und Warnmarkierungen; Gras, steinige Hügel, helles Tageslicht, dezente Distanznebel. Keine Logos, Texturen, Musik, Karten oder extrahierten Modelle aus Satisfactory. Geometrie pro Gebäudetyp mit klarer Silhouette: Miner mit Bohrkopf, Schmelzer mit glühender Kammer, Konstruktor mit sichtbarer Mechanik, Generator mit Turbine/LED, Lager mit Streben und Anschlüssen, Band mit Rollen/Schienen. Prozedurale Meshes für P0 bevorzugen; geeignete eigene oder lizenzierte Assets lokal bündeln und `THIRD_PARTY_NOTICES.md` führen. Keine externen Fonts.

Grafikpflicht: gerichtetes Sonnenlicht plus Umgebungslicht, Schatten mindestens im Medium/High-Profil, Materialfarbvariation, PBR oder gut abgestimmte Standardmaterialien, animierte Banditems, Statusleuchten, klare Port-Richtungen. Kein Echtzeit-GI oder Raytracing erforderlich. Schatten und Instanzen müssen in beiden Renderern korrekt funktionieren. Einfache, lizenzfreie/prozedurale Soundeffekte für Platzieren, Abreißen, UI und dezente Maschinenumgebung; Audio erst nach Nutzerinteraktion, Lautstärke/Mute; Spiel ohne Audio voll funktionsfähig.

Screens:
- Startmenü: Neues Spiel, Fortsetzen (nur gültiger Save), Import, Einstellungen, Versionsanzeige, verständlicher Lade-/Fehlerzustand. Neues Spiel mit Bestätigung bei bestehendem Save.
- HUD: Fadenkreuz, Schnellleiste, Baumodus, relevante Kosten, Hinweis/Fehler, Tutorial/Lieferstand; FPS und Diagnose optional.
- Inventar: Item-Mengen, Kapazität, Rezepte, verfügbare Zutaten, Craft-Buttons.
- Baukatalog: alle acht Gebäude, Kosten, Auswahl, Steuerung für Kurvenrichtung.
- Maschineninspektor: Rezept, Input/Output, Zyklusfortschritt, Rate, Stromstatus, Entnehmen/Leeren mit Kapazitätsprüfung, keine manuelle Einlagerung in Lager. Kein unbeabsichtigtes Bauen bei UI-Klick.
- Pause: Fortsetzen, Speichern, Export, Einstellungen, Respawn, Hauptmenü.
- Einstellungen: Grafikprofil, Render-Skalierung, Sichtweite, Schatten, Maus-Empfindlichkeit, Audio, Renderer (Wechsel per sicherem Neustart), Diagnose. Tastaturfokus für Menüs, lesbare Schrift, Status nicht ausschließlich über Farbe. Keine mobile Steuerung im MVP.

### 5. Softwarearchitektur

Empfohlene Struktur (kleine Abweichungen dokumentieren):

```text
iron-frontier/
  AGENTS.md
  CLAUDE.md
  README.md
  THIRD_PARTY_NOTICES.md
  docs/
    MVP_SPEC.md
    IMPLEMENTATION_STATUS.md
    PERFORMANCE.md
  legacy/                      # nur wenn Prototyp vorhanden
  public/                      # Icons, lokale statische Assets
  src/
    main.ts
    app/                       # Bootstrap, GameSession, Zustandswechsel
    core/                      # IDs, Grid, RNG, TickClock, Commands
    data/                      # items, recipes, buildings, balance
    simulation/                # WorldState, placement, production, logistics,
                               # power, inventory, objectives
    rendering/                 # engineFactory, scene, world meshes, buildings,
                               # belts, instance pools, ghost, FX
    player/                    # Input, Camera, Movement, Interaction
    ui/                        # Menüs, HUD, panels, styles
    persistence/               # schema, validate, migrate, repository, import/export
    audio/
  tests/unit/
  tests/integration/
  tests/e2e/
  scripts/                     # benchmark, ggf. Release-Verpackung
  package.json
  package-lock.json
  vite.config.ts
  tsconfig.json
```

Regeln: `simulation/`, `core/` und `data/` importieren keine Babylon-Module, DOM-APIs, Audio oder Echtzeituhren. Simulation ist einzige Quelle für Gebäude, Mengen, Energie, Fortschritt. Rendering liest Snapshots/Events und aktualisiert Transform-/Instanzdaten. UI verwendet typisierte Commands und liest ViewModels. Keine direkte Veränderung des WorldState durch UI, Renderer oder Save-Dateien. Single authoritative thread im MVP; Web Worker erst bei gemessenem Bedarf. Keine globale mutable Singleton-Sammlung; GameSession besitzt Lebenszyklus und entsorgt Listener, Timer, Meshes/Materialien und Engine beim Wechsel.

Beispiel-Verträge (Implementierungsdetail darf angepasst werden):

```ts
type Cell = { x: number; z: number };
type Rotation = 0 | 1 | 2 | 3;
type ItemId = 'iron_ore' | 'copper_ore' | 'iron_ingot' | 'copper_ingot'
  | 'iron_plate' | 'iron_rod' | 'copper_wire';
type BuildingId = string;
interface BuildingState {
  id: BuildingId;
  type: BuildingType;
  cell: Cell;
  rotation: Rotation;
  recipeId?: RecipeId;
  input: Inventory;
  output: Inventory;
  activeJob?: { recipeId: RecipeId; remainingTicks: number; consumed: Inventory };
  beltSlots?: [ItemId | null, ItemId | null];
  splitterCursor?: 0 | 1 | 2;
  // typabhängige Felder via discriminated unions statt optionaler Felder bevorzugt
}
interface WorldState {
  tick: number;
  seed: number;
  nextBuildingId: number;
  buildings: Map<BuildingId, BuildingState>;
  playerInventory: Inventory;
  delivered: Inventory;
  // Terrain, Tutorialzustand und weitere autoritative Daten
}
interface Simulation {
  dispatch(command: GameCommand): CommandResult;
  step(): void;
  snapshot(): ReadonlyWorldSnapshot;
}
```

Commands u.a. PlaceBuilding, DemolishBuilding, SetRecipe, Craft, Gather, WithdrawItems, Deliver. Die Kurvenrichtung gehört zur Platzierung; ein Wechsel eines gebauten Bands erfolgt per Abriss und Neubau. Atomare Erfolg/Fehler-Rückgaben mit stabilen Fehlercodes für UI. Platzierungsvalidierung ist gemeinsame Funktion für Vorschau und Command, nicht duplizierte UI-Regel. Map/Zellindex: O(1)-Lookup für Gebäude und Nachbarn. Laufende Produktion, Logistik und Stromdaten zentral; keine Instanzklasse pro sichtbarem Erzstück. Numerische monotone IDs stabil sortieren; bei Ladezuständen ID-Kollisionen prüfen.

#### 5.1 Simulationstakt

10 Hz, feste Schritte von 100 ms. Zeit in Integer-Ticks; keine `Date.now()` oder `Math.random()` in der Simulation. Seeded RNG nur wenn gebraucht; Zustand speichern. Pro Tick:
1. Commands in definierter Reihenfolge anwenden und geänderte Topologie/Versorgung aktualisieren.
2. Stromzuordnung/Status aktualisieren, falls dirty.
3. Laufende Miner-/Rezeptjobs fortschreiben, fertige Outputs buchen; neue Jobs mit gültigem Input/Power/Outputplatz starten (Starttick zählt nicht als Fortschritt).
4. Jeden fünften Tick Logistik aus Snapshot/Reservierungen berechnen, dann atomar anwenden. Neu produzierte Items dürfen in diesem Logistikschritt aus Outputpuffern abgehen; keine Mehrfachbewegung.
5. Ziele/Events/Diagnose aktualisieren; Rendering liest Zustand unabhängig per Frame.

Kamera/Input über framebasierte Zeit mit Clamp, Bewegung/Kollision in kleinen Substeps. Simulationsuhr über Accumulator, maximal 5 Nachholticks pro Frame, darüber Zeit verwerfen und Diagnosezähler erhöhen statt Spiral of Death. Bei Pause, Hintergrundtab oder Fokusverlust Accumulator zurücksetzen, kein Nachholen und keine Offline-Produktion. Die Simulationszeit verlangsamt sich unter Überlast kontrolliert. Autosave anhand realer aktiver Spielzeit außerhalb der Simulationslogik. Vergleichstests basieren auf Tickanzahl, nicht Wandzeit.

#### 5.2 Speicherung

Versioniertes JSON-Schema `schemaVersion: 1` mit Weltseed/Terrainversion, Tick, nextBuildingId, Gebäuden/Ports/Rotation, Buffern, laufenden Jobs/Restticks, Band-Slots, Splittercursor, Spielerposition/Yaw/Pitch, Inventar, Liefer- und Tutorialzustand. Strom/Verbindungsindex abgeleitet, beim Laden neu aufgebaut. Einstellungen getrennt. Map explizit serialisieren (Array stabil sortiert). JSON validieren, Größenlimit z.B. 5 MiB, nur bekannte IDs/Rezepte, gültige Zahlen/Koordinaten, eindeutige Belegung, legale Mengen, Kapazität, typabhängige Felder; unbekannte neuere Version klar ablehnen. Import niemals per eval, HTML-Interpretation oder Ausführung. Erst vollständig prüfen und einen neuen WorldState aufbauen, danach live übernehmen. Bei Fehler alten Spielstand und Live-Welt behalten.

Ein Hauptslot plus ein letzter gültiger Backup-Slot in IndexedDB. Transaktion aktualisiert beides atomar; Speichern bei Pause-Menüaktion, alle 60 s aktiver Spielzeit, vor kontrolliertem Wechsel ins Hauptmenü; nicht allein auf `beforeunload` vertrauen. Export erzeugt lokale `.json`; Import mit Bestätigung. Storage-Quota und Sperren verständlich melden, Export als Alternative. Keine automatische Löschung. Browserdaten können gelöscht werden; README empfiehlt Export. Spielstand wird nicht auf einen Server übertragen. Legacy-Saves der alten HTML-Datei sind nicht kompatibel (keine Migration gefordert).

### 6. Performance und RTX 5060

Ziel, nicht Garantie: bei 1920 × 1080, High-Profil und genehmigtem GPU-Browserbetrieb stabile 60 FPS in einer Referenzfabrik mit 300 Gebäuden inkl. 220 Bandzellen, mindestens 200 sichtbaren Items, 80 Maschinen/sonstigen Gebäuden und 1.000 dekorativen Instanzen. Messung zusätzlich mit 1.000 Gebäuden als Stressfall (Medium, Ziel >=30 FPS; kein harter MVP-Hardwarebeleg ohne Gerät). CPU-/RAM-Spezifikation des Zielrechners ist unbekannt. Engine und Browser wählen die tatsächlich genutzte GPU, nicht JavaScript allein.

| Profil | Render-Skalierung | Schatten | Sichtweite |
|---|---:|---|---:|
| Low | 70 % | aus | 100 m |
| Medium | 85 % | 1024 px | 160 m |
| High | 100 % | 2048 px | 220 m |

Maßnahmen: gemeinsame Materialien/Meshes, Thin Instances/Instancing für Vegetation und Banditems, Pooling, Frustum-Culling, vereinfachte Ferngeometrie, statische Meshes/Batches wo sinnvoll, begrenzte Shadow Caster, keine Item-Rigidbodies, keine Objekt-/DOM-Neuerstellung in jedem Frame. HUD-Rate etwa 4–10 Hz; nur geänderte UI-Werte setzen. Dirty-Flags für Topologie, Strom und Render-Transforms. Keine O(n²)-Nachbarschaftsprüfung pro Tick. Profiling vor zusätzlichen Optimierungen.

Diagnose: Renderer, FPS, median/p95 Framezeit, Tickdauer (p95), Anzahl Gebäude, sichtbare Items, Draw Calls soweit zugänglich, heruntergefallene Ticks. Reproduzierbare Benchmark-Fixture über Entwicklungs-/Diagnosemodus (separater Spielstand, kein Einfluss auf regulären Fortschritt). Fixture muss tatsächlich verbundene Bänder und aktive Maschinen enthalten, keine bloßen statischen Modelle. 10 s Warmup, 60 s Messung, Auflösung/Profil/Renderer/CPU/GPU/Browser und Kamerapfad oder feste Ansicht dokumentieren. Ziel im 300er-Test: mittlere FPS >=60, p95 Framezeit <=25 ms, p95 Simulationsschritt <=5 ms, keine dauerhaft fallengelassenen Ticks. Vor Hardwaretest nur als nicht verifiziert markieren. Browser-Tests mit Software-GPU messen Funktion, nicht reale RTX-Leistung.

### 7. Meilensteine und Reihenfolge

| ID | Ergebnis | Aufgaben | Abnahme vor Weiterarbeit |
|---|---|---|---|
| M0 | Projekt lauffähig | Repo, Scripts, Engine-Start/Fallback, leere Szene, Fehler-UI, README | `npm ci`, Typecheck, Build, Browser-Start ohne Konsolenfehler |
| M1 | Begehbare Welt | Terrain, Seed, Props, Spawn, Steuerung, Kollision, Pause, Debug | Bewegen, Springen, Kollision, Fokusverlust, beide Renderer soweit verfügbar |
| M2 | Bauen und Inventar | Datenkatalog, Raster, Kosten, Ghost, Rotation, Ports, Abriss, Gathering/Craft, UI | Korrekte Platzierung, Ablehnung, Rückerstattung, kein Bauen aus UI |
| M3 | Automatisierung | Fix-Tick, Miner, Rezepte, Bänder, Splitter, Lager, Backpressure, Generator | Beide Produktionsketten laufen; Simulationstests für Stau, Strom, Splitter und Determinismus grün |
| M4 | Spielbares Ziel | Tutorial, Station, Lieferzähler, Maschinen-UI, Sandbox-Ende | Frisches Spiel bis Lieferziel komplett spielbar ohne Debug-Cheats |
| M5 | Persistenz | Schema, Repository, Save/Load, Backup, Export/Import, Fehler | Roundtrip während laufender Jobs und gefüllter Bänder; korrupte Imports abgelehnt |
| M6 | Grafik, Audio, Performance | Eigene Maschinen, Instancing, sichtbare Items, Profile, Benchmark, Sound | Beide Renderer funktional getestet soweit möglich; Benchmarkdaten oder expliziter Hardware-Blocker |
| M7 | Release | PWA, Offline-Cache, statischer Build, Lizenzliste, Smoke/E2E-Tests, Anleitung | HTTPS- oder localhost-Smoke, Offline-Reload nach Cache, vollständiger Abnahmebericht |

M0–M3 sind der technische Vertical Slice. M4–M7 machen ihn zum MVP. Keine P1-Features, bevor alle P0-Funktionen implementiert und geprüft sind. Wenn ein Meilenstein groß ist, in kleine PRs/Commits teilen. Keine künstliche Kalenderfrist; Aufwand hängt von Agent, Umgebung und Testbefunden ab. Priorität im Zweifel: Datenkorrektheit > Spielbarkeit > Robustheit > Grafikdetails.

### 8. Testplan / Definition of Done

Projekt-Scripts: `npm run dev`, `npm run build`, `npm run preview`, `npm run typecheck`, `npm run lint`, `npm run test` (nicht watch), `npm run test:e2e`, optional `npm run benchmark`. Browser-Testsetup dokumentieren (Playwright-Browserinstallation separat und nur in erlaubter Entwicklungsumgebung). Falls Browser/GPU in Agent-Umgebung fehlen: nicht als bestanden behaupten; Unit-/Integrationstests weiter ausführen und manuelle Prüfschritte dokumentieren.

#### Automatisierte Unit- und Integrationstests (Pflicht)

| ID | Test | Erwartung |
|---|---|---|
| T01 | Raster/Rotation/Portpaare alle vier Richtungen | Nur korrekte Nachbarschaft/Portausrichtung verbindet |
| T02 | Bauen mit zu wenig Kosten, belegter Zelle, falschem Erz | State unverändert, klarer Fehlercode |
| T03 | Abriss mit Job, Puffern und Banditems | Exakte Rückgabe; bei Platzmangel keine Änderung |
| T04 | Sammeln/Handcrafting bei vollem Inventar | Kein Itemverlust, keine negativen Mengen |
| T05 | Miner/Schmelzer/Konstruktor mit freiem Output | Konfigurierte Rezepte und Ticks; Draht ergibt zwei Stück |
| T06 | Volles Lager und blockierter Bandweg | Backpressure; Gesamtmenge bleibt konsistent |
| T07 | Inkompatibler Rohstoff, falsche Richtung | Kein Transfer, kein Verlust |
| T08 | Stromausfall/Überlast während aktiver Produktion | Fortschritt stoppt; nach Versorgung korrekte Fortsetzung |
| T09 | Splitter mit drei, einem, keinem freien Ziel | Fairer Round-Robin, Blockade korrekt, Cursor persistent |
| T10 | Zwei äquivalente Welten, andere Map-Insertionsreihenfolge | Identischer autoritativer Zustand nach N Ticks |
| T11 | Tick-Fixierung, Pause, Fokusverlust | Keine Zeit-/FPS-abhängige Produktionsabweichung bei gleicher Tickzahl |
| T12 | 10-minütiger deterministischer Test beider Linien | Eisenplatten ~15/min und Draht ~60/min nach Anlauf bei ausreichendem Lagerplatz/Entnahme; keine Duplikate |
| T13 | Save-Roundtrip mit aktiven Jobs, Bandinhalt, Tutorial | Zustand nach weiteren N Ticks gleich zur ungespeicherten Referenz |
| T14 | Korrupter Save, neuere Version, doppelte IDs, falsche Mengen | Ablehnung ohne Überschreiben des gültigen Saves |
| T15 | Lieferziel | Nur Lagerbestände abgebucht; Restbedarf korrekt; Erfolg exakt einmal |
| T16 | Rezeptwechsel mit aktivem Job/Puffer | Kein Verlust; Wechsel abgelehnt bis leer |
| T17 | Lange Fabriksimulation inkl. Stau/Entnahme/Abriss | Mengeninvarianten und Kapazitäten bleiben erfüllt |

Mengeninvariante: Item-Bilanz je Tick = vorherige Bestände + definierte Quellen (Miner/Sammeln, Rezeptoutputs, Starterinventar) - definierte Senken (Rezeptinputs, Lieferungen, in Gebäude gebundene Baukosten). Aktive Auftragsinputs separat führen und beim Abschluss genau einmal als verbraucht buchen. Bauen/Abriss spiegeln sich in gebundenem Material. Interne Transporte und Speichern ändern die Gesamtbilanz nicht.

#### Browser-E2E und manuelle Abnahme

- Startmenü lädt über Produktionsbuild, „Spielen“ startet Szene, keine fatalen JS-Fehler. WebGL-2-Test erzwingen, WebGPU separat testen, Auto-Fallback mit gezielt simuliertem Init-Fehler. Pointer-Lock-abhängige Tests ggf. headed/manuell; Testharness darf kein normaler Spielmodus und nicht zur Umgehung von Spiellogik für den finalen Happy Path verwendet werden.
- Frischer Spielstand: Bewegung, Sammeln, Bauen, gültige/ungültige Vorschau, Rotation, Kosten, Maschinenmenü, beide Erzlinien, Stromausfall, Abriss, Lieferziel. Mindestens ein vollständiger Testdurchlauf über reguläre UI; ggf. manuell und mit Ergebnissen dokumentieren.
- Save mitten in laufender Fabrik, Reload/Fortsetzen, Import/Export, korrupter Import, Storage-Fehler. Pause und Tab-Wechsel stoppen Produktion. UI-Eingaben lösen keine Baubefehle aus.
- 1280×720 und 1920×1080; Grafikeinstellungen, Audio-Mute, Neustart und Fehlerzustände. Mehrere Spielsessions ohne stetig wachsende Listener/Mesh-Anzahl.
- Offline nach Cache: DevTools/Playwright-Netzwerk offline, Seite neu laden, Spiel starten und lokalen Save laden. Keine ungebündelten CDN- oder sonstigen Drittanbieter-Anfragen während des Spiels. Unterpfad-Hosting prüfen.
- Zielgerät (nur wenn erlaubt): `edge://gpu` oder `chrome://gpu`, Browser-/GPU-Backend und Windows-Task-Manager prüfen; Benchmarks gemäß Abschnitt 6. Native Installation ist nicht erforderlich. Falls das Gerät nicht verfügbar ist, FPS-Ziel als offen dokumentieren.

Release gilt als funktionaler MVP, wenn alle P0-Funktionen vorhanden sind, Typecheck/Lint/Unit-/Integrationstests und Build erfolgreich sind, Browser-Happy-Path sowie Persistenz/Offline tatsächlich geprüft wurden und keine bekannten Blocker den Spielabschluss verhindern. Eine nicht erreichbare GPU-Zielmessung bleibt explizit offene Hardware-Abnahme, nicht automatisch ein bestandenes Performance-Ziel. Fehlende Browser-Tests sind offene Release-Abnahme, keine grüne Freigabe.

### 9. Lieferumfang und Dokumentation

- Vollständiger Quellcode, Lockfile, Git-Änderungshistorie soweit verfügbar, Datenkatalog und Tests.
- Produktionsbuild `dist/` und optional ZIP `iron-frontier-web.zip` mit Inhalt von `dist/` für statisches Hosting. Keine Node-Module im Release. ZIP ist nicht als `file://`-Spiel versprochen.
- README (DE): Voraussetzungen für Entwicklung vs. Spieler, `npm ci`, Start/Build/Test, statisches HTTPS-Hosting, PWA/Offline, Steuerung, erste Produktionslinie, Saves/Export, GPU-Diagnose, bekannte Einschränkungen, keine Umgehung von IT-Policies.
- `docs/IMPLEMENTATION_STATUS.md`, `docs/PERFORMANCE.md`, Lizenzliste, Screenshot(s) aus dem tatsächlich laufenden Build, falls Browser verfügbar; keine Design-Mockups als echte Screenshots ausgeben.
- Abschlussbericht: fertig / nicht fertig je M0–M7, exakte Befehle/Ergebnisse, tatsächlich geprüfte Browser/Renderer, offene Performance-/IT-/Hosting-Fragen, bekannte Bugs. Nächste drei priorisierte Aufgaben.

### 10. Offizielle technische Referenzen

- Babylon.js WebGPU: https://doc.babylonjs.com/setup/support/webGPU
- Babylon.js WebGL 2: https://doc.babylonjs.com/setup/support/webGL2/
- Babylon.js lokale Hilfsbibliotheken: https://doc.babylonjs.com/setup/frameworkPackages/CDN
- Vite Produktionsbuild: https://vite.dev/guide/build
- PWA Vite: https://vite-pwa-org.netlify.app/guide/
- Playwright: https://playwright.dev/docs/intro
- Vitest: https://vitest.dev/
- MDN Pointer Lock: https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API
- MDN IndexedDB: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API

Vor Implementierung APIs der tatsächlich installierten Version prüfen; keine veralteten Beispiele ungeprüft übernehmen. Die Spezifikation definiert gewünschtes Verhalten, nicht eine Garantie für Browser-/Geräteberechtigungen.

### 11. Startprompt

> Lies diese MVP-Spezifikation vollständig und behandle P0, Meilensteine und Abnahmekriterien als verbindlich. Prüfe den Workspace und vorhandene Dateien. Lege AGENTS.md, optional CLAUDE.md, und docs/IMPLEMENTATION_STATUS.md an. Beginne mit M0 und arbeite die Meilensteine in Reihenfolge ab, mit lauffähigen Zwischenständen und Tests. Implementiere tatsächlich; liefere nicht nur Vorschläge oder Pseudocode. Nutze den alten HTML-Prototyp, falls vorhanden, nur als Referenz. Priorisiere die deterministische Simulation und einen vollständigen Spielablauf vor optionalen Features. Führe die Tests und den Produktionsbuild aus und dokumentiere die echten Ergebnisse, auch Fehler und nicht verfügbare Hardwaretests. Wenn du nicht alles in einem Lauf umsetzen kannst, hinterlasse einen funktionierenden Zwischenstand und eine präzise Fortsetzungsaufgabe. Keine externen Deployments, kostenpflichtigen Ressourcen oder Unternehmensrichtlinien-Änderungen ohne Freigabe.
