# Neue Umgebung: Bäume, Fels, Fluss

Stand 23.12.2026. [Vergleich.html](Vergleich.html) zeigt das Tal vorher und nachher, mit eigener Kamera am Ufer.

- **Bäume:** Schirmbaum, Federbaum und Strauch aus Zweigkarten mit Alphatextur. Jede Form liegt einmal im GLB und wird mehrfach platziert. Die Blatttexturen malt `variant.py` selbst.
- **Basalt:** Der Scan (398.000 Dreiecke) ist auf 9.000 Dreiecke mit Farb- und Normalmap gebacken und farblich an den Fels im Tal angeglichen.
- **Steine:** Größere Steine sind neu geformt, kleiner Kies ist unverändert.
- **Fluss:** drei Schichten. `Ufer` ist der nasse Kiesstreifen, `Wasser` färbt sich nach Tiefe, `Schaum` liegt an Steinen und Uferlinie.
- **In den Viewern statt im GLB:** durchscheinende Blätter (Material `Laub`) und die Bewegung der Wellen (Material `Wasser`). Bei einer Übernahme ins Spiel müssen diese wenigen Zeilen aus `viewer.js` mit.
- Die fertige Linie kommt aus `../linie/valley.glb`. Wer die Maschinen ändert, baut zuerst `linie` und danach `natur`.
- `alt/` enthält nur die Aufnahmen früherer Stände aus der Ufer-Kamera. Die GLB-Dateien dort sind feste Verknüpfungen auf die Originale.

Befehle wie in [../miner2/README.md](../miner2/README.md), mit `natur` statt `miner2`. Interaktiv: `node .\babylon.mjs --dir=natur --view`, Kameras mit den Tasten 1 bis 5.

Der Basalt ist aus dem Scan von b_nealie abgeleitet (CC BY 4.0, Namensnennung nötig). Alle Quellen stehen in [../README.md](../README.md).
