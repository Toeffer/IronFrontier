# Miner, dritter Entwurf: elektrischer Bohrturm

Stand 23.12.2026. Moderne Kolonietechnik in hellem Verbundweiß, Graphit und wenig Oxidrot. [Vergleich.html](Vergleich.html) stellt ihn den beiden früheren Entwürfen gegenüber.

- Der Bohrer läuft senkrecht durch einen Bohrkragen in das Vorkommen. Ein elektrischer Bohrkopf fährt an zwei Schienen. Das Erz verlässt den Turm an derselben Stelle wie bisher.
- Strom kommt über die Freileitung auf der Krone und den Trafo hinten. Masten und Leitungen setzt erst `../linie`. Es gibt keine Feuerung und keinen Dampf.
- Der grüne Ring am Bohrkopf und die Statuslichter sind ein eigenes Material (`M2_Status`) und lassen sich je Betriebszustand umfärben.
- Schmelze und Förderband haben nur Lack- und Lampenfarbe gewechselt.
- Das Modell ist statisch, ohne Detailstufen. Backen, Boden und Tal kommen aus `../miner2/variant.py`; dieser Ordner wird für den Bau gebraucht.

Befehle wie in [../miner2/README.md](../miner2/README.md), mit `miner3` statt `miner2`. Quellen und Lizenzen stehen in [../README.md](../README.md).
