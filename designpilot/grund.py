"""Foundation of a building, laid down in layers of molten rock from the site: it follows the outline of the machines instead of the
square cell, reaches 1.3 m into the ground so that no gap opens on a slope, and is nailed down with earth rods.

Everything here is in the coordinates of the export: the ground lies at z = 0, the cell grid along x and y."""
from math import cos, pi, sin

import numpy as np
from mathutils import Vector as V
from mathutils.geometry import delaunay_2d_cdt

STEP, TOP, DEEP = .25, .06, -1.3
Z = V((0, 0, 1))
# Height, how far out, how uneven: a low apron runs out into the ground without an edge; on a slope the printed layers below it show.
LAYERS = [(TOP, -.10, 0), (TOP - .02, .02, .02), (-.02, .27, .07), (-.12, .36, .05), (-.13, .41, .03), (-.34, .44, .03), (-.35, .49, .03), (DEEP, .62, .08)]


def standing(objects, half, low, high):
    """Grid of the places where something stands between the heights low and high."""
    n = round(2 * half / STEP)
    grid = np.zeros((n, n), bool)
    for o in objects:
        me = o.data
        me.calc_loop_triangles()
        co = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get('co', co)
        tri = np.empty(len(me.loop_triangles) * 3, np.int32)
        me.loop_triangles.foreach_get('vertices', tri)
        p = co.reshape(-1, 3)[tri].reshape(-1, 3, 3)
        p = p[(p[:, :, 2].min(1) < high) & (p[:, :, 2].max(1) > low)]
        long = np.linalg.norm(p - np.roll(p, 1, 1), axis=2).max(1)
        for count in (1, 4, 12, 40, 100):       # sample every triangle finely enough for the grid
            some = p[(long / .12 <= count) & (long / .12 > (0 if count == 1 else {4: 1, 12: 4, 40: 12, 100: 40}[count]))]
            if not len(some):
                continue
            u, v = np.meshgrid(np.linspace(0, 1, count + 1), np.linspace(0, 1, count + 1))
            keep = u + v <= 1.0001
            u, v = u[keep][:, None, None], v[keep][:, None, None]
            q = (some[None, :, 0] * (1 - u - v) + some[None, :, 1] * u + some[None, :, 2] * v).reshape(-1, 3)
            q = q[(q[:, 2] < high) & (q[:, 2] > low)]
            i = np.floor((q[:, :2] + half) / STEP).astype(int)
            i = i[((i >= 0) & (i < n)).all(1)]
            grid[i[:, 0], i[:, 1]] = True
    return grid


def spread(g, n=1):
    for _ in range(n):
        for axis in (0, 1):
            g = g | np.roll(np.pad(g, 1), 1, axis)[1:-1, 1:-1] | np.roll(np.pad(g, 1), -1, axis)[1:-1, 1:-1]
    return g


def loops(grid, half):
    """Outlines of the filled fields, anticlockwise, holes clockwise."""
    n, m = grid.shape
    full = lambda i, j: 0 <= i < n and 0 <= j < m and grid[i, j]
    after = {}
    for i, j in zip(*np.nonzero(grid)):
        for a, b, open_ in (((i, j), (i + 1, j), not full(i, j - 1)), ((i + 1, j), (i + 1, j + 1), not full(i + 1, j)),
                            ((i + 1, j + 1), (i, j + 1), not full(i, j + 1)), ((i, j + 1), (i, j), not full(i - 1, j))):
            if open_:
                after.setdefault(a, []).append(b)
    out = []
    while after:
        start = next(iter(after))
        line, at, way = [start], start, None
        while True:
            options = after[at]
            # Where two fields touch at a corner the outline turns left and stays with its own field.
            k = 0 if len(options) == 1 or way is None else max(range(len(options)), key=lambda k: way[0] * (options[k][1] - at[1]) - way[1] * (options[k][0] - at[0]))
            to = options.pop(k)
            if not options:
                del after[at]
            way, at = (to[0] - at[0], to[1] - at[1]), to
            if at == start:
                break
            line.append(at)
        corner = [p for a, p, b in zip([line[-1], *line], line, [*line[1:], line[0]]) if (p[0] - a[0]) * (b[1] - p[1]) != (p[1] - a[1]) * (b[0] - p[0])]
        out.append([V((x * STEP - half, y * STEP - half)) for x, y in corner])
    return out


def cut(line, size=.42):
    """Chamfers every corner."""
    out = []
    for a, p, b in zip([line[-1], *line], line, [*line[1:], line[0]]):
        s = min(size, (a - p).length * .5, (b - p).length * .5)
        out += [p + (a - p).normalized() * s, p + (b - p).normalized() * s]
    return [p for p, q in zip(out, [out[-1], *out]) if (p - q).length > .02]


def coarse(line, tolerance=.16):
    """Leaves out the corners that hardly change the outline."""
    line = list(line)
    while len(line) > 4:
        off = [abs((b - a).cross(p - a)[2] if len(a) == 3 else (b - a).x * (p - a).y - (b - a).y * (p - a).x) / max(1e-6, (b - a).length) for a, p, b in zip([line[-1], *line], line, [*line[1:], line[0]])]
        k = min(range(len(line)), key=off.__getitem__)
        if off[k] > tolerance:
            break
        del line[k]
    return line


def area(line):
    return sum(a.x * b.y - a.y * b.x for a, b in zip(line, [*line[1:], line[0]])) / 2


def offset(line, d):
    """Moves an outline outwards; holes shrink."""
    out = []
    for a, p, b in zip([line[-1], *line], line, [*line[1:], line[0]]):
        u, v = (p - a).normalized(), (b - p).normalized()
        n = V((u.y, -u.x)) + V((v.y, -v.x))
        out.append(p + n / max(.6, n.length_squared / 2) * d)
    return out


def solid(outlines, rings):
    """Cap and flanks: rings is a list of (height, how far out, noise)."""
    verts, faces = [], []
    for line, noise in outlines:
        base = len(verts)
        for k, (z, d, rough) in enumerate(rings):
            for i, p in enumerate(offset(line, d)):
                j = noise[i] * rough
                verts.append(V((p.x + j[0], p.y + j[1], z + j[2])))
        n = len(line)
        for k in range(len(rings) - 1):
            for i in range(n):
                a, b = base + k * n + i, base + k * n + (i + 1) % n
                faces.append((a, a + n, b + n, b))
    # Cap: every triangle between the outlines whose middle lies inside; tessellate_polygon put plates over open tracks.
    where, edges, starts, start, size = [], [], [], 0, 0
    for line, _ in outlines:
        n = len(line)
        starts.append(start)
        edges += [(len(where) + i, len(where) + (i + 1) % n) for i in range(n)]
        where += range(start, start + n)
        start += n * len(rings)
    flat = [verts[i].xy for i in where]
    points, _, cap, origin, _, _ = delaunay_2d_cdt(flat, edges, [], 0, 1e-5)
    for k in range(len(points)):
        if not origin[k]:                           # two outlines cross here
            verts.append(V((*points[k], rings[0][0])))
    extra = iter(range(len(verts) - sum(not o for o in origin), len(verts)))
    index = [where[o[0]] if o else next(extra) for o in origin]
    for t in cap:
        m = sum((points[i] for i in t), V((0, 0))) / 3
        if sum((flat[a].y > m.y) != (flat[b].y > m.y) and m.x < flat[a].x + (m.y - flat[a].y) / (flat[b].y - flat[a].y) * (flat[b].x - flat[a].x) for a, b in edges) % 2:
            faces.append(tuple(index[i] for i in t))
            size += (points[t[1]] - points[t[0]]).cross(points[t[2]] - points[t[0]]) / 2
    want = sum(area([verts[start + i] for i in range(len(line))]) for start, (line, _) in zip(starts, outlines))
    assert abs(size - want) < .3, f'cap of the foundation covers {size:.1f} instead of {want:.1f} square metres'
    return verts, faces


def build(objects, cells, kit, seed):
    """Makes the foundation from kit parts and returns the plain body for the distant model."""
    half = 2 * cells
    r = np.random.default_rng(seed)
    g = standing(objects, half, -.09, .30)
    g = spread(g)
    big = np.pad(g, 5)
    g = ~spread(~spread(big, 2), 2)[5:-5, 5:-5]    # gaps narrower than one metre are cast over, wider ones stay open ground
    lines = []
    for line in loops(g, half):
        a = area(line)
        if a > .20 or a < -1.6:                     # small holes are filled
            lines.append(line)
    edge = half - .06
    shaped = []
    for line in lines:
        line = [V((min(edge, max(-edge, p.x)), min(edge, max(-edge, p.y)))) for p in cut(line)]
        shaped.append(line)
    fine = []
    for line in shaped:                             # long edges get more points, so that the flank is not a ruler
        more = []
        for a, b in zip(line, [*line[1:], line[0]]):
            k = max(1, round((b - a).length / 1.7))
            more += [a.lerp(b, i / k) for i in range(k)]
        fine.append((more, r.uniform(-1, 1, (len(more), 3))))
    plain = [(line, np.zeros((len(line), 3))) for line in (coarse(q, .09) for q in shaped) if abs(area(line)) > .5]
    verts, faces = solid(fine, LAYERS)
    kit.mesh('Cast foundation', verts, faces, 'Cast')
    rods(objects, shaped, half, kit)
    spatter(shaped, half, kit, r)
    c, f = solid(plain, [(TOP, .02, 0), (-.02, .31, 0), (-.22, .45, 0), (DEEP, .60, 0)])
    tri = [t for q in f for t in ([q] if len(q) == 3 else [(q[0], q[1], q[2]), (q[0], q[2], q[3])])]
    return np.array([tuple(p) for p in c]), np.array(tri)


def spatter(outlines, half, kit, r):
    """Lumps of cooled melt along the edge, half sunk in: the ground does not end at a clean line."""
    for line in outlines:
        if area(line) < 1.2:
            continue
        rim = offset(line, .24)
        for a, b in zip(rim, [*rim[1:], rim[0]]):
            for k in range(round((b - a).length / .85)):
                p = a.lerp(b, r.uniform()) + V((r.uniform(-.10, .10), r.uniform(-.10, .10)))
                if min(abs((c + half) % 4 - 2) for c in p) < .85 and max(abs(p.x), abs(p.y)) > half - .9:
                    continue                    # belts and pipes come in here
                size, turn = r.uniform(.10, .24), r.uniform(0, 2 * pi)
                n = int(r.integers(5, 7))
                low = [V((p.x + cos(turn + i * 2 * pi / n) * size * r.uniform(.9, 1.5), p.y + sin(turn + i * 2 * pi / n) * size * r.uniform(.9, 1.5), -.40)) for i in range(n)]
                top = V((p.x, p.y, size * r.uniform(.45, .95)))
                mid = [V((*(q.lerp(top, r.uniform(.30, .45))).xy, size * r.uniform(.15, .40))) for q in low]
                faces = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [(n + i, n + (i + 1) % n, 2 * n) for i in range(n)]
                kit.mesh('Spatter', [*low, *mid, top], faces, 'Cast')


def rods(objects, outlines, half, kit):
    """Earth rods with a red insulator at the free corners: they hold the building and carry off the current of the daily pulse."""
    busy = spread(standing(objects, half, .02, 1.7))
    n = len(busy)
    spots = []
    for line in outlines:
        if area(line) < 1.2:
            continue
        for p in offset(line, -.20):
            i, j = (int((c + half) / STEP) for c in p)
            free = 0 <= i < n and 0 <= j < n and not busy[i, j]
            beside = min(abs((c + half) % 4 - 2) for c in p) > .75        # out of the way of belts and pipes
            if free and beside and all((p - q).length > 1.5 for q in spots):
                spots.append(p)
    spots.sort(key=lambda p: -max(abs(p.x), abs(p.y)) - .1 * p.length)
    for p in spots[:3 + 2 * round(half / 2)]:
        d = V((p.x, p.y, 0)).normalized()
        lean = (Z * 1.0 - d * .16).normalized()     # driven in at a slant, away from the building
        q = V((p.x, p.y, TOP))
        kit.box('Rod plate', q + Z * .02, (.30, .30, .05), 'Graphite', .012)
        kit.cyl('Earth rod', q - lean * .05, q + lean * .50, .040, 'Machined_Steel', sides=10, bevel=0)
        kit.cyl('Rod insulator', q + lean * .10, q + lean * .30, .085, 'Accent', sides=12, bevel=.010)
        kit.cyl('Rod head', q + lean * .42, q + lean * .52, .070, 'Graphite', sides=8, bevel=.008)
