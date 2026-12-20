# C · Gelände

## C00 Generatorvertrag festlegen

Prüfe die Abnahme B09. Definiere unter `src/core` einen eigenen, versionierten Generator für neue Welten neben dem Testgenerator. Leite Teilwerte aus Seed, globaler Koordinate und Zweck ab. Keine Zufallsfolge, deren Zustand von der Ladereihenfolge abhängt.

**Prüfung** · Neuer Unit-Test mit zwei Seeds und vertauschter Abrufreihenfolge. Gleiche Eingaben ergeben gleiche Werte, unterschiedliche Seeds verändern die Stichprobe. Test- und Bestandswelten bleiben gleich.

**Danach** · C01

## C01 Höhen und Übergänge erzeugen

Erzeuge in C00 Höhen für Ebenen, Täler und Berge. Definiere die Einheit der Höhen und berechne gemeinsame Eckpunkte in globalen Koordinaten. Reserviere geeignete Start- und Ankunftsflächen.

**Prüfung** · Prüfe Nachbarabschnitte in beiden Reihenfolgen und die äußere Kartenecke. Identische Kantenwerte und endliche Höhen auch auf 128 × 96. Prüfe Start und Rückkehr für mehrere feste Seeds.

**Danach** · C02

## C02 Steigungen und Baugrund prüfen

Ergänze die Geländeabfrage aus A04 und die Bauprüfung in `src/simulation/world.ts`. Leite Neigung und Fundamentbedarf aus der gesamten Grundfläche ab. Dokumentiere Grenzwerte und begründe sie am Vier-Meter-Raster. Lasse Höhenübergänge für spätere Brücken und Tunnel abfragbar.

**Prüfung** · Teste flachen Boden, genau den Grenzwert, knapp darüber, ein Fundament und eine mehrzellige Anlage über eine Abschnittskante. Vorschau und Ausführung stimmen überein. Prüfe `industrial-foundations.test.ts`.

**Danach** · C03

## C03 Gelände begehbar darstellen

Verbinde C01 mit `src/rendering/landscape.ts` und `src/player/controller.ts`. Halte Darstellung, Bodenkollision und Bauhöhe konsistent. Nutze die bestehende Testumgebung für einen Start auf neuem Gelände.

**Prüfung** · Prüfe `movement.spec.ts` und die neuen Geländetests. Überquere eine Abschnittsgrenze zu Fuß, lade dort und kehre zurück. Keine sichtbaren Spalten, schwebenden Gebäude oder Positionssprünge. Wiederhole die Bestandsprüfungen für Gelände.

**Danach** · D00
