"""Complete colony line: drilling tower from ../miner3, new electric arc smelter, conveyor in the same finish."""
import importlib.util
import time
from math import cos, sin, radians, tau
from pathlib import Path

import bpy
from mathutils import Vector as V

import valley

HERE = Path(__file__).resolve().parent
MINER = HERE.parent / 'miner3' / 'valley.glb'
POLE = HERE.parent / 'gebaeude' / 'modelle' / 'Mast.glb'
POLES = [(-4.2, 1.6), (4, 1.35)]
HEAD = (7.34, 1.24, 4.53)                # overhead line on the crosshead
spec = importlib.util.spec_from_file_location('miner3_variant', HERE.parent / 'miner3' / 'variant.py')
m3 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m3)
base, kit, lathe, torus, circle = m3.base, m3.kit, m3.lathe, m3.torus, m3.circle
bar, panel, pod, cable = m3.bar, m3.panel, m3.pod, m3.cable
X, Y, Z = m3.X, m3.Y, m3.Z

base.HERE = HERE
C = V((8, -.05, 0))                      # furnace axis
R = 1.18                                 # outer radius of the vessel
OPEN = 50                                # half angle of the working opening, degrees
FEET = [(8 + a * 1.52, b * 1.48) for a in (-1, 1) for b in (-1, 1)]
ELECTRODES = [(-.40, .20), (0, -.28), (.40, .20)]
base.FEET = base.FEET + FEET
base.BODIES = base.BODIES + [(8, .1, 1.5, 1.3)] + [(x, y, .35, .35) for x, y in POLES]
base.OILS = [o for o in base.OILS if o[0] < 5] + [(9.35, -2.2, .22), (6.75, -1.95, .16)]


def polar(a, r, z=0.0):
    """Point around the furnace; 0 degrees is the front."""
    a = radians(a - 90)
    return C + V((r * cos(a), r * sin(a), z))


def arc(name, r0, r1, z0, z1, a0, a1, mat, bevel=.006):
    """Curved wall segment."""
    n = max(2, round((a1 - a0) / 5))
    verts = [polar(a0 + (a1 - a0) * i / n, r, z) for i in range(n + 1)
             for r, z in ((r0, z0), (r1, z0), (r1, z1), (r0, z1))]
    faces = [(4 * i + j, 4 * i + (j + 1) % 4, 4 * i + 4 + (j + 1) % 4, 4 * i + 4 + j) for i in range(n) for j in range(4)]
    faces += [(3, 2, 1, 0), (4 * n, 4 * n + 1, 4 * n + 2, 4 * n + 3)]
    return kit.mesh(name, verts, faces, mat, bevel)


def hoop(name, r0, r1, z, depth, mat, bevel=.008):
    return kit.ring(name, C + Z * z, circle(r1, 72), circle(r0, 72), depth, mat, X, Y, bevel)


def chassis():
    for p in FEET:
        m3.landing_foot(V((*p, 0)))
        bar('Foot socket', (*p, .50), (*p, .72), .30, .30, 'Graphite', .03)
    kit.box('Chassis', (8, .05, .60), (3.30, 2.72, .20), 'Graphite', .03)
    for s in (-1, 1):
        for i in range(3):
            panel((8 + (i - 1) * .92, s * 1.36 + .05, .60), .89, .20, X * -s, Z, depth=.03, cut=.025)
            panel((8 + s * 1.65, .05 + (i - 1) * .80, .60), .77, .20, Y * s, Z, depth=.03, cut=.025)
    for x in (-1.0, 1.0):
        kit.light_strip('Chassis light', (8 + x, -1.36, .60), .40, .045)
    # Cradle carrying the vessel.
    lathe('Cradle', C + Z * .69, Z, [(0, 1.02), (.06, 1.02), (.14, .92), (.22, .92)], 'Graphite', 64)


def vessel():
    lathe('Vessel floor', C + Z * .88, Z, [(0, .96), (.03, R - .03), (.28, R - .03)], 'Graphite', 72)
    hoop('Lower wall', .99, R, 1.22, .26, 'Graphite')
    hoop('Upper wall', .99, R, 2.40, .24, 'Graphite')
    arc('Back wall', 1.03, R, 1.30, 2.32, OPEN, 360 - OPEN, 'Graphite')
    # Water-cooled wall: light covers with steel risers in the gaps.
    step = (360 - 2 * OPEN) / 9
    for i in range(9):
        a0, a1 = OPEN + 4 + i * step, OPEN + (i + 1) * step - 4 + (8 if i == 8 else 0) - (8 if i == 8 else 0)
        mid = (a0 + a1) / 2
        inlet = 262 < mid < 296
        for z0, z1 in ((.98, 1.62), (1.65, 2.29)):
            if inlet:
                continue
            arc('Wall cover', R - .005, R + .042, z0, z1, a0, a1, 'Shell')
            for a in (a0 + 3, a1 - 3):
                for z in (z0 + .06, z1 - .06):
                    p = polar(a, R + .042, z)
                    kit.bolt(p, (p - C - Z * z), .015)
    for i in range(10):
        a = OPEN + i * step
        kit.cyl('Cooling riser', polar(a, R + .035, .98), polar(a, R + .035, 2.44), .026, 'Machined_Steel', sides=14, bevel=0)
    for i in range(3):
        a0 = -OPEN + 8 + i * 28.6
        arc('Lip cover', R - .005, R + .042, .98, 1.27, a0, a0 + 27, 'Shell')
    for z in (.955, 2.44):
        torus('Coolant manifold', C + Z * z, Z, R + .045, .042, 'Machined_Steel', 72, 10)
    hoop('Heat band', R - .01, R + .05, 2.345, .05, 'Accent', .006)
    # Heavy jambs and wear lips around the working opening.
    for s in (-1, 1):
        p, d = polar(s * OPEN, 1.10), polar(s * OPEN, 1) - C
        t = V((-d.y, d.x, 0))
        kit.box('Opening jamb', p + Z * 1.80, (.13, .27, 1.06), 'Graphite', .022, (t, d, Z))
        kit.box('Jamb wear bar', p + d * .10 - t * s * .072 + Z * 1.80, (.022, .12, .98), 'Machined_Steel', .006, (t, d, Z))
        for z in (1.40, 1.67, 1.93, 2.20):
            kit.bolt(p + d * .136 + Z * z, d, .026)
        kit.box('Status light', p + d * .139 + t * s * .005 + Z * 1.80, (.030, .012, .17), 'Status', .003, (t, d, Z))
    arc('Sill lip', .985, R + .02, 1.345, 1.375, -OPEN + 3, OPEN - 3, 'Machined_Steel')
    arc('Lintel lip', .985, R + .02, 2.255, 2.285, -OPEN + 3, OPEN - 3, 'Machined_Steel')


def hot_chamber():
    r = kit.RNG
    # Refractory courses, hotter toward the bath.
    for row in range(5):
        z = 1.42 + row * .185
        for i in range(19):
            a = 43 + (i + (row % 2) * .5) * 14.4
            if a > 317:
                continue
            d = polar(a, 1) - C
            t = V((-d.y, d.x, 0))
            hot = r.choice(('Furnace_Ember', 'Furnace_Ember', 'Molten_Crust')) if row < 2 else \
                r.choice(('Refractory_Brick', 'Molten_Crust', 'Refractory_Brick'))
            kit.box('Lining brick', C + d * .985 + Z * z, (.238, .09, .172), hot, .010, (t, d, Z))
    lathe('Chamber ceiling', C + Z * 2.27, Z, [(0, 1.0), (.03, 1.0)], 'Molten_Crust', 48)
    lathe('Steel bath', C + Z * 1.24, Z, [(0, .985), (.07, .985)], 'Furnace_Orange', 48)
    for i in range(70):
        a, q = r.uniform(0, tau), .93 * r.random() ** .5
        p = C + V((q * cos(a), q * sin(a), 1.30))
        if any((V((*e, 0)) + C - p).xy.length < .17 for e in ELECTRODES):
            continue
        size = r.uniform(.05, .14)
        rock = kit.rock(p, (size, size * .75, r.uniform(.03, .11)))
        rock.data.materials[0] = kit.M[r.choice(('Molten_Crust', 'Molten_Crust', 'Furnace_Ember', 'Furnace_Orange', 'Furnace_Yellow'))]
    # Electric arcs between electrode tips and bath.
    for ex, ey in ELECTRODES:
        c = C + V((ex, ey, 0))
        lathe('Electrode tip', c + Z * 1.60, Z, [(0, .045), (.05, .088), (.16, .092)], 'Furnace_Yellow', 24)
        lathe('Arc pool', c + Z * 1.305, Z, [(0, .15), (.014, .12)], 'Arc', 24)
        for k in range(2):
            pts = [c + V((r.uniform(-.028, .028) * (1 + j), r.uniform(-.028, .028) * (1 + j), 1.61 - j * .1)) for j in range(4)]
            for a, b in zip(pts, pts[1:]):
                kit.beam('Arc', a, b, .011, .011, 'Arc', 0)


def roof():
    """Cooled lid with three electrodes in ceramic glands."""
    lathe('Lid', C + Z * 2.52, Z, [(0, R + .02), (.07, R + .02), (.12, 1.06), (.27, .68), (.31, .66)], 'Graphite', 72)
    for i in range(8):
        a0 = i * 45 + 3
        n = 8
        prof = ((1.10, 2.655), (.72, 2.792))
        verts = [polar(a0 + 39 * k / n, q, z + h) for k in range(n + 1) for (q, z), h in
                 ((prof[0], -.03), (prof[0], .022), (prof[1], .022), (prof[1], -.03))]
        faces = [(4 * k + j, 4 * k + (j + 1) % 4, 4 * k + 4 + (j + 1) % 4, 4 * k + 4 + j) for k in range(n) for j in range(4)]
        faces += [(3, 2, 1, 0), (4 * n, 4 * n + 1, 4 * n + 2, 4 * n + 3)]
        kit.mesh('Lid cover', verts, faces, 'Shell', .006)
        for a in (a0 + 5, a0 + 34):
            kit.bolt(polar(a, 1.04, 2.70), V((0, 0, 1)) + (polar(a, 1) - C) * .35, .017)
    for i in range(16):
        kit.bolt(polar(i * 22.5 + 11, R - .02, 2.59), Z, .020)
    for ex, ey in ELECTRODES:
        c = C + V((ex, ey, 0))
        lathe('Gland', c + Z * 2.76, Z, [(0, .20), (.09, .20), (.11, .17), (.17, .17)], 'Shell', 32)
        lathe('Gland ring', c + Z * 2.93, Z, [(0, .155), (.035, .155)], 'Copper', 32)
        lathe('Electrode', c + Z * 1.70, Z, [(0, .092), (2.30, .092), (2.33, .075)], 'Black_Iron', 32)
        for z in (3.16, 3.78):
            lathe('Electrode joint', c + Z * z, Z, [(0, .094), (.004, .098), (.014, .098), (.018, .094)], 'Graphite', 32)


def mast():
    """Lifting mast behind the vessel holds electrodes, copper bars and crosshead."""
    for s in (-1, 1):
        x = 8 + s * .82
        bar('Mast column', (x, 1.18, .68), (x, 1.18, 4.12), .20, .24, 'Graphite', .016)
        for z0, z1 in ((2.52, 3.26), (3.29, 4.02)):
            panel((x, 1.06, (z0 + z1) / 2), .20, z1 - z0, X, Z, cut=.035, depth=.03)
            panel((x + s * .10, 1.18, (z0 + z1) / 2), .23, z1 - z0, Y * s, Z, cut=.035, depth=.03)
        for y in (-.07, .07):
            bar('Mast track', (x - s * .108, 1.18 + y, 2.0), (x - s * .108, 1.18 + y, 4.1), .02, .03, 'Machined_Steel', .003)
        kit.cyl('Mast stay', (x, 1.30, 3.65), (x + s * .42, 1.52, 2.42), .032, 'Graphite', sides=14)
    pod((8, 1.14, 4.32), (2.06, .52, .38), ((-Y, 1, 1), (X, 1, 1), (-X, 1, 1), (Y, 2, 1), (Z, 2, 1)))
    kit.plate('Accent stripe', (8, .8415, 4.225), kit.cutrect(1.70, .032, .004), .012, 'Accent', X, Z, .002)
    base.label('ARC SMELTER 02', (8, .8445, 4.36), .135, X, Z, 'Black_Iron')
    for x in (-.52, .52):
        kit.box('Work light body', (8 + x, .90, 4.10), (.36, .13, .08), 'Graphite', .015)
        kit.box('Work light lens', (8 + x, .90, 4.056), (.30, .085, .014), 'Cyan', .004)
        kit.box('Work light lens', (8 + x, .832, 4.10), (.28, .012, .032), 'Cyan', .003)
    kit.cyl('Aerial', (8.80, 1.2, 4.5), (8.80, 1.2, 4.92), .013, 'Graphite', sides=10, bevel=0)
    lathe('Beacon', (8.80, 1.2, 4.90), Z, [(0, .024), (.05, .024), (.063, .012)], 'Status', 14)
    # One arm per electrode, copper on top, clamp at the front.
    for i, (ex, ey) in enumerate(ELECTRODES):
        z, x, y = 3.40 + (.16 if i == 1 else 0), 8 + ex, C.y + ey
        kit.box('Arm carriage', (x, 1.16, z), (.25, .30, .34), 'Accent', .02)
        for dz in (-.11, .11):
            kit.bolt((x - .07, 1.006, z + dz), -Y, .018)
            kit.bolt((x + .07, 1.006, z + dz), -Y, .018)
        bar('Electrode arm', (x, 1.05, z), (x, y + .20, z), .15, .15, 'Graphite', .014)
        kit.box('Copper bar', (x, (1.0 + y + .16) / 2, z + .10), (.095, .84 - y, .032), 'Copper', .005)
        for k in range(3):
            kit.box('Bar holder', (x, y + .30 + k * (.62 - y) / 2, z + .105), (.13, .045, .05), 'Shell', .006)
        lathe('Electrode clamp', (x, y, z - .10), Z, [(0, .135), (.01, .15), (.19, .15), (.20, .135)], 'Copper', 32)
        lathe('Clamp band', (x, y, z - .03), Z, [(0, .152), (.004, .162), (.056, .162), (.06, .152)], 'Machined_Steel', 32)
        kit.box('Clamp jaw', (x, y + .17, z), (.17, .09, .17), 'Machined_Steel', .012)
        # Every carriage climbs on its own rod and takes the current from a rail, so no cable has to follow.
        kit.cyl('Lift rod', (x, 1.16, 2.42), (x, 1.16, 4.16), .055, 'Chrome', sides=16, bevel=0)
        kit.box('Contact rail', (x, 1.44, 3.40), (.07, .045, 1.46), 'Copper', .005)
        kit.box('Contact shoe', (x, 1.365, z), (.15, .12, .16), 'Graphite', .012)
        kit.box('Rail holder', (x, 1.38, 4.08), (.12, .20, .10), 'Shell', .012)
        cable('Clamp coolant', [(x + .09, y + .17, z - .06), (x + .13, y + .28, z - .20), (x + .13, .62, z - .26), (x + .09, .98, z - .14)], .017, 'Rubber')
    bar('Carriage rail', (7.26, 1.20, 2.50), (8.74, 1.20, 2.50), .14, .16, 'Graphite', .012)


def power():
    """Furnace transformer at the back and closed-loop cooler on the visible left flank."""
    pod((8, 1.50, 1.56), (1.78, .56, 1.70), ((Y, 3, 2), (X, 1, 2), (-X, 1, 2), (Z, 1, 1)))
    for ex, _ in ELECTRODES:
        m3.insulator((8 + ex, 1.56, 2.44))
        kit.box('Busbar', (8 + ex, 1.51, 2.67), (.075, .24, .035), 'Copper', .004)
    c = V((6.62, 1.00, 1.42))
    pod(c, (.56, 1.06, 1.42), ((-X, 1, 1), (-Y, 1, 2), (Y, 1, 2), (Z, 1, 1)))
    for z in (-.33, .33):
        f = c + V((-.318, 0, z))
        lathe('Fan well', f, -X, [(-.01, .285), (.012, .285)], 'Black_Iron', 40)
        torus('Fan rim', f - X * .012, X, .285, .026, 'Graphite', 40, 8)
        lathe('Fan hub', f, -X, [(0, .075), (.05, .075), (.065, .05)], 'Accent', 24)
        for i in range(7):
            a = i * tau / 7
            d, t = V((0, cos(a), sin(a))), V((0, -sin(a), cos(a)))
            tilt = (t + X * .55).normalized()
            kit.box('Fan blade', f - X * .022 + d * .165, (.11, .19, .008), 'Graphite', 0, (tilt, d, tilt.cross(d)))
        for q in (.13, .205):
            torus('Fan guard', f - X * .055, X, q, .006, 'Machined_Steel', 36, 5)
        for i in range(4):
            d = V((0, cos(i * tau / 4 + .4), sin(i * tau / 4 + .4)))
            kit.beam('Fan guard', f - X * .055 + d * .06, f - X * .045 + d * .285, .010, .010, 'Machined_Steel', 0)
    base.label('S-02', (c.x - .3175, c.y - .33, c.z + .0), .10, -Y, Z, 'Black_Iron')
    # Flow and return to the wall manifolds.
    for z, dz in ((2.44, .10), (.955, 0)):
        a = polar(-128, R + .05, z)
        cable('Coolant line', [a, polar(-127, R + .17, z + dz), (6.86, .62, z + dz * .6 if z < 2 else 2.38), (6.72, .74, 2.30 if z > 2 else 1.02), (6.68, .82, 2.12 if z > 2 else 1.06)], .045, 'Rubber', True)


def inlet():
    """Same opening and height as before for the conveyor."""
    c = V((6.25, -.55, 1.73))
    u = -Y
    pod((6.74, -.55, 1.74), (.72, 1.06, 1.12), ((-Y, 1, 2), (Z, 1, 1), (Y, 1, 2)))
    kit.box('Feeder cradle', (6.72, -.55, .94), (.50, .90, .52), 'Graphite', .02)
    kit.plate('Inlet throat', (6.36, -.55, 1.73), kit.cutrect(1.16, .92, .10), .12, 'Black_Iron', u, Z)
    kit.ring('Inlet collar', c, kit.cutrect(1.34, 1.08, .13), kit.cutrect(1.06, .80, .09), .26, 'Shell', u, Z, .018)
    kit.ring('Inlet band', c + X * .07, kit.cutrect(1.365, 1.105, .14), kit.cutrect(1.2, .95, .1), .055, 'Accent', u, Z, .006)
    kit.ring('Inlet lip', c - X * .125, kit.cutrect(1.12, .86, .10), kit.cutrect(1.02, .76, .08), .05, 'Machined_Steel', u, Z, .008)
    kit.panel_bolts(c - X * .131, 1.34, 1.05, u, Z, count=4, size=.022)
    for z in (1.61, 1.90):
        kit.cyl('Feed roller', (6.16, -1.02, z), (6.16, -.08, z), .095, 'Graphite', sides=22)
        for k in range(7):
            y = -.94 + k * .125
            kit.cyl('Roller ring', (6.16, y, z), (6.16, y + .05, z), .122, 'Machined_Steel', sides=16, bevel=.004)
    kit.plate('Accent stripe', (6.76, -1.119, 1.50), kit.cutrect(.42, .035, .004), .012, 'Accent', X, Z, .002)
    kit.light_strip('Inlet light', c - X * .06 + Z * .575, .46, .04, u, Z)


def controls():
    c = V((9.40, -.86, 1.24))
    pod(c, (.46, .60, 1.04), ((-Y, 1, 1), (X, 1, 1), (-X, 1, 1), (Z, 1, 1)))
    f = c + V((0, -.338, 0))
    kit.plate('Screen bezel', f + Z * .22, kit.cutrect(.30, .26, .03), .03, 'Graphite', bevel=.006)
    kit.plate('Screen', f + V((0, -.017, .22)), kit.cutrect(.25, .20, .02), .010, 'Black_Iron', bevel=0)
    for i, w in enumerate((.17, .11, .19)):
        kit.box('Screen line', f + V((-.105 + w / 2, -.024, .28 - i * .05)), (w, .004, .014), 'Status' if i == 2 else 'Cyan', 0)
    for i in range(4):
        kit.cyl('Key', f + V((-.09 + i * .06, .0, -.01)), f + V((-.09 + i * .06, -.02, -.01)), .017, 'Accent' if i == 3 else 'Black_Iron', sides=14, bevel=.002)
    kit.box('Door handle', f + V((.12, -.02, -.24)), (.025, .035, .17), 'Machined_Steel', .006)


def casting():
    """Tap spout, copper mould and a roller table that carries the cooling ingots out to the right."""
    x, bx = 8.0, (-.36, .36)
    arc('Spout mount', R - .02, R + .10, .97, 1.36, -15, 15, 'Graphite', .012)
    a, b = V((x, -1.22, 1.33)), V((x, -1.72, 1.13))
    bar('Tap spout', a, b, .36, .09, 'Graphite', .014)
    for s in (-1, 1):
        bar('Spout wall', a + X * s * .155 + Z * .07, b + X * s * .155 + Z * .07, .06, .11, 'Shell', .012)
    bar('Steel in spout', a + Z * .055, b + Z * .055 - Y * .02, .24, .03, 'Furnace_Yellow', .006)
    kit.beam('Pour stream', (x, -1.75, 1.17), (x, -1.90, .92), .16, .06, 'Furnace_Yellow', .018)
    # The table runs along x: mould below the spout, ingots cool on their way to the open right end.
    x0, x1, y = 7.52, 9.98, -1.98
    m, w = (x0 + x1) / 2, x1 - x0
    kit.box('Table frame', (m, y, .60), (w - .04, .92, .15), 'Graphite', .022)
    for s in (-1, 1):
        kit.box('Table side', (m, y + s * .47, .74), (w, .09, .20), 'Shell', .018)
        for i in range(2):
            panel((x0 + (i + .5) * w / 2, y + s * .515, .64), w / 2 - .04, .13, X * -s, Z, depth=.02, cut=.02)
        for q in (x0 + .22, m, x1 - .22):
            kit.cyl('Table leg', (q, y + s * .36, .10), (q, y + s * .36, .54), .042, 'Chrome', sides=16)
            lathe('Table pad', (q, y + s * .36, -.01), Z, [(0, .12), (.03, .12), (.05, .06), (.12, .055)], 'Graphite', 24)
    kit.box('Table end', (x0 - .02, y, .68), (.045, .98, .22), 'Accent', .012)
    kit.box('Table light', (m, y - .531, .70), (.60, .012, .035), 'Cyan', .004)
    for i in range(20):
        q = x0 + .10 + i * .119
        kit.cyl('Table roller', (q, y - .43, .735), (q, y + .43, .735), .042, 'Machined_Steel', sides=16, bevel=.003)
    kit.ring('Copper mould', (x, -1.93, .87), kit.cutrect(.62, .40, .03), kit.cutrect(.46, .25, .02), .15, 'Copper', X, Y, .010)
    kit.box('Steel in mould', (x, -1.93, .86), (.46, .25, .08), 'Furnace_Yellow', 0)
    for q, mat in ((8.52, 'Furnace_Orange'), (8.88, 'Furnace_Red'), (9.24, 'Machined_Steel'), (9.60, 'Machined_Steel')):
        kit.box('Ingot', (q, y, .825), (.15, .56, .095), mat, .022)


def pole_spots():
    """The left pole stands beside the slab on the meadow."""
    return [V((x, y, valley.h(x, y) if x < base.PAD[0] else 0)) for x, y in POLES]


def overhead():
    m3.line_head(*HEAD)
    left, right = ([p + V((0, i * .95, 6.30)) for i in (-1, 0, 1)] for p in pole_spots())
    m3.line(left, right, .40)
    m3.line(m3.head_points(*m3.HEAD), left, .10)
    m3.line(m3.head_points(*HEAD), right, .10)


def load_poles():
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(POLE), import_shading='NORMALS')
    for o in set(bpy.data.objects) - before:
        first, second = pole_spots()
        twin = o.copy()
        bpy.context.collection.objects.link(twin)
        o.location, twin.location = first, second


def new_line(conveyor, state):
    """Build smelter and conveyor from the shared finishes; belt ore keeps its original seed."""
    before = set(bpy.data.objects)
    stock = dict(kit.M)
    kit.M.clear()
    kit.M.update(m3.finishes(), **{k: v for k, v in stock.items() if k.startswith(('Ore', 'Furnace', 'Molten', 'Refractory'))})
    kit.M['Arc'] = base.lamp('Arc', (.70, .86, 1.0), 11.0)
    # The round chamber is deeper than the old one, so its lining has to glow by itself.
    for key, color, strength in (('Furnace_Ember', (.60, .060, .006), 1.9), ('Molten_Crust', (.42, .040, .006), .9),
                                 ('Refractory_Brick', (.30, .035, .010), .6)):
        b = next(x for x in kit.M[key].node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
        b.inputs['Emission Color'].default_value = (*color, 1)
        b.inputs['Emission Strength'].default_value = strength
    kit.M['Safety_Yellow'] = base.finish('Yellow', (.62, .33, .022), 0.0, .48, 'paint', .0006, 0.0)    # paper-thin stripes: edge wear would strip them
    kit.FIXINGS.clear()
    kit.RNG.seed(77)
    chassis()
    vessel()
    hot_chamber()
    roof()
    mast()
    power()
    inlet()
    controls()
    casting()
    overhead()
    kit.RNG.setstate(state)
    conveyor()
    base.finish_miner()
    return base.gather([o for o in bpy.data.objects if o not in before], 'Line_')


def load_miner():
    """Take the finished tower as it is, instead of baking it again."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(MINER), import_shading='NORMALS')
    kept = 0
    for o in set(bpy.data.objects) - before:
        if o.name.startswith('M2_'):
            kept += 1
        else:
            bpy.data.objects.remove(o, do_unlink=True)
    if kept != 3:
        raise RuntimeError(f'{MINER}: expected 3 miner objects, found {kept}')


def build():
    start = time.monotonic()
    stamp = lambda what: print('TIME', what, round(time.monotonic() - start, 1), flush=True)
    conveyor, machines, planting = kit.conveyor, valley.machines, valley.planting
    state, held = [], []

    def seeded_conveyor():
        state.append(kit.RNG.getstate())
        conveyor()

    def replaced_machines():
        # The old machines still run once, because the valley's random sequence continues after them.
        machines()
        for o in list(bpy.data.objects):
            bpy.data.objects.remove(o, do_unlink=True)
        held.extend(new_line(conveyor, state[0]))

    def plant():
        planting()
        base.gravel()
    kit.conveyor, valley.machines, valley.planting = seeded_conveyor, replaced_machines, plant
    valley.build()
    stamp('valley')
    load_poles()
    load_miner()    # before baking: the importer must create the shared glTF settings group itself
    for o in held:
        bpy.context.collection.objects.link(o)
    baked = next(o for o in held if o.name == 'Line_Miner')
    baked.name = 'Line_Machines'
    base.bake(baked, 'Line')
    stamp('bake')
    base.ground()
    stamp('ground')
    print('Line triangles', [(o.name, sum(len(p.vertices) - 2 for p in o.data.polygons)) for o in held], flush=True)
