# Priorisierter Backlog
Maßgeblich ist IRON_FRONTIER_HANDOVER.md. Die lokalen Prüfungen und Zwischenstände sind im [Implementierungsstatus](IMPLEMENTATION_STATUS.md) dokumentiert.

1. **Spielerabnahme** – Auf einem abgeschlossenen Spielstand die drei Folgeaufträge spielen lassen. Prüfen, ob Ausbauziele, Freischaltungen, Anschlüsse und Liefermengen verständlich sind. Für Änderungen an den zentralen Zielmengen die tatsächlich benötigte Spielzeit erfassen.
2. **Auslieferungsabnahme** – Den gebauten Ordner auf einem vom Eigentümer freigegebenen HTTPS-Origin prüfen. Offline-Neustart, Spielstand und optionale PWA-Installation dort bestätigen.
3. **Hardwareabnahme beim weiteren Fabrikausbau** – Die 300er- und 1.000er-Fabrik in einem genehmigten sichtbaren Browser mit bestätigter RTX 5060 Laptop GPU messen. Die bisherigen Werte stammen vom gewählten AMD-Adapter. Der Ablauf steht in [PERFORMANCE.md](PERFORMANCE.md).

Der Band-Zusammenführer ist seit 0.2.0 über Folgeaufträge verfügbar. Die übrigen optionalen Erweiterungen aus Abschnitt 1 der Spezifikation bleiben nachrangig.
