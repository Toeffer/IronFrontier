| Szene | App | Läufe | FPS (Median) | p95 ms | Frames > 50 ms | Draw Calls | Laden ms | Privat-Speicher MB | Ziel | Ergebnis |
|---|---|---|---|---|---|---|---|---|---|---|
| S0 | babylon | 3 | 560.9 | 2.10 | 0 | 46 | 583 | 841 | – | – |
| S0 | babylon-webgl2 | 3 | 631.5 | 0.80 | 247 | 46 | 904 | 727 | – | – |
| S0 | godot | 3 | 527.1 | 2.10 | 0 | 30 | 1318 | 1056 | – | – |
| S1 | babylon | 3 | 540.3 | 3.50 | 0 | 235 | 642 | 1090 | >= 60 FPS, p95 <= 20 ms | bestanden |
| S1 | babylon-webgl2 | 3 | 607.1 | 1.30 | 1 | 235 | 863 | 727 | >= 60 FPS, p95 <= 20 ms | bestanden |
| S1 | godot | 3 | 521.3 | 2.12 | 0 | 86 | 1357 | 1094 | >= 60 FPS, p95 <= 20 ms | bestanden |
| S1000 | babylon | 3 | 215.8 | 5.00 | 0 | 91 | 649 | 793 | >= 30 FPS, p95 <= 40 ms | bestanden |
| S1000 | babylon-webgl2 | 3 | 232.4 | 11.30 | 0 | 91 | 829 | 701 | >= 30 FPS, p95 <= 40 ms | bestanden |
| S1000 | godot | 3 | 233.1 | 5.27 | 0 | 95 | 1258 | 1084 | >= 30 FPS, p95 <= 40 ms | bestanden |
| S300 | babylon | 3 | 533.4 | 2.40 | 0 | 91 | 683 | 881 | >= 60 FPS, p95 <= 20 ms | bestanden |
| S300 | babylon-webgl2 | 3 | 619.4 | 4.10 | 0 | 91 | 724 | 703 | >= 60 FPS, p95 <= 20 ms | bestanden |
| S300 | godot | 3 | 481.5 | 2.79 | 0 | 91 | 1264 | 1076 | >= 60 FPS, p95 <= 20 ms | bestanden |

Einzelläufe:

| Datei | FPS | p95 ms | > 50 ms | max ms | Frames |
|---|---|---|---|---|---|
| S0_babylon_1.json | 574.2 | 2.10 | 0 | 11.7 | 34441 |
| S0_babylon_2.json | 558.6 | 2.10 | 0 | 22.1 | 33504 |
| S0_babylon_3.json | 560.9 | 2.10 | 0 | 13.1 | 33644 |
| S0_babylon-webgl2_1.json | 632.4 | 0.80 | 245 | 219.2 | 37954 |
| S0_babylon-webgl2_2.json | 630.8 | 0.80 | 247 | 218.9 | 37891 |
| S0_babylon-webgl2_3.json | 631.5 | 0.70 | 250 | 221.9 | 37897 |
| S0_godot_1.json | 543.3 | 2.02 | 0 | 2.3 | 32600 |
| S0_godot_2.json | 524.5 | 2.11 | 0 | 2.4 | 31467 |
| S0_godot_3.json | 527.1 | 2.10 | 0 | 2.5 | 31626 |
| S1_babylon_1.json | 526.0 | 3.40 | 0 | 16.9 | 31559 |
| S1_babylon_2.json | 540.3 | 3.50 | 0 | 21.3 | 32414 |
| S1_babylon_3.json | 542.5 | 3.50 | 0 | 13.8 | 32547 |
| S1_babylon-webgl2_1.json | 608.2 | 1.30 | 2 | 53.9 | 36489 |
| S1_babylon-webgl2_2.json | 604.6 | 1.90 | 0 | 47.5 | 36274 |
| S1_babylon-webgl2_3.json | 607.1 | 1.30 | 1 | 54.0 | 36410 |
| S1_godot_1.json | 531.2 | 2.06 | 0 | 2.6 | 31871 |
| S1_godot_2.json | 516.8 | 2.13 | 0 | 2.5 | 31010 |
| S1_godot_3.json | 521.3 | 2.12 | 0 | 2.4 | 31277 |
| S1000_babylon_1.json | 214.1 | 5.10 | 0 | 18.2 | 12847 |
| S1000_babylon_2.json | 215.8 | 5.00 | 0 | 18.3 | 12946 |
| S1000_babylon_3.json | 216.8 | 5.00 | 0 | 18.1 | 13009 |
| S1000_babylon-webgl2_1.json | 233.1 | 11.30 | 0 | 43.3 | 13987 |
| S1000_babylon-webgl2_2.json | 231.6 | 11.40 | 0 | 44.9 | 13893 |
| S1000_babylon-webgl2_3.json | 232.4 | 11.30 | 0 | 36.3 | 13945 |
| S1000_godot_1.json | 232.8 | 5.27 | 0 | 5.6 | 13967 |
| S1000_godot_2.json | 233.8 | 5.27 | 0 | 5.6 | 14029 |
| S1000_godot_3.json | 233.1 | 5.26 | 0 | 5.5 | 13987 |
| S300_babylon_1.json | 211.2 | 8.80 | 1 | 52.3 | 12671 |
| S300_babylon_2.json | 533.4 | 2.40 | 0 | 13.4 | 31994 |
| S300_babylon_3.json | 537.2 | 2.40 | 0 | 18.9 | 32222 |
| S300_babylon-webgl2_1.json | 621.3 | 4.20 | 0 | 17.9 | 37278 |
| S300_babylon-webgl2_2.json | 619.4 | 4.10 | 0 | 18.9 | 37161 |
| S300_babylon-webgl2_3.json | 618.7 | 4.10 | 0 | 17.3 | 37124 |
| S300_godot_1.json | 477.8 | 2.82 | 0 | 6.6 | 28668 |
| S300_godot_2.json | 484.2 | 2.77 | 0 | 3.3 | 29054 |
| S300_godot_3.json | 481.5 | 2.79 | 0 | 3.4 | 28890 |

Sichtbare Instanzen entlang des Flugs (offline, Kugel r = 3 m, alle 0,5 s):

- S300: {'created': 300, 'visible_mean': 216.4, 'visible_max': 300, 'visible_min': 22}
- S1000: {'created': 1000, 'visible_mean': 599.5, 'visible_max': 1000, 'visible_min': 22}
