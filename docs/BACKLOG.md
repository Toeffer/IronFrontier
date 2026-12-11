# Priorisierter Backlog

V0.3 ist mit 0.3.0 vollständig umgesetzt ([Spezifikation](../IRON_FRONTIER_MASTER_HANDOVER/versions/V0.3_INDUSTRIAL_REVOLUTION.md)). V0.3 ist am 11.12.2026 abgenommen. V0.4 ist in Arbeit, Paket A ist erledigt. [DECISIONS](DECISIONS.md) präzisiert und korrigiert den Plan. Den Stand zeigt [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md).

## 1. Externe Abnahmen von V0.3

Alle erledigt oder entfallen. V0.4 ist am 11.12.2026 freigegeben.
- **Menschlicher Spieltest:** am 11.12.2026 vom Auftraggeber als erfolgreich gemeldet. Spielzeiten je Phase wurden nicht erfasst (siehe [BALANCE_REPORT](BALANCE_REPORT.md)).
- **Messung auf der RTX 5060:** erledigt am 11.12.2026, siehe [PERFORMANCE](PERFORMANCE.md).
- **Auslieferung über HTTPS:** seit D-35 keine Abnahmebedingung mehr; nur noch nötig, falls das Browser-Release öffentlich ausgeliefert wird.

## 2. 0.3.x bei Bedarf

Der Spieltest ergab keinen Änderungsbedarf. Die Punkte kommen, sobald Spielzeiten oder Beobachtungen vorliegen.

1. **Balance:** Phase B und C hängen am Stahl, mit einem Stahlwerk sind es zusammen mindestens etwa 45 Minuten Maschinenzeit. Mengen von Phase C, Stabilitätstest und Forschungskosten anhand der gemessenen Zeiten anpassen (D-34).
2. **Leitfaden:** Wortlaut und Reihenfolge der Schritte nach den Beobachtungen im Spieltest (D-33). Klären, ob er das zweite Stahlwerk vorschlagen soll.
3. **Grafik, offene Punkte aus [VISUAL_REVIEW](VISUAL_REVIEW.md):**
   - Das rote Geistbild ist auf manchen Untergründen schwach.
   - Überlast sieht man am Modell nur an der Leuchte.
   - Ruhende Signalsäulen wirken fast weiß.
   - Der Lagerausgang hat keinen Pfeil am Modell.
   - Der Messhinweis verdeckt in Ansicht 09 die Fabrik.
4. **Leistung:** Die Draw Calls haben sich mit Paket F verdreifacht. Vor V0.4 auf der Zielhardware messen und Leuchten, Säulen und Warenformen bündeln, falls die 60 FPS dort nicht erreicht werden.

## 3. Desktop-App (D-35)

- **Programmsymbol:** eigenes `.ico` statt des Electron-Symbols.
- **Codesignatur:** ohne Signatur warnt Windows, auf fremden Firmenrechnern kann die IT die App sperren.
- **Updates und Installer:** bisher wird der ganze Ordner ersetzt; die Spielstände im Profil bleiben dabei erhalten.
- **Electron-Version:** 45.7.0 ist fest eingetragen; Sicherheitsupdates von Electron regelmäßig übernehmen.

## 4. P1 aus V0.3

Diese Punkte kommen nur, wenn der Spieltest einen echten Mehrwert zeigt:
- Fundamente (D-09).
- Weitere Rohstoffe, Rezepte und Forschungsknoten über den P0-Umfang hinaus.

## 5. V0.4 „Chemical Industry“

[Spezifikation](../IRON_FRONTIER_MASTER_HANDOVER/versions/V0.4_CHEMICAL_INDUSTRY.md). Stand nach Paket A:
- **Welt:** Öl und Wasser liegen laut Spezifikation in einer neuen erreichbaren Region. Die Welt ist bisher nicht erweitert (D-14). Eine deterministische Erweiterung mit Generator- oder Regionskennung muss alte Zellen und Gebäude unverändert lassen.
- **Footprints:** erledigt in Paket A. Die Spezifikation meint Meter; die drei Chemieanlagen werden 3 × 3 Zellen groß, Pumpen und Tank eine Zelle (D-36).
- **Fluidnetz:** Die Simulation ist in Paket A erledigt (D-38). Offen für Paket B: Pumpen an Vorkommen binden (`fluidAt` liefert noch nichts), Baubarkeit, Modelle, Netzstatus und die sichere Entleerung. Bis dahin würden Abriss und Rezeptwechsel Fluid verwerfen; im Spiel ist das nicht erreichbar, weil nichts davon baubar ist.
- **Statistik und Planer:** Sie lassen die sechs Fluidrezepte noch aus. Fluidraten in L/min folgen mit der Oberfläche in Paket B und C.
- **Spielstand:** Schema 7 mit Migration 6→7 ist erledigt. Neue Fixtures folgen, sobald Fluide im Spiel erreichbar sind. Die bestehenden Fixtures bleiben unverändert.
