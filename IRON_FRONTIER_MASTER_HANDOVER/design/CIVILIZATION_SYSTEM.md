# Zivilisationssystem — Stufen 0 bis 3

## Prinzip und Fortschritt

Die Zivilisationsstufe ist ein persistenter Meilenstein, kein automatisches Ergebnis hoher Produktionszahlen. Die Fabrik liefert nicht mehr ausschließlich für sich selbst, sondern erfüllt verlässliche Nachfrage und Megaprojekte. Einmal erreichte Stufen bleiben erhalten; aktuelle Versorgung und Krisen werden separat angezeigt. Keine Bestrafung durch vollständigen Fortschrittsverlust. Keine Online-Pflicht und keine Echtzeitproduktion bei geschlossenem Spiel.

| Stufe | Umfang | Anforderungen (Entwurfsstand) |
|---|---|---|
| 0 — Pionier | V0.1–V0.7 | lokale Produktion, Forschung, mehrstufige Industrie, Energie und Transport |
| 1 — Planetar | V0.8–V1.0 | mehrere Siedlungen, zuverlässige regionale Versorgung, planetare Infrastruktur, Orbit und Abschlussprojekt |
| 2 — Stellar | V2.0 | mehrere Himmelskörper, unabhängige Kolonien, verlässliche Raumfracht, funktionierender Dyson-Schwarm |
| 3 — Galaktisch | V3.0 | mehrere autonome Sternsysteme, stabile interstellare Lieferketten, dezentrale Megastruktur |

## Siedlungen ab V0.8

Siedlung = Region + Bevölkerungszahl + Wohnkapazität + diskrete Bedarfsklassen + Vorräte + Dienstleistungsstatus + Wachstumscounter. Kein einzelner NPC in der autoritativen Simulation nötig; animierte Bevölkerung optional. Versorgung über physische Depots, nicht Inventarteleport. Bedarf pro 100 Einwohner je Spielminute als initiale Spielbalance: 10 Nahrung, 20 L Trinkwasser, 2 MW Leistung (kontinuierlich), ab nächstem Komfortlevel 4 Konsumgüter. Baukits für Wohnraum (z.B. 20 pro 10 Plätze), Gesundheit und weitere Services später. Ganzzahlige Akkumulatoren bei Teilmengen. Vorratspuffer für mindestens 10 Minuten; UI zeigt Zeit bis Mangel und Herkunft.

Alle 60 simulierten Sekunden: Bedarf atomar aus vorhandenem Bestand buchen, Servicequote aus gelieferten/benötigten Mengen berechnen, kein negativer Vorrat. Wachstum nur bei freiem Wohnraum und 5 aufeinanderfolgenden vollständig versorgten Minuten; +5 Einwohner je Minute als Startwert. Bei Mangel Wachstum stoppt, nach 5 Minuten sinkt Attraktivität, Bevölkerung wandert langsam ab bis zu definierter Untergrenze; keine plötzliche totale Vernichtung. Spieler kann Notversorgung und Priorität setzen. Ausgaben und tatsächliche Nachfrage in Produktionsstatistik. Automatische Lieferaufträge werden aus konkretem Bedarf erzeugt, nicht durch unendliche Nachfrage bei vollem Lager. Wachstum erhöht Nachfrage sichtbar, sodass Optimierung belohnt wird.

## Meilensteine, Wirtschaft und Megaprojekte

- V0.8: erste Siedlung aus Pionierlager; Wohnraum, Wasser, Nahrung, Strom und Konsumgüter. P0 Ziel 100 Bewohner über 10 simulierte Minuten versorgt. Startbedarf kleiner halten, um Aufbau zu ermöglichen.
- V0.9: mindestens drei Regionen und zwei Siedlungen mit komplementären Ressourcen, nachweislich kontinuierliche Versorgung trotz Entfernung.
- V1.0: vorgeschlagen 1.000 Einwohner über mindestens drei Siedlungen; Versorgung ≥95 % je Pflichtbedarf über 20 simulierte Minuten, planetare Energie- und Transportnetze, orbitales Projekt. Kein bloßes Warten: alternative regionale Strategien und Notfalltests.
- V2.0: mindestens drei erschlossene Himmelskörper in einem System, zwei produktive Offworld-Standorte, Dyson-Schwarm liefert definierte Nutzleistung tatsächlich an ein Netz; 30 simulierte Minuten stabil, kein Überleben allein durch Startgeschenke.
- V3.0: mindestens drei Sternsysteme, autonome Kolonieversorgung über unterbrochene Route hinweg, ein abgeschlossenes Megaprojekt aus Modulen verschiedener Systeme. 30 simulierte Minuten Pflichtbedarf stabil. Konkrete Mengen vor Release-Beginn aus Balancing ableiten.

Megaprojekt = Anforderungen an Waren, Bauabschnitte, lokale Leistung und optionale kontinuierliche Dienste. Lieferung aus Depots mit echter Eigentumsübertragung, Fortschrittsstufen sichtbar, gespeicherte Materialien nicht doppelt zählbar. Kein Freischalten durch reines Anklicken. Abschluss als spielerischer Sieg, Sandbox bleibt. Alternative Rezepte und Projekte geben Entscheidungen statt Zwang zu einer einzigen Megafabrik.
