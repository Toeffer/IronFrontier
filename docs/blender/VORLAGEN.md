# Vorlagen für 3D-Projekte

Für Iron Frontier zuerst [IRON_FRONTIER.md](IRON_FRONTIER.md) als Einstieg lesen. Den passenden Abschnitt in die Arbeitsdokumentation kopieren und die Felder ausfüllen. „Offen“ bezeichnet eine ausstehende Prüfung. „Entfällt“ braucht einen kurzen Grund. Dateipfade relativ zum Projekt angeben. Keine lokalen Zugangsdaten eintragen.

## A · Projektprofil

| Feld | Festlegung |
|---|---|
| Projekt, Zielplattform und Version | offen |
| Wo stehen die verbindlichen Projektregeln? | offen |
| Zielanwendung, Renderer und unterstützte Geräte | offen |
| Einheit, Hochachse, Vorwärtsrichtung und Ursprung | offen |
| Raster, Platzbedarf, Anschluss- und Kollisionsregeln | offen |
| Spielkamera, typischer Abstand, wichtigste Ansicht | offen |
| Bildreferenzen, Farben, Materialien und Signale | offen |
| Dreiecke, Materialien, Texturspeicher und Laufzeitbudget | offen |
| Bearbeitbare Quellen, Bibliothek, Exportordner, Laufzeitpfad | offen |
| Unterstützte Formate und lokal verfügbare Decoder | offen |
| Wer steuert die Animation? | offen |
| Welche Ersatzdarstellung funktioniert ohne das Asset? | offen |
| Testszene, Build, Prüfkommandos und Freigabe | offen |

### Iron Frontier · vorhandener Blender-Pilot

Der [lokale Exportablauf](BLENDER_WORKFLOW.md) verwendet Gebäudeskripte unter `art/blender/buildings/`. In der Übergabe den tatsächlichen Aufruf von `build.cmd` oder der Blender-CLI, das Ausgabeziel, den HDRI-Cache und den Status der Bildprüfung nennen.

## B · Arbeitsauftrag für ein Asset

**ID und Revision** · …  
**Gewünschte Wirkung aus der Hauptkamera** · …  
**Sichtbares Problem im bisherigen Modell** · …  
**Was muss unverändert funktionieren?** · …  
**Eingabe, Arbeitskopie und Ausgabe** · …  
**Auftrag endet nach** · Grobmodell / Export / Integration / Vergleich  
**Erfolgskriterien** · 1. … · 2. … · 3. …  
**Bearbeiter und nächste Übergabe** · …

### Metadaten des Exportkandidaten

Das folgende YAML ist eine Dokumentationsvorlage. Erst bei einem konkreten Bedarf ein maschinenlesbares Dateiformat im Projekt einführen. Unbekannte Werte bleiben bis zur Prüfung leer.

```yaml
assetId: null
revision: null
file: null
source: null
license: null
author: null
generatedBy: null
createdOrDownloaded: null
blenderVersion: null
exporterVersion: null
sourceCommit: null
sha256: null
units: null
coordinateSpace: null
footprint: null
pivot: null
portMapping: []
bounds:
  min: null
  max: null
triangleCount: null
materialIds: []
lods: []
animationClips: []
runtimeControlledParts: []
fallback: null
evidence: []
```

Bei `bounds` und `pivot` immer die Achsenreihenfolge und den Bezugsraum angeben. Bei `portMapping` pro Anschluss ID, Typ, Richtung, Position und zugehörige Zelle aufnehmen. Für `triangleCount` den gemessenen Export zählen. Zusätzliche Laufzeitteile im Bericht gesondert aufführen. Angaben zur KI-Unterstützung beschreiben den tatsächlichen Beitrag.

## C · Herkunft und Nutzungsrechte

Für jedes externe Modell, jede Textur, jedes HDRI und jede eingebundene Komponente eine Zeile anlegen. Bei Eigenarbeit die Quelldatei nennen.

| Datei oder ID | Autor und konkrete Quelle | Lizenz mit Link | Bezugsdatum | Änderungen | Erlaubte Verwendung und Nachweis |
|---|---|---|---|---|---|
| … | … | … | … | … | … |

- Bearbeitbare Quelle im Projekt weitergebbar · offen
- Weitergabe im fertigen Build abgedeckt · offen
- Verwendung in einer projektübergreifenden Bibliothek abgedeckt · offen
- Namensnennung und Ablageort im ausgelieferten Produkt · offen
- Ungeklärte Bestandteile und verfügbare Ersatzlösung · offen

## D · Vergleichsbericht

**Stand** · Datum, Branch, Commit, lokale Abweichungen, Revision A und B  
**Testsystem** · Gerät, GPU, Treiber, Betriebssystem, Browser oder Desktop-Version  
**Darstellung** · Backend, Auflösung, Skalierung, Grafikprofil, Modellstil  
**Szene** · Startwert, Testspielstand, Position, Blickrichtung, Sichtfeld, Tageszeit, Anzahl der Instanzen  
**Welt** · Breite, Tiefe, Generator und Version, Layout, Regelprofil, aktive Region und Bodenabschnitte  
**Verfahren** · Aufwärmzeit, Laufzeit, Messwerkzeug, Kamerafahrt, Anzahl Durchgänge

Pro Szene und Backend die Tabelle einmal kopieren. A ist die funktionierende Ausgangsversion. B ist der Kandidat.

| Kennzahl | A | B | Differenz B − A | Messquelle |
|---|---:|---:|---:|---|
| Dreiecke je Maschine einschließlich beweglicher Teile | offen | offen | offen | … |
| Materialgruppen je Körper | offen | offen | offen | … |
| Draw Calls der Szene | offen | offen | offen | … |
| Bildrate in FPS | offen | offen | offen | … |
| Bildzeit p95 in ms | offen | offen | offen | … |
| Build-Größe in Bytes | offen | offen | offen | … |
| Zeit bis zur bedienbaren Szene in ms | offen | offen | offen | … |

| Ansicht oder Test | Beleg A | Beleg B | Ergebnis und konkrete Beobachtung |
|---|---|---|---|
| Bedienhöhe und Anschluss | … | … | offen |
| Schräg von oben und aus der Ferne | … | … | offen |
| Tag und Nacht | … | … | offen |
| Betrieb und Stillstand | … | … | offen |
| Ungültige Platzierung, Abbau und Neuladen | … | … | offen |
| Offline und defekte Datei | … | … | offen |
| Regionswechsel, Rückkehr und verzögerter Import | … | … | offen |

**Visueller Gewinn** · …  
**Größtes verbleibendes Problem** · …  
**Empfehlung mit Begründung** · übernehmen / überarbeiten / zurückstellen  
**Rücknahme getestet durch** · …

## E · Übergabe zwischen Codex, Claude Code und Qwen

Für Iron Frontier beispielsweise `art/qa/<id>/<revision>/UEBERGABE.md` verwenden. Die Spielintegration und den Status des Releaseplans separat nachweisen.

```markdown
# Übergabe · <Asset-ID> · <Revision>

- Datum, Branch, Commit und Auftrag
- Abgeschlossener Arbeitsschritt und letzter startbarer Stand
- Geänderte Dateien, fremde Änderungen und unveränderte Schutzbereiche
- Aktive Blender-Datei, gespeicherte Revision, Szene und zuständiger Bearbeiter
- Schreibrolle freigegeben oder noch belegt
- Exportpfad, Prüfsumme und benötigte Werkzeugversionen
- Ausgeführte Befehle mit Ergebnis und Pfad zum Nachweis
- Nicht ausgeführte Prüfungen und Grund
- Bekannte Fehler, Auswirkungen und Rücknahme
- Nächste drei Aufgaben in Reihenfolge
- Erster konkreter Schritt für den nächsten Bearbeiter
```

Vor der Übergabe die Arbeitskopie speichern und laufende Exporte abschließen. Beim Wiedereinstieg prüfen, ob Git-Stand, Dateiname und Revision noch zusammenpassen. Eine offene Sitzung allein belegt keine Schreibfreigabe.
