"""Plants of the second planet.  They grow by one rule each: a stem that forks, bends to the light and to its own weight, and leaves in tufts at the ends.
flora2.py -- <kind> [look]   -> modelle/<kind>.glb and, for all that is seen from afar, <kind>_1.glb, <kind>_2.glb (same skeleton, fewer and larger tufts)"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import flora
from flora import *


def zweig(rng, blatt, form, tone, S=1024):
    """A spray of the size of a whole bough: one stem, side twigs, and many small leaves.  blatt = length of a leaf, form = its width"""
    px, nm = np.zeros((S, S, 4), F), np.full((S, S, 3), (.5, .5, 1), F)
    px[..., :3] = np.array(tone) * .7
    todo = []

    def trieb(p, a, L, tiefe):
        n = 9
        for i in range(n):
            q = np.array(p) + np.array([cos(a), sin(a)]) * L * i / n
            stroke(px, nm, q, a, L / n * 1.15, .009 if tiefe else .014, (.40, .33, .24), rng, .3)
        if tiefe == 0:
            for i in range(9):
                f = (i + .6) / 9
                for s in (-1, 1):
                    k = 1 if i > 0 else .7
                    todo.append((rng.random(), np.array(p) + np.array([cos(a), sin(a)]) * L * f, a + s * rng.uniform(.5, 1.1) * (1.1 - .6 * f), k))
            todo.append((1, np.array(p) + np.array([cos(a), sin(a)]) * L * .97, a, 1.1))
            return
        for i in range(tiefe * 4 + 5):
            f = .12 + .84 * i / (tiefe * 4 + 4)
            s = -1 if i % 2 else 1
            trieb(np.array(p) + np.array([cos(a), sin(a)]) * L * f, a + s * rng.uniform(.5, .95) * (1.15 - .75 * f), L * (.50 - .26 * f) * rng.uniform(.85, 1.15), tiefe - 1)
        trieb(np.array(p) + np.array([cos(a), sin(a)]) * L * .86, a, L * .2, 0)
    trieb((.5, .0), pi / 2, .80, 1)
    for k, p, a, g in sorted(todo, key=lambda q: q[0]):
        q = rng.uniform(.75, 1.2) * g
        stroke(px, nm, p, a, blatt * q, blatt * form * q, np.array(tone) * (.58 + .55 * k) * rng.uniform(.85, 1.15), rng, .75, .3, 20)
    return px[::2, ::2] * .25 + px[1::2, ::2] * .25 + px[::2, 1::2] * .25 + px[1::2, 1::2] * .25, nm[::2, ::2]


def bart(rng, tone, S=1024):
    """A beard of lichen: long thin threads that fork, thick where they hang from the twig, single ones at the end"""
    px, nm = np.zeros((S, S, 4), F), np.full((S, S, 3), (.5, .5, 1), F)
    px[..., :3] = np.array(tone) * .6
    for i in range(150):
        x, L = .5 + rng.normal() * .13, (.35 + .63 * rng.random() ** .7)
        p, a, hell = np.array([x, 0.]), pi / 2 + (x - .5) * 1.1 + rng.normal() * .10, rng.uniform(.65, 1.2)
        n = round(L * 26)
        for k in range(n):
            t = k / n
            a += (pi / 2 - a) * .12 + rng.normal() * .13
            q = p + np.array([cos(a), sin(a)]) * L / n
            q[0] = min(.97, max(.03, q[0]))
            stroke(px, nm, p, a, L / n * 1.5, .0075 * (1 - .55 * t), np.array(tone) * hell, rng, .3)
            if rng.random() < .30:                              # side threads
                w = a + rng.choice((-1, 1)) * rng.uniform(.4, .9)
                stroke(px, nm, p, w, rng.uniform(.02, .055), .0048, np.array(tone) * hell * 1.1, rng, .3)
            p = q
    return px[::2, ::2] * .25 + px[1::2, ::2] * .25 + px[::2, 1::2] * .25 + px[1::2, 1::2] * .25, nm[::2, ::2]


def atlas():
    """The atlas of planet 1 with finer sprays in the places of its large leaves, and a beard in that of the moss."""
    c, n = HERE / 'texturen' / 'laub2_color.png', HERE / 'texturen' / 'laub2_normal.jpg'
    if not c.exists():
        a, b = (bpy.data.images.load(str(HERE / 'texturen' / f)) for f in ('laub_color.png', 'laub_normal.jpg'))
        P = [np.array(i.pixels[:], F).reshape(i.size[1], i.size[0], 4) for i in (a, b)]
        rng = np.random.default_rng(11)
        S = P[0].shape[0] // 4
        for name, neu in dict(breit=(.066, .60), breit2=(.058, .74), schmal=(.085, .24), nadel=(.060, .30)).items():
            x, y = (round(q * 4) * S for q in flora.CELL[name])
            px, nm = zweig(rng, *neu, (.60, .66, .46))
            px[..., 3] = px[..., 3] > .4
            P[0][y:y + S, x:x + S] = px
            P[1][y:y + S, x:x + S, :3] = nm
        x, y = (round(q * 4) * S for q in flora.CELL['moos'])
        px, nm = bart(rng, (.66, .68, .56))
        px[..., 3] = px[..., 3] > .3
        P[0][y:y + S, x:x + S], P[1][y:y + S, x:x + S, :3] = px, nm
        store('laub2_color', P[0], True, 'PNG')
        store('laub2_normal', P[1][..., :3], False)
    im = {k: bpy.data.images.load(str(HERE / 'texturen' / p)) for k, p in (('color', 'laub2_color.png'), ('normal', 'laub2_normal.jpg'), ('glow', 'laub_glow.jpg'))}
    im['normal'].colorspace_settings.name = 'Non-Color'
    return material('Laub', {'color': im['color'], 'normal': im['normal'], 'rough': .58}, 'clip', True), material('Glut', {'color': im['color'], 'glow': im['glow'], 'rough': .3}, None, True)


def rinde():
    """Bark as a grey picture that every tree tints for itself."""
    c, n = HERE / 'texturen' / 'rinde2_color.jpg', HERE / 'texturen' / 'rinde2_normal.jpg'
    if not c.exists():
        a = linear(load(ASSETS / 'bark_brown_02_Diffuse.jpg'))[..., :3]
        a = a[:a.shape[0] // 1024 * 1024:max(1, a.shape[0] // 1024), :a.shape[1] // 1024 * 1024:max(1, a.shape[1] // 1024)]
        g = a.mean(-1)
        g = np.clip(.45 * (g / g.mean()) ** .8, 0, 1)
        gy, gx = np.gradient(g)
        nn = np.dstack([-gx * 5, -gy * 5, np.ones_like(g)])
        nn /= np.linalg.norm(nn, axis=-1, keepdims=True)
        store('rinde2_color', np.repeat(np.sqrt(g)[..., None], 3, 2))
        store('rinde2_normal', nn * .5 + .5)
    im = [bpy.data.images.load(str(p)) for p in (c, n)]
    im[1].colorspace_settings.name = 'Non-Color'
    return material('Rinde', {'color': im[0], 'normal': im[1], 'rough': .88}, None, True)


def stamm(b, pts, sides, tint, tip=None, sway=(0, 0), phase=0, wulst=0, m=2):
    """A stem or branch through (x, y, z, r): round, with ribs at the foot, bark in metres."""
    v, n, uv, c, w = [], [], [], [], []
    P = [V(p[:3]) for p in pts]
    side, laenge = None, 0
    um = max(1, round(2 * pi * pts[0][3] / .9))
    for i, p in enumerate(P):
        t = i / (len(P) - 1)
        d = (P[min(i + 1, len(P) - 1)] - P[max(0, i - 1)]).normalized()
        side = ((X if abs(d.x) < .9 else Y).cross(d) if side is None else side - d * side.dot(d)).normalized()
        up = d.cross(side)
        laenge += (p - P[i - 1]).length if i else 0
        for k in range(sides + 1):
            a = k * tau / sides
            q = side * cos(a) + up * sin(a)
            r = pts[i][3] * (1 + wulst * max(0, 1 - t * 5) ** 2 * (.5 + .5 * cos(a * 5 + 1)))
            v.append(p + q * r)
            n.append(q)
            uv.append((k / sides * um, laenge / 1.8))
            g = np.array(tint) * (1 - t) + np.array(tip or tint) * t
            c.append(tuple(g * (.45 + .55 * min(1, t * 6 + (0 if wulst else 1)))))
            w.append((sway[0] + (sway[1] - sway[0]) * t * t, phase))
    f = [(i * (sides + 1) + k, i * (sides + 1) + k + 1, (i + 1) * (sides + 1) + k + 1, (i + 1) * (sides + 1) + k) for i in range(len(P) - 1) for k in range(sides)]
    b.add(v, n, uv, c, w, f, m)


def weich(pts, je, kragen):
    """The same branch bent softly instead of in corners; where it leaves its parent it is thicker, like grown wood."""
    A = [np.array(p, float) for p in pts]
    A = [2 * A[0] - A[1], *A, 2 * A[-1] - A[-2]]
    out = []
    for i in range(1, len(A) - 2):
        a, b, c, d = A[i - 1:i + 3]
        for k in range(je):
            t = k / je
            q = .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
            q[3] = b[3] + (c[3] - b[3]) * t
            q[3] *= 1 + kragen * max(0, 1 - (i - 1 + t) * 1.6) ** 2 + .05 * sin(i * 2.7 + t * 5)
            out.append(tuple(q))
    return out + [tuple(A[-2])]


def zufall(r=1):
    q = V((RNG.gauss(0, 1), RNG.gauss(0, 1), RNG.gauss(0, 1)))
    return q.normalized() * r


def ast(p, d, L, r, tiefe, regel, enden, holz, stufe=0):
    """Grows one branch and everything on it.  regel: licht (up), last (down), gabel (count, angle, length, thickness), krumm"""
    k = 5 if stufe == 0 else 3
    pts, q, d = [(*p, r)], V(p), V(d).normalized()
    r1 = r * regel.get('duenn', .62)
    for i in range(k):
        t = (i + 1) / k
        d = (d + zufall(regel['krumm'] / k) + Z * (regel['licht'] - regel['last'] * t) / k).normalized()
        q = q + d * L / k
        pts.append((*q, r + (r1 - r) * t))
    holz.append((pts, tiefe))
    if tiefe == 0:
        enden.append((q, d, L))
        return
    n, w, l, duenn = regel['gabel']
    a0 = u(0, tau)
    s = d.orthogonal().normalized()
    for j in range(n):
        a = a0 + j * tau / n + u(-.35, .35)
        q1 = V(d.lerp(s, 0))
        seit = s * cos(a) + d.cross(s) * sin(a)
        ww = w * u(.75, 1.25)
        t = 1 if j < 2 else u(.55, .95)
        i = min(k, max(1, round(t * k)))
        ast(pts[i][:3], q1 * cos(ww) + seit * sin(ww), L * l * u(.8, 1.2), r1 * duenn, tiefe - 1, regel, enden, holz, stufe)


def laub(b, enden, mitte, je, gross, cell, tint, tip, sway=.3, haengt=.2, streu=.6, segs=2, flach=.0):
    """Tufts of twigs around the ends of the branches.  Their normals point away from the middle of the crown, so it takes the light as one soft body."""
    M = V(mitte)
    for i, (p, d, L) in enumerate(enden):
        ph = u(0, 6)
        for k in range(je):
            z = zufall()
            z.z = z.z * (1 - flach) + .15
            aus = ((p - M).normalized() * .9 + d * .5 + z * .9).normalized()
            q = p + zufall(streu * gross * u(0, 1)) - d * L * u(0, .5)
            n = ((q - M).normalized() * 1.0 + Z * .55 + z * .25).normalized()
            hell = u(.72, 1.18) * (.62 + .38 * min(1, max(0, .5 + .5 * n.z + .1)))
            g = u(.8, 1.2) * gross
            card(b, q, aus, g, g * .9, cell if isinstance(cell, str) else cell[(i + k) % len(cell)], n, tuple(np.array(tint) * hell), sway, ph, haengt, segs, tuple(np.array(tip) * hell * u(.9, 1.1)), .05)


def baum(name, stufe, regel, staemme, rinde_, zweige, blatt):
    """One tree on one of three levels of detail; the chance is the same on all, so the skeleton stays where it was."""
    RNG.seed(sum(map(ord, name)))
    b, holz, enden = Builder(), [], []
    for p, d, L, r, t in staemme:
        ast(p, d, L, r, t, regel, enden, holz)
    dick = max(h[0][0][3] for h in holz)
    for pts, t in holz:
        r = pts[0][3]
        if stufe and r < dick * ((.045, .14) if name in ('riese', 'halle') else (.10, .30))[stufe - 1]:
            continue
        s = max(4, min(20, round((7 + (13 if dick > .1 else 9) * r / dick) / (1, 1.7, 2.6)[stufe])))
        dicht = r > dick * .14 and dick > .1                    # rods as thin as a finger need no more corners
        q = weich(pts, 3 if dicht else 1, .55 if pts[0][2] > .2 else 0) if stufe == 0 else [pts[0], pts[len(pts) // 2], pts[-1]]
        q = [*q[:-1], (*q[-1][:3], q[-1][3] * (.3 if t == 0 else .8 if stufe else 1))]   # a twig ends in a point, not in a cut
        stamm(b, q, s, rinde_[0], rinde_[1], (0, 0) if t > 1 else (0, .05), u(0, 6), regel.get('wulst', 0) if pts[0][2] < .2 else 0)
    mitte = np.mean([tuple(e[0]) for e in enden], 0) - np.array((0, 0, blatt.get('tief', 1.5)))
    je, gross, cell, tint, tip = blatt['je'], blatt['gross'], blatt['cell'], blatt['tint'], blatt['tip']
    RNG.seed(7)
    if stufe == 0:
        laub(b, enden, mitte, je, gross, cell, tint, tip, blatt.get('sway', .3), blatt.get('haengt', .2), flach=blatt.get('flach', 0))
    else:
        # fewer tufts, each as large as those it stands for together
        teil = ({1: 1, 2: 3} if name in ('riese', 'halle') else {1: 2, 2: 8})[stufe]      # a giant stands alone on open land and is looked at from far away
        wenig = enden[::teil] if len(enden) > teil * 3 else enden
        n = max(1, round(je * (1, .75, .5)[stufe]))
        f = sqrt_(len(enden) * je / (len(wenig) * n)) * (1, .92, .88)[stufe]
        laub(b, wenig, mitte, n, gross * f, cell, tint, tip, blatt.get('sway', .3), blatt.get('haengt', .2), .5, 1, blatt.get('flach', 0))
    zweige and zweige(b, enden, stufe)
    return b


sqrt_ = lambda x: x ** .5


def riese(s):
    """The old ones of the forest: buttresses like walls, a bare stem, and a crown in storeys far above."""
    def mehr(b, enden, s):
        if s == 2:
            return
        for k in range(7):                                     # buttresses
            a = k * tau / 7 + .3 * sin(k * 5)
            d = V((cos(a), sin(a), 0))
            L = 3.4 + 1.2 * sin(k * 3.1)
            stamm(b, [(*(d * .9 + Z * 5.2), .16), (*(d * 1.5 + Z * 2.4), .34), (*(d * (1.5 + L * .30) + Z * .85), .36), (*(d * (1.6 + L * .55) - Z * .35), .30), (*(d * (1.7 + L * .72) - Z * 1.9), .24), (*(d * (1.8 + L * .84) - Z * 4.2), .12)], 8 if s == 0 else 5, T('#6d6250'), T('#5d5a40'))
        n = 0
        for p, d, L in enden[::3 if s == 0 else 9]:            # long mosses hang from the crown
            n += 1
            h = 2.2 + 3 * (n * .37 % 1)
            card(b, p - Z * .3, (0, 0, -1), h, .9 if s == 0 else 1.5, 'moos', V((cos(n), sin(n), .4)), T('#7f8f55'), .5, n, 0, 3 if s == 0 else 1, T('#aab06a'), 0)
    return baum('riese', s, dict(krumm=.55, licht=.55, last=.42, gabel=(4, .82, .60, .62), duenn=.72, wulst=.55), [((0, 0, -.8), (0, 0, 1), 19, 1.55, 4)], (T('#75695a'), T('#80735c')), mehr,
                dict(je=4, gross=2.5, cell=('breit', 'breit2'), tint=T('#33521f'), tip=T('#7f9a3c'), haengt=.25, flach=.55, tief=6)), 36


def wendebaum(s):
    """The turning tree: three pale stems from one foot, a round crown."""
    st = [((.12 * cos(a), .12 * sin(a), -.3), (cos(a) * .30, sin(a) * .30, 1), 3.6 + .5 * k, .26 - .03 * k, 4) for k, a in enumerate((.4, 2.6, 4.6))]
    return baum('wendebaum', s, dict(krumm=.6, licht=.42, last=.10, gabel=(3, .58, .66, .74), duenn=.66, wulst=.35), st, (T('#a39a86'), T('#8d8068')), None,
                dict(je=3, gross=1.10, cell=('breit', 'breit2'), tint=T('#4b7327'), tip=T('#9db544'), haengt=.22, tief=1.6)), 11


def halle(s):
    """Six trees that have grown into one: their stems stand in a ring, lean together and carry a single crown.  Below it is a room."""
    N_ = 6
    ring = [(k * tau / N_ + .22 * sin(k * 4.1), 6.3 + .9 * sin(k * 2.3 + 1)) for k in range(N_)]

    def mehr(b, enden, s):
        for k, (a, R) in enumerate(ring):
            d, q = V((cos(a), sin(a), 0)), V((-sin(a), cos(a), 0))
            dr = .55 * (1 if k % 2 else -1)                    # neighbours turn round each other where they meet
            pts = [(*(d * R - Z * 1.6), .62), (*(d * (R + .35) + Z * 1.2), .50), (*(d * R * .93 + q * dr * .4 + Z * 4.3), .43), (*(d * R * .62 + q * dr + Z * 7.2), .40), (*(d * R * .26 + q * dr * 1.4 + Z * 9.2), .38), (*(d * .5 - q * dr + Z * 10.6), .30)]
            stamm(b, weich(pts, 4, 0) if s == 0 else pts if s == 1 else pts[::2] + [pts[-1]], (13, 7, 4)[s], T('#8a7d6a'), T('#7b7058'), (0, .02), k, .7)
            if s == 2:
                continue
            for j in range(3):                                 # roots
                w = a + (j - 1) * 1.1
                e = V((cos(w), sin(w), 0))
                f = d * (R + .1)
                stamm(b, [(*(f + e * .25 + Z * 1.1), .20), (*(f + e * .8 + Z * .22), .21), (*(f + e * 1.6 - Z * .25), .16), (*(f + e * 2.2 - Z * 1.2), .13), (*(f + e * 2.6 - Z * 2.8), .07)], 7 if s == 0 else 4, T('#6d6250'), T('#5d5a40'))
        if s == 2:
            return
        for k, (a, R) in enumerate(ring):                      # moss under the arches, and seed pods on threads that glow at night
            d, q, dr = V((cos(a), sin(a), 0)), V((-sin(a), cos(a), 0)), .55 * (1 if k % 2 else -1)
            for j in range(5):
                t = j / 4
                p = d * R * (.86 - .52 * t) + q * dr * (.6 + .8 * t) + Z * (4.7 + 3.9 * t ** .8)
                h = (.9 + 1.5 * ((k * 5 + j) * .37 % 1)) * (.6 + .6 * t)
                if j % 2 == 0:
                    card(b, p, (0, 0, -1), h, .7 if s == 0 else .9, 'moos', V((sin(a), -cos(a), .3)), T('#7f8f55'), .3, k + j, 0, 3 if s == 0 else 1, T('#aab06a'), 0)
                else:
                    u_ = p - Z * h * 1.2
                    tube(b, [p, u_], [.012, .008], 3, T('#5d5a40'), sway=(0, .12), phase=k + j)
                    tube(b, [u_, u_ - Z * .10, u_ - Z * .24, u_ - Z * .40], [.02, .085, .10, .01], (8, 5)[s], (1.0, .86, .60), 'glut', (.12, .15), k + j, 1, (1.0, .74, .50))
    aeste = [((cos(a + .5) * .55, sin(a + .5) * .55, 9.6), (cos(a + .5) * 1.15, sin(a + .5) * 1.15, .55), 5.2, .34, 3) for a, _ in ring]
    return baum('halle', s, dict(krumm=.6, licht=.28, last=.22, gabel=(3, .66, .68, .72), duenn=.70), aeste, (T('#7b7058'), T('#80735c')), mehr,
                dict(je=6, gross=2.0, cell=('breit', 'breit2'), tint=T('#3d6424'), tip=T('#93ad42'), haengt=.25, flach=.5, tief=4)), 17


def spindel(s):
    """Slender, in groups along the water: all branches climb beside the stem."""
    b_regel = dict(krumm=.35, licht=1.1, last=.0, gabel=(4, .42, .60, .60), duenn=.60, wulst=.3)
    st = [((0, 0, -.3), (0, 0, 1), 5.2, .24, 1)]
    for i in range(20):
        h, a = 1.6 + i * .55, i * 2.4
        st.append(((0, 0, h), (cos(a) * .7, sin(a) * .7, 1), 2.4 * (1 - i / 34), .07 * (1 - i / 30), 1))
    st += [((0, 0, 4.7), (.02, .03, 1), 7.6, .15, 1)]
    return baum('spindel', s, b_regel, st, (T('#8a8273'), T('#6f6a4f')), None, dict(je=4, gross=.95, cell=('schmal', 'breit2'), tint=T('#557d38'), tip=T('#a9bf5c'), haengt=.05, tief=2.5, sway=.4)), 14


def schirm(s):
    """Flat umbrellas of the steppe."""
    st = [((0, 0, -.3), (.10, .05, 1), 3.4, .34, 4), ((.05, 0, .3), (-.42, .25, 1), 3.2, .22, 3)]
    return baum('schirm', s, dict(krumm=.7, licht=.05, last=.0, gabel=(3, .74, .74, .72), duenn=.68, wulst=.3), st, (T('#7a5f45'), T('#8f6f4c')), None,
                dict(je=4, gross=1.0, cell=('schmal', 'breit'), tint=T('#6b7a2c'), tip=T('#c2b455'), haengt=.05, flach=.9, tief=5)), 8


def stelze(s):
    """Stands on its roots in shallow water, with grey beards."""
    def mehr(b, enden, s):
        for k in range(11 if s < 2 else 5):
            a = k * 2.4
            d = V((cos(a), sin(a), 0))
            R = 1.5 + 1.0 * (k * .37 % 1)
            h = 1.5 + 1.3 * (k * .61 % 1)
            stamm(b, [(*(d * .10 + Z * h), .09), (*(d * R * .45 + Z * h * .92), .085), (*(d * R * .85 + Z * h * .45), .07), (*(d * R - Z * 1.2), .055), (*(d * R * 1.04 - Z * 3.2), .05)], (7, 5, 3)[s], T('#6a5b4a'), T('#4b4a38'))
        for i, (p, d, L) in enumerate(enden[::(2, 5, 12)[s]]):
            card(b, p, (0, 0, -1), 1.4 + 1.6 * (i * .37 % 1), (.75, 1.0, 1.5)[s], 'moos', V((cos(i), sin(i), .5)), T('#8f9a7a'), .7, i, 0, (4, 2, 1)[s], T('#c2c6a2'), 0)
    return baum('stelze', s, dict(krumm=.9, licht=.30, last=.35, gabel=(3, .72, .70, .70), duenn=.66), [((0, 0, 1.2), (.12, 0, 1), 2.9, .24, 4)], (T('#70604e'), T('#6d6248')), mehr,
                dict(je=2, gross=1.05, cell=('breit2', 'breit'), tint=T('#3f6030'), tip=T('#88a054'), haengt=.3, flach=.4, tief=2.5)), 9


def nachtkerze(s):
    """A black candlestick on the star side: closed cups by day, lamps by night."""
    def mehr(b, enden, s):
        for i, (p, d, L) in enumerate(enden):
            g = (.30 + .10 * sin(i * 3)) * (1, 1, 1.4)[s]
            n = (7, 5, 3)[s]
            for k in range(n):                                 # closed petals around the light
                a = k * tau / n + i
                q = V((cos(a), sin(a), 0))
                blade(b, p, d * 1.0 + q * .42, g * 2.0, g * .85, T('#5a4a6a'), T('#c9a6c9'), .12, i, -.75, (4, 2, 2)[s], .4, 2.2, 'halm', q, .25)
            tube(b, [p + d * g * f for f in (.1, .5, 1.0, 1.45)], [g * .16, g * .34, g * .30, .01], (7, 5, 3)[s], (.95, .82, 1.0), 'glut', (.08, .12), i, 1, (1.0, .72, .80))
    return baum('nachtkerze', s, dict(krumm=.35, licht=.95, last=0, gabel=(3, .80, .62, .74), duenn=.72, wulst=.4), [((0, 0, -.3), (0, 0, 1), 2.6, .24, 3)], (T('#4b4048'), T('#5d4b5c')), mehr,
                dict(je=1, gross=.42, cell='schmal', tint=T('#5f6a4c'), tip=T('#8f8a78'), tief=2)), 7


def busch(s):
    st = [((.1 * cos(a), .1 * sin(a), -.1), (cos(a) * .8, sin(a) * .8, 1), .62, .035, 2) for a in np.arange(7) * tau / 7]
    return baum('busch', s, dict(krumm=.7, licht=.30, last=.0, gabel=(3, .62, .78, .7), duenn=.7), st, (T('#6f604c'), T('#7a6a4c')), None,
                dict(je=2, gross=.58, cell=('breit2', 'schmal'), tint=T('#466a2a'), tip=T('#a2b552'), tief=.6)), 1.9


def jungbaum(s):
    st = [((0, 0, -.1), (.05, 0, 1), 1.5, .05, 2)] + [((0, 0, .7 + .25 * i), (cos(i * 2.4) * .9, sin(i * 2.4) * .9, .7), .8, .022, 1) for i in range(7)]
    return baum('jungbaum', s, dict(krumm=.5, licht=.35, last=.0, gabel=(3, .55, .66, .7), duenn=.6), st, (T('#94896f'), T('#7d7354')), None,
                dict(je=2, gross=.46, cell=('breit', 'breit2'), tint=T('#58822f'), tip=T('#b2c45a'), tief=.6, sway=.4)), 3.2


def glockenbusch(s):
    """Heath: arching rods with bells that glow at night."""
    def mehr(b, enden, s):
        for i, (p, d, L) in enumerate(enden[::(1, 2, 5)[s]]):
            r = .055 * (1, 1.3, 2)[s]
            tube(b, [p, p - Z * .10], [.006, .004], 3, T('#6a5a52'), sway=(.4, .5), phase=i)
            q = p - Z * .10
            tube(b, [q, q - Z * r * .7, q - Z * r * 1.8, q - Z * r * 2.5], [.012, r * .75, r, r * 1.25], (7, 5, 3)[s], (.72, .55, 1.0), 'glut', (.5, .6), i, 1, (1.0, .80, .95))
    st = [((.08 * cos(a), .08 * sin(a), -.1), (cos(a) * .7, sin(a) * .7, 1), .75, .026, 2) for a in np.arange(8) * tau / 8]
    return baum('glockenbusch', s, dict(krumm=.35, licht=.1, last=1.2, gabel=(2, .5, .75, .7), duenn=.7), st, (T('#5a4a48'), T('#6a5550')), mehr,
                dict(je=1, gross=.36, cell='schmal', tint=T('#5a6c46'), tip=T('#9a9a6a'), tief=.6)), 1.7


# ---------------------------------------------------------------- small things, only near
def rohr(s):
    b = Builder()
    for k in range(20):
        a, r = k * 2.4, .05 + .5 * sqrt_(k / 20)
        p, h, l = V((cos(a) * r, sin(a) * r, -.1)), u(1.7, 2.7), u(.05, .22)
        d = V((cos(a) * l, sin(a) * l, 1))
        blade(b, p, d, h, .035, T('#56682e'), T('#a9ab62'), .8, k, .10, 5, .3)
        for j in range(3):
            q = p + d * h * (.25 + .2 * j)
            blade(b, q, V((cos(a + j * 2.4), sin(a + j * 2.4), 1.1)), .75, .035, T('#64793a'), T('#a8b465'), .9, k, 1.2, 4, .3)
        if k % 2 == 0:
            for j in range(4):
                card(b, p + d * h * (.90 + .03 * j), V((cos(a + j) * .5, sin(a + j) * .5, 1)), .42, .16, 'quaste', V((cos(a + j), sin(a + j), .6)), T('#b79f86'), .9, k, .5, 2, T('#e3cfb4'))
    return b, 2.7


def farn(s):
    b = Builder()
    for k in range(13):
        a = k * 2.4
        blatt = V((cos(a), sin(a), 1.0 + .5 * (k % 3)))
        card(b, (cos(a) * .05, sin(a) * .05, -.03), blatt, u(.8, 1.15), .40, 'feder', Z + V((cos(a), sin(a), 0)) * .4, T('#3d6426'), .35, k, .62, 5, T('#8bab4a'), .02)
    for k in range(3):
        a = k * 2.1
        tube(b, [(0, 0, 0), (cos(a) * .05, sin(a) * .05, .3), (cos(a) * .12, sin(a) * .12, .42), (cos(a) * .19, sin(a) * .19, .38), (cos(a) * .15, sin(a) * .15, .33)], [.012, .011, .010, .009, .008], 5, T('#6c7a3a'), sway=(0, .25), phase=k)
    return b, 1.0


def sternblume(s):
    """A cushion with white stars; they open at night."""
    b = Builder()
    for k in range(16):
        a = k * 2.4
        blade(b, (cos(a) * .03, sin(a) * .03, -.01), V((cos(a), sin(a), .5 + .5 * (k % 2))), .22, .045, T('#56684a'), T('#8d9a70'), .1, k, .7, 4, .4)
    for k in range(6):
        a, h = k * 2.4 + .5, .24 + .18 * (k * .37 % 1)
        p = V((cos(a) * .12, sin(a) * .12, h))
        tube(b, [(0, 0, 0), p * .5 + Z * h * .15, p], [.006, .005, .004], 4, T('#6a7a55'), sway=(0, .3), phase=k)
        for j in range(6):
            w = j * tau / 6 + k
            q = V((cos(w), sin(w), .35))
            v = [p, p + q * .045 + V((-sin(w), cos(w), 0)) * .013, p + q * .045 - V((-sin(w), cos(w), 0)) * .013, p + q * .095]
            b.add(v, [Z + q * .3] * 4, [uvin('glut', x, .5) for x in (0, .2, -.2, 0)], [(1.0, .95, .75), (.95, .95, 1.0), (.95, .95, 1.0), (.75, .85, 1.0)], [(.3, k)] * 4, [(0, 1, 3, 2)], 1)
    return b, .45


def laterne(s):
    """Under the trees: a bent stalk that carries one lamp."""
    b = Builder()
    for k in range(3):
        a, h = k * 2.2, .75 + .3 * (k * .61 % 1)
        c, q = cos(a), sin(a)
        pts = [(c * .04, q * .04, -.02), (c * .08, q * .08, h * .6), (c * .18, q * .18, h * .95), (c * .32, q * .32, h * .98), (c * .40, q * .40, h * .86)]
        tube(b, pts, [.016, .013, .010, .007, .005], 5, T('#56612f'), sway=(0, .45), phase=k)
        p = V(pts[-1])
        tube(b, [p, p - Z * .05, p - Z * .15, p - Z * .22, p - Z * .235], [.010, .060, .078, .050, .005], 9, (1.0, .72, .30), 'glut', (.45, .5), k, 1, (1.0, .85, .5))
        for j in range(4):
            w = a + j * tau / 4
            blade(b, p + Z * .01, V((cos(w), sin(w), -.9)), .13, .05, T('#5f6b34'), T('#8d8f4a'), .45, k, .3, 3, .3)
    for k in range(7):
        a = k * tau / 7
        blade(b, (0, 0, -.01), V((cos(a), sin(a), .8)), .42, .11, T('#3f5f28'), T('#7f9c45'), .15, k, .9, 5, .35, 2.2)
    return b, 1.1


def tang(s):
    b = Builder()
    for k in range(6):
        a, r = k * 2.4, .05 + .30 * (k * .37 % 1)
        h = u(1.4, 2.7)
        blade(b, (cos(a) * r, sin(a) * r, -.1), V((.18 * cos(a), .18 * sin(a), 1)), h, .15, T('#4f5f22'), T('#b9a43c'), 1.0, k, u(-.1, .35), 9, .25, 2.6, 'halm', None, .2)
        for j in range(5):                                     # side leaves, one above the other
            t, w = .2 + .15 * j, a + j * 2.4
            blade(b, V((cos(a) * r, sin(a) * r, -.1)) + V((.18 * cos(a), .18 * sin(a), 1)) * h * t, V((cos(w), sin(w), .9)), .55 * (1.2 - t), .075, T('#5f6d28'), T('#c2ae48'), 1.0, k + j, .3, 4, .2, 2.2, 'halm')
    return b, 2.6


def findling(s):
    """A great stone that has split in two halves: one may walk through between them.  Only the shape; the viewer paints it"""
    import bmesh
    b = Builder()
    for seite in (-1, 1):
        q = bmesh.new()
        bmesh.ops.create_icosphere(q, subdivisions=6, radius=1)
        P = np.array([v.co for v in q.verts], F)
        N = P.copy()
        r = 1 + .20 * noise(N, 1.1, 3, seed=5) + .05 * noise(N, 4, 3, seed=6) + .012 * noise(N, 16, 2)
        P = P * r[:, None] * vec(2.5, 2.1, 2.3)
        spalt = .42 + .10 * noise(P * vec(0, 1, 1), 1.0, 3, seed=9) + .03 * noise(P * vec(0, 1, 1), 6, 2)
        x = P[:, 0] * seite
        P[:, 0] = seite * np.maximum(x, spalt)
        neig = seite * .13                                     # the halves lean apart
        P = P @ np.array([[cos(neig), 0, -sin(neig)], [0, 1, 0], [sin(neig), 0, cos(neig)]], F) + vec(seite * .15, 0, 1.25)
        for v, p in zip(q.verts, P):
            v.co = p
        q.normal_update()
        idx = {v: i for i, v in enumerate(q.verts)}
        b.add([tuple(v.co) for v in q.verts], [tuple(v.normal) for v in q.verts], [(0, 0)] * len(P), [(1, 1, 1)] * len(P), [(0, 0)] * len(P), [tuple(idx[v] for v in f.verts) for f in q.faces], 0)
        q.free()
    return b, 3.6


FERN = 'riese halle wendebaum spindel schirm stelze nachtkerze busch jungbaum glockenbusch'.split()
if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:]
    kind = args[0]
    zahlen = {}
    for s in ((2, 1, 0) if kind in FERN else (0,)):
        clean()
        flora.RNG.seed(sum(map(ord, kind)))
        b, H = globals()[kind](s)
        o = b.object(kind.capitalize() + '_Laub', [principled('Stein')[0]] if kind == 'findling' else [*atlas(), rinde()] if s == 0 else [principled(m)[0] for m in ('Laub', 'Glut', 'Rinde')])   # the viewer gives the light versions the materials of the full one
        zahlen[s] = export(kind + ('' if s == 0 else f'_{s}'), [o])
    (HERE / 'modelle' / (kind + '.json')).write_text(json.dumps(dict(tris=zahlen[0], height=H)))
    say(kind, zahlen)
    if 'look' in args:
        look(kind, (-H * 1.15, -H * 1.35, H * .60), (0, 0, H * .47), (480, 560), 46, 12, threads=int(os.environ.get('T', 6)))
