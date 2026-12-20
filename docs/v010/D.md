# D · Gewässer

## D00 Gewässer und Talverlauf bestimmen

Ergänze den Generator unter `src/core` um einen deterministischen Gewässerverlauf mit Flüssen, Talprofil, Seen und Uferzonen. Begrenze die Berechnung pro Anfrage. Berücksichtige Nachbarabschnitte und Kartenränder.

**Prüfung** · Teste feste Seeds, verbundene Verläufe, gleich hohen Seespiegel, kein bergauf fließendes Wasser und identische Übergänge bei umgekehrter Ladereihenfolge.

**Danach** · D01

## D01 Wasserzugang und Baugrenzen anwenden

Ergänze A04, `src/simulation/world.ts` und bei Bedarf `src/simulation/fluids.ts`. Definiere, wo Pumpen funktionieren, wo Gebäude erlaubt sind und wie Ufer behandelt werden. Erhalte bestehende Öl- und Wasserstellen auf alten Karten.

**Prüfung** · Prüfe `water.test.ts` und `fluids.test.ts`. Teste eine funktionierende Wasserentnahme mit Verbraucher sowie unzulässige Pumpe und normalen Bau im Wasser.

**Danach** · D02

## D02 Ufer darstellen und Querungen sichern

Ergänze `src/rendering/landscape.ts` und die Bewegungsregeln in `src/player/controller.ts`. Prüfe mit einem Erreichbarkeitstest die Wege vom Start zu Wasser, Rohstoffen und Übergängen. Sichere bei problematischen Seeds einen reproduzierbaren Weg oder eine Furt im Generator.

**Prüfung** · Belege bei mehreren Seeds einschließlich eines Engpasses einen tatsächlich passierbaren Weg. Prüfe nach Laden Uferkante, Wasserentnahme und Rückkehr. Keine Annahme künftig verfügbarer Brücken.

**Danach** · E00
