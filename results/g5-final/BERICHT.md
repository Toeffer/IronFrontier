# IronFrontier Godot Lab – Bericht G0–G6

Stand 21.12.2026. Grundlage ist `IRON_FRONTIER_GODOT_TESTS.md`.
Das Labor liegt in `IronFrontier_Godot_Lab`. IronFrontier wurde nur gelesen: keine Änderungen, keine Commits, kein `npm run benchmark`.
Alle Rohdaten bleiben in `results/<lauf>/`; jeder Durchgang hat eine eigene Lauf-ID.

## System

| | |
|---|---|
| OS | Windows 11 Pro 10.0.26200 |
| CPU / RAM | AMD Ryzen 9 8940HX (16 Kerne / 32 Threads), 61,8 GB |
| GPU | NVIDIA GeForce RTX 5060 Laptop, 8 GB, Treiber 32.0.15.9636. Das Display hängt an der AMD Radeon 610M (2560×1600 @ 240 Hz), Treiber 32.0.21030.13004. Alle Messungen liefen auf der RTX. |
| Godot | 4.8.stable.official.6b1d9928d, portabel mit `_sc_`. Forward+ / Vulkan 1.4.329; Web-Export: Compatibility / WebGL2. |
| Babylon | @babylonjs/core + loaders 8.26.0, Vite 7, TypeScript 5.9. Edge 159.0.4402.72 über Playwright 1.65.2 (WebGPU, Adapter nvidia/blackwell). Node 20.18.1. |
| Werkzeuge | Blender 5.3.1 portabel (Assets), Python 3 (Welt, Sync, Auswertung) |

## Abnahmetabelle

| Schritt | Kriterium | Ergebnis | Beleg |
|---|---|---|---|
| G0 | Portables Godot, Daten nicht in `%APPDATA%\Godot` | bestanden | `tools/Godot/editor_data/`, `results/g0` |
| G0 | Version, OS, CPU, GPU, RAM, Treiber, Renderer erfasst | bestanden | Tabelle oben, `results/g0` |
| G0 | Szene anlegen, starten, speichern, erneut öffnen | bestanden¹ | `results/g0` (Editor zweimal geöffnet, Exit 0) |
| G0 | Exportvorlagen eingerichtet | bestanden | 4.8.stable, SHA-256 geprüft |
| G1 | Seed 9146, gemeinsame Daten. Bauebene, Wald, Fluss mit Furt, Ufervegetation, Felsberg mit sichtbarem Erz | bestanden | `shared/gen_world.py`, Bilder G3 |
| G1 | Ego-Kamera 1,75 m, WASD, Maus, Esc, Reset-Taste, feste Kamerapunkte | bestanden | `godot/scripts/player.gd`, `main.gd` |
| G1 | Furt ohne Sprung passierbar, Wasser sonst unpassierbar | bestanden | Test „Wasser“: Stopp bei x 329,2 (Flussmitte 339,9) |
| G1 | Rundweg zweimal ohne Festhängen oder Durchfallen | bestanden | 2 Runden, 333 s Spielzeit, tiefster Punkt 9,65 m |
| G1 | Nach Neustart dieselben Objekte | bestanden | Signatur 9372fb84… in zwei Prozessen gleich |
| G2 | Miner → 4 Bänder → Schmelze → Lager, gleiche GLBs in beiden Apps | bestanden | `shared/SHA256SUMS.txt`, 0 Abweichungen |
| G2 | 4×4 m, Pivot unten Mitte, Bandoberkante 0,61 m, Rotation 0..3 → +Z,+X,−Z,−X | bestanden | Tests „Ausrichtung“ und „Geometrie“ (Miner 3,70×3,70, Band 0,610) |
| G2 | Genau ein Bohrer; Pause, Stromausfall und Stau unterscheidbar; Schmelzglut zeigt Zustand | bestanden | Test „Animation“: 1 Bohrer, 4 Farben, Glut 3,1/0,0 |
| G2 | E aus 1,2 m Höhe erreichbar | bestanden | Test „Bedienung“ |
| G2 | 120 Ticks; Strom 50 aus; Stau + 100, 5 entnehmen; Bilanz in jedem Tick | bestanden | Tests „Sim“, „Stau“, „Entnahme“ |
| G2 | 18.000 Ticks, zweiter Lauf versteckt mit Speichern/Laden bei 9000, gleiches Ergebnis | bestanden | gefördert 373, entnommen 360, Lager 5 |
| G3 | Sonne mit Schatten, Arbeitslichter, Nebel, beschleunigter Tagesablauf, eingefrorene Zeiten | bestanden | `env_rig.gd`, `world.ts` Rig |
| G3 | 5 Bildpaare mit Beobachtungen | bestanden | `results/g3-4/shots/BEOBACHTUNGEN.md` |
| G4 | Windows-Export, Kopie in fremden Ordner, offline starten, bedienen, speichern, neu starten, laden | bestanden² | `results/g4-2/g4/g4_offline_summary.json` |
| G4 | Lab-Benutzerdaten getrennt von IronFrontier | bestanden | `%APPDATA%\IronFrontierLab` |
| G4 | Web-Export (optional) | bestanden (Funktion)³ | `builds/g4-web/web_smoke.png` |
| G5 | S1 und S300 ≥ 60 FPS, p95 ≤ 20 ms | bestanden (beide Apps) | Messtabelle unten |
| G5 | S1000 ≥ 30 FPS, p95 ≤ 40 ms | bestanden (beide Apps) | Messtabelle unten |
| G5 | Browser-Vergleich WebGL2 (optional) | teilweise⁴ | nur Babylon gemessen |
| G6 | Aufwandstest | erledigt | `results/g6-effort/AUFWAND.md` |
| G6 | Bericht mit Empfehlungen | erledigt | dieses Dokument |

¹ `main.tscn` wurde als Datei angelegt und vom Editor geöffnet, gestartet, gespeichert und erneut geöffnet; das UI wurde dabei nicht von Hand bedient.
² Das Netz wurde nicht physisch getrennt (keine Adminrechte). Stattdessen wurden die Verbindungen des Prozesses überwacht: keine entfernten TCP-Verbindungen, 0 UDP-Endpunkte.
³ Godot-Web (Compatibility, single-threaded, 32 MB wasm) lädt und läuft im Spielmodus mit 240 FPS (ANGLE/D3D11 auf der RTX). Die Ladezeit wurde nicht sauber erfasst.
⁴ Der Godot-Web-Build kann aus dem Browser keine Messdatei schreiben; dafür bräuchte es einen eigenen Rückkanal. Gemessen ist deshalb nur Babylon mit WebGL2.

## G5 – Messung

Aufbau:
- Auflösung 1920×1080 bei 100 %, VSync aus. Godot: exportierte EXE (`builds/g5b`) im Fenster. Babylon: Build in Edge mit `--disable-gpu-vsync --disable-frame-rate-limit`.
- Je Lauf 10 s Aufwärmen und 60 s Flug (20 s nah, 20 s quer, 20 s Übersicht).
- 3 Läufe pro App und Szene in der Reihenfolge AB/BA/AB. Bewertet wird der Median.
- p95 = Frame bei ceil(0,95·n). Die Ziele standen vor der Messung fest.
- Rohdaten: `results/g5-final/bench/*.json`, Auswertung `bench_summary.md/json`, Skript `tools/analyze_bench.py`.

### Windows-Praxis: Godot-Export (Vulkan) gegen Babylon in Edge (WebGPU)

| Szene | App | FPS | p95 ms | > 50 ms | max. Frame ms (Spanne der 3 Läufe) | Draw Calls | erster Frame ms | Privatspeicher MB | Ziel |
|---|---|---|---|---|---|---|---|---|---|
| S0 Landschaft | Godot | 527 | 2,10 | 0 | 2,3–2,5 | 30 | 1318 | 1056 | – |
| S0 Landschaft | Babylon | 561 | 2,10 | 0 | 11,7–22,1 | 46 | 583 | 841 | – |
| S1 Linie | Godot | 521 | 2,12 | 0 | 2,4–2,6 | 86 | 1357 | 1094 | bestanden |
| S1 Linie | Babylon | 540 | 3,50 | 0 | 13,8–21,3 | 235 | 642 | 1090 | bestanden |
| S300 (20×15) | Godot | 482 | 2,79 | 0 | 3,3–6,6 | 91 | 1264 | 1076 | bestanden |
| S300 (20×15) | Babylon | 533 | 2,40 | 0 | 13,4–52,3 | 91 | 683 | 881 | bestanden |
| S1000 (40×25) | Godot | 233 | 5,27 | 0 | 5,5–5,6 | 95 | 1258 | 1084 | bestanden |
| S1000 (40×25) | Babylon | 216 | 5,00 | 0 | 18,1–18,3 | 91 | 649 | 793 | bestanden |

### Browser: Babylon mit WebGL2 (ANGLE/D3D11, RTX 5060)

| Szene | FPS | p95 ms | > 50 ms | erster Frame ms | Privatspeicher MB |
|---|---|---|---|---|---|
| S0 | 632 | 0,80 | 247 | 904 | 727 |
| S1 | 607 | 1,30 | 1 | 863 | 727 |
| S300 | 619 | 4,10 | 0 | 724 | 703 |
| S1000 | 232 | 11,30 | 0 | 829 | 701 |

Sichtbare Instanzen entlang des Flugs, offline gezählt (Kugel r = 3 m):
- S300: Mittel 216 von 300, mindestens 22, höchstens 300.
- S1000: Mittel 600 von 1000, mindestens 22, höchstens 1000.

### Einordnung

- **Alle Ziele wurden mit großem Abstand erreicht:** mindestens Faktor 7 bei den FPS und Faktor 3,5 beim p95. Auf dieser Hardware ist die Testszene für keine der beiden Engines eine Last; über die Leistung allein lässt sich hier nicht entscheiden.
- **Durchsatz:** Babylon/WebGPU ist bei S0–S300 6–11 % schneller, Godot bei S1000 8 %. Das liegt im Bereich, den Laptop-Taktschwankungen verursachen können.
- **Gleichmäßigkeit:** Hier liegt der klare Unterschied. Godots längster Frame lag in 12 Läufen bei höchstens 6,6 ms. Babylon hat in jedem Lauf Ausreißer bis 13–22 ms; das sind Browser-Compositor und JS-GC. Bei 60 Hz sieht man davon nichts, bei 144 Hz oder mehr gelegentlich.
- **Draw Calls:** Babylon braucht für die Linie fast dreimal so viele (235 gegen 86). Godot fasst die GLB-Teile pro Material zusammen, Babylon zeichnet jeden Teil-Mesh einzeln. Beim Feld sind beide gleich, weil dort Thin Instances bzw. MultiMesh verwendet werden.
- **Laden:** Babylon zeigt den ersten Frame nach etwa 0,6 s, Godot nach etwa 1,3 s. Die Zahlen sind nicht direkt vergleichbar: Godot misst ab Prozessstart einschließlich Engine-Start, Babylon ab Navigation in einem schon laufenden Browser.
- **Speicher:** gemessen als privater Speicher. Godot liegt bei etwa 1,05–1,1 GB. Babylon liegt bei 0,8–1,1 GB, summiert über alle Edge-Prozesse des Laufs (Browser, GPU, Renderer). Das Working Set schwankte durch Windows-Trimming um den Faktor 2 und wird nicht gewertet.
- **Ausreißer:**
  - Babylon S300 Lauf 1 fiel nach 10 s von ~500 auf ~140 FPS und blieb dort. Das war eine Störung von außen; die Läufe 2 und 3 und Godot direkt davor waren normal, und der Median fängt das ab.
  - WebGL2 S0 zeigt alle ~0,25 s einen Hänger von ~220 ms, in allen drei Läufen. In den Szenen mit Linie tritt das nicht auf. Die Ursache ist unklar (vermutlich Frame-Pacing von ANGLE/D3D11 bei aufgehobener Bildratenbegrenzung).
- **Messauflösung:** Edge liefert Zeitstempel nur auf 0,1 ms genau, daher die glatten p95-Werte bei Babylon. Godot misst in µs.
- **Nicht gemessen:** die AMD Radeon 610M, also die iGPU. Dort würden sich die Engines vermutlich viel stärker unterscheiden, und dort wären die Ziele überhaupt erst eine Hürde.

## G3 – Bild (Kurzfassung)

Details stehen in `results/g3-4/shots/BEOBACHTUNGEN.md`.
- Mit vier Kalibrierfaktoren für Babylon (Sonne ×π, Umgebung ×1,8, Arbeitslicht ×22, Nebel ×0,5) liegt die mittlere Helligkeit aller fünf Paare bis auf etwa 16 % beieinander, in vier von fünf Paaren innerhalb von 5 %.
- Godot sieht mit Standardwerten besser aus: Wasser und Metall spiegeln die Himmelsfarbe, Arbeitslichter haben einen weichen Lichtkegel, und es gibt keine Schattenartefakte.
- Babylon brauchte Schatten-Bias-Tuning und hätte für dieselbe Wirkung eine Umgebungstextur gebraucht.

## G6 – Aufwand (Kurzfassung)

Details stehen in `results/g6-effort/AUFWAND.md`.
- Haubenfarbe ändern und Licht verschieben kostete je 1 Zeile Quelltext.
- Werkzeugzeit: Blender 2 s, Sync mit SHA-256 1–2 s, Godot-Reimport 3 s, Babylon-Build 9 s.
- Lichtänderungen brauchen in Godot keinen Import, weil die Daten zur Laufzeit gelesen werden.
- Gefunden wurde dabei:
  - Die Materialgrenze (6 pro Asset) blockiert neue Farben.
  - Die GLB wird schon vor dieser Prüfung geschrieben.
  - Blender exportiert nicht bytegleich.

## Weitere Befunde

- **IronFrontier-Pilot `art/blender/ifb.py` dreht Modelle um 180°.** Er bildet Spiel (x, y, z) auf Blender (x, z, y) ab. Richtig ist (−x, −z, y); das zeigt die Orientierungsprobe (`babylon/tools/orient.mjs`, Pfeil zeigt in Babylon auf +Z). Die Laborkopie ist korrigiert, IronFrontier wurde nicht geändert. Wer den Pilot weiterverwendet, sollte das zuerst beheben.
- Godot-Eigenheiten, die beim Portieren Zeit kosten:
  - JSON-Zahlen kommen als float zurück; das betrifft Spielstände.
  - Typinferenz-Fehler in GDScript treten erst beim Laden auf.
  - PowerShell 5.1 schreibt Umleitungen als UTF-16.
- Godot-Export: 104,5 MB EXE + 0,7 MB PCK, läuft ohne Installation und offline. Die Web-Variante ist 32 MB wasm groß und nur mit dem Compatibility-Renderer möglich.

## Empfehlungen

### 1. Godot für neue Windows-Projekte: **ja, empfohlen**

- Der Windows-Weg ist kurz und robust: portabler Editor ohne Installation, Export mit einem Befehl, die EXE läuft offline aus jedem Ordner, Spielstände liegen getrennt.
- Bildqualität ohne Feinarbeit: Schatten, Reflexion der Hintergrundfarbe und Lichtabnahme stimmen schon mit Standardwerten. Babylon brauchte dafür vier Kalibrierfaktoren und Bias-Tuning.
- Sehr gleichmäßige Frames (max. 6,6 ms gegen 13–22 ms bei Babylon im Browser), bei ähnlichem Durchsatz.
- Alles ist ohne Editor-UI automatisierbar: headless Tests, Import, Export und Screenshots. Damit passt Godot zum skriptbasierten Blender-Workflow.
- Einschränkungen:
  - Web nur mit dem Compatibility-Renderer.
  - Große EXE.
  - GDScript ist eine eigene Sprache; C# wäre möglich, wurde aber nicht getestet.

### 2. Portierungsversuch für IronFrontier: **derzeit nicht lohnend**

- Leistung ist kein Grund. Babylon erfüllt alle Ziele auf der Zielhardware mit Faktor 7 Reserve; Godot ist nicht klar schneller (−10 % bis +8 %).
- Der Aufwand wäre sehr hoch. IronFrontier hat viele Systeme, Speicherschema 27, über 900 Unit- und 114 E2E-Tests und eine Electron-Desktop-App. All das wäre neu zu schreiben, in GDScript oder C#. Die Laborszene deckt davon nur einen kleinen Ausschnitt ab.
- Godots sichtbare Vorteile lassen sich in Babylon gezielt nachrüsten:
  - Umgebungstextur für Wasser und Metall.
  - Schatten-Bias.
  - Lichtabnahme der Punktlichter.
  - Teil-Meshes pro Material zusammenfassen, um die Draw Calls zu senken.
- Neu bewerten, wenn:
  - eine Messung auf der iGPU (Radeon 610M) oder schwächeren Zielrechnern Babylon klar unter die Ziele drückt, oder
  - IronFrontier ohnehin auf eine reine Windows-Desktop-Version ohne Browserbezug umgestellt werden soll.
  
  Sinnvoller nächster Schritt wäre dann ein Vergleich derselben Laborszenen auf der iGPU (`run-bench.ps1` mit erzwungener iGPU). Dafür braucht es keine Änderungen am Code.
