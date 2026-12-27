"""Distant model of a building, made of closed simple bodies instead of a crushed copy of the near one.

Every part of the building becomes a candidate: a box, a small convex hull or its own thinned-out mesh. Rays from all sides
find what is seen of the building; then the candidates that cover the most of it for the fewest triangles are taken, faces
nobody can see are dropped and the picture of the near model is baked onto the rest. Lamps and glass keep their colour strips."""
import heapq
from math import ceil, cos, pi, sin

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector as V
from mathutils.bvhtree import BVHTree

NAMES = []                                        # of the parts, for the report
BAND = 1 / 16                                    # top of the far picture: the colours of the lamps
TEXTURE = 512                                     # halved by spiel_paket.py


def mark(objects):
    """Number of the part on every face; it survives joining. Objects with the same o['far'] count as one part."""
    same = {}
    NAMES[:] = [''] + [o.name.split('.')[0] for o in objects]
    for i, o in enumerate(objects):
        a = o.data.attributes.new('part', 'INT', 'FACE')
        a.data.foreach_set('value', [same.setdefault(o.get('far', o.name), i + 1)] * len(o.data.polygons))


def pieces(o):
    """The faces of a joined object, part by part: {number: (vertices, triangles, first uv)}"""
    me = o.data
    me.calc_loop_triangles()
    co = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    tri, poly = np.empty(len(me.loop_triangles) * 3, np.int32), np.empty(len(me.loop_triangles), np.int32)
    me.loop_triangles.foreach_get('vertices', tri)
    me.loop_triangles.foreach_get('polygon_index', poly)
    tri = tri.reshape(-1, 3)
    part = np.empty(len(me.polygons), np.int32)
    me.attributes['part'].data.foreach_get('value', part)
    part = part[poly]
    order = np.argsort(part, kind='stable')
    cut = np.flatnonzero(np.diff(part[order])) + 1
    uv = me.uv_layers.active
    out = {}
    for rows in np.split(order, cut):
        used, inverse = np.unique(tri[rows], return_inverse=True)
        spot = tuple(uv.data[me.loop_triangles[int(rows[0])].loops[0]].uv) if uv else None
        out[int(part[rows[0]])] = (co[used], inverse.reshape(-1, 3), spot)
    return out


def volume(co, tri):
    a, b, c = (co[tri[:, i]] for i in range(3))
    return abs(float(np.einsum('ij,ij->i', a, np.cross(b, c)).sum()) / 6)


def box(co, tri):
    """Box round the part along its largest faces."""
    a, b, c = (co[tri[:, i]] for i in range(3))
    n = np.cross(b - a, c - a)
    area = np.linalg.norm(n, axis=1)
    good = area > 1e-9
    n, area = n[good] / area[good, None], area[good]
    if not len(n):
        return None
    key = np.round(n * 24)
    key[(key[:, 0] < 0) | ((key[:, 0] == 0) & ((key[:, 1] < 0) | ((key[:, 1] == 0) & (key[:, 2] < 0))))] *= -1
    axes, inverse = np.unique(key, axis=0, return_inverse=True)
    weight = np.bincount(inverse.ravel(), area)
    first = axes[weight.argmax()] / np.linalg.norm(axes[weight.argmax()])
    side = np.abs(axes @ first) / np.linalg.norm(axes, axis=1)
    weight = np.where(side < .08, weight, 0)
    if weight.max() > 0:
        second = axes[weight.argmax()] / np.linalg.norm(axes[weight.argmax()])
    else:
        second = np.cross(first, [0, 0, 1] if abs(first[2]) < .9 else [1, 0, 0])
    second = second - first * (second @ first)
    second /= np.linalg.norm(second)
    m = np.array([first, second, np.cross(first, second)])
    p = co @ m.T
    lo, hi = p.min(0), p.max(0)
    corner = np.array([[(lo, hi)[i >> k & 1][k] for k in range(3)] for i in range(8)]) @ m
    faces = np.array([(0, 2, 3), (0, 3, 1), (4, 5, 7), (4, 7, 6), (0, 1, 5), (0, 5, 4), (2, 6, 7), (2, 7, 3), (0, 4, 6), (0, 6, 2), (1, 3, 7), (1, 7, 5)])
    return corner, faces, float(np.prod(hi - lo))


def outward(co, tri):
    """Turns a closed body so that its faces look outside."""
    a, b, c = (co[tri[:, i]] - co.mean(0) for i in range(3))
    return tri if np.einsum('ij,ij->i', a, np.cross(b, c)).sum() >= 0 else tri[:, ::-1]


def thin(co, tri, count, hull):
    """Convex hull or the mesh itself, thinned out to about count triangles."""
    me = bpy.data.meshes.new('thin')
    b = bmesh.new()
    verts = [b.verts.new(p) for p in co]
    if hull:
        made = bmesh.ops.convex_hull(b, input=verts)
        bmesh.ops.delete(b, geom=[v for v in b.verts if not v.link_faces], context='VERTS')
    else:
        for t in tri:
            try:
                b.faces.new([verts[i] for i in t])
            except ValueError:
                pass
        bmesh.ops.remove_doubles(b, verts=b.verts, dist=.002)
        bmesh.ops.recalc_face_normals(b, faces=b.faces)
    bmesh.ops.dissolve_limit(b, angle_limit=.09, verts=b.verts, edges=b.edges)
    bmesh.ops.triangulate(b, faces=b.faces)
    b.to_mesh(me)
    n = len(b.faces)
    b.free()
    if n > count:
        o = bpy.data.objects.new('thin', me)
        bpy.context.collection.objects.link(o)
        m = o.modifiers.new('Reduce', 'DECIMATE')
        m.ratio = count / n
        got = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(o)
        bpy.data.meshes.remove(me)
        me = got
    me.calc_loop_triangles()
    c = np.array([v.co for v in me.vertices], np.float64).reshape(-1, 3)
    t = np.array([q.vertices for q in me.loop_triangles], np.int32).reshape(-1, 3)
    bpy.data.meshes.remove(me)
    return c, t


def simpler(line, tolerance):
    """Douglas-Peucker on a list of points."""
    if len(line) < 3:
        return line
    a, b = line[0], line[-1]
    d = b - a
    n = np.linalg.norm(d)
    off = np.linalg.norm(line - a, axis=1) if n < 1e-9 else np.abs(d[0] * (line[:, 1] - a[1]) - d[1] * (line[:, 0] - a[0])) / n
    k = int(off.argmax())
    if off[k] <= tolerance:
        return np.array([a, b])
    return np.concatenate([simpler(line[:k + 1], tolerance)[:-1], simpler(line[k:], tolerance)])


def level(v):
    """Equal values become one number; rounding would tear them apart at its limits."""
    order = np.argsort(v)
    step = np.concatenate([[0], np.cumsum(np.diff(v[order]) > .004)])
    out = np.empty(len(v))
    out[order] = (np.bincount(step, v[order]) / np.bincount(step))[step]
    return out


def turned(co, tri):
    """Finds the axis and the profile of a round part; None for everything else."""
    centre = (co.min(0) + co.max(0)) / 2
    mean = co.mean(0)
    w, e = np.linalg.eigh(np.cov((co - mean).T))
    for k in (0, 2):                             # flat rings and long tubes
        other = [i for i in range(3) if i != k]
        if abs(w[other[0]] - w[other[1]]) > .06 * w[other].max():
            continue
        axis = e[:, k]
        d = co - mean
        z = d @ axis
        r = np.linalg.norm(d - z[:, None] * axis, axis=1)
        key = np.stack([level(r), level(z)], 1)
        nodes, index = np.unique(key, axis=0, return_inverse=True)
        index = index.ravel()
        if len(co) < 7 * len(nodes) * .8 or len(nodes) < 2:
            continue
        links = {}
        for t in index[tri]:
            for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
                if a != b:
                    links.setdefault(int(a), set()).add(int(b))
                    links.setdefault(int(b), set()).add(int(a))
        # The profile runs along the shortest links; diagonals of the quads join the same pairs.
        ends = [n for n in links if len(links[n]) == 1]
        start = ends[0] if ends else min(links, default=None)
        if start is None or any(len(v) > 2 for v in links.values()):
            continue
        line, last = [start], None
        while True:
            onward = [n for n in links[line[-1]] if n != last and (n not in line or n == start and len(line) > 2)]
            if not onward:
                break
            last = line[-1]
            line.append(onward[0])
            if onward[0] == start:
                break
        if len(set(line)) < len(links):
            continue
        return mean, axis, nodes[line]
    return None


def lathe(mean, axis, line, sides):
    side = np.cross(axis, [0, 0, 1] if abs(axis[2]) < .9 else [1, 0, 0])
    side /= np.linalg.norm(side)
    up = np.cross(axis, side)
    grow = 1 / np.sqrt(np.cos(np.pi / sides))
    verts, faces = [], []
    for r, z in line:
        for i in range(sides):
            a = 2 * np.pi * (i + .5) / sides
            verts.append(mean + axis * z + (side * np.cos(a) + up * np.sin(a)) * r * grow)
    for k in range(len(line) - 1):
        for i in range(sides):
            a, b, c, d = k * sides + i, k * sides + (i + 1) % sides, (k + 1) * sides + (i + 1) % sides, (k + 1) * sides + i
            if line[k][0] > .004:
                faces.append((a, b, c))
            if line[k + 1][0] > .004:
                faces.append((a, c, d))
    if np.abs(np.subtract(line[0], line[-1])).max() > .004:       # not a ring: both ends have a lid
        for k, turn in ((0, -1), (len(line) - 1, 1)):
            if line[k][0] > .004:
                faces += [(k * sides, k * sides + i, k * sides + i + 1)[::turn] for i in range(1, sides - 1)]
    return np.array(verts), np.array(faces)


def honest(co, tri, own, near):
    """Whether a simple body stays close to the part it stands for and does not close an opening."""
    if any(own.find_nearest(V(co[i]), 1.05 * near)[0] is None for i in np.unique(tri)):
        return False                             # no corner may stick out
    a, b, c = (co[tri[:, i]] for i in range(3))
    area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    good = smooth = total = 0
    for p, q, r, w in zip(a, b, c, area):
        n = V(np.cross(q - p, r - p)).normalized()
        for s, t in ((1 / 3, 1 / 3), (.12, .12), (.76, .12), (.12, .76), (.45, .45), (.45, .1), (.1, .45)):
            total += w
            spot, m, _, _ = own.find_nearest(V(p + (q - p) * s + (r - p) * t), near)
            if spot is not None:
                good += w
                smooth += w * (abs(m.dot(n)) > .6)
    return good > .93 * total and smooth > .80 * total      # splinters lie close to the part, but across it


def candidates(co, tri, squeeze, near):
    """Simple bodies for one part, the cheapest first."""
    co = co.astype(np.float64)
    size = np.linalg.norm(np.ptp(co, axis=0))
    if size < .05:
        return []
    b = box(co, tri)
    if not b:
        return []
    if size < .30:
        return [(b[0], outward(b[0], b[1]), True)]
    own, near = BVHTree.FromPolygons([tuple(c) for c in co.tolist()], tri.tolist()), min(near, .035 * size + .01)
    out = [(b[0], outward(b[0], b[1]), True)]
    for squash in {squeeze, 1}:                  # single cells are squeezed in depth, their round parts with them
        ring = turned(co / [squash, 1, 1], tri)
        if ring:
            break
    if ring:
        out = []
        mean, axis, line = ring
        for sides, off in ((6, .06), (8, .04), (12, .04), (16, .03)):
            if sides < 8 and size > .7 or sides > 8 and size < .9 or sides > 12 and size < 2.6:
                continue
            c, t = lathe(mean, axis, simpler(line, off), sides)
            c = c * [squash, 1, 1]
            if len(t):
                out.append((c, outward(c, t), True))
        good = [q for q in out if honest(q[0], q[1], own, near)]
        if good:
            return good
    counts = (12, 28, 60) if size < .9 else (14, 28, 60, 120) if size < 2.4 else (28, 60, 120, 240)
    for hull in (True, False):
        for count in counts:
            try:
                c, t = thin(co, tri, count, hull)
            except (RuntimeError, ValueError):
                continue
            if len(t) >= 4:
                out.append((c, outward(c, t) if hull else t, hull))
            if len(t) < count * .7:
                break
    out = [q for q in out if honest(q[0], q[1], own, near)]
    if len(tri) <= 160 and not any(len(q[1]) > .7 * len(tri) for q in out):
        out.append((co, tri, False))             # a railing, a cuff: simple already, thinned out it would only break
    return out


# Twelve directions round the building in three heights, as a player on the ground, on a hill and on a roof sees it.
VIEWS = [V((cos(k * pi / 6 + e) * cos(e), sin(k * pi / 6 + e) * cos(e), sin(e))) for e in (.04, .42, .95) for k in range(12)]


def seen(solid, glass, lo, hi, step):
    """Points of the building that are seen from outside, also through glass, with the number of the triangle (glass has negative ones)
    and their weight: what stands against the sky or the ground makes the outline and counts three times."""
    centre, r = (lo + hi) / 2, float(np.linalg.norm(hi - lo)) / 2 + .2
    points, index, weight = [], [], []
    for d in VIEWS:
        u = V((0, 0, 1)).cross(d).normalized()
        v = d.cross(u)
        n = int(r / step)
        hit, spots = np.zeros((2 * n + 3, 2 * n + 3), bool), []
        start = V(centre) + d * (r + 5)
        for i in range(-n, n + 1):
            for j in range(-n, n + 1):
                o = start + u * (i * step) + v * (j * step)
                p, _, t, far = solid.ray_cast(o, -d)
                if t is not None:
                    points.append(p)
                    index.append(t)
                    spots.append((i + n + 1, j + n + 1))
                    hit[spots[-1]] = True
                if glass:
                    way = 0
                    for _ in range(3):           # panes behind panes
                        p, _, t, more = glass.ray_cast(o - d * way, -d)
                        way += (more or 0) + .06
                        if t is None or far is not None and way > far + .06:
                            break
                        points.append(p)
                        index.append(-1 - t)
                        spots.append((i + n + 1, j + n + 1))
                        hit[spots[-1]] = True
        weight += [1 if hit[i - 1, j] and hit[i + 1, j] and hit[i, j - 1] and hit[i, j + 1] else 3 for i, j in spots]
    return np.array(points), np.array(index), np.array(weight, float)


def inside(tree, p):
    n, d = 0, V((.31, .17, .93))
    for _ in range(9):
        p, _, t, _ = tree.ray_cast(p, d)
        if t is None:
            break
        p, n = p + d * 1e-4, n + 1
    return n % 2 == 1


def covers(co, tri, closed, points, lamps, near):
    """Which points lie on the body or close to it, how far the seen surface lies in front of a closed body,
    and how much of what is seen today it would swallow: 0 is good enough."""
    lo, hi = co.min(0) - near, co.max(0) + near
    rows = np.flatnonzero(((points > lo) & (points < hi)).all(1))
    if not len(rows):
        return None, 0, 1
    tree = BVHTree.FromPolygons([tuple(c) for c in co], [tuple(int(i) for i in t) for t in tri])
    good, front, hidden, dark = [], [], 0, 0
    for i in rows:
        p = V(points[i])
        q, n, _, d = tree.find_nearest(p)
        out = (p - q).dot(n)                     # positive in front of the body
        if d < near:
            if not lamps[i]:
                front.append(out)
            if out < .035:
                good.append(i)
        if out < -.012 and inside(tree, p):
            hidden += closed and out < -1.3 * near
            dark += lamps[i]
    lost = hidden / max(1, len(good) + hidden)
    bad = lost + dark / max(1, len(good) + dark) if lost > .06 or dark > 3 + .02 * len(good) else 0
    return np.array(good, np.int64), float(np.quantile(front, .6)) if closed and front else 0, bad


def grown(co, tri, by):
    """The closed body with every face moved outwards."""
    a, b, c = (co[tri[:, i]] for i in range(3))
    n = np.cross(b - a, c - a)
    n /= np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]
    out = co.copy()
    for i in range(len(co)):
        m = n[(tri == i).any(1)]
        if len(m):
            out[i] += np.linalg.lstsq(m, np.full(len(m), by), rcond=.2)[0]
    return out


def open_faces(bodies, tree):
    """Drops the triangles that are hidden from every side."""
    out = []
    for co, tri, tag in bodies:
        keep = []
        for t in tri:
            a, b, c = (V(co[i]) for i in t)
            n = (b - a).cross(c - a)
            if n.length < 1e-7:
                continue
            n.normalize()
            k = min(9, max(2, ceil(max((b - a).length, (c - b).length, (a - c).length) / .22)))      # a long face may only show between two rings
            spots = [a + (b - a) * (i + .33) / k + (c - a) * (j + .33) / k for i in range(k) for j in range(k - i)]
            if any(tree.ray_cast(q + n * .03, d)[0] is None for d in VIEWS if d.dot(n) > .02 for q in spots):
                keep.append(t)
        if keep:
            out.append((co, np.array(keep), tag))
    return out


def choose(made, weight, limit):
    """Greedy cover: most newly covered points per triangle first. A lamp counts more, at night it is all that is left.
    A finer body of the same part takes the place of the rougher one, two of them would flicker through each other."""
    by, chosen, spent = np.zeros(len(weight), int), {}, 0     # by: how many chosen bodies stand for a point

    def worth(k):
        (_, t), rows, tag, part = made[k]
        gain = weight[rows][by[rows] == 0].sum()
        if part in chosen:                       # what only the rougher body showed is lost again
            last = np.setdiff1d(made[chosen[part]][1], rows)
            gain -= weight[last][by[last] == 1].sum()
        return gain * (7 if tag[0] and not clear(tag[0]) else 1) / (len(t) * .6 + 4)
    heap = [(-worth(k), k) for k in range(len(made))]
    heapq.heapify(heap)
    while heap:
        _, k = heapq.heappop(heap)
        now = worth(k)
        if now < .05:
            continue
        if heap and now < -heap[0][0] - 1e-9:
            heapq.heappush(heap, (-now, k))
            continue
        (_, t), rows, _, part = made[k]
        old = chosen.get(part)
        more = len(t) - (0 if old is None else len(made[old][0][1]))
        if spent + more > limit:
            continue
        if old is not None:
            by[made[old][1]] -= 1
        by[rows] += 1
        chosen[part] = k
        spent += more
    return [(*made[k][0], made[k][2]) for k in chosen.values()], by == 0


def band(co, tri):
    """A ring that is much wider than high."""
    ring = turned(co, tri)
    return ring is not None and np.ptp(ring[2][:, 1]) < .6 * ring[2][:, 0].max()


def cuffs(parts, tags, names):
    """The three discs of a red joint become one part: far away they are one cuff, and a single disc left over looks like a splinter."""
    out, joints = [], []
    for (c, t), tag, name in zip(parts, tags, names):
        middle = c.mean(0)
        joint = next((j for j in joints if np.linalg.norm(j[0] - middle) < .30), None) if name == 'Rib insulator' else None
        if joint is None:
            out.append([[c], [t], tag, name])
            if name == 'Rib insulator':
                joints.append((middle, out[-1]))
        else:
            joint[1][1].append(t + sum(len(q) for q in joint[1][0]))
            joint[1][0].append(c)
    return [(np.concatenate(c), np.concatenate(t)) for c, t, _, _ in out], [q[2] for q in out], [q[3] for q in out]


def build(body, extras, name, budget, squeeze, root=None, small=False):
    """body: near model before it is thinned out; extras: its lamps and glass. Returns a list of far objects.
    Only the shapes are chosen here; paint() bakes the picture once the near model has its own."""
    sources = [(body, None)] + [(o, o.data.materials[0]) for o in extras]
    parts, tags, names = [], [], []
    for o, material in sources:
        for k, (co, tri, spot) in pieces(o).items():
            names.append(NAMES[k])
            parts.append((co, tri))
            tags.append((material, spot))
    parts, tags, names = cuffs(parts, tags, names)
    co = np.concatenate([c for c, _ in parts])
    shift = np.cumsum([0] + [len(c) for c, _ in parts])
    tri = np.concatenate([t + s for (_, t), s in zip(parts, shift)])
    who = np.repeat(np.arange(len(parts)), [len(t) for _, t in parts])
    pane = np.array([m is not None and clear(m) for m, _ in tags])[who]
    corners = [tuple(c) for c in co.tolist()]
    solid = BVHTree.FromPolygons(corners, tri[~pane].tolist())
    glass = BVHTree.FromPolygons(corners, tri[pane].tolist()) if pane.any() else None
    lo, hi = co.min(0), co.max(0)
    lo[2] = max(lo[2], -.1)
    points, index, weight = seen(solid, glass, lo, hi, max(.10, float(np.linalg.norm(hi - lo)) / 64))
    near = .03 if small else .020 + .0055 * float(np.linalg.norm(hi - lo))      # about two pixels at the switching distance
    owner = np.where(index >= 0, who[~pane][np.maximum(index, 0)], who[pane][np.maximum(-1 - index, 0)] if pane.any() else 0)
    glowing = np.array([m is not None and not clear(m) for m, _ in tags])
    more = []                                    # strips of light are thinner than the grid of rays: look out from them
    for k in np.flatnonzero(glowing & (np.bincount(owner, minlength=len(parts)) < 6)):
        a, b, c = (parts[k][0][parts[k][1][:, i]] for i in range(3))
        n = np.cross(b - a, c - a)
        for i in np.argsort(-np.linalg.norm(n, axis=1))[:8]:
            q, m = V((a[i] + b[i] + c[i]) / 3), V(n[i])
            if m.length > 1e-9 and any(solid.ray_cast(q + d * .01, d)[0] is None for d in VIEWS if d.dot(m) > 0):
                more.append((q, k))
    if more:
        points, owner = np.concatenate([points, [q for q, _ in more]]), np.concatenate([owner, [k for _, k in more]])
        index = np.concatenate([index, np.zeros(len(more), index.dtype)])
        weight = np.concatenate([weight, np.ones(len(more))])
    hits = np.bincount(owner, minlength=len(parts))
    lamps, behind = glowing[owner], index < 0
    made = []
    for k, ((c, t), (material, spot)) in enumerate(zip(parts, tags)):
        if hits[k] < 2 or glowing[k] and np.ptp(c, axis=0).max() < .12 and hits[k] < .01 * hits[glowing].sum():      # a pilot light would float without its thin mast
            continue
        shine = lamps if not glowing[k] else np.zeros(len(points), bool)
        mine = np.flatnonzero(behind == bool(material is not None and clear(material)))      # glass only stands for glass
        found = []
        for shape, faces, closed in candidates(c, t, squeeze, near):
            rows, front, bad = covers(shape, faces, closed, points[mine], shine[mine], near)
            if glowing[k] and not small and np.ptp(c, axis=0).min() < .12:      # thin strips of light would vanish behind covers
                shape = grown(shape, faces, .014 if np.ptp(c, axis=0).max() > .2 else .005)
            elif glowing[k] and not small and band(c, t):      # a band of light on a drum of another number of corners
                shape = grown(shape, faces, .045)
            if front > .012 and material is None and not bad:         # the covers of a housing: its core grows until it stands for them
                bigger = grown(shape, faces, front)
                more, _, worse = covers(bigger, faces, closed, points[mine], shine[mine], near)
                if more is not None and not worse:
                    shape, rows = bigger, more
            if rows is not None:
                rows = rows[lamps[mine][rows] == glowing[k]]          # a housing does not stand for its lamps
                if len(rows):
                    found.append((bad, ((shape, faces), mine[rows], (material, spot, names[k]), k)))
        good = [m for bad, m in found if not bad]
        if not good and found:                   # better a rough body than a hole
            bad, m = min(found, key=lambda f: f[0])
            good = [m] if bad < .5 else []
        made += good
    limit = budget * 1.5
    for _ in range(3):                           # hidden faces are only known afterwards, so the budget is filled in rounds
        chosen, free = choose(made, weight, limit)
        left = free.mean()
        c = np.concatenate([q[0] for q in chosen])
        s = np.cumsum([0] + [len(q[0]) for q in chosen])
        solid = [i for i, q in enumerate(chosen) if not (q[2][0] and clear(q[2][0]))]
        whole = BVHTree.FromPolygons([tuple(p) for p in c.tolist()], np.concatenate([chosen[i][1] + s[i] for i in solid]).tolist())
        bodies = open_faces(chosen, whole)
        if root:                                 # the foundation is simple already
            bodies.append((*root, (None, None, 'Foundation')))
        count = sum(len(t) for _, t, _ in bodies)
        if budget * .9 < count <= budget or count < budget and left < .004:
            break
        limit *= .97 * budget / count
    print('FAR', name, 'parts', len(parts), 'chosen', len(bodies), 'triangles', count, 'uncovered %.3f' % left, flush=True)
    open_ = {}
    for k, n in zip(*np.unique(owner[free], return_counts=True)):
        open_[names[k]] = open_.get(names[k], 0) + int(n)
    cost = {}
    for _, t, tag in chosen:
        cost[tag[2]] = cost.get(tag[2], 0) + len(t)
    top = lambda d, n: ', '.join(f'{k} {v}' for k, v in sorted(d.items(), key=lambda q: -q[1])[:n])
    print('FAR open:', top(open_, 9), '| cost:', top(cost, 12), flush=True)
    out = []
    for material in [None] + [o.data.materials[0] for o in extras]:
        mine = [b for b in bodies if b[2][0] is material]
        if not mine:
            continue
        verts, faces, uvs = [], [], []
        for c, t, (_, spot, _) in mine:
            faces += (t + len(verts)).tolist()
            verts += c.tolist()
            uvs += [spot] * (3 * len(t))
        me = bpy.data.meshes.new(name + '_Far')
        me.from_pydata(verts, [], faces)
        o = bpy.data.objects.new(name + '_Far' + ('' if material is None else '_Glass' if clear(material) else '_Lamp'), me)
        bpy.context.collection.objects.link(o)
        if material is not None:
            uv = me.uv_layers.new(name='Atlas')
            uv.data.foreach_set('uv', [q for p in uvs for q in p])
            me.materials.append(material)
        out.append(o)
    return out


def clear(material):
    return material.surface_render_method == 'BLENDED'


def paint(parts, near, name, base):
    """Bakes colour and surface of the finished near model onto the far one. Its lamps join it, so that the game draws both in
    one call; glass stays on its own. Returns what is left."""
    far, lamp = parts[0], next((o for o in parts if o.name.endswith('_Lamp')), None)
    me = far.data
    me.materials.clear()
    bpy.ops.object.select_all(action='DESELECT')
    far.select_set(True)
    bpy.context.view_layer.objects.active = far
    me.uv_layers.new(name='Atlas')
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.1, island_margin=.004)
    bpy.ops.object.mode_set(mode='OBJECT')
    colours, power = {}, 0
    if lamp:
        nodes = lamp.data.materials[0].node_tree.nodes
        colours = {k: strip_row(n.image) for n in nodes if n.type == 'TEX_IMAGE' for k in ('color', 'glow') if '_' + k in n.image.name}
        colours['orm'] = np.tile((1, .5, 0, 1), (64, 1))
        power = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED').inputs['Emission Strength'].default_value if 'glow' in colours else 0
        for q in me.uv_layers['Atlas'].data:
            q.uv.y *= 1 - 1.25 * BAND
        for q in lamp.data.uv_layers['Atlas'].data:
            q.uv.y = 1 - BAND / 2
    scene = bpy.context.scene
    own = near.data.materials[0]
    textures = [n for n in own.node_tree.nodes if n.type == 'TEX_IMAGE']
    pictures = {k: next(n.image for n in textures if '_' + k in n.image.name.lower()) for k in ('color', 'orm')}
    maps = {}
    scene.cycles.samples = 12
    scene.render.bake.margin = 4
    near.select_set(True)
    for kind, picture in pictures.items():
        source = bpy.data.materials.new('Source ' + kind)
        source.use_nodes = True
        nodes, links = source.node_tree.nodes, source.node_tree.links
        nodes.clear()
        out, light, image = nodes.new('ShaderNodeOutputMaterial'), nodes.new('ShaderNodeEmission'), nodes.new('ShaderNodeTexImage')
        image.image = picture
        links.new(image.outputs[0], light.inputs[0])
        links.new(light.outputs[0], out.inputs[0])
        near.data.materials[0] = source
        target = bpy.data.images.new(f'{name}_far_{kind}', TEXTURE, TEXTURE, alpha=True)
        target.generated_color = (0, 0, 0, 0)
        if kind == 'orm':
            target.colorspace_settings.name = 'Non-Color'
        holder = bpy.data.materials.new('Target ' + kind)
        holder.use_nodes = True
        node = holder.node_tree.nodes.new('ShaderNodeTexImage')
        node.image = target
        holder.node_tree.nodes.active = node
        me.materials.clear()
        me.materials.append(holder)
        bpy.ops.object.bake(type='EMIT', use_selected_to_active=True, cage_extrusion=.14, max_ray_distance=.50, use_clear=True, margin=0)
        fill(target)
        if lamp:
            swatches(target, colours[kind])
        maps[kind] = base.store(target, f'{name.lower()}_far_{kind}')
    near.data.materials[0] = own
    me.materials.clear()
    maps['normal'] = maps['orm']
    m = base.textured(name + '_Far', maps)
    s = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
    for link in list(s.inputs['Normal'].links):
        m.node_tree.links.remove(link)
    if power:
        t = m.node_tree.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.new(name + '_far_glow', 64, 64)
        swatches(t.image, colours['glow'])
        t.image.file_format = 'PNG'
        t.image.pack()
        m.node_tree.links.new(t.outputs[0], s.inputs['Emission Color'])
        s.inputs['Emission Strength'].default_value = power
    me.materials.append(m)
    bpy.ops.object.select_all(action='DESELECT')
    far.select_set(True)
    if lamp:
        lamp.data.materials[0] = m
        lamp.select_set(True)
        bpy.ops.object.join()
    bpy.ops.object.shade_smooth_by_angle(angle=.75)
    return [o for o in parts if o is not lamp]


def strip_row(image):
    a = np.empty(len(image.pixels), np.float32)
    image.pixels.foreach_get(a)
    return a.reshape(image.size[1], -1, 4)[0]


def swatches(image, colours):
    w, h = image.size
    a = np.empty(w * h * 4, np.float32)
    image.pixels.foreach_get(a)
    a = a.reshape(h, w, 4)
    a[h - round(h * BAND):] = colours[np.arange(w) * len(colours) // w]
    a[..., 3] = 1
    image.pixels.foreach_set(a.ravel())


def fill(image):
    """Where no ray found the near model the picture takes over the neighbouring colours, so no black spots remain."""
    w, h = image.size
    a = np.empty(w * h * 4, np.float32)
    image.pixels.foreach_get(a)
    a = a.reshape(h, w, 4)
    known = a[..., 3] > .5
    color = np.where(known[..., None], a[..., :3], 0)
    level = [(color, known.astype(np.float32))]
    while level[-1][0].shape[0] > 1:
        c, k = level[-1]
        q = c.shape[0] // 2
        c, k = c.reshape(q, 2, q, 2, 3).sum((1, 3)), k.reshape(q, 2, q, 2).sum((1, 3))
        level.append((c, k))
    result = level[-1][0] / max(level[-1][1].max(), 1e-6)
    for c, k in reversed(level[:-1]):
        result = result.repeat(2, 0).repeat(2, 1)
        result = np.where(k[..., None] > 0, c / np.maximum(k[..., None], 1e-6), result)
    a[..., :3], a[..., 3] = result, 1
    image.pixels.foreach_set(a.ravel())
    return image
