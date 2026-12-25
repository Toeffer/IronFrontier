| Szene | App | Läufe | FPS (Median) | p95 ms | Frames > 50 ms | Draw Calls | Laden ms | Speicher MB | Ziel | Ergebnis |
|---|---|---|---|---|---|---|---|---|---|---|
| S1000 | babylon | 1 | 217.7 | 5.70 | 0 | 91 | 821 | 1475 | >= 30 FPS, p95 <= 40 ms | nicht bestanden |
| S1000 | godot | 1 | 243.8 | 5.03 | 0 | 95 | 2573 | 1449 | >= 30 FPS, p95 <= 40 ms | nicht bestanden |

Einzelläufe:

| Datei | FPS | p95 ms | > 50 ms | max ms | Frames |
|---|---|---|---|---|---|
| S1000_babylon_1.json | 217.7 | 5.70 | 0 | 17.5 | 13062 |
| S1000_godot_1.json | 243.8 | 5.03 | 0 | 5.3 | 14629 |

Sichtbare Instanzen entlang des Flugs (offline, Kugel r = 3 m, alle 0,5 s):

- S300: {'created': 300, 'visible_mean': 216.4, 'visible_max': 300, 'visible_min': 22}
- S1000: {'created': 1000, 'visible_mean': 599.5, 'visible_max': 1000, 'visible_min': 22}
