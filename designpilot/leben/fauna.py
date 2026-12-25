"""What the animal builders share: directions, spots, skin, horn, eyes, legs.  Front is -Y, metres."""
import sys
from math import pi, sin, tau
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
