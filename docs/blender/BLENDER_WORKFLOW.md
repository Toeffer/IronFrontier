# Blender mit Codex und Claude Code

**Wiederverwendbarer Arbeitsablauf für 3D-Projekte** · Ausgabe 1.0 · 19.12.2026

Ziel ist ein Modell, das ein zweiter Bearbeiter aus den Quellen erneut exportieren, in der Zielanwendung prüfen und bei Bedarf zurücknehmen kann. Für jedes Projekt legt ein kurzes Projektprofil Maßstab, Stil und Abnahmekriterien fest. Die [Vorlagen](VORLAGEN.md) enthalten dafür ein leeres Profil. Für Iron Frontier gelten zusätzlich die projektspezifischen [Spielregeln und Blender-Anschlusswerte](IRON_FRONTIER.md); dieses Dokument ist der Einstieg für Codex, Claude Code und andere Clients.

## 1. Den richtigen Zugang wählen

| Aufgabe | Empfohlener Zugang | Erster Nachweis |
|---|---|---|
| Proportionen beurteilen, Kamera einstellen, Materialien abstimmen | Blender über MCP in einer Arbeitskopie | Ansichten aus der richtigen Szene |
| Wiederkehrende Bauteile erzeugen | Geometrieknoten oder ein lokales `bpy`-Skript | Zweite Variante aus denselben Parametern |
| Export, Bestandsprüfung, Vorschaubilder | Blender im Hintergrund mit versioniertem Skript | Neu erzeugte Datei, Prozessstatus und Prüfbericht |
| Qualität und Kosten im Spiel prüfen | Lokaler Build der Zielanwendung | Reproduzierbare Szene und Messwerte |
| Unabhängige Prüfung | Zweiter Client liest Export und Bericht | Befunde mit Datei, Ansicht und Reproduktionsschritt |

Ein Client kann alle Schritte nacheinander erledigen. Übergib die Schreibrolle ausdrücklich, wenn du zwischen Codex und Claude Code wechselst. Bei einem reinen Review reichen der GLB-Export und die Vergleichsbilder.

## 2. Verbindung prüfen

Im Projektordner unter Windows mit PowerShell ausführen. Die Befehle setzen die jeweiligen lokal verfügbaren Programme voraus.

```powershell
Get-Command blender, codex, claude -ErrorAction SilentlyContinue
blender --version
codex mcp list
claude mcp list
```

Fehlt `blender` im Suchpfad, nutze den tatsächlichen Pfad zur installierten `blender.exe` mit dem PowerShell-Aufrufoperator `&`. Eine vorhandene Installation braucht dafür keine Neuinstallation. Die Listen belegen nur den Zustand des jeweiligen Clients. Prüfe danach in jedem Client getrennt die komplette Verbindung.

> Lies über die vorhandenen Blender-Werkzeuge ausschließlich den Namen der aktiven Szene, den Dateinamen und die Anzahl der Objekte. Nenne fehlende Angaben ausdrücklich. Verändere nichts, speichere nichts und lade keine Assets herunter.

Vergleiche das Ergebnis mit dem sichtbaren Blender-Fenster. Bei einer ungespeicherten Szene kann der Dateiname leer sein. Für den ersten Schreibtest eine neue, eindeutig benannte Testdatei anlegen. Die Arbeitsszene des Benutzers bleibt offen und unverändert.

| Symptom | Nächster Schritt |
|---|---|
| Ein Client sieht Blender, der andere nicht | Projektverzeichnis, aktive Client-Konfiguration und Freigabe des Servers vergleichen. Keine Schlüssel oder vollständigen Umgebungsvariablen protokollieren. |
| Server gelistet, aber keine Szene erreichbar | Add-on aktivieren bzw. dessen Serverstatus prüfen. Host und Port auf beiden Seiten vergleichen. Modale Dialoge oder laufende Renderjobs prüfen. |
| Falsche Datei oder abweichende Objektzahl | Schreibzugriff aussetzen. Aktive Szene, View Layer und Instanz anhand einer bekannten Testdatei identifizieren. |
| MCP bleibt unerreichbar | Mit einer freigegebenen lokalen Kopie und Blender-CLI weiterarbeiten. Interaktive Prüfung offen ausweisen. |

**Zwei Instanzen sind optional.** Für das Add-on von ahujasid nennt die [Dokumentation](https://github.com/ahujasid/mcp-for-blender/blob/main/README.md) den Standardport `9876` und die Option `--port 9877` für einen zweiten Server. Zuerst prüfen, ob genau diese Implementierung und Version installiert sind. Bei paralleler Arbeit je Instanz einen eigenen Port, eine eigene Datei und getrennte Ausgabeordner zuweisen. Ein getrenntes Git-Arbeitsverzeichnis allein trennt keine laufenden Blender-Sitzungen.

Blender kann über MCP Python ausführen. Bevorzuge eine lokale Verbindung, prüfe Skripte und deren Schreibziele und beende den Server nach der Sitzung. Keine ungeprüften Skripte aus Downloads ausführen. Telemetrieoptionen der installierten Version prüfen. Zugangsdaten gehören ausschließlich in die lokale Konfiguration.

Bei Qwen die Arbeit in getrennte, dokumentierte Schritte aufteilen: Form und Maßstab, Detailgestaltung, danach Exportprüfung. Fähigkeiten unterscheiden sich je Client. Wenn der aktive Client Vorschaubilder nicht sehen kann, kennzeichne die Sichtprüfung als offen und gib die Bilder an einen bildfähigen Client oder Menschen zur Prüfung; leite keine Bildbefunde ab, die du nicht selbst sehen konntest.

## 3. Quellen und Exporte organisieren

Vorgeschlagene Struktur für neue Projekte. Bei bestehenden Projekten die vorhandenen Konventionen übernehmen.

| Pfad | Inhalt | Verantwortlich |
|---|---|---|
| `art/source/<id>/` | Bearbeitbare Szene, Texturquellen, Parameter | Modellierung |
| `art/library/` | Wiederverwendbare Komponenten und Materialien | Bibliothekspflege |
| `tools/blender/` | Prüfen, Erzeugen, Exportieren und Vorschaurendern | Werkzeugentwicklung |
| `art/exports/<id>/<revision>/` | Isolierte Exportkandidaten und Protokolle | Aktueller Bearbeiter |
| `art/qa/<id>/<revision>/` | Vergleichsbilder, Messwerte und Übergabe | Prüfung |
| Vom Projekt definierter Laufzeitpfad | Nur benötigte, freigegebene Spieldaten | Integration |

Eine stabile ID wie `mining_rig_01` bleibt auch bei neuen Revisionen erhalten. Verwende z. B. `r003` für die Arbeitsfassung. Zu Beginn Quelle, Exportziel und vorherige funktionierende Revision erfassen. Vor jeder Übergabe externe Bildpfade prüfen und das Modell einmal aus einer frischen Sitzung öffnen. Große Binärdateien nach der Speicherstrategie des Projekts behandeln.

## 4. Einen Bauteilkatalog aufbauen

1. **Maßstab festlegen.** Im Projektprofil Einheiten, Achsen, Ankerpunkte und Freiräume eintragen. Im ersten Testmodell einen Maßwürfel und einen asymmetrischen Frontpfeil mitführen. Im finalen Modell beide ausblenden und vom Export ausschließen.
2. **Form prüfen.** Einfarbiges Grobmodell aus der Spielkamera ansehen. Die Funktion sollte schon an der Silhouette erkennbar sein. Erst danach Fasen, Fugen und Leitungen ergänzen.
3. **Komponenten speichern.** Im Blender Asset Browser Kollektionen für Rahmen, Schutzbleche, Rohrbögen, Kabeltrassen und Bedienkästen markieren. Pro Bauteil Vorschau, Maße, Anker und Materialfamilie pflegen. Projektübergreifend nur Komponenten mit geklärten Rechten übernehmen.
4. **Varianten erzeugen.** Geometrieknoten für wiederkehrende Rippen, Schraubenreihen oder Vegetation einsetzen. Maße und Zufallsstartwert als Eingaben führen. Anzahl und Materialgruppen begrenzen. Ausgewertete Geometrie im Export prüfen, besonders bei Instanzen.
5. **Materialien begrenzen.** Gemeinsame Oberflächen und wiederholbare UVs nutzen. Für feine Rillen oder Nieten zunächst Normalmaps testen. Aufwendige prozedurale Shader bei Bedarf in Texturen backen. Einfarbige Flächen benötigen keine eigene große Textur.
6. **Bewegung vorbereiten.** Bewegliche Teile getrennt benennen und Drehpunkte prüfen. Definieren, ob ein Clip oder der Laufzeitcode die Bewegung steuert. Jeder Teil hat genau eine Quelle für seine Bewegung.

## 5. Materialquellen und Zusatzwerkzeuge

| Bedarf | Erst ausprobieren | Wann sich die Ergänzung lohnt |
|---|---|---|
| Metall, Beton, Fels, Studiolicht | [Poly Haven](https://polyhaven.com/license) | Für Materialstudien und Vergleichslicht. Später in der echten Spielbeleuchtung bewerten. |
| Weitere Oberflächen | [ambientCG](https://docs.ambientcg.com/license/) | Wenn eine konkrete Oberfläche im eigenen Bestand fehlt |
| Eigenes Muster oder wiederholbare Abnutzung | [Material Maker](https://www.materialmaker.org/) | Wenn mehrere Objekte dieselbe parametrisierbare Oberfläche brauchen |
| Bäume | [Sapling Tree Gen](https://extensions.blender.org/add-ons/sapling-tree-gen/) oder eigene Geometrieknoten | Wenn Varianten, Kronenform und Dreieckszahl gezielt steuerbar sein sollen |
| Einzelne Fremdmodelle | [Sketchfab](https://sketchfab.com/licenses) | Optional bei einem konkreten Bedarf und passender Einzellizenz. Der Grundablauf funktioniert ohne Konto. |

Bevorzuge eigene oder eindeutig als CC0 ausgewiesene Assets. Erfasse pro verwendeter Datei die konkrete Assetseite, Autor, Lizenz, Datum und Änderungen. Prüfe getrennt, ob bearbeitbare Quellen, öffentlicher Quellcode, kommerzieller Build und Weitergabe in einer Bauteilbibliothek abgedeckt sind. Falls die Rechte unklar bleiben, nutze vorerst eine eigene Ersatzform. Fremde Vorschaubilder und Logos separat behandeln.

## 6. Wiederholbar exportieren

Für einen ersten GLB-Test nur die benannte Exportkollektion ausgeben. Hilfslicht, Kameras, Referenzbilder, Messobjekte und ungenutzte Animationen ausschließen. Maßstab und lokale Drehpunkte im Reimport kontrollieren. Bei PBR Basisfarbe in sRGB und Datenkarten wie Normalen, Rauheit und Metallanteil als lineare Daten behandeln. Die Kanäle mit der Zielanwendung abgleichen.

### Iron Frontier

Der vorhandene Pilot nutzt Skripte unter `art/blender/buildings/<name>.py` und die Helfer aus `art/blender/ifb.py`. `art/blender/build.cmd <name> [--cells N] [--no-render]` verwendet den festen Ausgabeordner `art/blender/out/<name>`. `ifb.run` beginnt mit einer leeren Szene, vereinigt die erzeugten Bauteile zu einem Mesh, prüft es und exportiert GLB sowie standardmäßig vier Vorschaubilder. Das Skript nur in einem separaten Blender-Prozess ausführen. Hilfsobjekte aus dem Aufbau heraushalten. Die Budgetprüfung kann erst nach dem Schreiben einen Fehlerstatus melden.

Beim Rendern lädt `ifb.py` ein fehlendes HDRI von Poly Haven in `art/blender/cache/`. Vor einer Vorschau ohne Download prüfen, ob `industrial_sunset_puresky_1k.hdr` dort liegt. Bei leerem Cache für die Geometrieprüfung `--no-render` verwenden. Die Bildprüfung bleibt dann offen.

Für den **beauftragten Export** im Projektordner eine freie Revision wählen. Dieses Beispiel prüft den vorhandenen Koksofen ohne Vorschau. Für den Miner erst nach Anlegen von `miner.py` den Namen wechseln. Für eine zweite Ausgabe eine neue Revision verwenden.

```powershell
$name = 'coke_oven'
$revision = 'r001'
$blender = $env:BLENDER
if (-not $blender) {
    $blender = Join-Path $env:LOCALAPPDATA 'Programs\Blender\blender-5.3.1-windows-x64\blender.exe'
}
if (-not (Test-Path -LiteralPath $blender -PathType Leaf)) { throw 'BLENDER auf die lokale blender.exe setzen.' }
$script = (Resolve-Path -LiteralPath "art/blender/buildings/$name.py" -ErrorAction Stop).Path
$out = Join-Path $PWD "art/blender/out/$name/$revision"
if (Test-Path -LiteralPath $out) { throw 'Ausgabe belegt. Neue Revision wählen.' }
& $blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python $script -- --out $out --cells 1 --no-render
if ($LASTEXITCODE -ne 0) { throw 'Export oder Prüfung fehlgeschlagen.' }
$glb = Get-Item -LiteralPath (Join-Path $out "$name.glb") -ErrorAction Stop
if ($glb.Length -eq 0) { throw 'Leere GLB.' }
Get-FileHash -LiteralPath $glb.FullName -Algorithm SHA256
```

### Beispiel für andere Projekte mit einer Blender-Szene als Quelle

Beispiel für einen künftig angelegten Exporter unter PowerShell. **Das Paket enthält Markdown-Dateien. Der hier gezeigte Exporter muss im Zielprojekt erst implementiert oder durch einen vorhandenen ersetzt werden.**

```powershell
$blender = (Get-Command blender -ErrorAction Stop).Source
$source = (Resolve-Path 'art/source/mining_rig_01/model.blend').Path
$script = (Resolve-Path 'tools/blender/export_glb.py').Path
$target = Join-Path $PWD 'art/exports/mining_rig_01/r003/model.glb'
if (Test-Path $target) { throw 'Ziel existiert. Neue Revision wählen.' }
& $blender --background --factory-startup --disable-autoexec $source --python-exit-code 1 --python $script -- --output $target
if ($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath $target -PathType Leaf)) {
    throw 'Export fehlgeschlagen oder Ausgabedatei fehlt.'
}
if ((Get-Item -LiteralPath $target).Length -eq 0) { throw 'Leere Ausgabedatei.' }
```

Der Exporter liest `--output` hinter `--`, legt das Zielverzeichnis an, prüft die Exportauswahl und bricht bei Fehlern mit einer unbehandelten Ausnahme ab. Die Quelldatei bleibt unverändert. `--disable-autoexec` beschränkt automatische Skripte in der Szene. Das explizit angegebene Python-Skript wird ausgeführt und muss vertrauenswürdig sein. Bei Abhängigkeiten von Add-ons den Test mit dokumentierter Konfiguration wiederholen. In Iron Frontier stattdessen den vorhandenen `build.cmd`/`ifb.run`-Ablauf verwenden; den Beispiel-Exporter nicht als vorhanden voraussetzen.

## 7. Prüfen und übergeben

- Mit dem lokalen [Khronos glTF Validator](https://github.com/KhronosGroup/glTF-Validator) prüfen. Fehler korrigieren, Warnungen bewerten und Bericht aufbewahren. Bei lokal vorhandener CLI zeigt `gltf-transform inspect <datei.glb>` Geometrie, Materialien und Texturen.
- Export in eine leere Szene und danach in die Zielanwendung laden. Größe, Vorderseite, Drehpunkte, UVs und Materialzuordnung kontrollieren. Keine externe Datei darf unbemerkt über einen persönlichen Laufwerkspfad nachgeladen werden.
- Erst nach der unveränderten Referenz eine optimierte Kopie untersuchen. Nach Kompression Namen, Pivots, Animationen und Bildqualität erneut prüfen. Decoder und Abhängigkeiten müssen im vorgesehenen Offline-Betrieb verfügbar sein.
- Den Export zweimal aus derselben Quelle reproduzieren. Maße, Teilnamen, Material-IDs und Dreieckszahlen vergleichen. Einen Dateihash zur Identifikation der gelieferten Revision erfassen.
- Übergabe mit dem letzten funktionierenden Stand, offenen Prüfungen und genau dem nächsten sinnvollen Schritt ausfüllen.

## Technische Referenzen

[Codex und AGENTS.md](https://developers.openai.com/codex/guides/agents-md/) · [Codex MCP](https://developers.openai.com/codex/mcp/) · [Claude Code Projektregeln](https://code.claude.com/docs/en/memory) · [Claude Code MCP](https://code.claude.com/docs/en/mcp) · [Blender CLI](https://docs.blender.org/manual/en/latest/advanced/command_line/arguments.html) · [Blender glTF](https://docs.blender.org/manual/en/latest/addons/scene_gltf2.html) · [glTF Transform](https://gltf-transform.dev/cli)
