"""Plants of the compass planet: what grows here is held, lined up or lifted by the field.  Each kind is built in three levels of detail.

flora3.py -- <kind>     Model axes: z up, x along the field.  Second UV set: (sway, phase); negative sway has a meaning of its own, see WEHEN in welt/shader.js:
-1 .. -50 floats up and down along the stem by that many metres, -100 - a swings around the stem by a radians."""
import sys
import math
from math import exp, sqrt
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import flora
from flora import *
from flora2 import A, lathe, shade

LAUB, GLUT, RINDE, FILM, WISMUT, EISHAUT, SILBER, OEL = range(8)
IRON, RUST = (.30, .29, .36), (.62, .42, .34)


def weht(b, at, f):
    """Rewrites the wind weights of everything added since `at`: f(point, old) -> (sway, phase)."""
    for i in range(at, len(b.v)):
        b.w[i] = f(b.v[i], b.w[i])


def reif(b, c, U, W, ru, rv, r, n, sides, sway=(0, 0), phase=0, tint=IRON, tip=RUST, von=0., bis=1.):
    pts = [V(c) + V(U) * ru * cos(tau * t) + V(W) * rv * sin(tau * t) for t in np.linspace(von, bis, n + 1)]
    tube(b, pts, [r * (1 + .25 * sin(7 * i)) if 0 < i < n else r for i in range(n + 1)], sides, tint, sway=sway, phase=phase, mat=RINDE, tip=tip)


def haut(b, rim, core, rings, bulge, sway, phase, tint=(.62, .62, .62), t0=0., t1=1.):
    """Thin skin between two lines with the same number of points; the colour bands follow the distance from the rim."""
    n = len(rim) - 1
    rim, core = [V(p) for p in rim], [V(p) for p in core]
    m = V((0, 0, 0))
    for i in range(n):
        m += (rim[i] - core[i]).cross(rim[i + 1] - core[i])
    m = m.normalized() if m.length > 1e-6 else Y
    v, nn, uv, c, w = [], [], [], [], []
    for j in range(rings + 1):
        t = j / rings
        for i in range(n + 1):
            belly = sin(pi * t) if t1 < 1 or core[0] != core[n // 2] else 1 - (1 - t) ** 2
            v.append(rim[i] * (1 - t) + core[i] * t + m * bulge * belly)
            nn.append(m + (core[i] - rim[i]) * -.10 * bulge)
            uv.append(uvin('ader', abs((i * 8 / n) % 4 - 2) - 1, t0 + (t1 - t0) * t))
            c.append(tuple(A(tint) * (.85 + .3 * t)))
            w.append((sway * belly, phase + i * .35))
    b.add(v, nn, uv, c, w, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(rings) for i in range(n)], FILM)


def stamm(b, pts, radii, sides, foot=5, reach=1.0, sway=(0, .05), k0=0):
    tube(b, pts, radii, sides, IRON, sway=sway, mat=RINDE, tip=RUST)
    for i in range(foot):
        a = i * tau / foot + k0
        d = V((cos(a), sin(a), 0))
        p = V(pts[0])
        tube(b, [p + d * radii[0] * .3 + Z * reach * .62, p + d * reach * .42 + Z * reach * .30, p + d * reach - Z * .12], [radii[0] * .55, radii[0] * .42, radii[0] * .10], max(4, sides - 3), IRON, mat=RINDE, tip=RUST)


# ---------------------------------------------------------------- grassland: skins stretched between the lines of the field
def filmbaum(g):
    """Butterfly of nested field lines around a short stem, skins between them."""
    b = Builder()
    n = (26, 14, 8)[g]
    c = V((0, 0, 3.0))
    stamm(b, [(0, 0, -.3), (.05, 0, .8), (-.06, .02, 1.9), (0, 0, 3.0), (.02, 0, 3.9)], [.30, .21, .17, .20, .05], (9, 6, 4)[g], 5 if g < 2 else 0)
    for side, sizes, yaw in ((1, (1.5, 2.7, 3.9, 5.0), .10), (-1, (1.3, 2.3, 3.4, 4.3), -.16)):
        U = V((side * cos(yaw), sin(yaw), 0))
        old = None
        for i, S in enumerate(sizes):
            w = np.linspace(.16, pi - .16, n + 1)
            drop = V((0, 0, 1)) * -.02 * S * S
            line = [c + U * S * sin(t) ** 3 + Z * S * 1.12 * sin(t) ** 2 * cos(t) + drop * sin(t) + V((0, 1, 0)) * .05 * S * sin(2 * t + i) for t in w]
            ph = i * .5 + side
            tube(b, line, [.040 + .012 * S * (1 - .6 * sin(t)) for t in w], (6, 4, 3)[g], IRON, sway=(.02 * i, .02 * i), phase=ph, mat=RINDE, tip=RUST)
            if i == 0:
                haut(b, line, [c + U * .25] * (n + 1), (3, 2, 1)[g], .10, .10, ph, t0=.75)
            elif i != 2 or side > 0:
                haut(b, line, old, (4, 2, 1)[g], .16 * (-1) ** i, .16, ph, t0=.0 + .22 * (3 - i), t1=.22 * (4 - i))
            old = line
            if g == 0:
                for k in range(3, n - 2, 2):
                    d = (line[k] - c).normalized()
                    tube(b, [line[k], line[k] + d * u(.16, .42)], [.020, .002], 4, IRON, mat=RINDE, tip=(.9, .7, .45), sway=(.02 * i, .02 * i), phase=ph)
    return b, 5.4


def trommelbaum(g):
    """A bowed stem that carries drum skins, the largest in the middle."""
    b = Builder()
    n = (26, 14, 8)[g]
    at = lambda t: V((2.3 * sin(t * 2.0) - .9 * t, .12 * sin(t * 5), -.3 + 6.4 * t - 1.0 * t ** 3))
    stamm(b, [at(t) for t in np.linspace(0, 1, (12, 7, 4)[g])], list(np.linspace(.32, .05, (12, 7, 4)[g])), (9, 6, 4)[g], 5 if g < 2 else 0)
    for i, (t, R, a, yaw) in enumerate(((.34, 1.15, -1, .5), (.46, 1.75, 1, -.25), (.62, 1.55, -1, .2), (.76, 1.15, 1, -.4), (.88, .80, -1, .3), (.98, .55, 1, 0))):
        p = at(t)
        U = V((cos(yaw), sin(yaw), 0))
        c = p + U * a * R * .82 + Z * R * .45
        W = (Z + U * -a * .25).normalized()
        reif(b, c, U * -a, W, R, R * 1.12, .055, n, (6, 4, 3)[g], (.03, .03), i * .9)
        rim = [c + U * -a * R * cos(q) + W * R * 1.12 * sin(q) for q in np.linspace(0, tau, n + 1)]
        haut(b, rim, [c] * (n + 1), (4, 2, 1)[g], .22 * R, .22, i * .9)
        if g == 0:
            for k in range(0, n, 2):
                d = (rim[k] - c).normalized()
                tube(b, [rim[k], rim[k] + d * u(.10, .30)], [.018, .002], 4, IRON, mat=RINDE, tip=(.9, .7, .45), sway=(.03, .03), phase=i * .9)
    return b, 6.6


# ---------------------------------------------------------------- forest: rings of foliage float around an iron stem, as ring magnets do on a rod
def ringbaum(g):
    """The trunk ends in the middle of the air.  Above it a spindle floats and carries rings, like the planet in the sky."""
    b = Builder()
    m = (10, 5, 3)[g]
    pts = [V((.18 * sin(t * 2.6), .12 * sin(t * 4 + 1), 5.6 * t - .3)) for t in np.linspace(0, 1, m)]
    stamm(b, pts, [.42 * (1 - t) ** 1.6 + .16 + .16 * max(0, t - .8) * 5 * (t > .8) for t in np.linspace(0, 1, m)], (10, 6, 4)[g], 6 if g < 2 else 0, 1.5, (0, 0))
    top = pts[-1]
    for i in range((9, 5, 0)[g]):                              # prongs that hold nothing
        a = i * tau / (9, 5)[min(g, 1)]
        d = V((cos(a), sin(a), 0))
        tube(b, [top + d * .22 - Z * .10, top + d * .52 + Z * .22, top + d * .46 + Z * .80], [.085, .055, .006], (5, 3)[min(g, 1)], IRON, mat=RINDE, tip=RUST)
    # the floating crown: a spindle, pitted like a cone
    at = len(b.v)
    k, n = (12, 7, 4)[g], (15, 8, 4)[g]
    z0, L = 6.35, 6.9
    lathe(b, (top.x, top.y, z0), Z, [((.40 * sin(pi * t) ** .75 * (1 - .45 * t) + .012) * (1 + (.12 * sin(t * 46) if g == 0 else 0)), L * t) for t in np.linspace(0, 1, n + 1)], (.34, .31, .40), (.75, .55, .45), 'ader', k, 6, mat=RINDE)
    weht(b, at, lambda p, w: (-1 - .16, 0))
    for i, (z, R, kipp) in enumerate([(3.7, 1.25, .10), (7.75, 1.75, .13), (9.0, 2.75, .10), (10.2, 3.35, .07), (11.45, 1.95, .12), (12.35, 1.0, .15)]):
        if g == 2 and i in (0, 5):
            continue
        at = len(b.v)
        c = V((top.x * min(1, z / 5.6), top.y * min(1, z / 5.6), z))
        ax = V((kipp * sin(i * 2.1), kipp * cos(i * 1.7), 1)).normalized()
        U = ax.orthogonal().normalized()
        W = ax.cross(U)
        N = (int(20 + 7 * R), int(10 + 3 * R), 11)[g]
        q = lambda a, r, h: c + (U * cos(a) + W * sin(a)) * r + ax * h
        A_ = np.linspace(0, tau, N + 1)
        rand = lambda a: R * (1 + .035 * sin(5 * a + i) + .020 * sin(9 * a + 2 * i))
        rim = [q(a, rand(a), R * (.05 * sin(3 * a + i * 2) - .06)) for a in A_]
        core = [q(a, R * .46, R * .03 * sin(3 * a + i * 2)) for a in A_]
        haut(b, rim, core, (4, 2, 1)[g], .05 * R, 0, 0, t0=.02, t1=.98)
        if g < 2:
            tube(b, core, [(.045, .055)[g]] * (N + 1), (5, 3)[g], IRON, mat=RINDE, tip=IRON)
        if g == 0:
            tube(b, rim, [.028] * (N + 1), 4, IRON, mat=RINDE, tip=IRON)
            for j in range(int(5 + 3 * R)):                    # veins under the skin
                a = (j + .3 * sin(j * 5)) * tau / int(5 + 3 * R)
                tube(b, [q(a, R * .46, -.02), q(a + .10, R * .76, -.03 - .02 * R), q(a + .05, rand(a + .05) * 1.05, R * (.05 * sin(3 * a + i * 2) - .06))], [.030, .020, .006], 3, IRON, mat=RINDE, tip=RUST)
        weht(b, at, lambda p, w: (-1 - (.12 + .035 * i) * (z > 5 or .4), i * 1.1))
    return b, 13.4


# ---------------------------------------------------------------- bog: a coil that swings like a spring and keeps its seed afloat in the middle
def spulenbaum(g):
    b = Builder()
    H, turns = 4.6, 4.6
    n = (92, 46, 26)[g]
    r = lambda t: 1.25 * (1 - .45 * t) * min(1, .35 + t * 6)
    at = lambda t: V((r(t) * cos(tau * turns * t), r(t) * sin(tau * turns * t), -.25 + (H + .25) * t ** .92))
    a0 = len(b.v)
    tube(b, [at(i / n) for i in range(n + 1)], [.155 * (1 - .68 * i / n) for i in range(n + 1)], (8, 5, 3)[g], IRON, mat=RINDE, tip=RUST)
    step = (1, 1, 1)[g]
    for i in range(3, n, step):
        t = i / n
        p, q = at(t), V((cos(tau * turns * t), sin(tau * turns * t), 0))
        L = (.62 + .30 * sin(t * 40)) * (1 - .35 * t)
        wide = r(t) * tau * turns / n * 1.25
        card(b, p + Z * .02, q * .55 - Z, L, wide, 'band' if g < 2 else 'halm', q, shade((.42, .42, .46)), 0, 0, .05, (3, 2, 1)[g], shade((.95, .92, .98)))
        if g == 0 and i % 2:
            card(b, p, q + Z * .5, .34, .20, 'schmal', Z - q * .3, shade((.6, .6, .62)), 0, 0, .3, 2, shade((1, 1, 1)))
    weht(b, a0, lambda p, w: (-1 - .30 * max(0, p[2] / H) ** 1.2, 0))
    a1 = len(b.v)                                              # the seed: no stalk, only the field holds it
    c = V((0, 0, 2.35))
    k = (18, 10, 6)[g]
    lathe(b, c - Z * .62, Z, [(.02, 0), (.20, .16), (.34, .42), (.38, .66), (.30, .92), (.14, 1.14), (.02, 1.24)], (.5, .5, .5), (.95, .9, .9), 'ader', k, 4, mat=FILM)
    if g < 2:
        for i in range((9, 5)[g]):
            q = i * tau / (9, 5)[g]
            card(b, c + V((cos(q), sin(q), 0)) * .30 - Z * .1, (cos(q), sin(q), -.5), .55, .22, 'feder', V((0, 0, 1)), (.5, .5, .5), 0, 0, .3, 2, (1, 1, 1))
        bulb(b, c - Z * .70, .075, (.30, 1.0, .72), 0, 0, 1.5, GLUT, 6)
    weht(b, a1, lambda p, w: (-1.42, 2.2))
    return b, 4.7


# ---------------------------------------------------------------- desert: compass needles that store water, all pointing the same way
def nadelwaage(g):
    b = Builder()
    n = (16, 9, 5)[g]
    top = V((0, 0, 1.72))
    stamm(b, [(0, 0, -.2), (.03, 0, .5), (-.02, .01, 1.1), (0, 0, 1.70)], [.17, .10, .075, .05], (8, 6, 4)[g], 6 if g < 2 else 0, .85, (0, 0))
    a0 = len(b.v)
    tilt = .50
    ax = V((cos(tilt), 0, sin(tilt)))
    sd = V((0, 1, 0))
    up = ax.cross(sd) * -1
    m = (18, 10, 5)[g]
    v, nn, uv, c = [], [], [], []
    L = 2.25
    for j in range(m + 1):
        t = j / m
        x = 2 * t - 1
        fat = max(.004, (1 - abs(x) ** 1.35)) ** .85
        for k in range(n + 1):
            a = k * tau / n
            rib = 1 + .10 * cos(4 * a * 2)
            q = sd * cos(a) * .40 * fat * rib + up * sin(a) * .27 * fat * rib
            v.append(top + Z * .20 + ax * L * x + q)
            nn.append(sd * cos(a) + up * sin(a) * 1.4 + ax * x * .3)
            uv.append(uvin('ader', abs((k * 8 / n) % 4 - 2) - 1, t))
            c.append(tuple(A((.62, .62, .62)) * (.8 + .3 * abs(x))))
    b.add(v, nn, uv, c, [(0, 0)] * len(v), [(j * (n + 1) + k, j * (n + 1) + k + 1, (j + 1) * (n + 1) + k + 1, (j + 1) * (n + 1) + k) for j in range(m) for k in range(n)], FILM)
    if g < 2:
        for j in range((15, 7)[g]):                            # a comb of bristles along the back, breath holes and roots hanging from the belly
            x = -.8 + 1.6 * j / ((15, 7)[g] - 1)
            p = top + Z * .20 + ax * L * x
            f = (1 - abs(x) ** 1.35) ** .85
            blade(b, p + up * .25 * f, up + ax * x * 1.2, .34 + .5 * f, .07, (.45, .42, .5), (1, .95, .9), 0, 0, .1, (4, 2)[g], .3)
            if g == 0 and j % 2 == 0:
                tube(b, [p - up * .24 * f, p - up * .24 * f - Z * u(.2, .5), p - up * .24 * f - Z * u(.6, .9)], [.014, .009, .003], 4, IRON, mat=RINDE, tip=RUST)
    weht(b, a0, lambda p, w: (-100.16, 0))
    return b, 3.0


# ---------------------------------------------------------------- shore: walks along the water in leaps, every arch strikes root and sends out the next; strings hang in it like in a harp
def bogenlaeufer(g):
    b = Builder()
    n = (20, 11, 6)[g]
    x = -6.2
    for i, (B, H) in enumerate(((3.0, 2.3), (4.6, 4.4), (5.4, 6.2), (3.6, 3.1), (1.9, 1.3))):
        y0, y1 = .35 * sin(i * 2.3), .35 * sin(i * 2.3 + 2.3)
        at = lambda t: V((x + B * t, y0 + (y1 - y0) * t + .10 * B * sin(pi * t) * (-1) ** i, H * sin(pi * t) ** .72 - .35 * (1 - sin(pi * t)) ** 3))
        r = .05 + .028 * H
        T = [t for t in np.linspace(0, 1, n + 1)]                # both feet go on into the ground: on a slope one of them would hang in the air
        tube(b, [at(0) - Z * 2.4] + [at(t) for t in T] + [at(1) - Z * 2.4], [r * .9] + [r * (.62 + .75 * abs(2 * t - 1) ** 1.6) for t in T] + [r * .9], (8, 5, 3)[g], IRON, sway=(0, 0), mat=RINDE, tip=RUST)
        m = max(3, int(B * (3.4, 1.5, .8)[g]))
        for k in range(1, m):
            t = k / m
            p = at(t)
            low = p.z * (.30 + .22 * sin(i + k * 1.3) ** 2)
            q = V((p.x, p.y, low))
            if g < 2:
                tube(b, [p, (p + q) * .5, q], [.012, .009, .010], 3, IRON, mat=RINDE, tip=RUST, sway=(0, .10), phase=k * .5)
            L = min(.95, .22 * H + .18) * (1 if g else u(.8, 1.15))
            card(b, q + Z * L * .55, (0, 0, -1), L, L * (.62, .8, 1.3)[g], 'breit2' if g < 2 else 'halm', Y, shade((.45, .45, .48), .85, 1.1), .16, k * .5, 0, (2, 1, 1)[g], shade((1, .96, .98), .9, 1.1))
            if g == 0 and k % 2:
                card(b, p - Z * .06, (.3 * (-1) ** k, .2, 1), .56, .22, 'feder', Y, shade((.5, .5, .5)), .08, k, .1, 2, (1, 1, 1))
        for f_ in ((0, 1) if g < 2 else ()):                   # roots where an arch touches down
            for k in range((5, 3)[g]):
                a = k * tau / (5, 3)[g] + i
                d = V((cos(a), sin(a), 0))
                p = at(f_)
                tube(b, [p + Z * .50, p + d * .34 + Z * .22, p + d * .80 - Z * .10], [r * .8, r * .5, r * .12], 4, IRON, mat=RINDE, tip=RUST)
            S, p, ring = (18, 9)[g], at(f_), ((.92, .85), (1.15, .50), (1.8, .22), (2.9, .04), (4.3, -.16), (5.6, -.95))   # the foot spreads into the ground: iron that ran down and set
            v, nn, c = [], [], []
            for j, (q, h) in enumerate(ring):
                for k in range(S):
                    a = k * tau / S
                    q_ = r * q * (1 + min(1, j * .3) * (.26 * cos(4 * a + i + f_) + .16 * cos(7 * a + 2 * i)))
                    v.append((p.x + cos(a) * q_, p.y + sin(a) * q_, h * (.6 + 2.2 * r) + .02 * sin(5 * a + j)))
                    nn.append(V((cos(a) * (1 - j / 7), sin(a) * (1 - j / 7), .25 + j * .16)).normalized())
                    c.append(tuple(np.array(IRON) * (1 - j / 5) + np.array(RUST) * (j / 5)))
            b.add(v, nn, [uvin('halm', .3 * cos(k * tau / S * 2), .1 + .16 * j) for j in range(6) for k in range(S)], c, [(0, 0)] * len(v), [((j + 1) * S + k, (j + 1) * S + (k + 1) % S, j * S + (k + 1) % S, j * S + k) for j in range(5) for k in range(S)], RINDE)
        x += B
    return b, 6.4


# ---------------------------------------------------------------- mountains: beads that float above each other over a stump, where the field is strongest
def perlenstab(g):
    b = Builder()
    k = (16, 9, 6)[g]
    stamm(b, [(0, 0, -.25), (.02, 0, .25), (0, 0, .62)], [.36, .27, .36], (10, 7, 5)[g], 7 if g < 2 else 0, .95, (0, 0))
    lathe(b, (0, 0, .50), Z, [(.34, 0), (.52, .16), (.58, .30), (.44, .26), (.10, .12)], (.5, .5, .5), (.9, .9, .9), 'ader', k, 4, mat=FILM)
    if g < 2:
        for i in range((14, 7)[g]):
            a = i * tau / (14, 7)[g]
            blade(b, (cos(a) * .42, sin(a) * .42, .60), (cos(a), sin(a), 1.1), .55, .13, (.42, .42, .42), (1, 1, 1), .05, i, .25, (4, 2)[g], .4)
    z = .98
    for i, R in enumerate((.50, .43, .36, .30, .24, .18, .12)):
        z += R
        at, c = len(b.v), V((.04 * sin(i * 2), .04 * cos(i * 3), z))
        m = (9, 6, 4)[g]
        lathe(b, c - Z * R * .86, Z, [(max(.01, R * sin(pi * j / m)), R * .86 * (1 - cos(pi * j / m))) for j in range(m + 1)], (.55, .55, .55), (.8, .8, .8), 'ader', k, 4, mat=FILM)
        if g < 2 and i < 5:
            for j in range((12, 6)[g]):                        # stubble around the waist
                a = j * tau / (12, 6)[g] + i
                d = V((cos(a), sin(a), 0))
                blade(b, c + d * R * .95, d + Z * .25, R * .55, R * .16, (.4, .4, .4), (1, 1, 1), 0, 0, 0, (2, 1)[g], .3)
        weht(b, at, lambda p, w: (-1 - .035 * (i + 1), 6.0 - i * .75))
        z += R + .13 + .055 * i
    return b, z


# ---------------------------------------------------------------- bismuth: the field pushes it away, so it grows in the air, in steps, all blocks along the same axes
def treppe(b, c, h, n, tief, hue):
    """A block with half sizes h whose six faces sink towards the middle in n steps; vertex colour = (edge, place in the colours of the oxide)."""
    c = V(c)
    E = (X, Y, Z)
    for a in range(3):
        p, q = (a + 1) % 3, (a + 2) % 3
        for s in (-1, 1):
            u, w, o = E[p], E[q], E[a] * s
            hp, hq, ho = h[p], h[q], h[a]
            m = min(hp, hq)
            t = [m * .80 * k / n for k in range(n + 1)]
            P = lambda k, i, e: c + o * (ho - e) + u * ((hp - t[k]) * (1 if i in (0, 1) else -1)) + w * ((hq - t[k]) * (1 if i in (1, 2) else -1))
            for k in range(n):
                f, f2 = (hue + .11 * k) % 1, (hue + .11 * k + .30) % 1
                for i in range(4):
                    j = (i + 1) % 4
                    nn = V((0, 0, 0)) - (u if i == 0 else w if i == 1 else -u if i == 2 else -w)
                    quad(b, [P(k, i, k * tief), P(k, j, k * tief), P(k + 1, j, k * tief), P(k + 1, i, k * tief)], o, [(0, f), (0, f), (.7, f), (.7, f)], s < 0)
                    quad(b, [P(k + 1, i, k * tief), P(k + 1, j, k * tief), P(k + 1, j, (k + 1) * tief), P(k + 1, i, (k + 1) * tief)], nn, [(0, f2), (0, f2), (1, f2), (1, f2)], s < 0)
            quad(b, [P(n, i, n * tief) for i in range(4)], o, [(1, (hue + .11 * n) % 1)] * 4, s < 0)


def quad(b, p, n, uv, flip):
    b.add(p, [n] * 4, [(0, 0)] * 4, [(e, h, 1) for e, h in uv], [(0, 0)] * 4, [(3, 2, 1, 0) if flip else (0, 1, 2, 3)], WISMUT)


def haufen(b, g, c, S, zahl, seed, hub):
    """Blocks that grew out of each other's corners; the whole heap bobs as one."""
    r = np.random.default_rng(seed)
    at, c = len(b.v), V(c)
    K = [(c, V((S * r.uniform(.8, 1.1), S * r.uniform(.8, 1.1), S * r.uniform(.9, 1.35))))]
    for i in range(zahl):
        o, h = K[int(r.integers(0, max(1, len(K) * 2 // 3)))]
        k = r.uniform(.42, .74)
        d = V([float(r.choice((-1, 1))) for _ in range(3)])
        e = V((h.x * r.uniform(.8, 1.1), h.y * r.uniform(.8, 1.1), h.z * r.uniform(.8, 1.2))) * k
        K.append((o + V((d.x * h.x * r.uniform(.6, 1.05), d.y * h.y * r.uniform(.6, 1.05), d.z * h.z * r.uniform(.6, 1.05))), e))
    n = (5, 3, 1)[g]
    for i, (o, h) in enumerate(K if g < 2 else K[:max(3, zahl // 2)]):
        m = min(h.x, h.y, h.z)
        treppe(b, o, h, max(1, n if m > S * .4 else n - 2), m * .72 / 5 * (5 / max(1, n if m > S * .4 else n - 2)) * .55, r.uniform(0, 1) * .35 + .12 * i)
    weht(b, at, lambda p, w: (-1 - hub, seed * 1.7))


def wismut1(g):
    b = Builder()
    haufen(b, g, (0, 0, 4.0), 1.35, 13, 3, .26)
    for i, (x, y, z, s) in enumerate(((2.9, .8, 1.7, .42), (-2.3, -1.9, 2.2, .50), (-1.2, 2.8, 1.3, .30), (1.4, -2.7, 5.9, .34), (-3.2, 1.0, 5.0, .26), (.6, .4, 8.3, .36))):
        haufen(b, g, (x, y, z), s, 4 if g == 0 else 2, 11 + i, .34 + .05 * i)
    return b, 9.


def wismut2(g):
    b = Builder()
    haufen(b, g, (0, 0, 1.15), .42, 7, 5, .12)
    for i, (x, y, z, s) in enumerate(((.95, .5, .55, .16), (-.8, -.7, .8, .20), (-.3, .9, 1.9, .13))):
        haufen(b, g, (x, y, z), s, 3 if g == 0 else 1, 21 + i, .16)
    return b, 2.3


# ---------------------------------------------------------------- polar ice: frozen oxygen is magnetic, it grows in thin panes that all stand in the line of the field
def scheibe(b, g, x, y0, H, B, lean, seed, ph):
    """One pane in the plane of the field.  Vertex colour = (way from the rim inwards, one number per pane, height)."""
    r = np.random.default_rng(seed)
    n, m = ((22, 7), (12, 5), (6, 3))[g]
    z1, z2, z3, sp = r.uniform(.25, .5), r.uniform(.6, .85), r.uniform(.8, 1.5), r.uniform(0, 1)
    kerbe = lambda t: 1 - .20 * exp(-((t - z1) / .035) ** 2) - .26 * exp(-((t - z2) / .03) ** 2)
    v, c, w = [], [], []
    for j in range(n + 1):
        t = j / n
        hw = B * (.30 + .95 * t ** z3) * max(0., 1 - t) ** .55
        mitte = y0 + lean * H * t ** 1.7
        a, e = mitte - hw * (1.05 if sp > .5 else kerbe(t)), mitte + hw * (kerbe(t) if sp > .5 else 1.05)
        for i in range(m + 1):
            q = i / m
            v.append((a + (e - a) * q, x + .10 * sin(3 * t + ph) + .05 * sin(5 * q + ph), -1.8 + (H + 1.8) * t))
            c.append((min(1., min(q, 1 - q) * 2 * min(1, (e - a) / (1.2 * B)) + 0 * t, (1 - t) * 1.6), (seed * .37) % 1, t))
            w.append((.05 * t * t, ph))
    b.add(v, [(0, -1, 0)] * len(v), [(0, 0)] * len(v), c, w, [(j * (m + 1) + i, j * (m + 1) + i + 1, (j + 1) * (m + 1) + i + 1, (j + 1) * (m + 1) + i) for j in range(n) for i in range(m)], EISHAUT)
    if g == 2:
        return
    # the pane breaks out of a crowd of splinters: short thick crystals, frosted where they leave the ground, most of them along its foot
    S, k = (6, 4)[g], (H / 12) ** .6
    for i in range((13, 6)[g]):
        q = r.uniform(-1, 1)
        L = k * r.uniform(.45, 1.9) * (1.25 - .75 * abs(q)) * (1, 1.3)[g]
        d = V((q * .75 + r.uniform(-.25, .25), r.uniform(-.75, .75), 1)).normalized()
        e, dick = d.cross(X).normalized(), L * r.uniform(.10, .19)
        f, p = d.cross(e), V((y0 + q * B * .55, x + r.uniform(-.30, .30) * k, -.35 * L))
        v, nn, c, w = [], [], [], []
        for t, u_ in ((0, .85), (.55, 1.), (.86, .62), (1, .03)):
            for j in range(S):
                a = (e * cos(j * tau / S) * .55 + f * sin(j * tau / S)) * dick * u_ * (1 + .25 * r.uniform(-1, 1) * (t > .5))
                v.append(p + d * L * t + a)
                nn.append((a.normalized() + d * .3).normalized())
                c.append((.12 + .5 * (j % 2), (seed * .37 + i * .13) % 1, .04 + .24 * t))
                w.append((0, ph))
        b.add(v, nn, [(0, 0)] * len(v), c, w, [(h * S + j, h * S + (j + 1) % S, h * S + S + (j + 1) % S, h * S + S + j) for h in range(3) for j in range(S)], EISHAUT)


def scheibe1(g):
    b = Builder()
    for i, (x, y, H, B, l) in enumerate(((-4.6, .6, 6.5, 1.5, .10), (-3.0, -.5, 10.5, 2.3, .16), (-1.5, .8, 15.0, 3.0, .22), (.1, -.2, 12.0, 2.5, .15), (1.5, 1.0, 17.5, 3.3, .26), (3.1, -.4, 9.0, 2.1, .13), (4.7, .3, 5.0, 1.3, .08))):
        scheibe(b, g, x, y, H, B, l, 31 + i, i * 1.3)
    return b, 17.


def scheibe2(g):
    b = Builder()
    for i, (x, y, H, B, l) in enumerate(((-1.0, .1, 1.5, .5, .12), (-.5, -.2, 2.6, .75, .20), (0., .2, 2.0, .62, .16), (.42, -.1, 3.1, .82, .24), (.95, .1, 1.2, .45, .10))):
        scheibe(b, min(2, g + 1), x, y, H, B, l, 51 + i, i * 1.1)
    return b, 3.


# ---------------------------------------------------------------- the sea is full of iron: metal grows in it, beads hang in chains, drops bristle
WEITE = [1.]                                                   # gaps between side needles, wider in the light versions
KUPFER, SILB, GOLD = A((.62, .27, .15)), A((.66, .68, .74)), A((.78, .60, .30))


def zweig(b, p, d, n, L, r, weg, tiefe, stufe, rnd, hell):
    """A crystal of metal: a straight needle with side needles at sixty degrees, all in one plane, and again on those."""
    q, col = p + d * L, lambda t: tuple(KUPFER * (1 - t) + (SILB if hell < .72 else GOLD) * t)
    s = d.cross(n)
    v, nn, c, w = [], [], [], []
    for t, k in ((0, 1.), (.55, .62), (1, .03)):
        for a, bb in ((s, .9), (n, .42), (-s, .9), (-n, .42)):
            v.append(p + d * L * t + a * r * k * bb)
            nn.append((a + d * .15).normalized())
            c.append(col(min(1, .25 * tiefe + .55 * t + .1)))
            w.append((.004 * (weg + L * t), (weg + L * t)))
    b.add(v, nn, [(0, 0)] * 12, c, w, [(j * 4 + i, j * 4 + (i + 1) % 4, j * 4 + 4 + (i + 1) % 4, j * 4 + 4 + i) for j in range(2) for i in range(4)], SILBER)
    if tiefe >= stufe or L < .10:
        return
    m = max(2, int(L / (r * (5.2 if tiefe == 0 else 6.5) * WEITE[0])))
    for i in range(m):
        t = (i + .6) / (m + .4)
        l = L * (.60 if tiefe == 0 else .42) * (1 - t) ** .8 * (.35 + .65 * min(1, t * 4)) * rnd.uniform(.75, 1.15)
        for e in (-1, 1):
            if rnd.random() < .93:
                zweig(b, p + d * L * t, (d * .5 + s * e * .866).normalized(), n, l, r * .55 * (1 - .4 * t), weg + L * t, tiefe + 1, stufe, rnd, hell)


def farn(b, g, wedel, H, r, seed, stufe):
    """Fronds that bow over along the field, made of straight crystals set end to end."""
    import random
    rnd, WEITE[0] = random.Random(seed), (1.25, 1.9, 2.6)[g]
    for i, (az, bogen, k) in enumerate(wedel):
        U = V((cos(az), sin(az), 0))
        n = V((-sin(az), cos(az), 0))
        p, w, weg, S = V((U.x * .1, U.y * .1, -.25)), .10 if bogen >= 0 else -.10, 0, 5
        for j in range(S):
            d = (Z * cos(w) + U * sin(w)).normalized()
            L = H * k / S * (1.25 - .12 * j)
            rr = r * k * (1 - j / (S + .3))
            zweig(b, p, d, n, L * 1.06, rr, weg, 9, 9, rnd, .1 * i)
            m = (4, 3, 2)[g]
            for t in range(m):
                q = p + d * L * (t + .5) / m
                l = H * k * .36 * (1 - ((j + (t + .5) / m) / S) ** 1.6) * rnd.uniform(.8, 1.15) * min(1, .45 + j * .4)
                for e in (-1, 1):
                    zweig(b, q, (d * .5 + d.cross(n) * e * .866).normalized(), n, l, rr * .55, weg + L * (t + .5) / m, 1, stufe - (g > 1), rnd, .1 * i + .3 * rnd.random())
            p, weg, w = p + d * L, weg + L, w + bogen


def silberfarn1(g):
    b = Builder()
    farn(b, g, ((.05, .34, 1.), (-.10, .20, .82), (pi + .08, .36, .9), (pi - .15, .16, .62), (.3, .06, .74)), 9.5, .17, 5, 2)
    return b, 9.


def silberfarn2(g):
    b = Builder()
    farn(b, g, ((.0, .26, 1.), (pi + .1, .30, .85), (.2, .05, .7)), 2.2, .042, 8, 2)
    return b, 2.1


def stachelball(g):
    """A drop of black oil full of iron: the field pulls it into spikes that rise and fall in waves.  Radius 1, middle at height 1; sway -200 - k = share k of the height of a spike."""
    b = Builder()
    n, S = (110, 60, 26)[g], (7, 5, 3)[g]
    M = Z * 1.0
    r0 = 2.05 / sqrt(n)
    lathe(b, (0, 0, 0), Z, [(sin(pi * q / 8) * .985 * .86, 1 - cos(pi * q / 8) * .985 * 1.16) for q in range(9)], (.035, .030, .055), (.035, .030, .055), n=(18, 12, 8)[g], repeat=1, sway=(0, 0), mat=OEL)
    for i in range(n):
        z = 1 - 2 * (i + .5) / n
        a = i * 2.399963
        pol = .10 + 1.15 * min(1, max(0, (abs(z) - .30) / .45)) ** 1.5      # the field draws it out into a spindle: two crowns of spikes at its poles, a bare waist between them
        d = V((sqrt(1 - z * z) * cos(a), sqrt(1 - z * z) * sin(a), z))
        e = d.orthogonal().normalized()
        f = d.cross(e)
        v, nn, w = [], [], []
        for q, h, k in ((1.02, .97, 0.), (.50, 1.05, .10), (.16, 1.17, .45), (.0, 1.30, 1.)):
            for j in range(S):
                t = e * cos(j * tau / S) + f * sin(j * tau / S)
                o = (d + t * r0 * q).normalized() * (.97 + (h - .97) * pol)
                v.append(M + V((o.x * .86, o.y * .86, o.z * 1.16)))
                nn.append((d * (1.1 if q > .9 else 1.4 - 1.05 * pol) + t).normalized())
                w.append((-200 - k * pol, i * .3))
        b.add(v, nn, [(0, 0)] * len(v), [(.035, .030, .055)] * len(v), w, [(k * S + j, k * S + (j + 1) % S, k * S + S + (j + 1) % S, k * S + S + j) for k in range(3) for j in range(S)], OEL)
    return b, 2.3


def oelkrone(g, R, H, a, n):
    """The black liquid of the moor stands up in the field: a tall spike in the middle, lower ones around it in a hexagon, all with wide smooth feet.  Origin on the pool; sway -300 - k = share k of the height."""
    b = Builder()
    r = np.random.default_rng(n)
    S, K = (16, 9, 5)[g], (9, 6, 4)[g]
    for i in range(-n, n + 1):
        for j in range(-n, n + 1):
            x, y = a * (i + j / 2), a * j * .866
            d = sqrt(x * x + y * y)
            if d > R or (g == 2 and d > R * .62):
                continue
            h = H * math.exp(-(d / (R * .46)) ** 2) * r.uniform(.82, 1.12) + .06 * H
            w0 = a * (.60 + .16 * math.exp(-(d / (R * .4)) ** 2))
            x, y = x + a * .10 * r.uniform(-1, 1), y + a * .10 * r.uniform(-1, 1)
            v, nn, w = [], [], []
            for q in range(K + 1):
                t = q / K
                rad = w0 * ((1 - t) ** 1.9 * .86 + .14 * (1 - t) ** .5)                # a wide foot, then slender, rounded at the tip
                z = h * t ** 1.25 - .10 * a * (q == 0)
                steig = .15 + 1.6 * (1 - t) ** 2 if q < K else 6
                for s in range(S):
                    c, e = cos(s * tau / S), sin(s * tau / S)
                    v.append(V((x * (1 + .10 * t * h / H) + c * rad, y * (1 + .10 * t * h / H) + e * rad, z)))
                    nn.append(V((c, e, steig * (.55 if q else 2.5))).normalized())
                    w.append((-300 - t, d / R * 2.6 + .35 * r.random() * 0 + i * .37))
            b.add(v, nn, [(0, 0)] * len(v), [(.020, .016, .030)] * len(v), w, [(q * S + s, q * S + (s + 1) % S, q * S + S + (s + 1) % S, q * S + S + s) for q in range(K) for s in range(S)], OEL)
    return b, H


def oelkrone1(g):
    return oelkrone(g, 5.2, 7.0, 1.55, 4)


def oelkrone2(g):
    return oelkrone(g, 1.9, 1.7, .62, 4)


def kugelkette(g):
    """Chains of iron beads that stand up from the ground, each bead held by the one below."""
    b = Builder()
    r = np.random.default_rng(12)
    for i in range(6):
        a, H = r.uniform(0, tau), r.uniform(5., 9.5) if i else 11.
        p, z, k, R0 = V((cos(a), sin(a), 0)) * (r.uniform(.3, 1.1) if i else 0), 0., 0, r.uniform(.15, .22) if i else .27
        while z < H:
            t = z / H
            rad = R0 * (1 - .72 * t) * (1.5 if k % 7 == 0 else 1)
            z += rad * (1 if g < 2 else 2.2)
            c = p + Z * z + V((cos(a + t * 2), sin(a + t * 2), 0)) * .5 * t
            S, ring = ((12, 7), (6, 4), (4, 2))[g]
            v, nn, w, c_ = [], [], [], A((.30, .27, .33)) if k % 7 else GOLD
            for j in range(ring + 1):
                th = pi * j / ring
                for m in range(S):
                    q = V((sin(th) * cos(m * tau / S), sin(th) * sin(m * tau / S), cos(th) * (1 if g < 2 else 2.2)))
                    v.append(c + q * rad)
                    nn.append(q.normalized())
                    w.append((.02 + .10 * t, t * 2 + i))
            b.add(v, nn, [(0, 0)] * len(v), [tuple(c_)] * len(v), w, [(j * S + S + m, j * S + S + (m + 1) % S, j * S + (m + 1) % S, j * S + m) for j in range(ring) for m in range(S)], SILBER)
            z += rad * (1 if g < 2 else 2.2)
            k += 1 if g < 2 else 2
    return b, 11.


KINDS3 = {f.__name__: f for f in (oelkrone1, oelkrone2, silberfarn1, silberfarn2, stachelball, kugelkette, scheibe1, scheibe2, wismut1, wismut2, filmbaum, trommelbaum, ringbaum, spulenbaum, nadelwaage, perlenstab, bogenlaeufer)}


def baue(kind, f):
    leaf, glow = atlas()
    im = {k: bpy.data.images[bpy.data.images.find(n)] for k, n in (('color', 'laub_color.png'), ('normal', 'laub_normal.jpg'))}
    mats = [leaf, glow, material('Rinde', dict(im, rough=.62), None, True), material('Film', dict(im, rough=.30), None, True), bpy.data.materials.new('Wismut'), bpy.data.materials.new('Eishaut'), *(bpy.data.materials.new(n) for n in ('Silber', 'Oel', 'Blitz', 'Teller'))]
    for g in range(3):
        flora.RNG.seed(sum(map(ord, kind)))
        b, H = f(g)
        if g == 1:                                             # light versions carry only the names of the materials
            for m in mats:
                m.name += '_voll'
            mats = [bpy.data.materials.new(n) for n in ('Laub', 'Glut', 'Rinde', 'Film', 'Wismut', 'Eishaut', 'Silber', 'Oel', 'Blitz', 'Teller')]
        o = b.object(kind.capitalize() + str(g), mats)
        tris = export(kind + ('' if g == 0 else f'_{g}'), [o])
        if g == 0:
            (HERE / 'modelle' / (kind + '.json')).write_text(json.dumps(dict(tris=tris, height=H)))
        bpy.data.objects.remove(o)


if __name__ == '__main__':
    clean()
    for kind in sys.argv[sys.argv.index('--') + 1:]:
        baue(kind, KINDS3[kind])
