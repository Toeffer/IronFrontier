"""Plants of the new planet: six trees, coppice in three stages, six small plants.  Leaves share one atlas and one material.

Wind: the second UV set holds (how far a vertex may sway, phase); the viewer or the game moves it."""
import random
import sys
from math import cos, pi, sin, tau
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from koerper import *

X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))
RNG = random.Random(1)
u = RNG.uniform
ASSETS = HERE.parent / 'assets'


# ---------------------------------------------------------------- leaf atlas: 4 x 4 cells
def stroke(px, nm, p, a, length, width, color, rng, shape=.75, fold=.30, veins=46):
    """Paint one folded leaf with midrib and veins."""
    H, W = px.shape[:2]
    p = np.asarray(p, float)
    d = np.array([cos(a), sin(a)])
    size = np.array([W, H])
    lo = np.maximum(0, np.floor((p + np.minimum(0, d * length) - width) * W).astype(int))
    hi = np.minimum(size, np.ceil((p + np.maximum(0, d * length) + width) * W).astype(int))
    if (hi <= lo).any():
        return
    y, x = np.mgrid[lo[1]:hi[1], lo[0]:hi[0]] / W
    s = ((x - p[0]) * d[0] + (y - p[1]) * d[1]) / length
    t = (-(x - p[0]) * d[1] + (y - p[1]) * d[0]) / width
    edge = np.sin(pi * np.clip(s, 0, 1) ** shape) * .5
    ok = (s > 0) & (s < 1) & (abs(t) < edge)
    side = np.sign(t)
    shade = 1 + side * .10 + np.exp(-(t / .035) ** 2) * .38 + .07 * np.sin((s - abs(t) * .7) * veins) + .22 * (s - .5)
    r = px[lo[1]:hi[1], lo[0]:hi[0]]
    r[ok] = np.dstack([np.clip(np.asarray(color) * shade[..., None], 0, 1), np.ones_like(s)])[ok]
    tilt = rng.uniform(-.25, .25, 2)
    nx, ny = -d[1] * side * -fold + tilt[0], d[0] * side * -fold + tilt[1]
    nm[lo[1]:hi[1], lo[0]:hi[0]][ok] = np.dstack([nx * .5 + .5, ny * .5 + .5, np.full_like(s, .94)])[ok]


def cell_twig(rng, wide, count, tone, S=512):
    px, nm = np.zeros((S, S, 4), F), np.full((S, S, 3), (.5, .5, 1), F)
    px[..., :3] = np.array(tone) * .7
    todo = []
    for p0, a0, L in (((.5, 0), pi / 2, .84), ((.5, .14), pi / 2 + .8, .52), ((.5, .2), pi / 2 - .8, .54), ((.5, .42), pi / 2 + .62, .42), ((.5, .48), pi / 2 - .62, .40)):
        stroke(px, nm, p0, a0, L, .018, (.42, .34, .24), rng, .3)
        d = np.array([cos(a0), sin(a0)])
        for i in range(count):
            f = (i + 1) / count
            for s in (-1, 1):
                if rng.random() < .93:
                    todo.append((rng.random(), np.array(p0) + d * L * f * .97, a0 + s * rng.uniform(.45, 1.15) * (1.1 - f * .7)))
        todo.append((1, np.array(p0) + d * L * .94, a0))
    for k, p, a in sorted(todo, key=lambda q: q[0]):
        q = rng.uniform(.8, 1.15)
        stroke(px, nm, p, a, wide * 1.75 * q, wide * q, np.array(tone) * (.62 + .5 * k) * rng.uniform(.85, 1.15), rng)
    return px, nm


def cell_feather(rng, S=512):
    """Long frond; the tip carries seed lanterns (they glow)."""
    px, nm = np.zeros((S, S, 4), F), np.full((S, S, 3), (.5, .5, 1), F)
    px[..., :3] = .4
    stroke(px, nm, (.5, 0), pi / 2, .985, .022, (.62, .58, .42), rng, .3)
    n = 34
    for i in range(n):
        f = i / n
        for s in (-1, 1):
            stroke(px, nm, (.5, .03 + f * .93), pi / 2 + s * (1.15 - .55 * f), .47 * sin(pi * min(1, (f + .07) / 1.10)) ** .7 * rng.uniform(.9, 1.08), .034,
                   np.array((.62, .68, .60)) * (.62 + .45 * f) * rng.uniform(.88, 1.12), rng, .7)
    return px, nm


def cell_fan(rng, S=512):
    """Broad ribbed fan with a torn rim, like a ginkgo leaf or a sea fan."""
    y, x = np.mgrid[0:S, 0:S] / S
    dx, dy = x - .5, y - .02
    r, a = np.hypot(dx, dy), np.arctan2(dx, dy)
    rim = .90 + .035 * np.cos(a * 22) + .03 * np.sin(a * 9 + 1) - .10 * np.clip((np.abs(np.sin(a * 3.5)) - .93) / .07, 0, 1)
    ok = (r < rim) & (np.abs(a) < .98 - .10 * (1 - r))
    ray = .5 + .5 * np.cos(a * 60 / (1 + (r > .45)) * 1.0)
    c = np.stack([.62 + .20 * r, .62 + .06 * r, .54 - .05 * r], -1) * (.62 + .30 * ray + .22 * np.clip((r - .75) * 5, 0, 1))[..., None]
    nm = np.dstack([.5 + .16 * np.sin(a * 60 / (1 + (r > .45))), np.full_like(r, .5), np.full_like(r, .97)])
    return np.dstack([c, ok]).astype(F), nm.astype(F)


def cell_blade(rng, S=512):
    """Opaque fibre texture for succulent blades, rods and reeds; bright rim to be tinted."""
    y, x = np.mgrid[0:S, 0:S] / S
    fib = sum(np.interp(x, np.linspace(0, 1, n), rng.uniform(-1, 1, n)) * w for n, w in ((40, .06), (120, .05), (400, .04)))
    t = np.abs(x - .5) * 2
    c = .60 + fib + .10 * np.sin(y * 90 + fib * 30) * .3 + .30 * np.clip((t - .82) / .15, 0, 1) - .10 * np.exp(-(t / .12) ** 2)
    nm = np.dstack([.5 + (x - .5) * .5, np.full_like(x, .5), np.full_like(x, .95)])
    return np.dstack([np.repeat(c[..., None], 3, 2), np.ones_like(x)]).astype(F), nm.astype(F)


def cell_vein(rng, S=512):
    """Membrane with forking veins from bottom to top, for the cups."""
    y, x = np.mgrid[0:S, 0:S] / S
    v = np.zeros((S, S))
    for n, lo in ((5, 0), (10, .22), (20, .48), (40, .74)):
        q = (x * n) % 1 - .5
        w = .5 * n / 40
        v = np.maximum(v, np.exp(-(q / (.05 + .10 * w)) ** 2) * np.clip((y - lo) * 9, 0, 1) * (1 - .4 * n / 40))
    c = np.stack([.60 + .28 * v, .62 + .22 * v, .60 + .16 * v], -1) * (.80 + .25 * y)[..., None]
    gx = np.gradient(v, axis=1) * 18
    return np.dstack([c, np.ones_like(x)]).astype(F), np.dstack([.5 - gx * .5, np.full_like(x, .5), np.full_like(x, .93)]).astype(F)


def cell_grass(rng, S=512, dry=False):
    px, nm = np.zeros((S, S, 4), F), np.full((S, S, 3), (.5, .5, 1), F)
    px[..., :3] = .45
    for i in range(64):
        k = i / 64
        stroke(px, nm, (.5 + rng.uniform(-.34, .34) * .8, -.04), pi / 2 + rng.uniform(-.36, .36), rng.uniform(.50, 1.0), rng.uniform(.022, .040),
               np.array((.60, .62, .50)) * (.55 + .5 * k) * rng.uniform(.85, 1.2), rng, .42, veins=0)
    return px, nm


def cell_flower(rng, S=512):
    """Three-petalled star."""
    px, nm = np.zeros((S, S, 4), F), np.full((S, S, 3), (.5, .5, 1), F)
    px[..., :3] = .9
    for k in range(6):
        a = pi / 2 + k * tau / 6
        stroke(px, nm, (.5, .5), a, .47 if k % 2 == 0 else .30, .30 if k % 2 == 0 else .13, (.92, .90, .88) if k % 2 == 0 else (.95, .72, .30), rng, .9, veins=20)
    y, x = np.mgrid[0:S, 0:S] / S
    m = np.hypot(x - .5, y - .5) < .075
    px[m] = (.98, .75, .2, 1)
    return px, nm


def cell_tassel(rng, S=512):
    px, nm = np.zeros((S, S, 4), F), np.full((S, S, 3), (.5, .5, 1), F)
    px[..., :3] = (.7, .6, .4)
    stroke(px, nm, (.5, 0), pi / 2, .98, .02, (.6, .5, .3), rng, .3)
    for i in range(240):
        f = i / 240
        for s in (-1, 1):
            stroke(px, nm, (.5, .10 + f * .84), pi / 2 + s * rng.uniform(.25, .75), rng.uniform(.10, .20) * (1.15 - .7 * f), .020, np.array((.95, .86, .60)) * rng.uniform(.65, 1.1), rng, .9, veins=0)
    return px, nm


def cell_ribbon(rng, S=512):
    """Hanging strands with nodes."""
    px, nm = np.zeros((S, S, 4), F), np.full((S, S, 3), (.5, .5, 1), F)
    px[..., :3] = .5
    for i in range(15):
        x0, L = .08 + .84 * i / 14, rng.uniform(.6, 1)
        stroke(px, nm, (x0, 0), pi / 2 + rng.uniform(-.04, .04), L, .020, (.55, .58, .45), rng, .3, veins=0)
        for j in range(int(L * 15)):
            for s in (-1, 1):
                stroke(px, nm, (x0, .04 + j / 15), pi / 2 + s * .8, .062, .030, np.array((.60, .66, .50)) * rng.uniform(.7, 1.15), rng, .8, veins=0)
    return px, nm


NAMES = ['breit', 'breit2', 'feder', 'schmal', 'faecher', 'halm', 'ader', 'gras', 'gras2', 'bluete', 'quaste', 'band', 'moos', 'nadel', 'leer', 'glut']
CELL = {n: ((i % 4) * .25, (i // 4) * .25) for i, n in enumerate(NAMES)}


def atlas():
    """The atlas only depends on this file, so it is written once and then reused."""
    c, n, g = (HERE / 'texturen' / f for f in ('laub_color.png', 'laub_normal.jpg', 'laub_glow.jpg'))
    if not c.exists() or c.stat().st_mtime < Path(__file__).stat().st_mtime and 'atlas' in sys.argv:
        rng = np.random.default_rng(5)
        S = 512
        flat = np.full((S, S, 3), (.5, .5, 1), F)
        y, x = np.mgrid[0:S, 0:S] / S
        dome = np.hypot(x - .5, y - .5)
        moss = np.dstack([np.repeat((.45 + .5 * rng.random((S, S)))[..., None], 3, 2), dome < .46]).astype(F)
        glut = np.dstack([np.ones((S, S, 3)) * (1 - .5 * dome[..., None]), np.ones((S, S))]).astype(F)
        made = [cell_twig(rng, .105, 9, (.62, .68, .50)), cell_twig(rng, .125, 7, (.66, .66, .48)), cell_feather(rng), cell_twig(rng, .060, 13, (.64, .68, .48)),
                cell_fan(rng), cell_blade(rng), cell_vein(rng), cell_grass(rng), cell_grass(rng, dry=True), cell_flower(rng), cell_tassel(rng), cell_ribbon(rng),
                (moss, flat), cell_twig(rng, .034, 24, (.62, .66, .55)), (glut, flat), (glut, flat)]
        rows = lambda k: np.vstack([np.hstack([made[r * 4 + c][k] for c in range(4)]) for r in range(4)])
        # The cells are already display values.
        im = store('laub_color', rows(0), True, 'PNG')
        store('laub_normal', rows(1), False)
        gl = np.zeros((4 * S, 4 * S, 3), F)
        gl[3 * S:, 2 * S:] = (.35, .98, .80)
        store('laub_glow', gl[::4, ::4])
    im = {k: bpy.data.images.load(str(p)) for k, p in (('color', c), ('normal', n), ('glow', g))}
    im['normal'].colorspace_settings.name = 'Non-Color'
    m = material('Laub', {'color': im['color'], 'normal': im['normal'], 'rough': .58}, 'clip', True)
    # Glow follows the vertex colour in the bright cell.
    glow = material('Glut', {'color': im['color'], 'glow': im['glow'], 'rough': .3}, None, True)
    return m, glow


class Builder:
    """Geometry with own normals, UVs, colours and wind weights."""

    def __init__(self):
        self.v, self.n, self.uv, self.c, self.w, self.f, self.m = [], [], [], [], [], [], []

    def add(self, v, n, uv, c, w, f, m=0):
        o = len(self.v)
        self.v += [tuple(q) for q in v]
        self.n += [tuple(q) for q in n]
        self.uv += uv
        self.c += c
        self.w += w
        self.f += [tuple(o + i for i in q) for q in f]
        self.m += [m] * len(f)

    def object(self, name, materials):
        d = bpy.data.meshes.new(name)
        d.from_pydata(self.v, [], self.f)
        i = np.empty(len(d.loops), np.int32)
        d.loops.foreach_get('vertex_index', i)
        d.uv_layers.new(name='UV').data.foreach_set('uv', np.array(self.uv, F)[i].ravel())
        d.uv_layers.new(name='Wind').data.foreach_set('uv', np.array(self.w, F)[i].ravel())
        a = d.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        a.data.foreach_set('color', np.hstack([np.array(self.c, F), np.ones((len(self.c), 1), F)]).ravel())
        d.color_attributes.active_color = a
        d.color_attributes.render_color_index = 0
        for m in materials:
            d.materials.append(m)
        d.polygons.foreach_set('material_index', np.array(self.m, np.int32))
        d.polygons.foreach_set('use_smooth', np.ones(len(self.f), bool))
        d.normals_split_custom_set_from_vertices([V(q).normalized() if V(q).length else Z for q in self.n])
        o = bpy.data.objects.new(name, d)
        bpy.context.collection.objects.link(o)
        return o


def uvin(cell, s, t, w=1.0, h=1.0):
    """s in -1..1 across, t in 0..1 along the cell."""
    c = CELL[cell]
    return (c[0] + .125 + s * .1235 * w, c[1] + .002 + t * .246 * h)


def card(b, root, d, length, width, cell, normal, tint, sway, phase, droop=.15, segs=2, tip=None, cup=.07):
    """Bent card from root along d; both sides are visible."""
    d = V(d).normalized()
    side = d.cross(normal)
    side = side.normalized() if side.length > .05 else d.orthogonal().normalized()
    front = side.cross(d)
    if front.dot(V(normal)) < 0:
        side, front = -side, -front
    tip = tip or tint
    v, n, uv, c, w = [], [], [], [], []
    for i in range(segs + 1):
        t = i / segs
        p = V(root) + d * length * t - Z * droop * length * t * t
        for s in (-1, 1):
            v.append(p + side * s * width * .5 - front * length * cup * (2 * t - 1) ** 2)
            n.append(V(normal) + side * s * .25)
            uv.append(uvin(cell, s, t))
            c.append(tuple(np.array(tint) * (1 - t) + np.array(tip) * t))
            w.append((sway * (.35 + .65 * t), phase))
    f = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(segs)]
    b.add(v, n, uv, c, w, f)


def blade(b, root, d, length, width, tint, tip, sway=.2, phase=0, bend=.5, segs=6, fold=.35, taper=1.6, cell='halm', up=None, belly=.15):
    """Fleshy or grassy blade with a V section, bending under its own weight."""
    p, d = V(root), V(d).normalized()
    side = d.cross(up or Z)
    side = side.normalized() if side.length > .05 else X.copy()
    v, n, uv, c, w = [], [], [], [], []
    for i in range(segs + 1):
        t = i / segs
        front = side.cross(d).normalized()
        q = width * .5 * (1 - t ** taper) * (.62 + belly * 4 * t * (1 - t) + .38 * min(1, t * 4)) + .0004
        for s in (-1, 0, 1):
            v.append(p + side * s * q + front * abs(s) * q * fold)
            n.append(front - side * s * fold * 1.2)
            uv.append(uvin(cell, s, t))
            c.append(tuple(np.array(tint) * (1 - t) + np.array(tip) * t))
            w.append((sway * t * t, phase))
        p = p + d * length / segs
        d = (d - Z * bend / segs * (.4 + 1.2 * t)).normalized()
    f = []
    for i in range(segs):
        for s in (0, 1):
            f.append((3 * i + s, 3 * i + s + 1, 3 * i + s + 4, 3 * i + s + 3))
    b.add(v, n, uv, c, w, f)


def tube(b, pts, radii, sides=7, tint=(.5, .4, .3), cell='halm', sway=(0, 0), phase=0, mat=0, tip=None):
    v, n, uv, c, w = [], [], [], [], []
    side = None
    pts = [V(p) for p in pts]
    for i, p in enumerate(pts):
        t = i / (len(pts) - 1)
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(0, i - 1)]).normalized()
        side = (d.orthogonal() if side is None else side - d * side.dot(d)).normalized()
        up = d.cross(side)
        for k in range(sides + 1):
            a = k * tau / sides
            q = side * cos(a) + up * sin(a)
            v.append(p + q * radii[i])
            n.append(q)
            uv.append(uvin(cell, (k / sides * 2 - 1) * .7, .05 + .9 * t))
            c.append(tuple(np.array(tint) * (1 - t) + np.array(tip or tint) * t))
            w.append((sway[0] + (sway[1] - sway[0]) * t * t, phase))
    f = [(i * (sides + 1) + k, i * (sides + 1) + k + 1, (i + 1) * (sides + 1) + k + 1, (i + 1) * (sides + 1) + k) for i in range(len(pts) - 1) for k in range(sides)]
    b.add(v, n, uv, c, w, f, mat)


def bulb(b, c0, r, tint, sway=.2, phase=0, long=1.4, mat=1, n=7):
    """Small glowing or matt body."""
    pts = [V(c0) + Z * r * long * cos(pi * i / 5) * -1 for i in range(6)]
    tube(b, pts, [r * max(.05, sin(pi * i / 5)) for i in range(6)], n, tint, 'glut', (sway, sway), phase, mat)


def disc(b, centre, axis, R, tint, tip, cell, phase, sway=.12, rings=((.15, 9, .62), (.45, 13, .52), (.70, 17, .42)), droop=.20, cone_=.0):
    """Parasol of radiating twigs, each ring lies above the next."""
    axis = V(axis).normalized()
    a0 = axis.orthogonal().normalized()
    b0 = axis.cross(a0)
    for j, (r, n, L) in enumerate(rings):
        for k in range(n):
            a = (k + u(-.3, .3)) * tau / n + j
            d = a0 * cos(a) + b0 * sin(a)
            p = V(centre) + d * R * r * .8 + axis * R * (.10 - .05 * j + cone_ * r + u(-.02, .02))
            g = u(.82, 1.12) * (.78 + .10 * j)
            card(b, p, d + axis * u(-.02, .16) + (a0 * -sin(a) + b0 * cos(a)) * u(-.25, .25), R * L * u(.9, 1.15), R * L * u(.80, 1.0), cell,
                 axis + d * (.25 + .35 * r), tuple(np.array(tint) * g), sway, phase + k * .1, droop, 2, tuple(np.array(tip) * g))


def bark(name, body, tris, light, dark, stripes=0, size=1024, extra=None, rings=0):
    """Trunk from a field, with bark from the shared scan plus long furrows."""
    scan = linear(load(ASSETS / 'bark_brown_02_Diffuse.jpg'))
    grey = scan.mean(-1, keepdims=True) / scan.mean()

    def paint(P, N, i):
        q = P * vec(1, 1, .22)
        fur = noise(q, 9, 4)
        t = triplanar(np.repeat(grey, 3, 2), P, N, .9)[:, 0]
        c = mix(hexrgb(dark), hexrgb(light), np.clip(.45 + .45 * fur + .25 * i['edge'], 0, 1)) * (.35 + .75 * t)[:, None]
        if rings:
            c = mix(c, c * .45, .7 * ramp(np.sin(P[:, 2] * rings + 2 * noise(P, 3, 2)), .7, .95))
        c = c * (.35 + .65 * i['ao'])[:, None]
        m = dict(color=c, rough=.86 - .1 * fur, height=.010 * fur + .006 * t + .003 * noise(P, 40, 2))
        # Moss climbs the weather side.
        moss = ramp(noise(P, 2.2, 4) + .5 * N[:, 1] - .55 * P[:, 2], .15, .6)
        m['color'] = mix(m['color'], hexrgb('#56652a') * (.5 + .5 * i['ao'])[:, None], .75 * moss)
        if extra:
            extra(P, N, i, m)
        return m
    o = body.light(name, tris)
    bake(o, paint, size, body)
    w = o.data.uv_layers.new(name='Wind')
    w.data.foreach_set('uv', np.zeros(len(o.data.loops) * 2, F))
    a = o.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    a.data.foreach_set('color', np.ones(len(o.data.vertices) * 4, F))
    return o


def join(*obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.join()
    return obs[0]


T = lambda h: tuple(float(q) for q in hexrgb(h) * 1.9)     # the atlas is about half grey, so tints are lifted


# ---------------------------------------------------------------- trees
def schirmkrone():
    """Grassland. Three strands twist into one trunk and part again into three crowns of flat parasols."""
    body, b = Body(.022), Builder()
    H, tops = 3.1, []
    for k in range(3):
        a0 = k * tau / 3
        pts = []
        for i in range(9):
            t = i / 8
            a = a0 + t * 2.6
            r = .30 * (1 - .55 * sin(pi * min(1, t * 1.15))) + .05
            pts.append((cos(a) * r, sin(a) * r, -.25 + t * (H + .25), .235 - .085 * t))
        body.path(pts, 'holz', k=.07, n=4)
        a = a0 + 2.6
        for j, (q, up, R) in enumerate(((0, 1.75 + .25 * (k - 1), 1.65), (.80, .70 + .2 * k, 1.30), (-.80, 1.15, 1.20))):
            d = V((cos(a + q), sin(a + q), 0))
            p0 = V(pts[-1][:3])
            p1 = p0 + d * (.9 + .15 * j) + Z * up * .45
            p2 = p0 + d * (1.55 + .25 * u(0, 1)) + Z * up
            body.path([(*p0, .15 - .03 * j), (*p1, .095), (*p2, .055)], 'holz', k=.06, n=4)
            tops.append((p2, R, d))
        w = a0 + .3
        for q in (-.35, .35):                                  # root flares
            d = np.array((cos(w + q), sin(w + q), 0))
            body.path([(*(d * .22 + np.array((0, 0, .35))), .13), (*(d * .55 + np.array((0, 0, .08))), .10), (*(d * 1.05 + np.array((0, 0, -.10))), .05)], 'holz', k=.09, n=3)
    tops.append((V((0, 0, H + 2.35)), 1.45, V((0, 0, 0))))
    body.path([(0, 0, H - .1, .15), (.10, 0, H + 1.1, .09), (0, 0, H + 2.35, .05)], 'holz', k=.06, n=4)
    body.warp(lambda p, n: .020 * noise(p * vec(1, 1, .3), 5, 3))
    body.solve()
    trunk = bark('Schirmkrone', body, 5200, '#8d7a62', '#3d3127')
    for i, (p, R, d) in enumerate(tops):
        for j in range(5):                                     # spokes under the parasol
            a = j * tau / 5 + i
            tube(b, [p, p + V((cos(a), sin(a), .12)) * R * .55], [.032, .010], 5, T('#6a5a45'), sway=(0, .03), phase=i)
        disc(b, p + Z * .05, Z + d * .10, R, T('#4f6b2a'), T('#a7a243'), 'breit' if i % 2 else 'breit2', i * .7)
    return [trunk], b, 6.6


def federturm():
    """Forest. Tall slender stem with whorls of arching feathers and glowing seed lanterns."""
    body, b = Body(.022), Builder()
    H = 11.5
    pts = [(.18 * sin(i * .9), .15 * cos(i * 1.1) - .15, -.3 + i / 9 * (H + .3), .30 - .024 * i) for i in range(10)]
    body.path(pts, 'holz', k=.03, n=4)
    for k in range(5):
        a = k * tau / 5
        d = np.array((cos(a), sin(a), 0))
        body.path([(*(d * .16 + np.array((0, 0, .9))), .14), (*(d * .42 + np.array((0, 0, .20))), .11), (*(d * .95 + np.array((0, 0, -.12))), .05)], 'holz', k=.10, n=3)
    body.warp(lambda p, n: .022 * noise(p * vec(1, 1, .25), 5, 3) + .012 * np.sin(p[:, 2] * 9))
    body.solve()
    trunk = bark('Federturm', body, 3600, '#5f6660', '#262b29', rings=9)
    c = curve(pts, 4)
    for i in range(23):
        t = i / 22
        z = 2.8 + t ** .92 * (H - 2.9)
        p = V([np.interp(z, c[:, 2], c[:, q]) for q in range(3)])
        n = 9 if t < .8 else 7
        L = 3.3 * (1 - .66 * t) * (.72 + .28 * min(1, t * 6))
        for k in range(n):
            a = k * tau / n + i * 1.3 + u(-.15, .15)
            d = V((cos(a), sin(a), .42 + .5 * t))
            g = u(.8, 1.15) * (.62 + .45 * t)
            tint, tip = np.array(T('#1f4b43')) * g, np.array(T('#4f8a63')) * g
            card(b, p + d * .1, d, L * u(.80, 1.12), L * .36, 'feder', Z + V((d.x, d.y, 0)) * .5, tuple(tint), .30, i + k * .3, u(.55, .85), 5, tuple(tip), .02)
            if (i + k) % 5 == 0 and t < .75:
                q = p + d.normalized() * L * .62 - Z * L * .62 * .38 * .8
                tube(b, [q, q - Z * .34], [.010, .006], 4, T('#6b7a4c'), sway=(.22, .26), phase=i + k * .3)
                bulb(b, q - Z * .46, .085, (.30, 1.0, .72), .27, i + k * .3, 1.7)
    for k in range(5):
        a = k * tau / 5
        card(b, V(c[-1][:3]) - Z * .1, (cos(a) * .5, sin(a) * .5, 1), 1.3, .5, 'feder', V((cos(a), sin(a), .6)), T('#3f7a5c'), .30, k, .25, 3, T('#7fae6a'))
    return [trunk], b, 12.6


def kelchbaum():
    """Forest edge. Ribbed cups on curved stalks collect rain."""
    body, b = Body(.02), Builder()
    cups = []
    body.path([(0, 0, -.3, .34), (.10, .05, .6, .25), (.02, -.08, 1.7, .20), (.10, .02, 2.6, .17)], 'holz', k=.05, n=5)
    for k, (a, z, reach, up, R) in enumerate(((.2, 2.5, .3, 2.1, 1.30), (1.5, 2.1, 1.35, 1.35, 1.05), (2.9, 1.8, 1.55, .95, .95), (4.2, 2.3, 1.30, 1.75, 1.10), (5.4, 1.6, 1.65, .85, .80), (3.6, 1.2, 1.1, .4, .55))):
        d = V((cos(a), sin(a), 0))
        p0 = V((.05, 0, z))
        p1, p2 = p0 + d * reach * .7 + Z * up * .15, p0 + d * reach + Z * up
        body.path([(*p0, .15), (*p1, .095), (*p2, .070)], 'holz', k=.08, n=5)
        cups.append((p2, (d * .18 + Z).normalized(), R))
    for k in range(6):
        a = k * tau / 6 + .4
        d = np.array((cos(a), sin(a), 0))
        body.path([(*(d * .2 + np.array((0, 0, .45))), .15), (*(d * .55 + np.array((0, 0, .10))), .10), (*(d * 1.15 + np.array((0, 0, -.12))), .04)], 'holz', k=.10, n=3)
    body.warp(lambda p, n: .018 * noise(p * vec(1, 1, .3), 6, 3))
    body.solve()
    trunk = bark('Kelchbaum', body, 4600, '#8a7f86', '#352f3a')
    for i, (p, ax, R) in enumerate(cups):
        a0 = ax.orthogonal().normalized()
        b0 = ax.cross(a0)
        n, m = 40, 9
        v, nn, uv, c, w = [], [], [], [], []
        for j in range(m + 1):
            t = j / m
            r = R * (.07 + .93 * t ** 1.9)
            h = R * (1.05 * t ** .72 - .30 * max(0, t - .80) * 4 * t)
            for k in range(n + 1):
                a = k * tau / n
                wave = 1 + .045 * cos(12 * a) * t ** 2 + .05 * cos(3 * a + i) * t
                q = a0 * cos(a) + b0 * sin(a)
                v.append(p + q * r * wave + ax * (h + R * .05 * cos(12 * a) * t ** 3))
                nn.append(q * (1.1 - .5 * t) - ax * (.35 + .8 * t))
                uv.append(uvin('ader', (k * 6 / n) % 2 - 1 if k % 20 else (1 if k else -1), t))
                g = .75 + .35 * t
                c.append(tuple(np.array(mix(T('#2f6b62'), T('#c56a7d'), ramp(t, .35, .95))) * g))
                w.append((.10 * t, i * 1.1))
        # Six repeats of the vein cell; mirrored instead of wrapped to stay inside the cell.
        uv = [uvin('ader', abs((k * 12 / n) % 4 - 2) - 1, j / m) for j in range(m + 1) for k in range(n + 1)]
        f = [(j * (n + 1) + k, j * (n + 1) + k + 1, (j + 1) * (n + 1) + k + 1, (j + 1) * (n + 1) + k) for j in range(m) for k in range(n)]
        b.add(v, nn, uv, c, w, f)
        # The inside is its own surface, paler, so that light falls into the cup.
        b.add([V(q) + ax * .012 for q in v], [-V(q) + ax * 1.5 for q in nn], uv, [tuple(np.array(mix(T('#7fae96'), T('#f0a7a0'), ramp((i_ // (n + 1)) / m, .3, .95)))) for i_ in range(len(v))], w, [q[::-1] for q in f])
        for k in range(12):                                    # glowing beads on the rim
            a = k * tau / 12
            wave = 1 + .045 + .05 * cos(3 * a + i)
            bulb(b, p + (a0 * cos(a) + b0 * sin(a)) * R * wave * 1.0 + ax * (R * .855 + .02), .020, (.30, 1.0, .72), .10, i * 1.1, 1.0, 1, 5)
        for k in range(3):
            a = k * tau / 3
            tube(b, [p + ax * R * .1, p + ax * R * .5 + a0 * cos(a) * R * .06 + b0 * sin(a) * R * .06, p + ax * R * .82 + (a0 * cos(a) + b0 * sin(a)) * R * .16], [.022, .013, .008], 5, T('#d9b26a'), sway=(.02, .08), phase=i)
            bulb(b, p + ax * R * .84 + (a0 * cos(a) + b0 * sin(a)) * R * .16, .035, (1.5, 1.05, .35), .08, i, 1.3, 0, 6)
    return [trunk], b, 5.2


def windfaecher():
    """Mountains. A crooked stem with fans that all stream to the lee side (+x)."""
    body, b = Body(.016), Builder()
    pads = []
    body.path([(0, 0, -.25, .26), (-.12, .05, .5, .20), (.20, 0, 1.15, .17), (.05, -.05, 1.75, .14), (.55, 0, 2.35, .10), (1.25, .05, 2.75, .05)], 'holz', k=.04, n=6)
    pads += [((1.25, .05, 2.80), .95), ((.75, -.35, 2.55), .75)]
    for p0, p1, p2, R in (((.18, 0, 1.15), (.75, .35, 1.35), (1.35, .55, 1.65), .85), ((.10, 0, 1.6), (.55, -.45, 1.75), (1.15, -.75, 2.05), .80), ((-.10, 0, .7), (.35, .30, .75), (.85, .55, .95), .55),
                          ((.35, 0, 2.1), (.10, .30, 2.45), (.35, .45, 2.85), .70)):
        body.path([(*p0, .10), (*p1, .065), (*p2, .035)], 'holz', k=.06, n=5)
        pads.append((p2, R))
    for k in range(5):
        a = k * tau / 5 + .5
        d = np.array((cos(a), sin(a), 0))
        body.path([(*(d * .14 + np.array((0, 0, .30))), .12), (*(d * .45 + np.array((0, 0, .04))), .085), (*(d * .95 + np.array((0, 0, -.10))), .03)], 'holz', k=.08, n=3)
    body.warp(lambda p, n: .022 * noise(p * vec(1, 1, .4), 7, 3))
    body.solve()
    trunk = bark('Windfaecher', body, 4200, '#9a8b78', '#3b322c')
    for i, (p, R) in enumerate(pads):
        for k in range(34):
            q = V(p) + V((u(-.60, .45) * R, u(-.45, .45) * R, u(-.10, .26) * R))
            a = u(-.75, .75)
            d = V((cos(a), sin(a), u(-.05, .55)))
            g = u(.72, 1.15)
            card(b, q, d, R * u(.36, .60), R * u(.44, .66), 'faecher', Z + V((-.25, u(-.35, .35), 0)), tuple(np.array(T('#6d4a22')) * g), .16, i + k * .25, .08, 2, tuple(np.array(T('#cf8a3c')) * g), .10)
    return [trunk], b, 3.4


def tonnenbaum():
    """Desert. Ribbed water barrel with a crown of stiff blades and a red bloom."""
    body, b = Body(.018), Builder()

    def barrel(p):
        a = np.arctan2(p[..., 1], p[..., 0]) + p[..., 2] * .22
        r = np.hypot(p[..., 0], p[..., 1])
        z = p[..., 2]
        R = np.interp(z, (-.3, 0, .5, 1.3, 2.1, 2.7, 3.05, 3.3), (.70, .62, .78, .92, .80, .50, .30, .22))
        rib = np.abs(np.sin(a * 6.5))
        return np.maximum((r - R * (.90 + .13 * rib ** .7)) * .75, z - 3.25)
    body.add((barrel, vec(-1.1, -1.1, -.3), vec(1.1, 1.1, 3.25)), 'rinde', k=.03)
    for a, z, R in ((.6, 2.2, .34), (3.4, 1.8, .28)):          # side buds
        d = np.array((cos(a), sin(a), 0))
        body.path([(*(d * .6 + np.array((0, 0, z - .25))), .22), (*(d * 1.05 + np.array((0, 0, z))), R * .85), (*(d * 1.15 + np.array((0, 0, z + .6))), R * .75), (*(d * 1.12 + np.array((0, 0, z + .95))), .12)], 'rinde', k=.12, n=4)
    for k in range(7):
        a = k * tau / 7
        d = np.array((cos(a), sin(a), 0))
        body.path([(*(d * .5 + np.array((0, 0, .30))), .20), (*(d * .92 + np.array((0, 0, .02))), .13), (*(d * 1.45 + np.array((0, 0, -.12))), .04)], 'rinde', k=.12, n=3)
    body.solve()

    def green(P, N, i, m):
        a = np.arctan2(P[:, 1], P[:, 0]) + P[:, 2] * .22
        ridge = np.abs(np.sin(a * 6.5))
        c = mix(hexrgb('#4f6a5a'), hexrgb('#a6b089'), ramp(ridge + .25 * noise(P, 6, 3), .45, 1.0))
        c = mix(c, hexrgb('#a07a55'), ramp(-P[:, 2] + .4 * noise(P, 4, 3), -.75, -.05))
        m['color'] = c * (.35 + .65 * i['ao'])[:, None] * (1 + .10 * noise(P, 50, 2))[:, None]
        m['rough'] = .62 - .1 * ridge
        m['height'] = .004 * noise(P * vec(1, 1, .3), 30, 3)
    trunk = bark('Tonnenbaum', body, 6000, '#8a9a78', '#3d4a3c', extra=green)
    for k in range(9 * 14):                                    # thorns along the ribs
        a = (k % 13 + .5) * pi / 6.5
        z = .5 + (k // 13) * .235
        if z > 2.9:
            continue
        R = np.interp(z, (0, .5, 1.3, 2.1, 2.7, 3.05), (.62, .78, .92, .80, .50, .30)) * 1.02
        q = a - z * .22
        d = V((cos(q), sin(q), .25))
        p = V((cos(q) * R, sin(q) * R, z))
        for s in (-.5, .5):
            tube(b, [p, p + (d + V((-sin(q), cos(q), 0)) * s + Z * .2) * .11], [.0065, .001], 4, T('#c9b48a'))
    for c0, n, L in ((V((0, 0, 3.2)), 34, 1.25), (V((cos(.6) * 1.12, sin(.6) * 1.12, 3.12)), 14, .62), (V((cos(3.4) * 1.12, sin(3.4) * 1.12, 2.72)), 13, .55)):
        for k in range(n):
            a = k * 2.4
            t = k / n
            d = V((cos(a) * (1.1 - t), sin(a) * (1.1 - t), .25 + 1.3 * t))
            blade(b, c0 - Z * .05 + d * .05, d, L * u(.85, 1.1), L * .11, T('#5b7a62'), T('#b9935a') if t < .4 else T('#86a077'), .05, k * .2, .25, 5, .45, 2.2)
    tube(b, [(0, 0, 3.2), (.05, 0, 3.9), (0, .05, 4.55)], [.05, .035, .02], 7, T('#8a5a48'), sway=(0, .08))
    for k in range(26):
        a, t = k * 2.4, k / 26
        d = V((cos(a), sin(a), .5 + t))
        blade(b, (0, .05 * t, 3.95 + .62 * t), d, .30 * (1.15 - .6 * t), .085, T('#8e1f22'), T('#f07a45'), .10, 0, .1, 3, .3, 2.5)
    return [trunk], b, 4.6


def stelzwurz():
    """Shore. A crown on arched stilt roots, with ribbon strands down to the water."""
    body, b = Body(.021), Builder()
    n = 8
    for k in range(n):
        a = k * tau / n + u(-.15, .15)
        d = np.array((cos(a), sin(a), 0))
        R = u(1.35, 2.0)
        body.path([(*(d * .10 + np.array((0, 0, 2.15 + .2 * (k % 2)))), .11), (*(d * R * .55 + np.array((0, 0, 1.75))), .085), (*(d * R * .92 + np.array((0, 0, .75))), .070), (*(d * R + np.array((0, 0, -.45))), .055)], 'holz', k=.07, n=5)
        if k % 2:
            q = d * R * .72 + np.array((0, 0, 1.35))
            e = np.array((cos(a + .7), sin(a + .7), 0))
            body.path([(*q, .055), (*(d * R * .8 + e * .45 + np.array((0, 0, .7))), .045), (*(d * R * .82 + e * .62 + np.array((0, 0, -.45))), .035)], 'holz', k=.05, n=4)
    body.path([(0, 0, 1.95, .20), (.08, 0, 2.7, .21), (-.03, .05, 3.5, .16)], 'holz', k=.08, n=4)
    lobes = [(V((0, 0, 4.7)), 1.25)]
    for k in range(6):
        a = k * tau / 6 + .3
        d = V((cos(a), sin(a), 0))
        p2 = V((0, 0, 3.4)) + d * u(1.25, 1.75) + Z * u(.35, .95)
        body.path([(-.02, .04, 3.2, .12), (*(V((0, 0, 3.45)) + d * .8 + Z * .1), .075), (*p2, .04)], 'holz', k=.07, n=4)
        lobes.append((p2 + Z * .15, u(.95, 1.2)))
    body.path([(-.02, .04, 3.4, .13), (.05, 0, 4.0, .08), (0, 0, 4.6, .04)], 'holz', k=.05, n=4)
    body.warp(lambda p, q: .016 * noise(p * vec(1, 1, .4), 6, 3))
    body.solve()
    trunk = bark('Stelzwurz', body, 6500, '#8b7f74', '#38302f')
    for i, (c, R) in enumerate(lobes):
        for k in range(62):
            z = u(-.35, 1)
            a = u(0, tau)
            q = V((cos(a) * (1 - z * z) ** .5, sin(a) * (1 - z * z) ** .5, z))
            p = c + V((q.x * R, q.y * R, q.z * R * .62)) * u(.65, 1)
            g = u(.75, 1.1) * (.55 + .40 * (z + .35))
            d = (q + V((u(-.7, .7), u(-.7, .7), u(-.2, .5)))).normalized()
            card(b, p - d * .25, d, R * .55, R * .52, 'breit2', (q + Z * .3).normalized(), tuple(np.array(T('#2f6a52')) * g), .14, i + k * .1, .2, 2, tuple(np.array(T('#8fb06a')) * g))
        if i:
            for k in range(6):
                a = k * tau / 6 + i
                p = c + V((cos(a) * R * u(.45, .85), sin(a) * R * u(.45, .85), u(-.30, .22)))
                L = u(.8, 2.0)
                card(b, p, (cos(a) * .05 + u(-.13, .13), sin(a) * .05 + u(-.13, .13), -1), L, .34 * L, 'band', V((cos(a), sin(a), .2)), T('#5f8a4f'), .45, i + k, 0, 4, T('#c9b45f'), 0)
    return [trunk], b, 5.6


# ---------------------------------------------------------------- coppice: cut, growing, ripe
def rutenholz(stage):
    body, b = Body(.012), Builder()
    for k in range(6):
        a = k * tau / 6
        body.add(egg((cos(a) * .22, sin(a) * .22, .10), (.19, .19, .20)), 'holz', k=.08)
    body.add(egg((0, 0, .12), (.30, .30, .22)), 'holz', k=.08)
    rods = [(i * 2.4, .10 + .20 * (i / 17) ** .5) for i in range(17)]
    for a, r in rods:
        d = V((cos(a) * .28, sin(a) * .28, 1))
        p = np.array((cos(a) * r, sin(a) * r, .18))
        body.add(cone(p, p + np.array(d) * .14, .040, .034), 'holz', k=.02)
    body.warp(lambda p, n: .010 * noise(p, 9, 3))
    body.solve()

    def cut(P, N, i, m):
        top = ramp(N[:, 2], .72, .9) * ramp(P[:, 2], .26, .31)
        ring = .5 + .5 * np.sin(np.hypot(P[:, 0], P[:, 1]) * 260)
        if stage == 0:
            m['color'] = mix(m['color'], mix(hexrgb('#d8b67a'), hexrgb('#b98a4e'), ring), top)
    stool = bark(f'Rutenholz{stage}', body, 2200, '#94795a', '#3f3024', extra=cut)
    if stage == 0:
        for i, (a, r) in enumerate(rods[::3]):
            p = V((cos(a) * r * 1.3, sin(a) * r * 1.3, .22))
            for k in range(3):
                q = a + k * 2
                blade(b, p, (cos(q) * .5, sin(q) * .5, 1), .16, .035, T('#7f9a3c'), T('#b9c95a'), .1, i, .3, 3)
        return [stool], b, .4
    H = (0, 1.15, 2.35)[stage]
    for i, (a, r) in enumerate(rods):
        d = V((cos(a) * .24, sin(a) * .24, 1)).normalized()
        L = H * u(.82, 1.08)
        p = V((cos(a) * r, sin(a) * r, .26))
        bow = V((cos(a), sin(a), 0)) * .10 * L
        pts = [p + d * L * t + bow * t * t for t in (0, .33, .66, 1)]
        tube(b, pts, [.030 * (.6 + .2 * stage), .026 * (.6 + .2 * stage), .018, .008], 6, T('#7a5636') if stage == 2 else T('#6f7a3c'), sway=(0, .22), phase=i, tip=T('#a88a4a'))
        for k in range(5 if stage == 1 else 7):
            t = (.22 if stage == 1 else .34) + .66 * k / (5 if stage == 1 else 7)
            q = p + d * L * t + bow * t * t
            for s in (0, pi):
                w = a + k * 1.9 + s
                e = V((cos(w), sin(w), .95))
                g = u(.8, 1.15)
                card(b, q, e, .46 * (1.1 - .3 * t), .26, 'schmal', Z + e * .4, tuple(np.array(T('#5d7a2b')) * g), .12 + .12 * t, i, .15, 2, tuple(np.array(T('#a9b04a')) * g))
        if stage == 2:                                         # ripe: golden tassels can be seen from afar
            for s in (0, pi / 2):
                w = a + s
                card(b, pts[-1] - d * .05, d + V((cos(w), sin(w), 0)) * .15, .50, .20, 'quaste', V((-sin(w), cos(w), .3)), T('#d99a35'), .26, i, .10, 2, T('#ffd36b'))
    return [stool], b, H + .7


# ---------------------------------------------------------------- small plants
def flammenaloe():
    b = Builder()
    for k in range(30):
        t = k / 30
        a = k * 2.4
        d = V((cos(a) * (1.15 - t), sin(a) * (1.15 - t), .30 + 1.1 * t))
        g = u(.85, 1.15)
        blade(b, d * .03, d, .62 * u(.85, 1.1) * (1 - .25 * t), .105, tuple(np.array(T('#5e1418')) * g), tuple(np.array(T('#ef5a35')) * g), .04, 0, .35 - .7 * t, 6, .55, 2.0)
    for k in range(3):
        a = k * tau / 3
        p = V((cos(a) * .05, sin(a) * .05, .3))
        tube(b, [p, p + V((cos(a) * .10, sin(a) * .10, .45)), p + V((cos(a) * .22, sin(a) * .22, .78))], [.012, .009, .005], 5, T('#a1413a'), sway=(0, .15), phase=k)
        bulb(b, p + V((cos(a) * .22, sin(a) * .22, .83)), .034, (1.6, .75, .25), .15, k, 1.8, 0)
    return [], b, 1.1


def leuchtfarn():
    b = Builder()
    for k in range(13):
        a = k * 2.4
        L = u(.85, 1.25)
        d = V((cos(a), sin(a), 1.5 - .05 * k))
        g = u(.8, 1.15)
        card(b, d * .02, d, L, L * .36, 'feder', Z * .8 - V((d.x, d.y, 0)) * .4, tuple(np.array(T('#1f5a4c')) * g), .22, k, .55, 5, tuple(np.array(T('#69a878')) * g), .0)
        for j in range(3):
            t = .45 + .22 * j
            p = d.normalized() * L * t - Z * .55 * L * t * t
            bulb(b, p - Z * .035, .015, (.25, 1.0, .70), .22 * t, k, 1.2, 1, 5)
    for k in range(4):                                         # rolled young fronds
        a = k * tau / 4 + .4
        pts = [V((cos(a) * .05, sin(a) * .05, 0))]
        for i in range(12):
            q = max(0, i - 5) * .75
            pts.append(pts[-1] + V((cos(a) * sin(q) * .05, sin(a) * sin(q) * .05, cos(q) * .055)))
        tube(b, pts, [.016 - .0008 * i for i in range(13)], 6, T('#5c8a5c'), sway=(0, .10), phase=k, tip=T('#9cc58a'))
    return [], b, .95


def laternenschilf():
    b = Builder()
    for k in range(34):
        a, r = u(0, tau), .42 * u(0, 1) ** .5
        p = V((cos(a) * r, sin(a) * r, -.25))
        d = V((cos(a) * .16, sin(a) * .16, 1))
        H = u(1.3, 2.3)
        g = u(.8, 1.15)
        if k % 3 == 0:
            q = [p + d * H * t + V((cos(a), sin(a), 0)) * .10 * H * t * t for t in (0, .4, .75, 1)]
            tube(b, q, [.017, .014, .010, .007], 6, tuple(np.array(T('#4a6a3c')) * g), sway=(0, .30), phase=k * .4, tip=T('#a7a65a'))
            for s in (-1, 1):
                w = a + s * 1.2
                blade(b, q[-1] - d * .02, (cos(w), sin(w), .9), .26, .03, T('#8d9a4a'), T('#d9b45a'), .32, k * .4, .8, 3, .2)
            bulb(b, q[-1] + Z * .085, .046, (.35, 1.0, .68), .31, k * .4, 1.9)
        else:
            blade(b, p, d, H * .95, .042, tuple(np.array(T('#3f6a45')) * g), tuple(np.array(T('#b0b565')) * g), .30, k * .4, .35, 6, .25, 2.4)
    return [], b, 2.4


def polsterstern():
    body, b = Body(.010), Builder()
    for k in range(8):
        a = k * 2.4
        r = .13 * k ** .5
        q = .19 * (1.15 - .07 * k)
        body.add(egg((cos(a) * r, sin(a) * r, .03), (q, q, q * .72)), 'moos', k=.035)
    body.warp(lambda p, n: .010 * noise(p, 14, 3))
    body.solve()

    def paint(P, N, i):
        f1, f2, who = cells(P, 75)
        c = mix(hexrgb('#5c6b2c'), hexrgb('#a8a54c'), np.clip(.5 + .7 * noise(P, 9, 3) + .4 * (who - .5), 0, 1)) * (.35 + .65 * i['ao'])[:, None] * (.75 + .5 * (1 - f1))[:, None]
        c = mix(c, hexrgb('#b5673c') * (.4 + .6 * i['ao'])[:, None], .7 * ramp(noise(P, 5, 3), .15, .5))
        return dict(color=c, rough=.95, height=.006 * (1 - f1))
    o = body.light('Polsterstern', 1500)
    bake(o, paint, 512, body)
    o.data.uv_layers.new(name='Wind').data.foreach_set('uv', np.zeros(len(o.data.loops) * 2, F))
    a_ = o.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    a_.data.foreach_set('color', np.ones(len(o.data.vertices) * 4, F))
    for k in range(20):
        a, r = u(0, tau), .36 * u(0, 1) ** .5
        p = np.array([[cos(a) * r, sin(a) * r, .2]], F)
        for _ in range(9):
            p = p - body.normal(p) * body.sample(p)[:, None]
        p = V(p[0])
        top = p + V((u(-.03, .03), u(-.03, .03), .085))
        tube(b, [p, top], [.004, .003], 4, T('#7a8a45'), sway=(0, .05), phase=k)
        n = V((u(-.4, .4), u(-.4, .4), 1)).normalized()
        d = n.orthogonal().normalized()
        q = u(.045, .065)
        card(b, top - d * q * .5, d, q, q, 'bluete', n, T('#a9a4c4') if k % 3 else T('#c98a9a'), .05, k, 0, 1, None, 0)
    return [o], b, .28


def grasbueschel(kind):
    b = Builder()
    tint, tip, H, n = {'wiese': ('#7d8f3a', '#d2c868', .42, 20), 'trocken': ('#a88450', '#f0d08c', .58, 14), 'ufer': ('#4f8557', '#b4cd7c', .70, 18)}[kind]
    for k in range(n):
        a = k * 2.4
        r = .36 * (k / n) ** .5
        d = V((cos(a) * .30 + u(-.2, .2), sin(a) * .30 + u(-.2, .2), 1))
        g = u(.8, 1.2)
        card(b, V((cos(a) * r, sin(a) * r, -.03)), d, H * u(.60, 1.25), H * .85, 'gras' if k % 2 else 'gras2', Z * 1.4 + V((cos(a), sin(a), 0)) * .5, tuple(np.array(T(tint)) * g), .16, k * .3, .18, 3, tuple(np.array(T(tip)) * g), 0)
    if kind == 'wiese':
        for k in range(2):
            a, r = k * 2.4, .20
            p = V((cos(a) * r, sin(a) * r, 0))
            q = p + V((cos(a) * .10, sin(a) * .10, u(.38, .58)))
            tube(b, [p, q], [.004, .003], 4, T('#6b7a35'), sway=(0, .18), phase=k)
            n_ = V((u(-.4, .4), u(-.4, .4), 1)).normalized()
            card(b, q - n_.orthogonal().normalized() * .032, n_.orthogonal(), .065, .065, 'bluete', n_, T('#d8d2cc') if k % 2 else T('#c9788a'), .18, k, 0, 1, None, 0)
    return [], b, H


KINDS = dict(schirmkrone=schirmkrone, federturm=federturm, kelchbaum=kelchbaum, windfaecher=windfaecher, tonnenbaum=tonnenbaum, stelzwurz=stelzwurz,
             rutenholz0=lambda: rutenholz(0), rutenholz1=lambda: rutenholz(1), rutenholz2=lambda: rutenholz(2),
             flammenaloe=flammenaloe, leuchtfarn=leuchtfarn, laternenschilf=laternenschilf, polsterstern=polsterstern,
             gras_wiese=lambda: grasbueschel('wiese'), gras_trocken=lambda: grasbueschel('trocken'), gras_ufer=lambda: grasbueschel('ufer'))

if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:]
    clean()
    if args[0] == 'atlas':
        atlas()
        say('atlas')
        sys.exit()
    kind = args[0]
    RNG.seed(sum(map(ord, kind)))

    solid, b, H = KINDS[kind]()
    leaves = b.object(kind.capitalize() + '_Laub', atlas())
    tris = export(kind, solid + [leaves])
    (HERE / 'modelle' / (kind + '.json')).write_text(json.dumps(dict(tris=tris, height=H)))
    if 'look' in args:
        H = max(H, .55)
        look(kind, (-H * 1.15, -H * 1.35, H * .80), (0, 0, H * .47), (480, 560), 46, 16, threads=int(os.environ.get('T', 6)))
