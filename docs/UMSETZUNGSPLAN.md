# Iron Frontier – Umsetzungsplan ab V0.9.9

Stand 17.12.2026 · Ausgangsversion 0.9.9 · Referenzcommit `031465a20cd583a788ef386eeea1cd97738009d4`

**Ergänzung vom 19.12.2026 nach V0.9.13.** Nächster Auftrag ist [V0.9.14 – Stabilität und Vorbereitung der Spielwelt](ANWEISUNG_V0.9.14.md). Anschließend beginnt [V0.10 – Living World](ANWEISUNG_V0.10.md) mit einem Vergleich zweier entfernter Betriebe auf einer Karte mit 512 × 512 Feldern.

## Ziel und Geltung

Vom ersten Handwerkzeug bis zur autonomen Industriezivilisation soll jede Entwicklungsstufe eine sichtbare Verbesserung bringen. Spieler sollen abwägen können, ob sie beispielsweise Erz vor Ort anreichern, eine Bahnstrecke bauen oder mit Abwärme eine Siedlung versorgen. Vereinfachungen sind sinnvoll, wenn sie den Zusammenhang zwischen Ursache und Wirkung erhalten und Routinearbeit begrenzen.

1. Produktionswege und Mengen bleiben nachvollziehbar.
2. Maschinen zeigen ihre Funktion und ihren Zustand.
3. Alternative Verfahren haben unterschiedliche Kosten, Ausbeuten und Standortanforderungen.
4. Wiederkehrende Aufgaben werden mit fortschreitender Technik automatisierbar.
5. Die Simulation läuft unabhängig von der sichtbaren Umgebung auch für entfernte Betriebe weiter.

Die Umsetzung beginnt mit **V0.9.10**. Spätere Nummern und Zahlenwerte sind Planungsziele. Die bisher für V0.10 vorgesehene [Raumfahrt](../IRON_FRONTIER_MASTER_HANDOVER/versions/V0.10_SPACEFLIGHT.md) bleibt als Entwurf für 1.x erhalten. Vor einer Umnummerierung die [bestehende Roadmap](ROADMAP_V09X.md), [Entscheidungen](DECISIONS.md) und [Projektübergabe](../IRON_FRONTIER_MASTER_HANDOVER/MASTER_HANDOVER.md) abgleichen. Dieser Plan beschreibt künftige Arbeit. Der [Entwicklungsstand](IMPLEMENTATION_STATUS.md) dokumentiert ausgelieferte Funktionen.

## Reihenfolge und Abhängigkeiten

| Abschnitt | Version | Ergebnis | Umfang |
|---|---|---|---|
| Fundament | 0.9.10 Industrial Rebalance | Material-, Energie- und Produktionsbalance | Mittel |
| | 0.9.11 Engineering Interface | Bedienung und Produktionsanalyse | Mittel |
| | 0.9.12 Industrial Immersion | Grafik, Animationen und Atmosphäre | Groß |
| | 0.9.13 Restarbeiten | Bedienung, Kollision, Logistikanzeige und Optik | Mittel |
| | 0.9.14 Stabilität | Speichergrenzen, Stromanzeige, Versorgung und Leistungsmessung | Klein |
| Industrialisierung | 0.10 Living World | Spielwelt, Gelände und Lagerstätten | Sehr groß |
| | 0.11 Heavy Industry | Industrielle Produktionsketten | Groß |
| | 0.12 Power Engineering | Kraftwerke, Energie und Wärme | Groß |
| | 0.13 Transport & Infrastructure | Verkehr und Infrastruktur | Sehr groß |
| Zivilisation | 0.14 Automation & Maintenance | Automatisierung, Wartung und Robotik | Groß |
| | 0.15 Civil Development | Bevölkerung und Siedlungen | Sehr groß |
| | 0.16 Industrial Economy | Wirtschaft und Handel | Groß |
| Langzeitspiel | 0.17 Research & Progression | Technologiebaum und Spezialisierung | Mittel |
| | 0.18 Sustainable Industry | Kreislaufwirtschaft und Umwelt | Groß |
| | 0.19 Industrial Civilization | Endspiel und Langzeitmotivation | Mittel |
| | 1.0 Iron Frontier | Gesamtabnahme und Veröffentlichung | Groß |
| Expansion | 1.x Space Age | Raumfahrt und weitere Planeten | Sehr groß |
| | 2.0 Stellar Civilization | Interstellare Zivilisation | Langfristig |
| | 3.0 Galactic Civilization | Galaktische Expansion | Langfristig |

## Technische Leitlinien

- Zehn Simulationsticks pro Sekunde beibehalten. Physikalische Größen ganzzahlig rechnen, Einheiten an Schnittstellen ausweisen. Zielgrößen sind g, ml, m bzw. Untereinheiten, W, J und Zehntelgrad. Vorhandene präzise Einheiten wie kJ bleiben bis zu einem fachlichen Änderungsbedarf erhalten. Anzeige in kg/t, L/m³, m/km, kW/MW/GW, kWh/MWh, °C, km/h und Stück/min bzw. t/h.
- Materialdaten zentral führen. Nettomasse, Verpackung, Transportvolumen, Gebindegröße, Materialklasse und Lagerform unterscheiden. Recyclingprodukt und Ausbeute sowie Brennwert, Reinheit und Temperatur erst mit der zugehörigen Spielmechanik ergänzen.
- Produktion, Strom, Transport und später Wirtschaft, Siedlungen und Umwelt verändern den Simulationszustand. Oberfläche und 3D-Ansicht lesen ihn aus. Unsichtbare Anlagen produzieren weiter.
- Ausgangsformate sind Klassik 23 und Foundations 25. Auch ältere unterstützte Spielstände bleiben ladbar. Regelversion und Speicherformat getrennt betrachten. Keine stillen Änderungen an laufenden Aufträgen, Fracht, Reservierungen, Karten oder Beständen. Vor einer Migration Sicherung und Wiederherstellung testen. Klassik behält seine Regeln. Alte Fixtures und Goldtests bleiben erhalten.
- Vor Eingriffen in Datenintegrität oder inkompatible Schnittstellen Architektur und Rückfallweg dokumentieren. Jede Stufe muss einzeln prüfbar und spielbar bleiben.

## V0.9.10 – konkrete Arbeitspakete

| Nr. | Paket | Aufgabe und Nachweis | Risiko |
|---|---|---|---|
| 01 | A | Referenzcommit, lokale Änderungen, Prüfläufe und offene Abnahmen dokumentieren. Bestehende Benchmarks schützen. | L1 |
| 02 | A | Automatische Materialbilanz aller Katalogrezepte mit Vergleichsfällen und Bericht, ohne Regeländerung. | L2 |
| 03 | B | Materialmodell und Regelversionen festlegen. Netto- und Transportgewichte sowie Flüssigkeiten trennen. | L3 |
| 04 | B | Ladepfade, Sicherung und Kompatibilität für bestehende Partien vor Regeländerungen prüfen. | L3 |
| 05 | B | Materialwerte und Rezepte korrigieren, Nebenprodukte und vereinfachte Verluste dokumentieren. | L2 |
| 06 | B | Planer, Transport, Reservierungen und Lager gemeinsam abgleichen. Fracht darf weder verschwinden noch doppelt entstehen. | L2 |
| 07 | C | Einstieg, Werkzeug, Handabbau und Baukosten zusammen abstimmen. Zeiten messen. | L2 |
| 08 | C | Mechanischen Kleinminer erproben und mit direkter Elektrifizierung vergleichen. | L2 |
| 09 | D | Leistung, Brennstoff, Wärme, Speicher und Netzberechnung gemeinsam abstimmen. | L3 |
| 10 | E | Persönliches Inventar und Baumaterialien trennen. Traglast erst nach nutzbarer Transportalternative reduzieren. | L2 |
| 11 | F | Klassik und Foundations durchspielen. Späte Ketten, Lager, Energie und Lieferziele prüfen. | L2 |
| 12 | F | [Balancebericht](BALANCE_REPORT.md), Entscheidungen, Bedienung und Versionshinweise aktualisieren. | L1 |
| 13 | F | Unabhängige Gesamtabnahme mit Befunden und offenen Punkten. | L3 |
| 14 | F | Browserbuild, ZIP und Desktopversion prüfen und lokal bereitstellen. | L2 |

### A – Ausgangswerte messen

Referenz für den Vergleich ist der oben genannte Commit. Vor dem Start waren die Löschung von `AGENTS.md`, Änderungen an `docs/benchmark-300.json` und `docs/benchmark-1000.json` sowie der lokale Ordner `design/` vorhanden. Sie bleiben unberührt. Typecheck und Lint bestanden. Der Referenzlauf ohne die neuen Bilanztests ergab 795 bestandene und 20 übersprungene Tests in 109 Testdateien. Die persönliche Spielerabnahme und die menschliche Zeitmessung des Einstiegs bleiben offen.

Die [Materialbilanz](MATERIALBILANZ.md) wird im Projektverzeichnis mit `npm.cmd run balance` erzeugt. `npm.cmd run balance -- --check` vergleicht den Bericht mit dem aktuellen Katalog ohne ihn zu ändern.

Quellen sind `src/data/catalog.ts`, `materials.ts`, `fluids.ts` und die Maschinentakte in `src/simulation/production.ts`. Für jedes Rezept Eingang, Ausgang, alle Nebenprodukte, Flüssigkeitsmengen, Differenz, Dauer, Nennenergie und Ausstoß je Minute erfassen. Mehr Ausgabemasse ohne Quelle hervorheben. Die heutigen Gewichte gelten je Transportgebinde einschließlich Verpackung. Solange Nettomassen oder Dichten fehlen, sind Differenzen Prüfhinweise. Keine erfundenen Umrechnungen von Litern in Kilogramm. Bergbau, Ernte, Feldwerkstatt und andere Quellen außerhalb des Rezeptkatalogs separat ausweisen.

### B – Materialsystem und Rezeptkorrekturen

**Umsetzung im Entwicklungsbuild.** Jede Welt behält ein festes Regelprofil. Das Paar aus Schema- und Inhaltsversion wird vor dem Weltaufbau validiert. Klassik schreibt weiterhin 23/22. Vorhandene Foundations-Stände 24/23 und 25/23 bleiben im bisherigen Profil und schreiben 25/23. Neue Partien über „Neues Spiel“ verwenden 25/24, einschließlich der Prüfung des planetaren Auftrags. Es findet keine automatische Übernahme alter Partien in die neuen Regeln statt. Bei Strukturänderungen ein neues Schema verwenden.

Eine gebuchte Einheit ist ein Gebinde. Bruttomasse = Nettomasse + Verpackungsmasse, sofern beides bekannt ist. Bisherige Transportwerte für alte Partien unverändert verwenden. Ladeprüfung, Fertigung, Feldwerkstatt, Fluidnetz, Planer und Anzeige müssen auf dasselbe Regelprofil zugreifen. Ein laufender Auftrag bezieht seinen Ausstoß beim Abschluss aus dem Rezept. Ein Wechsel während des Auftrags würde daher die bereits bezahlte Ausgabe ändern.

Vor Nr. 05 alte Fixtures, Goldtests über 10.000 Ticks und Fortsetzung während laufender Maschinen- und Werkstattaufträge prüfen. Bei teilbeladenen LKW und Zügen zählt reservierte Ware zur geplanten Nutzlast, liegt aber bis zum Verladen im Quelldepot. Buchung, Ladeprüfung, Storno und Rücktransport jeweils mit und ohne Ladeunterbrechung vergleichen. Unbekannte Versionspaare ablehnen und Wiederherstellung aus einer Sicherung testen.

Nettowerte in kg je Gebinde für das Industrieprofil. Alle Werte einschließlich Transportverpackung und Volumen stehen in der [Industriebilanz](MATERIALBILANZ_INDUSTRIE.md). Die automatisierte Prüfung deckt alle 45 Rezepte ohne Flüssigkeiten ab. Zehn Rezepte mit Flüssigkeiten bleiben ohne Dichteangaben offen.

| Material | kg | Material | kg |
|---|---:|---|---:|
| Eisenerz | 50 | Kupfererz | 50 |
| Eisenbarren | 25 | Kupferbarren | 25 |
| Eisenplatte | 25 | Eisenstange | 5 |
| Stahlbarren | 25 | Stahlträger | 100 |
| Kohle | 25 | Kalkstein | 25 |
| Beton | 50 | Biomasse | 10 |

Ein Eisenbarren ergibt eine Platte oder fünf Stangen, vier Stahlbarren einen Träger. Bei Bauteilen steht die Differenz für Verschnitt und Ausschuss. Für die spätere Gesamtabnahme weiterhin Produktionsraten, Lager, Beladung und Lieferdauer je Ziel prüfen.

### C – Spielbeginn

Start mit sichtbarem Flöz, eindeutigem Werkzeughinweis und Materialcheckliste. Feldwerkstatt, Meiler und Ofen führen zur ersten Mechanisierung, dann zu Strom, Eisenlinie und Kupfer. Die geringere Handförderung setzt niedrigere Anfangskosten voraus.

| Gerät | Ziel in Erz/min | Antrieb |
|---|---:|---|
| Hammer und Meißel | 12 | Hand |
| Handbohrer | 24 | Hand |
| Kleinminer als Prototyp | 30 | Brennstoff |
| Miner I / II / III | 60 / 120 / 240 | Strom |

Zielzeiten ab Spielstart sind unter einer Minute bis zum Rohstoff, drei Minuten zur Werkbank, fünf zum Barren, 10–15 zum automatischen Abbau, 20–25 zur Eisenlinie und 30–45 zur Kupferlinie. Automatisierte Durchläufe und menschliche Spieltests getrennt auswerten. Zeit zur ersten Platte, Wartezeiten und Abbruchstellen festhalten.

### D – Energie

Biomassegenerator 250 kW, Miner I 40 kW, Schmelzer 100 kW, Konstruktor 30 kW und Forschungsstation 50 kW als Versuchswerte. Bandantrieb berücksichtigen. Prozesswärme und mechanischen Strombedarf getrennt erfassen. Brennstoffreichweite, Lastabwurf, Speicherverlust, Netzübergänge und Wiederanlauf testen. Keine isolierte Änderung einzelner Zahlen ohne Prüfung der gesamten Linie.

### E – Bauversorgung

Persönliches Inventar → Handwagen → Bauwagen → Baustellenlager → Baulogistiknetz → Lieferdrohnen. Zunächst Handwagen und erreichbare Lager erproben. Entnahme, Abbruch, Rückbau und volle Lager ohne Verlust testen. Die späteren Stufen folgen mit Automatisierung und Fahrzeugtechnik.

### F – Freigabe

Leere Welt bis zur automatischen Fertigung, späte Industrie und Versorgung, beide Regelmodi und Fortsetzung aus alten Spielständen prüfen. Erreichbarkeit, Zeiten, Energie, Lager und Transport im Balancebericht dokumentieren.

## V0.9.11 – Engineering Interface

1. Baukatalog mit Symbolen, drehbarer Vorschau, Kosten, Fehlmengen, Leistungsbedarf, Abmessungen, Anschlüssen und Forschung.
2. Maschinenansicht mit Materialfluss, Puffern, Prozessfortschritt, Soll/Ist pro Minute, Auslastung und Leistung.
3. Engpässe durch die Lieferkette bis zur Ursache verfolgen, etwa Motor → Rotor → Draht → Stromausfall → leeres Kohlelager. Schleifen erkennen und Sprung zum Gebäude anbieten.
4. Pipette, Einstellungsübernahme, mehrgeschossige Baugruppen, Bandverlegung, Bauvorschau ohne Material, Rückgängig und Schnellleisten erweitern.
5. Karte in den Mittelpunkt rücken. Regionen, Ebenen, Verkehr, Netze und Warnungen am Rand anzeigen. Wegpunkte in der Welt darstellen.

Abnahme bei 1280 × 720 und 1920 × 1080 sowie größeren Ansichten. Hauptaktionen und Karte müssen ohne unnötiges Scrollen erreichbar sein. Tastatur und Maus in beiden Perspektiven prüfen.

## V0.9.12 – Industrial Immersion

Stilisierter industrieller Realismus auf Basis der [Konzeptzeichnungen](concepts/ARTWORK_HANDOVER.md). Vier-Meter-Raster vorerst erhalten. Augenhöhe, Türen, Treppen, Geländer, Bandbreite, Maschinen und Fahrzeuge aufeinander abstimmen.

- Bohrkopf, Ofen, Walzen, Greifarme, Pumpen, Turbinen und Lüfter an Produktionsfortschritt koppeln. Stillstand, Stau und Stromausfall sichtbar unterscheiden.
- Bodenübergänge, Felsen, Baumgruppen, Wasser, Spuren und bearbeitete Industrieflächen ergänzen.
- Tagesverlauf, Arbeitslicht, Fenster, Schatten und atmosphärische Entfernungseffekte ergänzen.
- Betriebszustände, Fahrzeuge, Materialien und Warnungen akustisch unterscheiden.

Abnahme in Ego- und Draufsicht, beiden Modellstilen und den Grafikprofilen. Bildvergleich und Leistungsmessung verbinden.

## V0.10 – Living World

Erst einen Abschnitt mit entfernter laufender Fabrik und reproduzierbarem Speichern testen. Danach größere Karten zulassen. Leere Bereiche brauchen keine vollständige Simulation.

| Karte | Raster | Kantenlänge |
|---|---:|---:|
| Bestand | 96 × 96 | 384 m |
| Tutorial | 128 × 128 | 512 m |
| Klein | 512 × 512 | 2.048 m |
| Standard | 1.024 × 1.024 | 4.096 m |
| Groß | 2.048 × 2.048 | 8.192 m |

Weltstartwert und Generatorversion bestimmen Höhen, Biome, Gewässer, Gebirge, Wälder und Rohstoffe. Lagerstätten erhalten Vorrat, Konzentration, Tiefe, Fördergrenze und Erschließungskosten. Probennahme, Scanner, Fahrzeuge und später Drohnen und Satelliten erschließen die Karte. Steigungen, Fundamente und Baugrund bereiten Brücken und Tunnel vor.

Abnahme mit mehreren Startwerten, garantierten erreichbaren Startressourcen, identischer Generierung, alten Karten, unveränderten Restvorräten nach Laden und korrekter Produktion außerhalb der Sichtweite.

## V0.11 – Heavy Industry

- Bergwerk → Brecher → Aufbereitung mit Abraum → Hochofen mit Koks und Kalkstein → Roheisen, Schlacke und Prozessgas → Stahlwerk mit Sauerstoff und Schrott → Bleche, Träger, Draht und Guss.
- Kalkstein und Ton → Rohmühle → Drehrohrofen → Klinker → Zementmühle → Beton mit Sand, Kies und Wasser.
- Kupfer, Aluminium, Glas, Kunststoffe, Chemie, Batterien, Halbleiter und Schrottverwertung schrittweise vertiefen.

Einfache Verfahren bleiben für den Einstieg verfügbar. Die verbesserte Ausbeute, Leistung oder Energieeffizienz muss die Investition in eine neue Fabrik begründen. Nebenprodukte brauchen einen Abnehmer oder eine Lageroption.

## V0.12 – Power Engineering

Spannungsebenen, Transformatoren, Umspannwerke, Übertragungsgrenzen, vereinfachte Verluste und Schutz ergänzen. Thermische Kette aus Lager, Dampfkessel, Turbine, Generator, Kondensator, Kühlturm und Wasseraufbereitung. Vorhandene Reaktorkühlung und Wiederanlauf integrieren. Solar-, Wind-, Wasser- und Geothermieanlagen sowie Biogas ergänzen. Batterie-, Wärme- und geeignete Pumpspeicher, Notstrom und Lastabwurf erproben. Abwärme für Fernwärme, Gewächshäuser oder Prozesse nutzen. Abnahme durch einen vollständigen Netzausfall mit erfolgreichem Schwarzstart.

## V0.13 – Transport & Infrastructure

Schotter, Asphalt, Fahrspuren, Kreuzungen, Ampeln, Steigungen, Brücken und Tunnel. Transporter, Stapler, LKW, Muldenkipper, Tankwagen und Schwertransporter nach Einsatzgebiet unterscheiden. Eingebaute Akkus laden, Kraftstoff tanken und Verbrauch mit Strecke und Beladung verknüpfen. Bestehende Blockreservierungen um Weichen, sichtbare Signale, Kurvenradien, Wagentypen, Oberleitungen, Fahrpläne und Rangieren erweitern. Abnahme mit Gegenverkehr, Ladeengpass, leerer Rückfahrt und gespeicherter Fahrt.

## V0.14 – Automation & Maintenance

Sensoren und Steuerungen um Durchfluss, Temperatur, Leistung, Logik, Prioritäten und bedarfsabhängige Aufträge erweitern. Beispiel für Hysterese – Stahlwerk unter 500 Stück bei mehr als 15 % Stromreserve einschalten und über 1.500 Stück abschalten. Betriebszeit und Überlast beeinflussen planbaren Verschleiß. Ersatzteile, Schmierstoffe und Service automatisierbar machen. Transportroboter, Wartungs- und Baudrohnen sowie Hochregallager folgen.

## V0.15 – Civil Development

Bevölkerung in Gruppen simulieren. Bildung führt von Schülern über Fachkräfte zu Technik, Ingenieurwesen und Forschung. Attraktivität wirkt auf Zuzug und Qualifikation. Dekoration schrittweise durch funktionale Einrichtungen ergänzen. Bedürfnisse um Heizung, Kleidung, Medizin, Bildung, Verkehr, Freizeit, Entsorgung und Luftqualität erweitern.

| Stufe | Einwohner als Ziel | Neue Funktion |
|---|---:|---|
| Außenposten | 10 | Grundversorgung |
| Weiler | 50 | Landwirtschaft |
| Dorf | 200 | Handwerk und Schule |
| Kleinstadt | 1.000 | Fachkräfte und Dienstleistungen |
| Stadt | 5.000 | Hochschule und Krankenhaus |
| Großstadt | 25.000 | Hochtechnologie |
| Metropole | 100.000 | Großprojekte |

Skalierung anhand des Platzbedarfs, der Versorgungsleistung und der Simulationskosten prüfen. Bisherige Stufen und Ziele in alten Partien erhalten.

## V0.16 bis V1.0 – Wirtschaft und Langzeitspiel

- **0.16** Optionales Geldsystem, Ein- und Verkauf, Produktionskosten, Löhne, Verträge, regionale Nachfrage, Handel und Investitionen. Eine Partie ohne Geldsystem bleibt möglich.
- **0.17** Die je Release eingeführten Technologien zu alternativen Wegen bündeln. Metallurgie, Energie, Logistik und Bauwesen führen zur Elektrotechnik, dann zu Robotik, Chemie, Kerntechnik und Hochtechnologie. Mehrere Wege zum Abschluss durchspielen.
- **0.18** Abwasser, Emissionen, Luft- und Wasserqualität, Deponien, Filter, Recycling, Renaturierung und geschlossene Stoffkreisläufe.
- **0.19** Alternative Ziele für Produktion, Forschung, autonome Versorgung, Nachhaltigkeit, Handel und Raumfahrtvorbereitung. Laufende Eigenproduktion, Reserven und Versorgungsqualität über ein Zeitfenster messen. Reine Startvorräte dürfen das Autonomieziel nicht erfüllen. Kurze Ausfälle abgestuft werten. Freies Spiel nach Erfolg erhalten.
- **1.0** Vollständige Durchläufe, menschliche Abnahme, Leistung, Kompatibilität, Dokumentation und Auslieferung. Danach Raumfahrt und spätere Zivilisationsstufen anhand der bestehenden Entwürfe neu einordnen.

## Spielmodi als langfristige Zielprofile

| Option | Kreativ | Entspannt | Standard | Simulation |
|---|---|---|---|---|
| Baukosten | Keine | Reduziert | Normal | Normal |
| Rohstoffe | Unendlich | Unendlich | Große Vorräte | Endlich |
| Energie | Optional | Vereinfacht | Normal | Erweitert |
| Wartung | Aus | Aus | Automatisierbar | Vollständig |
| Wirtschaft | Optional | Optional | Optional | Aktiv |
| Umwelt | Aus | Gering | Normal | Erweitert |
| Transportgewicht | Optional | Vereinfacht | Aktiv | Aktiv |
| Bevölkerung | Optional | Vereinfacht | Aktiv | Erweitert |
| Wetter | Optional | Gering | Normal | Erweitert |

Klassik bleibt als Kompatibilitätsmodus erhalten. Neue Profile erst mit ihren jeweiligen Mechaniken einführen.

## Qualität und Arbeitsweise

1. Vor dem Paket Git-Stand und lokale Änderungen erfassen. Keine fremden Änderungen, Fixtures oder Benchmarkreferenzen überschreiben.
2. Anforderungen und Abnahme festlegen. Routinearbeit, komplexe Umsetzung, Architektur bei offenen Datenfragen und unabhängige Prüfung nach dem adaptiven Projektworkflow trennen.
3. Gezielte Unit- und Integrationstests für Bilanz, Energie, Durchsatz, Fracht, Ausfälle, deterministisches Laden und Weltgenerierung. Mehrstündige Simulationen für Langzeitverhalten.
4. Typecheck, Lint, Vitest, Build und Browserprüfungen. Beide Durchspielmodi, bei visuellen Änderungen Bilder in 720p und 1080p und menschliche Sichtprüfung. Vor Release Desktop-App und portable Fassung sowie Bytevergleich mit ZIP und Browserbuild.
5. Referenzziele sind 60 FPS in der 1080p-Szene, mindestens 30 FPS mit 1.000 Gebäuden, p95-Tick unter 10 ms und keine verworfenen Ticks. Später 5.000 und 10.000 Gebäude gesondert untersuchen. Szene, Hardware, Backend, Regelmodus und Stil mit jeder Messung festhalten.
6. Ergebnisse, Reparaturen, offene Risiken und tatsächliche Spielerabnahme getrennt dokumentieren. Keine ungefragten Commits oder Veröffentlichungen.
