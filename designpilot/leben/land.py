"""Rock modules of the land.  leise.sh land.py -- fels_wand | basalt | schwebe1 | rippe1 ..."""
import sys
from math import cos, pi, radians, sin, tau
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from koerper import *

Q = HERE / 'quellen'


# ---------------------------------------------------------------- rock modules
def layers(z, seed):
    """Random step per stratum, with short ramps between them."""
    i = np.floor(z).astype(int)
    f = z - i
    r = np.random.default_rng(seed).uniform(-1, 1, 512).astype(F)
    a, b = r[i % 512], r[(i + 1) % 512]
    return a + (b - a) * ramp(f, .80, 1.0)


def weathered(shape, seed, big=.9, step=.35, thick=.9, crack=.35, scale=1.0):
    """Turn a smooth distance function into bedded, jointed rock."""
    def f(p):
        d = shape(p)
        z = p[..., 2] + 1.1 * scale * noise(p, .10 / scale, 2, seed=seed)
        d = d + big * noise(p, .17 / scale, 4, seed=seed + 1) - step * layers(z / thick, seed) - .4 * step * layers(z / thick * 3.1, seed + 3)
        f1, f2, who = cells(p * vec(1, 1, .16), .38 / scale, seed=seed)
        return (d + crack * ramp(f2 - f1, .16, .0) + .28 * crack * (who - .5)) * .75
    return f


def solid(c, half, r):
    f, lo, hi = box(c, half, r)
    return f


def strang(V, C, pts, dick, breit, quer, n=7, seed=0, rau=.10):
    """Sweeps an ellipse along a line: dick across the plane of the line (axis quer), breit within it."""
    pts, q = np.asarray(pts, float), np.asarray(quer, float)
    t = np.gradient(pts, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    q = q - t * (t @ q)[:, None]
    q /= np.linalg.norm(q, axis=1, keepdims=True)
    b = np.cross(t, q)
    at, m = len(V), len(pts)
    w = np.arange(n) * tau / n
    r = 1 + rau * noise((pts[:, None] + q[:, None] * np.cos(w)[None, :, None] * 2 + b[:, None] * np.sin(w)[None, :, None] * 2).reshape(-1, 3).astype(F), .55, 3, seed=seed).reshape(m, n) * 2
    ring = pts[:, None] + (q[:, None] * (np.cos(w) * np.asarray(dick)[:, None])[..., None] + b[:, None] * (np.sin(w) * np.asarray(breit)[:, None])[..., None]) * r[..., None]
    V += [tuple(p) for p in ring.reshape(-1, 3)]
    C += [(at + i * n + k, at + i * n + (k + 1) % n, at + (i + 1) * n + (k + 1) % n, at + (i + 1) * n + k) for i in range(m - 1) for k in range(n)]
    V += [tuple(pts[0]), tuple(pts[-1])]
    C += [(at + (k + 1) % n, at + k, at + m * n) for k in range(n)] + [(at + (m - 1) * n + k, at + (m - 1) * n + (k + 1) % n, at + m * n + 1) for k in range(n)]
    return t, q, b


def nadel(V, C, fuss, spitze, r, n=4):
    """A single crystal needle."""
    a, b = np.asarray(fuss, float), np.asarray(spitze, float)
    x = b - a
    q = np.cross(x, (.31, .92, .2))
    strang(V, C, [a, a + x * .55, a + x * .985], np.array((1, .72, .06)) * r, np.array((1, .72, .06)) * r, q, n, rau=0)


def feldstein(name):
    """Iron stone that has grown along the lines of the field; x points to the magnetic north."""
    rng = np.random.default_rng(sum(map(ord, name)))
    V, C = [], []
    if name == 'feldbogen':                                    # the loops around a lodestone, 40 m high
        for tilt, hs in ((0, (9, 17, 27, 40)), (.62, (12, 21, 31)), (-.62, (10, 19, 29)), (1.12, (13, 22)), (-1.12, (14, 21))):
            for S in hs:
                S *= rng.uniform(.93, 1.07)
                w = np.linspace(.20, pi - .20, int(16 + S * .7))
                roll = tilt + rng.uniform(-.05, .05)
                x, z = S * np.sin(w) ** 2 * np.cos(w), S * np.sin(w) ** 3
                p = np.stack([x, -sin(roll) * z, cos(roll) * z + .15], 1)
                d = (.16 + .013 * S) * (1 + .9 * np.abs(np.cos(w)) ** 5)
                t, q, b = strang(V, C, p, d, d * 1.5, (0, cos(roll), sin(roll)), 7, int(S * 9), .14)
                for i in range(3, len(p) - 3):
                    if S > 15 and rng.uniform() < .55:
                        out = b[i] * np.sign(b[i] @ (p[i] - (0, 0, S * .4)))
                        nadel(V, C, p[i], p[i] + out * rng.uniform(.8, 2.4) + t[i] * rng.uniform(-.5, .5), .11)
        for i in range(70):                                    # the stone itself wears a coat of needles
            a, e = rng.uniform(0, tau), rng.uniform(.1, 1.5)
            o = np.array((cos(a) * cos(e), sin(a) * cos(e), sin(e)))
            nadel(V, C, o * .6 + (0, 0, .2), o * rng.uniform(2.2, 3.6) * (1 + .5 * abs(o[0])) + (0, 0, .2), .30, 5)
    elif name.startswith('rippe'):
        parts = [(13.5, 19.0, 0, 1, 0)] if name == 'rippe1' else [(9.5, 13.0, .0, .36, 0), (9.0, 12.0, .67, 1, .3)]
        for a, H, u, v, y0 in parts:
            w = np.linspace(-.30, pi + .30, 46)
            w = w[(w >= u * pi - (.3 if u == 0 else 0)) & (w <= v * pi + (.3 if v == 1 else 0))]
            up = np.clip(np.sin(w), 0, 1)
            p = np.stack([a * np.sign(np.cos(w)) * np.abs(np.cos(w)) ** .86, y0 + .5 * noise(np.stack([w * 2, w * 0, w * 0 + a], -1).astype(F), 1, 2), np.where(np.sin(w) < 0, 20 * np.sin(w), H * up ** .80)], 1)
            end = np.ones(len(w))
            if name == 'rippe2':
                k = np.linspace(0, 1, len(w)) if u == 0 else np.linspace(1, 0, len(w))
                end = np.clip((1 - k) * 2.4, .05, 1)
            t, q, b = strang(V, C, p, (.30 + .34 * (1 - up)) * end, (.62 + .85 * (1 - up) ** 1.5) * end, (0, 1, 0), 9, int(a * 7), .13)
            for i in range(4, len(p) - 4):                     # spines on the back
                if up[i] < .25:
                    continue
                out = b[i] * np.sign(b[i] @ (p[i] - (0, 0, H * .3)))
                for y in (-.12, .12):
                    if rng.uniform() < .8:
                        nadel(V, C, p[i], p[i] + (out * rng.uniform(1.1, 2.9) + t[i] * np.sign(t[i][0] * p[i][0]) * .7 + np.array((0, y * 4, 0))) * (.4 + .6 * end[i]), .13)
        g, x0 = (3.3, 13.35) if name == 'rippe1' else (.7, 9.2)
        for s in (-1, 1):                                      # where it came out of the ground it has broken the crust: slabs lean away from it, crumbs lie round them
            for i in range(34):
                a, fern = rng.uniform(0, tau), i > 15
                e = np.array((cos(a), sin(a), 0))
                r0 = rng.uniform(2.6, 5.2) if fern else rng.uniform(.8, 1.5)
                L, B = (rng.uniform(.25, .8), rng.uniform(.18, .42)) if fern else (rng.uniform(.8, 2.6), rng.uniform(.45, .95))
                k = np.array((s * x0 * (.96 if name == 'rippe2' else 1), 0, g)) + e * r0 * (1.25, .85, 1)
                top = k + e * L * rng.uniform(.3, .9) + (0, 0, L)
                f = k - e * .35 - (0, 0, 2.0 if fern else 2.8)
                strang(V, C, [f, k * .6 + f * .4, k, k * .45 + top * .55, top], np.array((1, 1, 1, .8, .35)) * B * .42, np.array((1, 1, 1, .85, .45)) * B, np.cross(e, (0, 0, 1)) + e * rng.uniform(-.5, .5) + 1e-3, 6, int(rng.integers(999)), .16)
    else:                                                      # spangrat: filings standing on the hidden poles of a ledge
        for c, L, m in ((-2.7, 2.9, 40), (.1, 4.6, 60), (2.9, 3.4, 44)):
            for i in range(m):
                a = rng.normal(0, .62)
                o = np.array((sin(a), rng.normal(0, .20), cos(a)))
                f = np.array((c + a * .9, rng.normal(0, .22), -1.2))
                nadel(V, C, f, f + o * (1.2 / max(o[2], .45) + L * rng.uniform(.35, 1.0) * np.exp(-a * a * .9)), rng.uniform(.10, .21), 4)
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(map(float, v)) for v in V], [], C)
    me.validate()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    unwrap(o, 50, .0015)
    me.shade_smooth()
    bpy.ops.object.shade_smooth_by_angle(angle=radians(42))
    scan = linear(load(Q / 'cliff_side_d.jpg'))
    scan = (scan.mean(-1, keepdims=True) / scan.mean()).repeat(3, 2)
    top = float(np.max([v[2] for v in V]))

    def paint(P, N, i):
        t = triplanar(scan, P, N, 2.2)[:, 0]
        n = noise(P, .5, 4)
        z = np.clip(P[:, 2] / top, 0, 1)
        c = mix(hexrgb('#26262d'), hexrgb('#4b4855'), np.clip(.5 + .9 * n, 0, 1))
        c = mix(c, hexrgb('#6a4a86'), .55 * ramp(z + .35 * n, .35, .8))           # temper colours where the lightning goes in
        c = mix(c, hexrgb('#c08a4a'), .7 * ramp(z + .30 * n, .80, 1.05))
        c = mix(c, hexrgb('#7c4a34'), .5 * ramp(n - 1.2 * z, .02, .4))
        return dict(color=c * (.45 + .55 * t)[:, None], rough=.42 + .25 * np.clip(n + .4, 0, 1), metal=.35 + 0 * n, height=.03 * t)
    bake(o, paint, 2048 if name != 'spangrat' else 1024)
    t = export(name, [o])
    lo, hi = np.min(o.bound_box, 0), np.max(o.bound_box, 0)
    say(name, t, [round(float(q), 2) for q in hi - lo])
    (HERE / 'modelle' / (name + '.json')).write_text(json.dumps(dict(tris=t, size=[round(float(q), 2) for q in hi - lo])))


def rock(name):
    seed = sum(map(ord, name)) % 97
    verts = tone = None
    if name == 'fels_wand':
        b, size, tris, span = Body(.13), 2048, 9000, 4.5
        f = weathered(lambda p: np.minimum(solid((0, 1.2, 1), (9.5, 2.6, 12.6), 1.6)(p), solid((3.5, .2, -1.0), (5.5, 2.6, 9.4), 1.4)(p)), seed, 1.5, .46, 1.35, .75)
        b.add((f, vec(-12.5, -5, -9.0), vec(12.5, 5.5, 15.5)), 'fels', k=0)
    elif name == 'fels_nadel':
        b, size, tris, span = Body(.085), 2048, 6000, 4.0
        prof = lambda z: np.interp(z, (-6, -2, 0, 2.5, 5, 8, 10.2, 11.4, 12.6), (4.6, 3.3, 2.7, 1.7, 1.45, 1.15, 1.5, 1.35, .5))
        f = weathered(lambda p: np.maximum((np.hypot(p[..., 0] - .10 * p[..., 2], p[..., 1] * 1.15) - prof(p[..., 2])) * .8, p[..., 2] - 12.6), seed, 1.05, .13, .95, .62)
        b.add((f, vec(-5.6, -5.4, -5.5), vec(5.6, 5.4, 14)), 'fels', k=0)
    elif name == 'fels_bogen':
        b, size, tris, span = Body(.12), 2048, 9000, 4.5

        def arch(p):
            x, y, z = p[..., 0], p[..., 1], p[..., 2]
            q = np.hypot(x / 7.2, np.maximum(z, 0) / 8.0)
            ring = np.abs(q - 1) * 7.4 - np.interp(z, (0, 5, 9), (2.6, 1.7, 1.45))
            foot = np.maximum(np.abs(np.abs(x) - 7.2) - 2.6 + .12 * z, np.maximum(z, -7 - z)) if (z < 0).any() else 1e3
            return np.maximum(np.minimum(ring, foot), np.abs(y + .12 * x) - np.interp(z, (-6, 0, 4, 10), (3.6, 2.7, 1.7, 1.3)))
        f = weathered(arch, seed, 1.0, .36, .95, .40)
        b.add((f, vec(-12, -6, -6.4), vec(12, 6, 11.6)), 'fels', k=0)
    elif name.startswith('fels_block'):
        b, size, tris, span = Body(.026), 1024, 11000, 3.0
        rng = np.random.default_rng(seed)
        planes = [(lambda v: v / np.linalg.norm(v))(rng.normal(size=3) * (1, 1, .8)) for _ in range(12)]
        cut = rng.uniform(.78, 1.12, 12)

        def lump(p):
            q = (p - vec(0, 0, .55)) / vec(1.25, 1.0, .85)
            return (np.max([q @ vec(*n) - c for n, c in zip(planes, cut)], 0)) * .85
        f = weathered(lump, seed, .10, .022, .30, .05, .28)
        b.add((f, vec(-1.8, -1.6, -.9), vec(1.8, 1.6, 1.9)), 'fels', k=0)
        b.warp(lambda p, n: .10 * noise(p, 1.1, 3) + .07 * (cells(p * vec(1, 1, 2.0), 1.7)[0] - .5) + .025 * noise(p, 5, 2) + .075 * layers((p @ vec(.16, -.23, .96) + .10 * noise(p, .8, 2, seed=seed)) * 5.2, seed))   # beds stand out as ledges, worn and flaked: no plane of the first cut stays whole
    elif name == 'fels_platte':
        b, size, tris, span = Body(.055), 1024, 4500, 3.5
        rng = np.random.default_rng(seed)
        slabs = [solid((rng.uniform(-.9, .9), rng.uniform(-.6, .6), .15 + i * .44), (3.3 - i * .52, 2.3 - i * .36, .19), .10) for i in range(5)]
        slabs.append(solid((0, 0, -1.6), (3.0, 2.1, 1.9), .5))        # a massive foot, so that no slab hangs in the air on a slope
        f = weathered(lambda p: np.min([s(p) for s in slabs], 0), seed, .22, .04, .40, .08, .5)
        b.add((f, vec(-4.8, -3.6, -3.4), vec(4.8, 3.6, 2.7)), 'fels', k=0)
    elif name.startswith('karst'):                             # limestone needles with rain grooves, a small stone forest
        b, size, tris, span = Body(.11), 2048, 9000, 4.0
        rng = np.random.default_rng(seed)
        big = name == 'karst1'
        pins = [((0, 0), 19 if big else 13, 3.0)] + [((rng.uniform(1.8, 3.4) * cos(a), rng.uniform(1.8, 3.4) * sin(a)), rng.uniform(.35, .75) * (19 if big else 13), rng.uniform(1.3, 2.1)) for a in (np.arange(4) * 1.5 + rng.uniform(0, 1))]

        def forest(p):
            x, y, z = p[..., 0], p[..., 1], p[..., 2]
            d = np.full(z.shape, 99., F)
            for (cx, cy), H, r in pins:
                a = np.arctan2(y - cy, x - cx)
                t = np.clip(z / H, -.6, 1)
                rr = r * np.interp(t, (-.6, 0, .25, .6, .85, 1), (1.7, 1.15, .86, .74, .52, .10)) * (1 + .13 * np.abs(np.sin(a * 4 + cx * 3 + z * .10)) - .05 * np.cos(a * 11 + z * .2))
                d = np.minimum(d, np.maximum((np.hypot(x - cx - .03 * z * np.sign(cx), y - cy) - rr) * .8, z - H))
            return d
        g = weathered(forest, seed, .75, .10, 1.5, .22)
        b.add((lambda p: g(p) - .12 * np.abs(np.sin(p[..., 2] * .9 + 2 * noise(p, .15, 2, seed=5))), vec(-6.4, -6.4, -5), vec(6.4, 6.4, 19.6 if big else 13.6)), 'fels', k=0)
    elif name.startswith('schwebe'):                           # floating mountain: flat green top, long torn root
        kind = int(name[-1])
        b, size, tris, span = Body(.42), 4096, 26000, 9.0
        rng = np.random.default_rng(40 + kind)
        lobes = [((0, 0), (17, 21, 14)[kind - 1], (58, 40, 74)[kind - 1], 0.)] + [((cos(a) * q, sin(a) * q), r, H, up) for a, q, r, H, up in
                 (((.4, 13, 11, 34, 3.5), (2.6, 12, 9, 26, -5)), ((1.2, 17, 12, 30, -4), (3.3, 19, 10, 22, 3), (5.0, 15, 9, 36, -8)), ((.9, 10, 9, 44, -7), (3.7, 9, 8, 30, 5)))[kind - 1]]

        def island(p):
            x, y, z = p[..., 0], p[..., 1], p[..., 2]
            d = np.full(z.shape, 99., F)
            wob = 2.6 * noise(p * vec(1, 1, .5), .055, 3, seed=kind + 60)
            for (cx, cy), r, H, up in lobes:
                t = np.clip((up - z) / H, 0, 1)
                a = np.arctan2(y - cy, x - cx)
                rr = r * np.interp(t, (0, .06, .20, .45, .75, 1), (.90, 1.02, .92, .66, .34, .06)) * (1 + .10 * np.sin(a * 3 + cx) + .07 * np.sin(a * 7 + z * .05))
                q = np.hypot(x - cx - .10 * (up - z) * sin(cx), y - cy) - rr + wob
                top = z - up - 1.6 * noise(p * vec(1, 1, 0), .05, 3, seed=kind + 70) - 2.2 * np.clip(1 - np.hypot(x - cx, y - cy) / r, 0, 1)
                e = np.maximum(q * .72, np.maximum(top * .8, up - H - z))
                k = 3.0
                w = np.maximum(k - np.abs(d - e), 0) / k
                d = np.minimum(d, e) - w * w * k * .25
            return d
        core = weathered(island, seed, 2.2, .0, 3.2, 1.5, 3.4)

        def hang(p):
            """Beds only on the flanks, so that the meadow on top stays walkable."""
            d = core(p)
            flank = ramp(p[..., 2] - np.interp(np.hypot(p[..., 0], p[..., 1]), (0, 40), (2, 2)), -1.5, -5)
            return d - .55 * layers((p[..., 2] + 2.2 * noise(p, .03, 2, seed=9)) / 3.6, seed) * flank - .22 * layers((p[..., 2] + 2.2 * noise(p, .03, 2, seed=9)) / 1.2, seed + 2) * flank
        H = max(q[2] - q[3] for q in lobes)
        # The field does not carry a mountain in one piece: it has come apart into slabs, each held in its own place, turned and tilted a little, with air between them.
        cuts = [c for c in (7, 16, 28, 43, 60) if c < H - 5]
        gaps = [3.4 + .9 * i for i in range(len(cuts))]
        f = (H - cuts[0] - sum(gaps)) / (H - cuts[0])               # the whole keeps its height
        top = [-cuts[0] - sum(gaps[:i + 1]) - f * (c - cuts[0]) for i, c in enumerate(cuts)]          # where a slab begins now
        foot = [-cuts[0]] + [t - f * (n - c) for t, c, n in zip(top, cuts, cuts[1:])]
        lage = [(rng.uniform(.25, .7) * (1 if i % 2 else -1), rng.uniform(-1.6, 1.6), rng.uniform(-1.6, 1.6), rng.uniform(-.05, .05), rng.uniform(-.05, .05)) for i in cuts]
        spalten = [[round((t + u) / 2, 2), round(lobes[0][1] * float(np.interp(c / H, (0, .2, .45, .75, 1), (1, .92, .66, .34, .06))), 2), round(u - t, 2)] for t, u, c in zip(top, foot, cuts)]

        def stapel(p):
            x, y, z = p[..., 0], p[..., 1], p[..., 2]
            rim = .5 * noise(p * vec(1, 1, .4), .30, 3, seed=kind + 80)
            d = np.maximum(hang(p), foot[0] - z + rim)
            for i, (t, c, (w, ox, oy, kx, ky)) in enumerate(zip(top, cuts, lage)):
                h = z - t - kx * x - ky * y                          # height above the top of this slab
                nah = (h < 3) & (h > (foot[i + 1] - t if i + 1 < len(foot) else -99) - 3)
                if not nah.any():
                    continue
                q = p[nah] if p.ndim > 1 else p
                hq = h[nah]
                s = np.stack([(q[..., 0] - ox) * cos(w) - (q[..., 1] - oy) * sin(w), (q[..., 0] - ox) * sin(w) + (q[..., 1] - oy) * cos(w), -c + hq / f], -1).astype(F)
                e = np.maximum(hang(s) * .9, hq + rim[nah])
                if i + 1 < len(foot):
                    e = np.maximum(e, foot[i + 1] - t - hq + rim[nah])
                d[nah] = np.minimum(d[nah], e)
            return d
        b.add((stapel, vec(-36, -36, -H - 2), vec(36, 36, 12)), 'fels', k=0)
    elif name.startswith('kristall'):                          # cluster of six-sided crystals
        b, size, tris, span = Body(.05), 1024, 0, 3.0
        rng = np.random.default_rng(seed)
        verts, faces, tone = [], [], []
        n = 15 if name == 'kristall1' else 26
        for i in range(n):
            q = i / n
            lean = (.10 + .75 * q) if name == 'kristall1' else rng.uniform(.5, 1.05)
            a = i * 2.4 + rng.uniform(-.3, .3)
            L = (5.4 * (1 - q) ** 1.1 + .9) * rng.uniform(.85, 1.15) if name == 'kristall1' else rng.uniform(.8, 2.4)
            r = (.62 - .36 * q) * rng.uniform(.85, 1.2) if name == 'kristall1' else rng.uniform(.12, .30)
            ax = np.array((sin(lean) * cos(a), sin(lean) * sin(a), cos(lean)))
            foot = np.array((cos(a), sin(a), 0)) * (.15 + 1.1 * q)
            e = np.cross(ax, (.3, .5, .1))
            e /= np.linalg.norm(e)
            g = np.cross(ax, e)
            wide = rng.uniform(.8, 1.25, 6)
            tip = ax * L + (e * rng.uniform(-.3, .3) + g * rng.uniform(-.3, .3)) * r
            ring = [(e * cos(k * pi / 3) + g * sin(k * pi / 3)) * r * wide[k] for k in range(6)]
            for k in range(6):                                 # own corners per side keep the edges sharp
                o0, o1 = ring[k], ring[(k + 1) % 6]
                at = len(verts)
                s0, s1 = L * rng.uniform(.72, .84), L * rng.uniform(.72, .84)
                verts += [tuple(foot - ax * 1.6 + o0 * .8), tuple(foot - ax * 1.6 + o1 * .8), tuple(foot + ax * s0 + o0), tuple(foot + ax * s1 + o1), tuple(foot + tip)]
                faces += [(at, at + 1, at + 3, at + 2), (at + 2, at + 3, at + 4)]
                tone += [(foot, ax, L, i)] * 2
    elif name == 'obsidian':
        b, size, tris, span = Body(.035), 1024, 2600, 2.5
        rng = np.random.default_rng(5)
        for i in range(7):
            a, lean = i * 2.2, .15 + .10 * i
            ax = np.array((sin(lean) * cos(a), sin(lean) * sin(a), cos(lean)))
            L = 3.0 * (1 - .11 * i)
            pl = [(lambda v: v / np.linalg.norm(v))(np.cross(ax, rng.normal(size=3)) + ax * rng.uniform(.10, .32)) for _ in range(6)]
            cut = rng.uniform(.22, .46, 6) * (1 - .07 * i)
            c = np.array((cos(a), sin(a), 0)) * .12 * i
            f = (lambda c, pl, cut, ax, L: lambda p: np.maximum(np.max([(p - vec(c)) @ vec(n) - q for n, q in zip(pl, cut)], 0), np.maximum((p - vec(c)) @ vec(ax) - L, -1.4 - p[..., 2])))(c, pl, cut, ax, L)
            b.add((f, vec(c) - 1.9, vec(c) + vec(2.4, 2.4, 3.4)), 'fels', k=0)
        b.warp(lambda p, n: .035 * (cells(p, 2.2)[0] - .5))
    elif name == 'eiszacken':
        b, size, tris, span = Body(.055), 1024, 5000, 3.0
        rng = np.random.default_rng(8)
        for i in range(9):
            a, q = i * 2.4, .42 * i ** .75
            H = 5.6 * (1 - .075 * i) * rng.uniform(.75, 1.1)
            b.path([(cos(a) * q, sin(a) * q, -1.5, .95 - .05 * i), (cos(a) * q * 1.08, sin(a) * q * 1.08, H * .4, .52 - .03 * i), (cos(a) * q * 1.3, sin(a) * q * 1.3, H, .05)], 'fels', None, .35, 6)
        b.warp(lambda p, n: .16 * (cells(p * vec(1, 1, .22), 1.5)[0] - .55) + .05 * noise(p, 2.2, 3))
    elif name == 'pilzfels':
        b, size, tris, span = Body(.075), 2048, 6500, 3.5
        f = weathered(lambda p: np.minimum((np.hypot(p[..., 0], p[..., 1] * 1.1) - np.interp(p[..., 2], (-4, 0, 1.2, 3.0, 4.2, 5.0), (3.5, 2.4, 1.75, 1.55, 1.9, 2.9))) * .7 + 9 * (p[..., 2] > 5.0), egg((.2, 0, 5.7), (3.5, 2.9, 1.25))[0](p)), seed, .55, .16, .55, .30, .6)
        b.add((f, vec(-4.4, -4, -3.4), vec(4.6, 4, 7.4)), 'fels', k=0)
    elif name == 'raucher':                                    # chimney of a hot spring in the deep
        b, size, tris, span = Body(.055), 1024, 5000, 2.5
        for (x, y), H, r in (((0, 0), 6.4, .75), ((1.2, .5), 4.2, .5), ((-.8, .9), 3.1, .45), ((.3, -1.1), 2.2, .4)):
            b.path([(x * 1.4, y * 1.4, -1.8, r * 3.9), (x * 1.2, y * 1.2, 0, r * 2.5), (x, y, H * .22, r * 1.45), (x * 1.05, y, H * .5, r), (x + .15, y + .1, H, r * .62)], 'fels', None, .5, 6)
            b.add(egg((x + .15, y + .1, H + .2), (r * .42, r * .42, .7)), 'schlot', None, .12, True)
        rng = np.random.default_rng(3)                         # what broke off and what rained down lies round the foot
        for i in range(16):
            a, q, g = i * 2.4 + rng.uniform(-.3, .3), rng.uniform(1.7, 3.6), rng.uniform(.16, .52)
            b.add(egg((cos(a) * q, sin(a) * q, -.10 - .06 * q), (g * 1.3, g, g * .7)), 'fels', None, .22)
        b.warp(lambda p, n: .30 * (.5 - cells(p * vec(1, 1, .7), 1.5)[0]) + .12 * noise(p, 2.6, 3))
    elif name == 'riffblock':                                  # old coral stock full of holes
        b, size, tris, span = Body(.045), 1024, 4500, 2.0
        b.add(egg((0, 0, .5), (1.9, 1.5, 1.3)), 'fels', None, .2)
        b.add(egg((.9, .3, 1.3), (1.0, .9, .8)), 'fels', None, .3)
        b.add(egg((-.9, -.4, 1.0), (.9, .9, .9)), 'fels', None, .3)
        b.warp(lambda p, n: .34 * (.55 - cells(p, 1.7)[0]) + .10 * (.5 - cells(p, 5)[0]) - .16 * ramp(noise(p, 1.5, 2), .25, .4))
    elif name == 'sinterkegel':                                # geyser cone of built-up lime
        b, size, tris, span = Body(.05), 1024, 4500, 2.0
        for i in range(9):
            z = -.9 + i * .34
            b.add(egg((.10 * sin(i), .10 * cos(i * 2), z), (2.6 - .24 * i, 2.5 - .24 * i, .26)), 'fels', None, .10)
        b.add(egg((.2, -.1, -.55), (3.7, 3.4, .55)), 'fels', None, .35)                        # what ran down has spread at the foot
        b.add(egg((0, 0, 2.2), (.34, .34, .9)), 'schlot', None, .1, True)
        b.warp(lambda p, n: .10 * np.abs(np.sin(np.arctan2(p[:, 1], p[:, 0]) * 14 + 3 * noise(p, .8, 2))) * ramp(np.abs(n[:, 2]), .8, .3) + .05 * noise(p, 3, 3))
    else:                                                      # basalt columns
        b, size, tris, span = Body(.05), 2048, 0, 3.0
        verts, faces = [], []
        rng = np.random.default_rng(seed)
        for i in range(-5, 6):
            for j in range(-4, 5):
                x, y = (i + .5 * (j % 2)) * .84, j * .728
                r = np.hypot(x / 4.2, y / 3.0) + rng.uniform(-.12, .12)
                if r > 1:
                    continue
                H = 5.2 * (1 - r ** 1.6) + rng.uniform(.1, .9)
                n = [vec(cos(a), sin(a), 0) for a in np.arange(6) * pi / 3]
                c = vec(x + rng.uniform(-.02, .02), y, 0)
                f = (lambda c, H, n: lambda p: np.maximum(np.max([(p - c) @ q for q in n], 0) - .400, np.maximum(p[..., 2] - H - .10 * (p[..., 0] - c[0]), -4 - p[..., 2])))(c, H, n)
                b.add((f, c + vec(-.5, -.5, -4), c + vec(.5, .5, H + .1)), 'fels', k=0)
                # Light mesh straight from the prisms, with a bevelled cap: decimation would ruin the edges.
                at = len(verts)
                for R, dz in ((.462, None), (.462, -.07), (.395, 0)):
                    for a in np.arange(6) * pi / 3 + pi / 6:
                        q = c + vec(cos(a), sin(a), 0) * R
                        verts.append((q[0], q[1], -3.9 if dz is None else H + dz + .10 * R * cos(a)))
                for l in (0, 6):
                    faces += [(at + l + e, at + l + (e + 1) % 6, at + l + 6 + (e + 1) % 6, at + l + 6 + e) for e in range(6)]
                faces += [(at + 12, at + 13, at + 14, at + 15), (at + 12, at + 15, at + 16, at + 17)]
        b.warp(lambda p, n: .030 * noise(p, 1.6, 3) + .018 * ramp(np.sin(p[:, 2] * 7 + 5 * noise(p, .8, 1)), .9, 1.0))
    if verts is None or name == 'basalt':
        b.solve()
    scan = linear(load(Q / 'cliff_side_d.jpg'))
    grey = (scan.mean(-1, keepdims=True) / scan.mean()).repeat(3, 2)
    lich = linear(load(Q / 'mossy_rock_d.jpg'))
    lich = (lich.mean(-1, keepdims=True) / lich.mean()).repeat(3, 2)

    def paint(P, N, i):
        t = triplanar(grey, P, N, span)[:, 0]
        t2 = triplanar(lich, P, N, span * .37)[:, 0]
        z = P[:, 2] + .5 * noise(P, .25, 3)
        if name.startswith('basalt'):
            c = mix(hexrgb('#5b6063'), hexrgb('#8d8f8c'), np.clip(.45 + .5 * noise(P, .9, 4) + .8 * i['edge'], 0, 1))
        else:
            bands = .5 + .5 * layers(z * 1.7, 5)
            c = mix(hexrgb('#9a8f86'), hexrgb('#c2bab0'), np.clip(bands * .8 + .35 * noise(P, .6, 4), 0, 1))
            c = mix(c, hexrgb('#8f7466'), .6 * ramp(layers(z * .9, 11), .3, .8))
        z = P[:, 2]
        if name.startswith('karst'):
            c = mix(hexrgb('#a9a79c'), hexrgb('#e4e1d6'), np.clip(.5 + .5 * noise(P * vec(1, 1, .3), .7, 4), 0, 1))
        elif name.startswith('schwebe'):
            c = mix(hexrgb('#8a867a'), hexrgb('#c4bfae'), np.clip(.5 + .7 * noise(P * vec(1, 1, .5), .12, 4), 0, 1))
        elif name == 'obsidian':
            c = mix(hexrgb('#6f7078'), hexrgb('#b9b4c4'), np.clip(.4 + .6 * noise(P, 2.2, 3) + i['edge'], 0, 1))
        elif name == 'raucher':
            c = mix(hexrgb('#8c8276'), hexrgb('#e0a35c'), ramp(noise(P, 1.3, 4) + .10 * z - .3, 0, .5))
            c = mix(c, hexrgb('#4a4048'), ramp(-z + .5 * noise(P, 1.4, 3), -.5, .6))      # ash of the ground
        elif name == 'sinterkegel':
            c = mix(hexrgb('#a89a92'), hexrgb('#9c5a32'), ramp(noise(P * vec(1, 1, .4), 1.1, 4), -.05, .4))
            c = mix(c, hexrgb('#4a4048'), ramp(-z + .5 * noise(P, 1.4, 3), .1, .9))      # the foot has the colour of the ground
        elif name == 'riffblock':
            c = mix(hexrgb('#9b8a80'), hexrgb('#c98a93'), ramp(noise(P, 1.1, 3), -.1, .3))
            c = mix(c, hexrgb('#b9a05a'), ramp(noise(P + 9, 1.6, 3), .1, .35))
        run = ramp(noise(P * vec(1, 1, .10), 1.4, 4), .10, .55) * ramp(N[:, 2], .5, .1)       # rain streaks on steep faces
        c = c * (.35 + .65 * t)[:, None] * (.62 + .38 * t2)[:, None] * (1 - .32 * run)[:, None]
        c = c * (1 + .45 * np.clip(i['edge'], -.6, .8))[:, None] * (.30 + .70 * i['ao'])[:, None] * 1.25
        if name == 'eiszacken':
            c = mix(hexrgb('#5fa3c4'), hexrgb('#eef6fa'), np.clip(.35 + .12 * z + .6 * noise(P * vec(1, 1, .4), .9, 4) + .5 * i['edge'], 0, 1)) * (.5 + .5 * i['ao'])[:, None]
            return dict(color=c, rough=.14 + .25 * t2 * .5, height=.010 * t2, glow=hexrgb('#2f7f9f') * (.05 + .05 * (1 - i['ao']))[:, None])
        if name == 'obsidian':
            return dict(color=c, rough=.12 + .12 * t2, height=.006 * t2)
        return dict(color=c, rough=.90 - .08 * t2, height=(.020 * t + .010 * t2) * span / 4)
    if tris:
        o = b.light(name, tris, 60, whole=.004 if name.startswith('schwebe') else True)
    else:
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(map(float, v)) for v in verts], [], faces)
        o = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(o)
        unwrap(o, 40)
        if name == 'basalt':
            bpy.ops.object.shade_smooth_by_angle(angle=radians(30))
    if name.startswith('kristall'):
        o.data.shade_flat()

        def glass(P, N, i):
            z = np.clip(P[:, 2] / 5.5, 0, 1) if name == 'kristall1' else np.clip(P[:, 2] / 2.4, 0, 1)
            n = noise(P, 1.6, 4)
            vein = 1 - ramp(np.abs(noise(P * vec(1, 1, .5), 2.6, 2)), 0, .10)
            c = mix(hexrgb('#8a5fb0'), hexrgb('#a9e4ee'), np.clip(z * 1.1 + .35 * n, 0, 1)) if name == 'kristall1' else mix(hexrgb('#c76a8c'), hexrgb('#ffe3c4'), np.clip(z + .35 * n, 0, 1))
            g = (hexrgb('#5a2fa0') if name == 'kristall1' else hexrgb('#b0446a')) * (.10 + .5 * (1 - z) ** 2 + .5 * vein)[:, None]
            return dict(color=c * (.55 + .45 * z)[:, None], rough=.10 + .12 * ramp(n, 0, .4), height=.004 * n, glow=g)
        bake(o, glass, size)
    else:
        bake(o, paint, size, b, ao=1.1)
    t = export(name, [o])
    lo, hi = np.min(o.bound_box, 0), np.max(o.bound_box, 0)
    facts = dict(tris=t, size=[round(float(q), 2) for q in hi - lo])
    if name.startswith('schwebe'):                             # where to stand, where vines hang and water falls; glTF axes: x, y up, z = -y
        n, st = 72, 1.0
        X_, Z_ = np.meshgrid((np.arange(n) - n / 2) * st, (np.arange(n) - n / 2) * st)
        zs = np.arange(11.5, -6.5, -.2)                          # only the uppermost slab is ground
        facts['spalten'] = spalten
        d = np.stack([b.sample(np.stack([X_.ravel(), -Z_.ravel(), np.full(n * n, z)], -1).astype(F)) for z in zs])
        hit = (d < 0).any(0)
        y = zs[(d < 0).argmax(0)]
        nz = b.normal(np.stack([X_.ravel(), -Z_.ravel(), y], -1).astype(F))[:, 2]
        good = hit & (nz > .35)
        facts['top'] = dict(n=n, step=st, h=[round(float(q), 2) if g else None for q, g in zip(y, good)])
        G_ = good.reshape(n, n)
        inner = G_ & np.roll(G_, 1, 0) & np.roll(G_, -1, 0) & np.roll(G_, 1, 1) & np.roll(G_, -1, 1)
        edge = np.argwhere(G_ & ~inner)
        rng = np.random.default_rng(kind)
        rng.shuffle(edge)
        out = []
        for j, i in edge:
            x, z = X_[j, i], Z_[j, i]
            if all((x - q[0]) ** 2 + (z - q[2]) ** 2 > 7 for q in out):
                r = np.hypot(x, z) + 1e-6
                out.append([round(float(x + x / r * .9), 2), round(float(y.reshape(n, n)[j, i] - .7), 2), round(float(z + z / r * .9), 2)])
        facts['rand'] = out
        facts['fall'] = [out[k] for k in (0, len(out) // 2)]
    (HERE / 'modelle' / (name + '.json')).write_text(json.dumps(facts))
    if 'look' in sys.argv:
        r = float(np.linalg.norm(hi - lo))
        look(name, (-.55 * r, -1.0 * r, .42 * r), (lo + hi) / 2 * (1, 1, .9), (560, 420), 45, 16, threads=int(os.environ.get('T', 6)), ground=False)


if __name__ == '__main__':
    what = sys.argv[sys.argv.index('--') + 1]
    clean()
    if what.startswith(('fels', 'basalt', 'karst', 'schwebe', 'kristall', 'obsidian', 'eiszacken', 'pilzfels', 'raucher', 'riffblock', 'sinterkegel')):
        rock(what)
    elif what.startswith(('rippe', 'spangrat', 'feldbogen')):
        feldstein(what)
