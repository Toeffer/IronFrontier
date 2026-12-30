"""Organic modelling for the lab: distance fields -> voxel skin -> light mesh with baked maps, bones and weights.

Everything runs in NumPy inside Blender; no GPU, no Cycles bake. Blender axes: x right, -y forward, z up, metres."""
import json
import os
import time
from math import cos, sin, tau
from pathlib import Path

import bpy
import numpy as np
import openvdb
from mathutils import Matrix, Quaternion, Vector as V

HERE = Path(__file__).resolve().parent
F = np.float32
DRAFT = int(os.environ.get('D', 1))          # D=2 halves the maps for quick trials
START = time.monotonic()


def say(*a):
    print(f'[{time.monotonic() - START:6.1f}s]', *a, flush=True)


def vec(*a):
    return np.array(a if len(a) > 1 else a[0], F)


def ramp(a, lo, hi):
    t = np.clip((a - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    t = np.asarray(t)
    if t.ndim and (np.ndim(a) > t.ndim or np.ndim(b) > t.ndim or np.shape(a) == (3,) or np.shape(b) == (3,)):
        t = t[..., None]
    return np.asarray(a, F) * (1 - t) + np.asarray(b, F) * t


def hexrgb(h):
    """#rrggbb as linear colour."""
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], F)
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).astype(F)


def srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)


def linear(c):
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


# ---------------------------------------------------------------- noise
_rng = np.random.default_rng(7)
_perm = _rng.permutation(256).astype(np.int32)
_grad = _rng.normal(size=(256, 3)).astype(F)
_grad /= np.linalg.norm(_grad, axis=1, keepdims=True)
_jit = _rng.random((256, 3)).astype(F)


def _cell(i, j, k):
    return _perm[(_perm[(_perm[i & 255] + j) & 255] + k) & 255]


def noise(p, freq=1.0, octaves=1, gain=.5, seed=0):
    """Gradient noise, about -1..1. p: (..., 3)."""
    p = np.asarray(p, F)
    shape = p.shape[:-1]
    p = p.reshape(-1, 3)
    out = np.zeros(len(p), F)
    for s in range(0, len(p), 400000):
        q0 = p[s:s + 400000]
        acc, amp = 0, 1.0
        for o in range(octaves):
            q = q0 * (freq * 2.03 ** o) + (seed * 17.3 + o * 31.7)
            c = np.floor(q).astype(np.int32)
            f = q - c
            w = f * f * f * (f * (f * 6 - 15) + 10)
            total = 0
            for a in (0, 1):
                wx = w[:, 0] if a else 1 - w[:, 0]
                for b in (0, 1):
                    wy = w[:, 1] if b else 1 - w[:, 1]
                    for d in (0, 1):
                        wz = w[:, 2] if d else 1 - w[:, 2]
                        g = _grad[_cell(c[:, 0] + a, c[:, 1] + b, c[:, 2] + d)]
                        total = total + wx * wy * wz * (g[:, 0] * (f[:, 0] - a) + g[:, 1] * (f[:, 1] - b) + g[:, 2] * (f[:, 2] - d))
            acc = acc + amp * total * 1.6
            amp *= gain
        out[s:s + 400000] = acc
    return out.reshape(shape)


def cells(p, freq=1.0, jitter=.9, seed=0):
    """Worley noise: distance to the nearest and second nearest point, and a random value per cell."""
    p = np.asarray(p, F)
    shape = p.shape[:-1]
    p = p.reshape(-1, 3) * freq + seed * 11.1
    f1, f2, who = np.full(len(p), 9, F), np.full(len(p), 9, F), np.zeros(len(p), F)
    for s in range(0, len(p), 300000):
        q = p[s:s + 300000]
        c = np.floor(q).astype(np.int32)
        a1, a2, w = np.full(len(q), 9, F), np.full(len(q), 9, F), np.zeros(len(q), F)
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                for k in (-1, 0, 1):
                    n = _cell(c[:, 0] + i, c[:, 1] + j, c[:, 2] + k)
                    d = c + np.array((i, j, k)) + .5 + (_jit[n] - .5) * jitter - q
                    r = np.sqrt((d * d).sum(1)).astype(F)
                    closer = r < a1
                    a2 = np.where(closer, a1, np.minimum(a2, r))
                    w = np.where(closer, n / 255, w)
                    a1 = np.where(closer, r, a1)
        f1[s:s + 300000], f2[s:s + 300000], who[s:s + 300000] = a1, a2, w
    return f1.reshape(shape), f2.reshape(shape), who.reshape(shape)


# ---------------------------------------------------------------- distance functions
def cone(a, b, ra, rb, flat=None):
    """Round cone. flat=(direction, factor) squeezes the cross-section along a direction."""
    a, b = vec(a), vec(b)
    d = b - a
    L = max(1e-9, float(d @ d))
    if flat:
        n = vec(flat[0])
        n = n / np.linalg.norm(n)

    def f(p):
        q = p - a
        t = np.clip((q @ d) / L, 0, 1)
        q = q - t[..., None] * d
        if flat:
            q = q + ((q @ n) * (1 / flat[1] - 1))[..., None] * n
        r = np.sqrt((q * q).sum(-1)) - (ra + (rb - ra) * t)
        return r * min(1, flat[1]) if flat else r
    m = max(ra, rb)
    return f, np.minimum(a, b) - m, np.maximum(a, b) + m


def egg(c, r, turn=None):
    """Ellipsoid; turn is a 3x3 rotation (columns are the local axes)."""
    c, r = vec(c), vec(r)
    R = None if turn is None else np.array(turn, F)

    def f(p):
        q = p - c
        if R is not None:
            q = q @ R
        k0 = np.sqrt(((q / r) ** 2).sum(-1))
        k1 = np.sqrt(((q / (r * r)) ** 2).sum(-1)) + 1e-9
        return k0 * (k0 - 1) / k1
    m = r if R is None else np.abs(R) @ r
    return f, c - m, c + m


def box(c, half, r=.01, turn=None):
    """Rounded box."""
    c, half = vec(c), vec(half)
    R = None if turn is None else np.array(turn, F)

    def f(p):
        q = p - c
        if R is not None:
            q = q @ R
        q = np.abs(q) - (half - r)
        return np.sqrt((np.maximum(q, 0) ** 2).sum(-1)) + np.minimum(q.max(-1), 0) - r
    m = half if R is None else np.abs(R) @ half
    return f, c - m, c + m


def band(c, rx, rz, half, thick, flare=.1, low=-.2, teeth=0, depth=.03, turn=None):
    """Armour ring around the local y axis, open below; its rear edge (+y) flares out and may be scalloped."""
    c = vec(c)
    R = None if turn is None else np.array(turn, F)
    m = min(rx, rz)

    def f(p):
        q = p - c
        if R is not None:
            q = q @ R
        r = np.sqrt((q[..., 0] / rx) ** 2 + (q[..., 2] / rz) ** 2) + 1e-6
        d = np.abs((r - 1 - flare * q[..., 1] / half) * m) - thick
        end = half - (depth * (.5 - .5 * np.cos(teeth * np.arctan2(q[..., 0] / rx, q[..., 2] / rz))) if teeth else 0)
        return np.maximum(np.maximum(d, np.maximum(q[..., 1] - end, -half - q[..., 1])), (low * rz - q[..., 2]) * .8)
    e = vec(rx * (1 + flare) + thick, half, rz * (1 + flare) + thick)
    e = e if R is None else np.abs(R) @ e
    return f, c - e, c + e


def shell(prim, thick):
    """Hollow version of a primitive."""
    f, lo, hi = prim
    return (lambda p: np.abs(f(p)) - thick), lo - thick, hi + thick


def clip(prim, point, normal):
    """Keep the part on the negative side of a plane."""
    f, lo, hi = prim
    c, n = vec(point), vec(normal)
    n = n / np.linalg.norm(n)
    return (lambda p: np.maximum(f(p), (p - c) @ n)), lo, hi


def turn(axis, angle):
    return np.array(Matrix.Rotation(angle, 3, V(axis)))


def curve(points, n=8):
    """Smooth curve through control points (Catmull-Rom); works for (x, y, z, r) as well."""
    p = np.array(points, F)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(1, len(p) - 2):
        for t in np.arange(n) / n:
            out.append(.5 * (2 * p[i] + (p[i + 1] - p[i - 1]) * t + (2 * p[i - 1] - 5 * p[i] + 4 * p[i + 1] - p[i + 2]) * t * t
                             + (3 * p[i] - p[i - 1] - 3 * p[i + 1] + p[i + 2]) * t ** 3))
    return np.array(out + [p[-2]], F)


class Body:
    """A union of blended primitives. Each part knows its bone and its surface tag."""

    def __init__(self, voxel):
        self.h, self.parts, self.warps, self.soft = voxel, [], [], .004

    def add(self, prim, tag='skin', bone=None, k=.03, cut=False):
        self.parts.append((*prim, tag, bone, k, cut))
        return self

    def path(self, pts, tag='skin', bone=None, k=.03, n=5, flat=None):
        """Tube along control points (x, y, z, radius)."""
        c = curve(pts, n)
        for a, b in zip(c, c[1:]):
            self.add(cone(a[:3], b[:3], float(a[3]), float(b[3]), flat), tag, bone, k)

    def warp(self, f):
        """f(points, normals-free distance) -> offset, applied near the surface."""
        self.warps.append(f)

    def solve(self):
        h = self.h
        lo = np.min([p[1] for p in self.parts if not p[6]], 0) - 6 * h
        hi = np.max([p[2] for p in self.parts if not p[6]], 0) + 6 * h
        n = np.ceil((hi - lo) / h).astype(int) + 1
        ax = [lo[i] + h * np.arange(n[i], dtype=F) for i in range(3)]
        d = np.full(n, 1e3, F)
        for f, a, b, tag, bone, k, cut in self.parts:
            pad = k + 5 * h
            s = [slice(max(0, int((a[i] - pad - lo[i]) / h)), min(n[i], int((b[i] + pad - lo[i]) / h) + 2)) for i in range(3)]
            if any(q.stop <= q.start for q in s):
                continue
            p = np.stack(np.meshgrid(*[ax[i][s[i]] for i in range(3)], indexing='ij'), -1)
            e = f(p).astype(F)
            o = d[tuple(s)]
            if cut:
                e = -e
                q = np.maximum(k - np.abs(o - e), 0) / k if k else 0
                d[tuple(s)] = np.maximum(o, e) + q * q * k * .25
            else:
                q = np.maximum(k - np.abs(o - e), 0) / k if k else 0
                d[tuple(s)] = np.minimum(o, e) - q * q * k * .25
        self.d, self.lo, self.n = d, lo, n
        for w in self.warps:
            near = np.abs(d) < 5 * h
            i = np.argwhere(near)
            p = lo + i.astype(F) * h
            d[near] += w(p, self.normal(p))
        say('field', tuple(int(q) for q in n), len(self.parts), 'parts')
        return self

    def sample(self, p, grid=None):
        """Trilinear lookup."""
        g = self.d if grid is None else grid
        q = np.clip((p - self.lo) / self.h, 0, np.array(self.n) - 1.001)
        i = q.astype(np.int32)
        f = (q - i).astype(F)
        out = 0
        for a in (0, 1):
            for b in (0, 1):
                for c in (0, 1):
                    w = (f[:, 0] if a else 1 - f[:, 0]) * (f[:, 1] if b else 1 - f[:, 1]) * (f[:, 2] if c else 1 - f[:, 2])
                    out = out + w * g[i[:, 0] + a, i[:, 1] + b, i[:, 2] + c]
        return out

    def normal(self, p, e=None):
        e = e or self.h
        g = np.stack([self.sample(p + o) - self.sample(p - o) for o in np.eye(3, dtype=F) * e], -1)
        return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-9)

    def tags(self, p, soft=.004):
        """Weight per surface tag at points: the nearest part wins, with a soft border."""
        names = list(dict.fromkeys(q[3] for q in self.parts if not q[6]))
        best = np.full((len(names), len(p)), 9, F)
        for f, a, b, tag, bone, k, cut in self.parts:
            i = np.flatnonzero(((p > a - .12) & (p < b + .12)).all(1))
            if cut:                                            # what an opening removed no longer owns the surface behind it
                if len(i):
                    best[:, i] = np.maximum(best[:, i], -f(p[i]))
                continue
            if len(i):
                j = names.index(tag)
                best[j, i] = np.minimum(best[j, i], f(p[i]))
        w = np.exp(-(best - best.min(0)) / soft)
        w /= w.sum(0)
        return dict(zip(names, w))

    def weights(self, p, soft):
        names = list(dict.fromkeys(q[4] for q in self.parts if q[4]))
        best = np.full((len(names), len(p)), 9, F)
        for f, a, b, tag, bone, k, cut in self.parts:
            if bone and not cut:
                j = names.index(bone)
                best[j] = np.minimum(best[j], f(p))
        w = np.exp(-(best - best.min(0)) / (soft(p) if callable(soft) else soft))
        order = np.sort(w, 0)[-4] if len(names) > 4 else 0
        w = np.where(w < np.maximum(order, .02), 0, w)
        return names, w / w.sum(0)

    def light(self, name, tris, uv_angle=66, floor=None, margin=.004, whole=False, dicht=None):
        """Voxel skin -> decimated mesh with an atlas."""
        g = openvdb.FloatGrid(4 * self.h)
        g.copyFromArray(np.clip(self.d, -4 * self.h, 4 * self.h))
        g.transform = openvdb.createLinearTransform(self.h)
        pts, quads = g.convertToQuads(isovalue=0.0)
        me = bpy.data.meshes.new(name)
        pts, quads = np.asarray(pts), np.asarray(quads)
        if whole:                                              # drop loose crumbs: keep the largest connected skin, or (whole = a share) every one that is at least so large
            own = np.arange(len(pts))
            while True:
                m = own[quads].min(1)
                new = own.copy()
                for c in range(4):
                    np.minimum.at(new, quads[:, c], m)
                new = new[new]
                if (new == own).all():
                    break
                own = new
            zahl = np.bincount(own[quads[:, 0]])
            quads = quads[own[quads[:, 0]] == zahl.argmax() if whole is True else zahl[own[quads[:, 0]]] >= whole * len(quads)]
            used, quads = np.unique(quads, return_inverse=True)
            pts, quads = pts[used], quads.reshape(-1, 4)
        me.from_pydata((pts + self.lo).tolist(), [], quads[:, ::-1].tolist())
        me.update()
        o = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(o)
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        # The winding of the grid mesher is not documented, so check it against the field.
        c = np.empty(len(me.polygons) * 3, F)
        nn = np.empty(len(me.polygons) * 3, F)
        me.polygons.foreach_get('center', c)
        me.polygons.foreach_get('normal', nn)
        if (self.normal(c.reshape(-1, 3)) * nn.reshape(-1, 3)).sum(1).mean() < 0:
            me.flip_normals()
        m = o.modifiers.new('Light', 'DECIMATE')
        m.ratio = min(1, tris / max(1, 2 * len(me.polygons)))
        m.use_collapse_triangulate = True
        if dicht:                                              # dicht(P) > .5: a face for example, keeps two and a half times as many triangles for its size
            m.ratio = min(1, 2.5 * m.ratio)
            bpy.ops.object.modifier_apply(modifier=m.name)
            g = o.vertex_groups.new(name='Rest')
            g.add([v.index for v, w in zip(me.vertices, dicht(np.array([v.co[:] for v in me.vertices], F))) if w <= .5], 1., 'REPLACE')
            m = o.modifiers.new('Light', 'DECIMATE')
            m.ratio, m.vertex_group = min(1, tris / max(1, len(me.polygons))), 'Rest'
            m.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=m.name)
        o.vertex_groups.clear()
        unwrap(o, uv_angle, margin)
        say('mesh', name, len(o.data.polygons), 'triangles from', len(quads), 'quads')
        return o


def unwrap(o, angle=66, margin=.004):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    while o.data.uv_layers:
        o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name='UV')
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=np.radians(angle), island_margin=margin, area_weight=.2)
    bpy.ops.object.mode_set(mode='OBJECT')
    o.data.shade_smooth()


# ---------------------------------------------------------------- baking
def raster(uv, size):
    """Triangle index and barycentrics per texel. uv: (n, 3, 2)."""
    who = np.full((size, size), -1, np.int32)
    bary = np.zeros((size, size, 2), F)
    t = uv * size - .5
    lo = np.maximum(0, np.floor(t.min(1)).astype(int))
    hi = np.minimum(size, np.ceil(t.max(1)).astype(int) + 1)
    e1, e2 = t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]
    det = e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]
    grid = np.arange(size, dtype=F)
    for i in range(len(t)):
        if abs(det[i]) < 1e-9:
            continue
        x = grid[lo[i, 0]:hi[i, 0]] - t[i, 0, 0]
        y = grid[lo[i, 1]:hi[i, 1], None] - t[i, 0, 1]
        b = (x * e2[i, 1] - y * e2[i, 0]) / det[i]
        c = (y * e1[i, 0] - x * e1[i, 1]) / det[i]
        s = .04
        ok = (b >= -s) & (c >= -s) & (b + c <= 1 + s)
        w = who[lo[i, 1]:hi[i, 1], lo[i, 0]:hi[i, 0]]
        ok &= (w < 0) | ((b >= 0) & (c >= 0) & (b + c <= 1))
        w[ok] = i
        bary[lo[i, 1]:hi[i, 1], lo[i, 0]:hi[i, 0]][ok] = np.stack([b, c], -1)[ok]
    return who, bary


def spread(img, mask, rounds=10):
    """Grow islands outwards so that mip levels do not pick up the background."""
    img, mask = img.copy(), mask.copy()
    for _ in range(rounds):
        for ax, s in ((0, 1), (0, -1), (1, 1), (1, -1)):
            m = np.roll(mask, s, ax) & ~mask
            img[m] = np.roll(img, s, ax)[m]
            mask |= m
    img[~mask] = img[mask].mean(0) if mask.any() else 0
    return img


def bake(o, paint, size=2048, body=None, name=None, ao=1.0, project=True, ecke=0):
    """paint(P, N, info) -> dict(color, rough, metal, height, glow). Writes the maps and the material of o."""
    name = name or o.name
    size //= DRAFT
    me = o.data
    me.calc_loop_triangles()
    n = len(me.loop_triangles)
    loops = np.empty(n * 3, np.int32)
    me.loop_triangles.foreach_get('loops', loops)
    vi = np.empty(len(me.loops), np.int32)
    me.loops.foreach_get('vertex_index', vi)
    co = np.empty(len(me.vertices) * 3, F)
    me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    uv = np.empty(len(me.loops) * 2, F)
    me.uv_layers[0].uv.foreach_get('vector', uv)
    uv = uv.reshape(-1, 2)
    me.calc_tangents(uvmap=me.uv_layers[0].name)
    nor, tan, sgn = np.empty(len(me.loops) * 3, F), np.empty(len(me.loops) * 3, F), np.empty(len(me.loops), F)
    me.loops.foreach_get('normal', nor)
    me.loops.foreach_get('tangent', tan)
    me.loops.foreach_get('bitangent_sign', sgn)
    nor, tan = nor.reshape(-1, 3), tan.reshape(-1, 3)
    who, bary = raster(uv[loops].reshape(-1, 3, 2), size)
    mask = who >= 0
    t = who[mask]
    b = bary[mask]
    w = np.stack([1 - b.sum(1), b[:, 0], b[:, 1]], 1)
    L = loops.reshape(-1, 3)[t]
    pick = lambda a: (a[L] * w[..., None]).sum(1)
    P = pick(co[vi])
    N0 = pick(nor)
    N0 /= np.maximum(np.linalg.norm(N0, axis=1, keepdims=True), 1e-9)
    T = pick(tan)
    S = sgn[L[:, 0]]
    info = {'low': N0}
    N = N0
    if body is not None:
        P0 = P
        if project:
            for _ in range(2):
                P = P - body.normal(P) * np.clip(body.sample(P), -.05, .05)[:, None]
        N = body.normal(P)
        flip = (N * N0).sum(1) < .15
        N[flip] = N0[flip]
        if ecke:                                               # a thin jaw: the nearest skin may be that of the other side
            P = np.where(flip[:, None], P0, P)
        info['tags'] = body.tags(P, body.soft)
        # Occlusion and curvature straight from the field.
        occ, h = 0, body.h
        for i, r in enumerate((2, 5, 11, 22)):
            occ = occ + (r * h - np.clip(body.sample(P + N * r * h), -1, r * h)) / (r * h) * (.34, .28, .22, .16)[i]
        info['ao'] = np.clip(1 - occ * ao, .12, 1)
        info['curve'] = np.clip((body.sample(P + N * 2.5 * h) + body.sample(P - N * 2.5 * h)
                                 + 0) / (2.5 * h), -1, 1)
        cav = 0
        for k in range(6):
            q = tau * k / 6
            a = np.stack([-N[:, 1], N[:, 0], N[:, 2] * 0], 1) + 1e-4
            a /= np.linalg.norm(a, axis=1, keepdims=True)
            c = np.cross(N, a)
            cav = cav + body.sample(P + (a * cos(q) + c * sin(q)) * 3 * h)
        info['edge'] = np.clip(cav / 6 / h, -1, 1)      # >0 on ridges, <0 in creases
    else:
        info['ao'], info['edge'] = np.ones(len(P), F), np.zeros(len(P), F)
    m = paint(P, N, info)
    if 'height' in m:
        # Surface gradient of the height from its derivatives in the atlas.
        full = lambda a: (lambda z: (z.__setitem__(mask, a), z)[1])(np.full((size, size) + a.shape[1:], np.nan, F))
        H, Q = full(m['height'].astype(F)), full(P)

        def diff(a, ax):
            f, g = np.roll(a, -1, ax) - a, a - np.roll(a, 1, ax)
            return np.where(np.isnan(f), g, np.where(np.isnan(g), f, (f + g) / 2))
        hu, hv, pu, pv = diff(H, 1)[mask], diff(H, 0)[mask], diff(Q, 1)[mask], diff(Q, 0)[mask]
        bad = np.isnan(hu) | np.isnan(hv) | np.isnan(pu).any(1) | np.isnan(pv).any(1)
        r1, r2 = np.cross(pv, N), np.cross(N, pu)
        det = (pu * r1).sum(1)
        g = (r1 * hu[:, None] + r2 * hv[:, None]) / np.where(np.abs(det) < 1e-12, 1, det)[:, None]
        far = np.linalg.norm(pu, axis=1) + np.linalg.norm(pv, axis=1)
        g[bad | (np.abs(det) < 1e-12) | (far > 12 * np.nanmedian(far))] = 0
        q = np.linalg.norm(g, axis=1, keepdims=True)
        g *= np.minimum(1, 1.3 / np.maximum(q, 1e-9))
        N = N - g
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    T = T - N0 * (T * N0).sum(1, keepdims=True)
    T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    B = np.cross(N0, T) * S[:, None]
    tn = np.stack([(N * T).sum(1), (N * B).sum(1), np.maximum((N * N0).sum(1), .08)], 1)
    tn = np.nan_to_num(tn / np.maximum(np.linalg.norm(tn, axis=1, keepdims=True), 1e-9))
    const = lambda a: np.broadcast_to(np.asarray(a, F), len(P)).astype(F)

    def out(a, fill=None):
        z = np.zeros((size, size, 3), F)
        z[mask] = a
        z = spread(z, mask)
        if ecke:                                               # a free corner of the atlas: white, wet and even, for eyes
            k = int(size * ecke)
            z[-k:, -k:] = fill
        return z

    def less(z, f):                                            # occlusion and light need fewer pixels than colour: saves two thirds of the memory
        return z.reshape(size // f, f, size // f, f, 3).mean((1, 3))
    maps = {'color': store(f'{name}_color', out(srgb(m['color']), 1)),
            'normal': store(f'{name}_normal', out(tn * .5 + .5, (.5, .5, 1)), False),
            'orm': store(f'{name}_orm', less(out(np.stack([info['ao'], np.clip(const(m.get('rough', .8)), .04, 1), const(m.get('metal', 0))], 1), (1, .05, 0)), 2), False)}
    if 'glow' in m:
        maps['glow'] = store(f'{name}_glow', less(out(srgb(m['glow']), 0), 4))
    me.materials.clear()
    me.materials.append(material(name, maps))
    say('baked', name, size, f'{mask.mean():.0%} used')
    return o


def store(name, px, color=True, kind='JPEG'):
    """px: rows from the bottom, 0..1, already encoded."""
    h, w, c = px.shape
    im = bpy.data.images.new(name, w, h, alpha=c == 4)
    if not color:
        im.colorspace_settings.name = 'Non-Color'
    full = np.ones((h, w, 4), F)
    full[..., :c] = np.clip(px, 0, 1)
    im.pixels.foreach_set(full.ravel())
    path = HERE / 'texturen' / (name + ('.jpg' if kind == 'JPEG' else '.png'))
    im.filepath_raw, im.file_format = str(path), kind
    im.save(quality=92)
    bpy.data.images.remove(im)
    im = bpy.data.images.load(str(path))
    im.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
    return im


def load(path):
    """Image file as linear RGB array, rows from the bottom."""
    im = bpy.data.images.load(str(path))
    a = np.empty(im.size[0] * im.size[1] * 4, F)
    im.pixels.foreach_get(a)
    a = a.reshape(im.size[1], im.size[0], 4)[..., :3].copy()
    bpy.data.images.remove(im)
    return a


def tile(img, u, v):
    """Bilinear lookup with repetition; u, v in repeats."""
    h, w = img.shape[:2]
    x, y = (u % 1) * w, (v % 1) * h
    i, j = x.astype(np.int32) % w, y.astype(np.int32) % h
    fx, fy = (x - np.floor(x))[..., None], (y - np.floor(y))[..., None]
    i1, j1 = (i + 1) % w, (j + 1) % h
    return (img[j, i] * (1 - fx) + img[j, i1] * fx) * (1 - fy) + (img[j1, i] * (1 - fx) + img[j1, i1] * fx) * fy


def triplanar(img, P, N, size):
    w = np.abs(N) ** 4
    w = w / w.sum(1, keepdims=True)
    q = P / size
    return (tile(img, q[:, 1], q[:, 2]) * w[:, :1] + tile(img, q[:, 0], q[:, 2]) * w[:, 1:2] + tile(img, q[:, 0], q[:, 1]) * w[:, 2:])


# ---------------------------------------------------------------- materials
def principled(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, m.node_tree, next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')


def picture(tree, im):
    t = tree.nodes.new('ShaderNodeTexImage')
    t.image = im
    return t


def material(name, maps, alpha=None, tint=False, glow=1.0, two_sided=False):
    """maps: color, normal, orm, glow. alpha: None, 'clip' or 'blend'."""
    m, tree, b = principled(name)
    link = tree.links.new
    c = picture(tree, maps['color'])
    col = c.outputs[0]
    if tint:
        v = tree.nodes.new('ShaderNodeVertexColor')
        v.layer_name = 'Color'
        x = tree.nodes.new('ShaderNodeMix')
        x.data_type, x.blend_type = 'RGBA', 'MULTIPLY'
        x.inputs[0].default_value = 1
        s = [q for q in x.inputs if q.type == 'RGBA']
        link(col, s[0])
        link(v.outputs[0], s[1])
        col = next(q for q in x.outputs if q.type == 'RGBA')
    link(col, b.inputs['Base Color'])
    if alpha == 'clip':
        g = tree.nodes.new('ShaderNodeMath')
        g.operation = 'GREATER_THAN'
        g.inputs[1].default_value = .45
        link(c.outputs[1], g.inputs[0])
        link(g.outputs[0], b.inputs['Alpha'])
    elif alpha == 'blend':
        link(c.outputs[1], b.inputs['Alpha'])
        m.surface_render_method = 'BLENDED'
    m.use_backface_culling = not (two_sided or alpha == 'clip')
    if 'normal' in maps:
        q = tree.nodes.new('ShaderNodeNormalMap')
        link(picture(tree, maps['normal']).outputs[0], q.inputs['Color'])
        link(q.outputs[0], b.inputs['Normal'])
    if 'orm' in maps:
        s = tree.nodes.new('ShaderNodeSeparateColor')
        link(picture(tree, maps['orm']).outputs[0], s.inputs[0])
        link(s.outputs[1], b.inputs['Roughness'])
        link(s.outputs[2], b.inputs['Metallic'])
        group = bpy.data.node_groups.get('glTF Material Output')
        if not group:
            group = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
            group.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
        g = tree.nodes.new('ShaderNodeGroup')
        g.node_tree = group
        link(s.outputs[0], g.inputs['Occlusion'])
    else:
        b.inputs['Roughness'].default_value = maps.get('rough', .75)
    if 'glow' in maps:
        link(picture(tree, maps['glow']).outputs[0], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = glow
    return m


# ---------------------------------------------------------------- bones and motion
class Rig:
    """Bones as name -> (head, tail, parent). Poses are given as motions in model space."""

    def __init__(self, name, bones):
        self.bones = {k: (V(a), V(b), p) for k, (a, b, p) in bones.items()}
        a = bpy.data.armatures.new(name)
        self.o = bpy.data.objects.new(name, a)
        bpy.context.collection.objects.link(self.o)
        bpy.context.view_layer.objects.active = self.o
        bpy.ops.object.mode_set(mode='EDIT')
        for k, (h, t, p) in self.bones.items():
            b = a.edit_bones.new(k)
            b.head, b.tail = h, t
            if p:
                b.parent = a.edit_bones[p]
        bpy.ops.object.mode_set(mode='OBJECT')
        for b in self.o.pose.bones:
            b.rotation_mode = 'QUATERNION'
        self.o.animation_data_create()

    def bind(self, mesh, body, soft):
        co = np.empty(len(mesh.data.vertices) * 3, F)
        mesh.data.vertices.foreach_get('co', co)
        names, w = body.weights(co.reshape(-1, 3), soft)
        for n, row in zip(names, w):
            g = mesh.vertex_groups.new(name=n)
            for i in np.flatnonzero(row > 0):
                g.add([int(i)], float(row[i]), 'REPLACE')
        self.attach(mesh)

    def attach(self, mesh, bone=None):
        if bone:
            g = mesh.vertex_groups.new(name=bone)
            g.add(range(len(mesh.data.vertices)), 1.0, 'REPLACE')
        mesh.parent = self.o
        m = mesh.modifiers.new('Rig', 'ARMATURE')
        m.object = self.o

    def motions(self, pose):
        """pose: bone -> ('turn', quaternion) relative to the parent, or ('set', matrix) in model space."""
        D = {}
        for k, (h, t, p) in self.bones.items():
            base = D[p] if p else Matrix.Identity(4)
            how = pose.get(k)
            if how is None:
                D[k] = base
            elif how[0] == 'turn':
                move = Matrix.Translation(how[2]) if len(how) > 2 else Matrix.Identity(4)
                D[k] = base @ move @ Matrix.Translation(h) @ how[1].to_matrix().to_4x4() @ Matrix.Translation(-h)
            else:
                D[k] = how[1]
        return D

    def action(self, name, seconds, pose, fps=30, step=2):
        """pose(t) with t in 0..1; the first and last key are equal, so the clip loops."""
        act = bpy.data.actions.new(name)
        self.o.animation_data.action = act
        frames = max(2, round(seconds * fps / step)) * step
        last = {}
        for f in range(0, frames + 1, step):
            D = self.motions(pose((f / frames) % 1))
            P = {}
            for k, (h, t, p) in self.bones.items():
                rest = self.o.data.bones[k].matrix_local
                P[k] = D[k] @ rest
                b = self.o.pose.bones[k]
                local = (self.o.data.bones[p].matrix_local.inverted() @ rest) if p else rest
                basis = local.inverted() @ (P[p].inverted() if p else Matrix.Identity(4)) @ P[k]
                loc, rot, _ = basis.decompose()
                if k in last and last[k].dot(rot) < 0:
                    rot.negate()
                last[k] = rot
                b.location, b.rotation_quaternion = loc, rot
                b.keyframe_insert('location', frame=f)
                b.keyframe_insert('rotation_quaternion', frame=f)
        track = self.o.animation_data.nla_tracks.new()
        track.name = name
        track.strips.new(name, 0, act).name = name
        track.mute = True
        self.o.animation_data.action = None
        say('clip', name, frames / fps, 's')


def aim(h0, t0, h1, t1, roll=None):
    """Motion that carries a bone from rest (h0 -> t0) to (h1 -> t1)."""
    q = (V(t0) - V(h0)).rotation_difference(V(t1) - V(h1))
    return Matrix.Translation(h1) @ q.to_matrix().to_4x4() @ Matrix.Translation(-V(h0))


def knee(a, c, l1, l2, pole):
    """Middle joint of a two-bone limb."""
    a, c = V(a), V(c)
    d = c - a
    L = min(d.length, (l1 + l2) * .9995)
    d.normalize()
    x = (l1 * l1 - l2 * l2 + L * L) / (2 * L)
    y = max(0, l1 * l1 - x * x) ** .5
    side = V(pole) - d * V(pole).dot(d)
    return a + d * x + side.normalized() * y


def export(name, objects):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
        for c in o.children_recursive:
            c.select_set(True)
    path = HERE / 'modelle' / (name + '.glb')
    r = bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', use_selection=True, export_yup=True,
                                  export_apply=not any(o.type == 'ARMATURE' for o in objects), export_animations=any(o.type == 'ARMATURE' for o in objects),
                                  export_animation_mode='NLA_TRACKS', export_force_sampling=False, export_optimize_animation_size=True,
                                  export_image_format='AUTO', export_materials='EXPORT', export_cameras=False, export_lights=False,
                                  export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_def_bones=False)
    assert 'FINISHED' in r, name
    tris = sum(len(p.vertices) - 2 for o in objects for q in [o, *o.children_recursive] if q.type == 'MESH' for p in q.data.polygons)
    say('GLB', name, f'{path.stat().st_size / 1e6:.1f} MB', tris, 'triangles')
    return tris


def clean():
    bpy.ops.wm.read_factory_settings(use_empty=True)


# ---------------------------------------------------------------- quick look (Cycles on a few CPU threads)
def look(name, eye, target, size=(800, 600), fov=35, samples=24, sun=(.55, -.65, .75), clip=None, t=0, threads=6, ground=True):
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    if os.environ.get('GPU') and prefs.get_devices_for_type('OPTIX'):
        prefs.compute_device_type = 'OPTIX'
        for d in prefs.devices:
            d.use = d.type == 'OPTIX'
        s.cycles.device = 'GPU'
    s.render.threads_mode, s.render.threads = 'FIXED', threads
    s.cycles.samples, s.cycles.use_denoising = samples, True
    s.render.resolution_x, s.render.resolution_y = size
    s.view_settings.view_transform = 'AgX'
    if not s.camera:
        s.camera = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam'))
        s.collection.objects.link(s.camera)
        w = s.world = bpy.data.worlds.new('W')
        w.use_nodes = True
        bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
        bg.inputs[0].default_value, bg.inputs[1].default_value = (.60, .72, .88, 1), .7
        L = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN'))
        L.data.energy, L.data.angle, L.data.color = 4.2, .03, (1, .9, .78)
        L.rotation_euler = V(sun).to_track_quat('Z', 'Y').to_euler()
        s.collection.objects.link(L)
        if ground:
            me = bpy.data.meshes.new('Boden')
            me.from_pydata([(-40, -40, 0), (40, -40, 0), (40, 40, 0), (-40, 40, 0)], [], [(0, 1, 2, 3)])
            g = bpy.data.objects.new('Boden', me)
            s.collection.objects.link(g)
            m, _, b = principled('Boden')
            b.inputs['Base Color'].default_value = (.13, .15, .08, 1)
            me.materials.append(m)
    cam = s.camera
    cam.location = eye
    cam.rotation_euler = (V(target) - V(eye)).to_track_quat('-Z', 'Y').to_euler()
    cam.data.angle = np.radians(fov)
    if clip:
        rig, act = clip
        rig.o.animation_data.action = bpy.data.actions[act]
        s.frame_set(round(t * bpy.data.actions[act].frame_range[1]))
    s.render.filepath = str(HERE / 'out' / f'probe-{name}.png')
    bpy.ops.render.render(write_still=True)
    if clip:
        clip[0].o.animation_data.action = None
    say('look', name)
