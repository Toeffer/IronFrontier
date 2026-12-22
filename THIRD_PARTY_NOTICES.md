# Drittanbieter und eigene Arbeiten
Die Spielwelt, Gebäudemodelle, Materialfarben, Gelände- und Himmelstexturen, Beschilderung, Icons und Klangeffekte wurden prozedural für Iron Frontier erstellt. Die Oberfläche nutzt lokal verfügbare Systemschriften. Das ausgelieferte Spiel enthält keine Assets aus Satisfactory. Der frühere HTML-Prototyp unter legacy gehört zur Entwicklerübergabe und wird nicht ausgeliefert.

## Laufzeit
| Komponente | Herkunft / Lizenz |
|---|---|
| @babylonjs/core 8.26.0 | Babylon.js-Team, Apache License 2.0 |
| @babylonjs/loaders 8.26.0 | Babylon.js-Team, Apache License 2.0 (GLB-Import; identischer Lizenztext wie Core) |
| glslang JS/WASM | Khronos Group, aus dem Babylon-Paket, siehe dessen NOTICE |
| TWGSL JS/WASM | Babylon.js-Team, aus dem Babylon-Paket, siehe dessen NOTICE |
| Vite-Modul-Preload-Helfer | Vite-Team, MIT |

Der Build kopiert die unveränderten Lizenz- und NOTICE-Dateien aus den installierten Paketen nach `dist/licenses/`. Die Shader-Hilfsdateien liegen lokal unter `dist/assets/`.

## Entwicklung
Vite (MIT), TypeScript (Apache-2.0), ESLint (MIT), typescript-eslint (MIT), Vitest (MIT), Playwright (Apache-2.0) und @types/node (MIT) sind Entwicklungswerkzeuge. Das Lockfile dokumentiert die konkret aufgelösten Versionen. Das Release enthält das gebaute Spiel und die zugehörigen Lizenztexte.
