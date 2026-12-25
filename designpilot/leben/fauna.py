"""Six animals of the new planet, each with skin, bones and looping clips.  Front is -Y, metres.

Shared body plan: four small dark eyes, keratin plates, a row of glowing flank spots, no visible teeth."""
import sys
from math import cos, pi, sin, tau
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from fell import *

GLOW = vec(.10, .95, .72)
X = V((1, 0, 0))
Y = V((0, 1, 0))
Z = V((0, 0, 1))


def rot(axis, a):
    return Quaternion(axis, a)


def onto(b, pts):
    """Drop points onto the surface of the body."""
    p = np.array(pts, F)
    for _ in range(12):
        p = p - b.normal(p) * np.clip(b.sample(p), -.2, .2)[:, None]
    return p


def spots(P, centres, r, soft=.5):
    """Soft discs around points."""
    m = np.zeros(len(P), F)
    for c in centres:
        d = np.linalg.norm(P - vec(c), axis=1)
        m = np.maximum(m, 1 - ramp(d, r * (1 - soft), r))
    return m


def skin(P, N, i, back, belly, dark, scale=60, bump=.0012, low=.5, high=1.5, mottle=3.0):
    """Leathery hide: darker back, pale belly, scales and creases."""
    f1, f2, who = cells(P, scale)
    big = noise(P, mottle, 4)
    fine = noise(P, 34, 3)
    up = ramp(N[:, 2] + big * .35, -.95, -.05)
    c = mix(belly, back, up)
    c = mix(c, dark, .75 * ramp(big + .35 * fine, .12, .55) * up)
    c = c * (1 + .16 * fine + .22 * (who - .5))[:, None]
    c = c * (1 - .45 * ramp(-i['edge'], .02, .35))[:, None]
    c = c * (.45 + .55 * i['ao'])[:, None]
    g1, g2, _ = cells(P, scale * 2.9, seed=3)                   # small scales between the large ones
    c = c * (1 - .16 * ramp(g2 - g1, .16, .02))[:, None]
    ad = adern(P, scale * .085) * ramp(up, .9, .3)              # veins shine through where the hide is thin
    c = mix(c, c * vec(.80, .62, .62), .45 * ad)
    h = bump * (ramp(f2 - f1, .02, .32) + .35 * (1 - f1)) + bump * 1.6 * noise(P, 13, 3) + bump * .40 * ramp(g2 - g1, .02, .3) + bump * .8 * ad
    return dict(color=c, rough=.66 + .16 * fine - .12 * ramp(f2 - f1, .1, .5), height=h, glow=np.zeros((len(P), 3), F))


def put(m, w, **k):
    """Lay another surface over m with weight w."""
    for key, v in k.items():
        old = m.get(key, 0)
        m[key] = mix(np.broadcast_to(np.asarray(old, F), m['color'].shape if key in ('color', 'glow') else len(w)), v, w)


def horn(P, i, light, dark, axis=(0, 1, 0), rings=26, bump=.0016):
    """Keratin with growth rings."""
    g = P @ vec(axis)
    n = noise(P, 5, 3)
    r = .5 + .5 * np.sin((g + n * .035) * rings * tau)
    c = mix(dark, light, np.clip(.45 + .30 * r + .45 * n + .5 * i['edge'], 0, 1))
    c = c * (.40 + .60 * i['ao'])[:, None] * (1 + .12 * noise(P, 60, 2))[:, None]
    riss = ramp(1 - np.abs(noise(P * vec(2.2, .7, 2.2), 9, 3)) * 9, .1, .8)   # splits along the growth
    c = c * (1 - .5 * riss)[:, None]
    return dict(color=c, rough=.42 + .18 * r + .1 * n + .2 * riss, height=bump * (r * .6 + n * .8 - .9 * riss) + .0008 * noise(P, 90, 2) + bump * .25 * np.sin((g + n * .035) * rings * 5 * tau))


def eyes(m, w):
    put(m, w, color=vec(.006, .007, .009), rough=.05, height=0.0)


def nuestern(m, P, pts, q):
    """Nostrils: dark slits with a soft rim."""
    d = np.min([np.linalg.norm((P - vec(c)) * vec(1.6, 1, .8), axis=1) for c in pts], 0)
    m['height'] = m['height'] + q * .35 * np.exp(-((d - q * 1.5) / (q * .5)) ** 2)
    put(m, ramp(d, q * 1.15, q * .7), color=vec(.010, .007, .006), rough=.35, height=m['height'] - q * .8)


def legs_pose(rig, pose, legs, t, stride, duty, lift, foot_pitch=.5, still=False):
    """Feet follow the ground; legs: name -> (parent, hip, knee, ankle, toe, phase, pole)."""
    D = rig.motions(pose)
    for n, (par, hip, kn, an, toe, ph, pole) in legs.items():
        hip, kn, an, toe = V(hip), V(kn), V(an), V(toe)
        h1 = D[par] @ hip
        s = (t + ph) % 1
        if still:
            dy, dz, pitch = 0, 0, 0
        elif s < duty:
            dy, dz, pitch = (s / duty - .5) * stride, 0, 0
        else:
            q = (s - duty) / (1 - duty)
            e = q * q * (3 - 2 * q)
            dy, dz, pitch = (.5 - e) * stride, lift * sin(pi * q) ** 1.2, foot_pitch * sin(tau * min(1, q * 1.05)) * (1 - q * .4)
        a1 = an + V((0, dy, dz))
        k1 = knee(h1, a1, (kn - hip).length, (an - kn).length, pole)
        pose[n + '_1'] = ('set', aim(hip, kn, h1, k1))
        pose[n + '_2'] = ('set', aim(kn, an, k1, a1))
        pose[n + '_3'] = ('set', Matrix.Translation(a1) @ rot(X, pitch).to_matrix().to_4x4() @ Matrix.Translation(-an))
    return pose


def leg_bones(bones, legs):
    for n, (par, hip, kn, an, toe, *_) in legs.items():
        bones[n + '_1'] = (hip, kn, par)
        bones[n + '_2'] = (kn, an, n + '_1')
        bones[n + '_3'] = (an, toe, n + '_2')


# ---------------------------------------------------------------- Moosruecken
def moosruecken():
    b = Body(.0105)
    b.add(egg((0, -.55, 1.72), (.60, .86, .70)), bone='brust', k=.22)
    b.add(egg((0, .28, 1.52), (.64, .86, .58)), bone='mitte', k=.22)
    b.add(egg((0, 1.02, 1.36), (.52, .74, .50)), bone='becken', k=.22)
    b.add(egg((0, .15, 1.18), (.50, 1.05, .40)), bone='mitte', k=.2)
    b.path([(0, -1.12, 1.62, .42), (0, -1.50, 1.38, .33), (0, -1.86, 1.10, .245)], bone='hals', k=.16)
    b.path([(0, -1.86, 1.10, .235), (0, -2.10, .92, .215), (0, -2.36, .70, .165)], bone='kopf', k=.08)
    b.add(egg((0, -2.42, .60), (.30, .17, .085), turn(X, .5)), bone='kopf', k=.12)           # broad grazing lip
    b.add(egg((0, -2.33, .52), (.23, .20, .055), turn(X, .5)), bone='kiefer', k=.02)
    b.add(egg((0, -2.41, .535), (.34, .13, .012), turn(X, .5)), bone='kopf', k=.02, cut=True)
    for s in (-1, 1):
        b.add(egg((s * .20, -1.98, 1.09), (.12, .16, .10)), bone='kopf', k=.08)                 # brow
        b.path([(s * .25, -1.80, 1.20, .062), (s * .46, -1.66, 1.34, .048), (s * .60, -1.42, 1.38, .032), (s * .62, -1.22, 1.30, .012)], 'horn', 'kopf', .03)
        for y, z, r in ((-2.075, 1.06, .046), (-2.19, .965, .036)):
            b.add(egg((s * (.232 if r > .04 else .212), y, z), (r * 1.7, r * 1.7, r * 1.5)), 'lid', 'kopf', .04)
            b.add(egg((s * (.292 if r > .04 else .256), y - .012, z + .004), (r, r, r)), 'eye', 'kopf', .004)
    b.path([(0, 1.62, 1.34, .24), (0, 1.98, 1.14, .135), (0, 2.30, 1.02, .085), (0, 2.62, 1.05, .05)], bone='schwanz1', k=.16)
    b.add(egg((0, 2.74, 1.07), (.13, .20, .035)), 'horn', 'schwanz2', .03)
    legs = {}
    for n, y, x, h, ph in (('v', -.80, .40, 1.42, 0), ('m', .16, .47, 1.24, .66), ('h', 1.06, .38, 1.18, .33)):
        for s, q in ((-1, 'l'), (1, 'r')):
            hip, kn, an, toe = (s * x, y, h), (s * (x + .16), y - .10, h * .52), (s * (x + .13), y + .02, .20), (s * (x + .13), y - .14, .05)
            legs[n + q] = ({'v': 'brust', 'm': 'mitte', 'h': 'becken'}[n], hip, kn, an, toe, ph + (.5 if s > 0 else 0), (s * .25, -1, 0))
            b.add(egg((s * (x + .02), y, h), (.23, .30, .34)), bone=n + q + '_1', k=.18)
            b.path([(*hip, .22), (*(np.array(hip) * .45 + np.array(kn) * .55), .175), (*kn, .135)], bone=n + q + '_1', k=.07)
            b.add(egg((kn[0], kn[1] - .035, kn[2]), (.125, .115, .15)), 'horn', n + q + '_2', .035)
            b.path([(*kn, .128), (*(np.array(kn) * .5 + np.array(an) * .5), .105), (*an, .112)], bone=n + q + '_2', k=.05)
            b.add(egg((an[0], an[1] - .02, .105), (.165, .185, .115)), bone=n + q + '_3', k=.06)
            for a in (-.75, 0, .75):
                b.add(egg((an[0] + sin(a) * .115, an[1] - .02 - cos(a) * .135, .060), (.066, .088, .066), turn(Z, a)), bone=n + q + '_3', k=.03)
                b.add(egg((an[0] + sin(a) * .150, an[1] - .02 - cos(a) * .188, .046), (.047, .062, .044), turn(Z, a)), 'horn', n + q + '_3', .006)
    # Overlapping back plates, their rear edges stand up a little.
    line = curve([(0, -1.36, 1.97, .30), (0, -.98, 2.26, .43), (0, -.50, 2.42, .52), (0, .02, 2.24, .54), (0, .50, 2.06, .52), (0, .96, 1.86, .43), (0, 1.36, 1.64, .30)], 1)
    own = ['hals', 'brust', 'brust', 'mitte', 'mitte', 'becken', 'becken']
    for i, (_, y, z, r) in enumerate(line):
        d = line[min(6, i + 1)] - line[max(0, i - 1)]
        R = turn(X, np.arctan2(d[2], d[1]))
        c = np.array((0, y + .04, z - r * .98)) if i else np.array((0, y + .05, z - .34))
        q = r * 1.16 if i else .37
        b.add(band(c, q, q * (1.0 if i else .94), .27 if i else .22, .022, .085, .26, 9 if i else 5, .09, R), 'plate', own[i], .012)
        for s in (-1, 0, 1):                                   # a keel in the middle and one on either side
            v = np.array(R) @ np.array((sin(s * .62) * q, 0, cos(s * .62) * q * 1.02))
            w = np.array(R)[:, 1]
            b.add(cone(c + v - w * .16, c + v * 1.05 + w * .20, .012, .034), 'plate', own[i], .035)
    # dewlap, chin barbels, a row of studs down the neck, shoulder muscles
    b.path([(0, -2.16, .62, .055), (0, -1.88, .74, .075), (0, -1.50, .92, .080), (0, -1.10, 1.14, .070)], bone='hals', k=.10, flat=(X, .55))
    for s in (-1, 1):
        for j, (y, l) in enumerate(((-2.30, .20), (-2.20, .26), (-2.08, .22))):
            b.path([(s * (.10 + .03 * j), y, .54, .020), (s * (.13 + .03 * j), y + .02, .54 - l * .6, .015), (s * (.12 + .03 * j), y + .05, .54 - l, .008)], bone='kiefer' if j < 2 else 'kopf', k=.02)
        b.add(egg((s * .46, -.86, 1.52), (.17, .34, .40), turn(X, .35)), bone='brust', k=.12)
        b.add(egg((s * .42, 1.10, 1.22), (.15, .33, .34), turn(X, -.3)), bone='becken', k=.12)
        for j in range(5):
            t = j / 4
            b.add(egg((s * (.10 + .05 * t), -1.90 + .62 * t, 1.33 + .42 * t), (.034 + .012 * t, .05 + .015 * t, .040 + .02 * t), turn(X, .5)), 'horn', 'kopf' if j < 1 else 'hals', .02)
    crease = falten(gelenke(legs) + [((0, -1.50, 1.38), np.array((0, .82, .57)), .55), ((0, -1.05, 1.5), np.array((0, .9, .4)), .5), ((0, 2.0, 1.12), np.array((0, .95, -.3)), .5)], .016, 11)
    b.warp(lambda p, n: (.018 * noise(p, 2.6, 3) + .005 * noise(p, 11, 2)) * (1 - .8 * ramp(p[:, 2], 1.7, 2.0)) + crease(p, n) * (1 - ramp(p[:, 2], 1.75, 1.95)))
    b.solve()
    # armour studs on the flanks and small mushrooms in the moss, both set onto the finished skin
    flank = lambda p, n: ramp(np.abs(n[:, 0]), .55, .8) * ramp(p[:, 2], .95, 1.15) * ramp(p[:, 2], 1.72, 1.6) * ramp(np.abs(p[:, 1]), 1.55, 1.3)
    for q, n_ in zip(*streu(b, 120, flank, .085, 5)):
        w = .016 + .020 * abs(sin(q[1] * 37 + q[2] * 53))
        b.add(egg(q, (w * 1.25, w * 1.25, w * .75), turn(Y, pi / 2)), 'horn', 'brust' if q[1] < -.3 else 'mitte' if q[1] < .75 else 'becken', .010)
    top = lambda p, n: ramp(n[:, 2], .75, .9) * ramp(p[:, 2], 1.8, 2.0)
    pilze = []
    for j, (q, n_) in enumerate(zip(*streu(b, 9, top, .20, 11))):
        for m_ in range(3):
            c = q + N3(sin(j * 2 + m_ * 2.1) * .055, cos(j * 2 + m_ * 2.1) * .05, -.02) * (m_ > 0)
            h_, w = .10 - .025 * m_, .048 - .011 * m_
            bone = 'brust' if q[1] < -.25 else 'mitte' if q[1] < .75 else 'becken'
            b.add(cone(c, c + N3(.01, 0, h_), .013, .009), 'stiel', bone, .012)
            b.add(clip(egg(c + N3(.01, 0, h_ - .008), (w, w, w * .8)), c + N3(0, 0, h_ - .010), (0, 0, -1)), 'hut', bone, .003)
            pilze.append(c + N3(.01, 0, h_))
    b.solve()
    row = onto(b, [(s * .9, y, 1.42 + .10 * sin(y * 2.6 + .6)) for s in (-1, 1) for y in np.linspace(-1.15, 1.45, 14)])
    back, belly, dark = hexrgb('#6b6156'), hexrgb('#a3957b'), hexrgb('#2f2a27')

    def paint(P, N, i):
        m = skin(P, N, i, back, belly, dark, 34, .0030)
        w = i['tags']
        nuestern(m, P, [(s * .10, -2.555, .665) for s in (-1, 1)], .030)
        h = horn(P, i, hexrgb('#9c8a6c'), hexrgb('#3f3228'), rings=9, bump=.004)
        put(m, w.get('plate', 0) + w['horn'], **h)
        # Moss settles on top of the plates and in their gaps.
        n = noise(P, 3.2, 4) + .4 * noise(P, 17, 2)
        moss = ramp(N[:, 2] + .50 * n + .45 * ramp(-i['edge'], 0, .3), .42, .80) * ramp(P[:, 2], 1.45, 1.75) * ramp(P[:, 1], -1.5, -1.1)
        tone = mix(hexrgb('#3f4d1d'), hexrgb('#7d8a35'), np.clip(.5 + noise(P, 26, 3), 0, 1))
        put(m, moss, color=tone * (.5 + .5 * i['ao'])[:, None], rough=.95, height=.014 * (.5 + noise(P, 40, 3)) + .010)
        flechte = ramp(cells(P, 7)[0] + .18 * noise(P, 20, 3), .30, .22) * w.get('plate', 0) * (1 - moss)    # pale lichen rosettes
        put(m, .75 * flechte, color=mix(hexrgb('#b9b391'), hexrgb('#8a9a78'), np.clip(.5 + noise(P, 6, 2), 0, 1)) * (.5 + .5 * i['ao'])[:, None], rough=.95, height=.004 * noise(P, 60, 2))
        put(m, w['stiel'], color=hexrgb('#d9ccab') * (.5 + .5 * i['ao'])[:, None], rough=.6, height=0)
        tupf = ramp(cells(P, 55)[0], .34, .24)
        put(m, w['hut'], color=mix(hexrgb('#b8452a'), hexrgb('#f0dcb8'), tupf * ramp(N[:, 2], .1, .4)) * (.55 + .45 * i['ao'])[:, None], rough=.4, height=.002 * tupf)
        put(m, w['lid'], color=dark * .7, rough=.5)
        eyes(m, w['eye'])
        g = spots(P, row, .034)
        ring = spots(P, row, .070) - g
        put(m, .7 * np.clip(ring, 0, 1), color=dark * .6)
        put(m, g, color=GLOW * .30, rough=.35)
        m['glow'] = GLOW * g[:, None]
        return m
    o = b.light('Moosruecken', 27000)
    bake(o, paint, 3072, b)
    bones = {'becken': ((0, 1.1, 1.4), (0, 1.6, 1.36), None), 'mitte': ((0, 1.0, 1.45), (0, -.1, 1.62), 'becken'),
             'brust': ((0, -.1, 1.62), (0, -1.05, 1.66), 'mitte'), 'hals': ((0, -1.05, 1.62), (0, -1.84, 1.12), 'brust'),
             'kopf': ((0, -1.84, 1.12), (0, -2.45, .62), 'hals'), 'kiefer': ((0, -2.12, .72), (0, -2.45, .52), 'kopf'),
             'schwanz1': ((0, 1.6, 1.34), (0, 2.2, 1.05), 'becken'), 'schwanz2': ((0, 2.2, 1.05), (0, 2.85, 1.06), 'schwanz1')}
    leg_bones(bones, legs)
    rig = Rig('Moosruecken_Rig', bones)
    rig.bind(o, b, .05)
    # growing moss and hanging lichen on the plates, a thin beard under the neck, a tail tassel
    P, N = streu(b, 1500, lambda p, n: ramp(n[:, 2] + .5 * noise(p, 3.2, 4), .55, .9) * ramp(p[:, 2], 1.6, 1.85) * ramp(p[:, 1], -1.45, -1.1), .022, 21)
    rnd = np.random.default_rng(4)
    q = lambda n, a, e: rnd.uniform(a, e, n).astype(F)
    haare('Moosruecken_Moos', b, rig, .05, P, N, N * .9 + np.stack([q(len(P), -.6, .6), q(len(P), -.4, .7), q(len(P), 0, .5)], 1), q(len(P), .05, .15), q(len(P), .010, .022), [('#2c3814', '#7f9138'), ('#33401a', '#a3a94a'), ('#26331a', '#5f7d3a')], .35, 3, .10)
    P, N = streu(b, 420, lambda p, n: ramp(p[:, 2], 1.45, 1.60) * ramp(p[:, 2], 2.05, 1.8) * ramp(np.abs(n[:, 0]), .5, .8) * ramp(p[:, 1], -1.4, -1.1), .03, 22)
    haare('Moosruecken_Flechte', b, rig, .05, P, N, N * .35 + vec(0, 0, -1), q(len(P), .10, .34), q(len(P), .012, .022), [('#5d6a45', '#a5ab7c'), ('#4c5a3a', '#8f9c68')], .25, 4, .22)
    P, N = streu(b, 420, lambda p, n: ramp(-n[:, 2], .35, .7) * ramp(p[:, 1], -.98, -1.15) * ramp(p[:, 2], .60, .72), .018, 23)
    haare('Moosruecken_Bart', b, rig, .05, P, N, N * .3 + vec(0, .25, -1), q(len(P), .08, .20), q(len(P), .006, .011), [('#3a322a', '#8b7a5e'), ('#2d2722', '#6f6150')], .1, 3, .14)
    P, N = streu(b, 160, lambda p, n: ramp(p[:, 1], 2.62, 2.75), .010, 24)
    haare('Moosruecken_Quaste', b, rig, .05, P, N, N * .5 + vec(0, 1, -.3), q(len(P), .16, .34), q(len(P), .008, .014), [('#2d2722', '#8b7a5e')], .4, 4, .2)

    def walk(t):
        a = tau * t
        p = {'becken': ('turn', rot(Y, .022 * sin(a)), V((0, 0, .022 * sin(2 * a)))), 'mitte': ('turn', rot(Z, .03 * sin(a))),
             'brust': ('turn', rot(Z, -.04 * sin(a)) @ rot(X, .015 * sin(2 * a))), 'hals': ('turn', rot(X, .05 * sin(2 * a + .6)) @ rot(Z, .05 * sin(a + .5))),
             'kopf': ('turn', rot(X, -.05 * sin(2 * a + .4))), 'schwanz1': ('turn', rot(Z, .16 * sin(a))), 'schwanz2': ('turn', rot(Z, .22 * sin(a - .9)))}
        return legs_pose(rig, p, legs, t, .66, .68, .20)       # hind, middle, front one after the other: no foot reaches the place of its neighbour

    def graze(t):
        a = tau * t
        dip = .5 - .5 * cos(a)
        dip = dip * dip * (3 - 2 * dip)
        p = {'becken': ('turn', rot(Y, .010 * sin(a)), V((0, 0, .008 * sin(2 * a)))), 'mitte': ('turn', rot(X, .010 * sin(2 * a))),
             'brust': ('turn', rot(X, -.05 * dip)), 'hals': ('turn', rot(Z, .30 * sin(2 * a) * dip) @ rot(X, -.05 + .30 * dip)),
             'kopf': ('turn', rot(X, .12 - .05 * dip)), 'kiefer': ('turn', rot(X, .10 * max(0, sin(8 * a)))),
             'schwanz1': ('turn', rot(Z, .20 * sin(a))), 'schwanz2': ('turn', rot(Z, .35 * sin(2 * a - .9)))}
        return legs_pose(rig, p, legs, t, 0, .68, 0, still=True)
    rig.action('Gehen', 2.1, walk)
    rig.action('Grasen', 8, graze, step=4)
    return 'moosruecken', rig, [o], dict(speed=.66 / (.68 * 32 / 15), height=2.6)   # the clip is rounded to 32 frames


# ---------------------------------------------------------------- Kullerling
def kullerling():
    b = Body(.0036)
    n = 8
    c = np.array([(0, -.165 + i * .052, .142 + .034 * sin(pi * (i + .6) / 8.2)) for i in range(n)])
    r = np.array([.122 * (.70 + .32 * sin(pi * (i + .9) / 8.6)) for i in range(n)])
    for i in range(n):
        fill = .97 if i > 5 else .90                           # the hind plates are too tight for a gap underneath
        b.add(egg(c[i], (r[i] * fill, .052, r[i] * fill * .96)), 'skin', f's{i}', .03)
        d = c[min(n - 1, i + 1)] - c[max(0, i - 1)]
        R = turn(X, np.arctan2(d[2], d[1]))
        b.add(band(c[i] + np.array((0, .006, 0)), r[i], r[i] * 1.02, .040, .0055 if i < 6 else .0085, .06, -.42, 7, .010, R), 'plate', f's{i}', .001)
    b.path([(0, -.185, .148, .066), (0, -.235, .138, .056), (0, -.290, .118, .030), (0, -.322, .108, .018)], 'skin', 'kopf', .02)
    b.add(egg((0, -.326, .112), (.015, .012, .011)), 'nase', 'kopf', .004)
    b.add(band((0, -.215, .140), .058, .060, .040, .005, .10, .1, 5, .012, turn(X, .35)), 'plate', 'kopf', .003)
    for s in (-1, 1):
        for y, z, q, x in ((-.262, .146, .0165, .040), (-.288, .134, .0105, .030)):
            b.add(egg((s * (x - .004), y, z), (q * 1.15, q * 1.25, q * 1.2)), 'lid', 'kopf', .006)
            b.add(egg((s * (x + .0065), y - .003, z + .002), (q, q, q)), 'eye', 'kopf', .001)
        q = f'ohr{"l" if s < 0 else "r"}'
        b.add(egg((s * .078, -.196, .212), (.034, .007, .058), turn(Y, s * .62) @ turn(Z, s * .5)), 'fan', q, .006)
        b.add(cone((s * .046, -.205, .175), (s * .10, -.190, .245), .008, .003), 'fan', q, .006)
    b.path([(0, .20, .135, .045), (0, .245, .105, .026), (0, .290, .092, .012)], 'skin', 'schwanz', .02)
    legs = {}
    for m, y, par, ph in (('v', -.135, 's1', 0), ('m', .01, 's3', .66), ('h', .145, 's6', .33)):
        for s, q in ((-1, 'l'), (1, 'r')):
            hip, kn, an, toe = (s * .062, y, .095), (s * .088, y - .012, .062), (s * .086, y + .004, .026), (s * .086, y - .022, .012)
            legs[m + q] = (par, hip, kn, an, toe, ph + (.5 if s > 0 else 0), (s * .4, -1, 0))
            b.path([(*hip, .032), (*kn, .023)], 'skin', m + q + '_1', .014, 2)
            b.path([(*kn, .022), (*an, .017)], 'skin', m + q + '_2', .010, 2)
            for a in (-.5, 0, .5):
                b.add(cone((an[0], an[1], .018), (an[0] + sin(a) * .032, an[1] - cos(a) * .032, .008), .013, .007), 'nase', m + q + '_3', .006)
    crease = falten(gelenke(legs, 1.3), .0016, 7)
    for m, (par, hip, kn, an, toe, *_) in legs.items():         # claws
        for a in (-.5, 0, .5):
            e = np.array((an[0] + sin(a) * .034, an[1] - cos(a) * .034, .010))
            b.path([(*e, .0062), (*(e + np.array((sin(a) * .013, -cos(a) * .013, .001))), .0044), (*(e + np.array((sin(a) * .022, -cos(a) * .022, -.006))), .0016)], 'kralle', m + '_3', .002, 3)
    b.warp(lambda p, q: .0012 * noise(p, 24, 2) + crease(p, q))
    b.solve()
    row = onto(b, [(s * .2, y, .115) for s in (-1, 1) for y in np.linspace(-.13, .19, 7)])

    def paint(P, N, i):
        m = skin(P, N, i, hexrgb('#a98b6c'), hexrgb('#e2cfae'), hexrgb('#5f4838'), 190, .0006, mottle=14)
        w = i['tags']
        h = horn(P, i, hexrgb('#c98a52'), hexrgb('#4f2e24'), rings=48, bump=.0006)
        stripe = ramp(noise(P * vec(1, .2, 1), 16, 2) + .25 * i['edge'], -.05, .25)
        h['color'] = mix(h['color'], hexrgb('#e8d2a4') * (.5 + .5 * i['ao'])[:, None], .55 * stripe)
        f1, f2, _ = cells(P * vec(1, 1.5, 1), 62)                # each band is set with rows of small tiles
        fuge = ramp(f2 - f1, .16, .03)
        h['color'] = h['color'] * (1 - .55 * fuge)[:, None] * (1 + .16 * ramp(f1, .35, .05))[:, None]
        h['height'] = h['height'] + .0013 * ramp(f1, .55, .1) - .0010 * fuge
        put(m, w['plate'], **h)
        put(m, w['kralle'], color=hexrgb('#2c211c') * (.6 + .4 * i['ao'])[:, None], rough=.3, height=0)
        nuestern(m, P, [(s * .0065, -.337, .114) for s in (-1, 1)], .0026)
        rille(m, np.where(P[:, 1] < -.262, P[:, 2] - .1035 - .10 * (P[:, 1] + .322), 1), .0011, .0012)
        put(m, w['fan'], color=mix(hexrgb('#c4553d'), hexrgb('#efb07a'), ramp(P[:, 2], .19, .27)), rough=.55, height=.0006 * np.sin(P[:, 2] * 900) + .0007 * adern(P, 46))
        put(m, w['nase'], color=vec(.035, .027, .024), rough=.35, height=0)
        put(m, w['lid'], color=hexrgb('#e0c79c') * (.5 + .5 * i['ao'])[:, None], rough=.5)
        eyes(m, w['eye'])
        g = spots(P, row, .0075)
        put(m, g, color=GLOW * .3, rough=.4)
        m['glow'] = GLOW * g[:, None]
        return m
    o = b.light('Kullerling', 16000)
    bake(o, paint, 2048, b)
    bones = {}
    mid = 3
    for i in range(n):
        h = c[i] - (np.array((0, .026, 0)) if i > mid else np.array((0, -.026, 0)))
        bones[f's{i}'] = (h, h + np.array((0, .05 if i > mid else -.05, 0)), None if i == mid else f's{i - 1 if i > mid else i + 1}')
    order = [f's{i}' for i in (3, 2, 1, 0, 4, 5, 6, 7)]
    bones = {q: bones[q] for q in order}
    bones['kopf'] = ((0, -.19, .146), (0, -.31, .11), 's0')
    for s, q in ((-1, 'ohrl'), (1, 'ohrr')):
        bones[q] = ((s * .046, -.205, .175), (s * .1, -.19, .245), 'kopf')
    bones['schwanz'] = ((0, .205, .13), (0, .29, .092), 's7')
    leg_bones(bones, legs)
    rig = Rig('Kullerling_Rig', bones)
    rig.bind(o, b, .0012)
    BALL = .172

    def curl(k):
        """k = 0 standing, 1 closed ball resting on the ground."""
        a = 2 * pi / 9.0
        p = {f's{i}': ('turn', rot(X, (a - .03) * k if i < mid else -(a - .03) * k)) for i in range(n) if i != mid}
        p['s3'] = ('turn', rot(X, .0), V((0, 0, (BALL + .072 - c[mid][2]) * k)))
        p['kopf'] = ('turn', rot(X, 1.05 * k))
        p['schwanz'] = ('turn', rot(X, -1.0 * k))
        for q, s in (('ohrl', -1), ('ohrr', 1)):
            p[q] = ('turn', rot(X, -1.3 * k) @ rot(Y, s * .9 * k))
        for q, (par, hip, kn, an, toe, ph, pole) in legs.items():
            s = 1 if hip[0] > 0 else -1
            p[q + '_1'] = ('turn', rot(Y, s * 1.35 * k))
            p[q + '_2'] = ('turn', rot(Y, s * .7 * k))
        return p

    def rolled(t, k=1.0):
        p = curl(k)
        centre = V((0, c[mid][1], BALL))
        move = rig.motions(p)['s3']
        p['s3'] = ('set', Matrix.Translation(centre) @ rot(X, tau * t).to_matrix().to_4x4() @ Matrix.Translation(-centre) @ move)
        return p

    def walk(t):
        a = tau * t
        p = {'s3': ('turn', rot(Y, .05 * sin(a)), V((0, 0, .004 * sin(2 * a)))), 'kopf': ('turn', rot(X, .06 * sin(2 * a))),
             'schwanz': ('turn', rot(Z, .3 * sin(a)))}
        for i in range(n):
            if i != mid:
                p[f's{i}'] = ('turn', rot(Z, .05 * sin(a + i * .7)))
        for q, s in (('ohrl', -1), ('ohrr', 1)):
            p[q] = ('turn', rot(X, .12 * sin(2 * a + s)))
        return legs_pose(rig, p, legs, t, .085, .55, .028)

    def sniff(t):
        a = tau * t
        up = max(0, sin(a)) ** 2
        p = {'s2': ('turn', rot(X, -.05 * up)), 's1': ('turn', rot(X, -.09 * up)), 's0': ('turn', rot(X, -.12 * up)),
             'kopf': ('turn', rot(Z, .35 * sin(2 * a)) @ rot(X, .12 * sin(9 * a) * .5 - .15 * up + .22 * (1 - up))),
             'schwanz': ('turn', rot(Z, .2 * sin(3 * a)))}
        for q, s in (('ohrl', -1), ('ohrr', 1)):
            p[q] = ('turn', rot(X, .35 * max(0, sin(5 * a + s)) ** 6))
        return legs_pose(rig, p, legs, t, 0, .6, 0, still=True)
    rig.action('Gehen', .6, walk, step=1)                      # quick steps need every key, or the feet slide
    rig.action('Schnuppern', 5, sniff)
    rig.action('Einrollen', 1.2, lambda t: curl(ramp(min(t, 1 - t) * 2, .05, .8)), step=1)
    rig.action('Rollen', .8, rolled, step=1)
    return 'kullerling', rig, [o], dict(speed=.085 / (.55 * .6), roll=tau * BALL / .8, height=.3)


def kugel():
    """The curled Kullerling as a clean armoured ball around the x axis; the owner of the scene rolls it."""
    b = Body(.0036)
    R, n = .172, 9

    def ball(p):
        a = (np.arctan2(p[..., 2], p[..., 1]) / tau * n) % 1
        r = np.linalg.norm(p, axis=-1)
        side = np.abs(p[..., 0]) / R
        return r - R * (1 - .16 * side ** 3) - (.0085 * a - .012 * ramp(a, .93, 1.0)) * ramp(side, 1.0, .55) + .012 * ramp(side, .80, .96)
    b.add((ball, vec(-R, -R, -R) * 1.08, vec(R, R, R) * 1.08), 'plate', k=0)
    b.solve()

    def paint(P, N, i):
        h = horn(P, i, hexrgb('#c98a52'), hexrgb('#4f2e24'), rings=48, bump=.0006)
        stripe = ramp(noise(np.stack([P[:, 0], P[:, 1] * .25, P[:, 2] * .25], 1), 16, 2) + .25 * i['edge'], -.05, .25)
        h['color'] = mix(h['color'], hexrgb('#e8d2a4') * (.5 + .5 * i['ao'])[:, None], .55 * stripe)
        return h
    o = b.light('Kullerling_Kugel', 2600)
    bake(o, paint, 1024, b)
    return 'kullerling_kugel', None, [o], dict(height=2 * R, radius=R)


# ---------------------------------------------------------------- Gratlaeufer
def gratlaeufer():
    b = Body(.0062)
    b.add(egg((0, -.36, 1.03), (.165, .34, .245)), 'skin', 'brust', .10)
    b.add(egg((0, .08, 1.06), (.130, .36, .170)), 'skin', 'mitte', .10)
    b.add(egg((0, .47, 1.06), (.155, .26, .205)), 'skin', 'becken', .10)
    b.path([(0, -.56, 1.16, .135), (0, -.74, 1.38, .092), (0, -.83, 1.62, .068), (0, -.90, 1.76, .062)], 'skin', 'hals', .06)
    b.path([(0, -.86, 1.78, .074), (0, -1.00, 1.755, .064), (0, -1.16, 1.70, .038), (0, -1.24, 1.675, .026)], 'skin', 'kopf', .03)
    b.add(egg((0, -1.245, 1.678), (.030, .026, .020)), 'horn', 'kopf', .01)
    for s in (-1, 1):
        for y, z, q, x in ((-.955, 1.795, .022, .056), (-1.03, 1.775, .015, .046)):
            b.add(egg((s * (x + .004), y, z), (q * 1.15, q * 1.6, q * 1.15)), 'lid', 'kopf', .012)
            b.add(egg((s * (x + .015), y - .004, z + .002), (q, q, q)), 'eye', 'kopf', .002)
        for j in range(3):                                     # swept crest
            a = .30 + j * .30
            p0 = np.array((s * (.018 + .012 * j), -.90, 1.825 - .008 * j))
            d = np.array((s * .16 * (j + .4), cos(a) * .95, sin(a) * .62 - .05 * j))
            p1 = p0 + d * (.44 - .06 * j)
            b.path([(*p0, .024), (*(p0 + (p1 - p0) * .45 + np.array((0, 0, .025))), .021), (*p1, .004)], 'kamm', 'kopf', .010)
    # Row of copper sail plates from the neck to the hips.
    back = curve([(0, -.73, 1.50, .11), (0, -.62, 1.34, .16), (0, -.38, 1.27, .22), (0, -.08, 1.22, .25), (0, .22, 1.22, .22), (0, .48, 1.24, .16), (0, .68, 1.18, .10)], 1)[::1]
    for i, (_, y, z, q) in enumerate(back):
        own = 'hals' if y < -.6 else 'brust' if y < -.2 else 'mitte' if y < .3 else 'becken'
        for g, l in ((-.35, 1.0), (0, .86), (.35, .66)):
            d = np.array((0, sin(.75 + g), cos(.75 + g))) * q * 1.75 * l
            p0 = np.array((0, y - .02, z - .05))
            b.path([(*p0, .034), (*(p0 + d * .45 + np.array((0, -.016, 0))), .040), (*(p0 + d), .004)], 'kamm', own, .020, 4, flat=(X, .26))
    b.path([(0, .68, 1.12, .085), (0, .92, 1.02, .042), (0, 1.16, .98, .026)], 'skin', 'schwanz1', .05)
    b.path([(0, 1.16, .98, .024), (0, 1.42, 1.02, .016)], 'skin', 'schwanz2', .01)
    for a in (-.35, 0, .35):
        b.add(egg((0, 1.52, 1.04 + a * .18), (.010, .125, .040), turn(X, a * 1.5 + .15)), 'kamm', 'schwanz2', .012)
    legs = {}
    for m, s, q, ph in (('v', -1, 'l', 0), ('v', 1, 'r', .5), ('h', -1, 'l', .55), ('h', 1, 'r', .05)):
        if m == 'v':
            hip, kn, an, toe, par = (s * .115, -.42, 1.00), (s * .150, -.52, .66), (s * .145, -.40, .335), (s * .145, -.46, .03), 'brust'
        else:
            hip, kn, an, toe, par = (s * .115, .50, 1.03), (s * .165, .36, .67), (s * .150, .66, .40), (s * .150, .57, .03), 'becken'
        legs[m + q] = (par, hip, kn, an, toe, ph, (s * .1, -1 if m == 'h' else -1, 0))
        b.add(egg((s * .115, hip[1], hip[2] - .06), (.085, .125, .20)), 'skin', m + q + '_1', .06)
        b.path([(*hip, .095), (*(np.array(hip) * .4 + np.array(kn) * .6), .070), (*kn, .046)], 'skin', m + q + '_1', .03)
        b.path([(*kn, .046), (*(np.array(kn) * .6 + np.array(an) * .4), .043), (*an, .029)], 'skin', m + q + '_2', .02)
        b.path([(*an, .031), (*(np.array(an) * .4 + np.array(toe) * .6), .022), (toe[0], toe[1] + .01, .06, .026)], 'skin', m + q + '_3', .015)
        for a in (-1, 1):
            b.path([(toe[0] + a * .012, toe[1] + .01, .055, .022), (toe[0] + a * .026, toe[1] - .055, .022, .017), (toe[0] + a * .020, toe[1] - .095, .012, .007)], 'horn', m + q + '_3', .006)
    # muscles under a thin hide: shoulder, thigh, chest keel, throat, hollow above the hip
    for s in (-1, 1):
        b.add(egg((s * .135, -.44, 1.08), (.055, .12, .17), turn(X, .30)), 'skin', 'brust', .035)
        b.add(egg((s * .120, -.50, .86), (.045, .075, .13), turn(X, .12)), 'skin', 'vl_1' if s < 0 else 'vr_1', .03)
        b.add(egg((s * .135, .50, 1.00), (.055, .14, .18), turn(X, -.35)), 'skin', 'becken', .035)
        b.add(egg((s * .160, .47, .80), (.040, .075, .14), turn(X, .45)), 'skin', 'hl_1' if s < 0 else 'hr_1', .03)
        b.path([(s * .055, -.62, 1.26, .030), (s * .040, -.76, 1.48, .026), (s * .030, -.85, 1.70, .022)], 'skin', 'hals', .02)
        b.add(egg((s * .036, -1.02, 1.728), (.030, .060, .030)), 'skin', 'kopf', .015)       # cheek
    b.path([(0, -1.13, 1.668, .022), (0, -1.04, 1.690, .028), (0, -.95, 1.70, .034)], 'skin', 'kopf', .012)
    crease = falten(gelenke(legs, .8), .0035, 8)

    def rippen(p, n):
        g = ramp(np.abs(n[:, 0]), .45, .8) * ramp(p[:, 1], -.30, -.16) * ramp(p[:, 1], .30, .14) * ramp(p[:, 2], .93, 1.0) * ramp(p[:, 2], 1.22, 1.12)
        return -.0055 * g * np.cos((p[:, 1] + .22 * p[:, 2]) * 88)
    b.warp(lambda p, q: .004 * noise(p, 9, 3) + crease(p, q) + rippen(p, q))
    b.solve()
    row = onto(b, [(s * .4, y, 1.10 + .03 * sin(y * 6)) for s in (-1, 1) for y in np.linspace(-.52, .60, 10)])

    def paint(P, N, i):
        m = skin(P, N, i, hexrgb('#64706c'), hexrgb('#cfc2a8'), hexrgb('#323b3a'), 85, .0012, mottle=5)
        band_ = ramp(np.sin(P[:, 1] * 16 + 2.2 * noise(P, 3, 2)) + .4 * noise(P, 12, 2), .35, .75) * ramp(P[:, 2], .85, 1.15)
        put(m, .75 * band_, color=hexrgb('#1f2a31') * (.45 + .55 * i['ao'])[:, None])
        put(m, ramp(-P[:, 2], -.42, -.12), color=hexrgb('#27313a') * (.5 + .5 * i['ao'])[:, None])
        w = i['tags']
        ray = np.clip(.5 + .45 * np.sin((P[:, 1] * .8 - P[:, 2] * .6) * 95) * .5 + .6 * noise(P, 10, 3), 0, 1)
        tip = np.clip((P[:, 2] - 1.28) / .34, 0, 1)
        kam = mix(mix(hexrgb('#6a2f1c'), hexrgb('#c8713a'), ray), hexrgb('#f0b46a'), .7 * tip * ray)
        put(m, w['kamm'], color=kam * (.6 + .4 * i['ao'])[:, None], rough=.45, height=.0005 * ray)
        put(m, w['horn'], **horn(P, i, hexrgb('#4b4742'), hexrgb('#171513'), (0, 0, 1), 40, .0006))
        put(m, w['lid'], color=hexrgb('#b98a5e'), rough=.5)
        nuestern(m, P, [(s * .017, -1.245, 1.694) for s in (-1, 1)], .0065)
        rille(m, np.where(P[:, 1] < -1.02, P[:, 2] - 1.668 + .10 * (P[:, 1] + 1.24), 1), .0022, .0025, .75)
        eyes(m, w['eye'])
        g = spots(P, row, .015)
        put(m, g, color=GLOW * .3, rough=.4)
        m['glow'] = GLOW * g[:, None]
        return m
    o = b.light('Gratlaeufer', 22000)
    bake(o, paint, 3072, b)
    bones = {'becken': ((0, .5, 1.08), (0, .75, 1.08), None), 'mitte': ((0, .42, 1.10), (0, -.1, 1.10), 'becken'),
             'brust': ((0, -.1, 1.10), (0, -.52, 1.10), 'mitte'), 'hals': ((0, -.52, 1.14), (0, -.86, 1.74), 'brust'),
             'kopf': ((0, -.87, 1.77), (0, -1.24, 1.68), 'hals'), 'schwanz1': ((0, .68, 1.12), (0, 1.16, .98), 'becken'),
             'schwanz2': ((0, 1.16, .98), (0, 1.6, 1.05), 'schwanz1')}
    leg_bones(bones, legs)
    rig = Rig('Gratlaeufer_Rig', bones)
    rig.bind(o, b, .018)
    rnd = np.random.default_rng(5)
    q = lambda n, a, e: rnd.uniform(a, e, n).astype(F)
    f_ = [('#2a3134', '#77807a'), ('#343c3d', '#9a8f7a'), ('#232a2e', '#5c6764')]
    P, N = streu(b, 900, lambda p, n: ramp(p[:, 1], -.40, -.56) * ramp(p[:, 2], 1.12, 1.25) * ramp(-n[:, 1] - .3 * n[:, 2], -.25, .3) * ramp(p[:, 1], -.93, -.88) * ramp(p[:, 2], 1.72, 1.66), .010, 31)
    haare('Gratlaeufer_Kragen', b, rig, .018, P, N, N * .35 + vec(0, .12, -1), q(len(P), .06, .15), q(len(P), .006, .011), f_, .1, 3, .12)
    P, N = streu(b, 130, lambda p, n: ramp(-n[:, 2], .5, .8) * ramp(p[:, 1], -.98, -1.06) * ramp(p[:, 2], 1.6, 1.64), .006, 32)
    haare('Gratlaeufer_Bart', b, rig, .018, P, N, N * .2 + vec(0, .30, -1), q(len(P), .05, .15), q(len(P), .005, .008), f_[:2], .1, 3, .1)
    P, N = streu(b, 520, lambda p, n: ramp(np.abs(p[:, 0]), .10, .12) * ramp(p[:, 2], .30, .24) * ramp(p[:, 2], .10, .14), .008, 33)
    haare('Gratlaeufer_Fesseln', b, rig, .018, P, N, N * .45 + vec(0, .2, -1), q(len(P), .05, .10), q(len(P), .005, .009), [('#1b2024', '#4c5557'), ('#22282b', '#7c7461')], .1, 2, .1)
    P, N = streu(b, 190, lambda p, n: ramp(p[:, 1], 1.36, 1.44), .007, 34)
    haare('Gratlaeufer_Quaste', b, rig, .018, P, N, N * .4 + vec(0, 1, -.15), q(len(P), .10, .26), q(len(P), .006, .010), [('#6a2f1c', '#e0954f'), ('#2a3134', '#a9693c')], .35, 4, .16)

    def walk(t):
        a = tau * t
        p = {'becken': ('turn', rot(Y, .04 * sin(a)), V((0, 0, .014 * sin(2 * a)))), 'mitte': ('turn', rot(Z, .05 * sin(a))),
             'brust': ('turn', rot(Z, -.07 * sin(a))), 'hals': ('turn', rot(X, .07 * sin(2 * a + .5))), 'kopf': ('turn', rot(X, -.06 * sin(2 * a + .4))),
             'schwanz1': ('turn', rot(Z, .22 * sin(a))), 'schwanz2': ('turn', rot(Z, .30 * sin(a - .9)))}
        return legs_pose(rig, p, legs, t, .62, .62, .13, .7)

    def leap(t):
        a = tau * t
        hop = max(0, sin(a)) ** 1.0
        p = {'becken': ('turn', rot(X, .16 * sin(a + .9)), V((0, 0, .26 * hop - .06 * max(0, -sin(a))))), 'mitte': ('turn', rot(X, -.12 * sin(a + .4))),
             'brust': ('turn', rot(X, -.12 * sin(a + .4))), 'hals': ('turn', rot(X, .20 * sin(a + .2) + .15)), 'kopf': ('turn', rot(X, -.15 * sin(a + .2) - .10)),
             'schwanz1': ('turn', rot(X, -.35 * sin(a - .4))), 'schwanz2': ('turn', rot(X, -.35 * sin(a - 1.1)))}
        gal = {q: (*v[:5], {'vl': .02, 'vr': .10, 'hl': .50, 'hr': .57}[q], v[6]) for q, v in legs.items()}
        return legs_pose(rig, p, gal, t, 1.05, .40, .34, .9)

    def watch(t):
        a = tau * t
        look_ = sin(a) ** 3
        p = {'becken': ('turn', rot(X, 0), V((0, 0, .004 * sin(3 * a)))), 'hals': ('turn', rot(Z, .45 * look_) @ rot(X, .10 * sin(2 * a))),
             'kopf': ('turn', rot(Z, .55 * sin(a - .35) ** 3) @ rot(X, .10 * sin(4 * a))), 'schwanz1': ('turn', rot(Z, .25 * sin(2 * a))),
             'schwanz2': ('turn', rot(Z, .4 * sin(2 * a - .8)))}
        return legs_pose(rig, p, legs, t, 0, .6, 0, still=True)
    rig.action('Gehen', 1.15, walk)
    rig.action('Springen', .75, leap, step=1)
    rig.action('Umsehen', 7, watch, step=4)
    return 'gratlaeufer', rig, [o], dict(speed=.62 / (.62 * 1.15), leap=1.05 / (.40 * .75), height=1.9)


# ---------------------------------------------------------------- Uferstelzer
def uferstelzer():
    b = Body(.0098)

    def dome(p):
        """Bell with three broad lobes and fine ribs."""
        a = np.arctan2(p[..., 0], -p[..., 1])
        r = np.sqrt(p[..., 0] ** 2 + p[..., 1] ** 2)
        w = 1 + .10 * np.cos(3 * a + pi) + .012 * np.cos(24 * a)
        z = p[..., 2] - 2.02
        k = np.sqrt((r / (.56 * w)) ** 2 + (z / .36) ** 2)
        return np.maximum((k - 1) * .36, -z - .03 * np.cos(12 * a) * ramp(r, .3, .6))
    b.add((dome, vec(-.7, -.7, 1.95), vec(.7, .7, 2.42)), 'dach', 'leib', .02)
    b.add(egg((0, 0, 2.00), (.40, .40, .17)), 'skin', 'leib', .05)
    b.add(egg((0, 0, 1.80), (.155, .155, .17)), 'licht', 'leib', .02)
    for a in np.radians((-38, -13, 13, 38)):
        q = np.array((sin(a) * .43, -cos(a) * .43, 1.975))
        b.add(egg(q, (.052, .052, .046)), 'lid', 'leib', .03)
        b.add(egg(q + np.array((sin(a), -cos(a), -.1)) * .026, (.034, .034, .034)), 'eye', 'leib', .003)
    fil = {}
    for i in range(9):
        a = i * tau / 9 + .2
        g = f'faden{i % 3}'
        L = .62 + .24 * sin(i * 2.3)
        p = [(sin(a) * .22, cos(a) * .22, 1.90, .026), (sin(a) * .25, cos(a) * .25, 1.62, .017), (sin(a + .2) * .21, cos(a + .2) * .21, 1.62 - L * .5, .0135), (sin(a + .5) * .24, cos(a + .5) * .24, 1.62 - L, .0145)]
        c = curve(p, 4)
        for q0, q1 in zip(c, c[1:]):
            b.add(cone(q0[:3], q1[:3], q0[3], q1[3]), 'faden', g + ('a' if q0[2] > 1.42 else 'b'), .008)
        b.add(egg(p[-1][:3], (.021, .021, .032)), 'licht', g + 'b', .008)
        fil[g] = 1
    legs = {}
    for q, deg, ph in (('h', 0, 0), ('l', 126, .36), ('r', 234, .68)):
        a = np.radians(deg)
        u = np.array((-sin(a), cos(a), 0))
        hip, kn, an = u * .34 + np.array((0, 0, 2.02)), u * .92 + np.array((0, 0, 2.76)), u * 1.10 + np.array((0, 0, .13))
        toe = an + np.array((0, -.12, -.10))
        legs[q] = ('leib', hip, kn, an, toe, ph, tuple(u * .6 + np.array((0, 0, 1))))
        b.path([(*hip, .075), (*(hip * .5 + kn * .5 + np.array((0, 0, .03))), .042), (*kn, .036)], 'bein', q + '_1', .05)
        b.add(egg(kn, (.052, .052, .060)), 'gelenk', q + '_2', .02)
        b.path([(*kn, .036), (*(kn * .72 + an * .28), .027), (*(kn * .42 + an * .58), .023), (*an, .021)], 'bein', q + '_2', .02)
        b.add(egg(kn * .52 + an * .48, (.032, .032, .052)), 'gelenk', q + '_2', .02)
        b.add(egg(an, (.045, .045, .05)), 'gelenk', q + '_3', .02)
        for s in (-.8, 0, .8):
            t = an + np.array((sin(s) * .22, -cos(s) * .22, -.112))
            b.path([(*an, .026), (*(an * .5 + t * .5 + np.array((0, 0, .02))), .020), (*t, .012)], 'bein', q + '_3', .015)
        b.add(egg(an + np.array((0, -.10, -.105)), (.13, .11, .008)), 'bein', q + '_3', .01)
        for j in range(7):                                     # thorns along the shin
            t = .10 + .115 * j
            c, w = kn * (1 - t) + an * t, u * cos(j * 2.4) + np.array((-u[1], u[0], 0)) * sin(j * 2.4)
            b.add(cone(c + w * .012, c + w * .050 + np.array((0, 0, -.022)), .012, .0035), 'gelenk', q + '_2', .008)
    for j in range(16):                                        # lamellae under the bell
        a = j * tau / 16 + .1
        c = np.array((sin(a), -cos(a), 0))
        b.path([(*(c * .16 + np.array((0, 0, 1.90))), .013), (*(c * .30 + np.array((0, 0, 1.885))), .016), (*(c * .47 + np.array((0, 0, 1.985))), .010)], 'faden', 'leib', .012, 3, flat=((-c[1], c[0], 0), .45))
    for j in range(5):                                         # lobes of the light organ
        a = j * tau / 5
        b.add(egg((sin(a) * .085, cos(a) * .085, 1.70), (.062, .062, .085)), 'licht', 'leib', .012)
    crease = falten(gelenke(legs, .5), .004, 9)
    b.warp(lambda p, n: crease(p, n) + .003 * noise(p, 12, 2) * ramp(p[:, 2], 2.05, 2.1))
    b.solve()
    for q_, n_ in zip(*streu(b, 34, lambda p, n: ramp(n[:, 2], .35, .7) * ramp(p[:, 2], 2.10, 2.18) * ramp(np.hypot(p[:, 0], p[:, 1]), .56, .4), .055, 8)):
        w = .010 + .013 * abs(sin(q_[0] * 91 + q_[1] * 47))    # pearls on the bell
        b.add(egg(q_, (w, w, w)), 'perle', 'leib', .006)
    b.solve()

    def paint(P, N, i):
        a = np.arctan2(P[:, 0], -P[:, 1])
        r = np.hypot(P[:, 0], P[:, 1])
        w = i['tags']
        m = skin(P, N, i, hexrgb('#c9b9a0'), hexrgb('#e6d8c2'), hexrgb('#8a7a6d'), 70, .001, mottle=5)
        rib = .5 + .5 * np.cos(24 * a)
        n = noise(P, 6, 4)
        top = mix(hexrgb('#d9c7a6'), hexrgb('#4d4a78'), ramp(.62 - r + .10 * n + .05 * rib, .10, .42))
        top = mix(top, hexrgb('#b7653f'), .75 * ramp(r + .06 * n, .52, .60))
        ad = adern(np.stack([np.cos(a) * 1.2, np.sin(a) * 1.2, r * 1.3], 1), 5.5, .07) * ramp(r, .08, .2)
        top = mix(top, hexrgb('#2b2852'), .55 * ad)
        f1 = cells(P * vec(1, 1, .5), 26)[0]
        top = mix(top, hexrgb('#f0e2c0'), .55 * ramp(f1, .22, .14) * ramp(r, .16, .4))
        put(m, w['dach'], color=top * (.75 + .35 * rib)[:, None] * (.5 + .5 * i['ao'])[:, None], rough=.32 + .1 * n, height=.004 * rib + .0015 * noise(P, 30, 3) + .0022 * ad)
        put(m, w['perle'], color=hexrgb('#efe6cf') * (.6 + .4 * i['ao'])[:, None], rough=.18, height=0)
        ring = ramp(np.sin(P[:, 2] * 9 + 2.5 * noise(P, 3, 3)), .55, .95)
        put(m, w['bein'], color=mix(hexrgb('#2c2c46'), hexrgb('#c7b8a2'), .8 * ring) * (.6 + .4 * i['ao'])[:, None], rough=.5, height=.0012 * noise(P * vec(1, 1, .15), 90, 2))
        put(m, w['gelenk'], color=hexrgb('#8e5a44') * (.6 + .4 * i['ao'])[:, None], rough=.45, height=.002 * noise(P, 60, 2))
        put(m, w['faden'], color=hexrgb('#cdb6c0'), rough=.3, height=.001 * np.sin(P[:, 2] * 300))
        put(m, w['lid'], color=hexrgb('#5b4a52'), rough=.4)
        eyes(m, w['eye'])
        g = w['licht'] * (.55 + .45 * np.clip(.6 + noise(P, 14, 2), 0, 1))
        put(m, w['licht'], color=GLOW * .55, rough=.25, height=0)
        edge = w['dach'] * ramp(np.cos(24 * a), .72, .98) * ramp(r, .53, .57) * (1 - ramp(P[:, 2], 2.06, 2.12))
        put(m, edge, color=GLOW * .4)
        m['glow'] = GLOW * np.clip(g + edge, 0, 1)[:, None]
        return m
    o = b.light('Uferstelzer', 24000)
    bake(o, paint, 3072, b)
    bones = {'leib': ((0, 0, 2.0), (0, 0, 2.4), None)}
    for i in range(3):
        a = i * tau / 9 + .2
        bones[f'faden{i}a'] = ((0, 0, 1.88), (0, 0, 1.42), 'leib')
        bones[f'faden{i}b'] = ((0, 0, 1.42), (0, 0, .95), f'faden{i}a')
    leg_bones(bones, legs)
    rig = Rig('Uferstelzer_Rig', bones)
    rig.bind(o, b, .02)
    rnd = np.random.default_rng(6)
    q = lambda n, a, e: rnd.uniform(a, e, n).astype(F)
    P, N = streu(b, 420, lambda p, n: ramp(np.hypot(p[:, 0], p[:, 1]), .50, .54) * ramp(p[:, 2], 2.08, 2.03) * ramp(p[:, 2], 1.93, 1.96) * ramp(np.hypot(p[:, 0], p[:, 1]), .74, .70), .010, 41)
    haare('Uferstelzer_Fransen', b, rig, .02, P, N, N * .25 + vec(0, 0, -1), q(len(P), .10, .30), q(len(P), .007, .012), [('#b7653f', '#f3d7b4'), ('#8b4a55', '#e9b7a6')], .05, 5, .16, rough=.4)
    P, N = streu(b, 260, lambda p, n: ramp(p[:, 2], .62, .45) * ramp(p[:, 2], .12, .2), .012, 42)
    haare('Uferstelzer_Algen', b, rig, .02, P, N, N * .5 + vec(0, 0, -1), q(len(P), .05, .15), q(len(P), .006, .012), [('#2c3a1e', '#6f7f3b'), ('#3a3320', '#8a8246')], .1, 3, .2)

    def drift(t, k):
        a = tau * t
        p = {}
        for i in range(3):
            p[f'faden{i}a'] = ('turn', rot(X, .13 * sin(a * k + i * 2.1)) @ rot(Y, .10 * sin(a * k + 1 + i * 1.7)))
            p[f'faden{i}b'] = ('turn', rot(X, .24 * sin(a * k - 1 + i * 2.1)) @ rot(Y, .18 * sin(a * k + i * 1.7)))
        return p

    def walk(t):
        a = tau * t
        p = drift(t, 1)
        p['leib'] = ('turn', rot(Y, .05 * sin(a + .6)) @ rot(X, .04 * sin(a + 2)), V((.07 * sin(a + .6), 0, .035 * sin(3 * a))))
        return legs_pose(rig, p, legs, t, 1.15, .70, .55, .5)

    def stand(t):
        a = tau * t
        p = drift(t, 2)
        p['leib'] = ('turn', rot(Y, .02 * sin(a)) @ rot(X, .05 * sin(a + 1)), V((.03 * sin(a), 0, -.10 - .10 * sin(a))))
        return legs_pose(rig, p, legs, t, 0, .7, 0, still=True)
    rig.action('Gehen', 3.6, walk)
    rig.action('Fischen', 8, stand, step=4)
    return 'uferstelzer', rig, [o], dict(speed=1.15 / (.70 * 3.6), height=2.85)


# ---------------------------------------------------------------- Segelrochen
def segelrochen():
    b = Body(.0074)
    span = 1.72

    def lead(s): return -.60 + .42 * s + .98 * s ** 3
    def trail(s): return .56 - .22 * s + .46 * s ** 2 - .075 * np.abs(np.sin(pi * (s * 5 + .5))) * ramp(s, .05, .2)
    def level(s): return .02 + .13 * s ** 1.5

    def panel(s0, s1, side):
        def f(p):
            x = p[..., 0] * side
            s = np.clip((x - .05) / span, 0, 1)
            y0, y1 = lead(s), trail(s)
            v = np.clip((p[..., 1] - y0) / np.maximum(y1 - y0, .02), 0, 1)
            th = .0105 + .045 * (1 - s) ** 2 * np.sin(pi * np.clip(v, .02, .98) ** .6) + .010 * (1 - v)
            z = level(s) + .030 * np.sin(pi * v)
            plan = np.maximum(np.maximum(y0 - p[..., 1], p[..., 1] - y1), np.maximum(x - .05 - span * s1, .05 + span * s0 - x)) * .8
            return np.maximum(np.abs(p[..., 2] - z) - th, plan)
        lo, hi = vec(.05 + span * s0, -.62, -.10), vec(.05 + span * s1, .86, .28)
        return (f, lo, hi) if side > 0 else (f, vec(-hi[0], lo[1], lo[2]), vec(-lo[0], hi[1], hi[2]))
    for q, side in (('l', -1), ('r', 1)):
        for j, (s0, s1) in enumerate(((0, .34), (.34, .68), (.68, 1))):
            b.add(panel(s0, s1, side), 'haut', f'fl{q}{j + 1}', 0)
        for v0, s1, v1 in ((.10, 1.0, .5), (.26, .90, .98), (.42, .70, .98), (.58, .50, .98), (.74, .30, .98)):
            pts = []
            for t in np.linspace(0, 1, 9):
                s = .02 + t * (s1 - .03)
                v = v0 + (v1 - v0) * t ** 1.6
                pts.append((side * (.05 + span * s), lead(s) + (trail(s) - lead(s)) * v, level(s) + .030 * sin(pi * v) + .008 * (1 - s), .021 - .012 * t))
            for p0, p1 in zip(pts, pts[1:]):
                s = (abs(p0[0]) - .05) / span
                b.add(cone(p0[:3], p1[:3], p0[3], p1[3]), 'rippe', f'fl{q}{1 if s < .34 else 2 if s < .68 else 3}', .02)
        b.path([(side * .10, -.52, .0, .055), (side * .17, -.70, -.02, .045), (side * .15, -.86, -.06, .020)], 'skin', 'kopf', .03, flat=(X, .55))
        for y, x, r in ((-.57, .135, .024), (-.50, .165, .017)):
            b.add(egg((side * x, y, .070), (r * 1.5, r * 1.6, r * 1.2)), 'lid', 'kopf', .015)
            b.add(egg((side * (x + .010), y - .006, .080), (r, r, r)), 'eye', 'kopf', .002)
        c = curve([(side * .07, .58, .02, .030), (side * .13, 1.05, .0, .017), (side * .10, 1.62, .03, .013), (side * .16, 2.2, .0, .011)], 5)
        for p0, p1 in zip(c, c[1:]):
            b.add(cone(p0[:3], p1[:3], p0[3], p1[3]), 'schweif', f'sw{q}{1 if p0[1] < 1.1 else 2 if p0[1] < 1.65 else 3}', .01)
        b.add(egg((side * .165, 2.26, 0), (.045, .13, .012)), 'schweif', f'sw{q}3', .01)
    b.add(egg((0, -.12, .035), (.20, .62, .115)), 'skin', 'rumpf', .07)
    b.add(egg((0, -.56, .025), (.17, .17, .075)), 'skin', 'kopf', .05)
    b.path([(0, .3, .06, .07), (0, .62, .03, .035)], 'skin', 'rumpf', .05)
    for j in range(9):                                         # spine with small swept thorns
        y = -.36 + j * .105
        z = .035 + .115 * max(0, 1 - ((y + .12) / .62) ** 2) ** .5
        b.path([(0, y, z - .012, .020 - .001 * j), (0, y + .05, z + .030 - .002 * j, .011), (0, y + .10, z + .040 - .002 * j, .003)], 'horn', 'rumpf', .010, 3)
    for side in (-1, 1):
        for j in range(5):                                     # gill slits underneath
            b.add(egg((side * (.105 + .012 * j), -.36 + .072 * j, -.055), (.050, .0085, .045), turn(Z, side * .35)), 'kieme', 'rumpf', .008, cut=True)
        b.path([(side * .055, -.70, -.015, .010), (side * .075, -.86, -.075, .007), (side * .060, -1.02, -.090, .003)], 'skin', 'kopf', .008, 4)
    b.solve()

    def paint(P, N, i):
        x = np.abs(P[:, 0])
        s = np.clip((x - .05) / span, 0, 1)
        v = np.clip((P[:, 1] - lead(s)) / np.maximum(trail(s) - lead(s), .02), 0, 1)
        n = noise(P, 5, 4)
        up = ramp(N[:, 2], -.15, .15)
        w = i['tags']
        m = skin(P, N, i, hexrgb('#24505c'), hexrgb('#dfd3bd'), hexrgb('#10272f'), 95, .0008, mottle=4)
        f1, f2, who = cells(P * vec(1, 1, 0), 9)
        top = mix(hexrgb('#1d4a58'), hexrgb('#3d8a8c'), np.clip(.5 + .8 * n, 0, 1))
        top = mix(top, hexrgb('#0f2831'), .42 * ramp(f2 - f1 + .12 * n, .30, .02))
        rim = ramp(v + .05 * n, .74, .95) * ramp(s, 0, .1)
        top = mix(top, hexrgb('#d8793f'), .9 * rim)
        top = mix(top, hexrgb('#f3cf8f'), .8 * ramp(v, .955, .99) * ramp(s, 0, .1))
        low = mix(hexrgb('#e8dcc6'), hexrgb('#c98f72'), .55 * rim + .25 * ramp(n, 0, .6))
        wing = w['haut'] + w['rippe']
        put(m, wing, color=mix(low, top, up), rough=.42 + .1 * n, height=.0018 * noise(P * vec(1, 1, 0), 22, 3))
        ad = adern(np.stack([P[:, 0] * 1.6, P[:, 1] * .55, P[:, 2] * 0], 1), 11, .10) * w['haut']      # fine vessels in the membrane
        m['color'] = mix(m['color'], mix(hexrgb('#a4604a'), hexrgb('#0b2028'), up), .50 * ad)
        m['height'] = m['height'] + .0012 * ad + .0010 * np.sin(v * 160) * w['haut']
        ringe = cells(P * vec(1, 1, 0) + vec(3.1, 0, 0), 6.5)[0]
        m['color'] = mix(m['color'], hexrgb('#7fc4b4'), .55 * up * w['haut'] * np.exp(-((ringe - .26) / .035) ** 2) * ramp(s, .1, .3))
        put(m, w['rippe'] * .45, color=mix(hexrgb('#caa787'), hexrgb('#0e2229'), up))
        put(m, w['horn'], **horn(P, i, hexrgb('#c9b28c'), hexrgb('#3b2c24'), rings=60, bump=.0006))
        spalt = np.zeros(len(P), F)
        for side in (-1, 1):
            for j in range(5):
                q_ = P - vec(side * (.105 + .012 * j), -.36 + .072 * j, -.07)
                spalt = np.maximum(spalt, np.exp(-((q_[:, 1] - side * q_[:, 0] * .36) / .009) ** 2) * ramp(np.abs(q_[:, 0]), .055, .04) * ramp(-N[:, 2], .1, .4))
        put(m, .85 * spalt, color=hexrgb('#5b2320'), rough=.4)
        put(m, w['schweif'], color=mix(hexrgb('#1d4a58'), hexrgb('#d8793f'), ramp(P[:, 1], 1.0, 2.2)), rough=.4)
        put(m, w['lid'], color=hexrgb('#0c1d23'), rough=.4)
        eyes(m, w['eye'])
        g = np.zeros(len(P), F)
        for v0, s1, v1 in ((.26, .90, .98), (.42, .70, .98), (.58, .50, .98)):
            for t in np.linspace(.35, 1, 6):
                q = .02 + t * (s1 - .03)
                u = v0 + (v1 - v0) * t ** 1.6
                c = (.05 + span * q, lead(q) + (trail(q) - lead(q)) * u)
                g = np.maximum(g, 1 - ramp(np.hypot(x - c[0], P[:, 1] - c[1]), .008, .019))
        g = g * wing
        put(m, g, color=GLOW * .4)
        m['glow'] = GLOW * g[:, None]
        return m
    o = b.light('Segelrochen', 22000, 75)
    bake(o, paint, 3072, b, project=False)
    bones = {'rumpf': ((0, .1, .04), (0, -.4, .04), None), 'kopf': ((0, -.42, .03), (0, -.8, 0), 'rumpf')}
    for q, side in (('l', -1), ('r', 1)):
        for j, (s0, s1) in enumerate(((0, .34), (.34, .68), (.68, 1))):
            f = lambda s: (side * (.05 + span * s), (lead(s) + trail(s)) / 2, level(s))
            bones[f'fl{q}{j + 1}'] = (f(s0), f(s1), f'fl{q}{j}' if j else 'rumpf')
        for j, (y0, y1) in enumerate(((.58, 1.1), (1.1, 1.65), (1.65, 2.35))):
            bones[f'sw{q}{j + 1}'] = ((side * .1, y0, .01), (side * .12, y1, .01), f'sw{q}{j}' if j else 'rumpf')
    rig = Rig('Segelrochen_Rig', bones)
    rig.bind(o, b, .075)
    rnd = np.random.default_rng(7)
    q = lambda n, a, e: rnd.uniform(a, e, n).astype(F)
    rand = lambda p: ramp((p[:, 1] - lead((np.abs(p[:, 0]) - .05).clip(0) / span)) / np.maximum(trail((np.abs(p[:, 0]) - .05).clip(0) / span) - lead((np.abs(p[:, 0]) - .05).clip(0) / span), .02), .95, .985)
    P, N = streu(b, 420, lambda p, n: rand(p) * ramp(np.abs(p[:, 0]), .12, .2), .012, 51)
    haare('Segelrochen_Saum', b, rig, .075, P, N * vec(0, 0, 1) + vec(0, 0, .2), np.stack([P[:, 0] * .10, np.ones(len(P)), q(len(P), -.15, .1)], 1), q(len(P), .06, .20), q(len(P), .007, .013), [('#d8793f', '#f6d79a'), ('#b4532f', '#f3cf8f')], .15, 4, .12, rough=.5)

    def fly(power, tail):
        def pose(t):
            a = tau * t
            p = {'rumpf': ('turn', rot(X, .05 * power * sin(a + 1.2)), V((0, 0, -.10 * power * sin(a)))), 'kopf': ('turn', rot(X, -.05 * power * sin(a + 1.2)))}
            for q, side in (('l', 1), ('r', -1)):
                for j, (amp, lag) in enumerate(((.42, 0), (.40, .75), (.50, 1.5))):
                    p[f'fl{q}{j + 1}'] = ('turn', rot(Y, side * (power * amp * sin(a - lag) + .05)) @ rot(X, .10 * power * cos(a - lag)))
                for j in range(3):
                    p[f'sw{q}{j + 1}'] = ('turn', rot(X, tail * sin(a - 1.4 - j * .9)) @ rot(Z, side * .05 * sin(a - j)))
            return p
        return pose
    rig.action('Fliegen', 2.2, fly(1.0, .16))
    rig.action('Gleiten', 5, fly(.22, .10), step=4)
    return 'segelrochen', rig, [o], dict(speed=5.5, height=.5)


# ---------------------------------------------------------------- Duenenpflug
def duenenpflug():
    b = Body(.0095)
    b.add(clip(egg((0, -.42, .10), (.80, .70, .50)), (0, 0, .03), (0, 0, -1)), 'schild', 'kopf', .03)
    b.add(egg((0, -.52, .085), (.98, .72, .065)), 'schild', 'kopf', .12)
    for s in (-1, 1):                                          # cheek spines
        b.path([(s * .90, -.42, .09, .062), (s * .98, .02, .10, .045), (s * .88, .48, .12, .010)], 'schild', 'kopf', .05, flat=(Z, .6))
        for y, x, r in ((-.72, .30, .042), (-.60, .42, .030)):
            z = .10 + .5 * (max(0, 1 - (x / .8) ** 2 - ((y + .42) / .7) ** 2)) ** .5
            b.add(egg((s * x, y, z), (r * 1.7, r * 1.9, r * 1.3)), 'lid', 'kopf', .03)
            b.add(egg((s * (x + .012), y - .022, z + .022), (r, r, r)), 'eye', 'kopf', .003)
    for s in (-.42, 0, .42):                                   # three keels
        pts = [(s, y, .10 + .5 * max(0, 1 - (s / .8) ** 2 - ((y + .42) / .7) ** 2) ** .5) for y in np.linspace(-.95 + abs(s) * .5, .12, 7)]
        for p0, p1 in zip(pts, pts[1:]):
            b.add(cone(p0, p1, .020, .032), 'schild', 'kopf', .05)
    n = 6
    seg = [(.22 + i * .205, .66 - .083 * i, .46 - .055 * i) for i in range(n)]
    for i, (y, rx, rz) in enumerate(seg):
        b.add(egg((0, y, .10), (rx * .90, .19, rz * .86)), 'skin', f's{i}', .03)
        b.add(band((0, y, .06), rx, rz, .135, .016, .06, .08, 9, .035), 'platte', f's{i}', .008)
        for s in (-1, 1):
            b.add(egg((s * (rx + .10), y + .06, .085), (.17, .085, .020), turn(Z, s * .45)), 'flosse', f'fl{i}{"l" if s < 0 else "r"}', .02)
            if 0 < i < 5:
                q = f'se{i}{"l" if s < 0 else "r"}'
                x = rx * .42
                z = .06 + rz * (1 - .42 ** 2) ** .5
                h = .50 - .05 * abs(i - 2)
                b.add(egg((s * (x + .02), y + .05, z + h * .44), (.0145, .115, h * .56), turn(X, -.35) @ turn(Y, 0)), 'segel', q, .012)
                for a in (-.3, .05, .4):
                    b.add(cone((s * x, y, z - .02), (s * (x + .02), y + .05 + sin(a + .35) * h * .80, z + cos(a) * h * .92), .017, .009), 'segel', q, .010)
    b.path([(0, 1.36, .14, .115), (0, 1.62, .14, .055), (0, 1.98, .19, .026), (0, 2.28, .27, .008)], 'platte', 'stachel', .05)
    for s in (-1, 1):                                          # jointed feelers in front, spikes along the shield rim and the tail
        b.path([(s * .16, -1.10, .10, .024), (s * .30, -1.34, .22, .017), (s * .52, -1.48, .20, .012), (s * .70, -1.50, .10, .005)], 'fuehler', 'kopf', .02, 6)
        for j in range(9):
            a = .22 + j * .155
            c = np.array((s * sin(a) * .97, -.52 - cos(a) * .71, .085))
            b.path([(*c, .030), (*(c + np.array((s * sin(a), -cos(a), .10)) * (.075 + .03 * (j % 2))), .006)], 'schild', 'kopf', .02, 2)
        for j in range(5):
            b.add(cone((s * .055 * (1 - j * .16), 1.52 + j * .13, .16 + j * .024), (s * (.14 - .018 * j), 1.60 + j * .13, .20 + j * .026), .018 - .002 * j, .003), 'platte', 'stachel', .01)
    b.warp(lambda p, q: .005 * noise(p, 7, 3))
    b.solve()
    fern = lambda p: np.min([np.hypot(np.abs(p[:, 0]) - x, p[:, 1] - y) for x, y in ((.30, -.72), (.42, -.60))], 0) > .13    # not on the eyes
    hoch = lambda p, n: fern(p) * ramp(n[:, 2], .25, .6) * ramp(p[:, 1], .10, .0) * ramp(p[:, 2], .16, .22)
    for q_, n_ in zip(*streu(b, 95, hoch, .075, 6)):           # tubercles on the shield
        w = .012 + .016 * abs(sin(q_[0] * 61 + q_[1] * 83))
        b.add(egg(q_, (w * 1.2, w * 1.2, w)), 'warze', 'kopf', .012)
    kiel = lambda p, n: ramp(n[:, 2], .1, .5) * ramp(p[:, 1], .16, .22) * ramp(np.abs(p[:, 0]), .05, .10)
    for q_, n_ in zip(*streu(b, 90, kiel, .070, 7)):
        w = .009 + .012 * abs(sin(q_[0] * 71 + q_[1] * 43))
        b.add(egg(q_ + n_ * .004, (w, w * 1.5, w)), 'warze', f's{int(np.clip(round((q_[1] - .22) / .205), 0, 5))}', .010)
    b.solve()
    row = onto(b, [(s * 1.2, y, .22) for s in (-1, 1) for y in np.linspace(-.75, .0, 5)])

    def paint(P, N, i):
        w = i['tags']
        m = skin(P, N, i, hexrgb('#a9764a'), hexrgb('#dcc095'), hexrgb('#5b3b28'), 60, .0015, mottle=5)
        n = noise(P, 4, 4)
        h = horn(P, i, hexrgb('#c99a62'), hexrgb('#5d3a26'), (0, 1, .2), 14, .0025)
        h['color'] = mix(h['color'], hexrgb('#e4c998') * (.45 + .55 * i['ao'])[:, None], .55 * ramp(n + .5 * i['edge'], .0, .5))
        h['color'] = mix(h['color'], hexrgb('#6d3a2b') * (.45 + .55 * i['ao'])[:, None], .7 * ramp(cells(P, 11)[0], .28, .16))
        put(m, w['schild'] + w['platte'], **h)
        ray = .5 + .5 * np.sin(np.arctan2(P[:, 1] % .205 - .1, P[:, 2] - .25) * 34)
        tip = ramp(P[:, 2], .48, .76)
        put(m, w['warze'], color=mix(hexrgb('#e0bd84'), hexrgb('#8d5a35'), ramp(n, -.3, .4)) * (.45 + .55 * i['ao'])[:, None], rough=.45, height=.001 * noise(P, 60, 2))
        put(m, w['fuehler'], color=mix(hexrgb('#5d3a26'), hexrgb('#e4c998'), .5 + .5 * np.sin(np.linalg.norm(P - vec(0, -1.1, .1), axis=1) * 130)) * (.6 + .4 * i['ao'])[:, None], rough=.45, height=.002 * np.sin(np.linalg.norm(P - vec(0, -1.1, .1), axis=1) * 130))
        put(m, w['segel'], color=mix(mix(hexrgb('#7a2f35'), hexrgb('#c25a45'), ray), hexrgb('#f0a45e'), tip), rough=.5, height=.002 * ray + .0016 * adern(P * vec(.2, 1, 1), 15))
        put(m, w['flosse'], color=mix(hexrgb('#8d5a3d'), hexrgb('#e0c08c'), ramp(np.abs(P[:, 0]), .3, .8)), rough=.6)
        sand = ramp(N[:, 2] + .7 * n + .6 * ramp(-i['edge'], 0, .3), 1.0, 1.35) * (1 - w['segel']) * (1 - w['eye'])
        put(m, .8 * sand, color=hexrgb('#d9b47c') * (1 + .15 * noise(P, 90, 2))[:, None], rough=.95)
        put(m, w['lid'], color=hexrgb('#3e271d'), rough=.5)
        eyes(m, w['eye'])
        g = spots(P, row, .026)
        put(m, g, color=GLOW * .3, rough=.4)
        m['glow'] = GLOW * g[:, None]
        return m
    o = b.light('Duenenpflug', 25000)
    bake(o, paint, 3072, b)
    bones = {'kopf': ((0, .08, .15), (0, -.8, .15), None)}
    for i, (y, rx, rz) in enumerate(seg):
        bones[f's{i}'] = ((0, y - .10, .15), (0, y + .10, .15), f's{i - 1}' if i else 'kopf')
        for s, q in ((-1, 'l'), (1, 'r')):
            bones[f'fl{i}{q}'] = ((s * rx, y + .04, .09), (s * (rx + .25), y + .1, .08), f's{i}')
            if 0 < i < 5:
                bones[f'se{i}{q}'] = ((s * rx * .42, y, .06 + rz * .9), (s * rx * .45, y + .05, .5 + rz * .5), f's{i}')
    bones['stachel'] = ((0, 1.38, .14), (0, 2.28, .25), 's5')
    rig = Rig('Duenenpflug_Rig', bones)
    rig.bind(o, b, .02)
    rnd = np.random.default_rng(8)
    q = lambda n, a, e: rnd.uniform(a, e, n).astype(F)
    P, N = streu(b, 620, lambda p, n: ramp(p[:, 2], .075, .055) * ramp(np.hypot(p[:, 0] / .98, (p[:, 1] + .52) / .72), .90, .97) * ramp(p[:, 1], .1, -.1), .010, 61)
    out_ = np.stack([P[:, 0], P[:, 1] + .52, P[:, 0] * 0], 1)
    haare('Duenenpflug_Borsten', b, rig, .02, P, N, einheit(out_) + vec(0, 0, -.25), q(len(P), .06, .15), q(len(P), .006, .011), [('#6d4a2d', '#e6cb98'), ('#4a3122', '#c49a62')], .25, 3, .1)
    P, N = streu(b, 420, lambda p, n: ramp(p[:, 1], .2, .3) * ramp(p[:, 1], 1.5, 1.35) * ramp(np.abs(n[:, 0]), .4, .7) * ramp(p[:, 2], .30, .18) * ramp(p[:, 2], .04, .08), .012, 62)
    haare('Duenenpflug_Saum', b, rig, .02, P, N, N * .5 + vec(0, .6, -.5), q(len(P), .05, .13), q(len(P), .006, .010), [('#6d4a2d', '#e6cb98')], .2, 3, .1)

    def pose_(yaw, row_, sails, lift):
        def pose(t):
            a = tau * t
            p = {'kopf': ('turn', rot(Z, yaw * sin(a)) @ rot(X, lift * sin(a + 1)), V((0, 0, .02 * abs(lift) * 10 * sin(a))))}
            for i in range(n):
                p[f's{i}'] = ('turn', rot(Z, -yaw * 1.1 * sin(a - i * .5)))
                for s, q in ((-1, 'l'), (1, 'r')):
                    p[f'fl{i}{q}'] = ('turn', rot(Y, -s * row_ * sin(2 * a - i * .8 + (pi if s > 0 else 0))) @ rot(Z, row_ * .8 * cos(2 * a - i * .8 + (pi if s > 0 else 0))))
                    if 0 < i < 5:
                        k = sails(t, i)
                        p[f'se{i}{q}'] = ('turn', rot(Y, s * k) @ rot(X, -.25 * k))
            p['stachel'] = ('turn', rot(Z, -yaw * 3 * sin(a - 3)) @ rot(X, .1 * sin(a)))
            return p
        return pose
    rig.action('Gleiten', 1.8, pose_(.09, .45, lambda t, i: .85 + .05 * sin(tau * t + i), .015))
    rig.action('Waermen', 8, pose_(.02, .10, lambda t, i: .75 * (1 - ramp(.5 - .5 * cos(tau * (t - i * .02)), .15, .7)) + .1 * sin(tau * 2 * t + i) * .3, .008), step=4)
    return 'duenenpflug', rig, [o], dict(speed=.75, height=.95)


# ---------------------------------------------------------------- Glimmer
def glimmer():
    b = Body(.0009)
    b.path([(0, -.030, .0, .0065), (0, -.012, .003, .0100), (0, .006, .004, .0095)], 'skin', 'leib', .006)
    for j in range(5):
        b.add(egg((0, .014 + j * .0085, .002 - j * .0014), (.0092 - .0009 * j, .0066, .0088 - .0009 * j)), 'skin', 'leib', .0015)
    b.add(egg((0, .058, -.006), (.0095, .013, .0095)), 'licht', 'leib', .002)
    for s in (-1, 1):
        b.add(egg((s * .0062, -.034, .0035), (.0050, .0050, .0052)), 'eye', 'leib', .0008)
        b.add(egg((s * .0036, -.0385, .0005), (.0026, .0026, .0026)), 'eye', 'leib', .0005)
        b.path([(s * .003, -.036, .005, .0013), (s * .014, -.054, .016, .0012), (s * .026, -.066, .017, .0009)], 'skin', 'leib', .001, 4)
        for j in range(5):
            t = .30 + j * .14
            c = np.array((s * (.003 + .023 * t), -.036 - .030 * t, .005 + .014 * t ** .6))
            b.add(cone(c, c + np.array((s * .006, .004, .004)), .0008, .0006), 'skin', 'leib', .0004)
        for j, y in enumerate((-.018, -.006, .004)):
            b.path([(s * .006, y, -.004, .0013), (s * .017, y - .004 + .004 * j, -.012, .0011), (s * .020, y + .006 * j - .004, -.026, .0008)], 'skin', 'leib', .001, 3)
        b.add(egg((s * .047, -.010, .012), (.042, .019, .0013), turn(Z, s * .30)), 'fan', 'fll' if s < 0 else 'flr', .0015)
        b.add(egg((s * .036, .018, .009), (.030, .016, .0012), turn(Z, s * -.35)), 'fan', 'fll' if s < 0 else 'flr', .0015)
    b.add(egg((0, .030, .040), (.0013, .017, .030), turn(X, -.5)), 'fan', 'flo', .002)
    b.solve()

    def paint(P, N, i):
        w = i['tags']
        m = dict(color=np.broadcast_to(hexrgb('#3a2c33'), (len(P), 3)).copy(), rough=np.full(len(P), .4, F), glow=np.zeros((len(P), 3), F))
        r = np.hypot(np.abs(P[:, 0]), P[:, 2])
        ray = .5 + .5 * np.sin(np.arctan2(P[:, 1], np.abs(P[:, 0]) + .002) * 30)
        c = mix(hexrgb('#e9c27a'), hexrgb('#b1466a'), ramp(r + .01 * ray, .02, .07))
        ad = np.maximum(ray ** 8, adern(P, 60, .12))
        put(m, w['fan'], color=mix(mix(c, hexrgb('#fff0cf'), ramp(r, .070, .084)), hexrgb('#4a1f35'), .55 * ad), rough=.35, height=.0004 * ad)
        ring = .5 + .5 * np.sin(P[:, 1] * tau / .0085)
        put(m, w['skin'], color=mix(hexrgb('#2b1e27'), hexrgb('#8a5a4a'), ring * ramp(P[:, 1], .0, .012)), rough=.45)
        put(m, w['licht'], color=GLOW * .6)
        eyes(m, w['eye'])
        m['glow'] = GLOW * (w['licht'] + .10 * w['fan'] * ray)[:, None]
        return m
    o = b.light('Glimmer', 3200)
    bake(o, paint, 1024, b, project=False)
    rig = Rig('Glimmer_Rig', {'leib': ((0, 0, 0), (0, .05, 0), None), 'fll': ((-.006, 0, .008), (-.08, 0, .014), 'leib'),
                              'flr': ((.006, 0, .008), (.08, 0, .014), 'leib'), 'flo': ((0, .015, .010), (0, .04, .08), 'leib')})
    rig.bind(o, b, .0012)

    def flap(t):
        a = tau * t
        return {'leib': ('turn', rot(X, .08 * sin(a)), V((0, 0, -.004 * sin(a)))), 'fll': ('turn', rot(Y, 1.0 * sin(a) + .2)),
                'flr': ('turn', rot(Y, -1.0 * sin(a) - .2)), 'flo': ('turn', rot(Y, .35 * sin(a + 1)))}
    rig.action('Flattern', .32, flap, step=1)
    return 'glimmer', rig, [o], dict(speed=.6, height=.1)


KINDS = dict(kugel=kugel, moosruecken=moosruecken, kullerling=kullerling, gratlaeufer=gratlaeufer, uferstelzer=uferstelzer,
             segelrochen=segelrochen, duenenpflug=duenenpflug, glimmer=glimmer)
# Camera, target, clip and time of the two trial pictures.
LOOK = dict(
    kugel=[((-.5, -.6, .3), (0, 0, 0), None, 0)],
    moosruecken=[((-4.2, -5.6, 2.0), (0, -.1, 1.25), 'Gehen', .15), ((3.8, -3.9, 2.9), (0, -.3, 1.5), 'Grasen', .1)],
    kullerling=[((-.62, -.72, .34), (0, -.03, .13), 'Schnuppern', .2), ((.7, -.6, .35), (0, 0, .15), 'Rollen', .15)],
    gratlaeufer=[((-3.6, -3.4, 1.6), (0, -.05, 1.0), 'Gehen', .2), ((1.3, -2.6, 1.9), (0, -.8, 1.55), 'Umsehen', .22)],
    uferstelzer=[((-4.0, -6.2, 1.5), (0, 0, 1.45), 'Gehen', .1), ((1.5, -2.4, 1.7), (0, 0, 1.95), 'Fischen', .3)],
    segelrochen=[((-2.6, -3.4, 2.6), (0, .45, 0), 'Fliegen', .2), ((2.4, -3.0, -1.3), (0, .4, 0), 'Fliegen', .75)],
    duenenpflug=[((-2.4, -3.0, 1.5), (0, .3, .3), 'Waermen', .5), ((2.6, -2.2, 1.0), (0, .3, .3), 'Gleiten', .3)],
    glimmer=[((-.16, -.18, .12), (0, 0, .015), 'Flattern', .15), ((.16, .2, .1), (0, 0, .015), 'Flattern', .6)])

if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:]
    kind = args[0]
    clean()
    name, rig, objects, facts = KINDS[kind]()
    facts['tris'] = export(name, [rig.o] if rig else objects)
    facts['clips'] = {a.name: round(a.frame_range[1] / 30, 3) for a in bpy.data.actions}
    (HERE / 'modelle' / (name + '.json')).write_text(json.dumps(facts))
    if 'look' in args:
        air = kind in ('segelrochen', 'glimmer', 'kugel')
        for q, (eye, at, act, t) in zip('ab', LOOK[kind]):
            look(f'{name}-{q}', eye, at, (640, 480), clip=(rig, act) if act else None, t=t, samples=16, threads=int(os.environ.get('T', 6)), ground=not air)
