# Blender-Pilot: Gebäude als Skript

Status: **Pilot, nicht ins Spiel eingebunden.** Das Spiel zeichnet seine Gebäude weiter prozedural (`src/rendering/concept.ts`). GLB-Modelle im Spiel zu laden ist eine eigene Entscheidung (D-Eintrag, neue Abhängigkeit `@babylonjs/loaders`, Benchmark-Vergleich).

Die [Arbeitsaufträge](../../docs/blender/AUFTRAEGE.md) und das [Projektprofil](../../docs/blender/IRON_FRONTIER.md) verbinden diesen Skriptbau mit dem Spiel. Die folgenden Grenzen gelten für die Blender-Studie. Für die spätere Spielübernahme gelten zusätzlich die Budgets und Tests des jeweiligen Modells. Der [Miner](../../docs/blender/MINER_PILOT.md) ist der nächste geplante Vergleich.

## Idee

Jedes Gebäude ist ein Python-Skript in `buildings/`. Blender läuft ohne Oberfläche, baut daraus das Modell, prüft Budget und Grundfläche, exportiert eine `.glb` und rendert vier Vorschaubilder. Ein KI-Agent (Claude Code, Codex, Cline) ändert nur das Skript, sieht sich die Bilder an und bessert nach. Das Skript ist das Original; `out/` lässt sich jederzeit neu erzeugen.

## Aufruf

```
art\blender\build.cmd coke_oven              :: 1x1-Gebäude (4 x 4 m)
art\blender\build.cmd coke_oven --no-render  :: nur GLB + Prüfung
```

Ergebnis in `out\<name>\`: `<name>.glb` und `<name>_vorne|schraeg|hinten|oben.png`. Dauer etwa 10 s.
Exit-Code 1 bei Python-Fehlern oder verletzten Regeln (die Ausgabe nennt sie nach `[ifb] FEHLER:`).
Blender wird unter `%LOCALAPPDATA%\Programs\Blender\blender-5.3.1-windows-x64\` erwartet; anderer Pfad über die Umgebungsvariable `BLENDER`.

Bei einem vorhandenen 2×2-Gebäudeskript zusätzlich `--cells 2` für 8 × 8 m übergeben. Der Aufruf verwendet immer denselben Ausgabeordner pro Name. Prüfkandidaten vorher getrennt sichern. Für getrennte Revisionen den direkten Aufruf mit `--out` aus dem [Workflow](../../docs/blender/BLENDER_WORKFLOW.md) verwenden. Ohne vorhandenes HDRI kann der Vorschaulauf einen Download auslösen. Für eine reine Exportprüfung ohne Download `--no-render` wählen. Bei Fehlerstatus kann bereits eine GLB vorliegen. Diese gilt als fehlgeschlagener Versuch.

## Blender 3D-Qualitätsregeln

- Keine "rohen" Primitiven ohne Bevel-Modifier (mind. 2 Segmente) oder Subdivision Surface.
- Nutze echte Einheiten in Metern und prüfe Proportionen (z. B. Tischhöhe 0.75m, Stuhl 0.45m).
- Verwende niemals einfarbige Diffuse-Materialien: Nutze immer Principled BSDF mit prozeduraler Roughness- und Bump-Variation (Noise/Musgrave) oder PBR-Texturen von Poly Haven.
- Beleuchtung: Immer ein Poly-Haven-HDRI als World-Environment plus Drei-Punkt-Beleuchtung (Area Lights) und eine Kamera mit aktiviertem Depth of Field (Blende f/2.8 - f/5.6) einrichten.
- Pflicht-Loop: Nach jedem Bauschritt einen Viewport-Screenshot machen, selbstkritisch prüfen (Clipping, schwebende Teile, Lichtstimmung) und mindestens 2 Iterationen nachbessern.

So setzt `ifb.py` die Regeln um (gilt automatisch für jedes Gebäudeskript):

| Regel | Umsetzung |
|---|---|
| Bevel | `box()`/`cyl()` hängen jedem Teil einen Bevel-Modifier mit 2 Segmenten an (`bevel=0` = dünnste Kante 8 mm). |
| Meter | Spielkoordinaten in Metern; Referenzmaße im Spiel: Zelle 4 m, Stockwerk 4 m (D-73), Förderband-Oberkante 0,61 m, Spieler ~1,8 m. |
| Material | Principled BSDF in Palettenfarbe + Noise-Textur (fBM; Musgrave ist seit Blender 4.1 darin aufgegangen) auf Roughness und Bump. Die GLB bekommt nur die Grundwerte, weil glTF prozedurale Knoten nicht kennt. |
| Licht | HDRI `industrial_sunset_puresky` von Poly Haven (CC0, einmalig in `cache\`, MD5-geprüft), Key/Fill/Rim als Area Lights, Kamera f/4 mit Fokus auf Gebäudemitte. Nur für die Vorschau, nicht in der GLB. |
| Loop | Ohne Oberfläche gibt es keinen Viewport: die vier gerenderten PNGs ersetzen den Screenshot. Mindestens 2 Runden „bauen → alle Bilder ansehen → Fehler benennen → nachbessern“. |

## Regeln für Agenten

1. Nur `buildings\<name>.py` (und bei Bedarf `ifb.py`) ändern. Nach jeder Änderung die Geometrie mit `build.cmd <name>` oder dem direkten Blender-Aufruf prüfen. Mit `--no-render` ist nur die Zwischenprüfung möglich. Für die visuelle Abnahme müssen alle vier aktuellen PNGs in den beiden oben beschriebenen Runden geprüft werden. Fehlen Bilder oder Bildzugriff, die Sichtprüfung offen ausweisen und übergeben.
2. Teile nur über `box()`, `cyl()`, `base()`, `slab()` aus `ifb.py` bauen. Koordinaten wie im Spiel: Meter, y oben, +z = Vorderseite, Ursprung = Zellmitte am Boden. Positionen sind Mittelpunkte, wie in `concept.ts`.
3. Nur die Palette aus `ifb.PALETTE` (Frontier Industrial, `design/ARTWORK_HANDOVER.md`). Keine Texturen.
4. Budget: höchstens 10.000 Dreiecke pro Zelle und 6 Materialien (vorläufig; die Bevel-Regel kostet ~3,5x Dreiecke, fürs Spiel braucht es später eine LOD-Stufe); nichts ragt über die Grundfläche oder unter den Boden. Das Skript prüft das selbst.
5. Was das Spiel an festen Stellen erwartet, bleibt dort: Anschlüsse (`src/rendering/ports.ts`, `src/data/fluids.ts`), Glühflächen und Statuslicht (`concept.ts`, `animated.ts`). Steht im Kopf des Gebäudeskripts.
6. Bewegte Teile (Pressen, Rotoren, Glut) gehören nicht ins GLB; das Spiel animiert sie separat.
7. Blender 5.3 ist neuer als das Wissen vieler Modelle: bei API-Fehlern die Meldung lesen, nicht raten.

Lokale Modelle wie Qwen können Maßstab, Form, Details und Export in getrennten Schritten bearbeiten. Prüfe den Bildzugriff des jeweiligen Clients. Fehlt er, übernimmt ein bildfähiger Client oder ein Mensch die Sichtprüfung. Halte Revision, Bildpfade und Befunde in der [Übergabe](../../docs/blender/VORLAGEN.md) fest.

## Interaktiv: MCP for Blender (Claude Code)

Für Arbeit im laufenden Blender (Szene ansehen, Poly-Haven-Assets laden, Viewport prüfen) ist `mcp-for-blender` 2.6.7 eingerichtet (19.12.2026):

- Claude Code, Benutzer-Ebene: Server `blender` = `uvx mcp-for-blender==2.6.7` mit `DISABLE_TELEMETRY=true` und `BLENDERMCP_NO_UPDATE_CHECK=1`. Entfernen: `claude mcp remove blender -s user`.
- Blender-Add-on „MCP for Blender“ in `%APPDATA%\Blender Foundation\Blender\5.3\scripts\addons\blender_mcp.py`, aktiviert; Server startet beim Öffnen von Blender automatisch, nur auf `localhost:9876`. Poly Haven an, Sketchfab aus, Telemetrie-Zustimmung aus.
- Benutzung: Blender **mit Oberfläche** öffnen, dann in Claude Code arbeiten (Werkzeuge u. a. `get_scene_info`, `look`, `search_assets`, `import_asset`, `execute_blender_code`). Vorher speichern: `execute_blender_code` führt beliebigen Python-Code aus.
- Die Werkzeuge `generate_3d`, `generate_image`, `generate_video`, `render_cloud` gehen an kostenpflichtige Fremddienste und brauchen eigene Schlüssel; nicht eingerichtet.
- Sketchfab (offen): Im Sidebar-Panel „MCP for Blender“ aktivieren und den eigenen API-Key unter Edit → Preferences → Add-ons → MCP for Blender eintragen. Nur CC0/CC-BY-Modelle verwenden, CC-BY in `THIRD_PARTY_NOTICES.md` nennen.
- Was im Spiel landen soll, gehört trotzdem als Skript nach `buildings\`: im MCP ausprobieren, Ergebnis ins Gebäudeskript übertragen. Poly-Haven-Texturen wären der erste Bildinhalt in einer GLB; das vorher entscheiden (Dateigröße, Stil).

## Dateien

| Datei | Zweck |
|---|---|
| `ifb.py` | Palette, Bauteile, Zusammenfügen zu einem Mesh, Prüfung, GLB-Export, Vorschau-Render |
| `buildings/coke_oven.py` | Erstes Gebäude: überarbeiteter Koksofen |
| `build.cmd` | Startet Blender ohne Oberfläche für ein Gebäude |
| `out/`, `cache/` | Erzeugt bzw. heruntergeladen, nicht eingecheckt |

## Geprüft (19.12.2026)

- Koksofen mit Qualitätsregeln: 9.856 Dreiecke, 6 Materialien, 3,70 x 3,70 x 6,00 m, ein Mesh, Pivot am Boden; Rauheit pro Material in der GLB. Zwei Nachbesserungsrunden: Licht gedämpft, Rückseite (Druckmaschinenseite) ergänzt, Leiter verschlankt fürs Budget.
- GLB-Struktur: y oben, Türen bei glTF −z; Babylons glTF-Loader spiegelt z, also landen sie im Spiel vorne (+z). Im Spiel selbst geladen wurde die Datei **nicht**.
- Absichtlich zu breites Testgebäude bricht mit Exit-Code 1 und „ragt über die Grundfläche hinaus“ ab.
