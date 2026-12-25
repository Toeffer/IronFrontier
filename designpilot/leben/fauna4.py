"""More animals of the field, again without rigs: loose parts that the viewer moves (welt/feldtiere2.js).

fauna4.py -- <kind>     Model axes: z up, looks to -y.  Every object of the file is one part, named after what it is."""
import sys
from math import cos, pi, sin, sqrt, tau
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fauna3 import *

ROSA = hexrgb('#e9b9c4')


def tag(i, t, P):
    return i['tags'].get(t, np.zeros(len(P)))


def matt(c, i, rough, height, P):
    return dict(color=c * (.45 + .55 * i['ao'])[:, None], rough=rough, height=height, glow=np.zeros((len(P), 3), F))


def nordling():
    """A living compass needle on a hub with four loose legs.  Whatever way it walks, it points north."""
    L = 3.25
    b = Body(.019)

    def rumpf(p):
        y = p[..., 1]
        q = np.clip(np.abs(y) / L, 0, 1)
        u = (np.abs(y) * 3.1 + .25 * np.abs(p[..., 2])) % 1                 # plates that overlap towards both ends
        r = .50 * (1 - q ** 2.3) ** .85 + .035 + .034 * (1 - u) * (q < .93) - .03
        z = p[..., 2]
        kiel = .10 * np.exp(-(p[..., 0] / .05) ** 2) * (z > 0) * (1 - q)
        return np.sqrt((p[..., 0] / .78) ** 2 + (z * .95) ** 2) * .86 - r * .86 - kiel + np.maximum(np.abs(y) - L, 0)
    b.add((rumpf, vec(-.62, -L - .1, -.72), vec(.62, L + .1, .80)), 'platte', k=0)
    for e in (-1, 1):
        for i in range(34):                                    # living filings at both tips stand the way filings stand on a magnet
            a, u = i * 2.4, i / 33
            y, l = L - .02 - .62 * u, .30 + .22 * (i % 3)
            r, f = .03 + .20 * u ** .7, .25 + 1.05 * u           # f: how far they bend away from the axis
            d, h = sin(f), cos(f)
            b.path([(cos(a) * r, e * y, sin(a) * r, .020), (cos(a) * (r + d * l * .5), e * (y + h * l * .5), sin(a) * (r + d * l * .5), .013), (cos(a) * (r + d * l * .85), e * (y + h * l * 1.1), sin(a) * (r + d * l * .85), .003)], 'borste', k=.012, n=3)
        for j in range(5):                                     # fins that grow towards the tip
            y = e * (.7 + j * .42)
            b.path([(0, y, .50 - .06 * j, .05), (0, y + e * .16, .72 - .07 * j, .032), (0, y + e * .38, .82 - .08 * j, .008)], 'kamm', k=.04, n=4)
    b.solve()

    def paint(P, N, i):
        y = P[:, 1] / L
        c = anlass(np.clip(.52 + .50 * y + .07 * noise(P, 2.2, 3), 0, 1))    # one half straw, the other steel blue
        u = (np.abs(P[:, 1]) * 3.1 + .25 * np.abs(P[:, 2])) % 1
        c = mix(c * (.55 + .55 * u)[:, None], STAHL, .55 * ramp(-P[:, 2], .05, .42))
        c = mix(c, hexrgb('#efe0c2'), .55 * ramp(i['edge'], .2, .7))
        m = matt(c, i, .36 + .22 * (1 - u), .004 * noise(P, 9, 3) + .002 * np.sin(P[:, 0] * 160), P)
        put(m, tag(i, 'borste', P), color=mix(STAHL * 1.3, hexrgb('#b9b3c4'), ramp(np.abs(P[:, 1]), L, L + .55)), rough=.35)
        put(m, .85 * tag(i, 'kamm', P), color=anlass(np.clip(.2 + .8 * ramp(P[:, 2], .4, .85), 0, 1)) * .9, rough=.35)
        return m
    o1 = b.light('Nadel', 6200)
    bake(o1, paint, 2048, b)

    k = Body(.0085)
    k.add(egg((0, 0, 0), (.40, .40, .30)), 'nabe', k=0)
    k.add(egg((0, 0, .24), (.26, .26, .10)), 'nabe', None, .10)
    for i in range(8):
        a = (i + .5) * tau / 8
        c, s = cos(a), sin(a)
        k.add(egg((c * .335, s * .335, .06), (.105, .105, .10)), 'lid', None, .04)
        k.add(egg((c * .385, s * .385, .065), (.072, .072, .070)), 'eye', None, .004)
    for i in range(4):
        a = (i + .5) * tau / 4
        c, s = cos(a), sin(a)
        k.path([(c * .24, s * .24, -.14, .13), (c * .40, s * .40, -.22, .085)], 'pfanne', k=.05, n=3)
    for i in range(12):
        a = i * tau / 12
        k.path([(cos(a) * .14, sin(a) * .14, -.24, .026), (cos(a) * .19, sin(a) * .19, -.40, .015), (cos(a) * .17, sin(a) * .17, -.58 - .08 * (i % 3), .005)], 'fuehler', k=.02, n=3)
    k.solve()

    def haut(P, N, i):
        m = skin(P, N, i, hexrgb('#5d566c'), hexrgb('#b8a8b4'), hexrgb('#2f2a3a'), 60, .0016)
        put(m, .9 * tag(i, 'fuehler', P), color=mix(PURPUR * 1.2, ROSA, ramp(-P[:, 2], .28, .62)), rough=.5)
        put(m, .8 * tag(i, 'pfanne', P), color=anlass(.3 + .5 * ramp(np.hypot(P[:, 0], P[:, 1]), .25, .48)) * .9, rough=.38)
        put(m, .5 * tag(i, 'lid', P), color=hexrgb('#8a7aa0'), rough=.5)
        eyes(m, tag(i, 'eye', P))
        return m
    o2 = k.light('Nabe', 4200)
    bake(o2, haut, 1024, k)
    out = [o1, o2]
    for name, l, r0, r1 in (('Ober', 1.10, .070, .105), ('Unter', 1.26, .095, .050)):      # bones along z, middle at the origin
        g = Body(.008)
        g.path([(0, 0, -l / 2, r1 * .8), (.0, .02, -l * .30, r1), (0, .03, 0, (r0 + r1) * .42), (0, .02, l * .30, r0), (0, 0, l / 2, r0 * .8)], 'knochen', k=.02, n=5)
        if name == 'Unter':
            g.add(egg((0, 0, -l / 2 + .02), (.17, .17, .07)), 'huf', None, .05)
            for j in range(9):
                a = j * tau / 9
                g.path([(cos(a) * .10, sin(a) * .10, -l / 2 + .02, .030), (cos(a) * .24, sin(a) * .24, -l / 2 - .02, .010)], 'huf', k=.02, n=2)
        else:
            for j in range(4):
                g.path([(0, -.05, .35 - j * .2, .03), (0, -.16, .45 - j * .2, .006)], 'dorn', k=.02, n=2)
        g.solve()

        def bein(P, N, i, l=l):
            t = P[:, 2] / l + .5
            c = anlass(np.clip(.25 + .55 * (1 - t) + .08 * noise(P, 6, 2), 0, 1)) * .8
            m = matt(c, i, .36, .0014 * np.sin(P[:, 2] * 110) + .001 * noise(P, 24, 2), P)
            put(m, tag(i, 'huf', P) + tag(i, 'dorn', P), color=STAHL * 1.2, rough=.4)
            return m
        o = g.light(name, 800)
        bake(o, bein, 512, g)
        out.append(o)
    return out, dict(height=3.0)


def tiefenreif():
    """The giant of the deep: a procession of hoops with nothing inside but light."""
    out = []
    for name, stirn in (('Reif', False), ('Stirn', True)):
        b = Body(.017)
        R, n = 1.0, 22

        def ring(p):
            r, a = np.hypot(p[..., 0], p[..., 2]), np.arctan2(p[..., 2], p[..., 0])
            u = (a / tau * n) % 1
            breit = .15 + .10 * np.sin(a) ** 2
            q = np.sqrt(((r - R) / .062) ** 2 + ((p[..., 1] - .10 * np.cos(2 * a)) / breit) ** 2)
            return (q - 1) * .060 - .016 * np.sin(u * pi) ** .6
        b.add((ring, vec(-1.2, -.42, -1.2), vec(1.2, .42, 1.2)), 'ring', k=0)
        for i in range(n):                                     # lashes inwards, sails outwards
            a = (i + .5) * tau / n
            c, s = cos(a), sin(a)
            l = .34 + .12 * sin(i * 2.4)
            b.path([(c * .95, .02, s * .95, .030), (c * (.95 - l * .5), .10, s * (.95 - l * .5), .018), (c * (.95 - l), .26, s * (.95 - l), .010)], 'wimper', k=.02, n=3)
            if i % 2 == 0:
                b.path([(c * 1.04, 0, s * 1.04, .040), (c * 1.18, .16, s * 1.18, .024), (c * 1.30, .44, s * 1.30, .006)], 'dorn', k=.03, n=3)
        if stirn:
            for i in range(11):
                a = i * tau / 11
                c, s = cos(a), sin(a)
                b.add(egg((c * 1.0, -.20, s * 1.0), (.10, .10, .10)), 'lid', None, .05)
                b.add(egg((c * 1.0, -.27, s * 1.0), (.068, .060, .068)), 'eye', None, .004)
        b.solve()

        def paint(P, N, i):
            r, a = np.hypot(P[:, 0], P[:, 2]), np.arctan2(P[:, 2], P[:, 0])
            c = anlass(.66 + .22 * np.sin(a * 3) + .1 * noise(P, 3, 3)) * .55
            c = mix(c, hexrgb('#c9b7dd'), .7 * ramp(i['edge'], .15, .6))
            m = matt(c, i, .34, .004 * noise(P, 8, 3), P)
            w = tag(i, 'wimper', P)
            put(m, w, color=mix(PURPUR, ROSA, ramp(r, .95, .6)), rough=.4)
            m['glow'] = (w * ramp(r, .78, .55))[:, None] * hexrgb('#8fb4ff') * 2.2
            put(m, tag(i, 'dorn', P), color=STAHL * 1.4, rough=.35)
            put(m, .7 * tag(i, 'lid', P), color=VIOLETT * 1.5, rough=.5)
            eyes(m, tag(i, 'eye', P))
            return m
        o = b.light(name, 5200 if stirn else 2600)
        bake(o, paint, 1024, b)
        out.append(o)
    return out, dict(height=6.0, laenge=30)


def kreisel():
    """A top that never falls: the body spins, the collar with the eyes stays still."""
    b = Body(.0052)

    def leib(p):
        r, z, a = np.hypot(p[..., 0], p[..., 1]), p[..., 2], np.arctan2(p[..., 1], p[..., 0])
        rz = np.interp(z, (-.42, -.36, -.20, 0, .10, .20, .27, .34), (.004, .035, .15, .335, .36, .28, .11, .02))
        w = ((a + z * 5.5) / tau * 9) % 1                        # blades wound around it
        return (r - rz * (1 + .11 * (1 - np.abs(2 * w - 1)) ** 2)) * .62
    b.add((leib, vec(-.44, -.44, -.44), vec(.44, .44, .36)), 'leib', k=0)
    for i in range(9):
        a = i * tau / 9
        c, s, c2, s2 = cos(a), sin(a), cos(a + .5), sin(a + .5)
        b.path([(c * .35, s * .35, .08, .022), (c2 * .47, s2 * .47, .11, .012), (cos(a + .95) * .54, sin(a + .95) * .54, .18, .003)], 'fluegel', k=.02, n=4)
    b.solve()

    def paint(P, N, i):
        a, r = np.arctan2(P[:, 1], P[:, 0]), np.hypot(P[:, 0], P[:, 1])
        w = ((a + P[:, 2] * 5.5) / tau * 9) % 1
        c = anlass(np.clip(.08 + .55 * w + .35 * ramp(P[:, 2], .2, -.35), 0, 1))
        c = mix(c, hexrgb('#f0dcae'), .75 * ramp(i['edge'], .15, .6))
        m = matt(c, i, .30, .0012 * noise(P, 20, 2), P)
        put(m, tag(i, 'fluegel', P), color=mix(KUPFER, STROH * 1.1, ramp(r, .36, .54)), rough=.35)
        return m
    o1 = b.light('Leib', 3000)
    bake(o1, paint, 1024, b)
    k = Body(.0042)

    def kragen(p):
        r = np.hypot(p[..., 0], p[..., 1])
        return (np.sqrt(((r - .30) / .040) ** 2 + ((p[..., 2] - .335) / .028) ** 2) - 1) * .028
    k.add((kragen, vec(-.36, -.36, .28), vec(.36, .36, .39)), 'kragen', k=0)
    for i, a in enumerate((-.42, .42, pi - .42, pi + .42)):
        c, s = sin(a), -cos(a)
        k.add(egg((c * .30, s * .30, .375), (.066, .066, .062)), 'lid', None, .03)
        k.add(egg((c * .328, s * .328, .385), (.046, .046, .046)), 'eye', None, .003)
    for i in range(16):
        a = (i + .5) * tau / 16
        k.path([(cos(a) * .29, sin(a) * .29, .35, .014), (cos(a) * .25, sin(a) * .25, .43, .009), (cos(a) * .27, sin(a) * .27, .52 + .04 * (i % 3), .003)], 'fuehler', k=.012, n=3)
    k.solve()

    def haut(P, N, i):
        m = skin(P, N, i, hexrgb('#9a7f9c'), hexrgb('#e6cfc6'), hexrgb('#4a3350'), 80, .0008)
        put(m, .9 * tag(i, 'fuehler', P), color=mix(PURPUR, ROSA, ramp(P[:, 2], .38, .54)), rough=.5)
        eyes(m, tag(i, 'eye', P))
        return m
    o2 = k.light('Kragen', 2600)
    bake(o2, haut, 512, k)
    return [o1, o2], dict(height=.95)


def ringauge():
    """Four hoops inside each other, turning about each other around a grain of light; when something catches their interest they fall into line and look at it."""
    out = []
    for j, (name, R) in enumerate((('RingA', 1.60), ('RingB', 1.22), ('RingC', .87), ('RingD', .55))):
        b = Body(.0125 if j < 2 else .0085)
        n = (34, 26, 18, 12)[j]

        def ring(p, R=R, n=n, j=j):
            r, a = np.hypot(p[..., 0], p[..., 2]), np.arctan2(p[..., 2], p[..., 0])
            u = (a / tau * n) % 1
            q = np.sqrt(((r - R) / (.085 - .008 * j)) ** 2 + (p[..., 1] / (.040 + .012 * np.cos(a * 2))) ** 2)
            return (q - 1) * .040 - .010 * np.abs(np.sin(u * pi))
        b.add((ring, vec(-R - .14, -.12, -R - .14), vec(R + .14, .12, R + .14)), 'ring', k=0)
        for i in range(n):
            a = i * tau / n
            c, s = cos(a), sin(a)
            b.path([(c * (R + .07), 0, s * (R + .07), .020), (cos(a + .06) * (R + .15), .02, sin(a + .06) * (R + .15), .012), (cos(a + .16) * (R + .21), .05, sin(a + .16) * (R + .21), .003)], 'dorn', k=.015, n=2)
            if j == 3 or i % 2 == 0:
                b.path([(c * (R - .07), 0, s * (R - .07), .016), (cos(a - .10) * (R - .19), -.03, sin(a - .10) * (R - .19), .005)], 'wimper', k=.012, n=2)
        b.solve()

        def paint(P, N, i, R=R, j=j):
            r, a = np.hypot(P[:, 0], P[:, 2]), np.arctan2(P[:, 2], P[:, 0])
            c = anlass(np.clip(.12 + .22 * j + .20 * np.sin(a * 2 + j) + .1 * noise(P, 4, 2), 0, 1))
            c = mix(c, hexrgb('#f3e3bf'), .7 * ramp(i['edge'], .15, .6))
            m = matt(c, i, .28, .0012 * noise(P, 18, 2), P)
            put(m, tag(i, 'dorn', P), color=STAHL * 1.5, rough=.35)
            put(m, tag(i, 'wimper', P), color=mix(PURPUR, ROSA, ramp(R - r, .06, .19)), rough=.4)
            return m
        o = b.light(name, (2600, 2200, 1800, 1400)[j])
        bake(o, paint, 1024 if j < 2 else 512, b)
        out.append(o)
    k = Body(.006)
    k.add(egg((0, 0, 0), (.20, .20, .20)), 'eye', None, 0)
    for i in range(20):
        z = 1 - 2 * (i + .5) / 20
        a = i * 2.4
        d = (sqrt(1 - z * z) * cos(a), sqrt(1 - z * z) * sin(a), z)
        if d[1] > -.72:                                          # the front stays free
            k.path([tuple(q * .17 for q in d) + (.040,), tuple(q * .27 for q in d) + (.022,), tuple(q * .38 for q in d) + (.004,)], 'dorn', k=.03, n=3)
    k.solve()

    def kern(P, N, i):
        m = matt(np.tile(STAHL * .5, (len(P), 1)), i, .1, 0 * P[:, 0], P)
        eyes(m, tag(i, 'eye', P))
        put(m, tag(i, 'dorn', P), color=anlass(np.clip(np.linalg.norm(P, axis=1) * 2.6 - .3, 0, 1)), rough=.35)
        q = np.hypot(P[:, 0], P[:, 2])
        m['glow'] = (ramp(q, .055, .03) * (P[:, 1] < 0))[:, None] * hexrgb('#ffe2a8') * 1.6
        return m
    o = k.light('Kern', 2200)
    bake(o, kern, 512, k)
    out.append(o)
    return out, dict(height=3.4)


def angler():
    """A wheel of filings that hangs in the air above the surf and lets down a line."""
    b = Body(.013)

    def schirm(p):
        r, a = np.hypot(p[..., 0], p[..., 1]), np.arctan2(p[..., 1], p[..., 0])
        z = p[..., 2] - .26 * (1 - (r / 1.3) ** 2)
        dick = .055 * (1 - (r / 1.36) ** 4) + .010
        rippe = .035 * np.abs(np.cos(a * 12)) ** 6 * ramp(r, .15, .5)
        return np.maximum(np.abs(z) - dick - rippe, r - 1.30) * .8
    b.add((schirm, vec(-1.36, -1.36, -.16), vec(1.36, 1.36, .46)), 'schirm', k=0)
    for i in range(24):
        a = i * tau / 24
        c, s = cos(a), sin(a)
        l = .34 + .16 * (i % 2)
        b.path([(c * 1.24, s * 1.24, .02, .034), (c * (1.30 + l * .5), s * (1.30 + l * .5), .0, .020), (c * (1.30 + l), s * (1.30 + l), .10, .004)], 'borste', k=.03, n=3)
    b.add(egg((0, 0, -.02), (.34, .34, .26)), 'leib', None, .10)
    for i in range(6):
        a = (i + .5) * tau / 6
        c, s = cos(a), sin(a)
        b.add(egg((c * .27, s * .27, -.12), (.085, .085, .080)), 'lid', None, .04)
        b.add(egg((c * .315, s * .315, -.15), (.056, .056, .056)), 'eye', None, .004)
    b.solve()

    def paint(P, N, i):
        r, a = np.hypot(P[:, 0], P[:, 1]), np.arctan2(P[:, 1], P[:, 0])
        rippe = np.abs(np.cos(a * 12)) ** 4
        c = np.clip(anlass(np.clip(.86 - .84 * r / 1.3 + .07 * np.sin(r * 26) * ramp(r, .3, .5), 0, 1)) * .95, 0, .92)       # a thin skin that has to show its tempers against the light
        c = mix(c * (.6 + .4 * rippe)[:, None], hexrgb('#f0ddb4'), .45 * rippe * ramp(r, .3, .7))
        m = matt(c, i, .36, .002 * np.sin(r * 90), P)
        put(m, tag(i, 'borste', P), color=mix(KUPFER, STAHL, ramp(r, 1.3, 1.7)), rough=.4)
        put(m, .8 * tag(i, 'leib', P), color=hexrgb('#6d5a78') * (.6 + .4 * i['ao'])[:, None], rough=.5)
        put(m, .6 * tag(i, 'lid', P), color=hexrgb('#a58bb0'), rough=.5)
        eyes(m, tag(i, 'eye', P))
        return m
    o1 = b.light('Schirm', 5200)
    bake(o1, paint, 1024, b)
    k = Body(.006)
    k.path([(0, 0, .20, .012), (0, 0, .08, .05), (0, 0, -.04, .085), (0, 0, -.16, .05), (0, 0, -.30, .008)], 'lot', k=.02, n=5)
    for i in range(5):
        a = i * tau / 5
        c, s = cos(a), sin(a)
        k.path([(c * .06, s * .06, -.05, .022), (c * .20, s * .20, -.14, .014), (c * .22, s * .22, -.02, .004)], 'haken', k=.02, n=4)
    k.solve()

    def lot(P, N, i):
        m = matt(anlass(np.clip(.7 - 1.6 * P[:, 2], 0, 1)), i, .25, 0 * P[:, 0], P)
        put(m, tag(i, 'haken', P), color=STROH, rough=.3)
        return m
    o2 = k.light('Lot', 1200)
    bake(o2, lot, 512, k)
    return [o1, o2], dict(height=7.0)


def bogenreiter():
    """Twelve plates of iron around a drop of fire, on each plate an eye.  Hot, the plates drift apart; cold, they close to a ball that rolls.
    Platte: z outwards from the middle of the ball, one corner of the pentagon along x."""
    R = .30
    b = Body(.0062)

    def platte(p):
        a, rr = np.arctan2(p[..., 1], p[..., 0]), np.hypot(p[..., 0], p[..., 1])
        r = np.linalg.norm(p, axis=-1)
        w = (a + tau / 10) % (tau / 5) - tau / 10                                       # nearest edge of the pentagon, as an angle between planes through the middle
        kante = rr * np.cos(pi / 5 - np.abs(w)) - (np.maximum(p[..., 2], .02) * .6180 - .011)
        dicke = np.maximum(r - R * (1.0 + .05 * np.exp(-((kante + .035) / .016) ** 2)), R * .80 - r)
        return np.maximum(kante * .85, dicke)
    b.add((platte, vec(-.24, -.24, .10), vec(.24, .24, .36)), 'platte', k=0)
    b.add(egg((0, 0, R * .99), (.088, .088, .052)), 'lid', None, .02)
    b.add(egg((0, 0, R * 1.04), (.060, .060, .050)), 'eye', None, .003)
    for i in range(5):
        a = i * tau / 5 + .18
        c, s = cos(a), sin(a)
        b.path([(c * .125, s * .125, R * .93, .020), (c * .150, s * .150, R * 1.10, .012), (c * .148, s * .148, R * 1.26, .003)], 'dorn', k=.018, n=3)
    b.solve()

    def paint(P, N, i):
        r = np.hypot(P[:, 0], P[:, 1])
        c = mix(anlass(np.clip(.95 - 4.2 * r, 0, 1)) * .75, hexrgb('#2c2832'), .35 + .3 * noise(P, 14, 3))
        c = mix(c, hexrgb('#e0c090'), .6 * ramp(i['edge'], .2, .7))
        m = matt(c, i, .40, .003 * noise(P, 22, 3), P)
        innen = ramp(np.linalg.norm(P, axis=1), R * .90, R * .82)
        m['glow'] = innen[:, None] * hexrgb('#ff6a1a') * 1.2
        put(m, tag(i, 'dorn', P), color=STAHL * 1.3, rough=.35)
        put(m, .8 * tag(i, 'lid', P), color=hexrgb('#7d6472'), rough=.5)
        q = r
        eyes(m, tag(i, 'eye', P))
        k = tag(i, 'eye', P)
        m['glow'] = m['glow'] + (k * ramp(q, .046, .036) * ramp(q, .018, .026))[:, None] * hexrgb('#ffb040') * .9     # a ring of fire around the pupil
        return m
    o1 = b.light('Platte', 620)
    bake(o1, paint, 512, b)
    k = Body(.008)
    k.add((lambda p: np.linalg.norm(p, axis=-1) - R * .74 - .010 * np.sin(p[..., 0] * 31) * np.sin(p[..., 1] * 29) * np.sin(p[..., 2] * 33), vec(-.27, -.27, -.27), vec(.27, .27, .27)), 'kern', k=0)
    k.solve()

    def kern(P, N, i):
        q = noise(P, 11, 3)
        c = mix(hexrgb('#ff4a0c'), hexrgb('#ffd060'), ramp(q, -.25, .5))
        m = matt(c * .2, i, .6, 0 * P[:, 0], P)
        m['glow'] = c * (1.6 + 2.4 * ramp(q, -.2, .6))[:, None]
        return m
    o2 = k.light('Kern', 700)
    bake(o2, kern, 256, k)
    return [o1, o2], dict(height=.6)


KINDS = dict(bogenreiter=bogenreiter, nordling=nordling, tiefenreif=tiefenreif, kreisel=kreisel, ringauge=ringauge, angler=angler)

if __name__ == '__main__':
    kind = sys.argv[sys.argv.index('--') + 1]
    clean()
    parts, facts = KINDS[kind]()
    facts.update(tris=export(kind, parts), clips={})
    (HERE / 'modelle' / (kind + '.json')).write_text(json.dumps(facts))
