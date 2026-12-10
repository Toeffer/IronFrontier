# Priorisierter Backlog

Aktiv ist V0.3 ([Spezifikation](../IRON_FRONTIER_MASTER_HANDOVER/versions/V0.3_INDUSTRIAL_REVOLUTION.md), Abschnitt 7). [DECISIONS](DECISIONS.md) präzisiert und korrigiert den Plan. Den Stand je Paket zeigt [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md).

1. **Paket B, Datenmodell:**
   - Rezepte und Gebäude mit mehreren Ein- und Ausgängen.
   - Gebäude mit 2 × 2 Zellen, Ports je Zelle und Seite, 4 Drehungen.
   - Schema 3 mit Migrationskette 1→2→3 und versionierte Vorkommen (D-03, D-12).
   - Akzeptanz: Beide Fixtures laden verlustfrei, 10.000 Ticks bleiben deterministisch, und alle bisherigen Tests bleiben grün.
2. **Paket C, Rohstoffe:**
   - Kohle- und Kalkfelder, zusätzliche Eisen- und Kupferfelder (D-04).
   - Scanner, Lagerausgang mit Filter (D-07), monotone Freischaltungen (D-05).
   - Akzeptanz: Die mechanische Phase ist ohne Sackgasse durchspielbar.
3. **Paket D, Industrialisierung:**
   - Koksofen, Stahlwerk mit Schlackeausgang.
   - Kabelnetz mit Kohlegenerator (D-11).
   - Forschungslabor und Forschungsgraph.
   - Akzeptanz: Stau, Blackout und Schwarzstart sind getestet.
4. **Paket E, Elektromechanik:**
   - Assembler und Motorenkette.
   - Band Mk2 (D-10).
   - Statistik mit 60-s- und 5-min-Fenster und ein einfacher Planer.
5. **Paket F, Vertical Slice:** Modelle, UI und Audio, Screenshot-Set, Performance-Protokoll.
6. **Paket G, Abschluss:** Einführung, Abschlussziel, Balance nach Spieltest, Regression, Offline- und Release-Prüfung.

## Externe Abnahmen

Diese drei Prüfungen kann kein Coding-Agent selbst erledigen:
- **Menschlicher Spieltest von 0.2.0:** Gibt die Ausgangswerte für die V0.3-Balance; Erfassung nach [BALANCE_REPORT](BALANCE_REPORT.md).
- **Auslieferung über HTTPS:** Offline-Neustart, Spielstand und PWA-Installation auf einem vom Eigentümer freigegebenen Origin prüfen.
- **Messung auf der RTX 5060:** Ablauf siehe [PERFORMANCE](PERFORMANCE.md).
