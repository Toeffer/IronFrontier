# Iron Frontier
Ein deutschsprachiges 3D-Fabrikspiel für Maus und Tastatur. In einer 256 × 256 m großen Landschaft baust du aus zwei Erzsorten eine automatisierte Versorgung auf. Die Station verlangt 60 Eisenplatten, 30 Eisenstangen und 60 Kupferdraht aus deinen Lagern. Danach kannst du frei weiterbauen.

![Startmenü im laufenden Spiel](docs/screenshots/titel.jpg)

## Starten

Das fertige [Release-ZIP](iron-frontier-web.zip) enthält den vollständigen statischen Build. Die [Aufnahme einer laufenden Kupferlinie](docs/screenshots/kupferlinie.jpg) stammt aus der automatisierten Spielrunde.
**Spieler** öffnen die Adresse des statisch bereitgestellten Builds in einem Desktop-Browser. Aktuelle Windows-Versionen von Edge und Chrome sind die Zielbrowser. Ein Klick auf **Neues Spiel** oder **Fortsetzen** aktiviert die Maussteuerung. Verweigert der Browser Pointer Lock, zeigt das Spiel den Grund an. Für Spieler genügen Browser und freigegebene HTTPS-Adresse.

**Entwicklung** wurde mit Node 24.18.0 und npm 11.16.0 unter Windows geprüft. Im Projektordner ausführen:

```powershell
npm.cmd ci
npm.cmd run dev
```

Die im Terminal ausgegebene localhost-Adresse öffnen. Für den Produktionsbuild:

```powershell
npm.cmd run build
npm.cmd run preview
```

Der komplette Inhalt von `dist/` kann durch einen autorisierten Betreiber unter HTTPS bereitgestellt werden, auch in einem Unterverzeichnis mit abschließendem Schrägstrich. Für JS, JSON, Manifest und WASM die passenden MIME-Typen ausliefern. Beim Update alle Dateien eines Builds gemeinsam austauschen. Die HTML-Datei benötigt einen HTTP-Origin. Private Nutzung und Hosting auf Unternehmensgeräten zuvor mit dem Eigentümer klären.

## Steuerung
| Eingabe | Aktion |
|---|---|
| WASD, Maus | Laufen, umsehen |
| Umschalt, Leertaste | Sprinten, springen |
| E | Maschine oder Station innerhalb von 4 m öffnen. Zum Abbauen eines Flözes E halten. |
| Tab | Inventar und Werkbank, ein Rezept braucht eine Sekunde |
| B oder 1–8 | Baukatalog oder direkt einen Gebäudetyp wählen |
| R, C | Ausgang um 90° drehen, Kurvenrichtung wechseln |
| Linksklick | Grüne Vorschau innerhalb von 12 m bauen, im Abrissmodus abbauen |
| F, Rechtsklick | Abrissmodus umschalten, Werkzeug ablegen |
| Esc | Oberste Ansicht verlassen oder pausieren |

Pause, offene Bedienfelder und Fokusverlust halten die Fabrik an. **Zur Startzone** versetzt den Spieler ohne Materialverlust an einen freien Platz. F5 behält die normale Browserfunktion.

## Die erste Linie
1. Vom Start aus liegt das Eisenflöz westlich der Station, Kupfer östlich. Gehe um das Stationsgebäude herum. Visier die Ader an, halte E und schmelze das erste Erz an der Werkbank unter Tab.
2. Baue einen Generator zwischen den Flözen. Sein Vorschauring zeigt die 64-m-Versorgung. Ein Miner gehört direkt auf Erz. Beide Eisen-/Kupferlinien zusammen benötigen 26 seiner 40 MW.
3. Ein einfacher gerader Aufbau führt vom Miner über **Band → Schmelzer → Konstruktor → Lager**. Die Erzzelle bei Raster-Z 31 bietet Platz in Richtung +Z. Drehung 0 führt nach +Z. Die Pfeile müssen lückenlos auf den Eingang des Nachbarn zeigen.
4. Wähle im Schmelzer per E das passende Schmelzrezept. Stelle den Eisen-Konstruktor auf Platten, den Kupfer-Konstruktor auf Draht. In den Inspektoren stehen Pufferfüllung, Stromstatus, Zyklus und Ausstoß in der letzten Minute.
5. Liefere an der Station beliebige Teilmengen. Für Stangen kannst du einen zweiten Eisenstrang aufbauen oder die Plattenfertigung umrüsten. Trenne den Zufluss, lass den Auftrag auslaufen und entnimm die Restware. Alternativ erstattet Abriss bei ausreichend Platz alle Materialien einschließlich des laufenden Auftrags.
6. Ein volles Lager staut die Bänder zurück. Bei fehlendem Strom prüfe Entfernung und Last des nächstgelegenen Generators. Überlast pausiert seine gesamte Verbrauchergruppe.

## Spielstände und Offlinebetrieb
Das Pausenmenü speichert lokal in IndexedDB. Zusätzlich speichert das Spiel alle 60 aktiven Sekunden und vor der Rückkehr ins Hauptmenü. Die letzte gültige Vorgängerversion bleibt als Sicherung erhalten. Bei einem beschädigten Hauptslot bietet das Startmenü die Sicherung an. Der Export erzeugt eine lokale JSON-Datei. Der Import prüft Größe, Schema, Gebäude und Materialbestände vor der Übernahme. Für wichtige Fabriken einen Export aufbewahren. Browserdaten und private Sitzungen können gelöscht werden.

Nach dem ersten vollständigen Laden meldet der Produktionsbuild **Offline bereit**. Anschließend lässt er sich unter derselben Adresse offline neu öffnen, einschließlich lokaler Spielstände. Der Browser entscheidet, ob er eine App-Installation anbietet. Ein wartendes Update wird beim Schließen und erneuten Öffnen aller Fenster dieser App aktiv. Ohne Service Worker kann man online spielen.

## Grafik und Diagnose
Auto versucht zuerst WebGPU und verwendet bei einem Initialisierungsfehler WebGL 2. In den Einstellungen stehen drei Profile, Render-Skalierung, Sichtweite, Schatten, Maus-Empfindlichkeit, Lautstärke und Diagnose bereit. **Speichern und neu starten** wendet eine Rendereränderung an. Im Pausenmenü kannst du bei Grafikverlust noch speichern oder exportieren. Die Anzeige nennt nur vom Browser bereitgestellte Geräteinformationen.

## Prüfungen
```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
npm.cmd run test:e2e
npm.cmd run test:playthrough
npm.cmd run benchmark
```

Die Browserprüfungen starten eigene lokale Server und verwenden das installierte Edge. Über die Umgebungsvariable `IRON_FRONTIER_BROWSER=chrome` lässt sich installiertes Chrome verwenden. Eine zusätzliche Browserinstallation ist bei vorhandenem Zielbrowser entbehrlich. Der vollständige Spieldurchlauf bewegt den Spieler mit regulären Eingaben und wartet auf die echte Fabrikproduktion. Die Benchmarks laufen getrennt vom Spielstand. Ergebnisse, bekannte Grenzen und offene Abnahmen stehen in [IMPLEMENTATION_STATUS](docs/IMPLEMENTATION_STATUS.md) und [PERFORMANCE](docs/PERFORMANCE.md). Maßgebliche Spezifikation ist [IRON_FRONTIER_HANDOVER.md](IRON_FRONTIER_HANDOVER.md).
