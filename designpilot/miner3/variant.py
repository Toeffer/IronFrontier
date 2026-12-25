"""Third miner design: electric drilling tower for a colony, drilling straight into the deposit.

Baking, ground and valley come from ../miner2/variant.py; only the machine and palette differ."""
import importlib.util
from math import cos, sin, tau
from pathlib import Path

import numpy as np
from mathutils import Vector as V

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('miner2_variant', HERE.parent / 'miner2' / 'variant.py')
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)
kit, lathe, torus, circle = base.kit, base.lathe, base.torus, base.circle
X, Y, Z = base.X, base.Y, base.Z

SHELL, ACCENT, COOL, RUN = (.56, .53, .47), (.33, .046, .020), (.80, .92, 1.0), (.16, 1.0, .50)
LOW, HIGH = (1.56, .42), (.72, 4.20)     # leg offset from the axis and height, bottom and top

base.HERE = HERE
base.RED, base.WARM = SHELL, COOL        # smelter and conveyor share shell colour and lamps
base.RUST, base.RUNS = (.120, .080, .052), .40
base.CHIMNEY = V((0, 0, 60))             # nothing burns here, so no soot
base.DRILL = V((0, 0, 0))
base.HEAP = 1.55
base.BODIES = [(0, 1.25, 1.1, .35)]
base.FEET = [(a * LOW[0], b * LOW[0]) for a in (-1, 1) for b in (-1, 1)]
base.OILS = [(.9, -1.5, .20), (2.15, -1.15, .22), (-1.0, 1.9, .2), (6.6, -2.35, .30)]


def mound(x, y):
    """Broken ground of the deposit, highest where the auger enters."""
    d = np.hypot(x, y)
    lumps = .82 + .15 * np.sin(x * 7.1 + y * 3) + .13 * np.sin(y * 8.7 - x * 5)
    return .46 * np.exp(-(d / 1.0) ** 4) * lumps


base.mound = mound


def finishes():
    f = base.finish
    shell = f('Shell', SHELL, 0.0, .46, 'paint', .0008, .55, .85)
    accent = f('Accent', ACCENT, 0.0, .46, 'paint', .0008, .7, .85)
    graphite = f('Graphite', (.060, .064, .070), .35, .52, 'iron', .0012, .6)
    dark = f('Dark', (.020, .021, .023), .2, .66, 'plain', .0012)
    steel = f('Steel', (.42, .42, .42), 1.0, .30, 'steel', .0006)
    rod = f('Rod', (.60, .60, .60), 1.0, .14, 'steel', .0002, dust=.3)
    copper = f('Copper', (.60, .25, .125), 1.0, .28, 'brass', .0004, dust=.5)
    rubber = f('Rubber', (.020, .020, .021), 0.0, .75, 'plain', .0015)
    return dict(Orange_Enamel=shell, Shell=shell, Accent=accent, Graphite=graphite, Cast_Steel=graphite,
                Black_Iron=dark, Machined_Steel=steel, Chrome=rod, Copper=copper, Rubber=rubber,
                Lettering=dark, Cyan=base.lamp('Lamp', COOL, 3.2), Status=base.lamp('Status', RUN, 3.4))


# ---------------------------------------------------------------- building blocks
def leg_point(sx, sy, z):
    t = (z - LOW[1]) / (HIGH[1] - LOW[1])
    r = LOW[0] + t * (HIGH[0] - LOW[0])
    return V((sx * r, sy * r, z))


def bar(name, a, b, width, depth, mat, bevel=.012, side=X):
    """Beam whose width axis stays as close as possible to `side`."""
    a, b = V(a), V(b)
    w = (b - a).normalized()
    u = (side - w * side.dot(w)).normalized()
    return kit.box(name, (a + b) / 2, (width, depth, (b - a).length), mat, bevel, (u, w.cross(u), w))


def panel(c, w, h, u, v, mat='Shell', depth=.035, cut=.05, bolts=True):
    """Removable cover with a shadow gap and countersunk bolts."""
    c, u, v = V(c), V(u), V(v)
    n = u.cross(v)
    kit.plate('Cover', c + n * depth / 2, kit.cutrect(w, h, cut), depth, mat, u, v, .007)
    if bolts:
        for a in (-1, 1):
            for b in (-1, 1):
                p = c + u * a * (w / 2 - .055) + v * b * (h / 2 - .055) + n * depth
                lathe('Bolt recess', p - n * .004, n, [(0, .021), (.0055, .021)], 'Black_Iron', 14)
                kit.bolt(p + n * .001, n, .012)


def pod(c, size, faces, cut=.07):
    """Equipment module: dark core, light covers. faces: (normal, columns, rows)."""
    c, s = V(c), V(size)
    kit.box('Module core', c, size, 'Graphite', .03)
    for n, cols, rows in faces:
        n = V(n)
        v = Y if abs(n.z) > .5 else Z
        u = v.cross(n)
        w, h = abs(u.dot(s)) - .07, abs(v.dot(s)) - .07
        cw, rh = w / cols, h / rows
        o = c + n * abs(n.dot(s)) / 2
        for i in range(cols):
            for j in range(rows):
                panel(o + u * (cw * (i + .5) - w / 2) + v * (rh * (j + .5) - h / 2), cw - .022, rh - .022, u, v, cut=cut)


def cable(name, points, r=.028, mat='Rubber', rib=False):
    kit.hose(name, points, r, mat, rib)


# ---------------------------------------------------------------- machine
def landing_foot(foot):
    """Levelling ram, ball joint and wide pad."""
    lathe('Foot pad', foot - Z * .02, Z, [(0, .33), (.055, .34), (.075, .32), (.10, .17), (.16, .11)], 'Graphite', 40)
    torus('Pad rim', foot + Z * .045, Z, .335, .016, 'Machined_Steel', 40, 6)
    lathe('Ball joint', foot + Z * .11, Z, [(0, .05), (.03, .085), (.07, .10), (.11, .085), (.14, .05)], 'Machined_Steel', 24)
    kit.cyl('Levelling ram', foot + Z * .20, foot + Z * .46, .062, 'Chrome', sides=20)
    lathe('Leg housing', foot + Z * .34, Z, [(0, .13), (.02, .155), (.20, .155), (.24, .13)], 'Accent', 28)
    for i in range(6):
        d = V((cos(i * tau / 6), sin(i * tau / 6), 0))
        kit.bolt(foot + d * .235 + Z * .066, Z, .024)


def tower():
    for sx in (-1, 1):
        for sy in (-1, 1):
            a, b = leg_point(sx, sy, .46), leg_point(sx, sy, HIGH[1])
            w = (b - a).normalized()
            bar('Leg core', a, b, .20, .20, 'Graphite', .02)
            u = (X - w * X.dot(w)).normalized()
            v = w.cross(u)
            for lo, hi in ((.16, .30), (.31, .52), (.60, .76), (.77, .965)):
                p, q = a.lerp(b, lo), a.lerp(b, hi)
                m, length = (p + q) / 2, (q - p).length - .02
                for n, across in ((u * sx, v), (v * sy, u)):
                    side = across if across.cross(w).dot(n) > 0 else -across
                    panel(m + n * .098, .205, length, side, w, cut=.035, depth=.032)
            # Collar where the ring frame meets the leg.
            m = leg_point(sx, sy, 2.78)
            bar('Leg node', m - w * .13, m + w * .13, .29, .29, 'Accent', .025)
            for n in (u * sx, v * sy):
                for t in (-.07, .07):
                    kit.bolt(m + n * .146 + w * t, n, .028)
            landing_foot(V((sx * LOW[0], sy * LOW[0], 0)))
    # Ring frame at working height, and a lower tie on the three closed sides.
    for i, (sx, sy, tx, ty) in enumerate(((-1, -1, 1, -1), (1, -1, 1, 1), (1, 1, -1, 1), (-1, 1, -1, -1))):
        a, b = leg_point(sx, sy, 2.78), leg_point(tx, ty, 2.78)
        d = (b - a).normalized()
        n = d.cross(Z)
        bar('Ring frame', a, b, .15, .17, 'Graphite', .014, Z)
        panel((a + b) / 2 + n * .083, (b - a).length - .42, .13, d, Z, depth=.026, cut=.02)
        top_a, top_b = leg_point(sx, sy, 4.05), leg_point(tx, ty, 4.05)
        mid = (a + b) / 2
        for q in (top_a, top_b):
            kit.cyl('Upper brace', mid + Z * .09, q, .030, 'Graphite', sides=14)
        kit.box('Brace node', mid + Z * .10, (.20, .09, .12) if i % 2 == 0 else (.09, .20, .12), 'Accent', .015)
        if i:
            p, q = leg_point(sx, sy, .66), leg_point(tx, ty, .66)
            bar('Lower tie', p, q, .13, .13, 'Graphite', .014, Z)
    for sy, ty in ((-1, 1), (1, -1)):
        kit.cyl('Side brace', leg_point(-1, sy, .74), leg_point(-1, ty, 2.66), .030, 'Graphite', sides=14)


def crown():
    z = HIGH[1] + .24
    pod((0, 0, z), (1.72, 1.72, .46), ((-Y, 1, 1), (X, 2, 1), (-X, 2, 1), (Y, 1, 1), (Z, 2, 2)))
    kit.box('Crown flange', (0, 0, z - .255), (1.80, 1.80, .06), 'Graphite', .015)
    kit.plate('Accent stripe', (0, -.900, z - .125), kit.cutrect(1.42, .035, .004), .012, 'Accent', X, Z, .002)
    base.label('IRON FRONTIER', (0, -.8965, z + .035), .135, X, Z, 'Black_Iron')
    kit.plate('Accent stripe', (-.900, 0, z - .125), kit.cutrect(1.42, .035, .004), .012, 'Accent', -Y, Z, .002)
    base.label('M-01', (-.8965, -.42, z + .035), .16, -Y, Z, 'Black_Iron')
    # Work lights under the crown aim into the drilling bay.
    for x in (-.42, .42):
        kit.box('Work light body', (x, -.80, z - .32), (.38, .13, .09), 'Graphite', .015)
        kit.box('Work light lens', (x, -.80, z - .368), (.32, .085, .016), 'Cyan', .004)
        kit.box('Work light lens', (x, -.868, z - .32), (.30, .012, .035), 'Cyan', .003)
    # Mast head: sensor dome, aerial and beacon.
    lathe('Sensor base', (.42, .35, z + .26), Z, [(0, .17), (.05, .17), (.07, .14)], 'Graphite', 28)
    lathe('Sensor dome', (.42, .35, z + .33), Z, [(0, .135), (.05, .128), (.09, .105), (.12, .065), (.135, .02)], 'Shell', 28)
    kit.cyl('Aerial', (-.52, .45, z + .24), (-.52, .45, z + .74), .014, 'Graphite', sides=10, bevel=0)
    lathe('Aerial foot', (-.52, .45, z + .25), Z, [(0, .06), (.03, .06), (.09, .025)], 'Machined_Steel', 18)
    lathe('Beacon', (-.52, .45, z + .72), Z, [(0, .026), (.05, .026), (.065, .012)], 'Status', 14)
    kit.vent('Crown intake', (0, .30, z + .275), .62, .42, X, Y, rows=5)


def drill():
    # Continuous auger running into the rock.
    kit.cyl('Drill string', (0, 0, .05), (0, 0, 2.28), .145, 'Machined_Steel', sides=28)
    verts, faces = [], []
    turns, steps, z0, z1 = 5.2, 260, .06, 2.02
    for i in range(steps + 1):
        f = i / steps
        a, z = f * turns * tau, z0 + (z1 - z0) * f
        r = .57 * min(1, .72 + f * 1.4) * min(1, (1 - f) * 14 + .35)
        d = V((cos(a), sin(a), 0))
        inner = .12
        rows = [inner + (r - inner) * k / 4 for k in range(5)]
        for q in rows:
            verts.append(d * q + Z * (z - .032 + .018 * q / r))
        for q in reversed(rows):
            verts.append(d * q + Z * (z + .032 - .018 * q / r))
    n = 10
    for i in range(steps):
        faces += [(n * i + j, n * i + (j + 1) % n, n * i + n + (j + 1) % n, n * i + n + j) for j in range(n)]
    faces += [tuple(reversed(range(n))), tuple(range(n * steps, n * steps + n))]
    kit.mesh('Auger flight', verts, faces, 'Machined_Steel')
    # Drill collar on the ground guides string and rails.
    ring_z = .76
    kit.ring('Collar ring', (0, 0, ring_z), circle(.88), circle(.66), .17, 'Graphite', X, Y, .014)
    kit.ring('Collar wear ring', (0, 0, ring_z + .09), circle(.725), circle(.645), .03, 'Machined_Steel', X, Y, .006)
    for i in range(12):
        a = (i + .5) * tau / 12
        d, t = V((cos(a), sin(a), 0)), V((-sin(a), cos(a), 0))
        panel(d * .858 + Z * ring_z, .39, .12, t, Z, cut=.02, depth=.03, bolts=False)
        kit.bolt(d * .805 + Z * (ring_z + .088), Z, .022)
    for sx in (-1, 1):
        for sy in (-1, 1):
            d = V((sx, sy, 0)).normalized()
            bar('Collar arm', d * .84 + Z * ring_z, leg_point(sx, sy, ring_z), .12, .12, 'Graphite', .012, Z)
    # Guide rails and the electric top drive riding on them.
    for s in (-1, 1):
        bar('Guide rail', (s * .78, 0, .82), (s * .78, 0, 4.20), .10, .15, 'Graphite', .010)
        for y in (-.055, .055):
            bar('Rail track', (s * .722, y, .86), (s * .722, y, 4.18), .022, .030, 'Machined_Steel', .003)
        bar('Drive screw', (s * .78, -.115, .88), (s * .78, -.115, 4.16), .034, .034, 'Chrome', 0)
        for z in (2.50, 3.16):
            kit.box('Carriage block', (s * .735, 0, z), (.17, .27, .20), 'Accent', .018)
            for y in (-.09, .09):
                kit.bolt((s * .735 + .03, -.137, z + y * .6), -Y, .018)
            bar('Carriage arm', (s * .36, 0, z), (s * .70, 0, z), .17, .13, 'Graphite', .012, Z)
    lathe('Drill chuck', (0, 0, 2.08), Z, [(0, 0.183), (.03, 0.232), (.13, 0.232), (.16, 0.305), (.24, 0.305), (.26, 0.256)], 'Machined_Steel', 36)
    lathe('Motor core', (0, 0, 2.32), Z, [(0, 0.403), (.05, 0.525), (1.0, 0.525), (1.06, 0.415), (1.12, 0.244)], 'Graphite', 48)
    lathe('Status ring', (0, 0, 2.415), Z, [(0, 0.534), (.035, 0.534)], 'Status', 48)
    for z in (2.38, 3.27):
        lathe('Motor band', (0, 0, z), Z, [(0, 0.525), (.004, 0.551), (.028, 0.551), (.032, 0.525)], 'Accent' if z > 3 else 'Machined_Steel', 48)
    n = 8
    for i in range(n):
        a = (i + .5) * tau / n
        d, t = V((cos(a), sin(a), 0)), V((-sin(a), cos(a), 0))
        panel(d * .518 + Z * 3.045, .355, .36, t, Z, cut=.035, depth=.045)
        for k in range(5):
            q = a + (k - 2) * .125
            e, g = V((cos(q), sin(q), 0)), V((-sin(q), cos(q), 0))
            kit.box('Cooling fin', e * .553 + Z * 2.655, (.016, .085, .32), 'Graphite', 0, (g, e, Z))
        kit.box('Winding', d * .526 + Z * 2.655, (.38, .02, .27), 'Copper', 0, (t, d, Z))
    kit.cyl('Feed rod', (0, 0, 3.40), (0, 0, 4.20), .105, 'Chrome', sides=28)
    lathe('Rod gland', (0, 0, 4.02), Z, [(0, .13), (.03, .17), (.18, .17)], 'Graphite', 32)
    # Energy chain feeds the moving drive.
    path = [V((.30, -.30, 3.42 + i * .052)) for i in range(12)]
    for i, p in enumerate(path):
        kit.box('Energy chain', p, (.13, .075, .044), 'Rubber', .006)
        if i % 2:
            kit.box('Chain clip', p - Y * .039, (.10, .006, .016), 'Graphite', 0)
    bar('Chain guide', (.30, -.255, 3.72), (.30, -.255, 4.20), .16, .02, 'Graphite', .004)


def processing():
    """Ore leaves the collar through an enclosed lift; same outlet position as before."""
    c = V((1.60, -.55, 1.32))
    pod((1.18, -.55, 1.30), (.76, 1.16, 1.16), ((-Y, 1, 2), (Z, 1, 1), (Y, 1, 2), (-X, 2, 1)))
    bar('Ore lift', (.74, -.42, .90), (1.04, -.50, 1.30), .44, .30, 'Graphite', .03, Y)
    kit.box('Module cradle', (1.18, -.55, .66), (.62, 1.0, .14), 'Graphite', .015)
    kit.plate('Discharge throat', (1.50, -.55, 1.32), kit.cutrect(1.21, .94, .10), .25, 'Black_Iron', Y, Z)
    kit.ring('Discharge collar', c + X * .05, kit.cutrect(1.30, 1.03, .13), kit.cutrect(.99, .75, .09), .24, 'Shell', Y, Z, .018)
    kit.ring('Discharge band', c + X * -.02, kit.cutrect(1.325, 1.055, .14), kit.cutrect(1.2, .93, .1), .055, 'Accent', Y, Z, .006)
    kit.ring('Discharge lip', c + X * .188, kit.cutrect(1.06, .82, .10), kit.cutrect(.91, .67, .08), .075, 'Machined_Steel', Y, Z, .009)
    kit.panel_bolts(c + X * .172, 1.29, 1.00, Y, Z, count=4, size=.022)
    kit.light_strip('Outlet light', c + X * .10 + Z * .60, .46, .045, Y, Z)
    # Inspection window onto the crusher and its controls.
    kit.ring('Window frame', (1.14, -1.178, 1.60), kit.cutrect(.42, .28, .05), kit.cutrect(.32, .18, .03), .035, 'Graphite', bevel=.006)
    kit.plate('Window', (1.14, -1.170, 1.60), kit.cutrect(.33, .19, .03), .012, 'Black_Iron', bevel=0)
    kit.plate('Accent stripe', (1.18, -1.170, 1.115), kit.cutrect(.52, .04, .004), .012, 'Accent', X, Z, .002)
    kit.box('Status light', (1.38, -1.185, 1.60), (.030, .014, .16), 'Status', .003)
    for i in range(3):
        kit.box('Module louvre', (1.18, -1.178, .84 + i * .055), (.44, .020, .022), 'Black_Iron', .003)


def insulator(c):
    lathe('Insulator', c, Z, [(0, .085), (.03, .085), (.045, .05), (.07, .05), (.08, .078), (.10, .078),
                              (.115, .046), (.14, .046), (.15, .068), (.17, .068), (.185, .04), (.22, .04)], 'Shell', 24)


HEAD = (-.70, -.15, HIGH[1] + .47)     # overhead line on the crown


def line_head(x, y, z):
    """Roof connection for the overhead line: three insulators in a row along y. Conductors end at head_points()."""
    kit.box('Line head base', (x, y, z + .05), (.30, 1.00, .10), 'Graphite', .015)
    panel((x, y, z + .10), .24, .94, X, Y, depth=.025, cut=.04)
    for i in (-1, 0, 1):
        insulator((x, y + i * .32, z + .12))
        kit.box('Line terminal', (x, y + i * .32, z + .355), (.12, .07, .035), 'Copper', .006)
        kit.bolt((x, y + i * .32, z + .372), Z, .022)
    kit.box('Status light', (x, y - .506, z + .055), (.14, .010, .022), 'Status', .002)


def head_points(x, y, z):
    return [V((x, y + i * .32, z + .37)) for i in (-1, 0, 1)]


def line(a, b, sag=.22):
    """Three conductors with slack."""
    for p, q in zip(a, b):
        kit.hose('Conductor', [p.lerp(q, k / 7) - Z * 4 * sag * (k / 7) * (1 - k / 7) for k in range(8)], .016, 'Graphite')


def electrics():
    """Mains connection, transformer with copper busbars and dust filter."""
    pod((-.45, 1.27, 1.42), (1.10, .62, 1.50), ((-Y, 2, 2), (-X, 1, 2), (Y, 2, 2), (Z, 1, 1)))
    pod((.68, 1.27, 1.22), (.92, .62, 1.10), ((-Y, 1, 1), (X, 1, 2), (Y, 1, 2)))
    kit.vent('Filter intake', (.68, .905, 1.22), .66, .72, rows=7)
    for y in (1.05, 1.49):
        kit.box('Module rail', (.12, y, .62), (2.30, .11, .12), 'Graphite', .012)
    # Three insulated copper bars carry power up into the tower.
    for i in range(3):
        x = -.78 + i * .32
        insulator((x, 1.27, 2.20))
        kit.box('Busbar', (x, 1.27, 2.44), (.075, .16, .025), 'Copper', .004)
        kit.bolt((x, 1.27, 2.452), Z, .024)
        cable('Feeder', [(x, 1.20, 2.45), (x, 1.06, 2.50), (x * .9, .98, 2.80), (x * .8, .88, 3.3), (x * .7, .76, 3.85), (x * .7, .70, 4.20)], .022)
    # Heat sink of the inverter, seen from the service side.
    for i in range(13):
        kit.box('Heat sink fin', (-1.085, 1.05 + i * .037, 1.76), (.13, .010, .56), 'Graphite', 0)
    line_head(*HEAD)
    # Dust extraction hose from collar to filter.
    lathe('Hose flange', (.40, .62, .94), V((0, .35, 1)), [(-.12, .15), (0, .15), (.05, .12)], 'Machined_Steel', 28)
    cable('Extraction hose', [(.40, .64, .98), (.40, .68, 1.12), (.34, .72, 1.40), (.30, .72, 1.75), (.40, .88, 1.98), (.56, 1.08, 1.96), (.62, 1.16, 1.80)], .085, 'Rubber', True)


def deposit():
    """Outcrop of the vein that the tower stands over."""
    r = kit.RNG
    for i in range(46):
        a = i * 2.4 + r.uniform(-.3, .3)
        d = r.uniform(.62, 1.42)
        x, y = d * cos(a), d * sin(a)
        size = r.uniform(.17, .34) * (1.35 - .55 * d)
        kit.ore_cluster((x, y, float(mound(x, y)) - size * .3), size, crystal=i % 4 != 1)


def new_miner():
    tower()
    crown()
    drill()
    processing()
    electrics()
    deposit()


base.finishes, base.new_miner = finishes, new_miner
build = base.build
