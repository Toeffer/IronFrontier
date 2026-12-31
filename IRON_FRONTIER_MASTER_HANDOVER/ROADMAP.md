# Release-Roadmap — Iron Frontier

Die bisherige V0.2 ist bereits belegt. Gegenüber dem früheren Roadmap-Entwurf verschieben sich alle folgenden 0.x-Themen um eine Stelle. V0.10 ist eine Versionsnummer (Minor 10), keine Dezimalzahl. V1.0, V2.0 und V3.0 behalten ihre Bedeutung als große Zivilisationsziele. Keine Termine oder garantierten Entwicklungszeiten.

| Release | Schwerpunkt | Ausgang/Gate |
|---|---|---|
| [V0.1](versions/V0.1_MVP.md) | Historischer MVP | Erste automatisierte Eisen-/Kupferkette |
| [V0.2](versions/V0.2_BASELINE_AUDIT.md) | Bestehende größere Anpassung | Ist-Stand prüfen, Regression und Save-Fixture |
| [V0.3](versions/V0.3_INDUSTRIAL_REVOLUTION.md) | Industrialisierung + Vertical Slice | Stahl, Forschung, echte mehrstufige Produktion und Engpassanalyse |
| [V0.4](versions/V0.4_CHEMICAL_INDUSTRY.md) | Chemie und Flüssigkeiten | Funktionierende Öl-/Wasser-/Polymer-Ketten ohne Stoffverlust |
| [V0.5](versions/V0.5_ELECTRONICS.md) | Elektronik und Computer | Elektronikproduktion, Signale, erste Automatisierungsregeln |
| [V0.6](versions/V0.6_LOGISTICS.md) | Fahrzeuge und regionale Logistik | Zwei Regionen zuverlässig versorgen |
| [V0.7](versions/V0.7_ADVANCED_ENERGY.md) | Kernenergie und Materialien | Sicher beherrschbares Energiesystem und Materialkreisläufe |
| [V0.8](versions/V0.8_SETTLEMENTS.md) | Siedlungen und Zivilisation | Dauerhafte Nachfrage und stabile Versorgung |
| [V0.9](versions/V0.9_PLANETARY_INFRASTRUCTURE.md) | Planetare Infrastruktur | Regionskarte und konsistente aggregierte Warenströme |
| [V0.10](../docs/ANWEISUNG_V0.10.md) | Living World (seit D-81, 19.12.2026) | Zwei entfernte Betriebe auf einer 512 × 512-Karte mit realer Fracht und Überlandleitung |
| [Zivilisation](../docs/zivilisation/ENTWURF.md) | Regelprofil „Siedler als Kunden“ (D-100, Zweig `zivilisation`, seit 27.12.2026) | Fabrik versorgt Siedlung, Siedlung bringt die Fabrik voran: erster LKW mit Kanistern ohne geschenkte Waren; Spielerabnahme ausstehend |
| [1.x Space Age](versions/V0.10_SPACEFLIGHT.md) | Raumfahrt und orbitale Produktion (historischer Entwurf, früher V0.10) | Zuverlässige planetar-orbitale Lieferroute |
| [V1.0](versions/V1.0_PLANETARY_CIVILIZATION.md) | Abschluss planetare Zivilisation | Planetare Megaprojekte und vollständiges stabiles Spiel |
| [V2.0](versions/V2.0_STELLAR_CIVILIZATION.md) | Stellare Industrie | Mehrere Himmelskörper, Dyson-Schwarm, stellare Logistik |
| [V3.0](versions/V3.0_GALACTIC_CIVILIZATION.md) | Galaktische Industrie | Autonome Kolonien, Sternsysteme und galaktische Versorgung |

## Gemeinsames Release-Gate

Für jeden Release: vorherige Features regressionsgetestet, Save-Migration mit echten Fixtures oder dokumentiertem offenen Blocker, neues End-to-End-Spielziel durchspielbar, neue Daten validiert, Produktions- und Energieinvarianten geprüft, visuelle Screenshots mit nachvollziehbarem Szenario, Profiling-Protokoll getrennt nach CPU/GPU, statischer Produktionsbuild sowie Offline- und Import-/Export-Prüfung. Kein Release als abgeschlossen markieren, wenn ein P0-Gate nicht erfüllt oder ausdrücklich durch Auftraggeber freigegeben ist. Hardwareziele nur als gemessen bezeichnen, wenn auf entsprechender Hardware getestet. Keine Funktionalität aus späteren Releases als Abkürzung erzwingen.

## Arbeitsstrategie

V0.3 als nächstes konkret implementieren; danach je Release Spezifikation gegen aktuelle Daten und Playtests aktualisieren. V2.0/V3.0 intern in kleinere spielbare Milestones aufteilen; nicht auf einen einzigen Mega-Commit warten. Priorität zuerst Simulation, Migration und Spielspaß, parallel vertikale grafische Qualität; breite Asset-Produktion erst nach stabilen Ports, Maßeinheiten und Funktionen. Kein pauschales Umschreiben der bestehenden Engine.
