# V0.9.5 Industrial Foundations

Implementierungsplan vom 15.12.2026 vor dem Aufbau der orbitalen Industrie.

## Ziel und Abnahme

Eine neue Welt beginnt mit Werkzeug. Der Spieler schlägt Erz, sammelt Pflanzen, verarbeitet das Material und baut eine erste verkabelte Fabrik. Im Spieltest soll der erste Miner nach etwa 15 bis 25 Minuten erreichbar sein. Dieses Zeitfenster ist eine Hypothese für die Spielerabnahme.

Vorhandene Fabriken behalten ihre Regeln. Auch nach erneutem Speichern müssen alte Netze funktionieren. Bestehende Fixtures und der Goldtest bleiben unverändert. Die Simulation entscheidet über Erträge und Energie in festen Ticks. Babylon zeigt den Zustand an.

## Pakete in Reihenfolge

1. **V0.9.1 Perspektive.** Eigene Handschuhe, Arme, Hammer und Meißel mit Schlag, Rückbewegung, Gesteinssplittern und Klang. Werkzeugwechsel beim Verkabeln, Bewegung beim Gehen. Bei Menü, Pause und Zielverlust endet der Schlag. Sicht und Auswahl bleiben frei.
2. **V0.9.2 Handarbeit.** Erz mit mehreren Schlägen gewinnen, Vegetation für Brennstoff sammeln. Werkbank und früher Ofen ermöglichen zeitgebundene Verarbeitung ohne Strom. Keine fertigen Startbauteile. Der Miner setzt eigene Metallverarbeitung voraus. Abbruch, Platzmangel und Speichern dürfen keine Waren verdoppeln oder verlieren.
3. **V0.9.3 Elektrifizierung.** Brennstoff und explizite Leitungen für neue Welten. Strommast und Anschlussmaterial schon vor der Industrieforschung verfügbar. Leitungslänge, Anschlusszahl, Materialkosten und Rückgabe prüfen. Erzeugung nach tatsächlich gelieferter Energie abrechnen. Kein Gratisstrom über Funk oder Mastfläche. Bei Ausfall muss ein manueller Neustart möglich bleiben.
4. **V0.9.4 Industriephysik.** Masse und Volumen für Güter, Grenzen für Transporte, gemeinsame Antriebe für Förderbandabschnitte, tragfähige Aufstellung schwerer Gebäude und Förderhöhe für Pumpen. Spielwerte und vereinfachte Modelle offenlegen. Keine vollständige Struktur- oder Strömungssimulation.
5. **V0.9.5 Integration.** Einstiegshilfe, Diagnose, Balance, Regression und Spieltest. Eine Eisenlinie muss vom leeren Inventar bis ins Lager erreichbar sein. Kabeltrennung und Brennstoffmangel müssen die Produktion stoppen. Laden muss dieselben Ergebnisse liefern.

## Prüfung

Nach jedem Paket den Browserbuild prüfen. Neue Logik gezielt testen, anschließend Typecheck, Lint, Vitest samt Goldtest, Build und Browserprüfungen. Vor Release zusätzlich Durchspieltest, Desktop-Paket und beide Desktop-Prüfungen gemäß AGENTS.md. Bestehende Benchmarkdateien schonen. Ergebnisse und offene Abnahmen in den Projektprotokollen ausweisen.

## Später

Wetter, flächendeckende Abwärme, Wartung und detaillierte elektrische Netzberechnung bleiben spätere Erweiterungen. Der Orbit (1.x Space Age, früher V0.10) behält eigene Energie- und Transportgrenzen.
