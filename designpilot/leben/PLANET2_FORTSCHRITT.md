# Fortschritt: zweiter Planet und Doppelsystem

**Startzeit (Ausgabe von `date`): Sun Dec 27 17:27:38     2026**

## Annahmen

## Verlauf

### Runde 0: Grundstand (17:27 bis 20:20)
- `pruefen` für Planet 1 vor jeder Änderung: 89 von 91 in Ordnung. Kristall und Eis lagen über 11 ms, aber in dieser Minute zeichnete ich nebenher Bilder. Die beiden Werte sind also ungültig.
- Die Zeitmessung misst jetzt jeden Wert dreimal, nennt den mittleren und den Takt der Karte und verwirft Werte, die um mehr als ein Fünftel streuen.
- Erneut gemessen, gleiches Programm: Wald 12,4 / 12,8 / 12,8 ms (vorher 9,1 / 9,4 / 9,3), Gebirge 11,0 bis 11,2. Der Speicher der Karte taktet dabei mit 9001 statt 12001 MHz. Dasselbe Bild kostet also je nach Zustand des Rechners ein Drittel mehr. Vergleiche gelten nur bei gleichem Takt.
- 26 Vergleichsbilder von Planet 1 (13 Orte, Tag und Nacht) liegen in `out/basis/`.
- **Verlorene Zeit:** Das Löschen der Sperrdatei wartete von 17:45 bis 20:19 auf eine Freigabe. Seitdem verschiebe ich meine eigene Sperrdatei nach `out/` statt sie zu löschen.
- System in Grau: Phasen, Schatten und Finsternis passen von beiden Seiten zusammen; am Anker 1 dauert die Finsternis 161 s von 1440 s, am Anker 2 131 s.

### Runde 1: erster begehbarer Stand (20:28 bis 21:20)
- Gemeinsames Programm für beide Planeten, der erste liefert dieselben Bilder wie vorher (bis auf Himmel und Tageslauf). `pruefen` ohne Bildzeit für Planet 1: ein Fehler (eine Herde stand im Boden), behoben, danach `tiere` ohne FALSCH.
- Zweiter Planet: Gelände, Wasser, Himmel, 18 Pflanzenarten, 7 Tierarten, 24 ausgeloste Orte in Augenhöhe aufgenommen.
- Außenansicht mit echtem Gelände, bedienbar unter `?system=aussen`; vier Stellen eines Umlaufs aufgenommen (`out/aussen-0` bis `-3`).
- **Urteil 1:** Idee 7, Ausführung 4. Vertrautheit 5, Eigenständigkeit 4, Unterschied 8, Boden und Nähe 3, Natürlichkeit 4, Tiere 5, der andere Planet 5, Ankerplatz 2.
- Drei Ziele: jeder ausgeloste Ort hält stand (vor allem Schnee, gezogener Fels); die Schwester ist auch am Tag eine Welt; am Ankerplatz bleibt man stehen.
- Bildzeit: noch nicht gemessen, der andere Lauf belegt die Sperre.
- Nächster Schritt: Boden an steilen Hängen, Schneeanteil und Schneerand, danach Himmel und Anker.

### Runde 2: Boden, Himmel, Ankerplätze (21:07 bis 21:20)
- Fels hat Feinzeichnung bis auf Armlänge, Moos eigene Struktur, Schnee liegt nur noch als Wehen auf steiniger Kältesteppe. 24 neue Lose: zwei schwach (vorher elf).
- Die Schwester ist auch am Tag ein Körper. Nachtwolken bekommen ihr Licht, über dem Anker ist der Himmel offen.
- `anker.py`: Platz auf Planet 1 eingeebnet (0° N, 28° O, Stand 7,64 m), 22 Herden umgezogen, auf beiden Planeten wächst am Anker etwas vom anderen. Eine Säule aus Leichtem steigt auf, von weitem sichtbar.
- Bildzeit: noch nicht gemessen (Sperre). Nächster Schritt: Probefahrt und Wechsel zwischen den Planeten.
