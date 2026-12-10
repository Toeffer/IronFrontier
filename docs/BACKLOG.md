# Priorisierter Backlog

Aktiv ist V0.3 ([Spezifikation](../IRON_FRONTIER_MASTER_HANDOVER/versions/V0.3_INDUSTRIAL_REVOLUTION.md), Abschnitt 7). [DECISIONS](DECISIONS.md) präzisiert und korrigiert den Plan. Den Stand je Paket zeigt [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md).

1. **Paket E, Elektromechanik:**
   - `industrial_electrics` mit Kabel, Spulen, Rotor, Stator und Motor; die Montageanlage steht seit Paket D (D-23).
   - `logistics_2` mit Band Mk2 (D-10).
   - Statistik mit 60-s- und 5-min-Fenster und ein einfacher Planer.
   - `industrial_mastery` und Phase C mit dem Abschlussziel.
2. **Paket F, Vertical Slice:** Modelle, UI und Audio, Warenanimation an 2×2-Ausgängen und am Lagerausgang, Screenshot-Set, Performance-Protokoll.
3. **Paket G, Abschluss:** Einführung, Abschlussziel, Balance nach Spieltest, Regression, Offline- und Release-Prüfung.

## Externe Abnahmen

Diese drei Prüfungen kann kein Coding-Agent selbst erledigen:
- **Menschlicher Spieltest von 0.2.0:** Gibt die Ausgangswerte für die V0.3-Balance; Erfassung nach [BALANCE_REPORT](BALANCE_REPORT.md).
- **Auslieferung über HTTPS:** Offline-Neustart, Spielstand und PWA-Installation auf einem vom Eigentümer freigegebenen Origin prüfen.
- **Messung auf der RTX 5060:** Ablauf siehe [PERFORMANCE](PERFORMANCE.md).
