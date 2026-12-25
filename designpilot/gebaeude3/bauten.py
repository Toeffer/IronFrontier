"""Assembly plant, coal generator and water pump, tied to the grid by poles and overhead lines.

Conventions and shared parts: ../gebaeude/bauten.py and ../gebaeude2/bauten.py. The assembly plant covers 2 x 2 cells."""
import importlib.util
import sys
from math import acos, atan2, cos, sin, radians, tau
from pathlib import Path

import bpy
from mathutils import Matrix, Vector as V

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('gebaeude2_bauten', HERE.parent / 'gebaeude2' / 'bauten.py')
two = importlib.util.module_from_spec(spec)
spec.loader.exec_module(two)
g, li, m3, base, kit, lathe, torus = two.g, two.li, two.m3, two.base, two.kit, two.lathe, two.torus
bar, panel, pod, cable, at, posed, glow = two.bar, two.panel, two.pod, two.cable, two.at, two.posed, two.glow
X, Y, Z, FEET, finishes, BIG = two.X, two.Y, two.Z, two.FEET, two.finishes, two.BIG


# ---------------------------------------------------------------- assembly plant
def robot(foot, target, tool, height=1.25, a=1.05, b=1.10):
    """Six-axis arm; elbow and shoulder follow from the target of the wrist (two-link solution)."""
    foot, target = V(foot), V(target)
    wrist = target + Z * .42
    d = wrist - foot
    out = V((d.x, d.y, 0)).normalized()
    side = Z.cross(out)
    shoulder = foot + Z * height + out * .12
    e = wrist - shoulder
    q = min(e.length, a + b - .01)
    angle = atan2(e.z, e.dot(out)) + acos((a * a + q * q - b * b) / (2 * a * q))
    elbow = shoulder + (out * cos(angle) + Z * sin(angle)) * a
    lathe('Robot plinth', foot, Z, [(0, .46), (.05, .48), (.12, .48), (.16, .40), (.42, .36), (.46, .38)], 'Graphite', 48)
    lathe('Robot band', foot + Z * .47, Z, [(0, .385), (.05, .385)], 'Accent', 48)
    lathe('Robot turret', foot + Z * .53, Z, [(0, .36), (.06, .39), (.30, .37), (.46, .28), (.50, .20)], 'Shell', 48)
    for i in range(8):
        n = V((cos(i * tau / 8), sin(i * tau / 8), 0))
        kit.bolt(foot + n * .435 + Z * .125, Z, .024)
    kit.box('Shoulder block', shoulder - Z * .12, (.40, .36, .46), 'Graphite', .05, (out, side, Z))
    for p, r, w in ((shoulder, .235, .30), (elbow, .185, .25)):
        lathe('Joint', p - side * w, side, [(0, r - .04), (.03, r), (2 * w - .03, r), (2 * w, r - .04)], 'Graphite', 40)
        for s in (-1, 1):
            lathe('Joint cap', p + side * s * w, side * s, [(0, r - .035), (.025, r - .04), (.035, r - .08)], 'Accent', 36)
            torus('Joint light', p + side * s * (w + .012), side, r - .02, .008, 'Status', 36, 5)
    for p, t, w, h, r0, r1 in ((shoulder, elbow, .30, .27, .20, .16), (elbow, wrist, .22, .21, .16, .10)):
        w_ = (t - p).normalized()
        n = side.cross(w_)
        k = (t - p).length
        verts = [p + w_ * z + side * sx * x + n * sy * y for z, x, y in ((r0, w / 2, h / 2), (k - r1, w / 2 * .74, h / 2 * .72)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        kit.mesh('Arm shell', verts, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'Shell', .045)
        bar('Arm spine', p + w_ * .05 + n * (h * .5), t - w_ * .12 + n * (h * .36), .09, .05, 'Graphite', .012, side)
    cable('Robot hose', [shoulder - out * .22 + Z * .05, shoulder - out * .30 + Z * .32, elbow - out * .22 + Z * .06, elbow + Z * .27, elbow.lerp(wrist, .45) + Z * .20, wrist + Z * .13], .034, 'Rubber', True)
    lathe('Wrist', wrist + Z * .10, -Z, [(0, .07), (.02, .11), (.14, .11), (.17, .085), (.24, .085)], 'Graphite', 32)
    lathe('Tool flange', wrist - Z * .13, -Z, [(0, .105), (.045, .105)], 'Accent', 32)
    if tool == 'weld':
        lathe('Torch', wrist - Z * .17, -Z, [(0, .055), (.10, .055), (.15, .030), (.23, .018)], 'Copper', 24)
        glow(target + Z * .008, .040, kit.RNG, ('Furnace_Yellow',), 3, (.02, .02, .005))
        torus('Weld light', target + Z * .10, Z, .045, .012, 'Cyan', 20, 6)
    elif tool == 'driver':
        kit.box('Driver body', wrist - Z * .24, (.13, .13, .15), 'Shell', .016)
        kit.cyl('Driver spindle', wrist - Z * .31, target + Z * .012, .022, 'Chrome', sides=16)
        lathe('Driver head', target + Z * .05, -Z, [(0, .036), (.05, .036)], 'Machined_Steel', 6)
    else:
        kit.box('Gripper body', wrist - Z * .22, (.44, .13, .09), 'Graphite', .014, (side, out, Z))
        for s in (-1, 1):
            kit.box('Gripper finger', wrist + side * s * .19 - Z * .34, (.045, .11, .20), 'Machined_Steel', .008, (side, out, Z))
            kit.box('Gripper pad', wrist + side * s * .155 - Z * .40, (.025, .10, .09), 'Rubber', .004, (side, out, Z))


def frame(c, size=(.98, .98, .72), done=True):
    """Product: machine frame of steel beams with bolted corner nodes."""
    c, (w, d, h) = V(c), size
    t = .085
    for sx in (-1, 1):
        for sy in (-1, 1):
            kit.box('Frame post', c + V((sx * (w - t) / 2, sy * (d - t) / 2, h / 2)), (t, t, h), 'Machined_Steel', .008)
            for z in ((.06, h - .06) if done else (.06,)):
                kit.box('Frame node', c + V((sx * (w - t) / 2, sy * (d - t) / 2, z)), (t + .045, t + .045, .11), 'Accent', .010)
                kit.bolt(c + V((sx * (w - t) / 2, sy * ((d - t) / 2 + .066), z)), Y * sy, .020)
                kit.bolt(c + V((sx * ((w - t) / 2 + .066), sy * (d - t) / 2, z)), X * sx, .020)
    for z in (.045, h - .045):
        for s in (-1, 1):
            if z > .1 and not done and s > 0:
                continue
            kit.box('Frame beam', c + V((0, s * (d - t) / 2, z)), (w - t, t * .85, t * .85), 'Machined_Steel', .008)
            kit.box('Frame beam', c + V((s * (w - t) / 2, 0, z)), (t * .85, d - t, t * .85), 'Machined_Steel', .008)
    for s in (-1, 1):
        bar('Frame brace', c + V((-w / 2 + t, s * (d - t) / 2, .09)), c + V((w / 2 - t, s * (d - t) / 2, h - .09)), .045, .030, 'Graphite', .005, Y)


def girder(c, length=.92):
    """Steel beam with an I section, lying along y."""
    c = V(c)
    for z, w, h in ((-.055, .13, .024), (.055, .13, .024), (0, .026, .10)):
        kit.box('Steel beam', c + Z * z, (w, length, h), 'Machined_Steel', .004)


def table(x0, x1, y, width=.78, z=1.24):
    for s in (-1, 1):
        kit.box('Table side', ((x0 + x1) / 2, y + s * (width / 2 + .045), z), (x1 - x0, .07, .20), 'Shell', .014)
        kit.box('Table band', ((x0 + x1) / 2, y + s * (width / 2 + .083), z - .05), (x1 - x0 - .16, .010, .03), 'Accent', .002)
        for x in (x0 + .16, x1 - .16):
            bar('Table leg', (x, y + s * width / 2, .70), (x, y + s * width / 2, z - .08), .11, .11, 'Graphite', .012)
    n = max(2, int((x1 - x0) / .13))
    for i in range(n):
        x = x0 + (i + .5) * (x1 - x0) / n
        kit.cyl('Table roller', (x, y - width / 2, z), (x, y + width / 2, z), .048, 'Machined_Steel', sides=16, bevel=.003)


def hall():
    """Open portal frame: name in front, ring light over the turntable."""
    top = 4.62
    for x in (-3.36, 3.36):
        for y in (-3.36, 3.36):
            low = 2.32 if x < 0 else .70
            low = .70
            bar('Hall post', (x, y, low), (x, y, top - .16), .28, .28, 'Graphite', .025)
            for n in (X, -X, Y, -Y):
                for z0, z1 in ((.80, 1.86), (1.89, 2.62), (2.90, 3.64), (3.67, 4.40)):
                    panel(V((x, y, (z0 + z1) / 2)) + n * .14, .25, z1 - z0, Z.cross(n), Z, cut=.04, depth=.034)
            kit.box('Hall node', (x, y, 2.76), (.40, .40, .24), 'Accent', .03)
            for n in ((-Y if y < 0 else Y), (X if x > 0 else -X)):
                for s in (-1, 1):
                    kit.bolt(V((x, y, 2.76)) + n * .20 + Z.cross(n) * s * .11, n, .030)
        kit.box('Hall beam', (x, 0, top), (.30, 6.90, .34), 'Graphite', .025)
        s = 1 if x > 0 else -1
        for i in range(4):
            panel((x + s * .15, (i - 1.5) * 1.66, top), 1.62, .29, Y * s, Z, cut=.045)
    for y in (-3.36, 3.36):
        s = 1 if y > 0 else -1
        kit.box('Hall beam', (0, y, top), (6.60, .30, .42), 'Graphite', .025)
        for i in range(3):
            panel(((i - 1) * 2.16, y + s * .15, top), 2.12, .38, X * -s, Z, cut=.05)
    kit.plate('Accent stripe', (0, -3.552, top - .115), kit.cutrect(1.90, .036, .004), .012, 'Accent', X, Z, .002)
    base.label('ASSEMBLER 09', (0, -3.5485, top + .035), .19, X, Z, 'Black_Iron')
    for x in (-2.4, -1.2, 1.2, 2.4):
        g.work_light(x, -3.36, top - .26, .46)
    for x in (-1.30, 1.10):
        kit.box('Cross beam', (x, 0, top + .06), (.18, 6.50, .20), 'Graphite', .018)
    # Roof covers over the rear half, open above the front.
    for i in range(3):
        for j in range(2):
            kit.plate('Roof plate', ((i - 1) * 2.14, 1.10 + j * 1.52, top + .20), kit.cutrect(2.08, 1.46, .10), .05, 'Shell' if (i + j) % 2 == 0 else 'Graphite', X, Y, .010)
    c = V((-.10, .05, 3.86))
    kit.ring('Ring light body', c, g.circle(1.14, 64), g.circle(.94, 64), .12, 'Graphite', X, Y, .014)
    kit.ring('Ring light', c - Z * .066, g.circle(1.09, 64), g.circle(.99, 64), .014, 'Cyan', X, Y, 0)
    for x in (-1.30, 1.10):
        for s in (-1, 1):
            kit.cyl('Ring hanger', (c.x + (.82 if x > 0 else -.82), s * .62 + c.y, 3.90), (x, s * .62 + c.y, top - .02), .020, 'Machined_Steel', sides=12, bevel=0)


def assembler():
    """Beams, screws and a third part come in; three robots work round a turntable; frames leave right."""
    two.deck()
    r = kit.RNG
    for y in (-2, 2):
        with at(-10, y):
            li.inlet()
    with posed(Matrix.Translation((-2, -2, 0)) @ Matrix.Rotation(radians(90), 4, 'Z')), at(-8):
        li.inlet()
    with at(2, 2):
        pod((1.16, -.55, 1.30), (.66, 1.06, 1.18), ((-Y, 1, 1), (Z, 1, 1), (Y, 1, 1)))
        g.outlet()
    front, rear, c = -2.55, 1.45, V((-.10, .05, 0))
    # Turntable with the frame in work.
    lathe('Turntable foot', c + Z * .69, Z, [(0, 1.30), (.06, 1.34), (.12, 1.34), (.16, 1.20), (.34, 1.14)], 'Graphite', 72)
    li.C = c
    for i in range(12):
        li.arc('Turntable cover', 1.14, 1.235, .87, 1.02, i * 30 + 1.4, i * 30 + 28.6, 'Shell')
    lathe('Turntable light', c + Z * 1.035, Z, [(0, 1.17), (.026, 1.17)], 'Cyan', 72)
    lathe('Turntable', c + Z * 1.07, Z, [(0, 1.22), (.02, 1.25), (.08, 1.25), (.10, 1.22)], 'Machined_Steel', 72)
    for i in range(24):
        a = i * tau / 24
        kit.box('Index mark', c + V((1.16 * cos(a), 1.16 * sin(a), 1.172)), (.07, .022, .006), 'Accent' if i % 6 == 0 else 'Black_Iron', 0, (V((cos(a), sin(a), 0)), V((-sin(a), cos(a), 0)), Z))
    for sx in (-1, 1):
        for sy in (-1, 1):
            kit.box('Clamp foot', c + V((sx * .52, sy * .52, 1.23)), (.26, .26, .12), 'Graphite', .016)
            kit.box('Clamp', c + V((sx * .635, sy * .52, 1.36)), (.06, .16, .20), 'Accent', .012)
    frame(c + Z * 1.29, (1.12, 1.12, .86), False)
    girder(c + V((.52, 0, 2.16)), 1.02)
    # Feeds: beams in front, screws in trays behind.
    table(-2.88, -1.94, front)
    for i in range(3):
        girder((-2.70 + i * .28, front, 1.36), .66)
    girder((-2.56, front, 1.49), .66)
    # The third part comes in from the front and ends within reach of the handler.
    with posed(Matrix.Translation((-1.45, 0, 0)) @ Matrix.Rotation(radians(90), 4, 'Z')):
        table(-2.90, -1.98, 0, .66)
    for y in (-2.68, -2.20):
        lathe('Copper coil', (-1.45, y, 1.30), Z, [(0, .22), (.03, .22), (.03, .16), (.26, .16), (.26, .22), (.29, .22)], 'Copper', 36)
    table(-2.88, -1.66, rear)
    for i in range(2):
        t = V((-2.52 + i * .56, rear, 1.36))
        kit.box('Tray', t - Z * .03, (.48, .62, .04), 'Graphite', .008)
        for s in (-1, 1):
            kit.box('Tray wall', t + X * s * .23 + Z * .03, (.03, .62, .15), 'Shell', .006)
            kit.box('Tray wall', t + Y * s * .30 + Z * .03, (.48, .03, .15), 'Shell', .006)
        for k in range(34):
            p = t + V((r.uniform(-.18, .18), r.uniform(-.25, .25), r.uniform(0, .06)))
            q = V((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-.3, .3))).normalized()
            kit.cyl('Screw', p - q * .045, p + q * .045, .013, 'Machined_Steel', sides=7, bevel=0)
            kit.cyl('Screw head', p + q * .045, p + q * .068, .026, 'Machined_Steel', sides=6, bevel=0)
    # Robots: beam handler, welder, screwdriver.
    robot((-1.92, -.62, .70), (-.62, -.42, 2.20), 'driver')
    robot((1.36, -1.78, .70), (.36, -.46, 1.44), 'weld')
    robot((1.92, -.30, .70), (.48, .05, 2.20), 'grip')
    # Finished frames on the way out.
    table(1.16, 2.82, rear, .94)
    frame((1.72, rear, 1.29), (.84, .84, .52))
    kit.ring('Entry frame', (2.80, rear, 1.52), kit.cutrect(1.06, .92, .08), kit.cutrect(.88, .72, .05), .08, 'Shell', Y, Z, .012)
    kit.plate('Entry', (2.81, rear, 1.52), kit.cutrect(.90, .74, .05), .03, 'Black_Iron', Y, Z)
    # Control desk, parts store, drive cabinets behind.
    pod((2.72, -2.70, 1.20), (.90, .60, 1.00), ((-Y, 1, 1), (X, 1, 1), (-X, 1, 1), (Y, 1, 1)))
    kit.box('Desk top', (2.72, -2.74, 1.74), (1.00, .74, .06), 'Graphite', .014, (X, V((0, .96, .28)), V((0, -.28, .96))))
    for s in (-1, 0, 1):
        kit.box('Desk display', (2.72 + s * .30, -2.75, 1.775), (.25, .40, .012), 'Black_Iron', .004, (X, V((0, .96, .28)), V((0, -.28, .96))))
        for k in range(4):
            kit.box('Display line', (2.72 + s * .30 - .03 + .02 * (k % 2), -2.88 + k * .085, 1.748 + k * .025), (.13 + .03 * (k % 3), .016, .006), 'Status' if k == (s + 1) else 'Cyan', 0, (X, V((0, .96, .28)), V((0, -.28, .96))))
    for i, x in enumerate((-2.30, -1.44)):
        g.crate((x, 2.70, 1.00), (.76, .62, .60), ('Shell', 'Accent')[i], 'Graphite', ('T1', 'T2')[i])
    g.crate((-1.86, 2.70, 1.60), (.76, .62, .56), 'Shell', 'Graphite', 'T3')
    pod((.70, 3.02, 1.56), (2.90, .70, 1.72), ((-Y, 4, 2), (Y, 4, 2), (X, 1, 2), (-X, 1, 2), (Z, 4, 1)))
    for i in range(4):
        kit.box('Cabinet light', (-.36 + i * .707, 2.632, 2.18), (.22, .012, .028), 'Status' if i != 2 else 'Cyan', .002)
    for x in (.0, 1.4):
        kit.vent('Cabinet vent', (x, 3.41, 1.20), .60, .50, -X, Z, rows=5)
    two.railing([(-1.0, -3.55), (2.0, -3.55)])
    hall()
    g.line_head(*HEADS['Montage'])


# ---------------------------------------------------------------- coal generator
def coal_cell():
    """Carbon fuel cell: coal is turned into power directly in three glowing stacks, no boiler and no chimney."""
    g.chassis()
    r = kit.RNG
    with at(-8):
        li.inlet()
    # Lift and screw conveyor above the stacks.
    kit.box('Lift foot', (-1.36, .28, 1.30), (.52, .64, 1.16), 'Graphite', .02)
    pod((-1.36, .30, 2.72), (.50, .58, 1.72), ((-Y, 1, 3), (-X, 1, 3), (X, 1, 3), (Y, 1, 3)))
    kit.box('Lift head', (-1.36, .30, 3.62), (.58, .66, .12), 'Accent', .02)
    a, yy, zz = -1.12, .02, 3.36
    lathe('Screw trough', (-1.16, yy, zz), X, [(0, .235), (.06, .25), (.10, .235), (.12, .20)], 'Graphite', 40)
    lathe('Screw tube', (-1.08, yy, zz), X, [(0, .205), (2.40, .205)], 'Glass', 40)
    kit.cyl('Screw shaft', (-1.1, yy, zz), (1.36, yy, zz), .040, 'Machined_Steel', sides=16)
    verts, faces, n = [], [], 200
    for i in range(n + 1):
        t = i / n * 9 * tau
        for q in (.04, .185):
            for e in (-.008, .008):
                verts.append(V((-1.06 + 2.36 * i / n + e, yy + q * cos(t), zz + q * sin(t))))
    for i in range(n):
        o = 4 * i
        faces += [(o, o + 2, o + 6, o + 4), (o + 1, o + 5, o + 7, o + 3), (o + 2, o + 3, o + 7, o + 6), (o, o + 4, o + 5, o + 1)]
    kit.mesh('Screw flight', verts, faces + [(0, 1, 3, 2), (4 * n, 4 * n + 2, 4 * n + 3, 4 * n + 1)], 'Machined_Steel')
    for i in range(80):
        glow((-1.0 + 2.2 * r.random(), yy + r.uniform(-.12, .12), zz - .13 + r.uniform(0, .05)), .050, r, ('Coal',))
    torus('Tube clamp', (1.34, yy, zz), X, .215, .030, 'Graphite', 40, 8)
    g_c = V((1.50, yy, zz))
    lathe('Screw drive', g_c - X * .12, X, [(0, .24), (.03, .26), (.24, .26), (.30, .18)], 'Shell', 36)
    # Three stacks: glowing cells between graphite plates, copper collector on top.
    pod((.50, .02, .94), (2.20, 1.36, .46), ((-Y, 3, 1), (X, 1, 1), (-X, 1, 1)))
    for i in range(3):
        c = V((-.30 + i * .80, .02, 0))
        lathe('Stack foot', c + Z * 1.17, Z, [(0, .37), (.05, .39), (.12, .39), (.14, .34)], 'Graphite', 48)
        lathe('Stack core', c + Z * 1.30, Z, [(0, .265), (1.46, .265)], 'Furnace_Orange', 40)
        for k in range(12):
            z = 1.34 + k * .120
            lathe('Cell plate', c + Z * z, Z, [(0, .30), (.008, .335), (.042, .335), (.050, .30)], 'Graphite', 44)
            if k < 11:
                lathe('Cell', c + Z * (z + .062), Z, [(0, .292), (.046, .292)], ('Furnace_Orange', 'Furnace_Orange', 'Furnace_Red', 'Furnace_Orange', 'Furnace_Yellow')[(k + i * 2) % 5], 40)
        for k in range(4):
            t = k * tau / 4 + tau / 8
            p = c + V((.365 * cos(t), .365 * sin(t), 0))
            kit.cyl('Tie rod', p + Z * 1.24, p + Z * 2.86, .022, 'Chrome', sides=14)
            lathe('Tie nut', p + Z * 2.80, Z, [(0, .042), (.045, .042)], 'Machined_Steel', 6)
        lathe('Collector', c + Z * 2.77, Z, [(0, .40), (.02, .42), (.09, .42), (.11, .38)], 'Copper', 48)
        lathe('Stack head', c + Z * 2.88, Z, [(0, .34), (.05, .35), (.14, .30), (.22, .16), (.30, .15)], 'Shell', 44)
        torus('Head light', c + Z * 2.935, Z, .352, .012, 'Status', 44, 6)
        # Half shell behind keeps the glow to the front.
        for a0 in (98, 140, 182, 224):
            li.C = c
            li.arc('Stack shell', .45, .49, 1.30, 2.74, a0 + 1, a0 + 39, 'Shell')
        kit.box('Collector bar', c + V((0, .62, 2.83)), (.13, .56, .045), 'Copper', .006)
        kit.box('Bar holder', c + V((0, .52, 2.83)), (.18, .08, .10), 'Shell', .010)
    kit.box('Main busbar', (.50, .92, 2.83), (1.86, .10, .075), 'Copper', .008)
    # Inverter with cooling fins, sealed tanks for the captured gas.
    pod((-.10, 1.36, 1.72), (1.90, .74, 2.02), ((Y, 2, 2), (-X, 1, 2), (Z, 2, 1)))
    for i in range(22):
        kit.box('Heat sink fin', (-.62 + i * .050, 1.775, 2.18), (.012, .13, .72), 'Graphite', 0)
    kit.vent('Inverter vent', (.42, 1.765, 1.20), .60, .50, -X, Z, rows=5)
    for y in (.96, 1.44):
        c = V((1.32, y, .70))
        lathe('Gas tank', c, Z, [(0, .14), (.03, .20), (.12, .225), (1.40, .225), (1.52, .18), (1.60, .08), (1.66, .08)], 'Shell', 36)
        for z in (.34, 1.14):
            lathe('Tank band', c + Z * z, Z, [(0, .235), (.06, .235)], 'Accent' if z > 1 else 'Graphite', 36)
        kit.cyl('Tank valve', c + Z * 1.62, c + Z * 1.74, .035, 'Copper', sides=16)
        cable('Tank line', [c + Z * 1.72, c + V((-.04, 0, 1.84)), c + V((-.18, .02, 1.88)), c + V((-.34, .04, 1.80)), c + V((-.46, .05, 1.66))], .024, 'Machined_Steel')
    # Portal in front carries the name.
    for s in (-1, 1):
        x = s * 1.36
        low = 2.31 if s < 0 else .70
        bar('Front post', (x, -.92, low), (x, -.92, 3.72), .17, .17, 'Graphite', .018)
        for n in (-Y, X * s):
            lo = max(low + .08, 2.40)
            panel(V((x, -.92, (lo + 3.50) / 2)) + n * .085, .15, 3.50 - lo, Z.cross(n), Z, cut=.03, depth=.028)
            if s > 0:
                panel(V((x, -.92, 1.54)) + n * .085, .15, 1.46, Z.cross(n), Z, cut=.03, depth=.028)
        kit.box('Post node', (x, -.92, 2.36 if s > 0 else 2.42), (.24, .24, .16), 'Accent', .02)
        bar('Roof tie', (x, -.92, 3.80), (x * .72, 1.10, 2.86) if s < 0 else (x, .60, 3.62), .11, .11, 'Graphite', .012)
    two.name_plate('CARBON CELL 10', (0, -.98, 3.90), 2.96, .28, .42)
    for x in (-.70, .70):
        g.work_light(x, -.96, 3.65, .40)
    kit.box('Front rail', (.50, -1.20, 1.20), (2.10, .05, .05), 'Accent', .008)
    for x in (-.50, .50, 1.50):
        bar('Rail post', (x, -1.20, .70), (x, -1.20, 1.20), .05, .05, 'Graphite', .006)
    g.screen((1.36, -1.045, 1.60))
    g.line_head(*HEADS['Kohlekraft'])
    g.mast_light(1.36, -.80, 4.10, .50)


# ---------------------------------------------------------------- water pump
def water(color=(.012, .16, .20), alpha=.62):
    two.clear('Water', color, alpha, .25)


def pipe(name, points, r, mat='Shell'):
    """Pipe run with flanges at both ends."""
    pts = [V(p) for p in points]
    for p, q in zip(pts, pts[1:]):
        kit.cyl(name, p, q, r, mat, sides=36, bevel=0)
    for a, p, q in zip(pts, pts[1:], pts[2:]):              # sleeve over a bend
        w = ((q - p).normalized() + (p - a).normalized()).normalized()
        if (q - p).normalized().dot((p - a).normalized()) < .999:
            lathe('Pipe sleeve', p - w * .09, w, [(0, r + .01), (.02, r + .045), (.16, r + .045), (.18, r + .01)], 'Graphite', 36)
    for p, q in ((pts[0], pts[1]), (pts[-1], pts[-2])):
        flange(p, q - p, r)


def flange(p, d, r):
    p, d = V(p), V(d).normalized()
    lathe('Flange', p, d, [(0, r + .02), (.008, r + .085), (.060, r + .085), (.068, r + .02)], 'Graphite', 40)
    u, v, _ = kit.axis_frame(d)
    for i in range(10):
        a = i * tau / 10
        kit.bolt(p + (u * cos(a) + v * sin(a)) * (r + .053) + d * .062, d, .020)


def pump():
    """Upright turbine pump: strainer drum on the left, motor in the middle, pressure line leaves right."""
    g.chassis()
    water()
    r = kit.RNG
    c = V((.28, -.10, 0))
    # Pump casing, spiral housing and coupling below the motor.
    lathe('Pump base', c + Z * .69, Z, [(0, .70), (.05, .74), (.12, .74), (.16, .60)], 'Graphite', 56)
    for i in range(12):
        d = V((cos(i * tau / 12), sin(i * tau / 12), 0))
        kit.bolt(c + d * .67 + Z * .812, Z, .030)
    lathe('Impeller housing', c + Z * .85, Z, [(0, .54), (.10, .66), (.42, .66), (.54, .52), (.58, .44)], 'Shell', 64)
    lathe('Housing joint', c + Z * 1.09, Z, [(0, .665), (.01, .725), (.07, .725), (.08, .665)], 'Graphite', 64)
    for i in range(16):
        d = V((cos((i + .5) * tau / 16), sin((i + .5) * tau / 16), 0))
        kit.bolt(c + d * .700 + Z * 1.171, Z, .022)
    # Glass section shows the water and the turning shaft.
    lathe('Lantern floor', c + Z * 1.43, Z, [(0, .46), (.02, .50), (.08, .50), (.10, .46)], 'Accent', 56)
    lathe('Lantern glass', c + Z * 1.52, Z, [(0, .425), (.64, .425)], 'Glass', 56)
    lathe('Water column', c + Z * 1.53, Z, [(0, .385), (.62, .385)], 'Water', 48)
    kit.cyl('Pump shaft', c + Z * 1.45, c + Z * 2.22, .052, 'Chrome', sides=24)
    for k in range(3):
        for i in range(5):
            a = i * tau / 5 + k * .5
            d, t = V((cos(a), sin(a), 0)), V((-sin(a), cos(a), 0))
            tilt = (t + Z * .8).normalized()
            kit.box('Impeller blade', c + d * .19 + Z * (1.66 + k * .19), (.26, .12, .012), 'Copper', .003, (d, tilt, d.cross(tilt)))
    for i in range(6):
        d = V((cos(i * tau / 6 + .26), sin(i * tau / 6 + .26), 0))
        kit.cyl('Lantern rod', c + d * .465 + Z * 1.50, c + d * .465 + Z * 2.18, .024, 'Chrome', sides=14)
    lathe('Lantern head', c + Z * 2.16, Z, [(0, .46), (.02, .50), (.10, .50), (.14, .44)], 'Graphite', 56)
    g.servo(c + Z * 2.29, .43, 1.02)
    # Suction side: strainer drum with sight glass, pipe comes in from the river behind.
    s = V((-1.16, -.20, 0))
    lathe('Strainer foot', s + Z * .69, Z, [(0, .42), (.05, .46), (.12, .46), (.15, .40)], 'Graphite', 48)
    lathe('Strainer', s + Z * .84, Z, [(0, .38), (.03, .41), (.36, .41), (.38, .38)], 'Shell', 48)
    lathe('Strainer glass', s + Z * 1.22, Z, [(0, .375), (.62, .375)], 'Glass', 48)
    lathe('Strainer water', s + Z * 1.23, Z, [(0, .34), (.48, .34)], 'Water', 40)
    for i in range(18):
        a = i * tau / 18
        kit.cyl('Strainer bar', s + V((.25 * cos(a), .25 * sin(a), 1.22)), s + V((.25 * cos(a), .25 * sin(a), 1.84)), .012, 'Machined_Steel', sides=8, bevel=0)
    for z in (1.36, 1.60):
        torus('Strainer ring', s + Z * z, Z, .25, .014, 'Machined_Steel', 32, 6)
    lathe('Strainer head', s + Z * 1.84, Z, [(0, .40), (.02, .44), (.10, .44), (.16, .36), (.24, .18)], 'Shell', 48)
    lathe('Strainer band', s + Z * 1.80, Z, [(0, .41), (.045, .41)], 'Accent', 48)
    pipe('Suction pipe', [(-1.16, 1.88, 1.02), (-1.16, 1.50, 1.02), (-1.16, 1.00, 1.02), (-1.16, .55, 1.02), (-1.16, .18, 1.02)], .19)
    pipe('Transfer pipe', [(-.77, -.20, 1.02), (-.66, -.20, 1.02), (-.50, -.18, 1.02), (-.36, -.16, 1.02)], .17)
    # Pressure side with valve and gauge; the socket sits at the edge of the cell.
    pipe('Pressure pipe', [(.88, -.55, 1.06), (1.10, -.55, 1.06), (1.40, -.55, 1.06), (1.62, -.55, 1.06), (1.86, -.55, 1.06)], .20)
    kit.box('Valve body', (1.36, -.55, 1.08), (.34, .50, .54), 'Accent', .05)
    kit.cyl('Valve stem', (1.36, -.55, 1.34), (1.36, -.55, 1.66), .035, 'Chrome', sides=16)
    torus('Hand wheel', (1.36, -.55, 1.62), Z, .215, .026, 'Graphite', 40, 10)
    for i in range(4):
        d = V((cos(i * tau / 4), sin(i * tau / 4), 0))
        kit.cyl('Wheel spoke', V((1.36, -.55, 1.62)), V((1.36, -.55, 1.62)) + d * .21, .014, 'Graphite', sides=10, bevel=0)
    # Pressure vessel evens out the flow.
    v = V((1.22, .78, 0))
    lathe('Vessel foot', v + Z * .69, Z, [(0, .34), (.05, .36), (.20, .30)], 'Graphite', 40)
    lathe('Vessel', v + Z * .88, Z, [(0, .16), (.04, .28), (.14, .38), (.28, .42), (1.12, .42), (1.26, .38), (1.36, .28), (1.40, .16)], 'Shell', 56)
    for z in (1.22, 1.88):
        lathe('Vessel band', v + Z * z, Z, [(0, .425), (.01, .436), (.06, .436), (.07, .425)], 'Graphite', 56)
    kit.box('Level glass', v + V((0, -.428, .70 + .86)), (.075, .03, .46), 'Black_Iron', .010)
    kit.box('Level', v + V((0, -.446, .62 + .86)), (.040, .012, .28), 'Cyan', 0)
    cable('Vessel line', [v + V((0, -.36, 1.02)), v + V((.02, -.60, 1.00)), v + V((.06, -.90, 1.00)), v + V((.10, -1.14, 1.04))], .060, 'Machined_Steel')
    # Rear portal with drive cabinet and name.
    pod((-.10, 1.38, 1.62), (1.30, .56, 1.82), ((Y, 2, 2), (X, 1, 2), (-X, 1, 2), (-Y, 2, 2)))
    kit.vent('Drive vent', (.20, 1.70, 1.18), .60, .50, -X, Z, rows=5)
    for sx in (-1, 1):
        x = sx * 1.06
        bar('Portal post', (x, 1.14, .70), (x, 1.14, 3.60), .17, .19, 'Graphite', .018)
        for z0, z1 in ((2.60, 3.06), (3.09, 3.56)):
            panel((x, 1.045, (z0 + z1) / 2), .15, z1 - z0, X, Z, cut=.03, depth=.028)
            panel((x + sx * .085, 1.14, (z0 + z1) / 2), .17, z1 - z0, Y * sx, Z, cut=.03, depth=.028)
        kit.box('Post node', (x, 1.14, 2.50), (.25, .27, .16), 'Accent', .02)
        bar('Portal arm', (x, 1.10, 3.66), (x, -.34, 3.86), .13, .16, 'Graphite', .014)
    for y in (.32,):
        kit.box('Motor clamp', (0, y, 2.74), (2.04, .10, .12), 'Graphite', .012)
        for sx in (-1, 1):
            bar('Motor brace', (sx * 1.02, 1.06, 2.70), (sx * .92 + .02, .34, 2.74), .09, .09, 'Graphite', .010)
    pod((0, 1.14, 3.78), (2.44, .56, .36), ((Y, 2, 1), (X, 1, 1), (-X, 1, 1), (Z, 2, 1)))
    two.name_plate('HYDRO PUMP 11', (0, -.42, 3.92), 2.40, .26, .40)
    for x in (-.60, .60):
        g.work_light(x, -.40, 3.68, .40)
    g.screen((-.42, -1.217, 1.02))
    pod((-.42, -1.04, 1.02), (.42, .28, .62), ((-Y, 1, 1), (X, 1, 1), (-X, 1, 1), (Z, 1, 1)))
    g.line_head(*HEADS['Pumpe'])
    g.mast_light(1.06, 1.30, 3.96, .56)


# ---------------------------------------------------------------- scene
HEADS = {'Montage': (-3.36, 2.70, 4.79), 'Kohlekraft': (-.62, 1.36, 2.74), 'Pumpe': (-.72, 1.14, 3.97)}
PLACES = {'Pumpe': [(-9.8, 0)], 'Kohlekraft': [(-4, 0)], 'Montage': [(6, -2)], 'Mast': two.PLACES['Mast'], 'Band': [(0, 0)]}
SLABS, OUTLINE, MEADOWS, TREE, OUTCROPS, OILS = two.SLABS, two.OUTLINE, two.MEADOWS, two.TREE, two.OUTCROPS, two.OILS
STANDS = {'Montage': (BIG, 3.5)}
MODELS = two.MODELS


def head(name):
    (x, y), = PLACES[name]
    return [p + V((x, y, 0)) for p in g.head_points(*HEADS[name])]


def belts():
    """Coal table, two feeds of the assembly plant, suction pipe to the river, overhead lines."""
    import valley
    water()
    r = kit.RNG
    with at(-4):
        g.infeed(False)
        for _ in range(60):
            glow((r.uniform(-3.15, -2.10), -.55 + r.uniform(-.34, .34), 1.60 + r.uniform(0, .05)), .10, r, ('Coal',))
    with at(4, -4):
        g.infeed(False)
        for i in range(3):
            girder((-2.95 + i * .34, -.55, 1.64), .66)
    with at(4, 0):
        g.infeed(False)
        for i in range(2):
            t = V((-2.92 + i * .58, -.55, 1.65))
            kit.box('Tray', t - Z * .05, (.48, .62, .04), 'Graphite', .008)
            for s in (-1, 1):
                kit.box('Tray wall', t + X * s * .23, (.03, .62, .15), 'Shell', .006)
                kit.box('Tray wall', t + Y * s * .30, (.48, .03, .15), 'Shell', .006)
            for k in range(26):
                p = t + V((r.uniform(-.18, .18), r.uniform(-.25, .25), r.uniform(0, .04)))
                q = V((r.uniform(-1, 1), r.uniform(-1, 1), .1)).normalized()
                kit.cyl('Screw', p - q * .045, p + q * .045, .015, 'Machined_Steel', sides=7, bevel=0)
    # The suction pipe follows the bank down to the water.
    x, y = PLACES['Pumpe'][0][0] - 1.16, 1.90
    shore = next(k / 10 for k in range(22, 200) if valley.h(x, k / 10) < -.75)
    print('SHORE', x, shore, flush=True)
    mid = [V((x, y, 1.02)), V((x, y + .45, 1.0)), V((x, y + .9, .80))]
    end = V((x, shore, -.62))
    pts = mid + [mid[-1].lerp(end, k / 4) for k in range(1, 5)]
    pipe('Suction line', pts, .19)
    for k in (2, 4):
        p = pts[k]
        ground = min(valley.h(p.x, p.y), p.z - .2)
        for s in (-1, 1):
            bar('Pipe stand', (p.x + s * .30, p.y, ground - .15), (p.x + s * .24, p.y, p.z + .10), .09, .09, 'Graphite', .010)
        kit.box('Pipe saddle', p - Z * .22, (.62, .16, .10), 'Accent', .012)
    a, b, c, d = (g.pole_points(*p) for p in PLACES['Mast'])
    g.line(d, a, .55)
    g.line(a, b, .34)
    g.line(b, c, .34)
    g.line(head('Pumpe'), b, .10)
    g.line(head('Kohlekraft'), b, .10)
    g.line(head('Montage'), c, .06)


PARTS = {'Montage': assembler, 'Kohlekraft': coal_cell, 'Pumpe': pump, 'Band': belts}

if __name__ == '__main__':
    g.export(sys.argv[-1], PARTS, HERE)
