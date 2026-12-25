# Miner, zweiter Entwurf

Stand 23.12.2026. Oxidrot, Gusseisen und Messing statt Orange, Graphit und Cyan. [Vergleich.html](Vergleich.html) zeigt alt und neu bei gleicher Kamera und gleichem Licht.

- Neu: Miner, Boden und Kies an der Anlage. Schmelze und Förderband haben nur eine andere Lack- und Lampenfarbe. Gelände, Bäume, Wasser und Felsen sind unverändert.
- Der Miner nutzt eine Zeichenfläche mit drei gebackenen Texturen (4096 × 4096: Farbe, Verdeckung/Rauheit/Metall, Normalen) in `textures/`. Lampen und Erz sind eigene Objekte.
- Das Modell ist statisch. Bohrer und Schwungrad sind noch nicht als bewegliche Teile getrennt, Detailstufen fehlen.

Aus dem Ordner `designpilot`:

```powershell
$blender = Join-Path $env:LOCALAPPDATA 'Programs\Blender\blender-5.3.1-windows-x64\blender.exe'
& $blender --background --factory-startup --disable-autoexec --offline-mode --python-exit-code 1 --python .\render.py -- build cycles --dir=miner2
node .\babylon.mjs --dir=miner2          # mit --view interaktiv
powershell.exe -NoProfile -File .\run-godot.ps1 -Dir miner2
..\..\venv312\Scripts\python.exe -B .\check.py miner2
```

Quellen und Lizenzen (Basaltscan CC BY 4.0, Poly Haven CC0) stehen in [../README.md](../README.md).
