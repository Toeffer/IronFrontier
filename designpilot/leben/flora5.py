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
    """Loops of thin metal that leave one crust and come back to it, each turned half around itself, a bead of light at the top."""
    b = Builder()
    r = np.random.default_rng(11)
    lathe(b, (0, 0, -.30), Z, [(.52, 0), (.38, .24), (.22, .34), (.02, .38)], (.34, .26, .34), (.6, .4, .36), 'ader', (14, 9, 6)[g], 4, wave=lambda a, t: 1 + .22 * sin(3 * a) * (1 - t) + .10 * sin(7 * a), mat=RINDE)
    n = (22, 14, 8)[g]
    for k in range((14, 8, 5)[g]):
        H, weit = r.uniform(.40, 1.25), r.uniform(.12, .34)
        yaw = r.uniform(-.7, .7)
        U = V((cos(yaw), sin(yaw), 0))
        o = V((r.uniform(-.07, .07), r.uniform(-.09, .09), .02))
        neig = V((r.uniform(-.25, .25), r.uniform(-.25, .25), 0))
        dreh = (1 if k % 2 else -1) * pi * (2 if k % 3 else 3)
        v, nn, uv, c, w = [], [], [], [], []
        for i in range(n + 1):
            t = i / n
            a = pi * t
            h = sin(a) ** .8
            p = o + U * weit * (-cos(a)) * (.12 + .88 * h) + Z * (H * h - .38 * (1 - h) ** 3) + neig * H * h * h
            d = (U * weit * sin(a) + Z * H * cos(a) * .9 + Z * .001).normalized()
            q0 = d.cross(U.cross(Z)).normalized()
            q1 = d.cross(q0)
            q = q0 * cos(dreh * t + .6) + q1 * sin(dreh * t + .6)
            br = .027 * (.35 + .75 * sin(a) ** .6)
            f = np.array((.55, .30, .16)) * (1 - h) + np.array((.42, .34, .95)) * h if k % 3 else np.array((.40, .16, .30)) * (1 - h) + np.array((1.0, .66, .28)) * h
            for s in (-1, 0, 1):
                v.append(p + q * s * br)
                nn.append(d.cross(q) + q * s * .3)
                uv.append(uvin('ader', s, t))
                c.append(tuple(f * (1.25 if s else .7)))
                w.append((.30 * h, k * .4))
        b.add(v, nn, uv, c, w, [(3 * i + s, 3 * i + s + 1, 3 * i + s + 4, 3 * i + s + 3) for i in range(n) for s in (0, 1)], FILM)
        bulb(b, o + Z * H + neig * H, .022, (1.0, .75, .35) if k % 2 else (.45, .8, 1.3), .30, k * .4, 1.0, GLUT, (7, 5, 4)[g])
    return b, 1.3


def anemone(g):
    """Funnels rolled out of one sheet of metal, like the horn of a shell that forgot to close; a row of beads sits on the free edge."""
    b = Builder()
    for k, (x, y, S, yaw, kipp) in enumerate(((0, 0, 1., .2, .10), (.16, .07, .62, 2.3, .34), (-.12, .13, .48, 4.1, .40), (.03, -.17, .40, 5.4, .44))[:(4, 3, 2)[g]]):
        n, m, W = (46, 24, 12)[g], (5, 3, 1)[g], 2.35 * tau
        A_ = (Z + V((cos(yaw), sin(yaw), 0)) * kipp).normalized()
        U = A_.orthogonal().normalized()
        Q = A_.cross(U)
        v, nn, uv, c, w = [], [], [], [], []
        def at(th, t):
            f = th / W
            r0 = S * (.018 + .030 * f + (.018 + .125 * f) * t ** 1.5)
            return V((x, y, -.02)) + (U * cos(th) + Q * sin(th)) * r0 + A_ * S * (.02 + (.12 + .19 * f) * t)
        for j in range(m + 1):
            t = j / m
            for i in range(n + 1):
                th = W * i / n
                e = 1e-3
                v.append(at(th, t))
                nn.append((at(th + e, t) - at(th - e, t)).cross(at(th, min(1, t + e)) - at(th, max(0, t - e))))
                uv.append(uvin('ader', abs((i * 10 / n) % 4 - 2) - 1, t))
                c.append(tuple(np.array((.34, .22, .30)) * (1 - t) + np.array((.95, .80, .62)) * t))
                w.append((.10 * t * t, th * .3 + k))
        b.add(v, nn, uv, c, w, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(m) for i in range(n)], FILM)
        for i in range(2, n + 1, (3, 3, 4)[g]):
            bulb(b, at(W * i / n, 1.), S * .010, (.95, .55, 1.0) if i % 2 else (.4, 1.2, .8), .10, W * i / n * .3 + k, 1.0, GLUT, 5)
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
    lathe(b, fuss - Z * R * .10, Z, [(R * .62, 0), (R * .46, R * .12), (R * .16, R * .34), (R * .05, R * .80), (.002, R * .95)], (.34, .26, .34), (.6, .4, .36), 'ader', (12, 8, 5)[g], 4, wave=lambda a, t: 1 + .20 * sin(3 * a + seed) * (1 - t), mat=RINDE)
    n, B = (18, 10, 6)[g], 2.45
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


KINDS5 = {f.__name__: f for f in (rutenholz2, seegras, anemone, stachelball, bogenlaeufer, silberfarn1, silberfarn2)}

if __name__ == '__main__':
    clean()
    for kind in sys.argv[sys.argv.index('--') + 1:]:
        flora3.baue(kind, KINDS5[kind])
