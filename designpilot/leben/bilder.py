"""Writes the lists of acceptance pictures (bilder.json) and films (clips.json)."""
import json
from math import asin, atan2, cos, degrees, hypot, pi, radians, sin
from pathlib import Path

import numpy as np

here = Path(__file__).parent
B, C = [], []


def p(id, **k):
    B.append(dict(id=id, **k))


def film(id, dauer=8, **k):
    C.append(dict(id='clip-' + id, dauer=dauer, **k))


# ---- where things stand (planet/gegenstaende.bin): a big, free one of a kind and the side with a clear view
W = json.loads((here / 'planet/planet.json').read_text())
TIEFE = next(i for i, h in enumerate([h for h in W['herden'] if h['kind'] == 'leuchtqualle']) if h['y'] < -57)      # a herd with enough water below it
RAW, CELLS, R = (here / 'planet/gegenstaende.bin').read_bytes(), W['cells'], W['R']
HOEHE = [np.fromfile(here / f'planet/hoehe_{i}.bin', '<u2').reshape(W['N'], W['N']) for i in range(6)]


def alle(kind):
    q, n = W['items'][kind], 6 * CELLS ** 2
    o = np.frombuffer(RAW, '<u4', n + 1, q['at'])
    a = np.frombuffer(RAW, '<u2', q['count'] * 3, q['at'] + (n + 1) * 4).reshape(-1, 3).astype(float)
    f = np.repeat(np.arange(n) // CELLS ** 2, np.diff(o))
    x, y = np.tan(a[:, 0] / 65535 * pi / 2 - pi / 4), np.tan(a[:, 1] / 65535 * pi / 2 - pi / 4)
    F = np.array(W['faces'], float)[f]
    d = F[:, 2] + F[:, 0] * x[:, None] + F[:, 1] * y[:, None]
    g = np.rint(a[:, :2] / 65535 * (W['N'] - 1)).astype(int)
    h = np.array([HOEHE[i][v, u] for i, (u, v) in zip(f, g)]) * W['hstep'] + W['hmin']
    s = q['scale'][0] + (q['scale'][1] - q['scale'][0]) * (a[:, 2].astype(int) // 256 / 255) ** 1.4
    return d / np.linalg.norm(d, axis=1, keepdims=True), h, s


GROSS = np.concatenate([alle(k)[0] for k in W['items'] if k in 'ringbaum kelchbaum filmbaum trommelbaum ballonbaum spulenbaum nadelwaage perlenstab bogenlaeufer stelzwurz glutdorn frostfeder fels_block1 fels_block2 obsidian scheibe1 wismut1 wismut2 riffblock karst1 karst2 fels_platte pilzfels basalt raucher sinterkegel fels_nadel fels_wand tang'.split()])


def boden(d):
    a = np.abs(d)
    f = (0 if d[0] > 0 else 1) if a[0] >= a[1] and a[0] >= a[2] else (2 if d[1] > 0 else 3) if a[1] >= a[2] else (4 if d[2] > 0 else 5)
    A, B_, C_ = np.array(W['faces'][f], float)
    x, y = (int(round((np.arctan(d @ q / (d @ C_)) / (pi / 2) + .5) * (W['N'] - 1))) for q in (A, B_))
    return HOEHE[f][y, x] * W['hstep'] + W['hmin']


def frei(kind, weit, nr=0, nass=None, hoch=1.7, seite=[*range(45, 136, 10), *range(225, 316, 10)]):
    """lat, lon and offset (east, south) of the camera for a big one that nothing hides; the nr-th best."""
    d, h, s = alle(kind)
    best = []
    for i in np.argsort(-s)[:500]:
        c = d[i]
        if abs(c[1]) > .97 or nass is not None and (h[i] < 0) != nass:
            continue
        e = np.cross((0, 1, 0), c)
        e /= np.linalg.norm(e)
        so = np.cross(e, c)
        near = GROSS[GROSS @ c > cos((weit * 2.2 + 4) / R)]
        q = np.stack([near @ e, near @ so], 1) * R
        q = q[np.hypot(*q.T) > .4]
        for az in seite:
            v = np.array((sin(radians(az)), -cos(radians(az))))      # compass: 0 north, 90 east
            t = q @ v
            gap = np.where((t > -1) & (t < weit + 2), np.abs(q @ (v[1], -v[0])), 9).min(initial=9)
            best.append((min(gap, 2.5) + .8 * s[i] - .004 * abs(az - 120), tuple(np.round(v * weit, 2)), c, i))
    best.sort(key=lambda b: -b[0])
    seen = []
    for g, v, c, i in best:
        e = np.cross((0, 1, 0), c)
        e /= np.linalg.norm(e)
        so, u = np.cross(e, c), h[i]
        auge = boden((q := c + (e * v[0] + so * v[1]) / R) / np.linalg.norm(q)) + hoch
        if abs(auge - u) > weit * .35 + 2 or any(boden((q := c + (e * v[0] + so * v[1]) * k / R) / np.linalg.norm(q)) > u + (auge - u) * k + .4 - .3 * k for k in (.2, .4, .6, .8, 1.15)):
            continue                                             # the ground is in the way
        if all(c @ q < cos(60 / R) for q in seen):
            seen.append(c)
            if len(seen) == nr + 1:
                return dict(lat=round(float(np.degrees(np.arcsin(c[1]))), 4), lon=round(float(np.degrees(np.arctan2(c[0], c[2]))), 4)), v


def ding(id, kind, weit, hoch, ziel, nr=0, stunde=None, nass=None, **k):
    ort, (x, z) = frei(kind, weit, nr, nass, hoch)
    p(id, **ort, auge=[float(x), hoch, float(z)], ziel=[0, ziel, 0], stunde=stunde or (8.8 if x > 0 else 15.6),   # the sun behind the camera
      **dict(dict(fov=42), **k))


# ---- landscapes: place, course, pitch, height, hour of the day
LAND = dict(
    grasland=dict(lat=25.1386, lon=-5.8943, kurs=340, nick=3, stunde=10, hoehe=2.4),
    wald=dict(lat=43.2943, lon=24.3986, kurs=15, nick=5, stunde=10, hoehe=2.0),
    gebirge=dict(lat=42.1, lon=-21, kurs=340, nick=6, stunde=11, hoehe=6),
    wueste=dict(lat=-1.3809, lon=46.9885, kurs=130, nick=3, stunde=16.5, hoehe=2.4),
    kueste=dict(lat=2.5, lon=-10, kurs=200, nick=-3, stunde=10, hoehe=3.4),
    himmel=dict(lat=20.3, lon=84.6, kurs=75, nick=16, stunde=10, hoehe=2),
    moor=dict(lat=0, lon=113, kurs=135, nick=-1, stunde=8, hoehe=2.4),
    glut=dict(lat=-29.2, lon=54.8, kurs=140, nick=-4, stunde=16.5, hoehe=14),
    kristall=dict(lat=-23.4, lon=138.6, kurs=200, nick=3, stunde=15, hoehe=2.2),
    steinwald=dict(lat=15.0075, lon=-142.1248, kurs=285, nick=6, stunde=9, hoehe=3),
    eis=dict(lat=74, lon=40, kurs=120, nick=2, stunde=15.5, hoehe=2.4),
    riff=dict(lat=-17.088, lon=-32.568, auge=[5, 1.5, -4], ziel=[0, .3, 0], stunde=11, fov=56))
for n, k in LAND.items():
    k = dict(dict(fov=54), **k)
    p(f'land-{n}-tag', **k)
    p(f'land-{n}-abend', **dict(k, stunde=16.9 if n == 'riff' else 18.25))
    p(f'land-{n}-nacht', **{**k, 'stunde': 22.5, **(dict(lampe=True) if n == 'riff' else dict(lat=-76, lon=-120, kurs=20, nick=12, fov=60, wolken=.25) if n == 'eis' else {})})   # the north pole has its bright summer, the south its night
p('land-tief-tag', herde=['leuchtqualle', TIEFE], auge=[13, -47, 13, 1], ziel=[0, -45, 0, 1], stunde=11, fov=54, extra=[dict(kind='tiefensaenger', clip='Schwimmen', x=0, z=0, y=-45, heading=2.2)])
p('land-tief-quallen', herde=['leuchtqualle', TIEFE], mit=[4, -30, 2, 2.7, -.2], stunde=11, fov=54, lampe=False)
p('land-tief-grund', lat=-37.9954, lon=-78.6242, auge=[8, 3.2, 8.6], ziel=[0, 3.6, 0], stunde=11, fov=62, lampe=True)
# ---- animals alone: place (herd), clip, heading, camera [angle from the front, elevation, distance, height of the aim]
def t(id, kind, herd, clip, heading, von, stunde=9.5, x=0, z=0, **k):
    e = {q: k.pop(q) for q in ('scale', 'phase', 'lift', 'y', 'neig') if q in k}
    p('tier-' + id, herde=[k.pop('ort', kind), herd], extra=[dict(kind=kind, clip=clip, x=x, z=z, heading=heading, **e)], leer=True, folge=-1, von=von, stunde=stunde, t=0, **dict(dict(fov=34), **k))


t('moosruecken', 'moosruecken', 2, 'Gehen', 1.2, [-34, 5, 7.6, 1.3], phase=.2)
t('moosruecken-kopf', 'moosruecken', 2, 'Grasen', 1.2, [-30, 6, 4.0, .8, 1.3], phase=.0)
t('kullerling', 'kullerling', 28, 'Schnuppern', 1.2, [-34, 16, 1.25, .14], phase=.3, x=1.4, z=.8)
t('kullerling-kugel', 'kullerling_kugel', 28, None, 1.2, [-34, 14, 1.25, .0], ort='kullerling', lift=.165, x=1.4, z=.8)
t('uferstelzer', 'uferstelzer', 4, 'Fischen', 1.2, [-30, 3, 7.0, 1.5], phase=.1)
t('uferstelzer-kopf', 'uferstelzer', 4, 'Gehen', 1.2, [-20, 3, 3.6, 2.1], phase=.3)
t('duenenpflug', 'duenenpflug', 3, 'Waermen', 1.2, [-36, 13, 4.9, .35], phase=.5)
t('duenenpflug-kopf', 'duenenpflug', 3, 'Gleiten', 1.2, [-14, 26, 2.6, .2, .9], phase=.2)
t('firnruecken', 'firnruecken', 2, 'Gehen', 1.2, [-36, 5, 5.4, .95], phase=.2, stunde=11)
t('firnruecken-kopf', 'firnruecken', 2, 'Scharren', 1.2, [-24, 6, 2.6, .8, 1.0], phase=.3, stunde=11)
t('schlackenkrebs', 'schlackenkrebs', 4, 'Gehen', 1.2, [-32, 14, 2.5, .3], phase=.2)
t('schlackenkrebs-nacht', 'schlackenkrebs', 4, 'Kosten', 1.2, [-20, 12, 2.2, .3], phase=.3, stunde=19.5)
t('wolkenqualle', 'wolkenqualle', 0, 'Pulsen', 1.2, [-120, -6, 11.5, -1.4], phase=.2, lift=24)
t('wolkenqualle-abend', 'wolkenqualle', 0, 'Pulsen', 1.2, [-120, -24, 8.5, -1.0], phase=.6, lift=24, stunde=18.7)
t('riffwanderer', 'riffwanderer', 2, 'Gehen', 1.2, [-62, 12, 4.3, .5], phase=.2, stunde=11)
t('riffwanderer-kopf', 'riffwanderer', 2, 'Kosten', 1.2, [-42, 5, 2.3, .35, .75], phase=.3, stunde=11)
t('leuchtqualle', 'leuchtqualle', TIEFE, 'Pulsen', 1.2, [-30, 4, 2.4, -.25], phase=.2, y=-47, stunde=11, lampe=False)
t('leuchtqualle-unten', 'leuchtqualle', TIEFE, 'Pulsen', 1.2, [-30, -38, 1.7, -.25], phase=.6, y=-46, stunde=11, lampe=False)
t('tiefensaenger', 'tiefensaenger', 0, 'Schwimmen', 1.2, [-42, 6, 15.5, -1.1], phase=.95, y=-25, stunde=11)
t('tiefensaenger-kopf', 'tiefensaenger', 0, 'Schwimmen', 1.2, [-38, 2, 8.5, -.4, 4], phase=.6, y=-24, stunde=11, lampe=True)
# ---- animals held together by the field: the camera goes along with one of the herd
def w(id, herd, mit, stunde=9.5, **k): p('tier-' + id, herde=herd, mit=mit, stunde=stunde, **dict(dict(fov=40), **k))
w('reifling', ['reifling', 0], [0, -48, 14, 6.0, .1])
w('reifling-kern', ['reifling', 0], [0, -30, 12, 3.0, .0])
w('kettling', ['kettling', 0], [0, -50, 6, 7.0, -.9], 15)
w('kettling-kopf', ['kettling', 0], [0, -24, 4, 2.4, .0], 15)
w('stapfer', ['stapfer', 0], [0, 80, 8, 3.6, .55], 15)
w('straehne', ['straehne', 3], [0, -60, -14, 12, 0], 16.5)
w('spanschwarm', ['spanschwarm', 24], [0, 40, -4, 9, .3], 16.5, t=9)
w('nadelschwarm', ['nadelschwarm', 0], [0, -70, 5, 5.5, 0], 11)
# ---- the ridge at the way of the belt, and a small mountain that lands there
p('steg', lat=13.0663, lon=-143.0465, kurs=187.4, nick=8, hoehe=2, t=170, stunde=9.5, fov=62)
p('steg-oben', lat=7.9609, lon=-143.9477, kurs=36, nick=-4, t=188, stunde=9.5, fov=62)
# ---- the daily eclipse and the wave of the field that follows it
def bogen(id, k, weit, quer, hoehe, stunde, ziel=.45, **mehr):
    """View of an arch of the glow field from so many metres beside and along it."""
    q = W['boegen'][k]
    a, c = np.array(q[:3]), np.array(q[3:6])
    m = (a + c) / np.linalg.norm(a + c)
    f = (c - a) / np.linalg.norm(c - a)
    d = m + (np.cross(m, f) * weit + f * quer) / R
    d /= np.linalg.norm(d)
    e = np.cross((0, 1, 0), d)
    e /= np.linalg.norm(e)
    v = m - d
    p(id, lat=round(degrees(asin(d[1])), 4), lon=round(degrees(atan2(d[0], d[2])), 4), kurs=round(degrees(atan2(v @ e, v @ np.cross(d, e))), 1), nick=round(degrees(atan2(boden(m) + ziel * q[6] - boden(d) - hoehe, hypot(weit, quer))), 1), hoehe=hoehe, stunde=stunde, **mehr)


bogen('glut-bogen', 43, 31, 9, 1.9, 15)
bogen('glut-abend', 56, 50, 14, 1.9, 18.2)
bogen('glut-starr', 65, 34, 14, 2.2, 16.8)
p('finsternis', lat=25.1386, lon=-5.8943, kurs=285, nick=22, fov=70, finster=0)
p('puls-kueste', lat=2.5, lon=-10, kurs=200, nick=-3, hoehe=3.4, finster=-.03, puls=[.72, 1], fov=54)

# ---- the planet
p('planet-tag', lat=8, lon=20, y=2300, kurs=0, nick=-88, stunde=12.5, fov=60)
p('planet-abend', lat=-5, lon=100, y=2300, kurs=20, nick=-86, stunde=18.4, fov=60)
p('planet-rand', lat=20.3, lon=79, y=150, kurs=75, nick=-9, stunde=9.5, fov=58, wolken=.6)
p('sterne', lat=5.8443, lon=39.3303, kurs=75, nick=36, stunde=22, hoehe=2, fov=78, wolken=0)
p('sterne-bilder', lat=5.8443, lon=39.3303, kurs=75, nick=36, stunde=22, hoehe=2, fov=78, linie=1, wolken=0)
# ---- floating mountains, water, stones
p('himmel-nah', lat=24.5, lon=92, kurs=210, nick=0, y=70, stunde=16, fov=54)
p('fels-tisch', lat=19.2, lon=-4.4, kurs=250, nick=4, hoehe=2, stunde=9, fov=36)
# ---- new plants and stones
for id, kind, weit, hoch, ziel, k in (
        ('ballonbaum', 'ballonbaum', 13, 1.8, 3.4, {}), ('filmbaum', 'filmbaum', 17, 1.8, 3.2, {}), ('trommelbaum', 'trommelbaum', 17, 1.8, 3.2, {}), ('ringbaum', 'ringbaum', 26, 2.0, 7.5, {}), ('spulenbaum', 'spulenbaum', 12, 1.7, 2.6, {}), ('bogenlaeufer', 'bogenlaeufer', 17, 1.7, 2.8, {}), ('nadelwaage', 'nadelwaage', 9, 1.6, 1.8, {}), ('perlenstab', 'perlenstab', 13, 1.7, 3.2, {}), ('pilzgruppe', 'pilzgruppe', 2.0, 1.0, .25, {}),
        ('glutdorn', 'glutdorn', 6.5, 1.5, 1.4, {}), ('frostfeder', 'frostfeder', 6.5, 1.6, 1.5, {}), ('kristallkraut', 'kristallkraut', 1.8, .8, .2, {}),
        ('tang', 'tang', 7, 2.4, 3.0, dict(stunde=11, fov=50)), ('seegras', 'seegras', 2.6, .8, .35, dict(stunde=11)), ('hirnkoralle', 'hirnkoralle', 2.6, 1.0, .3, dict(stunde=11)),
        ('geweihkoralle', 'geweihkoralle', 2.6, .9, .4, dict(stunde=11)), ('faecherkoralle', 'faecherkoralle', 2.6, .8, .6, dict(stunde=11)), ('roehrenschwamm', 'roehrenschwamm', 2.4, .9, .5, dict(stunde=11)),
        ('anemone', 'anemone', 1.7, .8, .2, dict(stunde=11)), ('leuchtlilie', 'leuchtlilie', 7, 2.2, 2.2, dict(stunde=11, lampe=False))):
    ding('pflanze-' + id, kind, weit, hoch, ziel, **k)
for id, kind, weit, hoch, ziel, k in (
        ('basalt', 'basalt', 16, 2.2, 2.4, {}), ('spangrat', 'spangrat', 15, 1.8, 2.2, {}), ('rippe', 'rippe1', 34, 2, 7, {}), ('rippe-klein', 'rippe2', 24, 2, 5, {}), ('feldbogen', 'feldbogen', 62, 2.2, 17, {}), ('platte', 'fels_platte', 12, 2.2, .8, {}),
        ('sinterkegel', 'sinterkegel', 9, 2.4, 1.2, dict(nr=2)), ('spiegel', 'scheibe1', 34, 1.9, 7, {}), ('spiegel-klein', 'scheibe2', 8, 1.6, 1.4, {}), ('wismut', 'wismut1', 15, 3.6, 3, {}), ('wismut-klein', 'wismut2', 4.5, 1.3, 1.5, {}),
        ('obsidian', 'obsidian', 11, 1.9, 1.6, dict(nr=14))):
    ding('fels-' + id, kind, weit, hoch, ziel, **k)
p('fels-raucher', lat=-37.9954, lon=-78.6242, auge=[5.2, 1.8, 5.6], ziel=[0, 3.2, 0], stunde=11, fov=70, lampe=True)
# ---- player
f = lambda kind, clip, x, z, h, **k: dict(kind=kind, clip=clip, x=x, z=z, heading=h, **k)
F = dict(lat=19.0, lon=-3.6, leer=True)
p('figur-a', **F, stunde=10, extra=[f('figur_a', 'Stehen', -.75, 0, .75), f('figur_a', 'Stehen', .75, -.2, 3.6, phase=.3)], auge=[1.8, 1.5, 4.0], ziel=[0, .98, 0], fov=32, t=1)
p('figur-b', **F, stunde=10, extra=[f('figur_b', 'Stehen', -.75, 0, .75), f('figur_b', 'Stehen', .75, -.2, 3.6, phase=.3)], auge=[1.8, 1.5, 4.0], ziel=[0, .98, 0], fov=32, t=1)
p('figur-nah', **F, stunde=10, extra=[f('figur_a', 'Stehen', 0, 0, .5)], auge=[.95, 1.62, 1.6], ziel=[0, 1.42, 0], fov=34, t=1)
p('figur-gang', **F, stunde=10, extra=[f('figur_a', 'Gehen', -1.6, 0, 1.0, phase=.1), f('figur_a', 'Laufen', 0, -.2, 1.0, phase=.15), f('figur_b', 'Anzeige', 1.6, 0, .4, phase=.4)], auge=[1.6, 1.4, 4.6], ziel=[0, .95, 0], fov=32, t=.4)
H = dict(lat=19.0, lon=-3.6, kurs=70, nick=-3, stunde=10, leer=True, fov=60)
p('hand-ruhe', **H, haende='leer', griff=dict(t=3))
p('hand-hammer', lat=42.1, lon=-21, kurs=340, nick=-6, stunde=11, leer=True, fov=60, haende='hammer', griff=dict(t=2, takt=.46))
p('hand-bohrer', lat=5.8443, lon=39.3303, kurs=75, nick=-3, stunde=16.6, leer=True, fov=60, haende='bohrer', griff=dict(t=2, halten=True))
p('hand-kabel', **H, haende='kabel', griff=dict(t=2, takt=.2))
p('hand-schwimmen', lat=-16.912, lon=-32.338, kurs=231, nick=-10, stunde=11, hoehe=1.9, fov=60, haende='leer', griff=dict(t=2, nass=True, gang=2.2))
# ---- films
film('planet', 11, lat=19.0, lon=-3.6, y=6.5, kurs=66, nick=2, stunde=11, fov=58, bis=dict(y=2300, nick=-86, kurs=66))
film('sterne', 10, lat=5.8443, lon=39.3303, kurs=75, nick=26, stunde=18.0, hoehe=2, fov=72, phi=-.105, wolken=.2)
film('fluss', 8, lat=16.0, lon=-.6, kurs=40, nick=-8, stunde=10, hoehe=2.2, fov=52)
film('brandung', 8, lat=2.5, lon=-10, kurs=230, nick=-6, stunde=17, hoehe=2.2, fov=52)
film('wasserfall', 8, lat=24.5, lon=92, kurs=210, nick=0, y=70, stunde=16, fov=40)
film('lava', 8, lat=-30, lon=61.5, kurs=120, nick=2, stunde=17.6, hoehe=4, fov=54)
film('himmel', 10, lat=24.5, lon=92, y=60, kurs=195, nick=6, stunde=10, fov=56, bis=dict(y=150, nick=-8, kurs=232))
film('wald', 11, lat=36.3948, lon=36.4298, auge=[1.5, 1.9, 2.6], ziel=[-7.0, 4.4, -12.0], stunde=10, fov=62, bis=dict(auge=[-5.2, 2.0, -7.6], ziel=[-18.0, 4.6, -15.0]))
film('wald-oben', 9, lat=43.2943, lon=24.3986, kurs=330, nick=-20, stunde=10, y=46, fov=54, bis=dict(y=54, nick=-24, kurs=352))
film('wind', 9, lat=19.0, lon=-3.6, kurs=30, nick=-2, stunde=10, hoehe=1.5, fov=52)
film('tang', 9, lat=28.4267, lon=51.3221, auge=[0, 2.4, 0], ziel=[-2.6, 4.2, 9.6], stunde=11, fov=60, bis=dict(auge=[-.8, 2.8, 3.0], ziel=[-2.0, 5.0, 12]))
film('riff', 8, lat=-17.088, lon=-32.568, auge=[6, 1.8, -5], ziel=[0, .3, 0], stunde=11, fov=56, bis=dict(auge=[2.5, 1.4, -5.5], ziel=[-2, .4, 0]))
film('haende', 11, lat=19.0, lon=-3.6, kurs=95, nick=-6, stunde=10, fov=60, haende='leer', spiel=[[1.6, 9.0, 'KeyW'], [4.8, 8.2, 'ShiftLeft'], [6.4, 6.6, 'Space'], [9.4, 9.6, 'Maus']], maus=[[.3, 1.4, 18, -6], [2.6, 4.0, -22, 4]])
film('hammer', 6, lat=42.1, lon=-21, kurs=340, nick=-8, stunde=11, fov=60, haende='hammer', spiel=[[.8, 4.2, 'Maus']])
film('bohrer', 6, lat=5.8443, lon=39.3303, kurs=75, nick=-4, stunde=16.6, fov=60, haende='bohrer', spiel=[[1.0, 4.2, 'Maus']], maus=[[4.4, 5.6, 14, 0]])
film('kabel', 6, lat=19.0, lon=-3.6, kurs=70, nick=-4, stunde=10, fov=60, haende='kabel', spiel=[[1.0, 1.2, 'Maus'], [2.2, 4.6, 'KeyW']])
film('schwimmen', 8, lat=-16.912, lon=-32.338, kurs=231, nick=-8, stunde=11, hoehe=2.0, fov=60, haende='leer', spiel=[[.3, 8, 'KeyW']], maus=[[1.5, 4.0, 22, 0]])
film('figur', 11, lat=19.0, lon=-3.6, kurs=95, nick=-6, stunde=10, fov=50, dritte=1, spiel=[[1.6, 8.6, 'KeyW'], [4.6, 7.8, 'ShiftLeft'], [6.0, 6.2, 'Space']], maus=[[2.0, 4.2, -30, 0], [8.8, 10.4, 40, 3]])
film('moosruecken', 9, herde=['moosruecken', 1], t=11.3, mit=[1, -40, 9, 7.6, 1.2], stunde=9.5, fov=44)
film('kullerling', 10, herde=['kullerling', 28], mit=[1, -55, 42, 2.4, .1], stunde=9.5, fov=44)
film('reifling', 14, herde=['reifling', 0], mit=[0, -48, 14, 7.0, .1], stunde=9.5, fov=44)
film('kettling', 12, herde=['kettling', 0], mit=[0, -50, 6, 8.0, -.9], stunde=15, fov=44)
film('stapfer', 10, herde=['stapfer', 0], mit=[0, 80, 8, 4.4, .55], stunde=15, fov=44)
film('straehne', 10, herde=['straehne', 3], mit=[None, -60, -14, 18, 0], stunde=16.5, fov=50)
film('spanschwarm', 12, herde=['spanschwarm', 24], mit=[0, 40, -4, 11, .3], stunde=16.5, fov=46)
film('nadelschwarm', 8, herde=['nadelschwarm', 0], mit=[0, -70, 5, 5.5, 0], stunde=11, fov=46)
film('puls', 14, lat=2.5, lon=-10, kurs=200, nick=-3, hoehe=3.4, finster=-.03, puls=[.52, 1], fov=54)
film('uferstelzer', 8, herde=['uferstelzer', 4], mit=[0, 100, 6, 8, 1.4], stunde=16, fov=46)
film('duenenpflug', 8, herde=['duenenpflug', 3], mit=[0, -42, 16, 5.6, .3], stunde=9.5, fov=44)
film('firnruecken', 8, herde=['firnruecken', 2], mit=[0, -45, 7, 6.6, .9], stunde=11, fov=44)
film('schlackenkrebs', 8, herde=['schlackenkrebs', 4], t=2, mit=[0, -40, 17, 3.4, .25], stunde=9.5, fov=44)
film('wolkenqualle', 8, herde=['wolkenqualle', 0], mit=[0, -30, -10, 14, -1.4], stunde=10, fov=46)
film('leuchtqualle', 8, herde=['leuchtqualle', TIEFE], mit=[0, -30, 4, 2.5, -.25], stunde=11, fov=46, lampe=False)
film('riffwanderer', 8, herde=['riffwanderer', 6], t=11.7, mit=[0, 65, 22, 4.4, .35], stunde=11, fov=46)
film('tiefensaenger', 9, herde=['tiefensaenger', 0], mit=[0, -48, 4, 14, -1.2], stunde=11, fov=46)
json.dump(B, open(here / 'bilder.json', 'w'), indent=0)
json.dump(C, open(here / 'clips.json', 'w'), indent=0)
