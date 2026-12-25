# G6 – Aufwandstest (21.12.2026)

Aufgaben: Haubenfarbe ändern, ein Licht verschieben, in beiden Apps neu importieren.
Zeiten sind Wandzeit der Werkzeuge (`timings_change.json`); dazu kommt die Bearbeitungszeit für je eine Quelltextzeile.

| Schritt | Werkzeug | Zeit |
|---|---|---|
| Haube der Schmelze (Ring unter dem Kamin) orange → graphit, 1 Zeile in `shared/blender/assets.py` | Editor | 1 Zeile |
| Schmelze-GLB neu bauen (Blender headless, ohne Vorschau) | `build_assets.cmd --only smelter --no-render` | 2,0 s |
| Kopieren + SHA-256-Vergleich in beide Apps | `shared/sync.py` | 1,0 s |
| Godot-Reimport | `Godot_console --headless --import` | 3,1 s |
| Babylon-Build | `npm run build` | 8,9 s |
| Zweite Arbeitslampe x 188 → 192 m, 1 Zeile in `shared/gen_world.py` | Editor | 1 Zeile |
| world.json neu erzeugen | `gen_world.py` | 1,3 s |
| Kopieren + SHA-256 | `sync.py` | 2,2 s |
| Godot | keine Aktion: Daten-JSON wird zur Laufzeit gelesen, nicht importiert | 0 s |
| Babylon-Build | `npm run build` | 8,6 s |

Kontrolle per Bild (`shots/02_linie_daemmerung_pair.jpg`): In beiden Apps ist der Ring dunkel und die zweite Lampe steht 4 m weiter hinter dem Kamin.
Danach wurde alles zurückgesetzt, neu gebaut, synchronisiert und importiert. Die Godot-Tests liefen erneut grün (Lauf `t4-after-g6`, 14/14).

Befunde:

- **Materialgrenze greift.** Der erste Versuch (Haube „petrol“) brach mit `FEHLER smelter: 7 Materialien > 6` ab, wegen der Qualitätsregel in `ifb.py`. Eine neue Farbe braucht also entweder einen vorhandenen Palettenwert oder eine bewusste Ausnahme. Achtung: Die GLB wird *vor* der Prüfung geschrieben; nach einem Fehler liegt eine ungeprüfte Datei in `shared/assets` (sync erst nach grünem Build).
- **Blender-Export ist nicht bytegleich.** Zwei Builds derselben Quelle haben identisches glTF-JSON, aber leicht abweichende Binärdaten bei gleicher Länge. Der SHA-256-Vergleich sichert deshalb „beide Apps haben dieselbe Datei“, nicht „gleiche Quelle ⇒ gleiche Datei“.
- **Godot und Babylon brauchen nach einer Asset-Änderung ähnlich wenig.** Godot reimportiert in 3 s, Babylon baut in 9 s neu; im Dev-Server (`npm run dev`) entfiele der Build. Kein Schritt braucht den Godot-Editor. Bei Lichtänderungen braucht Godot gar nichts, weil `world.json` zur Laufzeit gelesen wird.
- Gesamt pro Änderung ≈ 15 s Werkzeugzeit plus eine Zeile Quelltext. Der Engpass ist nicht die Engine, sondern die Blender-Quelle (Materialbudget, Palette).
