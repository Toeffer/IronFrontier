# Iron Frontier Desktop

Dünne Electron-Hülle um das Browser-Release in `../dist`. Die Desktop-App ist laut D-35 Hauptplattform. Kein Installer, kein Auto-Update.

**Portable Version bauen**
1. Im Hauptordner `npm run build` ausführen (erzeugt `dist/`).
2. In `desktop` `npm run package` ausführen.
3. Ergebnis: `desktop\out\IronFrontier-win32-x64\IronFrontier.exe`. Den ganzen Ordner `IronFrontier-win32-x64` weitergeben, nicht nur die `.exe`.

**Entwicklung**
- `desktop\start.cmd` doppelklicken (installiert beim ersten Mal Electron).

**Prüfen**
- Einstellungen → Diagnose: aktive Grafik (soll NVIDIA/RTX sein).
- Esc aus Baukatalog und Station.
- Speichern, App schließen, wieder öffnen, Fortsetzen.

**Speicherstände**
Die Electron-App hat ein eigenes Profil unter `%APPDATA%\iron-frontier-desktop`, getrennt von den Browser-Speichern. Der Ordnername muss gleich bleiben, damit `start.cmd` und die portable `.exe` dieselben Spielstände nutzen. Übertragen per JSON-Export/Import im Spiel.

**Automatischer Test**
- `npm run test:desktop` im Hauptordner startet die Dev-Hülle mit einem temporären Profil. Die echten Spielstände werden nicht benutzt.
- Gegen die portable Version: `$env:IRON_FRONTIER_DESKTOP_EXE='…\desktop\out\IronFrontier-win32-x64\IronFrontier.exe'` setzen, dann `npm run test:desktop`.
