"""The player: a settler in a modern field suit, plus gloves and tools for the first-person view.  Front is -Y, metres.

Colours follow the machines: white shells, graphite, oxide red, one green light ring."""
import sys
from math import cos, pi, sin, tau
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from koerper import *
from fauna import GLOW, X, Y, Z, leg_bones, rot

PALETTE = {'a': dict(schale='#d6d8d2', akzent='#9a2f1f', stoff='#2f363a', gurt='#4b4a41')}
N3 = lambda *a: np.array(a, float)


FINGER = {                                                       # knuckle (towards the thumb, forward, up), fan in degrees, phalanges, radii
    'z': ((.0305, .0920, .0020), 5.5, (.043, .026, .0165), (.0108, .0099, .0090, .0080)),
    'm': ((.0095, .0965, .0055), 1.0, (.047, .029, .0175), (.0110, .0101, .0092, .0082)),
    'r': ((-.0115, .0910, .0035), -3.5, (.043, .027, .0170), (.0104, .0096, .0087, .0077)),
    'k': ((-.0310, .0800, -.0015), -10.0, (.034, .020, .0150), (.0092, .0084, .0076, .0068))}
DAUMEN = ((.0245, .0230, -.0085), (.045, .034, .0225), (.0140, .0126, .0112, .0092))
# joint angles (knuckle, middle, end), extra fan; the thumb as directions of its three bones (towards thumb side, forward, up)
POSEN = {
    'ruhe': dict(z=(22, 26, 14, 0), m=(25, 30, 16, 0), r=(28, 33, 17, 0), k=(30, 34, 18, 0), d=((.55, .76, -.34), (.30, .90, -.32), (.12, .95, -.28))),
    'locker': dict(z=(28, 34, 18, 0), m=(36, 42, 22, 0), r=(43, 48, 25, 0), k=(48, 50, 27, 2), d=((.42, .80, -.42), (.16, .92, -.36), (.00, .95, -.32))),
    'offen': dict(z=(4, 9, 5, 3), m=(5, 10, 5, 0), r=(6, 11, 6, -2), k=(7, 12, 7, -5), d=((.74, .64, -.22), (.62, .77, -.16), (.55, .83, -.08))),
    'flach': dict(z=(7, 7, 4, -4), m=(8, 8, 4, 0), r=(8, 8, 4, 2.5), k=(9, 10, 5, 7), d=((.50, .82, -.28), (.24, .95, -.20), (.06, .99, -.12))),
    'griff': dict(z=(62, 78, 44, -4), m=(66, 80, 46, -1), r=(70, 80, 46, 2.5), k=(74, 76, 44, 7), d=((.34, .66, -.67), (-.24, .60, -.76), (-.66, .62, -.42))),
    'fest': dict(z=(66, 82, 48, -4), m=(70, 84, 50, -1), r=(74, 84, 50, 2.5), k=(78, 80, 48, 7), d=((.32, .64, -.70), (-.30, .56, -.77), (-.72, .56, -.40))),
    'stuetze': dict(z=(34, 48, 26, 0), m=(38, 52, 28, 0), r=(41, 52, 28, 0), k=(43, 50, 28, 1), d=((.62, .58, -.53), (.30, .72, -.62), (-.08, .80, -.60))),
    'zeigen': dict(z=(6, 8, 5, 0), m=(68, 88, 48, 0), r=(74, 90, 50, 2), k=(78, 86, 48, 6), d=((.36, .68, -.64), (-.16, .70, -.70), (-.62, .70, -.36)))}


WIDE = dict(z=6, m=2, r=-3, k=-9)                               # the body is modelled with open fingers, the clips close them


def joints(pose, m, wide=None):
    """Joint positions of a pose; m mirrors for the left hand; wide: more fan per finger."""
    out = {}
    for f, (p, fan, L, _) in FINGER.items():
        a1, a2, a3, extra = POSEN[pose][f]
        q, a, s = N3(p[0], -p[1], p[2]), 0, np.radians(fan + extra + (wide or {}).get(f, 0))
        pts = [q]
        for w, l in zip((a1, a2, a3), L):
            a += np.radians(w)
            # The fan closes while the finger bends: real knuckles only spread a straight finger.
            c = s * max(0, cos(a)) ** .5 if a < pi / 2 else 0
            q = q + N3(sin(c) * cos(a), -cos(c) * cos(a), -sin(a)) * l
            pts.append(q)
        out[f] = pts
    p, L, _ = DAUMEN
    pts = [N3(p[0], -p[1], p[2])]
    for (x, y, z), l in zip(POSEN[pose]['d'], L):
        v = N3(x, -y, z)
        pts.append(pts[-1] + v / np.linalg.norm(v) * l)
    out['d'] = pts
    return {k: [N3(q[0] * m, q[1], q[2]) for q in v] for k, v in out.items()}


def line(d, w):
    """Groove profile around distance 0."""
    return np.exp(-(d / w) ** 2)


def suit(col, bump=1.0):
    """Shared surfaces for the figure, the gloves and the tools."""
    c = {k: hexrgb(v) for k, v in col.items()}

    def paint(P, N, i, seams=()):
        w = i['tags']
        n = noise(P, 9, 4)
        fine = noise(P, 60, 2)
        shade = (.35 + .65 * i['ao'])[:, None]
        base = np.zeros((len(P), 3), F)
        m = dict(color=base, rough=np.full(len(P), .7, F), metal=np.zeros(len(P), F), height=np.zeros(len(P), F), glow=np.zeros((len(P), 3), F))
        weave = .5 + .5 * np.sin((P[:, 0] + P[:, 2]) * 2600) * np.sin((P[:, 0] - P[:, 2] + P[:, 1]) * 2600)

        def lay(tag, color, rough, metal=0.0, height=0.0):
            if tag in w:
                for k, v in dict(color=color * shade, rough=rough, metal=metal, height=height).items():
                    m[k] = mix(np.broadcast_to(np.asarray(m[k], F), m['color'].shape if k == 'color' else len(P)), v, w[tag])
        lay('stoff', c['stoff'] * (1 + .25 * n + .045 * weave)[:, None], .86, 0, bump * (.0003 * weave + .0012 * n))
        lay('gurt', c['gurt'] * (1 + .20 * n + .16 * weave)[:, None], .82, 0, bump * (.0009 * weave + .0010 * n))
        dirt = ramp(n + .6 * ramp(-i['edge'], 0, .3), .15, .8)
        worn = ramp(i['edge'] + .25 * fine, .22, .45)
        shell_ = mix(c['schale'] * (1 + .03 * n)[:, None], hexrgb('#6d5b48'), .30 * dirt * ramp(-i['edge'], -.05, .25))     # dirt sits in the corners, not in clouds on the open shell
        lay('schale', mix(shell_, hexrgb('#4a4d4e'), .5 * worn), .42 + .15 * dirt, 0, .0003 * fine)
        red = mix(c['akzent'] * (1 + .10 * n)[:, None], hexrgb('#5a4a40'), .25 * dirt)
        lay('akzent', mix(red, hexrgb('#77706a'), .5 * worn), .45 + .15 * dirt, 0, .0003 * fine)
        lay('gummi', hexrgb('#1b1f21') * (1 + .2 * n)[:, None], .80, 0, .0006 * fine)
        lay('leder', hexrgb('#3b3a36') * (1 + .25 * n)[:, None], .72, 0, bump * (.0010 * n + .0005 * cells(P, 420)[0]))
        lay('stahl', hexrgb('#a3a6a4') * (1 + .10 * n)[:, None], .43 + .12 * n, 1.0, .0002 * fine)
        lay('dunkel', hexrgb('#3b4246') * (1 + .12 * n)[:, None], .45 + .1 * n, .7, .0002 * fine)
        lay('kupfer', hexrgb('#b5703f'), .32, 1.0)
        if 'spule' in w:
            q = np.clip((P[:, 2] + .030) / .088, 0, 1)
            from fauna3 import anlass
            lay('spule', anlass(q * .95 + .03 * n) * (1.25 + .15 * fine)[:, None], .34, .35, .0002 * fine)
        lay('kabel', hexrgb('#23282a') * (1 + .2 * np.sin(P[:, 0] * 900))[:, None], .6, 0, 0)
        lay('glas', hexrgb('#1a1510') + hexrgb('#6a4a1c') * np.clip(N[:, 2] * .5 + .35, 0, 1)[:, None] ** 2, .06, .55)
        lay('licht', GLOW * .6, .3)
        for d, wd in seams:                                    # panel gaps on the hard shells
            hard = w.get('schale', 0) + w.get('akzent', 0)
            g = line(d, wd) * hard
            m['color'] = m['color'] * (1 - .8 * g)[:, None]
            m['height'] = m['height'] - .0016 * g
        if 'licht' in w:
            m['glow'] = GLOW * w['licht'][:, None]
        return m
    return paint


def figure(kind):
    b = Body(.0040)
    b.soft = .0011
    J = dict(becken=(0, .01, .98), taille=(0, .01, 1.13), brust=(0, .015, 1.36), hals=(0, .02, 1.53), kopf=(0, -.005, 1.685))
    # Undersuit
    b.add(egg((0, .012, .985), (.165, .118, .13)), 'stoff', 'becken', .05)
    b.add(egg((0, .012, 1.14), (.142, .105, .16)), 'stoff', 'taille', .05)
    b.add(egg((0, .018, 1.36), (.175, .118, .17)), 'stoff', 'brust', .05)
    b.path([(0, .025, 1.48, .082), (0, .018, 1.56, .070)], 'stoff', 'hals', .03)
    legs, arms = {}, {}
    for s, q, ph in ((-1, 'l', 0), (1, 'r', .5)):
        hip, kn, an, toe = N3(s * .098, .005, .955), N3(s * .118, -.012, .525), N3(s * .122, .030, .115), N3(s * .128, -.12, .035)
        legs[q] = ('becken', tuple(hip), tuple(kn), tuple(an), tuple(toe), ph, (s * .12, -1, 0))
        b.path([(*hip, .108), (*(hip * .55 + kn * .45), .092), (*kn, .066)], 'stoff', q + '_1', .05)
        b.path([(*kn, .064), (*(kn * .62 + an * .38 + N3(0, .014, 0)), .066), (*an, .050)], 'stoff', q + '_2', .03)
        # thigh and shin guards, knee, boot
        c = hip * .52 + kn * .48
        b.add(clip(egg(c + N3(s * .012, -.012, 0), (.106, .117, .150)), c + N3(s * .010, .012, 0), N3(-s * 1.0, .75, 0)), 'schale', q + '_1', .004)
        b.add(clip(egg(kn + N3(0, -.030, .010), (.062, .056, .066)), kn + N3(0, -.026, 0), (0, 1, 0)), 'akzent', q + '_2', .004)
        c = kn * .5 + an * .5
        b.add(clip(egg(c + N3(0, -.006, .0), (.082, .090, .178)), c + N3(0, .010, 0), (0, 1, .0)), 'schale', q + '_2', .004)
        b.path([(an[0], an[1], .25, .066), (an[0], an[1], .165, .064), (an[0], an[1] + .002, .10, .062)], 'leder', q + '_3', .02)
        b.add(clip(egg((toe[0] - s * .003, -.045, .072), (.056, .125, .055)), (0, -.100, 0), (0, -1, 0)), 'leder', q + '_3', .03)
        b.add(clip(egg((toe[0] - s * .003, -.045, .072), (.056, .125, .055)), (0, -.098, 0), (0, 1, 0)), 'leder', q + '_4', .012)
        b.add(clip(egg((toe[0], -.095, .066), (.0595, .092, .050)), (0, -.108, 0), (0, 1, .35)), 'gummi', q + '_4', .003)
        b.add(egg((an[0], .062, .070), (.052, .050, .058)), 'leder', q + '_3', .03)
        b.add(box((toe[0], -.006, .023), (.0535, .102, .023), .020), 'gummi', q + '_3', .010)
        b.add(box((toe[0], -.137, .023), (.0520, .044, .023), .021), 'gummi', q + '_4', .010)
        b.add(band((an[0], an[1], .262), .071, .071, .016, .007, 0, -9, turn=turn(X, pi / 2)), 'akzent', q + '_2', .004)
        # arm
        sh, el, wr = N3(s * .196, .022, 1.450), N3(s * .292, .038, 1.185), N3(s * .345, -.030, .945)
        ax = (wr - el) / np.linalg.norm(wr - el)                 # the hand continues the forearm, thumb in front, palm to the thigh
        vorn = N3(0, -1, 0) - ax * (ax @ N3(0, -1, 0))
        vorn /= np.linalg.norm(vorn)
        aus = np.cross(ax, vorn)
        aus = aus if aus[0] * s > 0 else -aus
        at = lambda p, wr=wr, ax=ax, vorn=vorn, aus=aus: wr + ax * .012 + vorn * p[0] - ax * p[1] + aus * p[2]
        FJ = {k: [at(p) for p in v] for k, v in joints('ruhe', 1, WIDE).items()}
        hand = at((0, -.09, 0))
        arms[q] = (sh, el, wr, hand, FJ, ax, vorn, aus)
        b.path([(s * .135, .02, 1.455, .070), (*sh, .072), (*(sh * .5 + el * .5), .058), (*el, .050)], 'stoff', q + 'a1', .035)
        b.path([(*el, .050), (*(el * .6 + wr * .4), .049), (*wr, .038)], 'stoff', q + 'a2', .025)
        b.add(clip(egg(sh + N3(s * .012, 0, .008), (.094, .092, .090)), sh + N3(0, 0, -.022), N3(-s * .55, 0, -1)), 'schale', q + 'a1', .004)
        b.add(clip(egg(sh + N3(s * .012, 0, .008), (.0975, .034, .0935)), sh + N3(0, 0, -.010), N3(-s * .55, 0, -1)), 'akzent', q + 'a1', .001)
        c = el * .42 + wr * .58
        R = np.array(V(ax).to_track_quat('Y', 'Z').to_matrix())
        b.add(band(c, .056, .056, .075, .007, -.08, -.35 if s else 0, turn=R), 'schale', q + 'a2', .003)
        b.add(egg(el + N3(s * .010, .030, 0), (.040, .036, .050)), 'gummi', q + 'a2', .01)
        b.add(band(wr, .047, .047, .017, .008, 0, -9, turn=R), 'akzent', q + 'h', .004)
        # glove: metacarpals, ball of the thumb, three phalanges per finger
        for f, (p, _, _, rr) in FINGER.items():
            b.path([(*at((p[0] * .52, .004, -.001)), .0165), (*at((p[0] * .78, -.045, p[2] * .6)), .0152), (*FJ[f][0], rr[0] * 1.20)], 'leder', q + 'h', .018, 3)
            pts = FJ[f]
            b.path([(*pts[0], rr[0] * .98), (*pts[1], rr[1] * 1.0)], 'leder', q + f + '1', .004, 2)
            b.path([(*pts[1], rr[1] * 1.0), (*pts[2], rr[2] * 1.02), (*pts[3], rr[3] * 1.05)], 'leder', q + f + '2', .003, 3)
            b.add(egg(FJ[f][0] + aus * rr[0] * .55, (.0105, .0105, .0125)), 'schale', q + 'h', .002)
        t0, t1, t2, t3 = FJ['d']
        b.path([(*(wr * .2 + t0 * .8), .0175), (*(t0 * .45 + t1 * .55), .0185), (*t1, .0150)], 'leder', q + 'd1', .016, 3)
        b.path([(*t1, .0148), (*t2, .0132), (*t3, .0104)], 'leder', q + 'd2', .004, 3)
        b.add(egg(at((0, -.048, .0105)), (.0125, .0225, .0225)), 'schale', q + 'h', .002)
    # Chest, back, belly bands
    b.add(clip(clip(egg((0, .012, 1.385), (.197, .150, .170)), (0, 0, 1.285), (0, 0, -1)), (0, .0, 1.49), (0, .10, 1)), 'schale', 'brust', .006)
    b.add(egg((0, -.112, 1.400), (.105, .035, .062)), 'schale', 'brust', .025)
    for j in range(3):
        b.add(band((0, .012, 1.262 - .052 * j), .158 - .006 * j, .124 - .003 * j, .022, .006, .05, -9, turn=turn(X, -pi / 2)), 'gummi', 'taille', .002)
    b.add(band((0, .012, 1.047), .166, .126, .022, .008, 0, -9, turn=turn(X, pi / 2)), 'gurt', 'becken', .002)
    b.add(box((0, -.122, 1.047), (.034, .012, .026), .006), 'stahl', 'becken', .001)
    for x, y, h, a in ((-.128, -.085, .042, -.75), (.128, -.085, .042, .75), (-.176, .028, .056, -1.5), (.176, .028, .056, 1.5), (.075, .140, .042, 2.75), (-.075, .140, .042, -2.75)):
        R = turn(Z, a)
        b.add(box((x, y, 1.028), (.034, .024, h), .010, R), 'gurt', 'becken', .003)
        b.add(box((x * 1.02, y * 1.02, 1.028 + h * .62), (.036, .027, h * .42), .008, R), 'gurt', 'becken', .001)
    for s in (-1, 1):                                          # harness
        b.path([(s * .098, -.098, 1.28, .013), (s * .106, -.122, 1.38, .013), (s * .102, -.075, 1.50, .013), (s * .095, .03, 1.535, .013), (s * .10, .13, 1.46, .013)], 'gurt', 'brust', .002, 5, flat=(X, 1.0))
    b.add(egg((-.052, -.146, 1.410), (.022, .010, .022)), 'dunkel', 'brust', .002)
    b.add(band((-.052, -.152, 1.410), .0165, .0165, .004, .0028, 0, -9), 'licht', 'brust', 0)
    b.add(box((.052, -.146, 1.408), (.030, .006, .017), .004), 'dunkel', 'brust', .001)
    # Backpack: life support with two cells and one green ring
    b.add(box((0, .195, 1.330), (.135, .062, .175), .034), 'schale', 'brust', .008)
    b.add(box((0, .262, 1.345), (.080, .012, .105), .010), 'dunkel', 'brust', .003)
    b.add(band((0, .272, 1.385), .036, .036, .006, .0052, 0, -9), 'licht', 'brust', 0)
    b.add(box((0, .197, 1.232), (.139, .066, .010), .006), 'akzent', 'brust', .001)
    for s in (-1, 1):
        b.path([(s * .128, .215, 1.200, .036), (s * .128, .215, 1.440, .036)], 'dunkel', 'brust', .004, 2)
        b.add(egg((s * .128, .215, 1.468), (.030, .030, .022)), 'akzent', 'brust', .004)
        b.path([(s * .100, .190, 1.490, .012), (s * .135, .110, 1.585, .012), (s * .105, .030, 1.590, .012)], 'gummi', 'brust', .003, 6)
    b.path([(.092, .212, 1.50, .0055), (.092, .212, 1.80, .0040)], 'dunkel', 'brust', .001, 2)
    b.add(egg((.092, .212, 1.81), (.010, .010, .012)), 'akzent', 'brust', .001)
    # Helmet
    b.add(band((0, .012, 1.572), .108, .108, .018, .012, .06, -9, turn=turn(X, pi / 2)), 'dunkel', 'hals', .004)
    b.add(egg((0, .006, 1.700), (.146, .158, .156)), 'schale', 'kopf', .01)
    b.add(clip(egg((0, .006, 1.7035), (.030, .160, .1585)), (0, .02, 1.76), (0, -.6, -1)), 'akzent', 'kopf', .001)
    b.add(egg((0, -.128, 1.702), (.172, .112, .088)), 'schale', 'kopf', .010, cut=True)      # wide opening from ear to ear
    b.add(egg((0, .000, 1.700), (.135, .146, .146)), 'glas', 'kopf', .0)
    for s in (-1, 1):
        b.path([(s * .136, .010, 1.700, .036), (s * .160, .010, 1.700, .030)], 'dunkel', 'kopf', .004, 2)
        b.path([(s * .148, -.040, 1.772, .016), (s * .148, -.082, 1.768, .017)], 'dunkel', 'kopf', .004, 2)
        b.add(egg((s * .148, -.098, 1.768), (.0135, .006, .0135)), 'licht', 'kopf', 0)

    def folds(p, n):
        """Cloth folds gather at the joints; hard parts stay smooth."""
        f = np.zeros(len(p), F)
        for q in 'lr':
            for c in (N3(*legs[q][2]), arms[q][1], N3(*legs[q][1]) + N3(0, 0, -.02)):
                d = np.linalg.norm(p - vec(c), axis=1)
                f += ramp(d, .17, .03)
        f += .6 * ramp(np.abs(p[:, 2] - 1.12), .10, .02)
        a = noise(p * vec(1, 1, 2.6), 17, 2)
        return -.0095 * f * (1 - np.abs(a) * 2.2).clip(-1, 1) + .004 * noise(p, 14, 2)
    b.warp(lambda p, n: folds(p, n) * soft_mask(b, p))
    b.solve()
    base = suit(PALETTE[kind])

    def paint(P, N, i):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        seams = [(z - 1.405 + .25 * x, .0022), (np.where(y > .1, x - .070, 1), .0022), (np.where(z > 1.62, y - .072, 1), .0022), (np.where((z > .60) & (z < .90), z - .800 + .3 * x, 1), .0022)]
        m = base(P, N, i, seams)
        # Dust from the red soil on boots and shins
        d = ramp(z + .16 * noise(P, 9, 3), .30, -.02)
        m['color'] = mix(m['color'], hexrgb('#8a5f42') * (.5 + .5 * i['ao'])[:, None], .32 * d)
        m['rough'] = mix(m['rough'], np.full(len(P), .92, F), .6 * d)
        # Number on the backpack and chest
        return m
    o = b.light('Figur_' + kind, 24000, 60)
    bake(o, paint, 4096, b)
    bones = {'becken': (J['becken'], (0, .01, 1.08), None), 'taille': ((0, .01, 1.08), (0, .012, 1.24), 'becken'), 'brust': ((0, .012, 1.24), (0, .02, 1.50), 'taille'),
             'hals': ((0, .02, 1.50), (0, .015, 1.58), 'brust'), 'kopf': ((0, .015, 1.58), (0, .0, 1.80), 'hals')}
    leg_bones(bones, legs)
    for q, (_, _, _, an, toe, *_) in legs.items():
        bones[q + '_4'] = ((an[0], -.100, .030), (an[0], -.185, .025), q + '_3')
    for q, (sh, el, wr, hand, FJ, *_) in arms.items():
        bones[q + 'a1'], bones[q + 'a2'], bones[q + 'h'] = (sh, el, 'brust'), (el, wr, q + 'a1'), (wr, hand, q + 'a2')
        for f, pts in FJ.items():
            bones[q + f + '1'], bones[q + f + '2'] = (pts[0], pts[1], q + 'h'), (pts[1], pts[3], q + f + '1')
    rig = Rig('Figur_Rig', bones)
    rig.bind(o, b, lambda p: np.where((np.abs(p[:, 0]) > .27) & (p[:, 2] < .93), .0014, .009))   # fingers must not drag each other

    def turned(axis, w):
        return Quaternion(V(axis), w)

    def arm(q, upper, fore, wrist=(0, 0, 0), curl=0.0, point=0.0, spread=0.0, wave=None):
        """Upper arm and forearm by direction (x outwards, y forwards, z up), wrist (bend to the palm, to the thumb, twist), fingers by curl."""
        s = -1 if q == 'l' else 1
        sh, el, wr, hand, FJ, ax, vorn, aus = arms[q]
        look_ = lambda d: V((d[0] * s, -d[1], d[2])).normalized()
        A = V(el - sh).normalized().rotation_difference(look_(upper))
        B = V(wr - el).normalized().rotation_difference(A.inverted() @ look_(fore))
        K = np.cross(ax, -aus)
        p = {q + 'a1': ('turn', A), q + 'a2': ('turn', B), q + 'h': ('turn', turned(ax, wrist[2] * s) @ turned(aus, -wrist[1] * s) @ turned(K, wrist[0]))}
        for i, f in enumerate('zmrk'):
            c = curl * (.90 + .07 * i) + (wave(i) if wave else 0)
            if f == 'z':
                c = c * (1 - point) - .42 * point
            p[q + f + '1'] = ('turn', turned(aus, s * (np.radians(WIDE[f]) * .75 - spread * (1.5 - i) * .10)) @ turned(K, c * .85))
            p[q + f + '2'] = ('turn', turned(K, c * 1.15))
        p[q + 'd1'] = ('turn', turned(K, curl * .30) @ turned(ax, s * curl * .35))
        p[q + 'd2'] = ('turn', turned(K, curl * .55))
        return p

    # ---- legs: the foot lands on the heel, rolls over the ball and leaves with the toes
    HEEL, BALL = .085, -.105

    def leg_walk(p, D, q, s, stride, duty, lift, strike, push, wide=0.0):
        par, hip, kn, an, toe, _, pole = legs[q]
        hip, kn, an = V(hip), V(kn), V(an)

        def planted(u):
            w = -strike * (1 - ramp(u, 0, .16)) + push * ramp(u, .52, 1.0) ** 1.35
            piv = V((an.x, HEEL if w < 0 else BALL, 0))
            return w, piv + rot(X, w) @ (an - piv) + V((0, (u - .5) * stride, 0))
        if s < duty:
            w, a = planted(s / duty)
            toes = -max(0, w) * .92
        else:
            u = (s - duty) / (1 - duty)
            (w1, a1), (w0, a0) = planted(1), planted(0)
            v = stride / duty * (1 - duty)
            y = (2 * u ** 3 - 3 * u * u + 1) * a1.y + (u ** 3 - 2 * u * u + u) * v + (3 * u * u - 2 * u ** 3) * a0.y + (u ** 3 - u * u) * v
            e = u * u * (3 - 2 * u)
            z = a1.z + (a0.z - a1.z) * e + lift * sin(pi * u ** .85) ** 1.3
            w = w1 * (1 + .25 * sin(pi * min(1, u * 2.2))) * (1 - ramp(u, .12, .62)) + w0 * ramp(u, .55, .98)
            a = V((an.x - (1 if an.x > 0 else -1) * .018 * sin(pi * u), y, z))
            toes = -max(0, w1) * .92 * (1 - ramp(u, 0, .22))
        a = a + V(((1 if an.x > 0 else -1) * wide, 0, 0))
        h1 = D['becken'] @ hip
        k1 = knee(h1, a, (kn - hip).length, (an - kn).length, pole)
        d = a - h1
        reach = ((kn - hip).length + (an - kn).length) * .9995
        if d.length > reach:                                    # never pull the foot off the shin
            a = h1 + d.normalized() * reach
        p[q + '_1'], p[q + '_2'] = ('set', aim(hip, kn, h1, k1)), ('set', aim(kn, an, k1, a))
        p[q + '_3'] = ('set', Matrix.Translation(a) @ rot(X, w).to_matrix().to_4x4() @ Matrix.Translation(-an))
        p[q + '_4'] = ('turn', rot(X, toes))

    def trunk(yaw, chest, lean, lst, side, z, nod=0.0, ahead=0.0):
        """Pelvis turns with the legs, the chest against it, the head keeps looking ahead."""
        net = yaw + chest
        return {'becken': ('turn', rot(Z, yaw) @ rot(Y, lst) @ rot(X, lean * .35), V((side, ahead, z))),
                'taille': ('turn', rot(Z, chest * .45) @ rot(Y, -lst * .8) @ rot(X, lean * .35)),
                'brust': ('turn', rot(Z, chest * .55) @ rot(Y, -lst * .75) @ rot(X, lean * .30)),
                'hals': ('turn', rot(Z, -net * .5) @ rot(Y, lst * .28) @ rot(X, -lean * .45 - nod * .5)),
                'kopf': ('turn', rot(Z, -net * .5) @ rot(Y, lst * .27) @ rot(X, -lean * .50 - nod * .5))}

    def walk(t):
        a = tau * t
        p = trunk(.13 * cos(a - .15), -.27 * cos(a - .30), .055, .075 * cos(a - 1.45), -.021 * cos(a - 1.95), -.030 - .019 * cos(2 * a - .75), .025 * cos(2 * a - 1.6))
        D = rig.motions(p)
        for q, ph in (('l', 0), ('r', .5)):
            leg_walk(p, D, q, (t + ph) % 1, .80, .61, .070, .34, .62)
            c = cos(a - .30 + (0 if q == 'l' else pi))          # +1: arm behind
            late = .5 - .5 * cos(a - .85 + (0 if q == 'l' else pi))
            up = -.40 * c + .07
            fo = up + .20 + .42 * late
            n = lambda i, q=q: .10 * sin(a - 1.2 - .30 * i + (0 if q == 'l' else pi))
            p.update(arm(q, (.20 + .02 * c, sin(up), -cos(up)), (.10 - .16 * late, sin(fo), -cos(fo)), (.10 + .16 * sin(a - 1.7 + (0 if q == 'l' else pi)), .05, .10), .18, wave=n))
        return p

    def run(t):
        a = tau * t
        p = trunk(.17 * cos(a + .25), -.38 * cos(a + .15), .24, .060 * cos(a - 1.1), -.012 * cos(a - 1.2), -.052 - .036 * cos(2 * a - 2.35), .035 * cos(2 * a - 2.9))
        D = rig.motions(p)
        for q, ph in (('l', 0), ('r', .5)):
            leg_walk(p, D, q, (t + ph) % 1, 1.12, .36, .235, .16, .80, -.022)
            o_ = 0 if q == 'l' else pi
            c = cos(a + .05 + o_)
            up = -.82 * c - .10
            fo = up + 1.62 - .30 * c
            p.update(arm(q, (.30 + .06 * c, sin(up), -cos(up)), (-.24 + .20 * c, sin(fo), -cos(fo)), (.10 + .16 * sin(a - .8 + o_), .10, .15), .95, wave=lambda i: .05 * sin(a - .4 * i)))
        return p

    def stand(t):
        """Weight moves from one leg to the other, breath lifts the chest, fingers never quite rest."""
        a = tau * t
        side = max(-1, min(1, 1.6 * sin(a)))
        side = side * (1.5 - .5 * side * side)
        br = sin(4 * a)
        look_ = .55 * sin(a + .9) * abs(sin(a + .9)) + .18 * sin(3 * a)
        p = trunk(.05 * side, -.07 * side, -.015 + .012 * br, -.055 * side, .030 * side, -.014 - .004 * abs(side))
        p['brust'] = ('turn', p['brust'][1] @ rot(X, -.018 * br))
        p['hals'] = ('turn', rot(Z, .42 * look_) @ rot(X, .03 * sin(2 * a)) @ p['hals'][1])
        p['kopf'] = ('turn', rot(Z, .50 * look_) @ rot(Y, -.06 * look_) @ rot(X, .07 * sin(2 * a + .5)) @ p['kopf'][1])
        D = rig.motions(p)
        for q in 'lr':
            s = -1 if q == 'l' else 1
            leg_walk(p, D, q, .5, 0, 1, 0, 0, 0, .012)
            free = max(0, -s * side)
            up, w = .05 + .035 * sin(a + s) + .012 * br, lambda i, s=s: .16 * sin(3 * a + s * 1.3 - .45 * i) * (.5 + .5 * sin(a + s))
            p.update(arm(q, (.21 + .02 * br + .03 * free, sin(up), -cos(up)), (.06, sin(up + .30 + .05 * sin(2 * a + s)), -cos(up + .30)), (.08 + .06 * sin(2 * a + s), .04, .22), .10, wave=w))
        return p

    def wave(t):
        """Looks at the forearm display, taps it, then points ahead."""
        a = tau * t
        k, z = ramp(t, .04, .16) * (1 - ramp(t, .50, .60)), ramp(t, .56, .66) * (1 - ramp(t, .90, .99))
        tap = .5 + .5 * sin(tau * 13 * t) if .20 < t < .46 else 0
        p = stand(t)
        m3 = lambda u, v, w: tuple(x + (y - x) * w for x, y in zip(u, v))
        p['hals'] = ('turn', rot(X, .26 * k) @ rot(Z, .12 * k - .10 * z))
        p['kopf'] = ('turn', rot(X, .24 * k - .03 * z) @ rot(Z, .16 * k - .10 * z))
        lu, lf = m3((.21, .05, -1), (.10, .52, -.86), k), m3((.06, .33, -.94), (-.78, .62, .14), k)
        ru = m3(m3((.21, .05, -1), (.22, .50, -.84), k), (.16, .93, -.22), z)
        rf = m3(m3((.06, .33, -.94), (-.62, .70, .16 - .05 * tap), k), (-.04, 1, .10), z)
        p.update(arm('l', lu, lf, (.05, .0, .75 * k), .12 + .45 * k))
        p.update(arm('r', ru, rf, (.10 + .10 * tap * k - .12 * z, .05, .25 * k), .12 + 1.0 * max(k * .8, z), point=max(k * .9, z)))
        return p

    def swim(t):
        """Breast stroke, lying on the water: reach, sweep, gather, frog kick."""
        def keys(table):
            for (u0, *A), (u1, *B) in zip(table, table[1:]):
                if u0 <= t <= u1:
                    e = (t - u0) / (u1 - u0)
                    e = e * e * (3 - 2 * e)
                    return [m2(a, b, e) for a, b in zip(A, B)]
        m2 = lambda a, b, e: tuple(x + (y - x) * e for x, y in zip(a, b)) if isinstance(a, tuple) else a + (b - a) * e
        up, fo, rise, hip, kn, out, foot = keys((
            (0, (.10, .22, 1), (-.06, .10, 1), .02, .06, .10, .04, 1.05), (.24, (.12, .20, 1), (-.02, .08, 1), .04, .05, .08, .04, 1.05),
            (.46, (.85, .30, .55), (.45, .80, .38), .26, .22, .55, .10, .90), (.60, (.48, .62, -.35), (-.52, .75, .40), .34, .80, 1.85, .34, -.10),
            (.74, (.20, .85, .35), (-.22, .55, .85), .14, .70, 1.35, .62, -.35), (.88, (.10, .35, .95), (-.08, .15, 1), .03, .16, .30, .30, .60), (1, (.10, .22, 1), (-.06, .10, 1), .02, .06, .10, .04, 1.05)))
        p = {'becken': ('turn', rot(X, 1.42 - rise * .6), V((0, 0, .03 * sin(tau * t - .5)))), 'taille': ('turn', rot(X, -.10 - rise * .35)), 'brust': ('turn', rot(X, -.12 - rise * .45)),
             'hals': ('turn', rot(X, -.42 - .1 * rise)), 'kopf': ('turn', rot(X, -.45 + .5 * rise))}
        for q in 'lr':
            s = -1 if q == 'l' else 1
            p[q + '_1'] = ('turn', rot(Y, -s * out) @ rot(X, -hip) @ rot(Z, s * out * .7))
            p[q + '_2'], p[q + '_3'], p[q + '_4'] = ('turn', rot(X, kn)), ('turn', rot(X, foot) @ rot(Z, s * out * .6)), ('turn', rot(X, max(0, foot) * .25))
            p.update(arm(q, up, fo, (.05 + .4 * rise, 0, .9), .05))
        return p
    def fly(t):
        """Lying in the air on a straight line: arms swept back beside the body, legs long, only small corrections."""
        a = tau * t
        p = {'becken': ('turn', rot(Z, .03 * sin(a)) @ rot(Y, .05 * sin(a)) @ rot(X, 1.22), V((0, 0, .015 * sin(2 * a)))), 'taille': ('turn', rot(X, -.07)), 'brust': ('turn', rot(Y, -.03 * sin(a)) @ rot(X, -.10 - .015 * sin(2 * a))),
             'hals': ('turn', rot(X, -.40)), 'kopf': ('turn', rot(Z, .05 * sin(a + .6)) @ rot(X, -.42))}
        for q in 'lr':
            s = -1 if q == 'l' else 1
            w = s * sin(a + .4)
            p[q + '_1'] = ('turn', rot(Y, -s * .05) @ rot(X, .08 - (.16 if q == 'l' else 0) + .03 * w))
            p[q + '_2'], p[q + '_3'], p[q + '_4'] = ('turn', rot(X, .42 if q == 'l' else .10)), ('turn', rot(X, .95)), ('turn', rot(X, .15))
            p.update(arm(q, (.46 + .03 * w, -.22, -.86), (.30 + .03 * w, -.12, -.95), (-.10 + .06 * w, .05, .55), .12, wave=lambda i, w=w: .05 * w * (i - 1.5)))
        return p

    def hover(t):
        """Upright in the air without ground under the feet: one knee drawn up, the other leg hangs, open arms keep the balance."""
        a = tau * t
        p = trunk(.05 * sin(a), -.08 * sin(a - .4), .10 + .02 * sin(2 * a), .03 * sin(a + .8), 0, .04 * sin(2 * a), .02 * sin(2 * a - 1))
        for q in 'lr':
            s = -1 if q == 'l' else 1
            w = sin(2 * a + (0 if q == 'l' else 1.9))
            hip, kn, foot = (.62, 1.05, .55) if q == 'l' else (.10, .34, .75)
            p[q + '_1'] = ('turn', rot(Y, -s * .09) @ rot(X, -hip - .05 * w))
            p[q + '_2'], p[q + '_3'], p[q + '_4'] = ('turn', rot(X, kn + .07 * w)), ('turn', rot(X, foot)), ('turn', rot(X, .12))
            p.update(arm(q, (.62 + .04 * w, .10, -.80 + .05 * w), (.50, .48, -.72 + .06 * w), (-.22 + .06 * w, .05, .75), .16, wave=lambda i, w=w: .06 * w))
        return p
    rig.action('Stehen', 10, stand, step=5)
    rig.action('Gehen', 1.06, walk)
    rig.action('Laufen', .68, run, step=1)
    rig.action('Anzeige', 6, wave)
    rig.action('Schwimmen', 1.7, swim)
    rig.action('Fliegen', 4, fly, step=3)
    rig.action('Schweben', 5, hover, step=3)
    return f'figur_{kind}', rig, [o], dict(speed=.80 / (.61 * 1.06), run=1.12 / (.36 * .68), height=1.86)


def soft_mask(b, p):
    """1 on cloth, 0 on shells."""
    cloth, hard = np.full(len(p), 9, F), np.full(len(p), 9, F)
    for f, lo, hi, tag, bone, k, cut in b.parts:
        i = np.flatnonzero(((p > lo - .03) & (p < hi + .03)).all(1))
        if len(i) and not cut:
            t = cloth if tag in ('stoff', 'leder') else hard
            t[i] = np.minimum(t[i], f(p[i]))
    return ramp(hard - cloth, .002, .014)


# ---------------------------------------------------------------- first person: camera space x right, y up, z forward
def C(x, y, z):
    return N3(-x, -z, y)


class Held(Body):
    """Same primitives, written in the camera space of the game."""

    def __init__(self, voxel):
        super().__init__(voxel)
        self.soft = .0007

    def tube(self, pts, tag, k=.004, n=4, flat=None):
        self.path([(*C(*q[:3]), q[3]) for q in pts], tag, None, k, n, flat and (C(*flat[0]), flat[1]))

    def block(self, c, half, r, tag, k=.002, turn_=None):
        R = None if turn_ is None else np.array(turn_)
        self.add(box(C(*c), (half[0], half[2], half[1]), r, R), tag, None, k)

    def ball(self, c, r, tag, k=.004, turn_=None):
        self.add(egg(C(*c), (r[0], r[2], r[1]), turn_), tag, None, k)

    def ring(self, c, axis, r, half, thick, tag, k=.001, flare=0.0):
        R = {'z': None, 'y': turn(X, pi / 2), 'x': turn(Z, pi / 2)}[axis]
        self.add(band(C(*c), r, r, half, thick, flare, -9, turn=R), tag, None, k)


GRIP = (-.027, -.035, .125)                                     # where the game holds its tools


def glove(side):
    """Closed hand around an upright grip; right hand, the left one is mirrored."""
    b = Held(.0021)
    m = side
    q = lambda x, y, z, r: (x * m, y, z, r)
    gx, gy, gz = GRIP
    b.tube([q(.006, -.022, -.012, .036), q(.012, -.028, .040, .041), q(.016, -.032, .092, .037)], 'leder', .02, 4, ((1, 0, 0), .60))
    for j, y in enumerate((.016, -.013, -.042, -.069)):
        r = (.0142, .0146, .0140, .0126)[j]
        b.tube([q(.018, y * .92 - .004, .088, r * 1.08), q(.016, y, .132, r * 1.05), q(-.012, y - .002, .1655, r), q(-.045, y - .004, .1600, r * .95), q(-.0625, y - .006, .1300, r * .88), q(-.054, y - .007, .1080, r * .80)], 'leder', .005, 6)
        b.add(egg(C(*q(.0245, y - .001, .112, 0)[:3]), (.0075, .021, .0115)), 'schale', None, .003)     # knuckle guards
        b.ball(q(.004, y - .001, .1700, 0)[:3], (.013, .0095, .0060), 'gummi', .003)
    b.tube([q(-.004, .010, .030, .0205), q(-.030, .026, .066, .0165), q(-.052, .024, .102, .0145), q(-.050, .021, .128, .0110)], 'leder', .012, 6)
    b.add(clip(egg(C(*q(.014, -.026, .046, 0)[:3]), (.030, .034, .042)), C(*q(.024, 0, 0, 0)[:3]), C(-1 * m, 0, 0)), 'schale', None, .003)
    b.ball(q(.0425, -.022, .046, 0)[:3], (.0030, .0105, .0105), 'licht', .0)
    # cuff
    b.ring(q(.004, -.022, -.022, 0)[:3], 'z', .045, .012, .006, 'gummi', .003)
    b.ring(q(.004, -.022, -.040, 0)[:3], 'z', .050, .009, .006, 'akzent', .002)
    b.warp(lambda p, n: (-.0008 * (1 - np.abs(noise(p * vec(1, 2.2, 1), 48, 2)) * 2.4).clip(-1, 1) + .0003 * noise(p, 60, 2)) * soft_mask(b, p))
    return b, ('handschuh_l' if side < 0 else 'handschuh_r'), 7000, 2048


def sleeve():
    """Forearm along +y from 0 (elbow) to 1 (wrist cuff), like the sleeve node of the game; the game stretches it."""
    b = Held(.0032)
    b.tube([(0, -.10, 0, .078), (0, .20, 0, .074), (0, .48, 0, .064)], 'stoff', .01, 5)
    b.ring((0, .335, 0), 'y', .0745, .135, .0065, 'schale', .003, -.07)
    b.ring((0, .500, 0), 'y', .058, .014, .007, 'gummi', .002)
    b.ring((0, .180, 0), 'y', .0830, .012, .0045, 'akzent', .001)
    b.block((0, .345, .078), (.034, .060, .007), .005, 'dunkel', .002)      # forearm display
    b.warp(lambda p, n: (-.005 * (1 - np.abs(noise(p * vec(1, 1, 2.4), 22, 2)) * 2.2).clip(-1, 1)) * soft_mask(b, p))
    return b, 'aermel', 5000, 1024


def hammer():
    """Compact breaker: grip bow behind, piston housing in the line of the hand, red bellows that take the recoil."""
    b = Held(.0021)
    b.tube([(0, -.058, 0, .0185), (0, 0, -.002, .0195), (0, .058, 0, .0185)], 'gummi', .004, 4)
    for i in range(5):
        b.ring((0, -.044 + i * .022, -.001), 'y', .0195, .0038, .0018, 'leder', .002)
    for s in (-1, 1):                                            # the bow leads into the housing above and below the hand
        b.tube([(0, s * .058, 0, .0165), (0, s * .066, .022, .0155), (0, s * .054, .062, .0190)], 'dunkel', .006, 5)
    b.tube([(0, .030, .018, .0065), (0, .006, .023, .0065)], 'akzent', .002, 2)      # trigger
    b.block((0, 0, .132), (.021, .055, .078), .014, 'dunkel', .003)                  # spine with the piston
    for s in (-1, 1):
        b.block((s * .021, .002, .124), (.017, .043, .058), .014, 'schale', .0006)
        for i in range(4):                                       # cooling slots
            b.block((s * .0385, .014, .094 + i * .0135), (.0022, .0150, .0030), .0015, 'dunkel', .0005)
        b.block((s * .0375, -.022, .114), (.0020, .0050, .036), .0018, 'akzent', .0004)
    b.block((0, .0560, .112), (.0105, .0030, .044), .003, 'glas', .0005)             # charge on the back, towards the eye
    b.block((0, .0590, .120), (.0040, .0012, .030), .001, 'licht', 0)
    b.tube([(0, 0, .200, .0290), (0, 0, .262, .0250)], 'dunkel', .003, 2)
    for i in range(4):
        b.ring((0, 0, .214 + i * .0135), 'z', .0305 - .0008 * i, .0040, .0052, 'akzent', .001)
    b.tube([(0, 0, .262, .0235), (0, 0, .296, .0180)], 'schale', .002, 2)
    b.ring((0, 0, .298), 'z', .0165, .0060, .0042, 'stahl', .001)
    b.ring((0, 0, .274), 'z', .0240, .0018, .0016, 'licht', 0)
    return b, 'hammer', 5200, 1024


def meissel():
    """The chisel of the breaker: its shaft slides in the nose, origin at the mouth."""
    b = Held(.0014)
    b.tube([(0, 0, -.055, .0098), (0, 0, .098, .0098)], 'stahl', .001, 2)
    b.ring((0, 0, .030), 'z', .0110, .0045, .0030, 'dunkel', .001)
    b.tube([(0, 0, .092, .0100), (0, 0, .118, .0150)], 'stahl', .004, 2, ((0, 1, 0), .55))
    b.tube([(0, 0, .118, .0150), (0, 0, .160, .0175)], 'stahl', .004, 2, ((0, 1, 0), .24))
    return b, 'meissel', 1600, 512


def bohrer():
    """Field drill: open windings turn the head without gears, a ring on three arms keeps the hand away from the auger."""
    b = Held(.0021)
    b.tube([(0, -.085, -.010, .0205), (0, .010, .000, .0195), (0, .064, .004, .0220)], 'gummi', .006, 4)
    b.block((0, -.110, .000), (.027, .017, .043), .010, 'schale', .003)            # battery
    b.block((0, -.0935, .000), (.0265, .0026, .0425), .002, 'akzent', .0005)
    for i in range(3):
        b.block((0, -.110, -.0435), (.0040, .0040, .0016), .001, 'licht', 0) if i == 0 else b.block(((-1) ** i * .0130, -.110, -.0435), (.0040, .0040, .0016), .001, 'licht', 0)
    b.tube([(0, .036, .034, .0070), (0, .066, .040, .0070)], 'akzent', .003, 2)     # trigger
    b.tube([(0, .110, -.042, .0290), (0, .110, .000, .0345), (0, .110, .044, .0320)], 'schale', .004, 5)
    b.ring((0, .110, .000), 'z', .0350, .0022, .0014, 'dunkel', .0004)
    b.ring((0, .110, -.058), 'z', .0235, .0080, .0055, 'dunkel', .002)
    b.ring((0, .110, -.0665), 'z', .0225, .0016, .0020, 'licht', 0)                # the eye sees this end: ring of light round a dial
    b.ball((0, .110, -.0600), (.0190, .0190, .0050), 'glas', .001)
    b.block((0, .119, -.0650), (.0014, .0070, .0012), .001, 'akzent', .0002)
    b.tube([(0, .110, .040, .0235), (0, .110, .112, .0220)], 'dunkel', .002, 2)     # core with four open windings
    for i in range(4):
        b.ring((0, .110, .057 + i * .0140), 'z', .0285, .0050, .0052, 'spule', .0004)
    b.ring((0, .110, .114), 'z', .0265, .0050, .0060, 'schale', .001)
    for a in (pi / 2, pi / 2 + tau / 3, pi / 2 - tau / 3):       # guard
        c, d = cos(a), sin(a)
        b.tube([(c * .029, .110 + d * .029, .036, .0060), (c * .043, .110 + d * .043, .080, .0050), (c * .047, .110 + d * .047, .146, .0048)], 'dunkel', .002, 5)
    b.ring((0, .110, .150), 'z', .0470, .0060, .0040, 'akzent', .001)
    b.ring((0, .110, .1575), 'z', .0470, .0014, .0030, 'licht', 0)
    return b, 'bohrer', 6200, 1024


def bohrspitze():
    """Chuck and auger in one piece: the flight is cut from the shaft, so both turn together.  Origin where the chuck leaves the windings."""
    b = Held(.0010)
    L, steig = .187, .030

    def screw(p):
        z = -p[..., 1]
        r = np.hypot(p[..., 0], p[..., 2])
        w = np.arctan2(p[..., 2], p[..., 0]) / tau - z / steig
        d = np.abs(w - np.round(w)) * steig                     # way along the axis to the middle of the flight
        spitz = np.clip((L - z) / .040, 0, 1)
        kern, rand = .0062 * spitz ** .8 + .0004, .0165 * spitz ** .55 * np.clip((z - .026) / .010, 0, 1)
        return np.maximum(np.minimum(r - kern, np.maximum(r - rand, d - .0030) * .8) * .7, np.maximum(-z, z - L))
    b.add((screw, vec(-.019, -L - .002, -.019), vec(.019, .002, .019)), 'stahl', None, 0)
    b.tube([(0, 0, -.012, .0175), (0, 0, .012, .0165)], 'dunkel', .002, 2)
    for a in (0, tau / 3, -tau / 3):
        b.tube([(cos(a) * .0125, sin(a) * .0125, .008, .0060), (cos(a) * .0085, sin(a) * .0085, .034, .0045)], 'dunkel', .001, 2)
    b.ring((0, 0, .004), 'z', .0175, .0030, .0014, 'akzent', .0004)
    return b, 'bohrspitze', 3000, 512


def kabelrolle():
    """Closed cable cassette on a grip: the coil shows through a ring window, a nozzle lays the cable."""
    b = Held(.0023)
    b.tube([(0, -.070, 0, .0195), (0, .030, 0, .0195)], 'gummi', .003, 2)
    b.tube([(0, .038, .002, .0145), (0, .058, .040, .0135), (0, .040, .080, .0150)], 'dunkel', .008, 5)
    b.tube([(0, -.078, .002, .0145), (0, -.088, .040, .0130), (0, -.060, .085, .0150)], 'dunkel', .008, 5)
    c = (0, -.008, .135)
    drum = lambda r, h, tag, k=.001: b.add(clip(clip(cone(C(-.1, *c[1:]), C(.1, *c[1:]), r, r), C(-h, *c[1:]), C(-1, 0, 0)), C(h, *c[1:]), C(1, 0, 0)), tag, None, k)
    drum(.066, .0300, 'schale', .002)
    drum(.0735, .0125, 'dunkel')
    b.ring(c, 'x', .0735, .0060, .0022, 'akzent', .0006)
    for s in (-1, 1):
        b.ring((s * .0290, *c[1:]), 'x', .0445, .0030, .0105, 'kupfer', .0004)      # the coil in its window
        for r in (.0385, .0445, .0505):
            b.ring((s * .0325, *c[1:]), 'x', r, .0016, .0018, 'kabel', .0003)
        for j in range(3):                                       # bars of the window
            a = j * tau / 3 + .5
            b.tube([(s * .0320, c[1] + cos(a) * .026, c[2] + sin(a) * .026, .0052), (s * .0310, c[1] + cos(a) * .062, c[2] + sin(a) * .062, .0052)], 'schale', .002, 2)
        b.ball((s * .0300, *c[1:]), (.0085, .0230, .0230), 'dunkel', .001)
        b.ring((s * .0345, *c[1:]), 'x', .0205, .0016, .0018, 'licht', 0)
        b.ball((s * .0375, *c[1:]), (.0035, .0090, .0090), 'akzent', .0005)
    b.tube([(0, -.056, .165, .0170), (0, -.084, .172, .0135)], 'dunkel', .004, 2)    # nozzle
    b.ring((0, -.082, .1715), 'y', .0135, .0040, .0030, 'akzent', .001)
    b.block((0, .0665, .108), (.0150, .0060, .0190), .004, 'dunkel', .002)           # metre counter towards the eye
    b.block((0, .0675, .0885), (.0115, .0040, .0012), .001, 'licht', 0)
    return b, 'kabelrolle', 6500, 1024


def stecker():
    """Magnetic coupling: three flat contacts in a white head, a line of light tells when it holds."""
    b = Held(.0019)
    b.tube([(0, -.080, -.004, .0185), (0, .020, 0, .0185)], 'gummi', .004, 2)
    b.tube([(0, -.080, -.004, .0110), (.004, -.130, -.018, .0105), (.012, -.200, -.060, .0100), (.02, -.30, -.11, .0100)], 'kabel', .003, 6)
    b.block((0, .050, .010), (.0215, .0255, .0440), .011, 'dunkel', .005)
    for s in (-1, 1):
        b.block((s * .0200, .050, .012), (.0115, .0215, .0370), .010, 'schale', .0006)
    b.block((0, .0765, .004), (.0085, .0030, .0150), .003, 'akzent', .0005)          # release
    b.block((0, .0765, .036), (.0085, .0018, .0040), .001, 'licht', 0)
    b.block((0, .050, .0545), (.0275, .0215, .0024), .002, 'licht', 0)
    b.block((0, .050, .0650), (.0250, .0190, .0110), .006, 'dunkel', .001)
    b.block((0, .050, .0700), (.0262, .0202, .0024), .002, 'akzent', .0004)
    for x in (-.0145, 0, .0145):
        b.block((x, .050, .0820), (.0034, .0110, .0110), .002, 'kupfer', .0004)
    b.tube([(0, .020, .030, .0070), (0, .036, .038, .0070)], 'akzent', .002, 2)
    return b, 'stecker', 4200, 1024


HAND = dict(handschuh_r=lambda: glove(1), handschuh_l=lambda: glove(-1), aermel=sleeve, hammer=hammer, meissel=meissel, bohrer=bohrer, bohrspitze=bohrspitze, kabelrolle=kabelrolle, stecker=stecker)

if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:]
    kind = args[0]
    clean()
    threads = int(os.environ.get('T', 6))
    if kind.startswith('figur_'):
        name, rig, objects, facts = figure(kind[-1])
        facts['tris'] = export(name, [rig.o])
        facts['clips'] = {a.name: round(a.frame_range[1] / 30, 3) for a in bpy.data.actions}
        if 'look' in args:
            look(name + '-a', (-1.7, -3.2, 1.45), (0, 0, .95), (560, 800), 36, 20, clip=(rig, 'Stehen'), t=0, threads=threads)
            look(name + '-b', (2.0, 2.9, 1.7), (0, 0, .95), (560, 800), 36, 20, clip=(rig, 'Gehen'), t=.12, threads=threads)
    else:
        b, name, tris, size = HAND[kind]()
        b.solve()
        o = b.light(name, tris, 60)
        paint = suit(PALETTE['a'], .5)
        bake(o, paint, size, b)
        facts = dict(tris=export(name, [o]))
        if 'look' in args:
            lo, hi = np.min(o.bound_box, 0), np.max(o.bound_box, 0)
            c, r = (lo + hi) / 2, float(np.linalg.norm(hi - lo))
            look(name, c + N3(.9, 1.0, .55) * r, c, (480, 480), 40, 16, threads=threads, ground=False)
    (HERE / 'modelle' / (name + '.json')).write_text(json.dumps(facts))
