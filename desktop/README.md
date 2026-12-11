# Iron Frontier Desktop (Prototyp)

Dünne Electron-Hülle um das Browser-Release in `../dist`. Status: Prototyp; die Desktop-App ist laut D-35 Hauptplattform. Kein Installer, kein Auto-Update.

**Voraussetzungen**
1. Im Hauptordner `npm run build` ausführen (erzeugt `dist/`).
2. `desktop\start.cmd` doppelklicken (installiert beim ersten Mal Electron).

**Prüfen**
- Einstellungen → Diagnose: aktive Grafik (soll NVIDIA/RTX sein).
- Esc aus Baukatalog und Station.
- Speichern, App schließen, wieder öffnen, Fortsetzen.

**Speicherstände**
Die Electron-App hat ein eigenes Profil unter `%APPDATA%\iron-frontier-desktop`, getrennt von den Browser-Speichern. Übertragen per JSON-Export/Import im Spiel.
