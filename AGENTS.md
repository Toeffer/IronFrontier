# Iron Frontier

## Maßgebliche Dokumente
Für die Weiterentwicklung gilt IRON_FRONTIER_MASTER_HANDOVER/MASTER_HANDOVER.md. Die Spezifikation des aktiven Releases liegt in IRON_FRONTIER_MASTER_HANDOVER/versions/; derzeit ist das V0.3_INDUSTRIAL_REVOLUTION.md.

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
