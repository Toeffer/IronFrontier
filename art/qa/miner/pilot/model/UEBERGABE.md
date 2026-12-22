# Miner-Pilot · Blender-Modell und Export

Stand 22.12.2026 · Iron Frontier 0.10.4 · Basis-Commit 67ca1aa plus lokaler Arbeitsstand · Blender 5.3.1 (6dba84d904e6).

## Vorlage und Entwurf

Die Referenz `IronFrontier_Bildvorlagen/IF_Referenzen/01_Miner.png` wurde tatsächlich als Bild geöffnet. Erkennbar sind die stark nach vorn geneigte, konische Arbeitswelle mit schwerer Spirale, die großen trapezförmigen Standfüße mit schrägen Trägern sowie der seitliche Kastenmotor mit teilweise eingefasster Lüftung und Fördertunnel. Warmes seitliches Tageslicht hebt orange Schutzbleche und Stahlkanten hervor, kühle cyanfarbene Leuchten markieren Arbeitsbereiche. Die Bildhintergründe und Erze sind keine Bestandteile des Modells.

Die erste einfarbige Formprüfung (`clay_*.png`) zeigte die geneigte Arbeitsachse, den abgestützten Körper und die vier breiten Füße. In der seitlichen Ansicht verlief eine Diagonalstrebe hinter der Auslassöffnung; der Rotor war zu schlank. In der ersten farbigen Prüfung fielen die glatte Kronenverkleidung und zu gleichmäßige Gehäuseoberflächen auf. Im Kandidaten wurden der Auslass freigeräumt, der Spiralflügel verbreitert, der dunkle Lüftungseinsatz, Warninlays und Schraubenköpfe ergänzt sowie Lackabrieb und gebürsteter Stahl als eigene kleine Texturen erzeugt. Die abschließende mechanische Prüfung führte zusätzlich zur Rückversetzung der Sammelkammer und einem etwas tieferen Spiralansatz.

Die Rückseite ergänzt aus der Vorlage nicht sichtbare Funktionsteile: segmentierte Serviceklappen mit Griffen, ein quer liegendes Kühlergitter, seitlicher Elektrokasten, Abgasstutzen, Antenne und Aufstiegstritt. Die beiden Hydraulikzylinder enden in sichtbaren Clevis-Lagern; Kolben, Zylinderrohre und Pivotstützen bleiben fest, die Haube kann wie im Spiel um ±0,03 m vertikal vibrieren.

## Überarbeitung am 22.12.2026

Graphit und Stahl wirkten im Spiel blau, die Bohrspirale dünn. Beide Farben sind jetzt wärmer und dunkler, die Wendel ist breiter und dicker (3,4 statt 3,8 Windungen). Dreieckszahl, Maße und Drehpunkte sind unverändert. Reimport und Freigängigkeit der Bohrwelle (72 Stellungen) sind erneut bestanden.

## Reproduzieren und bearbeiten

```powershell
cd <Projektordner>
& "$env:LOCALAPPDATA\Programs\Blender\blender-5.3.1-windows-x64\blender.exe" --background --factory-startup --threads 4 --python-exit-code 1 --python art/blender/buildings/miner.py -- --no-render
```

Ohne `--no-render` werden nach Export zusätzlich vier Studiobilder gerendert. `--blockout` erzeugt ausschließlich die vier einfarbigen Vorschauen. `--out DIR` und `--glb FILE` erlauben getrennte Ausgabeorte. Die lokale Blender-Datei enthält einzelne Komponenten in drei Kollektionen mit echten Eltern-Drehpunkten, die erzeugten Texturen sind gepackt. Die Exportdatei enthält die zusammengefügte Geometrie als drei benannte Mesh-Knoten. Die ursprüngliche geöffnete Blender-Sitzung wurde nicht verwendet.

- Skriptquelle: [miner.py](../../../../blender/buildings/miner.py)
- Bearbeitbare Szene: `miner-pilot.blend` (nur lokal, das Skript erzeugt sie neu)
- Laufzeitdatei: [miner-pilot.glb](../../../../../public/models/miner-pilot.glb)
- Prüfdaten: [source-stats.json](source-stats.json), [glb-stats.json](glb-stats.json), [reimport-stats.json](reimport-stats.json)

## Technische Schnittstelle

Alle nachfolgenden Vektoren in Spielkoordinaten (X, Y oben, Z), Meter. Der vorhandene Babylon-glTF-Loader im Modus AUTO wandelt mit Y-Drehung um π und negierter Z-Skalierung um. Das Skript bildet deshalb Spiel (X,Y,Z) auf Blender (−X,−Z,Y) und glTF (−X,Y,Z) ab. Die echte Importorientierung wurde mit den Integrationsprüfungen bestätigt.

| Teil / Merkmal | Wert |
|---|---|
| Asset-ID | miner-pilot |
| Raster | 4 × 4 m, ein Miner |
| Gesamtgrenzen min | (−1,885 / 0,000 / −1,760) m |
| Gesamtgrenzen max | (+1,858 / 3,890 / +1,950) m |
| Abmessungen X × Z × Y | 3,743 × 3,710 × 3,890 m |
| MinerBody | Bodenpivot (0 / 0 / 0), 3.824 Dreiecke |
| MinerHead | Pivot (−0,32 / 3,12 / 0), 812 Dreiecke |
| MinerDrill | Pivot (−0,7556 / 1,9911 / 0), 640 Dreiecke |
| Bohrerachse | lokale +Y-Achse des glTF-Knotens entspricht (−0,3600 / −0,9330 / 0) im Spiel |
| Animation | keine GLB-Clips; Runtime treibt Spindel und Gehäuse |
| Auslass | +Z, Bandoberkante Y=0,61 m, Breite 1,37 m, Z bis 1,94 m; Itempfad bei Z=1,55 und Y=1,02 frei |
| Statusanker | (−0,25 / 3,45 / −1,08), Konzeptstatusleuchte und Glyph aus Runtime |
| Körpermaterialien | IF_graphite, IF_orange, IF_steel, IF_rubber, IF_cyan |
| Geometrie | 5.276 Dreiecke im GLB, zwölf glTF-Primitiven in drei Meshes |
| Texturen | drei eingebettete PNGs, jeweils 256 × 256 px, UV-Maßstab 2 m |
| Dateigröße | 573.472 Bytes |
| SHA256 | a38fc760e6aea1f4069c0d91847427880f40a51865004178d8f003b6b891cf2e |

Das Arbeitsbudget von 4.000 Dreiecken wird um 1.276 Dreiecke (32 %) überschritten. Der Detailgrad ist bewusst auf diesen einzelnen Piloten zugeschnitten; für eine allgemeine Übernahme müssen die Laufzeitmessungen und gegebenenfalls eine separate vereinfachte Geometrie folgen. Das Limit von fünf Körpermaterialien ist eingehalten. Fasen sind vorwiegend als schmale Flächen im Ringprofil oder polygonaler Eckabschnitt konstruiert. Dadurch bleibt die Geometrie leichter als durchgehende zwei-segmentige Modifier an jedem Kleinteil.

## Herkunft und Rechte

| Bestandteile | Quelle und Verwendung |
|---|---|
| Modellgeometrie, drei Material-Albedos, UVs | Eigenarbeit auf Basis der lokalen Projektvorlage, per Codex und Blender-Python erzeugt am 22.12.2026. Keine fremden Meshes oder Bildpixel aus der Referenz eingebettet. |
| Materialpalette | Kit `art/blender/ifb.py`, fünf Materialnamen. Graphit, Stahl und Orange sind in `miner.py` wärmer und dunkler überschrieben (Überarbeitung 22.12.2026) |
| Studiolicht | vorhandener lokaler Cache `art/blender/cache/industrial_sunset_puresky_1k.hdr`, Poly Haven CC0, https://polyhaven.com/a/industrial_sunset_puresky. Ausschließlich Vorschaurender; kein erneuter Download und keine Einbettung in Laufzeitasset. |

## Kontrollen

- Blender-Skript mit `--python-exit-code 1` beendet sich erfolgreich. Mesh-Validierung ohne Änderung, alle Grenzen innerhalb der Zelle.
- GLB-Header, Puffer, genau drei erforderliche Knoten, fünf Materialien, drei eingebettete Bilder und Dreieckszahl separat aus dem Dateicontainer geprüft. Keine externen URIs oder Animationsclips, keine Kameras.
- Reimport in eine frische leere Blender-Szene erfolgreich, mit identischen Bounds, Pivots, Wellenrichtung, Materialien und 5.276 Dreiecken. Die drei Texturen sind eingebettet.
- Kollisionsprüfung im Reimport via BVH: 72 Drehstellungen in 5°-Intervallen, feste Maschine und bewegte Haube bei −0,03 / 0 / +0,03 m. In diesen Stichproben keine Flächenüberschneidungen des Spiralrotors.
- In der Integration sind Auswahl bei Bedienhöhe aus vier Richtungen in vier Rotationen, Pivot- und Ausrichtung sowie der Importpfad gesondert geprüft; Spielbilder und Laufzeitkosten werden auf Ebene der Pilotszene ausgewertet.
- Bei Speicherung der .blend-Datei meldet Blender den nicht beschreibbaren Benutzer-Thumbnailcache. Die Arbeitsdatei wurde erfolgreich gespeichert und für die Vorschauen neu geöffnet. Es fehlen daher nur die im Windows-Benutzerprofil automatisch erzeugten Dateivorschauminiaturen.

## Bilder

Einfarbige Formstudie: [Front](clay_front.png), [Seite](clay_side.png), [Dreiviertelansicht](clay_three_quarter.png), [Rückseite](clay_rear.png).

Farbfassung: [Front](miner_front.png), [Auslassseite](miner_side.png), [Dreiviertelansicht](miner_three_quarter.png), [Rückseite](miner_rear.png).

Sichtbar bleibt der Unterschied zur Vorlage beim Maß an feinem Blechprofil, Schlauchleitungen und zur real stark gealterten Materialwirkung. Kleine blaue Arbeitsleuchten bleiben im Export vorhanden; die eigentliche Betriebszustandsanzeige entsteht im Spiel. Vorschau und Spielintegration sind getrennt zu bewerten. Die Spielerabnahme erfolgt mit der fertigen Pilotszene.
