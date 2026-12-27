# IronFrontier Godot Lab

Vergleichslabor Godot 4.8 ↔ Babylon.js 9.40.0 (bis 21.12.: 8.26.0) nach `IRON_FRONTIER_GODOT_TESTS.md` (G0–G6).
Das Labor ist eigenständig: IronFrontier wurde nur gelesen und nicht verändert.
Die Ergebnisse stehen in `results/`; der Bericht liegt im jüngsten Ergebnisordner (`BERICHT.md`).

## Aufbau

| Ordner | Inhalt |
|---|---|
| `tools/Godot/` | Portables Godot 4.8 (`_sc_`). Einstellungen und Exportvorlagen liegen in `editor_data/`, nicht in `%APPDATA%`. |
| `shared/` | Gemeinsame Quellen. Blender-Skripte (`blender/`), daraus gebaute GLBs (`assets/`), Weltgenerator `gen_world.py` → `world/world.json` (Seed 9146). `sync.py` kopiert beides in die Apps und vergleicht SHA-256 (`SHA256SUMS.txt`). |
| `godot/` | Godot-Projekt: Welt, Linie, Spieler, Licht, Benchmarkfeld, Tests (`tests/run_tests.gd`). |
| `babylon/` | Babylon-App (Vite + TS), gleiche Welt und Linie, Modi `play` / `shot` / `bench`. Dazu `tools/run.mjs` (Edge über Playwright) und `tools/godot-web.mjs` (Web-Export-Test). |
| `designpilot/` | Entwürfe der Gebäude, Bauteile und Fahrzeuge für das Spiel (Blender-Skripte, Prüfungen, Abnahmeseiten), siehe [designpilot/README.md](designpilot/README.md). |
| `builds/<lauf>/` | Godot-Exporte (Windows, Web). |
| `results/<lauf>/` | Logs, Bilder, Messdaten; Rohdaten bleiben erhalten. |

Koordinaten: Spielkoordinaten (x, y, z) → Blender (−x, −z, y) → glTF (−x, y, z).
Babylon zeigt damit genau die Spielkoordinaten. In Godot liegt ein Spielpunkt bei (−x, y, z), und es gilt `rotation.y = −r·π/2`.

## Git

Der Ordner ist mit dem Spiel-Repo [Toeffer/IronFrontier](https://github.com/Toeffer/IronFrontier) verbunden, Branch `designlabor`. Der Branch hat eine eigene Geschichte und wird nicht mit `main` zusammengeführt. Das Repo ist öffentlich.

- Hochladen: `git add -A`, `git commit -m "…"`, `git push`
- Nur das Labor holen: `git clone --single-branch --branch designlabor https://github.com/Toeffer/IronFrontier.git IronFrontier_Godot_Lab`, danach in `babylon/` einmal `npm ci`
- Nur das Spiel holen: `git clone --single-branch https://github.com/Toeffer/IronFrontier.git`

Nicht enthalten sind Programme, Bauergebnisse, die Talszenen `valley.glb` (bis 357 MB, GitHub nimmt höchstens 100 MB je Datei an), gebackene Zwischenbilder und die Prüfbilder in `out/`. Die Skripte erzeugen sie neu. Die vollständige Liste steht in `.gitignore`.

## Befehle (PowerShell, im Laborordner)

```powershell
shared\blender\build_assets.cmd [--only smelter] [--no-render]   # GLBs bauen (Blender 5.3.1 portabel)
python shared\gen_world.py; python shared\sync.py                # Welt erzeugen, in beide Apps kopieren + SHA-256 prüfen
.\run-tests.ps1 -RunId <id>                                      # G1/G2 automatisch (headless, ~6 s)
.\run-shots.ps1 -RunId <id>                                      # G3 Godot-Bilder
cd babylon; npm run build; node tools/run.mjs shots <id>         # G3 Babylon-Bilder (Edge, WebGPU)
python tools\pairs.py results\<id>\shots                         # Bildpaare + Luminanz
.\export-windows.ps1 -RunId <id>                                 # G4 Windows-Export
.\test-g4-offline.ps1 -Build builds\<id>\windows -RunId <id>     # G4 Kopie, offline starten, speichern/laden
.\run-bench.ps1 -Build builds\<id>\windows -RunId <id> [-Engine webgl2]  # G5 Messläufe (Fenster im Vordergrund!)
python tools\analyze_bench.py results\<id>\bench                 # G5 Auswertung (FPS, p95, > 50 ms, Median)
```

Spielen: `tools\Godot\Godot.exe --path godot` bzw. die exportierte `IronFrontierLab.exe`.
Tasten: WASD, Maus, Esc, E, O, P, T, R, F1–F5, N, 1/2/3, F9/F10.
Babylon: `cd babylon; node tools/run.mjs play`.
Spielstände des Labors liegen in `%APPDATA%\IronFrontierLab`, getrennt von IronFrontier.
