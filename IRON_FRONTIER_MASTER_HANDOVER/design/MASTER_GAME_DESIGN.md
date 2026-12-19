# Master Game Design — From Nothing to Civilization

## Vision und Spielerfantasie

Du beginnst als Pionier an einer Versorgungsstation und baust eine selbstständig produzierende Industrie. Jede neue Ressource schafft einen Anlass zur Erkundung, jede Technologie verändert die Gestaltung von Fabriken, und jedes größere Projekt verlangt die Koordination bestehender Lieferketten. Ab V0.8 erhält die Produktion einen zusätzlichen Zweck: reale, im Spiel modellierte Bedürfnisse einer Zivilisation. Die Endgame-Fantasie ist ein beobachtbares, selbst entworfenes industrielles Netzwerk über Planeten und Sterne hinweg. Die Stufen 0–3 sind eine freie spielerische Interpretation der Kardaschow-Skala, keine Behauptung, reale astronomische Leistungswerte exakt nachzubilden.

## Spielschleifen und Entscheidungen

- Minuten: Rohstoffe finden, Maschinen platzieren, Leitungen verbinden, Rezept auswählen, Status lesen, ersten Output sehen. Feedback unmittelbar und eindeutig.
- Zehn bis dreißig Minuten: Engpass analysieren, Produktionsrate berechnen, zusätzliche Vorkommen erschließen, neue Technologie freischalten, bisherige Produktion skalieren oder effizienter umbauen.
- Stunden: mehrere Fabriken, Versorgung von Projekten, alternative Produktionswege, räumliche Spezialisierung, neue Regionen und Transportmodi.
- Langfristig: neue Zivilisationsstufe über verlässliche Versorgungsleistung und Megaprojekte; frühere Fabriken bleiben Teil des Netzes. Nach Abschluss Sandbox, keine künstliche Endlosschleife aus immer höheren Liefermengen.

## Designregeln

1. Freischaltungen sollen einen qualitativen Unterschied erzeugen (Mehrfacheingang, Schienen, Fluidnetz, Signale, Fernversorgung, Orbit), nicht nur Multiplikatoren. Alternative Rezepte bieten Trade-offs aus Fläche, Energie, Material und Transport.
2. Keine Forschungspunkte aus reiner Wartezeit. Forschung verbraucht definierte Waren und besitzt eine kurze, sichtbare Bearbeitungszeit; wiederholte Lieferung automatisierbar. Freischaltungen persistent und monoton. Anforderungen und Herkunft fehlender Waren im UI anklickbar.
3. Produktionsstatistiken zeigen Soll, Ist, Verbrauch, Output, Puffer, Auslastung und konkreten Blockierungsgrund. Rezepte in Einheiten/min vergleichbar. Planungsmodus rechnet idealisierte Kapazität getrennt von tatsächlichem Durchsatz. Keine automatischen kostenlosen Materialien.
4. Erkundung soll wirtschaftliche Wahl erzeugen: nahe, arme Vorkommen vs. ferne, ergiebige; Gefälle und Korridore; niemals alle benötigten Ressourcen unerreichbar. Seed und versionierte Terrain-Generatoren; alte Weltbereiche erhalten.
5. Rohstoffe im frühen Spiel standardmäßig unerschöpflich, aber mit Förderrate begrenzt. Endlichkeit optional später; keine Sackgasse ohne Recycling, Umzug oder erneuerbare Alternative. Kein obligatorisches Survival-Gemetzel, kein Verlust sämtlicher Fabriken durch Stromausfall.
6. Gebäude sind modular, Ports eindeutig; bestehendes 4-m-Raster als Ausgangspunkt. Neue Größen erst mit occupancy footprint und getesteter Rotation. Bauen, Rückbau, Kopieren und Blueprint-Funktion sollen Materialkosten korrekt buchen. Blueprint-Komfort ab V0.6 optional, kein Duplizieren von Items.
7. Strom, Logistik, Kapazität und Siedlungsbedarf erklären Engpässe. Fehlerzustände bleiben stabil, haben sichtbare Ursachen und mindestens einen Wiederherstellungspfad. Stromnetz benötigt Schwarzstart-Option; erste Technologien dürfen nicht durch eigene Voraussetzung blockiert werden.

## Fortschrittsphasen

| Phase | Spieler kann | Qualitativer Sprung |
|---|---|---|
| T0 Handwerk | sammeln, bauen, grundlegende Versorgung | vorhandener MVP; nicht künstlich verlängern |
| T1 Mechanisierung | Erze fördern, Kohle und Basismetalle verarbeiten | unabhängige Produktion |
| T2 Industrialisierung | Stahl, Mehrfacheingang, Stromnetz, Forschung | verknüpfte Produktionslinien (V0.3) |
| T3 Chemie | Pumpen, Raffinerien, Flüssigkeiten | Stofffluss und Nebenprodukte (V0.4) |
| T4 Digitalisierung | Schaltkreise, Computer, Steuerungen | kontrollierbare Automatisierung (V0.5) |
| T5 Regionale/planetare Industrie | Transport, Energie, Siedlungen | Fernlogistik, echte Nachfrage (V0.6–V0.9) |
| T6 Raumfahrt | Orbit, Startfenster, Orbitalfabriken | andere Produktionsorte (1.x Space Age, früher V0.10/V1.0) |
| T7 Stellare Industrie | Asteroiden, weitere Planeten, Energieernte | Systemnetz (V2.0) |
| T8 Galaktische Industrie | autonome Kolonien, interstellare Routen | dezentrale Zivilisation (V3.0) |

## Balance, UX und Playtests

Ziel V0.3: 3–5 Stunden Erstspielzeit als Hypothese, nicht harte Pflicht oder Leerlauf. Vor jeder neuen Rezeptstufe eine erreichbare kurze Erfolgsschleife. Zielgrößen an tatsächliche Raten anpassen; wenn Wartezeit ohne sinnvolle Entscheidungen entsteht, Ziele reduzieren oder parallele Aufgaben eröffnen. Tracke lokal in Testläufen Zeit bis erster Miner, Stahl, Motor, Abschluss; manuelle Arbeit, Zahl fehlgeschlagener Platzierungen, Leerlaufphasen, Gründe für Abbruch. Keine Telemetrie an Server. Teste Anfänger und Spieler mit bestehendem Save. Produktionsplaner als Hilfsmittel, nicht Pflicht, um Fortschritt zu verstehen.

HUD zeigt aktives Ziel, Schnellleiste, Interaktion und Status; Inventar/Technologie/Statistiken über separate, pausierende Menüs im frühen Spiel. Ab regionaler Übersicht klarer Pausenmodus und keine versteckte Offline-Produktion. Tastaturzugänglichkeit, nicht nur Rot/Grün, skalierbares UI, deutsche Texte, englische stabile IDs; Lokalisierungsschlüssel statt Text in Simulationsdaten.
