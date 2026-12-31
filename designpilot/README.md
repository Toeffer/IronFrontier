# IronFrontier · Designpilot im Flusstal

Stand 23.12.2026. [Vergleich.html](Vergleich.html) lässt sich direkt im Browser öffnen. Die Linie, der Miner und das Flusstal sind aus drei festen Blickwinkeln aufgenommen. Die Trennlinie zeigt jeweils zwei Renderer. Unter den Bildern ist der angenommene Spielstand D-93 als separate Archivaufnahme verlinkt. Er hat eine andere Kamera und eine andere Welt.

## Gebäude für das Spiel, Runde 2 (27.12.2026)

Ansehen und entscheiden: [GEBAEUDE_Abnahme.html](GEBAEUDE_Abnahme.html) im Browser öffnen. Im Spiel: `Gebaeude ansehen.cmd` starten und dort den Spielstand `Gebaeude-Rundgang.json` importieren. Auftrag, Ablauf und Urteile stehen in [GEBAEUDE.md](GEBAEUDE.md), [GEBAEUDE_FORTSCHRITT.md](GEBAEUDE_FORTSCHRITT.md) und [GEBAEUDE_KRITIK.md](GEBAEUDE_KRITIK.md).

| Datei | Aufgabe |
|---|---|
| `schale.py` | gemeinsame Formen: Rippen, Schalen, Rollen, Wege, Geländer, Stromanschluss, Warenfluss |
| `gebaeude14` bis `gebaeude21` | die Gebäude der zweiten Runde; Farm, Wohnmodul, Koksofen, Ölpumpe und Forschungsstation liegen in den älteren Ordnern |
| `grund.py` | Fundament aus Gestein, das dem Grundriss folgt und in den Boden reicht |
| `fern.py` | Fernmodelle aus einfachen Körpern |
| `bewegung.py` | bewegte Teile mit Drehpunkt, Achse und Bahn |
| `spiel.py` | baut ein Modell für das Spiel: `blender --background --factory-startup --python spiel.py -- <Art> <Ordner> <Atlasgröße>` |
| `mechanik.py` | prüft, ob jedes bewegte Teil über seine ganze Runde an Antrieb oder Führung bleibt: `python mechanik.py [Ordner] [Arten …]`; das Bild dazu macht `node aufnahme.mjs mechanik` (Gebäude durchsichtig, bewegte Teile farbig) |
| `spiel_paket.py` | packt alles und legt es im Spielordner ab: `python spiel_paket.py <Spielordner> [Arten]` |
| `aufnahme.mjs` | Bilder und Prüfung: `node aufnahme.mjs <blatt, nah, fern, bewegung, film, reihe, umrisse, klotz, pruefen> [--dir=spiel] [--out=out/bilder] [Arten]` |
| `entwuerfe/` | Klotzentwürfe, aus denen die Formen ausgewählt wurden |

`pruefen` vergleicht nah und fern im Umschaltabstand und endet mit Fehlercode 1, wenn ein Fernmodell abweicht.

## Ergebnis

Die Form des Bohrers, seine blanken Kolben, die Leitungen an der Wartungsseite und der Glutbereich der Schmelze bleiben in beiden Echtzeitansichten erkennbar. Im Nahbild fallen die Unterschiede im Metallglanz und in den Kontaktschatten auf. Im Tal sind kantige Baumkronen, die sich wiederholenden Steine und das einfache Wasser die auffälligsten Grenzen dieses Entwurfs. Für IronFrontier bietet sich zuerst eine optimierte Version des Miners in Babylon.js an.

Die Testszene ist statisch. Sie enthält eine gestaltete Förderlinie samt Erz und Gussstrahl, Vegetation, einen Fluss, Felsen und eine entfernte Himmelskulisse. Die Maschinen laufen ohne Fabriksimulation. Für den Einsatz in einer großen Fabrik fehlen unter anderem Detailstufen, getrennte bewegliche Teile, der Abgleich der Anschlussmaße und Messungen mit vielen aktiven Maschinen. Das Labor lädt keine Spielstände. Der Hauptordner von IronFrontier wird nur für die frühere Spielaufnahme in der Vergleichsseite referenziert.

## Bilder

| Kamera | Blender 5.3.1 Cycles | Babylon.js 9.40.0 | Godot 4.8 |
|---|---|---|---|
| Förderlinie | [Cycles](out/cycles-hero.png) | [WebGL 2](out/babylon-hero.png) | [Forward+](out/godot-hero.png) |
| Miner | [Cycles](out/cycles-detail.png) | [WebGL 2](out/babylon-detail.png) | [Forward+](out/godot-detail.png) |
| Flusstal | [Cycles](out/cycles-valley.png) | [WebGL 2](out/babylon-valley.png) | [Forward+](out/godot-valley.png) |

Das gemeinsame Modell [valley.glb](valley.glb) hat 81.418.592 Bytes, 43 Materialien und 901.414 Dreiecke inklusive Instanzen und Umgebung. [views.json](views.json) legt die Kamerapositionen, Ziele, vertikalen Bildwinkel, Auflösung und Sonnenrichtung im rechtshändigen glTF-System fest. Blender importiert den Export für die Referenz erneut. Babylon und Godot lesen ihn zur Laufzeit. Alle drei Laufberichte enthalten die SHA-256-Prüfsumme der jeweils geladenen Datei.

## Lokale Stichprobe

Windows, NVIDIA GeForce RTX 5060 Laptop GPU, 1.280 × 720, je ein Lauf pro Renderer. Pro Blickwinkel liefen in beiden Echtzeitprogrammen 45 Bilder zum Aufwärmen und 90 Messbilder. Die PNG-Speicherung ist aus den Zeitfenstern ausgenommen. Cycles nutzte die GPU, 40 Samples und Entrauschung.

| Kamera | Babylon.js · Mittel pro Bild | Godot · Median / p95 | Cycles · Zeit für ein Bild |
|---|---:|---:|---:|
| Förderlinie | 2,47 ms | 5,14 / 6,33 ms | 7,46 s |
| Miner | 2,29 ms | 4,74 / 5,72 ms | 7,36 s |
| Flusstal | 2,54 ms | 5,22 / 6,59 ms | 7,38 s |

Die Messverfahren unterscheiden sich. Aus den Zahlen lässt sich keine Rangfolge der Engines oder Bildrate einer laufenden Spielwelt ableiten.

- [Babylon.js](out/babylon.json) lief in Edge ohne sichtbares Fenster mit WebGL 2, MSAA, FXAA, Bloom, HDR-Umgebungslicht und PCF-Schatten. Die Tabelle verwendet `mean_drained_ms`. An beiden Grenzen des 90-Bilder-Blocks wird ein Pixel synchron ausgelesen, damit noch ausstehende Renderarbeit berücksichtigt wird. Die ebenfalls protokollierten Mediane und p95 betreffen nur die Abstände der JavaScript-Callbacks. Der Browser kann mehrere Bilder vorab einreichen.
- [Godot](out/godot.json) lief mit Vulkan Forward+, TAA, SSAO, Glow und kaskadierten Schatten. Gemessen wurden die Zeitabstände zwischen `RenderingServer.frame_post_draw`-Signalen. Das p95 bezeichnet die Dauer, die 95 Prozent der Stichprobe höchstens benötigten. Es gibt keine explizite GPU-Synchronisation pro Einzelbild.
- [Cycles](out/cycles.json) umfasst den Renderaufruf einschließlich Entrauschung und Schreiben des PNG. Geometrie, Bildausschnitt und Sonne sind abgestimmt. Die Lichtberechnung, Farbkurven und Effekte der drei Programme unterscheiden sich. Cycles verwendet die glühenden Materialien als Lichtquelle. Die Echtzeitansichten ergänzen dafür ein lokales Licht im Ofen.

## Erneut auf diesem Rechner ausführen

Vorausgesetzt sind die installierten Programme und die vorhandenen Pakete des benachbarten Laborordners `babylon`. Die folgenden Befehle gehen vom Ordner `IronFrontier_Godot_Lab` aus. Die Programme ersetzen ausschließlich die zugehörigen Laborergebnisse. Für aufeinanderfolgende Messungen immer erst das Ende des vorherigen Prozesses abwarten.

```powershell
$blender = Join-Path $env:LOCALAPPDATA 'Programs\Blender\blender-5.3.1-windows-x64\blender.exe'
$env:OPTIX_CACHE_PATH = (New-Item -ItemType Directory -Force -Path .\designpilot\out\optix).FullName
& $blender --background --factory-startup --disable-autoexec --offline-mode --python-exit-code 1 --python .\designpilot\render.py -- build cycles
node .\designpilot\babylon.mjs
powershell.exe -NoProfile -File .\designpilot\run-godot.ps1
..\venv312\Scripts\python.exe -B .\designpilot\check.py
```

Der Aufruf mit `-- cycles` verwendet das vorhandene GLB. Mit `node .\designpilot\babylon.mjs --view` startet eine lokale interaktive Ansicht auf der ausgegebenen Loopback-Adresse. Die Tasten 1, 2 und 3 wechseln die Kameras. Strg+C beendet den Server. Für die fertige Vergleichsseite ist kein Server nötig. Der Renderer wird lokal ausgeführt. Die Lade- und Bildprüfungen in `check.py` verwenden Pillow und NumPy der vorhandenen Python-Umgebung.

## Quellen und Nutzung

- [Basalt rock outcrop on beach](https://sketchfab.com/3d-models/basalt-rock-outcrop-on-beach-7cfd1e2118c54a5da3dcb0e324eefec8) von **b_nealie** auf Sketchfab, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Am 23.12.2026 nach Lizenzprüfung über den angemeldeten Sketchfab-Zugang als GLB bezogen. Die fünf Scanteile wurden verbunden, auf rund 4,1 Prozent der ursprünglichen Dreiecke reduziert, skaliert, gedreht und mehrfach als Fels am Ufer und bei der Anlage eingesetzt. Bei Weitergabe des Modells oder der Bilder den Urheberhinweis, die Quelle, Lizenz und Änderungen beibehalten.
- Poly Haven, [CC0](https://polyhaven.com/license). [Rock Face 03](https://polyhaven.com/a/rock_face_03) von Dario Barresi und Rico Cilliers, [Rocky Terrain 02](https://polyhaven.com/a/rocky_terrain_02) von Amal Kumar, [Brown Mud 03](https://polyhaven.com/a/brown_mud_03), [Concrete Floor 02](https://polyhaven.com/a/concrete_floor_02) und [Bark Brown 02](https://polyhaven.com/a/bark_brown_02) von Rob Tuytel. Jeweils 1K-Diffus- und OpenGL-Normalkarten, abgerufen am 23.12.2026. [Dateiquellen und Urheber](assets/polyhaven.json). Das optionale Skript `materials.py` benötigt Internet und prüft die vom Anbieter veröffentlichten Dateiprüfsummen.
- [Industrial Sunset (Pure Sky)](https://polyhaven.com/a/industrial_sunset_puresky) von Sergej Majboroda und Jarod Guest, Poly Haven, CC0. Aus dem vorhandenen lokalen Laborbestand in `../shared/blender/cache/` für das Umgebungslicht.
- Maschinen, Gelände, Gras, Bäume und Himmelskulisse wurden für diesen Versuch mit Codex als Blender-Skripte erstellt. Gestaltungsgrundlage waren die im Projekt abgelegten IronFrontier-Vorlagen. Die neun Ansichten sind direkt aus den drei Renderern ausgegeben.
