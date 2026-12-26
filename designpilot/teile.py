"""Shared parts for the buildings 15 to 42 (../gebaeude5 to ../gebaeude11).

Ports follow the tables of the game: side 2 = left, 0 = right, 3 = front, 1 = rear; u counts from the front row (-y) to the
rear, v from left to right. A building of n x n cells of 4 m is centred on its own origin, front towards -Y, deck at z = .70."""
import importlib.util
import json
from math import cos, sin, radians, sqrt, tau
from pathlib import Path

import bpy
from mathutils import Matrix, Vector as V

ROOT = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('gebaeude4_bauten', ROOT / 'gebaeude4' / 'bauten.py')
four = importlib.util.module_from_spec(spec)
spec.loader.exec_module(four)
three, two, g, li, m3, base, kit = four.three, four.two, four.g, four.li, four.m3, four.base, four.kit
lathe, torus, bar, panel, pod, cable, at, posed = four.lathe, four.torus, four.bar, four.panel, four.pod, four.cable, four.at, four.posed
run, ring_mark, valve, drum, column, booster, platform = four.run, four.ring_mark, four.valve, four.drum, four.column, four.booster, four.platform
robot, table, railing, name_plate, crate, servo, fan = three.robot, three.table, two.railing, two.name_plate, g.crate, g.servo, g.fan
work_light, mast_light, screen = g.work_light, g.mast_light, g.screen
X, Y, Z, PORT, F = four.X, four.Y, four.Z, four.PORT, .70


older = g.finishes


def finishes():
    """Materials of the older buildings plus fluids, goods and living spaces."""
    older()
    four.fluids()
    f, lamp, M = base.finish, base.lamp, kit.M
    for name, color, metal, rough, kind in (
            ('Silicon', (.10, .12, .16), .85, .16, 'steel'), ('Aluminium', (.62, .63, .65), 1.0, .34, 'steel'), ('Board', (.012, .150, .070), 0, .42, 'plain'),
            ('Gold', (.72, .46, .12), 1.0, .24, 'steel'), ('Pellet', (.08, .28, .46), 0, .45, 'plain'), ('Cream', (.62, .54, .38), 0, .6, 'plain'),
            ('Leaf', (.050, .170, .030), 0, .7, 'plain'), ('Salad', (.150, .330, .045), 0, .7, 'plain'), ('Soil', (.050, .032, .020), 0, .95, 'plain'),
            ('Bauxite', (.330, .110, .050), 0, .95, 'plain'), ('White_Ore', (.60, .57, .54), 0, .85, 'plain'), ('Uranium', (.33, .36, .06), 0, .8, 'plain'),
            ('Concrete', (.30, .29, .27), 0, .85, 'plain'), ('Blue', (.030, .100, .230), 0, .45, 'paint'), ('Teal', (.020, .200, .190), 0, .45, 'paint'),
            ('Wood', (.260, .140, .065), 0, .65, 'plain'), ('Clean', (.74, .75, .76), 0, .35, 'plain')):
        M[name] = f(name, color, metal, rough, kind, .0010, .4, .5)
    for name, color, power in (('Acid', (.40, .50, .05), .40), ('Residue', (.10, .045, .030), .30), ('Amber', (1.0, .62, .10), 1.7), ('Warm', (1.0, .72, .40), 1.5),
                               ('Core', (.06, .38, 1.0), 3.0), ('Grow', (1.0, .30, .72), 1.3), ('Pool', (.03, .30, .55), .75), ('Green_Cell', (.12, .85, .35), 1.1)):
        M[name] = lamp(name, color, power)
    two.clear('Water', (.03, .26, .34), .70, .30)
    two.clear('Holo', (.03, .50, .72), .30, .9)


g.finishes = finishes                         # g.export looks the name up in its own module


# ---------------------------------------------------------------- ground plan and ports
BIG = {1: g.FEET, 2: two.BIG, 3: four.BIG3}


def deck(n):
    (g.chassis, two.deck, four.deck)[n - 1]()


def cell(n, u, v):
    return V((-(n - 1) * 2 + 4 * v, -(n - 1) * 2 + 4 * u, 0))


def pose(n, u, v, side):
    return Matrix.Translation(cell(n, u, v)) @ Matrix.Rotation(radians({0: 0, 2: 0, 3: 90, 1: -90}[side]), 4, 'Z')


def arch(w, low, top, n=10):
    """Outline of a gateway: flat floor, straight walls, round top; y to the side, z up, around the centre of the gate."""
    return [(-w, low), (w, low)] + [(cos(radians(180 * i / n)) * w, top - w + sin(radians(180 * i / n)) * w) for i in range(n + 1)]


def gateway(x, s, goods_in):
    """Round-topped gate of a belt. x is the outer edge, s points into the building. Goods go in through a white gate under blue light
    and come out through a red one under amber light; a curtain of strips hides where the belt of the game takes over."""
    y, z, before = -.55, 1.55, set(bpy.data.objects)
    if 'Amber' not in kit.M:                   # the oldest buildings bring fewer materials
        kit.M['Amber'] = base.lamp('Amber', (1.0, .62, .10), 1.7)
    ring = lambda name, a, b, outer, inner, mat, bevel=.015: kit.ring(name, (x + s * (a + b) / 2, y, z), outer, inner, b - a, mat, Y, Z, bevel)
    skin, rim = ('Shell', 'Shell') if goods_in else ('Shell', 'Accent')
    ring('Gate collar', 0, .24, arch(.70, -.52, .66), arch(.52, -.34, .48), rim, .035)
    ring('Gate light', .015, .05, arch(.535, -.335, .495), arch(.485, -.30, .445), 'Cyan' if goods_in else 'Amber', 0)
    ring('Gate core', .20, 1.02, arch(.58, -.46, .54), arch(.50, -.34, .46), 'Graphite', 0)
    for a, b in ((.29, .62), (.67, 1.00)):
        kit.ring('Gate shell', (x + s * (a + b) / 2, y, z), arch(.66, -.30, .62), arch(.585, -.31, .545), b - a, skin, Y, Z, .012)
    ring('Gate rib', .60, .69, arch(.685, -.42, .645), arch(.55, -.31, .51), 'Accent' if goods_in else 'Graphite', .01)
    kit.box('Gate floor', (x + s * .55, y, 1.17), (.98, 1.0, .08), 'Graphite', .01)
    for k in range(6):
        kit.cyl('Gate roller', (x + s * (.10 + k * .16), y - .42, 1.235), (x + s * (.10 + k * .16), y + .42, 1.235), .042, 'Machined_Steel', sides=12, bevel=0)
    for q in (.17, .985):                      # strips of rubber at both ends of the tunnel
        for k in range(7):
            w = (k - 3) * .137
            top = .46 - .50 + sqrt(max(0, .50 ** 2 - w ** 2))
            kit.box('Gate strip', (x + s * (q + (k % 2) * .02), y + w, z + (top - .26) / 2), (.014, .128, top + .26), 'Rubber', 0)
    for sy in (-1, 1):
        kit.box('Gate foot', (x + s * .50, y + sy * .44, .92), (.66, .20, .52), 'Graphite', .03)
    kit.box('Gate block', (x + s * .50, y, .84), (.50, .74, .30), 'Graphite', .03)
    new = set(bpy.data.objects) - before       # the tunnel is one closed body in the far model
    one = 'tunnel ' + min(o.name for o in new)
    for o in new:
        if o.name.startswith(('Gate core', 'Gate shell', 'Gate rib', 'Gate strip', 'Gate floor', 'Gate roller')):
            o['far'] = one


def inlet():
    """Replaces the inlet of the first round at the same place."""
    gateway(6.07, 1, True)


def outlet():
    gateway(1.90, -1, False)


li.inlet, g.outlet = inlet, outlet


def item_ports(p):
    for u, v, side, _ in p.get('items', ()):
        with posed(pose(p['n'], u, v, side)), at(-8):
            inlet()
    for u in p.get('out', ()):
        c = cell(p['n'], u, p['n'] - 1)
        with at(c.x, c.y):
            outlet()


def port(n, u, side=2, v=None):
    """Mouth of a pipe port and the direction out of the building."""
    v = (0 if side == 2 else n - 1) if v is None else v
    m, s = pose(n, u, v, side), 1 if side == 0 else -1
    return m @ V((s * 1.86, -.55, PORT)), (m.to_3x3() @ V((s, 0, 0)))


def pipe_in(n, u, mat, *points, side=2, v=None, r=.20, end=True):
    p, d = port(n, u, side, v)
    run('Inlet pipe', [p, *points], r, ends=(True, end))
    ring_mark(p - d * .34, d, r, mat)


def pipe_out(n, u, mat, *points, gate=True, start=True):
    p, d = port(n, u, 0)
    run('Outlet pipe', [*points, p], .20, ends=(start, True))
    ring_mark(p - d * .34, d, .20, mat)
    if gate:
        valve(p - d * .92, d)


# ---------------------------------------------------------------- structure
def post(x, y, z0, z1, w=.24):
    bar('Post', (x, y, z0), (x, y, z1), w, w, 'Graphite', .022)
    k = max(1, round((z1 - z0) / 1.25))
    h = (z1 - z0 - .12) / k
    for n in (X, -X, Y, -Y):
        for i in range(k):
            panel(V((x, y, z0 + .06 + (i + .5) * h)) + n * w / 2, w - .03, h - .03, Z.cross(n), Z, cut=.035, depth=.030)
    kit.box('Post node', (x, y, z0 + .06 + round(k * .6) * h), (w + .12, w + .12, .18), 'Accent', .025)


def hall(xs, ys, top, name=None, roof=lambda i, j: None, grid=(3, 2), size=.19, lights=True, low=F):
    """Portal frame on the rim of the grid xs, ys; roof(i, j) names the material of each roof plate or None."""
    x0, x1, y0, y1 = xs[0], xs[-1], ys[0], ys[-1]
    for x in xs:
        for y in ys:
            if x in (x0, x1) or y in (y0, y1):
                post(x, y, low, top - .16)
    for y, n in ((y0, -Y), (y1, Y)):
        kit.box('Beam', ((x0 + x1) / 2, y, top), (x1 - x0 + .28, .28, .42), 'Graphite', .022)
        k = max(1, round((x1 - x0) / 1.9))
        w = (x1 - x0 + .20) / k
        for i in range(k):
            panel((x0 - .10 + (i + .5) * w, y + n.y * .14, top), w - .03, .37, Z.cross(n), Z, cut=.05, bolts=not (name and n.y < 0))
    for x, n in ((x0, -X), (x1, X)):
        kit.box('Beam', (x, (y0 + y1) / 2, top), (.28, y1 - y0 + .1, .34), 'Graphite', .022)
        k = max(1, round((y1 - y0) / 1.9))
        w = (y1 - y0 - .3) / k
        for i in range(k):
            panel((x + n.x * .14, y0 + .15 + (i + .5) * w, top), w - .03, .29, Z.cross(n), Z, cut=.045)
    gx, gy = grid
    w, d = (x1 - x0 + .1) / gx, (y1 - y0 + .1) / gy
    for i in range(gx):
        for j in range(gy):
            mat = roof(i, j)
            if mat:
                kit.plate('Roof plate', (x0 - .05 + (i + .5) * w, y0 - .05 + (j + .5) * d, top + .21), kit.cutrect(w - .05, d - .05, .08), .05, mat, X, Y, .010)
    for i in range(1, gx):
        kit.box('Roof beam', (x0 - .05 + i * w, (y0 + y1) / 2, top + .08), (.12, y1 - y0, .18), 'Graphite', .015)
    if name:
        c, f = (x0 + x1) / 2, y0 - .14 - .035
        kit.box('Name field', (c, f - .012, top), (len(name) * size * .86 + .3, .03, .37), 'Shell', .010)
        kit.plate('Accent stripe', (c, f - .030, top - .125), kit.cutrect(len(name) * size * .80, .034, .004), .010, 'Accent', X, Z, .002)
        base.label(name, (c, f - .0305, top + .03), size, X, Z, 'Black_Iron')
    if lights:
        k = max(2, round((x1 - x0) / 1.6))
        for i in range(k):
            work_light(x0 + (i + .5) * (x1 - x0) / k, y0, top - .25, .44)


def wall(a, b, z0, z1, cols, rows, kind=lambda i, j: 'Shell', gap=.03):
    """Outer wall from a to b, seen from outside left to right. kind: a cover material, 'Glass', a lamp for a lit pane, or None."""
    a, b = V((*a, 0)), V((*b, 0))
    u = (b - a).normalized()
    n = u.cross(Z)
    w, h = (b - a).length / cols, (z1 - z0) / rows
    for i in range(cols):
        for j in range(rows):
            mat = kind(i, j)
            c = a + u * (i + .5) * w + Z * (z0 + (j + .5) * h)
            if mat is None:
                continue
            if mat in ('Glass', 'Warm', 'Amber', 'Grow'):
                kit.ring('Window frame', c, kit.cutrect(w - gap, h - gap, .05), kit.cutrect(w - .17, h - .17, .04), .09, 'Graphite', u, Z, .010)
                kit.plate('Pane', c - n * (.0 if mat == 'Glass' else .02), kit.cutrect(w - .15, h - .15, .04), .012, mat, u, Z, 0)
            else:
                kit.box('Wall core', c - n * .03, (w, .06, h), 'Graphite', 0, (u, -n, Z))
                panel(c, w - gap, h - gap, u, Z, mat, cut=min(.06, h * .2))


def cabinet(x, y, w, d=.80, h=1.90, lights=True, z=F, cols=None):
    """Switchgear; returns the top so that a line head can sit on it."""
    k = cols or max(1, round(w / .75))
    pod((x, y, z + h / 2), (w, d, h), ((-Y, k, 2), (Y, k, 2), (X, 1, 2), (-X, 1, 2), (Z, k, 1)))
    if lights:
        for i in range(k):
            kit.box('Cabinet light', (x - w / 2 + (i + .5) * w / k, y - d / 2 - .037, z + h * .86), (min(.22, w / k * .5), .012, .028), 'Status' if i % 3 != 1 else 'Cyan', .002)
    return z + h


def machine(x, y, w, d, h, z=F, cols=2, rows=1, top=True):
    c = (x, y, z + h / 2)
    pod(c, (w, d, h), ((-Y, cols, rows), (Y, cols, rows), (X, 1, rows), (-X, 1, rows)) + (((Z, cols, 1),) if top else ()))


def window(c, w, h, mat='Black_Iron', n=-Y, light=True):
    """Framed sight window on a face with outward normal n."""
    c, n = V(c), V(n)
    u = Z.cross(n)
    kit.ring('Sight frame', c + n * .03, kit.cutrect(w + .14, h + .14, .06), kit.cutrect(w, h, .04), .08, 'Graphite', u, Z, .012)
    kit.plate('Sight field', c + n * .010, kit.cutrect(w, h, .04), .014, mat, u, Z, 0)
    if light:
        kit.box('Sight light', c + n * .040 + Z * (h / 2 - .02), (w * .8, .014, .022), 'Cyan', .002, (u, n, Z))


def display(c, w=.5, h=.32, n=-Y):
    c, n = V(c), V(n)
    u = Z.cross(n)
    kit.plate('Display', c, kit.cutrect(w, h, .03), .03, 'Black_Iron', u, Z, .004)
    for i, q in enumerate((.62, .40, .74, .30)):
        kit.box('Display line', c + n * .020 + u * (-w * .42 + w * q / 2) + Z * (h * .30 - i * h * .19), (w * q, .006, h * .07), 'Status' if i == 1 else 'Cyan', 0, (u, n, Z))


def tabley(x, y0, y1, width=.78, z=1.24):
    """Roller table along y."""
    with posed(Matrix.Translation((x, 0, 0)) @ Matrix.Rotation(radians(90), 4, 'Z')):
        table(y0, y1, 0, width, z)


def turn(x, y, w=.80, z=1.24):
    """Turntable where a roller line changes direction."""
    kit.box('Turn frame', (x, y, z - .06), (w, w, .12), 'Shell', .03)
    lathe('Turn disc', (x, y, z), Z, [(0, w * .46), (.045, w * .46), (.050, w * .44)], 'Graphite', 44)
    for i in range(5):
        q = (i - 2) * w * .16
        b = ((w * .42) ** 2 - q * q) ** .5
        kit.cyl('Turn roller', (x + q, y - b, z + .035), (x + q, y + b, z + .035), .026, 'Machined_Steel', sides=12, bevel=0)
    lathe('Turn column', (x, y, F), Z, [(0, .26), (.05, .28), (.10, .16), (z - F - .12, .16)], 'Graphite', 28)


def car(x, y, y0, y1, w=1.0, d=1.7, z=F):
    """Transfer car on two rails along y; returns the height of its top."""
    for s in (-1, 1):
        kit.box('Car rail', (x + s * w * .32, (y0 + y1) / 2, z + .035), (.07, y1 - y0, .07), 'Machined_Steel', .006)
        for t in (y0, y1):
            kit.box('Rail stop', (x + s * w * .32, t, z + .09), (.14, .08, .18), 'Accent', .012)
        for t in (-1, 1):
            kit.cyl('Car wheel', (x + s * w * .32 - .04, y + t * d * .34, z + .16), (x + s * w * .32 + .04, y + t * d * .34, z + .16), .10, 'Graphite', sides=24)
    kit.box('Car', (x, y, z + .30), (w, d, .16), 'Graphite', .03)
    for t in (-1, 1):
        kit.box('Car end', (x, y + t * d / 2, z + .30), (w * .8, .05, .10), 'Accent', .012)
        kit.box('Car light', (x, y + t * (d / 2 + .03), z + .30), (w * .5, .012, .03), 'Cyan', 0)
    return z + .38


def open_box(c, size, mat='Shell', end=0, top=False):
    """Container with an open end (end = -1 or 1 along x) or an open top."""
    c, (w, d, h) = V(c), size
    for s in (-1, 1):
        for t in (-1, 1):
            kit.box('Box corner', c + V((s * (w / 2 - .035), t * (d / 2 - .035), 0)), (.075, .075, h), 'Graphite', .014)
            kit.box('Box edge', c + V((0, s * (d / 2 - .025), t * (h / 2 - .025))), (w - .13, .05, .05), 'Graphite', .007)
        kit.box('Box wall', c + V((0, s * (d / 2 - .035), 0)), (w - .10, .035, h - .06), mat, .006)
        k = int(w / .16)
        for j in range(k):
            kit.box('Rib', c + V((-w / 2 + .14 + j * (w - .28) / (k - 1), s * (d / 2 - .010), 0)), (.045, .030, h - .14), mat, .008)
        if s != end:
            kit.box('Box wall', c + V((s * (w / 2 - .035), 0, 0)), (.035, d - .10, h - .06), mat, .006)
        else:
            for t in (-1, 1):
                kit.box('Box door', c + V((s * (w / 2 + d * .20), t * (d / 2 + .02), 0)), (d * .42, .035, h - .06), mat, .006)
    kit.box('Box floor', c - Z * (h / 2 - .04), (w - .06, d - .06, .06), 'Graphite', .006)
    if not top:
        kit.box('Box top', c + Z * (h / 2 - .02), (w - .06, d - .06, .035), mat, .006)


def stacker(x0, x1, y, x, z0, z1, shelf, w=.62):
    """Storage and retrieval machine: mast on a floor rail, lifting table at height shelf."""
    kit.box('Stacker rail', ((x0 + x1) / 2, y, z0 + .03), (x1 - x0, .08, .06), 'Machined_Steel', .006)
    kit.box('Stacker guide', ((x0 + x1) / 2, y, z1 + .08), (x1 - x0, .08, .06), 'Machined_Steel', .006)
    kit.box('Stacker foot', (x, y, z0 + .16), (w + .4, .26, .18), 'Accent', .03)
    for s in (-1, 1):
        kit.box('Stacker mast', (x + s * (w / 2 + .10), y, (z0 + z1) / 2 + .12), (.12, .14, z1 - z0 - .22), 'Shell', .015)
    kit.box('Stacker table', (x, y, shelf), (w + .06, .30, .08), 'Graphite', .012)
    kit.box('Stacker light', (x, y - .155, shelf), (w * .7, .012, .03), 'Status', 0)


def rack(x0, x1, y, depth, z0, levels, pitch=.80):
    """Shelf rack along x; returns the heights of its shelves."""
    k = max(1, round((x1 - x0) / 1.5))
    top = z0 + levels * pitch
    for i in range(k + 1):
        for s in (-1, 1):
            kit.box('Rack post', (x0 + i * (x1 - x0) / k, y + s * (depth / 2 - .04), (z0 + top) / 2), (.08, .08, top - z0), 'Graphite', .010)
    zs = [z0 + .12 + i * pitch for i in range(levels)]
    for z in zs:
        kit.box('Rack shelf', ((x0 + x1) / 2, y, z), (x1 - x0, depth, .04), 'Machined_Steel', .006)
        kit.box('Rack beam', ((x0 + x1) / 2, y - depth / 2, z), (x1 - x0, .05, .10), 'Accent', .010)
    return zs


# ---------------------------------------------------------------- vessels
def legs(x, y, r, z0, z1, k=4):
    for i in range(k):
        d = V((cos(i * tau / k + tau / k / 2), sin(i * tau / k + tau / k / 2), 0))
        bar('Leg', V((x, y, z0)) + d * r, V((x, y, z1)) + d * r * .94, .11, .11, 'Graphite', .012)
        kit.box('Leg shoe', V((x, y, z0 + .03)) + d * r, (.20, .20, .06), 'Accent', .010)


def glass_tank(x, y, R, z0, z1, fluid, level=.7, stir=False, foot=True):
    """Glass cylinder between two heads, tie rods outside; optional stirrer with servo on top."""
    c = V((x, y, 0))
    if foot:
        legs(x, y, R * .86, F, z0 + .05)
    lathe('Vessel bottom', c + Z * z0, Z, [(-.22, R * .35), (-.12, R * .80), (0, R + .03), (.10, R + .06), (.18, R + .06), (.20, R)], 'Graphite', 56)
    lathe('Vessel glass', c + Z * (z0 + .20), Z, [(0, R - .02), (z1 - z0 - .40, R - .02)], 'Glass', 56)
    h = (z1 - z0 - .42) * level
    lathe('Fill', c + Z * (z0 + .21), Z, [(0, R - .07), (h, R - .07)], fluid, 48)
    lathe('Vessel band', c + Z * (z1 - .22), Z, [(0, R + .02), (.05, R + .02)], 'Accent', 56)
    lathe('Vessel head', c + Z * (z1 - .18), Z, [(0, R), (.02, R + .06), (.10, R + .06), (.16, R * .92), (.30, R * .52), (.34, R * .30)], 'Shell', 56)
    for i in range(8):
        d = V((cos(i * tau / 8 + .2), sin(i * tau / 8 + .2), 0)) * (R + .025)
        kit.cyl('Tie rod', c + d + Z * (z0 + .12), c + d + Z * (z1 - .12), .018, 'Chrome', sides=10, bevel=0)
    if stir:
        kit.cyl('Stirrer', c + Z * (z0 + .25), c + Z * z1, .035, 'Chrome', sides=14)
        for k in range(3):
            for i in range(3):
                d = V((cos(i * tau / 3 + k), sin(i * tau / 3 + k), 0))
                kit.box('Blade', c + d * R * .34 + Z * (z0 + .45 + k * (z1 - z0) * .22), (.09, R * .60, .02), 'Machined_Steel', 0, (Z.cross(d) * .8 + Z * .6, d, (Z.cross(d) * .8 + Z * .6).cross(d)))
        servo((x, y, z1 + .12), min(.30, R * .36), .62)


def tank(x, y, R, z0, z1, fluid='Water', level=.6, foot=False, a=0):
    """Closed upright vessel with a level strip facing the front."""
    c = V((x, y, 0))
    if foot:
        legs(x, y, R * .84, F, z0 + .12)
    h = z1 - z0
    lathe('Tank', c + Z * z0, Z, [(0, R + .05), (.10, R + .05), (.13, R), (h * .82, R), (h * .90, R * .90), (h * .97, R * .52), (h, R * .22)], 'Shell', 60)
    for q in (.10, .46, .80):
        lathe('Tank band', c + Z * (z0 + h * q), Z, [(0, R + .004), (.008, R + .026), (.062, R + .026), (.07, R + .004)], 'Accent' if q > .7 else 'Graphite', 60)
    n = V((sin(radians(a)), -cos(radians(a)), 0))
    ax = (Z.cross(n), n, Z)
    kit.box('Level body', c + n * (R + .02) + Z * (z0 + h * .46), (.16, .10, h * .60), 'Graphite', .018, ax)
    kit.box('Level', c + n * (R + .074) + Z * (z0 + h * (.18 + .28 * level)), (.075, .012, h * .56 * level), fluid, 0, ax)


def silo(x, y, R, z0, z1, mat, level=.6):
    """Hopper silo with cone and a tall sight strip onto the goods."""
    tank(x, y, R, z0, z1, mat, level)
    lathe('Silo cone', (x, y, z0 + .06), -Z, [(0, R), (R * .95, .16), (R * .95 + .16, .16)], 'Graphite', 48)
    lathe('Silo gate', (x, y, z0 - R * .95 - .02), -Z, [(0, .22), (.12, .22)], 'Accent', 28)
    legs(x, y, R * .92, F, z0 + .10)


def heap(c, size, mats, count, spread, seed=None):
    two.glow(c, size, kit.RNG, mats, count, spread)


def gantry(x0, x1, y0, y1, z, x, y, drop, grip='hook'):
    """Overhead crane: rails along x, bridge at x, trolley at y with a hoist rope of length drop."""
    for yy in (y0, y1):
        kit.box('Crane rail', ((x0 + x1) / 2, yy, z), (x1 - x0, .14, .20), 'Graphite', .012)
        kit.box('Rail head', ((x0 + x1) / 2, yy, z + .12), (x1 - x0, .06, .04), 'Machined_Steel', .004)
        kit.box('Bridge shoe', (x, yy, z + .22), (.90, .20, .18), 'Accent', .02)
    for s in (-1, 1):
        kit.box('Bridge', (x + s * .22, (y0 + y1) / 2, z + .40), (.14, y1 - y0 + .2, .24), 'Shell', .018)
    pod((x, y, z + .60), (.86, .66, .30), ((-Y, 1, 1), (Y, 1, 1), (Z, 1, 1), (X, 1, 1), (-X, 1, 1)))
    for s in (-1, 1):
        kit.cyl('Hoist rope', (x + s * .12, y, z + .42), (x + s * .12, y, z - drop + .1), .014, 'Graphite', sides=8, bevel=0)
    kit.box('Hoist block', (x, y, z - drop + .08), (.36, .20, .20), 'Accent', .02)
    if grip == 'frame':
        kit.box('Spreader', (x, y, z - drop - .06), (1.5, .16, .09), 'Safety_Yellow', .012)


def switchgear(p, x, y, w=1.5, h=1.95, d=.80):
    """Cabinet that carries the overhead line; the position must match the entry in HEADS."""
    top = cabinet(x, y, w, d, h)
    g.line_head(*p['head'])
    assert abs(p['head'][2] - top) < .12, (p['head'], top)


# ---------------------------------------------------------------- goods on the feeding tables
def load(kind, c):
    """A few pieces of the material at c, the middle of a table top."""
    c, r = V(c), kit.RNG
    lumps = {'coke': ('Coal',), 'quartz': ('White_Ore', 'Ore_Crystal_Light'), 'bauxite': ('Bauxite',), 'salt': ('White_Ore',), 'uranium': ('Uranium',),
             'lithium': ('Clean', 'White_Ore'), 'earth': ('Ore_Slate', 'Bauxite'), 'biomass': ('Leaf', 'Straw')}
    if kind in lumps:
        heap(c + Z * .03, .10, lumps[kind], 46, (.50, .30, .04))
    elif kind in ('steel', 'copper', 'aluminium', 'silicon', 'alloy'):
        mat = {'steel': 'Machined_Steel', 'copper': 'Copper', 'aluminium': 'Aluminium', 'silicon': 'Silicon', 'alloy': 'Gold'}[kind]
        for i in range(3):
            kit.box('Ingot', c + V(((i - 1) * .38, r.uniform(-.03, .03), .06)), (.20, .56, .115), mat, .024)
    elif kind in ('pcb', 'chip'):
        for i in range(3):
            board(c + V(((i - 1) * .40, 0, .03)), kind)
    elif kind == 'wafer':
        for i in range(2):
            cassette(c + V(((i - .5) * .55, 0, 0)))
    elif kind == 'cells':
        for i in range(4):
            for j in range(3):
                lathe('Cell', c + V(((i - 1.5) * .24, (j - 1) * .24, 0)), Z, [(0, .085), (.26, .085), (.27, .05), (.30, .05)], 'Teal', 20)
    elif kind == 'wire':
        for i in (-1, 1):
            lathe('Wire coil', c + V((i * .30, -.24, .22)), Y, [(0, .22), (.03, .22), (.03, .17), (.45, .17), (.45, .22), (.48, .22)], 'Copper', 32)
    elif kind == 'plastic':
        for i in (-1, 1):
            tray(c + X * i * .32, 'Pellet')
    elif kind == 'fuel':
        for i in range(3):
            kit.cyl('Spent element', c + V(((i - 1) * .26, -.38, .10)), c + V(((i - 1) * .26, .38, .10)), .085, 'Machined_Steel', sides=6)
    else:
        for i in (-1, 1):
            crate(c + V((i * .33, 0, .22)), (.58, .66, .44), 'Shell' if i < 0 else 'Graphite', 'Graphite' if i < 0 else 'Machined_Steel')


def tray(c, mat, w=.52, d=.62):
    c = V(c)
    kit.box('Tray', c + Z * .02, (w, d, .04), 'Graphite', .008)
    for s in (-1, 1):
        kit.box('Tray wall', c + V((s * (w / 2 - .02), 0, .11)), (.03, d, .20), 'Shell', .006)
        kit.box('Tray wall', c + V((0, s * (d / 2 - .02), .11)), (w, .03, .20), 'Shell', .006)
    if mat:
        heap(c + Z * .15, .045, (mat,), 70, (w / 2 - .06, d / 2 - .06, .02))


def board(c, kind='pcb', w=.30, d=.44):
    c, r = V(c), kit.RNG
    kit.box('Board', c, (w, d, .016), 'Board', .003)
    for _ in range(7):
        s = r.uniform(.03, .08)
        kit.box('Part', c + V((r.uniform(-.38, .38) * w, r.uniform(-.40, .40) * d, .020)), (s, s * r.uniform(.6, 1.3), .024), r.choice(('Black_Iron', 'Black_Iron', 'Gold', 'Machined_Steel')), 0)
    if kind == 'chip':
        kit.box('Chip', c + Z * .026, (.13, .13, .03), 'Machined_Steel', .004)


def cassette(c, k=7):
    c = V(c)
    for s in (-1, 1):
        kit.box('Cassette side', c + V((0, s * .23, .22)), (.36, .03, .40), 'Clean', .010)
    kit.box('Cassette foot', c + Z * .02, (.38, .48, .04), 'Clean', .008)
    for i in range(k):
        x = c.x - .14 + i * .28 / (k - 1)
        lathe('Wafer', (x, c.y, c.z + .24), X, [(0, .20), (.010, .20)], 'Silicon', 36)


def plant(c, size=.18, mat='Salad'):
    """Small leafy plant: six leaves round a stem."""
    c, r = V(c), kit.RNG
    a0 = r.uniform(0, tau)
    for i in range(6):
        a = a0 + i * tau / 6
        d, s = V((cos(a), sin(a), 0)), V((-sin(a), cos(a), 0))
        q = size * r.uniform(.8, 1.2)
        verts = [c, c + d * q * .55 + s * q * .30 + Z * q * .60, c + d * q * 1.05 + Z * q * .62, c + d * q * .55 - s * q * .30 + Z * q * .60]
        kit.mesh('Leaf', verts + [p - Z * .006 for p in verts], [(0, 1, 2, 3), (7, 6, 5, 4)], mat)


# ---------------------------------------------------------------- scene
def scene(ns, folder, ports, order, parts, names, gap=1.9, front=0.0, extra=None, middle=-2.0):
    """Fill the module dict ns with everything ../gebaeude/variant.py reads: one row of buildings in front of the old slab."""
    width = sum(4 * ports[k]['n'] for k in order) + gap * (len(order) - 1)
    x, places, views = middle - width / 2, {}, []
    rear = -3.5
    for k in order:
        n = ports[k]['n']
        places[k] = [(round(x + 2 * n, 2), rear - 2 * n)]
        x += 4 * n + gap
    x0, x1 = middle - width / 2, middle + width / 2
    deep = max(4 * ports[k]['n'] for k in order)
    a, b = int((x0 - 1.7 + 2.4) // 1.6), int((x1 + 1.2 + 2.4) // 1.6)
    side3 = any(s == 3 for k in order for _, _, s, _ in ports[k].get('items', ()))
    c = int((rear - deep - .8 - (1.4 if side3 else 0) - front + 3.01) // 1.3)
    west, east, south = -2.4 + 1.6 * a, -.8 + 1.6 * b, -3.01 + 1.3 * c
    wired = [k for k in order if 'head' in ports[k]]
    poles = [(-1.6 + places[k][0][0] + ports[k]['head'][0], -1.15) for k in wired]
    poles = poles or [(middle + d, -1.15) for d in (-13, 0, 13)]          # nothing to supply here, the line passes by
    places['Mast'] = poles + [(poles[0][0] - 13, -1.15)]
    places['Band'] = [(0, 0)]

    def belts():
        for k in order:
            (px, py), p = places[k][0], ports[k]
            for u, v, side, goods in p.get('items', ()):
                with posed(Matrix.Translation((px, py, 0)) @ pose(p['n'], u, v, side)):
                    g.infeed(False)
                    load(goods, (-2.62, -.55, 1.57))
            for u, side, v, out in p.get('pipes', ()):
                q, d = port(p['n'], u, side, v)
                q = q + V((px, py, 0))
                run('Pipe stub', [q, q + d * .42], .20)
                lathe('Blind cap', q + d * .42, d, [(0, .28), (.05, .28), (.09, .16)], 'Accent' if out else 'Graphite', 36)
        far = g.pole_points(*places['Mast'][-1])
        row = [g.pole_points(*q) for q in poles]
        g.line(far, row[0], .5)
        for q, w in zip(row, row[1:]):
            g.line(q, w, .04 + .0022 * (w[0] - q[0]).length ** 2)
        for k, q in zip(wired, row):
            (px, py), h = places[k][0], ports[k]['head']
            g.line([p + V((px, py, 0)) for p in g.head_points(*h)], q, .10)
        if extra:
            extra(places)

    ns.update(FEET=g.FEET, PLACES=places, SLABS=[((a, b), (c, -1))], TREE_GAP=2.0, TREE=[(west - 7, 2.6), (east + 6, 5.4), (east + 9, 9), (west - 10, 7)],
              OUTLINE=[(-2.392, 10.392, -3.0035, 2.1835), (west, east, south, -3.01), (max(west, -2.392), min(east, 10.392), south, 2.1835)],
              SOUTH=-70, MEADOWS=[(west - 10, east + 12, south - 15, 6)], OUTCROPS=[(west - 5, -2.5 - 4 * i) for i in range(6)],
              STANDS={k: (BIG[ports[k]['n']], (0, 1.5, 3.5, 5.4)[ports[k]['n']]) for k in order},
              OILS=[(places[k][0][0] + 1, south + 1.1, .18) for k in order[:3]], MODELS={'Mast': ROOT / 'gebaeude'},
              PARTS={**parts, 'Band': belts})
    # Cameras: one per building, then the whole row.
    for k in order:
        (px, py), n, h = places[k][0], ports[k]['n'], ports[k].get('h', 5)
        front_z = -py + 2 * n
        dist = max(2.35 * n + 2.6, h * 1.18 + 1.2) * ports[k].get('cam', 1)
        views.append(dict(id=k.lower(), eye=[round(px - dist * .52, 2), round(1.6 + h * .52, 2), round(front_z + dist, 2)],
                          target=[round(px + .1, 2), round(h * .43 + .35, 2), round(-py + n * .2, 2)], vfov=46))
    views[0]['id'] = 'detail'                 # check.py expects hero, detail and valley first
    hero = dict(id='hero', eye=[round(middle - width * .08, 2), 6.5, round(-rear + deep + width * .66 + 2, 2)], target=[middle, 4.0, 6], vfov=48)
    slant = dict(id='valley', eye=[round(x0 - 9, 2), 9.5, round(-rear + deep + 10.5, 2)], target=[round(min(middle - 2, x0 + 11), 2), 2.0, 6], vfov=42)
    views = [hero, views[0], slant, *views[1:]]
    ns['VIEWS'] = views
    (px, py) = places[order[0]][0]
    data = dict(width=1280, height=720, sun=[-.65, .76, .46], views=views, fire=[px, 1.6 if order[0] in ('Siliziumofen', 'Aluminium') else -50, -py + 1.0])      # the viewers always place this furnace light; buried without a furnace
    path = folder / 'views.json'
    text = json.dumps(data, indent=1)
    if not path.exists() or path.read_text() != text:
        path.write_text(text)
