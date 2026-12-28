"""Animals of the second planet.  Front is -Y, metres.  Like all that lives here each has two faces: a dark one for the sun and a pale one that it shows to its own kind.
tiere2.py -- <kind> [look]   -> modelle/<kind>.glb with clips, modelle/<kind>.json"""
import os
import sys
from math import cos, pi, sin, tau
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from fauna import *

T_ = np.array
B_ = sys.argv[-1].endswith('_b') or any(a.endswith('_b') for a in sys.argv)          # the second coat of the same animal: no herd wears one pattern
SEIT = (-1, 'l'), (1, 'r')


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
            b.path([(*a, r * .66), (a[0], a[1] - huf * .3, huf * .55, r * .80)], tag, m + q + '_3', r * .3)
            if knie > 1:                                       # heavy legs: knobs of bone at knee and ankle, slim between them
                w = 1 if kn[0] > 0 else -1
                b.add(egg((k[0], k[1] + w * r * .22, k[2]), (r * .98, r * 1.05, r * 1.35)), tag, m + q + '_1', r * .22)
                b.add(egg((a[0], a[1] - w * r * .10, a[2] + r * .1), (r * .86, r * .98, r * .95)), tag, m + q + '_2', r * .18)
            for e in (-1, 1):
                b.add(egg((a[0] + e * huf * .32, a[1] - huf * .55, huf * .34), (huf * .32, huf * .62, huf * .38)), 'horn', m + q + '_3', .01)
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
    b = Body(.0095)
    b.add(egg((0, -.40, 1.08), (.27, .40, .36)), 'skin', 'brust', .14)
    b.add(egg((0, -.30, 1.30), (.13, .34, .20)), 'skin', 'brust', .14)
    b.add(egg((0, .12, 1.05), (.29, .50, .34)), 'skin', 'mitte', .14)
    b.add(egg((0, .58, 1.10), (.25, .34, .32)), 'skin', 'becken', .14)
    b.path([(0, -.62, 1.22, .185), (0, -.86, 1.42, .130), (0, -1.02, 1.62, .105)], 'skin', 'hals', .09)
    b.path([(0, -1.00, 1.64, .115), (0, -1.16, 1.63, .100), (0, -1.33, 1.55, .070), (0, -1.45, 1.49, .058)], 'skin', 'kopf', .05)
    b.path([(0, -1.44, 1.50, .056), (0, -1.53, 1.42, .046), (0, -1.56, 1.32, .036)], 'skin', 'nase', .03)       # a soft short trunk
    for s, q in SEIT:
        b.path([(s * .27 * sin(a), -1.02 + .10 * (1 - cos(a)), 2.00 - .27 * cos(a), .026 * (1 - .55 * a / 2.95) + .004) for a in np.linspace(.18, 2.95, 12)], 'horn', 'kopf', .006, n=3)
        b.path([(s * .075, -.98, 1.70, .035), (s * .20, -.94, 1.72, .045), (s * .33, -.90, 1.66, .034), (s * .42, -.88, 1.58, .012)], 'ohr', 'ohr' + q, .02)
    augen(b, 'kopf', ((.082, -1.18, 1.655, .021),))
    b.path([(0, .86, 1.16, .055), (0, 1.02, 1.04, .036), (0, 1.10, .84, .024), (0, 1.12, .62, .050), (0, 1.13, .48, .012)], 'schweif', 'schwanz', .04)
    legs = beine(b, dict(v=('brust', .145, -.42, .98, (.03, .56), (-.01, .12), 0, .02), h=('becken', .145, .62, 1.00, (-.10, .62), (.08, .15), .55, .02)), .066, .075)
    b.warp(lambda p, n: .006 * noise(p, 6, 3))
    b.solve()

    def paint(P, N, i):
        w = i['tags']
        m = fell(P, N, i, *((hexrgb('#74503a'), hexrgb('#e6d8c0'), hexrgb('#452c20')) if B_ else (hexrgb('#8f6340'), hexrgb('#f0e2c8'), hexrgb('#5d3b26'))))
        flanke = ramp(np.abs(N[:, 0]), .3, .8) * ramp(P[:, 2], .72, .95) * ramp(P[:, 1], -.75, -.45)
        r = np.linalg.norm((P[:, 1:] - (vec(-.12, 1.16) if B_ else vec(.10, 1.08))) * (vec(.8, 1.3) if B_ else vec(1, 1.15)), axis=1) + (.10 if B_ else .06) * noise(P + 7 * B_, 4, 2) * (1 + .5 * np.sign(P[:, 0]))
        put(m, flanke * ramp(np.sin(r * (27 if B_ else 34) + 1.5 * B_), .15, .75) * ramp(r, .80, .45) * .85, color=hexrgb('#f3e6cb') * (.5 + .5 * i['ao'])[:, None])   # pale rings on the flanks, wide apart like rings on water
        put(m, ramp(P[:, 2], .60, .30) * .75, color=hexrgb('#3b2a20') * (.5 + .5 * i['ao'])[:, None])
        put(m, ramp(N[:, 2], .5, .9) * ramp(np.abs(P[:, 0]), .07, .03) * ramp(P[:, 1], -1.0, -.8), color=hexrgb('#3a271b'))
        put(m, w['schweif'] * ramp(P[:, 2], .80, .66), color=hexrgb('#f5ead6'))
        put(m, w['ohr'] * ramp(-N[:, 1], .1, .6), color=hexrgb('#d9a08c'))
        put(m, w['horn'], **horn(P, i, hexrgb('#e9dcc0'), hexrgb('#6a5442'), (0, .2, 1), 24, .0016))
        put(m, ramp(P[:, 1], -1.40, -1.52) * .8, color=hexrgb('#4c3a34'), rough=.45)
        put(m, w['lid'], color=hexrgb('#24180f'), rough=.5)
        eyes(m, w['eye'])
        return m
    o = b.light('Sanftling', 9000)
    bake(o, paint, 2048, b)
    bones = {'becken': ((0, .62, 1.08), (0, .90, 1.10), None), 'mitte': ((0, .50, 1.08), (0, -.02, 1.10), 'becken'), 'brust': ((0, -.02, 1.10), (0, -.60, 1.20), 'mitte'), 'hals': ((0, -.60, 1.22), (0, -1.00, 1.62), 'brust'),
             'kopf': ((0, -1.00, 1.64), (0, -1.42, 1.52), 'hals'), 'nase': ((0, -1.44, 1.50), (0, -1.56, 1.32), 'kopf'), 'ohrl': ((-.08, -.98, 1.70), (-.42, -.88, 1.58), 'kopf'), 'ohrr': ((.08, -.98, 1.70), (.42, -.88, 1.58), 'kopf'), 'schwanz': ((0, .86, 1.16), (0, 1.12, .60), 'becken')}
    leg_bones(bones, legs)
    rig = Rig('Sanftling_Rig', bones)
    rig.bind(o, b, .03)

    def fressen(t):
        """The neck goes down in one long bow, the nose picks here and there, then a look around."""
        a = tau * t
        low = ramp(t, .03, .16) * (1 - ramp(t, .74, .88))
        p = {'brust': ('turn', rot(X, .16 * low)), 'hals': ('turn', rot(X, 1.32 * low) @ rot(Z, .22 * sin(2 * a) * low + .35 * sin(3 * a) * (1 - low) * .5)), 'kopf': ('turn', rot(X, .10 * low + .05 * sin(14 * a)) @ rot(Z, .25 * sin(3 * a) * (1 - low))),
             'nase': ('turn', rot(X, .5 * sin(16 * a) * low - .2)), 'schwanz': ('turn', rot(Z, .5 * sin(7 * a) * ramp(np.sin(2 * a), 0, .6))),
             'ohrl': ('turn', rot(Z, .4 * max(0, sin(9 * a)) ** 6)), 'ohrr': ('turn', rot(Z, -.4 * max(0, sin(11 * a + 1)) ** 6))}
        return legs_pose(rig, p, legs, t, 0, .66, 0, still=True)

    def wachen(t):
        """In the shadow: head high, ears out, a slow breath."""
        a = tau * t
        p = {'mitte': ('turn', rot(X, .012 * sin(2 * a))), 'hals': ('turn', rot(X, -.22 + .03 * sin(2 * a)) @ rot(Z, .15 * sin(a))), 'kopf': ('turn', rot(X, .12) @ rot(Z, .2 * sin(a - .5))), 'ohrl': ('turn', rot(Z, .35)), 'ohrr': ('turn', rot(Z, -.35)), 'schwanz': ('turn', rot(Z, .06 * sin(a)))}
        return legs_pose(rig, p, legs, t, 0, .66, 0, still=True)
    rig.action('Gehen', 1.24, gang(rig, legs, .74, .62, .14, .014, ('hals', 'kopf')))
    rig.action('Fressen', 9, fressen, step=3)
    rig.action('Wachen', 6, wachen, step=6)
    return rig, [o], dict(speed=.74 / (.62 * 1.24), schritt=.74 / .62, height=2.25)


# ---------------------------------------------------------------- Wolkenhals: as high as the trees, with a garden on its back
def wolkenhals():
    b = Body(.036)
    b.add(egg((0, -.95, 5.05), (.82, 1.05, 1.02)), 'skin', 'brust', .5)
    b.add(egg((0, .10, 4.95), (.90, 1.35, 1.00)), 'skin', 'mitte', .5)
    b.add(egg((0, 1.25, 4.70), (.74, .90, .88)), 'skin', 'becken', .5)
    b.path([(0, -1.50, 5.30, .66), (0, -2.30, 5.75, .50), (0, -2.75, 6.55, .40), (0, -2.62, 7.45, .33)], 'skin', 'hals1', .3)          # the neck of a swan, not of a mast
    b.path([(0, -2.62, 7.40, .33), (0, -2.42, 8.25, .285), (0, -2.45, 8.95, .26), (0, -2.72, 9.38, .27)], 'skin', 'hals2', .15)
    b.path([(0, -2.70, 9.38, .30), (0, -3.05, 9.46, .33), (0, -3.45, 9.30, .25), (0, -3.78, 9.02, .17), (0, -3.95, 8.62, .125), (0, -3.98, 8.22, .10), (0, -4.08, 7.96, .085)], 'skin', 'kopf', .12)      # a long soft lip
    for s, q in SEIT:
        b.path([(s * .24, -2.72, 9.58, .08), (s * .55, -2.55, 9.66, .16), (s * .88, -2.38, 9.38, .15), (s * 1.08, -2.28, 8.98, .09), (s * 1.12, -2.24, 8.66, .03)], 'ohr', 'ohr' + q, .05)
    for k, (y, z, l) in enumerate(((-2.34, 5.32, 1.0), (-2.72, 5.62, 1.25), (-2.98, 6.02, 1.3), (-3.10, 6.48, 1.1), (-3.06, 6.95, .9), (-2.92, 7.40, .7))):          # lichens hang from the throat
        for x in (-.16, .02, .17):
            f = l * (.75 + .25 * sin(k * 2.3 + x * 19))
            b.path([(x, y + .18, z + .05, .07), (x * 1.2, y, z - f * .5, .055), (x * 1.1, y + .05 * sin(k + x * 9), z - f, .014)], 'bart', 'hals1', .05)
    augen(b, 'kopf', ((.275, -3.12, 9.52, .058),), .05)
    b.path([(0, 2.05, 4.85, .20), (0, 2.45, 4.20, .11), (0, 2.55, 3.30, .07), (0, 2.58, 2.70, .13), (0, 2.60, 2.35, .03)], 'schweif', 'schwanz', .12)
    legs = beine(b, dict(v=('brust', .50, -.95, 4.50, (.10, 2.45), (-.02, .42), 0, .05), h=('becken', .46, 1.25, 4.40, (-.32, 2.60), (.22, .55), .10, .05)), .27, .34, knie=1.35)
    for k, (x, y, r) in enumerate(((.1, -1.15, .5), (-.38, -.35, .55), (.36, .05, .6), (-.1, .55, .62), (.28, 1.05, .5), (-.3, 1.35, .45), (0, -.45, .6))):                     # the garden on its back
        b.add(egg((x, y, 5.90 - .23 * (y - .1) ** 2 - .32 * x * x), (r * .9, r * 1.05, .17)), 'moos', 'mitte' if abs(y) < .7 else 'brust' if y < 0 else 'becken', .2)
    b.warp(lambda p, n: .012 * noise(p, .8, 2))
    b.solve()

    def paint(P, N, i):
        w = i['tags']
        m = fell(P * vec(1, 1, .6), N, i, hexrgb('#56646e'), hexrgb('#d9d6c8'), hexrgb('#2f3b46'), 24, .9)
        haar = noise(P * vec(9, 5, .9), 3.2, 3)                  # long hair hangs down its sides and its neck in strands
        lang = ramp(P[:, 2], 3.4, 4.6)
        m['color'] = m['color'] * (1 + .55 * haar * lang)[:, None]
        m['height'] = m['height'] + .010 * haar * lang
        bogen = np.abs(np.sin((4.1 if B_ else 5.2) * np.sqrt((P[:, 1] + .2) ** 2 * .8 + (P[:, 2] - 6.9) ** 2) + .8 * noise(P + 5 * B_, 1.3, 3)))                 # pale arcs as rain draws them on a slope
        put(m, ramp(bogen, .80, .97) * ramp(P[:, 2], 3.2, 4.4) * .8, color=hexrgb('#e4dfca') * (.45 + .55 * i['ao'])[:, None])
        put(m, w['bart'], color=mix(hexrgb('#7f9a6a'), hexrgb('#c6cfa2'), .5 + noise(P * vec(6, 6, .8), 5, 3)) * (.35 + .65 * i['ao'])[:, None], rough=.95, height=.012 * noise(P * vec(8, 8, .7), 5, 3))
        put(m, ramp(P[:, 2], 2.2, .6) * .65, color=hexrgb('#4a4236') * (.5 + .5 * i['ao'])[:, None])
        gr = np.maximum(w['moos'], ramp(N[:, 2] + .5 * noise(P, 2.2, 3), .72, 1.0) * ramp(P[:, 1], -2.4, -1.8) * ramp(P[:, 2], 3.6, 4.4) * .9)
        put(m, gr, color=mix(hexrgb('#5f7a2b'), hexrgb('#a9b84a'), .5 + noise(P, 5, 3)) * (.45 + .55 * i['ao'])[:, None] * (1 + .5 * noise(P, 22, 2))[:, None], rough=.95, height=.014 * noise(P, 16, 3))
        put(m, w['horn'], color=hexrgb('#3b3026'), rough=.7)
        put(m, w['ohr'] * ramp(-N[:, 1], .1, .6), color=hexrgb('#c98f86'))
        put(m, w['lid'], color=hexrgb('#20201a'), rough=.5)
        eyes(m, w['eye'])
        return m
    o = b.light('Wolkenhals', 13000)
    bake(o, paint, 2048, b)
    bones = {'becken': ((0, 1.35, 4.8), (0, 2.0, 4.85), None), 'mitte': ((0, 1.1, 4.95), (0, -.3, 5.1), 'becken'), 'brust': ((0, -.3, 5.1), (0, -1.5, 5.4), 'mitte'), 'hals1': ((0, -1.5, 5.4), (0, -2.45, 7.42), 'brust'), 'hals2': ((0, -2.45, 7.42), (0, -2.75, 9.38), 'hals1'),
             'kopf': ((0, -2.72, 9.40), (0, -3.7, 9.3), 'hals2'), 'ohrl': ((-.2, -2.75, 9.55), (-1.0, -2.4, 9.4), 'kopf'), 'ohrr': ((.2, -2.75, 9.55), (1.0, -2.4, 9.4), 'kopf'), 'schwanz': ((0, 2.05, 4.85), (0, 2.58, 2.6), 'becken')}
    leg_bones(bones, legs)
    rig = Rig('Wolkenhals_Rig', bones)
    rig.bind(o, b, .10)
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
    rig.action('Gehen', 3.7, walk0, step=3)
    rig.action('Fressen', 15, aesen, step=5)
    return rig, [o], dict(speed=2.35 / (.67 * 3.7), schritt=2.35 / .67, height=10.2)


# ---------------------------------------------------------------- Huepfer: two long legs, a tail with a tuft for balance, ears like leaves
def huepfer():
    b = Body(.0048)
    b.add(egg((0, .02, .33), (.105, .17, .115), turn(X, -.45)), 'skin', 'rumpf', .05)
    b.add(egg((0, -.12, .43), (.070, .10, .080)), 'skin', 'rumpf', .05)
    b.path([(0, -.17, .50, .066), (0, -.23, .53, .062), (0, -.31, .505, .034), (0, -.350, .492, .018)], 'skin', 'kopf', .03)
    for s, q in SEIT:
        b.path([(s * .03, -.19, .57, .018), (s * .055, -.17, .66, .032), (s * .075, -.13, .75, .030), (s * .085, -.10, .82, .008)], 'ohr', 'ohr' + q, .012)
        b.path([(s * .055, -.15, .40, .022), (s * .062, -.20, .34, .015), (s * .055, -.24, .35, .012)], 'skin', 'rumpf', .012)
    augen(b, 'kopf', ((.043, -.243, .551, .0205),), .005)
    b.path([(0, .16, .27, .045), (0, .30, .24, .026), (0, .44, .28, .018)], 'skin', 'schwanz1', .03)
    b.path([(0, .44, .28, .018), (0, .55, .36, .022), (0, .63, .46, .046), (0, .67, .55, .010)], 'schweif', 'schwanz2', .015)
    legs = {}
    for s, q in SEIT:
        hip, k, a = (s * .075, .06, .30), (s * .105, -.07, .19), (s * .105, .10, .065)
        legs[q] = ('rumpf', hip, k, a, (s * .105, -.03, .015), 0, (0, -1, 0))
        b.path([(*hip, .072), (*(T_(hip) * .5 + T_(k) * .5), .058), (*k, .036)], 'skin', q + '_1', .03)
        b.path([(*k, .034), (*a, .020)], 'skin', q + '_2', .012)
        b.path([(*a, .021), (s * .105, .02, .022, .020), (s * .108, -.075, .018, .020)], 'skin', q + '_3', .010)
    b.warp(lambda p, n: .003 * noise(p, 14, 2))
    b.solve()

    def paint(P, N, i):
        w = i['tags']
        m = fell(P, N, i, hexrgb('#9a7a45'), hexrgb('#f2e9d2'), hexrgb('#5b4526'), 120, .30)
        put(m, ramp(np.sin(P[:, 1] * 62 + 2.5 * noise(P, 9, 2)), .35, .85) * ramp(N[:, 2], .0, .5) * ramp(P[:, 1], -.12, -.02) * .75, color=hexrgb('#4a3520') * (.5 + .5 * i['ao'])[:, None])
        put(m, w['ohr'] * ramp(-N[:, 1], .0, .5), color=hexrgb('#e8a98f'))
        put(m, w['ohr'] * ramp(P[:, 2], .74, .79), color=hexrgb('#33251a'))
        put(m, w['schweif'] * ramp(P[:, 2], .36, .42), color=hexrgb('#fbf5e6'))
        put(m, ramp(P[:, 1], -.350, -.358), color=hexrgb('#2c1d18'), rough=.4)
        ring = np.min([np.linalg.norm(P - T_((s * .058, -.247, .553)), axis=1) for s in (-1, 1)], 0)                   # a pale ring round the eye: that is what one sees of its face from afar
        put(m, ramp(ring, .044, .036) * .85, color=hexrgb('#f6ead0'))
        put(m, ramp(ring, .0295, .027), color=hexrgb('#2a1c10'), rough=.5)
        eyes(m, ramp(ring, .0265, .025))
        return m
    o = b.light('Huepfer', 5200)
    bake(o, paint, 1024, b)
    bones = {'rumpf': ((0, .16, .28), (0, -.14, .44), None), 'kopf': ((0, -.17, .50), (0, -.34, .50), 'rumpf'), 'ohrl': ((-.03, -.19, .57), (-.085, -.10, .82), 'kopf'), 'ohrr': ((.03, -.19, .57), (.085, -.10, .82), 'kopf'),
             'schwanz1': ((0, .16, .27), (0, .44, .28), 'rumpf'), 'schwanz2': ((0, .44, .28), (0, .67, .54), 'schwanz1')}
    for q, (par, hip, k, a, toe, *_) in legs.items():
        bones[q + '_1'], bones[q + '_2'], bones[q + '_3'] = (hip, k, par), (k, a, q + '_1'), (a, toe, q + '_2')
    rig = Rig('Huepfer_Rig', bones)
    rig.bind(o, b, .014)

    def sprung(t):
        """0-.22 gather and push, .22-.78 in the air, then land.  The viewer carries the whole body along the arc, the feet here only leave the ground when it does."""
        luft = ramp(t, .20, .30) * (1 - ramp(t, .72, .80))
        duck = np.exp(-((t - .10) / .07) ** 2) + .9 * np.exp(-((t - .87) / .07) ** 2)
        p = {'rumpf': ('turn', rot(X, .34 * luft * (1 - 2 * t) * -1 + .15 * duck), V((0, 0, -.075 * duck + .02 * luft))), 'kopf': ('turn', rot(X, -.25 * luft * (2 * t - 1) - .1 * duck)),
             'schwanz1': ('turn', rot(X, .55 * luft * cos(pi * t) - .25 * duck)), 'schwanz2': ('turn', rot(X, .6 * luft * cos(pi * t + .5))), 'ohrl': ('turn', rot(X, -1.0 * luft)), 'ohrr': ('turn', rot(X, -1.0 * luft))}
        D = rig.motions(p)
        for q, (par, hip, k, a, toe, ph, pole) in legs.items():
            hip, k, a = V(hip), V(k), V(a)
            h1 = D[par] @ hip
            zurueck = .16 * ramp(t, .16, .30) * (1 - ramp(t, .36, .52)) - .11 * ramp(t, .48, .64) * (1 - ramp(t, .80, .92))
            a1 = a + V((0, zurueck, .055 * luft * sin(pi * min(1, max(0, (t - .2) / .6)))))
            k1 = knee(h1, a1, (k - hip).length, (a - k).length, pole)
            p[q + '_1'], p[q + '_2'] = ('set', aim(hip, k, h1, k1)), ('set', aim(k, a, k1, a1))
            p[q + '_3'] = ('set', Matrix.Translation(a1) @ rot(X, .9 * zurueck / .16 if zurueck > 0 else 2.0 * zurueck).to_matrix().to_4x4() @ Matrix.Translation(-a))
        return p

    def lauern(t):
        a = tau * t
        auf = ramp(t, .10, .16) * (1 - ramp(t, .46, .52))
        p = {'rumpf': ('turn', rot(X, -.30 * auf + .35 * (1 - auf) * ramp(np.sin(a * 1 - 2.2), .1, .5)), V((0, 0, .02 * auf))), 'kopf': ('turn', rot(Z, .7 * sin(2 * a) * auf) @ rot(X, .1 * sin(24 * a) * (1 - auf))),
             'ohrl': ('turn', rot(Y, .5 * max(0, sin(6 * a)) ** 4)), 'ohrr': ('turn', rot(Y, -.5 * max(0, sin(7 * a + 1)) ** 4)), 'schwanz1': ('turn', rot(Z, .25 * sin(2 * a))), 'schwanz2': ('turn', rot(Z, .5 * sin(2 * a - .8)))}
        return legs_pose(rig, p, legs, t, 0, .66, 0, still=True)
    rig.action('Springen', .62, sprung, step=1)
    rig.action('Fressen', 5, lauern, step=3)
    return rig, [o], dict(speed=2.4, schritt=1.5, height=.82)


def fluegel(b, s, q, y, z, l, tiefe, dick, tag='fluegel'):
    """A wing of two parts, flat eggs one behind the other so that the edge comes out as feathers"""
    b.path([(s * .03, y - tiefe * .18, z, dick * 2.2), (s * l * .42, y - tiefe * .32, z, dick * 1.6), (s * l * .98, y + tiefe * .10, z, dick * .7)], tag, 'f1' + q, dick)
    for k in range(4):
        t = (k + .5) / 4
        b.add(egg((s * l * .46 * t, y + tiefe * .16, z), (l * .10, tiefe * .52, dick), turn(Z, -s * .10 * t)), tag, 'f1' + q, dick * .8)
    for k in range(7):
        t = (k + .5) / 7
        b.add(egg((s * l * (.46 + .50 * t), y + tiefe * (.12 + .12 * t), z), (l * .060, tiefe * (.52 - .16 * t), dick * .8), turn(Z, -s * (.15 + .85 * t))), tag, 'f2' + q, dick * .6)


# ---------------------------------------------------------------- Segler: dark above, silver below; a flock that turns flashes like a shoal
def segler():
    b = Body(.0046)
    b.add(egg((0, 0, 0), (.062, .17, .058)), 'skin', 'rumpf', .03)
    b.path([(0, -.13, .012, .044), (0, -.20, .026, .040), (0, -.245, .026, .032)], 'skin', 'kopf', .02)
    b.path([(0, -.265, .024, .018), (0, -.31, .014, .009), (0, -.335, .002, .003)], 'horn', 'kopf', .008)
    augen(b, 'kopf', ((.029, -.232, .036, .0085),), .006)
    for s, q in SEIT:
        fluegel(b, s, q, -.02, .018, .74, .19, .0078)
        b.path([(s * .012, .13, .0, .016), (s * .05, .27, .0, .010), (s * .10, .40, .0, .004)], 'schwanz', 'schwanz', .01)     # a forked tail
        b.add(egg((s * .035, .24, 0), (.022, .12, .006), turn(Z, -s * .28)), 'schwanz', 'schwanz', .006)
    b.solve()

    def paint(P, N, i):
        w = i['tags']
        oben = ramp(N[:, 2], -.25, .25)
        n = noise(P * vec(5, 1, 3), 26, 3)
        c = mix(hexrgb('#f3efe6'), hexrgb('#2c4a4d'), oben)
        c = mix(c, hexrgb('#c98a4a'), .8 * ramp(P[:, 1], -.10, -.17) * ramp(np.abs(P[:, 0]), .07, .05) * (1 - oben))
        c = c * (1 + .22 * n)[:, None] * (.55 + .45 * i['ao'])[:, None]
        m = dict(color=c, rough=.55 + .1 * n, height=.0006 * n, glow=np.zeros((len(P), 3), F))
        put(m, ramp(np.abs(P[:, 0]), .48, .60) * oben * .7, color=hexrgb('#0f1c20'))
        put(m, w['horn'], color=hexrgb('#d99a3a'), rough=.4)
        put(m, w['lid'], color=hexrgb('#111111'))
        eyes(m, w['eye'])
        return m
    o = b.light('Segler', 3400)
    bake(o, paint, 1024, b)
    bones = {'rumpf': ((0, .12, 0), (0, -.13, .01), None), 'kopf': ((0, -.13, .012), (0, -.33, .01), 'rumpf'), 'schwanz': ((0, .12, 0), (0, .40, 0), 'rumpf')}
    for s, q in SEIT:
        bones['f1' + q], bones['f2' + q] = ((s * .03, -.03, .018), (s * .34, -.06, .018), 'rumpf'), ((s * .34, -.06, .018), (s * .74, 0, .018), 'f1' + q)
    rig = Rig('Segler_Rig', bones)
    rig.bind(o, b, .012)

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
    rig.action('Fliegen', .52, flug, step=1)
    rig.action('Gleiten', 3, gleiten, step=6)
    return rig, [o], dict(speed=8.0, height=.4)


# ---------------------------------------------------------------- Stelzer: reads the mud of the shore with a bent bill
def stelzer():
    b = Body(.0066)
    b.add(egg((0, .06, 1.02), (.125, .26, .140), turn(X, -.18)), 'skin', 'rumpf', .06)
    b.path([(0, -.14, 1.08, .075), (0, -.26, 1.22, .046), (0, -.25, 1.38, .036)], 'skin', 'hals1', .05)
    b.path([(0, -.25, 1.37, .036), (0, -.24, 1.50, .034), (0, -.30, 1.60, .038)], 'skin', 'hals2', .02)
    b.path([(0, -.29, 1.61, .042), (0, -.35, 1.62, .040), (0, -.39, 1.61, .028)], 'skin', 'kopf', .02)
    b.path([(0, -.40, 1.612, .018), (0, -.52, 1.590, .012), (0, -.62, 1.530, .009), (0, -.67, 1.450, .004)], 'horn', 'kopf', .006)
    b.path([(0, -.30, 1.655, .012), (0, -.22, 1.70, .013), (0, -.12, 1.69, .010), (0, -.05, 1.64, .004)], 'schopf', 'kopf', .012)
    augen(b, 'kopf', ((.030, -.355, 1.632, .0100),), .006)
    for s, q in SEIT:
        b.add(egg((s * .095, .12, 1.05), (.035, .30, .105), turn(X, -.20)), 'fluegel', 'rumpf', .03)
        b.path([(s * .05, .34, .98, .03), (s * .05, .50, .90, .016), (s * .04, .58, .84, .005)], 'fluegel', 'rumpf', .02)
    legs = {}
    for s, q in SEIT:
        hip, k, a = (s * .07, .08, .93), (s * .082, .17, .50), (s * .088, .06, .035)
        legs[q] = ('rumpf', hip, k, a, (s * .088, -.05, .01), .5 if s > 0 else 0, (0, 1, 0))
        b.path([(*hip, .055), (*(T_(hip) * .6 + T_(k) * .4), .030), (*k, .016)], 'skin', q + '_1', .03)
        b.path([(*k, .019), (*(T_(k) * .5 + T_(a) * .5), .011), (*a, .012)], 'bein', q + '_2', .008)
        for e in (-.55, 0, .55):
            b.path([(*a, .011), (a[0] + sin(e) * .10, a[1] - cos(e) * .11, .010, .006)], 'bein', q + '_3', .004)
        b.path([(*a, .010), (a[0], a[1] + .06, .010, .005)], 'bein', q + '_3', .004)
    b.solve()

    def paint(P, N, i):
        w = i['tags']
        n = noise(P * vec(4, 1, 2.5), 22, 3)
        c = mix(hexrgb('#f4eee2'), hexrgb('#c9b9b4'), ramp(N[:, 2], .0, .7))
        c = c * (1 + .18 * n)[:, None] * (.55 + .45 * i['ao'])[:, None]
        m = dict(color=c, rough=.7, height=.0012 * n, glow=np.zeros((len(P), 3), F))
        put(m, w['fluegel'] * ramp(np.sin(P[:, 1] * 46 + P[:, 2] * 30), -.2, .5) * .8, color=hexrgb('#5c4a5e') * (.5 + .5 * i['ao'])[:, None])
        put(m, w['fluegel'] * ramp(P[:, 1], .34, .44), color=hexrgb('#1d1a22'))
        put(m, np.maximum(w['schopf'], ramp(P[:, 2], 1.64, 1.655) * .9), color=hexrgb('#7c2f3c'))
        put(m, w['bein'], color=hexrgb('#d2705a') * (.7 + .3 * n)[:, None], rough=.5)
        put(m, w['horn'], color=mix(hexrgb('#d2705a'), hexrgb('#241c1c'), ramp(P[:, 1], -.45, -.62)), rough=.4)
        put(m, w['lid'], color=hexrgb('#7c2f3c'))
        eyes(m, w['eye'])
        return m
    o = b.light('Stelzer', 5000)
    bake(o, paint, 1024, b)
    bones = {'rumpf': ((0, .20, 1.0), (0, -.14, 1.07), None), 'hals1': ((0, -.14, 1.08), (0, -.25, 1.37), 'rumpf'), 'hals2': ((0, -.25, 1.37), (0, -.29, 1.60), 'hals1'), 'kopf': ((0, -.29, 1.61), (0, -.66, 1.5), 'hals2')}
    leg_bones(bones, legs)
    rig = Rig('Stelzer_Rig', bones)
    rig.bind(o, b, .016)

    def walk(t):
        a = 2 * tau * t                                        # the head stays behind and then catches up, once for every step
        vor = .5 - .5 * cos(a) if (2 * t) % 1 < .5 else .5 - .5 * cos(a)
        p = {'rumpf': ('turn', rot(Y, .03 * sin(tau * t)), V((0, 0, .012 * sin(a)))), 'hals1': ('turn', rot(X, .16 - .30 * vor)), 'hals2': ('turn', rot(X, -.22 + .40 * vor)), 'kopf': ('turn', rot(X, .06 - .10 * vor))}
        return legs_pose(rig, p, legs, t, .50, .62, .17, .9)

    def picken(t):
        a = tau * t
        low = ramp(t, .06, .13) * (1 - ramp(t, .60, .70))
        st = max(0, sin(9 * a)) ** 3 * low
        p = {'rumpf': ('turn', rot(X, .60 * low + .06 * st)), 'hals1': ('turn', rot(X, 1.15 * low) @ rot(Z, .22 * sin(2 * a) * low)), 'hals2': ('turn', rot(X, .52 * low + .10 * st - .05) @ rot(Z, .4 * sin(2 * a + 1) * (1 - low))), 'kopf': ('turn', rot(X, .05 * low + .12 * st) @ rot(Z, .6 * sin(3 * a) * (1 - low)))}
        return legs_pose(rig, p, legs, t, 0, .66, 0, still=True)
    rig.action('Gehen', 1.05, walk, step=1)
    rig.action('Fressen', 8, picken, step=2)
    return rig, [o], dict(speed=.50 / (.62 * 1.05), schritt=.50 / .62, height=1.7)


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:]
    kind = args[0]
    clean()
    rig, obs, info = globals()[kind.removesuffix('_b')]()
    info['tris'] = export(kind, [rig.o, *obs])
    clips = {s.name: s.strips[0].action_frame_end / 30 for s in rig.o.animation_data.nla_tracks}
    (HERE / 'modelle' / (kind + '.json')).write_text(json.dumps(dict(clips=clips, **{k: round(float(v), 4) for k, v in info.items()})))
    say(kind, info, clips)
    if 'look' in args:
        H = info['height']
        look(kind, (-H * 1.25, -H * 1.5, H * .75), (0, 0, H * .5 if H > .5 else 0), (480, 480), 40, 12, threads=int(os.environ.get('T', 5)))
