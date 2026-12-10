# Priorisierter Backlog

Aktiv ist V0.3 ([Spezifikation](../IRON_FRONTIER_MASTER_HANDOVER/versions/V0.3_INDUSTRIAL_REVOLUTION.md), Abschnitt 7). [DECISIONS](DECISIONS.md) präzisiert und korrigiert den Plan. Den Stand je Paket zeigt [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md).

1. **Paket D, Industrialisierung:**
   - Stahlwerk mit Schlackeausgang freischalten. Simulation und Daten stehen seit Paket B, Forschung seit Paket C; es fehlen Modell, Bauvorschau und Warenanimation für 2×2.
   - Kabelnetz mit Kohlegenerator (D-11).
   - Phase B.
   - Akzeptanz: Stau, Blackout und Schwarzstart sind getestet.
2. **Paket E, Elektromechanik:**
   - Assembler und Motorenkette.
   - Band Mk2 (D-10).
   - Statistik mit 60-s- und 5-min-Fenster und ein einfacher Planer.
3. **Paket F, Vertical Slice:** Modelle, UI und Audio, Screenshot-Set, Performance-Protokoll.
4. **Paket G, Abschluss:** Einführung, Abschlussziel, Balance nach Spieltest, Regression, Offline- und Release-Prüfung.

## Externe Abnahmen

Diese drei Prüfungen kann kein Coding-Agent selbst erledigen:
- **Menschlicher Spieltest von 0.2.0:** Gibt die Ausgangswerte für die V0.3-Balance; Erfassung nach [BALANCE_REPORT](BALANCE_REPORT.md).
- **Auslieferung über HTTPS:** Offline-Neustart, Spielstand und PWA-Installation auf einem vom Eigentümer freigegebenen Origin prüfen.
- **Messung auf der RTX 5060:** Ablauf siehe [PERFORMANCE](PERFORMANCE.md).
