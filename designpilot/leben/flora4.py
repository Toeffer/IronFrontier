"""Plants of round 3 that do something: strings between two poles that ring, horns with a spark climbing between them, plates on which dust draws the figures of their own sound.

flora4.py -- <kind>     Same rules as flora3.py.  Sway codes: -400 a spark between two horns, -500 - a a string that swings by a metres."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import flora3
from flora3 import *

BLITZ, TELLER = 8, 9


def harfe(g):
    """A horseshoe that grew out of the ground.  Between its poles fine wires hang along the lines of its own field."""
    b = Builder()
    r = np.random.default_rng(5)
    H, W0 = 5.4, 1.25
    # the two prongs: out of one foot, apart, and back towards each other at the tips
    def ast(s, t):
        x = W0 * (1.18 * sin(pi * min(1, t * 1.12) * .56) ** .8 - .30 * max(0, t - .62) ** 1.4 * 3)
        return V((s * x + .10 * sin(5 * t + s), .16 * sin(3.1 * t + 1.7 * s), .25 + H * t ** 1.05 * (1 if s > 0 else .93)))
    n = (22, 12, 7)[g]
    for s in (-1, 1):
        pts = [V((s * .04, 0, -.35))] + [ast(s, i / n) for i in range(n + 1)]
        rad = [.40] + [(.27 * (1 - t) ** 1.5 + .13 + .035 * sin(t * 23 + s) * (g < 2) + (.10 * exp(-((t - .97) / .05) ** 2))) for t in np.linspace(0, 1, n + 1)]
        tube(b, pts, rad, (12, 8, 5)[g], (.34, .32, .38) if s < 0 else (.42, .30, .24), sway=(0, .03), mat=FILM if s > 0 else RINDE, tip=(.8, .55, .4) if s < 0 else (.9, .9, .9))
        if g < 2:                                              # scales of old skin that peel off the outside
            for i in range((26, 11)[g]):
                t = r.uniform(.05, .9)
                p = ast(s, t)
                d = V((s * 1, r.uniform(-1.2, 1.2), -.25)).normalized()
                blade(b, p + d * .15, d + Z * .9, r.uniform(.35, .75) * (1.2 - .6 * t), r.uniform(.10, .20), (.40, .38, .42), (1, 1, 1), .03, i, .5, (4, 2)[g], .3)
    for i in range((6, 5, 0)[g]):
        a = i * tau / 6 + .3
        d = V((cos(a), sin(a), 0))
        tube(b, [d * .2 + Z * .55, d * .8 + Z * .22, d * 1.5 - Z * .15], [.24, .17, .04], (7, 5, 4)[g], IRON, mat=RINDE, tip=RUST)
    # wires: straight and short deep between the prongs, higher and higher arches over the tips
    m = (46, 24, 10)[g]
    N = (22, 13, 8)[g]
    for i in range(m):
        q = i / (m - 1)
        t = .24 + .76 * min(1, q * 1.35)
        hoch = .10 + .30 * q + (4.2 * max(0, q - .45) ** 1.6)
        weit = 1 + .9 * max(0, q - .5)
        a, e = ast(-1, t), ast(1, t)
        qy = (r.uniform(-1, 1) * (.10 + 1.25 * max(0, q - .35)))
        at = len(b.v)
        pts = []
        for j in range(N + 1):
            u = j / N
            k = sin(pi * u)
            c = a.lerp(e, .5 - .5 * cos(pi * u) * (1 + .55 * (weit - 1) * k))
            pts.append(c + Z * hoch * k ** .85 + Y * qy * k)
        rr = (.014, .022, .040)[g] * (1 + .6 * (i % 5 == 0))
        tube(b, pts, [rr] * len(pts), (4, 3, 3)[g], (.72, .60, .52) if i % 5 else (1., .70, .36), sway=(0, 0), mat=SILBER)
        ends = [p.copy() for p in pts]
        def f(p, w, a=ends[0], e=ends[-1], i=i, q=q):
            p = V(p)
            u = max(0, min(1, (p - a).dot(e - a) / max(1e-6, (e - a).length_squared)))
            return (-500 - (.05 + .10 * q) * sin(pi * u), i * 1.7)
        weht(b, at, f)
    return b, H + 2.6


def jakob(g):
    """Two horns of iron, set apart by the field.  The glow under them drives a current; a spark is born at the narrow foot and climbs until it tears."""
    b = Builder()
    r = np.random.default_rng(8)
    k = (14, 8, 5)[g]
    paare = [(0, 0, 1., 0.), (.95, .55, .56, .9), (-.75, .75, .42, 2.2), (.2, -.95, .35, 3.3)][:(4, 3, 2)[g]]
    for i, (x, y, s, dreh) in enumerate(paare):
        c0, s0 = cos(dreh * .35), sin(dreh * .35)
        P = lambda u, h: V((x + (u * c0) * s, y + (u * s0) * s, h * s))
        horn = lambda e, t: P(e * (.09 + .62 * max(0, t) ** 1.9), .42 + 2.5 * t)
        for e in (-1, 1):
            pts = [P(e * .16, -.3)] + [horn(e, t) for t in np.linspace(0, 1, k)] + [horn(e, 1) + V((e * .20 * s * c0, e * .2 * s * s0, .02 * s))]
            rad = [.15 * s] + [(.105 * (1 - t) ** .8 + .018) * s for t in np.linspace(0, 1, k)] + [.008 * s]
            tube(b, pts, rad, (9, 6, 4)[g], (.20, .17, .20), sway=(0, 0), mat=FILM, tip=(.9, .9, .9))
            if g < 2:
                for j in range((9, 4)[g]):                     # thorns on the outer side where the current leaks
                    t = (j + .5) / (9, 4)[g]
                    p = horn(e, t)
                    d = V((e * c0, e * s0, .55))
                    tube(b, [p, p + d * .10 * s, p + d * (.22 + .1 * (j % 3)) * s + Z * .05], [.028 * s, .016 * s, .002], 4, (.2, .17, .2), mat=RINDE, tip=RUST)
        # foot: a burr of slag
        lathe(b, P(0, -.25), Z, [(.34 * s, 0), (.36 * s, .22 * s), (.27 * s, .46 * s), (.12 * s, .62 * s), (.02 * s, .60 * s)], (.16, .13, .14), (.5, .3, .2), 'ader', (12, 8, 5)[g], 3, wave=lambda a, t: 1 + .18 * sin(a * 5 + i) * (1 - t), mat=RINDE)
        # the spark: a straight tube along x that the shader bends into place.  x = place between the horns, colour = size of the pair and its turn
        m, q = (22, 14, 8)[g], (4, 3, 3)[g]
        for z in range((2, 1, 1)[g]):
            v, nn, uv, c, w, f = [], [], [], [], [], []
            for j in range(m + 1):
                for n in range(q):
                    a = n * tau / q
                    d = V((0, sin(a), cos(a)))
                    v.append(V((-1 + 2 * j / m, 0, 0)) + d * (.011, .016, .03)[g] * (1 - .4 * z))
                    nn.append(d)
                    uv.append((j / m, z))
                    c.append((s, (dreh * .35 + pi) / tau, (x + 2) / 4))
                    w.append((-400 - z * .1, (y + 2) + 10 * i))
            f = [(j * q + n, j * q + (n + 1) % q, (j + 1) * q + (n + 1) % q, (j + 1) * q + n) for j in range(m) for n in range(q)]
            b.add(v, nn, uv, c, w, f, BLITZ)
    return b, 3.0


def tonteller(g):
    """Plates of iron on one stem, each across the field.  They hum, and the dust that falls on them gathers where they stand still.  Vertex colour = place on the plate, upper side."""
    b = Builder()
    k = (60, 30, 12)[g]
    pts = [V((.05 * sin(i * 1.1), .04 * cos(i * 1.7), -.3 + i * .185)) for i in range(11)]
    tube(b, pts, [.085 - .0045 * i for i in range(9)] + [.030, .002], (8, 6, 4)[g], IRON, mat=RINDE, tip=RUST)
    for i in range(3 if g < 2 else 0):
        a = i * tau / 3 + .4
        d = V((cos(a), sin(a), 0))
        tube(b, [d * .04 + Z * .30, d * .28 + Z * .10, d * .56 - Z * .22], [.055, .042, .012], (6, 4, 3)[g], IRON, mat=RINDE, tip=RUST)
    for i, (z, R, sx, sy, dx, dy) in enumerate([(.34, 1.02, .08, .05, .26, .12), (.70, .66, -.13, .05, -.34, .30), (.98, .80, .04, -.12, .10, -.40), (1.30, .48, .10, .10, .26, .22), (1.56, .34, -.10, .02, -.16, .02)]):
        ax = V((sx, sy, 1)).normalized()
        U = ax.orthogonal().normalized()
        W = ax.cross(U)
        c0 = V((dx * .6, dy * .6, z))
        tube(b, [V((.03 * sin(i), 0, z - .22)), c0 - ax * .02], [.035, .05], (6, 4, 3)[g], IRON, mat=RINDE, tip=RUST)
        ringe = (9, 5, 2)[g]
        v, nn, uv, c, w = [], [], [], [], []
        for lage in (0, 1):                                    # top, then the underside
            for j in range(ringe + 1):
                q = j / ringe
                for n in range(k):
                    a = n * tau / k
                    rr = R * q * (1 + .035 * sin(3 * a + i) + .02 * sin(7 * a + 2 * i))
                    d = U * cos(a) + W * sin(a)
                    v.append(c0 + d * rr + ax * ((.07 * q ** 3 + (.012 if q == 1 else 0)) * R * 1.3 - (.028 * (1 - q ** 4) + .004) * lage))
                    nn.append((ax - d * .18 * q * q) * (1 if not lage else -1))
                    uv.append((0, 0))
                    c.append((.5 + .5 * q * cos(a), .5 + .5 * q * sin(a), 1. - lage))
                    w.append((0, i))
        o = (ringe + 1) * k
        f = [(j * k + n, (j + 1) * k + n, (j + 1) * k + (n + 1) % k, j * k + (n + 1) % k) for j in range(ringe) for n in range(k)]
        f += [(o + j * k + n, o + j * k + (n + 1) % k, o + (j + 1) * k + (n + 1) % k, o + (j + 1) * k + n) for j in range(ringe) for n in range(k)]
        b.add(v, nn, uv, c, w, f, TELLER)
    return b, 2.1


def segel(g):
    """Skins of iron stretched over bent hoops.  The field pushes them up, so they fly on lines from one root and pull at it."""
    b = Builder()
    r = np.random.default_rng(3)
    k = (12, 8, 5)[g]
    lathe(b, (0, 0, -.35), Z, [(.62, 0), (.66, .30), (.52, .58), (.24, .74), (.17, .92), (.24, 1.02), (.13, 1.12), (.02, 1.08)], (.36, .33, .38), (.8, .5, .35), 'ader', (16, 9, 5)[g], 5, wave=lambda a, t: 1 + .10 * sin(a * 6) * (1 - t), mat=RINDE)
    for i in range((6, 4, 0)[g]):
        a = i * tau / (6, 4)[min(g, 1)] + .2
        d = V((cos(a), sin(a), 0))
        tube(b, [d * .35 + Z * .20, d * .95 + Z * .22, d * 1.35 - Z * .15], [.20, .13, .02], (6, 4, 3)[g], IRON, mat=RINDE, tip=RUST)
    for i, (h, weit, a, R, wellen, kipp) in enumerate([(4.6, 1.5, .3, 1.25, 3, .5), (7.4, 1.9, 2.5, 1.75, 2, .7), (11.2, 1.1, 4.6, 2.3, 3, .45)]):
        aus = V((cos(a), sin(a), 0))
        ende = aus * weit + Z * h
        n = (16, 9, 5)[g]
        ph, hub = i * 1.9, .30 + .10 * i
        at = len(b.v)
        line = [V((0, 0, .70)).lerp(ende, j / n) + aus.cross(Z) * .35 * sin(pi * j / n) - aus * .30 * sin(pi * j / n) for j in range(n + 1)]
        tube(b, line, [(.020, .030, .050)[g]] * (n + 1), (4, 3, 3)[g], (.5, .42, .45), mat=RINDE, tip=(.8, .6, .45))
        weht(b, at, lambda p, w: (-1 - hub * max(0, (p[2] - .7) / (h - .7)), ph))
        at = len(b.v)
        ax = (Z + aus.cross(Z) * kipp + aus * .3).normalized()
        U = ax.orthogonal().normalized()
        W = ax.cross(U)
        mitte = ende + ax * R * .95
        N = (36, 20, 11)[g]
        rim = [mitte + (U * cos(q) + W * sin(q)) * R * (1 + .07 * cos(wellen * q + 1)) + ax * R * .34 * cos(wellen * q) for q in np.linspace(0, tau, N + 1)]
        core = [mitte - ax * R * .22 + (U * cos(q) + W * sin(q)) * R * .20 for q in np.linspace(0, tau, N + 1)]
        haut(b, rim, core, (9, 5, 3)[g], -.10 * R, 0, 0, t0=0, t1=1.)
        tube(b, rim, [(.034, .042, .06)[g] * (1 + .2 * i)] * (N + 1), (6, 4, 3)[g], IRON, mat=RINDE, tip=IRON)
        tube(b, core, [(.026, .034, .05)[g]] * (N + 1), (5, 3, 3)[g], IRON, mat=RINDE, tip=IRON)
        for j in range((wellen * 2, wellen, 2)[g]):            # bridle from the hoop down to the line
            tube(b, [ende, rim[int(j * N / (wellen * 2, wellen, 2)[g])]], [(.011, .018, .035)[g]] * 2, 3, (.6, .5, .5), mat=RINDE)
        for j in range((7, 3, 0)[g]):                          # a tail of small rings under the line's end
            q = j / 7
            reif(b, line[-2 - j] if j + 2 <= n else line[0], U, W, .13 - .010 * j, .13 - .010 * j, .014, (10, 6)[min(g, 1)], 3)
        weht(b, at, lambda p, w: (-1 - hub, ph))
    return b, 13.5


def uhrfeder(g):
    """A flat spring of blued iron on a post.  The field winds it up slowly; then it lets go."""
    b = Builder()
    c = .62
    tube(b, [(0, .06, -.50), (.01, .06, .25), (0, .07, c - .03), (0, .045, c + .012), (0, .0, c + .004)], [.045, .026, .020, .015, .003], (9, 5, 3)[g], IRON, mat=RINDE, tip=RUST)
    if g < 2:                                              # it stands in a crust of scale that has grown up the post
        lathe(b, (0, .06, -.50), Z, [(.30, 0), (.17, .40), (.11, .50), (.058, .60), (.028, .72)], (.16, .13, .18), (.42, .30, .34), 'ader', (16, 8)[g], 4, wave=lambda a, t: 1 + (.26 * sin(5 * a) + .12 * sin(11 * a + 1)) * (1 - t), mat=RINDE)
    spiral = lambda th: .035 + .0142 * th
    ende = 4.4 * tau
    n = (150, 60, 22)[g]
    q = lambda th, r: V((cos(th) * r, 0, c + sin(th) * r))
    v, nn, uv, cc, w = [], [], [], [], []
    for i in range(n + 1):
        th = ende * i / n
        breit = .055 * (1 - .5 * (i / n) ** 3)
        d = V((cos(th), 0, sin(th)))
        for s in (-1, 1):
            v.append(q(th, spiral(th)) + Y * s * breit)
            nn.append(d)
            uv.append(uvin('ader', s, i / n))
            cc.append((.62, .62, .62))
            w.append((-600 - c, th))
    b.add(v, nn, uv, cc, w, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)], FILM)
    at = len(b.v)
    p = q(ende, spiral(ende))
    lathe(b, p - Y * .05, Y, [(.004, 0), (.040, .02), (.050, .05), (.040, .08), (.004, .10)], (.7, .6, .5), (.9, .8, .7), 'ader', (8, 5, 3)[g], 1, mat=GLUT if g < 1 else SILBER)
    weht(b, at, lambda p, w: (-600 - c, ende))
    return b, 1.2


KINDS4 = {f.__name__: f for f in (harfe, jakob, tonteller, segel, uhrfeder)}

if __name__ == '__main__':
    clean()
    for kind in sys.argv[sys.argv.index('--') + 1:]:
        flora3.baue(kind, KINDS4[kind])
