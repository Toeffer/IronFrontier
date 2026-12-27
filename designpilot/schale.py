"""Shapes of the second round (GEBAEUDE_VISION.md): open ribs with a ceramic skin over a dark core, red insulators where a ring would close,
stepped bases of molten rock, and the motions that go with them. Everything in lab coordinates, on top of teile.py."""
from math import acos, atan2, ceil, degrees

import bpy

import bewegung
import teile as T
from bewegung import TURN, eased, there_and_back
from teile import *

G = .77                                        # height of the ground of the game
older = T.finishes


def finishes():
    older()
    f, M = base.finish, kit.M
    M['Ceramic'] = f('Ceramic', (.70, .69, .655), 0, .34, 'plain', .0005, 0, .75)
    for name, color in (('Straw_Heat', (.56, .43, .17)), ('Bronze_Heat', (.42, .19, .07)), ('Purple_Heat', (.24, .07, .17)), ('Blue_Heat', (.06, .12, .27))):
        M[name] = f(name, color, 1.0, .30, 'steel', .0006, 0, .4)
    M['Teal_Light'] = base.lamp('Teal_Light', (.05, .75, .65), .9)
    M['Water_Mark'] = base.lamp('Water_Mark', (.03, .45, .85), .5)
    M['Foil_Copper'] = f('Foil_Copper', (.62, .27, .13), 1.0, .22, 'steel', .0002, 0, .2)
    M['Silicon'] = f('Silicon', (.25, .31, .42), 1.0, .13, 'steel', .0001, 0, .10)
    for name, color in (('Wafer_Gold', (.80, .56, .20)), ('Wafer_Violet', (.42, .16, .52)), ('Wafer_Blue', (.10, .30, .62))):
        M[name] = f(name, color, 1.0, .12, 'steel', .0001, 0, .05)
    M['Web'] = f('Web', (.020, .200, .095), 0, .36, 'plain', .0004, 0, .2)
    boards(M['Web'])


BOARD = (1.10, .94)                             # width and height of one circuit board on the web


def boards(m):
    """Prints circuit boards on a material: a web moved by one board looks the same again."""
    n = base.Nodes(m.node_tree)
    shader, value = base.PASSES[m][0]['color']
    xyz = m.node_tree.nodes.new('ShaderNodeSeparateXYZ')
    n.put(xyz.inputs[0], m.node_tree.nodes.new('ShaderNodeNewGeometry').outputs['Position'])
    u, v = (n.math('FRACT', n.add(n.mul(xyz.outputs[i], 1 / size), 7.5)) for i, size in ((0, BOARD[0]), (2, BOARD[1])))

    def area(u0, u1, v0, v1):
        parts = [n.math('GREATER_THAN', u, u0), n.math('LESS_THAN', u, u1), n.math('GREATER_THAN', v, v0), n.math('LESS_THAN', v, v1)]
        return n.mul(n.mul(parts[0], parts[1]), n.mul(parts[2], parts[3]))
    dark, gold, steel = (.010, .010, .012), (.78, .48, .10), (.58, .57, .55)
    print_ = [(area(0, 1, 0, 1), (.42, .17, .075)), (area(.025, .975, .03, .97), (.018, .200, .095))]                                   # green boards on a copper web
    print_ += [(area(.10, .90, .07, .12), gold), (area(.10, .13, .12, .88), gold), (area(.13, .70, .85, .88), gold), (area(.36, .39, .60, .85), gold), (area(.50, .52, .12, .40), gold), (area(.58, .60, .12, .40), gold)]   # contacts and conductors
    print_ += [(area(.24, .50, .40, .68), dark), (area(.62, .88, .20, .30), dark), (area(.70, .84, .44, .62), steel), (area(.74, .90, .72, .90), dark)]     # chips
    for box_, color in print_:
        value = n.mix(box_, value, color)
    base.PASSES[m][0]['color'] = (shader, value)


g.finishes = finishes
HEAT = ('Straw_Heat', 'Bronze_Heat', 'Purple_Heat', 'Blue_Heat')


# ---------------------------------------------------------------- lofts and ribs
def curve(points, count=48):
    """Smooth line through the points, evenly spaced."""
    p = [V(q) for q in points]
    if len(p) == 2:
        return [p[0].lerp(p[1], i / count) for i in range(count + 1)]
    p = [p[0] * 2 - p[1], *p, p[-1] * 2 - p[-2]]
    fine = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for i in range(24):
            t = i / 24
            fine.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    fine.append(p[-2])
    way = [0]
    for a, b in zip(fine, fine[1:]):
        way.append(way[-1] + (b - a).length)
    out, k = [], 0
    for i in range(count + 1):
        w = way[-1] * i / count
        while k < len(way) - 2 and way[k + 1] < w:
            k += 1
        out.append(fine[k].lerp(fine[k + 1], (w - way[k]) / max(1e-9, way[k + 1] - way[k])))
    return out


def arc_points(c, R, a0, a1, u=X, v=Z, count=48):
    c, u, v = V(c), V(u), V(v)
    return [c + u * R * cos(radians(a0 + (a1 - a0) * i / count)) + v * R * sin(radians(a0 + (a1 - a0) * i / count)) for i in range(count + 1)]


class Line:
    """Line with a frame at every place s from 0 to 1: t along it, u across (width), n across (depth)."""

    def __init__(self, path, side):
        self.path, self.side = [V(p) for p in path], V(side)
        self.way = [0]
        for a, b in zip(self.path, self.path[1:]):
            self.way.append(self.way[-1] + (b - a).length)
        self.length = self.way[-1]

    def __call__(self, s):
        w, p = max(0, min(1, s)) * self.length, self.path
        k = next((i for i in range(len(p) - 1) if self.way[i + 1] >= w - 1e-9), len(p) - 2)
        q = p[k].lerp(p[k + 1], (w - self.way[k]) / max(1e-9, self.way[k + 1] - self.way[k]))
        a, b = p[max(0, k - 1)], p[min(len(p) - 1, k + 2)]
        t = (b - a).normalized()
        u = (self.side - t * self.side.dot(t)).normalized()
        return q, t, u, t.cross(u)


def loft(name, line, a, b, size, mat, cut=.26, end=.03, shift=0, angle=9):
    """Closed body along the line from a to b; size(s) gives width and depth."""
    turn, last = 0, None
    for i in range(13):
        t = line(a + (b - a) * i / 12)[1]
        turn, last = turn + (t.angle(last, 0) if last else 0), t
    k = max(1, ceil(degrees(turn) / angle))
    e = min(end / line.length, abs(b - a) * .2)
    stations = [(a, 1), (a + e, 0), *((a + (b - a) * i / k, 0) for i in range(1, k)), (b - e, 0), (b, 1)] if end else [(a + (b - a) * i / k, 0) for i in range(k + 1)]
    verts = []
    for s, small in stations:
        p, t, u, n = line(s)
        w, d = size(s)
        w, d = w - 2 * end * small, d - 2 * end * small
        verts += [p + n * shift + u * x + n * y for x, y in kit.cutrect(w, d, min(w, d) * cut)]
    m = len(stations)
    faces = [tuple(reversed(range(8))), tuple(range(8 * (m - 1), 8 * m))]
    faces += [(8 * i + j, 8 * i + (j + 1) % 8, 8 * i + 8 + (j + 1) % 8, 8 * i + 8 + j) for i in range(m - 1) for j in range(8)]
    middle, volume = sum(verts, V()) / len(verts), 0
    for f in faces:
        for i in range(1, len(f) - 1):
            volume += (verts[f[0]] - middle).dot((verts[f[i]] - middle).cross(verts[f[i + 1]] - middle))
    return kit.mesh(name, verts, faces if volume > 0 else [f[::-1] for f in faces], mat)


def rib(points, w, d, side=X, joints=(), red=(), skin='Ceramic', core='Graphite', gap=.055, cut=.26, bolts=True):
    """Bearing rib: dark core, ceramic skin in segments, red insulators at the joints named in red. w and d run from foot to tip."""
    line = Line(points, side)
    size = lambda k=1.0, plus=0: (lambda s: ((w[0] + (w[1] - w[0]) * s) * k + plus, (d[0] + (d[1] - d[0]) * s) * k + plus))
    loft('Rib core', line, 0, 1, size(.80), core, cut, 0)
    marks = [0, *joints, 1]
    g_ = gap / line.length
    for i, (a, b) in enumerate(zip(marks, marks[1:])):
        wide = lambda j: (2.6 if j in red else .5) * g_ if 0 < j < len(marks) - 1 else 0
        a_, b_ = a + wide(i), b - wide(i + 1)
        loft('Rib skin', line, a_, b_, size(), skin, cut)
        if i + 1 in red:
            for q in (-1, 0, 1):
                loft('Rib insulator', line, b + (q * 1.45 - .52) * g_, b + (q * 1.45 + .52) * g_, size(1.0, .05 if q else .11), 'Accent', cut, .012)
        if bolts and (b_ - a_) * line.length > .8:
            for s in (a_ + .16 / line.length, b_ - .16 / line.length):
                p, t, u, n = line(s)
                ww, dd = size()(s)
                for m, h, v in ((u, ww, n), (-u, ww, n), (n, dd, u), (-n, dd, u)):
                    o = dd if h is ww else ww
                    for q in (-1, 1):
                        lathe('Bolt recess', p + m * (h / 2 - .004) + v * q * o * .20, m, [(0, .026), (.0075, .026)], 'Black_Iron', 10)
    return line


def strip(line, a, b, off_u, off_n, mat='Cyan', w=.045, d=.022):
    """Thin line of light or a cable channel beside a line."""
    path = []
    for i in range(33):
        s = a + (b - a) * i / 32
        p, t, u, n = line(s)
        path.append(p + u * (off_u(s) if callable(off_u) else off_u) + n * (off_n(s) if callable(off_n) else off_n))
    return loft('Light line' if mat in ('Cyan', 'Status', 'Amber', 'Warm') else 'Channel', Line(path, line.side), 0, 1, lambda s: (w, d), mat, .2, 0, 0, 14)


def open_ring(c, R, a0, a1, w, d, u=X, v=Z, joints=(), red=(), **kw):
    """C-shaped rib; the opening gets a red end cap on both sides."""
    side = V(u).cross(V(v))
    line = rib(arc_points(c, R, a0, a1, u, v), (w, w), (d, d), side, joints, red, **kw)
    for s, k in ((0, -1), (1, 1)):
        p, t, uu, n = line(s)
        cap(p, t * k, max(w, d) / 2)
    return line


def cap(p, n, r):
    """Red insulator that ends an open ring."""
    p = V(p)
    lathe('Ring insulator', p - V(n) * .02, n, [(0, r * .80), (.05, r * 1.02), (.10, r * 1.02), (.12, r * .74), (.17, r * .74), (.19, r * .98), (.24, r * .98), (.26, r * .66), (.31, r * .60), (.35, r * .34)], 'Accent', 28)


def joint(p, side, r, w, ring='Status'):
    """Joint of two links: drum across the plane of motion with red caps."""
    p, side = V(p), V(side)
    lathe('Joint', p - side * w, side, [(0, r - .06), (.05, r), (2 * w - .05, r), (2 * w, r - .06)], 'Graphite', 40)
    for s in (-1, 1):
        lathe('Joint cap', p + side * s * w, side * s, [(0, r - .05), (.04, r - .06), (.055, r * .55), (.09, r * .50), (.10, r * .30)], 'Accent', 36)
        if ring:
            torus('Joint light', p + side * s * (w + .016), side, r - .045, .011, ring, 32, 5)


def socle(c, r, h, layers=3, grow=.16, sides=11, mat='Cast'):
    """Ground of the planet that rises into the building: melted and laid down in layers."""
    c, q = V((c[0], c[1], 0)), kit.RNG
    for i in range(layers):
        z0, z1 = G - .05 + h * i / layers, G + h * (i + 1) / layers
        R, a = r + grow * (layers - 1 - i), q.uniform(0, tau)
        ring = [c + V((cos(a + j * tau / sides), sin(a + j * tau / sides), 0)) * R * q.uniform(.95, 1.05) for j in range(sides)]
        verts = [p + Z * z0 for p in ring] + [p + Z * (z1 - .035) for p in ring] + [c + (p - c) * (1 - .035 / R) + Z * z1 for p in ring]
        faces = [tuple(range(2 * sides, 3 * sides))] + [(k * sides + j, k * sides + (j + 1) % sides, (k + 1) * sides + (j + 1) % sides, (k + 1) * sides + j) for k in (0, 1) for j in range(sides)]
        kit.mesh('Socle layer', verts, faces, mat)


# ---------------------------------------------------------------- machine parts
def flight(a, b, r0, r1, turns, mat='Machined_Steel', thick=.03, steps=18, name='Screw flight'):
    """Helical surface around the axis from a to b."""
    a, b = V(a), V(b)
    u, v, w = kit.axis_frame(b - a)
    n, h = max(6, round(steps * abs(turns))), (b - a).length
    verts, faces = [], []
    for i in range(n + 1):
        q = tau * turns * i / n
        d = u * cos(q) + v * sin(q)
        o = a + w * h * i / n
        verts += [o + d * r0 - w * thick / 2, o + d * r1 - w * thick / 2, o + d * r1 + w * thick / 2, o + d * r0 + w * thick / 2]
    for i in range(n):
        k = 4 * i
        faces += [(k + j, k + (j + 1) % 4, k + 4 + (j + 1) % 4, k + 4 + j) for j in range(4)]
    faces += [(3, 2, 1, 0), tuple(4 * n + j for j in range(4))]
    return kit.mesh(name, verts, faces, mat)


def coil(c, R, z0, z1, turns, r=.05, a0=100, a1=440, mat='Copper'):
    """Open field coil: single C-shaped windings that end in red insulators."""
    for i in range(turns):
        z = z0 + (z1 - z0) * i / max(1, turns - 1)
        cable('Field coil', arc_points((c[0], c[1], z), R, a0, a1, X, Y, 40), r, mat)
    for a in (a0, a1):
        d = V((cos(radians(a)), sin(radians(a)), 0))
        kit.box('Coil holder', V((c[0], c[1], (z0 + z1) / 2)) + d * R, (.16, .20, z1 - z0 + .30), 'Accent', .03, (d, Z.cross(d), Z))


def ladder(p, n, z0, z1, w=.42):
    """Ladder on a wall with outward normal n, open at the top."""
    p, n = V((p[0], p[1], 0)), V(n)
    u = Z.cross(n)
    for s in (-1, 1):
        kit.box('Ladder rail', p + n * .16 + u * s * w / 2 + Z * (z0 + z1) / 2, (.035, .05, z1 - z0), 'Machined_Steel', 0, (u, n, Z))
    k = int((z1 - z0) / .30)
    for i in range(k):
        q = p + n * .16 + Z * (z0 + .18 + i * .30)
        kit.cyl('Rung', q - u * w / 2, q + u * w / 2, .016, 'Machined_Steel', sides=6, bevel=0)
    for z in (z0 + .5, z1 - .3):
        for s in (-1, 1):
            kit.box('Ladder tie', p + n * .08 + u * s * w / 2 + Z * z, (.03, .16, .05), 'Graphite', 0, (u, n, Z))


def rail(name, points, closed, w, h, mat):
    """One bar of rectangular section along level points, mitred at the corners."""
    p, verts, faces = [V(q) for q in points], [], []
    n = len(p)
    for i, q in enumerate(p):
        u = (q - p[i - 1]).normalized() if i or closed else (p[1] - q).normalized()
        v = (p[(i + 1) % n] - q).normalized() if i < n - 1 or closed else u
        t = (u + v).normalized()
        side = t.cross(Z).normalized() * (w / 2 / max(.5, t.dot(u)))
        verts += [q - side - Z * h / 2, q + side - Z * h / 2, q + side + Z * h / 2, q - side + Z * h / 2]
    for i in range(n if closed else n - 1):
        a, b = 4 * i, 4 * ((i + 1) % n)
        faces += [(a + j, b + j, b + (j + 1) % 4, a + (j + 1) % 4)[::-1] for j in range(4)]
    if not closed:
        faces += [(0, 1, 2, 3), (4 * n - 1, 4 * n - 2, 4 * n - 3, 4 * n - 4)]
    return kit.mesh(name, verts, faces, mat)


def railing(points, h=1.02):
    """Handrail of a walkway: with the ladder and the door the measure for everything around it. Three bodies in all, cheap enough for the far model.
    It never closes: a steel ring would burn through in the daily pulse, the gap from the last point to the first is the way in."""
    p, verts, faces = [V(q) for q in points], [], []
    for q in p:
        k = len(verts)
        verts += [q + V((x, y, z)) for z in (0, h) for x, y in ((-.03, -.03), (.03, -.03), (.03, .03), (-.03, .03))]
        faces += [(k + j, k + (j + 1) % 4, k + 4 + (j + 1) % 4, k + 4 + j) for j in range(4)]
    kit.mesh('Rail posts', verts, faces, 'Graphite')
    rail('Hand rail', [q + Z * h for q in p], False, .075, .075, 'Accent')
    rail('Knee rail', [q + Z * h * .5 for q in p], False, .04, .04, 'Machined_Steel')


def ring_walk(c, r, z, w=.85, a0=0, a1=360):
    """Walkway round a vertical axis, from radius r to r + w, on brackets, with a railing outside and at open ends."""
    c, full = V((c[0], c[1], 0)), a1 - a0 >= 360
    n = max(4, ceil(radians(a1 - a0) * (r + w) / 1.15))
    d = [V((cos(radians(a0 + (a1 - a0) * i / n)), sin(radians(a0 + (a1 - a0) * i / n)), 0)) for i in range(n + (not full))]
    verts, faces = [], []
    for e in d:
        verts += [c + e * r + Z * (z - .07), c + e * (r + w) + Z * (z - .07), c + e * (r + w) + Z * z, c + e * r + Z * z]
    for i in range(n):
        a, b = 4 * i, 4 * ((i + 1) % len(d))
        faces += [(a + j, b + j, b + (j + 1) % 4, a + (j + 1) % 4)[::-1] for j in range(4)]
    if not full:
        faces += [(3, 2, 1, 0), tuple(4 * n + j for j in range(4))]
    kit.mesh('Walkway', verts, faces, 'Graphite')
    rail('Walkway edge', [c + e * (r + w) + Z * (z - .03) for e in d], full, .05, .16, 'Ceramic')
    for e in d[::2]:
        bar('Walkway bracket', c + e * (r + .02) + Z * (z - .62), c + e * (r + w - .10) + Z * (z - .08), .09, .09, 'Graphite', 0, Z.cross(e))
    line = [c + e * (r + w - .05) + Z * z for e in d]
    railing(line if full else [c + d[0] * (r + .06) + Z * z, *line, c + d[-1] * (r + .06) + Z * z])


def hatch(c, n, w=.86, h=1.90, lamp='Warm'):
    """Door in human size: the measure for everything around it."""
    c, n = V(c), V(n).normalized()
    u = Z.cross(n)
    kit.ring('Door frame', c + n * .03, kit.cutrect(w + .22, h + .20, .14), kit.cutrect(w, h, .10), .14, 'Graphite', u, Z, .015)
    kit.plate('Door leaf', c + n * .01, kit.cutrect(w - .03, h - .03, .09), .06, 'Accent', u, Z, .010)
    kit.plate('Door window', c + n * .046 + Z * h * .24, kit.cutrect(w * .46, h * .20, .05), .012, lamp, u, Z, 0)
    kit.box('Door grip', c + n * .07 + u * w * .32 - Z * .06, (.05, .05, .26), 'Machined_Steel', .010, (u, n, Z))
    kit.box('Door light', c + n * .12 + Z * (h / 2 + .20), (w * .55, .06, .05), 'Cyan', 0, (u, n, Z))


def power_mast(x, y, z, foot=.42, cabinet_=True):
    """Free-standing rib that carries the end of the overhead line at height z."""
    socle((x, y), foot + .10, .22, 2, .12)
    rib([(x, y, G + .1), (x, y, z - .02)], (.46, .32), (.52, .72), X, (.34, .66), (2,))
    g.line_head(x, y, z)
    if cabinet_:
        machine(x, y - .02, .74, .86, 1.15, z=G + .1, cols=1)
        display((x, y - .47, 1.62), .40, .28)


# ---------------------------------------------------------------- motion
def made(build, *args, **kw):
    """Objects that a call creates."""
    before = set(bpy.data.objects)
    build(*args, **kw)
    return [o for o in bpy.data.objects if o not in before]


def spin(objects, pivot, axis, period, turns=1, like=None):
    bewegung.add(objects, pivot, axis, [(0, 0, 0, 0, 0), (1, 0, 0, 0, 360 * turns)], period, like)


def flow(item, start, step, count, when=(.55, .95), period=0, key='item'):
    """count equal goods in a row; every round each moves up by one place. The first place and the one after the last are hidden in a machine,
    so the jump back to the beginning is never seen."""
    start, step = V(start), V(step)
    path = eased((0, 0, 0, 0, 0), (when[0], 0, 0, 0, 0), (when[1], *step, 0), (1, *step, 0)) if when else [(0, 0, 0, 0, 0), (1, *step, 0)]
    for i in range(count):
        p = start + step * i
        state = kit.RNG.getstate()
        kit.RNG.seed(77)                       # all of them equal
        objects = made(item, p)
        kit.RNG.setstate(state)
        bewegung.add(objects, p, Z, path, period, (key, *(round(c, 3) for c in step)))


def reach(j1, j2, tip, goal, axis):
    """Turns of both links that bring the tip to the goal; the elbow stays on its side."""
    axis = V(axis).normalized()
    a, b, d = (j2 - j1).length, (tip - j2).length, (goal - j1)
    q = min(d.length, a + b - 1e-3)
    bend = acos(max(-1, min(1, (a * a + q * q - b * b) / (2 * a * q))))
    best = None
    for s in (-1, 1):
        elbow = j1 + Matrix.Rotation(s * bend, 3, axis) @ d.normalized() * a
        if best is None or (elbow - j2).length < (best - j2).length:
            best = elbow
    angle = lambda p, r: atan2(axis.dot(p.cross(r)), p.dot(r))
    return degrees(angle(j2 - j1, best - j1)), degrees(angle(tip - j2, goal - best))


def chain(j1, j2, axis, first, second, stops, period=0):
    """Two links in one plane: first turns about j1, second about j2 at its end. stops: (t, turn of the first, turn of the second), both against the rest pose."""
    path = eased(*((t, a, b, 0, 0) for t, a, b in stops))
    one, two_ = [], []
    for t, a, b, *_ in path:
        p = j1 + Matrix.Rotation(radians(a), 3, axis) @ (j2 - j1) - j2
        one.append((t, 0, 0, 0, a))
        two_.append((t, *p, b))
    bewegung.add(first, j1, axis, one, period)
    bewegung.add(second, j2, axis, two_, period)


def climb(a, b, width, goods, count=6, period=0, key='climb'):
    """Open inclined conveyor from a to b (tops of the belt) with troughs full of goods that move up; both ends lie in a machine."""
    a, b = V(a), V(b)
    e = (b - a).normalized()
    side = Z.cross(e).normalized()
    up = e.cross(side)
    c, L = (a + b) / 2, (b - a).length
    kit.box('Climb belt', c - up * .05, (width, L, .06), 'Rubber', .005, (side, e, up))
    kit.box('Climb spar', c - up * .22, (width * .5, L * .96, .24), 'Graphite', .02, (side, e, up))
    for s in (-1, 1):
        n = max(2, round(L / 1.1))
        for i in range(n):
            q = a.lerp(b, (i + .5) / n)
            kit.box('Climb cheek', q + side * s * (width / 2 + .05), (.07, L / n - .04, .30), 'Ceramic', .02, (side, e, up))
        kit.box('Climb light', c + side * s * (width / 2 + .092) - up * .08, (.014, L * .86, .03), 'Cyan', 0, (side, e, up))
    step = (b - a) / count

    def trough(q):
        q = V(q)
        kit.box('Trough', q + up * .02 - e * L / count * .30, (width * .92, .05, .20), 'Accent', .008, (side, e, up))
        goods(q + up * .10)
    path = [(0, 0, 0, 0, 0), (1, *step, 0)]
    for i in range(count):
        p = a + step * i
        state = kit.RNG.getstate()
        kit.RNG.seed(77)
        bewegung.add(made(trough, p), p, Z, path, period or 40, (key, *(round(v, 3) for v in step)))
        kit.RNG.setstate(state)


def lump(c, r, mat, name='Lump'):
    """Broken piece of rock or ore with few faces."""
    q, c = kit.RNG, V(c)
    p = (1 + 5 ** .5) / 2
    verts = [V(v).normalized() for v in ((-1, p, 0), (1, p, 0), (-1, -p, 0), (1, -p, 0), (0, -1, p), (0, 1, p), (0, -1, -p), (0, 1, -p), (p, 0, -1), (p, 0, 1), (-p, 0, -1), (-p, 0, 1))]
    faces = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    m = Matrix.Rotation(q.uniform(0, tau), 3, V((q.uniform(-1, 1), q.uniform(-1, 1), q.uniform(-1, 1))).normalized())
    return kit.mesh(name, [c + m @ v * r * q.uniform(.75, 1.2) for v in verts], faces, mat)


def lumps(c, mats, r=.15, spread=(.24, .16), count=5):
    """A shovel full of coarse goods: a few large pieces that can be told apart from afar."""
    q, c = kit.RNG, V(c)
    for i in range(count):
        a = i * tau / count + .4
        lump(c + V((cos(a) * spread[1], sin(a) * spread[0], (i % 2) * .07)), r * q.uniform(.85, 1.15), mats[i % len(mats)])


def vault(c, r0, r1, y0, y1, a0, a1, mat, steps=None, name='Vault'):
    """Curved shell round an axis along y, from angle a0 to a1 (0 is +x, 90 is up)."""
    c, n = V(c), steps or max(3, round(abs(a1 - a0) / 11))
    verts = []
    for i in range(n + 1):
        a = radians(a0 + (a1 - a0) * i / n)
        d = V((cos(a), 0, sin(a)))
        verts += [c + d * r + Y * y for r, y in ((r0, y0), (r1, y0), (r1, y1), (r0, y1))]
    faces = [(4 * i + j, 4 * i + (j + 1) % 4, 4 * i + 4 + (j + 1) % 4, 4 * i + 4 + j) for i in range(n) for j in range(4)] + [(3, 2, 1, 0), tuple(4 * n + j for j in range(4))]
    return kit.mesh(name, verts, [f[::-1] for f in faces], mat)


def slab(c, w, d, h, cut, mat, bevel=.03, name='Slab'):
    """Block with chamfered vertical corners."""
    return kit.plate(name, V(c), kit.cutrect(w, d, cut), h, mat, X, Y, bevel)


def damper(x, y, z0, z1, r=.26):
    """Spring leg: chrome ram in a red sleeve, coil spring round it, socle below."""
    socle((x, y), r + .22, .24, 2, .10)
    lathe('Damper foot', (x, y, G + .20), Z, [(0, r + .14), (.08, r + .16), (.20, r + .10), (.26, r * .8)], 'Graphite', 32)
    kit.cyl('Damper ram', (x, y, z0), (x, y, z1), r * .66, 'Chrome', sides=20)
    lathe('Damper sleeve', (x, y, z0 + .16), Z, [(0, r * .78), (.04, r * .86), ((z1 - z0) * .42, r * .86), ((z1 - z0) * .45, r * .70)], 'Accent', 28)
    turns, n = 5, 60
    line = [V((x + cos(tau * turns * i / n) * r, y + sin(tau * turns * i / n) * r, z0 + .20 + (z1 - z0 - .36) * i / n)) for i in range(n + 1)]
    cable('Damper spring', line, .045, 'Graphite')
    lathe('Damper head', (x, y, z1 - .14), Z, [(0, r * .9), (.05, r + .12), (.16, r + .14), (.18, r + .06)], 'Graphite', 32)


def petals(c, profile, n, mat, gap=.05, thick=.10, a0=0, a1=360, steps=4, name='Petal'):
    """Shell of revolution round a vertical axis in n separate plates; profile: (radius, height) of the outer face from the bottom up."""
    c, m, out = V(c), len(profile), []
    normal = []
    for i in range(m):
        p, q = profile[max(0, i - 1)], profile[min(m - 1, i + 1)]
        t = V((q[0] - p[0], 0, q[1] - p[1])).normalized()
        normal.append((t.z, -t.x))
    for k in range(n):
        b0, b1 = radians(a0 + (a1 - a0) * k / n), radians(a0 + (a1 - a0) * (k + 1) / n)
        verts = []
        for (r, z), (nr, nz) in zip(profile, normal):
            cut = min(gap / 2 / max(r, .05), (b1 - b0) * .4)
            for s in (0, thick):
                for j in range(steps + 1):
                    a = b0 + cut + (b1 - b0 - 2 * cut) * j / steps
                    verts.append(c + V((cos(a) * (r - nr * s), sin(a) * (r - nr * s), z - nz * s)))
        w = steps + 1
        at_ = lambda i, s, j: (2 * i + s) * w + j
        faces = []
        for i in range(m - 1):
            for j in range(steps):
                faces.append((at_(i, 0, j), at_(i, 0, j + 1), at_(i + 1, 0, j + 1), at_(i + 1, 0, j)))
                faces.append((at_(i, 1, j + 1), at_(i, 1, j), at_(i + 1, 1, j), at_(i + 1, 1, j + 1)))
            for j, flip in ((0, 1), (steps, 0)):
                f = (at_(i, 0, j), at_(i, 1, j), at_(i + 1, 1, j), at_(i + 1, 0, j))
                faces.append(f if flip == 0 else f[::-1])
        for i, flip in ((0, 0), (m - 1, 1)):
            for j in range(steps):
                f = (at_(i, 1, j), at_(i, 1, j + 1), at_(i, 0, j + 1), at_(i, 0, j))
                faces.append(f if flip == 0 else f[::-1])
        out.append(kit.mesh(name, verts, faces, mat))
    return out


def globe(R, a0=-90, a1=90, n=12):
    """Profile of a sphere between two latitudes for petals and lathe."""
    return [(R * cos(radians(a0 + (a1 - a0) * i / n)), R * sin(radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def sweep(c, profile, a0, a1, drop, mat, steps=60, name='Slide'):
    """Closed (radius, height) profile led round a vertical axis while it sinks by drop."""
    c, m, verts = V(c), len(profile), []
    for i in range(steps + 1):
        a = radians(a0 + (a1 - a0) * i / steps)
        verts += [c + V((cos(a) * r, sin(a) * r, z - drop * i / steps)) for r, z in profile]
    faces = [(m * i + j, m * i + (j + 1) % m, m * i + m + (j + 1) % m, m * i + m + j) for i in range(steps) for j in range(m)] + [tuple(range(m))[::-1], tuple(m * steps + j for j in range(m))]
    return kit.mesh(name, verts, faces, mat)


def cargo(c, size=(.62, .62, .50), mat='Ceramic'):
    """Box of goods: dark core, plates on the sides, red belt. c is the middle of its floor."""
    c, (w, d, h) = V(c), size
    m = c + Z * h / 2
    kit.box('Cargo core', m, (w - .04, d - .04, h - .03), 'Graphite', .01)
    for s in (-1, 1):
        kit.box('Cargo plate', m + X * s * (w / 2 - .015), (.03, d - .13, h - .11), mat, .01)
        kit.box('Cargo plate', m + Y * s * (d / 2 - .015), (w - .13, .03, h - .11), mat, .01)
    kit.box('Cargo lid', c + Z * (h - .012), (w - .12, d - .12, .03), mat, .01)
    kit.box('Cargo belt', m - Z * h * .12, (w + .004, d + .004, h * .11), 'Accent' if mat != 'Accent' else 'Ceramic', 0)


def loop(points, steps):
    """Path keys that lead from point to point at even speed; points relative to the first."""
    p = [V(q) - V(points[0]) for q in points]
    return [(i / (len(p) - 1), *q, 0) for i, q in enumerate(p)]


# ---------------------------------------------------------------- shared stations
def head_cabinet(p, w=1.7, d=.60):
    """Transformer between two ribs that carries the end of the overhead line; the third argument stays for older calls."""
    x, y, z = p['head']
    r, m = .37, G + (z - G) * .50
    slab((x, y, G + .05), w + .34, .84, .26, .14, 'Cast', .03, 'Head foot')
    for s in (-1, 1):
        rib(curve([(x + s * w * .47, y, G + .06), (x + s * w * .50, y, m), (x + s * w * .33, y, z - .20)]), (.30, .44), (.30, .40), Y, (.34,), (1,), bolts=False)
    lathe('Coil body', (x - w * .36, y, m), X, [(0, r * .62), (.06, r * .86), (w * .72 - .06, r * .86), (w * .72, r * .62)], 'Ceramic', 24)
    n = max(4, round(w * .72 / .17))
    for i in range(n):
        q = V((x - w * .36 + w * .72 * (i + .5) / n, y, m))
        kit.cyl('Coil fin', q - X * .026, q + X * .026, r, 'Accent' if i in (1, n - 2) else 'Graphite', sides=20, bevel=0)
    kit.box('Coil light', (x, y - r - .012, m), (w * .40, .02, .05), 'Cyan', 0)
    bar('Head beam', (x - w * .42, y, z - .12), (x + w * .42, y, z - .12), .46, .24, 'Graphite', .05, Y)
    slab((x, y, z - .02), w * .78, .40, .04, .08, 'Ceramic', .01, 'Head plate')
    for i in (-1, 0, 1):
        cable('Coil lead', curve([(x + i * w * .22, y + .02, m + r * .9), (x + i * w * .24, y + .10, (m + r + z - .24) / 2), (x + i * w * .20, y, z - .22)], 10), .035, 'Copper')
    g.line_head(x, y, z)


def gate(x, y=1.45, mat='Pool', z=1.60, h=.92, w=.64):
    """Housing from which finished goods come out onto the last table."""
    kit.box('Gate', (x, y, z), (w, .96, h), 'Graphite', .05)
    for n in (Y, -Y):
        window(V((x, y, z + .06)) + n * .48, w * .55, h * .42, mat, n)
    panel((x, y, z + h / 2), w - .08, .88, X, Y, 'Ceramic', cut=.10)
    kit.box('Gate band', (x, y, z - h * .30), (w + .04, 1.0, .07), 'Accent', .01)


def lift(x, y, z0, z1, goods, count, side=.46, open_=-Y):
    """Open shaft: two rails, goods on forks move up by one place all the time; both ends lie in housings."""
    kit.box('Lift foot', (x, y, (G + z0) / 2 + .02), (side * 2 + .16, side * 2 + .16, z0 - G + .10), 'Graphite', .05)
    kit.box('Lift band', (x, y, z0 + .02), (side * 2 + .20, side * 2 + .20, .07), 'Accent', .01)
    back = -V(open_)
    u = Z.cross(back)
    for s in (-1, 1):
        q = V((x, y, (z0 + z1) / 2)) + u * s * (side - .02) + back * side * .55
        kit.box('Lift rail', q, (.15, .22, z1 - z0 + .10), 'Ceramic', .03, (u, back, Z))
        kit.box('Lift light', q - back * .118, (.022, .012, z1 - z0 - .10), 'Cyan', 0, (u, back, Z))
    for k in range(max(2, round((z1 - z0) / .9))):
        kit.box('Lift rung', V((x, y, z0 + .30 + k * .9)) + back * side * .72, (side * 1.8, .07, .12), 'Graphite', .01, (u, back, Z))
    pitch = (z1 - z0 + .55) / count
    for i in range(count):
        q = V((x, y, z0 - .50 + i * pitch))
        state = kit.RNG.getstate()
        kit.RNG.seed(77)
        part = made(lambda: (kit.box('Lift fork', q, (side * 1.5, side * 1.3, .05), 'Graphite', .01), goods(q + Z * .03)))
        kit.RNG.setstate(state)
        bewegung.add(part, q, Z, [(0, 0, 0, 0, 0), (1, 0, 0, pitch, 0)], 30, ('lift', x, y))
