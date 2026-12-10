# Priorisierter Backlog
Maßgeblich ist IRON_FRONTIER_HANDOVER.md. Die lokalen Prüfungen und Zwischenstände sind im [Implementierungsstatus](IMPLEMENTATION_STATUS.md) dokumentiert.

1. **Hardwareabnahme** – Die 300er- und 1.000er-Fabrik in einem genehmigten sichtbaren Browser mit bestätigter RTX 5060 Laptop GPU messen. Einstieg in `src/app/measurement.ts` und `docs/PERFORMANCE.md`. Die vorliegenden Messungen stammen vom gewählten AMD-Adapter.
2. **Spielerabnahme** – Einen neuen Spieler ohne Eingriff bis zur Lieferung beobachten. Dauer, Irrwege, Rezeptverständnis und Produktionsdiagnose festhalten. Erst nach diesem Test Änderungen an den zentralen Balancewerten erwägen.
3. **Auslieferungsabnahme** – Den gebauten Ordner auf einem vom Eigentümer freigegebenen HTTPS-Origin prüfen. Offline-Neustart, Spielstand und optionale PWA-Installation dort bestätigen.

Optionale Erweiterungen aus Abschnitt 1 der Spezifikation bleiben nachrangig.
