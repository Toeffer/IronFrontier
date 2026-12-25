"""Eight animals of the new regions: ice, lava, bog, floating mountains, coast, reef and the deep.  Front is -Y, metres.

Same body plan as before: four small dark eyes, keratin plates, glowing flank spots, no visible teeth."""
import sys
from math import cos, pi, sin, tau
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from fauna import *

RND = np.random.default_rng(9)


def zufall(n, a, e):
    return RND.uniform(a, e, n).astype(F)


def augen(b, bone, places, k=.02):
    """Pairs of eyes: (x, y, z, radius) on the right side, mirrored."""
    for x, y, z, r in places:
        for s in (-1, 1):
            b.add(egg((s * x, y, z), (r * 1.45, r * 1.6, r * 1.35)), 'lid', bone, k)
            b.add(egg((s * (x + r * .75), y - r * .30, z + r * .15), (r, r, r)), 'eye', bone, r * .1)


def leuchten(m, P, row, r):
    g = spots(P, row, r)
    put(m, g, color=GLOW * .3, rough=.4)
    m['glow'] = GLOW * g[:, None]


# ---------------------------------------------------------------- Firnruecken: shaggy grazer of the ice, clears the snow with its shovel
def firnruecken():
    b = Body(.0095)
    b.add(egg((0, -.42, 1.12), (.40, .52, .46)), 'skin', 'brust', .16)
    b.add(egg((0, -.36, 1.42), (.24, .36, .26)), 'skin', 'brust', .16)
    b.add(egg((0, .18, 1.02), (.38, .55, .40)), 'skin', 'mitte', .16)
    b.add(egg((0, .66, .98), (.35, .40, .38)), 'skin', 'becken', .16)
    b.path([(0, -.74, 1.20, .27), (0, -.98, 1.06, .22), (0, -1.16, .94, .185)], 'skin', 'hals', .10)
    b.path([(0, -1.14, .96, .18), (0, -1.34, .84, .150), (0, -1.52, .72, .110)], 'skin', 'kopf', .05)
    # shovel: a broad curved plate of horn over nose and chin
    b.add(clip(egg((0, -1.50, .66), (.34, .20, .26), turn(X, .55)), (0, -1.50, .66), (0, 1, .55)), 'horn', 'kopf', .02)
    b.add(egg((0, -1.42, .84), (.10, .16, .06), turn(X, .55)), 'horn', 'kopf', .04)
    for s in (-1, 1):
        b.path([(s * .15, -1.12, 1.08, .050), (s * .34, -1.06, 1.12, .040), (s * .46, -1.18, 1.02, .028), (s * .48, -1.34, .95, .010)], 'horn', 'kopf', .02)
        b.add(egg((s * .19, -1.02, 1.09), (.07, .035, .05), turn(Y, s * .5)), 'skin', 'kopf', .02)
    augen(b, 'kopf', ((.135, -1.30, .93, .024), (.120, -1.385, .87, .017)))
    b.path([(0, 1.02, 1.05, .10), (0, 1.20, .92, .06), (0, 1.32, .74, .035)], 'skin', 'schwanz', .05)
    legs = {}
    for m, y, x, h, ph, par in (('v', -.50, .25, .96, 0, 'brust'), ('h', .62, .24, .92, .5, 'becken')):
        for s, q in ((-1, 'l'), (1, 'r')):
            hip, kn, an, toe = (s * x, y, h), (s * (x + .05), y - .07 if m == 'v' else y - .10, .52), (s * (x + .04), y + (.02 if m == 'v' else .07), .15), (s * (x + .04), y - .10, .04)
            legs[m + q] = (par, hip, kn, an, toe, ph + (.5 if s > 0 else 0) + (.25 if m == 'h' else 0), (s * .15, -1, 0))
            b.path([(*hip, .19), (*(np.array(hip) * .4 + np.array(kn) * .6), .135), (*kn, .100)], 'skin', m + q + '_1', .06)
            b.path([(*kn, .098), (*(np.array(kn) * .5 + np.array(an) * .5), .082), (*an, .088)], 'skin', m + q + '_2', .03)
            b.add(egg((an[0], an[1] - .02, .075), (.125, .145, .075)), 'skin', m + q + '_3', .04)
            for a in (-.65, 0, .65):
                b.add(egg((an[0] + sin(a) * .10, an[1] - .02 - cos(a) * .135, .042), (.040, .060, .036), turn(Z, a)), 'horn', m + q + '_3', .006)
    b.warp(lambda p, n: .010 * noise(p, 5, 3) + .004 * noise(p, 17, 2))
    b.solve()
    row = onto(b, [(s * .30, -1.20 + .10 * j, 1.0 + .06 * j) for s in (-1, 1) for j in range(3)])

    def paint(P, N, i):
        w = i['tags']
        m = skin(P, N, i, hexrgb('#5d6670'), hexrgb('#aab1b5'), hexrgb('#39414b'), 60, .0020, mottle=5)
        h = horn(P, i, hexrgb('#cfd6d6'), hexrgb('#4b5a68'), (0, .5, 1), 18, .003)
        put(m, w['horn'], **h)
        frost = ramp(N[:, 2] + .5 * noise(P, 7, 3), .45, .9)
        put(m, .7 * frost, color=hexrgb('#e8eef2') * (.5 + .5 * i['ao'])[:, None], rough=.8)
        nuestern(m, P, [(s * .055, -1.545, .83) for s in (-1, 1)], .018)
        put(m, w['lid'], color=hexrgb('#2c333c'), rough=.5)
        eyes(m, w['eye'])
        leuchten(m, P, row, .018)
        return m
    o = b.light('Firnruecken', 17000)
    bake(o, paint, 2048, b)
    bones = {'becken': ((0, .75, 1.0), (0, 1.02, 1.02), None), 'mitte': ((0, .66, 1.05), (0, -.05, 1.10), 'becken'), 'brust': ((0, -.05, 1.10), (0, -.70, 1.20), 'mitte'),
             'hals': ((0, -.70, 1.18), (0, -1.12, .97), 'brust'), 'kopf': ((0, -1.12, .97), (0, -1.55, .68), 'hals'), 'schwanz': ((0, 1.02, 1.02), (0, 1.32, .74), 'becken')}
    leg_bones(bones, legs)
    rig = Rig('Firnruecken_Rig', bones)
    rig.bind(o, b, .035)
    # Coat: woolly saddle, long guard hair hanging from the flanks, mane, fringe over the eyes, feathered legs
    kopf = lambda p: ramp(p[:, 1], -1.10, -1.02)
    fern = [('#7d8790', '#e6ebee'), ('#8f98a0', '#f4f5f2'), ('#5f6a75', '#c5ced5'), ('#8b8a80', '#e9e2d2')]
    P, N = streu(b, 2900, lambda p, n: kopf(p) * ramp(p[:, 2], .72, .84), .021, 71)
    side_ = ramp(np.abs(N[:, 0]), .15, .75)
    T = np.stack([P[:, 0] * 0, .8 * (1 - side_), -.25 - side_], 1)     # combed back on top and down on the flanks, always along the skin
    D = N * .34 + T - N * (T * N).sum(1, keepdims=True)
    haare('Firnruecken_Fell', b, rig, .035, P, N, D, (.15 + .23 * side_) * zufall(len(P), .7, 1.2), zufall(len(P), .026, .044), fern, .02 + .30 * side_ ** 2, 4, .10, flat=.6)
    P, N = streu(b, 620, lambda p, n: kopf(p) * ramp(np.abs(p[:, 0]), .20, .28) * ramp(p[:, 2], .70, .78) * ramp(p[:, 2], 1.02, .90), .020, 72)
    haare('Firnruecken_Schuerze', b, rig, .035, P, N, N * .22 + vec(0, .04, -1), zufall(len(P), .26, .46), zufall(len(P), .020, .034), fern, .08, 5, .10, flat=.6)
    P, N = streu(b, 300, lambda p, n: ramp(p[:, 1], -1.22, -1.10) * ramp(p[:, 1], -.80, -.95) * ramp(n[:, 2], .1, .5), .020, 73)
    haare('Firnruecken_Schopf', b, rig, .035, P, N, N * .5 + vec(0, -.75, -.25), zufall(len(P), .12, .24), zufall(len(P), .018, .028), fern[1:], .55, 4, .12, flat=.6)
    P, N = streu(b, 700, lambda p, n: ramp(p[:, 2], .62, .50) * ramp(p[:, 2], .13, .18) * ramp(p[:, 1], -.95, -.80), .017, 74)
    haare('Firnruecken_Beine', b, rig, .035, P, N, N * .40 + vec(0, .15, -1), zufall(len(P), .08, .16), zufall(len(P), .016, .026), fern[:3], .1, 3, .1, flat=.6)
    P, N = streu(b, 130, lambda p, n: ramp(p[:, 1], 1.10, 1.20), .012, 75)
    haare('Firnruecken_Schweif', b, rig, .035, P, N, N * .3 + vec(0, .25, -1), zufall(len(P), .18, .36), zufall(len(P), .016, .024), fern, .1, 4, .14, flat=.6)

    def walk(t):
        a = tau * t
        p = {'becken': ('turn', rot(Y, .035 * sin(a)), V((0, 0, .014 * sin(2 * a)))), 'mitte': ('turn', rot(Z, .04 * sin(a))), 'brust': ('turn', rot(Z, -.05 * sin(a)) @ rot(Y, -.03 * sin(a))),
             'hals': ('turn', rot(X, .05 * sin(2 * a + .6)) @ rot(Z, .04 * sin(a))), 'kopf': ('turn', rot(X, -.05 * sin(2 * a + .3))), 'schwanz': ('turn', rot(Z, .30 * sin(a)))}
        return legs_pose(rig, p, legs, t, .70, .66, .15, .6)

    def scrape(t):
        """The shovel swings low from side to side, then the head comes up to chew."""
        a = tau * t
        low = ramp(t, .04, .16) * (1 - ramp(t, .66, .80))
        sw = sin(4 * a) * low
        p = {'becken': ('turn', rot(Z, .03 * sw), V((0, 0, -.015 * low))), 'mitte': ('turn', rot(Z, -.03 * sw)), 'brust': ('turn', rot(X, .16 * low) @ rot(Z, .07 * sw)),
             'hals': ('turn', rot(Z, .30 * sw) @ rot(X, .42 * low - .06)), 'kopf': ('turn', rot(Z, .28 * sin(4 * a - .5) * low) @ rot(X, -.12 * low + .03 * sin(12 * a) * (1 - low))), 'schwanz': ('turn', rot(Z, .22 * sin(3 * a)))}
        return legs_pose(rig, p, legs, t, 0, .66, 0, still=True)
    rig.action('Gehen', 1.9, walk)
    rig.action('Scharren', 8, scrape, step=3)
    return 'firnruecken', rig, [o], dict(speed=.70 / (.66 * 1.9), height=1.7)


# ---------------------------------------------------------------- Schlackenkrebs: six legs, a shell of cooled slag with embers in its cracks
def schlackenkrebs():
    b = Body(.0052)

    def panzer(p):
        """Flat dome with a wavy rim."""
        a = np.arctan2(p[..., 0], -p[..., 1])
        r = 1 + .06 * np.cos(9 * a) + .05 * np.cos(2 * a)
        k = np.sqrt((p[..., 0] / (.46 * r)) ** 2 + ((p[..., 1] - .02) / (.36 * r)) ** 2 + ((p[..., 2] - .36) / .20) ** 2)
        return np.maximum((k - 1) * .20, .335 - p[..., 2] - .03 * np.cos(9 * a))
    b.add((panzer, vec(-.55, -.45, .28), vec(.55, .48, .60)), 'panzer', 'leib', .01)
    b.add(egg((0, .02, .33), (.36, .28, .10)), 'skin', 'leib', .03)
    b.add(egg((0, -.31, .33), (.13, .08, .06)), 'skin', 'leib', .04)
    for x, y, h, r in ((.055, -.345, .13, .020), (.125, -.325, .10, .015)):
        for s in (-1, 1):
            b.path([(s * x, y, .36, .015), (s * (x + .01), y - .035, .36 + h * .7, .011), (s * (x + .015), y - .045, .36 + h, .012)], 'glied', 'leib', .01, 3)
            b.add(egg((s * (x + .015), y - .047, .365 + h), (r, r, r * 1.1)), 'eye', 'leib', .002)
    for s in (-1, 1):                                          # mouth feelers
        for j in range(3):
            b.path([(s * (.02 + .03 * j), -.37, .31, .012), (s * (.03 + .035 * j), -.42, .27, .009), (s * (.02 + .03 * j), -.43, .22, .005)], 'glied', 'leib', .006, 3)
    legs = {}
    for j, (deg, ph) in enumerate(((62, 0), (98, .66), (134, .33))):
        for s, q in ((-1, 'l'), (1, 'r')):
            a = np.radians(deg)
            u = N3(s * sin(a), -cos(a), 0)
            hip, kn, an = u * .32 + N3(0, .02, .33), u * .56 + N3(0, .02, .49), u * .74 + N3(0, .02, .10)
            toe = u * .79 + N3(0, .02, .0)
            legs[f'{j}{q}'] = ('leib', hip, kn, an, toe, ph + (.5 if s > 0 else 0), tuple(u * .4 + N3(0, 0, 1)))
            b.path([(*hip, .055), (*(hip * .5 + kn * .5 + N3(0, 0, .02)), .050), (*kn, .040)], 'glied', f'{j}{q}_1', .02, 3)
            b.add(egg(kn + N3(0, 0, .005), (.047, .047, .047)), 'panzer', f'{j}{q}_2', .01)
            b.path([(*kn, .040), (*(kn * .5 + an * .5 + u * .02), .034), (*an, .024)], 'panzer', f'{j}{q}_2', .012, 3)
            b.path([(*an, .023), (*toe, .008)], 'panzer', f'{j}{q}_3', .008, 2)
            for t in (.25, .5, .75):
                c = kn * (1 - t) + an * t
                b.add(cone(c + u * .02, c + u * .062 + N3(0, 0, .012), .012, .003), 'panzer', f'{j}{q}_2', .006)
    for s, q in ((-1, 'l'), (1, 'r')):                         # blunt shovels instead of claws
        sh, el, wr = N3(s * .24, -.24, .33), N3(s * .42, -.42, .40), N3(s * .28, -.60, .28)
        b.path([(*sh, .050), (*(sh * .5 + el * .5), .046), (*el, .050)], 'glied', f'a{q}1', .02, 3)
        b.path([(*el, .050), (*(el * .5 + wr * .5), .056), (*wr, .050)], 'panzer', f'a{q}2', .012, 3)
        R = turn(Z, s * .55) @ turn(X, .25)
        b.add(egg(wr + N3(-s * .05, -.09, -.02), (.105, .145, .070), R), 'panzer', f'a{q}3', .015)
        b.add(egg(wr + N3(-s * .02, -.15, -.090), (.075, .095, .028), R), 'panzer', f'a{q}4', .004)
        for j in range(4):
            b.add(egg(wr + N3(-s * (.13 - .055 * j), -.205 + .016 * j, -.028), (.020, .024, .018)), 'panzer', f'a{q}3', .006)
    b.warp(lambda p, n: .0045 * noise(p, 13, 3) + .0025 * noise(p, 40, 2))
    b.solve()
    oben = lambda p, n: ramp(n[:, 2], .35, .7) * ramp(p[:, 2], .40, .45) * (np.hypot(p[:, 0] / .46, p[:, 1] / .36) < .93)
    for j, (q_, n_) in enumerate(zip(*streu(b, 26, oben, .085, 9))):   # crystals and clinker grown onto the shell
        h_ = .035 + .060 * abs(sin(j * 2.3))
        d = n_ * .9 + N3(sin(j * 1.7) * .35, cos(j * 2.9) * .35, .3)
        b.add(cone(q_ - n_ * .01, q_ + d / np.linalg.norm(d) * h_, .024, .006, ((sin(j), cos(j), 0), .7)), 'schlacke', 'leib', .010)
    b.solve()

    def paint(P, N, i):
        w = i['tags']
        n = noise(P, 9, 4)
        m = skin(P, N, i, hexrgb('#3a2a26'), hexrgb('#6e4a3a'), hexrgb('#1c1514'), 120, .0010, mottle=9)
        f1, f2, who = cells(P + .02 * noise(P, 7, 2)[:, None], 11)
        hart = w['panzer'] + w['schlacke']
        c = mix(hexrgb('#17161a'), hexrgb('#4a4247'), np.clip(.35 + .5 * n + .5 * i['edge'], 0, 1)) * (1 + .3 * (who - .5))[:, None]
        put(m, hart, color=c * (.45 + .55 * i['ao'])[:, None], rough=.34 + .25 * np.clip(n + .3, 0, 1), height=.0045 * ramp(f2 - f1, .0, .16) + .0010 * noise(P, 70, 2))
        put(m, w['schlacke'], color=mix(hexrgb('#231d22'), hexrgb('#9a4a2a'), ramp(noise(P, 30, 2), .1, .6)) * (.5 + .5 * i['ao'])[:, None], rough=.22)
        riss = ramp(f2 - f1, .085, .015) * hart * ramp(n, -.35, .05) * ramp(P[:, 2], .12, .22)
        put(m, w['glied'], color=mix(hexrgb('#4a2a20'), hexrgb('#a8532c'), .5 + .5 * np.sin(np.linalg.norm(P, axis=1) * 210)) * (.55 + .45 * i['ao'])[:, None], rough=.45)
        eyes(m, w['eye'])
        glut = mix(hexrgb('#ff4a10'), hexrgb('#ffc060'), ramp(f2 - f1, .05, .0))
        put(m, riss, color=glut * .4, rough=.7)
        m['glow'] = glut * (riss * (.55 + .45 * np.clip(noise(P, 5, 2) + .5, 0, 1)))[:, None]
        return m
    o = b.light('Schlackenkrebs', 20000)
    bake(o, paint, 2048, b)
    bones = {'leib': ((0, .3, .35), (0, -.3, .35), None)}
    for s, q in ((-1, 'l'), (1, 'r')):
        sh, el, wr = (s * .24, -.24, .33), (s * .42, -.42, .40), (s * .28, -.60, .28)
        bones |= {f'a{q}1': (sh, el, 'leib'), f'a{q}2': (el, wr, f'a{q}1'), f'a{q}3': (wr, (s * .22, -.78, .24), f'a{q}2'), f'a{q}4': ((s * .27, -.66, .21), (s * .24, -.80, .18), f'a{q}3')}
    leg_bones(bones, legs)
    rig = Rig('Schlackenkrebs_Rig', bones)
    rig.bind(o, b, .012)

    def walk(t):
        a = tau * t
        p = {'leib': ('turn', rot(Y, .03 * sin(a)) @ rot(Z, .04 * cos(a)), V((0, 0, .010 * sin(2 * a))))}
        for s, q in ((-1, 'l'), (1, 'r')):
            p |= {f'a{q}1': ('turn', rot(Z, .07 * sin(a + s)) @ rot(X, .05 * sin(2 * a + s))), f'a{q}2': ('turn', rot(Z, .06 * sin(a + s - .6))), f'a{q}4': ('turn', rot(X, .10 + .10 * sin(2 * a + s)))}
        return legs_pose(rig, p, legs, t, .30, .60, .085, .3)

    def taste(t):
        """Shovels slag to the mouth, left and right in turn."""
        a = tau * t
        p = {'leib': ('turn', rot(X, .05 * sin(a) + .03) @ rot(Z, .06 * sin(a + .5)), V((0, 0, -.012 + .010 * sin(2 * a))))}
        for s, q in ((-1, 'l'), (1, 'r')):
            u = .5 - .5 * cos(2 * a + (pi if s > 0 else 0))
            e = u * u * (3 - 2 * u)
            p |= {f'a{q}1': ('turn', rot(X, .22 - .10 * e) @ rot(Z, -s * .12 * e)), f'a{q}2': ('turn', rot(Z, -s * .75 * e) @ rot(X, .10 - .25 * e)), f'a{q}3': ('turn', rot(Z, -s * .45 * e) @ rot(X, .25 - .55 * e)),
                  f'a{q}4': ('turn', rot(X, .45 * max(0, sin(2 * a + (pi if s > 0 else 0) + .8))))}
        return legs_pose(rig, p, legs, t, 0, .6, 0, still=True)
    rig.action('Gehen', .80, walk)
    rig.action('Kosten', 5, taste, step=3)
    return 'schlackenkrebs', rig, [o], dict(speed=.30 / (.60 * .80), height=.65)


# ---------------------------------------------------------------- Moorspringer: long hind legs, a glowing throat pouch
def bahn(t, keys):
    """Smooth way through (time, value, value, ...); starts and ends at rest."""
    k = np.array(keys, F)
    i = min(max(int(np.searchsorted(k[:, 0], t, 'right')) - 1, 0), len(k) - 2)
    steig = lambda j: (k[j + 1] - k[j - 1])[1:] / (k[j + 1, 0] - k[j - 1, 0]) if 0 < j < len(k) - 1 else 0 * k[0, 1:]
    l = k[i + 1, 0] - k[i, 0]
    u = (t - k[i, 0]) / l
    a, b = k[i, 1:], k[i + 1, 1:]
    return [float(q) for q in a + (b - a) * u * u * (3 - 2 * u) + l * u * (1 - u) * (steig(i) * (1 - u) - steig(i + 1) * u)]


def moorspringer():
    b = Body(.0056)
    b.add(egg((0, .02, .42), (.19, .33, .17), turn(X, -.42)), 'skin', 'rumpf', .06)
    b.add(egg((0, .22, .33), (.17, .20, .15)), 'skin', 'rumpf', .08)
    b.add(egg((0, -.26, .56), (.155, .20, .115), turn(X, -.10)), 'skin', 'kopf', .06)
    b.add(egg((0, -.42, .535), (.115, .10, .060)), 'skin', 'kopf', .05)
    b.add(egg((0, -.28, .435), (.105, .125, .080)), 'sack', 'kehle', .03)
    augen(b, 'kopf', ((.105, -.24, .665, .040), (.118, -.345, .610, .021)), .025)
    for s in (-1, 1):                                          # frilled gills behind the head
        for j in range(4):
            a = -.5 + .38 * j
            c = N3(s * .135, -.10, .56)
            d = N3(s * cos(a) * .8, .55, sin(a))
            b.path([(*c, .016), (*(c + d * .075), .012), (*(c + d * .15 + N3(0, .02, .02)), .004)], 'kieme', 'kopf', .010, 3, flat=((0, .4, 1), .6))
    legs = {}
    for s, q in ((-1, 'l'), (1, 'r')):
        hip, kn, an, toe = (s * .14, .22, .34), (s * .27, -.04, .40), (s * .22, .30, .085), (s * .24, .02, .02)
        legs['h' + q] = ('rumpf', hip, kn, an, toe, 0 if s < 0 else .5, (s * .7, -1, .55))
        b.path([(*hip, .110), (*(np.array(hip) * .5 + np.array(kn) * .5), .105), (*kn, .062)], 'skin', 'h' + q + '_1', .04)
        b.path([(*kn, .060), (*(np.array(kn) * .6 + np.array(an) * .4), .055), (*an, .034)], 'skin', 'h' + q + '_2', .02)
        b.path([(*an, .034), (an[0], .15, .040, .030), (toe[0], .06, .028, .034)], 'skin', 'h' + q + '_3', .015)
        for a in (-.42, -.12, .18, .48):
            e = N3(toe[0] + s * 0 + sin(a) * .16, .06 - cos(a) * .19, .012)
            b.path([(toe[0], .06, .025, .022), (*(N3(toe[0], .06, .02) * .5 + e * .5), .014), (*e, .013)], 'skin', 'h' + q + '_3', .010, 2)
            b.add(egg(e, (.018, .018, .010)), 'sack', 'h' + q + '_3', .004)
        b.add(egg((toe[0], -.035, .012), (.085, .085, .0055)), 'haut', 'h' + q + '_3', .004)
        hip, kn, an, toe = (s * .12, -.17, .45), (s * .19, -.17, .25), (s * .16, -.30, .05), (s * .17, -.38, .015)
        legs['v' + q] = ('rumpf', hip, kn, an, toe, .5 if s < 0 else 0, (s * .8, 1, 0))
        b.path([(*hip, .058), (*kn, .038)], 'skin', 'v' + q + '_1', .03, 3)
        b.path([(*kn, .038), (*an, .024)], 'skin', 'v' + q + '_2', .015, 3)
        for a in (-.6, 0, .6):
            e = N3(an[0] + sin(a) * .085, an[1] - cos(a) * .085, .012)
            b.path([(*an, .024), (*e, .011)], 'skin', 'v' + q + '_3', .008, 2)
            b.add(egg(e, (.015, .015, .010)), 'sack', 'v' + q + '_3', .003)
    b.path([(0, .36, .32, .070), (0, .52, .26, .035), (0, .70, .27, .016), (0, .86, .33, .007)], 'skin', 'schwanz', .04, 5)
    b.add(egg((0, .82, .335), (.006, .085, .045), turn(X, .4)), 'kieme', 'schwanz', .008)
    crease = falten(gelenke(legs, .9), .0030, 7)
    b.warp(lambda p, n: .003 * noise(p, 12, 3) + crease(p, n))
    b.solve()
    ruecken = lambda p, n: ramp(n[:, 2], .3, .7) * ramp(p[:, 1], -.16, -.08) * ramp(p[:, 1], .42, .34) * (np.abs(p[:, 0]) < .2) * (p[:, 2] > .33)
    for j, (q_, n_) in enumerate(zip(*streu(b, 60, ruecken, .038, 12))):
        w = .008 + .011 * abs(sin(j * 1.9))
        b.add(egg(q_, (w, w, w * .9)), 'warze', 'rumpf', .008)
    b.solve()
    row = onto(b, [(s * .3, y, .36 + .12 * (.2 - y)) for s in (-1, 1) for y in np.linspace(-.10, .26, 6)])

    def paint(P, N, i):
        w = i['tags']
        m = skin(P, N, i, hexrgb('#4a5a34'), hexrgb('#d2c28e'), hexrgb('#1f2a22'), 130, .0008, mottle=8)
        n = noise(P, 11, 3)
        fleck = ramp(cells(P + .03 * n[:, None], 9)[0], .36, .28) * ramp(N[:, 2], -.3, .1)
        put(m, .85 * fleck, color=hexrgb('#22392f') * (.5 + .5 * i['ao'])[:, None], rough=.30)
        rand = np.exp(-((cells(P + .03 * n[:, None], 9)[0] - .37) / .025) ** 2) * ramp(N[:, 2], -.3, .1)
        put(m, .7 * rand, color=hexrgb('#b8b04a') * (.5 + .5 * i['ao'])[:, None])
        m['rough'] = m['rough'] * .55                          # always wet
        put(m, w['warze'], color=hexrgb('#93a24c') * (.55 + .45 * i['ao'])[:, None], rough=.25, height=0)
        put(m, w['haut'], color=hexrgb('#8f9a52'), rough=.3, height=.0008 * adern(P, 30))
        put(m, w['kieme'], color=mix(hexrgb('#b1403e'), hexrgb('#f0a25c'), .5 + .5 * np.sin(np.linalg.norm(P - vec(0, -.10, .56), axis=1) * 160)), rough=.35)
        ad = adern(P, 13, .10)
        sack = w['sack'] * ramp(P[:, 2], .30, .34)
        put(m, w['sack'], color=mix(hexrgb('#d8b46a'), hexrgb('#a2562f'), .7 * ad) * (.6 + .4 * i['ao'])[:, None], rough=.22, height=.0010 * ad)
        rille(m, np.where(P[:, 1] < -.20, P[:, 2] - .505 - .12 * np.abs(P[:, 0]) + .10 * (P[:, 1] + .5), 1), .0035, .003, .8)
        nuestern(m, P, [(s * .030, -.505, .565) for s in (-1, 1)], .007)
        put(m, w['lid'], color=hexrgb('#c79a4a') * (.5 + .5 * i['ao'])[:, None], rough=.3)
        eyes(m, w['eye'])
        leuchten(m, P, row, .013)
        m['glow'] = np.clip(m['glow'] + GLOW * (sack * (.34 - .28 * ad) * ramp(-N[:, 2], -.6, .3))[:, None], 0, 1)
        return m
    o = b.light('Moorspringer', 17000)
    bake(o, paint, 2048, b)
    bones = {'rumpf': ((0, .22, .34), (0, -.12, .48), None), 'kopf': ((0, -.13, .52), (0, -.48, .54), 'rumpf'), 'kehle': ((0, -.20, .47), (0, -.33, .41), 'kopf'), 'schwanz': ((0, .38, .32), (0, .86, .32), 'rumpf')}
    leg_bones(bones, legs)
    rig = Rig('Moorspringer_Rig', bones)
    rig.bind(o, b, .012)

    def lurk(t):
        """Sits still, the pouch swells twice, then a quick look around."""
        a = tau * t
        puls = sum(ramp(t, c - .09, c) * (1 - ramp(t, c + .02, c + .14)) for c in (.16, .42))
        look_ = (ramp(t, .62, .66) - ramp(t, .84, .88)) * (1 if t < .75 else 1)
        p = {'rumpf': ('turn', rot(X, -.03 * puls), V((0, 0, -.012 + .004 * sin(6 * a)))), 'kopf': ('turn', rot(Z, .55 * look_ * (1 - 2 * ramp(t, .73, .77))) @ rot(X, -.12 * puls)),
             'kehle': ('turn', rot(X, .10 * puls), V((0, -.028 * puls, -.046 * puls))), 'schwanz': ('turn', rot(Z, .35 * sin(2 * a)))}
        return legs_pose(rig, p, legs, t, 0, .6, 0, still=True)

    # One leap covers W metres.  The body only travels between AB and AN; feet on the ground stay where they are:
    # the hind feet until LOS, the forefeet from VORN on.  The viewer moves the root by the same rule (weg in leben.js).
    W, AB, LOS, VORN, AN = 2.1, .14, .27, .74, .80
    LANG = 1.2

    def weg(t):
        """Share of the leap covered: push off, even flight, catch."""
        v, t = 2 / (VORN + AN - AB - LOS), min(max(t, AB), AN)
        if t < LOS:
            return v * (t - AB) ** 2 / (2 * (LOS - AB))
        return v * ((LOS - AB) / 2 + t - LOS) if t < VORN else 1 - v * (AN - t) ** 2 / (2 * (AN - VORN))

    def leap(t):
        """Crouch, push off, fly, catch with the forelegs, gather the hind legs."""
        if t < LOS:
            z = -.10 * ramp(t, 0, .12) + .30 * max(0, (t - AB) / (LOS - AB)) ** 1.5
        elif t < VORN:
            u = (t - LOS) * LANG
            z = .20 + 2.48 * u - 4.905 * u * u
        else:
            z = .04 - .14 * (1 - (1 - min(1, (t - VORN) / .12)) ** 2) + .10 * ramp(t, .87, 1)
        nick = -.55 * ramp(t, .10, LOS) + .83 * ramp(t, .34, VORN) - .28 * ramp(t, VORN, .94)
        p = {'rumpf': ('turn', rot(X, nick), V((0, 0, z)))}
        p |= {'kopf': ('turn', rot(X, -.6 * nick)), 'schwanz': ('turn', rot(X, .9 * nick - .25 * sin(pi * ramp(t, .2, .8))))}
        D = rig.motions(p)
        for n, (par, hip, kn, an, toe, ph, pole) in legs.items():
            hip, kn, an, toe = V(hip), V(kn), V(an), V(toe)
            # toes: way back, height, heel up
            if n[0] == 'h':
                if t <= LOS:
                    y, h, w = weg(t) * W, 0, .85 * ramp(t, AB, LOS)
                elif t < AN:
                    y, h, w = bahn(t, ((LOS, weg(LOS) * W, 0, .85), (.38, .80, .16, 1.5), (.54, .42, .44, 1.0), (.68, -.06, .26, .1), (AN, 0, 0, 0)))
                else:
                    y = h = w = 0
            elif t <= AB:
                y = h = w = 0
            elif t < VORN:
                y, h, w = bahn(t, ((AB, 0, 0, 0), (.30, .16, .44, .7), (.48, .12, .58, .5), (.64, -.12, .28, -.3), (VORN, (weg(VORN) - 1) * W, 0, 0)))
            else:
                y, h, w = (weg(t) - 1) * W, 0, 0
            R_ = rot(X, w).to_matrix()
            a1 = toe + V((0, y, h)) + R_ @ (an - toe)
            h1 = D[par] @ hip
            k1 = knee(h1, a1, (kn - hip).length, (an - kn).length, pole)
            p[n + '_1'], p[n + '_2'] = ('set', aim(hip, kn, h1, k1)), ('set', aim(kn, an, k1, a1))
            p[n + '_3'] = ('set', Matrix.Translation(a1) @ R_.to_4x4() @ Matrix.Translation(-an))
        return p
    rig.action('Lauern', 6, lurk, step=3)
    rig.action('Springen', LANG, leap, step=1)
    return 'moorspringer', rig, [o], dict(leap=W, takt=[AB, LOS, VORN, AN], height=.75)


# ---------------------------------------------------------------- jellies: one plan for the cloud and for the sea
def qualle(kind):
    wolke = kind == 'wolkenqualle'
    R = 1.35 if wolke else .26                                  # radius of the bell
    b = Body(R * .016)
    H, lap = (.95 if wolke else .82), (12 if wolke else 8)

    def glocke(p):
        """Hollow bell with lobes."""
        a = np.arctan2(p[..., 0], -p[..., 1])
        r = np.sqrt(p[..., 0] ** 2 + p[..., 1] ** 2) / R
        z = p[..., 2] / (R * H)
        w = 1 + .035 * np.cos(lap * a)
        k = np.sqrt((r / w) ** 2 + np.maximum(z, 0) ** 2 + np.minimum(z, 0) ** 2 * 1.1)
        rim = -z - .16 - .10 * np.cos(lap * a)
        return np.maximum(np.abs(k - .985) * R * .8 - R * (.022 + .020 * np.clip(z, 0, 1)), rim * R * H * .8)
    lo, hi = vec(-1.1, -1.1, -.40) * R, vec(1.1, 1.1, 1.1) * R
    b.add((glocke, lo, hi), 'glocke', None, 0)
    # the bell bends with a ring of bones; the crown stays with the middle one
    b.parts.clear()
    for j in range(8):
        a0 = j * tau / 8

        def teil(p, a0=a0):
            a = np.arctan2(p[..., 0], -p[..., 1])
            d = np.abs((a - a0 + pi) % tau - pi)
            r = np.sqrt(p[..., 0] ** 2 + p[..., 1] ** 2)
            return np.maximum(glocke(p), np.maximum((d - pi / 8) * np.maximum(r, .02 * R), .45 * R - r) * .9)
        b.add((teil, lo, hi), 'glocke', f'r{j}', 0)
    b.add(((lambda p: np.maximum(glocke(p), np.sqrt(p[..., 0] ** 2 + p[..., 1] ** 2) - .46 * R)), lo, hi), 'glocke', 'mitte', 0)
    # organs and arms
    if wolke:
        b.add(egg((0, 0, .30 * R), (.40 * R, .40 * R, .46 * R)), 'blase', 'mitte', .03 * R)
        for j in range(5):
            a = j * tau / 5
            b.add(egg((sin(a) * .34 * R, cos(a) * .34 * R, .16 * R), (.16 * R, .16 * R, .22 * R)), 'blase', 'mitte', .05 * R)
    else:
        for j in range(4):
            a = j * tau / 4 + .4
            b.add(egg((sin(a) * .30 * R, cos(a) * .30 * R, .42 * R), (.17 * R, .17 * R, .13 * R)), 'licht', 'mitte', .02 * R)
        b.path([(0, 0, .55 * R, .20 * R), (0, 0, .1 * R, .15 * R)], 'blase', 'mitte', .05 * R)
    n = 6 if wolke else 5
    lang = 3.1 if wolke else 2.7
    for j in range(n):                                          # frilled arms in the middle
        a = j * tau / n + .3
        g = j % 3
        pts = [(sin(a) * .20 * R, cos(a) * .20 * R, .05 * R, .080 * R)]
        for k in range(1, 7):
            t = k / 6
            pts.append(((sin(a) * (.22 + .10 * t) + .10 * sin(k * 1.7 + j)) * R, (cos(a) * (.22 + .10 * t) + .10 * cos(k * 1.9 + j)) * R, (.05 - lang * t * (.75 + .25 * sin(j * 2.2))) * R, (.075 - .058 * t) * R))
        c = curve(pts, 3)
        for q0, q1 in zip(c, c[1:]):
            z = (q0[2] + q1[2]) / 2 / R
            b.add(cone(q0[:3], q1[:3], q0[3], q1[3], ((cos(a), -sin(a), 0), .55)), 'arm', f't{g}{1 if z > -.8 else 2 if z > -1.7 else 3}', .02 * R)
    if wolke:
        for s in (-1, 1):
            for y, x, r in ((-.90, .30, .055), (-.84, .47, .040)):
                b.add(egg((s * x * R, y * R, -.02 * R), (r * R * 1.6,) * 3), 'lid', 'r0', .03 * R)
                b.add(egg((s * x * R * 1.03, (y - .035) * R, -.02 * R), (r * R,) * 3), 'eye', 'r0', .004 * R)
    b.warp(lambda p, n_: .010 * R * noise(p / R, 3.2, 3) * ramp(p[:, 2], .1 * R, .3 * R))
    b.solve()

    def paint(P, N, i):
        w = i['tags']
        a = np.arctan2(P[:, 0], -P[:, 1])
        q = P / R
        r = np.hypot(q[:, 0], q[:, 1])
        n_ = noise(q, 3, 4)
        rib = .5 + .5 * np.cos(lap * 2 * a)
        m = dict(color=np.zeros((len(P), 3), F), rough=np.full(len(P), .28, F), height=np.zeros(len(P), F), glow=np.zeros((len(P), 3), F))
        ad = adern(np.stack([np.cos(a) * 1.3, np.sin(a) * 1.3, q[:, 2]], 1), 5, .08)
        if wolke:
            c = mix(hexrgb('#f1e6da'), hexrgb('#d99a92'), ramp(q[:, 2] + .15 * n_, .55, -.10))
            c = mix(c, hexrgb('#8a5a86'), .75 * ramp(q[:, 2] + .08 * n_ - .05 * rib, .06, -.12))
        else:
            c = mix(hexrgb('#3a5f9a'), hexrgb('#9ec6d8'), ramp(q[:, 2] + .15 * n_, .1, .9))
            c = mix(c, hexrgb('#c86aa8'), .7 * ramp(q[:, 2], .08, -.12))
        c = mix(c, c * vec(.55, .40, .50), .55 * ad + .30 * rib ** 6)
        tupf = ramp(cells(q, 7)[0], .26, .18) * ramp(q[:, 2], .15, .4)
        c = mix(c, hexrgb('#fff4e0') if wolke else hexrgb('#e8f6ff'), .6 * tupf)
        put(m, w['glocke'], color=c * (.7 + .3 * i['ao'])[:, None], height=R * (.004 * ad + .006 * rib ** 4))
        put(m, w['arm'], color=mix(hexrgb('#e8b9a8') if wolke else hexrgb('#b9a6e0'), hexrgb('#a0526a') if wolke else hexrgb('#5a4fae'), .5 + .5 * noise(q, 9, 3)), height=R * .004 * noise(q, 22, 2))
        if 'blase' in w:
            put(m, w['blase'], color=mix(hexrgb('#f4c98a'), hexrgb('#c8674a'), adern(q, 6, .1)) if wolke else hexrgb('#8fb8e8'), rough=.2)
        if 'lid' in w:
            put(m, w['lid'], color=hexrgb('#6a4a63'))
            eyes(m, w['eye'])
        licht = w.get('licht', 0) * .8 + w['glocke'] * (.55 * np.clip(np.cos(lap * a), 0, 1) ** 12 * ramp(q[:, 2], .02, -.08) + .20 * rib ** 10 * ramp(q[:, 2], .75, .2))
        licht = licht + w['arm'] * (.45 if not wolke else .20) * ramp(cells(q, 6)[0], .24, .14)
        ton = GLOW if wolke else vec(.25, .75, 1.0)
        m['glow'] = ton * np.clip(licht, 0, 1)[:, None]
        m['color'] = mix(m['color'], ton * .4, np.clip(licht, 0, 1) * .6)
        return m
    name = kind.capitalize()
    o = b.light(name, 15000 if wolke else 7000, 70)
    bake(o, paint, 2048 if wolke else 1024, b, project=False)
    bones = {'mitte': ((0, 0, .3 * R), (0, 0, .9 * R), None)}
    for j in range(8):
        a = j * tau / 8
        bones[f'r{j}'] = ((sin(a) * .55 * R, -cos(a) * .55 * R, .72 * R * H), (sin(a) * 1.0 * R, -cos(a) * 1.0 * R, 0), 'mitte')
    for g in range(3):
        for k, (z0, z1) in enumerate(((.1, -.8), (-.8, -1.7), (-1.7, -2.9))):
            bones[f't{g}{k + 1}'] = ((0, 0, z0 * R), (0, 0, z1 * R), f't{g}{k}' if k else 'mitte')
    rig = Rig(name + '_Rig', bones)
    rig.bind(o, b, .10 * R)
    # thin tentacles around the rim
    P, N = streu(b, 150 if wolke else 90, lambda p, n: ramp(p[:, 2], -.02 * R, -.08 * R) * ramp(np.hypot(p[:, 0], p[:, 1]), .8 * R, .9 * R), .05 * R, 81)
    haare(name + '_Faeden', b, rig, .10 * R, P, N, N * .06 + vec(0, 0, -1), zufall(len(P), .9, 2.4) * R, zufall(len(P), .020, .034) * R, [('#b9788e', '#f6dcc8'), ('#8a5a86', '#efc8c0')] if wolke else [('#6a62c0', '#bfe4ff'), ('#9a5ab0', '#e6c8ff')], .0, 16, .05, rough=.35, glow=.0 if wolke else .35)
    amp = .30 if wolke else .46

    def pulse(t):
        """Quick squeeze, slow opening; the arms trail behind."""
        z = lambda u: ramp(u % 1, 0, .26) * (1 - ramp(u % 1, .34, .95))
        a = tau * t
        p = {'mitte': ('turn', rot(X, .03 * sin(a)) @ rot(Y, .03 * cos(a)), V((0, 0, .05 * R * z(t - .08))))}
        for j in range(8):
            q = j * tau / 8
            ax = V((cos(q), sin(q), 0))
            p[f'r{j}'] = ('turn', Quaternion(ax, amp * (z(t - .02 * (j % 2)) - .28)))
        for g in range(3):
            for k in range(3):
                p[f't{g}{k + 1}'] = ('turn', rot(X, (.07 + .05 * k) * sin(a - .9 * k + g * 2.1)) @ rot(Y, (.06 + .05 * k) * sin(a - .9 * k + g * 1.3 + 1)))
        return p
    rig.action('Pulsen', 4.2 if wolke else 2.0, pulse, step=2)
    return kind, rig, [o], dict(height=round(R * 3.6, 2), radius=R)


# ---------------------------------------------------------------- Riffwanderer: a broad shell with a small reef on top, walks the sea floor
def riffwanderer():
    b = Body(.0088)

    def schale(p):
        x, y, z = p[..., 0] / .58, p[..., 1] / .72, (p[..., 2] - .48) / .40
        a = np.arctan2(x, -y)
        k = np.sqrt((x * x + y * y) / (1 + .05 * np.cos(11 * a)) ** 2 + z * z)
        return np.maximum((k - 1) * .40, (.44 + .03 * np.cos(11 * a)) - p[..., 2])
    b.add((schale, vec(-.65, -.80, .38), vec(.65, .80, .92)), 'panzer', 'leib', .01)
    b.add(egg((0, .0, .42), (.47, .60, .16)), 'skin', 'leib', .04)
    b.path([(0, -.52, .44, .16), (0, -.74, .48, .125), (0, -.92, .52, .105)], 'skin', 'hals', .06)
    b.path([(0, -.90, .53, .115), (0, -1.06, .51, .100), (0, -1.18, .47, .070)], 'skin', 'kopf', .04)
    b.add(egg((0, -1.05, .60), (.10, .15, .040), turn(X, .15)), 'panzer', 'kopf', .02)
    b.add(egg((0, -1.21, .455), (.062, .045, .050)), 'horn', 'kopf', .015)          # beak for coral
    augen(b, 'kopf', ((.092, -1.02, .555, .026), (.082, -1.095, .535, .018)))
    legs = {}
    for j, (y, f, x, ph) in enumerate(((-.42, -.24, 0, .66), (.02, .02, .09, .33), (.46, .28, 0, 0))):   # spread like a fan, a wave from back to front
        for s, q in ((-1, 'l'), (1, 'r')):
            hip, kn, an, toe = (s * .36, y, .42), (s * (.64 + x), y - .03 + .55 * f, .47), (s * (.72 + x), y - .02 + f, .12), (s * (.74 + x), y - .10 + f, .02)
            legs[f'{j}{q}'] = ('leib', hip, kn, an, toe, ph + (.5 if s > 0 else 0), (s * .6, -.2, 1))
            b.path([(*hip, .125), (*(np.array(hip) * .5 + np.array(kn) * .5), .105), (*kn, .078)], 'skin', f'{j}{q}_1', .04)
            b.path([(*kn, .080), (*(np.array(kn) * .5 + np.array(an) * .5), .066), (*an, .060)], 'skin', f'{j}{q}_2', .025)
            b.add(egg((an[0], an[1] - .02, .055), (.085, .100, .055)), 'skin', f'{j}{q}_3', .03)
            for a in (-.6, 0, .6):
                b.add(egg((an[0] + sin(a) * .075, an[1] - .02 - cos(a) * .10, .030), (.026, .040, .024), turn(Z, a)), 'horn', f'{j}{q}_3', .006)
    b.path([(0, .60, .42, .10), (0, .82, .40, .055), (0, 1.02, .42, .022)], 'skin', 'schwanz', .05)
    crease = falten(gelenke(legs, .9) + [((0, -.72, .48), np.array((0, 1, 0)), .22)], .007, 8)
    b.warp(lambda p, n: .006 * noise(p, 8, 3) + crease(p, n))
    b.solve()
    oben = lambda p, n: ramp(n[:, 2], .45, .75) * ramp(p[:, 2], .62, .70)
    for j, (q_, n_) in enumerate(zip(*streu(b, 17, oben, .17, 14))):    # the garden: brains, tubes, antlers, fans
        art = j % 4
        up = n_ * .5 + N3(0, 0, .7)
        up = up / np.linalg.norm(up)
        if art == 0:
            w = .055 + .03 * abs(sin(j))
            b.add(egg(q_, (w, w, w * .75)), 'hirn', 'leib', .010)
        elif art == 1:
            for k in range(4):
                c = q_ + N3(sin(k * 1.7 + j) * .035, cos(k * 1.7 + j) * .035, -.01)
                h_ = .07 + .06 * abs(sin(k * 2.1 + j))
                b.add(cone(c, c + up * h_, .015, .020), 'rohr', 'leib', .008)
                b.add(egg(c + up * (h_ + .014), (.012, .012, .016)), 'loch', 'leib', .002, cut=True)
        elif art == 2:
            for k in range(5):
                d = up + N3(sin(k * 1.26 + j) * .8, cos(k * 1.26 + j) * .8, 0)
                e = q_ + d * .085
                b.add(cone(q_, e, .016, .012), 'geweih', 'leib', .008)
                for s in (-1, 1):
                    b.add(cone(e, e + (up + N3(cos(k * 1.26 + j) * s * .5, -sin(k * 1.26 + j) * s * .5, .2)) * .055, .011, .007), 'geweih', 'leib', .005)
        else:
            R_ = turn(Z, j * 1.3)
            b.add(egg(q_ + up * .075, (.095, .010, .085), R_), 'faecher', 'leib', .010)
    b.solve()
    row = onto(b, [(s * .62, y, .50) for s in (-1, 1) for y in np.linspace(-.45, .5, 7)])

    def paint(P, N, i):
        w = i['tags']
        n = noise(P, 6, 4)
        m = skin(P, N, i, hexrgb('#4a6a70'), hexrgb('#d8cba6'), hexrgb('#22383f'), 62, .0018, mottle=5)
        f1, f2, who = cells(P * vec(1, 1, .8), 5.2)
        h = horn(P, i, hexrgb('#a08a62'), hexrgb('#3f3a30'), (0, 0, 1), 20, .0025)
        ringe = .5 + .5 * np.sin(f1 * 60)
        h['color'] = mix(h['color'], hexrgb('#c7b27e') * (.45 + .55 * i['ao'])[:, None], .35 * ringe) * (1 - .6 * ramp(f2 - f1, .10, .02))[:, None]
        h['height'] = h['height'] + .004 * ramp(f2 - f1, .0, .14) + .0010 * ringe
        put(m, w['panzer'] + w['horn'], **h)
        algen = ramp(N[:, 2] + .6 * n, .55, 1.0) * w['panzer']
        put(m, .8 * algen, color=mix(hexrgb('#6a3a56'), hexrgb('#5d7a3f'), np.clip(.5 + noise(P, 4, 2), 0, 1)) * (.5 + .5 * i['ao'])[:, None], rough=.8, height=.003 * noise(P, 45, 3))
        maeander = np.abs(np.sin(noise(P, 14, 2) * 9))
        put(m, w['hirn'], color=mix(hexrgb('#c98a3a'), hexrgb('#f0d47e'), maeander) * (.55 + .45 * i['ao'])[:, None], rough=.6, height=.004 * maeander)
        put(m, w['rohr'], color=mix(hexrgb('#7a3a8a'), hexrgb('#d886c8'), ramp(noise(P, 20, 2), -.3, .4)) * (.55 + .45 * i['ao'])[:, None], rough=.6, height=.001 * noise(P, 70, 2))
        put(m, w['geweih'], color=mix(hexrgb('#d8603a'), hexrgb('#ffd9a8'), ramp(i['edge'] + .4 * n, .1, .6)) * (.6 + .4 * i['ao'])[:, None], rough=.55, height=.0015 * cells(P, 110)[0])
        put(m, w['faecher'], color=mix(hexrgb('#a01f4a'), hexrgb('#e8708a'), adern(P, 24, .14)), rough=.6, height=.002 * adern(P, 24, .14))
        rille(m, np.where(P[:, 1] < -1.06, P[:, 2] - .445 - .08 * (P[:, 1] + 1.2), 1), .0035, .003, .8)
        nuestern(m, P, [(s * .022, -1.235, .488) for s in (-1, 1)], .007)
        put(m, w['lid'], color=hexrgb('#c9b27a') * (.5 + .5 * i['ao'])[:, None], rough=.4)
        eyes(m, w['eye'])
        leuchten(m, P, row, .018)
        return m
    o = b.light('Riffwanderer', 26000)
    bake(o, paint, 3072, b)
    bones = {'leib': ((0, .4, .5), (0, -.4, .5), None), 'hals': ((0, -.52, .45), (0, -.90, .52), 'leib'), 'kopf': ((0, -.90, .53), (0, -1.22, .47), 'hals'), 'schwanz': ((0, .62, .42), (0, 1.02, .42), 'leib')}
    leg_bones(bones, legs)
    rig = Rig('Riffwanderer_Rig', bones)
    rig.bind(o, b, .025)
    P, N = streu(b, 420, lambda p, n: oben(p, n) * ramp(noise(p, 4, 2), -.1, .3), .022, 83)
    haare('Riffwanderer_Gras', b, rig, .025, P, N, N * .5 + vec(0, .35, .7), zufall(len(P), .05, .15), zufall(len(P), .009, .016), [('#1f4a34', '#7fb05a'), ('#5a2a4a', '#c86a9a'), ('#2a4a30', '#a8b04a')], .1, 4, .2)

    def walk(t):
        a = tau * t
        p = {'leib': ('turn', rot(Y, .035 * sin(a)) @ rot(X, .015 * sin(2 * a)), V((.012 * sin(a), 0, .014 * sin(2 * a)))), 'hals': ('turn', rot(Z, .10 * sin(a)) @ rot(X, .06 * sin(2 * a))), 'kopf': ('turn', rot(Z, .08 * sin(a - .5))), 'schwanz': ('turn', rot(Z, .3 * sin(a)))}
        return legs_pose(rig, p, legs, t, .32, .66, .11, .4)   # the feet stand .66 m apart and are .2 m long

    def nibble(t):
        a = tau * t
        dip = ramp(t, .08, .22) * (1 - ramp(t, .70, .86))
        p = {'leib': ('turn', rot(X, .05 * dip), V((0, 0, .006 * sin(3 * a)))), 'hals': ('turn', rot(Z, .40 * sin(a) * (1 - dip) + .12 * sin(6 * a) * dip) @ rot(X, .55 * dip - .05)), 'kopf': ('turn', rot(X, -.25 * dip + .10 * max(0, sin(10 * a)) * dip)), 'schwanz': ('turn', rot(Z, .25 * sin(2 * a)))}
        return legs_pose(rig, p, legs, t, 0, .68, 0, still=True)
    rig.action('Gehen', 1.6, walk)
    rig.action('Kosten', 8, nibble, step=3)
    return 'riffwanderer', rig, [o], dict(speed=.32 / (.66 * 1.6), height=1.0)


# ---------------------------------------------------------------- Splitterfisch: faceted like a splinter of glass
def splitterfisch():
    b = Body(.0017)
    b.add(egg((0, -.010, 0), (.0125, .055, .026)), 'skin', 'k0', .008)
    b.path([(0, .030, 0, .012), (0, .062, 0, .007), (0, .085, 0, .0045)], 'skin', 'k1', .010, 3, flat=(X, .7))
    b.add(egg((0, -.060, -.002), (.0085, .016, .012)), 'skin', 'k0', .008)
    for s in (-1, 1):
        b.add(egg((s * .0085, -.052, .0045), (.0048, .0052, .0052)), 'eye', 'k0', .0006)
        b.add(egg((s * .0075, -.0635, .0030), (.0026, .0028, .0028)), 'eye', 'k0', .0005)
        b.add(egg((s * .024, -.010, -.010), (.0016, .010, .020), turn(Y, s * 1.0) @ turn(X, .7)), 'flosse', 'fl' if s < 0 else 'fr', .002)
    for a in (-1, 1):
        b.add(egg((0, .112, a * .020), (.0016, .028, .0095), turn(X, a * .62)), 'flosse', 'k2', .003)
    b.add(egg((0, .006, .036), (.0016, .032, .016), turn(X, -.35)), 'flosse', 'k0', .003)
    b.add(egg((0, .030, -.026), (.0016, .018, .010), turn(X, .45)), 'flosse', 'k1', .003)
    b.warp(lambda p, n: .0016 * (cells(p, 70)[0] - .5) * (np.abs(p[:, 0]) > .003))
    b.solve()

    def paint(P, N, i):
        w = i['tags']
        f1, f2, who = cells(P, 88)
        m = dict(color=np.zeros((len(P), 3), F), rough=np.full(len(P), .16, F), metal=np.full(len(P), .55, F), height=np.zeros(len(P), F), glow=np.zeros((len(P), 3), F))
        c = mix(hexrgb('#2a6f9a'), hexrgb('#e8f4f0'), ramp(-N[:, 2] + .3 * (who - .5), -.2, .7))
        c = mix(c, hexrgb('#ff8a3a'), .85 * ramp(np.abs(P[:, 2] - .004), .0065, .004) * ramp(P[:, 1], -.055, -.040))
        put(m, w['skin'], color=c * (.75 + .5 * who)[:, None], height=.0009 * ramp(f2 - f1, 0, .25))
        put(m, w['flosse'], color=mix(hexrgb('#ffb05a'), hexrgb('#3a8ab0'), .5 + .5 * np.sin(np.arctan2(P[:, 2], P[:, 1] - .05) * 26)), rough=.3, metal=0)
        eyes(m, w['eye'])
        g = ramp(np.abs(P[:, 2] - .004), .0030, .0012) * ramp(np.sin(P[:, 1] * 700), .2, .7) * w['skin'] * ramp(P[:, 1], -.04, -.03)
        m['glow'] = vec(.2, .85, 1) * (.7 * g)[:, None]
        return m
    o = b.light('Splitterfisch', 1900)
    bake(o, paint, 512, b, project=False)
    rig = Rig('Splitterfisch_Rig', {'k0': ((0, .02, 0), (0, -.06, 0), None), 'k1': ((0, .02, 0), (0, .085, 0), 'k0'), 'k2': ((0, .085, 0), (0, .13, 0), 'k1'),
                                    'fl': ((-.010, -.012, -.006), (-.035, -.005, -.016), 'k0'), 'fr': ((.010, -.012, -.006), (.035, -.005, -.016), 'k0')})
    rig.bind(o, b, .004)

    def swim(t):
        a = tau * t
        return {'k0': ('turn', rot(Z, -.10 * sin(a + .8))), 'k1': ('turn', rot(Z, .30 * sin(a))), 'k2': ('turn', rot(Z, .45 * sin(a - .9))), 'fl': ('turn', rot(Y, .35 * sin(a + 1))), 'fr': ('turn', rot(Y, -.35 * sin(a + 1)))}
    rig.action('Schwimmen', .42, swim, step=1)
    return 'splitterfisch', rig, [o], dict(speed=1.2, height=.08)


# ---------------------------------------------------------------- Tiefensaenger: the giant of the open sea, fourteen metres
def tiefensaenger():
    b = Body(.052)
    line = [(0, -5.6, -.10, .50), (0, -4.6, .0, 1.05), (0, -3.0, .10, 1.42), (0, -1.0, .10, 1.50), (0, 1.2, .05, 1.22), (0, 3.4, .0, .78), (0, 5.4, .0, .40), (0, 6.6, .0, .22)]
    c = curve(line, 4)
    for q0, q1 in zip(c, c[1:]):
        y = (q0[1] + q1[1]) / 2
        b.add(cone(q0[:3], q1[:3], q0[3], q1[3], ((0, 0, 1), .80)), 'skin', 'kopf' if y < -3.2 else 'brust' if y < -.4 else 'mitte' if y < 2.2 else 'heck1' if y < 4.5 else 'heck2', .35)
    b.add(egg((0, -4.9, -.42), (.95, 1.25, .42)), 'skin', 'kopf', .35)                     # wide lower jaw
    for s in (-1, 1):
        b.path([(s * .55, -5.2, .42, .22), (s * .85, -4.4, .85, .20), (s * 1.0, -3.4, 1.25, .13), (s * 1.05, -2.3, 1.42, .04)], 'horn', 'kopf', .14, 5)   # swept crests
        for x, y, z, r in ((1.02, -4.25, .22, .135), (.93, -4.72, .15, .095)):
            b.add(egg((s * x, y, z), (r * 1.6, r * 1.9, r * 1.5)), 'lid', 'kopf', .10)
            b.add(egg((s * (x + r * .85), y - r * .2, z + r * .1), (r,) * 3), 'eye', 'kopf', .01)
        q = 'l' if s < 0 else 'r'
        b.path([(s * 1.05, -2.2, -.25, .42), (s * 2.1, -1.75, -.38, .34), (s * 3.2, -.95, -.42, .22), (s * 4.1, .25, -.30, .19)], 'flosse', f'v{q}', .22, 5, flat=(Z, .30))   # long front wings
        b.path([(s * 3.2, -.95, -.42, .20), (s * 4.1, .25, -.30, .19)], 'flosse', f'v{q}2', .10, 4, flat=(Z, .30))
        b.path([(s * .80, 1.9, -.20, .28), (s * 1.6, 2.5, -.30, .22), (s * 2.3, 3.4, -.28, .15)], 'flosse', f'h{q}', .16, 4, flat=(Z, .30))
        b.path([(s * .15, 6.4, .0, .26), (s * 1.0, 6.9, .02, .26), (s * 1.9, 7.7, .05, .18), (s * 2.3, 8.3, .08, .13)], 'flosse', 'fluke', .15, 5, flat=(Z, .26))
    for j in range(13):                                         # low sail along the back
        y = -2.4 + j * .52
        h = .55 * sin(pi * (j + .8) / 14) + .10
        z0 = float(np.interp(y, [q[1] for q in line], [q[2] + q[3] * .80 for q in line]))
        b.path([(0, y, z0 - .15, .14), (0, y + .16, z0 + h * .55, .11), (0, y + .42, z0 + h, .03)], 'horn', 'brust' if y < -.4 else 'mitte' if y < 2.2 else 'heck1', .10, 3, flat=(X, .40))
    b.add(egg((0, -5.25, -.36), (1.10, .75, .035)), 'skin', 'kopf', .05, cut=True)           # mouth
    b.warp(lambda p, n: .035 * noise(p, .9, 3) + .012 * noise(p, 3.2, 3)
           - .030 * ramp(-n[:, 2], .25, .7) * ramp(p[:, 1], .4, -.6) * ramp(p[:, 1], -5.2, -4.6) * (np.abs(np.sin(p[:, 0] * 13)) < .30))       # throat pleats
    b.solve()
    row = onto(b, [(s * 2.0, y, .12 + .22 * sin(y * .9)) for s in (-1, 1) for y in np.linspace(-3.7, 5.2, 26)] + [(s * 2.0, y, -.28) for s in (-1, 1) for y in np.linspace(-3.0, 3.2, 15)])

    def paint(P, N, i):
        w = i['tags']
        n = noise(P, .7, 4)
        m = skin(P, N, i, hexrgb('#1f3242'), hexrgb('#b7b9ae'), hexrgb('#101a26'), 6.5, .010, mottle=.5)
        narben = adern(P * vec(1, .35, 1), 1.6, .035) * ramp(noise(P, .5, 2), .0, .3)
        m['color'] = mix(m['color'], hexrgb('#8fa3a8'), .55 * narben)
        ringe = np.exp(-((cells(P, .75)[0] - .22) / .018) ** 2) * ramp(N[:, 2], -.2, .3)
        m['color'] = mix(m['color'], hexrgb('#5f8a94'), .5 * ringe)
        put(m, w['flosse'], color=mix(hexrgb('#22394a'), hexrgb('#0d1722'), ramp(n, -.3, .4)) * (.6 + .4 * i['ao'])[:, None], rough=.5, height=.010 * np.sin(np.abs(P[:, 0]) * 14 + 2 * n) + .008 * adern(P, 2.2))
        put(m, w['horn'], **horn(P, i, hexrgb('#9aa79c'), hexrgb('#2c3a3e'), rings=5, bump=.012))
        k1, k2, wer = cells(P, 5.2, seed=2)                    # barnacles in patches
        pock = ramp(k1, .30, .22) * ramp(noise(P, .75, 2) + .25 * (wer - .5), .22, .34) * (1 - w['eye'])
        put(m, pock, color=mix(hexrgb('#4a5450'), hexrgb('#a9ab9c'), ramp(k1, .06, .16)) * (.5 + .5 * i['ao'])[:, None], rough=.85, height=.030 * ramp(k1, .30, .14) - .022 * ramp(k1, .10, .04))
        put(m, w['lid'], color=hexrgb('#0c1319'), rough=.4)
        eyes(m, w['eye'])
        g = spots(P, row, .085)
        ton = vec(.12, .80, .95)
        put(m, g, color=ton * .35, rough=.4)
        m['glow'] = ton * np.clip(g + .22 * w['flosse'] * adern(P, 1.5, .05), 0, 1)[:, None]
        return m
    o = b.light('Tiefensaenger', 26000)
    bake(o, paint, 3072, b)
    bones = {'mitte': ((0, 1.0, 0), (0, -.6, 0), None), 'brust': ((0, -.4, 0), (0, -3.2, 0), 'mitte'), 'kopf': ((0, -3.2, 0), (0, -5.8, 0), 'brust'), 'kiefer': ((0, -4.0, -.5), (0, -5.6, -.7), 'kopf'),
             'heck1': ((0, 2.0, 0), (0, 4.4, 0), 'mitte'), 'heck2': ((0, 4.4, 0), (0, 6.5, 0), 'heck1'), 'fluke': ((0, 6.5, 0), (0, 8.2, 0), 'heck2')}
    for s, q in ((-1, 'l'), (1, 'r')):
        bones |= {f'v{q}': ((s * 1.05, -2.2, -.25), (s * 3.1, -1.0, -.42), 'brust'), f'v{q}2': ((s * 3.1, -1.0, -.42), (s * 4.1, .25, -.3), f'v{q}'), f'h{q}': ((s * .8, 1.9, -.2), (s * 2.3, 3.4, -.28), 'mitte')}
    rig = Rig('Tiefensaenger_Rig', bones)
    rig.bind(o, b, .16)
    P, N = streu(b, 30, lambda p, n: ramp(-n[:, 2], .3, .7) * ramp(p[:, 1], -4.3, -4.8), .20, 84)
    haare('Tiefensaenger_Barteln', b, rig, .16, P, N, N * .5 + vec(0, .35, -1), zufall(len(P), 1.6, 3.6), zufall(len(P), .07, .12), [('#1c3a48', '#7fe6f0'), ('#24323f', '#5fd0e0')], .1, 18, .05, rough=.35, glow=.5)

    def swim(t):
        a = tau * t
        p = {'mitte': ('turn', rot(X, .035 * sin(a)), V((0, 0, .14 * sin(a + 1)))), 'brust': ('turn', rot(X, -.05 * sin(a + .5))), 'kopf': ('turn', rot(X, -.05 * sin(a + 1.0))), 'kiefer': ('turn', rot(X, .03 + .03 * sin(a))),
             'heck1': ('turn', rot(X, .13 * sin(a - .5))), 'heck2': ('turn', rot(X, .20 * sin(a - 1.2))), 'fluke': ('turn', rot(X, .34 * sin(a - 1.9)))}
        for s, q in ((-1, 'l'), (1, 'r')):
            p |= {f'v{q}': ('turn', rot(Y, s * (.10 + .22 * sin(a + .3))) @ rot(X, .12 * cos(a + .3))), f'v{q}2': ('turn', rot(Y, s * .26 * sin(a - .7))), f'h{q}': ('turn', rot(Y, s * .16 * sin(a - .8)))}
        return p
    rig.action('Schwimmen', 6.4, swim, step=4)
    return 'tiefensaenger', rig, [o], dict(speed=2.6, height=3.2)


KINDS = dict(firnruecken=firnruecken, schlackenkrebs=schlackenkrebs, moorspringer=moorspringer, wolkenqualle=lambda: qualle('wolkenqualle'), leuchtqualle=lambda: qualle('leuchtqualle'),
             riffwanderer=riffwanderer, splitterfisch=splitterfisch, tiefensaenger=tiefensaenger)
LOOK = dict(
    firnruecken=[((-3.0, -3.4, 1.7), (0, -.15, .85), 'Gehen', .2), ((1.9, -3.4, 1.3), (0, -.7, .8), 'Scharren', .3)],
    schlackenkrebs=[((-1.2, -1.7, 1.1), (0, -.08, .28), 'Gehen', .2), ((.9, -1.6, .55), (0, -.2, .32), 'Kosten', .25)],
    moorspringer=[((-1.4, -1.5, .8), (0, .08, .35), 'Lauern', .16), ((1.5, -1.0, .6), (0, .05, .55), 'Springen', .42)],
    wolkenqualle=[((-4.6, -6.6, .2), (0, 0, -1.2), 'Pulsen', .1), ((2.4, -4.2, 1.9), (0, 0, -.2), 'Pulsen', .5)],
    leuchtqualle=[((-.9, -1.3, .0), (0, 0, -.22), 'Pulsen', .1), ((.6, -.8, .5), (0, 0, 0), 'Pulsen', .5)],
    riffwanderer=[((-2.2, -2.7, 1.5), (0, -.12, .45), 'Gehen', .2), ((1.5, -2.6, .9), (0, -.5, .5), 'Kosten', .4)],
    splitterfisch=[((-.22, -.20, .06), (0, .02, 0), 'Schwimmen', .2), ((.2, -.28, .1), (0, .02, 0), 'Schwimmen', .6)],
    tiefensaenger=[((-11, -13, 4.5), (0, .6, 0), 'Schwimmen', .2), ((6, -13, -4), (0, -1, 0), 'Schwimmen', .6)])

if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:]
    kind = args[0]
    clean()
    name, rig, objects, facts = KINDS[kind]()
    facts['tris'] = export(name, [rig.o])
    facts['clips'] = {a.name: round(a.frame_range[1] / 30, 3) for a in bpy.data.actions}
    (HERE / 'modelle' / (name + '.json')).write_text(json.dumps(facts))
    if 'look' in args:
        air = kind in ('wolkenqualle', 'leuchtqualle', 'splitterfisch', 'tiefensaenger')
        for q, (eye, at, act, t) in zip('ab', LOOK[kind]):
            look(f'{name}-{q}', eye, at, (640, 480), clip=(rig, act), t=t, samples=16, threads=int(os.environ.get('T', 6)), ground=not air)
