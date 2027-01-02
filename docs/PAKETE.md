# Pakete und Integration

Dieses Dokument beschreibt, aus welchen Paketen das Spiel besteht, wo jedes bearbeitet wird und wie es nach `main` kommt. Der Zweig `integration` führt alle Pakete zusammen. `main` ändert sich erst nach Freigabe durch den Auftraggeber.

## Übersicht

| Paket | Bearbeiten in Zweig | Ordner auf diesem Rechner | Was davon im Spiel liegt | Entscheidungen |
|---|---|---|---|---|
| Gebäude, Modelle | `gebaeude-runde2` (Labor) | `IronFrontier_Gebaeude2` | `public/models/labor/*.glbz`, `src/rendering/lab-models.json` | D-98, D-108, D-109 |
| Gebäude, Spielcode | `gebaeude-runde2-spiel` | `IronFrontier_Labormodelle` | `src/rendering/lab-models.ts`, `settlement-decor.ts`, `first-person.ts`, `src/audio/tools.ts` | D-98, D-108, D-109, D-112 |
| Zivilisation | `zivilisation2` | `IronFrontier_Zivilisation` | Regelprofil, Siedlung, Stadtwelten | D-100 bis D-107, D-111 |
| Vorkommen | `vorkommen` | `IronFrontier_Vorkommen` | `src/core/world-deposits.ts`, `world-rocks.ts`, Erzansicht in `src/rendering/landscape.ts` | D-113 |
| Planeten, Brücke | `planeten-im-spiel` | `IronFrontier_Integration` | `scripts/planets.mjs`, Menüseite „Planeten erkunden“ | D-117 |
| Planet 1, Kompassplanet | `magnetplanet-schliff` (Labor) | `IronFrontier_Magnetplanet` | `public/planeten/1/`, nicht in Git | D-117 |
| Planet 2, Gegenplanet | `zweiter-planet` (Labor) | `IronFrontier_Godot_Lab` | `.local/planeten/2/` als Quelle für `public/planet/2/`, nicht in Git | D-114, D-117 |

Die Laborzweige haben keinen gemeinsamen Ursprung mit `main`. Sie werden nie gemergt. Ins Spiel kommt nur, was ein Skript daraus packt.

## Ein Paket ändern

**Gebäudemodell**
1. Im Labor ändern (`designpilot/gebaeude22/`), exportieren mit `spiel.py`.
2. `python designpilot/spiel_paket.py <Ordner des Spielzweigs> [Gebäude …]` schreibt Modelle und Tabelle ins Spiel.
3. In `gebaeude-runde2-spiel` prüfen und committen.

**Spielcode eines Pakets**
1. Im Zweig des Pakets ändern, prüfen und committen.
2. In `integration` übernehmen: `git merge --no-ff <Zweig>`.

**Planet**
1. Im Laborzweig ändern und committen.
2. Im Spiel `npm run planets` ausführen, für einen Planeten `npm run planets -- 1` oder `-- 2`. Das dauert je Planet etwa zwei Minuten, unter Last länger, und braucht die Grafikkarte.
3. Bei Planet 2 danach `node scripts/planet-picture.mjs`, das holt daraus die Bilddaten des Startplaneten.
4. `npm run build`. Ohne das Paket von Planet 1 baut das Spiel wie bisher und zeigt den Menüpunkt nicht.

`paket.json` im Ordner des Planeten nennt Zweig und Commit, aus denen der Planet stammt. Ein `+` hinter dem Commit heißt: Im Labor lagen noch nicht committete Änderungen.

**Töne der Werkzeuge**
Maßgeblich ist `src/audio/tools.ts` im Spiel. `node scripts/tool-sound.mjs <welt-Ordner …>` schreibt sie in beide Planeten.

## Regeln

- Änderungen entstehen immer im Zweig des Pakets, nie direkt in `integration`. Sonst fehlen sie dort bei der nächsten Bearbeitung.
- Jedes Paket kommt mit einem eigenen Merge-Commit (`--no-ff`). So lässt es sich mit `git revert -m 1 <Merge-Commit>` einzeln zurücknehmen. Vor einer erneuten Übernahme muss dieser Revert zurückgenommen werden, weil Git die alten Commits sonst als erledigt ansieht.
- Bekommt `main` neue Commits, holt sich jeder Paketzweig sie mit `git merge main`.
- Konflikte sind vor allem in `docs/DECISIONS.md` zu erwarten. Dort bleiben beide Seiten stehen, sortiert nach Nummer. Die nächste freie Nummer ist D-118.

## Übernahme nach `main`

Reihenfolge in `integration`: Gebäude, Zivilisation, Planeten.

Nach der Freigabe:
1. In `IronFrontier`: `git merge --ff-only integration`. Ist `main` inzwischen weiter, zuerst `main` in `integration` mergen und neu prüfen.
2. Version erhöhen und Release Notes ergänzen. Zuletzt übernommen: 0.12.0 am 01.01.2027.
3. Vor einem Release `npm run planets`, `node scripts/planet-picture.mjs`, `npm run build`, dann in `desktop/` `npm run package`, vorher `IRON_FRONTIER_PACKAGE_OUT=out/<Version>` setzen. Die Planeten machen davon rund 460 MB aus.

## Prüfstand

Stand der Prüfungen im Zweig `integration` am 31.12.2026, alle Pakete zusammen:

| Prüfung | Ergebnis |
|---|---|
| Typecheck, Lint, Build | ohne Befund |
| Vitest | 1.294 bestanden, 23 übersprungen |
| Edge-Tests | 141 von 143 bestanden, 1 ausgelassen (gilt nur ohne Planetenpakete). Ein Tontest fiel bei drei parallelen Browsern aus und bestand danach fünfmal allein |
| Desktop-App | 8 von 8, einschließlich Besuch auf Planet 2, am 01.01.2027 auch mit der portablen EXE 0.12.0 |
| Spieldurchläufe | 4 von 4 |

Nicht geprüft: Rechner mit schwächerer Grafikkarte. Auf der RTX 5060 des Entwicklungsrechners liegen auf Planet 1 das Gebirge (13 bis 15 ms je Bild) und auf Planet 2 Hochland und Firn (bis 11,5 ms) über dem Ziel von 11 ms.

## Offen

- Abnahme der neuen Bewegungen, Station, Werkzeuge, Töne und Häuser auf der Abnahmeseite.
- Spieltest der Zivilisation ([Anleitung](zivilisation/SPIELTEST.md)); D-100 und die Zahlen in D-105 sind noch vorgeschlagen.
- D-108 und D-109 sind vorgeschlagen. D-110 ist am 02.01.2027 abgelehnt: Die Partie beginnt auf dem Planeten selbst (D-114). Auf der Menüseite bleibt nur Planet 1 (D-117).

## Grenzen

- Planet 1 ist eine begehbare Welt neben der Fabrik. Dort wird nicht gebaut, und Spielstände bleiben unberührt.
- Die Fahrt zwischen beiden Planeten und die Ansicht von außen gibt es nur im Labor. Dafür müssten beide Laborzweige zusammengeführt werden; ein Probelauf ergab Konflikte in 17 Dateien.
- Die Browserfassung enthält Planet 1 nur, wenn er mit veröffentlicht wird. Der Offline-Speicher nimmt ihn nicht auf.
