# Iron Frontier

## Maßgebliche Dokumente
Für die Weiterentwicklung gilt IRON_FRONTIER_MASTER_HANDOVER/MASTER_HANDOVER.md. Die Spezifikation für V0.9 liegt in IRON_FRONTIER_MASTER_HANDOVER/versions/V0.9_PLANETARY_INFRASTRUCTURE.md.

docs/DECISIONS.md korrigiert und präzisiert den Plan anhand des Ist-Stands. Bei Widersprüchen hat es Vorrang vor den Plandokumenten.

IRON_FRONTIER_HANDOVER.md ist die historische MVP-Spezifikation. Sie dient nur als Regressionsmaßstab, nicht als Bauauftrag.

## Vor Änderungen
Git-Status, docs/IMPLEMENTATION_STATUS.md und docs/DECISIONS.md prüfen. Pakete des aktiven Releases in der Reihenfolge der Spezifikation umsetzen. Nach jedem Paket muss ein startbarer Build vorliegen. Committen und pushen nur nach Freigabe durch den Auftraggeber.

## Architekturregeln
- Simulation, Daten und Raster bleiben unabhängig von DOM, Uhr und Babylon.
- Material bewegt sich nur über atomare Commands oder deterministische Ticks.
- Lokale Assets und typisierte Module verwenden.
- Alte Spielstände müssen weiter laden. Die Dateien in tests/fixtures/saves nie ändern, nur ergänzen.

## Prüfung
Prüfen mit npm run typecheck, npm run lint, npm test, npm run build und npm run test:e2e. Vor einem Release zusätzlich npm run test:playthrough ausführen, dazu in desktop/ npm run package und danach npm run test:desktop, einmal ohne und einmal mit IRON_FRONTIER_DESKTOP_EXE auf das tragbare IronFrontier.exe. Der App-Test nutzt ein temporäres Profil; das echte Profil unter %APPDATA%\iron-frontier-desktop gehört dem Spieler.

Unter Windows Vitest mit großem Laufwerksbuchstaben starten (PowerShell oder `C:\...`). Aus Git Bash heraus (`/c/...`) meldet Vitest sonst „failed to find the current suite“.

tests/fixtures/saves/golden-10000-ticks.json hält das V0.2-Verhalten nach 10.000 Ticks fest. Schlägt der Goldtest fehl, hat sich altes Verhalten geändert; die Datei wird nicht angepasst.

npm run benchmark überschreibt docs/benchmark-*.json. Den Benchmark nur für eine gewollte Messung starten.

Ergebnisse, Entscheidungen und offene Abnahmen in docs/IMPLEMENTATION_STATUS.md, docs/DECISIONS.md und docs/RELEASE_NOTES.md nachtragen.

<!-- IF-BLENDER:BEGIN -->
## Blender und 3D-Assets

Bei Aufgaben zu Blender, GLB, Materialien oder Modellimport zuerst `IRON_FRONTIER_MASTER_HANDOVER/design/AI_TOOLCHAIN.md`, `IRON_FRONTIER_MASTER_HANDOVER/design/ASSET_CATALOG.md`, `docs/blender/IRON_FRONTIER.md` und `docs/blender/BLENDER_WORKFLOW.md` lesen. Beim Miner zusätzlich `docs/blender/MINER_PILOT.md` heranziehen. Die Aufträge in `docs/blender/AUFTRAEGE.md` sind Beispiele. Nur den beauftragten Schritt ausführen.

- Vor dem Schreiben Blender-Version, Zielszene, Dateipfad und aktiven Bearbeiter klären. Bei unbekannter Szene eine eigene Arbeitskopie nutzen. Kein paralleles Schreiben in dieselbe Szene, Datei oder denselben Exportordner.
- Aktuellen Code für Maße, Ports, Zustände und Interaktion prüfen. Animation, Vorschau, Instanzierung und prozeduralen Ersatz erhalten. Blender und MCP bleiben Entwicklungswerkzeuge. Das Spiel muss lokal und offline funktionieren.
- Herkunft und Nutzungsrechte jedes Fremdassets dokumentieren. Keine externen Uploads, kostenpflichtigen Dienste oder systemweiten Installationen ohne Auftrag. Keine fremden Skripte ungeprüft ausführen.
- Für reine Modell- und Exportaufträge Blender-Vorschau und Exportprüfung getrennt ausweisen. Bei Änderungen an Modellen im Spiel zusätzlich echte Spielaufnahmen und Messungen mit gleicher Szene vorlegen. Offene Prüfungen in der Übergabe nach `docs/blender/VORLAGEN.md` festhalten.
<!-- IF-BLENDER:END -->
