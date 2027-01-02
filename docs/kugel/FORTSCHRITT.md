# Fabrik auf dem runden Planeten: Fortschritt

Auftrag: `designpilot/leben/KUGEL.md` im Zweig `zweiter-planet`. Zweig hier: `kugel-welt`, abgezweigt von `integration` (0.12.3), nicht gepusht, nicht in `main`.

## Spielbar

0.13.0, Testpaket: `desktop/out/0.13.0/IronFrontier-win32-x64/IronFrontier.exe` starten, **Neue Welt**, Kartengröße **„Planet (Vorschau)“**, **Welt starten**. Die ersten ein bis zwei Starts laden rund 30 Sekunden, danach etwa 5.

**Entscheidungen für den Auftraggeber**

Beantwortet am 02.01.2027: „Neues Spiel“ beginnt auf dem Planeten, „Auto“ startet mit WebGL 2, zuerst kommen die Tiere, danach die übrigen Punkte in der besten Reihenfolge.

**Messung** (02.01.2027, NVIDIA GeForce RTX 5060 Laptop GPU, 1920 × 1080, WebGL 2, Eisenlinie im Bild): im Mittel 145 Bilder pro Sekunde, 99 % der Bilder unter 11,1 ms. Draufsicht: 178 Bilder pro Sekunde. Ziel waren 60.

| Paket | Inhalt | Stand |
|---|---|---|
| K0 | Vergleich der Bauraster | erledigt 01.01.2027, D-114 |
| K1 | Rechnen auf der Kugel | erledigt 01.01.2027, `src/core/sphere.ts`, 14 Tests mit zwei Radien |
| K2 | Welttyp mit dem Gelände von Planet 2 | erledigt 01.01.2027, Generator `planet`, Daten `public/planet/2.bin.gz` (4,0 MB) aus `scripts/planet-ground.mjs`, 11 Tests mit zwei Planetengrößen |
| K3 | Spieler und Kamera | erledigt 02.01.2027: Gehen, Springen und Umsehen auf Großkreisen, ohne Sprung über Nähte; Stämme, große Felsen und Wasser halten auf |
| K4 | Darstellung: Boden, Himmel, Wasser, Bewuchs, Gebäude auf der Kugel | erledigt 02.01.2027: Landschaft, Himmel und Licht des Designlabors im laufenden Spiel, ein gemeinsamer Schatten, Draufsicht bis zur ganzen Kugel |
| K5 | Neue Welt, Eisenlinie, Speichern, Laden | erledigt 02.01.2027: `tests/e2e/planet-world.spec.ts`, `tests/integration/planet-line.test.ts` |
| K6 | Karte, Wegpunkte, zweite Fabrik, Straße über die Naht | teilweise: Die Karte (M) zeigt das Kartenblatt des Spielers, Wegpunkte und Scanner rechnen den kurzen Weg über die Nähte. Straße über die Naht erledigt 02.01.2027 (D-115). Zweite Fabrik offen |
| K7 | Tiere | erledigt 02.01.2027: zehn Arten, weichen der Fabrik aus, `src/rendering/planet/tiere.js` |
| K8 | Bänder, Rohre, Straßen, Gleise und Strom über die Nähte | erledigt 02.01.2027, D-115 |

Zivilisationsprofil, Regen und schwebende Berge folgen danach.

## Annahmen

- **Vorlage ist Planet 2** (R = 1.630 m), nicht mehr der „Lebende Planet“ aus dem Auftrag. So hat es der Auftraggeber am 01.01.2027 festgelegt.
- **Abgezweigt von `integration`** statt von `main`, weil dort der neueste geprüfte Stand liegt.
- **Neue Welt** bietet den Planeten mit den Startwerten 1 bis 4 an. Das Land ist immer gleich, der Startwert verteilt nur die Rohstoffe.
- **Garantierte Lager** liegen auf dem Land, das vom Start zu Fuß erreichbar ist. Die großen Tafelfelsen der flachen Karten entfallen, weil der Planet eigene Berge hat.
- **Zivilisation** gibt es auf dem Planeten noch nicht.
- Weitere Regionen: Ostseite (zwei Karten) ist von Anfang an offen, Pole und Westseite öffnen mit der Regionalkartierung.
- **WebGL 2 zuerst.** Die Shader des Planeten gibt es nur für WebGL 2. Steht der Renderer auf „auto“, startet das Spiel deshalb mit WebGL 2. Wer WebGPU fest wählt, bekommt den Planeten nicht angeboten, sondern einen Hinweis.
- **Feste Tageszeit ist der späte Vormittag.** Am Mittag steht am Startplatz der Schwesterplanet vor der Sonne. Mit Tageswechsel gibt es dort jeden Mittag eine Finsternis von rund 2,7 der 24 Minuten.
- **Bilddaten** (155 MB) liegen nicht im Repository. `node scripts/planet-picture.mjs <Planetenpaket>` legt sie unter `public/planet/2/` ab. Ohne sie fehlt der Planet in der Auswahl. In der Desktop-App sind sie enthalten, im Offline-Speicher des Browsers nicht.
- **Code des Designlabors** liegt als JavaScript unter `src/rendering/planet/`, auf das Nötige gekürzt und für die Szene des Spiels umgebaut.
- **Draufsicht** auf dem Planeten ist eine normale Kamera aus der Höhe, keine Parallelansicht. Eine Parallelansicht bräuchte eigene Shader, und der Boden fehlte beim ersten Umschalten sekundenlang. Der Kartennebel entfällt dort vorerst.

## Ablauf

| Zeit | Ergebnis |
|---|---|
| 01.01. 23:08 | K0, K1 |
| 01.01. 23:23 | K2 |
| 01.01. 23:28 | Achsen der Karten wie im Designlabor, der Planet ist nicht gespiegelt |
| 01.01. 23:48 | Planet im laufenden Spiel |
| 02.01. 00:09 | Schatten, Weg über die Nähte, feste Stämme und Felsen, Ladetext |
| 02.01. 00:15 | Der Boden wird nur einmal übersetzt. Vorher fehlte er nach dem ersten Ortswechsel rund 12 Sekunden |
| 02.01. 00:25 | Abstände, Sichtbarkeit und Linien über die Nähte, Draufsicht |
| 02.01. 00:34 | Eisenlinie, Speichern auf Bergen (vorher ließ sich ein Stand oberhalb von 50 m nicht laden), Browsertest |
| 02.01. 00:50 | Befunde der Durchsicht behoben: Felsen am Rand flacher Karten wieder sichtbar, Erkundungswagen bleibt auf seinem Kartenblatt, Gras bleibt beim Bauen stehen, automatisches Speichern ohne Ruckler |
| 02.01. 01:10 | Nachtfarben an die Vorlage angeglichen |
| 02.01. 01:36 | Testpaket 0.13.0, alle neun Desktop-Tests bestanden |
| 02.01. 08:50 | Tiere: 119 statt 135 Bilder pro Sekunde bei 1920 × 1080 mit der Eisenlinie im Bild |
| 02.01. 09:00 | „Neues Spiel“ beginnt auf dem Planeten; der Ladetext sperrte nach einem Grafikabsturz die Knöpfe im Pausenmenü, behoben |
| 02.01. 09:16 | Bänder, Rohre, Straßen, Gleise, Strom und Fahrzeuge über die Nähte |

## Offen

- Tiere, schwebende Berge, Schnee auf Gegenständen, Regen, Sternbilder und die Sicht unter Wasser (Wasser hält den Spieler auf) sind noch nicht im Spiel.
- Über eine Naht wird nicht gebaut; Bänder, Straßen und Schienen enden davor.
- Wasser hinter einer Naht ist nicht zu hören.
