# IRON FRONTIER — Art Direction & Visual Production Guide

**Version:** 1.0 · 10. Dezember 2026  
**Adressaten:** Codex, Claude Code, Technical Artists und 3D-Designer  
**Geltung:** Ergänzung zu `IRON_FRONTIER_HANDOVER.md`, keine neue Gameplay-Spezifikation.  
**Status:** Designvorgabe und KI-Konzeptzeichnung, keine fertigen 3D-Assets oder Screenshots aus dem Spiel.

## 0. Auftrag und Rangfolge

Entwickle eine erkennbare, eigenständige visuelle Identität für ein industrielles First-Person-Fabrikspiel im Browser. Das Erlebnis soll wertig, funktional und atmosphärisch sein, ohne die Performance einer offenen Fabrik zu gefährden.

- **P0:** verbindliche visuelle Mindestanforderungen im MVP, umzusetzen innerhalb der bestehenden M0–M7.
- **P1:** Verbesserungen nach vollständiger P0-Abnahme; kein Grund, den MVP zu verzögern.
- Bei Widersprüchen haben `IRON_FRONTIER_HANDOVER.md`, die zentralen Balance-Daten und funktionierende Simulation Vorrang vor Konzeptbildern und diesem Dokument. Keine Änderung der Baukosten, Rezepte, Produktionsraten, Stromlogik, Rastergröße oder MVP-Funktionsliste durch die Grafikentwicklung.
- Das Konzept zeigt eine mögliche visuelle Zielrichtung. Es ist weder ein maßstäblicher Bauplan noch eine Garantie für die endgültige Grafikqualität. Hintergrund-Wasserfälle, monumentale Felsbögen, Fundamentoptik, größere Fabrikflächen und ein fremder Himmelskörper sind atmosphärische Ideen, keine zusätzlichen P0-Systeme.
- Alle Modelle und Texturen müssen selbst erstellt oder mit geeigneter Lizenz eingebunden werden. Keine extrahierten Originalspiel-Assets, Logos, Sounds, Marken oder kopierten Maschinenentwürfe.

## 1. Visuelle Vision: Frontier Industrial

**Leitsatz:** Schwerindustrie trifft unberührte Natur. Jede Maschine sieht so aus, als könnte ein Ingenieur erklären, was sie tut.

Die Welt wirkt hell, weit, ruhig und lebendig. Die Fabrik dagegen wirkt robust, modular und präzise. Keine sterile Raumschiffoptik, keine ausschließlich orangefarbenen Würfel, keine flächendeckenden Neonstreifen. Die visuelle Identität entsteht aus drei Kontrasten:

1. Organische, unregelmäßige Natur gegen klare technische Geometrie.
2. Dunkle Tragstruktur gegen ockerorange Wartungs- und Schutzverkleidungen.
3. Ruhige Grundbeleuchtung gegen gezielte Aktivitätsanzeigen und warme Prozesshitze.

Zielstil ist stilisierter Realismus: glaubwürdige Materialien und Größen, reduzierte Mikrodetails, klare Silhouetten und kontrollierte Farbvariation. Maschinen müssen auch aus 20–40 m Entfernung unterscheidbar bleiben. Die Hauptwirkung entsteht durch Formen, Licht, Material und Animation, nicht durch eine hohe Anzahl zufälliger Details.

### 1.1 Konzeptzeichnung

![KI-Konzeptzeichnung: Landschaft und vier Maschinen](docs/concepts/IF_CONCEPT_01_WORLD_AND_MACHINES.png)

**Bildreferenz IF-C01:** obere Ansicht als Ziel für Atmosphäre, Farbkontrast und Fabriklesbarkeit; untere Ansicht als Formstudie für Miner, Schmelzer, Konstruktor und Generator. Eigenständig für Iron Frontier generiert. Kein Ingame-Screenshot, keine Modellgeometrie und keine verifizierte orthografische Ansicht. Die tatsächlichen Portpositionen, Abmessungen, mechanischen Bewegungen und Anschlüsse werden aus den technischen Vorgaben dieses Dokuments abgeleitet. Förderbänder dürfen insbesondere nicht an den Generator angeschlossen werden, auch wenn Konzeptkunst räumliche Nähe suggeriert.

## 2. Visuelles Designsystem

### 2.1 Farbpalette (sRGB / Hex)

| Token | Farbe | Einsatz |
|---|---|---|
| `industrial.ochre` | `#D88A2D` | Hauptverkleidung, Schutzhauben |
| `industrial.ochreLight` | `#EAA64B` | Kanten, Wartungspaneele |
| `industrial.graphite` | `#29343A` | Rahmen, Motoren, Förderbandstruktur |
| `industrial.steel` | `#849398` | Profile, Rohre, Wellen |
| `industrial.petrol` | `#32666A` | Elektrik, Servicebauteile |
| `industrial.rubber` | `#20272A` | Bandoberfläche, Dichtungen |
| `signal.cyan` | `#53CFD0` | Strom aktiv, technische Anzeigen |
| `signal.hot` | `#FF9B42` | Ofenhitze, warmer Prozessschein |
| `signal.warning` | `#F2C34D` | Warnung, Stau |
| `signal.error` | `#E65C58` | Fehler, kein Strom, ungültige Platzierung |
| `signal.valid` | `#57D18D` | Gültige Bauvorschau, Erfolg |
| `nature.grass` | `#738B42` | Grundvegetation |
| `nature.forest` | `#3E654B` | Baumkronen, Büsche |
| `nature.rock` | `#8D8D81` | Felsen, Geröll |
| `nature.earth` | `#8C7152` | Erde, Pfade |
| `ui.bg` | `#141D22` | Menü- und HUD-Flächen |
| `ui.panel` | `#233038` | Karten, Inventar |
| `ui.text` | `#F1F4F3` | Primärtext |
| `ui.muted` | `#ADBCC2` | Sekundärtext |

Die Werte sind Basisfarben, nicht die endgültige Bildschirmfarbe unter Beleuchtung. Bei Maschinen ungefähr 55–65 % Struktur/Dunkelgrau, 20–35 % orange Schutzflächen, restliche Anteile Stahl, Petrol und Signalakzente. Naturpalette darf lokal variieren. Signalfarben immer durch Icon, Text oder Muster ergänzen.

### 2.2 Formensprache und Details

- **Tragwerk:** breite Standfüße, sichtbare Verstrebungen, dunkle Profile, leicht abgeschrägte Außenkanten.
- **Gehäuse:** segmentierte, austauschbar wirkende Platten mit klaren Fugen, Scharnieren und wenigen markanten Schrauben.
- **Funktion:** Prozessbereich sichtbar machen (Bohrkopf, Ofenkammer, Presskolben, Turbine). Ein zentraler bewegter Teil genügt.
- **Ports:** standardisierte Rahmen, dunkler Tunnel, Richtungspfeile, optisch durchlaufende Rollen oder Bandfläche. Die Logistik muss auch ohne UI verständlich sein.
- **Warnmarkierungen:** sparsam an beweglichen Teilen, Bodenfüßen und heißen Flächen; nicht als dekorative Vollflächen.
- **Detailskala:** primäre Silhouette, sekundäre Gehäuseteile, tertiäre Texturdetails. Kein Greeble-Rauschen, keine Hunderte echte Schrauben-Meshes.
- **Abnutzung:** dezenter Staub im unteren Bereich und wenige Kantenkratzer, keine durchgehend zerstörte oder rostige Fabrik. Die Ausrüstung ist gebraucht, aber funktionsfähig.

### 2.3 Materialbibliothek (PBR-Startwerte)

| Material-ID | Metallic | Roughness | Eigenschaften |
|---|---:|---:|---|
| `mat_painted_ochre` | 0.05 | 0.48 | Lackierte Schutzpaneele |
| `mat_graphite` | 0.35 | 0.62 | Dunkle technische Struktur |
| `mat_bare_steel` | 0.85 | 0.38 | Gebürstete Metallflächen |
| `mat_rubber` | 0.0 | 0.86 | Band, Dichtungen, Schutzmatten |
| `mat_petrol` | 0.1 | 0.55 | Elektrik-/Serviceboxen |
| `mat_status` | 0.0 | 0.45 | Emissive Anzeige, Zustand per Instanz/Pool |
| `mat_hot` | 0.0 | 0.55 | Emissive Ofenkammer, nur bei Prozess aktiv |
| `mat_ground` | 0.0 | 0.95 | Gemischte Erde-/Grasfläche |
| `mat_rock` | 0.0 | 0.90 | Mattes, leicht variierendes Gestein |
| `mat_leaf` | 0.0 | 0.80 | Vegetation, Alpha Cutout wo nötig |

Werte sind Startpunkte zum visuellen Abgleich. P0: gemeinsame Materialien, Farbvariation und einfache lokale Texturen; keine individuellen 4K-Materialsets pro Maschine. P1: gemeinsame Detailnormalen, Kantenabnutzung, zusätzliche Roughness-Variation. Glanz nur auf sinnvoll metallischen Oberflächen; lackierter Stahl wird als dielektrische Lackoberfläche modelliert. PBR-Beleuchtung durch lokal gebündelte Umgebungskarte oder geeignete einfache Ambient-Lösung; kein Laufzeit-CDN.

## 3. Weltgestaltung und Licht

### 3.1 Layout und Landschaft

P0-Welt: 256 × 256 m, 64 × 64 Bauzellen, 4 m pro Zelle. Die technische Spezifikation definiert Spawn, Erzpositionen und freie Korridore. Weltgestaltung darf deren Nutzbarkeit nicht verschlechtern.

- **Zentraler Baukessel:** flache, weitläufige Wiese mit gut lesbaren Bauzellen. Mindestens die in der Hauptspezifikation verlangten freien Korridore erhalten. Gras im Bauvolumen wird bei Platzierung deterministisch ausgeblendet und bei Abriss wiederhergestellt.
- **Eisenzone:** dunkle kantige Erzstücke, eisenrote Erdverfärbung und graue Gesteinsstruktur; nicht nur farblich vom Kupfer unterscheiden.
- **Kupferzone:** geschichtete, abgerundete Gesteinsformen mit kupferfarbenen und petrolgrünen Adern. Interaktionshinweis nennt den Rohstoff eindeutig.
- **Randzonen:** felsige Hügel, wenige markante Bäume, Buschgruppen und dekorative Geröllfelder. Kollision nur bei großen Objekten, wie in der Hauptspezifikation.
- **Horizont:** stilisierte Silhouetten und atmosphärischer Nebel kaschieren die Weltgrenze; nicht begehbare Kulisse darf nicht wie ein erreichbar nutzbares Gebiet wirken. Kein unendlicher Terrain-Generator für P0.
- **Natürliche Wegführung:** offene Sichtachsen vom Spawn zu den zwei Rohstoffzonen. Die Startstation ist durch ihre Silhouette und eine sichtbare Markierung leicht wiederzufinden.

### 3.2 Beleuchtung

| Element | Zielvorgabe |
|---|---|
| Sonnenlicht | Eine gerichtete Lichtquelle, schräg ca. 35–50° über Horizont |
| Umgebung | Weicher Himmelsanteil, kühle Schatten, kein schwarzer Schattenboden |
| Tageszeit | Statischer später Vormittag oder Nachmittag (P0) |
| Schatten | Stabile, möglichst artefaktarme Schatten im Medium/High-Profil |
| Nebel | Leichter Distanznebel in Himmelston; keine sichtbehindernde Nahbereichswand |
| Ofen | Warmer emissiver Kern; keine eigene dynamische Punktlichtquelle je Maschine |
| Strom | Kleine cyanfarbene Statusanzeigen, kein großflächiger Neon-Look |
| Postprocessing | Sanftes Tonemapping; Bloom optional und subtil (P1 oder bei freiem Budget) |

Kein Zwang zu Raytracing, Echtzeit-GI, volumetrischem Nebel, Tag-Nacht-Zyklus oder flüssigem Wasser. Ein statischer ferner Wasserfall ist höchstens dekoratives P1. Die Welt muss auch ohne Schatten und Postprocessing auf Low visuell und funktional lesbar sein.

### 3.3 Vegetation

3–5 wiederverwendbare Grasbüschel, 2–3 Felsenformen, 2 Baumvarianten und 2 Buschvarianten genügen für P0. Seed-basierte Größen- und Rotationsvariation. Thin Instances für nicht interaktive Props; große Kollisionsobjekte mit einfachen Proxy-Volumes. Keine Einzelphysik für Grashalme oder Partikel. Das High-Profil erhöht Dichte, nicht die Zahl der zwingend vorhandenen Objektarten. Erzvorkommen, Startstation und Bauzellen bleiben unabhängig vom Grafikprofil an derselben Stelle.

## 4. Technische Asset-Konventionen

Diese Konventionen verhindern, dass schöne Modelle nicht in das funktionale Bausystem passen.

- Maße in Metern, 1 Welt-Einheit = 1 m. Alle P0-Bauwerke belegen exakt eine 4 × 4 m-Zelle. Modelle sind um die Zellmitte zentriert, Basis bei y=0, Standardausgang in Spielkoordinaten +z, Standardeingang -z.
- Festkörper möglichst innerhalb x/z ±1,85 m, Ports und Bandfläche dürfen bis zur Zellkante ±2 m reichen. Maximaler Überhang außerhalb der Zelle ist null, außer rein grafische Effekte, die weder Raycast noch Kollision beeinflussen.
- **Proposed shared port standard:** Portmitte 0,95 m über Zellboden, nutzbare Bandbreite 1,10 m, Portöffnung mindestens 1,25 × 1,0 m; Bandoberfläche y=0,85 m. Festkörper an Ports so aussparen, dass animierte Items nicht sichtbar durch geschlossene Platten schneiden. Werte sind Rendering-Konventionen, kein Eingriff in die logischen Ports. Falls bereits ein konsistenter Portstandard existiert, diesen beibehalten und dokumentieren.
- Spielkoordinaten nach glTF-Import einmal explizit prüfen; Babylon/glTF-Koordinatenkonvertierung kann die Ausrichtung beeinflussen. Nicht durch zufällige 180°-Sonderrotation pro Asset reparieren. Einheitlicher Importadapter, Testfixture für +z/-z, links/rechts und Rotationen 0/90/180/270°.
- Pivot am Boden in Zellmitte. Keine negativen Skalierungen oder unabsichtlichen Parent-Offsets im finalen Asset. Bounding Box und Kollisionsproxy dokumentieren.
- Prozedurale Meshes für P0 bevorzugen. GLB ist optionaler Ersatz mit identischem Vertrag. Alle Kollisionen und Ports aus zentralen Daten, nicht aus Texturen oder beliebigen Mesh-Namen ableiten.
- Standardisierte Node-Namen, sofern vorhanden: `root`, `body_static`, `anim_main`, `status_led`, `port_in`, `port_out`, `port_left`, `port_right`, `fx_origin`. Node-Namen dienen Rendering/Animation, nicht Simulationsautorität.
- Ein Modell je Typ mit Varianten über Material/Transform, keine neue Geometrie pro gebauter Instanz. Vorschau darf dasselbe Modell oder einen vereinfachten Ghost verwenden. Keine Vorschau mit eigener Logik.

## 5. Asset-Katalog — P0 und Zielgeometrie

Die folgenden Abmessungen sind visuelle Startvorgaben (Breite × Tiefe × Höhe). Sie verändern nicht die Zellenbelegung, Baukosten oder Produktionsparameter der Hauptspezifikation. Die Höhen sind bewusst unterschiedlich, damit die Silhouetten eindeutig sind.

| Asset-ID | Maß (m) | Silhouette / Bewegung | LOD0-Dreiecke, Richtbudget |
|---|---|---|---:|
| `miner` | 3.6 × 3.6 × 5.8 | Vertikaler Bohrturm, vier Standfüße, rotierende/absenkende Bohrspindel | 4.000 |
| `belt_straight` | 1.4 × 4.0 × 1.1 | Gerade Bandmulde, Rollen, Pfeile, wandernde Items | 500 |
| `belt_curve` | 4.0 × 4.0 × 1.1 | Viertelkurve, durchgehender Außenrahmen, Items auf Kurvenpfad | 900 |
| `smelter` | 3.6 × 3.6 × 4.4 | Kompakter Ofen, Kamin, warme Kammer und Lüfter | 3.500 |
| `constructor` | 3.7 × 3.7 × 3.9 | Offenes Portal mit bewegtem Presskolben | 3.500 |
| `storage` | 3.6 × 3.6 × 3.0 | Gerippter Container, Volumenanzeige, ein Port | 1.800 |
| `generator` | 3.7 × 3.5 × 3.2 | Liegender zylindrischer Turbinenkörper | 3.000 |
| `splitter` | 3.4 × 3.4 × 1.5 | Flacher dreiseitiger Verteiler, Pfeilmarkierungen | 1.400 |
| `start_station` | 3.6 × 3.6 × 3.4 | Service-Terminal, Signalbügel, Liefersymbol | 2.800 |

Budgets sind Obergrenzen als Ausgangspunkt für Profiling, keine Pflicht, sie auszuschöpfen. Für die LOD1-Zielgeometrie ca. 30–50 % von LOD0, sofern ein LOD nach gemessener Last erforderlich ist. Einfachere prozedurale Assets sind akzeptabel, wenn Silhouette und Funktion stimmen.

### 5.1 Miner

Dunkler Rahmen mit zwei hohen vertikalen Führungsschienen, oben orangefarbene Antriebseinheit, unten zentraler Bohrkopf und seitlich eine kleine Servicebox. Das Erz liegt sichtbar unter der Spindel. Der einzige Ausgang folgt dem +z-Standard; kein Eingang. Bei Arbeit dreht sich der Bohrkopf, eine kleine vertikale Bewegung vermittelt Druck. Stillstand bei fehlendem Strom oder blockiertem Output. Dezenter Staub nur bei Betrieb, falls Partikelbudget reicht. Referenz IF-C01 links unten.

### 5.2 Schmelzer

Geschlossener, tiefer und schwerer Ofenkörper mit trapezförmiger Wartungshaube, Kamin an einer hinteren Ecke, sichtbarer feuerfester Kammer und horizontalem Durchfluss -z → +z. Emissive Kammer leuchtet bei Produktion, optional schwächer im Leerlauf ohne aktive Hitze. Kleines Lüfterrad oder Kolbenventil als Animation, keine Rauchpflicht. Glühende Kammer ist visuelles Signal, niemals zusätzliche Lichtquelle pro Ofen. Referenz IF-C01 zweites Objekt unten.

### 5.3 Konstruktor

Offenes Portalrahmen-Design mit klarer Rechtecksilhouette, einem oben geführten Press- oder Fertigungskopf und sichtbar geschütztem Arbeitsraum. Die horizontale Materialachse führt durch die Maschine. Kopfbewegung an den Fortschritt des aktuellen Jobs koppeln; für verschiedene Rezepte nur Outputmodell/Icon ändern, keine eigenen Maschinentypen. Referenz IF-C01 drittes Objekt unten.

### 5.4 Generator

Waagerechter Zylinder auf einem tiefen, breiten Sockel; zwei orangefarbene Gehäuseringe, Lüfterfront und seitliche Petrol-Elektronikbox. Turbine und Cyan-Anzeige vermitteln elektrische Leistung. Keine Brennstofföffnung, kein Förderbandport, kein Kabelanschluss mit interaktiver Funktion im P0. Versorgungsradius wird bei Auswahl durch einen dezenten Bodenring (64 m laut Hauptspezifikation) dargestellt. Überlast sichtbar als Warnsymbol, ohne falsche Produktionsanimation. Referenz IF-C01 rechts unten.

### 5.5 Förderbänder und Splitter

Matte dunkle Bandoberfläche, helle Metallrollen, zwei Schutzschienen und wiederkehrende dezente Richtungspfeile. Gerade Zellen müssen nahtlos anschließen; Kurven besitzen links/rechts eine klar erkennbare Richtung. Beim Splitter ein Eingang und drei Ausgänge entsprechend zentralem Portmodell. Fördermaterial bleibt sichtbar; keine Animation, die mehr Ware suggeriert, als logisch vorhanden ist. Bei Stau bleiben Items stehen. In jeder Rotation optisch bündig; Testszene für Gerade–Kurve–Splitter–Maschine. Bandrichtung ist auch bei farbenblinden Nutzern an Pfeil und Geometrie erkennbar.

### 5.6 Lager und Startstation

Lager: kompakter gerippter Behälter mit dunklem Sockel, diagonalem Stützrahmen, klarer Einlassöffnung und sichtbarer Füllanzeige in wenigen Segmenten. Kein grafisch suggerierter Ausgang. Startstation: niedrige Wartungsstation mit erhöhtem blaugrünem Signalbügel und eindeutigem Liefersymbol; anders als Produktionsmaschinen geformt. Im Spiel kann E das spezifizierte Menü öffnen; keine zusätzlichen interaktiven Dekorationen ohne Funktion.

### 5.7 Rohstoffe und Items

| Item-ID | Erkennungsmerkmal | Richtbudget Dreiecke |
|---|---|---:|
| `iron_ore` | Dunkelgrauer kantiger Brocken mit rötlichem Einschluss | 100 |
| `copper_ore` | Geschichteter Brocken mit kupferfarbener Ader | 100 |
| `iron_ingot` | Kurzer silbergrauer trapezförmiger Barren | 60 |
| `copper_ingot` | Flacher rotbrauner Barren, abgeschrägte Ecken | 60 |
| `iron_plate` | Flaches Paket aus zwei sichtbaren Platten | 80 |
| `iron_rod` | Bündel kurzer Rundstangen | 100 |
| `copper_wire` | Kupferfarbene Wicklung mit dunklem Zentrum | 140 |

Items für das Förderband als Instanzgeometrie, auf sichtbare Größe ca. 0,30–0,55 m skalieren. Mesh und Icon dürfen stilistisch vereinfacht, müssen aber durch Form und Beschriftung konsistent sein. Pro Itemtyp ein 64–128 px Icon (SVG oder PNG) mit transparentem Hintergrund, einheitliche Perspektive und Innenabstand. Keine Originalspiel-Icons. Name/Menge bleiben immer im UI sichtbar.

## 6. Status und Animation

| Logischer Zustand | Visuelle Darstellung | UI-Text |
|---|---|---|
| Arbeitet | Kleine Cyan-Leuchte, zyklische Prozessanimation | Produziert |
| Kein Strom | LED aus oder rotes Energiesymbol, Motor still | Kein Strom |
| Überlast | Rotes Warnsymbol, Verbraucher still | Überlastung |
| Wartet auf Input | Gelber oder neutraler kurzer Status, Motor still | Material fehlt |
| Output blockiert | Gelbe Stau-Markierung, Items stehen | Ausgabe voll |
| Rezept fehlt | Neutrale Anzeige mit Werkzeugsymbol | Rezept auswählen |
| Lager voll | Gefüllte Segmentanzeige, gelbes Statussymbol | Lager voll |

Animationen lesen einen Simulation-Snapshot oder Events. Nie Produktion, Strom, Inventar oder Routing durch Animationsende auslösen. Keine globale Uhr als Quelle für Fortschritt. Prozessfortschritt optisch zwischen bestätigten Zuständen interpolieren; bei Pause/fehlendem Strom einfrieren. Für rotierende Lüfter ist eine kurze rein kosmetische Auslaufbewegung zulässig, wenn der Status weiterhin eindeutig ist. Kein hektisches Blinken, keine Stroboskop-Effekte. P0: ein animiertes Hauptteil je Produktionsmaschinentyp, sichtbare Banditems, Statusanzeige. P1: Klappen, sekundäre Motoren, Staub, Dampf, Funken (gepoolt und gedeckelt).

## 7. HUD und UI-Design

Stil: industrielles Bedienpanel, dunkle leicht transparente Flächen, helle technische Typografie, Orange für Auswahl/Primäraktion, klare Hierarchie, kleine Akzente. Kein überladener HUD-Rahmen. DOM/CSS, keine zusätzliche UI-Engine erforderlich. Lokale Systemfonts `Segoe UI`, Arial, sans-serif; Zahlen mit tabellarischen Ziffern. Basisabstand 8 px, Kartenradius 6–10 px, 1 px Kontur, keine permanenten großflächigen Blur-Effekte.

### 7.1 Layout 1920 × 1080 (schematisch, nicht maßstäblich)

```text
┌───────────────────────────────────────────────────────────────┐
│ IRON FRONTIER   [Lieferziel  12/60 | 0/30 | 0/60]  [FPS optional]│
│                                             ┌───────────────┐ │
│                                             │ Nächster Schritt││
│                                             │ 1/7 Generator  │ │
│                                             └───────────────┘ │
│                                                               │
│                              +                                │
│                  [E] Schmelzer untersuchen                    │
│                                                               │
│               [Baukosten / Fehlertext nur bei Bedarf]          │
│       [1 Miner][2 Band][3 Kurve][4 Ofen][5 Konstruktor]         │
│                  [6 Lager][7 Energie][8 Splitter]              │
│          B Baumenü · Tab Inventar · R Drehen · F Abriss        │
└───────────────────────────────────────────────────────────────┘
```

Schnellleiste auf 1080p möglichst einreihig, auf 720p bei Bedarf umbrechen oder kompakter werden, niemals abgeschnitten. Zielbereich bleibt sichtbar. Fadenkreuz ca. 14–20 px mit heller/dunkler Kontur; Interaktionshinweis darunter. HUD darf die Kamera nicht bei jedem UI-Update neu anlegen. Nur relevante Hinweise. Bei offenem Menü Welt abdunkeln, keine Bauaktionen zulassen.

### 7.2 Screens und Komponenten

| Screen | Aufbau | Visuelle Abnahme |
|---|---|---|
| Hauptmenü | Logo/Wortmarke, ruhiger Welthintergrund, Neues Spiel, Fortsetzen, Import, Einstellungen | Deaktivierter Fortsetzen-Button mit Grund; Version sichtbar |
| Baukatalog | Acht Karten mit Icon, Name, Kosten, Ports, Strom; 2–4 Spalten | Gewähltes Gebäude, fehlende Kosten und Kurvenrichtung eindeutig |
| Inventar | Item-Gitter, Mengen, Kapazitätsleiste, Rezeptliste mit Input/Output | Craft nur bei gültigem Zustand, Erklärung bei fehlendem Material |
| Maschinenpanel | Titel, Status, Rezept, Input/Output-Puffer, Fortschritt, Ist-/Sollrate, MW | Keine gefälschten Werte; Status bei jedem logischen Zustand korrekt |
| Lieferstation | Drei Zielzeilen, geliefert/benötigt, verfügbare Lagermenge, Lieferbutton | Fortschritt und Abschlussmeldung korrekt |
| Pause/Einstellungen | Fortsetzen, Speichern, Export, Respawn, Menü; Grafik, Audio, Renderer | Tastaturfokus, lesbare Einstellungen, Neustarthinweis bei Rendererwechsel |

### 7.3 Bauvorschau

Transparenter Ghost auf anvisierter Zelle, sichtbare Zellumrandung, Pfeile für Ein-/Ausgänge. Gültig: grün + Häkchen/„Bauen“. Ungültig: rot + Sperrsymbol und konkreter Grund (Zelle belegt, außerhalb Reichweite, Kosten fehlen etc.). Transparenz und Rendering des Ghosts dürfen Schatten oder Picking nicht verfälschen. Abrissmodus hat eigene deutliche Anzeige und selektiertes Ziel mit Rückerstattung. Auf hellen und dunklen Hintergründen ausreichend sichtbare Kontur; für Fehlermeldungen nicht nur Farbe verwenden.

### 7.4 Zugänglichkeit

Normale Textgröße 16 px bei 1080p als Richtwert; Kleinschrift mindestens 13–14 px, mit ausreichendem Kontrast. Text und interaktive Elemente möglichst WCAG-AA-Kontrast (4,5:1 für normalen Text). Menüs per Tastatur fokussierbar, Fokus sichtbar, kein Focus Trap außerhalb modaler Dialoge. Keine Funktion ausschließlich per Farbe. UI muss bei 1280 × 720, 1920 × 1080 und gängigem Windows-Browserzoom nutzbar bleiben. Audio ist optional, keine ausschließlich akustischen Warnungen.

## 8. Sound und Feedback

P0: eigene einfache/prozedurale oder passend lizenzierte Sounds. Materialität statt Film-Spektakel: kurzes metallisches Einrasten beim Bauen, dumpfer Klick beim Abriss, sanfte UI-Bestätigung, dezentes Maschinenbrummen. Lautstärke für Musik (falls vorhanden), Effekte und Master nicht erzwingen; Audio erst nach Nutzerinteraktion. Gleichartige Maschinen nach Entfernung und Lautstärke priorisieren; nicht hundert identische Loops gleichzeitig abspielen. P1: verschiedene Maschinen-Loops, räumliche Soundzonen, Wind, Vogel-/Alien-Laute. Stille ist einem dauernd übersteuerten Klangteppich vorzuziehen.

## 9. Rendering und Performance-Budget

Vorrang: `IRON_FRONTIER_HANDOVER.md` Abschnitt 6. RTX 5060 bei 1080p/High, 300 Gebäude → durchschnittlich mindestens 60 FPS als Ziel; Stresstest 1.000 Gebäude bei Medium → mindestens 30 FPS als Ziel. Keine gemessenen Werte. CPU, RAM, Browserrichtlinien unbekannt.

| Ressource | Startbudget / Maßnahme |
|---|---|
| Materialien | Gemeinsame Bibliothek; pro Maschine ideal 2–4 Material-/Mesh-Gruppen |
| Texturen | 512–1024 px für gemeinsame Materialien, maximal 2048 px für ausgewählte Atlanten/Umgebung nach Messung |
| Gebäude | Siehe Dreiecksbudgets; statische Teile instanzieren/teilen |
| Items | Pool oder Thin Instances je Itemtyp; keine Physikkörper |
| Vegetation | Thin Instances, deterministische Dichte, begrenzte Shadow Caster |
| Effekte | Optional globaler Pool; Startlimit 200 aktive Partikel, auf Low aus |
| Lichter | Eine Sonne + Ambient-/IBL-Lösung; keine individuellen Echtzeitlichter je Maschine |
| Schatten | Low aus, Medium 1024 px, High 2048 px gemäß Hauptspezifikation |
| Sichtweite | Low 100 m, Medium 160 m, High 220 m |
| Render-Skalierung | Low 70 %, Medium 85 %, High 100 % |

Kein blindes Erhöhen von Mesh- oder Texturkomplexität. Zuerst Benchmark, dann Optimierung. Instancing nur, wo Statusvariation und Bewegung korrekt bleiben; pro Maschine animiertes Element separat gepoolt/instanziert, statisches Gehäuse wiederverwenden. Frustum Culling, LOD bei Bedarf, kein tägliches Neuerzeugen von Meshes im Frame-Loop. HUD-Updates throtteln. Transparenz bei Gras, Ghost und FX begrenzen. Alle Grafikeffekte müssen im WebGL-2-Fallback entweder korrekt funktionieren oder kosmetisch deaktiviert werden; keine Gameplay-Abweichung.

## 10. Asset-Produktionspipeline für Coding-Agenten

### 10.1 Pflichtworkflow ohne zusätzliche Spezialsoftware

1. Lies Handover und dieses Dokument, prüfe vorhandene Asset-Verträge, Git-Status und Implementierungsstand.
2. Erstelle gemeinsame Material-Tokens und eine kleine Asset-Registry. Beginne mit einem technisch korrekten grauen Blockout im Raster.
3. Erstelle eine Testszene mit jedem Gebäudetyp, allen Rotationen, einem Kurvenpaar und einer angeschlossenen Produktionslinie. Prüfe Maßstab, Pivot, Ports, Kamera, Kollision und Ghost.
4. Ersetze den Blockout schrittweise durch prozedurale Babylon-Meshes mit klarer Silhouette und gemeinsamen Materialien. Priorisiere eine fertig wirkende Eisenlinie als visuelle Referenz.
5. Implementiere Status-/Prozessanimationen und Banditemdarstellung aus der vorhandenen Simulation.
6. Erzeuge lokale Icons und Umgebungsassets. Beleuchte die Welt nach Abschnitt 3.
7. Führe Browser- und Grafiktests, Screenshot-Review, Performance-Benchmark sowie Lizenz- und Buildprüfung aus. Dokumentiere echte Ergebnisse.

Dieser Pfad ist ausreichend für P0. Kein Zwang zu Blender, Cloud-3D-Generatoren, zusätzlichen Plugins oder bezahlten Assets.

### 10.2 Optionaler GLB-Workflow (nach freigegebener Tool-Verfügbarkeit)

Blender bzw. Blender-Python-Skripte für funktionale Maschinen; bei genehmigter Konfiguration Blender-MCP als Komfortschnittstelle. Meshy, Tripo oder fal können für organische Dekoration/Props Bild-zu-3D unterstützen, liefern aber keine garantiert maßhaltigen, animierbaren oder performanten Produktionsassets. Figma/Penpot optional für UI; Playwright und Babylon Inspector für Review. glTF Transform optional als Build-Time-Optimierer. Toolversionen vor Installation anhand offizieller Dokumentation prüfen und im Lockfile oder Tool-Manifest festhalten.

GLB-Pipeline: Konzept → Blockout → Modell → UV/Material → Rig/Animation (nur falls nötig) → GLB-Export → lokale Validierung → Sandbox-/Browser-Test → Importadapter → Benchmark. Quelle (`.blend` oder Skript) sowie Export reproduzierbar halten. Optional Mesh-/Texturkompression erst nach erfolgreichem Test beider Renderer, benötigte Decoder lokal bündeln. Keine nicht freigegebenen externen Datenübertragungen oder Laufzeit-API-Calls. Alle Assets und Abhängigkeiten müssen im Release lokal verfügbar sein.

### 10.3 Ordnerstruktur und Asset-Metadaten

```text
iron-frontier/
  ART_DIRECTION.md
  IRON_FRONTIER_HANDOVER.md
  docs/concepts/                  # Designreferenzen, NICHT im Spielbuild
  docs/IMPLEMENTATION_STATUS.md
  docs/PERFORMANCE.md
  docs/VISUAL_REVIEW.md
  THIRD_PARTY_NOTICES.md
  art/source/                     # optionale Blender-Dateien/Skripte
  public/assets/models/           # optionale ausgelieferte GLB-Modelle
  public/assets/textures/
  public/assets/icons/
  public/assets/audio/
  src/rendering/assets/           # Asset-Registry, prozedurale Meshes, Materialien
  tests/e2e/                       # visuelle Smoke-/Interaktionstests
```

Empfohlener Manifest-Eintrag (Beispiel, keine existierende GLB-Datei):

```json
{
  "id": "smelter",
  "source": "procedural",
  "cellFootprint": [1, 1],
  "visualBoundsMeters": [3.6, 4.4, 3.6],
  "pivot": "ground_center",
  "portConvention": "grid_v1",
  "animationNodes": ["anim_main"],
  "triangleBudget": 3500,
  "license": "project-original",
  "status": "planned"
}
```

`visualBoundsMeters` in x/y/z (Breite/Höhe/Tiefe); Maße in Abschnitt 5 hingegen Breite/Tiefe/Höhe. Registry ist Rendering-Metadaten, keine zweite Gameplay-Datenbank. IDs an vorhandene kanonische Building-IDs anpassen, keine redundanten Typen. Für fremde Assets Lizenz, Quelle, Autor (wenn erforderlich), Abrufdatum und Modifikationen in `THIRD_PARTY_NOTICES.md` vermerken. Keine Konzeptbilder als fertige Spieltexturen verwenden.

## 11. Meilenstein-Integration (kein separater Projektplan)

| Bestehender Meilenstein | Visuelles Ergebnis |
|---|---|
| M0 | Engine-Start, Testkamera, Materialtoken-Grundlage |
| M1 | Flache Startzone, erkennbare Erztypen, Himmel, Licht, Gelände, Props |
| M2 | Maßhaltige Blockouts aller acht Gebäude, Ports, Ghost und Bau-HUD |
| M3 | Animierte Produktionslinie und nachvollziehbare Statusanzeigen |
| M4 | Vollständige Spielmenüs, Ziel-/Lieferfeedback, verständliches Tutorial |
| M5 | Geladener Spielstand rekonstruiert optisch korrekt Gebäude, Items und Zustände |
| M6 | Finaler P0-Art-Pass, Material-/Sound-Pass, Benchmarks und Profilvergleich |
| M7 | Lokale Assets vollständig im Offline-Cache, Reviewbericht und Release-Smoke |

Nicht vor M3 in Detailmodellierung versinken. Kein Wechsel der Spiele-Engine, kein zusätzlicher Backend-Dienst, kein neues Gameplay-System für rein optische Wünsche. Vertikaler Slice vor einer vollständig dekorierten Welt.

## 12. Visuelle Abnahme / Definition of Done

- [ ] Alle acht P0-Bauwerke sowie die Startstation besitzen eigenständige, im Spiel unterscheidbare Silhouetten; keine reinen einfarbigen Platzhalter im finalen Art-Pass.
- [ ] Alle Modelle halten die Zellen- und Portkonvention ein, inklusive aller Rotationen und beider Kurvenrichtungen; optisch bündige Übergänge.
- [ ] Kein Clipping zwischen Items und festen Teilen auf geraden Bändern, Kurven und Maschinenübergängen in der Referenzlinie.
- [ ] Bau-Ghost, Abriss-Highlight und Ports auf Gras, Felsrand und hellem/dunklem Hintergrund verständlich.
- [ ] Statusanimationen folgen tatsächlichem Strom-, Rezept-, Input- und Outputzustand; Stau sichtbar, keine erfundenen Items.
- [ ] Erztypen sind im Spiel erkennbar und beschriftet, freie Baukorridore und Spawn korrekt.
- [ ] High/Medium besitzen glaubwürdiges Licht und Schatten; Low bleibt funktional und verständlich.
- [ ] HUD, Inventar, Baukatalog, Maschinenpanel, Lieferstation, Pause und Einstellungen bei 720p und 1080p ohne abgeschnittene Pflichtaktionen.
- [ ] Bei Menü, Fokusverlust und Pause keine versehentlichen Aktionen; visuelle Tests ergänzen, ersetzen aber keine Simulationstests.
- [ ] WebGPU und WebGL 2 nach verfügbarer Hardware funktional geprüft, oder Blocker explizit dokumentiert.
- [ ] Referenz- und Stressbenchmark gemäß Hauptspezifikation ausgeführt, soweit echte Hardware verfügbar ist; keine erfundenen FPS.
- [ ] Alle ausgelieferten Assets lokal vorhanden, lizenzgeprüft, Offline-Start erfolgreich; Konzeptbilder nicht in den Spiel-Precache aufnehmen.

### 12.1 Screenshot-Review

Erstelle reproduzierbare Screenshots mit festem Seed, Kameraposition und Auflösung. Speichere sie unter `art/review/` oder als CI-Artefakt, nicht im Release-Bundle. Mindestansichten: `01_spawn`, `02_machine_lineup`, `03_active_iron_line`, `04_belt_curve_splitter`, `05_build_ghost_invalid`, `06_machine_panel`, `07_inventory_720p`, `08_overload`, `09_benchmark_300`, `10_webgl_fallback`. Je Bild Renderer, Profil und Commit dokumentieren. Visuell prüfen: Silhouette, Kontakt zum Boden, Lichtrichtung, Portanschluss, Textkontrast, Clipping und Lesbarkeit. Automatisierte Screenshot-Vergleiche mit Toleranzen für GPU-Unterschiede; keine pixelgenaue Gleichheit verschiedener Renderer verlangen. In `docs/VISUAL_REVIEW.md` Ist-Stand, Abweichungen und nächste Korrektur festhalten.

## 13. Direktprompt für Codex / Claude Code

```text
Lies IRON_FRONTIER_HANDOVER.md und ART_DIRECTION.md vollständig sowie die vorhandenen Projektregeln und den aktuellen Implementierungsstand. Betrachte docs/concepts/IF_CONCEPT_01_WORLD_AND_MACHINES.png, falls du Bilddateien sehen kannst. Wenn nicht, nutze die textlichen Form- und Materialvorgaben.

Die technische Handover-Datei bleibt maßgeblich für Gameplay, Datenwerte, Raster, Scope und Meilensteine. ART_DIRECTION.md ergänzt nur die visuelle Umsetzung. Behandle Konzeptkunst nicht als Screenshot, maßstäblichen Bauplan oder fertiges 3D-Modell.

Implementiere zunächst gemeinsame Materialien, Asset-Verträge und eine technische Testszene. Erstelle danach eigene prozedurale Maschinen und eine optisch hochwertige Eisen-Produktionslinie mit sichtbaren Banditems und korrekten Animationen. Nutze exakte Port- und Zellkonventionen, echte Simulationszustände, gemeinsame Materialien und Instanzen. Implementiere die übrigen P0-Assets im passenden Meilenstein. Nutze keine nicht freigegebenen oder kostenpflichtigen Tools, keine Originalspiel-Assets und keine Laufzeit-CDNs.

Führe Typecheck, Tests, Build und Browser-Review aus. Erstelle echte Screenshots und dokumentiere tatsächlich ausgeführte Benchmarks, Fehler, Hardwareblocker und Lizenzquellen. Halte den bestehenden Build lauffähig. Arbeite an der nächsten offenen P0-Aufgabe, statt lediglich ein weiteres Konzept zu schreiben. P1-Effekte erst nach P0-Abnahme.
```

## 14. Offene Entscheidungen und bewusst gesetzte Defaults

Die Palette, Maschinenhöhen, Port-Geometrie, visuelle Budgets und UI-Abstände sind vorgeschlagene, in sich konsistente Startwerte. Sie wurden ohne weitere Nutzervorgabe gewählt und dürfen nach Sichtprüfung angepasst werden, sofern die technische Schnittstelle konsistent bleibt. Nicht verifiziert: reale FPS, konkrete GPU-Auswahl, Unternehmensfreigabe, finale Geometrie, Modelllizenzen externer Bibliotheken und tatsächliche Browserdarstellung. Diese Datei liefert die Spezifikation, keine fertigen 3D-Modelle, Texturen oder ein fertiges Spiel. Die Konzeptzeichnung ist KI-generiert und erfordert bei Modellierung technischen Abgleich.
