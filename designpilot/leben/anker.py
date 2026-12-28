"""The two places under the other planet, laid into finished data: level ground, room to build, and around it something that has come over from there.
python anker.py 1|2      Planet 1 is always worked out anew from the state before this run (git 091b670), so it can be repeated."""
import json
import subprocess
import sys
from math import pi, tau
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
S = json.loads((HERE / 'system.json').read_text('utf8'))
ID = sys.argv[1] if len(sys.argv) > 1 else '1'
P = S['planeten'][ID]
OUT, R = HERE / P['daten'], P['radius']
a, o = np.radians([P['anker']['breite'], P['anker']['laenge']])
A = np.array([np.cos(a) * np.sin(o), np.sin(a), np.cos(a) * np.cos(o)])
OST, NORD = np.cross((0, 1, 0), A), np.cross(A, np.cross((0, 1, 0), A))
HOHE = ('riese', 'wendebaum', 'spindel', 'schirm', 'stelze', 'nachtkerze', 'jungbaum')   # they would hide the arms
PLATZ, SAUM = 48, 135                                             # level up to here, untouched from there on
# kind: smallest and largest size; what stands where comes from muster()
FREMD = {'1': dict(wendebaum=(.95, 1.9), busch=(.8, 1.8), farn=(.9, 1.9), sternblume=(.9, 1.8), jungbaum=(.9, 1.9)),
         '2': dict(spulenbaum=(1.1, 7.0), harfe=(.9, 2.6), segel=(1.0, 3.0), ringbaum=(.7, 1.9), perlenstab=(.8, 2.6), nadelwaage=(1.0, 4.4), uhrfeder=(1.0, 4.0))}[ID]


def ramp(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def alt(name):
    return subprocess.run(['git', 'show', f'091b670:./{P["daten"]}/{name}'], cwd=HERE, capture_output=True, check=True).stdout if ID == '1' else (OUT / name).read_bytes()


def richtungen(face, u, v):
    p, q, c = (np.array(x, float) for x in W['faces'][face])
    x, y = (np.tan((t / (N - 1) - .5) * pi / 2)[..., None] for t in (u, v))
    d = c + x * p + y * q
    return d / np.linalg.norm(d, axis=-1, keepdims=True)


def muster(rng):
    """Places as (distance, angle): on planet 1 a wood in the shape of a crescent, open to the east; on planet 2 three arms that wind outwards, as everything does over there."""
    out = {k: [] for k in FREMD}
    if ID == '1':
        for k, n, r1, r2 in (('wendebaum', 44, 58, 114), ('jungbaum', 70, 55, 118), ('busch', 130, 54, 122), ('farn', 560, 54, 118), ('sternblume', 520, 52, 128)):
            for _ in range(n):
                w = np.clip(rng.normal(0, .42), -1, 1) * 2.35
                out[k].append((r1 + (r2 - r1) * rng.uniform() ** 1.2 * (1 - .55 * (w / 2.35) ** 2), pi + w))
        return out
    for arm in range(3):
        t = .0                                                  # each arm is a row of families of unequal size, with gaps between them: one tall plant, its young ones, and the small folk around their feet
        for i in range(14):
            t += rng.uniform(.04, .115)
            if t > 1:
                break
            r, w = 57 + 75 * t, arm / 3 * tau + 2.3 * t
            alt_ = ('spulenbaum', 'harfe', 'segel', 'ringbaum', 'perlenstab', 'spulenbaum', 'nadelwaage')[(i * 3 + arm * 2) % 7]
            gross = np.clip(.2 + .8 * t * rng.uniform(.55, 1.25), 0, 1)        # the arms rise outwards, so that the spiral can be read from the ground
            out[alt_].append((r, w, gross))
            for j in range(rng.integers(1, 5)):
                out[alt_ if rng.uniform() < .6 else 'nadelwaage'].append((r + rng.normal(0, 6), w + rng.normal(0, 7) / r, gross * rng.uniform(.0, .55)))
            for _ in range(rng.integers(10, 26)):
                out['uhrfeder'].append((r + rng.normal(0, 6), w + rng.normal(0, 7) / r, rng.uniform(0, 1) ** 2))
    return out


W = json.loads(alt('planet.json'))
N, M, C, face = W['N'], W['M'], W['cells'], 4
g = np.arange(N, dtype=float)
d = richtungen(face, *np.meshgrid(g, g))
r = np.arccos(np.clip(d @ A, -1, 1)) * R
wk = np.arctan2(d @ NORD, d @ OST)
h = np.frombuffer(alt(f'hoehe_{face}.bin'), '<u2').reshape(N, N) * W['hstep'] + W['hmin']
if ID == '1':
    stand = round(float(np.median(h[r < PLATZ])), 2)
    k = ramp(r + 7 * np.sin(wk * 3 + 1) + 4 * np.sin(wk * 7), SAUM, PLATZ + 8)
    h = np.where(r < PLATZ, stand, h * (1 - k) + stand * k)
    np.clip((h - W['hmin']) / W['hstep'] + .5, 0, 65535).astype('<u2').tofile(OUT / f'hoehe_{face}.bin')
    b = np.frombuffer(alt(f'boden_{face}.bin'), np.uint8).reshape(M, M, 4).copy()
    r2, w2 = r[::2, ::2], np.abs((wk[::2, ::2] % tau) - pi)
    gruen = ramp(np.abs(r2 - 86), 40, 22) * ramp(w2, 2.5, 1.5) * (.75 + .5 * np.sin(r2 * .31 + 9 * w2) * np.sin(w2 * 17))
    G = {n: i for i, n in enumerate(W['ground'])}
    m = gruen > .03
    oben = gruen > .5
    b[..., 0] = np.where(m, np.where(oben, G['moos'] * 16 + G['wsand'], G['wsand'] * 16 + G['moos']), b[..., 0])
    b[..., 1] = np.where(m, np.clip(255 * np.where(oben, 1 - gruen, gruen), 0, 127), b[..., 1])
    b.tofile(OUT / f'boden_{face}.bin')
else:
    stand = W['anker']['stand']
    # The three arms go on in the ground, right up to the stand: heather, with a seam of light grass.
    b = np.frombuffer(alt(f'boden_{face}.bin'), np.uint8).reshape(M, M, 4).copy()
    r2, w2 = r[::2, ::2], wk[::2, ::2]
    q = (w2 - 2.3 * (r2 - 57) / 75) % (tau / 3)
    weg = np.minimum(q, tau / 3 - q) * r2 + 1.2 * np.sin(r2 * .37) * np.sin(w2 * 11)
    breit = 1.5 + 6.5 * ramp(r2, 10, 60)
    G = {n: i for i, n in enumerate(W['ground'])}
    m = (weg < breit + 5) & (r2 > 11) & (r2 < 136)
    k = ramp(weg, breit - 2, breit + 2)                            # 0 in the arm, 1 in the seam
    b[..., 0] = np.where(m, np.where(k < .5, G['heide'] * 16 + G['lichtgras'], G['lichtgras'] * 16 + G['heide']), b[..., 0])
    b[..., 1] = np.where(m, 255 * np.where(k < .5, k, 1 - k), b[..., 1])
    b.tofile(OUT / f'boden_{face}.bin')
print('Stand', stand, 'Unterschied auf 256 m', round(float(np.ptp(h[r < 128])), 1))

blob, rng = alt('gegenstaende.bin'), np.random.default_rng(28)
teile, at, neu = [], 0, {}
orte = muster(rng)
for kind in [*(k for k in W['items'] if k != 'wismut2' and k not in FREMD or ID == '1'), *(k for k in FREMD if ID == '2' or k not in W['items'])]:
    q = W['items'].get(kind)
    n, l = np.zeros(6 * C * C, int), np.zeros((0, 3), np.uint16)
    if q and not (ID == '2' and kind in FREMD):
        z = np.frombuffer(blob, '<u4', 6 * C * C + 1, q['at'])
        n, l = np.diff(z.astype(int)), np.frombuffer(blob, '<u2', q['count'] * 3, q['at'] + 4 * (6 * C * C + 1)).reshape(-1, 3)
        zelle = np.repeat(np.arange(6 * C * C), n)
        p = l / 65535 * (N - 1)
        weg = (zelle // (C * C) == face) & (np.arccos(np.clip(richtungen(face, p[:, 0], p[:, 1]) @ A, -1, 1)) * R < ((132 if kind in HOHE else PLATZ + 6) if ID == '2' else SAUM - 8))
        l, zelle = l[~weg], zelle[~weg]
    else:
        zelle = np.zeros(0, int)
    if kind in FREMD:
        e = np.array(orte[kind])
        t = e[:, 0] / R
        v = A * np.cos(t)[:, None] + (OST * np.cos(e[:, 1])[:, None] + NORD * np.sin(e[:, 1])[:, None]) * np.sin(t)[:, None]
        f1, f2, c = (np.array(x, float) for x in W['faces'][face])
        u = np.stack([np.arctan((v @ f) / (v @ c)) / (pi / 2) + .5 for f in (f1, f2)], -1)
        l = np.concatenate([l, np.column_stack([np.round(u * 65535), np.round(e[:, 2] * 65535) if e.shape[1] > 2 else rng.integers(0, 65536, len(u))]).astype(np.uint16)])
        zelle = np.concatenate([zelle, face * C * C + (u[:, 1] * C).astype(int) * C + (u[:, 0] * C).astype(int)])
    i = np.argsort(zelle, kind='stable')
    s = np.concatenate([[0], np.cumsum(np.bincount(zelle, minlength=6 * C * C))]).astype('<u4').tobytes() + l[i].astype('<u2').tobytes()
    s += b'\0' * (-len(s) % 4)
    neu[kind] = dict(at=at, count=len(l), scale=q['scale'] if q and kind not in FREMD else list(FREMD[kind]))
    teile.append(s)
    at += len(s)
W['items'] = neu
nah = [(x['kind'], x['seed'], round(float(np.arccos(np.clip(np.dot(x['d'], A), -1, 1)) * R))) for x in W['herden']]
print('Herden unter 220 m:', [x for x in nah if x[2] < 220])
# Whoever lived here moves to a level place of the same land, but keeps the place in the list: pictures and tests call herds by their number.
bio = np.frombuffer((OUT / f'boden_{face}.bin').read_bytes(), np.uint8).reshape(M, M, 4)[..., 2]
sitze = np.array([x['d'] for x in W['herden']])
for x, y in zip(W['herden'], nah):
    if y[2] > SAUM + 25 or x['kind'] in ('segler', 'falter'):
        continue
    i0, j0 = (int(round((np.arctan(np.dot(x['d'], np.array(f, float)) / x['d'][2]) / (pi / 2) + .5) * (N - 1))) for f in W['faces'][face][:2])
    best = None
    for _ in range(4000):
        i, j = rng.integers(60, N - 60, 2)
        q = d[j, i]
        if bio[j // 2, i // 2] != bio[j0 // 2, i0 // 2] or r[j, i] < 190 or r[j, i] > 900 or h[j, i] < 3:
            continue
        um = h[j - 26:j + 27, i - 26:i + 27]
        frei = np.arccos(np.clip(sitze @ q, -1, 1)).min() * R
        if best is None or np.ptp(um) - .08 * min(frei, 60) < best[0]:
            best = (np.ptp(um) - .08 * min(frei, 60), q, h[j, i])
    x['d'] = [round(float(t), 6) for t in best[1]]
    if 'y' in x:
        x['y'] = round(float(best[2]), 2)
    sitze = np.vstack([sitze, best[1]])
    print('umgezogen', x['kind'], x['seed'], round(float(best[0]), 1))
W['anker'] = dict(d=[round(float(x), 6) for x in A], stand=stand, r=PLATZ if ID == '1' else W['anker']['r'])
(OUT / 'gegenstaende.bin').write_bytes(b''.join(teile))
(OUT / 'planet.json').write_text(json.dumps(W), 'utf8')
