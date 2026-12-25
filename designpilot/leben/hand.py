"""First-person arms with real joints: wrist, three phalanges per finger, thumb with metacarpal.  Gloved right hand, the left one is mirrored.

Rest: hand points forward (-Y), back of the hand up, wrist in the origin, forearm and upper arm straight behind it.
Sizes of a grown hand in a thin glove: 190 mm from wrist to fingertip, palm 88 mm wide, middle finger 46/28/22 mm."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from figur import *

def arm(m):
    b = Body(.00165)
    b.soft = .00022
    P = lambda x, y, z: (x * m, -y, z)                           # thumb side, forward, up
    J = joints('ruhe', m)
    # ---- palm: four metacarpals, ball of the thumb, edge of the hand
    for f, (p, _, _, r) in FINGER.items():
        b.path([(*P(p[0] * .52, -.004, -.001), .0135), (*P(p[0] * .78, .045, p[2] * .6), .0125), (*P(*p), r[0] * 1.10)], 'leder', 'hand', .016, 4)
        b.add(egg(P(p[0], p[1] - .001, p[2] + .0042), (r[0] * .92, .0118, .0085)), 'leder', 'hand', .006)            # knuckle
        b.path([(*P(p[0] * .60, .018, .0112), .0022), (*P(p[0] * .95, p[1] - .016, p[2] + .0098), .0024)], 'leder', 'hand', .006, 3)   # tendon
    b.add(egg(P(-.001, .052, -.0055), (.034, .044, .0125)), 'leder', 'hand', .014)
    b.add(egg(P(-.027, .040, -.0095), (.0135, .034, .0135)), 'leder', 'hand', .014)
    t0, t1, t2, t3 = J['d']
    r = DAUMEN[2]
    b.path([(*(t0 * .75), .0150), (*(t0 * .45 + t1 * .55 + N3(0, 0, -.003)), .0168), (*t1, r[1])], 'leder', 'd0', .014, 4)
    b.add(cone(t0 * .35 + t1 * .65, P(.027, .070, -.004), .0085, .0085, ((0, 0, 1), .75)), 'leder', 'hand', .020)   # web between thumb and index
    b.path([(*t1, r[1]), (*(t1 * .5 + t2 * .5), r[1] * .93), (*t2, r[2])], 'leder', 'd1', .005, 3)
    b.path([(*t2, r[2]), (*(t2 * .45 + t3 * .55), r[2] * 1.02), (*t3, r[3])], 'leder', 'd2', .004, 3)
    b.add(egg(t1 + N3(0, 0, .002), (r[1] * 1.06,) * 3), 'leder', 'd1', .005)
    # ---- fingers: thick joints, slimmer shafts, padded tips
    for f, (_, _, _, r) in FINGER.items():
        a, c, d, e = J[f]
        for i, (u_, v, r0, r1) in enumerate(((a, c, r[0], r[1]), (c, d, r[1], r[2]), (d, e, r[2], r[3]))):
            mid = u_ * .5 + v * .5
            b.path([(*u_, r0), (*mid, (r0 + r1) * .5 * .968), (*v, r1)], 'leder', f + str(i + 1), .0032, 4)
            ax = (v - u_) / np.linalg.norm(v - u_)
            dn = np.cross(ax, N3(1, 0, 0))
            dn = dn if dn[2] < 0 else -dn
            if i < 2:                                            # joint: bony on top, a pad of flesh between the joints below
                b.add(egg(v - dn * r1 * .16, (r1 * 1.005, r1 * 1.08, r1 * 1.01)), 'leder', f + str(i + 1), .003)
                b.add(egg(mid + dn * r1 * .30, (r1 * .80, (np.linalg.norm(v - u_)) * .30, r1 * .80), V(ax).to_track_quat('Y', 'Z').to_matrix()), 'leder', f + str(i + 1), .004)
            R = np.array(V(ax).to_track_quat('Y', 'Z').to_matrix())
            if i == 2:
                b.add(egg(mid * .45 + v * .55 + dn * r1 * .34, (r1 * .82, r1 * 1.45, r1 * .80), R), 'gummi', f + '3', .0012)
                b.add(egg(v - ax * r1 * .55 - dn * r1 * .62, (r1 * .68, r1 * .95, r1 * .36), R), 'leder', f + '3', .0015)   # nail under the leather
            else:
                top = mid - dn * r1 * .74
                if i == 0:
                    b.add(egg(top, (r1 * .60, np.linalg.norm(v - u_) * .25, r1 * .50), R), 'schale', f + '1', .0004)
    ax = (t3 - t2) / np.linalg.norm(t3 - t2)
    R = np.array(V(ax).to_track_quat('Y', 'Z').to_matrix())
    dn = N3(-.55 * m, .0, -.83)
    dn = dn - ax * (dn @ ax)
    b.add(egg(t2 * .35 + t3 * .65 + dn * r[3] * .40, (r[3] * .86, .0120, r[3] * .84), R), 'gummi', 'd2', .0012)
    b.add(egg(t3 - ax * .003 - dn * r[3] * .72, (r[3] * .74, .0075, r[3] * .34), R), 'leder', 'd2', .0015)
    # ---- back of the hand: a soft plate with one light, knuckle guards
    b.add(egg(P(.000, .049, .0085), (.0215, .0235, .0130)), 'schale', 'hand', .0004)
    b.add(clip(clip(egg(P(.000, .049, .0085), (.0219, .0239, .0134)), P(0, .0455, 0), (0, 1, 0)), P(0, .0527, 0), (0, -1, 0)), 'akzent', 'hand', .0002)
    b.add(egg(P(.000, .0365, .0193), (.0030, .0030, .0018)), 'licht', 'hand', 0)
    for f, (p, _, _, r_) in FINGER.items():
        b.add(egg(P(p[0], p[1] - .003, p[2] + .0098), (r_[0] * .66, .0088, .0056)), 'schale', 'hand', .0004)
    b.add(egg(P(-.002, .046, -.0185), (.024, .026, .0030)), 'gummi', 'hand', .0015)                                # palm patch
    # ---- wrist, cuff and strap
    b.add(cone(P(0, -.030, 0), P(0, .012, 0), .0290, .0285, ((0, 0, 1), .76)), 'leder', 'hand', .012)
    rm = turn(X, 0)
    b.add(band(P(0, -.020, 0), .0315, .0250, .0085, .0022, .02, -9), 'gurt', 'hand', .0010)
    b.add(box(P(.004, -.020, .0262), (.0085, .0095, .0022), .0016), 'akzent', 'hand', .0006)
    b.add(band(P(0, -.050, 0), .0335, .0290, .0070, .0034, .0, -9), 'gummi', 'unter', .0014)
    # ---- forearm in cloth: slim at the wrist, muscle below the elbow
    b.path([(*P(0, -.046, 0), .0300), (*P(-.001, -.095, 0), .0352), (*P(-.003, -.165, -.002), .0435), (*P(-.002, -.225, -.002), .0465), (*P(0, -.275, 0), .0450)], 'stoff', 'unter', .010, 5)
    b.path([(*P(0, -.275, 0), .0455), (*P(0, -.36, 0), .0490), (*P(0, -.50, 0), .0560)], 'stoff', 'ober', .012, 4)
    b.add(band(P(-.002, -.150, .001), .0520, .0500, .062, .0032, .10, -.10), 'schale', 'unter', .0012)            # wider towards the elbow, clear of the sleeve
    b.add(band(P(-.002, -.208, .001), .0580, .0560, .0050, .0036, 0, -.10), 'akzent', 'unter', .0008)
    b.add(box(P(.002, -.148, .0525), (.0170, .0300, .0040), .0030), 'dunkel', 'unter', .0008)
    b.add(box(P(.002, -.148, .0562), (.0135, .0240, .0012), .0008), 'glas', 'unter', .0002)
    b.add(box(P(.002, -.170, .0568), (.0100, .0013, .0009), .0005), 'licht', 'unter', 0)
    b.add(egg(P(0, -.300, -.030), (.028, .036, .022)), 'gummi', 'ober', .006)

    def cloth(p, n):
        """Folds across the sleeve, creases in the glove where joints bend."""
        soft = soft_mask(b, p)
        y = p[:, 1]
        sleeve = ramp(y, .045, .075)
        f = .0042 * sleeve * (.35 + .65 * ramp(np.abs(y - .28), .10, .0) + .5 * ramp(y, .10, .05)) * (1 - np.abs(noise(p * vec(.7, 2.4, .7), 23, 2)) * 2.4).clip(-1, 1)
        g = np.zeros(len(p), F)
        for k, pts in J.items():
            for i, q in enumerate(pts[1:3] if k != 'd' else pts[1:3]):
                e = p - vec(q)
                ax = pts[min(i + 2, 3)] - pts[i]
                ax = vec(ax / np.linalg.norm(ax))
                along = e @ ax
                near = ramp(np.linalg.norm(e, axis=1), .017, .010)
                top = (n[:, 2] > 0)
                g += near * np.where(top, .00042 * np.sin(along * 2100), -.0011 * np.exp(-(along / .0016) ** 2))
        for y0, w in ((.0300, .0022), (.0600, .0020)):           # lines of the palm
            g -= .0010 * np.exp(-((-y - y0 - .10 * p[:, 0] * m) / w) ** 2) * (n[:, 2] < -.5) * (np.abs(p[:, 0]) < .034)
        return (f + g + .00030 * noise(p, 90, 2) * (1 - sleeve)) * soft
    b.warp(cloth)
    b.solve()
    o = b.light('Arm_R' if m > 0 else 'Arm_L', 26000, 60)   # own names: both sides are baked at the same time
    base = suit(PALETTE['a'], .55)

    def paint(P_, N, i):
        x, y, z = P_[:, 0] * m, -P_[:, 1], P_[:, 2]
        M = base(P_, N, i, [(np.where(y < -.09, y + .118, 1), .0010), (np.where(y < -.09, y + .182, 1), .0010)])
        lead = i['tags'].get('leder', np.zeros(len(P_)))
        # Leather: lighter on the back, dark and polished where it grips; seams along the sides of the fingers.
        c = mix(hexrgb('#7a6a55'), hexrgb('#3f3a33'), np.clip(.45 + .7 * ramp(-N[:, 2], -.1, .7) + .5 * noise(P_, 30, 3) - .6 * ramp(i['edge'], .1, .5), 0, 1))
        naht = np.zeros(len(P_), F)
        for k, (p, fan, L, r_) in FINGER.items():
            pts = J[k]
            for a, e in zip(pts, pts[1:]):
                a, e = vec(a), vec(e)
                d = e - a
                t = np.clip((P_ - a) @ d / (d @ d), 0, 1)
                q = P_ - a - t[:, None] * d
                near = np.linalg.norm(q, axis=1) < .0135
                h = q[:, 2] / np.maximum(np.linalg.norm(q, axis=1), 1e-6)
                naht = np.maximum(naht, near * np.exp(-((h - .18) / .055) ** 2) * (np.abs(N[:, 0]) > .5))
        stich = naht * (.55 + .45 * np.sin(y * 3800))
        c = mix(c, c * .35, naht * .8)
        c = mix(c, hexrgb('#b9a37e'), ramp(stich, .62, .9) * .6)
        M['color'] = mix(M['color'], c * (.38 + .62 * i['ao'])[:, None], lead)
        M['rough'] = mix(M['rough'], .62 + .22 * noise(P_, 40, 2) + .1 * ramp(N[:, 2], 0, .6), lead)
        M['height'] = M['height'] + lead * (.00030 * (cells(P_, 620)[0] - .5) - .00055 * naht + .0002 * noise(P_, 160, 2))
        return M
    bake(o, paint, 4096, b)
    bones = {'hand': (P(0, 0, 0), P(0, .085, 0), None), 'unter': (P(0, -.012, 0), P(0, -.275, 0), 'hand'), 'ober': (P(0, -.275, 0), P(0, -.565, 0), 'unter')}
    for k, pts in J.items():
        for i in range(3):
            n = k + str(i if k == 'd' else i + 1)
            bones[n] = (tuple(pts[i]), tuple(pts[i + 1]), 'hand' if i == 0 else k + str(i - 1 if k == 'd' else i))
    rig = Rig('Arm_Rig', bones)
    rig.bind(o, b, .0032)

    def still(pose):
        Q = joints(pose, m)
        p = {}
        for k, pts in Q.items():
            for i in range(3):
                n = k + str(i if k == 'd' else i + 1)
                p[n] = ('set', aim(J[k][i], J[k][i + 1], pts[i], pts[i + 1]))
        return lambda t: p
    for pose in POSEN:
        if pose != 'ruhe':
            rig.action(pose, .14, still(pose))
    return rig, o


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:]
    kind = args[0]                                               # arm_r, arm_l
    clean()
    rig, o = arm(1 if kind == 'arm_r' else -1)
    facts = dict(tris=export(kind, [rig.o]), clips={a.name: round(a.frame_range[1] / 30, 3) for a in bpy.data.actions})
    (HERE / 'modelle' / (kind + '.json')).write_text(json.dumps(facts))
    if 'look' in args:
        m = 1 if kind == 'arm_r' else -1
        T_ = int(os.environ.get('T', 6))
        cyl = None
        for pose, eye, at in (('offen', (.02, .16, .46), (0, -.06, 0)), ('locker', (.36, -.12, .22), (0, -.08, -.01)), ('griff', (.33, -.20, .13), (0, -.06, -.02)), ('griff', (-.05, -.36, -.16), (0, -.06, -.02)), ('zeigen', (.30, .10, .28), (0, -.08, -.01)), ('flach', (.0, .02, -.42), (0, -.06, 0))):
            n = pose + ('2' if eye[2] < 0 and pose == 'griff' else '')
            look('hand-' + n, (eye[0] * m, *eye[1:]), at, (640, 520), 32, 20, clip=(rig, pose), t=0, threads=T_, ground=False)
