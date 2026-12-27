# Zivilisation: Fortschritt des ersten Umbaus

Auftrag: `ZIVILISATION.md` Teil 2 (Pakete Z0 bis Z6), Zweig `zivilisation` (von `design/labor-modelle`, a637140), Arbeitsordner `IronFrontier_Zivilisation`.

**Startzeit:** 2026-12-27 12:29:32
**Ende spätestens:** 8 Stunden nach der Startzeit.

## Zeitleiste

| Zeit | Schritt |
|---|---|
| 2026-12-27 12:29:32 | Start, Zweig angelegt, Dokumente und Code gelesen |

| 12:41 | Z0: Entwurf, D-100, Profil „Zivilisation“ (Inhaltsversion 25), Durchlauf bis zur Forschungsstation |
| 12:44 | Z1: Waren müssen ankommen (Station, Forschung, Schnellreise) |
| 12:48 | Z2: frühe Siedlung am Werk |

### Z2 · Frühe Siedlung

Zu prüfen danach: Im Zivilisationsprofil steht der Hub auch in der Heimatregion. Er kommt mit „Siedlungsdienste“ (braucht nur „Bauwesen“), und 10 Siedler kommen an. Sie brauchen Kohle, Eisenstangen und Strom. Nahrung und Wasser kommen erst mit „Wasser und Nahrung“. Waren kommen per Band oder von Hand in den Hub („Siedlungswaren abladen“). Betroffen: `src/simulation/settlement.ts`, `objectives.ts`, `production.ts`, `src/persistence/schema.ts`, `src/app/game.ts` (Siedlungsanzeige, Abladen).

Zeitleiste nachher (Durchlauf, Spielminuten):

| Spielminute | Schritt |
|---:|---|
| 32,5 | Forschungsstation läuft |
| 33,1 | Forschung Bauwesen |
| 33,6 | Forschung Siedlungsversorgung |
| 36,4 | Versorgungshub steht · 10 Siedler kommen an |
| 36,8 | erste Kohle per Band am Hub |
| 42,0 | erste versorgte Siedlung (5 volle Minuten) · 15 Einwohner |

Bekannt: `tests/integration/world-start.test.ts` (E02) überschreitet unter Volllast der ganzen Reihe gelegentlich 60 s (gemessen 65 s), einzeln 22 s. Das gab es schon vor diesem Lauf (Gedächtnisnotiz zu 0.11.4).

### Z1 · Waren müssen ankommen

Zu prüfen danach: Die Station und die Forschung nehmen im Zivilisationsprofil nur aus dem Inventar und aus Lagern bis 16 m. Die Schnellreise lehnt mehr als 50 Teile im Inventar ab. Industrie und Klassik bleiben, wie sie waren (`tests/integration/zivilisation-arrival.test.ts`). Betroffen: `src/simulation/objectives.ts`, `src/app/game.ts` (Hinweise im Stations- und Forschungsfenster, Reiseabweisung).

### Z0 · Zeitleiste vorher (Industrieprofil = Zivilisation bis zur ersten Lieferung)

Gemessen mit `tests/integration/zivilisation-run.test.ts` (Startwert 7, Tutorialkarte), Spielminuten:

| Spielminute | Schritt |
|---:|---|
| 17,5 | Feldwerkstatt und erste Teile von Hand |
| 17,9 | erste automatische Eisenplatte |
| 21,6 | erster automatischer Kupferdraht |
| 32,2 | erste Lieferung an der Station |
| 32,5 | Forschungsstation läuft |

Leerlauf: 21,6 bis 31,8 wartet der Spieler 10,2 Minuten auf die Ware für die Lieferung, ohne andere Aufgabe.

Weiter im Industrieprofil (gerechnet aus den Forschungsdaten, nicht gespielt): Siedlung erst mit „Siedlungsdienste“, das 28 andere Forschungen voraussetzt, darunter Elektronik und Schienenverkehr. LKW erst nach „Rechentechnik“, mit Batteriezellen.

Geprüft nach Z0: `ENTWURF.md`, D-100, Auswahl „Zivilisation“ unter „Neue Welt“, Speichern und Laden von Inhaltsversion 25. Betroffene Dateien: `src/data/civilization.ts`, `src/simulation/world.ts`, `src/simulation/objectives.ts`, `src/persistence/*`, `src/ui/new-world.ts`, `src/app/game.ts`, `tests/fixtures/civilization-run.ts`.

## Annahmen

- Auf der festen Karte (96 × 96) gibt es kein Zivilisationsprofil. Der Weltkopf fehlt dort, und die Inhaltsversion 25 bleibt neuen Welten vorbehalten. Wer dort „Zivilisation“ wählt, spielt Industrie.
- Der Brennstoffkanister ist eine Ware, kein Fluid. So kann der LKW ihn wie bisher die Batteriezelle aus dem Depot laden, ohne Fluidanschluss am Depot.

