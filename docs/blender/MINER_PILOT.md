# Erster Modellvergleich · Miner

**Ziel** · Ein einzelner `miner` soll in der Ego-Perspektive als schwere Bohranlage wirken. Auf Entfernung sollen Arbeitsrichtung und Betriebszustand schnell erkennbar sein. Der Kleinminer `fuel_miner` bleibt unverändert.

**Ausgangslage** · Die bisherige Konzeptmaschine besteht aus einem statischen Rahmen sowie separatem Bohrgestänge und Getriebegehäuse. Für den ersten Versuch ersetzt Blender nur den statischen Körper. So lässt sich schon im ersten Vergleich erkennen, ob die neue Form im Spiel einen Vorteil bringt.

**Stand 21.12.2026** · Der [Koksofen](../../art/blender/buildings/coke_oven.py) demonstriert bereits den Export. Für den Miner gibt es bisher weder ein Gebäudeskript noch einen Import im Spiel. Die folgenden Punkte sind Arbeitsaufträge für einen späteren Versuch. Maßgeblich sind [Projektprofil](IRON_FRONTIER.md) und [lokale Bauanleitung](../../art/blender/README.md).

## 1. Referenz sichern

- [ ] Projektprofil und [Arbeitsablauf](BLENDER_WORKFLOW.md) lesen. Prüfen, ob die folgenden Werte noch mit dem lokalen Stand übereinstimmen.
- [ ] Als Ausgangspunkt [Referenzmaschinen](../../tests/e2e/referenz-machines.spec.ts) mit dem schreibgeschützten Spielstand `tests/fixtures/saves/v1-m7-running-factory.json` prüfen. Erz, Versorgung, Abtransport und tatsächlichen Betrieb belegen. Zusätzlich eine Testwelt mit Regionswechsel nach [B06](../../tests/e2e/sections.spec.ts) verwenden. Weltbeschreibung, Regelprofil, Position, Blickrichtung, Tageszeit und Grafikprofil in der [Prüfvorlage](VORLAGEN.md) festhalten.
- [ ] Vorher-Bilder für Front, Seite, schräge Draufsicht und Fernansicht sichern. Zusätzlich eine Aufnahme im Stillstand und eine bei Nacht erstellen. Keine vorhandene Fixture verändern.
- [ ] Festhalten, welche Teile aus `concept.ts`, `factory.ts` und `animated.ts` kommen. Die aktuelle Maschine bleibt als Vergleich verfügbar.

## 2. Den Bauraum in Blender festlegen

Alle Koordinaten in der Tabelle sind **lokale Spielkoordinaten in Metern nach der Importumrechnung**. In Blender die Z-Hochachse berücksichtigen. Achsen einmal mit einem asymmetrischen Prüfkörper kontrollieren.

| Bereich | Referenz aus dem Spiel | Umsetzung im ersten Entwurf |
|---|---|---|
| Grundfläche | X und Z jeweils −2 bis +2, Boden Y = 0 | Rahmen vollständig innerhalb der Zelle halten. Für Nachbarbauten Platz lassen. |
| Grundplatte | Bestehende Basisbreite 3,7 | Mit vier schweren Füßen und umlaufender Fase beginnen |
| Stützen | X und Z jeweils ±1,2 | Zwei offene Seiten mit diagonaler Verstrebung gestalten |
| Bohrgestänge | Zentrum (0 / 2,25 / 0), Länge 2,6, gekreuzte Profile 0,50 × 0,12 | Y = 0,95 bis 3,55. Außenradius der Drehhülle rund 0,257 m zuzüglich Spiel |
| Getriebe | Zentrum (0 / 3,95 / 0), Größe 2,3 × 0,6 × 2,2, Hub ±0,03 | Obersten Bewegungsbereich bis Y = 4,28 berücksichtigen |
| Statuslampe | Bezugspunkt (−1,2 / 3,8 / −1,2) | Lampe bei Y = 4,07 und Symbol bei Y = 4,54 freihalten. Antrieb bei Y = 3,9 berücksichtigen |
| Auswahl | Kragen um Y = 1,1, Zielhöhe Y = 1,2 | Aus allen vier Seiten eine erreichbare feste Trefferfläche erhalten |
| Auslass | Mittig nach +Z, Bandoberkante Y = 0,61 | Portmarkierung bei Z = 1,53 und Y = 1,02 sowie Erzmittelpunkt bei Y = 1,02 freihalten |

Vor dem Entwurf die Werte mit [Konzeptkörper](../../src/rendering/concept.ts), [bewegten Teilen](../../src/rendering/animated.ts), [Portpositionen](../../src/rendering/ports.ts) und [Vorlagen](../../src/rendering/factory.ts) vergleichen. Die Bohrführung darf die vorgesehene Lagerstelle umschließen. Das Gestänge darf beim Drehen keine sichtbaren Verkleidungen durchschneiden.

## 3. Gestalten und exportieren

**Entwurf A** · Dunkler, unten breiter Rahmen. Seitlich versetzter petrolfarbener Schaltschrank. Zwei kurze Leitungen führen in eine Halterung unterhalb des Getriebes. Eine orange Wartungsklappe kennzeichnet die zugängliche Seite. Der vordere Rahmen bildet eine klare Öffnung für das Erz.

**Entwurf B** · Gleiche Anker und Materialien. Ein seitlicher Schutzbügel ersetzt eine Diagonalstrebe. Das erlaubt einen direkten Vergleich der Sicht auf den Bohrer. Nur ausarbeiten, wenn die erste Variante zu geschlossen wirkt.

Das geplante Skript `art/blender/buildings/miner.py` verwendet die Helfer aus [ifb.py](../../art/blender/ifb.py) und `run("miner", build)`. Die folgende Tabelle unterscheidet Arbeitsnamen und Export. `run` wählt **alle** Objekte aus, wandelt sie in Meshes um und vereinigt sie. Alle Hilfskörper deshalb in einer getrennten Prüfszene halten oder vor der Rückkehr aus `build()` entfernen. Ausblenden allein ist keine verlässliche Exportauswahl.

| Arbeitsname | Zweck | Export A |
|---|---|---|
| `miner` | Bodenmitte und gemeinsame Transformation | Ein zusammengeführtes Mesh |
| `IF_Miner_Frame` | Füße, Träger und feststehende Führung | Geometrie im Mesh `miner` |
| `IF_Miner_Service` | Klappe, Schaltschrank, Kabel und Lüftung | Geometrie im Mesh `miner` |
| `REF_Drill`, `REF_Housing` | Platz für die vorhandenen bewegten Teile | Nein |
| `REF_Lamp`, `REF_Belt`, `REF_Cell` | Prüfung von Sicht und Anschlüssen | Nein |
| `REF_Camera`, `REF_Light` | Blender-Ansichten | Nein |

Die Arbeitsnamen sind keine zusätzlich erforderlichen GLB-Knoten. Keine bestehenden Maschinen-IDs umbenennen. Große Fasen als Geometrie, kleine Nieten und Gitter nach Sichtprüfung als Oberflächendetail umsetzen. Einen ersten Kandidaten ohne zusätzliche externe Texturen erzeugen. Das bestehende Materialkit anhand stabiler Slotnamen wie `IF_graphite` zuordnen. Die prozeduralen Vorschauoberflächen werden beim Export abgeschaltet.

**Startbudget aus dem Asset-Katalog** · Etwa 3.000–4.000 Dreiecke für den Miner als Ganzes. Beim Zählen GLB und vorhandene bewegliche Teile getrennt und zusammen ausweisen. Höchstens fünf Körpermaterialien verwenden. Die Skriptprüfung mit 10.000 Dreiecken je Zelle und sechs Materialien genügt dafür allein nicht. Tatsächliche Draw Calls inklusive Lampen und Ports messen. Diese Zielwerte sind keine bereits erzielten Ergebnisse.

**Nach dem Export** · GLB validieren, wieder importieren und gegen das Arbeitsmodell prüfen. Keine doppelte Haube, kein stehender zweiter Bohrer und keine im GLB fest eingebaute Statusleuchte. Ein späterer Austausch der beweglichen Teile benötigt eine eigene Variante mit passenden Drehpunkten und genau einem aktiven Darstellungsweg.

## 4. Abnahme im Spiel

Jede Zeile zunächst mit der bestehenden Maschine und danach mit dem Kandidaten prüfen. Ein Band liegt in der angegebenen Nachbarzelle, vom Miner weg orientiert. Am Anschluss von oben und auf Bandhöhe kontrollieren, ob die Übergabe lückenlos aussieht.

| Rotation | Zielrichtung | Bandzelle relativ zum Miner | Erz gelangt aufs Band | Auslass sichtbar | Bedienung mit E |
|---|---|---|---|---|---|
| 0 | +Z | (0, +1) | offen | offen | offen |
| 1 | +X | (+1, 0) | offen | offen | offen |
| 2 | −Z | (0, −1) | offen | offen | offen |
| 3 | −X | (−1, 0) | offen | offen | offen |

| Test | Erwartetes Ergebnis |
|---|---|
| Bauvorschau, drehen, setzen, entfernen | Vorschau stimmt mit Endposition überein. Nach Entfernung bleiben keine Teile zurück. |
| Betrieb und Pause | Genau ein Bohrer dreht sich im Betrieb. Pause stoppt den Fortschritt. Das Gehäuse folgt der bestehenden Bewegung. |
| Strom unterbrochen, Abtransport blockiert, wieder gestartet | Bewegung und Statuszeichen entsprechen jeweils der bisherigen Maschine. Keine falsche Betriebsanzeige. |
| Tag und Nacht, Ego und schräge Draufsicht | Bohrer, Öffnung und Status sind erkennbar. Aus 20 und 40 m bleibt die Silhouette lesbar. |
| Low, Medium, High und klassischer Stil | Nach Szenenneustart erscheint nur in den vorgesehenen Profilen der Kandidat. |
| Verzögertes Laden, defekte Datei, Offline-Neustart | Prozedurales Modell bleibt im Fehlerfall bedienbar. Eine gültige lokale Datei funktioniert nach dem Caching offline. |
| Alter Spielstand, Speichern und Neuladen | Identische Platzierung und Anschlüsse. Die grafische Option erzeugt keine neue Spielstandpflicht. |
| Mehrere Miner und erneuter Szenenaufbau | Keine Vervielfachung der Vorlagen, keine verwaisten Lampen oder zusätzlichen Gehäuse |
| B05/B06 · Wechsel zwischen Werk und Nordregion | Eine Instanz je sichtbarem Miner. Bei Rückkehr stimmen Status, Ausrichtung, Schatten und Auswahl. Freigabe am tatsächlichen Maschinenmesh prüfen, separat von den Bodenzählern. |
| Rückkehr während eines laufenden Imports | Nach Abriss, Weltwechsel oder erneutem Laden erscheinen keine alten Instanzen. Verzögert geladene Vorlagen erreichen auch schon sichtbare Miner und die Bauvorschau. |

## 5. Vergleich und Entscheidung

1. Zwei Szenen nutzen. Eine einzelne Maschine zeigt Sicht- und Anschlussfehler. Eine bestückte Produktionslinie zeigt die Kosten vieler Instanzen. Für beide Varianten je Szene dieselbe Anzahl Maschinen verwenden.
2. Gerät, Backend, Auflösung, Profil, Kamerafahrt und Tageszeit fixieren. Nach gleicher Aufwärmzeit drei Läufe je Variante aufnehmen. Falls verfügbar WebGL 2 und WebGPU getrennt prüfen. Fehlende Hardware als offene Prüfung kennzeichnen.
3. Pro Lauf die mittlere Bildrate, das 95. Perzentil der Bildzeit und die Draw Calls dokumentieren. Pro Kennzahl den Median der drei Läufe vergleichen. Bildzeit in Millisekunden und Dateigröße in Bytes angeben. Bei fehlender Messung keine Null einsetzen.
4. Eine Bildpaarung mit gleichem Ausschnitt vorlegen. In einem Satz benennen, welche Funktion sich besser oder schlechter ablesen lässt. Die Prüfergebnisse samt Dateipfaden in der Vorlage erfassen.
5. **Übernahme empfehlen**, wenn Bedienung, Auslass, Animation, Rückfallweg und Spielstand funktionieren, ein visueller Gewinn sichtbar ist und die Projektbudgets eingehalten werden. **Überarbeiten**, wenn die Form überzeugt, aber einzelne Kriterien scheitern. **Zurückstellen**, wenn der Gewinn aus der Spielkamera nicht erkennbar ist oder wesentliche Messungen fehlen.

Die Empfehlung schaltet keinen Standard um. Die [Übergabe](VORLAGEN.md) beispielsweise in `art/qa/miner/<revision>/UEBERGABE.md` ablegen. Für die nächste Maschine zuerst die wiederverwendbaren Bauteile und die verbliebenen Probleme aus diesem Vergleich festhalten.
