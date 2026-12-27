"""Pictures of the second planet and of both together.
python bilder2.py zufall <seed> <target.json>   views from places drawn by lot, at eye height"""
import json
import random
import sys
from math import cos, pi, sin
from pathlib import Path

import numpy as np

here = Path(__file__).parent
D = here / 'planet2'
W = json.loads((D / 'planet.json').read_text())
RAW, CELLS, R, N = (D / 'gegenstaende.bin').read_bytes(), W['cells'], W['R'], W['N']
HOEHE = [np.fromfile(D / f'hoehe_{i}.bin', '<u2').reshape(N, N) for i in range(6)]


def alle(kind):
    q, n = W['items'][kind], 6 * CELLS ** 2
    o = np.frombuffer(RAW, '<u4', n + 1, q['at'])
    a = np.frombuffer(RAW, '<u2', q['count'] * 3, q['at'] + (n + 1) * 4).reshape(-1, 3).astype(float)
    f = np.repeat(np.arange(n) // CELLS ** 2, np.diff(o))
    x, y = np.tan(a[:, 0] / 65535 * pi / 2 - pi / 4), np.tan(a[:, 1] / 65535 * pi / 2 - pi / 4)
    F = np.array(W['faces'], float)[f]
    d = F[:, 2] + F[:, 0] * x[:, None] + F[:, 1] * y[:, None]
    return d / np.linalg.norm(d, axis=1, keepdims=True)


GROSS = np.concatenate([alle(k) for k in W['items'] if k not in ('rohr', 'farn', 'sternblume', 'laterne', 'tang')])


def boden(d):
    a = np.abs(d)
    f = (0 if d[0] > 0 else 1) if a[0] >= a[1] and a[0] >= a[2] else (2 if d[1] > 0 else 3) if a[1] >= a[2] else (4 if d[2] > 0 else 5)
    A, B_, C_ = np.array(W['faces'][f], float)
    x, y = (int(round((np.arctan(d @ q / (d @ C_)) / (pi / 2) + .5) * (N - 1))) for q in (A, B_))
    return HOEHE[f][y, x] * W['hstep'] + W['hmin']


def zufall(seed, zahl=24):
    r, orte = random.Random(seed), []
    while len(orte) < zahl:
        z, a = r.uniform(-1, 1), r.uniform(-pi, pi)
        d = np.array(((1 - z * z) ** .5 * sin(a), z, (1 - z * z) ** .5 * cos(a)))
        if boden(d) < .3 or (GROSS @ d).max() > cos(2.5 / R):     # on land, not inside a trunk
            continue
        i = len(orte)
        orte.append(dict(id=f'los2-{i + 1:02}', planet=2, lat=round(float(np.degrees(np.arcsin(z))), 4), lon=round(float(np.degrees(a)), 4), kurs=r.randrange(360), nick=2, hoehe=1.75, fov=60, stunde=(10, 14.5, 18.2, 22.5)[i % 4]))
    return orte


if __name__ == '__main__':
    if sys.argv[1] == 'zufall':
        Path(sys.argv[3]).write_text(json.dumps(zufall(int(sys.argv[2])), indent=1))
