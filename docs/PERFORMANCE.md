# Leistungsprüfung

## V0.9.14 E · Tag und Nacht (D-81)

Gemessen am 19.12.2026 im selben laufenden Aufbau mit fester Mittagsphase (0,5) und fester Mitternacht (0), dazu im normalen 24-Minuten-Verlauf über die Dämmerung. Messwerkzeug: `IRON_FRONTIER_BENCHMARK_DAYTIME=noon|midnight|dusk npm run benchmark`, Ergebnisse in `docs/benchmark-v0914-<Szene>-<Tageszeit>.json` (zweiter Durchgang). Hardware: WebGPU-Adapter „blackwell“ (NVIDIA, genaue Karte meldet der Browser nicht), Edge 159.0.4402.55, Fenster 1920 × 1080, Konzeptstil, 10 s Aufwärmen, 60 s Messung.

| Szene | Tagesphase | Durchgang 1 FPS / Median ms | Durchgang 2 FPS / Median ms | p95-Bild ms | p95-Tick ms | verworfene Ticks | Draw Calls | Arbeitslichter |
|---|---|---|---|---|---|---|---|---|
| Referenz 300, High, 1920 × 1080 | Mittag | 220 / 4,2 | 181 / 5,5 | 6,0–6,1 | 0,3 | 0 | 303 | 0 |
| Referenz 300, High, 1920 × 1080 | Mitternacht | 240 / 4,2 | 180 / 5,5 | 4,3–6,1 | 0,2–0,3 | 0 | 304–305 | 10,2 |
| Referenz 300, High, 1920 × 1080 | Dämmerung 0,734–0,776 | 216 / 4,2 | – | 7,8 | 0,3 | 0 | 304 | 10,0 |
| Referenz 1000, Medium, Render 1632 × 918 | Mittag | 238 / 4,2 | 179 / 5,5 | 4,8–6,3 | 0,4–0,6 | 0 | 294 | 0 |
| Referenz 1000, Medium, Render 1632 × 918 | Mitternacht | 238 / 4,2 | 197 / 5,1 | 4,9–6,1 | 0,4–0,5 | 0 | 295–296 | 10,1 |
| Referenz 1000, Medium, Render 1632 × 918 | Dämmerung 0,734–0,776 | 222 / 4,4 | – | 5,8 | 0,4 | 0 | 295 | 10,2 |

- **Tagesphase geprüft:** Die Messdateien halten Phase, Nachtwert und Sonnenstärke fest. Mittags sind Nachtwert 0 und Sonnenstärke 1,27, um Mitternacht Nachtwert 1 und Sonnenstärke 0,32. In der Dämmerung steigt der Nachtwert von 0,41 auf 1, die Sonnenstärke fällt von 0,88 auf 0,32. Nachts brennen rund zehn Arbeitslichter an den sechs arbeitenden Maschinen, mittags keines.
- **Vergleich:** Im selben Durchgang sind Mittag und Mitternacht gleich schnell. Die Arbeitslichter kosten ein bis zwei Draw Calls. Zwischen den Durchgängen liegt eine Drift von etwa 20 %, die beide Tagesphasen gleich trifft (abwechselnd gemessen).
- **Projektziele:** 60 FPS in der 1080p-Referenzszene (gemessen mindestens 180), mindestens 30 FPS bei 1.000 Gebäuden (mindestens 179), p95-Tick unter 10 ms (höchstens 0,6) und null verworfene Ticks sind in allen Läufen erfüllt.
- **Abweichung von der Anweisung:** Es gibt keine Industrie-Messszene mit vielen arbeitenden Maschinen. Gemessen wurde deshalb in der klassischen Referenzfabrik. Tageslicht und Arbeitslicht hängen nicht vom Regelprofil ab. Nur auf dieser einen Hardware gemessen. Schwächere Grafikkarten und WebGL 2 sind nicht gemessen.

## V0.9 D · Zehn belegte Regionen

Messung vom 14.12.2026 auf einem AMD Ryzen 9 8940HX unter Windows mit Node 24.18.0. [Rohdaten](performance-v09-10-regions.json) und [Prüfstand](../tests/integration/ten-regions-load.test.ts). Der Test taktet drei unabhängige Kopien von v22-230 und ein zusätzliches Werk mit 300 Gebäuden. Zusammen sind das zehn belegte Regionen mit 555 Gebäuden, sechs Siedlungen, sechs LKW und drei Überlandleitungen. Es gibt keinen Verkehr zwischen den vier Welten. Die Messung belegt die Last mehrerer gleichzeitig laufender Regionen. Sie erfasst weder eine vollständig verbundene Zehn-Regionen-Welt noch die Grafik.

Nach 1.200 Aufwärmticks in einem getrennten Zustand folgten 3.000 gemeinsame Schritte. Die fünf simulierten Minuten dauerten 4,32 s. Die Laufzeit für alle vier Welten pro Schritt lag bei 0,90 ms im Median, 3,42 ms am 95. Perzentil und 10,03 ms im Maximum. Die CPU-Zeit betrug im Mittel 1,79 ms pro Schritt. Das Zeitbudget beträgt 100 ms. Der größte gemessene Prozessspeicher inklusive Vitest betrug 111,6 MiB, der größte belegte JavaScript-Heap 41,7 MiB. Stichproben alle 60 Ticks können kurzzeitige Spitzen auslassen. Alle sechs Siedlungen waren fünf Minuten vollständig versorgt. Lieferungen, Strom und Produktion liefen weiter.

Wiederholung in einer frischen PowerShell im Projektordner mit `$env:IRON_FRONTIER_MEASURE_10_REGIONS='1'` und `node node_modules/vitest/vitest.mjs run tests/integration/ten-regions-load.test.ts`. Diese Option schreibt ausschließlich die oben verlinkten Rohdaten neu.

## V0.9 D · Grafik in drei Regionen

Edge 159 im Headless-Modus bei 1920 × 1080, Profil High, mit der Option `--force_high_performance_gpu`. Der Blick geht vom Ostpass auf die Siedlung. Gemessen wurden 60 Sekunden nach zehn Sekunden Aufwärmzeit mit v22-230. Die Simulation umfasst 85 Gebäude und Straßen. Die Kamera lädt 59 davon. Beide Siedlungen waren vollständig versorgt, die Überlandleitung lieferte 2 MW. Beide Läufe verwarfen null Ticks.

| Backend | Gemeldete GPU | Mittlere FPS | Frame p95 | CPU für Darstellung p95 | GPU p95 | Simulation p95 |
|---|---|---:|---:|---:|---:|---:|
| [WebGL 2](benchmark-planetary-webgl2.json) | NVIDIA GeForce RTX 5060 Laptop GPU | 59,89 | 16,80 ms | 4,70 ms | 4,90 ms | 0,20 ms |
| [WebGPU](benchmark-planetary-webgpu.json) | blackwell | 57,34 | 16,90 ms | 9,60 ms | keine Zeitstempel | 0,40 ms |

WebGL 2 lieferte 1.797 GPU-Zeitproben. Bei WebGPU lässt sich die reine GPU-Zeit aus diesem Lauf nicht bestimmen. Die Messung trifft keine Aussage über die automatische Adapterwahl im sichtbaren Spiel. Für die Wiederholung in einer frischen PowerShell `$env:IRON_FRONTIER_BENCHMARK_PLANETARY='1'` setzen, für WebGL 2 zusätzlich `$env:IRON_FRONTIER_BENCHMARK_RENDERER='webgl2'`. Danach `node node_modules/@playwright/test/cli.js test -c benchmark.config.ts -g 'Referenz planetary'` aufrufen. Das schreibt nur den jeweiligen planetaren Bericht.

## V0.9 C4 · Sichtbereich

Bei 1280 × 720 hält die Draufsicht mit 32 m im Werk 31 der 85 Gebäude und Straßen der Teststände v21-210, v22-220 und v22-230 als Modelle vor. Bei 384 m sind es alle 85. Das sind Modellzahlen vor der Sichtprüfung einzelner Objekte durch Babylon. Die 3D-Ansicht und die Simulation ohne Grafik erreichen in den beiden ersten Testständen auch nach 12.000 weiteren Ticks mit wechselnder Kamera denselben gespeicherten Zustand.

## V0.9 C3 · Überlandleitungen

Die Simulation ermittelt das verfügbare Angebot nur bei bestehenden Überlandleitungen. Sie verwendet die Erzeugungsdaten der angeschlossenen Netze noch im selben Tick für die lokale Versorgung. Die Darstellung verwendet eine gemeinsame Modellvorlage für alle ausgerüsteten Masten. Der neue Teststand v22-220 erlaubt einen Vergleich mit v21-210 bei identischem Gebäudegrundriss. Noch keine neue Zeitmessung.

## V0.9 C2 · Prüfstand für drei Regionen

Der Stand `v21-210-three-regions.json` umfasst 85 Gebäude einschließlich Straßen und Bändern, zwei Siedlungen und zwei Fahrzeuge. In der Planetenkarte aktualisieren sich die Raten zweimal pro Sekunde. Die zusätzlichen Berechnungen für den Planer laufen nur bei geöffnetem Abschnitt. Ein Browserlauf mit drei Reisen und der Vergleich ohne Grafik ergeben beim gleichen Tick denselben gespeicherten Fabrikzustand. Die Messung von CPU-Zeit und Speicher mit zehn Regionen folgt in Paket D. Aus dem Funktionstest lassen sich keine Bildraten ableiten.

## V0.8 Siedlungsszenario (12.12.2026)

Headless Edge auf der NVIDIA RTX 5060 Laptop GPU, 1920 × 1080 und Profil High. Nach zehn Sekunden Aufwärmen wurde eine Minute gemessen. Der synthetische Spielstand enthält 48 Gebäude: die Pioniersiedlung mit 120 Einwohnern, zwei Wohnmodule und alle Versorgungsketten. Alle vier Versorgungsquoten lagen bei 100 %.

| Messwert | WebGPU | WebGL 2 |
|---|---:|---:|
| Mittlere FPS | 239,2 | 239,5 |
| Framezeit Median / p95 | 4,2 / 4,3 ms | 4,2 / 4,3 ms |
| Simulation CPU p95 | 0,2 ms | 0,2 ms |
| Darstellung CPU p95 | 3,4 ms | 2,2 ms |
| GPU-Zeit p95 | keine Zeitstempel | 2,40 ms aus 7.187 Werten |
| Draw Calls | 421 | 421 |
| Verworfene Ticks | 0 | 0 |

Die Rohdaten stehen in [WebGPU](benchmark-settlement-webgpu.json) und [WebGL 2](benchmark-settlement-webgl2.json). Das Benchmark startet mit `IRON_FRONTIER_BENCHMARK_SETTLEMENT=1`.

## V0.7 Energieszenario (12.12.2026)

Headless Edge auf der NVIDIA RTX 5060 Laptop GPU, 1920 × 1080 und Profil High. Nach zehn Sekunden Aufwärmen wurde eine Minute gemessen. Der synthetische Spielstand enthält 280 Gebäude, zwei Reaktoren und zwei Stromnetze. Die Messung lief auf dem Build vor einer späteren Ergänzung der Statistikansicht und der HUD-Warnungen.

| Messwert | WebGPU | WebGL 2 |
|---|---:|---:|
| Mittlere FPS | 198,3 | 233,5 |
| Framezeit Median / p95 | 4,9 / 6,7 ms | 4,2 / 5,4 ms |
| Simulation CPU p95 | 0,5 ms | 0,6 ms |
| Darstellung CPU p95 | 6,3 ms | 5,1 ms |
| GPU-Zeit p95 | keine Zeitstempel | 4,81 ms aus 6.894 Werten |
| Draw Calls | 578 | 578 |
| Verworfene Ticks | 0 | 0 |

Die Rohdaten stehen in [WebGPU](benchmark-energy-webgpu.json) und [WebGL 2](benchmark-energy-webgl2.json). Das Benchmark startet mit `IRON_FRONTIER_BENCHMARK_ENERGY=1`.

## V0.6 Regionale Logistik (12.12.2026)

Edge, Windows, NVIDIA GeForce RTX 5060 Laptop GPU. Gemessen wurde headless nach 10 s Aufwärmzeit über 60 s bei 1920 × 1080 im Profil High. Die Kamera blickt von (226, 44, 94) auf den Pass bei (262, 0, 124). Die Testwelt ist die Fixture `v12-110-regional-supply.json` mit 523 Gebäuden, 59 Fahrzeugen (53 LKW, 6 Züge) und 14 Strecken. Alle Fahrzeuge werden gezeichnet und bewegt.

| Messwert | WebGPU | WebGL 2 |
|---|---:|---:|
| Mittlere FPS | 115,8 | 164,7 |
| Framezeit Median / p95 | 8,5 / 10,0 ms | 6,0 / 7,0 ms |
| Simulationsschritt auf der CPU p95 | 0,5 ms | 0,5 ms |
| CPU-Zeit für Darstellung und Renderaufruf p95 | 9,6 ms | 6,7 ms |
| GPU-Zeit p95 | keine Zeitstempel im Browserlauf | 4,17 ms aus 4.941 Messwerten |
| Draw Calls im letzten Messbild | 2.268 | 2.268 |
| Verworfene Ticks | 0 | 0 |

Die Fahrzeuge bestimmen die Kosten: Ohne sie zeigte dieselbe Szene 533 Draw Calls und 239 FPS. Jeder LKW, jede Lokomotive und jeder Waggon ist ein eigenes geklontes Modell mit Schatten, zusammen rund 1.700 Draw Calls. Fahrzeuge als Instanzen stehen im Backlog. Der Simulationsschritt bleibt mit 0,5 ms (p95) unauffällig.

In PowerShell `$env:IRON_FRONTIER_BENCHMARK_LOGISTICS='1'` setzen und `npm.cmd run benchmark` ausführen, für WebGL 2 zusätzlich `$env:IRON_FRONTIER_BENCHMARK_RENDERER='webgl2'`. [WebGPU-Rohdaten](benchmark-logistics-webgpu.json) · [WebGL-2-Rohdaten](benchmark-logistics-webgl2.json)

## V0.5 Elektronikfabrik (11.12.2026)

Edge, Windows, NVIDIA GeForce RTX 5060 Laptop GPU. Der Browser meldete für WebGPU `blackwell` und für WebGL 2 den NVIDIA-Gerätenamen über ANGLE/D3D11. Gemessen wurde headless nach 10 s Aufwärmzeit und über 60 s bei 1920 × 1080 im Profil High. Die Kamera blickte von (300, 56, 22) auf (334, 0, 60). Die Testwelt ist die Fixture `v8-070-electronics-contract.json` mit 254 Gebäuden, 138 Bandzellen, der Elektronikfabrik und einem Regler.

| Messwert | WebGPU | WebGL 2 |
|---|---:|---:|
| Mittlere FPS | 224,4 | 238,7 |
| Framezeit Median / p95 | 4,4 / 5,5 ms | 4,2 / 4,8 ms |
| Simulationsschritt auf der CPU p95 | 0,4 ms | 0,4 ms |
| CPU-Zeit für Darstellung und Renderaufruf p95 | 5,2 ms | 4,5 ms |
| GPU-Zeit p95 | keine Zeitstempel im Browserlauf | 2,13 ms aus 7.149 Messwerten |
| Draw Calls im letzten Messbild | 580 | 580 |
| Verworfene Ticks | 0 | 0 |

Die Regelengine kostet im Simulationsschritt messbar nichts: Er liegt wie in der Chemiefabrik bei 0,4 ms (p95). In PowerShell `$env:IRON_FRONTIER_BENCHMARK_ELECTRONICS='1'` setzen und `npm.cmd run benchmark` ausführen, für WebGL 2 zusätzlich `$env:IRON_FRONTIER_BENCHMARK_RENDERER='webgl2'`. Ohne die Variable laufen die Referenzfabriken mit 300 und 1.000 Gebäuden. [WebGPU-Rohdaten](benchmark-electronics-webgpu.json) · [WebGL-2-Rohdaten](benchmark-electronics-webgl2.json)

## V0.4 Chemiefabrik (11.12.2026)

Edge 158.0.4370.61, Windows, Ryzen 9 8940HX, NVIDIA GeForce RTX 5060 Laptop GPU, Treiber 596.36. Der Browser meldete für WebGPU `blackwell` und für WebGL 2 den vollständigen NVIDIA-Gerätenamen über ANGLE/D3D11. Gemessen wurde headless nach 10 s Aufwärmzeit und über 60 s bei 1920 × 1080 im Profil High. Die Kamera blickte von (293, 56, 70) auf (321, 0, 139). Die Testwelt umfasst 235 Gebäude, 138 Bandzellen und 11 Fluidnetze. In beiden Läufen flossen Fluide in allen 601 beobachteten Simulationsticks.

| Messwert | WebGPU | WebGL 2 |
|---|---:|---:|
| Mittlere FPS | 207,6 | 232,5 |
| Framezeit p95 | 6,5 ms | 5,0 ms |
| Simulationsschritt auf der CPU p95 | 0,4 ms | 0,5 ms |
| CPU-Zeit für Darstellung und Renderaufruf p95 | 5,9 ms | 4,5 ms |
| GPU-Zeit p95 | keine Zeitstempel im Browserlauf | 3,70 ms aus 6.971 Messwerten |
| Verworfene Ticks | 0 | 0 |

Der Benchmark verwendet eine eigene Kopie der Schema-7-Fixture. Die Werte gelten für dieses Szenario. In PowerShell `$env:IRON_FRONTIER_BENCHMARK_CHEMISTRY='1'` setzen und `npm.cmd run benchmark` ausführen. Für WebGL 2 zusätzlich `$env:IRON_FRONTIER_BENCHMARK_RENDERER='webgl2'` setzen. [WebGPU-Rohdaten](benchmark-chemistry-webgpu.json) · [WebGL-2-Rohdaten](benchmark-chemistry-webgl2.json)

Die WebGPU-Nachmessung in 0.4.1 verwendete dieselbe Chemiefabrik, Auflösung und GPU. Sie ergab 192,0 FPS im Mittel, 7,6 ms Framezeit p95 und 0,5 ms Simulationszeit p95 mit 601 aktiven Fluidticks und 0 verworfenen Ticks. Parallel liefen Browserregressionen. Der Browser lieferte in diesem WebGPU-Lauf keine GPU-Zeitstempel. [Rohdaten für 0.4.1](benchmark-chemistry-v041-webgpu.json)

## RTX 5060 (11.12.2026)

Gemessen wurde der gebaute Client 0.3.1 in Edge 158.0.4370.61 (Playwright, Headless, WebGPU), der Laptop hing am Netzteil. Ohne Vorgabe wählt Edge die integrierte AMD-Grafik, obwohl das Spiel die Hochleistungs-GPU anfordert. Deshalb startet `benchmark.config.ts` Edge mit dem Schalter `--force_high_performance_gpu`. Er braucht keine Adminrechte und ändert keine Windows- oder Browsereinstellung. Der Browser meldete den Adapter **nvidia · blackwell**, also die NVIDIA GeForce RTX 5060 Laptop GPU. Szene, Kamera und Messablauf sind dieselben wie in Paket F.

| Messwert | Referenz 300 | Referenz 1.000 | Draufsicht 300 | Draufsicht 1.000 |
|---|---:|---:|---:|---:|
| Profil / Renderauflösung | High · 1920 × 1080 | Medium · 1632 × 918 | High · 1920 × 1080 | Medium · 1632 × 918 |
| Mittlere FPS | **217,16** | **180,19** | **226,20** | **147,31** |
| Framezeit Median / p95 | 4,5 / 5,8 ms | 5,3 / 7,2 ms | 4,3 / 5,5 ms | 6,6 / 8,5 ms |
| Simulationsschritt p95 | 0,2 ms | 0,4 ms | 0,2 ms | 0,7 ms |
| Verfallene Ticks | 0 | 0 | 0 | 0 |
| Sichtbare Waren, Mittel | 228,95 | 614,96 | 228,95 | 808,95 |
| Draw Calls im letzten Messbild | 476 | 385 | 478 | 478 |

Alle vier Läufe übertreffen das Ziel von 60 FPS deutlich, mit unter 9 ms Framezeit (p95) und unter 1 ms je Simulationsschritt (p95). Gemessen wurde headless, die Bildrate ist also nicht an die Bildwiederholrate eines Monitors gebunden. Die Rohdaten stehen in [benchmark-300.json](benchmark-300.json), [benchmark-1000.json](benchmark-1000.json), [benchmark-overview-300.json](benchmark-overview-300.json) und [benchmark-overview-1000.json](benchmark-overview-1000.json).

## V0.3-Referenzfabrik (Paket F, 10.12.2026)

Gemessen wurde der gebaute Client in Edge 158.0.4370.61 (Playwright, Headless, WebGPU). Der Browser meldete wieder den Adapter **rdna-2**, also die integrierte AMD-Grafik. Die RTX 5060 rendert in dieser Umgebung nicht, die Werte sind deshalb keine Messung auf der Zielhardware. Die Referenzfabrik enthält seit Paket F V0.3-Inhalte (D-32): 2 Stahlwerke, 4 Montageanlagen, einen Koksofen, eine Forschungsstation, ein Kohlenetz und etwa zur Hälfte Mk2-Bänder.

| Messwert | Referenz 300 | Referenz 1.000 | Draufsicht 300 | Draufsicht 1.000 |
|---|---:|---:|---:|---:|
| Profil / Renderauflösung | High · 1920 × 1080 | Medium · 1632 × 918 | High · 1920 × 1080 | Medium · 1632 × 918 |
| Mittlere FPS | **131,89** | **153,91** | **169,35** | **127,88** |
| Framezeit Median / p95 | 7,0 / 14,0 ms | 6,1 / 11,3 ms | 5,3 / 11,1 ms | 7,4 / 11,8 ms |
| Simulationsschritt p95 | 0,4 ms | 0,5 ms | 0,3 ms | 0,5 ms |
| Verfallene Ticks | 0 | 0 | 0 | 0 |
| Sichtbare Waren, Mittel | 228,95 | 614,96 | 228,96 | 808,95 |
| Draw Calls im letzten Messbild | 476 | 385 | 478 | 478 |

Auf diesem Adapter liegen alle vier Läufe über 60 FPS, unter 25 ms Framezeit (p95) und unter 5 ms je Simulationsschritt (p95).

Mit den V0.2-Messungen vom 9. Dezember sind die Werte nur eingeschränkt vergleichbar:
- Die Szene ist eine andere, und die Läufe fanden an verschiedenen Tagen statt. Dass die Bildrate der Referenzfabrik von 56,85 auf 131,89 FPS stieg, lässt sich deshalb nicht der Software zuschreiben. Die Draufsicht mit 1.000 Gebäuden fiel von 177,12 auf 127,88 FPS.
- Die Zahl der Draw Calls verdreifachte sich, etwa von 156 auf 476. Ursache sind die V0.3-Modelle mit mehreren Materialgruppen, die zusätzlichen Warenformen und vier Leuchtenpools statt zwei. Gebäude, Waren und Leuchten sind weiterhin instanziert.
- Die Leuchtenzustände berechnet der Renderer seit Paket F einmal pro Takt statt in jedem Bild.

Die Rohdaten von Paket F stehen im Git-Verlauf von `docs/benchmark-*.json`.

## V0.2-Referenzfabrik (9. Dezember 2026, Archiv)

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

`npm run build` und `npm run benchmark` ausführen. Alternativ im Hauptmenü **Einstellungen → Leistungsmessung** öffnen. Ein eigener Seitenaufruf erzeugt eine isolierte Fabrik. Er öffnet keinen Save-Slot. Je Größe laufen 10 s Aufwärmphase und 60 s Messzeit. Feste Kamera bei (132, 105, 46), Ziel (131, 0, 109). WebGPU/WebGL und Profil stehen im Ergebnis. Die JSON-Rohdaten der jeweils letzten Messung liegen in `docs/benchmark-*.json`; frühere Stände stehen im Git-Verlauf.

Jede Fabrik enthält seit Paket F den V0.3-Block aus D-32 und zwei produzierende Linien mit Erzabbau, Generator, Schmelzern, Konstruktoren und Lagern. Geschlossene, portkorrekte Transportstrecken bewegen zusätzliche Waren. Die Tests zählen die Gebäude, prüfen alle Bandausgänge und verlangen echte Platten- und Drahtproduktion. Die Szene verwendet über 2.300 dünne Instanzen für die Vegetation, gemeinsame Maschinenmodelle und wiederverwendbare Matrixpuffer für Waren. Gezählt werden Banditems im Sichtkegel. Statuslampen sind getrennt.

## Draufsicht in 0.1.2 (Archiv)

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

Die beiden Läufe verwenden das jeweilige Referenzprofil. In PowerShell aktiviert `$env:IRON_FRONTIER_BENCHMARK_VIEW='overview'` die Draufsicht für `npm run benchmark`. Die damaligen Rohdaten stehen im Git-Verlauf von `docs/benchmark-overview-*.json`.

## V0.10 H01a · Kartengröße Tutorial 128 × 128 (22.12.2026)

Node-Messung (vitest, Windows, ohne GPU) mit `tests/integration/kartenstufe.test.ts`, Seed 7; Einzelheiten und
Prüfumfang in [v010/KARTEN.md](v010/KARTEN.md).

| Größe | Wert |
| --- | --- |
| Simulationsschritt p95 (1.200 Ticks), leer / 300 Bänder / 1.000 Bänder | 0,002 / 0,032 / 0,039 ms (Maximum 0,034 / 1,25 / 2,68 ms) |
| Verlorene Ticks | 0 |
| Spielstand (aufgedeckte Karte, Lager an der Fördergrenze, Probe, volles Lager, Fahrzeug mit Auftrag, Wegpunkt, laufende Fahrt) | 5.428 Bytes, Schema 29 |
| Ladezeit `decode` (Median aus drei Läufen) | 121,3 ms |

Bewertung gegen B09: p95-Tick unter 10 ms erfüllt (Faktor > 250), Speichergrenze `MAX_BYTES` deutlich eingehalten,
keine verlorenen Ticks. Browser-Bildrate und Browser-Ladezeit wurden für diese Größe nicht gesondert gemessen (B09-Werte
gelten für die Vergleichsszenen und die 512er-Testwelt); der Browserfall `tests/e2e/kartenstufe.spec.ts` belegt Import,
Erkundungsfahrt, Probe, Speichern und Neustart.

## V0.10 H01b–H01d · Kartengrößen 512, 1.024 und 2.048 (22.12.2026)

| Größe | Tick p95 leer / 300 / 1.000 Bänder | Dichtester Stand | Laden | Start im Browser | FPS Ich / Draufsicht |
|---|---|---:|---:|---:|---:|
| 512 | 0,002 / 0,043 / 0,052 ms | 10.939 Bytes | 22 ms | 0,7 s | 179 / 179 |
| 1.024 | 0,003 / 0,045 / 0,072 ms | 24.522 Bytes | 61 ms | 2,6 s | 178 / 179 |
| 2.048 (gesperrt) | 0,003 / 0,072 / 0,111 ms | 64.810 Bytes | 244 ms | – | – |

Tick und Laden stammen aus `tests/integration/kartenstufe.test.ts`, die Browserwerte aus `tests/e2e/new-world.spec.ts` (WebGL 2, Profil Low, leere Welt). Die Browser-Bildrate ist durch den Bildschirm auf etwa 180 FPS begrenzt. Dicht bebaute Welten dieser Größen sind im Browser nicht gemessen. Bewertung und Grenzen stehen in [KARTEN](v010/KARTEN.md).

## Hardware-Abnahme
Die Messung auf der Zielhardware ist am 11.12.2026 erfolgt (siehe oben). Ein Lauf desselben Tages ohne den Schalter meldete `rdna-2` (300 Gebäude: 90 FPS, 1.000 Gebäude: 126 FPS) und wurde nicht übernommen.

Im normalen Browser entscheiden Browser und Windows über die GPU. Auf Laptops mit zwei Grafikchips kann das Spiel deshalb auf der integrierten Grafik laufen. Abhilfe schaffen die Windows-Grafikeinstellungen oder eine spätere Desktop-Hülle, die den Schalter selbst setzt (P1 laut Spezifikation).

## V0.10 B09 · Erste technische Abnahme (Paket B, 20.12.2026)

**Stand 21.12.2026: B09 belegt.** Node-seitige Messgrößen und Abschnittsstabilität (20.12., Qwen) sowie Browsermessung, Vergleich mit V0.9.14 und Rundreisen (21.12., Claude, Abschnitt „Browsermessung“). Die vorhandenen Benchmark-Dateien (`docs/benchmark-300.json`, `docs/benchmark-1000.json`) sind unberührt.

### Messwerte (Node, vitest, Windows, ohne GPU)

| Größe | Wert | Befehl / Herkunft |
| --- | --- | --- |
| Referenzwelt (B00): Gebäude | 982 (970 Fahrweg + 12 Anlagen) | `twin()` in `tests/integration/twin.ts` |
| Simulationsschritt p95 (18.000 Ticks) | 0,292 ms; Maximum 4,69 ms | Temp-Messlauf `w.step()` über `LONG_RUN` |
| Simulationsschritt p95 bei 1.000 Gebäuden | 0,508 ms | `benchmarkWorld(1000)` aus `src/app/benchmark.ts` |
| Spielstandgröße Referenzwelt (Schema 26, Tick 18.000) | 136.416 Bytes (133 KiB) | `encode(w, CAMERA).length` |
| Abschnittskandidaten 512 × 512 | 16 Felder: 32 × 32 = 1.024 Abschnitte (64 m); 32 Felder: 16 × 16 = 256 Abschnitte (128 m); gewählt 32 | `candidateSurvey(TWIN)` in `src/rendering/sections.ts` |
| Rundfahrt Bodenabschnitte (20 Wechsel Werk ↔ Norden, Reichweite 160 m) | aktiv 4 konstant; 160 erzeugt, 156 entsorgt (160 − 4) | `GroundSections` mit NullEngine |
| Vergleichszustand (B01) | 29 Zustandsgruppen | `Object.keys(stateOf(w)).length` |

### Abschnittsgrößen im Vergleich

Bei gleicher Route (Werk ↔ Norden, 512er-Testwelt, Sichtweite 160 m) hält die 32er-Einteilung vier bis 16 Boden-Meshes je Standort (am Spawn 9, an der Fabrik 16), die 16er-Einteilung ergäbe 1.024 statt 256 Abschnitte für die ganze Karte und damit viermal so viele Meshes und Randkanten bei gleicher Fläche. Die aktive Zahl wächst bei wiederholten Wechseln nicht (siehe Tabelle): Entsorgung und Neuaufbau halten sich die Waage. Tag/Nacht ändert die Lichtführung (`applyDaylight`), nicht die Abschnittsmenge; im Browserlauf (unten) sind es mittags wie um Mitternacht 4 Abschnitte am Werk und 16 im Norden. Die 16er-Einteilung wurde nicht im Browser gemessen.

### Browsermessung (21.12.2026, Claude)

Edge 159, WebGPU, „blackwell“-GPU, 1920 × 1080, Modellstil Konzept. Rohdaten in [v010/b09-messung](v010/b09-messung/). Die Bildrate war an diesem Morgen auf etwa 180 Hz begrenzt (Median 5,5 ms in beiden Versionen); ein früherer Lauf derselben Testwelt lag bei 240 FPS. Die Werte sind deshalb nur innerhalb dieses Abschnitts vergleichbar.

**Vergleichbare V0.9.14-Szene** (`npm run benchmark` mit `IRON_FRONTIER_BENCHMARK_DAYTIME`, V0.9.14 = `f68c7fc` in einer getrennten Arbeitskopie, abwechselnd gemessen):

| Szene | Tageszeit | Version | FPS | Median / p95 Frame | p95 Tick | verworfene Ticks | Draw Calls | Arbeitslichter |
|---|---|---|---|---|---|---|---|---|
| 300 Gebäude | Mittag | V0.10 B | 179,8 | 5,5 / 6,1 ms | 0,3 ms | 0 | 312 | 0 |
| 300 Gebäude | Mittag | V0.9.14 | 179,6 | 5,6 / 6,1 ms | 0,3 ms | 0 | 303 | 0 |
| 1.000 Gebäude | Mittag | V0.10 B | 180,5 | 5,5 / 6,6 ms | 0,5 ms | 0 | 299 | 0 |
| 1.000 Gebäude | Mittag | V0.9.14 | 179,4 | 5,5 / 6,8 ms | 0,5 ms | 0 | 294 | 0 |
| 300 Gebäude | Mitternacht | V0.10 B | 180,2 | 5,5 / 6,1 ms | 0,3 ms | 0 | 313 | 10,2 |
| 300 Gebäude | Mitternacht | V0.9.14 | 179,0 | 5,5 / 6,2 ms | 0,3 ms | 0 | 305 | 10,2 |
| 1.000 Gebäude | Mitternacht | V0.10 B | 183,6 | 5,3 / 6,2 ms | 0,6 ms | 0 | 300 | 10,2 |
| 1.000 Gebäude | Mitternacht | V0.9.14 | 181,2 | 5,4 / 6,2 ms | 0,6 ms | 0 | 296 | 10,2 |

V0.10 B hält die V0.9.14-Werte. Die 5 bis 9 zusätzlichen Draw Calls sind die Bodenabschnitte statt eines einzigen Boden-Meshes.

**Industrielle Testwelt** (512 × 512, Referenzbetrieb aus B00 mit 982 Gebäuden, als Schema-26-Spielstand importiert; Messlauf `world.spec.ts` in den Rohdaten, je 30 s nach 10 s bzw. 5 s Vorlauf):

| Standort | Tageszeit | FPS | Median / p95 Frame | p95 Tick | verworfene Ticks | Draw Calls | im Bild | Bodenabschnitte |
|---|---|---|---|---|---|---|---|---|
| Werk | Mittag | 177,8 | 5,6 / 6,2 ms | 0,4 ms | 0 | 178 | 251 | 4 |
| Norden | Mittag | 177,7 | 5,6 / 6,2 ms | 0,3 ms | 0 | 88 | 731 | 16 |
| Werk | Mitternacht | 178,2 | 5,6 / 6,1 ms | 0,3 ms | 0 | 169 | 251 | 4 |
| Norden | Mitternacht | 178,7 | 5,6 / 6,1 ms | 0,3 ms | 0 | 100 | 731 | 16 |

Ladezeit vom Import bis zum ersten Abschnitt: 1,8 s (5,1 s im ersten Lauf mit kalten Shadern). Spielstandgröße 136 kB.

### Befund: Speicheranstieg bei Rundreisen (behoben)

Die erste Messung zeigte in der Testwelt einen gleichmäßigen Anstieg des JS-Heaps um etwa 19 MB je Rundreise Werk ↔ Norden (137 → 186 MB in fünf Rundreisen, nach erzwungener Speicherbereinigung), bei konstanten 16 Abschnitten und stabilen Draw Calls. Heap-Snapshots zeigten etwa 490 freigegebene Gebäude-Instanzen („Maschine N“) je Reise samt GPU-Puffern, gehalten von `_instanceDataStorage.renderPasses[2].visibleInstances` ihrer Vorlage. Babylon 8.26 führt unter WebGPU je Render-Durchgang und Render-ID eine Liste sichtbarer Instanzen, setzt aber nur die des Hauptdurchgangs zurück; jeder weitere Durchgang (Schattenkarte) legt je Bild eine neue Liste an. Das galt bereits in V0.9.14 (Bestandswelt mit drei Regionen: +0,85 MB je Rundreise in beiden Versionen), wurde aber erst mit vielen Gebäuden im Bild groß.

Abhilfe in `src/rendering/engine.ts`: Nach jedem Bild leert die Szene diese Listen für alle Meshes mit Instanzen; jeder Durchgang füllt sie beim nächsten Zeichnen neu. Die 17 Review-Aufnahmen (WebGPU) sind mit und ohne Abhilfe bis auf Kantenpixel durch minimale Kameraversätze gleich (höchstens 2,2 % der Pixel, keine fehlenden Flächen, Instanzen oder Schatten).

| Rundreisen (JS-Heap nach Speicherbereinigung) | vorher | nachher |
|---|---|---|
| Testwelt, 5 Rundreisen | 137 → 186 MB (+19 MB je Rundreise) | 84,7 → 86,0 MB |
| Testwelt, 10 Rundreisen | – | 83,1 → 86,1 MB |
| Testwelt, 30 Rundreisen | – | 83,1 → 90,3 MB (+0,25 MB je Rundreise) |
| Bestandswelt (drei Regionen), 10 Rundreisen | 60,5 → 67,1 MB (V0.9.14: 61,2 → 67,3 MB) | 59,1 → 60,4 MB |

Der verbleibende Anstieg von etwa 0,25 MB je Rundreise in der Testwelt besteht laut Snapshot-Vergleich aus Babylons WebGPU-Caches (neu übersetzte Shader-Varianten, Uniform- und Bind-Group-Einträge) und dem Simulationsprotokoll, nicht aus Szeneobjekten. Etwa zwei Drittel davon entstehen schon beim bloßen Öffnen und Schließen der Logistikkarte. Er bleibt als Restrisiko für Paket H vermerkt.

### Bewertung

- 60 FPS in der 1080p-Referenz: erfüllt (≈ 180 FPS, Bildrate begrenzt).
- Mindestens 30 FPS bei 1.000 Gebäuden: erfüllt (≈ 180 FPS; Testwelt mit 982 Gebäuden ebenso).
- p95-Tick unter 10 ms: erfüllt (höchstens 0,6 ms).
- Null verlorene Ticks: erfüllt in allen Messfenstern.
- Kein fortlaufender Ressourcenanstieg bei wiederholter Rundfahrt: Abschnitte, Draw Calls und Szeneobjekte bleiben konstant. Der Heap-Anstieg ist behoben, ein kleiner Rest von 0,25 MB je Rundreise in Babylons Caches bleibt (siehe oben).
- Grenzen der Messung: eine GPU (blackwell), ein Browser, Bildrate begrenzt. Texturen- und Mesh-Zähler sind nicht gesondert erfasst, Draw Calls und Abschnittszähler stellvertretend.

### Nachweise B00–B08 (Befehle)

| Schritt | Befehl | Ergebnis |
| --- | --- | --- |
| B00 | `npm test -- tests/integration/twin.test.ts` | 2/2 (B00 3,3 s; 18.000 Ticks, 982 Gebäude) |
| B01 | derselbe Lauf (Fall B01) | Kontrollpunkte bis 18.000 ohne Abweichung; Negativtests nennen Tick und Feld |
| B02 | `npm test -- tests/unit/sections.test.ts` | 5/5 |
| B03 | `npm test -- tests/unit/ground-sections.test.ts tests/unit/groundmap.test.ts` | 2/2 und 7/7 |
| B04 | `npm test -- tests/unit/vegetation-lod.test.ts` | 6/6 (inkl. abgeernteter Bestand) |
| B05 | `npm test -- tests/integration/factory-sections.test.ts` | 1/1 |
| B06 | `npm run build` · `npx playwright test tests/e2e/sections.spec.ts` | 2/2 (6,7 s; Hin- und Rückreise, Referenz ohne Ausladen) |
| B07 | `npm test -- tests/integration/twin-continue.test.ts` | 1/1 (6,8 s; Neuladen mit 100 Platten Fracht, Standortwechsel, 18.000 Ticks) |
| B08 | `npm test -- tests/integration/twin-outage.test.ts` | 3/3 (Leitung getrennt/wieder an, blockierter Ausgang, zwei Siedlungen in verschiedenen Abschnitten) |
