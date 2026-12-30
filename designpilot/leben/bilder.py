"""Writes the lists of acceptance pictures (bilder.json) and films (clips.json)."""
import json
from math import cos, pi, radians, sin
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
RAW, CELLS, R = (here / 'planet/gegenstaende.bin').read_bytes(), W['cells'], W['R']
HOEHE = [np.fromfile(here / f'planet/hoehe_{i}.bin', '<u2').reshape(W['N'], W['N']) for i in range(6)]


MAG = np.array((cos(radians(50)) * sin(radians(-28)), sin(radians(50)), cos(radians(50)) * cos(radians(-28))))      # magnetic north, as in kugel.js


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


GROSS = np.concatenate([alle(k)[0] for k in W['items'] if k in 'ringbaum harfe filmbaum trommelbaum segel spulenbaum nadelwaage perlenstab bogenlaeufer stelzwurz jakob tonteller fels_block1 fels_block2 obsidian scheibe1 wismut1 wismut2 riffblock karst1 karst2 fels_platte pilzfels basalt raucher sinterkegel fels_nadel fels_wand tang'.split()])


def boden(d):
    a = np.abs(d)
    f = (0 if d[0] > 0 else 1) if a[0] >= a[1] and a[0] >= a[2] else (2 if d[1] > 0 else 3) if a[1] >= a[2] else (4 if d[2] > 0 else 5)
    A, B_, C_ = np.array(W['faces'][f], float)
    x, y = (int(round((np.arctan(d @ q / (d @ C_)) / (pi / 2) + .5) * (W['N'] - 1))) for q in (A, B_))
    return HOEHE[f][y, x] * W['hstep'] + W['hmin']


# where the last pictures were taken: a thing that still stands there is taken again, so that a new planet does not change every view
_alt = [b for f in ('bilder.json', 'clips.json') if (here / f).exists() for b in json.loads((here / f).read_text('utf8')) if 'lat' in b]
ALT = np.array([(cos(radians(b['lat'])) * sin(radians(b['lon'])), sin(radians(b['lat'])), cos(radians(b['lat'])) * cos(radians(b['lon']))) for b in _alt] or [(9, 9, 9)])


def frei(kind, weit, nr=0, nass=None, hoch=1.7, seite=[*range(45, 136, 10), *range(225, 316, 10)]):
    """lat, lon and offset (east, south) of the camera for a big one that nothing hides; the nr-th best."""
    d, h, s = alle(kind)
    best = []
    for i in np.argsort(-s)[:500]:
        c = d[i]
        if abs(c[1]) > .97 or nass is not None and (h[i] < 0) != nass or kind == 'scheibe1' and abs(c @ MAG) < .35:   # no mountain in front of the panes
            continue
        e = np.cross((0, 1, 0), c)
        e /= np.linalg.norm(e)
        so = np.cross(e, c)
        near = GROSS[GROSS @ c > cos((weit * 2.2 + 4) / R)]
        bekannt = .8 * (np.linalg.norm(ALT - c, axis=1).min() * R < 7)
        q = np.stack([near @ e, near @ so], 1) * R
        q = q[np.hypot(*q.T) > .4]
        for az in seite:
            v = np.array((sin(radians(az)), -cos(radians(az))))      # compass: 0 north, 90 east
            t = q @ v
            gap = np.where((t > -1) & (t < weit + 2), np.abs(q @ (v[1], -v[0])), 9).min(initial=9)
            best.append((bekannt + min(gap, 2.5) + .8 * s[i] - .004 * abs(az - 120), tuple(np.round(v * weit, 2)), c, i))
    best.sort(key=lambda b: -b[0])
    seen = []
    for g, v, c, i in best:
        e = np.cross((0, 1, 0), c)
        e /= np.linalg.norm(e)
        so, u = np.cross(e, c), h[i]
        auge = boden((q := c + (e * v[0] + so * v[1]) / R) / np.linalg.norm(q)) + hoch
        if kind == 'sinterkegel' and max(abs(boden((q := c + (e * sin(w) + so * cos(w)) * r / R) / np.linalg.norm(q)) - u) for w in np.arange(12) * pi / 6 for r in (3, 6)) > .7:
            continue                                             # it stands on open ground, not at a ledge
        if kind.startswith(('fels_block', 'raucher', 'obsidian')):   # dinge.js leaves out a stone on a slope of more than .58
            t = max(.8, dict(raucher=1.2, obsidian=.9).get(kind, 1.3) * s[i])
            if (u - min(boden((q := c + (e * sin(w) + so * cos(w)) * t / R) / np.linalg.norm(q)) for w in np.arange(12) * pi / 6)) / t > .42:
                continue
        if (auge - hoch < 0) != (u < 0):                          # one stands in the water, the other does not
            continue
        if abs(auge - u) > weit * .35 + 2 or any(boden((q := c + (e * v[0] + so * v[1]) * k / R) / np.linalg.norm(q)) > u + (auge - u) * k + .4 - .3 * k for k in (.2, .4, .6, .8, 1.15)):
            continue                                             # the ground is in the way
        if all(c @ q < cos(60 / R) for q in seen):
            seen.append(c)
            if len(seen) == nr + 1:
                return dict(lat=round(float(np.degrees(np.arcsin(c[1]))), 4), lon=round(float(np.degrees(np.arctan2(c[0], c[2]))), 4)), v


def davor(kind, weit, nr=0, hoch=1.7, nah=1):
    """A place on foot in front of a big one, looking at it from `weit` metres; nah = share of that way."""
    ort, (x, z) = frei(kind, weit, nr, False, hoch)
    x, z = x * nah, z * nah
    return dict(lat=round(ort['lat'] - float(np.degrees(z / R)), 5), lon=round(ort['lon'] + float(np.degrees(x / R / cos(radians(ort['lat'])))), 5), kurs=round(float(np.degrees(np.arctan2(-x, z))) % 360, 1))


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
    himmel=dict(lat=23.5, lon=86, kurs=190, nick=14, stunde=10, hoehe=2),
    moor=dict(lat=-3.70, lon=122.15, kurs=283, nick=4, stunde=9, hoehe=2),
    glut=dict(lat=-39.641, lon=54.2906, kurs=66.8, nick=7.6, stunde=15, hoehe=2),
    kristall=dict(lat=-23.4, lon=138.6, kurs=200, nick=3, stunde=15, hoehe=2.2),
    steinwald=dict(lat=14.5075, lon=-142.6248, kurs=120, nick=6, stunde=9, hoehe=2.4),
    eis=dict(lat=74, lon=40, kurs=120, nick=2, stunde=15.5, hoehe=2.4),
    riff=dict(lat=-11.58, lon=-32.632, kurs=220, nick=-12, stunde=11, hoehe=8.6, fov=66))
def abend(lat):                                               # the sun touches the horizon, as in himmel.js; the pictures are taken up to three quarters of an hour earlier, in the last grazing light
    c = (.02 - .1735 * sin(radians(lat))) / (.9848 * cos(radians(lat)))
    return round(12 + float(np.degrees(np.arccos(np.clip(c, -1, 1)))) / 15, 2)


for n, k in LAND.items():
    k = dict(dict(fov=54), **k)
    p(f'land-{n}-tag', **k)
    p(f'land-{n}-abend', **dict(k, stunde=17.6 if n == 'riff' else 17.95 if n == 'eis' else abend(k['lat']) - (1.5 if n == 'wald' else .4 if n in ('kueste', 'wueste', 'kristall', 'grasland', 'himmel', 'glut') else .75)))
    p(f'land-{n}-nacht', **{**k, 'stunde': 22.5, **(dict(lampe=True) if n == 'riff' else dict(lat=-76, lon=-120, kurs=300, nick=12, fov=60, wolken=.25) if n == 'eis' else {})})   # the north pole has its bright summer, the south its night
p('land-tief-tag', herde=['tiefenreif', 0], mit=[0, -60, -8, 15, -.5], stunde=11, fov=62)
p('land-tief-lichter', herde=['tiefenreif', 5], mit=[None, 60, 8, 14, 0], stunde=11, fov=62)
p('land-tief-grund', herde=['tiefenreif', 4], mit=[None, -120, 10, 16, 0], stunde=11, fov=62)
# ---- animals alone: place (herd), clip, heading, camera [angle from the front, elevation, distance, height of the aim]
def t(id, kind, herd, clip, heading, von, stunde=9.5, x=0, z=0, **k):
    e = {q: k.pop(q) for q in ('scale', 'phase', 'lift', 'y', 'neig') if q in k}
    p('tier-' + id, herde=[k.pop('ort', kind), herd], extra=[dict(kind=kind, clip=clip, x=x, z=z, heading=heading, **e)], leer=True, folge=-1, von=von, stunde=stunde, t=0, **dict(dict(fov=34), **k))


# ---- animals held together by the field: the camera goes along with one of the herd
def offen(kind, nr=0, weit=30):
    """The nr-th herd with the clearest view: the fewest big things around it."""
    H = [h for h in W['herden'] if h['kind'] == kind]
    rund = lambda d: min(boden(v / np.linalg.norm(v)) for v in d + .012 * np.array([(0, 0, 0), (1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]))   # not at the shore
    n = [1e9 if 'weg' in h or 'g' in h or kind != 'tiefenreif' and rund(np.array(h['d'])) < 1 or h['n'] < 2 and kind not in ('sandschreiber', 'tiefenreif') else int((GROSS @ np.array(h['d']) > cos(weit / R)).sum()) for h in H]
    return [kind, int(np.argsort(n, kind='stable')[nr])]


def w(id, herd, mit, stunde=9.5, **k): p('tier-' + id, herde=herd, mit=mit, stunde=stunde, **dict(dict(fov=40), **k))
w('reifling', offen('reifling'), [0, 52, 10, 5.6, .1], t=3)
w('reifling-kern', offen('reifling'), [0, -30, 12, 3.0, .0])
w('kettling', offen('kettling'), [0, 113, 6, 7.0, .9], 15)
w('kettling-kopf', offen('kettling'), [0, -24, 4, 2.4, .0], 9)
w('stapfer', ['stapfer', 0], [0, 270, 8, 5.4, 1.0], 15)
w('straehne', ['straehne', 3], [0, -60, -14, 7, 0], 16.5)
w('spanschwarm', ['spanschwarm', 24], [0, 40, -4, 9, .3], 16.5, t=9)
w('nadelschwarm', ['nadelschwarm', 0], [0, -70, 5, 5.5, 0], 11)
w('nordling', offen('nordling'), [1, 60, 5, 15, .1], 12)
w('nordling-kopf', offen('nordling'), [1, 75, -4, 6.5, .1], 12)
w('kreisel', offen('kreisel'), [0, 130, 8, 3.0, 0], 11)
w('sandschreiber', ['sandschreiber', 1], [0, -130, 26, 8.0, .2])
w('angler', offen('angler'), [0, 100, -22, 8.5, -1.6], 10)
w('blaetterer', offen('blaetterer'), [0, -60, 6, 5.4, -.3], 11)
w('bogenreiter', offen('bogenreiter'), [0, -40, 14, 3.4, .1], 15)
w('bogenreiter-flug', offen('bogenreiter'), [None, 70, 6, 24, 5], 15, fov=54)
w('ringauge', offen('ringauge'), [0, -30, -12, 9, 0], 10)
w('ringauge-abend', offen('ringauge'), [0, 40, -16, 7, 0], 18.2)
w('tiefenreif', ['tiefenreif', 2], [0, -48, 4, 12, -.3], 11, fov=56)
# ---- the ridge at the way of the belt, and a small mountain that lands there
p('steg', lat=13.0663, lon=-143.0465, kurs=187.4, nick=8, hoehe=2, t=170, stunde=9.5, fov=62)
p('steg-oben', lat=7.9609, lon=-143.9477, kurs=36, nick=-4, t=188, stunde=9.5, fov=62)
# ---- the daily eclipse and the wave of the field that follows it

p('glut-bogen', lat=-23.2362, lon=80.9908, kurs=63.5, nick=7, hoehe=1.9, stunde=15, fov=54)
p('glut-abend', lat=-46.6437, lon=66.8941, kurs=53.6, nick=4.7, hoehe=1.9, stunde=18.2, fov=54)
p('bluete-bogen', lat=-4.6634, lon=120.0196, kurs=249, stunde=16.5, nick=4, fov=62, bluete=[8, 0])
p('bluete-fontaene', **dict(LAND['wueste'], hoehe=1.75, fov=64), bluete=[8, 1])
p('bluete-riss', **dict(LAND['steinwald'], stunde=22.5, nick=4, hoehe=1.75, fov=62), bluete=[13.35, 1])
p('schritt-wald', **dict(LAND['wald'], hoehe=1.75, kurs=60, stunde=22.5, nick=-12, fov=58), dritte=1)
p('schritt-eis', **dict(LAND['eis'], nick=-26, fov=62, hoehe=1.75), dritte=1)
p('faeden-kueste', **dict(LAND['kueste'], stunde=22.5, nick=16, fov=74))
p('faeden-wueste', **dict(LAND['wueste'], stunde=22.5, nick=20, fov=74))
p('schlund-tag', lat=52.75, lon=-28, kurs=180, nick=-16, stunde=10, hoehe=5, fov=66)
p('schlund-tief', lat=50.75, lon=-28.6, kurs=150, nick=8, stunde=22, hoehe=2.2, fov=70)
p('schlund-weg', lat=51.75, lon=-28.4, kurs=172, nick=-10, stunde=13, hoehe=2.2, fov=70)
p('schlund-fern', lat=60.5, lon=-33, kurs=160, nick=8, stunde=21.5, hoehe=3, fov=60)
p('schlund-schlag', lat=53.4, lon=-28, kurs=180, nick=9, finster=0, hoehe=4, puls=[.12, 1], fov=64)
WIESE = dict(LAND['grasland'], fov=64)
p('regen-wiese', **dict(WIESE, lat=24.6, lon=-7.5, kurs=300, nick=6, stunde=14, regen=[0, 0]))
p('regen-eis', **dict(LAND['eis'], fov=64, nick=8, stunde=15.5, regen=[0, 0]))
p('regen-fern', **dict(WIESE, nick=10, hoehe=10, stunde=16.5, fov=70, regen=[.32, -.05]))
p('regen-herde', herde=offen('nordling'), mit=[1, 60, 5, 17, 1.2], stunde=10, fov=50, t=45, regen=[0, 0])
p('regen-nacht', **dict(WIESE, nick=9, stunde=21.5, fov=60, regen=[0, 0]))
p('finsternis', lat=25.1386, lon=-5.8943, kurs=285, nick=22, fov=70, finster=0)
p('meer-furchen', lat=-1, lon=-11.5, kurs=235, stunde=16.8, nick=-10, hoehe=24, fov=62)
p('riff-gasse', lat=-8.813, lon=-34.806, kurs=40, stunde=16.5, nick=8, hoehe=3, fov=66)
p('riff-gasse-nacht', lat=-6.459, lon=-43.062, kurs=180, stunde=22.5, nick=3, hoehe=3, fov=66)
p('meer-naht', lat=-5, lon=-57, kurs=70, stunde=11, nick=-2, hoehe=5, fov=66)
p('meer-streifen', lat=-13.24, lon=-169.35, kurs=21, stunde=16.5, nick=-12, hoehe=12, fov=66)
p('meer-streifen-nacht', lat=-32.07, lon=-11.49, kurs=166, stunde=22, nick=-12, hoehe=9, fov=66)
p('nacht-herde', herde=offen('nordling'), mit=[1, 60, 5, 16, .1], stunde=23, fov=44)
p('meer-glanz', lat=63.846, lon=175.199, kurs=163, nick=2, hoehe=2.2, fov=66, stunde=11)
p('meer-fenster', lat=-48.59, lon=61.183, kurs=63, nick=22, hoehe=2.2, fov=66, stunde=12)
p('meer-nah', lat=-1, lon=-11.5, kurs=20, stunde=10, nick=-8, hoehe=13.8, fov=62)
p('pol-krone', lat=57, lon=-40, kurs=135, stunde=17.6, nick=6, hoehe=30, fov=62)
p('pol-weg', lat=50.2, lon=-11.5, kurs=268, stunde=16.8, nick=10, hoehe=2, fov=62)
p('sand-bogen', lat=7.0, lon=46.6, kurs=50, stunde=9.5, nick=10, hoehe=1.8, fov=68)
p('sand-unten', lat=8.6, lon=46.2, kurs=35, stunde=10, nick=20, hoehe=1.8, fov=68)
p('sand-weit', lat=5.5, lon=45.8, kurs=62, stunde=10, nick=-6, hoehe=26, fov=68)
p('sand-sturz', lat=7.0, lon=46.6, kurs=50, finster=-.03, nick=10, hoehe=1.8, fov=68, puls=[1.62, 1])
p('puls-wiese', **dict(LAND['grasland'], finster=-.03, puls=[.66, 1]))
p('puls-wald', **dict(LAND['wald'], finster=-.03, puls=[.80, 1]))
p('puls-front', **dict(LAND['grasland'], finster=-.03, puls=[.44, 1]))
p('puls-danach-wiese', **dict(LAND['grasland'], stunde=11, puls=[5, 0]))      # the land stays turned over for five minutes
p('puls-danach-wald', **dict(LAND['wald'], stunde=11, puls=[5, 0]))
p('puls-kueste', lat=2.5, lon=-10, kurs=200, nick=-3, hoehe=3.4, finster=-.03, puls=[.93, 1], fov=54)

# ---- the planet
p('planet-tag', lat=14, lon=8, y=2300, kurs=0, nick=-88, stunde=8.2, fov=60)
p('planet-abend', lat=-5, lon=100, y=2300, kurs=20, nick=-86, stunde=18.4, fov=60)
p('planet-rand', lat=20.3, lon=79, y=150, kurs=75, nick=-9, stunde=9.5, fov=58, wolken=.6)
p('sterne', lat=5.8443, lon=39.3303, kurs=318, nick=40, stunde=22, hoehe=2, fov=78, wolken=0)
p('sterne-bilder', lat=5.8443, lon=39.3303, kurs=318, nick=40, stunde=22, hoehe=2, fov=78, linie=1, wolken=0)
# ---- floating mountains, water, stones
p('himmel-nah', lat=24.5, lon=92, kurs=210, nick=0, y=70, stunde=16, fov=54)
p('fels-tisch', lat=19.2, lon=-4.4, kurs=250, nick=4, hoehe=2, stunde=9, fov=36)
# ---- new plants and stones
for id, kind, weit, hoch, ziel, k in (
        ('segel', 'segel', 17, 1.8, 6.5, {}), ('uhrfeder', 'uhrfeder', 5.5, 1.4, 1.3, dict(nr=4)), ('filmbaum', 'filmbaum', 17, 1.8, 3.2, {}), ('trommelbaum', 'trommelbaum', 17, 1.8, 3.2, {}), ('ringbaum', 'ringbaum', 26, 2.0, 7.5, {}), ('spulenbaum', 'spulenbaum', 12, 1.7, 2.6, {}), ('bogenlaeufer', 'bogenlaeufer', 17, 1.7, 2.8, dict(nass=False, nr=5)), ('nadelwaage', 'nadelwaage', 9, 1.6, 1.8, {}), ('perlenstab', 'perlenstab', 13, 1.7, 3.2, {}),
        ('harfe', 'harfe', 13, 2.2, 4.0, dict(nr=4)), ('jakob', 'jakob', 7.5, 1.6, 1.9, dict(stunde=18.7, nr=2)), ('tonteller', 'tonteller', 3.4, 2.0, 1.0, {}),
        ('kugelkette', 'kugelkette', 15, 2.4, 4.5, dict(stunde=11, fov=56)), ('silberfarn', 'silberfarn1', 14, 2.4, 4.0, dict(stunde=11, fov=54, nr=3)), ('seegras', 'seegras', 3.4, 1.0, .8, dict(stunde=11, nr=1)), ('stachelball', 'stachelball', 6, 1.6, .9, dict(stunde=11)),
        ('silberfarn-klein', 'silberfarn2', 3.6, 1.0, 1.0, dict(stunde=11)),
        ('anemone', 'anemone', 1.7, .8, .2, dict(stunde=11)), ('leuchtlilie', 'leuchtlilie', 7, 2.2, 2.2, dict(stunde=11, lampe=False))):
    ding('pflanze-' + id, kind, weit, hoch, ziel, **k)
for id, kind, weit, hoch, ziel, k in (
        ('basalt', 'basalt', 16, 2.2, 2.4, {}), ('spangrat', 'spangrat', 12, 1.8, 1.8, dict(nr=2)), ('rippe', 'rippe1', 34, 2, 7, dict(stunde=10.5)), ('rippe-klein', 'rippe2', 24, 2, 5, {}), ('feldbogen', 'feldbogen', 62, 2.2, 17, {}), ('platte', 'fels_platte', 12, 2.2, .8, {}),
        ('reifkrone', 'reifkrone', 21, 1.9, 5.2, dict(stunde=11, nr=3)), ('sinterkegel', 'sinterkegel', 9, 2.4, 1.2, dict(nr=2)), ('spiegel', 'scheibe1', 34, 1.9, 7, {}), ('spiegel-klein', 'scheibe2', 8, 1.6, 1.4, {}), ('wismut', 'wismut1', 26, 3.0, 5, {}), ('wismut-klein', 'wismut2', 8, 1.6, 2.2, {})):
    ding('fels-' + id, kind, weit, hoch, ziel, **k)
ding('fels-obsidian', 'obsidian', 6.5, 1.7, 1.0, stunde=8.8, nr=2)
ding('fels-raucher', 'raucher', 9, 2.4, 3.4, stunde=11, fov=62, lampe=True)
# ---- player
f = lambda kind, clip, x, z, h, **k: dict(kind=kind, clip=clip, x=x, z=z, heading=h, **k)
F = dict(lat=19.0, lon=-3.6, leer=True)
p('figur-a', **F, stunde=10, extra=[f('figur_a', 'Stehen', -.75, 0, .75), f('figur_a', 'Stehen', .75, -.2, 3.6, phase=.3)], auge=[1.8, 1.5, 4.0], ziel=[0, .98, 0], fov=32, t=1)
p('figur-nah', **F, stunde=10, extra=[f('figur_a', 'Stehen', 0, 0, .5)], auge=[.95, 1.62, 1.6], ziel=[0, 1.42, 0], fov=34, t=1)
p('figur-gang', **F, stunde=10, extra=[f('figur_a', 'Gehen', -1.6, 0, 1.0, phase=.1), f('figur_a', 'Laufen', 0, -.2, 1.0, phase=.15), f('figur_a', 'Anzeige', 1.6, 0, .4, phase=.4)], auge=[1.6, 1.4, 4.6], ziel=[0, .95, 0], fov=32, t=.4)
H = dict(lat=19.0, lon=-3.6, kurs=70, nick=-3, stunde=10, leer=True, fov=60)
p('hand-ruhe', **H, haende='leer', griff=dict(t=3))
FELS = davor('fels_block1', 2.05, 3, nah=.92), davor('fels_block1', 2.05, 6, nah=.95)
p('hand-hammer', **FELS[1], nick=-22, stunde=10.5, fov=60, haende='hammer', griff=dict(t=2, takt=.56))
p('volk-eis', lat=-80.68, lon=-93.39, kurs=0, nick=-20, stunde=11, fov=52, leer=True)
p('volk-hammer', lat=-1.55, lon=47.3421, kurs=0, nick=-30, stunde=15.5, fov=72, leer=True, haende='hammer', griff=dict(t=2, takt=0))
p('sand-hammer', lat=-1.3809, lon=46.9885, kurs=130, nick=-32, stunde=15.5, leer=True, fov=66, haende='hammer', griff=dict(t=2, takt=0))
p('hand-bohrer', **FELS[0], nick=-12, stunde=10.5, fov=60, haende='bohrer', griff=dict(t=2, halten=True))
p('hand-kabel', **H, haende='kabel', griff=dict(t=2, takt=.2))
p('hand-schwimmen', lat=-8.813, lon=-34.806, kurs=40, nick=2, stunde=11, hoehe=2.6, fov=60, haende='leer', griff=dict(t=2, nass=True, gang=2.2))
# ---- films
film('planet', 11, lat=19.0, lon=-3.6, y=6.5, kurs=66, nick=2, stunde=11, fov=58, bis=dict(y=2300, nick=-86, kurs=66))
film('sterne', 10, lat=5.8443, lon=39.3303, kurs=310, nick=32, stunde=18.6, hoehe=2, fov=72, phi=-.105, wolken=.2)
film('fluss', 8, lat=38.6567, lon=-15.0692, kurs=339.9, nick=-9, stunde=10, hoehe=1.9, fov=60)
film('brandung', 8, lat=1.8134, lon=-8.1701, kurs=118, nick=-13, stunde=10, hoehe=1.9, fov=62, t=300)
film('wasserfall', 8, lat=24.5, lon=92, kurs=207, nick=5, y=70, stunde=10, fov=27)
film('lava', 8, lat=-30, lon=61.5, kurs=120, nick=2, stunde=17.6, hoehe=4, fov=54)
film('himmel', 10, lat=24.5, lon=92, y=60, kurs=195, nick=6, stunde=10, fov=56, bis=dict(y=150, nick=-8, kurs=232))
film('wald', 11, lat=36.3948, lon=36.4298, auge=[1.5, 1.9, 2.6], ziel=[-7.0, 4.4, -12.0], stunde=10, fov=62, bis=dict(auge=[-5.2, 2.0, -7.6], ziel=[-18.0, 4.6, -15.0]))
film('wald-oben', 9, lat=43.2943, lon=24.3986, kurs=330, nick=-20, stunde=10, y=46, fov=54, bis=dict(y=54, nick=-24, kurs=352))
film('wind', 9, lat=25.1386, lon=-5.8943, kurs=340, nick=-9, stunde=10, hoehe=4.2, fov=56)
film('kugelkette', 9, **{k: v for k, v in next(b for b in B if b['id'] == 'pflanze-kugelkette').items() if k != 'id'})
film('volk', 12, lat=-80.5293, lon=-93.3949, auge=[.6, 1.7, 7.5], ziel=[0, .3, 0], stunde=11, fov=52, bis=dict(auge=[-.2, 1.7, .9], ziel=[-.8, .3, -6]))
film('riff', 14, lat=-8.813, lon=-34.806, auge=[-1.9, 3, 2.3], ziel=[9.0, 4.5, -10.7], stunde=16.5, fov=62, bis=dict(auge=[16.7, 5.0, -19.9], ziel=[28.9, 4.0, -34.5]))
film('haende', 11, lat=28.8191, lon=1.9974, kurs=315, nick=-6, stunde=10, fov=60, haende='leer', spiel=[[1.6, 9.0, 'KeyW'], [4.8, 8.2, 'ShiftLeft'], [6.4, 6.6, 'Space'], [9.4, 9.6, 'Maus']], maus=[[.3, 1.4, 14, -4], [2.6, 4.0, -14, 3]])
ANLAUF = davor('fels_block1', 4.6), davor('fels_block1', 4.6, 1)
film('hammer', 6, **ANLAUF[1], nick=-14, stunde=10.5, fov=60, haende='hammer', spiel=[[.1, 1.7, 'KeyW'], [2.1, 5.6, 'Maus']], maus=[[1.2, 2.0, 17, -9]])
film('bohrer', 6, **ANLAUF[0], nick=-12, stunde=10.5, fov=60, haende='bohrer', spiel=[[.1, 2.0, 'KeyW'], [2.0, 5.4, 'Maus']])
film('kabel', 8, lat=19.0, lon=-3.6, kurs=250, nick=-20, stunde=10, fov=60, haende='kabel', spiel=[[.6, .8, 'Maus'], [1.8, 5.6, 'KeyS']], maus=[[5.6, 7.8, -12, 5]])
film('schwimmen', 8, lat=-16.912, lon=-32.338, kurs=231, nick=-8, stunde=11, hoehe=2.0, fov=60, haende='leer', spiel=[[.3, 8, 'KeyW']], maus=[[1.5, 4.0, 22, 0]])
film('figur', 11, lat=19.14, lon=-3.6, kurs=95, nick=-6, stunde=10, fov=50, dritte=1, spiel=[[1.6, 8.6, 'KeyW'], [4.6, 7.8, 'ShiftLeft'], [6.0, 6.2, 'Space']], maus=[[2.0, 4.2, -30, 0], [8.8, 10.4, 40, 3]])
film('reifling', 14, herde=offen('reifling'), mit=[0, 52, 10, 6.5, .1], stunde=9.5, fov=48, t=19.2)   # they get up and roll away
film('kettling', 12, herde=offen('kettling'), mit=[0, -60, 7, 8.0, .7], stunde=9, fov=44)
film('stapfer', 14, herde=['stapfer', 0], mit=[0, 270, 8, 5.8, .95], stunde=15, fov=44, t=10.2)
film('straehne', 10, herde=['straehne', 3], mit=[None, -60, -46, 17, 0], stunde=16.5, fov=56)
film('spanschwarm', 12, herde=['spanschwarm', 24], mit=[0, 40, -4, 11, .3], stunde=16.5, fov=46)
film('nadelschwarm', 8, herde=['nadelschwarm', 24], mit=[None, 60, -30, 6.5, 0], stunde=11, fov=52)
film('nordling', 12, herde=offen('nordling', 1), mit=[1, 80, 10, 12.5, .1], stunde=9.5, fov=44)
film('kreisel', 12, herde=offen('kreisel'), mit=[0, 130, 16, 4.6, .1], stunde=11, fov=44)
film('sandschreiber', 10, herde=['sandschreiber', 1], mit=[None, -130, 24, 9, .2], stunde=9.5, fov=44)
film('angler', 14, herde=offen('angler'), mit=[0, 100, -6, 12, -2.4], stunde=10, fov=46)
film('blaetterer', 12, herde=offen('blaetterer'), mit=[0, -60, 8, 7.0, -.3], stunde=11, fov=44, t=9)
film('bogenreiter', 10, herde=offen('bogenreiter'), mit=[None, -20, 16, 15, 2.0], folgt=0, auftritt=1, stunde=15, fov=46)
film('ringauge', 12, herde=offen('ringauge'), mit=[0, -24, -10, 6.5, 0], stunde=10, fov=50)
film('tiefenreif', 12, herde=['tiefenreif', 2], mit=[None, -48, 4, 15, -.3], stunde=11, fov=56)
VORN = dict(LAND['grasland'], kurs=0, nick=3, fov=54, hoehe=1.9)
# what happens when somebody comes: walked with the keys, seen with the player's own eyes
def besuch(id, dauer, herde, treffen, geh, stunde=11, was='leer', **k):
    film('besuch-' + id, dauer, herde=herde, treffen=treffen, spiel=[[*geh, 'KeyW']], stunde=stunde, haende=was, **dict(dict(fov=60), **k))
besuch('kreisel', 14, offen('kreisel'), [None, 0, 13, .5], [.4, 3.4])
besuch('sandschreiber', 16, ['sandschreiber', 1], [None, 160, 14, .2], [.4, 4.0], 9.5)
besuch('blaetterer', 10, offen('blaetterer'), [0, 30, 11, .7], [.6, 4.4])
besuch('kettling', 10, offen('kettling', 2), [0, 20, 11, 1.0], [.6, 4.0], 9)
besuch('spanschwarm', 12, ['spanschwarm', 24], [None, 0, 15, 0], [.6, 2.6], 16.5, 'hammer')
def welle(id, dauer, herde, mit, vorher, **k):                 # the front of the daily pulse runs over a herd some seconds after the start
    d = [h for h in W['herden'] if h['kind'] == herde[0]][herde[1]]['d']
    film('puls-' + id, dauer, herde=herde, mit=mit, finster=-.03, puls=[round(float(np.arccos(np.dot(d, MAG))) - .052 * vorher, 4), 1], **dict(dict(fov=50), **k))
welle('reifling', 12, offen('reifling', 1), [None, -60, 12, 9.0, .4], 4)
film('harfe', 8, **dict(VORN, stunde=17.5, pflanzen=[dict(name='harfe', x=0, z=-9, s=.9, rot=0), dict(name='harfe', x=-9, z=-19, s=1.2, rot=.6)]))
film('jakob', 8, **{k: v for k, v in next(b for b in B if b['id'] == 'pflanze-jakob').items() if k != 'id'})
film('tonteller', 14, **dict(VORN, nick=-22, pflanzen=[dict(name='tonteller', x=0, z=-3, s=1, rot=0)]))
film('schlund', 14, lat=50.75, lon=-28.6, kurs=150, nick=8, stunde=22, hoehe=2.2, fov=70)
film('schritte', 11, lat=19.0, lon=-3.6, kurs=95, stunde=22.5, nick=-12, fov=58, dritte=1, spiel=[[1.2, 9.4, 'KeyW'], [5.6, 8.4, 'ShiftLeft']], maus=[[1.2, 3.0, -30, 0], [4.4, 6.0, -22, 0]])
film('bluete', 15, **dict(LAND['grasland'], hoehe=1.75, fov=66, nick=9), bluete=[.6, 2], spiel=[[1.5, 4.5, 'KeyW']])
film('bluete-nacht', 15, **dict(LAND['glut'], stunde=22.5, nick=4, fov=62, hoehe=1.75), bluete=[.6, 0])
film('schritte-wald', 11, **dict(LAND['wald'], hoehe=1.75, stunde=22.5, nick=-12, fov=58, kurs=60), dritte=1, spiel=[[1.2, 9.4, 'KeyW'], [5.6, 7.4, 'ShiftLeft']], maus=[[2, 4.4, -26, 0]])
film('naht', 12, lat=-5, lon=-57, kurs=70, stunde=11, nick=-6, hoehe=2.9, fov=66, spiel=[[.6, 2.4, 'KeyW'], [2.6, 10, 'Space']], maus=[[2.4, 8, 40, -16], [8, 11.6, 26, 6]])
film('regen', 14, **dict(WIESE, nick=9, stunde=20.2, fov=60, regen=[.10, 0]))
film('faeden', 14, **dict(LAND['kueste'], stunde=22.5, nick=2, fov=74), spiel=[[.8, 2.4, 'KeyW']], maus=[[3, 7, 30, 12], [8, 13, 46, -3]])
film('sand', 14, lat=7.0, lon=46.6, kurs=50, stunde=9.5, nick=10, hoehe=1.8, fov=68)
film('sandsturz', 16, lat=7.0, lon=46.6, kurs=50, finster=-.03, nick=10, hoehe=1.8, fov=68, puls=[1.36, 1])
film('pulswiese', 14, **dict(LAND['grasland'], finster=-.03, puls=[.36, 1]))
film('wende', 14, lat=37.0, lon=22.5, kurs=306, nick=-10, hoehe=46, finster=-.03, puls=[.26, 1], fov=64)
film('puls', 14, lat=2.5, lon=-10, kurs=200, nick=-3, hoehe=3.4, finster=-.03, puls=[.70, 1], fov=54)
json.dump(B, open(here / 'bilder.json', 'w'), indent=0)
json.dump(C, open(here / 'clips.json', 'w'), indent=0)
