# Kopierfertige Aufträge für Codex, Claude Code und lokales Qwen

Jeweils einen Block im lokalen Projektordner verwenden. Für Iron Frontier zuerst das [Projektprofil](IRON_FRONTIER.md) lesen. Für Qwen jeweils nur eine Teilaufgabe auswählen und das Ergebnis in die [Übergabe](VORLAGEN.md) aufnehmen. Für einen unabhängigen Vergleich kann beispielsweise Codex die Form bauen und Claude Code das Ergebnis begutachten.

## 1 · Verbindung und Projektstand prüfen

```text
Prüfe Iron Frontier im Lesemodus. Lies AGENTS.md, CLAUDE.md sowie die dort
genannten Projektregeln und Blender-Dokumente, beginnend bei
docs/blender/IRON_FRONTIER.md. Ermittle Git-Status, Version,
bestehende Assetpfade, Modellstile und den tatsächlich verfügbaren GLB-Import.
Prüfe die lokale Blender-Version und die MCP-Verbindung dieses Clients.
Lies über Blender nur Szene, Dateinamen und Objektzahl. Prüfe, ob die
Poly-Haven-Werkzeuge angeboten werden. Lade nichts herunter. Starte keine
Blender-Vorschau, da diese ein fehlendes HDRI nachladen kann.
Vergleiche die aktuellen Miner-Maße und Anschlüsse mit MINER_PILOT.md.
Nenne je Punkt den Nachweis, jede Abweichung und den nächsten sinnvollen
Schritt. Keine Dateien ändern, keine Installation und keine Veröffentlichung.
```

## 2 · Maßhaltigen Entwurf in Blender erstellen

```text
Erstelle im Rahmen der Projektregeln den ersten statischen Miner-Entwurf
aus docs/blender/MINER_PILOT.md. Nutze art/blender/buildings/coke_oven.py
als Beispiel für das neue Skript art/blender/buildings/miner.py.
Nutze die Helfer aus art/blender/ifb.py. Erzeuge in build() ausschließlich
den statischen Körper. Rufe run("miner", build) außerhalb von build() in
einem separaten Blender-Prozess auf. Bewahre alle anderen Szenen.
Lies Maße, Materialfarben, Anschlüsse und Bewegungsräume im aktuellen Code.
Baue eine markante offene Bohranlage mit massiven Füßen, schrägen Streben,
Wartungsblech, Schaltschrank, Kabeln und sichtbarer Bohrführung.
Zeige Bohrer, Haube, Band und Lampen nur in einer separaten Prüfszene.
Prüfe alle vier Seiten und liefere Ansichten aus Bedienhöhe, schräg von
oben und aus 20 m Entfernung. Kennzeichne die Bilder als Blender-Vorschau.
Qwen kann als Client für getrennte Schritte eingesetzt werden: zuerst
Form und Maßstab, danach Detailgestaltung und zuletzt Exportprüfung.
Halte Eingabe, Ergebnis und offene Punkte jeder Stufe fest. Wenn der
eingesetzte Client Bilder nicht ansehen kann,
lasse die Vorschauen von einem bildfähigen Client oder einem Menschen prüfen;
behaupte keine Sichtprüfung und dokumentiere die offene Abnahme.
Speichere die bearbeitbare Quelle und dokumentiere die Übergabe.
Prüfe vor art/blender/build.cmd miner den HDRI-Cache gemäß
docs/blender/BLENDER_WORKFLOW.md. Bei fehlendem HDRI nutze --no-render
und weise die Bildprüfung als offen aus.
Ohne erreichbares Blender keine Renderings behaupten.
Keine Spielintegration, keine fremden Downloads, kein Commit oder Push.
```

## 3 · Wiederholbaren Export aufbauen

```text
Nimm art/blender/buildings/miner.py als Quelle. Nutze für beide Exporte
den direkten Blender-Aufruf aus docs/blender/BLENDER_WORKFLOW.md mit
$name = 'miner' und je einer freien Revision für --out, zum Beispiel
art/blender/out/miner/r003 und r004. build.cmd hat ein festes Ziel.
Ändere ifb.py nur, wenn ein belegter Fehler oder eine konkrete fehlende
Funktion es erfordert.
Die GLB darf nur den statischen Körper enthalten.
Prüfe Achsen, Bodenmitte, Größe, Material-IDs, Dreiecke und Pflichtknoten.
Prüfe vor dem Build art/blender/cache/: ifb.py lädt das Poly Haven HDRI
bei fehlendem Cache. Führe keinen Build aus, der dadurch ungefragt einen
Download auslösen kann. Exportiere zweimal in getrennte Revisionspfade und
vergleiche die Ergebnisse.
Nutze den lokalen glTF Validator, falls vorhanden, und dokumentiere offene
Validierungsschritte. Reimportiere die GLB in eine eigene leere Prüfszene.
Liefere den tatsächlichen PowerShell-Aufruf, die GLB, die Quellenangaben
und die ausgefüllten Metadaten nach docs/blender/VORLAGEN.md.
Spielcode unverändert lassen. Keine externen Uploads oder Commits.
```

## 4 · GLB-Versuch im Spiel integrieren und vergleichen

```text
Dieser Auftrag gilt nur, wenn die Spielintegration ausdrücklich separat
beauftragt wurde. Prüfe den aktuellen Loaderbestand und dokumentiere
die Entscheidung zum Importweg vor der Umsetzung.
Arbeite danach gemäß docs/blender/IRON_FRONTIER.md und MINER_PILOT.md.
Erfasse vorab Referenzbilder und reale Messwerte. Behalte den bisherigen
Standard und beschränke den abschaltbaren Versuch auf miner im Konzeptstil
Medium/High. Erhalte prozedurales Fallback, Portlogik, Bohrgestänge, Gehäuse
und Lampen. Verhindere doppelte Darstellung und teste GLB-Fehler sowie
verspätetes Laden. Prüfe Bauvorschau, vier Rotationen, Tag/Nacht, Betrieb,
Stau, Stromausfall, Offline-Neustart, Regionswechsel und Rücknahme.
Vergleiche A und B unter gleichen Bedingungen und dokumentiere reale
Bild- und Leistungsmesswerte samt offenen Hardwaretests. Schütze B09 und
seine Referenz. Lasse Simulation, Spielstandformat und Fixtures unverändert.
Nutze gemeinsame Vorlagen und einen typisierten Adapter. Liefere einen
startbaren Build und die Ergebnisse der Projektprüfungen.
Keine Veröffentlichung, kein Commit und kein Push.
```

## 5 · Unabhängige Prüfung durch den zweiten Client

```text
Prüfe die letzte Miner-Übergabe im Lesemodus. Vergleiche den tatsächlichen
Diff, die Exportdaten und die Bildpaare mit dem lokalen Projektstand.
Achte auf Achsenspiegelung, den Erzlauf, verdeckte Statuszeichen, doppelte
bewegte Teile, Auswahl in 1,2 m Höhe, zusätzlich erzeugte Materialien
und verspätete Ladevorgänge. Prüfe, ob A und B gleich aufgenommen wurden.
Ordne Befunde nach Auswirkung auf Spielbarkeit, Bildqualität und Leistung.
Nenne je Befund die Fundstelle, einen reproduzierbaren Prüfschritt und
eine konkrete Korrektur. Trenne belegte Fehler von offenen Prüfungen.
Keine Dateien oder Blender-Szenen ändern. Abschließend eine begründete
Empfehlung zur Übernahme, Überarbeitung oder Zurückstellung geben.
```

## 6 · Aus geprüften Komponenten weitere Maschinen ableiten

```text
Nutze die tatsächlich abgenommenen Bauteile des Miners für genau eine
weitere Maschine aus dem aktiven Arbeitsauftrag. Ermittle zuerst deren
Ports, Silhouette, Bewegungsraum und Materialbudget im aktuellen Code.
Übernimm nur passende Bauteile in die gemeinsame Bibliothek. Schlage
für die funktionstypische Baugruppe zwei kleine Formvarianten vor und
baue die besser lesbare als isolierten Entwurf. Dokumentiere, was sich
wiederverwenden ließ und was maschinenspezifisch bleiben muss.
Keine weiteren Maschinen automatisch migrieren. Keine Veröffentlichung.
```

## 7 · Landschaftsvarianten für die lebendige Welt

```text
Lies docs/blender/IRON_FRONTIER.md, den aktuellen Stand der Weltentwicklung
und docs/ANWEISUNG_V0.10.md.
Erstelle als reine Blender-Studie eine Felsgruppe mit drei unterschiedlichen
Silhouetten für einen bereits vorgesehenen Landschaftstyp. Nutze feste
Startwerte, gemeinsame Materialien und eine vereinfachte Fernansicht.
Vergleiche die Objekte neben einem 4-m-Raster, einer Maschine und einer
freien Baufläche. Dokumentiere Maße, Bodenkontakt, Dreiecke, Sichtwirkung
und die Parameter zur Wiederholung. Kennzeichne alle Ansichten als Studie.
Weltgenerator, Lagerstätten, Kollisionsregeln und Spielstände unverändert
lassen. Keine externe Generierung, kein Commit oder Push.
```

## 8 · Neues Projekt vorbereiten

```text
Lies die bestehenden Regeln dieses Projekts. Nutze BLENDER_WORKFLOW.md
und Abschnitt A aus VORLAGEN.md, um ein projektspezifisches 3D-Profil
anzulegen. Leite Maße, Zielplattform, Kamera, Materialmodell, Laufzeitpfade
und Prüfkommandos aus dem tatsächlichen Projekt ab. Kennzeichne ungeklärte
Werte. Wähle ein einziges repräsentatives Testobjekt und beschreibe den
kleinsten sinnvollen Importtest. Übernimm aus anderen Projekten nur klar
freigegebene Bauteile. Keine Spielregeln oder Maße aus Iron Frontier erben.
```
