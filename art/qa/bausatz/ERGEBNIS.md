# Bausatz: alle Gebäude im Stil des Pilot-Miners

Stand 23.12.2026. Das neue Aussehen ist Standard (Modellstil „Tal (neu)“, Profil Mittel oder höher). „Concept Atlas (bis 0.10.4)“ und „Klassisch“ bleiben in den Einstellungen wählbar ([D-91](../../../docs/DECISIONS.md), vorgeschlagen). **Sichtabnahme offen.**

Alle Gebäude außer dem Miner (Blender-Modell) sowie LKW, Lok und Waggon sind neu. Die Modelle entstehen beim Start aus Code (`src/rendering/pilot-*.ts`), es gibt keine neuen Modelldateien. Jedes Gebäude hat ein einfacheres Fernmodell.

- [Übersicht im Spiel](Uebersicht.jpg)
- [Alt und neu](Alt-Neu.jpg) (Stand 22.12., noch mit körnigem Lack)

## Messung

Dichte Szene mit rund 130 Gebäuden, AMD Radeon 610M, 1280 × 720, Profil Hoch, je ein Lauf. „Alt“ zeigt auch das alte Gelände, daher ist der Vergleich grob.

| Standort | Median/p95 alt | Median/p95 neu | Draw Calls alt | Draw Calls neu |
|---|---|---|---|---|
| Aluminiumwerk | 68,3 / 143,1 ms | 31,0 / 36,4 ms | 855 | 384 |
| Elektronikassembler | 58,0 / 117,2 ms | 27,2 / 31,0 ms | 753 | 329 |

Nachmessung am 23.12. (Kohlegenerator, gleiche Szene, abwechselnd je zwei Läufe): 27,2 und 27,5 ms vor, 27,6 und 27,8 ms nach Lack, Rauch und Himmel. Kein erkennbarer Unterschied.

## Prüfungen

- Bestanden: Typecheck, Lint, Vitest, Build, Bildaufnahmen im Spiel ohne Seitenfehler.
- Im Spiel nicht einzeln aufgenommen: Halbleiterfertiger, Leiterplattenlinie, Speicherbank, Abklinglager, Versorgungshub, Ölpumpe, Kleinminer und fahrende Fahrzeuge. Sie wurden nur im Modellbetrachter oder im Hintergrund anderer Bilder gesehen.
- Bestanden am 23.12.2026: Vitest 1.088, `test:e2e` 130 von 130, Desktop-Tests 7 von 7 (Entwicklungsstart, mit WebGPU-Start).
- Nicht geprüft: Bildvergleich mit WebGPU, tragbare EXE.

Neue Bilder: `IF_WORKS=<name> IF_KINDS=smelter,farm:back npx playwright test -c review.config.ts tests/review/works.spec.ts`.
