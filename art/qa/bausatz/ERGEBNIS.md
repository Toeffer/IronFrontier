# Bausatz: alle Gebäude im Stil des Pilot-Miners

Stand 22.12.2026. Sichtbar nur mit `?pilot=valley` (Modellstil Konzept, Profil Mittel oder höher, „Neue Welt“). Ohne diesen Zusatz bleibt das bisherige Aussehen. **Sichtabnahme offen.**

Alle Gebäude außer dem Miner (Blender-Modell) sowie LKW, Lok und Waggon sind neu. Die Modelle entstehen beim Start aus Code (`src/rendering/pilot-*.ts`), es gibt keine neuen Modelldateien. Jedes Gebäude hat ein einfacheres Fernmodell.

- [Übersicht im Spiel](Uebersicht.jpg)
- [Alt und neu](Alt-Neu.jpg)

## Messung

Dichte Szene mit rund 130 Gebäuden, AMD Radeon 610M, 1280 × 720, Profil Hoch, je ein Lauf. „Alt“ zeigt auch das alte Gelände, daher ist der Vergleich grob.

| Standort | Median/p95 alt | Median/p95 neu | Draw Calls alt | Draw Calls neu |
|---|---|---|---|---|
| Aluminiumwerk | 68,3 / 143,1 ms | 31,0 / 36,4 ms | 855 | 384 |
| Elektronikassembler | 58,0 / 117,2 ms | 27,2 / 31,0 ms | 753 | 329 |

## Prüfungen

- Bestanden: Typecheck, Lint, Vitest, Build, Bildaufnahmen im Spiel ohne Seitenfehler.
- Im Spiel nicht einzeln aufgenommen: Halbleiterfertiger, Leiterplattenlinie, Speicherbank, Abklinglager, Versorgungshub, Ölpumpe, Kleinminer und fahrende Fahrzeuge. Sie wurden nur im Modellbetrachter oder im Hintergrund anderer Bilder gesehen.
- Nicht geprüft: `test:e2e`, Desktop-App, WebGPU.

Neue Bilder: `IF_WORKS=<name> IF_KINDS=smelter,farm:back npx playwright test -c review.config.ts tests/review/works.spec.ts`.
