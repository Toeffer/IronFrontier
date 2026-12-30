"""Second look at the plants that still seemed to come from the Earth (verdict of 26.12.2026): bush, sea grass, anemone, sea urchin, the coral-like ferns and the leaves under the arches.

flora5.py -- <kind>     Same rules as flora3.py; the names of the kinds stay, so planet.py need not run again."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import flora3
from flora3 import *


def feldlinie(c, achse, quer, L, von, n):
    """One line of the field of a small magnet at c: out of the middle, around, and back into it."""
    return [c + achse * (L * sin(t) ** 2 * cos(t)) + quer * (L * sin(t) ** 3) for t in np.linspace(von, pi - von, n + 1)]


def rutenholz2(g):
    """A cage of field lines: every hoop leaves the middle and comes back to it.  Skins of oxide grow between some of them, and in the middle hangs a kernel that touches nothing."""
    b = Builder()
    r = np.random.default_rng(72)
    L = 1.62
    m = (18, 12, 7)[g]
    n = (22, 12, 7)[g]
    c = Z * L * .98
    ax = V((1, .10, .34)).normalized()
    U = ax.cross(Y).normalized()
    W = ax.cross(U)
    for i in range((5, 3, 3)[g]):                          # it stands on roots that never reach the kernel
        a = i * tau / (5, 3, 3)[g] + .4
        d = V((cos(a), sin(a), 0))
        tube(b, [d * L * .52 - Z * .14, d * L * .30 + Z * L * .16, d * L * .12 + Z * L * .46, d * L * .10 + Z * L * .74], [L * .020, L * .042, L * .030, L * .012], (6, 4, 3)[g], IRON, mat=RINDE, tip=RUST)
    line, gross = [], []
    for i in range(m):
        w = i * tau / m + r.uniform(-.10, .10)
        gross.append(L * (1.42 if i % 3 == 0 else r.uniform(.88, 1.12)))
        line.append(feldlinie(c, ax, U * cos(w) + W * sin(w), gross[-1], .30, n))
    for i, p in enumerate(line):
        dick = L * (.013 if i % 3 else .019) * (1, 1.35, 2.1)[g]
        tube(b, p, [dick * (.45 + .9 * sin(pi * j / n)) for j in range(n + 1)], (5, 4, 3)[g], (.42, .38, .46), sway=(.02, .10), phase=i * .5, mat=RINDE, tip=(.86, .60, .40))
        if i % 3 == 0:                                     # where the lines are thinnest a disc has grown on them
            q = p[n // 2]
            e = (q - c).normalized()
            lathe(b, q - e * L * .012, e, [(.004, 0), (L * .095, L * .004), (L * .125, L * .020), (L * .06, L * .034), (.004, L * .038)], (.5, .5, .5), (.95, .9, .8), 'ader', (12, 7, 5)[g], 2, sway=(.10, .10), phase=i * .5, mat=FILM)
    for i in range(0, m, 2):
        k = (i + 1) % m
        j0, j1 = int(n * .12), int(n * .80)
        haut(b, line[i][j0:j1 + 1], line[k][j0:j1 + 1], (5, 2, 1)[g], L * .05 * (-1) ** i, .08, i * .5, t0=0, t1=1.)
    lathe(b, c - ax * L * .13, ax, [(.002, 0), (L * .055, L * .035), (L * .080, L * .13), (L * .055, L * .225), (.002, L * .26)], (1.0, .62, .95), (.7, .9, 1.), 'glut', (12, 7, 5)[g], 2, sway=(.05, .05), mat=GLUT)
    return b, L * 2.3


def seegras(g):
    """Rings that stand one in the other, held up by the field alone: heavy at the foot, thin as wire at the top.  In the last link floats a bead of light."""
    b = Builder()
    r = np.random.default_rng(11)
    lathe(b, (0, 0, -.30), Z, [(.40, 0), (.30, .24), (.17, .33), (.02, .37)], (.30, .24, .32), (.6, .4, .36), 'ader', (14, 9, 6)[g], 4, wave=lambda a, t: 1 + .22 * sin(3 * a) * (1 - t) + .10 * sin(7 * a), mat=RINDE)
    m, seiten = (12, 8, 6)[g], (6, 4, 3)[g]
    for k in range((7, 5, 3)[g]):
        gr = r.uniform(.62, 1.25)
        p = V((r.uniform(-.17, .17), r.uniform(-.17, .17), -.03))
        ax = V((r.uniform(-.22, .22), r.uniform(-.22, .22), 1)).normalized()
        bieg = V((r.uniform(-.10, .10), r.uniform(-.10, .10), 0))
        yaw, n = r.uniform(0, tau), int(r.integers(5, 11))
        for i in range(n):
            t = i / (n - 1)
            s = (1.45 - .95 * t) * r.uniform(.82, 1.22)
            hoch, weit, dick = .088 * gr * s, .074 * gr * s, .0135 * gr * s ** .8 * (1, 1.15, 1.5)[g]
            q = V((cos(yaw), sin(yaw), 0))
            q = (q - ax * q.dot(ax)).normalized()
            c = p + ax * hoch * .80
            ring = [c + q * weit * np.sign(cos(w)) * abs(cos(w)) ** .90 + ax * hoch * sin(w) + q.cross(ax) * weit * .35 * sin(2 * w) for w in np.linspace(-pi / 2, 1.5 * pi, m + 1)]
            hell = np.array((.30, .20, .26)) * (1 - t) + np.array((.62, .66, 1.05) if k % 3 else (1.05, .72, .38)) * t
            tube(b, ring, [dick * (1.0 - .62 * sin(w)) for w in np.linspace(-pi / 2, 1.5 * pi, m + 1)], seiten, tuple(hell), 'ader', sway=(.10 * t + .02, .10 * t + .04), phase=k * .4, mat=RINDE)
            if i == n - 1:
                bulb(b, c, .024 * gr, (1.0, .75, .35) if k % 2 else (.45, .8, 1.3), .14, k * .4, 1.25, GLUT, (8, 6, 4)[g])
            p = p + ax * hoch * 1.52
            ax = (ax + bieg).normalized()
            yaw += pi / 2 + r.uniform(-.22, .22)
    return b, 1.6


def anemone(g):
    """A clutch of iron drops half sunk in the ground.  Out of each comes a tuft of threads that follow the field of its drop: out of the top, over, and back towards the foot; every third ends in a light."""
    b = Builder()
    r = np.random.default_rng(29)
    for k, (x, y, S, kipp) in enumerate(((0, 0, 1., .10), (.21, .09, .66, .30), (-.15, .17, .52, .34), (.05, -.21, .44, .38), (-.22, -.08, .33, .42))[:(5, 4, 2)[g]]):
        A_ = (Z + V((x, y, 0)) * kipp * 4).normalized()
        U = A_.orthogonal().normalized()
        Q = A_.cross(U)
        fuss = V((x, y, 0))
        lathe(b, fuss - A_ * S * .09, A_, [(S * .085, 0), (S * .098, S * .05), (S * .088, S * .11), (S * .060, S * .150), (S * .030, S * .158), (.001, S * .150)], (.26, .20, .30), (.62, .40, .50), 'ader', (14, 9, 6)[g], 2, wave=lambda a, t: 1 + .07 * sin(5 * a + k) * (1 - t), mat=RINDE)
        zahl, n = (24, 14, 8)[g], (11, 5, 3)[g]
        for i in range(zahl):
            q, w = (i + .5) / zahl, i * 2.399963 + k
            d = U * cos(w) + Q * sin(w)
            L = S * (.34 - .10 * q) * r.uniform(.82, 1.15)
            von, bis = .10 + .30 * q, 1.15 + .75 * q
            pts = [fuss + A_ * S * .045 + A_ * (L * sin(t) ** 2 * cos(t) * 1.7 + S * .03) + d * (L * sin(t) ** 3 * .85 + S * .012) for t in np.linspace(von, bis, n + 1)]
            tube(b, pts, [S * (.0085 - .0062 * j / n) * (1, 1.5, 2.2)[g] for j in range(n + 1)], (4, 3, 3)[g], (.42, .26, .40), sway=(.01, .12), phase=w * .3 + k, mat=RINDE, tip=(.80, .72, 1.05) if i % 2 else (1.0, .62, .55))
            if i % 3 == 0:
                bulb(b, pts[-1], S * .012, (.95, .55, 1.0) if i % 2 else (.4, 1.2, .8), .12, w * .3 + k, 1.0, GLUT, 5)
    return b, .34


def stachelball(g):
    """A drop of black oil full of iron, drawn out along the field into a dumb-bell: bare in the middle, and from both ends the spikes bend back the way the lines of a magnet do.
    Middle at height 1; sway -200 - k = share k of the height of a spike."""
    b = Builder()
    n, S, K = (64, 36, 18)[g], (8, 5, 3)[g], (5, 3, 2)[g]
    M = Z * 1.0
    leib = lambda z: .22 + .56 * min(1, abs(z) / .58) ** 1.9 * (1 - max(0, abs(z) - .55) ** 2 * 3.6)      # radius of the body at height z (-1 .. 1)
    lathe(b, (0, 0, 0), Z, [(leib(z) * sqrt(max(0, 1 - z ** 6)), 1 + z * 1.62) for z in np.linspace(-1, 1, (19, 11, 7)[g])], (.035, .030, .055), (.035, .030, .055), n=(20, 12, 8)[g], repeat=1, sway=(0, 0), mat=OEL)
    for i in range(n):
        pol = 1 if i % 2 else -1
        q = (i // 2 + .5) / (n / 2)
        z = pol * (1 - .42 * q)                                # only the two ends carry spikes, the longest on the axis
        a = i * 2.399963
        rad = V((cos(a), sin(a), 0))
        fuss = M + rad * leib(z) * sqrt(max(0, 1 - z ** 6)) * .93 + Z * z * 1.60
        th = .25 + 1.25 * q
        L = (1.05 - .62 * q)
        mitte, v, nn, w = [fuss], [], [], []
        for k in range(1, K + 1):                              # the field of a magnet: straight out on the axis, bending over further out
            d = Z * pol * (2 * cos(th) ** 2 - sin(th) ** 2) + rad * 3 * sin(th) * cos(th)
            mitte.append(mitte[-1] + d.normalized() * L / K)
            th += .34 / K * (1 + q)
        r0 = .17 * (1 - .35 * q)
        for k, p in enumerate(mitte):
            t = k / K
            d = (mitte[min(k + 1, K)] - mitte[max(k - 1, 0)]).normalized()
            e = d.orthogonal().normalized()
            f = d.cross(e)
            for j in range(S):
                s = e * cos(j * tau / S) + f * sin(j * tau / S)
                v.append(p + s * r0 * ((1 - t) ** 1.7 * .85 + .15 * (1 - t)))
                nn.append(s + d * (.9 * (1 - t) + .25))
                w.append((-200 - .55 * t * (1 - .5 * q), i * .3))
        b.add(v, nn, [(0, 0)] * len(v), [(.035, .030, .055)] * len(v), w, [(k * S + j, k * S + (j + 1) % S, k * S + S + (j + 1) % S, k * S + S + j) for k in range(K) for j in range(S)], OEL)
    return b, 3.6


def bogenlaeufer(g):
    """The walking arches; from their strings hang bells of oxide, one under the other, that turn in the wind."""
    karte = flora3.card
    r = np.random.default_rng(21)
    def glocken(b, root, d, length, width, cell, *a, **k):
        if cell == 'feder':                                    # no feathers on the back of the arch: a short horn
            p = V(root)
            tube(b, [p, p + V(d).normalized() * length * .5, p + V(d).normalized() * length * .62 + X * .05], [.030, .018, .003], 4, IRON, mat=RINDE, tip=(.9, .7, .45))
            return
        L, ph = length, a[3] if len(a) > 3 else 0
        oben = V(root) + Z * L * .5
        m = (4, 3, 2)[g]
        for i in range(m):
            R = L * (.20 + .12 * sin(pi * (i + .6) / m)) * r.uniform(.85, 1.15) * (1, 1, 1.25)[g]
            p = oben - Z * L * (.05 + .92 * i / m)
            kipp = V((r.uniform(-.22, .22), r.uniform(-.22, .22), -1)).normalized()
            prof = [(R * .05, 0), (R * .42, R * .06), (R * .78, R * .26), (R, R * .62), (R * .97, R * .80)][::(1, 1, 2)[g]]
            lathe(b, p, kipp, prof, (.50, .48, .52), (1.0, .95, .86), 'ader', (12, 7, 5)[g], 3, wave=lambda w, t: 1 + .06 * sin(5 * w) * t, sway=(.10 + .03 * i, .14 + .03 * i), phase=ph, mat=FILM)
            if g == 0:
                bulb(b, p - Z * R * .55, R * .10, (1., .8, .55) if i % 2 else (.5, .8, 1.2), .14 + .03 * i, ph, 1.6, GLUT, 5)
    flora3.card = glocken
    try:
        return flora3.bogenlaeufer(g)
    finally:
        flora3.card = karte


def wendel(b, g, ort, H, R, neig, zahl, dreh, seed):
    """Open rings of thin metal, one above the other and each turned a little further: nothing joins them, the field alone holds the stack.  Beads of light rise through the middle."""
    r = np.random.default_rng(seed)
    ax = (Z + V(neig)).normalized()
    U0 = ax.orthogonal().normalized()
    W0 = ax.cross(U0)
    fuss = V(ort)
    lathe(b, fuss - ax * R * 2.4, ax, [(R * .34, 0), (R * .33, R * 1.5), (R * .27, R * 2.3), (R * .30, R * 2.55), (R * .19, R * 2.85), (R * .21, R * 3.05), (R * .10, R * 3.6), (.002, R * 3.9)], (.34, .26, .34), (.6, .4, .36), 'ader', (12, 8, 5)[g], 5, wave=lambda a, t: 1 + .10 * sin(5 * a + seed + 4 * t), mat=RINDE)   # a jointed stem that goes deep into the sand, however far it leans
    n, B = (18, 10, 6)[g], 2.45
    m = int(zahl * (2.2, 1.4, .8)[g])
    for i in range(m):                                      # a spine of filings, end to end, carries the stack from the foot to the tip
        f = (i + .5) / m
        nadel(b, fuss + ax * (R * .55 + (H - R * .5) * f), (ax + V((r.uniform(-.10, .10), r.uniform(-.10, .10), 0))).normalized(), (H - R * .5) / m * 1.12, R * (.050 - .026 * f), np.array((.42, .34, .46)) * (1 - f) + np.array((.80, .86, 1.15)) * f, .03 + .16 * f, f * 3.2 + seed, (4, 3, 3)[g])
    for i in range(zahl):
        f = (i + .5) / zahl
        yaw = i * dreh + r.uniform(-.08, .08)
        k = R * (.30 + .70 * sin(pi * (.10 + .84 * f)) ** .8) * r.uniform(.92, 1.08)
        c = fuss + ax * (R * 1.05 + (H - R) * f)
        U = U0 * cos(yaw) + W0 * sin(yaw)
        W = ax.cross(U)
        q = (ax * cos(.42) + U * sin(.42)).normalized()       # every ring is tipped towards its opening
        U = W.cross(q).normalized()
        ton = np.array((.52, .30, .22)) * (1 - f) + np.array((.62, .60, .95)) * f
        v, nn, uv, col, w = [], [], [], [], []
        for a in np.linspace(-B, B, n + 1):
            s = a / B
            d = -U * cos(a) + W * sin(a)
            breit = .60 * (1 - s * s) ** .7 + .03
            for t in (0., .5, 1.):
                v.append(c + d * k * (1 - breit * t) + q * k * (.42 * s * s + .16 * (t - .5) ** 2 * 4 * (1 - s * s)))
                nn.append(q + d * (t - .5) * -1.1)
                uv.append(uvin('ader', abs((a * 3) % 4 - 2) - 1, t))
                col.append(tuple(ton * (1.35 if t == 0 else .85)))
                w.append((.03 + .16 * f, f * 3.2 + seed))
        b.add(v, nn, uv, col, w, [(3 * j + t, 3 * j + t + 1, 3 * j + t + 4, 3 * j + t + 3) for j in range(n) for t in (0, 1)], FILM)
        if i % (2, 3, 3)[g] == 0:
            bulb(b, c, k * .085, (.45, 1.15, .95) if i % 4 else (1.1, .70, .35), .03 + .16 * f, f * 3.2 + seed, 1.5, GLUT, (7, 5, 4)[g])


def silberfarn1(g):
    b = Builder()
    for i, (x, y, H, R, neig) in enumerate(((0, 0, 9.4, 1.30, (.05, .03, 0)), (1.9, .7, 6.2, .95, (.13, .05, 0)), (-1.5, 1.1, 4.4, .78, (-.14, .10, 0)), (.5, -1.7, 2.7, .55, (.04, -.18, 0)))):
        wendel(b, g, (x, y, 0), H, R, neig, int(H / R * (4.6, 3.8, 3.0)[g]), (.40, .48, .62)[g], i + 3)
    return b, 9.


def silberfarn2(g):
    b = Builder()
    for i, (x, y, H, R, neig) in enumerate(((0, 0, 2.2, .30, (.06, .02, 0)), (.42, .2, 1.4, .22, (.16, .06, 0)), (-.30, .32, .9, .17, (-.16, .12, 0)))):
        wendel(b, min(2, g + 1) if i else g, (x, y, 0), H, R, neig, int(H / R * (4.4, 3.6, 2.8)[g]), (.40, .50, .64)[g], i + 13)
    return b, 2.1


def nadel(b, p, d, L, dick, col, k, ph, m):
    """A needle of hoar: thickest at a third of its length; it touches nothing."""
    e = d.orthogonal().normalized()
    f = d.cross(e)
    v, nn = [p - d * L * .5], [-d]
    for j in range(m):
        s = e * cos(j * tau / m) + f * sin(j * tau / m)
        v.append(p - d * L * .16 + s * dick)
        nn.append(s)
    v.append(p + d * L * .5)
    nn.append(d)
    c = [tuple(np.array(col) * .55)] + [tuple(col)] * m + [tuple(np.minimum(np.array(col) * 1.5, 1.6))]
    b.add(v, nn, [(0, 0)] * len(v), c, [(k, ph)] * len(v), [(0, 1 + (j + 1) % m, 1 + j) for j in range(m)] + [(m + 1, 1 + j, 1 + (j + 1) % m) for j in range(m)], SILBER)


def reifkrone(g):
    """The field of a small magnet, frozen in the air: a splinter of iron floats over the ice, and the frost has settled in needles along every line that leaves it.  Three cages, one in the other, turn against each other; the lines of the poles stand open, as a fountain above and as a root below.
    sway -700 - k = turns round the axis, k = which cage."""
    b = Builder()
    r = np.random.default_rng(83)
    H, hoch, m = 5.6, 1.55, (4, 3, 3)[g]
    c = Z * H
    frost, stahl, gold = np.array((.80, .92, 1.12)), np.array((.20, .16, .42)), np.array((1.10, .66, .30))
    def linie(L, w, von, bis, n, k, dick, oben=1):
        """n needles along one line, from the angle von to bis, measured from the axis"""
        a = V((cos(w), sin(w), 0))
        P = lambda t: c + a * (L * sin(t) ** 3) + Z * (L * sin(t) ** 2 * cos(t) * hoch * oben)
        for i in range(n):
            t = von + (bis - von) * (i + .5) / n
            p, d = P(t), P(t + .02) - P(t - .02)
            lang = (P(von + (bis - von) * (i + 1) / n) - P(von + (bis - von) * i / n)).length * .90
            q = min(1, abs(sin(t)) * 1.15)
            col = stahl * (1 - q) + frost * q if (i * 7 + int(w * 10)) % 9 else gold
            nadel(b, p, d.normalized(), lang, dick * (.55 + .75 * q) * r.uniform(.8, 1.25), col, k, w, m)
    for k, (L, viele, je, dick) in enumerate(((5.2, 20, 21, .054), (3.3, 13, 15, .044), (1.9, 8, 10, .036))):
        viele, je = max(5, int(viele * (1, .72, .5)[g])), max(4, int(je * (1, .72, .5)[g]))
        for i in range(viele):
            linie(L * r.uniform(.94, 1.06), (i + r.uniform(-.12, .12)) * tau / viele, .34, pi - .34, je, -700 - k * .1, dick * (1, 1.35, 2.0)[g])
    for i in range((13, 9, 6)[g]):                          # the open lines
        w = i * 2.399963
        L = r.uniform(17, 46)
        linie(L, w, .10, np.arcsin((r.uniform(2.6, 4.6) / L) ** (1 / 3)), (15, 9, 5)[g], -700., .075 * (1, 1.35, 2.0)[g])
        linie(L * .8, w + .4, .10, np.arcsin(min(.9, (r.uniform(1.0, 2.6) / L / .8) ** (1 / 3))), (8, 5, 3)[g], 0, .085 * (1, 1.35, 2.0)[g], -1)
    lathe(b, c - Z * .95, Z, [(.002, 0), (.20, .42), (.31, .95), (.20, 1.48), (.002, 1.9)], (.05, .04, .08), (.05, .04, .08), n=(10, 7, 5)[g], repeat=1, sway=(-700.2, -700.2), mat=OEL)
    for s in (-1, 1):
        bulb(b, c + Z * s * 1.12, .10, (.45, 1.15, 1.25) if s > 0 else (1.2, .55, .35), 0, 0, 1.5, GLUT, (8, 6, 4)[g])
    if g < 2:                                               # films of ice between some of the lines of the middle cage
        n = (14, 8)[g]
        for i in range(4):
            v, col, ww = [], [], []
            for j in range(n + 1):
                t = .62 + (pi - 1.24) * j / n
                for s in range(4):
                    w = i * tau / 4 + .52 * (s / 3) + .2
                    v.append(c + V((cos(w), sin(w), 0)) * (3.3 * sin(t) ** 3 * (1 - .10 * sin(pi * s / 3))) + Z * (3.3 * sin(t) ** 2 * cos(t) * hoch))
                    col.append((min(1, min(s, 3 - s) * .9, min(j, n - j) * .35), (i * .37 + .1) % 1, .95))
                    ww.append((-700.1, i))
            b.add(v, [(0, -1, 0)] * len(v), [(0, 0)] * len(v), col, ww, [(j * 4 + s, j * 4 + s + 1, j * 4 + s + 5, j * 4 + s + 4) for j in range(n) for s in range(3)], EISHAUT)
    for i in range((34, 18, 8)[g]):                         # on the ice below it the frost stands on end and points up to it
        w, q = i * 2.399963, sqrt((i + .5) / (34, 18, 8)[g])
        p = V((cos(w), sin(w), 0)) * (2.5 * q + .1)
        d = (c - p) * .55 - V((cos(w), sin(w), 0)) * -1.2 * q
        lang = r.uniform(.7, 1.9) * (1.25 - .8 * q)
        nadel(b, p + d.normalized() * lang * .34, d.normalized(), lang, .06 * (1, 1.3, 2)[g], frost * r.uniform(.55, .9), 0, w, m)
    return b, 13.


def sinterkegel(g):
    """A spring of liquid iron in the land of square crystals: it has built itself step upon step, every one tempered while it cooled; on the corners hang square basins, and in every basin the liquid stands up in a tuft of spikes."""
    b = Builder()
    r = np.random.default_rng(29)
    eck = lambda a, t=0: min(1.36, 1 / max(abs(cos(a)), abs(sin(a))))
    n, schwarz = (16, 8, 8)[g], (.045, .035, .060)
    def stufe(p, prof, e0, e1, ton):
        lathe(b, p, Z, prof, (e0, ton, 1), (e1, ton, 1), n=n, repeat=1, wave=eck, mat=WISMUT)
    def becken(p, R, ton, spitz, dreh=0):
        """a hollow square basin; the liquid clings to its rim and rises in the middle"""
        stufe(p, [(R * .30, -R * .78), (R * .30, -R * .52)], .6, .3, ton)
        stufe(p, [(R * .30, -R * .52), (R * .62, -R * .52), (R * .62, -R * .27)], .4, .1, ton + .12)
        stufe(p, [(R * .62, -R * .27), (R, -R * .27), (R, 0)], .4, .0, ton + .24)
        stufe(p, [(R, 0), (R * .88, 0), (R * .88, -R * .10)], .0, .3, ton + .40)
        lathe(b, p, Z, [(R * .88, -R * .05), (R * .62, -R * .035), (R * .32, spitz * .10), (R * .12, spitz * .46), (R * .012, spitz)][::(1, 1, 2)[g]], schwarz, schwarz, n=n, repeat=1, wave=lambda a, t: 1 + (eck(a) - 1) * max(0, 1 - 2.2 * t), mat=OEL)
        for j in range((8, 0, 0)[g]):                       # lower spikes stand round the tall one
            a = j * tau / 8
            q = p + V((cos(a), sin(a), 0)) * R * .55 * eck(a)
            lathe(b, q - Z * R * .05, Z + V((cos(a), sin(a), 0)) * .30, [(R * .13, 0), (R * .05, spitz * .20), (R * .006, spitz * .46)], schwarz, schwarz, n=5, repeat=1, mat=OEL)
    klotz = lambda p, h, ton, k: treppe(b, p, V(h), (k, max(1, k // 2), 1)[g], .034 * 4 / (k, max(1, k // 2), 1)[g], ton)
    z, R, x, y = -.9, 2.55, 0., 0.
    for i in range(7):                                      # the body: crystals of this metal, each grown on the one below and a little out of line
        h = (.80, .40, .36, .42, .34, .38, .30)[i]          # half height
        p = V((x, y, z + h))
        ton = (.10 + .13 * i) % 1
        klotz(p, (R * r.uniform(.92, 1.08), R * r.uniform(.86, 1.02), h), ton, 5 if i < 4 else 4)
        for k in range((3, 3, 2, 2, 1, 1, 0)[i]):           # smaller ones have broken out of its corners
            sx, sy = (float(r.choice((-1, 1))) for _ in range(2))
            m = R * r.uniform(.24, .42)
            klotz(p + V((sx * (R + m * .1) * r.uniform(.72, 1.), sy * (R + m * .1) * r.uniform(.72, 1.), r.uniform(-.3, .5) * h)), (m, m * r.uniform(.8, 1.2), m * r.uniform(.6, 1.1)), (ton + .3) % 1, 3)
        if i:
            for k in range(4):
                if r.uniform() < (.30 if i < 5 else .6):
                    continue
                a = k * pi / 2 + (pi / 4 if i % 2 else 0)
                q = p + V((cos(a), sin(a), 0)) * R * eck(a) * (1.02 if i % 2 else 1.10) + Z * r.uniform(-.10, .20)
                gr = r.uniform(.40, .62) * (1.12 - .06 * i)
                becken(q, gr, r.uniform(0, 1), gr * r.uniform(.5, 1.0))
                if g < 2:                                   # it runs over the lip in a thread, down to the next step
                    aus = V((cos(a), sin(a), 0))
                    f = q + aus * gr * eck(a) * .97
                    tube(b, [f - aus * .06, f + aus * .02 + Z * .012, f + aus * .055 - Z * .10, f + aus * .06 - Z * .40, f + aus * .05 - Z * .80], [.045, .032, .024, .016, .026], (6, 4)[g], schwarz, mat=OEL)
        z += h * 1.8
        x += r.uniform(-.22, .22) * R
        y += r.uniform(-.22, .22) * R
        R *= .76
    becken(V((x, y, z + .42)), .70, .3, 1.15)
    return b, 4.8


KINDS5 = {f.__name__: f for f in (rutenholz2, seegras, anemone, stachelball, bogenlaeufer, silberfarn1, silberfarn2, reifkrone, sinterkegel)}

if __name__ == '__main__':
    clean()
    for kind in sys.argv[sys.argv.index('--') + 1:]:
        flora3.baue(kind, KINDS5[kind])
