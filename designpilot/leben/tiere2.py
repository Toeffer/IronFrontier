"""Animals of the second planet.  Front is -Y, metres.  Like all that lives here each has two faces: a dark one for the sun and a pale one that it shows to its own kind.
tiere2.py -- <kind> [look]   -> modelle/<kind>.glb with clips, modelle/<kind>.json"""
import os
import sys
from math import cos, pi, sin, tau
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from tierbau import *

T_ = np.array
B_ = sys.argv[-1].endswith('_b') or any(a.endswith('_b') for a in sys.argv)          # the second coat of the same animal: no herd wears one pattern


def augen(b, bone, places, k=.02):
    for x, y, z, r in places:
        for s, _ in SEIT:
            b.add(egg((s * x, y, z), (r * 1.4, r * 1.6, r * 1.35)), 'lid', bone, k)
            b.add(egg((s * (x + r * .75), y - r * .2, z + r * .1), (r, r, r)), 'eye', bone, r * .1)


def fell(P, N, i, oben, unten, dunkel, laenge=26, hoch=1):
    """Short coat: hairs lie from front to back, the belly is pale.  hoch = how deep the coat is, a small animal has a fine one."""
    h = noise(P * vec(3.2, .7, 1.6), laenge, 3)
    g = noise(P, 2.6, 3)
    up = ramp(N[:, 2] + .30 * g, -.55, .25)
    c = mix(unten, oben, up)
    c = mix(c, dunkel, .55 * ramp(g + .2 * h, .15, .5) * up)
    c = c * (1 + .30 * h)[:, None] * (.42 + .58 * i['ao'])[:, None]
    return dict(color=c, rough=.82 + .1 * h, height=.0026 * hoch * h, glow=np.zeros((len(P), 3), F))


def beine(b, plan, dick, huf, tag='skin', knie=1):
    """plan: name -> (parent, x, y, height of the hip, knee (y, z), ankle (y, z), phase).  Returns the legs for legs_pose"""
    legs = {}
    for m, (par, x, y, h, kn, an, ph, breit) in plan.items():
        for s, q in SEIT:
            hip, k, a = (s * x, y, h), (s * (x + breit * .4), y + kn[0], kn[1]), (s * (x + breit * .5), y + an[0], an[1])
            toe = (a[0], a[1] - huf * 1.2, .02)
            legs[m + q] = (par, hip, k, a, toe, ph + (.5 if s > 0 else 0), (0, 1 if kn[0] > 0 else -1, 0))
            r = dick
            b.path([(*hip, r * 1.75), (*(T_(hip) * .5 + T_(k) * .5), r * 1.25 / knie ** .5), (*k, r * .92 / knie ** .5)], tag, m + q + '_1', r * .8)
            b.path([(*k, r * .90 / knie ** .5), (*(T_(k) * .55 + T_(a) * .45), r * .62 / knie), (*a, r * .66 / knie ** .5)], tag, m + q + '_2', r * .35)
            b.path([(*a, r * .66), (a[0], a[1] - huf * .3, max(huf * .55, r * .80 + .05 * huf), r * .80)], tag, m + q + '_3', r * .3)
            if knie > 1:                                       # heavy legs: knobs of bone at knee and ankle, slim between them
                w = 1 if kn[0] > 0 else -1
                b.add(egg((k[0], k[1] + w * r * .22, k[2]), (r * .98, r * 1.05, r * 1.35)), tag, m + q + '_1', r * .22)
                b.add(egg((a[0], a[1] - w * r * .10, a[2] + r * .1), (r * .86, r * .98, r * .95)), tag, m + q + '_2', r * .18)
            for e in (-1, 1):
                b.add(egg((a[0] + e * huf * .32, a[1] - huf * .55, huf * .42), (huf * .32, huf * .62, huf * .38)), 'horn', m + q + '_3', .01)
    return legs


def gang(rig, legs, stride, duty, lift, schwung, hals, kopfgegen=.6):
    def walk(t):
        a = tau * t
        p = {'becken': ('turn', rot(Y, .030 * sin(a)), V((0, 0, schwung * sin(2 * a)))), 'brust': ('turn', rot(Z, -.035 * sin(a)) @ rot(Y, -.03 * sin(a))), 'schwanz': ('turn', rot(Z, .28 * sin(a + .6)))}
        for j, k in enumerate(hals):
            p[k] = ('turn', rot(X, .045 * sin(2 * a + .5 - .4 * j) * (-kopfgegen if j == len(hals) - 1 else 1)) @ rot(Z, .02 * sin(a - .5 * j)))
        return legs_pose(rig, p, legs, t, stride, duty, lift, .6)
    return walk


# ---------------------------------------------------------------- Sanftling: carries a ring of horn on its head, open at the top, like the sister in the hour of the shadow
def sanftling():
    """A gentle antelope: deep chest, slim legs, large dark eyes with lashes, a soft nose that hangs over the mouth like that of the saiga."""
    b = Body(.0072)
    b.add(egg((0, -.40, 1.08), (.22, .37, .33)), 'skin', 'brust', .14)
    b.add(egg((0, -.32, 1.30), (.095, .32, .17)), 'skin', 'brust', .14)
    b.add(egg((0, .10, 1.07), (.235, .47, .29)), 'skin', 'mitte', .14)
    b.add(egg((0, .56, 1.12), (.205, .32, .28)), 'skin', 'becken', .14)
    b.path([(0, -.62, 1.22, .165), (0, -.84, 1.42, .112), (0, -1.00, 1.60, .088)], 'skin', 'hals', .09, flat=((1, 0, 0), .82))
    b.path([(0, -.98, 1.645, .092), (0, -1.10, 1.650, .092), (0, -1.24, 1.590, .070), (0, -1.36, 1.530, .058), (0, -1.43, 1.497, .050)], 'skin', 'kopf', .04, flat=((1, 0, 0), .84))
    b.path([(0, -1.42, 1.505, .050), (0, -1.485, 1.462, .044), (0, -1.510, 1.405, .034)], 'skin', 'nase', .025)       # a soft short trunk
    b.path([(0, -1.06, 1.565, .058), (0, -1.19, 1.510, .042), (0, -1.33, 1.448, .029), (0, -1.395, 1.422, .023)], 'skin', 'kiefer', .025, flat=((1, 0, 0), .9))
    for s, q in SEIT:
        b.add(egg((s * .042, -1.10, 1.585), (.034, .075, .062)), 'skin', 'kopf', .03)
        b.path([(s * .27 * sin(a), -1.02 + .10 * (1 - cos(a)), 2.00 - .27 * cos(a), .026 * (1 - .55 * a / 2.95) + .004) for a in np.linspace(.18, 2.95, 12)], 'horn', 'kopf', .006, n=3)
        n = len(b.parts)
        b.path([(s * .068, -.99, 1.695, .026), (s * .17, -.955, 1.725, .046), (s * .29, -.915, 1.690, .040), (s * .39, -.890, 1.615, .010)], 'ohr', 'ohr' + q, .02, flat=((0, -1, .25), .42))
        m0 = len(b.parts)
        b.path([(s * .13, -.985, 1.715, .020), (s * .22, -.955, 1.705, .026), (s * .33, -.920, 1.655, .012)], 'ohr', None, .012)
        b.parts[m0:] = [(*t[:3], t[3], None, .012, True) for t in b.parts[m0:]]
        b.add(egg((s * .130, -.44, 1.04), (.075, .150, .230), turn(X, .35)), 'skin', 'brust', .05)      # shoulder blade
        b.add(egg((s * .115, -.36, .80), (.062, .100, .130)), 'skin', 'v' + q + '_1', .05)
        b.add(egg((s * .125, .60, 1.00), (.090, .190, .250), turn(X, -.35)), 'skin', 'becken', .06)      # haunch
        b.add(egg((s * .135, .50, .84), (.062, .120, .150), turn(X, -.5)), 'skin', 'h' + q + '_1', .05)
        b.add(egg((s * .085, .74, 1.27), (.040, .070, .045)), 'skin', 'becken', .06)                     # the bone of the hip shows
    b.path([(0, .84, 1.20, .045), (0, 1.00, 1.08, .030), (0, 1.08, .88, .022), (0, 1.10, .66, .034), (0, 1.11, .54, .010)], 'schweif', 'schwanz', .04)
    nu = nuestern(b, .021, 1.418, -1.75, .0105, 1.4, .3)
    m = Maul(b, (-1.262, 1.512), (-1.435, 1.447), .10, .0135, (0, -1.08, 1.575), 1.08)
    au = Augen(b, -1.145, 1.662, .0285, vor=.34, blick=(.35, .02), iris='#4e2f17', pupille=(.74, .34), weit=1.0, hoch=.70, tief=.52, neig=.30, lid='#1a110c', x1=.22, wimper=.75)
    legs = beine(b, dict(v=('brust', .125, -.42, .98, (.03, .56), (-.01, .12), 0, .02), h=('becken', .130, .62, 1.00, (-.10, .62), (.08, .15), .55, .02)), .054, .070, knie=1.12)
    b.warp(lambda p, n: .004 * noise(p, 9, 3))
    b.solve()
    glied = lambda P: ramp(P[:, 2], .85, .70)

    def paint(P, N, i):
        w = i['tags']
        c = pelz(P, N, i, *((hexrgb('#825b43'), hexrgb('#ecdfc8'), hexrgb('#4c3224')) if B_ else (hexrgb('#a37348'), hexrgb('#f5e9d2'), hexrgb('#68452d'))), 75, np.maximum(glied(P), ramp(P[:, 1], -.70, -.85) * ramp(P[:, 1], -1.05, -.98)), 1.2)
        flanke = ramp(np.abs(N[:, 0]), .3, .8) * ramp(P[:, 2], .72, .95) * ramp(P[:, 1], -.75, -.45)
        r = np.linalg.norm((P[:, 1:] - (vec(-.12, 1.16) if B_ else vec(.10, 1.08))) * (vec(.8, 1.3) if B_ else vec(1, 1.15)), axis=1) + (.10 if B_ else .06) * noise(P + 7 * B_, 4, 2) * (1 + .5 * np.sign(P[:, 0])) + .02 * noise(P * vec(1, .2, 1), 40, 2)
        put(c, flanke * ramp(np.sin(r * (27 if B_ else 34) + 1.5 * B_), .15, .75) * ramp(r, .80, .45) * .85, color=hexrgb('#f3e6cb') * (.5 + .5 * i['ao'])[:, None])   # pale rings on the flanks, wide apart like rings on water
        put(c, ramp(P[:, 2], .60, .30) * .75, color=hexrgb('#4a3526') * (.5 + .5 * i['ao'])[:, None])
        put(c, ramp(N[:, 2], .5, .9) * ramp(np.abs(P[:, 0]), .06, .02) * ramp(P[:, 1], -1.0, -.8) * .8, color=hexrgb('#3f2b1d'))
        put(c, w['schweif'] * ramp(P[:, 2], .84, .72), color=hexrgb('#f5ead6'))
        put(c, w['ohr'] * ramp(-N[:, 1], .1, .6) * ramp(i['edge'], .10, -.05), color=hexrgb('#d9a690') * (.4 + .6 * i['ao'])[:, None])
        put(c, w['horn'], **horn(P, i, hexrgb('#e9dcc0'), hexrgb('#6a5442'), (0, .2, 1), 24, .0016))
        wange = ramp(np.abs(P[:, 2] - (1.60 + .42 * (P[:, 1] + 1.145))), .030, .008) * ramp(P[:, 1], -1.34, -1.28) * ramp(P[:, 1], -1.10, -1.16)      # a dark tear line
        put(c, wange * .65, color=hexrgb('#4b3222'))
        put(c, ramp(P[:, 1], -1.36, -1.47) * .75, color=hexrgb('#5c4740') * (.6 + .4 * i['ao'])[:, None], rough=.6)
        put(c, w['nase'] * ramp(P[:, 2], 1.43, 1.39) if 'nase' in w else 0 * P[:, 0], color=hexrgb('#2f2220'), rough=.4)
        put(c, ramp(nu(P), .004, .0), color=hexrgb('#0d0807'), rough=.4)
        put(c, ramp(au.fern(P), 2.0, 1.25) * .55, color=hexrgb('#f0dfc2') * (.5 + .5 * i['ao'])[:, None])
        m.malen(c, P, '#4a3530', breit=.004)
        return c
    kopf = lambda P: ramp(P[:, 1], -1.02, -1.08)
    o = haut(b, 'Sanftling', 8200, kopf, m)
    bake(o, paint, 2048, b, ecke=.034, ao=.85)
    bones = {'becken': ((0, .62, 1.08), (0, .90, 1.10), None), 'mitte': ((0, .50, 1.08), (0, -.02, 1.10), 'becken'), 'brust': ((0, -.02, 1.10), (0, -.60, 1.20), 'mitte'), 'hals': ((0, -.60, 1.22), (0, -.98, 1.60), 'brust'),
             'kopf': ((0, -.98, 1.62), (0, -1.40, 1.52), 'hals'), 'nase': ((0, -1.42, 1.50), (0, -1.51, 1.38), 'kopf'), 'kiefer': ((0, -1.08, 1.575), (0, -1.39, 1.42), 'kopf'), 'ohrl': ((-.068, -.99, 1.695), (-.39, -.89, 1.615), 'kopf'), 'ohrr': ((.068, -.99, 1.695), (.39, -.89, 1.615), 'kopf'), 'schwanz': ((0, .84, 1.20), (0, 1.11, .54), 'becken'), **au.bones()}
    leg_bones(bones, legs)
    rig = Rig('Sanftling_Rig', bones)

    def strich(P, N):
        g = np.maximum(glied(P), ramp(P[:, 1], -.62, -.80))[:, None]
        return T((0., 1., -.35)) * (1 - g) + T((0, .45, -1.)) * g
    maehne = lambda P: ramp(np.abs(P[:, 0]), .045, .02) * ramp(P[:, 1], -.12, -.30) * ramp(P[:, 2] - 1.42 + .75 * (P[:, 1] + .45), -.12, .02)
    dicht = lambda P, N, w: (1 - w['horn']) * (1 - w['ohr']) * ramp(P[:, 2], .50, .75) * ramp(P[:, 1], -1.10, -1.00) * (1 + 5 * maehne(P) + 4 * w['schweif'] * ramp(P[:, 2], .84, .74))
    lang = lambda P, r: (.050 + .050 * maehne(P) + .035 * ramp(P[:, 2], 1.0, .80) * (P[:, 1] < -.2) + .09 * ramp(P[:, 1], .95, 1.03) * ramp(P[:, 2], .9, .8)) * (.7 + .6 * r.random(len(P)))
    fell_ = haarbuesche(o, b, 2000, 5, dicht, lang, lambda P, r: .013 + .009 * r.random(len(P)), strich, heben=.17, hang=.10, luft=.003, wurzel=.72)
    fertig(o, b, rig, .028, au, [fell_], m.fix)

    def fressen(t):
        """The neck goes down in one long bow, the nose picks here and there, then a look around."""
        a = tau * t
        low = ramp(t, .03, .16) * (1 - ramp(t, .74, .88))
        p = {'brust': ('turn', rot(X, .16 * low)), 'hals': ('turn', rot(X, 1.42 * low) @ rot(Z, .22 * sin(2 * a) * low + .35 * sin(3 * a) * (1 - low) * .5)), 'kopf': ('turn', rot(X, -.42 * low + .05 * sin(14 * a)) @ rot(Z, .25 * sin(3 * a) * (1 - low))),
             'nase': ('turn', rot(X, .5 * sin(16 * a) * low - .2)), 'schwanz': ('turn', rot(Z, .5 * sin(7 * a) * ramp(np.sin(2 * a), 0, .6))),
             'ohrl': ('turn', rot(Z, .4 * max(0, sin(9 * a)) ** 6)), 'ohrr': ('turn', rot(Z, -.4 * max(0, sin(11 * a + 1)) ** 6))}
        return legs_pose(rig, p, legs, t, 0, .66, 0, still=True)

    def wachen(t):
        """In the shadow: head high, ears out, a slow breath."""
        a = tau * t
        p = {'mitte': ('turn', rot(X, .012 * sin(2 * a))), 'hals': ('turn', rot(X, -.22 + .03 * sin(2 * a)) @ rot(Z, .15 * sin(a))), 'kopf': ('turn', rot(X, .12) @ rot(Z, .2 * sin(a - .5))), 'ohrl': ('turn', rot(Z, .35)), 'ohrr': ('turn', rot(Z, -.35)), 'schwanz': ('turn', rot(Z, .06 * sin(a)))}
        return legs_pose(rig, p, legs, t, 0, .66, 0, still=True)
    tu = taten(rig, au, m)
    tu('Gehen', 1.24, gang(rig, legs, .74, .62, .14, .014, ('hals', 'kopf')), 2)
    tu('Fressen', 9, fressen, 3, lambda t: kauen(t, 14))
    tu('Wachen', 6, wachen, 3, lambda t: kauen(t, 7, float(ramp(t, .4, .5) * (1 - ramp(t, .8, .9)))))
    return rig, [o], dict(speed=.74 / (.62 * 1.24), schritt=.74 / .62, height=2.25), ((0, -1.24, 1.56), .20)


# ---------------------------------------------------------------- Wolkenhals: as high as the trees, with a garden on its back
def wolkenhals():
    """As high as the trees: heavy legs like pillars, a neck of muscle and tendon, the head of an elk with an overhanging soft lip, long hair on the flanks and lichens at the throat."""
    b = Body(.030)
    b.add(egg((0, -.95, 5.02), (.74, 1.02, .98)), 'skin', 'brust', .5)
    b.add(egg((0, .10, 4.92), (.80, 1.32, .94)), 'skin', 'mitte', .5)
    b.add(egg((0, 1.25, 4.68), (.66, .88, .84)), 'skin', 'becken', .5)
    b.path([(0, -1.50, 5.30, .62), (0, -2.30, 5.75, .46), (0, -2.75, 6.55, .36), (0, -2.62, 7.45, .29)], 'skin', 'hals1', .3)          # the neck of a swan, not of a mast
    b.path([(0, -2.62, 7.40, .29), (0, -2.42, 8.25, .25), (0, -2.45, 8.95, .23), (0, -2.66, 9.34, .24)], 'skin', 'hals2', .15)
    b.path([(0, -2.66, 9.42, .26), (0, -2.98, 9.50, .27), (0, -3.32, 9.36, .205), (0, -3.62, 9.17, .170), (0, -3.84, 9.02, .165)], 'skin', 'kopf', .12, flat=((1, 0, 0), .84))
    b.path([(0, -3.82, 9.03, .165), (0, -3.99, 8.90, .140), (0, -4.04, 8.76, .095)], 'skin', 'nase', .08)      # the upper lip hangs over
    b.path([(0, -2.84, 9.20, .19), (0, -3.18, 9.05, .125), (0, -3.54, 8.86, .090), (0, -3.74, 8.77, .080)], 'skin', 'kiefer', .08, flat=((1, 0, 0), .9))
    for s, q in SEIT:
        b.add(egg((s * .125, -2.96, 9.30), (.10, .22, .19)), 'skin', 'kopf', .09)
        b.path([(s * .21, -2.72, 9.60, .07), (s * .48, -2.60, 9.70, .14), (s * .78, -2.46, 9.54, .14), (s * 1.02, -2.36, 9.22, .03)], 'ohr', 'ohr' + q, .05, flat=((0, -1, .2), .4))
        m0 = len(b.parts)
        b.path([(s * .36, -2.70, 9.66, .06), (s * .60, -2.60, 9.62, .085), (s * .86, -2.48, 9.40, .05)], 'ohr', None, .04)
        b.parts[m0:] = [(*t[:3], t[3], None, .04, True) for t in b.parts[m0:]]
        b.add(egg((s * .52, -.98, 4.75), (.24, .46, .74), turn(X, .3)), 'skin', 'brust', .16)
        b.add(egg((s * .47, 1.22, 4.45), (.27, .52, .76), turn(X, -.3)), 'skin', 'becken', .18)
        for y in (-.30, .02, .34, .66):                        # ribs under the skin
            b.path([(s * .70, y, 5.25, .05), (s * .80, y + .04, 4.90, .06), (s * .72, y + .10, 4.50, .04)], 'skin', 'mitte', .14)
        b.path([(s * .20, -1.75, 5.85, .08), (s * .24, -2.45, 6.40, .07), (s * .18, -2.48, 7.30, .06)], 'skin', 'hals1', .12)      # tendons
    b.path([(0, 2.02, 4.85, .18), (0, 2.42, 4.20, .10), (0, 2.52, 3.30, .065), (0, 2.55, 2.75, .10), (0, 2.57, 2.45, .03)], 'schweif', 'schwanz', .12)
    nu = nuestern(b, .075, 8.95, -4.6, .036, 1.5, .5)
    m = Maul(b, (-3.36, 9.045), (-3.83, 8.835), .30, .050, (0, -2.88, 9.23), 1.08)
    au = Augen(b, -3.10, 9.535, .082, vor=.34, blick=(.35, .0), iris='#5b3a1c', pupille=(.72, .34), weit=1.0, hoch=.66, tief=.50, neig=.30, lid='#17120f', x1=.7, wimper=.8)
    legs = beine(b, dict(v=('brust', .48, -.95, 4.50, (.10, 2.45), (-.02, .42), 0, .05), h=('becken', .44, 1.25, 4.40, (-.32, 2.60), (.22, .55), .10, .05)), .25, .33, knie=1.35)
    for k, (x, y, r) in enumerate(((.1, -1.15, .5), (-.38, -.35, .55), (.36, .05, .6), (-.1, .55, .62), (.28, 1.05, .5), (-.3, 1.35, .45), (0, -.45, .6))):                     # the garden on its back
        b.add(egg((x, y, 5.82 - .23 * (y - .1) ** 2 - .32 * x * x), (r * .85, r * 1.05, .17)), 'moos', 'mitte' if abs(y) < .7 else 'brust' if y < 0 else 'becken', .2)
    b.warp(lambda p, n: .014 * noise(p, 1.6, 3))
    b.solve()
    kehle = lambda P: ramp(P[:, 1] + .28 * (P[:, 2] - 6.4) ** 2 * (P[:, 2] < 6.4), -2.62, -2.80) * ramp(P[:, 2], 5.35, 5.6) * ramp(P[:, 2], 7.5, 7.0) * ramp(np.abs(P[:, 0]), .34, .24)

    def paint(P, N, i):
        w = i['tags']
        c = pelz(P, N, i, hexrgb('#64727b'), hexrgb('#d9d6c8'), hexrgb('#36434e'), 16, np.maximum(ramp(P[:, 2], 4.2, 3.4), ramp(P[:, 1], -1.6, -2.1) * ramp(P[:, 2], 9.2, 9.0)), 1.0)
        bogen = np.abs(np.sin((4.1 if B_ else 5.2) * np.sqrt((P[:, 1] + .2) ** 2 * .8 + (P[:, 2] - 6.9) ** 2) + .8 * noise(P + 5 * B_, 1.3, 3) + .12 * noise(P * vec(1, 1, .2), 9, 2)))                 # pale arcs as rain draws them on a slope
        put(c, ramp(bogen, .80, .97) * ramp(P[:, 2], 3.2, 4.4) * ramp(P[:, 1], -2.9, -2.7) * .8, color=hexrgb('#e4dfca') * (.45 + .55 * i['ao'])[:, None])
        falten = ramp(1 - np.abs(noise(P * vec(1, 1, 3.2), 1.7, 3)) * 7, .2, .9) * ramp(P[:, 2], 3.6, 2.4)       # the skin of the legs lies in folds
        c['color'] = c['color'] * (1 - .35 * falten)[:, None]
        c['height'] = c['height'] - .016 * falten
        put(c, kehle(P) * .9, color=mix(hexrgb('#7f9a6a'), hexrgb('#c6cfa2'), .5 + noise(P * vec(6, 6, .8), 5, 3)) * (.35 + .65 * i['ao'])[:, None], rough=.95)
        put(c, ramp(P[:, 2], 2.2, .6) * .65, color=hexrgb('#4a4236') * (.5 + .5 * i['ao'])[:, None])
        gr = np.maximum(w['moos'], ramp(N[:, 2] + .5 * noise(P, 2.2, 3), .72, 1.0) * ramp(P[:, 1], -2.4, -1.8) * ramp(P[:, 2], 3.6, 4.4) * .9)
        put(c, gr, color=mix(hexrgb('#5f7a2b'), hexrgb('#a9b84a'), .5 + noise(P, 5, 3)) * (.45 + .55 * i['ao'])[:, None] * (1 + .5 * noise(P, 22, 2))[:, None], rough=.95, height=.014 * noise(P, 16, 3))
        put(c, w['horn'], color=hexrgb('#3b3026'), rough=.7)
        put(c, w['ohr'] * ramp(-N[:, 1], .1, .6) * ramp(i['edge'], .06, -.08) * .8, color=hexrgb('#a77f77') * (.4 + .6 * i['ao'])[:, None])
        put(c, ramp(P[:, 1] + .3 * (P[:, 2] - 8.9), -3.80, -3.98) * .75, color=hexrgb('#6f625c') * ((.5 + .5 * i['ao']) * (1 + .5 * noise(P, 30, 3)))[:, None], rough=.6)
        put(c, ramp(nu(P), .012, .0), color=hexrgb('#0d0a09'), rough=.4)
        put(c, ramp(au.fern(P), 2.1, 1.25) * .6, color=hexrgb('#2b3138'))
        m.malen(c, P, '#4a3f3c', breit=.014)
        return c
    kopf = lambda P: ramp(P[:, 2] - .35 * (P[:, 1] + 2.7), 9.10, 9.30) * (P[:, 1] < -2.6)
    o = haut(b, 'Wolkenhals', 12500, kopf, m)
    bake(o, paint, 2048, b, ecke=.034)
    bones = {'becken': ((0, 1.35, 4.8), (0, 2.0, 4.85), None), 'mitte': ((0, 1.1, 4.95), (0, -.3, 5.1), 'becken'), 'brust': ((0, -.3, 5.1), (0, -1.5, 5.4), 'mitte'), 'hals1': ((0, -1.5, 5.4), (0, -2.45, 7.42), 'brust'), 'hals2': ((0, -2.45, 7.42), (0, -2.66, 9.34), 'hals1'),
             'kopf': ((0, -2.66, 9.38), (0, -3.7, 9.1), 'hals2'), 'nase': ((0, -3.82, 9.03), (0, -4.04, 8.72), 'kopf'), 'kiefer': ((0, -2.88, 9.23), (0, -3.74, 8.77), 'kopf'), 'ohrl': ((-.2, -2.72, 9.60), (-1.0, -2.36, 9.22), 'kopf'), 'ohrr': ((.2, -2.72, 9.60), (1.0, -2.36, 9.22), 'kopf'), 'schwanz': ((0, 2.02, 4.85), (0, 2.57, 2.45), 'becken'), **au.bones()}
    leg_bones(bones, legs)
    rig = Rig('Wolkenhals_Rig', bones)
    fall = lambda P, N: np.stack([0 * P[:, 0], .30 + 0 * P[:, 0], -1. + 0 * P[:, 0]], 1)
    fell_ = haarbuesche(o, b, 1100, 5, lambda P, N, w: (1 - w['horn']) * (1 - w['ohr']) * (1 - w['moos']) * ramp(P[:, 2], 3.5, 4.2) * ramp(N[:, 2], .75, .4) * ramp(P[:, 1], -2.95, -2.75) * (1 - kehle(P)) * np.where(P[:, 2] > 5.9, 1.5, 1) + 2.5 * w['schweif'] * ramp(P[:, 2], 3.0, 2.8),
                        lambda P, r: (.34 + .22 * ramp(P[:, 2], 4.8, 4.2)) * (.7 + .6 * r.random(len(P))), lambda P, r: .060 + .050 * r.random(len(P)), fall, heben=.14, hang=.25, stufen=2, luft=.02, wurzel=.60)
    bart = haarbuesche(o, b, 170, 6, lambda P, N, w: kehle(P), lambda P, r: (.55 + .75 * ramp(P[:, 2], 7.2, 6.2)) * (.6 + .6 * r.random(len(P))), lambda P, r: .06 + .05 * r.random(len(P)), lambda P, N: np.tile(T((0, -.4, -1.)), (len(P), 1)), heben=.5, hang=.9, stufen=4, luft=.02, wurzel=.55, wirr=.2)
    gras = haarbuesche(o, b, 420, 8, lambda P, N, w: w['moos'] * ramp(N[:, 2], .3, .7), lambda P, r: .14 + .26 * r.random(len(P)) ** 2, lambda P, r: .030 + .025 * r.random(len(P)), lambda P, N: np.tile(T((0, .6, .3)), (len(P), 1)), heben=2.6, hang=.35, stufen=2, wurzel=.6, wirr=.8)
    fertig(o, b, rig, .10, au, [fell_, bart, gras], m.fix)
    # Grass and ferns in the moss, small enough to be found only by one who looks up closely: blades with their own bones
    walk0 = gang(rig, legs, 2.35, .67, .42, .05, ('hals1', 'hals2', 'kopf'), .8)

    def aesen(t):
        """Reaches up into a crown, pulls, chews with the head swinging slowly, looks down once."""
        a = tau * t
        hoch = ramp(t, .04, .20) * (1 - ramp(t, .42, .56))
        tief = ramp(t, .60, .72) * (1 - ramp(t, .84, .97))
        p = {'mitte': ('turn', rot(X, .012 * sin(3 * a))), 'hals1': ('turn', rot(X, -.16 * hoch + .42 * tief) @ rot(Z, .16 * sin(a))), 'hals2': ('turn', rot(X, -.10 * hoch + .55 * tief) @ rot(Z, .22 * sin(a - .6))),
             'kopf': ('turn', rot(X, -.35 * hoch + .10 * tief + .06 * sin(18 * a) * (1 - hoch)) @ rot(Z, .30 * sin(2 * a))), 'ohrl': ('turn', rot(Z, .3 * sin(5 * a))), 'ohrr': ('turn', rot(Z, -.3 * sin(5 * a + .7))), 'schwanz': ('turn', rot(Z, .22 * sin(4 * a)))}
        return legs_pose(rig, p, legs, t, 0, .66, 0, still=True)
    tu = taten(rig, au, m)
    tu('Gehen', 3.7, walk0, 3)
    tu('Fressen', 15, aesen, 3, lambda t: kauen(t, 16))
    return rig, [o], dict(speed=2.35 / (.67 * 3.7), schritt=2.35 / .67, height=10.2), ((0, -3.35, 9.18), .62)


# ---------------------------------------------------------------- Huepfer: a jerboa: two long legs, a tail with a tuft for balance, ears like leaves, the large eyes of an animal of the dusk
def huepfer():
    b = Body(.0032)
    b.add(egg((0, .055, .300), (.084, .098, .092), turn(X, -.45)), 'skin', 'rumpf', .05)
    b.add(egg((0, -.045, .365), (.070, .105, .082), turn(X, -.6)), 'skin', 'rumpf', .05)
    b.add(egg((0, -.120, .435), (.056, .066, .066)), 'skin', 'rumpf', .04)
    b.path([(0, -.155, .500, .054), (0, -.205, .532, .055), (0, -.255, .521, .039), (0, -.292, .503, .0235), (0, -.310, .496, .0150)], 'skin', 'kopf', .022, flat=((1, 0, 0), .88))
    b.path([(0, -.195, .492, .032), (0, -.250, .484, .0195), (0, -.287, .4765, .0105), (0, -.302, .4765, .0075)], 'skin', 'kiefer', .012)
    for s, q in SEIT:
        b.add(egg((s * .030, -.222, .505), (.024, .032, .026)), 'skin', 'kopf', .015)
        b.add(egg((s * .0085, -.300, .4945), (.0095, .017, .0110)), 'skin', 'kopf', .006)
        n = len(b.parts)
        b.path([(s * .030, -.180, .566, .014), (s * .050, -.165, .625, .027), (s * .074, -.140, .710, .032), (s * .090, -.115, .775, .018), (s * .096, -.105, .805, .004)], 'ohr', 'ohr' + q, .010, flat=((s * .45, -1, -.15), .32))
        m0 = len(b.parts)
        b.path([(s * .046, -.186, .620, .011), (s * .068, -.166, .700, .020), (s * .088, -.136, .770, .010)], 'ohr', None, .006)
        b.parts[m0:] = [(*t[:3], t[3], None, .006, True) for t in b.parts[m0:]]
        b.path([(s * .044, -.130, .415, .023), (s * .056, -.160, .355, .0125), (s * .044, -.200, .340, .0085)], 'skin', 'rumpf', .010)   # small hands before the chest
        for e2 in (-1, 0, 1):
            b.add(egg((s * .042 + e2 * .0055, -.212, .336), (.0036, .011, .0042)), 'skin', 'rumpf', .003)
        b.add(egg((s * .062, .060, .275), (.040, .080, .072), turn(X, -.6)), 'skin', q + '_1', .028)
    b.path([(0, .130, .255, .030), (0, .220, .215, .0150), (0, .330, .225, .0105), (0, .430, .275, .0095)], 'skin', 'schwanz1', .025)
    b.path([(0, .430, .275, .0100), (0, .530, .350, .0130), (0, .605, .440, .0220), (0, .640, .520, .008)], 'schweif', 'schwanz2', .012)
    yn = vorn_bei(b, 0, .4985, -.42)[1]
    b.add(egg((0, yn + .003, .4985), (.0085, .0062, .0055)), 'nase', 'kopf', .003)
    nu = nuestern(b, .0062, .4980, -.42, .0021)
    m = Maul(b, (-.262, .4870), (-.312, .4825), .032, .0056, (0, -.198, .494))
    au = Augen(b, -.238, .5385, .0205, vor=.36, blick=(.35, .08), iris='#4a2c14', pupille=(.62, .62), weit=.96, hoch=.80, tief=.66, lid='#1d130d', x1=.10)
    bein = {}
    for s, q in SEIT:
        hip, k, a, z = (s * .058, .060, .295), (s * .092, -.050, .195), (s * .086, .105, .082), (s * .084, -.052, .003)
        bein[q] = (hip, k, a, z)
        b.path([(*hip, .050), (s * .080, .000, .238, .042), (*k, .022)], 'skin', q + '_1', .02)
        b.path([(*k, .0215), (s * .092, .035, .130, .0165), (*a, .0105)], 'skin', q + '_2', .010)
        b.path([(*a, .0110), (s * .086, .045, .042, .0095), (s * .084, -.012, .0175, .0115), (s * .084, -.035, .0145, .0100)], 'skin', q + '_3', .007)
        for e2 in (-1, 0, 1):
            b.path([(s * .084 + e2 * .006, -.030, .0130, .0070), (s * .084 + e2 * .013, -.052, .0085, .0050)], 'skin', q + '_3', .003)
    b.warp(lambda p, n: .0020 * noise(p, 26, 3) * ramp(p[:, 1], -.24, -.18) * ramp(p[:, 2], .06, .12))
    b.solve()
    glied = lambda P: ramp(P[:, 2], .23, .16) * ramp(P[:, 1], .20, .15)

    def paint(P, N, i):
        w = i['tags']
        c = pelz(P, N, i, hexrgb('#a9834c'), hexrgb('#f6ecd6'), hexrgb('#6d5230'), 170, glied(P), .8, (-.35, .30))
        put(c, ramp(np.sin(P[:, 1] * 62 + 2.5 * noise(P, 9, 2)), .25, .85) * ramp(N[:, 2], .0, .5) * ramp(P[:, 1], -.14, -.04) * ramp(P[:, 1], .16, .10) * .75, color=hexrgb('#54391f') * (.5 + .5 * i['ao'])[:, None])
        put(c, w['ohr'] * ramp(-N[:, 1], .15, .6) * ramp(i['edge'], .08, -.05), color=hexrgb('#d99d84') * (.45 + .55 * i['ao'])[:, None])
        put(c, w['ohr'] * ramp(P[:, 2], .745, .785), color=hexrgb('#3a2a1c'))
        put(c, w['schweif'] * ramp(P[:, 2], .40, .36) * ramp(P[:, 1], .47, .52), color=hexrgb('#2e2118'))
        put(c, w['schweif'] * ramp(P[:, 2], .40, .44), color=hexrgb('#fbf5e6'))
        put(c, ramp(au.fern(P), 2.15, 1.5) * .65, color=hexrgb('#f3e6cb') * (.5 + .5 * i['ao'])[:, None])
        strich_ = ramp(np.abs(P[:, 2] - (.5385 + .55 * (P[:, 1] + .238))), .009, .004) * ramp(P[:, 1], -.300, -.285) * ramp(P[:, 1], -.250, -.258)      # a dark line from the eye to the whiskers
        put(c, strich_ * .6, color=hexrgb('#4a3421'))
        put(c, w['nase'], color=hexrgb('#5a3a33'), rough=.45)
        put(c, ramp(nu(P), .0009, .0), color=hexrgb('#1c0f0e'), rough=.4)
        put(c, glied(P) * ramp(P[:, 2], .09, .05) * .55, color=hexrgb('#d8b48c'))
        m.malen(c, P, '#8a6250', breit=.0016)
        return c
    kopf = lambda P: np.maximum(ramp(P[:, 1], -.19, -.23), .6 * ramp(P[:, 2], .05, .03))
    o = haut(b, 'Huepfer', 5600, kopf, m)
    bake(o, paint, 1024, b, ecke=.034, ao=.7)
    bones = {'rumpf': ((0, .080, .30), (0, -.12, .43), None), 'kopf': ((0, -.150, .485), (0, -.31, .50), 'rumpf'), 'kiefer': ((0, -.198, .494), (0, -.30, .476), 'kopf'), 'ohrl': ((-.030, -.180, .566), (-.096, -.105, .805), 'kopf'), 'ohrr': ((.030, -.180, .566), (.096, -.105, .805), 'kopf'),
             'schwanz1': ((0, .130, .255), (0, .43, .275), 'rumpf'), 'schwanz2': ((0, .43, .275), (0, .64, .52), 'schwanz1'), **au.bones()}
    for q in ('l', 'r'):
        h, k, a, z = bein[q]
        bones.update({q + '_1': (h, k, 'rumpf'), q + '_2': (k, a, q + '_1'), q + '_3': (a, z, q + '_2')})
    rig = Rig('Huepfer_Rig', bones)

    def strich(P, N):
        g = np.maximum(glied(P), ramp(N[:, 1], -.2, -.7) * ramp(P[:, 1], -.02, -.08))[:, None]
        hinten = (P[:, 1] > .40)[:, None]
        return np.where(hinten, T((0, .6, .8)), T((0., 1., -.45)) * (1 - g) + T((0, .35, -1.)) * g)
    dicht = lambda P, N, w: (1 - w['ohr']) * (1 - w['nase']) * ramp(P[:, 2], .10, .15) * ramp(P[:, 1], -.232, -.205) * (au.fern(P) > 1.7) * np.where(P[:, 1] > .16, w['schweif'] * 3, 1) * ((P[:, 2] > .36) | (P[:, 1] > -.12))
    lang = lambda P, r: np.where(P[:, 1] > .4, .055, .009 + .017 * ramp(P[:, 1], -.22, -.10) * (1 - .5 * glied(P))) * (.7 + .6 * r.random(len(P)))
    fell_ = haarbuesche(o, b, 1900, 5, dicht, lang, lambda P, r: .0042 + .0030 * r.random(len(P)), strich, heben=.20, luft=.0015, wurzel=.74)
    bart = schnurr([(.017, -.302, .4945), (.018, -.294, .4915), (.017, -.298, .4985)], SEIT, .085, 6, .00035, None, 'kopf', (.12, .10, .08))
    fertig(o, b, rig, .010, au, [fell_], m.fix, [bart])

    S, sek = .95, .74
    a_, b_, c_, d_ = SATZ
    steig = 9.81 * ((c_ - b_) * sek) ** 2 / 8
    e3 = lambda x, lo, hi: float(ramp(np.float64(x), lo, hi))
    fehlt = [0]

    def stelle(p, ziele, pruefe=False):
        """ziele(q) -> way of the toes, angle of the foot about them"""
        D = rig.motions(p)
        for s, q in SEIT:
            h, k, a, zeh = (V(x) for x in bein[q])
            v, w = ziele(s)
            ziel = zeh + V(v)
            a1 = ziel + rot(X, w) @ (a - zeh)
            h1 = D['rumpf'] @ h
            l = (k - h).length + (a - k).length
            d = a1 - h1
            if d.length > l * .99:
                a1 = h1 + d * (l * .99 / d.length)
                if pruefe:                                     # still on its toes: turn the foot instead of leaving the ground
                    u = (a1 - ziel).normalized() * (a - zeh).length
                    w = float(np.arctan2(u.z, u.y) - np.arctan2((a - zeh).z, (a - zeh).y))
                    fehlt[0] = max(fehlt[0], abs((a1 - ziel).length - u.length))
                    a1 = ziel + u
            k1 = knee(h1, a1, (k - h).length, (a - k).length, (s * .2, -1, .1))
            p[q + '_1'], p[q + '_2'] = ('set', aim(h, k, h1, k1)), ('set', aim(k, a, k1, a1))
            p[q + '_3'] = ('set', Matrix.Translation(a1) @ rot(X, w).to_matrix().to_4x4() @ Matrix.Translation(-a))
        return p

    def sprung(t):
        """Both feet at once like all that walk on two: sink, stretch, fly with the legs drawn up, reach out and sink again.  The tail swings against the body."""
        luft = min(1, max(0, (t - b_) / (c_ - b_)))
        flug = e3(t, .18, b_) * (1 - e3(t, c_ - .10, c_ + .04))
        duck = np.exp(-((t - .11) / .06) ** 2) + .8 * np.exp(-((t - .83) / .06) ** 2)
        z = .050 * flug + steig * 4 * luft * (1 - luft) - .070 * duck
        nick = .16 * duck + .30 * e3(t, .16, .32) * (1 - e3(t, .45, .70)) - .16 * e3(t, .50, .70) * (1 - e3(t, .76, .92))
        p = {'rumpf': ('turn', rot(X, nick), V((0, 0, z))), 'kopf': ('turn', rot(X, -.85 * nick)), 'ohrl': ('turn', rot(X, -.75 * flug + .15 * duck)), 'ohrr': ('turn', rot(X, -.68 * flug + .15 * duck)),
             'schwanz1': ('turn', rot(X, -nick + .55 * flug * cos(pi * luft) - .20 * duck)), 'schwanz2': ('turn', rot(X, .55 * flug * cos(pi * luft + .6)))}
        f = weg(t)

        def ziele(s):
            if t < b_:
                return (0, f * S, 0), .95 * e3(t, .17, b_)
            if t < c_:
                u = (t - b_) / (c_ - b_)
                y0, y1, g = weg(b_) * S, (weg(c_) - 1) * S, e3(u, .10, .95)
                return (0, (y0 + .10 * e3(u, 0, .2)) * (1 - g) + y1 * g, (z + .045) * sin(pi * u) ** .8), .95 + .5 * e3(u, 0, .2) - 1.75 * e3(u, .25, .75) + .30 * e3(u, .78, 1)
            return (0, (f - 1) * S, 0), 0
        return stelle(p, ziele, t < b_ or t >= c_)

    def lauern(t):
        a = tau * t
        auf = e3(t, .10, .16) * (1 - e3(t, .46, .52))
        tief = (1 - auf) * e3(np.sin(a - 2.2), .1, .5)
        p = {'rumpf': ('turn', rot(X, -.22 * auf + .42 * tief), V((0, 0, .015 * auf - .03 * tief))), 'kopf': ('turn', rot(Z, .7 * sin(2 * a) * auf) @ rot(X, .10 * auf - .12 * tief + .03 * sin(30 * a) * tief)),
             'ohrl': ('turn', rot(Y, .5 * max(0, sin(6 * a)) ** 4)), 'ohrr': ('turn', rot(Y, -.5 * max(0, sin(7 * a + 1)) ** 4)), 'schwanz1': ('turn', rot(X, -.3 * tief) @ rot(Z, .25 * sin(2 * a))), 'schwanz2': ('turn', rot(Z, .5 * sin(2 * a - .8)))}
        return stelle(p, lambda s: ((0, 0, 0), 0))
    tu = taten(rig, au, m)
    tu('Springen', sek, sprung, 1)
    say('feet miss the ground by', round(1000 * fehlt[0], 1), 'mm')
    tu('Fressen', 5, lauern, 3, lambda t: kauen(t, 18, e3(np.sin(tau * t - 2.2), .1, .5)))
    return rig, [o], dict(speed=S / sek, schritt=S, height=.80), ((0, -.24, .52), .075)


# ---------------------------------------------------------------- Animals of the firn, after those that live in such lands here: arctic hare, polar fox and musk ox
def schneehase():
    """Arctic hare: a high round rump on folded hind legs, long flat hind feet, a deep blunt muzzle with a split lip, eyes high at the sides."""
    b = Body(.0030)
    b.add(egg((0, .100, .172), (.092, .118, .122), turn(X, -.25)), 'skin', 'becken', .05)
    b.add(egg((0, .000, .205), (.080, .135, .098), turn(X, -.30)), 'skin', 'mitte', .05)
    b.add(egg((0, -.095, .235), (.066, .082, .092)), 'skin', 'brust', .045)
    b.path([(0, -.120, .280, .054), (0, -.165, .340, .043)], 'skin', 'hals', .035)
    b.path([(0, -.170, .376, .037), (0, -.203, .393, .0385), (0, -.238, .381, .0325), (0, -.268, .364, .0215), (0, -.284, .3585, .0140)], 'skin', 'kopf', .016, flat=((1, 0, 0), .74))
    b.path([(0, -.185, .350, .026), (0, -.225, .343, .020), (0, -.262, .3335, .0110), (0, -.278, .3345, .0080)], 'skin', 'kiefer', .012, flat=((1, 0, 0), .85))
    for s, q in SEIT:
        b.add(egg((s * .019, -.208, .362), (.018, .030, .027)), 'skin', 'kopf', .014)            # cheek, the muscle that grinds
        b.add(egg((s * .0080, -.277, .3515), (.0095, .017, .0115)), 'skin', 'kopf', .006)          # the two halves of the upper lip
        b.path([(s * .017, -.176, .404, .0125), (s * .025, -.160, .450, .019), (s * .034, -.138, .515, .0215), (s * .040, -.118, .570, .0145), (s * .041, -.110, .596, .004)], 'ohr', 'ohr' + q, .008, flat=((s * .35, -1, -.2), .42))
        b.path([(s * .024, -.180, .440, .007), (s * .034, -.156, .505, .012), (s * .040, -.132, .560, .007)], 'ohr', None, .005)
        b.parts[-10:] = [(*t[:3], t[3], None, .006, True) for t in b.parts[-10:]]                 # the hollow of the ear
        b.add(egg((s * .052, -.075, .205), (.026, .050, .062), turn(X, .35)), 'skin', 'brust', .025)      # shoulder
        b.add(egg((s * .064, .075, .158), (.040, .088, .082), turn(X, -.5)), 'skin', q + '_1', .028)      # the great muscle of the thigh
    b.add(egg((0, .222, .175), (.026, .030, .032)), 'schweif', 'schwanz', .012)
    yn = vorn_bei(b, 0, .3640, -.4)[1]
    b.add(egg((0, yn + .003, .3640), (.0085, .0060, .0050)), 'nase', 'kopf', .003)
    b.path([(0, yn - .0025, .3605, .0016), (0, vorn_bei(b, 0, .3470, -.4)[1] - .0005, .3470, .0028)], 'skin', None, .002)                 # the cleft below the nose
    b.parts[-5:] = [(*t[:3], t[3], None, .003, True) for t in b.parts[-5:]]
    nu = nuestern(b, .0062, .3635, -.4, .0021)
    m = Maul(b, (-.249, .3430), (-.288, .3410), .030, .0052, (0, -.190, .352))
    au = Augen(b, -.226, .3935, .0150, vor=.30, iris='#6e451f', pupille=(.56, .56), weit=.95, hoch=.66, tief=.54, lid='#2b211d', x1=.08)
    beine, vorn = {}, {}
    for s, q in SEIT:
        hip, k, a, z = (s * .052, .090, .185), (s * .086, .004, .108), (s * .080, .150, .036), (s * .078, -.030, .003)
        beine[q] = (hip, k, a, z)
        b.path([(*hip, .050), (s * .078, .040, .140, .044), (*k, .026)], 'skin', q + '_1', .02)
        b.path([(*k, .025), (s * .086, .085, .072, .021), (*a, .0135)], 'skin', q + '_2', .012)
        b.path([(*a, .0140), (s * .080, .090, .017, .0135), (s * .078, .012, .0170, .0145), (s * .078, -.018, .0155, .0105)], 'skin', q + '_3', .008)
        h, e, w, t = (s * .046, -.082, .190), (s * .050, -.052, .118), (s * .040, -.088, .040), (s * .039, -.134, .003)
        vorn[q] = (h, e, w, t)
        b.path([(*h, .030), (*e, .0185)], 'skin', 'v' + q + '_1', .015)
        b.path([(*e, .0175), (s * .046, -.072, .080, .0140), (*w, .0105)], 'skin', 'v' + q + '_2', .008)
        b.path([(*w, .0108), (s * .039, -.112, .0155, .0115), (s * .039, -.126, .0145, .0090)], 'skin', 'v' + q + '_3', .006)
        for e2 in (-1, 0, 1):                                  # toes
            b.add(egg((s * .078 + e2 * .0085, -.026, .0125), (.0055, .013, .0090)), 'skin', q + '_3', .003)
            b.add(egg((s * .039 + e2 * .0070, -.130, .0118), (.0045, .010, .0078)), 'skin', 'v' + q + '_3', .003)
    b.warp(lambda p, n: .0022 * noise(p, 26, 3) * ramp(p[:, 1], -.20, -.14) * ramp(p[:, 2], .02, .06))
    b.solve()
    glied = lambda P: ramp(P[:, 2], .13, .07)

    def paint(P, N, i):
        w = i['tags']
        c = pelz(P, N, i, hexrgb('#f4f3f3'), hexrgb('#fbf8f2'), hexrgb('#d4d3d6'), 170, glied(P), .8)
        gesicht = ramp(P[:, 1], -.20, -.26)
        put(c, gesicht * .35 * ramp(N[:, 2], -.2, .5), color=hexrgb('#b7aea6') * (.5 + .5 * i['ao'])[:, None])
        put(c, w['ohr'] * ramp(-N[:, 1], .2, .6) * ramp(i['edge'], .05, -.05), color=hexrgb('#c9a79c') * (.4 + .6 * i['ao'])[:, None])
        put(c, w['ohr'] * ramp(P[:, 2] + .010 * noise(P, 60, 2), .548, .562), color=hexrgb('#1a181b'))
        put(c, w['nase'], color=hexrgb('#8d6660'), rough=.45)
        put(c, ramp(nu(P), .0009, .0), color=hexrgb('#1c0f0e'), rough=.4)
        put(c, ramp(au.fern(P), 2.5, 1.0) * .55, color=hexrgb('#8d7d74') * (.5 + .5 * i['ao'])[:, None])
        put(c, ramp(P[:, 2], .010, .003), color=hexrgb('#a89a8c'))
        m.malen(c, P, '#8a6f68', breit=.0018)
        return c
    kopf = lambda P: np.maximum(ramp(P[:, 1], -.17, -.22), .5 * ramp(P[:, 2], .06, .03))
    o = haut(b, 'Schneehase', 6200, kopf, m)
    bake(o, paint, 1024, b, ecke=.034, ao=.65)
    bones = {'becken': ((0, .12, .20), (0, .03, .21), None), 'mitte': ((0, .03, .21), (0, -.05, .225), 'becken'), 'brust': ((0, -.05, .225), (0, -.12, .27), 'mitte'), 'hals': ((0, -.12, .28), (0, -.17, .35), 'brust'), 'kopf': ((0, -.17, .365), (0, -.31, .36), 'hals'),
             'kiefer': ((0, -.190, .352), (0, -.29, .333), 'kopf'), 'ohrl': ((-.017, -.176, .404), (-.041, -.11, .596), 'kopf'), 'ohrr': ((.017, -.176, .404), (.041, -.11, .596), 'kopf'), 'schwanz': ((0, .20, .175), (0, .25, .18), 'becken'), **au.bones()}
    for q in ('l', 'r'):
        (h, k, a, z), (h2, e, w, t) = beine[q], vorn[q]
        bones.update({q + '_1': (h, k, 'becken'), q + '_2': (k, a, q + '_1'), q + '_3': (a, z, q + '_2'), 'v' + q + '_1': (h2, e, 'brust'), 'v' + q + '_2': (e, w, 'v' + q + '_1'), 'v' + q + '_3': (w, t, 'v' + q + '_2')})
    rig = Rig('Schneehase_Rig', bones)

    def strich(P, N):
        d = np.tile(T((0., 1., -.25)), (len(P), 1))
        g = np.maximum(glied(P), ramp(P[:, 1], -.10, -.16) * ramp(P[:, 2], .33, .28))[:, None]
        return d * (1 - g) + T((0, .35, -1.)) * g
    dicht = lambda P, N, w: (1 - w['ohr']) * (1 - w['nase']) * ramp(P[:, 2], .035, .075) * ramp(P[:, 1], -.212, -.196) * (m.f(P.astype(F)) > .004) * (au.fern(P) > 1.7)
    lang = lambda P, r: (.008 + .025 * ramp(P[:, 1], -.21, -.10) * (1 - .5 * glied(P))) * (.7 + .6 * r.random(len(P)))
    fell_ = haarbuesche(o, b, 2400, 5, dicht, lang, lambda P, r: .0045 + .0035 * r.random(len(P)) + .002 * ramp(P[:, 1], -.2, -.05), strich, heben=.22, luft=.002, wurzel=.80)
    bart = schnurr([(.017, -.281, .352), (.018, -.274, .349), (.017, -.278, .356)], SEIT, .055, 5, .00035, None, 'kopf')
    fertig(o, b, rig, .010, au, [fell_], m.fix, [bart])

    S, sek = 1.05, .80                                         # one bound and its time
    a_, b_, c_, d_ = SATZ
    tluft = (c_ - b_) * sek
    steig = 9.81 * tluft ** 2 / 8                              # as high as a fall of that time allows
    e3 = lambda x, lo, hi: float(ramp(np.float64(x), lo, hi))

    vorn_an = -.085                                            # so far before their place the fore feet touch down

    def sprung(t):
        """Gathers, stretches off both hind feet, flies in a flat bow, takes the ground with one fore foot and then the other, and the hind legs swing past them."""
        luft = min(1, max(0, (t - b_) / (c_ - b_)))
        flug = e3(t, .20, b_) * (1 - e3(t, c_ - .16, c_ + .02))
        duck = np.exp(-((t - .10) / .065) ** 2)
        lande = np.exp(-((t - .82) / .07) ** 2)
        z = .055 * flug + steig * 4 * luft * (1 - luft) - .026 * duck - .018 * lande
        nick = -.42 * e3(t, .12, .28) * (1 - e3(t, .34, .62)) + .30 * e3(t, .46, .70) * (1 - e3(t, .80, .97)) + .06 * duck
        streck = -.26 * e3(t, .16, .30) * (1 - e3(t, .42, .66))
        rund = .34 * e3(t, .66, .82) * (1 - e3(t, .86, 1.)) + .12 * duck
        biege = streck + rund
        p = {'becken': ('turn', rot(X, nick - .5 * biege), V((0, 0, z))), 'mitte': ('turn', rot(X, .55 * biege)), 'brust': ('turn', rot(X, .55 * biege)), 'hals': ('turn', rot(X, .30 * flug - .5 * biege - .3 * nick)), 'kopf': ('turn', rot(X, -.12 * flug - .5 * nick)),
             'schwanz': ('turn', rot(X, -.5 * flug)), 'ohrl': ('turn', rot(X, -.75 * flug + .2 * duck)), 'ohrr': ('turn', rot(X, -.68 * flug + .2 * duck))}
        D = rig.motions(p)
        f = weg(t)
        for s, q in SEIT:
            spaet = .035 if s > 0 else 0                       # one fore foot after the other
            h, k, a, zeh = (V(x) for x in beine[q])
            # hind foot: the toes hold the ground, the heel rises; then it trails, swings forward and lands beside where the fore feet stood
            ab, an = b_, .885
            if t < ab:
                y, hz, w = f * S, 0, 1.15 * e3(t, .17, ab)
            elif t < an:
                u = (t - ab) / (an - ab)
                hinten, vor = weg(ab) * S + .15 * e3(u, 0, .22), (weg(an) - 1) * S
                g = e3(u, .16, .96)
                y = hinten * (1 - g) + vor * g + .0
                hz = (.055 + z * .75) * sin(pi * min(1, u * 1.0)) ** .8 + .035 * sin(pi * u) ** 2
                w = 1.15 + .75 * e3(u, 0, .20) - 1.90 * e3(u, .30, .92)
            else:
                y, hz, w = (f - 1) * S, 0, 0
            ziel = zeh + V((0, y, hz))
            R = rot(X, w)
            a1 = ziel + R @ (a - zeh)
            h1 = D['becken'] @ h
            lang_ = (k - h).length + (a - k).length
            d = a1 - h1
            if d.length > lang_ * .985:                        # the leg is stretched: the foot goes with the body
                a1 = h1 + d * (lang_ * .985 / d.length)
                if t < ab:                                     # still on its toes: the foot turns further instead of leaving the ground
                    r0 = (a - zeh).length
                    v = (a1 - ziel).normalized() * r0
                    w0 = np.arctan2((a - zeh).z, (a - zeh).y)
                    w = float(np.arctan2(v.z, v.y) - w0)
                    a1 = ziel + v
            k1 = knee(h1, a1, (k - h).length, (a - k).length, (s * .25, -1, .1))
            p[q + '_1'], p[q + '_2'] = ('set', aim(h, k, h1, k1)), ('set', aim(k, a, k1, a1))
            p[q + '_3'] = ('set', Matrix.Translation(a1) @ rot(X, w).to_matrix().to_4x4() @ Matrix.Translation(-a))
            # fore foot
            h, e, wr, tz = (V(x) for x in vorn[q])
            ab, an = .165 + .02 * (s > 0), c_ - .02 + spaet
            if t < ab:
                y, hz, w = f * S, 0, .5 * e3(t, .10, ab)
            elif t < an:
                u = (t - ab) / (an - ab)
                g = e3(u, .25, 1.)
                y = weg(ab) * S + .07 * sin(pi * min(1, u * 1.6)) * (1 - g) + vorn_an * g
                hz = (z + .075) * sin(pi * u) ** .75
                w = .5 + .7 * sin(pi * min(1, u * 1.35)) - .75 * g
            elif t < .90:                                      # the body rolls over the fore feet ...
                y, hz, w = vorn_an + (f - weg(an)) * S, 0, .9 * e3(t, .83, .90)
            else:                                              # ... which then step to where they rest
                u = e3(t, .90, .99)
                y, hz, w = (vorn_an + (weg(.90) - weg(an)) * S) * (1 - u), .035 * sin(pi * u), .9 * (1 - u)
            ziel = tz + V((0, y, hz))
            a1 = ziel + rot(X, w) @ (wr - tz)
            h1 = D['brust'] @ h
            lang_ = (e - h).length + (wr - e).length
            d = a1 - h1
            if d.length > lang_ * .99:
                a1 = h1 + d * (lang_ * .99 / d.length)
            k1 = knee(h1, a1, (e - h).length, (wr - e).length, (0, 1, -.2))
            p['v' + q + '_1'], p['v' + q + '_2'] = ('set', aim(h, e, h1, k1)), ('set', aim(e, wr, k1, a1))
            p['v' + q + '_3'] = ('set', Matrix.Translation(a1) @ rot(X, w).to_matrix().to_4x4() @ Matrix.Translation(-wr))
            fehlt[0] = max(fehlt[0], (a1 - ziel - rot(X, w) @ (wr - tz)).length if an <= t < .9 or t < ab else 0)
        return p
    fehlt = [0]

    def stehen(p, heb=0.):
        """All four feet where they are while the body moves; heb lifts the fore paws for sitting up."""
        D = rig.motions(p)
        for s, q in SEIT:
            h, k, a, zeh = (V(x) for x in beine[q])
            h1 = D['becken'] @ h
            k1 = knee(h1, a, (k - h).length, (a - k).length, (s * .25, -1, .1))
            p[q + '_1'], p[q + '_2'], p[q + '_3'] = ('set', aim(h, k, h1, k1)), ('set', aim(k, a, k1, a)), ('set', Matrix.Identity(4))
            h, e, wr, tz = (V(x) for x in vorn[q])
            h1 = D['brust'] @ h
            a1 = wr.lerp(h1 + V((-s * .012, -.055, -.075)), heb)
            k1 = knee(h1, a1, (e - h).length, (wr - e).length, (0, 1, -.2))
            p['v' + q + '_1'], p['v' + q + '_2'] = ('set', aim(h, e, h1, k1)), ('set', aim(e, wr, k1, a1))
            p['v' + q + '_3'] = ('set', Matrix.Translation(a1) @ rot(X, 1.1 * heb).to_matrix().to_4x4() @ Matrix.Translation(-wr))
        return p

    def lauern(t):
        """Nibbles, sits up and listens, nibbles on."""
        a = tau * t
        auf = e3(t, .30, .37) * (1 - e3(t, .62, .69))
        frisst = e3(t, .03, .10) * (1 - e3(t, .22, .29)) + e3(t, .74, .81) * (1 - e3(t, .92, .99))
        p = {'becken': ('turn', rot(X, -.42 * auf), V((0, .012 * auf, .008 * auf))), 'mitte': ('turn', rot(X, -.30 * auf + .16 * frisst + .010 * sin(18 * a))), 'brust': ('turn', rot(X, -.20 * auf + .22 * frisst)),
             'hals': ('turn', rot(X, .45 * auf + .62 * frisst)), 'kopf': ('turn', rot(Z, .55 * sin(2 * a + .6) * auf) @ rot(X, .30 * auf + .12 * frisst + .03 * sin(40 * a) * frisst)),
             'ohrl': ('turn', rot(X, .25 * auf) @ rot(Z, .7 * max(0, sin(5 * a)) ** 4)), 'ohrr': ('turn', rot(X, .25 * auf) @ rot(Z, -.7 * max(0, sin(6 * a + 1)) ** 4))}
        return stehen(p, auf)
    kau = lambda t: kauen(t, 22, max(e3(t, .06, .10) * (1 - e3(t, .30, .34)), e3(t, .78, .82) * (1 - e3(t, .95, 1.))))
    rig.action('Springen', sek, lebt(rig, sprung, sek, au, m, blinzeln=()), step=1)
    say('fore feet miss the ground by', round(1000 * fehlt[0], 1), 'mm')
    rig.action('Fressen', 7, lebt(rig, lauern, 7, au, m, kau), step=3)
    return rig, [o], dict(speed=S / sek, schritt=S, height=.60), ((0, -.24, .375), .062)


def firnfuchs():
    """Polar fox in winter: a ball of fur on short legs, a short pointed muzzle, small round ears, a tail as long as the body."""
    b = Body(.0034)
    b.add(egg((0, -.125, .280), (.084, .118, .104)), 'skin', 'brust', .05)
    b.add(egg((0, .020, .285), (.090, .165, .104)), 'skin', 'mitte', .05)
    b.add(egg((0, .155, .285), (.086, .112, .104)), 'skin', 'becken', .05)
    b.path([(0, -.190, .330, .080), (0, -.265, .388, .064)], 'skin', 'hals', .04)
    b.path([(0, -.280, .418, .050), (0, -.322, .432, .046), (0, -.358, .418, .0300), (0, -.388, .401, .0190), (0, -.430, .3935, .0130)], 'skin', 'kopf', .012)
    b.path([(0, -.305, .396, .030), (0, -.355, .386, .0190), (0, -.400, .3775, .0105), (0, -.421, .3780, .0075)], 'skin', 'kiefer', .012)
    for s, q in SEIT:
        b.add(egg((s * .035, -.312, .404), (.027, .034, .034)), 'skin', 'kopf', .018)             # full cheeks
        b.add(egg((s * .0075, -.424, .3915), (.0080, .020, .0095)), 'skin', 'kopf', .005)          # lips
        n = len(b.parts)
        b.path([(s * .032, -.300, .462, .027), (s * .045, -.294, .488, .0255), (s * .050, -.290, .508, .014)], 'ohr', 'ohr' + q, .010, flat=((s * .35, -1, 0), .38))
        m0 = len(b.parts)
        b.path([(s * .037, -.317, .470, .012), (s * .045, -.310, .492, .011)], 'ohr', None, .005)
        b.parts[m0:] = [(*t[:3], t[3], None, .005, True) for t in b.parts[m0:]]
        b.add(egg((s * .048, -.135, .270), (.026, .050, .066), turn(X, .3)), 'skin', 'brust', .025)
        b.add(egg((s * .050, .170, .255), (.028, .062, .070), turn(X, -.4)), 'skin', 'h' + q + '_1', .025)
    b.path([(0, .245, .315, .028), (0, .335, .265, .052), (0, .440, .215, .060), (0, .540, .195, .046), (0, .610, .200, .014)], 'schweif', 'schwanz', .03)
    yn = vorn_bei(b, 0, .3975, -.5)[1]
    b.add(egg((0, yn + .002, .3985), (.0090, .0075, .0068)), 'nase', 'kopf', .002)
    nu = nuestern(b, .0052, .3980, -.5, .0019)
    m = Maul(b, (-.372, .3895), (-.440, .3855), .030, .0056, (0, -.308, .398))
    au = Augen(b, -.358, .4270, .0110, vor=.34, blick=(.62, .06), iris='#a87328', pupille=(.38, .62), weit=1.0, hoch=.60, tief=.46, neig=.35, lid='#17100d', x1=.08)
    legs = beine(b, dict(v=('brust', .046, -.160, .280, (.012, .160), (-.004, .042), 0, .004), h=('becken', .048, .175, .285, (-.040, .175), (.034, .064), .5, .004)), .0235, .027)
    b.warp(lambda p, n: .0025 * noise(p, 24, 3) * ramp(p[:, 1], -.33, -.28) * ramp(p[:, 2], .10, .16))
    b.solve()
    glied = lambda P: ramp(P[:, 2], .24, .18) * ramp(P[:, 1], .26, .23)

    def paint(P, N, i):
        w = i['tags']
        c = pelz(P, N, i, hexrgb('#a9adb4'), hexrgb('#b5b0a6'), hexrgb('#747a87'), 150, glied(P), 1.)
        ruecken = ramp(N[:, 2] + .35 * noise(P, 12, 3), .35, .95) * ramp(P[:, 1], -.30, -.20)
        put(c, ruecken * .75, color=hexrgb('#6d7482') * ((.5 + .5 * i['ao']) * (1 + .5 * noise(P * vec(1, .15, 1), 90, 2)))[:, None])            # a smoke-blue saddle, its other face
        put(c, w['schweif'] * ramp(P[:, 1], .53, .61) * .7, color=hexrgb('#7d8493'))
        put(c, w['ohr'] * ramp(-N[:, 1], .2, .6) * ramp(i['edge'], .08, -.05), color=hexrgb('#8d7f7c') * (.4 + .6 * i['ao'])[:, None])
        put(c, w['horn'], color=hexrgb('#cfcac4') * (.4 + .6 * i['ao'])[:, None], rough=.8)
        put(c, ramp(au.fern(P), 2.6, 1.0) * .6, color=hexrgb('#4b4442'))
        put(c, ramp(P[:, 1], -.385, -.425) * ramp(N[:, 2], .0, .7) * .35, color=hexrgb('#8f8a88'))
        put(c, w['nase'], color=hexrgb('#15110f'), rough=.32, height=.0004 * noise(P, 500, 2))
        put(c, ramp(nu(P), .0008, .0), color=hexrgb('#050404'), rough=.4)
        m.malen(c, P, '#2a211e', breit=.0020)
        return c
    kopf = lambda P: ramp(P[:, 1], -.29, -.33)
    o = haut(b, 'Firnfuchs', 6000, kopf, m)
    bake(o, paint, 1024, b, ecke=.034, ao=.75)
    bones = {'becken': ((0, .18, .31), (0, .27, .32), None), 'mitte': ((0, .14, .31), (0, -.02, .31), 'becken'), 'brust': ((0, -.02, .31), (0, -.20, .34), 'mitte'), 'hals': ((0, -.20, .345), (0, -.280, .410), 'brust'), 'kopf': ((0, -.280, .415), (0, -.44, .395), 'hals'), 'kiefer': ((0, -.308, .398), (0, -.42, .378), 'kopf'),
             'ohrl': ((-.032, -.295, .466), (-.049, -.284, .508), 'kopf'), 'ohrr': ((.032, -.295, .466), (.049, -.284, .508), 'kopf'), 'schwanz': ((0, .245, .325), (0, .60, .215), 'becken'), **au.bones()}
    leg_bones(bones, legs)
    rig = Rig('Firnfuchs_Rig', bones)

    def strich(P, N):
        g = np.maximum(glied(P), ramp(P[:, 1], -.17, -.23) * ramp(P[:, 2], .38, .33))[:, None]
        return T((0., 1., -.30)) * (1 - g) + T((0, .35, -1.)) * g
    dicht = lambda P, N, w: (1 - w['ohr'] * (1 - 2.5 * ramp(N[:, 1], -.2, .2))) * (1 - w['nase']) * (1 - w['horn']) * ramp(P[:, 2], .07, .13) * ramp(P[:, 1], -.385, -.335) * (1 + 1.5 * ramp(P[:, 1], -.27, -.32)) * (au.fern(P) > 2.0) * (1 + .8 * w['schweif'])
    lang = lambda P, r: (.010 + .040 * ramp(P[:, 1], -.35, -.22) * (1 - .6 * glied(P)) + .020 * ramp(P[:, 1], .26, .36)) * (.7 + .6 * r.random(len(P)))
    fell_ = haarbuesche(o, b, 3000, 5, dicht, lang, lambda P, r: .0060 + .0040 * r.random(len(P)) + .004 * ramp(P[:, 1], .26, .36), strich, heben=.26, luft=.002, wurzel=.74)
    bart = schnurr([(.014, -.424, .3905), (.015, -.415, .3875), (.014, -.419, .3945)], SEIT, .055, 5, .00035, None, 'kopf', (.15, .14, .14))
    fertig(o, b, rig, .011, au, [fell_], m.fix, [bart])

    def suchen(t):
        """Nose along the snow, then still: it listens for what runs underneath, first with one ear, then with the other."""
        a = tau * t
        low = ramp(t, .04, .12) * (1 - ramp(t, .44, .52))
        horcht = ramp(t, .56, .62) * (1 - ramp(t, .90, .97))
        p = {'brust': ('turn', rot(X, .20 * low)), 'hals': ('turn', rot(X, .95 * low - .10 * horcht) @ rot(Z, .30 * sin(3 * a) * low + .35 * sin(2 * a) * horcht)), 'kopf': ('turn', rot(X, .15 * low + .18 * horcht + .04 * sin(26 * a) * low) @ rot(Y, .30 * sin(2 * a + .8) * horcht)),
             'schwanz': ('turn', rot(X, -.10 * horcht) @ rot(Z, .25 * sin(4 * a))), 'ohrl': ('turn', rot(X, -.9 * low) @ rot(Z, .5 * max(0, sin(8 * a)) ** 4)), 'ohrr': ('turn', rot(X, -.9 * low) @ rot(Z, -.5 * max(0, sin(9 * a + 1)) ** 4))}      # the ears stay up when the nose goes down
        return legs_pose(rig, p, legs, t, 0, .66, 0, still=True)
    tu = taten(rig, au, m)
    tu('Gehen', .44, gang(rig, legs, .17, .54, .038, .006, ('hals', 'kopf'), .8), 1, lambda t: .10 + .03 * sin(tau * t))      # it pants a little
    tu('Fressen', 8, suchen, 2, lambda t: kauen(t, 16, float(ramp(t, .16, .20) * (1 - ramp(t, .40, .44)))))
    return rig, [o], dict(speed=.17 / (.54 * .44), schritt=.17 / .54, height=.55), ((0, -.36, .41), .070)


def zottel():
    """Musk ox: the coat hangs from the parting on the back in layers down to the ankles; horns with a broad boss lie down the cheeks and turn up; a blunt pale muzzle."""
    b = Body(.0085)
    b.add(egg((0, -.55, 1.02), (.33, .46, .40)), 'skin', 'brust', .16)
    b.add(egg((0, -.45, 1.33), (.17, .40, .17)), 'skin', 'brust', .18)                                 # the hump over the shoulders
    b.add(egg((0, .15, 1.00), (.34, .58, .38)), 'skin', 'mitte', .16)
    b.add(egg((0, .70, .97), (.31, .38, .37)), 'skin', 'becken', .16)
    for y, r, bone in ((-.55, .30, 'brust'), (.05, .32, 'mitte'), (.60, .29, 'becken')):               # under the long hair the short wool goes on, narrower and narrower
        b.add(egg((0, y, .72), (r, .42, .27)), 'skin', bone, .20)
    b.path([(0, -.85, 1.14, .26), (0, -1.05, 1.09, .205)], 'skin', 'hals', .12)
    b.path([(0, -1.05, 1.10, .170), (0, -1.18, 1.03, .158), (0, -1.33, .89, .118), (0, -1.45, .775, .092), (0, -1.505, .725, .078)], 'skin', 'kopf', .06, flat=((1, 0, 0), .86))
    b.path([(0, -1.13, .905, .115), (0, -1.28, .785, .075), (0, -1.40, .690, .055), (0, -1.455, .650, .044)], 'skin', 'kiefer', .045, flat=((1, 0, 0), .90))
    for s, q in SEIT:
        b.add(egg((s * .075, -1.17, .955), (.065, .115, .110)), 'skin', 'kopf', .05)                  # cheek
        b.add(egg((s * .038, -1.515, .725), (.045, .050, .052)), 'skin', 'kopf', .025)                 # soft broad nose
        b.path([(s * .030, -1.085, 1.265, .070), (s * .140, -1.095, 1.235, .076), (s * .222, -1.105, 1.10, .058), (s * .250, -1.130, .935, .044), (s * .290, -1.205, .845, .032), (s * .345, -1.305, .885, .019), (s * .365, -1.335, .985, .005)], 'horn', 'kopf', .010)
        b.path([(s * .17, -1.00, 1.12, .040), (s * .27, -.965, 1.115, .042), (s * .34, -.945, 1.08, .012)], 'ohr', 'ohr' + q, .02, flat=((0, -1, .3), .5))
        b.add(egg((s * .20, -.55, .92), (.12, .20, .26), turn(X, .25)), 'skin', 'brust', .08)
        b.add(egg((s * .19, .68, .90), (.12, .22, .26), turn(X, -.3)), 'skin', 'becken', .08)
    b.path([(0, 1.02, 1.05, .07), (0, 1.09, .90, .045), (0, 1.09, .78, .015)], 'skin', 'schwanz', .05)
    nu = nuestern(b, .044, .738, -1.75, .0135, 1.5, .6)
    m = Maul(b, (-1.325, .772), (-1.545, .672), .16, .016, (0, -1.13, .915))
    au = Augen(b, -1.255, .985, .0265, vor=.34, blick=(.55, .0), iris='#7a4a20', pupille=(.66, .28), weit=.98, hoch=.62, tief=.48, neig=.55, lid='#120c09', x1=.35, wimper=.7)
    legs = beine(b, dict(v=('brust', .16, -.52, .84, (.03, .44), (-.01, .12), 0, .02), h=('becken', .16, .68, .86, (-.09, .50), (.07, .15), .55, .02)), .078, .098)
    b.warp(lambda p, n: .008 * noise(p, 6, 3) * ramp(p[:, 1], -1.25, -1.05))
    b.solve()
    bein = lambda P, w: ramp(P[:, 2], .47, .40) * (1 - w['horn'])

    def paint(P, N, i):
        w = i['tags']
        gesicht = ramp(P[:, 1], -1.12, -1.25)
        c = pelz(P, N, i, hexrgb('#6b4c37'), hexrgb('#563d2d'), hexrgb('#3b291e'), 60, np.ones(len(P)), 1.6)
        haar = noise(P * vec(9, 9, .8), 2.6, 3)
        c['color'] = c['color'] * (1 + .5 * haar * (1 - gesicht))[:, None]
        sattel = ramp(P[:, 1], -.22, .02) * ramp(P[:, 1], .62, .40) * ramp(P[:, 2] + .14 * noise(P, 5, 3), 1.14, 1.30)
        put(c, sattel * .92, color=hexrgb('#d9c39a') * ((.55 + .45 * i['ao']) * (1 + .5 * haar))[:, None])                                  # the pale face it turns to the sky
        put(c, bein(P, w) * .92, color=hexrgb('#d3bf9c') * ((.45 + .55 * i['ao']) * (1 + .4 * noise(P * vec(1, 1, .15), 60, 2)))[:, None])
        put(c, ramp(P[:, 1] + .35 * (P[:, 2] - .75) + .02 * noise(P, 20, 2), -1.36, -1.46) * .85, color=hexrgb('#cdb996') * ((.5 + .5 * i['ao']) * (1 + .35 * noise(P * vec(1, .3, .3), 90, 2)))[:, None], rough=.8)
        put(c, ramp(np.hypot(P[:, 0] * .8, (P[:, 2] - .735) * 1.1), .062, .040) * ramp(P[:, 1], -1.53, -1.56), color=hexrgb('#3a2c27'), rough=.42, height=.0010 * noise(P, 160, 2))      # the bare wet part of the nose
        put(c, ramp(nu(P), .005, .0), color=hexrgb('#0d0807'), rough=.4)
        put(c, ramp(au.fern(P), 2.6, 1.3) * .8, color=hexrgb('#b08a62') * (.4 + .6 * i['ao'])[:, None])
        put(c, w['horn'] * ramp(P[:, 2], .30, .40), **horn(P, i, hexrgb('#d8c9ab'), hexrgb('#6a5744'), (.8, .2, 1), 16, .0030))
        put(c, w['horn'] * ramp(P[:, 2], .30, .40) * ramp(np.abs(P[:, 0]), .31, .355), color=hexrgb('#2a211b'), rough=.35)              # dark polished tips
        put(c, w['horn'] * ramp(P[:, 2], .40, .30), color=hexrgb('#2b221c'), rough=.6)
        m.malen(c, P, '#5b443a', breit=.006)
        return c
    kopf = lambda P: ramp(P[:, 1], -1.08, -1.16)
    o = haut(b, 'Zottel', 7600, kopf, m)
    bake(o, paint, 2048, b, ecke=.034, ao=.8)
    bones = {'becken': ((0, .70, 1.05), (0, 1.02, 1.06), None), 'mitte': ((0, .50, 1.06), (0, -.10, 1.10), 'becken'), 'brust': ((0, -.10, 1.10), (0, -.82, 1.16), 'mitte'), 'hals': ((0, -.82, 1.16), (0, -1.05, 1.11), 'brust'), 'kopf': ((0, -1.05, 1.11), (0, -1.50, .74), 'hals'), 'kiefer': ((0, -1.13, .915), (0, -1.45, .65), 'kopf'),
             'ohrl': ((-.17, -1.00, 1.12), (-.34, -.945, 1.08), 'kopf'), 'ohrr': ((.17, -1.00, 1.12), (.34, -.945, 1.08), 'kopf'), 'schwanz': ((0, 1.02, 1.05), (0, 1.09, .78), 'becken'), **au.bones()}
    leg_bones(bones, legs)
    rig = Rig('Zottel_Rig', bones)
    rumpf = lambda P, w: (1 - w['horn']) * (1 - w['ohr']) * ramp(P[:, 2], .52, .60) * (au.fern(P) > 3.1)
    fall = lambda P, N: np.stack([np.sign(P[:, 0]) * .35 * ramp(N[:, 2], .3, .9), .22 + 0 * P[:, 0], -1. + 0 * P[:, 0]], 1)
    # guard hair: one parting along the back, from there strand over strand, each lower row longer, so nowhere an edge
    seite = lambda P, N, w: rumpf(P, w) * ramp(P[:, 1], -1.10, -.98) * np.where(P[:, 2] > 1.12, .8, 1.25)

    def lang(P, r):
        ende = .27 + .16 * r.random(len(P)) + .10 * ramp(np.abs(P[:, 1] - .1), .5, 1.0)
        tief = np.clip(P[:, 2] - ende, .12, .62)
        hoch_ = ramp(P[:, 2], .92, 1.22)
        return tief * (1 - hoch_) + (.20 + .14 * r.random(len(P))) * hoch_
    decke = haarbuesche(o, b, 1500, 7, seite, lang, lambda P, r: .020 + .026 * r.random(len(P)), fall, heben=.16, hang=.38, stufen=3, luft=.012, wurzel=.50, wirr=.13)
    # short hair on neck, cheeks and forehead between the horns, a beard under the throat
    kurz = haarbuesche(o, b, 700, 9, lambda P, N, w: rumpf(P, w) * ramp(P[:, 1], -.90, -1.0) * ramp(P[:, 1] + .35 * (P[:, 2] - .75), -1.36, -1.28) * (np.abs(P[:, 0]) + P[:, 2] < 1.36),
                       lambda P, r: (.05 + .22 * ramp(N_u(P), .0, 1.) + .05 * r.random(len(P))), lambda P, r: .016 + .014 * r.random(len(P)), lambda P, N: np.tile(T((0, .55, -1.)), (len(P), 1)), heben=.22, hang=.18, stufen=3, luft=.006, wurzel=.60)
    fertig(o, b, rig, .040, au, [decke, kurz], m.fix)

    def scharren(t):
        """Head down into the snow, pushes it aside with the forehead, feeds, looks up and chews."""
        a = tau * t
        low = ramp(t, .03, .14) * (1 - ramp(t, .72, .84))
        p = {'brust': ('turn', rot(X, .11 * low)), 'hals': ('turn', rot(X, .40 * low) @ rot(Z, .24 * sin(3 * a) * low + .15 * sin(2 * a) * (1 - low))), 'kopf': ('turn', rot(X, .06 * low + .035 * sin(16 * a) * low) @ rot(Z, .16 * sin(5 * a) * low)),
             'schwanz': ('turn', rot(Z, .2 * sin(5 * a))), 'ohrl': ('turn', rot(Z, .3 * max(0, sin(7 * a)) ** 6)), 'ohrr': ('turn', rot(Z, -.3 * max(0, sin(9 * a + 1)) ** 6))}
        return legs_pose(rig, p, legs, t, 0, .66, 0, still=True)

    def wachen(t):
        a = tau * t
        p = {'mitte': ('turn', rot(X, .010 * sin(2 * a))), 'hals': ('turn', rot(X, .06 + .02 * sin(2 * a)) @ rot(Z, .12 * sin(a))), 'kopf': ('turn', rot(X, -.04) @ rot(Z, .14 * sin(a - .5)))}
        return legs_pose(rig, p, legs, t, 0, .66, 0, still=True)
    tu = taten(rig, au, m)
    tu('Gehen', 1.42, gang(rig, legs, .60, .66, .10, .012, ('hals', 'kopf'), .5), 2)
    tu('Fressen', 11, scharren, 3, lambda t: kauen(t, 13))
    tu('Wachen', 6, wachen, 3, lambda t: kauen(t, 6, float(ramp(t, .1, .2) * (1 - ramp(t, .6, .7)))))
    return rig, [o], dict(speed=.60 / (.66 * 1.42), schritt=.60 / .66, height=1.55), ((0, -1.30, .87), .20)


def N_u(P):
    """0 at the cheeks, 1 under the throat of the musk ox"""
    return ramp(P[:, 2] - .55 * (P[:, 1] + 1.05), .98, .84) * ramp(P[:, 1], -1.32, -1.20)


def fluegel(b, s, q, y, z, l, tiefe, dick, tag='fluegel'):
    """A wing of two parts, flat eggs one behind the other so that the edge comes out as feathers"""
    b.path([(s * .03, y - tiefe * .18, z, dick * 2.2), (s * l * .42, y - tiefe * .32, z, dick * 1.6), (s * l * .98, y + tiefe * .10, z, dick * .7)], tag, 'f1' + q, dick)
    for k in range(4):
        t = (k + .5) / 4
        b.add(egg((s * l * .46 * t, y + tiefe * .16, z), (l * .10, tiefe * .52, dick), turn(Z, -s * .10 * t)), tag, 'f1' + q, dick * .8)
    for k in range(7):
        t = (k + .5) / 7
        b.add(egg((s * l * (.46 + .50 * t), y + tiefe * (.12 + .12 * t), z), (l * .060, tiefe * (.52 - .16 * t), dick * .8), turn(Z, -s * (.15 + .85 * t))), tag, 'f2' + q, dick * .6)


def federn(o, b, n, seed, wo, laenge, breite, heben=.07, wurzel=.72):
    """Contour feathers: broad short tufts, all lying to the back like tiles"""
    return haarbuesche(o, b, n, seed, wo, laenge, breite, lambda P, N: np.tile(T((0, 1., -.12)), (len(P), 1)), heben=heben, luft=.0008, wurzel=wurzel, wirr=.10)


# ---------------------------------------------------------------- Segler: dark above, silver below; a flock that turns flashes like a shoal
def segler():
    b = Body(.0036)
    b.add(egg((0, .000, 0), (.054, .165, .052)), 'skin', 'rumpf', .03)
    b.add(egg((0, -.060, -.012), (.050, .090, .050)), 'skin', 'rumpf', .03)                        # the breast that carries the muscles of the wings
    b.path([(0, -.13, .012, .040), (0, -.190, .026, .036), (0, -.228, .028, .030)], 'skin', 'kopf', .02)
    b.path([(0, -.240, .029, .0165), (0, -.285, .023, .0085), (0, -.318, .013, .0050), (0, -.328, .003, .0025)], 'horn', 'kopf', .006, flat=((1, 0, 0), .75))
    b.path([(0, -.236, .015, .0125), (0, -.280, .0075, .0060), (0, -.306, .0035, .0030)], 'horn', 'kiefer', .005, flat=((1, 0, 0), .75))
    m = Maul(b, (-.232, .0190), (-.300, .0115), .020, .0044, (0, -.205, .020))
    au = Augen(b, -.218, .0385, .0092, vor=.36, blick=(.55, .0), iris='#c98a1e', pupille=(.52, .52), weit=.92, hoch=.78, tief=.70, lid='#15110f', x1=.06, hoehle=.8, braue=.8)
    for s, q in SEIT:
        fluegel(b, s, q, -.02, .018, .74, .19, .0070)
        b.path([(s * .012, .13, .0, .014), (s * .05, .27, .0, .009), (s * .10, .40, .0, .0036)], 'schwanz', 'schwanz', .01)     # a forked tail
        b.add(egg((s * .035, .24, 0), (.022, .12, .0055), turn(Z, -s * .28)), 'schwanz', 'schwanz', .006)
    b.solve()

    def paint(P, N, i):
        w = i['tags']
        oben = ramp(N[:, 2], -.25, .25)
        n = noise(P * vec(5, 1, 3), 26, 3)
        c = mix(hexrgb('#f3efe6'), hexrgb('#2c4a4d'), oben)
        c = mix(c, hexrgb('#c98a4a'), .8 * ramp(P[:, 1], -.10, -.17) * ramp(np.abs(P[:, 0]), .07, .05) * (1 - oben))
        kiel = ramp(np.abs(np.sin((np.abs(P[:, 0]) * 52 + P[:, 1] * 14))), .16, .04) * w['fluegel'] * ramp(P[:, 1], .00, .03)      # the gaps between the quills
        c = c * (1 + .22 * n)[:, None] * (.55 + .45 * i['ao'])[:, None] * (1 - .45 * kiel)[:, None]
        d = dict(color=c, rough=.55 + .1 * n, height=.0006 * n - .0012 * kiel, glow=np.zeros((len(P), 3), F))
        put(d, ramp(np.abs(P[:, 0]), .48, .60) * oben * .7, color=hexrgb('#0f1c20'))
        put(d, ramp(np.abs(P[:, 2] - .034 - .1 * (P[:, 1] + .222)), .010, .004) * ramp(P[:, 1], -.15, -.19) * (1 - w['horn']) * .8, color=hexrgb('#0e1719'))      # a dark band through the eye
        put(d, w['horn'], color=mix(hexrgb('#d99a3a'), hexrgb('#2c211a'), ramp(P[:, 1], -.295, -.315)), rough=.4)
        nl = np.min([np.linalg.norm((P - vec(s * .0095, -.256, .0325)) * vec(.6, .5, 1.6), axis=1) for s in (-1, 1)], 0)
        put(d, ramp(nl, .0035, .002), color=hexrgb('#1c120c'))
        m.malen(d, P, '#a8702a', breit=.0012)
        return d
    o = haut(b, 'Segler', 3800, lambda P: ramp(P[:, 1], -.17, -.20), m)
    bake(o, paint, 1024, b, ecke=.034)
    bones = {'rumpf': ((0, .12, 0), (0, -.13, .01), None), 'kopf': ((0, -.13, .012), (0, -.32, .015), 'rumpf'), 'kiefer': ((0, -.205, .020), (0, -.30, .004), 'kopf'), 'schwanz': ((0, .12, 0), (0, .40, 0), 'rumpf'), **au.bones()}
    for s, q in SEIT:
        bones['f1' + q], bones['f2' + q] = ((s * .03, -.03, .018), (s * .34, -.06, .018), 'rumpf'), ((s * .34, -.06, .018), (s * .74, 0, .018), 'f1' + q)
    rig = Rig('Segler_Rig', bones)
    f_ = federn(o, b, 420, 4, lambda P, N, w: (1 - w['horn']) * (1 - w['fluegel']) * (1 - w['schwanz']) * ramp(P[:, 1], -.205, -.17) * ramp(P[:, 1], .13, .08) * (np.abs(P[:, 0]) < .06), lambda P, r: (.020 + .022 * ramp(P[:, 1], -.18, -.05)) * (.8 + .4 * r.random(len(P))), lambda P, r: .012 + .008 * ramp(P[:, 1], -.18, -.05))
    fertig(o, b, rig, .012, au, [f_], m.fix)

    def flug(t, k=1.0):
        a = tau * t
        p = {'rumpf': ('turn', rot(X, .03 * sin(a)), V((0, 0, -.045 * k * sin(a)))), 'kopf': ('turn', rot(X, -.05 * k * sin(a))), 'schwanz': ('turn', rot(X, .12 * k * sin(a - .8)))}
        for s, q in SEIT:
            p['f1' + q] = ('turn', rot(Y, -s * (.12 + .62 * k * sin(a))) @ rot(X, .22 * k * cos(a)))
            p['f2' + q] = ('turn', rot(Y, -s * (-.05 + .55 * k * sin(a - .9))) @ rot(X, .30 * k * cos(a - .6)) @ rot(Z, s * .30 * k * max(0, -cos(a - .3))))
        return p

    def gleiten(t):
        p = flug(t, .06)
        for s, q in SEIT:
            p['f1' + q] = ('turn', rot(Y, -s * (.16 + .02 * sin(tau * t))))
            p['f2' + q] = ('turn', rot(Y, -s * (-.16 + .03 * sin(tau * t + 1))) @ rot(Z, -s * .10))
        return p
    rig.action('Fliegen', .52, lebt(rig, flug, .52, au, m, blinzeln=()), step=1)
    rig.action('Gleiten', 3, lebt(rig, gleiten, 3, au, m, lambda t: .22 * max(0, sin(tau * 4 * t)) * (t < .25)), step=3)      # it calls
    return rig, [o], dict(speed=8.0, height=.4), ((0, -.235, .026), .062)


# ---------------------------------------------------------------- Stelzer: reads the mud of the shore with a bent bill
def stelzer():
    b = Body(.0050)
    b.add(egg((0, .06, 1.02), (.110, .245, .125), turn(X, -.18)), 'skin', 'rumpf', .06)
    b.add(egg((0, -.05, 1.00), (.095, .130, .115)), 'skin', 'rumpf', .06)
    b.path([(0, -.14, 1.08, .066), (0, -.255, 1.21, .040), (0, -.25, 1.38, .029)], 'skin', 'hals1', .05)
    b.path([(0, -.25, 1.37, .029), (0, -.24, 1.50, .027), (0, -.285, 1.600, .031)], 'skin', 'hals2', .02)
    b.path([(0, -.285, 1.612, .036), (0, -.335, 1.622, .036), (0, -.372, 1.612, .025)], 'skin', 'kopf', .02, flat=((1, 0, 0), .85))
    b.path([(0, -.385, 1.617, .0155), (0, -.50, 1.598, .0095), (0, -.60, 1.545, .0070), (0, -.655, 1.470, .0040)], 'horn', 'kopf', .002, flat=((1, 0, 0), .8))
    b.path([(0, -.378, 1.595, .0110), (0, -.49, 1.5765, .0068), (0, -.587, 1.526, .0052), (0, -.640, 1.458, .0032)], 'horn', 'kiefer', .002, flat=((1, 0, 0), .8))
    m = Maul(b, (-.366, 1.6010), (-.395, 1.5965), .03, .0026, (0, -.325, 1.602), 1.25)
    m.zu = .022
    b.path([(0, -.29, 1.648, .010), (0, -.21, 1.695, .011), (0, -.12, 1.69, .008), (0, -.05, 1.645, .003)], 'schopf', 'kopf', .012)
    au = Augen(b, -.342, 1.630, .0105, vor=.36, blick=(.45, .0), iris='#d8a21c', pupille=(.46, .46), weit=.92, hoch=.80, tief=.72, lid='#5e2430', x1=.07, hoehle=.8, braue=.8)
    for s, q in SEIT:
        b.add(egg((s * .085, .12, 1.05), (.033, .29, .100), turn(X, -.20)), 'fluegel', 'rumpf', .02)
        b.path([(s * .05, .34, .98, .028), (s * .05, .50, .90, .014), (s * .04, .58, .84, .005)], 'fluegel', 'rumpf', .02)
    legs = {}
    for s, q in SEIT:
        hip, k, a = (s * .07, .08, .93), (s * .082, .17, .50), (s * .088, .06, .035)
        legs[q] = ('rumpf', hip, k, a, (s * .088, -.05, .01), .5 if s > 0 else 0, (0, 1, 0))
        b.path([(*hip, .050), (*(T_(hip) * .6 + T_(k) * .4), .025), (*k, .0125)], 'skin', q + '_1', .03)
        b.add(egg(k, (.0165, .018, .024)), 'bein', q + '_2', .008)
        b.path([(*k, .0145), (*(T_(k) * .5 + T_(a) * .5), .0092), (*a, .0105)], 'bein', q + '_2', .008)
        for e in (-.55, 0, .55):
            b.path([(*a, .011), (a[0] + sin(e) * .10, a[1] - cos(e) * .11, .010, .006)], 'bein', q + '_3', .004)
        b.path([(*a, .010), (a[0], a[1] + .06, .010, .005)], 'bein', q + '_3', .004)
    b.solve()

    def paint(P, N, i):
        w = i['tags']
        n = noise(P * vec(4, 1, 2.5), 22, 3)
        c = mix(hexrgb('#f4eee2'), hexrgb('#c9b9b4'), ramp(N[:, 2], .0, .7))
        c = c * (1 + .18 * n)[:, None] * (.55 + .45 * i['ao'])[:, None]
        d = dict(color=c, rough=.7, height=.0012 * n, glow=np.zeros((len(P), 3), F))
        put(d, w['fluegel'] * ramp(np.sin(P[:, 1] * 46 + P[:, 2] * 30 + 1.5 * noise(P, 20, 2)), -.2, .5) * .8, color=hexrgb('#5c4a5e') * (.5 + .5 * i['ao'])[:, None])
        put(d, w['fluegel'] * ramp(P[:, 1], .34, .44), color=hexrgb('#1d1a22'))
        put(d, np.maximum(w['schopf'], ramp(P[:, 2], 1.638, 1.652) * .9), color=hexrgb('#7c2f3c') * (1 + .5 * noise(P * vec(1, .2, 1), 80, 2))[:, None])
        put(d, ramp(np.abs(P[:, 2] - 1.627 - .2 * (P[:, 1] + .342)), .008, .003) * ramp(P[:, 1], -.31, -.35) * (1 - w['horn']) * .8, color=hexrgb('#3a1c24'))
        schuppe = np.sin(P[:, 2] * 330) * .5 + .5
        put(d, w['bein'], color=hexrgb('#d2705a') * (.72 + .3 * n + .16 * schuppe)[:, None], rough=.5, height=.0007 * schuppe)
        put(d, w['horn'], color=mix(hexrgb('#d2705a'), hexrgb('#241c1c'), ramp(P[:, 1], -.45, -.60)), rough=.35)
        nl = np.min([np.linalg.norm((P - vec(s * .0105, -.412, 1.617)) * vec(.5, .35, 1.6), axis=1) for s in (-1, 1)], 0)
        put(d, ramp(nl, .0042, .0025), color=hexrgb('#2b1511'))
        m.malen(d, P, '#8a4034', breit=.0015)
        return d
    o = haut(b, 'Stelzer', 5600, lambda P: ramp(P[:, 2], 1.55, 1.58), m)
    bake(o, paint, 1024, b, ecke=.034)
    bones = {'rumpf': ((0, .20, 1.0), (0, -.14, 1.07), None), 'hals1': ((0, -.14, 1.08), (0, -.25, 1.37), 'rumpf'), 'hals2': ((0, -.25, 1.37), (0, -.285, 1.60), 'hals1'), 'kopf': ((0, -.285, 1.61), (0, -.65, 1.5), 'hals2'), 'kiefer': ((0, -.325, 1.602), (0, -.62, 1.47), 'kopf'), **au.bones()}
    leg_bones(bones, legs)
    rig = Rig('Stelzer_Rig', bones)
    f_ = federn(o, b, 900, 4, lambda P, N, w: (1 - w['horn']) * (1 - w['bein']) * ramp(P[:, 2], .70, .80) * ramp(P[:, 2], 1.615, 1.59), lambda P, r: (.018 + .042 * ramp(P[:, 2], 1.30, 1.08) + .05 * ramp(P[:, 1], .20, .40)) * (.8 + .4 * r.random(len(P))), lambda P, r: .010 + .018 * ramp(P[:, 2], 1.30, 1.08), .10)
    schopf = haarbuesche(o, b, 60, 6, lambda P, N, w: w['schopf'], lambda P, r: .05 + .05 * r.random(len(P)), .006, lambda P, N: np.tile(T((0, 1., -.1)), (len(P), 1)), heben=.35, wurzel=.7)
    fertig(o, b, rig, .016, au, [f_, schopf], m.fix)

    def walk(t):
        a = 2 * tau * t                                        # the head stays behind and then catches up, once for every step
        vor = .5 - .5 * cos(a)
        p = {'rumpf': ('turn', rot(Y, .03 * sin(tau * t)), V((0, 0, .012 * sin(a)))), 'hals1': ('turn', rot(X, .16 - .30 * vor)), 'hals2': ('turn', rot(X, -.22 + .40 * vor)), 'kopf': ('turn', rot(X, .06 - .10 * vor))}
        return legs_pose(rig, p, legs, t, .50, .62, .17, .9)

    def picken(t):
        a = tau * t
        low = ramp(t, .06, .13) * (1 - ramp(t, .60, .70))
        st = max(0, sin(9 * a)) ** 3 * low
        p = {'rumpf': ('turn', rot(X, .60 * low + .06 * st)), 'hals1': ('turn', rot(X, 1.15 * low) @ rot(Z, .22 * sin(2 * a) * low)), 'hals2': ('turn', rot(X, .52 * low + .10 * st - .05) @ rot(Z, .4 * sin(2 * a + 1) * (1 - low))), 'kopf': ('turn', rot(X, .05 * low + .12 * st) @ rot(Z, .6 * sin(3 * a) * (1 - low)))}
        return legs_pose(rig, p, legs, t, 0, .66, 0, still=True)
    tu = taten(rig, au, m)
    tu('Gehen', 1.05, walk, 1)
    tu('Fressen', 8, picken, 2, lambda t: .10 * max(0, sin(9 * tau * t)) ** 3 * float(ramp(t, .1, .14) * (1 - ramp(t, .6, .66))) + .16 * max(0, sin(tau * 12 * t)) * float(ramp(t, .76, .78) * (1 - ramp(t, .84, .86))))
    return rig, [o], dict(speed=.50 / (.62 * 1.05), schritt=.50 / .62, height=1.7), ((0, -.40, 1.60), .13)


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:]
    kind = args[0]
    clean()
    rig, obs, info, kopf = globals()[kind.removesuffix('_b')]()
    info['tris'] = export(kind, [rig.o, *obs])
    clips = {s.name: s.strips[0].action_frame_end / 30 for s in rig.o.animation_data.nla_tracks}
    (HERE / 'modelle' / (kind + '.json')).write_text(json.dumps(dict(clips=clips, **{k: round(float(v), 4) for k, v in info.items()})))
    say(kind, info, clips)
    schlecht = bodenprobe(rig, obs[0], .004 * max(1, info['height'])) if kind != 'segler' else []
    if 'look' in args:
        bilder(kind, rig, obs, info['height'], *kopf, [(c, float(t)) for c, t in (a.split('@') for a in args[1:] if '@' in a)])
    assert not schlecht, ('feet in the ground', schlecht)
