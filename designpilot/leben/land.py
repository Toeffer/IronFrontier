"""Landscape: rock modules, skies and one scene per biome of the game.

Scenes are written in viewer space: x right, y up, camera looking towards -z, metres.  land.py -- fels_wand | himmel_tag | wald ..."""
import sys
from math import cos, pi, radians, sin, tau
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from koerper import *

Q = HERE / 'quellen'
SCENES = HERE / 'szenen'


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
        b, size, tris, span = Body(.032), 1024, 2200, 3.0
        rng = np.random.default_rng(seed)
        planes = [(lambda v: v / np.linalg.norm(v))(rng.normal(size=3) * (1, 1, .8)) for _ in range(12)]
        cut = rng.uniform(.78, 1.12, 12)

        def lump(p):
            q = (p - vec(0, 0, .55)) / vec(1.25, 1.0, .85)
            return (np.max([q @ vec(*n) - c for n, c in zip(planes, cut)], 0)) * .85
        f = weathered(lump, seed, .10, .022, .30, .05, .28)
        b.add((f, vec(-1.8, -1.6, -.9), vec(1.8, 1.6, 1.9)), 'fels', k=0)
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
        b.add((hang, vec(-36, -36, -H - 2), vec(36, 36, 12)), 'fels', k=0)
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
            b.path([(x * 1.2, y * 1.2, -1.6, r * 2.2), (x, y, 0, r * 1.6), (x * 1.05, y, H * .5, r), (x + .15, y + .1, H, r * .62)], 'fels', None, .5, 6)
            b.add(egg((x + .15, y + .1, H + .2), (r * .42, r * .42, .7)), 'schlot', None, .12, True)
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
        elif name == 'sinterkegel':
            c = mix(hexrgb('#f0e6d4'), hexrgb('#d98f4e'), ramp(noise(P * vec(1, 1, .4), 1.1, 4), -.05, .4))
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
        o = b.light(name, tris, 60, whole=True)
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
        zs = np.arange(11.5, -9, -.2)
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


# ---------------------------------------------------------------- sky with a ringed planet and a small moon
def sky(name):
    src = {'himmel_tag': 'kloofendal_48d_partly_cloudy_puresky', 'himmel_abend': 'qwantani_dusk_2_puresky'}[name]
    a = load(Q / (src + '.hdr'))
    H, W = a.shape[:2]
    lum = a.mean(-1)
    row = np.arange(H) / H
    top = lum * (row[:, None] > .5)
    small = top[:H // 8 * 8, :W // 8 * 8].reshape(H // 8, 8, W // 8, 8).mean((1, 3))
    j, i = np.unravel_index(small.argmax(), small.shape)
    el, az = ((j * 8 + 4) / H - .5) * pi, ((i * 8 + 4) / W) * tau
    say('sun elevation', round(np.degrees(el), 1), 'azimuth', round(np.degrees(az), 1), 'peak', float(small.max()))
    phi = (np.arange(W, dtype=F) + .5) / W * tau
    th = ((np.arange(H, dtype=F) + .5) / H - .5) * pi
    d = np.stack([np.cos(th)[:, None] * np.cos(phi)[None], np.repeat(np.sin(th)[:, None], W, 1), np.cos(th)[:, None] * np.sin(phi)[None]], -1).astype(F)
    v = lambda e, z: vec(cos(e) * cos(z), sin(e), cos(e) * sin(z))
    sun = v(max(el, radians(4)), az)
    day = name == 'himmel_tag'
    out = a.copy()
    grey = 1 - np.clip((a.max(-1) - a.min(-1)) / np.maximum(a.max(-1), 1e-4) / (.55 if day else .75), 0, 1)
    cloud = ramp(grey, .35, .75) if day else ramp(lum / np.maximum(np.median(lum[H // 2:], 1).repeat(H // 2)[:H].reshape(-1, 1), 1e-3) if False else grey, .6, .95)
    base = float(np.median(lum[int(H * .62):int(H * .8)]))

    def body(c, R, tones, tilt, ring, strength):
        nonlocal out
        e1 = np.cross(vec(0, 1, 0), c)
        e1 /= np.linalg.norm(e1)
        e2 = np.cross(c, e1)
        ax, ay = e1 * cos(tilt) + e2 * sin(tilt), -e1 * sin(tilt) + e2 * cos(tilt)
        m = d @ c
        x, y = (d @ ax) / np.maximum(m, .05) / R, (d @ ay) / np.maximum(m, .05) / R
        near = m > .5
        r2 = x * x + y * y
        z = np.sqrt(np.clip(1 - r2, 0, 1))
        n = x[..., None] * ax + y[..., None] * ay - z[..., None] * c
        lit = np.clip(n @ sun * 1.15 + .12, 0, 1) ** .8
        px = max(1.5, R * W / tau)
        disc = np.clip((1 - np.sqrt(r2)) * px, 0, 1) * near
        q = np.stack([x * .35, y, z * .35], -1)
        belt = np.zeros((H, W), F)
        k = disc > 0
        belt[k] = np.clip(.5 + .45 * np.sin((y[k] + .05 * noise(q[k], 3, 3)) * 17) * .6 + .5 * noise(q[k] * vec(1, 3, 1), 3, 4), 0, 1)
        col = mix(vec(tones[0]), vec(tones[1]), belt) * (lit * (1 - .35 * r2.clip(0, 1)))[..., None]
        haze = ramp(d[..., 1], .02, .38)                       # lost in the air near the horizon
        w = disc * (1 - .85 * cloud) * (.35 + .65 * haze)
        out = out * (1 - (w * (.50 if day else .85))[..., None]) + col * (w * strength * base)[..., None]
        if ring:
            u, s = x, y / ring
            rr = np.hypot(u, s)
            gap = np.interp(rr, (1.25, 1.32, 1.60, 1.63, 1.68, 1.72, 2.10, 2.22), (0, .55, .85, .15, .12, .75, .45, 0)) * (.86 + .14 * np.sin(rr * 55)) * near
            front = (y < 0) | (r2 > 1)
            shadow = 1 - .8 * ((np.abs(y) < 1) & (x * (ax @ sun) < 0) & (np.abs(s) < 1.1)) * ramp(np.abs(x), 2.0, 1.0)
            w = gap * front * (1 - .85 * cloud) * (.35 + .65 * haze)
            out = out * (1 - (w * .35)[..., None]) + vec(1.0, .93, .82) * (w * shadow * strength * base * .80)[..., None]
    body(v(radians(17), az + radians(133)), .118, ((.95, .78, .62), (.70, .86, .88)), .42, .30, 1.6 if day else 2.6)
    body(v(radians(36), az + radians(103)), .024, ((.95, .93, .90), (.75, .74, .74)), 0, None, 1.7 if day else 3.2)
    # Fog takes the colour just above the horizon opposite the sun.
    band = out[int(H * .505):int(H * .53)]
    fog = np.median(band.reshape(-1, 3), 0)
    k = (.72 if day else .60) / np.percentile(lum[H // 2:], 88)
    pic = np.clip(out * k, 0, 1.0)
    pic[:H // 2] = pic[H // 2:H // 2 + 1]
    im = pic.reshape(H // 1, W, 3)
    store(name, srgb(im))
    e = np.minimum(a, np.percentile(lum, 99.7) * 1.2) * k
    e = e[:H // 8 * 8, :W // 8 * 8].reshape(H // 8, 8, W // 8, 8, 3).mean((1, 3))
    e[:H // 16] = e[H // 16:].mean((0, 1)) * vec(.55, .50, .38)            # ground bounce
    top_down = e[::-1]
    big = np.maximum(top_down.max(-1), 1e-6)
    ex = np.ceil(np.log2(big))
    rgbe = np.concatenate([np.clip(top_down / (2.0 ** ex)[..., None] * 256, 0, 255), (ex + 128)[..., None]], -1).astype(np.uint8)
    (HERE / 'texturen' / (name + '_env.hdr')).write_bytes(f'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y {e.shape[0]} +X {e.shape[1]}\n'.encode() + rgbe.tobytes())
    (HERE / 'texturen' / (name + '.json')).write_text(json.dumps(dict(sun=[float(q) for q in sun], fog=[float(q) for q in fog * k], w=e.shape[1], h=e.shape[0])))
    say('sky', name)


# ---------------------------------------------------------------- scenes
N_, STEP, X0, Z0 = 321, .5, -80.0, -118.0                       # near grid
FN, FSTEP = 321, 6.25                                          # far grid, centred
LAYER = {'gras': ('leafy_grass', 2.6), 'kraut': ('forest_ground_04', 3.4), 'moos': ('brown_mud_leaves_01', 3.2), 'erde': ('gravelly_sand', 2.8), 'sand': ('coast_sand_rocks_02', 3.6),
         'schutt': ('rocky_gravel', 3.0), 'flechte': ('mossy_rock', 3.6), 'schnee': ('snow_02', 4.5), 'fels': ('cliff_side', 6.0), 'kiesel': ('dry_river_pebbles', 2.4)}


def n2(x, z, f, o=1, seed=0):
    return noise(np.stack([x, z, np.zeros_like(x)], -1), f, o, seed=seed)


class Scene:
    def __init__(self, name, seed):
        self.name, self.rng = name, np.random.default_rng(seed)
        self.items, self.taken, self.animals = {}, [], []
        ax, az = X0 + STEP * np.arange(N_), Z0 + STEP * np.arange(N_)
        self.x, self.z = np.meshgrid(ax.astype(F), az.astype(F))
        fx = (np.arange(FN) - FN // 2) * FSTEP
        self.fx, self.fz = np.meshgrid(fx.astype(F), (fx - 40).astype(F))
        self.water = None

    def ground(self, f, far):
        self.f = f
        self.h = f(self.x, self.z).astype(F)
        r = np.maximum(np.abs(self.fx) / 80, np.abs(self.fz + 38) / 80)
        near = f(np.clip(self.fx, -80, 80), np.clip(self.fz, -118, 42))
        k = ramp(r, .95, 2.4)
        self.fh = (near * (1 - k) + far(self.fx, self.fz) * k - 3.0 * ramp(r, 1.02, .9)).astype(F)
        gx, gz = np.gradient(self.h, STEP, axis=1), np.gradient(self.h, STEP, axis=0)
        self.slope = np.hypot(gx, gz)
        g = np.hypot(np.gradient(self.fh, FSTEP, axis=1), np.gradient(self.fh, FSTEP, axis=0))
        self.fslope = g

    def at(self, x, z):
        return float(self.f(np.array([x], F), np.array([z], F))[0])

    def slope_at(self, x, z):
        e = .6
        return float(np.hypot(self.at(x + e, z) - self.at(x - e, z), self.at(x, z + e) - self.at(x, z - e)) / (2 * e))

    def splat(self, rule):
        """rule(x, z, h, slope) -> weights of layers 2..4 (layer 1 is what remains)."""
        for tag, x, z, h, s in (('', self.x, self.z, self.h, self.slope), ('_fern', self.fx, self.fz, self.fh, self.fslope)):
            w = np.stack([np.clip(q, 0, 1) for q in rule(x, z, h, s)], -1)
            w = w / np.maximum(w.sum(-1, keepdims=True), 1)
            store(f'splat_{self.name}{tag}', w, False, 'PNG')

    def put(self, kind, x, z, scale=1.0, rot=None, sink=0.0, r=0.0, y=None):
        rot = self.rng.uniform(0, tau) if rot is None else rot
        self.items.setdefault(kind, []).append([round(float(q), 3) for q in (x, (self.at(x, z) if y is None else y) - sink, z, rot, scale)])
        if r:
            self.taken.append((x, z, r))

    def scatter(self, kinds, n, gap, area, scale=(.8, 1.2), ok=None, sink=.0, tries=14, keep=None):
        """Random sites with a minimum distance. kinds: names (chosen evenly). area: (x0, x1, z0, z1)."""
        kinds = kinds.split() if isinstance(kinds, str) else kinds
        m = n * tries
        x, z = self.rng.uniform(area[0], area[1], m).astype(F), self.rng.uniform(area[2], area[3], m).astype(F)
        h = self.f(x, z)
        e = .5
        s = np.hypot(self.f(x + e, z) - self.f(x - e, z), self.f(x, z + e) - self.f(x, z - e)) / (2 * e)
        good = np.ones(m, bool) if ok is None else ok(x, z, h, s)
        for cx, cz, r in self.taken:
            good &= np.hypot(x - cx, z - cz) > r + gap * .5
        cell, grid, got = max(gap, .05), {}, 0
        for i in np.flatnonzero(good):
            c = (int(x[i] // cell), int(z[i] // cell))
            if any((x[i] - a) ** 2 + (z[i] - b) ** 2 < gap * gap for p in (-1, 0, 1) for q in (-1, 0, 1) for a, b in grid.get((c[0] + p, c[1] + q), ())):
                continue
            grid.setdefault(c, []).append((x[i], z[i]))
            self.put(kinds[self.rng.integers(len(kinds))], x[i], z[i], self.rng.uniform(*scale), None, sink, keep or 0, float(h[i]))
            got += 1
            if got == n:
                break
        return got

    def animal(self, kind, x, z, mode, **k):
        """mode: 'weide' (walk and graze), 'kreis' (closed path), 'flug', 'rolle', 'schwarm'."""
        self.animals.append(dict(kind=kind, x=x, z=z, mode=mode, **k))

    def save(self, layers_, tint, views, **k):
        SCENES.mkdir(exist_ok=True)
        self.h.astype('<f4').tofile(SCENES / (self.name + '.bin'))
        self.fh.astype('<f4').tofile(SCENES / (self.name + '_fern.bin'))
        out = dict(name=self.name, near=dict(n=N_, step=STEP, x0=X0, z0=Z0), far=dict(n=FN, step=FSTEP, x0=float(self.fx.min()), z0=float(self.fz.min())),
                   layers=[dict(tex=LAYER[q][0], size=LAYER[q][1], color=[float(v) for v in hexrgb(c)]) for q, c in layers_],
                   rock=[float(v) for v in tint], water=self.water, items=self.items, animals=self.animals, views=views, **k)
        (SCENES / (self.name + '.json')).write_text(json.dumps(out))
        say(self.name, {q: len(v) for q, v in self.items.items()})


def view(id, eye, target, fov=42, **k):
    return dict(id=id, eye=eye, target=target, fov=fov, **k)


def grasland():
    s = Scene('grasland', 11)
    river = lambda x: -15 + 6.5 * np.sin(x * .050 + .5) + 2.6 * np.sin(x * .13 + 1)

    def f(x, z):
        h = 1.0 + 1.5 * n2(x, z, .022, 3) + .22 * n2(x, z, .12, 2)
        h = h + 7 * ramp(-z, 42, 92) * (.55 + .6 * n2(x, z, .020, 2, 4))
        pad = ramp(np.maximum(np.abs(x - 11) / 15, np.abs(z - 3) / 8), 1.35, .9)
        h = h * (1 - pad) + .85 * pad
        d = np.abs(z - river(x)) + .9 * n2(x, z, .16, 2, 6)
        return -1.5 + (h + 1.5) * ramp(d, 1.6, 8.5) ** .8
    s.ground(f, lambda x, z: 4 + 26 * np.clip(n2(x, z, .0045, 4, 9) + .15, 0, 1) + 3 * n2(x, z, .02, 2))
    s.water = dict(level=-.42, color=[.030, .082, .076], flow=[.9, .1], x=[-80, 80], z=[-34, 2])
    s.splat(lambda x, z, h, g: (ramp(n2(x, z, .06, 4, 3) + .10, .18, .55) * .85, ramp(g, .62, 1.1), ramp(h, .25, -.30)))
    s.taken += [(x, z, 4.6) for x in range(0, 27, 4) for z in (1, 5)]
    for x, z, k, r, sc in ((-46, -84, 'fels_wand', .10, 1.5), (-20, -92, 'fels_wand', -.05, 1.8), (12, -88, 'fels_wand', -.15, 1.55), (38, -80, 'fels_wand', -.35, 1.7), (62, -66, 'fels_wand', -.6, 1.4),
                          (-34, -62, 'fels_nadel', 1.0, 1.25), (30, -60, 'fels_nadel', 2.2, 1.0), (-64, -62, 'fels_wand', .5, 1.3), (47, -52, 'fels_platte', .4, 1.3)):
        s.put(k, x, z, sc, r, .8, 9 * sc)
    dry = lambda x, z, h, g: (h > .10) & (g < .55)
    s.scatter('fels_block1 fels_block2', 26, 3.2, (-60, 60, -44, 12), (.35, 1.0), lambda x, z, h, g: (np.abs(z - river(x)) < 9) | (n2(x, z, .05, 2, 8) > .38), .12, keep=1.1)
    for x, z, sc in ((-27, 13, 1.0), (-28, -30, 1.15), (-9, -34, 1.0), (20, -30, 1.1), (31, -10, 1.0), (-37, -8, 1.1), (5, -46, 1.1), (42, -28, 1.1), (-50, -36, 1.2), (30, -42, .95), (-20, -48, 1.0)):
        s.put('schirmkrone', x, z, sc, None, .1, 2.6)
    for x, z, sc in ((-24, -10, .95), (26, -22, 1.05), (-12, -26, .8), (40, 4, 1.0)):
        s.put('kelchbaum', x, z, sc, None, .1, 1.8)
    s.scatter('flammenaloe', 46, 2.4, (-45, 45, -46, 18), (.7, 1.35), lambda x, z, h, g: dry(x, z, h, g) & (n2(x, z, .07, 2, 12) > .02), .02, keep=.4)
    s.scatter('rutenholz2 rutenholz1', 9, 3.0, (-46, -31, -10, 6), (.85, 1.1), dry, .05, keep=.8)
    s.scatter('laternenschilf', 34, 1.3, (-60, 60, -30, 4), (.55, .85), lambda x, z, h, g: (h > -.75) & (h < -.15), 0)
    s.scatter('gras_ufer', 700, .5, (-60, 60, -34, 4), (.6, 1.1), lambda x, z, h, g: (h > -.35) & (h < .35))
    green = lambda x, z, h, g: (h > .2) & (g < .8) & (n2(x, z, .06, 4, 3) + .10 * n2(x, z, .5, 2) < .20)
    s.scatter('gras_wiese', 21000, .20, (-24, 30, -4, 27), (.45, 1.0), green, .03, 4)
    s.scatter('gras_wiese', 9000, .38, (-46, 46, -46, -4), (.7, 1.3), green, .03, 5)
    for i, (x, z, sc, ph) in enumerate(((-10.5, -2.0, 1.0, .0), (-21, -2.0, 1.08, .3), (-16, 8.5, .92, .62), (-10, 7.0, .52, .8))):
        s.animal('moosruecken', x, z, 'weide', scale=sc, phase=ph, heading=[.5, .9, -2.2, .7][i], radius=[4.5, 4.5, 4, 3][i])
    s.animal('kullerling', -2.6, 13.6, 'weide', scale=1.15, phase=.1, heading=.6, radius=1.6)
    s.animal('kullerling', 6.2, 7.6, 'rolle', scale=1.15, phase=.27, heading=1.35, radius=2.6)
    for i in range(5):
        s.animal('segelrochen', -6 + 5 * i, -34 - 3 * i, 'flug', scale=1.0 + .1 * (i % 3), phase=i * .19, height=13 + 2.2 * (i % 3), radius=26 + 2 * i)
    s.save((('gras', '#6b7238'), ('erde', '#86603f'), ('fels', '#9a6f52'), ('kiesel', '#8f8271')), (1.10, .80, .62), [
        view('weite', [-3.5, 4.4, 26], [1.5, 2.6, -14], 46), view('herde', [-5.5, 2.0, 17.5], [-12.5, 1.5, 3], 44), view('linie', [2.5, 2.4, 14.5], [12, 2.1, 1], 46)],
        cover=[.16, .20, .05, .35], sun=[-.62, .60, .50], fog=.0042, machines=True, strata=.8)


def wald():
    s = Scene('wald', 23)
    brook = lambda z: -4.5 + 3.6 * np.sin(z * .085 + .4) + 1.2 * np.sin(z * .21)

    def f(x, z):
        h = 1.6 + 2.2 * n2(x, z, .030, 3) + .30 * n2(x, z, .13, 2) + 6 * ramp(-z, 35, 95) * (.6 + .5 * n2(x, z, .03, 2, 3))
        d = np.abs(x - brook(z)) + .5 * n2(x, z, .25, 2, 6)
        k = ramp(d, .9, 7.5) ** .75
        return -1.0 + (np.maximum(h, .35) + 1.0) * k
    s.ground(f, lambda x, z: 8 + 40 * np.clip(n2(x, z, .005, 4, 2) + .2, 0, 1) + 4 * n2(x, z, .02, 2))
    s.water = dict(level=-.46, color=[.022, .060, .046], flow=[.05, .8], x=[-14, 8], z=[-60, 40])
    s.splat(lambda x, z, h, g: (ramp(n2(x, z, .08, 4, 3), .02, .42), ramp(g, .75, 1.2), ramp(h, .10, -.35)))
    for x, z, k, r, sc in ((-26, -56, 'fels_wand', .4, 1.0), (22, -66, 'fels_wand', -.3, 1.2), (15, -14, 'fels_platte', .8, .75), (-52, -40, 'fels_wand', .8, 1.0)):
        s.put(k, x, z, sc, r, .6, 6.5 * sc)
    s.scatter('fels_block1 fels_block2', 34, 1.8, (-30, 30, -50, 18), (.30, .95), lambda x, z, h, g: (np.abs(x - brook(z)) < 4.4) | (n2(x, z, .06, 2, 8) > .42), .14, keep=.9)
    off = lambda x, z, h, g: (h > .1) & (np.abs(x - brook(z)) > 3.2) & ((z < 4) | (np.abs(x) > 9))
    for x, z, sc in ((3.8, -3.5, 1.15), (-11.5, -1, .95), (8.8, -13.5, 1.0), (-13, -17, 1.05), (3, -27, .95), (16, 4, 1.1)):
        s.put('kelchbaum', x, z, sc, None, .1, 2.2)
    s.scatter('federturm', 190, 4.4, (-78, 78, -115, 8), (.75, 1.30), off, .15, keep=1.0)
    s.scatter('federturm kelchbaum', 60, 6, (-78, 78, 24, 41), (.8, 1.2), lambda x, z, h, g: np.abs(x - brook(z)) > 3.4, .15, keep=1.0)
    for i, (x, z) in enumerate(((9.0, 5.5), (11.6, 7.2), (8.2, 8.6), (12.4, 3.6), (14.6, 6.0), (10.6, 10.0))):
        s.put(['rutenholz2', 'rutenholz1', 'rutenholz0', 'rutenholz2', 'rutenholz2', 'rutenholz1'][i], x, z, 1.0, None, .05, .9)
    s.scatter('leuchtfarn', 330, 1.05, (-30, 30, -44, 18), (.6, 1.35), lambda x, z, h, g: (h > -.05) & (g < 1) & (n2(x, z, .11, 2, 5) > -.20), .03, 8)
    s.scatter('polsterstern', 60, 1.0, (-18, 18, -28, 18), (.6, 1.3), lambda x, z, h, g: h > .1, .04)
    s.scatter('gras_ufer', 1500, .42, (-26, 26, -36, 20), (.35, .75), lambda x, z, h, g: (h > -.30) & (n2(x, z, .10, 3, 7) > .02))
    s.animal('kullerling', 5.6, 9.4, 'weide', scale=1.2, phase=.05, heading=2.5, radius=1.8)
    s.animal('kullerling', 6.6, 11.6, 'weide', scale=1.0, phase=.5, heading=.4, radius=1.5)
    s.animal('kullerling', 5.2, 6.6, 'rolle', scale=.8, phase=.35, heading=.5, radius=2.0)
    s.animal('glimmer', 0, 6, 'schwarm', count=46, height=1.4, radius=9)
    s.save((('moos', '#5f6b34'), ('kraut', '#5a4636'), ('flechte', '#6d6f62'), ('kiesel', '#857b69')), (.72, .74, .68), [
        view('weite', [.6, 2.5, 21], [.4, 3.3, -8], 52), view('boden', [-.4, .95, 13.2], [2.4, .55, 7.6], 44), view('kelche', [-3.6, 1.7, 6.5], [3.6, 3.3, -5], 52)],
        cover=[.085, .125, .030, .75], sun=[.42, .62, .46], fog=.0085)


def gebirge():
    s = Scene('gebirge', 31)

    def f(x, z):
        c = 5 * np.sin(z * .035 + .5)
        d = np.abs(x - c) + 3.5 * n2(x, z, .05, 3, 1)
        h = .6 + 15 * ramp(d, 11, 46) + 5 * ramp(-z, 20, 100) + .9 * n2(x, z, .06, 3) + .25 * n2(x, z, .22, 2)
        h = h + 1.3 * layers(h * .55, 4) * ramp(h, 3, 7)
        q = np.hypot((x - 6) / 13, (z + 16) / 8) + .20 * n2(x, z, .12, 2, 5)
        return h * ramp(q, .72, 1.25) - 1.7 * ramp(q, 1.05, .45)
    ridge = lambda x, z, k, q: (1 - np.abs(n2(x, z, k, 4, q))) ** 2.2
    s.ground(f, lambda x, z: 20 + 210 * ridge(x, z, .0030, 5) * ramp(np.hypot(x, z + 40), 130, 560))
    s.water = dict(level=-.30, color=[.018, .074, .084], flow=[.12, .10], x=[-12, 24], z=[-30, 0])
    s.splat(lambda x, z, h, g: (ramp(n2(x, z, .07, 4, 3) + .05 * (h - 2), .10, .5), ramp(g, .70, 1.05), ramp(h + 14 * n2(x, z, .02, 3, 2), 62, 82) * ramp(g, 1.7, .9)))
    for x, z, k, r, sc in ((-27, -20, 'fels_wand', 1.15, 1.1), (-34, 0, 'fels_wand', 1.4, 1.0), (31, -24, 'fels_wand', -1.1, 1.25), (36, 2, 'fels_wand', -1.35, 1.0), (-25, -48, 'fels_wand', .6, 1.5), (30, -58, 'fels_wand', -.55, 1.6),
                          (-7, -47, 'fels_bogen', .15, 1.25), (15, -42, 'fels_nadel', .3, 1.2), (21, -11, 'basalt', .5, 1.15), (-16.5, -8, 'basalt', 2.2, .9), (24.5, -6, 'basalt', 1.7, .8), (-12.5, 6.5, 'fels_platte', .5, .8)):
        s.put(k, x, z, sc, r, .7, 6 * sc if k != 'basalt' else 4 * sc)
    s.taken += [(-3.0, 5.0, 4.6), (3, 1, 4), (-1, 13, 3)]
    s.scatter('fels_block1 fels_block2', 60, 1.6, (-34, 38, -50, 16), (.25, 1.05), lambda x, z, h, g: (n2(x, z, .07, 2, 8) > .10) & (h > -.7), .14, keep=.8)
    dry = lambda x, z, h, g: (h > .15) & (g < .9)
    for x, z, sc in ((-8.5, 2.5, 1.25), (12.5, -3.5, 1.2), (-10, -22, 1.4), (-15, -30, 1.2), (19, -28, 1.3), (-19, 3, 1.1), (22, 2, 1.2), (3, -36, 1.3), (27, -14, 1.1)):
        s.put('windfaecher', x, z, sc, -.35 + .25 * s.rng.uniform(-1, 1), .08, 1.4)
    s.scatter('polsterstern', 420, .75, (-26, 30, -40, 16), (.6, 1.8), lambda x, z, h, g: dry(x, z, h, g) & (n2(x, z, .12, 2, 9) > -.05), .05)
    s.scatter('gras_trocken', 6500, .24, (-20, 20, -8, 22), (.30, .75), lambda x, z, h, g: dry(x, z, h, g) & (n2(x, z, .11, 3, 4) > -.10), .02, 5)
    s.scatter('gras_trocken', 2600, .42, (-28, 30, -40, -8), (.35, .75), lambda x, z, h, g: dry(x, z, h, g) & (n2(x, z, .09, 3, 4) > .02), .02, 8)
    s.scatter('flammenaloe', 26, 2.5, (-24, 28, -34, 12), (.5, .9), dry, .02)
    for i, (x, z, m) in enumerate(((-2.5, 4.2, 'steht'), (1.8, 2.0, 'weide'), (-5.5, -3.0, 'weide'), (6.8, 5.6, 'weide'), (1.0, 9.0, 'sprung'))):
        s.animal('gratlaeufer', x, z, m, scale=[1.0, 1.05, .92, .62, 1.0][i], phase=i * .23, heading=[.5, 1.2, -.8, 2.4, 1.6][i], radius=[5, 4, 5, 3, 6][i])
    for i in range(3):
        s.animal('segelrochen', 0 + 6 * i, -40, 'flug', scale=1.1, phase=.1 + i * .16, height=19 + 2 * i, radius=24 + 3 * i)
    s.save((('kraut', '#6a6a48'), ('schutt', '#8b857a'), ('fels', '#83817d'), ('schnee', '#e4e9ee')), (.78, .80, .82), [
        view('weite', [-1.5, 3.4, 23], [1.6, 4.6, -16], 50), view('rudel', [-5.2, 1.75, 10.2], [-1.2, 1.75, 1.2], 42, t=3), view('see', [-2.5, 2.2, -3.5], [16.5, 1.5, -14], 48)],
        cover=[.17, .16, .055, .22], sun=[-.55, .55, .62], fog=.0015)


def wueste():
    s = Scene('wueste', 47)

    def f(x, z):
        a = (x * .30 + z * .95) * .052 + .55 * n2(x, z, .018, 2, 2)
        q = a % 1
        dune = np.where(q < .72, ramp(q, 0, .72), ramp(q, 1, .72))
        flat = ramp(np.hypot((x - 3) / 17, (z - 5) / 11), .8, 1.7)
        h = .5 + 4.2 * dune * (.65 + .7 * n2(x, z, .014, 2, 5)).clip(.1, 1.4) * flat + .5 * n2(x, z, .05, 2)
        return h + 6 * ramp(-z, 50, 110)
    s.ground(f, lambda x, z: 6 + 16 * np.clip(n2(x, z, .006, 3, 3), 0, 1) + 70 * ramp(n2(x, z, .0035, 3, 8), .12, .30))
    s.splat(lambda x, z, h, g: (ramp(n2(x, z, .045, 4, 3) - .5 * ramp(h, 1, 3), .12, .42), ramp(g, .95, 1.4), ramp(n2(x, z, .10, 3, 6) - .4 * ramp(h, 1, 2.4), .22, .5)))
    for x, z, k, r, sc in ((-24, -54, 'fels_bogen', .25, 1.7), (17, -48, 'fels_nadel', .5, 1.5), (26, -56, 'fels_nadel', 2.5, 1.9), (47, -62, 'fels_wand', -.4, 1.5), (-55, -66, 'fels_wand', .4, 1.6), (13, -9, 'fels_platte', .3, 1.1),
                          (-15, -3, 'fels_platte', 1.9, .85), (36, -20, 'fels_platte', 1.1, 1.2), (-36, -26, 'fels_nadel', 4, .9)):
        s.put(k, x, z, sc, r, .6, 5 * sc)
    s.taken += [(-1.8, 7.5, 3.2), (3.6, 1, 3.4), (-6, -1.5, 3), (-3, 11.5, 2.4)]
    s.scatter('fels_block1 fels_block2', 34, 2.6, (-45, 45, -46, 16), (.18, .75), lambda x, z, h, g: n2(x, z, .06, 2, 8) > .12, .14, keep=.7)
    dry = lambda x, z, h, g: g < .7
    for x, z, sc in ((8.8, -1.5, 1.0), (-10.5, -9, 1.15), (3, -20, 1.1), (18.5, -3, .9), (-22, -16, 1.2), (24, -27, 1.2), (-31, -5, 1.0), (-4, -34, 1.1), (6.2, .6, .42), (-8.4, -7.4, .4)):
        s.put('tonnenbaum', x, z, sc, None, .1, 1.7 * sc)
    s.scatter('flammenaloe', 40, 2.4, (-34, 36, -36, 14), (.55, 1.2), dry, .02, keep=.4)
    s.scatter('gras_trocken', 1100, .5, (-34, 36, -36, 18), (.40, .95), lambda x, z, h, g: dry(x, z, h, g) & (n2(x, z, .10, 3, 4) > .20), .02, 12)
    for i, (x, z, m, h) in enumerate(((-1.8, 7.5, 'steht', .55), (3.6, 1.0, 'kreis', 2.1), (-6.0, -1.5, 'kreis', -.6))):
        s.animal('duenenpflug', x, z, m, scale=[1.0, 1.1, .85][i], phase=.2 + i * .31, heading=h, radius=4.5 + i)
    for i in range(2):
        s.animal('segelrochen', 8 * i, -36, 'flug', scale=1.15, phase=.12 + i * .1, height=16 + 2 * i, radius=26)
    s.save((('sand', '#cf9d66'), ('schutt', '#a9774f'), ('fels', '#a8663f'), ('erde', '#b98556')), (1.18, .74, .50), [
        view('weite', [.8, 3.1, 21], [-1.0, 3.7, -14], 50), view('pflug', [-4.6, 1.35, 12.0], [-.9, .45, 6.3], 44), view('tonnen', [3.2, 1.7, 7.6], [9.5, 2.3, -3.5], 46)],
        cover=[.60, .36, .17, .45], sun=[-.70, .46, .42], fog=.0016, strata=1.0, chroma=.10)


def kueste():
    s = Scene('kueste', 59)

    def f(x, z):
        d = (x + 3.0 + 6.5 * n2(x, z, .026, 2, 1)) * .92 - (z + 16) * .10
        h = np.where(d < 0, -2.4 * ramp(-d, 0, 36) - .06 * -d * .6, 1.7 * ramp(d, 0, 26) + .02 * d)
        h = h + .16 * n2(x, z, .10, 2) + 5 * ramp(x + .25 * -z, 34, 80)
        for a, b, r, q in ((-13, -20, 6.5, 1.0), (-25, -6, 5.0, .75), (-9, -40, 8.0, 1.3)):         # islets
            h = np.maximum(h, -.9 + (q + .9) * ramp(np.hypot(x - a, z - b) + 1.1 * n2(x, z, .2, 2), r, r * .25))
        return h
    s.ground(f, lambda x, z: -9 + (15 + 70 * np.clip(n2(x, z, .006, 5, 2) + .25, 0, 1)) * ramp(x + 90 * n2(x, z, .004, 3, 3), 20, 170))
    s.water = dict(level=0.0, color=[.012, .098, .118], flow=[.35, .25], x=[-80, 60], z=[-118, 42], sea=True)
    s.splat(lambda x, z, h, g: (ramp(h + .5 * n2(x, z, .09, 3, 3), .75, 1.35), ramp(g, .75, 1.1), ramp(h, .16, -.12)))
    for x, z, k, r, sc in ((-17, -24, 'basalt', .4, 1.2), (-22, -20, 'basalt', 2.0, .8), (13, -31, 'basalt', 1.2, 1.35), (18, -28, 'basalt', 2.7, 1.0), (-31, -52, 'fels_bogen', .5, 1.4), (-46, -40, 'fels_nadel', .3, 1.1), (30, -46, 'fels_wand', -.5, 1.4), (-8, -44, 'basalt', 3, 1.1)):
        s.put(k, x, z, sc, r, .8, 4 * sc)
    s.taken += [(-7.2, -1.5, 3.4), (-5.4, 3.0, 3.2), (-13.5, -8.5, 6)]
    s.scatter('fels_block1 fels_block2', 44, 1.5, (-32, 30, -46, 16), (.2, .85), lambda x, z, h, g: (h > -.8) & (h < .5) & (n2(x, z, .09, 2, 8) > .10), .16, keep=.7)
    for x, z, sc in ((4.6, -6.5, 1.0), (-12.2, -18, .85), (9.5, -15, 1.1), (-.5, -22, .95), (12.5, 1.5, .95), (-25, -6.5, .8), (2, -36, 1.1), (18, -10, 1.05)):
        s.put('stelzwurz', x, z, sc, None, .25, 2.2)
    s.scatter('schirmkrone', 9, 7, (18, 50, -50, 4), (.8, 1.1), lambda x, z, h, g: h > 1.4, .1, keep=2.4)
    s.scatter('laternenschilf', 130, .85, (-26, 24, -36, 16), (.55, 1.1), lambda x, z, h, g: (h > -.42) & (h < .10) & (n2(x, z, .11, 2, 5) > .05), 0, 26)
    s.scatter('gras_ufer', 2600, .42, (-16, 34, -36, 20), (.5, 1.0), lambda x, z, h, g: (h > .45) & (n2(x, z, .09, 3, 7) > -.12), .02, 8)
    s.scatter('leuchtfarn', 70, 1.2, (2, 32, -34, 12), (.55, 1.1), lambda x, z, h, g: (h > .8) & (n2(x, z, .09, 2, 9) > .05), .03)
    for i, (x, z, m) in enumerate(((-7.2, -1.5, 'steht'), (-13.5, -8.5, 'kreis'), (-20.0, -15.0, 'steht'))):
        s.animal('uferstelzer', x, z, m, scale=[1.0, 1.12, .9][i], phase=.12 + i * .29, heading=[.9, 2.2, .3][i], radius=6)
    for i in range(4):
        s.animal('segelrochen', -14 + 6 * i, -30, 'flug', scale=1.05, phase=i * .17, height=10 + 2.0 * (i % 3), radius=22 + 2 * i)
    s.animal('glimmer', 3, 2, 'schwarm', count=26, height=1.6, radius=9)
    s.save((('sand', '#c5ad86'), ('kraut', '#6f7440'), ('fels', '#6c6a68'), ('erde', '#8a7a62')), (.50, .51, .54), [
        view('weite', [2.0, 3.0, 20], [-4.6, 2.2, -12], 50), view('stelzer', [-1.2, 1.25, 8.6], [-7.0, 1.75, -2.0], 46), view('schilf', [3.6, 1.35, 9.5], [1.0, 1.1, -6], 48)],
        cover=[.10, .13, .05, .30], sun=[.55, .50, .52], fog=.0026, chroma=.12)


if __name__ == '__main__':
    what = sys.argv[sys.argv.index('--') + 1]
    clean()
    if what.startswith(('fels', 'basalt', 'karst', 'schwebe', 'kristall', 'obsidian', 'eiszacken', 'pilzfels', 'raucher', 'riffblock', 'sinterkegel')):
        rock(what)
    elif what.startswith(('rippe', 'spangrat', 'feldbogen')):
        feldstein(what)
    elif what.startswith('himmel'):
        sky(what)
    else:
        dict(grasland=grasland, wald=wald, gebirge=gebirge, wueste=wueste, kueste=kueste)[what]()
