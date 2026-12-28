# Iron Frontier · Projektprofil für Blender

**Lokaler Abgleich vom 21.12.2026** · Grundlage ist das Startpaket vom 19.12.2026. Die Paketversion ist weiterhin 0.9.14. Im Arbeitsverzeichnis auf `main` ist V0.10 A bereits lokal geprüft (Commit `2cd6a89`). Für B liegen weitere lokale Änderungen vor. Beim Wiedereinstieg [Arbeitsstand](../v010/STAND.md), [Leistungsprotokoll](../PERFORMANCE.md) und `git status --short` erneut prüfen.

## Einstieg für Codex, Claude Code und lokales Qwen

1. Nur für eine beauftragte Blender-Aufgabe die [Projektregeln](../../AGENTS.md), den [allgemeinen Ablauf](BLENDER_WORKFLOW.md) und die [lokale Bauanleitung](../../art/blender/README.md) heranziehen. Die fünf Dateien in `docs/blender/` sind die Arbeitsfassung. Das entpackte Startpaket dient als Vergleich.
2. Genau einen [Auftrag](AUFTRAEGE.md) wählen. Für den Miner zuerst den [Pilotplan](MINER_PILOT.md) prüfen. Der nächste mögliche Schritt ist Auftrag 1 im Lesemodus. Installation, Erreichbarkeit von Blender, MCP und Poly Haven je Client separat belegen. Die Angaben aus dem lokalen Pilotbericht sind kein aktueller Verbindungstest.
3. Für einen schreibenden Auftrag die [Übergabe](VORLAGEN.md) je Asset und Revision führen. Bei Qwen pro Chat nur eine Teilaufgabe mit den nötigen Symbolen und einem Nachweis übergeben. Ohne Bildzugriff die vier Ansichten durch einen zweiten Bearbeiter beurteilen lassen. Ein Lesetest liefert nur einen Bericht.
4. Der Blender-Auftrag ändert weder die aktive V0.10-ID noch deren Nachweis. **B09 bleibt offen**, bis Browserleistung und Vergleich mit der V0.9.14-Referenz belegt sind. Die Referenz mit dem bisherigen Modell sichern. Den späteren GLB-Vergleich als getrennte Messreihe führen.

## Vorhandener Pilot und nächster Kandidat

| Bereich | Lokaler Befund und Konsequenz |
|---|---|
| Autorenwerkzeug | [Koksofen](../../art/blender/buildings/coke_oven.py) ist die vorhandene Skriptquelle. [ifb.py](../../art/blender/ifb.py) erzeugt das Modell im Hintergrund. Interaktive Szenen dienen als Studien. Für reproduzierbare Gebäude zählt das Python-Skript. |
| Export | Die lokale `art/blender/out/coke_oven/coke_oven.glb` enthält ein Mesh mit sechs Materialgruppen und 9.856 Dreiecken. Die Grundfläche misst 3,70 × 3,70 m bei 6,00 m Höhe. Die Datei wurde nur ausgelesen. Reimport, Spielansicht und GPU-Kosten wurden bei diesem Abgleich nicht geprüft. |
| Budget | Der Exporter erlaubt 10.000 Dreiecke je Zelle und sechs Materialien für die Studie. Der Asset-Katalog nennt für den Koksofen höchstens 4.000 Dreiecke. Der aktuelle Export braucht für dieses Ziel eine vereinfachte Fassung. Für den Miner gelten 3.000–4.000 Dreiecke insgesamt als Startziel und maximal fünf Körpermaterialien gemäß `tests/unit/referenz-models.test.ts`. |
| Spiel | `package.json` enthält `@babylonjs/core` 8.26.0. Ein GLB-Importpfad für Maschinen und `@babylonjs/loaders` fehlen im geprüften Stand. Der Koksofen ist eine Exportstudie. Der Miner ist der erste geplante **Vergleich im Spiel**. Ein Loader, der Modellwechsel und neue Abhängigkeiten erfordern einen eigenen Integrationsauftrag und eine dokumentierte Entscheidung. |

Pfade in Codeformat beziehen sich auf das Hauptverzeichnis des Spiels. Erzeugte Dateien in `art/blender/out/` und `cache/` sind lokale Arbeitsdaten. Sie gelangen nicht automatisch in den Build.

## Verbindliche Grundlagen

`AGENTS.md` und `CLAUDE.md` zuerst lesen. `docs/DECISIONS.md` hat bei Abweichungen Vorrang vor älteren Plantexten. Den aktuellen Stand in `docs/IMPLEMENTATION_STATUS.md` und die Reihenfolge im aktiven Releaseplan prüfen. Das Master-Handover ergänzt diese Regeln.

| Quelle im Projekt | Daraus übernehmen |
|---|---|
| `IRON_FRONTIER_MASTER_HANDOVER/design/AI_TOOLCHAIN.md` | Werkzeugfreigabe, visuelle Tests und Agentenwechsel |
| `IRON_FRONTIER_MASTER_HANDOVER/design/ASSET_CATALOG.md` | Maße, Metadaten und anfängliche Geometriebudgets |
| `IRON_FRONTIER_MASTER_HANDOVER/reference/ART_DIRECTION.md` | Silhouetten, Farben, Materialwirkung und Referenzbilder |
| `docs/DECISIONS.md`, insbesondere D-16, D-69, D-72, D-81 und D-82 | Historischer Blender-Stand, Modellstile, Interaktion, Bestandsgrenzen und Weltbeschreibung |
| `src/core/world-spec.ts`, `src/core/terrain.ts`, `src/data/catalog.ts`, `src/simulation/world.ts` | Maße der aktiven Welt, Zellgröße, Gebäude-ID, belegte Zellen und tatsächliche Anschlüsse |
| `src/rendering/concept.ts`, `factory.ts`, `animated.ts`, `pbr.ts` im selben Ordner | Modell, Platzierung, Vorschau, Instanzen, bewegliche Teile und Materialien |

**Entwurf für einen späteren Entscheidungseintrag.** Erst nach einem lokalen Nachweis mit Datum, Blender-Version und Prüfergebnis übernehmen. Die historische D-16 bleibt nachvollziehbar.

> Blender ist auf dem geprüften Entwicklungsrechner als optionales Autorenwerkzeug verfügbar. Der erste Importversuch betrifft den Miner im Konzeptstil. Die bestehende Darstellung bleibt als Rückfallweg erhalten. Ein Wechsel des Standards setzt einen dokumentierten Vergleich von Lesbarkeit, Bedienung, Offline-Verhalten und Laufzeitkosten voraus.

## Wiedererkennbarer Stil

Eine Maschine soll aus 20 bis 40 Metern an ihrer Form erkennbar sein. In der Nähe erklären Wartungsklappen, Anschlüsse und sichtbare Kraftübertragung ihre Funktion. Die Silhouette des Miners gehört dem Bohrturm, die des Schmelzers der Kammer mit Abzug, die des Konstruktors der offenen Presse. Jede Maschine bekommt zuerst ein dominantes Arbeitsorgan.

| Fläche | Referenzfarbe | Einsatz |
|---|---|---|
| Tragwerk | `#29343A` klassisch, `#3B4850` im PBR-Kit | Rahmen, feste Sockel und Kontrast hinter bewegten Teilen |
| Schutzblech | `#D88A2D` | Wartungshaube, Schutzbügel, klar begrenzte Paneele |
| Stahl | `#849398` | Wellen, Schienen und bearbeitete Kanten |
| Petrol | `#32666A` | Schaltschrank, Kabelanschluss und Servicebereich |
| Cyan / Prozesswärme | `#53CFD0` / `#FF9B42` | Kleine Betriebsdetails oder Hitze. Statuszeichen frei sichtbar lassen. |

Richtwert der Art Direction sind etwa 55–65 % dunkle Struktur und 20–35 % orange Schutzflächen. An Griffflächen und Kanten gezielt Abnutzung zeigen. Große ruhige Flächen erhalten. Die Palette ist ein Vorrat für verschiedene Modelle. Beim Miner höchstens fünf Körpermaterialien verwenden, zusätzliche Port- und Statusgruppen getrennt zählen.

## Technische Schnittstelle

- **Maße.** Eine Welteinheit entspricht einem Meter. Eine Zelle misst 4 × 4 m. Der Bezugspunkt der Maschine liegt am Boden in der Mitte ihrer Grundfläche. Prüfe bei größeren Gebäuden die Verschiebung zwischen Ankerzelle und Modellmitte.
- **Richtung.** In der Spielwelt liegt oben bei +Y. Der Miner gibt bei Rotation 0 nach +Z aus. Die vier Richtungen aus `directions` nach dem tatsächlichen Babylon-Import prüfen. Achsenumrechnung an einer zentralen Stelle dokumentieren. Jede Korrektur an einem einzelnen Modell braucht einen nachvollziehbaren Grund.
- **Band.** `beltTop` in `concept.ts` beträgt 0,61 m. Die ältere Konzeptzeichnung nennt andere Höhen. Prüfe die Oberkante der Rollen und den Lauf des Erzes getrennt von der geometrischen Mitte einer Austrittsöffnung.
- **Bedienung.** Vom üblichen Bedienabstand muss ein Strahl in 1,2 m Höhe das offene Modell treffen. Logische Belegung, Interaktion und Kollision bleiben unabhängig von Schmuckteilen.
- **Materialien.** Konzeptstil auf Medium und High nutzt PBR. Low und der klassische Stil verwenden das bisherige Standardmaterial. Das Profil für Materialtests beim Szenenstart einstellen. ORM belegt Rot mit Umgebungsverdeckung, Grün mit Rauheit und Blau mit Metallanteil. Die vorhandenen Kittexturen wiederholen sich einmal je 2 m.
- **Signale.** Lampen und Zeichen folgen dem aktuellen Maschinenzustand. Punkt, Dreieck, Kreuz und Strich müssen auch ohne Farberkennung unterscheidbar bleiben. Emission sparsam einsetzen. Die bestehende Beleuchtung ist die Vergleichsbasis.
- **Simulation.** Keine Mesh-ID im Spielstand, kein Materialfluss über Animationsereignisse, keine Abhängigkeit der Spiellogik von Kamera, Asset-Ladezeit, DOM oder Babylon. Alte Spielstände und der Goldtest bleiben unverändert.

## Vorschlag für den ersten Import

1. Einen lokalen Kandidaten mit stabiler Asset-ID vorbereiten. `package.json` enthält im geprüften Stand `@babylonjs/core` 8.26.0. Vor einer Integration den tatsächlichen Loaderbestand prüfen. Falls nötig, eine kompatible, gleich versionierte Variante von [Babylons Loadern](https://doc.babylonjs.com/features/featuresDeepDive/importers/glTF) ins lokale Build einbinden und Lizenzhinweise prüfen.
2. Einen abschaltbaren Versuch ausschließlich für `miner` im Konzeptstil auf Medium und High vorsehen. Der vorhandene Codepfad bleibt Standard, bis der Vergleich ausgewertet ist. Beim Laden und im Fehlerfall bleibt ein bedienbares prozedurales Modell sichtbar.
3. GLB einmal pro Szene laden, Knoten und Materialnamen prüfen und über einen typisierten Adapter zum bestehenden Vorlagensystem führen. Statische Teile nach Material bündeln. Keine eigene Datei, Textur oder Render-Schleife pro platzierter Maschine erzeugen.
4. Eine fertige Vorlage zwischen zwei Bildern austauschen. Das alte Modell erst ablösen, wenn alle Pflichtteile verfügbar sind. `FactoryView.sync` kann bei unveränderter Sicht und Weltrevision vorzeitig zurückkehren. Bereits sichtbare Instanzen und geklonte Bauvorschauen daher bei Vorlagenwechsel gezielt erneuern, ohne die Simulationsrevision zu ändern. Auswahl, Gebäude-ID, Schatten, Ports und Abbau erhalten. Verspätete Ergebnisse bei Weltwechsel, Abriss oder verlassener Region dürfen keine Instanzen zurückbringen.
5. Die Datei über das vorhandene Build-System in `dist` aufnehmen. `scripts/offline.mjs` erfasst die Build-Dateien für den Cache. Tatsächlich erzeugten Pfad, Offline-Neustart nach erfolgreicher Installation und gegebenenfalls das Desktop-Paket kontrollieren. Fehlende oder beschädigte Modelle in einer isolierten Testkopie simulieren.
6. Rücknahme durch Deaktivieren des Versuchs prüfen. Derselbe Spielstand muss dann ohne Migration und ohne verlorene Interaktionen funktionieren.

## Weitere Ausbauschritte

| Reihenfolge als Vorschlag | Wiederverwendbare Teile | Nachweis vor der nächsten Gruppe |
|---|---|---|
| 1 · [Miner](MINER_PILOT.md) | Rahmen, Wartungshaube, Bohrkopfkragen, Kabel, Schutzgitter | Funktionierender Auslass, eindeutige Bewegung und belastbarer Vergleich |
| 2 · Schmelzer, Konstruktor, Generator | Glutkammer, Presse, Schwungrad | Aktivität und Stillstand erkennbar, stabile Materialkosten |
| 3 · Lager, Verteiler und Zusammenführer | Türen, Füllstand, Pfeile, Portumrandung | Richtungen, Gegenstände und Durchsatz bleiben ablesbar |
| 4 · Landschaft | Felsgruppen, Gräser, Baumvarianten, Ufermodule | Gleiche Varianten an Abschnittsgrenzen, freie Bauflächen und Sichtachsen |
| 5 · Siedlungen | Fassaden, Fenster, Versorgungskästen | Wiederverwendung und gute Fernwirkung bei dichtem Ausbau |

## Anschluss an V0.10

- **A · Weltbezug.** Maße aus `world.spec` lesen. Die Bestandskarte bleibt 96 × 96. Zusätzlich die kontrollierte 512 × 512-Testwelt mit `testflat`, `testgrid` und Schema 26 verwenden. Die Testwelt ist kein Menüangebot. Modelloptionen dürfen kein neues Speicherformat erfordern.
- **B · Sichtbarkeit.** `GroundSections` verwaltet Bodenabschnitte. Maschinen folgen `RegionView` und `FactoryView.inView` über die vier Grundrissecken. Mehrzellige Anlagen an der Grenze genau einmal darstellen. Bei Hin- und Rückreise Instanzen freigeben und mit aktuellem Zustand neu erzeugen. Die gemeinsame Vorlage bleibt für andere Instanzen verfügbar. `?sections=reference` hält die Bodenabschnitte aktiv und belegt allein keine sichtbare Fabrik.
- **C bis E · Landschaft.** Studien sind separat möglich. Erst an die tatsächlich vorhandenen Höhen-, Wasser- und Biomabfragen anbinden. Varianten aus globaler Position und Weltbeschreibung ableiten. Übergänge, Bodenkontakt, freie Bauflächen und Sichtachsen nach erneutem Laden prüfen.
- **F bis H · Betrieb und Abnahme.** Förderzustände aus dem Spiel beziehen. Unbekannte Vorkommen dürfen bei Erkundung nicht durch die Darstellung verraten werden. Bei Übernahme den Vergleich in die [Integrationsprüfung](../v010/H.md) aufnehmen. Die [Releasefolge](../ANWEISUNG_V0.10.md) bleibt erhalten.

## Prüfungen bei einer Integration

Unter Windows im Projektverzeichnis in PowerShell mit großem Laufwerksbuchstaben arbeiten. Vor Bildläufen vorhandene Ergebnisse sichern oder in einer getrennten Arbeitskopie prüfen. Bei einer **Spielintegration** zuerst gezielt die betroffenen Pfade testen und anschließend die vollständige Projektprüfung ausführen.

```powershell
npm.cmd test -- tests/unit/referenz-models.test.ts tests/unit/concept-models.test.ts tests/integration/factory-sections.test.ts --maxWorkers=2
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test -- --maxWorkers=2
npm.cmd run build
npm.cmd run test:e2e -- tests/e2e/sections.spec.ts tests/e2e/referenz-machines.spec.ts tests/e2e/offline.spec.ts --output=.local/blender-e2e
npm.cmd run test:e2e
npm.cmd run test:baseline
npm.cmd run review
```

Die vorhandenen Tests prüfen den prozeduralen Bestand. Ergänze für den Versuch echte GLB-Fälle mit verzögertem Laden, Ausfall und Regionswechsel im Konzeptstil. `npm.cmd run review` erzeugt Aufnahmen und ein Manifest in `art/review/`. Die Bilder selbst vergleichen. Fehlende Miner-Ansichten gezielt ergänzen. `npm.cmd run benchmark` überschreibt Berichte und ist nur für eine beabsichtigte Messung in einer geeigneten Arbeitskopie vorgesehen.

Für Releases zusätzlich den vollständigen Ablauf in `AGENTS.md` einschließlich Durchspieltest und Desktop-Paket befolgen. Nur temporäre Testprofile verwenden. `tests/fixtures/saves/` und insbesondere `golden-10000-ticks.json` unverändert lassen. Ergebnisse im Projektstatus, Entscheidungen und Release-Hinweise entsprechend dem tatsächlichen Arbeitsumfang dokumentieren.
