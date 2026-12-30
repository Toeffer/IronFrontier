"""The round planet: heights, ground, rivers, plants, rocks and herds as pure functions of the direction from its centre.

A cube is blown up to a sphere: six faces, 1 m per height sample, so one face holds 512 x 512 building cells of the game (4 m each).
planet.py -- seite 0..5 | zusammen      Axes: y = north pole, longitude 0 = +z, metres."""
import json
import sys
from math import cos, pi, radians, sin, tau
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from koerper import F, HERE, cells, hexrgb, mix, noise, ramp, say, vec

R, N, M, CELLS = 1304.0, 2049, 1025, 32
HMIN, HSTEP = -110.0, .006
OUT = HERE / 'planet'
FACES = [((0, 1, 0), (0, 0, 1), (1, 0, 0)), ((0, 0, 1), (0, 1, 0), (-1, 0, 0)), ((0, 0, 1), (1, 0, 0), (0, 1, 0)),
         ((1, 0, 0), (0, 0, 1), (0, -1, 0)), ((1, 0, 0), (0, 1, 0), (0, 0, 1)), ((0, 1, 0), (1, 0, 0), (0, 0, -1))]
LAND = dict(grasland=(18, 0, 430), wald=(40, 26, 420), gebirge=(50, -28, 400), wueste=(4, 36, 460), himmel=(24, 92, 440), moor=(0, 114, 385), glut=(-32, 66, 350),
            kristall=(-22, 142, 395), steinwald=(10, -138, 430))
SEA = dict(riff=(-10, -36, 330), tief=(-24, -84, 520))
BIO = [*LAND, 'eis', 'kueste', *SEA, 'see']                    # index = number in the ground map
ID = {k: i for i, k in enumerate(BIO)}
GROUND = ['wiese', 'waldboden', 'moos', 'erde', 'wsand', 'strand', 'geroell', 'kiesel', 'schnee', 'eis', 'lava', 'sinter', 'moor', 'alm', 'riff', 'schlick']
G = {k: i for i, k in enumerate(GROUND)}


def dir_(lat, lon):
    a, o = radians(lat), radians(lon)
    return np.array((cos(a) * sin(o), sin(a), cos(a) * cos(o)))


# ---------------------------------------------------------------- the field: a bar magnet, tilted against the axis of rotation.  Everything here obeys it.
MAG = dir_(50, -28)                                            # magnetic north, middle of the crown
MAG_O = np.cross((0, 1, 0), MAG) / np.linalg.norm(np.cross((0, 1, 0), MAG))
MAG_N = np.cross(MAG, MAG_O)


def magnetisch(d):
    """Metres north of the magnetic equator, and the angle around the magnetic axis."""
    return R * np.arcsin(np.clip(d @ vec(MAG), -1, 1)), np.arctan2(d @ vec(MAG_N), d @ vec(MAG_O))


def strich(d, f, o=1, s=0, lang=.14):
    """Noise combed along the lines of the field, like iron filings."""
    v, a = magnetisch(d)
    return noise(np.stack([np.cos(a) * R * .8, np.sin(a) * R * .8, v * lang], -1), f, o, seed=s)


SCHLUND = dict(rand=64, sohle=27, unten=5.0, oben=88, fuss=226)      # the throat at the magnetic north pole: a round shaft with a winding way down


def schlund(d, h, sp):
    """Lays the hill with the throat over the ground h, sp are the spikes on it.  Three turns lead from the rim to the floor."""
    k, g = away(d, MAG), SCHLUND
    a = np.arctan2(d @ vec(MAG_N), d @ vec(MAG_O)) / tau % 1
    zug = noise(np.stack([np.cos(a * tau) * 9, np.sin(a * tau) * 9, k * .012], -1), 1, 3, seed=31)      # ribs that run outwards, as filings lie around a pole
    aussen = 12 + (g['oben'] - 12) * ramp(k, g['fuss'], g['rand'] - 6) ** 1.15 + 5 * zug * ramp(k, 70, 120) * ramp(k, g['fuss'] + 30, 170)
    w = (g['rand'] - g['sohle']) / 3                           # width of a turn; it falls evenly while it goes round
    n = (g['rand'] - k) / w - a
    stufe, rest = np.floor(n), n - np.floor(n)
    tief = np.clip((stufe + a + ramp(rest, .74, 1.0)) / 3, 0, 1)      # a level way, then the wall down to the next turn
    innen = g['oben'] + (g['unten'] - g['oben']) * tief + .25 * noise(d * R, 1 / 7, 2, seed=32)
    innen = np.where(k < g['sohle'] - 1, g['unten'] + .2 * noise(d * R, 1 / 6, 2, seed=33), innen)
    tor = 1 - ramp(np.abs(d @ vec(MAG_N)) * R + 4 * noise(d * R, 1 / 30, 2, seed=34), 30, 13) * (d @ vec(MAG_O) > 0) * ramp(k, 330, 270)      # one way leads through the crown, to where the turns begin
    krone = sp * (.42 + .58 * ramp(k, 130, 270)) * ramp(k, 74, 106) * tor
    return np.where(k < g['rand'], innen, krone + h * ramp(k, 150, g['fuss'] + 25) + (aussen - 12 * ramp(k, 150, g['fuss'] + 25)) * ramp(k, g['fuss'] + 40, g['fuss'] - 10))


def stacheln(d, pol, weit, hoch, gap, s):
    """Field of spikes around a pole, six neighbours each, as a magnetic liquid grows them."""
    e = vec(MAG_O) * F(1 if pol @ MAG > 0 else -1)
    x, y, k = d @ e * R, d @ vec(np.cross(pol, e)) * R, away(d, pol)
    x, y = x + 5 * noise(d * R, 1 / 60, 2, seed=s), y + 5 * noise(d * R, 1 / 60, 2, seed=s + 1)
    b = y / (gap * .8660254)
    j0 = np.round(b)
    out = np.zeros_like(x)
    for dj in (-1, 0, 1):
        j = j0 + dj
        i0 = np.round(x / gap - .5 * (j % 2))
        for di in (-1, 0, 1):
            i = i0 + di
            cx, cy = (i + .5 * (j % 2)) * gap, j * gap * .8660254
            z = np.sin(i * 127.1 + j * 311.7 + s) * 43758.5453
            z = z - np.floor(z)
            z2 = z * 91.7 - np.floor(z * 91.7)
            H = hoch * np.clip(1 - np.hypot(cx, cy) / weit, 0, 1) ** 1.25 * (.26 + 1.0 * z ** .8)
            form = lambda ox: (lambda r: np.clip(1 - r, 0, 1) ** 1.9 * .82 + .18 * np.exp(-(r / .16) ** 2))(np.hypot(x - cx - ox * np.cos(z2 * 40), y - cy - ox * np.sin(z2 * 40)) / (gap * (.46 + .20 * z2)))
            q = H * form((form(0) ** 1.4) * gap * .34 * (z2 > .45))               # some bow towards a neighbour
            stumpf = H * (.30 + .35 * z) + 3.5 * noise(d * R, 1 / 7, 3, seed=s + 2) + .10 * (x - cx)
            out = np.maximum(out, np.where(z2 < .24, np.minimum(q, stumpf), q))   # some are broken
    return out * ramp(k, weit, weit * .8)


def grid(face, n):
    a, b, c = (np.array(q, float) for q in FACES[face])
    t = np.tan(np.linspace(-1, 1, n) * pi / 4)
    d = c + t[None, :, None] * a + t[:, None, None] * b
    return (d / np.linalg.norm(d, axis=-1, keepdims=True)).astype(F)


def finer(a, n):
    """Cubic upsampling of a node grid; shared edges stay shared."""
    def one(a):
        m = a.shape[0]
        x = np.linspace(0, m - 1, n)
        i = np.minimum(x.astype(int), m - 2)
        f = (x - i).astype(F).reshape(-1, *[1] * (a.ndim - 1))
        lo = np.where((i > 0).reshape(f.shape), a[np.maximum(i - 1, 0)], 2 * a[i] - a[i + 1])
        hi = np.where((i < m - 2).reshape(f.shape), a[np.minimum(i + 2, m - 1)], 2 * a[i + 1] - a[i])
        p, q = a[i], a[i + 1]
        return p + .5 * f * (q - lo + f * (2 * lo - 5 * p + 4 * q - hi + f * (3 * (p - q) + hi - lo)))
    return one(one(a).swapaxes(0, 1)).swapaxes(0, 1).astype(F)


# The belt turns around the magnetic axis.  At one place a ridge of iron ends right beside its way, worn off by it: small mountains pass here at the height of the edge.
# herds whose round led them through water or a hill (serve.mjs pruefen finds them): kind and seed
SCHLECHT = {('nordling', 217171), ('nordling', 81), ('nordling', 189388), ('reifling', 442180), ('reifling', 546414), ('straehne', 34432), ('straehne', 650610), ('straehne', 744878)}
STEG = dict(a=2.70, v=-190.0, hoch=46.0, s=.40, m=2)


def faehre():
    """Of the small mountain: how far it reaches towards the ridge, and how high its rim is there."""
    g = json.loads((Path(__file__).parent / 'modelle' / f"schwebe{STEG['m']}.json").read_text())['top']
    n, st = g['n'], g['step']
    p = [((i - n / 2) * st, (j - n / 2) * st, g['h'][j * n + i]) for j in range(n) for i in range(n) if g['h'][j * n + i] is not None]
    weit = float(np.median([max(z for x, z, _ in p if x == q) for q in range(-8, 9)])) - 4.5       # the rim brushes over the edge
    rand = [h for x, z, h in p if z > weit - 7 and abs(x) < 9]
    return weit * STEG['s'], float(np.percentile(rand, 85)) * STEG['s']


def steg(d, h):
    v, a = magnetisch(d)
    w = -(v - STEG['v']) - faehre()[0] - .5
    u = (np.mod(a - STEG['a'] + pi, tau) - pi) * R
    if not ((np.abs(u) < 120) & (w > -5) & (w < 240)).any():
        return h
    ziel = STEG['hoch'] * ramp(w, 205, 13) ** 1.1 + 1.3 * noise(d * R, 1 / 14, 2, seed=61) * ramp(w, 8, 30)
    q = ramp(np.abs(u) + 7 * noise(d * R, 1 / 26, 3, seed=62), 24 + .10 * w, 11 + .06 * w) * ramp(w, -1.6, 1.6)
    return h + np.maximum(ziel - h, 0) * q


def am_steg(d):
    v, a = magnetisch(d)
    w = -(v - STEG['v']) - faehre()[0] - .5
    u = (np.mod(a - STEG['a'] + pi, tau) - pi) * R
    return ramp(np.abs(u), 40, 28) * ramp(w, -14, -6) * ramp(w, 60, 30)


def away(d, c):
    """Distance on the ground between directions."""
    return R * 2 * np.arcsin(np.clip(np.linalg.norm(d - vec(c), axis=-1) / 2, 0, 1))


# ---------------------------------------------------------------- the seam in the floor of the sea
# Here the floor is torn apart and new iron wells up.  It takes on the direction the field has at that moment: every turn of the field has left one stripe on either side.
NAHT = [(50, -160), (46, -125), (38, -95), (24, -72), (4, -60), (-14, -52), (-28, -28), (-38, -2), (-46, 38), (-54, 68), (-55, 100), (-52, 126), (-47, 172), (-30, -172), (-12, -167), (6, -171), (24, 176), (40, 164), (50, -172)]
GRENZEN = np.cumsum(np.r_[9.0, 7 + 36 * np.random.default_rng(5).uniform(size=170) ** 1.6])
_naht = None


def naht(d):
    """Distance to the seam."""
    global _naht
    if _naht is None:
        p = curve3(NAHT + NAHT[:1], 14)
        t = np.gradient(p, axis=0)
        _naht = p.astype(F), (t / np.linalg.norm(t, axis=1, keepdims=True)).astype(F)
    p, t = _naht
    q, out = d.reshape(-1, 3).astype(F), np.empty(d.size // 3, F)
    for i in range(0, len(q), 20000):
        k = (q[i:i + 20000] @ p.T).argmax(1)
        e = (q[i:i + 20000] - p[k]) * R
        along = np.abs((e * t[k]).sum(1))
        out[i:i + 20000] = np.sqrt(np.maximum((e * e).sum(1) - along ** 2, 0) + np.maximum(along - 9, 0) ** 2)
    return out.reshape(d.shape[:-1])


WAND = 17.0                                                     # wavelength of the labyrinth in the reef


def labyrinth(P):
    """Magnetic domains, as in a thin film: waves of one length from all directions. Above 0 iron has grown into walls, below 0 lie the lanes. About +-1."""
    g = np.random.default_rng(77)
    k = g.normal(size=(22, 3))
    k *= (tau / WAND * g.uniform(.93, 1.07, 22) / np.linalg.norm(k, axis=1))[:, None]
    return sum(np.cos(P[..., 0] * a + P[..., 1] * b + P[..., 2] * c + p) for (a, b, c), p in zip(k, g.uniform(0, tau, 22))) / 22 ** .5


def streifen(P, x):
    """Distance to the seam -> warped distance, direction of the iron there (0 or 1, soft), metres to the next border."""
    x = np.maximum(x + 15 * noise(P, 1 / 75, 3, seed=71) * ramp(x, 4, 40), 0)
    i = np.searchsorted(GRENZEN, x)
    g = np.r_[-1e3, GRENZEN, 1e6]
    rand = np.minimum(x - g[i], g[i + 1] - x)
    return x, .5 + (i % 2 - .5) * ramp(rand, -.9, 1.1) * -1, rand


# ---------------------------------------------------------------- where is what
def fields(d):
    """Slowly varying: signed distance to the coast and one weight per biome."""
    P = d * R
    own = []
    for i, (k, (la, lo, r)) in enumerate({**LAND, **SEA}.items()):
        own.append(r - away(d, dir_(la, lo)) + 150 * noise(P, 1 / 270, 5, seed=i + 1))
    ice = np.maximum(560 - away(d, (0, 1, 0)), 430 - away(d, (0, -1, 0))) + 70 * noise(P, 1 / 260, 4, seed=20)
    land = own[:len(LAND)] + [ice]
    k = 26.0
    L = k * np.log(np.sum([np.exp(np.clip(q / k, -20, 30)) for q in land], 0) + 1e-9) - 6
    L = np.maximum(L, (noise(P, 1 / 190, 4, seed=33) - .50) * 330)                       # small islands
    s = np.stack(own[:len(LAND)] + [ice + 30], -1) / 24
    w = np.exp(s - s.max(-1, keepdims=True))
    w = w / w.sum(-1, keepdims=True)
    sea = np.stack([ramp(own[-2], 0, 90), ramp(own[-1], 0, 160)], -1)
    return np.concatenate([L[..., None], w, sea, naht(d)[..., None]], -1).astype(F)


W0 = 1                                                          # first weight in the field stack
RIFF, TIEF = W0 + len(LAND) + 1, W0 + len(LAND) + 2
SAUM = TIEF + 1                                                 # distance to the seam
WEIT = 2600                                                     # so far the stripes can be told apart; the older, the paler (shader)
w_ = lambda f, k: f[..., W0 + ID[k]] if k != 'eis' else f[..., W0 + len(LAND)]
VULKAN, KRATER = dir_(-32, 66), 116.0
# Named places: direction, flat radius, soft radius, height.  Heading 0 looks to the north.
ORTE = dict(fabrik=(dir_(19.6, -2.0), 26, 60, 5.2))
SEEN = dict(bergsee=(dir_(43.0, -20.5), 23.0, 17.0))            # direction, level, radius
FLUSS = dict(gruenfluss=[(41.6, -17.5), (37, -13), (31, -9), (26, -2.5), (22, 3), (18.4, 3.6), (15.2, -2.5), (11, -7), (6, -11), (0, -15), (-5, -18)],
             waldbach=[(48, 22), (44, 24), (41, 22.5), (38, 26.5), (34.5, 26), (31.5, 31), (30, 38), (31, 46), (32, 54), (33, 62)])
LAVA = dict(lava1=[(-31.6, 64.6), (-30.4, 62), (-31, 58.5), (-28.6, 54), (-28.8, 49), (-27, 44)], lava2=[(-33.2, 67), (-36, 69.5), (-37.5, 74), (-41, 77), (-44, 83)],
            lava3=[(-31.1, 67.2), (-28, 69), (-25.6, 73), (-22, 74), (-18, 77)])


HERDEN = json.loads((HERE / 'herden.json').read_text('utf8')) if (HERE / 'herden.json').exists() else []      # the herds keep their places; without this file they are looked for anew


def ruhe(d, rand=7):
    """0 where a herd walks, 1 away from it."""
    revier = REVIER | dict(angler=18)
    o, da = np.ones(len(d), F), [h for h in HERDEN if h['kind'] in revier and not h.get('weg')]
    if not da or not len(d):
        return o
    p, r = np.array([h['d'] for h in da], F), np.array([revier[h['kind']] * min(h.get('g', 1), 1.5) for h in da], F)
    for i in range(0, len(d), 60000):
        q = d[i:i + 60000]
        c = q.mean(0)
        nah = np.linalg.norm(p - c, axis=1) * R < np.linalg.norm(q - c, axis=1).max() * R + r + 20
        if nah.any():
            a = np.sqrt(np.maximum(2 - 2 * (q @ p[nah].T), 0)) * R - r[nah]
            o[i:i + 60000] = ramp(a.min(1), 0, rand)
    return o


def relief(d, f):
    """Height without rivers."""
    P = d * R
    n = lambda freq, o=1, s=0: noise(P, freq, o, seed=s)
    L = f[..., 0]
    h = 1.8 * ramp(L, -4, 46) + .018 * np.clip(L, 0, 60)
    inner = ramp(L, 12, 110)
    acc = np.zeros_like(L)
    has = lambda k: w_(f, k) > .004

    def region(k, g):
        m = has(k) & (L > -2)
        if m.any():
            q = np.zeros_like(L)
            q[m] = g(P[m], d[m], L[m])
            return w_(f, k) * q
        return 0

    acc += region('grasland', lambda p, d, L: 2.5 + 5 * noise(p, 1 / 130, 3, seed=2) + .45 * noise(p, 1 / 15, 2, seed=3) + 5.5 * ramp(strich(d, 1 / 85, 3, 11), -.05, .22))
    acc += region('wald', lambda p, d, L: 9 + 13 * noise(p, 1 / 150, 3, seed=5) + .9 * noise(p, 1 / 20, 3, seed=6))

    def berge(p, d, L):
        return schlund(d, 12 + 5 * noise(p, 1 / 90, 3, seed=8) + .5 * noise(p, 1 / 12, 2, seed=9), stacheln(d, MAG, 372, 158, 58, 3))
    acc += region('gebirge', berge)

    def duenen(p, d, L):                                       # crests lie across the field, with quiet basins between them
        v, _ = magnetisch(d)
        a = v / 58 + .85 * noise(p, 1 / 150, 2, seed=12) + .10 * noise(p, 1 / 30, 2, seed=16)
        q = a % 1
        dune = np.where(q < .74, ramp(q, 0, .74) ** 1.3, ramp(q, 1, .74))
        ruhig = ramp(noise(p, 1 / 210, 3, seed=14), .02, .26)
        return 4 + 13 * dune * (.75 + .9 * noise(p, 1 / 110, 2, seed=13)).clip(.12, 1.5) * (1 - ruhig) + .5 * noise(p, 1 / 22, 2, seed=15)
    acc += region('wueste', duenen)

    def garten(p, d, L):
        k = away(d, dir_(*LAND['himmel'][:2])) + 30 * noise(p, 1 / 80, 3, seed=17)
        return 7 + 10 * noise(p, 1 / 110, 4, seed=16) + 1.1 * noise(p, 1 / 17, 2, seed=18) - 22 * ramp(k, 135, 70) + 12 * ramp(np.abs(k - 175), 60, 0)
    acc += region('himmel', garten)
    acc += region('moor', lambda p, d, L: -2.60 + 2.0 * noise(p, 1 / 36, 3, seed=21) + .7 * noise(p, 1 / 11, 2, seed=22))

    def vulkan(p, d, L):
        k = away(d, VULKAN) * (1 + .10 * noise(p, 1 / 70, 3, seed=24))
        rill = 1 - np.abs(noise(d / np.maximum(np.linalg.norm(d - vec(VULKAN), axis=1, keepdims=True), .01) * 9, 1.0, 2, seed=25)) * 1.6
        H = 6 + 150 * (1 - ramp(k, 0, 380)) ** 2.0 - np.minimum(7, .030 * k) * rill * ramp(k, 50, 120) * ramp(k, 300, 160) + 3 * noise(p, 1 / 28, 4, seed=26)
        return np.where(k < 60, np.minimum(H, KRATER - 5 + 15 * ramp(k, 24, 36)), H)
    acc += region('glut', vulkan)

    def wismut(p, d, L):                                       # square spirals in steps, along the axes of the field: mounts and pits; each ledge is one ramp from the foot to the top
        c = dir_(*LAND['kristall'][:2])                        # squares along the grid of the height map, so their walls are clean
        A_, B_, C_ = (np.array(q, F) for q in max(FACES, key=lambda f: c @ np.array(f[2], float)))
        x, y = ((np.arctan(d @ q / np.maximum(d @ C_, .05)) - np.arctan(c @ q / (c @ C_))) * R for q in (A_, B_))

        def spirale(x, y, A, breit, stufe):
            s = np.mod(np.arctan2(y, x) / tau, 1)
            q = A - np.maximum(np.abs(x), np.abs(y)) / breit - s
            z = np.floor(q)
            return np.maximum(stufe * (z + ramp(q - z, .80, .97) + s), 0) * (q > -1)
        auf, ab = spirale(x, y, 13, 8.5, 2.7), np.zeros_like(x)
        G = 104.
        i0, j0 = np.floor(x / G), np.floor(y / G)
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                i, j = i0 + di, j0 + dj
                r = [np.modf(np.abs(np.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453))[0] for k in range(5)]
                X, Y = x - (i + .3 + .4 * r[0]) * G, y - (j + .3 + .4 * r[1]) * G
                fern = np.maximum(np.abs((i + .5) * G), np.abs((j + .5) * G)) > 150
                A = np.where(fern, np.floor(2 + 6 * r[2]), 0)
                h = spirale(X, Y, A, 5. + 3 * r[4], 1.5 + .9 * r[4]) * fern
                auf, ab = np.maximum(auf, np.where(r[3] < .66, h, 0)), np.maximum(ab, np.where(r[3] >= .66, h, 0))
        return 11 + auf - np.minimum(ab, 9.5) + .25 * noise(p, 1 / 9, 2, seed=29)
    acc += region('kristall', wismut)
    acc += region('steinwald', lambda p, d, L: 9 + 10 * noise(p, 1 / 120, 4, seed=35) + .8 * noise(p, 1 / 18, 2, seed=36) - 6 * ramp(noise(p, 1 / 48, 2, seed=37), .32, .52))

    def eis(p, d, L):
        ridge = np.clip(1.05 - 3 * np.hypot(noise(p, 1 / 90, 3, seed=39), .017), 0, 1) ** 3
        q = ruhe(d)                                            # where a herd walks the old smooth ground stays
        g = np.exp(-((noise(p, 1 / 75, 2, seed=40) + .013 * q * np.round(3 * noise(p, 1 / 7, 1, seed=65))) / .022) ** 2)      # a gorge whose walls have broken off in blocks, and the blocks lie at their foot
        f1, f2, w = cells(p + 1.3 * np.stack([noise(p, 1 / 6, 1, seed=67 + i) for i in range(3)], -1), 1 / 8.5)
        block = (2.6 + 5.4 * w + 3.0 * noise(p + 50 * w[..., None], 1 / 11, 1, seed=70)) * ramp(ridge ** .6 + .55 * (w - .5), .36, .42) * ramp(f2 - f1, .015, .11)
        # pressure ridges: floes pushed up on edge, with gaps to look into
        return 7 + 9 * noise(p, 1 / 210, 3, seed=38) + 6 * ridge * (1 - q) + (1.6 * ridge + block) * q - (9 * g - 1.7 * q * ramp(g, .70, .97) * np.clip(2.6 * noise(p, 1 / 3.4, 1, seed=66) - .15, 0, 1)) * ramp(L, 30, 90)
    acc += region('eis', eis)
    h = h + acc * inner
    # the field has raised the ground itself: long blades of iron that run from pole to pole, close together where its lines close up.  At the coast they reach into the sea as fingers
    m = L > -60
    if m.any():
        q, frei = d[m], 1 - w_(f, 'gebirge')[m] - w_(f, 'glut')[m] - w_(f, 'kristall')[m] - .75 * w_(f, 'moor')[m] - .55 * w_(f, 'wald')[m]
        x = strich(q, 1 / 80, 1, 61, .10) + .08 * strich(q, 1 / 24, 2, 62, .12)
        k = np.where(x > 0, np.clip(1 - 2.9 * x, 0, 1) ** 1.35, np.clip(1 + 13 * x, 0, 1))      # a long back on one side, a broken face on the other
        rib = k * ramp(noise(P[m], 1 / 170, 2, seed=63), -.30, -.04) * (.65 + .7 * ramp(strich(q, 1 / 40, 2, 64, .5), -.4, .4))
        rib = 10.5 * rib * np.clip(frei, 0, 1) * ramp(L[m], -60, 8) * ruhe(q, 18)
        h[m] += np.minimum(rib, np.maximum(0, 28 - h[m])).astype(h.dtype)      # the belt of mountains counts on land of 30 m at most
    D = -L
    floor = -(.075 * np.clip(D, 0, 34) + 8 * ramp(D, 22, 130) + 38 * ramp(D, 150, 470)) + (5 * n(1 / 75, 4, 43)) * ramp(D, 25, 110)
    r = f[..., RIFF]
    if (r > 0).any():
        lab = labyrinth(P)
        tor = ramp(n(1 / 23, 2, 44), .16, .30)                 # gaps in the walls, to swim through
        floor = mix(floor, -11.5 + 1.4 * n(1 / 40, 2, 45) + (8.6 + 1.6 * n(1 / 30, 2, 46)) * ramp(lab, -.22, .26) * (1 - .8 * tor), r * ramp(D, 20, 80))
    t = f[..., TIEF]
    if (t > 0).any():
        floor = mix(floor, -60 + 16 * n(1 / 140, 4, 46) - 26 * np.exp(-(n(1 / 260, 2, 47) / .06) ** 2) + 2 * n(1 / 14, 3, 48), t * ramp(D, 60, 260))
    m = (f[..., SAUM] < WEIT + 40) & (D > 40)
    if m.any():                                                # the seam runs along a ridge, in a cleft; the stripes lie at two levels
        x, pol, _ = streifen(P[m], f[..., SAUM][m])
        floor[m] += ramp(D[m], 45, 95) * (12 * np.exp(-(x / 105) ** 2) - 10 * ramp(x, 10, 3.5) + 1.5 * pol * ramp(x, WEIT, WEIT - 90))
    h = np.where(L < 0, np.minimum(h, 1.0) + floor, h)
    sued = away(d, -MAG)                                       # the southern crown breaks through the sea
    if (sued < 300).any():
        h = np.where(L < 0, h + stacheln(d, -MAG, 290, 128, 50, 9) * ramp(-L, 5, 60) + 12 * ramp(sued, 300, 60) * ramp(-L, 20, 90), h)
    h = steg(d, h)
    for c, r1, r2, lev in ORTE.values():
        k = ramp(away(d, c) + 6 * n(1 / 30, 2, 50), r2, r1)
        h = h * (1 - k) + lev * k
    for c, lev, r1 in SEEN.values():
        q = away(d, c) + 5 * n(1 / 22, 3, 51)
        h = mix(h, lev + .8 + .05 * np.maximum(q - r1, 0), ramp(q, r1 + 62, r1 + 26))
        h = mix(h, lev - 4.5 * ramp(q, r1, r1 * .35), ramp(q, r1 + 3, r1 - 4))
    return h.astype(F)


# ---------------------------------------------------------------- rivers
def curve3(points, step):
    q = np.array([dir_(*p) for p in points])
    q = np.vstack([2 * q[0] - q[1], q, 2 * q[-1] - q[-2]])
    out = []
    for i in range(1, len(q) - 2):
        n = max(2, int(R * np.linalg.norm(q[i + 1] - q[i]) / step))
        for t in np.arange(n) / n:
            out.append(.5 * (2 * q[i] + (q[i + 1] - q[i - 1]) * t + (2 * q[i - 1] - 5 * q[i] + 4 * q[i + 1] - q[i + 2]) * t * t + (3 * q[i] - q[i - 1] - 3 * q[i + 1] + q[i + 2]) * t ** 3))
    out = np.array(out)
    side = np.gradient(out, axis=0)
    side = np.cross(out, side)
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    s = np.arange(len(out)) * step
    out = out + side * ((5.0 * np.sin(s * .061 + 1) + 2.6 * np.sin(s * .137)) / R)[:, None]      # meanders
    return out / np.linalg.norm(out, axis=1, keepdims=True)


_streams = None


def streams():
    """name -> dict(p directions, level, half width, hot)."""
    global _streams
    if _streams is None:
        _streams = {}
        for hot, group in ((False, FLUSS), (True, LAVA)):
            for k, pts in group.items():
                p = curve3(pts, 2.0).astype(F)
                h = relief(p, fields(p))
                kern = np.ones(9) / 9
                h = np.convolve(np.pad(h, 4, mode='edge'), kern, 'valid')
                lev = np.minimum.accumulate(h - (.7 if hot else 1.3))
                end = int(np.argmax(lev < -.6)) or len(p)
                p, lev = p[:end], np.maximum(lev[:end], .02)
                w = np.interp(np.arange(end), (0, 60, 320), (2.2, 3.0, 5.2) if hot else (1.7, 3.0, 5.5)).astype(F)
                _streams[k] = dict(p=p, level=lev.astype(F), w=w, hot=hot)
    return _streams


def near_streams(face, n, reach):
    """Per sample of a face: distance to the bank line, water level, half width, hot."""
    a, b, c = (np.array(q, float) for q in FACES[face])
    dist, lev, wid, hot = np.full((n, n), 999, F), np.zeros((n, n), F), np.zeros((n, n), F), np.zeros((n, n), bool)
    D = grid(face, n)
    k = int(reach / (2 * R * pi / 4 / (n - 1)) * 1.5) + 2
    for s in streams().values():
        for p, l, w in zip(s['p'], s['level'], s['w']):
            z = p @ c
            if z < .4:
                continue
            i, j = (int(round((np.arctan(p @ q / z) / (pi / 4) + 1) / 2 * (n - 1))) for q in (a, b))
            i0, i1, j0, j1 = max(0, i - k), min(n, i + k + 1), max(0, j - k), min(n, j + k + 1)
            if i0 >= i1 or j0 >= j1:
                continue
            q = np.linalg.norm(D[j0:j1, i0:i1] - p, axis=-1) * R - w
            m = q < dist[j0:j1, i0:i1]
            for t, v in ((dist, q), (lev, l), (wid, w), (hot, s['hot'])):
                t[j0:j1, i0:i1] = np.where(m, v, t[j0:j1, i0:i1])
    return dist, lev, wid, hot


# ---------------------------------------------------------------- one face
def cover(P, f, h, slope, sd, hot):
    """Weights of the sixteen grounds."""
    n = lambda freq, o=1, s=0: noise(P, freq, o, seed=s)
    L = f[..., 0]
    a, b, z = n(1 / 17, 4, 60), n(1 / 9, 3, 61), strich(P / R, 1 / 13, 4, 64)
    a = .45 * a + .75 * z
    w = np.zeros((*h.shape, 16), F)

    def add(k, *mixes):
        """mixes: (ground, weight) painted over each other."""
        q = np.zeros((*h.shape, 16), F)
        for g, m in mixes:
            m = np.clip(m, 0, 1) * np.ones_like(h)
            q *= (1 - m)[..., None]
            q[..., G[g]] += m
        w[...] += q * w_(f, k)[..., None]
    add('grasland', ('wiese', 1), ('erde', .85 * ramp(a, .16, .48)), ('geroell', ramp(slope, .5, .8)))
    add('wald', ('moos', 1), ('waldboden', ramp(b, .0, .40)), ('geroell', ramp(slope, .7, 1)))
    add('gebirge', ('alm', 1), ('geroell', ramp(a + .012 * (h - 30), .05, .45)), ('kiesel', ramp(slope, .28, .55)), ('lava', ramp(slope, .85, 1.3)))
    add('wueste', ('wsand', 1), ('geroell', .45 * ramp(slope, .75, 1.2)))
    add('himmel', ('moos', 1), ('wiese', ramp(a, .12, .42)), ('waldboden', ramp(b, .18, .5)))
    add('moor', ('moor', 1), ('moos', ramp(h + .3 * a, 1.0, 1.7)))
    add('glut', ('lava', 1), ('schlick', .8 * ramp(a, .10, .42)))
    add('kristall', ('sinter', 1), ('kiesel', .8 * ramp(n(1 / 90, 3, 63) + .3 * b, .16, .4) * ramp(np.abs(h - 13.9), 1.2, .5)))
    add('steinwald', ('wiese', 1), ('moos', ramp(b, -.1, .3)), ('geroell', ramp(slope, .5, .85)))
    add('eis', ('schnee', 1), ('eis', ramp(a + .4 * ramp(slope, .3, .8), .12, .30)))
    top = lambda g, m: (w.__imul__((1 - np.clip(m, 0, 1))[..., None]), w[..., G[g]].__iadd__(np.clip(m, 0, 1)))
    warm = (1 - w_(f, 'eis')) * (1 - w_(f, 'glut'))
    beach = ramp(h + .5 * b, 1.7, 1.0) * ramp(L, 60, 40) * (1 - w_(f, 'moor') * ramp(h, -.5, 0))
    top('strand', beach * warm)
    top('kiesel', ramp(h, .30, -.15) * ramp(L, 60, 40) * warm * (1 - w_(f, 'moor')) * .55)
    deep = ramp(-L, 4, 40)
    top('strand', deep * ramp(h, -.5, -2) * (1 - f[..., RIFF]))
    top('riff', deep * f[..., RIFF] * ramp(b, -.35, .05))
    top('schlick', deep * np.maximum(ramp(h + 8 * a, -20, -32), .5 * ramp(a, .1, .4)))
    top('lava', deep * ramp(h, -3, -6) * ramp(f[..., SAUM], 9, 5))
    bank = ramp(sd + 1.2 * b, 3.4, .8)
    top('kiesel', bank * ~hot)
    top('lava', ramp(sd + 1.5 * b, 9, 2) * hot)
    return w


def ohne_flecken(b):
    """One point of the ground map that is unlike all eight around it shows as a dark blot two metres wide: it takes the ground of a neighbour."""
    w = np.zeros(b.shape[:2] + (16,), np.float32)
    i, j = np.indices(b.shape[:2])
    y = b[..., 1] / 255
    np.add.at(w, (i, j, b[..., 0] >> 4), 1 - y)
    np.add.at(w, (i, j, b[..., 0] & 15), y)
    um = [np.roll(w, s, (0, 1)) for s in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1))]
    mittel = sum(um) / 8
    haupt = w.argmax(-1)
    fremd = np.take_along_axis(mittel, haupt[..., None], -1)[..., 0] < np.where(haupt == GROUND.index('lava'), .36, .16)
    fremd[[0, -1]] = fremd[:, [0, -1]] = False
    nah = np.argmin([np.abs(u - mittel).sum(-1) for u in um[:4]], 0)      # the neighbour that is most like the mean of them all
    neu = b.copy()
    for k, s in enumerate(((1, 0), (-1, 0), (0, 1), (0, -1))):
        q = fremd & (nah == k)
        neu[..., :2][q] = np.roll(b, s, (0, 1))[..., :2][q]
    c = b[..., 3].astype(int)                                  # the stripes of the sea floor: a hole of one point, or of two side by side, is a blot as well
    for _ in range(2):
        q = np.sort([np.roll(c, s, (0, 1)) for s in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1))], 0)
        loch = c < q[2] - 40
        loch[[0, -1]] = loch[:, [0, -1]] = False
        c = np.where(loch, q[4], c)
        spitz = c > q[5] + 40                                  # and so is a single peak
        spitz[[0, -1]] = spitz[:, [0, -1]] = False
        c = np.where(spitz, q[3], c)
    rand = w[..., GROUND.index('lava')] > .02                  # round lava the stripes stay pale; the glow itself needs no stripe
    for _ in range(2):
        rand = np.any([rand] + [np.roll(rand, s, (0, 1)) for s in ((1, 0), (-1, 0), (0, 1), (0, -1))], 0)
    neu[..., 3] = np.where(rand, np.minimum(c, 160), c)
    return neu


def seite(face):
    d, lo = grid(face, N), grid(face, (N - 1) // 4 + 1)
    f = finer(fields(lo), N)
    say('fields', face)
    h = np.vstack([relief(d[i:i + 256], f[i:i + 256]) for i in range(0, N, 256)])
    sd, lev, wid, hot = near_streams(face, N, 34)
    k = ramp(sd, 30, 3.0)                                      # the valley leads down to the banks
    bank = lev + .45 + .10 * np.maximum(sd, 0) + .25 * noise(d * R, 1 / 7, 2, seed=70)
    h = h * (1 - k) + np.minimum(h, np.maximum(bank, lev + .35)) * k
    h = np.maximum(h, np.where(sd < 12, lev + .35, -999))
    h = np.where(sd < 1.6, mix(h, lev - np.where(hot, .8, .55 + .22 * wid) * ramp(sd, 0, -.9 * wid), ramp(sd, 1.6, -.2)), h)
    treppe = np.maximum(w_(f, 'kristall'), am_steg(d))        # steps keep their edges, and so does the ridge where one boards the small mountain
    for _ in range(3):                                         # a crest narrower than the grid would be a saw
        q = np.pad(h, 1, mode='edge')
        q = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
        q = (q[:, :-2] + 2 * q[:, 1:-1] + q[:, 2:]) / 4 - h
        q[[0, -1]] = q[:, [0, -1]] = 0                         # the neighbour has the same edge
        h = h + q * ramp(np.abs(q), .06, .22) * (1 - treppe)
    say('heights', face, float(h.min()), float(h.max()))
    np.clip((h - HMIN) / HSTEP + .5, 0, 65535).astype('<u2').tofile(OUT / f'hoehe_{face}.bin')
    step = 2 * R * pi / 4 / (N - 1)
    gu, gv = np.gradient(h, step, axis=1), np.gradient(h, step, axis=0)
    slope = np.hypot(gu, gv)
    s = slice(None, None, 2)
    P2 = d[s, s] * R
    w = np.concatenate([cover(P2[i:i + 256], f[s, s][i:i + 256], h[s, s][i:i + 256], slope[s, s][i:i + 256], sd[s, s][i:i + 256], hot[s, s][i:i + 256]) for i in range(0, M, 256)])
    order = np.argsort(w, -1)
    g1, g2 = order[..., -1], order[..., -2]
    a, b = np.take_along_axis(w, g1[..., None], -1)[..., 0], np.take_along_axis(w, g2[..., None], -1)[..., 0]
    f2 = f[s, s]
    bio = f2[..., W0:W0 + len(LAND) + 1].argmax(-1)
    h2 = h[s, s]
    bio = np.where((f2[..., 0] < 42) & (h2 < 2.6) & ~np.isin(bio, (ID['eis'], ID['glut'], ID['moor'])), ID['kueste'], bio)
    bio = np.where(f2[..., 0] < -6, np.where(f2[..., RIFF] > .5, ID['riff'], np.where(f2[..., TIEF] > .5, ID['tief'], ID['see'])), bio)
    x, pol, _ = streifen(P2, f2[..., SAUM])
    da = ramp(-f2[..., 0], 12, 30) * ramp(x, WEIT, WEIT - 60)
    r2 = f2[..., RIFF]
    if (r2 > .3).any():                                        # in the reef the same channel tells wall from lane
        rf = ramp(r2, .3, .5)
        pol, x, da = np.where(r2 > .3, ramp(labyrinth(P2), -.30, .0), pol), np.where(r2 > .3, 99, x), np.where(r2 > .3, rf, da)
    fluss = np.where(h2 < -1.5, 255 * da * np.where(x < 9, 1, .5 + .5 * pol) * ramp(sd[s, s], 30, 60), np.clip(np.round((sd[s, s] + 4) * 6), 0, 255))      # below the sea the channel tells the stripes
    ohne_flecken(np.stack([g1 * 16 + g2, np.round(255 * b / np.maximum(a + b, 1e-6)), bio, np.round(fluss)], -1).astype(np.uint8)).tofile(OUT / f'boden_{face}.bin')
    say('ground', face)
    items(face, d, f, h, slope, gu, gv, sd, hot)


# ---------------------------------------------------------------- plants and rocks
SCALE = {}


def items(face, d, f, h, slope, gu, gv, sd, hot):
    rng = np.random.default_rng(100 + face)
    found = {}

    def sites(gap, seed):
        """One candidate per cell of a jittered grid."""
        n = int((N - 1) / gap)
        j, i = np.mgrid[0:n, 0:n]
        u = ((i + rng.uniform(.06, .94, i.shape)) * (N - 1) / n).ravel()
        v = ((j + rng.uniform(.06, .94, i.shape)) * (N - 1) / n).ravel()
        a, b = np.minimum(np.round(u).astype(int), N - 1), np.minimum(np.round(v).astype(int), N - 1)
        q = dict(u=u, v=v, a=a, b=b, P=d[b, a] * R, h=h[b, a], g=slope[b, a], gu=gu[b, a], gv=gv[b, a], L=f[b, a, 0], sd=sd[b, a], hot=hot[b, a], f=f[b, a])
        away_ = np.ones(len(u), bool)
        for c, r1, r2, lev in ORTE.values():
            away_ &= away(d[b, a], c) > r1 + 3
        for c, lev, r1 in SEEN.values():
            away_ &= away(d[b, a], c) > r1 + 2
        away_ &= away(d[b, a], MAG) > SCHLUND['rand'] + 14     # nothing grows on the hot iron of the throat
        q['ok'] = away_
        x, pol, rand = streifen(q['P'], q['f'][:, SAUM])
        q['lab'] = np.where(q['f'][:, RIFF] > .3, labyrinth(q['P']), 0)
        q['x'], q['pol'], q['rand'] = x, np.where((x < WEIT - 30) & (q['L'] < -26), pol * 2 - 1, 0), np.where((x < WEIT - 30) & (q['L'] < -26), rand, 99)
        q['n'] = lambda freq, o=1, s=0: noise(q['P'], freq, o, seed=s + 200)
        q['w'] = lambda k: q['f'][:, W0 + ID[k]] if k in LAND else q['f'][:, W0 + len(LAND)] if k == 'eis' else q['f'][:, RIFF if k == 'riff' else TIEF]
        return q

    def choose(q, rules, rot=None):
        """rules: kind -> (probability per site, (smallest, largest scale)).  At most one kind per site."""
        r, at = rng.uniform(size=len(q['u'])), np.zeros(len(q['u']))
        for kind, (p, sc) in rules.items():
            p = np.where(q['ok'], np.clip(p, 0, 1), 0)
            m = (r >= at) & (r < at + p)
            at = at + p
            z, t = rng.uniform(size=(2, len(m)))[:, m]         # always as many numbers as there are sites: a changed rule must not move everything after it
            t = t if rot is None else (rot[m] / tau) % 1
            SCALE[kind] = sc
            found.setdefault(kind, []).append(np.stack([q['u'][m] * 65535 / (N - 1), q['v'][m] * 65535 / (N - 1), np.floor(z * 255) * 256 + np.floor(t * 255)], -1))
    dry = lambda q, lo=.35, st=.62: (q['h'] > lo) & (q['g'] < st) & (q['sd'] > 1.2)
    sea = lambda q, lo, hi: (q['h'] > lo) & (q['h'] < hi) & (q['L'] < 0)
    # closed forests: trunks every few metres, young trees between the old ones, bushes at the edges, now and then a clearing
    lichtung = lambda q: ramp(q['n'](1 / 75, 2, 31), -.62, -.44)
    q = sites(4.8, 8)
    w, n = q['w'], q['n']
    B, C, wald = n(1 / 26, 2, 32), n(1 / 34, 2, 33), dry(q, .35, 1.05) * lichtung(q) * ramp(q['w']('wald'), .30, .62)
    himmel = dry(q, .35, .9) * w('himmel') * ramp(n(1 / 48, 3, 34), -.10, .12)
    pilze = (q['h'] > .05) * (q['g'] < .8) * w('moor') * ramp(n(1 / 44, 3, 35), .02, .20)
    hain = dry(q, .6, .55) * w('grasland') * ramp(n(1 / 52, 3, 36), .24, .36) * ramp(q['L'], 40, 90)
    choose(q, dict(
        ringbaum=(wald * (.70 - .30 * ramp(B, .1, .4)) + himmel * .12, (.55, 1.55)),
        harfe=(wald * (.03 + .12 * ramp(B, .1, .4)) + himmel * .10 * ramp(B, .0, -.3), (.55, 1.25)),
        segel=(himmel * .30 * ramp(B, -.12, .22), (.5, 1.4)),
        spulenbaum=(pilze * .46, (.40, 1.65)),
        filmbaum=(hain * .20, (.55, 1.45)), trommelbaum=(hain * .13, (.6, 1.35)),
        rutenholz2=(wald * .07 + hain * .08, (.7, 1.1))))
    q = sites(9.5, 13)
    w, n = q['w'], q['n']
    choose(q, dict(silberfarn1=(sea(q, -26, -6) * w('riff') * .62 * ramp(n(1 / 50, 3, 14), -.10, .15) * (q['lab'] < -.55) + sea(q, -60, -9) * (w('eis') < .2) * (.05 + .22 * (q['pol'] < -.5)) * (q['pol'] < .5), (.45, 1.35))))
    q = sites(12.5, 21)                                        # the black pools of the moor stand up in towers
    w, n = q['w'], q['n']
    choose(q, dict(oelkrone1=((q['h'] > -1.5) * (q['h'] < -.42) * w('moor') * .62 * ramp(n(1 / 70, 2, 41), -.35, .10), (.40, 1.55))))
    q = sites(4.2, 22)
    w, n = q['w'], q['n']
    choose(q, dict(oelkrone2=((q['h'] > -.7) * (q['h'] < -.22) * w('moor') * .40 * ramp(n(1 / 30, 2, 42), -.1, .2), (.45, 1.5))))
    q = sites(3.4, 9)
    w, n = q['w'], q['n']
    choose(q, dict(kugelkette=(sea(q, -34, -9.5) * (w('eis') < .2) * (w('glut') < .2) * .62 * (ramp(n(1 / 60, 3, 1), .10, .24) * (q['pol'] > -.5) + .30 * (q['pol'] > .5)) * (1 - .8 * w('riff')), (.6, 1.3))))
    # single trees
    q = sites(6.6, 1)
    w, n = q['w'], q['n']
    A, B, on = n(1 / 60, 3, 1), n(1 / 28, 2, 2), dry(q)
    warm = (w('eis') < .2) & (w('glut') < .2)
    choose(q, dict(
        harfe=(on * (.016 * w('grasland') + .03 * w('himmel')), (.55, 1.4)),
        filmbaum=(on * (.030 * w('grasland') * ramp(B, .05, .35) + .05 * w('steinwald') * ramp(B, -.1, .2)) * ramp(q['L'], 40, 90), (.55, 1.45)),
        trommelbaum=(on * (.012 * w('grasland') * ramp(B, .05, .35) + .09 * w('steinwald') * ramp(B, .2, -.1)) * ramp(q['L'], 40, 90), (.6, 1.35)),
        segel=(on * .04 * w('himmel'), (.5, 1.4)),
        spulenbaum=((q['h'] > .05) * (q['g'] < .6) * (.075 * w('moor') + .03 * w('himmel')), (.40, 1.65)),
        nadelwaage=(on * .13 * w('wueste') * ramp(B, -.05, .25), (.6, 1.5)),
        perlenstab=(dry(q, .35, .85) * .22 * w('gebirge') * ramp(q['h'], 70, 45) * ramp(B, -.2, .2), (.5, 1.5)),
        bogenlaeufer=((q['h'] > -.8) * (q['h'] < .9) * (q['L'] < 45) * warm * ramp(A, -.05, .2) * .34 + .05 * w('moor') * (q['h'] < .1) * (q['h'] > -.9), (.45, 1.5)),
        rutenholz2=(on * .02 * w('grasland') * ramp(B, .3, .5), (.7, 1.1)),
        jakob=(on * .13 * w('glut') * ramp(q['h'], 80, 40) * ramp(B, -.1, .3), (.7, 1.4)),
        tonteller=(on * (.10 * w('eis') * ramp(B, 0, .35) + .06 * w('kristall') * ramp(B, .1, -.2)), (.6, 1.15))))
    # boulders at the foot of slopes and scattered
    q = sites(6.0, 2)
    w, n = q['w'], q['n']
    B = n(1 / 30, 2, 5)
    foot = ramp(q['g'], .35, .8) * ramp(q['g'], 1.6, 1.0)
    shore = (np.abs(q['h']) < .8) * (np.abs(q['L']) < 45)
    land = (q['h'] > -.6) & (q['sd'] > -1.5)
    p = land * (.012 + .13 * foot + .07 * ramp(B, .25, .5) + .10 * w('gebirge') * ramp(B, -.1, .3) + .16 * shore * ramp(B, -.1, .3)) * (w('eis') < .5) * (w('moor') < .6) * (w('kristall') < .6)
    p = p + (q['L'] < 0) * (q['h'] < -1) * .03 * (1 - w('riff'))
    choose(q, dict(fels_block1=(p * .5, (.3, 1.25)), fels_block2=(p * .5, (.3, 1.25)), obsidian=(land * .10 * w('glut') * ramp(B, -.1, .3), (.6, 1.5)),
                   scheibe1=(land * .34 * w('eis') * ramp(B, .06, .26) * (q['g'] < .4), (.35, 1.5)), scheibe2=(land * .10 * w('eis') * ramp(B, -.12, .10) * (q['g'] < .5), (.5, 1.6)), wismut1=(land * (.10 * w('kristall') * ramp(B, .12, .30) + .004 * w('himmel')) * (q['g'] < .4), (.6, 2.2)),
                   wismut2=(land * .34 * w('kristall') * ramp(np.abs((magnetisch(q['P'] / R)[0] / 34) % 1 - .5), .34, .44) * ramp(n(1 / 90, 2, 6), -.15, .15) * (q['g'] < .5), (1.0, 2.6)), riffblock=(sea(q, -16, -2.6) * .03 * w('riff'), (.6, 1.4))))
    # big stones, each with its own spacing
    q = sites(17, 3)
    w, n = q['w'], q['n']
    B, ok = n(1 / 70, 2, 7), (q['h'] > .8) & (q['sd'] > 6)
    choose(q, dict(fels_platte=(ok * (q['g'] < .5) * .035 * (w('grasland') + w('gebirge')), (.7, 1.3)),
                   basalt=((q['h'] > -1.2) * (q['h'] < 1.4) * (np.abs(q['L']) < 40) * (w('eis') < .3) * .13 * ramp(B, .1, .3) + ok * .05 * w('glut'), (.7, 1.4)),
                   raucher=(sea(q, -110, -46) * .16 * w('tief') * ramp(B, .0, .3) + sea(q, -110, -8) * .30 * (q['x'] > 10) * (q['x'] < 24) * (q['L'] < -60), (.8, 1.8)),
                   sinterkegel=(ok * .05 * w('kristall') * (q['g'] < .5), (.7, 1.4))))
    # what the field builds: ribs of stone in rows along the magnetic equator, combs of black needles in the sand, a few great nests of loops
    q = sites(8.5, 4)
    w = q['w']
    v, lam = magnetisch(q['P'] / R)
    reihe = np.abs((v / 46 + .5) % 1 - .5) * 46
    ok = (q['h'] > .8) & (q['sd'] > 9) & (q['g'] < .6)
    choose(q, dict(rippe1=(ok * w('steinwald') * (reihe < 2.6) * .95 * ramp(np.sin(np.floor(v / 46 + .5) * 2.4 + lam * 21), -.35, .1), (.55, 1.25)),
                   rippe2=(ok * (.030 * w('steinwald') + .008 * w('himmel') + .004 * w('moor')), (.4, .9))))
    q = sites(7.0, 5)
    w = q['w']
    kamm = strich(q['P'] / R, 1 / 26, 2, 71, .10)
    ok = (q['h'] > .8) & (q['sd'] > 5) & (q['g'] < .8)
    choose(q, dict(spangrat=(ok * .55 * w('wueste') * ramp(np.abs(kamm - .22), .055, .02) * ramp(q['n'](1 / 90, 2, 21), -.25, .1), (.55, 1.5))))
    q = sites(150, 7)
    w = q['w']
    ok = (q['h'] > 1.5) & (q['sd'] > 40) & (q['g'] < .25) & (q['L'] > 40)
    choose(q, dict(feldbogen=(ok * (.10 * w('grasland') + .22 * w('wueste') + .30 * w('steinwald') + .12 * w('himmel') + .16 * w('moor') + .16 * w('eis')) * (away(q['P'] / R, dir_(19.6, -2.0)) > 110), (.55, 1.15))))
    # undergrowth
    q = sites(2.5, 6)
    w, n = q['w'], q['n']
    A, B, on = n(1 / 24, 3, 11), n(1 / 9, 2, 12), dry(q, .15, .8)
    C = n(1 / 16, 2, 13)
    riff = sea(q, -22, -1.6) * w('riff') * ramp(C, -.35, .1)
    kante = sea(q, -22, -1.6) * w('riff') * (np.abs(q['lab'] - .44) < .20)      # the upper edge of the walls
    reed = ((q['h'] > -.65) & (q['h'] < .02) & (q['L'] < 60) & (w('eis') < .2) & (w('glut') < .2) & (w('kristall') < .4)) * ramp(A, .05, .25) + ((q['sd'] > -1.6) & (q['sd'] < 1.0) & ~q['hot'] & (q['h'] > 1)) * ramp(A, -.1, .2) * .7
    choose(q, dict(
        laternenschilf=(reed * .75, (.55, 1.1)),
        uhrfeder=(dry(q, .15, 1.05) * (.34 * w('wald') * ramp(A, -.40, .10) + (.30 * w('himmel') + .26 * w('moor')) * ramp(A, -.15, .25) + .03 * w('grasland') + .012 * w('gebirge') + .03 * w('steinwald')), (.55, 1.9)),
        polsterstern=(on * (.24 * w('gebirge') * ramp(q['h'], 80, 55) + .03 * w('wald') + .15 * w('moor') + .10 * w('steinwald')) * ramp(B, -.1, .3), (.6, 1.8)),
        silberfarn2=(riff * .34 * ramp(B, -.3, .2) * (q['lab'] < -.5) + sea(q, -30, -2) * .02, (.5, 1.7)), stachelball=(riff * .15 * ramp(B, .25, -.1) * (q['lab'] > .6) + sea(q, -60, -3) * .012, (.16, 1.0)),
        anemone=(kante * .85, (.5, 1.1)),
        seegras=(sea(q, -9, -1.2) * (w('eis') < .2) * ramp(A, .0, .25) * (.55 - .3 * w('riff')), (.6, 1.3)),
        leuchtlilie=(sea(q, -110, -26) * (.16 * w('tief') + .03) * ramp(A, 0, .3) + sea(q, -110, -7) * .8 * (np.abs(q['rand']) < 1.9) * ramp(A, -.35, -.1), (.6, 1.6))))
    # No place without something to walk to: wherever nothing tall stands within some thirty metres, one big thing that suits the land, with company at its feet.
    K = 8
    voll = np.zeros(((N - 1) // K + 1,) * 2, bool)
    for kind in 'ringbaum harfe segel spulenbaum filmbaum trommelbaum silberfarn1 oelkrone1 kugelkette nadelwaage perlenstab bogenlaeufer jakob tonteller scheibe1 scheibe2 wismut2 riffblock basalt raucher sinterkegel rippe1 rippe2 feldbogen'.split():
        for a in found.get(kind, []):
            u, v = (a[:, :2] * (N - 1) / 65535 / K).astype(int).T
            voll[v, u] = True
    q = sites(19, 15)
    w = q['w']
    q['ok'] &= (q['g'] < .95) & (q['sd'] > 5)
    trocken, nass = q['h'] > .5, (q['L'] < 0) & (q['h'] < -3)
    mal = {k: w(k) for k in ('grasland', 'wald', 'gebirge', 'wueste', 'himmel', 'moor', 'glut', 'eis', 'kristall', 'steinwald', 'riff', 'tief')}
    wer = dict(                                                # kind -> (where, smallest and largest share of its scale, company)
        trommelbaum=(trocken * mal['grasland'], (.5, 1), ('uhrfeder', 'rutenholz2')), filmbaum=(trocken * .9 * (mal['grasland'] + mal['steinwald']), (.5, 1), ('uhrfeder', 'polsterstern')),
        ringbaum=(trocken * mal['wald'], (.4, 1), ('uhrfeder', 'polsterstern')), perlenstab=(trocken * mal['gebirge'] * (q['h'] < 95), (.5, 1), ('polsterstern', 'fels_block1')),
        nadelwaage=(trocken * mal['wueste'], (.5, 1), ('spangrat', 'fels_block2')), segel=(trocken * mal['himmel'], (.5, 1), ('uhrfeder', 'harfe')), spulenbaum=((q['h'] > .05) * mal['moor'], (.4, 1), ('polsterstern', 'uhrfeder')),
        oelkrone1=((q['h'] < -.42) * mal['moor'], (.3, .9), ('oelkrone2',)), jakob=(trocken * mal['glut'] * (q['h'] < 90) * .8, (.4, 1), ('obsidian',)), basalt=(trocken * mal['glut'] * .7, (.2, .9), ('obsidian', 'jakob')),
        scheibe1=(trocken * mal['eis'] * (q['g'] < .5), (.3, 1), ('scheibe2',)), tonteller=(trocken * mal['eis'] * .8, (.4, 1), ('tonteller', 'scheibe2')), wismut2=(trocken * mal['kristall'] * (q['g'] < .5), (.6, 1), ('wismut2',)), sinterkegel=(trocken * mal['kristall'] * .6, (.4, 1), ('tonteller', 'wismut2')),
        rippe2=(trocken * mal['steinwald'], (.3, 1), ('polsterstern', 'uhrfeder')), bogenlaeufer=((q['h'] > -.6) * (np.abs(q['L']) < 60) * .5 * (mal['eis'] < .3), (.4, 1), ('bogenlaeufer',)),
        silberfarn1=(nass * (q['h'] > -40) * (.4 + mal['riff']) * (mal['eis'] < .3), (.4, 1), ('silberfarn2', 'stachelball')), raucher=((q['h'] < -38) * (.35 + mal['tief']), (.3, 1), ('leuchtlilie', 'stachelball')))
    rand_ = np.random.default_rng(900 + face)
    P = np.stack([np.where(q['ok'], k[0], 0) for k in wer.values()]) + 1e-9
    P *= rand_.uniform(.5, 1, P.shape)                         # the best suited, with some chance
    beste, gut, neu = P.argmax(0), P.max(0) > .12, 0

    def setz(kind, u, v, gr):
        a, b = min(N - 1, round(u)), min(N - 1, round(v))
        found.setdefault(kind, []).append(np.array([[u * 65535 / (N - 1), v * 65535 / (N - 1), np.floor(min(.999, max(0, gr)) * 255) * 256 + rand_.integers(255)]]))
    for i in rand_.permutation(np.flatnonzero(gut)):
        u, v = q['u'][i], q['v'][i]
        a, b, c = int(u / K), int(v / K), 3
        if voll[max(0, b - c):b + c + 1, max(0, a - c):a + c + 1].any():
            continue
        voll[b, a] = True
        kind, (_, (g0, g1), freunde) = list(wer.items())[beste[i]]
        setz(kind, u, v, rand_.uniform(g0, g1))
        neu += 1
        for k in range(rand_.integers(3, 8)):
            t, r = rand_.uniform(0, tau), rand_.uniform(3.2, 11)
            x, y = u + r * cos(t), v + r * sin(t)
            if 1 < x < N - 2 and 1 < y < N - 2 and slope[round(y), round(x)] < .8 and sd[round(y), round(x)] > 2 and (h[round(y), round(x)] > .3) == (h[round(v), round(u)] > .3):
                setz(freunde[k % len(freunde)], x, y, rand_.uniform(0, .75))
    say('landmarks', face, neu)
    for kind, parts in found.items():
        a = np.concatenate(parts)
        a = np.minimum(a, 65535).astype(np.uint16)
        cell = (a[:, 1].astype(int) * CELLS >> 16) * CELLS + (a[:, 0].astype(int) * CELLS >> 16)
        o = np.argsort(cell, kind='stable')
        np.savez(OUT / f'teil_{kind}_{face}.npz', a=a[o], n=np.bincount(cell, minlength=CELLS * CELLS), s=np.array(SCALE[kind], F))
    say('items', face, {k: sum(len(q) for q in v) for k, v in found.items()})


# ---------------------------------------------------------------- everything together
def zusammen():
    rng = np.random.default_rng(77)
    kinds, blob, at = {}, [], 0
    for kind in sorted({p.name[5:-6] for p in OUT.glob('teil_*.npz')}):
        parts = [np.load(OUT / f'teil_{kind}_{i}.npz') if (OUT / f'teil_{kind}_{i}.npz').exists() else None for i in range(6)]
        n = np.concatenate([p['n'] if p is not None else np.zeros(CELLS * CELLS, int) for p in parts])
        a = np.concatenate([p['a'] for p in parts if p is not None])
        kinds[kind] = dict(at=at, count=len(a), scale=[float(q) for q in next(p['s'] for p in parts if p is not None)])
        blob += [np.concatenate([[0], np.cumsum(n)]).astype('<u4').tobytes(), a.astype('<u2').tobytes()]
        pad = -len(blob[-1]) % 4
        blob.append(b'\0' * pad)
        at += len(blob[-3]) + len(blob[-2]) + pad
    (OUT / 'gegenstaende.bin').write_bytes(b''.join(blob))
    say({k: v['count'] for k, v in kinds.items()})
    # Floating mountains: a belt around the whole planet, exactly over the magnetic equator, with swarms and gaps.
    berge = []
    for i in range(30000):
        big = len(berge) < 64
        a, s = rng.uniform(0, tau), rng.uniform(.70, 1.35) if big else rng.uniform(.22, .62)
        if noise(np.array([[cos(a), sin(a), 0]], F), 2.2, 2, seed=91)[0] < rng.uniform(-.5, .25):
            continue
        v, y = rng.normal(0, 52 if big else 78), rng.uniform(66, 128) if big else rng.uniform(48, 170)
        c = MAG_O * cos(a) + MAG_N * sin(a) + MAG * v / R
        c /= np.linalg.norm(c)
        p = c * (R + y)
        if all(np.linalg.norm(p - q[1]) > 31 * (s + q[2]) for q in berge):
            berge.append((c, p, s, y, 1 + int(rng.integers(3)), rng.uniform(0, tau)))
        if len(berge) == 170:
            break
    # The belt moves: every mountain must clear all the land on its circle (30 m at most), and near the ridge its plateau too.
    tief = {1: 58, 2: 38, 3: 74}
    hoch = lambda c, s, y, m: max(y, 36 + tief[m] * s, STEG['hoch'] + 16 + tief[m] * s if float(np.arcsin(c @ MAG)) * R < STEG['v'] + 45 + 30 * s else 0)
    berge = [(c, p, s, hoch(c, s, y, m), m, q) for c, p, s, y, m, q in berge]
    weit, rand = faehre()
    for i in range(7):                                         # the small ones come by about every nine minutes
        a, phi = STEG['a'] - .30 + i * tau / 7, STEG['v'] / R
        c = (MAG_O * cos(a) + MAG_N * sin(a)) * cos(phi) + MAG * sin(phi)
        x = np.cross((0, 1, 0), c)
        x /= np.linalg.norm(x)
        z, e = np.cross(x, c), np.cross(c, MAG)                # ez must look away from the magnetic north pole
        e /= np.linalg.norm(e)
        q = np.arctan2(-(e @ z), e @ x)
        if (x * np.sin(q) + z * np.cos(q)) @ MAG > 0:
            q += pi
        berge.append((c, c, STEG['s'], STEG['hoch'] + .15 - rand, STEG['m'], q))
    ort = lambda v: ((MAG_O * cos(STEG['a']) + MAG_N * sin(STEG['a'])) * cos(v / R) + MAG * sin(v / R)).tolist()
    steg_ = dict(kante=ort(STEG['v'] - weit - 3), ziel=ort(STEG['v'] - 2), ankunft=.30)
    unit = lambda v: [round(float(q), 6) for q in v / np.linalg.norm(v)]
    schwebe = [dict(d=unit(c), y=round(float(y), 1), s=round(float(s), 3), m=m, rot=round(float(q), 4)) for c, p, s, y, m, q in berge]
    # Herds: places where a kind likes to live.
    want = dict(nordling=('grasland', 24, 4), kreisel=('wald', 26, 4), kettling=('gebirge', 26, 4), reifling=('grasland', 22, 6), sandschreiber=('wueste', 18, 2), angler=('kueste', 26, 3), straehne=(None, 60, 5), spanschwarm=('wald', 22, 1),
                blaetterer=('eis', 20, 3), bogenreiter=('glut', 18, 6), stapfer=('moor', 24, 4), ringauge=('himmel', 26, 2), nadelschwarm=('riff', 26, 1), tiefenreif=('tief', 14, 1))
    more = dict(spanschwarm=('moor', 16, 1), spanschwarm2=('wueste', 12, 1), reifling=('steinwald', 12, 5), stapfer=('steinwald', 8, 3), nadelschwarm=('see', 22, 1), nordling=('steinwald', 6, 3), ringauge=('steinwald', 8, 2), spanschwarm3=('himmel', 14, 1), spanschwarm4=('grasland', 10, 1))
    herden = []
    viel = dict(blaetterer=('eis', 130, 4), reifling=('eis', 80, 5), stapfer=('eis', 90, 3), nordling3=('eis', 80, 3), kettling=('kristall', 44, 4), kreisel=('kristall', 34, 3), stapfer6=('kristall', 30, 2), stapfer2=('glut', 36, 3), kettling2=('glut', 36, 4), nordling=('wueste', 36, 3), stapfer3=('wueste', 26, 3),
                angler=('kueste', 40, 4), kreisel2=('steinwald', 34, 3), kettling3=('steinwald', 24, 4), kreisel3=('himmel', 28, 3), stapfer4=('grasland', 26, 3), nordling2=('himmel', 24, 3), ringauge=('kristall', 16, 2), ringauge2=('eis', 34, 2), kreisel4=('grasland', 18, 3), nordling4=('gebirge', 18, 3), stapfer5=('wald', 20, 3))
    # the same animals in every land, so that wherever one stands something walks within sight
    # and half as many again, so that one meets something at every second look; the first three lists stay as they are, pictures and films count on their order
    noch = {k: (w0, int(c * 1.45), s) for k, (w0, c, s) in viel.items() if not k.startswith('angler')} | dict(straehne=(None, 120, 4))
    for group in () if HERDEN else (want, more, viel, noch):
        da = np.array([h['d'] for h in herden] or [(9, 0, 0)])
        for kind, (where, count, size) in group.items():
            kind = kind.rstrip('23456')
            got = []
            for _ in range(40):
                d = rng.normal(size=(3000, 3))
                d = (d / np.linalg.norm(d, axis=1, keepdims=True)).astype(F)
                f = fields(d)
                h = relief(d, f)
                L = f[:, 0]
                w = (lambda k: w_(f, k) if k in LAND or k == 'eis' else f[:, RIFF] if k == 'riff' else f[:, TIEF])
                a, b = np.array(d), 2.5 / R
                t1 = np.cross(d, (.3, .8, .5))
                t1 /= np.linalg.norm(t1, axis=1, keepdims=True)
                t2 = np.cross(d, t1)
                flat = np.max([np.abs(relief((q := (d + t * 7 / R).astype(F)), fields(q)) - h) for t in (t1, -t1, t2, -t2)], 0) / 7
                if where is None:
                    ok = L > -160
                elif where == 'kueste':
                    ok = (h > -.55) & (h < -.15) & (np.abs(L) < 60) & (w('eis') < .1) & (flat < .25)
                elif where in SEA:
                    ok = (w(where) > .8) & (h < (-5 if where == 'riff' else -26))
                elif where == 'see':
                    ok = (L < -40) & (h < -6) & (f[:, RIFF] < .3)
                else:
                    ok = (w(where) > .8) & (h > (.5 if where != 'moor' else .15)) & (flat < .28) & (L > 40)
                for q, z in zip(d[ok], h[ok]):
                    if len(got) < count and all(away(q, g) > 85 for g, _ in got) and (group is not noch or float((da @ q).max()) < cos(34 / R)) and all(away(q, s['p']).min() > 16 for s in streams().values()):
                        got.append((q, z))
                if len(got) >= count:
                    break
            neu = [dict(kind=kind, d=unit(q), n=max(1, int(round(size * rng.uniform(.6, 1.3)))), y=round(float(z), 2), seed=int(rng.integers(1e6))) for q, z in got]
            if group in (viel, noch) and kind not in ('blaetterer', 'angler', 'straehne'):      # every second herd out there is one of giants: a pair, two to three times as tall
                for t in neu[::2]:
                    t.update(g=round(float(rng.uniform(1.9, 2.8)), 2), n=min(2, t['n']))
            herden += neu
    bo, frei = boegen(), []
    herden = [dict(h) for h in HERDEN] or herden
    def rauh(b):                                               # how rough the way home is between the two vents
        p, q = vec(b[:3]), vec(b[3:6])
        c = np.cross(p, q)
        c /= np.linalg.norm(c)
        d = np.array([p * (1 - k) + q * k + c * s / R for k in (-.15, 0, .15, .3, .45, .6, .75, .9, 1.05) for s in (-3.5, 0, 3.5)], F)
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        return float(np.std(relief(d, fields(d))))
    for b in sorted((b for b in bo if not b[10] and 5.5 < b[6] < 33), key=rauh):      # the riders live at arches of middle size on even ground
        m = unit(vec(b[:3]) + vec(b[3:6]))
        if all(away(vec(m), vec(q[0])) > 30 for q in frei):
            frei.append((m, b))
    reiter = [h for h in herden if h['kind'] == 'bogenreiter']
    for h, (m, b) in zip(reiter, frei):
        h.update(d=m, y=round(float(relief(vec(m)[None].astype(F), fields(vec(m)[None].astype(F)))[0]), 2))
    herden = [h for h in herden if h not in reiter[len(frei):]]
    herden = [h for h in herden if (h['kind'], h['seed']) not in SCHLECHT]
    if not HERDEN:
        reviere(herden)
    say('herds', len(herden), 'riders', len(frei))
    fl = {k: dict(p=[[round(float(q), 6) for q in p] for p in s['p'][::2]], level=[round(float(q), 2) for q in s['level'][::2]], w=[round(float(q), 2) for q in s['w'][::2]], hot=s['hot']) for k, s in streams().items()}
    json.dump(dict(R=R, N=N, M=M, cells=CELLS, hmin=HMIN, hstep=HSTEP, faces=FACES, biome=BIO, ground=GROUND, items=kinds, schwebe=schwebe, steg=steg_, boegen=bo, herden=herden, fluss=fl,
                   seen={k: dict(d=unit(c), level=l, r=r) for k, (c, l, r) in SEEN.items()}, krater=dict(d=unit(VULKAN), level=KRATER - 1.6, r=36.0),
                   mitte={k: unit(dir_(la, lo)) for k, (la, lo, r) in {**LAND, **SEA}.items()}, fabrik=unit(ORTE['fabrik'][0]), stand=ORTE['fabrik'][3]), open(OUT / 'planet.json', 'w'))
    say('planet.json')
    kronen_dazu()


def kronen(herden):
    """The frozen fields stand in the ice, wide apart and off the rounds of the herds; own random numbers, so that nothing else moves."""
    wo, weit = np.array([h['d'] for h in herden]), np.array([(22 if h['kind'] == 'nordling' else 8) * h.get('g', 1) + 5 for h in herden])
    rng, got = np.random.default_rng(83), []
    fl = np.concatenate([s['p'] for s in streams().values()])
    for _ in range(60):
        d = rng.normal(size=(6000, 3))
        d = (d / np.linalg.norm(d, axis=1, keepdims=True)).astype(F)
        f = fields(d)
        h = relief(d, f)
        t1 = np.cross(d, (.3, .8, .5))
        t1 /= np.linalg.norm(t1, axis=1, keepdims=True)
        t2 = np.cross(d, t1)
        flat = np.max([np.abs(relief((q := (d + t * 4 / R).astype(F)), fields(q)) - h) for t in (t1, -t1, t2, -t2)], 0) / 4
        ok = (w_(f, 'eis') > .75) & (h > 1) & (flat < .42) & (f[:, 0] > 12)
        for q in d[ok]:
            if (not got or away(np.array(got), q).min() > 46) and away(fl, q).min() > 14 and (away(wo, q) > weit).all():
                got.append(q)
    q, teile, zahl = np.array(got), [], []
    M_ = np.array([np.array(f, float) for f in FACES])          # face -> its two axes and its middle
    face = np.argmax(q @ M_[:, 2].T, 1)
    for i in range(6):
        p = q[face == i]
        w = p @ M_[i, 2]
        a = np.stack([(np.arctan(p @ M_[i, k] / w) / (pi / 2) + .5) * 65535 for k in (0, 1)] + [np.floor(rng.uniform(0, .999, len(p)) * 255) * 256 + rng.integers(255, size=len(p))], 1).astype(np.uint16)
        cell = (a[:, 1].astype(int) * CELLS >> 16) * CELLS + (a[:, 0].astype(int) * CELLS >> 16)
        o = np.argsort(cell, kind='stable')
        teile.append(a[o])
        zahl.append(np.bincount(cell, minlength=CELLS * CELLS))
    return np.concatenate(teile), np.concatenate(zahl), (.62, 1.15)


def kronen_dazu():
    """Adds them to a finished planet: only the list of things and planet.json change."""
    j = json.loads((OUT / 'planet.json').read_text('utf8'))
    blob = (OUT / 'gegenstaende.bin').read_bytes()
    if 'reifkrone' in j['items']:
        blob = blob[:j['items'].pop('reifkrone')['at']]
    a, n, s = kronen(j['herden'])
    j['items']['reifkrone'] = dict(at=len(blob), count=len(a), scale=list(s))
    neu = np.concatenate([[0], np.cumsum(n)]).astype('<u4').tobytes() + a.astype('<u2').tobytes()
    (OUT / 'gegenstaende.bin').write_bytes(blob + neu + b'\0' * (-len(neu) % 4))
    (OUT / 'planet.json').write_text(json.dumps(j), 'utf8')
    say('reifkronen', len(a))


def boegen():
    """Arches of molten iron over the glow field, always along the field: rows of them like over sun spots, one great row over the crater, and black frozen ones between.
    [start, end, height, half width, phase, lean, kind]; kind 0 = liquid, 1 = frozen, 2 = frozen and broken."""
    rng, out, orte = np.random.default_rng(78), [], []
    unit = lambda v: v / np.linalg.norm(v)
    hoehe = lambda d: float(relief((q := np.array([d], F)), fields(q))[0])
    fluss = np.concatenate([s['p'] for s in streams().values() if s['hot']])

    def reihe(c, n, lang, abstand, hoch, dick, art, frei=1.5):
        c = unit(vec(c))
        f = unit(MAG - c * (c @ MAG)) * (-1 if c @ MAG > 0 else 1)
        e, ph, got = np.cross(c, f), rng.uniform(), []
        for i in range(n):
            u, l = (i - (n - 1) / 2) * abstand, lang * (1 - .45 * abs(2 * i / max(n - 1, 1) - 1) ** 2) * rng.uniform(.9, 1.1)
            a, b = (unit(c * R + e * (u + rng.uniform(-.6, .6)) + f * l * k) for k in (-.5, .5))
            ha, hb, H = hoehe(a), hoehe(b), l * hoch * rng.uniform(.88, 1.12)
            mitte = [hoehe(unit(a * (1 - k) + b * k)) - ha * (1 - k) - hb * k for k in (.2, .35, .5, .65, .8)]
            if min(ha, hb) < 1.2 or max(mitte) > .45 * H or min(away(fluss, a).min(), away(fluss, b).min()) < frei + 3:
                continue
            got.append([*(round(float(q), 6) for q in (*a, *b)), round(H, 2), round(dick * rng.uniform(.8, 1.2) * (l / lang) ** .5, 3), round((ph + i * .012) % 1, 4), round(float(rng.uniform(-.16, .16)), 3), art if art < 2 else int(rng.integers(1, 3))])
        return got
    out += reihe(VULKAN, 9, 112, 9.4, .84, 2.1, 0, -99)
    for _ in range(6000):
        q = rng.normal(size=3) * 330 / R * rng.uniform(.2, 1)
        c = unit(vec(dir_(*LAND['glut'][:2])) + q)
        f = fields(np.array([c], F))
        k, art = away(c[None], VULKAN)[0], 2 if len(orte) % 3 == 2 else 0
        if w_(f, 'glut')[0] < .85 or k < 105 or hoehe(c) < 2 or any(away(c[None], o)[0] < 62 for o in orte):
            continue
        got = reihe(c, int(rng.integers(3, 7)), rng.uniform(15, 44), rng.uniform(4, 6.5), rng.uniform(.55, .8), rng.uniform(.26, .5), art)
        if len(got) > 1:
            orte.append(c)
            out += got
        if len(orte) == 26:
            break
    say('boegen', len(out), len(orte))
    return out


def karte():
    """Small map of the whole planet for checking: longitude to the right, latitude up."""
    from koerper import store
    lat, lon = np.meshgrid(np.linspace(-89.5, 89.5, 360), np.linspace(-180, 180, 720), indexing='ij')
    a, o = np.radians(lat), np.radians(lon)
    d = np.stack([np.cos(a) * np.sin(o), np.sin(a), np.cos(a) * np.cos(o)], -1).astype(F)
    f = fields(d)
    h = relief(d, f)
    tone = dict(grasland='#7d8a3f', wald='#3f5a2c', gebirge='#8d8a80', wueste='#cf9d66', himmel='#3f8a5a', moor='#55523a', glut='#3a2e2c', kristall='#d8d2c6', steinwald='#9aa56a', eis='#e8eef4')
    c = sum(w_(f, k)[..., None] * hexrgb(v) for k, v in tone.items())
    c = c * np.clip(.75 + .012 * h, .5, 1.5)[..., None]
    sea = mix(hexrgb('#2f9aa0'), hexrgb('#062038'), ramp(-h, 1, 50))
    sea = mix(sea, hexrgb('#59c9b0'), f[..., RIFF])
    c = np.where((h < 0)[..., None], sea, c)
    for s in streams().values():
        for p in s['p'][::3]:
            j, i = int((np.degrees(np.arcsin(p[1])) + 89.5) / 179 * 359), int((np.degrees(np.arctan2(p[0], p[2])) + 180) / 360 * 719)
            c[j, i] = (1, .2, 0) if s['hot'] else (.1, .4, 1)
    store('../out/karte', np.clip(c, 0, 1) ** (1 / 2.2))
    say('karte', {k: round(float((w_(f, k) > .5)[h > 0].mean()), 3) for k in tone}, 'land', round(float((np.cos(a) * (h > 0)).sum() / np.cos(a).sum()), 3))


REVIER = dict(nordling=22, reifling=15, blaetterer=17, kettling=12, kreisel=10, stapfer=11, sandschreiber=13)      # metres that a herd on land needs around its middle


def reviere(herden):
    """Marks every herd that would walk through an earlier one.  They stay in the list, for pictures and films count on its order."""
    da = []
    for h in herden:
        h.pop('weg', None)
        if h['kind'] in REVIER:
            r = REVIER[h['kind']]
            if any(sum((a - b) ** 2 for a, b in zip(h['d'], d)) * R * R < (.7 * (r + s)) ** 2 for d, s in da):
                h['weg'] = 1
            else:
                da.append((h['d'], r))


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    what = sys.argv[sys.argv.index('--') + 1:]
    seite(int(what[1])) if what[0] == 'seite' else dict(zusammen=zusammen, karte=karte, kronen=kronen_dazu)[what[0]]()
