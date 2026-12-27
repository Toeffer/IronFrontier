"""Animals of the compass planet whose parts do not touch: the field holds them together.  No rigs, the viewer moves the parts (welt/feldtiere.js).

fauna3.py -- <kind>     Model axes: z up, looks to -y.  Every object of the file is one part, named after what it is."""
import sys
from math import cos, pi, sin, tau
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from koerper import *
from fauna import eyes, horn, put, skin

STAHL, KUPFER, STROH, PURPUR, VIOLETT, BLAU = (hexrgb(h) for h in ('#2b2a34', '#a8602c', '#d9b26a', '#7a2436', '#4a3078', '#3d6b93'))


def anlass(t):
    """Temper colours of heated steel, 0 straw .. 1 blue."""
    t = np.clip(t, 0, 1) * 5
    F_ = [STROH, KUPFER, PURPUR, VIOLETT, BLAU, hexrgb('#86aeb8')]
    out = np.zeros((len(t), 3), F)
    for k in range(5):
        f = np.clip(t - k, 0, 1)
        m = (t >= k) & (t <= k + 1)
        out[m] = (F_[k] * (1 - f[:, None]) + F_[k + 1] * f[:, None])[m]
    return out


def reifling():
    """A living hoop: rolls on its plated rim; the core with the eyes floats in the middle and always stays upright."""
    b = Body(.0085)
    b.add((lambda p: np.hypot(np.hypot(p[..., 1], p[..., 2]) - .775, p[..., 0]) - .026, vec(-.04, -.82, -.82), vec(.04, .82, .82)), 'reif', k=0)
    for i in range(22):                                        # sickles of horn, eleven to the left and eleven to the right, woven into a hoop that one can look through
        s, a0 = (-1) ** i, (i // 2 + .25 * (i % 2)) * tau / 11
        pts = []
        for t in np.linspace(0, 1, 9):
            a, r = a0 + s * 1.42 * t, .47 + .375 * sin(pi / 2 * min(1, t * 1.45)) ** .9 + .05 * t ** 6
            pts.append((s * (.030 + .050 * sin(pi * t)), cos(a) * r, sin(a) * r, max(.007, .048 * (1 - t ** 2.4) * (.55 + .45 * min(1, t * 4)))))
        b.path(pts, 'sichel', k=.022, n=4)
    for i in range(22):                                        # each one ends inside in a feeler that reaches for the core
        a = ((i // 2) + .25 * (i % 2)) * tau / 11
        s = (-1) ** i
        b.path([(s * .030, cos(a) * .48, sin(a) * .48, .022), (s * .02, cos(a - s * .16) * .40, sin(a - s * .16) * .40, .012), (s * .01, cos(a - s * .36) * .345, sin(a - s * .36) * .345, .006)], 'fuehler', k=.012, n=3)
    b.solve()

    def paint(P, N, i):
        a, r = np.arctan2(P[:, 2], P[:, 1]), np.hypot(P[:, 1], P[:, 2])
        h = horn(P, i, hexrgb('#6a6474'), STAHL, rings=46, bump=.0010)
        lauf = .5 + .5 * np.cos(a + .5 * noise(P, 2.5, 2))     # one side of the hoop is tempered brighter: shows every turn
        c = mix(h['color'] * 1.2, anlass(1.05 - 1.05 * ramp(r, .50, .90) + .25 * (lauf - .5)) * (.95 + .75 * i['ao'])[:, None], .72)
        c = mix(c, STROH * 1.25, .85 * ramp(r, .845, .90))
        f = i['tags'].get('fuehler', np.zeros(len(P)))
        c = mix(c, mix(PURPUR, hexrgb('#e9b9c4'), ramp(r, .47, .36)), f)
        return dict(color=c, rough=h['rough'] * .75, height=h['height'], glow=np.zeros((len(P), 3), F))
    o1 = b.light('Reif', 7000)
    bake(o1, paint, 2048, b)

    k = Body(.0045)
    k.add(egg((0, .01, 0), (.185, .215, .175)), k=.05)
    k.add(egg((0, .13, .03), (.13, .15, .13)), k=.08)
    def schlitz(w, vorn, hinten):                              # no face: three slits that meet in the middle, as in the end of a tuning peg
        def f(p):
            d = np.full(p.shape[:-1], 9., F)
            for a in (0, tau / 3, 2 * tau / 3):
                l, q = p[..., 0] * sin(a) + (p[..., 2] - .03) * cos(a), p[..., 0] * cos(a) - (p[..., 2] - .03) * sin(a)
                d = np.minimum(d, np.hypot(np.maximum(np.abs(l - .068) - .068, 0), q) - w * (1.15 - 4.5 * np.clip(l, 0, .14)))
            return np.maximum(d, np.maximum(p[..., 1] - hinten, vorn - p[..., 1]))
        return f, vec(-.19, vorn, -.13), vec(.19, hinten, .21)
    k.add(schlitz(.046, -.232, -.10), 'lid', None, .030)
    k.add(schlitz(.021, -.30, -.125), 'mund', None, .008, True)
    k.add(egg((0, -.062, .03), (.13, .062, .13)), 'glut', None, .002)
    for i in range(9):                                         # beard of feelers, and a crest that points along the field
        a = (i - 4) * .30
        k.path([(sin(a) * .11, -.03 + .04 * cos(i * 2), -.14, .020), (sin(a) * .19, .01, -.26, .012), (sin(a) * .22, .06, -.36 - .04 * (i % 2), .005)], 'fuehler', k=.02, n=3)
    for i in range(6):
        y = -.08 + i * .06
        k.path([(0, y, .155 - .012 * i, .028), (0, y + .05, .225 - .010 * i, .014), (0, y + .12, .262 - .02 * i, .004)], 'kamm', k=.02, n=3)
    k.solve()

    def haut(P, N, i):
        m = skin(P, N, i, hexrgb('#a98fb8'), hexrgb('#ecd9cf'), hexrgb('#5a3a6a'), 90, .0009)
        T = lambda t: i['tags'].get(t, np.zeros(len(P)))
        put(m, .9 * ramp(T('kamm'), .3, .8), color=anlass(np.clip((P[:, 2] - .12) / .16, 0, 1)) * (.5 + .5 * i['ao'])[:, None], rough=.4)
        put(m, .8 * T('fuehler'), color=mix(PURPUR, hexrgb('#e9b9c4'), ramp(-P[:, 2], .16, .36)), rough=.5)
        put(m, .9 * T('lid'), color=STAHL * .55, rough=.35)
        put(m, T('glut') * (P[:, 1] < -.10), color=vec(.02, .05, .05), rough=.2, glow=vec(.16, .95, .80) * 1.3)
        return m
    o2 = k.light('Kern', 4200)
    bake(o2, haut, 1024, k)
    return [o1, o2], dict(height=1.9, radius=.90)


def kettling():
    """A string of beads without a string.  At rest it stands upright and looks like the plant it lives among."""
    out = []
    for name, R, kopf in (('Kopf', .40, True), ('Glied', .40, False)):
        b = Body(.0075)
        b.add(egg((0, 0, 0), (R, R, R * .86)), 'perle', k=0)
        for j in range(14):
            a = j * tau / 14
            c, s = cos(a), sin(a)
            b.path([(c * R * .92, s * R * .92, 0, .030), (c * R * 1.18, s * R * 1.18, .06, .018), (c * R * 1.42, s * R * 1.42, .15, .004)], 'borste', k=.02, n=2)
        if kopf:
            for j in range(9):                                 # a row of small eyes in the seam around the front
                a = (j - 4) * .235
                b.add(egg((sin(a) * .392, -cos(a) * .392, .012 + .012 * (j % 2)), (.030, .030, .030)), 'eye', None, .003)
            for s in (-1, 1):
                b.path([(s * .10, -.30, .17, .030), (s * .20, -.46, .34, .018), (s * .36, -.56, .40, .008)], 'borste', k=.03, n=4)
            for i in range(5):
                a = (i - 2) * .34
                b.path([(sin(a) * .16, -.30, -.13, .024), (sin(a) * .22, -.42, -.20, .014), (sin(a) * .24, -.46, -.30, .005)], 'borste', k=.02, n=3)
        b.solve()

        def paint(P, N, i):
            z = P[:, 2] / (R * .86)
            a = np.arctan2(P[:, 1], P[:, 0])
            rippe = .5 + .5 * np.cos(a * 28)
            t = .10 + .82 * np.clip(.5 + .5 * z, 0, 1) + .10 * noise(P, 3, 3)
            c = anlass(t) * (.95 + .65 * rippe)[:, None]
            c = mix(c, hexrgb('#e4c98c'), .8 * np.exp(-(z / .16) ** 2))
            m = dict(color=c * (.45 + .55 * i['ao'])[:, None], rough=.34 + .1 * rippe, height=.0018 * rippe + .001 * noise(P, 22, 3), glow=np.zeros((len(P), 3), F))
            T = lambda t: i['tags'].get(t, np.zeros(len(P)))
            put(m, T('borste'), color=mix(hexrgb('#6a4a2a'), hexrgb('#f3dfae'), ramp(np.hypot(P[:, 0], P[:, 1]), R, R * 1.4)), rough=.5)
            put(m, .8 * T('lid'), color=PURPUR * 1.2, rough=.5)
            eyes(m, T('eye'))
            return m
        o = b.light(name, 3600 if kopf else 1500)
        bake(o, paint, 1024 if kopf else 512, b)
        out.append(o)
    return out, dict(height=1.0)


def stapfer():
    """A coil of loose rings that walks end over end; both ends can see."""
    out = []
    R = .36
    for name, ende in (('Ring', False), ('Ende', True)):
        b = Body(.0055)
        n = 18

        def ring(p):
            r, a = np.hypot(p[..., 0], p[..., 1]), np.arctan2(p[..., 1], p[..., 0])
            u = (a / tau * n) % 1
            q = np.sqrt(((r - R) / .050) ** 2 + (p[..., 2] / .036) ** 2)
            return (q - 1) * .036 - .008 * np.sin(u * pi)
        b.add((ring, vec(-.46, -.46, -.08), vec(.46, .46, .08)), 'ring', k=0)
        for i in range(n):
            a = (i + .5) * tau / n
            c, s = cos(a), sin(a)
            b.path([(c * (R + .035), s * (R + .035), 0, .014), (c * (R + .10), s * (R + .10), .03, .004)], 'dorn', k=.01, n=2)
        if ende:
            for i in range(8):                                 # eyes look out between lips that grip the ground
                a = i * tau / 8
                c, s = cos(a), sin(a)
                b.add(egg((c * (R + .010), s * (R + .010), .050), (.044, .044, .040)), 'lid', None, .02)
                b.add(egg((c * (R + .036), s * (R + .036), .066), (.028, .028, .028)), 'eye', None, .003)
                b.path([(cos(a + .39) * R, sin(a + .39) * R, .03, .034), (cos(a + .39) * R * .86, sin(a + .39) * R * .86, .085, .026), (cos(a + .39) * R * .60, sin(a + .39) * R * .60, .095, .010)], 'lippe', k=.02, n=3)
        b.solve()

        def paint(P, N, i):
            a = np.arctan2(P[:, 1], P[:, 0])
            c = anlass(.62 + .30 * np.sin(a * 2 + .4) + .12 * noise(P, 5, 3)) * (.40 + .60 * i['ao'])[:, None]
            c = mix(c, hexrgb('#d8c9e6'), .75 * ramp(i['edge'], .1, .6))
            m = dict(color=c, rough=.40 + .1 * noise(P, 20, 2), height=.0010 * noise(P, 30, 3), glow=np.zeros((len(P), 3), F))
            T = lambda t: i['tags'].get(t, np.zeros(len(P)))
            put(m, T('dorn'), color=hexrgb('#e8dcc8'), rough=.45)
            put(m, .9 * T('lippe'), color=mix(PURPUR * 1.3, hexrgb('#efc3c0'), ramp(R - np.hypot(P[:, 0], P[:, 1]), .05, .2)), rough=.35)
            put(m, .7 * T('lid'), color=VIOLETT * 1.6, rough=.5)
            eyes(m, T('eye'))
            return m
        o = b.light(name, 2600 if ende else 640)
        bake(o, paint, 1024 if ende else 512, b)
        out.append(o)
    return out, dict(height=1.4)


KINDS = dict(reifling=reifling, kettling=kettling, stapfer=stapfer)

if __name__ == '__main__':
    kind = sys.argv[sys.argv.index('--') + 1]
    clean()
    parts, facts = KINDS[kind]()
    facts.update(tris=export(kind, parts), clips={})
    (HERE / 'modelle' / (kind + '.json')).write_text(json.dumps(facts))
