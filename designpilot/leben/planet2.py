"""The second planet: soft land under two lights.  Same method and files as planet.py, own regions, relief, rivers and life.
planet2.py -- seite 0..5 | zusammen | karte      Axes: y = north pole; longitude 0 on the equator looks straight up at the first planet (the anchor)."""
import json
import sys
from itertools import chain
from math import cos, pi, radians, sin, tau
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
import planet as p1
from koerper import F, HERE, mix, noise, ramp, say, vec

TEILE = HERE / 'out' / 'teile2'                                   # the lists of the six faces, kept to put them together again
R, N, M, CELLS = 1630.0, 2561, 1281, 40
HMIN, HSTEP, OUT = -90.0, .005, HERE / 'planet2'
for k, v in dict(R=R, N=N, M=M, CELLS=CELLS, HMIN=HMIN, HSTEP=HSTEP, OUT=OUT).items():
    setattr(p1, k, v)
from planet import FACES, away, curve3, dir_, finer, grid, near_streams

ANKER = dir_(0, 0)
LAND = dict(anger=(0, 0, 660), forst=(24, 38, 570), hochland=(44, -20, 610), marsch=(-26, -30, 480), steppe=(-14, 66, 540), heide=(8, 168, 660))
BIO = [*LAND, 'firn', 'kueste', 'lagune', 'see']
ID = {k: i for i, k in enumerate(BIO)}
GROUND = ['wiese', 'lichtgras', 'waldboden', 'moos', 'erde', 'steppe', 'strand', 'kies', 'geroell', 'fels', 'schnee', 'eis', 'marsch', 'heide', 'grund', 'schlick']
G = {k: i for i, k in enumerate(GROUND)}
FL, FLAG = len(LAND) + 1, len(LAND) + 2                          # place of the ice and of the lagoon in the field stack
PLATZ = dict(anker=(ANKER, 46, 150, 7.0), fabrik=(dir_(3.6, 5.2), 26, 70, 6.6))
SEEN = dict(obersee=(dir_(46.0, -14.0), 34.0, 46.0), spiegel=(dir_(36.5, -27.5), 22.0, 34.0), auge=(dir_(-3.5, -7.5), 5.2, 30.0), sternsee=(dir_(12.0, 158.0), 6.0, 52.0))
FLUSS = dict(schwester=[(43.2, -12.6), (38, -11), (32, -7.5), (25, -9), (18, -12), (11, -10.5), (5, -13), (-3, -15), (-10, -19), (-17, -24), (-23, -30), (-29, -37)],
             angerbach=[(13, 13), (8, 9), (3, 10.5), (-3, 9), (-8, 5), (-13, 2), (-18, -3), (-25, -8)],
             waldbach=[(33, 45), (29, 40), (25, 35), (20, 33), (15, 28), (9, 30), (3, 34), (-3, 38)],
             sternbach=[(20, 176), (14, 171), (8, 172), (1, 177), (-6, 175), (-13, 178)])
p1.FLUSS, p1.LAVA = FLUSS, {}


def fields(d):
    """Signed distance to the coast, one weight per region, the lagoon."""
    P = d * R
    own = [r - away(d, dir_(la, lo)) + 190 * noise(P, 1 / 340, 5, seed=i + 101) for i, (la, lo, r) in enumerate(LAND.values())]
    ice = np.maximum(440 - away(d, (0, 1, 0)), 470 - away(d, (0, -1, 0))) + 90 * noise(P, 1 / 260, 4, seed=120)
    land = own + [ice]
    k = 30.0
    L = k * np.log(np.sum([np.exp(np.clip(q / k, -20, 30)) for q in land], 0) + 1e-9) - 6
    L = np.maximum(L, (noise(P, 1 / 210, 4, seed=133) - .46) * 330)
    s = np.stack(own + [ice + 30], -1) / 30
    w = np.exp(s - s.max(-1, keepdims=True))
    w /= w.sum(-1, keepdims=True)
    lag = ramp(620 - away(d, dir_(-34, 18)) + 120 * noise(P, 1 / 200, 3, seed=121), 0, 160)
    return np.concatenate([L[..., None], w, lag[..., None], np.full((*L.shape, 1), 9999, F)], -1).astype(F)


def wehen(P, von=.10, bis=.24):
    """Where the wind lays the snow down: long drifts across it, 0 bare to 1 deep."""
    return ramp(noise(P * vec(1, 2.2, 1), 1 / 62, 3, seed=401) + .5 * noise(P * vec(1, 2.6, 1), 1 / 17, 2, seed=402), von, bis)


def blank(P, slope):
    """Where the ground of the firn is bare ice, 0 to 1; the same rule as in cover()"""
    k = noise(P, 1 / 70, 3, seed=362) + .22 * noise(P, 1 / 9, 3, seed=361) + .10 * noise(P, 1 / 19, 4, seed=360)
    return ramp(k, -.08, -.16) * ramp(slope, .38, .20)


w_ = lambda f, k: f[..., 1 + (list(LAND) + ['firn']).index(k)]


def relief(d, f):
    """Height without rivers."""
    P = d * R
    n = lambda freq, o=1, s=0: noise(P, freq, o, seed=s + 300)
    L = f[..., 0]
    h = 1.7 * ramp(L, -4, 60) + .014 * np.clip(L, 0, 90)
    inner = ramp(L, 14, 150)
    acc = np.zeros_like(L)

    def region(k, g):
        w = w_(f, k)
        m = (w > .004) & (L > -2)
        if m.any():
            q = np.zeros_like(L)
            q[m] = g(P[m], d[m], L[m])
            acc[...] += w * q
    N3 = lambda p, fr, o=1, s=0: noise(p, fr, o, seed=s + 300)
    # The land under the sister is wide and soft: long swells, one behind the other in rings around the place where she stands overhead
    region('anger', lambda p, d, L: 5.5 + 4.6 * N3(p, 1 / 210, 3, 2) + 2.2 * np.cos(away(d, ANKER) / 158 * tau + 2.2 * N3(p, 1 / 260, 2, 3)) * ramp(away(d, ANKER), 60, 230) + .35 * N3(p, 1 / 24, 2, 4))
    region('forst', lambda p, d, L: 10 + 17 * N3(p, 1 / 190, 3, 5) + 5 * N3(p, 1 / 62, 2, 6) - 9 * np.exp(-(N3(p, 1 / 150, 2, 7) / .05) ** 2) + .5 * N3(p, 1 / 17, 2, 8))

    def berge(p, d, L):                                        # long ridges with wide valleys, steep towards the west
        x = 1 - np.abs(N3(p + 34 * np.stack([N3(p, 1 / 120, 2, 10), N3(p, 1 / 120, 2, 11), N3(p, 1 / 120, 2, 12)], -1), 1 / 330, 3, 13)) * 2.5
        g = np.clip(x, 0, 1) ** 2.3 * ramp(L, 60, 260)
        fein = 1 - np.abs(N3(p, 1 / 74, 4, 14)) * 1.9
        return 17 + 7 * N3(p, 1 / 200, 3, 15) + g * (92 + 26 * fein) + 7 * fein * ramp(g, .10, .4) + .5 * N3(p, 1 / 15, 2, 16)
    region('hochland', berge)
    region('marsch', lambda p, d, L: -2.35 + 1.9 * N3(p, 1 / 58, 3, 21) + .7 * N3(p, 1 / 17, 2, 22) + 2.2 * ramp(N3(p, 1 / 120, 2, 23), .12, .4))

    def tafeln(p, d, L):                                       # tables of stone, what is left of an older land
        t = N3(p, 1 / 165, 3, 25)
        r = .5 * N3(p, 1 / 30, 3, 26)
        return 5 + 3.5 * N3(p, 1 / 170, 2, 27) + (15 * ramp(t + .10 * r, .215, .262) + 13 * ramp(t + .10 * r, .335, .375)) * ramp(L, 60, 180) + 2.4 * ramp(t, .10, .22) + .4 * N3(p, 1 / 20, 2, 28)
    region('steppe', tafeln)
    region('heide', lambda p, d, L: 7 + 8 * N3(p, 1 / 230, 3, 31) + 3.2 * N3(p, 1 / 60, 3, 32) - 4.5 * ramp(N3(p, 1 / 44, 2, 33), .20, .42) + .4 * N3(p, 1 / 14, 2, 34))
    region('firn', lambda p, d, L: 9 + 13 * N3(p, 1 / 240, 3, 38) + 1.3 * np.sin((p @ vec(.8, .1, .6)) / 9 + 3 * N3(p, 1 / 70, 2, 39)) * .35 + 16 * np.clip(1 - np.abs(N3(p, 1 / 150, 3, 40)) * 3, 0, 1) ** 2 * ramp(L, 70, 220) + .55 * wehen(p) + .35 * N3(p, 1 / 12, 2, 41))
    h = h + acc * inner
    D = -L
    tief = -(.060 * np.clip(D, 0, 40) + 9 * ramp(D, 26, 160) + 30 * ramp(D, 190, 520)) + 6 * n(1 / 90, 4, 43) * ramp(D, 30, 130)
    tief = mix(tief, -3.4 + 2.3 * n(1 / 46, 3, 44) - 5 * ramp(n(1 / 110, 2, 45), .05, .4), f[..., FLAG] * ramp(D, 14, 70))      # the lagoon: shallow and light
    h = np.where(L < 0, np.minimum(h, 1.0) + tief, h)
    for c, r1, r2, lev in PLATZ.values():
        k = ramp(away(d, c) + 9 * n(1 / 40, 2, 50), r2, r1)
        h = h * (1 - k) + lev * k
    for c, lev, r1 in SEEN.values():
        q = away(d, c) * (1 + .16 * n(1 / 60, 2, 52)) + 6 * n(1 / 26, 3, 51)
        h = mix(h, lev + .7 + .045 * np.maximum(q - r1, 0), ramp(q, r1 + 90, r1 + 24))
        h = mix(h, lev - 5.5 * ramp(q, r1, r1 * .35) - .25, ramp(q, r1 + 3, r1 - 5))
    return h.astype(F)


p1.fields, p1.relief = fields, relief


def cover(P, f, h, slope, sd):
    """Weights of the sixteen grounds."""
    n = lambda freq, o=1, s=0: noise(P, freq, o, seed=s + 300)
    L, d = f[..., 0], P / R
    a, b, c = n(1 / 19, 4, 60), n(1 / 9, 3, 61), n(1 / 70, 3, 62)
    w = np.zeros((*h.shape, 16), F)

    def add(k, *mixes):
        q = np.zeros((*h.shape, 16), F)
        for g, m in mixes:
            m = np.clip(m, 0, 1) * np.ones_like(h)
            q *= (1 - m)[..., None]
            q[..., G[g]] += m
        w[...] += q * w_(f, k)[..., None]
    fels = ramp(slope + .20 * a, .78, 1.02)
    ring = ramp(np.cos(away(d, ANKER) / 79 * tau + 3.0 * c), .15, .75)      # bright grass and dark grass lie in rings around the anchor
    add('anger', ('wiese', 1), ('lichtgras', .92 * ring), ('moos', .6 * ramp(c, .22, .5)), ('erde', .5 * ramp(a + 1.2 * slope, .60, 1.0)), ('fels', fels))
    add('forst', ('waldboden', 1), ('moos', ramp(b + .8 * c, -.05, .30)), ('wiese', ramp(n(1 / 75, 2, 31), -.40, -.58)), ('fels', fels))
    add('hochland', ('wiese', 1), ('lichtgras', ramp(c, .0, .3)), ('geroell', ramp(slope + .34 * a + .0035 * (h - 60), .56, .78)), ('fels', ramp(slope + .24 * a, .74, .96)), ('schnee', ramp(h + 16 * a, 88, 102) * ramp(slope, 1.15, .8)))
    add('marsch', ('marsch', 1), ('moos', ramp(h + .5 * a, 1.0, 1.9)), ('wiese', ramp(h + .5 * a, 2.4, 3.6)))
    add('steppe', ('steppe', 1), ('erde', .8 * ramp(.35 * a - c, .06, .42)), ('lichtgras', .85 * ramp(c + .15 * a, .04, .42)), ('kies', ramp(slope, .3, .5)), ('fels', ramp(slope + .10 * a, .52, .72)))
    add('heide', ('heide', 1), ('moos', ramp(.35 * b - c, .10, .45)), ('geroell', .9 * ramp(.7 * a + .7 * slope + .35 * c, .30, .62)), ('fels', fels))
    # one order from the wet hollow to the dry knoll: ice, moss, pale grass, heath; scree lies round the snow, and only the snow goes where the wind wants it
    k = c + .22 * b + .10 * a
    rand = wehen(P, -.16, .06)                                     # round every drift the melting snow has washed the ground down to stones; no meadow touches it
    add('firn', ('moos', 1), ('lichtgras', .6 * ramp(k, -.02, .22)), ('heide', ramp(k, .06, .30)), ('geroell', np.maximum(ramp(.7 * a + .9 * slope, .26, .52), rand * ramp(.6 * a + .4 * b, -.30, .10))), ('fels', ramp(slope + .24 * a, .66, .9)), ('schnee', np.maximum(wehen(P), ramp(h + 10 * a, 26, 34)) * ramp(slope, 1.0, .7)), ('eis', ramp(k, -.13, -.21) * ramp(slope, .34, .16)))
    top = lambda g, m: (w.__imul__((1 - np.clip(m, 0, 1))[..., None]), w[..., G[g]].__iadd__(np.clip(m, 0, 1)))
    warm = 1 - w_(f, 'firn')
    top('strand', ramp(h + .55 * b + .3 * a, 1.75, 1.05) * ramp(L, 60, 34) * warm * (1 - w_(f, 'marsch') * ramp(h, -.5, .1)))
    top('kies', ramp(b + .6 * a, .28, .46) * ramp(h, 1.6, .5) * ramp(L, 60, 40) * warm * (1 - w_(f, 'marsch')) * .8)
    deep = ramp(-L, 4, 40)
    top('strand', deep * f[..., FLAG])
    top('grund', deep * (1 - f[..., FLAG]) * ramp(h, -1.5, -4))
    top('schlick', deep * np.maximum(ramp(h + 8 * a, -14, -26), .8 * ramp(a, .12, .34)))
    top('kies', ramp(sd + 1.1 * b, 2.6, .5))
    return w


def seite(face):
    d, lo = grid(face, N), grid(face, (N - 1) // 4 + 1)
    f = finer(fields(lo), N)
    say('fields', face)
    h = np.vstack([relief(d[i:i + 256], f[i:i + 256]) for i in range(0, N, 256)])
    sd, lev, wid, hot = near_streams(face, N, 60)
    k = ramp(sd, 56, 3.0)
    bank = lev + .40 + .075 * np.maximum(sd, 0) + .25 * noise(d * R, 1 / 9, 2, seed=370)
    h = h * (1 - k) + np.minimum(h, np.maximum(bank, lev + .30)) * k
    h = np.maximum(h, np.where(sd < 12, lev + .30, -999))
    h = np.where(sd < 1.6, mix(h, lev - (.55 + .22 * wid) * ramp(sd, 0, -.9 * wid), ramp(sd, 1.6, -.2)), h)
    for _ in range(3):
        q = np.pad(h, 1, mode='edge')
        q = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
        q = (q[:, :-2] + 2 * q[:, 1:-1] + q[:, 2:]) / 4 - h
        q[[0, -1]] = q[:, [0, -1]] = 0
        h = h + q * ramp(np.abs(q), .06, .22)
    say('heights', face, float(h.min()), float(h.max()))
    np.clip((h - HMIN) / HSTEP + .5, 0, 65535).astype('<u2').tofile(OUT / f'hoehe_{face}.bin')
    step = 2 * R * pi / 4 / (N - 1)
    gu, gv = np.gradient(h, step, axis=1), np.gradient(h, step, axis=0)
    slope = np.hypot(gu, gv)
    s = slice(None, None, 2)
    P2, f2, h2 = d[s, s] * R, f[s, s], h[s, s]
    w = np.concatenate([cover(P2[i:i + 256], f2[i:i + 256], h2[i:i + 256], slope[s, s][i:i + 256], sd[s, s][i:i + 256]) for i in range(0, M, 256)])
    order = np.argsort(w, -1)
    g1, g2 = order[..., -1], order[..., -2]
    a, b = np.take_along_axis(w, g1[..., None], -1)[..., 0], np.take_along_axis(w, g2[..., None], -1)[..., 0]
    bio = f2[..., 1:2 + len(LAND)].argmax(-1)
    bio = np.where((f2[..., 0] < 46) & (h2 < 2.6) & ~np.isin(bio, (ID['firn'], ID['marsch'])), ID['kueste'], bio)
    bio = np.where(f2[..., 0] < -6, np.where(f2[..., FLAG] > .5, ID['lagune'], ID['see']), bio)
    nah = np.clip(np.round((sd[s, s] + 4) * 6), 0, 255)
    np.stack([g1 * 16 + g2, np.round(255 * b / np.maximum(a + b, 1e-6)), bio, nah], -1).astype(np.uint8).tofile(OUT / f'boden_{face}.bin')
    say('ground', face)
    items(face, d, f, h, slope, sd)


def items(face, d, f, h, slope, sd):
    rng = np.random.default_rng(500 + face)
    found, scale = {}, {}

    def sites(gap):
        n = int((N - 1) / gap)
        j, i = np.mgrid[0:n, 0:n]
        u, v = (((i + rng.uniform(.06, .94, i.shape)) * (N - 1) / n).ravel(), ((j + rng.uniform(.06, .94, i.shape)) * (N - 1) / n).ravel())
        a, b = np.minimum(np.round(u).astype(int), N - 1), np.minimum(np.round(v).astype(int), N - 1)
        q = dict(u=u, v=v, P=d[b, a] * R, h=h[b, a], g=slope[b, a], L=f[b, a, 0], sd=sd[b, a], f=f[b, a])
        q['ok'] = np.ones(len(u), bool)
        for c, r1, r2, lev in PLATZ.values():
            q['ok'] &= away(d[b, a], c) > r1 + 5
        for c, lev, r1 in SEEN.values():
            q['ok'] &= away(d[b, a], c) > r1 + 4
        q['n'] = lambda fr, o=1, s=0: noise(q['P'], fr, o, seed=s + 700)
        q['w'] = lambda k: w_(q['f'], k)
        q['ferne'] = away(d[b, a], ANKER)
        return q

    def choose(q, rules):
        r, at = rng.uniform(size=len(q['u'])), np.zeros(len(q['u']))
        for kind, (p, sc) in rules.items():
            p = np.where(q['ok'], np.clip(p, 0, 1), 0)
            m = (r >= at) & (r < at + p)
            at = at + p
            z, t = rng.uniform(size=(2, len(m)))[:, m]
            scale[kind] = sc
            found.setdefault(kind, []).append(np.stack([q['u'][m] * 65535 / (N - 1), q['v'][m] * 65535 / (N - 1), np.floor(z * 255) * 256 + np.floor(t * 255)], -1))
    dry = lambda q, lo=.6, st=.6: (q['h'] > lo) & (q['g'] < st) & (q['sd'] > 2.5)
    # tall trees
    q = sites(8.6)
    w, n = q['w'], q['n']
    B, C = n(1 / 34, 2, 1), n(1 / 90, 3, 2)
    wald = dry(q, .8, .9) * ramp(w('forst'), .35, .65) * ramp(n(1 / 75, 2, 31), -.58, -.38)
    hain = dry(q, 1.2, .5) * ramp(n(1 / 105, 3, 3), .17, .30) * ramp(q['L'], 30, 80)
    choose(q, dict(
        riese=(wald * .26, (.62, 1.18)),
        wendebaum=(wald * .10 + hain * (.36 * w('anger') + .10 * w('hochland') * (q['h'] < 55)), (.62, 1.22)),
        spindel=(dry(q, 6, .85) * .42 * w('hochland') * ramp(C + .4 * B, -.05, .22) * ramp(q['h'], 84, 58) + wald * .05, (.55, 1.25)),
        schirm=(dry(q, 1.5, .5) * w('steppe') * .16 * ramp(C, .02, .25), (.6, 1.2)),
        stelze=((q['h'] > -.9) * (q['h'] < 1.6) * (q['g'] < .5) * w('marsch') * .34 * ramp(C + .5 * B, .0, .2), (.6, 1.25)),
        nachtkerze=(dry(q, 1.2, .55) * w('heide') * .20 * ramp(C + .5 * B, .02, .22), (.55, 1.25))))
    # single trees in the open, seen from far away
    q = sites(46)
    w, n = q['w'], q['n']
    offen = dry(q, 1.4, .4) * ramp(q['L'], 30, 70)
    kuppe = offen * ramp(n(1 / 105, 3, 3), .10, -.05) * (q['ferne'] > 240)                     # a giant alone on open land, a mark to walk to
    choose(q, dict(riese=(kuppe * (.045 * w('anger') + .035 * w('heide') + .03 * w('hochland') * (q['h'] < 50)), (.85, 1.35)), halle=(offen * (q['g'] < .22) * (q['ferne'] > 130) * (.022 * w('anger') + .020 * w('heide') + .02 * w('steppe') + .03 * w('hochland') * (q['h'] < 50)), (.8, 1.25)), wendebaum=(offen * (.46 * w('anger') + .12 * w('hochland') * (q['h'] < 50)) * (q['ferne'] > 175), (.8, 1.35)), schirm=(offen * .40 * w('steppe'), (.8, 1.3)), nachtkerze=(offen * .38 * w('heide'), (.8, 1.3))))
    # bushes, young trees
    q = sites(5.2)
    w, n = q['w'], q['n']
    B, C = n(1 / 30, 2, 5), n(1 / 90, 3, 2)
    choose(q, dict(
        busch=(dry(q, .8, .8) * (.10 * w('anger') * ramp(B, .18, .4) + .13 * w('forst') + .10 * w('hochland') * (q['h'] < 70) * ramp(B, .05, .3) + .06 * w('steppe') * ramp(B, .1, .35) + .05 * w('marsch') * (q['h'] > .8)), (.55, 1.35)),
        jungbaum=(dry(q, .8, .8) * (.13 * w('forst') + .03 * w('anger') * ramp(B, .15, .35)), (.5, 1.3)),
        glockenbusch=(dry(q, .8, .7) * (.17 * w('heide') * ramp(B, .0, .25) + .10 * w('firn') * ramp(B, .05, .3) * (1 - wehen(q['P'])) * (blank(q['P'], q['g']) < .02)), (.45, 1.3))))
    # stones
    q = sites(7.5)
    w, n = q['w'], q['n']
    B = n(1 / 40, 2, 7)
    foot = ramp(q['g'], .32, .8) * ramp(q['g'], 1.7, 1.1)
    land = (q['h'] > -.8) & (q['sd'] > -2)
    p = land * (.004 + .16 * foot + .05 * ramp(B, .28, .5) + .10 * w('hochland') * ramp(B, .05, .4) + .07 * w('heide') * ramp(B, .05, .4) + .10 * w('firn') * ramp(B, -.05, .3) + .12 * (np.abs(q['h']) < .9) * (np.abs(q['L']) < 50) * ramp(B, .0, .3)) * (w('marsch') < .5) + (q['L'] < 0) * (q['h'] < -1) * .02
    choose(q, dict(fels_block1=(p * .5, (.35, 1.7)), fels_block2=(p * .5, (.35, 1.7))))
    q = sites(30)
    w, n = q['w'], q['n']
    ok = (q['h'] > 1.2) & (q['sd'] > 9) & (q['g'] < .55)
    choose(q, dict(fels_platte=(ok * (.10 * w('hochland') + .10 * w('heide') + .05 * w('steppe') + .02 * w('anger') * (q['ferne'] > 160)), (.7, 1.6)),
                   findling=(ok * (.12 * w('heide') + .08 * w('hochland') + .20 * w('firn') + .06 * w('anger') * (q['ferne'] > 160)), (.6, 1.6))))
    # undergrowth
    q = sites(2.6)
    w, n = q['w'], q['n']
    A, B = n(1 / 24, 3, 11), n(1 / 9, 2, 12)
    on = dry(q, .5, .85)
    reed = ((q['h'] > -.7) & (q['h'] < .25) & (q['L'] < 200) & (w('firn') < .2)) * ramp(A, .02, .22) * (.25 + .75 * w('marsch')) + ((q['sd'] > -1.4) & (q['sd'] < 1.6) & (q['h'] > 1)) * ramp(A, -.05, .2) * .7
    choose(q, dict(
        rohr=(reed * .7, (.6, 1.25)),
        farn=((on | (q['h'] > 1) & (q['g'] < 1.3) & (A > .1)) * (.42 * w('forst') * ramp(A, -.35, .1) + .05 * w('anger') * ramp(A, .2, .4) + .10 * w('hochland') * (q['h'] < 75) * ramp(A, .05, .3)), (.5, 1.5)),
        sternblume=(on * (.14 * w('heide') * ramp(B, .0, .3) + .30 * w('firn') * ramp(B, .0, .3) * (1 - wehen(q['P'])) * (blank(q['P'], q['g']) < .02)), (.6, 1.5)),
        laterne=(on * (.05 * w('forst') + .07 * w('heide') * ramp(A, .1, .3) + .05 * w('marsch') * (q['h'] > .5)) * ramp(B, .1, .3), (.5, 1.4)),
        tang=(((q['h'] < -1.6) & (q['h'] > -13) & (q['L'] < 0)) * (w('firn') < .3) * ramp(A, .05, .25) * .42, (.6, 1.6))))
    for kind, parts in found.items():
        a = np.minimum(np.concatenate(parts), 65535).astype(np.uint16)
        cell = (a[:, 1].astype(int) * CELLS >> 16) * CELLS + (a[:, 0].astype(int) * CELLS >> 16)
        o = np.argsort(cell, kind='stable')
        np.savez(TEILE / f'teil_{kind}_{face}.npz', a=a[o], n=np.bincount(cell, minlength=CELLS * CELLS), s=np.array(scale[kind], F))
    say('items', face, {k: sum(len(q) for q in v) for k, v in found.items()})


def hoehen():
    """Reads the finished heights: height(directions)."""
    H = [np.fromfile(OUT / f'hoehe_{i}.bin', '<u2').reshape(N, N) * HSTEP + HMIN for i in range(6)]
    B = [np.fromfile(OUT / f'boden_{i}.bin', np.uint8).reshape(M, M, 4) for i in range(6)]

    def lies(d):
        d = np.asarray(d, float).reshape(-1, 3)
        h, b, sd = np.zeros(len(d)), np.zeros(len(d), int), np.zeros(len(d))
        ax = np.abs(d).argmax(1)
        face = np.array([[1, 0], [3, 2], [5, 4]])[ax, (d[np.arange(len(d)), ax] > 0).astype(int)]
        for i in range(6):
            m = face == i
            if m.any():
                a, b_, c = (np.array(q, float) for q in FACES[i])
                w = d[m] @ c
                x, y = ((np.arctan(d[m] @ q / w) / (pi / 2) + .5) * (N - 1) for q in (a, b_))
                h[m] = H[i][np.round(y).astype(int), np.round(x).astype(int)]
                z = B[i][np.minimum(np.round(y / 2).astype(int), M - 1), np.minimum(np.round(x / 2).astype(int), M - 1)]
                b[m], sd[m] = z[:, 2], z[:, 3] / 6 - 4
        return h, b, sd
    return lies


# kind -> (number of herds, how many in one, regions, lowest and highest ground, free radius that has to be level)
# somebody is at home wherever a journey ends (REISE in welt/main.js): kind, latitude, longitude, heading, metres from and to
EMPFANG = (('sanftling', -40.3658, 23.6192, 314, 13, 22), ('sanftling', 3, 4.3, 45, 45, 95), ('falter', 24, 38, 20, 8, 22), ('wolkenhals', 35.8308, -31.1445, 122, 36, 60), ('sanftling', 35.8308, -31.1445, 122, 24, 50), ('sanftling', -41.2682, -35.5481, 35, 14, 32), ('stelzer', -38.6199, -30.9897, 58, 14, 50), ('huepfer', -25.8212, 46.1822, 303, 6, 26),
           ('huepfer', 8, 168, 30, 6, 26), ('segler', -26.6283, 18.5844, 337, 70, 130), ('segler', 77.9869, 116.6341, 46, 70, 130), ('fischchen', -33, 17, 331, 5, 16))
MEHR = dict(sanftling=100, wolkenhals=40, huepfer=300, segler=130, falter=350, stelzer=60, fischchen=60)   # drawn afterwards, so that the herds before them keep their places and numbers
TIERE = dict(sanftling=(26, (3, 5), ('anger', 'steppe'), 2, 40, 30), wolkenhals=(12, (1, 3), ('anger', 'forst', 'hochland'), 3, 45, 34), huepfer=(60, (4, 8), ('anger', 'heide', 'steppe', 'hochland'), 1.5, 60, 12),
             segler=(34, (9, 16), ('anger', 'hochland', 'steppe', 'kueste', 'marsch', 'lagune'), -6, 70, 0), falter=(150, (8, 14), ('anger', 'forst', 'marsch', 'heide'), 1, 50, 0), stelzer=(26, (3, 6), ('kueste', 'marsch'), -.5, .5, 9),
             fischchen=(46, (18, 30), ('lagune', 'see', 'kueste'), -14, -2.6, 0),
             zottel=(0, (5, 8), ('firn',), 1, 90, 30), firnfuchs=(0, (1, 2), ('firn',), 1, 90, 18), schneehase=(0, (4, 8), ('firn',), 1, 90, 12))
FIRN = (('zottel', 77.9869, 116.6341, 46, 18, 48), ('schneehase', 77.9869, 116.6341, 46, 7, 24), ('firnfuchs', 77.9869, 116.6341, 46, 9, 40))   # who waits at the end of the journey into the ice, drawn after the others
KLEIN = ('huepfer', 'falter', 'schneehase', 'firnfuchs')


# where a full turn shows fewer than two herds on the ground, one more moves in: the kinds that may live there
LUECKEN = dict(anger=('sanftling', 'huepfer', 'wolkenhals'), forst=('huepfer', 'sanftling', 'wolkenhals'), hochland=('huepfer', 'sanftling', 'wolkenhals'), marsch=('huepfer', 'sanftling', 'stelzer'), steppe=('sanftling', 'huepfer'),
               heide=('sanftling', 'huepfer', 'wolkenhals'), firn=('zottel', 'firnfuchs', 'schneehase'), kueste=('huepfer', 'stelzer', 'sanftling'))
WEIT = dict(sanftling=(55, .8), wolkenhals=(130, 4), huepfer=(22, .4), falter=(14, .8), stelzer=(40, 1.2), zottel=(65, 1.1), firnfuchs=(24, .4), schneehase=(20, .35))   # how far away one still sees what it is, and how high the part is that must show


def sieht(lies, m, h, da):
    """How many herds one sees from the place m (ground h) in a full turn."""
    n, t = 0, np.arange(1, 12)[:, None, None] / 12
    for kind, (weit, hoch) in WEIT.items():
        q = np.array(da[kind]).reshape(-1, 3)
        q = q[q @ m > cos(weit / R)]
        if len(q):
            p = (R + h + 1.7) * m * (1 - t) + (R + np.maximum(lies(q)[0], 0) + hoch)[:, None] * q * t
            l = np.linalg.norm(p, axis=-1)
            n += int((l - R > lies(p)[0].reshape(l.shape) + .1).all(0).sum())
    return n


def herden(lies):
    rng, out, da = np.random.default_rng(88), [], {k: [] for k in TIERE}

    def luecken():
        M_ = rng.normal(size=(24000, 3))
        M_ /= np.linalg.norm(M_, axis=1, keepdims=True)
        hoch, bio, _ = lies(M_)
        weiter = rng.normal(size=(90000, 3))                                 # coast and ice are narrow or hilly: they are searched much closer
        weiter /= np.linalg.norm(weiter, axis=1, keepdims=True)
        h2, b2, _ = lies(weiter)
        eng = (h2 > .4) & np.isin(b2, [ID['kueste'], ID['firn']])
        for m, h, b in chain(zip(M_, hoch, bio), zip(weiter[eng], h2[eng], b2[eng])):
            if h > .4 and BIO[b] in LUECKEN and np.linalg.norm(m - ANKER) * R > 150 and sieht(lies, m, h, da) < 2:
                wer = sorted(set(LUECKEN[BIO[b]]))
                for kind in rng.permutation(wer)[:None if BIO[b] in ('kueste', 'firn') else 1]:   # there one kind after the other until one finds room
                    vorher = len(da[kind])
                    yield kind, 1, np.degrees(np.arcsin(m[1])), np.degrees(np.arctan2(m[0], m[2])), rng.uniform(0, 360), *dict(huepfer=(7, 20), schneehase=(7, 18), firnfuchs=(8, 22), wolkenhals=(25, 90)).get(kind, (14, 45))
                    if len(da[kind]) > vorher:
                        break

    for kind, mehr, *ziel in chain(((k, 0) for k in TIERE), ((e[0], 1, *e[1:]) for e in EMPFANG), MEHR.items(), ((e[0], 1, *e[1:]) for e in FIRN), luecken()):
        (zahl, n, wo, lo, hi, frei), got = TIERE[kind], da[kind]
        zahl = len(got) + 1 if ziel else zahl + mehr
        if ziel:
            o, la, k = (np.radians(ziel[i]) for i in (1, 0, 2))
            m = np.array((cos(la) * np.sin(o), np.sin(la), cos(la) * np.cos(o)))
            ost = np.cross((0, 1, 0), m) / np.linalg.norm(np.cross((0, 1, 0), m))
            lo = min(lo, .8)                                                     # down to the beach
            wo, hi, frei = BIO, max(hi, 75) if kind != 'stelzer' else hi, frei * .45
        if ziel:                                                             # all candidates at once, and only those on fitting ground go on
            w, r = k + rng.uniform(-.36, .36, (400, 1)), rng.uniform(ziel[3], ziel[4], (400, 1)) / R
            wahl = m * np.cos(r) + (np.cross(m, ost) * np.cos(w) + ost * np.sin(w)) * np.sin(r)
            h, b, sd = lies(wahl)
            wahl = wahl[(h > lo) & (h < hi) & (not frei or sd >= min(frei + 6, 36))][:40]
        for d in wahl if ziel else (rng.normal(size=3) for _ in range(60000)):
            if len(got) >= zahl:
                break
            d = d / np.linalg.norm(d)
            h, b, sd = lies(d)
            if BIO[b[0]] not in wo or not lo < h[0] < hi or frei and sd[0] < min(frei + 6, 36):
                continue
            if ziel and kind not in ('segler', 'fischchen'):                 # and it must not stand behind a hill: the line from the eye to its back stays above the ground
                t = np.arange(1, 12) / 12
                linie = lies([m * (1 - x) + d * x for x in t])[0]
                auge, ruecken = (R + lies(m)[0][0] + 1.75) * m, (R + h[0] + (.35 if kind in KLEIN else .8)) * d
                if (np.linalg.norm(auge[None] * (1 - t)[:, None] + ruecken[None] * t[:, None], axis=1) - R < linie + (.12 if kind in KLEIN else .4)).any():
                    continue
            if frei:
                e = np.cross(d, (0, 1, 0)) / np.linalg.norm(np.cross(d, (0, 1, 0)))
                g = np.cross(d, e)
                ring = [d + (e * cos(t) + g * sin(t)) * r / R for r in (frei * .5, frei) for t in np.arange(12) / 12 * tau]
                rh, _, rs = lies(ring)
                if np.abs(rh - h[0]).max() > (.18 * frei if kind != 'stelzer' else 1.2) or rs.min() < 5 or rh.min() < (.35 if ziel and kind != 'stelzer' else lo - .8):   # who was put near the beach keeps dry feet
                    continue
            weit = 20 if ziel else dict(huepfer=90, falter=60).get(kind, 190) * (.62 if mehr else 1)
            if any(np.linalg.norm(d - q) * R < weit for q in got) or np.linalg.norm(d - ANKER) * R < 60 + frei or mehr and np.linalg.norm(d - PLATZ['fabrik'][0]) * R < 40 + frei:   # nobody grazes between the machines
                continue
            got.append(d)
            out.append(dict(kind=kind, d=[round(float(x), 6) for x in d], n=int(rng.integers(n[0], n[1] + 1)), y=round(float(h[0]), 2), seed=int(rng.integers(1 << 20))))
    say({k: len(v) for k, v in da.items()})
    return out


def zusammen():
    kinds, blob, at = {}, [], 0
    for kind in sorted({p.name[5:-6] for p in TEILE.glob('teil_*.npz')}):
        parts = [np.load(TEILE / f'teil_{kind}_{i}.npz') for i in range(6)]
        n, a = np.concatenate([p['n'] for p in parts]), np.concatenate([p['a'] for p in parts])
        kinds[kind] = dict(at=at, count=len(a), scale=[float(q) for q in parts[0]['s']])
        t = [np.concatenate([[0], np.cumsum(n)]).astype('<u4').tobytes(), a.astype('<u2').tobytes()]
        t.append(b'\0' * (-len(t[1]) % 4))
        blob += t
        at += sum(map(len, t))
    (OUT / 'gegenstaende.bin').write_bytes(b''.join(blob))
    say({k: v['count'] for k, v in kinds.items()})
    runde = lambda v: [round(float(q), 6) for q in v]
    fluss = {k: dict(p=[runde(q) for q in s['p'][::4]], level=[round(float(q), 3) for q in s['level'][::4]], w=[round(float(q), 2) for q in s['w'][::4]], hot=False) for k, s in p1.streams().items()}
    lies = hoehen()
    j = dict(R=R, N=N, M=M, cells=CELLS, hmin=HMIN, hstep=HSTEP, faces=FACES, biome=BIO, ground=GROUND, items=kinds, schwebe=[], boegen=[], herden=herden(lies), fluss=fluss,
             seen={k: dict(d=runde(c), level=lev, r=r) for k, (c, lev, r) in SEEN.items()}, mitte={k: list(v[:2]) for k, v in LAND.items()}, fabrik=runde(PLATZ['fabrik'][0]), stand=PLATZ['fabrik'][3], anker=dict(d=runde(ANKER), stand=PLATZ['anker'][3], r=PLATZ['anker'][1]))
    (OUT / 'planet.json').write_text(json.dumps(j), 'utf8')


def karte():
    from koerper import hexrgb, store
    lat, lon = np.meshgrid(np.linspace(89.5, -89.5, 360), np.linspace(-180, 180, 720), indexing='ij')
    a, o = np.radians(lat), np.radians(lon)
    d = np.stack([np.cos(a) * np.sin(o), np.sin(a), np.cos(a) * np.cos(o)], -1).astype(F)
    f = fields(d)
    h = relief(d, f)
    tone = dict(anger='#7faa3f', forst='#2f6b3a', hochland='#8d9a80', marsch='#5c7a52', steppe='#cfae66', heide='#7a5a8a', firn='#eef2f6')
    c = sum(w_(f, k)[..., None] * hexrgb(v) for k, v in tone.items()) * np.clip(.7 + .010 * h, .5, 1.6)[..., None]
    c = np.where((h < 0)[..., None], mix(mix(hexrgb('#4fc0c0'), hexrgb('#0a2f5c'), ramp(-h, 1, 30)), hexrgb('#59d9c0'), f[..., FLAG] * .6), c)
    for s in p1.streams().values():
        for p in s['p'][::3]:
            c[int((89.5 - np.degrees(np.arcsin(p[1]))) / 179 * 359), int((np.degrees(np.arctan2(p[0], p[2])) + 180) / 360 * 719)] = (.1, .4, 1)
    store('../out/karte2', np.clip(c, 0, 1) ** (1 / 2.2))
    g = np.cos(a)
    say('Land', round(float((g * (h > 0)).sum() / g.sum()), 3), {k: round(float((g * (w_(f, k) > .5) * (h > 0)).sum() / g.sum()), 3) for k in tone}, 'hoch', float(h.max()))


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    TEILE.mkdir(parents=True, exist_ok=True)
    what = sys.argv[sys.argv.index('--') + 1:]
    seite(int(what[1])) if what[0] == 'seite' else dict(zusammen=zusammen, karte=karte)[what[0]]()
