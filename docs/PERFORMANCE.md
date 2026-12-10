# Leistungsprüfung
Am 9. Dezember 2026 lief der gebaute Client lokal in Edge 158.0.4370.61 (Playwright, Headless, WebGPU). CPU: AMD Ryzen 9 8940HX. Der Browser meldete den Adapter **rdna-2**, auch mit angeforderter Hochleistungs-GPU. Windows meldete über `nvidia-smi` zusätzlich eine NVIDIA GeForce RTX 5060 Laptop GPU mit Treiber 596.36. Damit bleibt die Messung auf dieser GPU offen.

| Messwert | Referenzfabrik | Stresstest |
|---|---:|---:|
| Gebäude / Bandzellen | 300 / 220 | 1.000 / 800 |
| Sichtbare Items, Mittel | 217,25 | 797,24 |
| Fenster / Profil | 1920 × 1080 / High | 1920 × 1080 / Medium |
| Renderauflösung | 1920 × 1080 | 1632 × 918 |
| Mittlere FPS | **56,85** | **54,60** |
| Framezeit Median / p95 | 15,7 / 22,7 ms | 18,6 / 23,5 ms |
| Simulationsschritt p95 | 1,4 ms | 1,0 ms |
| Verfallene Ticks | 0 | 0 |
| Draw Calls im letzten Messbild | 156 | 154 |

Die Referenz unterschreitet auf dem vom Browser gewählten Adapter das 60-FPS-Ziel. Die p95-Grenzen von 25 ms pro Bild und 5 ms pro Simulationsschritt wurden eingehalten. Der Stresstest lag über seinem 30-FPS-Ziel. Laufzeitbedingungen im normalen sichtbaren Browser, Energieprofil und andere Prozesse können die Werte verändern.

## Reproduktion
`npm run build` und `npm run benchmark` ausführen. Alternativ im Hauptmenü **Einstellungen → Leistungsmessung** öffnen. Ein eigener Seitenaufruf erzeugt eine isolierte Fabrik. Er öffnet keinen Save-Slot. Je Größe laufen 10 s Aufwärmphase und 60 s Messzeit. Feste Kamera bei (132, 105, 46), Ziel (131, 0, 109). WebGPU/WebGL und Profil stehen im Ergebnis. Die JSON-Rohdaten liegen in [benchmark-300.json](benchmark-300.json) und [benchmark-1000.json](benchmark-1000.json).

Jede Fabrik enthält zwei produzierende Linien mit Erzabbau, Generator, Schmelzern, Konstruktoren und Lagern. Geschlossene, portkorrekte Transportstrecken bewegen zusätzliche Waren. Die Tests zählen die Gebäude, prüfen alle Bandausgänge und verlangen echte Platten- und Drahtproduktion. Die Szene verwendet über 2.300 dünne Instanzen für die Vegetation, gemeinsame Maschinenmodelle und wiederverwendbare Matrixpuffer für Waren. Gezählt werden Banditems im Sichtkegel. Statuslampen sind getrennt.

## Draufsicht in 0.1.2

Am 10. Dezember 2026 lief die 256-m-Draufsicht in Edge 158.0.4370.61 auf WebGPU mit dem Browseradapter `rdna-2`. Das Fenster maß 1920 × 1080 Pixel. Je Fabrik folgten auf 10 Sekunden Aufwärmzeit 60 Sekunden Messzeit.

| Messwert | 300 Gebäude | 1.000 Gebäude |
|---|---:|---:|
| Profil und Renderauflösung | High · 1920 × 1080 | Medium · 1632 × 918 |
| Mittlere FPS | 117,72 | 177,12 |
| Framezeit Median / p95 | 8,4 / 16,1 ms | 4,3 / 11,3 ms |
| Simulationsschritt p95 | 0,2 ms | 0,2 ms |
| Sichtbare Waren, Mittel | 219,12 | 799,12 |
| Verworfene Ticks | 0 | 0 |
| Draw Calls im letzten Messbild | 163 | 163 |

Die beiden Läufe verwenden das jeweilige Referenzprofil. In PowerShell aktiviert `$env:IRON_FRONTIER_BENCHMARK_VIEW='overview'` die Draufsicht für `npm run benchmark`. Die Rohdaten stehen in [benchmark-overview-300.json](benchmark-overview-300.json) und [benchmark-overview-1000.json](benchmark-overview-1000.json).

## Nächste Hardware-Abnahme
In einer genehmigten sichtbaren Edge- oder Chrome-Sitzung den im Spiel angezeigten Renderer und die Browserdiagnose mit der GPU-Engine im Task-Manager abgleichen. Nur wenn die RTX 5060 tatsächlich rendert, den Lauf als Zielhardwaremessung beschriften. Es wurden keine Browser-, Windows- oder Unternehmensrichtlinien geändert.
