# Iron Frontier — Master-Handover für Codex & Claude Code

**Planungsstand:** 10.12.2026 · **Nächster Release:** V0.3 Industrial Revolution · **Ziel:** Zivilisationsstufen 0–3.

## 1. Auftrag und Ausgangslage

Iron Frontier ist ein eigenständiges First-Person-Fabrikspiel für Desktop-Browser, das sich langfristig von einem kleinen Industrieposten zu einer planetaren, stellaren und galaktischen Zivilisationssimulation entwickelt. Der aktuelle MVP ist laut Auftraggeber spielbar und schnell durchgespielt; eine erste größere Anpassung trägt bereits V0.2. Das Repository wurde am 10.12.2026 auditiert: V0.2 ist Version 0.2.0 (Commit `cf860f3`). Die Featurematrix steht in `docs/IMPLEMENTATION_STATUS.md`. Verbindliche Korrekturen und Präzisierungen dieses Plans stehen in `docs/DECISIONS.md` und gehen den Plandokumenten vor. **V0.2 niemals überschreiben, zurücksetzen oder als leer behandeln**. V0.3 ist die nächste Zielversion. Alle späteren Spezifikationen sind geplante Releases, keine Implementierungsnachweise.

## 2. Start für den Coding-Agenten

1. Lies dieses Dokument, `docs/DECISIONS.md`, `ROADMAP.md`, `design/MASTER_GAME_DESIGN.md`, `design/SIMULATION_ARCHITECTURE.md`, `versions/V0.2_BASELINE_AUDIT.md` und `versions/V0.3_INDUSTRIAL_REVOLUTION.md` vollständig. Ziehe die übrigen Designdokumente für betroffene Systeme heran.
2. Prüfe Repository, vorhandene AGENTS.md/CLAUDE.md, Branch, Git-Status, package.json, Datenmodelle, Save-Schema, Renderer, Test- und Build-Befehle. Erhalte sämtliche Nutzeränderungen. Führe zulässige Baseline-Tests aus. Keine Neuinitialisierung eines funktionierenden Spiels.
3. Pflege `docs/IMPLEMENTATION_STATUS.md`, `docs/DECISIONS.md`, `docs/PERFORMANCE.md`, `docs/BALANCE_REPORT.md` und `docs/RELEASE_NOTES.md`. Alle fünf existieren seit dem Audit vom 10.12.2026. Der V0.2-Ist-Zustand ist dort mit Codepfaden und Testbelegen dokumentiert.
4. Beginne V0.3 mit einem kleinen Architektur- und Datenrefactoring, das durch Regressionstests abgesichert ist. Danach grafischer Vertical Slice und vollständige Spielschleife über drei industrielle Phasen. Arbeitspakete einzeln integrieren, jeweils startbaren Build erhalten.
5. Implementiere ausschließlich den aktiven Release und notwendige Vorarbeiten. Spätere Dateien dienen als Orientierung, nicht als Auftrag, alles sofort zu bauen. V0.4 erst nach V0.3-Abnahme und neuer Freigabe. Bei begrenzter Ausführungszeit sauberen Zwischenstand dokumentieren.
6. Erstelle echten Code, Assets und Tests, nicht nur weitere Konzepte. Verifiziere Build und Gameplay im Browser, wenn verfügbar; protokolliere fehlende Berechtigungen oder Hardware. Keine erfundenen Testresultate. Keine kostenpflichtigen Dienste, Deployments oder systemweiten Installationen ohne Freigabe.

## 3. Rangfolge und Abweichungen

- Nutzeranforderungen und vorhandene Projektrichtlinien haben Vorrang. Dieser Master setzt die neue Release-Reihenfolge und langfristige Ausrichtung.
- Das jeweilige Versionsdokument ist für neue Anforderungen des aktiven Releases maßgeblich; die gemeinsamen Designdokumente definieren Verträge und Standards. Bei Konflikten mit dem laufenden V0.2 zunächst tatsächliches Verhalten und Spielstandkompatibilität erfassen; Entscheidung mit Begründung dokumentieren. Keine stillen Breaking Changes.
- `reference/IRON_FRONTIER_HANDOVER.md` und `reference/IRON_FRONTIER_MVP_SPEC.md` sind historische MVP-Spezifikationen, nicht Aufträge zum Neubau. Dort genannte Dokumentversion 1.0 ist **nicht** Spielrelease V1.0. `reference/ART_DIRECTION.md` gilt weiterhin für den visuellen Stil, soweit Maße und Schnittstellen zur implementierten Welt passen. Konzeptbilder sind visuelle Ziele, keine maßstäblichen Baupläne. Der alte HTML-Prototyp ist nur Referenz.
- P0 = Release-Pflicht, P1 = optional erst nach P0; spätere Mechaniken sind nicht Bestandteil früherer Releases. Alle neuen Zahlen sind vorgeschlagene Balance-/Designstartwerte, keine gemessenen Tatsachen. Dokumentiere Anpassungen und Gründe in zentralen Daten statt verstreuten Konstanten.

## 4. Produktprinzipien

- Fabrikbau in 3D-Ego-Perspektive bleibt die Identität; spätere Kartenansichten ergänzen, ersetzen ihn nicht. Wechsel zwischen Maßstäben soll bestehende Werke relevant halten.
- Jede neue Technologie löst ein konkretes Problem, eröffnet einen neuen Rohstoff, eine Logistikoption oder ein Produktionsverfahren; Forschung nicht ausschließlich über Wartezeiten oder immer höhere Mengen.
- Drei ineinandergreifende Schleifen: erkunden → erschließen → automatisieren; messen → Engpass lösen → ausbauen; versorgen → Zivilisation entwickeln → Megaprojekt realisieren.
- Kein harter Neustart beim Wechsel der Zivilisationsstufe, keine unnötigen Grind-Wände, kein obligatorischer Kampf oder Hunger-Timer. Versorgung und Energie erzeugen Herausforderungen, aber ein Mangel muss behebbar bleiben.
- Singleplayer, lokale Spielstände, TypeScript/Babylon.js/Vite, bevorzugt WebGPU mit WebGL 2 als vollständigem funktionalen Fallback. CPU-Simulation unabhängig vom Rendering, Offline-Browser/PWA als Ziel. Kein Backend, keine Telemetrie, keine fremden Originalspiel-Assets. Nutzung auf Firmenrechner nur im erlaubten Rahmen.

## 5. Paketnavigation

| Datei | Zweck |
|---|---|
| `ROADMAP.md` | Release-Reihenfolge, Gates und Abhängigkeiten |
| `design/MASTER_GAME_DESIGN.md` | Vision, Spielschleifen, Spielerführung und Balance |
| `design/TECHNOLOGY_TREE.md` | Forschungsmodell und Fortschrittsgraph |
| `design/RESOURCE_CATALOG.md` | Ressourcen/Items mit stabilen IDs und Freischaltversion |
| `design/PRODUCTION_CHAINS.md` | Konkrete Rezepte V0.3, spätere Stoffströme und Planungsregeln |
| `design/SIMULATION_ARCHITECTURE.md` | Datenverträge, Tick-Reihenfolge, Skalierung, Migration, Tests |
| `design/CIVILIZATION_SYSTEM.md` | Zivilisationsstufen, Versorgung, Nachfrage und Megaprojekte |
| `design/ASSET_CATALOG.md` | Art-Pipeline, Port-/LOD-Konventionen, Assetbedarf je Release |
| `design/AI_TOOLCHAIN.md` | Coding-Agenten, Blender, GLB, visuelle Tests und Agentenübergabe |
| `versions/` | Eigenständige Release-Spezifikationen von V0.1 bis V3.0 |
| `reference/` | Bestehende MVP- und Art-Direction-Dateien sowie Konzeptbild |

## 6. Startprompt (kopieren)

```text
Du bist Lead Game Developer, Systems Designer und Technical Artist für Iron Frontier.
Lies MASTER_HANDOVER.md und die darin genannten Pflichtdokumente vollständig. Der existierende Spielstand der Entwicklung ist V0.3 Industrial Revolution als Version 0.3.0. Alle Pakete A bis G sind erledigt. Abgenommen ist V0.3 erst nach dem menschlichen Spieltest, der Messung auf der RTX 5060 und der Auslieferung über HTTPS. V0.4 beginnt erst nach dieser Abnahme und einer neuen Freigabe; bis dahin gelten die 0.3.x-Punkte aus docs/BACKLOG.md. Prüfe nur, ob Git-Stand und Tests noch dem Stand in docs/IMPLEMENTATION_STATUS.md entsprechen, und beachte docs/DECISIONS.md. Erhalte vorhandene Funktionen, Nutzeränderungen und kompatible Spielstände. Setze anschließend die offenen Punkte in der Reihenfolge von docs/BACKLOG.md um. Nutze das Master Game Design und die spätere Roadmap zur Sicherung sinnvoller Schnittstellen, implementiere aber keine späteren Releases vorzeitig. Baue einen grafischen Vertical Slice mit funktionierenden Maschinen nach ART_DIRECTION.md. Liefere ausführbaren Code, reale Assets, Tests, dokumentierte Migration und einen lauffähigen Browserbuild. Führe die verfügbaren Tests aus, dokumentiere tatsächliche Ergebnisse, bekannte Fehler und nächste Aufgaben. Keine Neuinitialisierung eines funktionierenden Projekts, keine stillen Datenverluste, keine erfundenen Messungen. Beende jeden Arbeitsschritt in einem testbaren Zustand. Mach mit dem nächsten offenen Paket aus docs/IMPLEMENTATION_STATUS.md weiter, statt einen weiteren allgemeinen Plan zu schreiben.
```
