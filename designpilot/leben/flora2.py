"""Plants of the round planet: floating mountains, bog, embers, ice, sinter, reef and deep sea.  Same atlas, builder and wind as flora.py."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import flora
from flora import *

A = lambda c: np.array(c, float)


def shade(c, lo=.8, hi=1.15):
    return tuple(A(c) * u(lo, hi))


def lathe(b, base, axis, prof, tint, tip, cell='ader', n=28, repeat=6, wave=None, sway=(0, .1), phase=0, inside=None, mat=0):
    """Turned body: prof = [(radius, height)], wave(a, t) scales the radius, inside = second colour pair for the inner face."""
    axis = V(axis).normalized()
    a0 = axis.orthogonal().normalized()
    b0 = axis.cross(a0)
    m = len(prof) - 1
    v, nn, uv, c, w = [], [], [], [], []
    for j, (r, h) in enumerate(prof):
        t = j / m
        r0, h0 = prof[max(0, j - 1)]
        r1, h1 = prof[min(m, j + 1)]
        dr, dh = r1 - r0, h1 - h0
        for k in range(n + 1):
            a = k * tau / n
            q = a0 * cos(a) + b0 * sin(a)
            v.append(V(base) + q * r * (wave(a, t) if wave else 1) + axis * h)
            nn.append(q * dh - axis * dr)
            uv.append(uvin(cell, abs((k * 2 * repeat / n) % 4 - 2) - 1, t))
            c.append(tuple(mix(A(tint), A(tip), ramp(t, .15, .95))))
            w.append((sway[0] + (sway[1] - sway[0]) * t, phase))
    f = [(j * (n + 1) + k, j * (n + 1) + k + 1, (j + 1) * (n + 1) + k + 1, (j + 1) * (n + 1) + k) for j in range(m) for k in range(n)]
    b.add(v, nn, uv, c, w, f, mat)
    if inside:
        b.add([V(q) - V(k).normalized() * .006 for q, k in zip(v, nn)], [-V(q) for q in nn], uv, [tuple(mix(A(inside[0]), A(inside[1]), i // (n + 1) / m)) for i in range(len(v))], w, [q[::-1] for q in f], mat)


def roots(body, n, r0, r1, h, w=.10, k=.10):
    for i in range(n):
        a = i * tau / n + .4
        d = A((cos(a), sin(a), 0))
        body.path([(*(d * r0 + A((0, 0, h))), w * 1.3), (*(d * (r0 + r1) * .5 + A((0, 0, h * .22))), w), (*(d * r1 + A((0, 0, -.12))), w * .4)], 'holz', k=k, n=3)


# ---------------------------------------------------------------- floating mountains
def ballonbaum():
    """Fills its bladders with light gas and pulls itself up; the ropes hold it to the rock."""
    body, b = Body(.018), Builder()
    body.path([(0, 0, -.3, .30), (.12, .05, .7, .22), (-.10, -.05, 1.9, .16), (.10, .02, 3.1, .12), (0, 0, 4.0, .08)], 'holz', k=.05, n=5)
    roots(body, 6, .18, 1.05, .45)
    tops = []
    for k, (a, z, reach, up, R) in enumerate(((.3, 3.3, 1.0, 1.7, .92), (2.2, 2.7, 1.45, 1.3, .78), (4.1, 3.0, 1.30, 1.9, .84), (5.4, 2.1, 1.5, .9, .60), (1.2, 1.9, 1.35, .75, .52), (3.2, 3.7, .25, 2.3, 1.02))):
        d = V((cos(a), sin(a), 0))
        p0 = V((0, 0, z))
        body.path([(*p0, .10), (*(p0 + d * reach * .6 + Z * .05), .06), (*(p0 + d * reach + Z * .35), .035)], 'holz', k=.06, n=5)
        tops.append((p0 + d * reach + Z * .35, V(p0 + d * reach * 1.12 + Z * (up + .2)), R, k))
    body.warp(lambda p, n: .016 * noise(p * vec(1, 1, .3), 6, 3))
    body.solve()
    trunk = bark('Ballonbaum', body, 4200, '#a3947c', '#4a3d38')
    for p, q, R, k in tops:
        warm = k % 2 == 0
        tint, tip = (T('#8a3f2a'), T('#f2b46a')) if warm else (T('#23605e'), T('#a9d8b0'))
        prof = [(R * .10, -R * 1.25)] + [(R * sin(pi * t) ** .72 * (1.02 - .16 * (1 - t)), -R * 1.15 * cos(pi * t)) for t in np.linspace(.10, .97, 13)]
        lathe(b, q, (q - p) * .15 + Z, prof, tint, tip, 'ader', 30, 5, lambda a, t: 1 + .050 * abs(cos(5 * a)) * sin(pi * t), (.34, .42), k * 1.3)
        for i in range(5):                                     # ropes converge on the twig
            a = i * tau / 5 + k
            e = q + V((cos(a), sin(a), 0)) * R * .42 - Z * R * .92
            tube(b, [p, p + (e - p) * .5 + V((cos(a), sin(a), 0)) * .05, e], [.016, .010, .008], 5, T('#7d6a4c'), sway=(.02, .34), phase=k * 1.3)
        for i in range(7):                                     # skirt of leaves under the bladder
            a = i * tau / 7 + k * .5
            d = V((cos(a), sin(a), 0))
            card(b, q - Z * R * 1.02 + d * R * .12, d + Z * -.35, R * .95, R * .55, 'breit', Z + d * .4, shade(T('#3f6a33')), .36, k * 1.3, .25, 3, shade(T('#a9bb52')))
        for i in range(5):
            a = i * tau / 5 + .3
            bulb(b, q + V((cos(a), sin(a), 0)) * R * .30 - Z * R * 1.08, .035, (.30, 1.0, .72), .36, k * 1.3, 1.6, 1, 5)
    for k in range(20):                                        # leaves along the trunk
        a, z = k * 2.4, 1.3 + k * .13
        d = V((cos(a), sin(a), .35))
        card(b, V((0, 0, z)) + d * .12, d, u(.5, .8), .42, 'breit2', Z + d * .4, shade(T('#466f38')), .16, k * .2, .3, 3, shade(T('#a7b85a')))
    return [trunk], b, 7.0


def haengeranke():
    """Hangs over the rim of the floating mountains; the root is at the top."""
    b = Builder()
    for k in range(9):
        a = k * tau / 9
        d = V((cos(a), sin(a), 0))
        p = d * u(.05, .75)
        L = u(1.8, 4.4)
        pts = [p + Z * .25, p + d * .18 - Z * .15, p + d * .30 - Z * L * .5, p + d * .26 - Z * L]
        tube(b, pts, [.030, .026, .016, .006], 5, T('#5f4e38'), sway=(0, .55), phase=k * .6, tip=T('#6f8a45'))
        card(b, p + d * .16 - Z * .05, (0, 0, -1), L, .62, 'band', d, shade(T('#3d6b3c')), .55, k * .6, 0, 6, shade(T('#c1b85a')), 0)
        for i in range(int(L * 5)):
            t = (i + 1) / (L * 5 + 1)
            q = p + d * (.18 + .12 * sin(pi * t)) - Z * L * t
            w = i * 2.4
            e = V((cos(w), sin(w), -.4))
            card(b, q, e, .34 * (1.2 - .5 * t), .26, 'breit', d + Z * .6, shade(T('#3a6a40')), .55 * t, k * .6, .25, 2, shade(T('#8fae58')))
        if k % 2 == 0:
            q = pts[-1] - Z * .10
            bulb(b, q, .045, (.30, 1.0, .72), .56, k * .6, 1.8)
            for i in range(5):
                w = i * tau / 5
                card(b, q + Z * .10, (cos(w), sin(w), -.6), .20, .12, 'bluete', V((cos(w), sin(w), .4)), T('#c98ac0'), .56, k * .6, 0, 1)
    return [], b, 1.0


# ---------------------------------------------------------------- bog
def riesenpilz():
    body, b = Body(.022), Builder()
    H, R = 3.4, 1.75
    body.path([(0, 0, -.3, .44), (.08, 0, .5, .32), (-.10, .06, 1.7, .25), (.02, 0, H, .23)], 'stiel', k=.05, n=6)
    ring = lambda p: np.hypot(p[..., 0] - .02, p[..., 1])

    def cap(p):
        r = ring(p)
        z = p[..., 2] - H
        wob = 1 + .06 * np.cos(np.arctan2(p[..., 1], p[..., 0]) * 5 + 1)
        q = r / (R * wob)
        top = .62 * np.sqrt(np.clip(1 - q ** 2, 0, 1)) + .16 * np.exp(-(q / .25) ** 2) - .30 * q ** 3
        low = -.16 - .42 * q ** 2.2 + .34 * np.exp(-(q / .22) ** 2)
        return np.maximum(np.maximum(z - top, low - z) * .72, (q - 1) * R * .8)
    body.add((cap, vec(-2.0, -2.0, H - .8), vec(2.0, 2.0, H + .9)), 'hut', k=.12)
    for a, z, r in ((.5, .3, .30), (2.6, .15, .22), (4.4, .45, .36)):   # young ones at the foot
        d = A((cos(a), sin(a), 0)) * .72
        body.path([(*(d + A((0, 0, -.2))), .10), (*(d * 1.08 + A((0, 0, z + .35))), .075)], 'stiel', k=.05, n=3)
        body.add(egg(d * 1.1 + A((0, 0, z + .40)), (r, r, r * .62)), 'hut', k=.03)
    body.add(band((0, 0, 2.35), .30, .30, .06, .025, .6, -9, 14, .03, turn((1, 0, 0), pi / 2)), 'stiel', k=.06)
    body.warp(lambda p, n: .012 * noise(p * vec(1, 1, .5), 6, 3))
    body.solve()

    def paint(P, N, i):
        hut = i['tags'].get('hut', np.zeros(len(P)))
        r, a = ring(P), np.arctan2(P[:, 1], P[:, 0])
        unten = hut * ramp(-N[:, 2], .10, .45) * (P[:, 2] > H - .8)
        f1, f2, who = cells(P, 3.4, seed=2)
        c = mix(hexrgb('#4a2440'), hexrgb('#b2607a'), np.clip(.5 + .6 * noise(P, 1.8, 3) + .5 * (r / R - .6), 0, 1))
        warze = ramp(f1, .30, .16) * hut * (who > .35)
        c = mix(c, hexrgb('#ead9b4'), warze)
        stiel = mix(hexrgb('#b9ab93'), hexrgb('#6f6254'), np.clip(.5 + .7 * noise(P * vec(1, 1, .15), 11, 3), 0, 1))
        stiel = mix(stiel, hexrgb('#4c5a30'), .7 * ramp(-P[:, 2] + .4 * noise(P, 4, 3), -.7, .1))
        c = mix(stiel, c, hut)
        lam = .5 + .5 * np.cos(a * 90)
        c = mix(c, mix(hexrgb('#274a4a'), hexrgb('#9fe8cf'), lam), unten)
        glow = hexrgb('#5cf5cf') * (unten * (.25 + .75 * lam) * ramp(r, R * .98, R * .3) * .9 + .55 * warze * (P[:, 2] > H))[:, None]
        return dict(color=c * (.40 + .60 * i['ao'])[:, None], rough=.45 + .35 * (1 - hut), height=.010 * warze + .010 * lam * unten + .004 * noise(P, 30, 2), glow=glow)
    o = body.light('Riesenpilz', 6500)
    bake(o, paint, 1024, body)
    plain(o)
    for k in range(16):                                        # threads from the rim
        a = k * tau / 16 + u(-.1, .1)
        p = V((cos(a) * R * .93, sin(a) * R * .93, H - .52))
        L = u(.4, 1.1)
        tube(b, [p, p - Z * L * .5, p - Z * L], [.010, .007, .004], 4, T('#c9b7a0'), sway=(0, .35), phase=k)
        bulb(b, p - Z * L, .026, (.30, 1.0, .72), .35, k, 1.5, 1, 5)
    return [o], b, 4.2


def plain(o):
    """Wind and colour layers of a baked body, so that it joins the plants."""
    o.data.uv_layers.new(name='Wind').data.foreach_set('uv', np.zeros(len(o.data.loops) * 2, F))
    o.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.ones(len(o.data.vertices) * 4, F))


def pilzgruppe():
    b = Builder()
    for k in range(13):
        a, r = k * 2.4, .055 + .075 * k ** .5
        H, R = u(.10, .36) * (1.2 - .04 * k), u(.05, .115)
        p = V((cos(a) * r, sin(a) * r, -.03))
        d = V((cos(a) * .22, sin(a) * .22, 1)).normalized()
        q = p + d * H
        tube(b, [p, p + d * H * .5 + V((cos(a), sin(a), 0)) * -.01, q], [.013, .010, .009], 6, T('#c9bfa6'), sway=(0, .03), phase=k)
        prof = [(R * s, R * (.78 * (1 - s ** 2.2) - .10 * (s > .95))) for s in (1.0, .93, .75, .5, .25, .03)]
        lathe(b, q - d * R * .15, d, prof, T('#3d6f8a') if k % 3 else T('#8a4a7a'), T('#9fe0d4') if k % 3 else T('#f0b0c8'), 'ader', 14, 6, None, (.03, .03), k)
        lathe(b, q - d * R * .17, d, [(R * .96, 0), (R * .5, R * .22), (R * .1, R * .30)], (.20, .75, .58), (.35, 1.1, .85), 'glut', 12, 4, None, (.03, .03), k, mat=1)
    for k in range(9):
        a, r = u(0, tau), .34 * u(0, 1) ** .5
        blade(b, (cos(a) * r, sin(a) * r, -.02), (cos(a) * .5, sin(a) * .5, 1), u(.10, .20), .03, T('#4c6a30'), T('#a3b052'), .05, k, .5, 3)
    return [], b, .38


# ---------------------------------------------------------------- embers
def glutdorn():
    """Charred looking shrub; the sap in the tips glows."""
    b = Builder()

    def ast(p, d, L, r, t, k):
        q = [p, p + d * L * .5 + V((u(-.06, .06), u(-.06, .06), .03)) * L, p + d * L + Z * .06 * L]
        tube(b, q, [r, r * .8, r * .55], 7 if t < 2 else 5, T('#1c1614') if t < 2 else T('#33201a'), sway=(.03 * t, .03 * (t + 1)), phase=k, tip=T('#33201a') if t < 2 else T('#7a2a14'))
        for i in range(5 if t < 3 else 3):                     # thorns
            s = u(.15, .95)
            e = p + (q[2] - p) * s
            w = V((u(-1, 1), u(-1, 1), u(-.3, 1))).normalized()
            tube(b, [e, e + w * (.06 + r * 2.2)], [r * .42, .001], 4, T('#4a3a34'), tip=T('#c8a078'), sway=(.03 * t, .03 * t), phase=k)
        if t == 3:
            bulb(b, q[2] + d * .05, u(.030, .050), (2.2, .62, .08), .12, k, 1.9, 1, 6)
            for i in range(3):
                w = i * tau / 3 + k
                blade(b, q[2], (d + V((cos(w), sin(w), .2)) * .8), .17, .055, T('#6e1a12'), T('#f2702a'), .13, k, .2, 3, .5)
            return
        for i in range(3 if t < 2 else 2):
            w = i * tau / (3 if t < 2 else 2) + k * 1.7
            e = (d + V((cos(w), sin(w), u(.05, .5))) * u(.55, .8)).normalized()
            ast(q[2], e, L * u(.62, .80), r * .60, t + 1, k + i * .7)
    for k in range(4):
        a = k * tau / 4 + .3
        ast(V((cos(a) * .08, sin(a) * .08, -.12)), V((cos(a) * .55, sin(a) * .55, 1)).normalized(), .72, .065, 0, k)
    return [], b, 1.9


# ---------------------------------------------------------------- ice
def frostfeder():
    """Fans of white quills stand in the wind; the blue shafts hold the light of the short day."""
    b = Builder()
    for k in range(15):
        a = k * 2.4
        t = k / 15
        d = V((cos(a) * (.95 - .7 * t), sin(a) * (.95 - .7 * t), .9 + .5 * t))
        L = u(1.0, 1.5) * (.75 + .4 * t)
        card(b, d * .04 - Z * .05, d, L, L * .42, 'feder', V((d.x, d.y, 0)) * -.6 + Z * .8, shade(T('#7fa6c4')), .13, k * .4, .22, 6, shade(T('#f4f8ff')), .04)
        tube(b, [d * .04, d.normalized() * L * .5 - Z * .22 * L * .25], [.017, .008], 5, T('#3f7fae'), tip=T('#a8dcf0'), sway=(0, .06), phase=k * .4)
        if k % 2:
            q = d.normalized() * L * .97 - Z * .22 * L * .94
            bulb(b, q, .026, (.55, .95, 1.5), .13, k * .4, 2.2, 1, 5)
    for k in range(16):
        a, r = k * 2.4, .30 * (k / 16) ** .5
        blade(b, (cos(a) * r, sin(a) * r, -.03), (cos(a) * .7, sin(a) * .7, 1), u(.18, .34), .05, T('#4d7c94'), T('#e6f2fa'), .03, k, .3, 4, .5)
    return [], b, 1.5


# ---------------------------------------------------------------- sinter terraces
def kristallkraut():
    b = Builder()
    for j, (n, L, up) in enumerate(((11, .30, .28), (9, .24, .75), (6, .18, 1.7))):
        for k in range(n):
            a = (k + .5 * j) * tau / n
            blade(b, (cos(a) * .03, sin(a) * .03, -.01), (cos(a), sin(a), up), L * u(.85, 1.1), .10 - .015 * j, shade(T('#1f7f86')), shade(T('#f39ab0')), .02, j, .30 - .3 * j, 5, .9, 1.7, belly=.40)
    for k in range(5):
        a = k * tau / 5
        p = V((cos(a) * .04, sin(a) * .04, .05))
        q = p + V((cos(a) * .10, sin(a) * .10, u(.28, .44)))
        tube(b, [p, (p + q) * .5 + Z * .03, q], [.008, .006, .005], 5, T('#c06a84'), sway=(0, .10), phase=k)
        for i in range(6):
            w = i * tau / 6
            blade(b, q, (cos(w), sin(w), .9), .060, .032, T('#d8e8c8'), T('#ffe6f0'), .10, k, -.2, 3, .6)
        bulb(b, q + Z * .022, .013, (1.6, 1.1, .30), .10, k, 1.2, 0, 5)
    return [], b, .45


# ---------------------------------------------------------------- sea
def tang():
    """Kelp: ropes with gas bladders and long wavy blades that point into the light."""
    b = Builder()
    for k in range(7):
        a = k * tau / 7
        H = u(5.0, 8.2)
        p = V((cos(a) * .32, sin(a) * .32, -.2))
        lean = V((cos(a) * u(.2, .8), sin(a) * u(.2, .8), 0))
        at = lambda t: p + Z * H * t + lean * t ** 1.5 + V((sin(t * 5 + k), cos(t * 4 + k), 0)) * .16 * t
        tube(b, [at(i / 9) for i in range(10)], [.034 - .0028 * i for i in range(10)], 6, T('#5a4a1e'), sway=(0, 1.0), phase=k * .35, tip=T('#a8913c'))
        n = int(H * 3.4)
        for i in range(n):
            t = (i + 1) / n
            w = i * 2.4 + k
            q = at(t)
            d = V((cos(w), sin(w), .75))
            s = t * t
            bulb(b, q + d * .07, .042, T('#b59a45'), s, k * .35, 1.5, 0, 6)
            L = u(.9, 1.5) * (1.1 - .35 * t)
            blade(b, q + d * .11, d, L, .19, shade(T('#5f5a1e')), shade(T('#c0a84a')), s + .10, k * .35, .10, 6, .15, 2.6, 'schmal' if False else 'halm')
    for k in range(9):                                         # holdfast
        a = k * tau / 9
        d = V((cos(a), sin(a), 0))
        tube(b, [d * .22 + Z * .10, d * .42 - Z * .02, d * .60 - Z * .16], [.045, .032, .012], 5, T('#4a3a1c'))
    return [], b, 7.6


def seegras():
    """Not grass: ribbons of metal that wind round the lines of the field like shavings from a lathe, out of a crust that has grown over the ground."""
    b, n = Builder(), 16
    for k in range(15):
        a, r, H = k * 2.4, .40 * (k / 15) ** .5, u(.50, 1.15)
        d, dreh = V((cos(a) * .20 + u(-.12, .12), sin(a) * .20 + u(-.12, .12), 1)).normalized(), u(1.5, 2.7) * pi * (1 if k % 4 else -1)
        lo, hi, v, nn, uv, c, w = np.array(shade(T('#2c6a44'))), np.array(shade(T('#9ec46a'))), [], [], [], [], []
        for i in range(n + 1):
            t = i / n
            e = V((cos(a + dreh * t), sin(a + dreh * t), 0))
            m = V((cos(a) * r, sin(a) * r, -.05)) + d * H * t + e * .045 * t + V((cos(a), sin(a), 0)) * .10 * t * t
            q = .046 * min(1, .45 + 3 * t) * (1 - t ** 3) + .001
            for s in (-1, 0, 1):
                v.append(m + e * s * q)
                nn.append((e.cross(d) + e * s * .4).normalized())
                uv.append(uvin('halm', s, t))
                c.append(tuple(lo * (1 - t) + hi * t))
                w.append((.55 * H * t * t, k * .15))
        b.add(v, nn, uv, c, w, [(3 * i + s, 3 * i + s + 1, 3 * i + s + 4, 3 * i + s + 3) for i in range(n) for s in (0, 1)])
    for k in range(9):                                         # the crust: flat scales, thick in the middle, thin at the rim
        a, r = k * 2.4, .46 * (k / 9) ** .6
        p = V((cos(a) * r, sin(a) * r, 0))
        tube(b, [p - Z * .10, p + Z * (.035 - .03 * r), p + Z * (.075 - .10 * r) + V((cos(a), sin(a), 0)) * .02], [.17, .14, .02], 7, T('#5a4632'), tip=T('#7a5a3c'))
    return [], b, .9


def hirnkoralle():
    body, b = Body(.011), Builder()
    body.add(egg((0, 0, .16), (.46, .43, .36)), 'koralle', k=.05)
    body.add(egg((.36, .20, .08), (.22, .20, .20)), 'koralle', k=.05)
    body.add(egg((-.30, -.28, .05), (.18, .19, .17)), 'koralle', k=.05)

    def maze(p):
        q = p + .022 * np.stack([noise(p, 9, 2, seed=s) for s in (1, 2, 3)], -1)
        return np.abs(noise(q, 15, 1, seed=5))
    body.warp(lambda p, n: .010 * ramp(maze(p), .24, .05) - .003)
    body.solve()

    def paint(P, N, i):
        tal = ramp(maze(P), .24, .05)
        c = mix(hexrgb('#d9a05a'), hexrgb('#7a3f5a'), np.clip(.45 + .7 * noise(P, 2.5, 3), 0, 1))
        c = mix(c * 1.12, hexrgb('#2f6a50'), tal * .85)
        return dict(color=c * (.45 + .55 * i['ao'])[:, None], rough=.7, height=-.006 * tal + .0016 * noise(P, 90, 2), glow=hexrgb('#3ff0a8') * (tal * .10)[:, None])
    o = body.light('Hirnkoralle', 3200)
    bake(o, paint, 512, body)
    plain(o)
    for k in range(6):
        a = k * tau / 6
        blade(b, (cos(a) * .5, sin(a) * .5, -.02), (cos(a), sin(a), .8), .16, .05, T('#6a3a5a'), T('#d890a8'), .06, k, .4, 3)
    return [o], b, .5


def geweihkoralle():
    b = Builder()

    def ast(p, d, L, r, t, k):
        q = p + d * L
        tube(b, [p, p + d * L * .5 + V((u(-1, 1), u(-1, 1), 0)) * .02, q], [r, r * .88, r * .70], 7, T('#8a4a34') if t == 0 else T('#c97a4a'), tip=T('#e2a468') if t < 3 else T('#fff0d8'))
        if t == 3:
            bulb(b, q, r * .74, T('#fff4e2'), 0, k, 1.0, 0, 6)
            return
        for i in range(3 if t < 2 else 2):
            w = i * tau / (3 if t < 2 else 2) + k * 1.9
            ast(q, (d * .8 + V((cos(w), sin(w), .35)) * .75).normalized(), L * u(.70, .92), r * .74, t + 1, k + i * 1.1)
    for k in range(5):
        a = k * tau / 5
        ast(V((cos(a) * .10, sin(a) * .10, -.05)), V((cos(a) * .75, sin(a) * .75, .9)).normalized(), .24, .040, 0, k)
    return [], b, .85


def faecherkoralle():
    """Sea fan: a net of twigs in one plane across the current."""
    b = Builder()
    for s, x, L in ((1, 0, 1.05), (-1, .16, .72)):
        base = V((x, .10 * s, -.05))
        tint, tip = (T('#5a1f5e'), T('#e08ac8')) if s > 0 else (T('#7a2a1e'), T('#f5a860'))
        tube(b, [base, base + Z * .22], [.032, .022], 7, tint)
        for k in range(9):
            a = (k - 4) * .30
            d = V((sin(a), .10 * sin(k * 2.1), cos(a)))
            Lk = L * (1 - .045 * abs(k - 4)) * u(.88, 1.05)
            pts = [base + Z * .16 + d * Lk * t + V((sin(a), 0, 0)) * -.10 * t * t for t in (0, .35, .7, 1)]
            tube(b, pts, [.018, .012, .008, .003], 5, tint, tip=tip, sway=(0, .16), phase=k * .1)
            for i in range(14):
                t = .14 + .061 * i
                p = base + Z * .16 + d * Lk * t + V((sin(a), 0, 0)) * -.10 * t * t
                for q in (-1, 1):
                    e = V((sin(a + q * .80), .05 * sin(i), cos(a + q * .80)))
                    M = L * .24 * (1.15 - .6 * t)
                    c = tuple(mix(A(tint), A(tip), t))
                    tube(b, [p, p + e * M], [.0075, .003], 4, c, tip=tip, sway=(.16 * t * t, .20 * t * t), phase=k * .1)
                    for j in (.4, .75):
                        for q2 in (-1, 1):
                            g = V((sin(a + q * .80 + q2 * .7), .04, cos(a + q * .80 + q2 * .7)))
                            tube(b, [p + e * M * j, p + e * M * j + g * M * .36], [.0045, .002], 3, c, tip=tip, sway=(.18 * t * t, .20 * t * t), phase=k * .1)
    return [], b, 1.1


def roehrenschwamm():
    b = Builder()
    for k in range(9):
        a, r = k * 2.4, .07 + .10 * k ** .5
        H, R = u(.45, 1.0) * (1.1 - .05 * k), u(.060, .095)
        d = V((cos(a) * .28, sin(a) * .28, 1))
        p = V((cos(a) * r, sin(a) * r, -.05))
        c = (('#a07a18', '#ffe07a'), ('#6a2f7a', '#d49af0'), ('#a0402a', '#ffb080'))[k % 3]
        prof = [(R * (1.25 - .45 * sin(pi * min(1, t * 1.3)) * .6 + .22 * t), H * t) for t in np.linspace(0, .97, 8)] + [(R * 1.30, H), (R * 1.05, H * 1.012)]
        lathe(b, p, d, prof, T(c[0]), T(c[1]), 'halm', 14, 5, lambda a_, t: 1 + .10 * abs(cos(4 * a_ + k)), (0, .03), k, (A(T(c[0])) * .35, A(T(c[1])) * .6))
    return [], b, 1.0


def anemone():
    b = Builder()
    lathe(b, (0, 0, -.03), Z, [(.13, 0), (.10, .06), (.11, .12), (.15, .15), (.03, .155)], T('#8a3a5a'), T('#f0a0b0'), 'ader', 18, 5, None, (0, .02))
    for k in range(48):
        a, r = k * 2.4, .03 + .115 * (k / 48) ** .5
        d = V((cos(a) * r * 7, sin(a) * r * 7, 1)).normalized()
        p = V((cos(a) * r, sin(a) * r, .115))
        L = u(.15, .27)
        e = V((cos(a), sin(a), 0))
        pts = [p, p + d * L * .5, p + d * L * .85 + e * .03, p + d * L + e * .06 - Z * .01]
        tube(b, pts, [.011, .009, .008, .007], 5, T('#5a8a4a') if k % 3 else T('#8a5a90'), tip=T('#e8f5b0') if k % 3 else T('#f8c8f0'), sway=(0, .34), phase=k * .13)
        bulb(b, pts[-1], .011, (.95, .55, 1.0) if k % 3 else (.4, 1.2, .8), .34, k * .13, 1.0, 1, 5)
    return [], b, .38


def leuchtlilie():
    """Deep sea: a jointed stalk carries a ring of arms that comb the current; the arms carry rows of lights."""
    b = Builder()
    H = 1.9
    at = lambda t: V((.10 * sin(t * 3), .06 * sin(t * 4 + 1), -.1 + (H + .1) * t))
    tube(b, [at(i / 14) for i in range(15)], [.020 + .006 * (i % 2) for i in range(15)], 7, T('#8a7a9a'), tip=T('#e0c8e8'), sway=(0, .26))
    c = at(1)
    lathe(b, c - Z * .04, Z, [(.025, 0), (.075, .05), (.085, .12), (.06, .15)], T('#6a3a7a'), T('#f0b0e0'), 'ader', 12, 5, None, (.26, .27))
    for k in range(14):
        a = k * tau / 14
        d = V((cos(a), sin(a), 0))
        pts = [c + Z * .08 + d * (.06 + .62 * sin(t * 1.75)) + Z * (.10 + .55 * t - .60 * t ** 3) for t in np.linspace(0, 1.15, 8)]
        tube(b, pts, [.013 - .0014 * i for i in range(8)], 5, T('#a05aa0'), tip=T('#ffd0e8'), sway=(.27, .42), phase=k * .12)
        for i in range(1, 8):
            for s in (-1, 1):
                e = V((-sin(a), cos(a), 0)) * s + (pts[i] - pts[i - 1]).normalized() * .7
                tube(b, [pts[i], pts[i] + e * .10], [.004, .001], 3, T('#d890c0'), tip=T('#ffe8f4'), sway=(.27 + .02 * i, .30 + .02 * i), phase=k * .12)
            bulb(b, pts[i], .010, (.35, .85, 1.6) if (i + k) % 3 else (1.5, .5, 1.1), .27 + .02 * i, k * .12, 1.0, 1, 5)
    for k in range(6):
        a = k * tau / 6
        d = V((cos(a), sin(a), 0))
        tube(b, [Z * .05, d * .14 - Z * .02, d * .26 - Z * .10], [.020, .012, .004], 5, T('#6a5a78'))
    return [], b, 2.4


KINDS2 = {f.__name__: f for f in (ballonbaum, haengeranke, riesenpilz, pilzgruppe, glutdorn, frostfeder, kristallkraut, tang, seegras, hirnkoralle, geweihkoralle, faecherkoralle, roehrenschwamm, anemone, leuchtlilie)}

if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:]
    clean()
    kind = args[0]
    flora.RNG.seed(sum(map(ord, kind)))
    solid, b, H = KINDS2[kind]()
    leaves = b.object(kind.capitalize() + '_Laub', atlas())
    tris = export(kind, solid + [leaves])
    (HERE / 'modelle' / (kind + '.json')).write_text(json.dumps(dict(tris=tris, height=H)))
    if 'look' in args:
        top = 0.3 if kind == 'haengeranke' else H
        low = -4.4 if kind == 'haengeranke' else 0
        S = max(top - low, .5)
        look(kind, (-S * 1.05, -S * 1.3, low + S * .85), (0, 0, low + S * .47), (420, 480), 46, 12, threads=int(os.environ.get('T', 6)), ground=low == 0)
