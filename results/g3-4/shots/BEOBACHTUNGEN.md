# G3 – Bildpaare (Lauf g3-4, 21.12.2026)

Godot 4.8 Forward+ (Vulkan, RTX 5060) links, Babylon.js 8.26.0 WebGPU (Edge, Adapter nvidia/blackwell) rechts.
1920×1080, Zeit eingefroren, gleiche Kamera, gleiche GLBs und dieselbe Lichttabelle aus `world.json`.
Die Godot-Bilder stammen aus Lauf g3-1 (Godot wurde danach nicht mehr geändert).
`*_pair.jpg` zeigt beide Bilder nebeneinander.

Babylon-Kalibrierung (`babylon/src/world.ts` LIGHT_SCALE): Sonne ×π, Umgebung ×1,8, Arbeitslicht ×22, Nebeldichte ×0,5.
Die Faktoren wurden an Bodenflächen-Mittelwerten abgeglichen; die Probe-Bilder liegen in `results/g3-probe`.
Ohne diese Faktoren war Babylon 20–45 % dunkler (Lauf g3-2).

| Bild | Mittlere Luminanz Godot / Babylon | Beobachtung |
|---|---|---|
| 01_miner_mittag | 136,4 / 132,6 | Gleiche Form und Schattenlage. Bohrstange, Antrieb, Klappe und Erzstück sind in beiden sichtbar. In Babylon wirken Metallteile (Turmrahmen, Bandträger) dunkler, weil ohne Umgebungstextur nichts gespiegelt wird; Godot spiegelt die Hintergrundfarbe. Der Nebel am Horizont ist in Babylon etwas dichter. |
| 02_linie_daemmerung | 82,7 / 85,3 | Die Stimmung (oranger Himmel, Streiflicht) ist gleich. In Godot ist das Gras etwas grüner, in Babylon brauner. Die Lampenmasten leuchten in Babylon hell auf. |
| 03_linie_nacht | 19,5 / 22,7 | Godot zeigt einen klaren warmen Lichtkegel auf Band und Boden. Babylon verteilt das Licht flacher (1/d² statt 1/d, nur per Faktor angeglichen). Die Masten direkt unter der Lampe sind in Babylon überstrahlt. Statuslampen und Ofenglühen sind in beiden sichtbar. |
| 04_fluss_waldrand | 137,4 / 131,3 | Baum, Busch, Ufer und Berg sind deckungsgleich. In Godot ist das Wasser hellblau (Spiegelung der Hintergrundfarbe), in Babylon dunkel-graublau. Die Felsen am Berg sind in Godot kontrastreicher. |
| 05_aussicht_berg | 152,4 / 147,9 | Die Fernwirkung ist nach der Nebelkalibrierung gleich, der ferne Waldrand bleibt in beiden erkennbar. Der Fluss ist in Babylon deutlich dunkler, aus demselben Grund wie bei 04. |

Fazit G3: Mit vier Kalibrierfaktoren entsteht dieselbe Szene; Licht, Schatten, Tag/Nacht und Nebel sind vergleichbar.
Unterschiede bleiben bei spiegelnden Flächen (Wasser, Metall) und bei der Lichtabnahme der Punktlichter.
In beiden Fällen bekommt Godot den besseren Eindruck „umsonst“ (Hintergrundreflexion, weichere Abnahme).
Babylon bräuchte dafür eine Umgebungstextur und eigene Lichtabnahme-Einstellungen.
Schattenartefakte gab es nur in Babylon (Lauf g3-1: Streifen auf dem Gelände); behoben mit bias 0,002 / normalBias 0,02.
Godot zeigt mit seinen Standardwerten keine.
