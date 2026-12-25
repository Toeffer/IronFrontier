# Babylon-Update 8.26.0 → 9.40.0 (22.12.2026)

- `@babylonjs/core` und `@babylonjs/loaders` 9.40.0 (npm „latest“), exakt gepinnt. Die alten package.json/package-lock.json liegen als `*.8.26` hier.
- `tsc --noEmit` ohne Fehler, keine Codeänderung an der App nötig.
- Build: 1 min 50 s statt 8 s, Bundle 7,8 MB statt 5,7 MB (dist 9,2 MB).
- G3-Bilder (headless, WebGPU, RTX 5060): alle fünf pixelgleich zu 8.26 (`results/g3-4`), mittlere Abweichung 0,0. Die Kalibrierung (LIGHT_SCALE) bleibt gültig.
- Nicht wiederholt: G5-Messläufe. Die Zahlen in `results/g5-final/BERICHT.md` gelten für 8.26.0.
  Neu messen: `.\run-bench.ps1 -Build builds\g5b\windows -RunId <id> -Apps babylon` (~16 min, Fenster im Vordergrund).
