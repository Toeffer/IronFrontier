"""Finished colony line from ../linie in a reworked valley: leaf-card trees, baked basalt, rounded boulders, river."""
import importlib.util
import random
import time
from math import cos, sin, pi, radians, tau
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector as V, noise

import horizon
import machines as kit
import valley

HERE = Path(__file__).resolve().parent
LINE = HERE.parent / 'linie' / 'valley.glb'
spec = importlib.util.spec_from_file_location('miner2_variant', HERE.parent / 'miner2' / 'variant.py')
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)
base.HERE = HERE
X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))
RNG = random.Random(2026)
u = RNG.uniform
WATER = -.493
ROCK = np.array([.215, .150, .098])         # mean of the cliff texture, slightly cooler
TREES, STONES = [], []


# ---------------------------------------------------------------- shared mesh and image helpers
def image(name, px, space='sRGB', kind='PNG'):
    h, w, c = px.shape
    im = bpy.data.images.new(name, w, h, alpha=c == 4)
    im.colorspace_settings.name = space
    full = np.ones((h, w, 4), np.float32)
    full[..., :c] = np.clip(px, 0, 1)
    im.pixels.foreach_set(full.ravel())
    return base.store(im, name, kind)


def surface(name, color=None, normal=None, rough=.8, alpha=None, tint=False, strength=1.0):
    """Principled material. alpha: None, 'clip' or 'blend'. tint: multiply by the vertex colour."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = base.Nodes(m.node_tree)
    b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
    b.inputs['Roughness'].default_value = rough
    c = a = None
    if color:
        t = m.node_tree.nodes.new('ShaderNodeTexImage')
        t.image = color
        c, a = t.outputs
    if tint:
        v = m.node_tree.nodes.new('ShaderNodeVertexColor')
        v.layer_name = 'Color'
        if c:
            mix = m.node_tree.nodes.new('ShaderNodeMix')
            mix.data_type, mix.blend_type = 'RGBA', 'MULTIPLY'
            socks = [s for s in mix.inputs if s.type == 'RGBA']
            mix.inputs[0].default_value = 1
            n.put(socks[0], c)
            n.put(socks[1], v.outputs[0])
            c = next(s for s in mix.outputs if s.type == 'RGBA')
        else:
            c, a = v.outputs
    n.put(b.inputs['Base Color'], c)
    if alpha == 'clip':
        n.put(b.inputs['Alpha'], n.math('GREATER_THAN', a, .42))
    elif alpha == 'blend':
        n.put(b.inputs['Alpha'], a)
        m.surface_render_method = 'BLENDED'
    if normal:
        n.put(b.inputs['Normal'], n.new('NormalMap', Color=n.new('TexImage', props={'image': normal}), Strength=strength))
    return m


class Builder:
    """Collects geometry with explicit normals, UVs and vertex colours."""
    def __init__(self):
        self.v, self.n, self.uv, self.c, self.f, self.m = [], [], [], [], [], []

    def add(self, v, n, uv, c, f, m):
        o = len(self.v)
        self.v += v
        self.n += n
        self.uv += uv
        self.c += c
        self.f += [tuple(o + i for i in q) for q in f]
        self.m += [m] * len(f)

    def mesh(self, name, materials):
        d = bpy.data.meshes.new(name)
        d.from_pydata(self.v, [], self.f)
        idx = np.empty(len(d.loops), np.int32)
        d.loops.foreach_get('vertex_index', idx)
        d.uv_layers.new(name='UV').data.foreach_set('uv', np.array(self.uv, 'f')[idx].ravel())
        d.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.array(self.c, 'f').ravel())
        for m in materials:
            d.materials.append(m)
        d.polygons.foreach_set('material_index', np.array(self.m, np.int32))
        d.polygons.foreach_set('use_smooth', np.ones(len(self.f), bool))
        d.normals_split_custom_set_from_vertices([V(q).normalized() for q in self.n])
        return d


def place(name, data, matrix=None):
    o = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(o)
    if matrix:
        o.matrix_world = matrix
    return o


# ---------------------------------------------------------------- foliage
def leaf(px, nm, p, a, length, width, color, rng, shape=.75):
    """Paint one folded leaf with midrib and veins into the card."""
    size = px.shape[0]
    d = np.array([cos(a), sin(a)])
    lo = np.maximum(0, np.floor((p + np.minimum(0, d * length) - width) * size).astype(int))
    hi = np.minimum(size, np.ceil((p + np.maximum(0, d * length) + width) * size).astype(int))
    if (hi <= lo).any():
        return
    y, x = np.mgrid[lo[1]:hi[1], lo[0]:hi[0]] / size
    s = ((x - p[0]) * d[0] + (y - p[1]) * d[1]) / length
    t = (-(x - p[0]) * d[1] + (y - p[1]) * d[0]) / width
    edge = np.sin(pi * np.clip(s, 0, 1) ** shape) * .5
    inside = (s > 0) & (s < 1) & (abs(t) < edge)
    side = np.sign(t)
    rib = np.exp(-(t / .035) ** 2) * .38
    vein = .07 * np.sin((s * 1.0 - abs(t) * .7) * 46)
    shade = 1 + side * .10 + rib + vein + .22 * (s - .5)
    region = px[lo[1]:hi[1], lo[0]:hi[0]]
    region[inside] = np.dstack([np.clip(color * shade[..., None], 0, 1), np.ones_like(s)])[inside]
    tilt = np.array(rng.uniform(-.28, .28, 2))
    nx = -d[1] * side * -.30 + tilt[0]
    ny = d[0] * side * -.30 + tilt[1]
    nm[lo[1]:hi[1], lo[0]:hi[0]][inside] = np.dstack([nx * .5 + .5, ny * .5 + .5, np.full_like(s, .94)])[inside]


def twig_card(rng, kind, size=1024):
    """One twig: broad leaves, a feathered frond or a loose spray."""
    tones = {'broad': (.105, .215, .030), 'frond': (.050, .175, .105), 'spray': (.23, .20, .035)}
    tone = np.array(tones[kind])
    px = np.zeros((size, size, 4), np.float32)
    px[..., :3] = tone * .8
    nm = np.zeros((size, size, 3), np.float32)
    nm[:] = (.5, .5, 1)
    bark = np.array([.10, .065, .032])

    def stem(p, a, length, w):
        leaf(px, nm, p, a, length, w, bark, rng, .30)

    def color(k):
        return tone * (.62 + .62 * k) * rng.uniform(.82, 1.18) * np.array([rng.uniform(.8, 1.35), 1, rng.uniform(.8, 1.1)])
    if kind == 'frond':
        stem(np.array([.5, .0]), pi / 2, .98, .016)
        for a0, y0, scale in ((pi / 2, .03, 1.0), (pi / 2 + .72, .10, .62), (pi / 2 - .72, .16, .62)):
            d = np.array([cos(a0), sin(a0)])
            n = 26
            for i in range(n):
                f = i / n
                p = np.array([.5, y0]) + d * f * .92 * scale
                for s in (-1, 1):
                    leaf(px, nm, p, a0 + s * (1.02 - .5 * f), .225 * scale * (1.05 - f * .86) * rng.uniform(.88, 1.1), .054 * scale,
                         color(.4 + .5 * f), rng, .7)
    else:
        wide, count = (.105, 9) if kind == 'broad' else (.070, 13)
        shoots = [(np.array([.5, 0.]), pi / 2, .84), (np.array([.5, .14]), pi / 2 + .80, .52), (np.array([.5, .20]), pi / 2 - .80, .54),
                  (np.array([.5, .42]), pi / 2 + .62, .42), (np.array([.5, .48]), pi / 2 - .62, .40)]
        todo = []
        for p0, a0, length in shoots:
            stem(p0, a0, length, .017)
            d = np.array([cos(a0), sin(a0)])
            for i in range(count):
                f = (i + 1) / count
                for s in (-1, 1):
                    if rng.random() < .93:
                        todo.append((rng.random(), p0 + d * length * f * .97, a0 + s * rng.uniform(.45, 1.15) * (1.1 - f * .7)))
            todo.append((1, p0 + d * length * .94, a0))
        for k, p, a in sorted(todo, key=lambda q: q[0]):
            size_k = rng.uniform(.80, 1.15)
            leaf(px, nm, p, a, wide * 1.75 * size_k, wide * size_k, color(k), rng)
    px[..., :3] = np.clip(px[..., :3], 0, 1) ** (1 / 2.2)
    return px, nm


def foliage_materials():
    rng = np.random.default_rng(12)
    cards = [twig_card(rng, k) for k in ('broad', 'broad', 'frond', 'spray')]
    join = lambda i: np.vstack([np.hstack([cards[0][i], cards[1][i]]), np.hstack([cards[2][i], cards[3][i]])])
    leaves = surface('Laub', image('laub_color', join(0)), image('laub_normal', join(1), 'Non-Color', 'JPEG'), .62, 'clip', True, .8)
    assets = valley.ROOT / 'assets'
    load = lambda f, space: (lambda im: (setattr(im.colorspace_settings, 'name', space), im)[1])(bpy.data.images.load(str(assets / f), check_existing=True))
    bark = surface('Rinde', load('bark_brown_02_Diffuse.jpg', 'sRGB'), load('bark_brown_02_nor_gl.jpg', 'Non-Color'), .92, None, True, 1.0)
    return [bark, leaves]


CELLS = {'broad': ((0, 0), (.5, 0)), 'frond': ((0, .5),), 'spray': ((.5, .5),)}


def tube(b, pts, radii, sides, repeat=1.0):
    """Tapered branch with continuous bark UVs."""
    v, n, uv, c, f = [], [], [], [], []
    side, along = None, 0
    for i, p in enumerate(pts):
        w = (pts[min(i + 1, len(pts) - 1)] - pts[max(0, i - 1)]).normalized()
        side = (w.orthogonal() if side is None else side - w * side.dot(w)).normalized()
        up = w.cross(side)
        if i:
            along += (p - pts[i - 1]).length
        for k in range(sides + 1):
            a = k * tau / sides
            d = side * cos(a) + up * sin(a)
            v.append(p + d * radii[i])
            n.append(d)
            uv.append((k / sides * repeat, along * 8))
            c.append((1.45, 1.35, 1.25, 1))
    for i in range(len(pts) - 1):
        for k in range(sides):
            q = i * (sides + 1) + k
            f.append((q, q + 1, q + sides + 2, q + sides + 1))
    b.add(v, n, uv, c, f, 0)


def card(b, root, d, length, cell, facing, normal, shade, droop=.16):
    """Bent twig card, front side turned outward so that its soft normals stay valid."""
    d = d.normalized()
    side = d.cross(facing)
    side = side.normalized() if side.length > .05 else d.orthogonal().normalized()
    front = side.cross(d)
    if front.dot(facing) < 0:
        side = -side
        front = -front
    w = length * .5
    v, n, uv, c = [], [], [], []
    for t in (0, .5, 1):
        p = root + d * length * t - Z * droop * length * t * t
        for s in (-1, 1):
            v.append(p + side * s * w - front * length * .07 * (t * 2 - 1) ** 2)
            n.append(normal + side * s * .18)
            uv.append((cell[0] + .25 + s * .247, cell[1] + .003 + t * .494))
            c.append((shade, shade, shade, 1))
    b.add(v, n, uv, c, [(0, 1, 3, 2), (2, 3, 5, 4)], 1)


def limb(b, a, end, r0, r1, sides, bow=.12, n=6):
    d = end - a
    off = V((u(-1, 1), u(-1, 1), u(.1, 1))) * d.length * bow
    pts = [a + d * (i / n) + off * sin(pi * i / n) for i in range(n + 1)]
    tube(b, pts, [r0 + (r1 - r0) * (i / n) ** .8 for i in range(n + 1)], sides)
    return pts


def crown(b, lobes, centre, count, length, kind):
    """Fill leaf clumps; inner twigs are darker, normals follow the clump."""
    for c, r in lobes:
        for _ in range(count):
            z = u(-.75, 1)
            a = u(0, tau)
            q = V((cos(a) * (1 - z * z) ** .5, sin(a) * (1 - z * z) ** .5, z))
            k = RNG.random() ** .42
            p = c + V((q.x * r.x, q.y * r.y, q.z * r.z)) * k
            out = (q * .62 + (p - centre).normalized() * .38).normalized()
            d = (out + V((u(-.8, .8), u(-.8, .8), u(-.35, .55)))).normalized()
            facing = (out + V((u(-.45, .45), u(-.45, .45), u(-.1, .6)))).normalized()
            shade = (.42 + .62 * k ** 2.2) * (.80 + .22 * (z + .75) / 1.75) * u(.88, 1.14)
            card(b, p - d * length * .45, d, length * u(.8, 1.2), RNG.choice(CELLS[kind]), facing, out + Z * .15, shade)


def trunk(b, height, r, lean=.05, sides=14):
    pts = [V((0, 0, -.03))]
    drift = V((u(-lean, lean), u(-lean, lean), 0))
    n = 8
    for i in range(1, n + 1):
        t = i / n
        pts.append(V((0, 0, height * t)) + drift * t * t + V((sin(t * 5 + drift.x * 80), cos(t * 4), 0)) * .010 * t)
    radii = [r * (1.55 if i == 0 else 1.18 if i == 1 else 1 - .45 * i / n) for i in range(n + 1)]
    tube(b, pts, radii, sides, 2)
    for i in range(6):
        a = i * tau / 6 + u(-.3, .3)
        d = V((cos(a), sin(a), 0))
        tube(b, [Z * .085 + d * r * .5, Z * .035 + d * r * 1.25, d * r * 2.2 - Z * .004, d * r * 3.2 - Z * .035],
             [r * .42, r * .40, r * .27, r * .07], 7)
    return pts


def umbrella(near):
    """Broad colony tree, crown in separate clumps. Unit height, scaled per instance."""
    b = Builder()
    stem = trunk(b, .33, .042)
    lobes, top = [], stem[-1]
    n = 6
    for i in range(n):
        a = i * tau / n + u(-.25, .25)
        d = V((cos(a), sin(a), 0))
        elbow = top + d * u(.13, .19) + Z * u(.10, .16)
        limb(b, stem[-2 if i % 2 else -1], elbow, .026, .016, 9)
        for k in range(3):
            q = a + (k - 1) * .62 + u(-.15, .15)
            end = elbow + V((cos(q), sin(q), 0)) * u(.10, .20) + Z * u(.05, .13)
            limb(b, elbow, end, .015, .005, 7, .10, 4)
            for j in range(3 if near else 0):
                w = q + u(-1, 1)
                limb(b, end, end + V((cos(w), sin(w), 0)) * .07 + Z * u(.02, .08), .005, .0015, 4, .1, 2)
            size = u(.085, .125)
            lobes.append((end + Z * .025, V((size * 1.18, size * 1.18, size * .74))))
    for i in range(4):
        a = i * tau / 4 + .5
        end = top + V((cos(a), sin(a), 0)) * u(.05, .13) + Z * u(.27, .34)
        limb(b, top, end, .018, .005, 7)
        lobes.append((end, V((.125, .125, .085))))
    crown(b, lobes, top + Z * .10, 125 if near else 42, .085 if near else .125, 'broad')
    return b


def spire(near):
    """Slender blue-green tree with tiers of fronds."""
    b = Builder()
    stem = trunk(b, 1.02, .032, .03, 12)
    tiers = 19 if near else 14
    for i in range(tiers):
        t = i / (tiers - 1)
        z = .20 + .80 * t
        reach = .23 * (1 - t) ** .72 + .035
        base_p = stem[0].lerp(stem[-1], min(1, z / 1.02))
        base_p.z = z
        n = (13 if near else 10) - int(t * 5)
        for k in range(n):
            a = k * tau / n + i * 1.1 + u(-.2, .2)
            d = V((cos(a), sin(a), 0))
            tip = base_p + d * reach * u(.75, 1.1) + Z * (.055 * (1 - t) + .02)
            limb(b, base_p, tip, .0075 * (1.2 - t), .002, 5, .03, 3)
            for j in range(3 if near else 2):
                q = base_p.lerp(tip, .12 + j * (.38 if near else .5))
                lift = (d * .8 + Z * .60).normalized()
                turn = V((-d.y, d.x, 0)) * u(-.75, .75)
                card(b, q, d + turn + Z * u(-.05, .35), (.150 if near else .19) * (1.15 - .45 * t), CELLS['frond'][0],
                     (Z + d * .35 + turn * .3).normalized(), lift, (.55 + .16 * j + .28 * t) * u(.9, 1.12), .32)
    for k in range(6):
        d = V((cos(k * tau / 6), sin(k * tau / 6), 1.4))
        card(b, stem[-1] - Z * .04, d, .11, CELLS['frond'][0], V((d.x, d.y, .3)), V((d.x, d.y, 1)), 1.0, .2)
    return b


def shrub():
    b = Builder()
    lobes = []
    for i in range(7):
        a = i * tau / 7 + u(-.3, .3)
        end = V((cos(a), sin(a), 0)) * u(.18, .42) + Z * u(.28, .55)
        limb(b, V((0, 0, -.03)), end, .022, .006, 6)
        lobes.append((end, V((.24, .24, .19))))
    lobes.append((V((0, 0, .62)), V((.26, .26, .2))))
    crown(b, lobes, V((0, 0, .2)), 26, .30, 'spray')
    return b


def plant_trees():
    mats = foliage_materials()
    near = {'U': [umbrella(True).mesh(f'Schirmbaum_{i}', mats) for i in range(2)], 'S': [spire(True).mesh('Federbaum_0', mats)]}
    far = {'U': [umbrella(False).mesh('Schirmbaum_fern', mats)], 'S': [spire(False).mesh('Federbaum_fern', mats)]}
    kinds = 'UUSUUU'
    for i, (x, y, size, close) in enumerate(TREES):
        kind = kinds[i] if i < 6 else ('S' if i % 5 in (1, 3) else 'U')
        data = (near if close else far)[kind]
        scale = size * (1.22 if kind == 'U' else 1.12)
        m = Matrix.Translation((x, y, valley.h(x, y) - .02 * size)) @ Matrix.Rotation(u(0, tau) if i else 1.1, 4, 'Z') @ Matrix.Scale(scale, 4)
        place('Baum', data[i % len(data)], m)
    bushes = [shrub().mesh(f'Strauch_{i}', mats) for i in range(2)]
    spots = [(-4.6, -2.6, .75), (-8.4, -.6, 1.0), (13.1, .4, .8), (15.4, 1.9, 1.1), (-5.4, 3.0, .8), (-1.6, 10.9, .9), (2.6, 11.4, 1.1),
             (8.6, 11.3, 1.0), (13.4, 10.6, 1.2), (-7.4, 10.8, 1.1), (11.9, -1.4, .55), (-6.9, -3.6, .6), (12.4, 3.2, .7), (5.4, 11.9, .7)]
    for i, (x, y, s) in enumerate(spots):
        place('Strauch', bushes[i % 2], Matrix.Translation((x, y, valley.h(x, y))) @ Matrix.Rotation(u(0, tau), 4, 'Z') @ Matrix.Scale(s, 4))


# ---------------------------------------------------------------- stone
def icosphere(level):
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=level, radius=1)
    out = [v.co.normalized() for v in bm.verts], [tuple(v.index for v in f.verts) for f in bm.faces]
    bm.free()
    return out


SPHERES = {}


def stone(x, y, z, w, d, height):
    """Boulder cut by random planes, edges worn round."""
    level = 4 if w > .7 else 3
    if level not in SPHERES:
        SPHERES[level] = icosphere(level)
    dirs, faces = SPHERES[level]
    planes = [(V((RNG.gauss(0, 1), RNG.gauss(0, 1), RNG.gauss(0, .8))).normalized(), u(.52, .92)) for _ in range(13)]
    seed = V((u(0, 90), u(0, 90), u(0, 90)))
    turn = Matrix.Rotation(u(0, tau), 3, 'Z')
    pts = []
    for q in dirs:
        # Smooth minimum over the planes rounds the edges.
        s = sum((max(0, q.dot(n)) / k) ** 34 for n, k in planes) + .85 ** 34
        r = s ** (-1 / 34) * 1.12 * (1 + .060 * noise.noise(q * 2.2 + seed) + .035 * noise.noise(q * 6 + seed))
        p = turn @ V((q.x * r * w * 1.05, q.y * r * d * 1.05, q.z * r * height * .72))
        pts.append(p + V((x, y, z + height * .34)))
    valley.batch('Fels', pts, faces)


def basalt_material_and_mesh():
    """Bake the 398k scan onto a light, smooth mesh and grade it to the local rock."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(valley.ROOT / 'assets' / 'basalt.glb'), import_shading='SMOOTH')
    added = [o for o in bpy.data.objects if o not in before]
    rocks = [o for o in added if o.type == 'MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in rocks:
        o.select_set(True)
    high = rocks[0]
    bpy.context.view_layer.objects.active = high
    bpy.ops.object.join()
    high.data.transform(high.matrix_world.copy())
    high.parent = None
    high.matrix_world.identity()
    for o in added:
        if o not in rocks:
            bpy.data.objects.remove(o, do_unlink=True)
    lo, hi = np.min(high.bound_box, axis=0), np.max(high.bound_box, axis=0)
    high.data.transform(Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2])))
    low = high.copy()
    low.data = high.data.copy()
    bpy.context.collection.objects.link(low)
    bpy.ops.object.select_all(action='DESELECT')
    low.select_set(True)
    bpy.context.view_layer.objects.active = low
    for layer in list(low.data.uv_layers):
        low.data.uv_layers.remove(layer)
    # Weld the chunk and UV seams first; they tore the old version into foil.
    weld = low.modifiers.new('Weld', 'WELD')
    weld.merge_threshold = .004
    bpy.ops.object.modifier_apply(modifier=weld.name)
    dec = low.modifiers.new('Light', 'DECIMATE')
    dec.ratio = 9000 / max(1, len(low.data.polygons))
    bpy.ops.object.modifier_apply(modifier=dec.name)
    ease = low.modifiers.new('Ease', 'SMOOTH')
    ease.factor, ease.iterations = .4, 2
    bpy.ops.object.modifier_apply(modifier=ease.name)
    bpy.ops.object.shade_smooth()
    low.data.uv_layers.new(name='UV')
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=radians(70), island_margin=.002)
    bpy.ops.object.mode_set(mode='OBJECT')
    # The scan is unlit; emission carries its colour through the bake.
    src = high.data.materials[0]
    photo = next(x.image for x in src.node_tree.nodes if x.type == 'TEX_IMAGE')
    src.node_tree.nodes.clear()
    n = base.Nodes(src.node_tree)
    emit = n.new('Emission', Color=n.new('TexImage', props={'image': photo}))
    out = src.node_tree.nodes.new('ShaderNodeOutputMaterial')
    n.put(out.inputs['Surface'], emit)
    target = bpy.data.materials.new('Basalt')
    target.use_nodes = True
    low.data.materials.clear()
    low.data.materials.append(target)
    node = target.node_tree.nodes.new('ShaderNodeTexImage')
    target.node_tree.nodes.active = node
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    if prefs.get_devices_for_type('OPTIX'):
        prefs.compute_device_type = 'OPTIX'
        for dv in prefs.devices:
            dv.use = dv.type == 'OPTIX'
        scene.cycles.device = 'GPU'
    scene.cycles.samples = 8
    scene.render.image_settings.file_format = 'JPEG'
    high.select_set(True)
    bpy.context.view_layer.objects.active = low
    size, maps = 2048, {}
    for kind in ('EMIT', 'NORMAL', 'AO'):
        im = bpy.data.images.new('basalt_' + kind, size, size)
        im.colorspace_settings.name = 'sRGB' if kind == 'EMIT' else 'Non-Color'
        node.image = im
        scene.cycles.samples = 48 if kind == 'AO' else 4
        bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=.12, max_ray_distance=.3, margin=8)
        px = np.empty(size * size * 4, np.float32)
        im.pixels.foreach_get(px)
        maps[kind] = px.reshape(size, size, 4)[..., :3].copy()
    bpy.data.objects.remove(high, do_unlink=True)
    lin = np.clip(maps['EMIT'], 0, 1) ** 2.2
    lum = lin.mean(2, keepdims=True)
    used = lum[..., 0] > .002
    ratio = np.clip(lum / lum[used].mean(), .12, 3.2) ** .62        # calm the salt-and-pepper contrast
    chroma = np.clip(lin / np.maximum(lum, 1e-3), .6, 1.5) ** .5
    graded = ROCK * 1.2 * ratio * chroma * (.45 + .55 * np.clip(maps['AO'], 0, 1))
    target.name = 'Alt'
    m = surface('Basalt', image('basalt_color', np.clip(graded, 0, 1) ** (1 / 2.2), 'sRGB', 'JPEG'),
                image('basalt_normal', maps['NORMAL'], 'Non-Color', 'JPEG'), .88)
    low.data.materials.clear()
    low.data.materials.append(m)
    data = low.data
    bpy.data.objects.remove(low, do_unlink=True)
    print('Basalt', len(data.polygons), 'triangles', flush=True)
    return data


# ---------------------------------------------------------------- river
RX, RY = (-26, 30), (1.6, 12.4)
heights = np.vectorize(valley.h, otypes=['f'])


def smooth_field(shape, rng, cells, aspect, octaves=4, gain=.55):
    s = sum(horizon.field(shape, rng, int(cells * aspect * 2 ** i), cells * 2 ** i) * gain ** i for i in range(octaves))
    return s / s.std()


def ripples(size=1024):
    """Tileable normal map: crossing wave trains, stretched along the current."""
    rng = np.random.default_rng(8)
    y, x = np.mgrid[0:size, 0:size] / size * tau
    h = np.zeros((size, size))
    for _ in range(70):
        fx, fy = int(rng.integers(-7, 8)), int(rng.integers(2, 22))
        k = (fx * fx + fy * fy) ** .5
        h += np.sin(fx * x + fy * y + rng.uniform(0, tau) + .6 * np.sin(x * rng.integers(1, 3) + y)) / k ** 1.25
    h /= h.std()
    gy, gx = np.gradient(h)
    n = np.dstack([-gx * 15, -gy * 15, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * .5 + .5


def river():
    # Water surface: colour and opacity follow the depth, in vertex colours.
    step = .16
    xs, ys = np.arange(RX[0], RX[1] + step, step), np.arange(RY[0], RY[1] + step, step)
    gx, gy = np.meshgrid(xs, ys)
    depth = WATER - heights(gx, gy)
    t = np.clip(depth / .52, 0, 1)
    shallow, deep = np.array([.095, .120, .075]), np.array([.014, .050, .046])
    rgb = shallow + (deep - shallow) * (t ** .7)[..., None]
    alpha = np.where(depth < 0, .0, .30 + .54 * base.ramp(depth, .0, .50))
    b = Builder()
    nx = len(xs)
    b.v = [(float(p), float(q), WATER) for p, q in zip(gx.ravel(), gy.ravel())]
    b.n = [(0, 0, 1)] * len(b.v)
    b.uv = [(p / 2.1, q / 2.1) for p, q, _ in b.v]
    b.c = np.dstack([rgb, alpha]).reshape(-1, 4).tolist()
    wet = (depth > -.05).ravel()
    b.f = [(k, k + 1, k + nx + 1, k + nx) for j in range(len(ys) - 1) for k in range(j * nx, j * nx + nx - 1) if wet[k] or wet[k + nx + 1]]
    b.m = [0] * len(b.f)
    water = surface('Wasser', None, image('wasser_normal', ripples(), 'Non-Color', 'JPEG'), .08, 'blend', True, .30)
    place('Wasser', b.mesh('Wasser', [water]))

    # Painted layers over the whole reach: wet gravel bank below, foam above.
    W, H = 4096, 1024
    x, y = np.meshgrid(np.linspace(*RX, W, dtype='f'), np.linspace(*RY, H, dtype='f'))
    coarse = heights(x[::4, ::8], y[::4, ::8])
    iy, ix = np.linspace(0, coarse.shape[0] - 1.001, H), np.linspace(0, coarse.shape[1] - 1.001, W)
    a, c = iy.astype(int), ix.astype(int)
    fy, fx = (iy - a)[:, None], (ix - c)[None]
    g = (coarse[a][:, c] * (1 - fx) + coarse[a][:, c + 1] * fx) * (1 - fy) + (coarse[a + 1][:, c] * (1 - fx) + coarse[a + 1][:, c + 1] * fx) * fy
    rng = np.random.default_rng(5)
    n, m = smooth_field((H, W), rng, 7, 5), smooth_field((H, W), rng, 40, 5, 3)
    level = g - WATER + .045 * n + .02 * m             # height above the water, frayed
    mud = base.tiled('brown_mud_03_Diffuse.jpg', x, y, 2.4) ** 2.2
    grit = base.tiled('rock_face_03_Diffuse.jpg', x, y, 1.7) ** 2.2
    bank = (mud * .8 + grit * .38) * np.array([1, .93, .82])
    damp = 1 - base.ramp(level, .02, .20)
    bank *= (1 - .60 * damp)[..., None]
    shore = 1 - base.ramp(level, .16, .46)
    end = base.ramp(np.minimum(x - RX[0], RX[1] - x), 0, 2) * base.ramp(np.minimum(y - RY[0], RY[1] - y), 0, .4)
    rough = .92 - .62 * damp * base.ramp(level, -.12, .02)
    normal = base.tiled('brown_mud_03_nor_gl.jpg', x, y, 2.4)
    maps = {'color': image('ufer_color', np.dstack([bank ** (1 / 2.2), shore * end])),
            'normal': image('ufer_normal', normal, 'Non-Color', 'JPEG'),
            'orm': image('ufer_orm', np.dstack([np.ones_like(rough), rough, np.zeros_like(rough)]), 'Non-Color', 'JPEG')}
    layer('Ufer', base.textured('Ufer', maps, True), .012, lambda p, q: valley_top(p, q), lambda z: z < WATER + .55)

    foam = np.zeros((H, W), 'f')
    for sx, sy, w, d, low, high in STONES:
        if not (low < WATER - .02 and high > WATER - .05 and RX[0] < sx < RX[1] and RY[0] < sy < RY[1]):
            continue
        lo_x, hi_x = np.searchsorted(x[0], (sx - w - .5, sx + w + 2.6))
        lo_y, hi_y = np.searchsorted(y[:, 0], (sy - d - .5, sy + d + .5))
        px, py = x[lo_y:hi_y, lo_x:hi_x] - sx, y[lo_y:hi_y, lo_x:hi_x] - sy
        behind = np.clip(px, 0, None)
        q = np.hypot(px - np.clip(px, 0, w * 1.6) * .55, py) - (w + d) / 2 * .98
        collar = np.exp(-(np.clip(q, 0, None) / .040) ** 1.2) * .85
        wake = np.exp(-(abs(abs(py) - d * .85) / (.05 + .05 * behind)) ** 2) * np.exp(-behind / (.5 + w)) * (px > 0) * .45
        spot = foam[lo_y:hi_y, lo_x:hi_x]
        np.maximum(spot, np.maximum(collar, wake), out=spot)
    depth = WATER - g
    foam = np.maximum(foam, .55 * np.exp(-(abs(depth - .025) / .018) ** 2))        # thin line at the shore
    streak = smooth_field((H, W), rng, 34, 1.0, 4)
    foam = np.maximum(foam, .30 * base.ramp(streak, 1.7, 3.0) * base.ramp(depth, .1, .3))
    lace = smooth_field((H, W), rng, 60, 5, 3)
    alpha = np.clip(foam * (.45 + .60 * lace), 0, 1) * (depth > 0) * end * .82
    white = np.ones((H, W, 3), 'f') * np.array([.80, .84, .82])
    layer('Schaum', surface('Schaum', image('schaum_color', np.dstack([white, alpha])), None, .7, 'blend'), 0,
          lambda p, q: WATER + .006, lambda z: z < WATER + .05)


def valley_top(x, y):
    """Terrain height on its real triangles; the grid is coarser away from the plant."""
    if -14 <= x < 20 and -8 <= y < 14:
        return base.terrain_height(x, y)
    i, j = int(np.floor(x)), y if y >= 14 else int(np.floor(y * 4)) / 4
    s, t = x - i, (y - j) * 4
    a, c = valley.h(i, j), valley.h(i + 1, j + .25)
    e = valley.h(i + 1, j) if s >= t else valley.h(i, j + .25)
    return a + (s * (e - a) + t * (c - e) if s >= t else t * (e - a) + s * (c - e))


def layer(name, material, lift, height, keep):
    """Mesh carrying one painted river layer."""
    b = Builder()
    nx, ny = 337, 88
    for q in np.linspace(*RY, ny):
        for p in np.linspace(*RX, nx):
            z = height(p, q)
            b.v.append((p, q, z + lift))
            b.uv.append(((p - RX[0]) / (RX[1] - RX[0]), (q - RY[0]) / (RY[1] - RY[0])))
            e = .15
            b.n.append((valley.h(p - e, q) - valley.h(p + e, q), valley.h(p, q - e) - valley.h(p, q + e), 2 * e) if lift else (0, 0, 1))
            b.c.append((1, 1, 1, 1))
    ok = [keep(valley.h(p, q)) for p, q, _ in b.v]
    b.f = [(k, k + 1, k + nx + 1, k + nx) for j in range(ny - 1) for k in range(j * nx, j * nx + nx - 1) if ok[k] or ok[k + nx + 1]]
    b.m = [0] * len(b.f)
    data = b.mesh(name, [material])
    data.color_attributes.remove(data.color_attributes['Color'])
    place(name, data)


# ---------------------------------------------------------------- assembly
def hook():
    """Old generators still consume their random numbers, so grass, cliffs and layout stay put."""
    machines, tree, boulder, terrain, planting, basalt = (getattr(valley, k) for k in
                                                          ('machines', 'tree', 'boulder', 'terrain', 'planting', 'basalt'))
    inside = [0]

    def no_machines():
        machines()
        for o in list(bpy.data.objects):
            bpy.data.objects.remove(o, do_unlink=True)

    def cut(marks):
        for name, (v, f) in marks.items():
            del valley.batches[name][0][v:], valley.batches[name][1][f:]
    mark = lambda names: {k: (len(valley.batches[k][0]), len(valley.batches[k][1])) for k in names}

    def new_tree(x, y, size, near=False):
        marks = mark(['Twig'] + [f'Leaf{i}' for i in range(4)])
        inside[0] += 1
        tree(x, y, size, near)
        inside[0] -= 1
        cut(marks)
        TREES.append((x, y, size, near))

    def new_boulder(name, x, y, z, w, d, height, mesa=False, cap=False):
        replace = name == 'Scree' and not mesa and not inside[0] and w >= .20
        marks = mark([name, 'Highlands']) if replace else {}
        inside[0] += mesa
        boulder(name, x, y, z, w, d, height, mesa, cap)
        inside[0] -= mesa
        cut(marks)
        if replace:
            stone(x, y, z, w, d, height)
        if name == 'Scree' and not inside[0]:
            STONES.append((x, y, w, d, z - .2 * height, z + height))

    def new_terrain():
        terrain()
        valley.mat('Fels', (.3, .3, .3), texture='rock_face_03', scale=1.15)
        for k in ('Stream', 'Ripple'):
            valley.batches.pop(k)

    def new_planting():
        planting()
        base.gravel()

    def new_basalt():
        basalt()
        old = [o for o in bpy.data.objects if o.name.startswith('Basalt')]
        data = basalt_material_and_mesh()
        for o in old:
            o.data = data
            r = o.dimensions.x * .40
            STONES.append((o.location.x, o.location.y, r, r * .8, o.location.z, o.location.z + 1))
    for k, f in dict(machines=no_machines, tree=new_tree, boulder=new_boulder, terrain=new_terrain,
                     planting=new_planting, basalt=new_basalt).items():
        setattr(valley, k, f)


def load_line():
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(LINE), import_shading='NORMALS')
    kept = [o for o in set(bpy.data.objects) - before if o.name.startswith(('M2_', 'Line_', 'Erdreich', 'Mast'))]
    for o in set(bpy.data.objects) - before - set(kept):
        bpy.data.objects.remove(o, do_unlink=True)
    if len(kept) != 11:
        raise RuntimeError(f'{LINE}: expected 11 plant objects, found {len(kept)}')


def build():
    start = time.monotonic()
    stamp = lambda what: print('TIME', what, round(time.monotonic() - start, 1), flush=True)
    hook()
    valley.build()
    stamp('valley and stone')
    fels = bpy.data.objects['Fels']
    bpy.ops.object.select_all(action='DESELECT')
    fels.select_set(True)
    bpy.context.view_layer.objects.active = fels
    bpy.ops.object.shade_smooth_by_angle(angle=radians(38))
    load_line()
    stamp('line')
    plant_trees()
    stamp('trees')
    river()
    stamp('river')
    for o in sorted(bpy.context.scene.objects, key=lambda o: o.name):
        if o.type == 'MESH' and o.name.split('.')[0] in ('Baum', 'Strauch', 'Fels', 'Wasser', 'Ufer', 'Schaum'):
            print('Mesh', o.name, o.data.name, sum(len(p.vertices) - 2 for p in o.data.polygons), flush=True)
