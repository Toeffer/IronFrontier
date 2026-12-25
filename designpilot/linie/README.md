# Kolonielinie: Bohrturm, Förderband, Lichtbogenofen

Stand 23.12.2026. [Vergleich.html](Vergleich.html) zeigt die Linie gegen die früheren Stände, mit eigener Kamera für die Schmelze.

- **Schmelze:** neu gebaut als elektrischer Lichtbogenofen mit drei Elektroden, Trafo, Kühleinheit und Gießtisch. Seit dem 24.12.2026 laufen die Barren auf dem Rollgang nach rechts hinaus. Der Einlauf liegt an derselben Stelle wie vorher.
- **Förderband:** Form unverändert, Oberflächen neu gebacken.
- **Miner:** wird fertig aus `../miner3/valley.glb` übernommen. Wer den Miner ändert, baut zuerst `miner3` und danach `linie`.
- **Strom:** zwei Masten aus `../gebaeude/modelle/Mast.glb`, Freileitungen zu Turm und Ofen. Am Boden liegt kein Stromkabel mehr.
- `Line_Machines` (Schmelze und Band) nutzt drei Texturen mit 4096 × 4096 Pixeln in `textures/`. Glut, Lichtbögen und Lampen liegen in `Line_Lamp`.
- `alt/` enthält nur die Aufnahmen der früheren Stände aus der Schmelze-Kamera. Die GLB-Dateien dort sind feste Verknüpfungen auf die Originale.
- Das Modell ist statisch, ohne Detailstufen.

Befehle wie in [../miner2/README.md](../miner2/README.md), mit `linie` statt `miner2`. Quellen und Lizenzen stehen in [../README.md](../README.md).
