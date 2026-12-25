"""Servo press, container depot and biomass generator in the design language of drilling tower and arc smelter.

Every building stands on its own origin inside a 4 x 4 m cell, front towards -Y, belt ports on the x axis.
Bake one: blender --background --python bauten.py -- Presse   (also Generator, Lager, Mast, Band)
Shared parts (covers, pods, landing feet, belt inlet) come from ../linie/variant.py and ../miner3/variant.py."""
import importlib.util
import sys
from contextlib import contextmanager
from math import cos, sin, radians, tau
from pathlib import Path

import bpy
from mathutils import Vector as V

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent)]
spec = importlib.util.spec_from_file_location('linie_variant', HERE.parent / 'linie' / 'variant.py')
li = importlib.util.module_from_spec(spec)
spec.loader.exec_module(li)
m3, base, kit, lathe, torus, circle = li.m3, li.base, li.kit, li.lathe, li.torus, li.circle
bar, panel, pod, cable = li.bar, li.panel, li.pod, li.cable
X, Y, Z = li.X, li.Y, li.Z
FEET = [(a * 1.52, b * 1.48) for a in (-1, 1) for b in (-1, 1)]


# ---------------------------------------------------------------- shared parts
@contextmanager
def at(x, y=0.0, z=0.0):
    """Shift everything built inside, bolts included."""
    d, before = V((x, y, z)), set(bpy.data.objects)
    marks = {k: len(v[0]) for k, v in kit.FIXINGS.items()}
    yield
    for o in set(bpy.data.objects) - before:
        o.location += d
    for k, (verts, _) in kit.FIXINGS.items():
        for i in range(marks.get(k, 0), len(verts)):
            verts[i] = verts[i] + d


def finishes():
    stock = {k: v for k, v in kit.M.items() if k.startswith(('Ore', 'Furnace', 'Molten', 'Refractory'))}
    kit.M.clear()
    kit.M.update(m3.finishes(), **stock)
    f = base.finish
    kit.M['Safety_Yellow'] = f('Yellow', (.62, .33, .022), 0.0, .48, 'paint', .0006, 0.0)
    kit.M['Straw'] = f('Straw', (.23, .21, .065), 0.0, .92, 'plain', .006)
    kit.M['Fodder'] = f('Fodder', (.085, .135, .030), 0.0, .92, 'plain', .006)
    kit.M['Bio'] = base.lamp('Bio', (.30, .66, .05), 1.15)
    kit.M['Algae'] = base.lamp('Algae', (.050, .150, .016), .8)
    kit.M['Coal'] = f('Coal', (.014, .014, .015), 0.0, .50, 'plain', .004, dust=.25)
    glass = base.lamp('Glas', (.75, .90, .82), 0.0)
    b = next(x for x in glass.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
    b.inputs['Alpha'].default_value, b.inputs['Roughness'].default_value = .13, .06
    glass.surface_render_method = 'BLENDED'
    kit.M['Glass'] = glass


def chassis(depth=2.72):
    """Same landing chassis as the smelter."""
    for p in FEET:
        m3.landing_foot(V((*p, 0)))
        bar('Foot socket', (*p, .50), (*p, .72), .30, .30, 'Graphite', .03)
    kit.box('Chassis', (0, .05, .60), (3.30, depth, .20), 'Graphite', .03)
    for s in (-1, 1):
        for i in range(3):
            panel(((i - 1) * .92, s * depth / 2 + .05, .60), .89, .20, X * -s, Z, depth=.03, cut=.025)
            panel((s * 1.65, .05 + (i - 1) * .80, .60), .77, .20, Y * s, Z, depth=.03, cut=.025)
    for x in (-1.0, 1.0):
        kit.light_strip('Chassis light', (x, .0 - depth / 2, .60), .40, .045)


def outlet():
    """Discharge collar at the position the conveyor expects."""
    c = V((1.60, -.55, 1.32))
    kit.plate('Discharge throat', (1.50, -.55, 1.32), kit.cutrect(1.21, .94, .10), .25, 'Black_Iron', Y, Z)
    kit.ring('Discharge collar', c + X * .05, kit.cutrect(1.30, 1.03, .13), kit.cutrect(.99, .75, .09), .24, 'Shell', Y, Z, .018)
    kit.ring('Discharge band', c + X * -.02, kit.cutrect(1.325, 1.055, .14), kit.cutrect(1.2, .93, .1), .055, 'Accent', Y, Z, .006)
    kit.ring('Discharge lip', c + X * .188, kit.cutrect(1.06, .82, .10), kit.cutrect(.91, .67, .08), .075, 'Machined_Steel', Y, Z, .009)
    kit.panel_bolts(c + X * .172, 1.29, 1.00, Y, Z, count=4, size=.022)
    kit.light_strip('Outlet light', c + X * .10 + Z * .60, .46, .045, Y, Z)


def screen(f):
    """Operator panel on a front face."""
    f = V(f)
    kit.plate('Screen bezel', f + Z * .12, kit.cutrect(.30, .26, .03), .03, 'Graphite', bevel=.006)
    kit.plate('Screen', f + V((0, -.017, .12)), kit.cutrect(.25, .20, .02), .010, 'Black_Iron', bevel=0)
    for i, w in enumerate((.17, .11, .19)):
        kit.box('Screen line', f + V((-.105 + w / 2, -.024, .18 - i * .05)), (w, .004, .014), 'Status' if i == 2 else 'Cyan', 0)
    for i in range(4):
        p = f + V((-.09 + i * .06, 0, -.09))
        kit.cyl('Key', p, p - Y * .02, .017, 'Accent' if i == 3 else 'Black_Iron', sides=14, bevel=.002)


line_head, head_points, line = m3.line_head, m3.head_points, m3.line
LINE_Z = 6.30                       # height of the conductors on a pole, as in the game
SPREAD = .95


def pole_points(x, y):
    return [V((x, y + i * SPREAD, LINE_Z)) for i in (-1, 0, 1)]


def pole():
    """Power pole: clad mast on a landing base, cross arm along y, lines run along x."""
    for sx in (-1, 1):
        for sy in (-1, 1):
            p = V((sx * .46, sy * .46, 0))
            lathe('Pole pad', p - Z * .02, Z, [(0, .20), (.05, .20), (.07, .17), (.09, .08), (.16, .07)], 'Graphite', 28)
            kit.cyl('Pole ram', p + Z * .12, p + Z * .34, .042, 'Chrome', sides=16)
            bar('Pole leg', p + Z * .30, (sx * .15, sy * .15, .86), .13, .13, 'Graphite', .014)
            lathe('Pole sleeve', p + Z * .25, Z, [(0, .075), (.02, .09), (.12, .09), (.14, .075)], 'Accent', 20)
    kit.box('Pole socket', (0, 0, .96), (.48, .48, .34), 'Graphite', .03)
    for n in (X, Y, -X, -Y):
        panel(n * .24 + Z * .96, .38, .26, Z.cross(n), Z, cut=.04)
    half = lambda z: .165 - .055 * (z - 1.1) / 5.0
    for n in (X, Y, -X, -Y):
        u = Z.cross(n)
        for z0, z1 in ((1.16, 2.36), (2.39, 3.59), (3.62, 4.82)):
            a, b = n * half(z0) + Z * z0, n * half(z1) + Z * z1
            panel((a + b) / 2, half((z0 + z1) / 2) * 2 - .07, (b - a).length, u, (b - a).normalized(), cut=.03, depth=.028)
    low, high = half(1.1), half(6.1)
    verts = [(a * q, b * q, z) for q, z in ((low, 1.1), (high, 6.1)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    kit.mesh('Pole core', verts, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'Graphite', .012)
    kit.box('Pole collar', (0, 0, 4.90), (.34, .34, .14), 'Accent', .02)
    # Cross arm with braces and post insulators.
    kit.box('Cross arm', (0, 0, 5.80), (.17, 2.24, .16), 'Graphite', .02)
    for s in (-1, 1):
        for n in (-1, 1):
            panel((n * .085, s * .62, 5.80), .84, .13, Y * n, Z, depth=.022, cut=.025)
        bar('Arm brace', (0, s * .12, 4.98), (0, s * .82, 5.74), .07, .07, 'Graphite', .010)
        kit.box('Arm cap', (0, s * 1.13, 5.80), (.20, .08, .19), 'Accent', .012)
    kit.box('Arm node', (0, 0, 5.80), (.30, .34, .26), 'Accent', .025)
    for i in (-1, 0, 1):
        y = i * SPREAD
        lathe('Post insulator', (0, y, 5.92 if i == 0 else 5.87), Z, [(0, .06), (.03, .06), (.05, .042), (.08, .042), (.09, .088), (.115, .088), (.13, .040),
              (.17, .040), (.18, .082), (.205, .082), (.22, .038), (.26, .038), (.27, .074), (.295, .074), (.31, .036), (.36, .036)], 'Shell', 28)
        kit.cyl('Line clamp', (-.10, y, LINE_Z), (.10, y, LINE_Z), .036, 'Copper', sides=16)
        kit.box('Clamp saddle', (0, y, LINE_Z - .035), (.09, .07, .07), 'Machined_Steel', .008)
    # Breaker box with status light, climbing steps, beacon.
    pod((0, -.31, 1.72), (.34, .24, .56), ((-Y, 1, 1), (X, 1, 1), (-X, 1, 1), (Z, 1, 1)))
    kit.box('Status light', (.07, -.470, 1.84), (.030, .012, .15), 'Status', .003)
    kit.box('Breaker handle', (-.05, -.480, 1.70), (.028, .036, .16), 'Accent', .006)
    cable('Breaker lead', [(0, -.31, 2.0), (0, -.32, 2.14), (0, -.25, 2.24), (0, -.13, 2.30)], .026)
    for k in range(8):
        z, s = 2.55 + k * .29, 1 if k % 2 else -1
        kit.cyl('Climbing step', (s * (half(z) + .02), .03, z), (s * (half(z) + .17), .03, z), .013, 'Machined_Steel', sides=10, bevel=0)
    mast_light(0, -.30, 5.88, .62)


def fan(c, n, r=.285):
    c, n = V(c), V(n)
    u, v, w = kit.axis_frame(n)
    lathe('Fan well', c, n, [(-.01, r), (.012, r)], 'Black_Iron', 40)
    torus('Fan rim', c + n * .012, n, r, .026, 'Graphite', 40, 8)
    lathe('Fan hub', c, n, [(0, .075), (.05, .075), (.065, .05)], 'Accent', 24)
    for i in range(7):
        a = i * tau / 7
        d, t = u * cos(a) + v * sin(a), v * cos(a) - u * sin(a)
        tilt = (t - w * .55).normalized()
        kit.box('Fan blade', c + n * .022 + d * r * .58, (.11, .19, .008), 'Graphite', 0, (tilt, d, tilt.cross(d)))
    for q in (.46, .72):
        torus('Fan guard', c + n * .055, n, r * q, .006, 'Machined_Steel', 36, 5)
    for i in range(4):
        d = u * cos(i * tau / 4 + .4) + v * sin(i * tau / 4 + .4)
        kit.beam('Fan guard', c + n * .055 + d * .06, c + n * .045 + d * r, .010, .010, 'Machined_Steel', 0)


def sign(text, y, z, width):
    kit.plate('Accent stripe', (0, y, z - .105), kit.cutrect(width, .032, .004), .012, 'Accent', X, Z, .002)
    base.label(text, (0, y + .0035, z + .035), .135, X, Z, 'Black_Iron')


def mast_light(x, y, z, height=.45):
    lathe('Aerial foot', (x, y, z), Z, [(0, .06), (.03, .06), (.09, .025)], 'Machined_Steel', 18)
    kit.cyl('Aerial', (x, y, z), (x, y, z + height), .013, 'Graphite', sides=10, bevel=0)
    lathe('Beacon', (x, y, z + height - .02), Z, [(0, .024), (.05, .024), (.063, .012)], 'Status', 14)


def work_light(x, y, z, width=.36):
    kit.box('Work light body', (x, y, z), (width, .13, .08), 'Graphite', .015)
    kit.box('Work light lens', (x, y, z - .044), (width - .06, .085, .014), 'Cyan', .004)
    kit.box('Work light lens', (x, y - .068, z), (width - .08, .012, .032), 'Cyan', .003)


def servo(c, r=.30, h=.62):
    """Upright torque motor: windings behind cooling fins, light cap. Same parts as the top drive of the tower."""
    c = V(c)
    lathe('Motor core', c, Z, [(0, r * .8), (.03, r), (h - .06, r), (h, r * .8)], 'Graphite', 44)
    for i in range(20):
        a = i * tau / 20
        d, t = V((cos(a), sin(a), 0)), V((-sin(a), cos(a), 0))
        kit.box('Cooling fin', c + d * (r + .02) + Z * h * .40, (.014, .07, h * .50), 'Graphite', 0, (t, d, Z))
    lathe('Winding', c + Z * h * .17, Z, [(0, r + .012), (h * .44, r + .012)], 'Copper', 44)
    lathe('Status ring', c + Z * h * .70, Z, [(0, r + .010), (.026, r + .010)], 'Status', 44)
    lathe('Motor cap', c + Z * h * .76, Z, [(0, r + .035), (.10, r + .035), (.17, r * .82), (.19, r * .55)], 'Shell', 44)
    lathe('Motor band', c + Z * .02, Z, [(0, r + .03), (.04, r + .03)], 'Accent', 44)
    for i in range(6):
        d = V((cos(i * tau / 6 + .3), sin(i * tau / 6 + .3), 0))
        kit.bolt(c + d * r * .66 + Z * (h * .76 + .18), Z, .018)


# ---------------------------------------------------------------- servo press (constructor)
def press():
    chassis()
    with at(-8):
        li.inlet()
    pod((1.16, -.55, 1.30), (.66, 1.06, 1.18), ((-Y, 1, 1), (Z, 1, 1), (Y, 1, 1)))
    outlet()
    screen((1.16, -1.122, 1.42))
    for i in range(3):
        kit.box('Module louvre', (1.16, -1.122, .86 + i * .055), (.40, .020, .022), 'Black_Iron', .003)
    # Press bed with T-slots between the two belt modules.
    pod((0, -.10, .97), (1.62, 1.72, .50), ((-Y, 2, 1),))
    kit.box('Bed plate', (0, -.10, 1.27), (1.60, 1.76, .11), 'Machined_Steel', .012)
    for y in (-.74, .54):
        kit.box('Bed slot', (0, y, 1.327), (1.52, .035, .010), 'Black_Iron', 0)
    kit.light_strip('Bed light', (0, -1.01, 1.12), .52, .04)
    # Side columns, light covers outside, wear bars inside.
    for s in (-1, 1):
        kit.box('Press column', (s * 1.20, .52, 2.08), (.40, .84, 2.80), 'Graphite', .03)
        for z0, z1 in ((.76, 1.62), (1.65, 2.55), (2.58, 3.38)):
            panel((s * 1.40, .52, (z0 + z1) / 2), .80, z1 - z0, Y * s, Z)
        for z0, z1 in ((2.36, 2.86), (2.89, 3.38)):
            panel((s * 1.20, .10, (z0 + z1) / 2), .36, z1 - z0, X, Z, cut=.04)
        bar('Column knee', (s * 1.20, .14, 2.98), (s * 1.20, -.42, 3.50), .30, .15, 'Accent', .02)
        for y in (.30, .62):
            bar('Slide track', (s * .985, y, 1.40), (s * .985, y, 3.44), .03, .06, 'Machined_Steel', .004, Y)
        # Tie rods carry the front of the crosshead.
        foot = 2.31 if s < 0 else 1.90          # top of the belt module below
        kit.cyl('Tie rod', (s * 1.24, -.84, foot), (s * 1.24, -.84, 3.52), .070, 'Chrome', sides=24)
        for z in (foot, 3.36):
            lathe('Tie rod nut', (s * 1.24, -.84, z), Z, [(0, .13), (.02, .145), (.10, .145), (.12, .13)], 'Accent', 6)
    # Rear wall with tool magazine and light columns.
    pod((0, 1.16, 2.08), (2.70, .44, 2.76), ((Y, 3, 3), (X, 1, 3), (-X, 1, 3)))
    for s in (-1, 1):
        kit.light_strip('Bay light', (s * .70, .93, 2.20), .045, 1.20)
    for z in (1.72, 2.30):
        kit.box('Tool shelf', (0, .82, z - .03), (1.06, .26, .04), 'Graphite', .006)
        for i in range(3):
            x = (i - 1) * .34
            kit.box('Die block', (x, .82, z + .085), (.25, .20, .17), ('Machined_Steel', 'Copper', 'Machined_Steel')[(i + int(z * 2)) % 3], .012)
            kit.box('Die insert', (x, .82, z + .185), (.13, .11, .05), 'Black_Iron', .006)
    kit.vent('Rear vent', (0, 1.43, 2.98), .62, .60, -X, Z, rows=6)
    for x in (-.88, .88):
        kit.vent('Rear vent', (x, 1.43, 1.18), .56, .50, -X, Z, rows=5)
    for k in range(12):
        kit.box('Heat sink fin', (-.28 + k * .051, 1.47, 2.08), (.012, .14, .66), 'Graphite', 0)
    base.label('P-03', (.88, 1.4185, 2.12), .20, -X, Z, 'Black_Iron')
    kit.plate('Accent stripe', (.88, 1.415, 1.94), kit.cutrect(.60, .035, .004), .012, 'Accent', -X, Z, .002)
    # Crosshead.
    pod((0, .10, 3.82), (3.00, 2.10, .62), ((-Y, 1, 1), (X, 2, 1), (-X, 2, 1), (Y, 3, 1), (Z, 3, 2)))
    kit.box('Crosshead flange', (0, .10, 3.49), (3.06, 2.16, .06), 'Graphite', .015)
    sign('SERVO PRESS 03', -.990, 3.84, 2.60)
    for x in (-.62, .62):
        work_light(x, -.84, 3.42)
    for x in (-.66, .66):
        lathe('Motor flange', (x, -.12, 4.16), Z, [(0, .42), (.05, .42), (.07, .38)], 'Graphite', 40)
        for i in range(8):
            d = V((cos(i * tau / 8), sin(i * tau / 8), 0))
            kit.bolt(V((x, -.12, 4.212)) + d * .375, Z, .020)
        servo((x, -.12, 4.21))
        # Roller screw, bearing and nut in the slide.
        kit.cyl('Roller screw', (x, -.12, 1.36), (x, -.12, 3.50), .078, 'Chrome', sides=28)
        for k in range(24):
            torus('Screw thread', (x, -.12, 2.98 + k * .020), Z, .079, .007, 'Machined_Steel', 24, 4)
        lathe('Screw bearing', (x, -.12, 3.36), Z, [(0, .15), (.03, .18), (.12, .18)], 'Graphite', 32)
        lathe('Screw foot', (x, -.12, 1.32), Z, [(0, .15), (.05, .15), (.08, .11)], 'Graphite', 28)
        lathe('Screw nut', (x, -.12, 2.86), Z, [(0, .17), (.07, .17), (.09, .13)], 'Accent', 32)
    kit.box('Drive controller', (0, -.10, 4.28), (.42, .62, .26), 'Graphite', .025)
    panel((0, -.10, 4.41), .38, .58, X, Y, cut=.05)
    for s in (-1, 1):
        cable('Motor cable', [(s * .20, -.05, 4.30), (s * .30, .10, 4.34), (s * .40, .22, 4.30), (s * .52, .16, 4.30)], .026)
    kit.vent('Crosshead vent', (0, .72, 4.17), .80, .46, X, Y, rows=5)
    mast_light(1.22, .92, 4.16)
    # Slide with upper die.
    pod((0, -.12, 2.62), (1.80, .98, .42), ((-Y, 1, 1), (Z, 1, 1)))
    kit.plate('Accent stripe', (0, -.651, 2.53), kit.cutrect(1.50, .032, .004), .012, 'Accent', X, Z, .002)
    for s in (-1, 1):
        kit.box('Slide shoe', (s * .91, .40, 2.62), (.10, .52, .36), 'Accent', .015)
        kit.box('Slide arm', (s * .82, .36, 2.62), (.14, .30, .30), 'Graphite', .012)
        kit.box('Status light', (s * .74, -.652, 2.66), (.030, .014, .15), 'Status', .003)
    kit.box('Die holder', (0, -.12, 2.36), (1.06, .84, .10), 'Graphite', .012)
    kit.box('Upper die', (0, -.12, 2.24), (.84, .66, .15), 'Machined_Steel', .014)
    kit.box('Punch', (0, -.12, 2.135), (.60, .44, .07), 'Machined_Steel', .010)
    for x in (-.45, .45):
        for y in (-.44, .20):
            kit.cyl('Guide pin', (x, y, 1.40), (x, y, 2.33), .032, 'Chrome', sides=16)
            lathe('Guide bush', (x, y, 1.40), Z, [(0, .062), (.11, .062), (.12, .05)], 'Copper', 20)
    # Lower die, hot blank, and the transfer rails that move the parts along.
    kit.box('Lower die', (0, -.12, 1.39), (1.06, .84, .13), 'Machined_Steel', .014)
    kit.box('Die cavity', (0, -.12, 1.462), (.72, .52, .02), 'Black_Iron', .004)
    kit.box('Hot blank', (0, -.12, 1.492), (.62, .44, .045), 'Furnace_Orange', .010)
    for y in (-.655, .415):
        kit.box('Transfer rail', (0, y, 1.56), (1.56, .055, .075), 'Shell', .010)
        for x in (-.66, 0, .66):
            s = 1 if y < 0 else -1
            kit.box('Gripper', (x, y + s * .085, 1.545), (.10, .13, .035), 'Graphite', .006)
            kit.box('Gripper pad', (x, y + s * .15, 1.545), (.12, .025, .05), 'Accent', .004)
    kit.box('Ingot', (-.70, -.12, 1.42), (.20, .52, .12), 'Furnace_Red', .022)
    for i in range(3):
        kit.box('Finished plate', (.70, -.12, 1.355 + i * .036), (.22, .54, .028), 'Machined_Steel', .005)
    # Energy chain to the slide.
    for i in range(11):
        kit.box('Energy chain', (.36, .43, 2.90 + i * .052), (.13, .075, .044), 'Rubber', .006)
    line_head(*HEADS['Presse'])


def infeed(ingots=True):
    """Roller table in front of an inlet."""
    y = -.55
    for s in (-1, 1):
        kit.box('Table side', (-2.62, y + s * .47, 1.52), (1.36, .08, .20), 'Shell', .016)
        kit.box('Table band', (-2.62, y + s * .513, 1.46), (1.10, .012, .035), 'Accent', .002)
        for x in (-3.08, -2.16):
            kit.bolt((x, y + s * .512, 1.55), Y * s, .022)
    for x in (-3.02, -2.22):
        for s in (-1, 1):
            kit.cyl('Table leg', (x, y + s * .38, .10), (x, y + s * .38, 1.42), .042, 'Chrome', sides=16)
            lathe('Leg sleeve', (x, y + s * .38, .62), Z, [(0, .062), (.02, .07), (.76, .07)], 'Graphite', 18)
            lathe('Table pad', (x, y + s * .38, -.01), Z, [(0, .14), (.03, .14), (.05, .06), (.12, .055)], 'Graphite', 24)
        kit.box('Leg tie', (x, y, .92), (.09, .78, .09), 'Graphite', .010)
    for i in range(11):
        x = -3.22 + i * .122
        kit.cyl('Table roller', (x, y - .43, 1.52), (x, y + .43, 1.52), .046, 'Machined_Steel', sides=16, bevel=.003)
    for x in (-3.02, -2.64, -2.26) if ingots else ():
        kit.box('Ingot', (x, y + (x + 2.6) * .05, 1.625), (.20, .56, .115), 'Machined_Steel', .024)


def plates():
    """Conveyor to the depot, loaded with finished plates instead of ore."""
    ore = kit.ore_cluster
    kit.ore_cluster = lambda *a, **k: None
    kit.conveyor()
    kit.ore_cluster = ore
    a, b = V((1.74, -.55, 1.06)), V((6.12, -.55, 1.58))
    d = (b - a).normalized()
    n = d.cross(Y).normalized()
    for i in range(7):
        c = a + d * (.42 + i * .60) + n * .172
        for k in range(2 + i % 2):
            kit.box('Plate', c + n * k * .036 + Y * (.01 * ((i * 3 + k) % 4) - .015), (.36, .54, .028), 'Machined_Steel', .005, (d, Y, n))


# ---------------------------------------------------------------- container depot (storage)
def crate(c, size, mat='Shell', trim='Graphite', number=None):
    """Colony cargo container: rigid corners, recessed walls, latch and stripe."""
    c, (w, d, h) = V(c), size
    kit.box('Crate core', c, (w - .05, d - .05, h - .04), 'Graphite', .012)
    for s in (-1, 1):
        for t in (-1, 1):
            kit.box('Crate corner', c + V((s * (w / 2 - .035), t * (d / 2 - .035), 0)), (.075, .075, h), trim, .014)
        for z in (-1, 1):
            kit.box('Crate edge', c + V((0, s * (d / 2 - .025), z * (h / 2 - .025))), (w - .13, .045, .045), trim, .007)
            kit.box('Crate edge', c + V((s * (w / 2 - .025), 0, z * (h / 2 - .025))), (.045, d - .13, .045), trim, .007)
        panel(c + V((0, s * (d / 2 - .030), 0)), w - .17, h - .12, X * -s, Z, mat, .018, .03, False)
        panel(c + V((s * (w / 2 - .030), 0, 0)), d - .17, h - .12, Y * s, Z, mat, .018, .03, False)
    panel(c + Z * (h / 2 - .028), w - .14, d - .14, X, Y, mat, .020, .04, False)
    f = c - Y * (d / 2 - .010)
    kit.box('Crate stripe', f + Z * (-h * .27), (w - .20, .010, .028), 'Accent' if mat == 'Shell' else 'Shell', .002)
    kit.box('Crate latch', f + V((0, -.004, h * .30)), (.10, .024, .075), 'Machined_Steel', .006)
    if number:
        base.label(number, f + V((-w * .20, -.0042, .012)), .105, X, Z, 'Black_Iron' if mat == 'Shell' else 'Shell')


def depot():
    chassis(2.92)
    with at(-8):
        li.inlet()
    # Corner posts with light covers.
    for sx in (-1, 1):
        for sy, y in ((-1, -1.29), (1, 1.37)):
            x = sx * 1.50
            kit.box('Post core', (x, y, 2.18), (.24, .24, 2.98), 'Graphite', .02)
            for z0, z1 in ((.76, 1.62), (1.65, 2.09), (2.33, 2.92), (2.95, 3.60)):
                m = (z0 + z1) / 2
                panel((x, y + sy * .118, m), .22, z1 - z0, X * -sy, Z, cut=.035, depth=.032)
                panel((x + sx * .118, y, m), .22, z1 - z0, Y * sx, Z, cut=.035, depth=.032)
            kit.box('Post node', (x, y, 2.21), (.32, .32, .22), 'Accent', .025)
            for z in (2.16, 2.26):
                kit.bolt((x, y + sy * .161, z), Y * sy, .024)
                kit.bolt((x + sx * .161, y, z), X * sx, .024)
    # Roof.
    pod((0, .04, 3.96), (3.42, 3.06, .56), ((-Y, 1, 1), (X, 3, 1), (-X, 3, 1), (Y, 3, 1), (Z, 3, 3)))
    kit.box('Roof flange', (0, .04, 3.665), (3.48, 3.12, .06), 'Graphite', .015)
    sign('DEPOT 04', -1.530, 3.98, 3.00)
    for x in (-.95, 0, .95):
        work_light(x, -1.36, 3.60, .42)
    # Racks: three columns, the middle one belongs to the lift.
    level = (.74, 1.45, 2.16, 2.87)
    for z in level[1:]:
        for y in (-1.22, -.10, .16, 1.28):
            kit.box('Rack beam', (0, y, z - .045), (2.78, .055, .075), 'Graphite', .006)
            for x in (-.92, .92):
                kit.box('Slot light', (x + .30, y - .030, z - .045), (.12, .008, .022), 'Status', 0) if y == -1.22 else None
    for x in (-.47, .47):
        for y in (-1.20, -.10, .16, 1.28):
            kit.box('Rack upright', (x, y, 2.18), (.06, .06, 2.96), 'Graphite', .006)
        bar('Lift rail', (x * .90, -.62, .72), (x * .90, -.62, 3.64), .035, .10, 'Machined_Steel', .004, Y)
    size, r = (.80, 1.02, .60), iter(('A1', 'A2', 'C1', 'C2', 'C3', 'C4'))
    look = {(-1, 2): 'Shell', (-1, 3): 'Graphite', (1, 0): 'Graphite', (1, 1): 'Shell', (1, 2): 'Shell', (1, 3): 'Accent'}
    for side in (-1, 1):
        for i, z in enumerate(level):
            if side > 0 or i > 1:          # the belt inlet takes the lower left corner
                mat = look[side, i]
                crate((side * .92, -.68, z + .30), size, mat, 'Machined_Steel' if mat != 'Shell' else 'Graphite', next(r))
            mat = ('Shell', 'Shell', 'Graphite', 'Shell')[(i + (side > 0) * 2) % 4]
            crate((side * .92, .72, z + .30), size, mat, 'Machined_Steel' if mat != 'Shell' else 'Graphite')
    # Lift carriage with a container on its forks.
    z = 1.78
    kit.box('Lift carriage', (0, -.44, z - .10), (.86, .12, .30), 'Graphite', .015)
    for s in (-1, 1):
        kit.box('Lift shoe', (s * .42, -.60, z + .02), (.12, .18, .32), 'Accent', .015)
        kit.box('Lift fork', (s * .20, -.86, z - .035), (.09, .86, .045), 'Machined_Steel', .006)
        kit.cyl('Lift belt', (s * .30, -.42, z + .06), (s * .30, -.42, 3.62), .014, 'Rubber', sides=8, bevel=0)
    crate((0, -.86, z + .24), (.70, .72, .48), 'Shell', 'Graphite', 'L7')
    kit.box('Lift light', (0, -1.215, z - .035), (.42, .018, .03), 'Cyan', .004)
    lathe('Lift drum', (-.36, -.42, 3.50), X, [(0, .07), (.72, .07)], 'Machined_Steel', 24)
    pod((0, .74, 2.18), (.80, .90, 2.90), ((Y, 1, 3),))
    for i in range(6):
        kit.box('Shaft light', (0, .285, 1.0 + i * .46), (.40, .012, .028), 'Cyan', .003)
    # Rolling shutter, drawn up below the roof.
    for i in range(3):
        kit.box('Shutter slat', (0, -1.24, 3.585 - i * .062), (2.72, .035, .056), 'Shell', .008)
    kit.box('Shutter bar', (0, -1.24, 3.395), (2.74, .055, .055), 'Accent', .010)
    # Closed belt outlet on the right, at the usual port position.
    c = V((1.60, -.55, 1.32))
    kit.ring('Port frame', c + X * .02, kit.cutrect(1.20, 1.00, .12), kit.cutrect(.98, .76, .08), .16, 'Shell', Y, Z, .016)
    kit.ring('Port band', c + X * .105, kit.cutrect(1.04, .82, .10), kit.cutrect(.96, .74, .08), .02, 'Accent', Y, Z, .004)
    for i in range(9):
        kit.box('Port slat', c + V((.0, 0, -.335 + i * .084)), (.05, .96, .078), 'Graphite', .010)
    kit.panel_bolts(c + X * .102, 1.20, .98, Y, Z, count=4, size=.020)
    # Right wall above the port: bracing and data cabinet. Left wall: cover above the inlet.
    for s in (-1, 1):
        for a, b in ((-1.14, 1.22), (1.22, -1.14)):
            kit.cyl('Wall brace', (s * 1.50, a, 2.36), (s * 1.50, b, 3.58), .026, 'Graphite', sides=12)
    pod((1.56, .62, 1.36), (.24, .92, 1.16), ((X, 1, 1),))
    pod((-1.56, .72, 1.36), (.24, .92, 1.16), ((-X, 1, 1),))
    # Roof equipment: ventilation, sensor dome, aerial.
    pod((-.62, .30, 4.40), (1.10, 1.20, .32), ((-Y, 1, 1), (X, 1, 1), (-X, 1, 1), (Y, 1, 1)))
    fan((-.62, .30, 4.565), Z, .40)
    lathe('Sensor base', (.92, -.40, 4.24), Z, [(0, .24), (.06, .24), (.09, .20)], 'Graphite', 32)
    lathe('Sensor dome', (.92, -.40, 4.33), Z, [(0, .19), (.07, .18), (.13, .145), (.17, .09), (.19, .03)], 'Shell', 32)
    mast_light(1.30, 1.10, 4.24, .55)
    # Two containers waiting on the apron.
    for x, h, mat, no in ((.02, .02, 'Shell', 'B3'), (.78, .02, 'Graphite', 'B4')):
        kit.box('Pallet', (x, -1.76, h + .03), (.66, .44, .06), 'Graphite', .008)
        crate((x, -1.76, h + .29), (.64, .42, .44), mat, 'Machined_Steel' if mat != 'Shell' else 'Graphite', no)
    line_head(*HEADS['Lager'])


# ---------------------------------------------------------------- biomass generator
def octagon(name, x, size, inner, depth, mat, bevel=.016):
    k = .2929
    return kit.ring(name, (x, AXIS.y, AXIS.z), kit.cutrect(size, size, size * k), kit.cutrect(inner, inner, inner * k), depth, mat, Y, Z, bevel)


AXIS = V((0, .16, 2.02))


def bale(c, size, turn=0.0):
    """Pressed bale of plant matter with straps."""
    c, r = V(c), kit.RNG
    u, v = V((cos(turn), sin(turn), 0)), V((-sin(turn), cos(turn), 0))
    w, d, h = size
    kit.box('Bale', c, (w * .94, d * .94, h * .94), 'Straw', .03, (u, v, Z))
    for _ in range(int(320 * (w * d + w * h + d * h))):
        k = r.randrange(3)
        q = [r.uniform(-.5, .5) for _ in range(3)]
        q[k] = r.choice((-.485, .485))
        p = c + u * q[0] * w + v * q[1] * d + Z * q[2] * h
        t = V((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-.6, .6)))
        n = (u, v, Z)[k]
        t = (t - n * t.dot(n) * .75).normalized()
        s = t.cross(n).normalized()
        kit.box('Stalk', p, (r.uniform(.07, .17), r.uniform(.012, .026), .010), r.choice(('Straw', 'Fodder', 'Fodder')), 0, (t, s, t.cross(s)))
    for s in (-.27, .27):
        kit.box('Strap', c + u * s * w, (.035, d * 1.02, h * 1.02), 'Accent', .004, (u, v, Z))


def hopper():
    """Open feed bin above the belt inlet."""
    c, z0, z1 = V((-1.18, -.36, 0)), 2.34, 3.50
    low, high = .30, .66
    ring = lambda q, z: [c + V((a * q, b * q, z)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    outer = ring(low, z0) + ring(high, z1)
    inside = ring(low - .05, z0) + ring(high - .05, z1)
    faces = [(i, (i + 1) % 4, (i + 1) % 4 + 4, i + 4) for i in range(4)]
    faces += [tuple(8 + k for k in reversed(f)) for f in faces]
    faces += [(4 + i, 4 + (i + 1) % 4, 12 + (i + 1) % 4, 12 + i) for i in range(4)]
    faces += [((i + 1) % 4, i, 8 + i, 8 + (i + 1) % 4) for i in range(4)]
    kit.mesh('Hopper shell', outer + inside, faces, 'Graphite', .010)
    for n, u in ((-Y, X), (X, Y), (Y, -X), (-X, -Y)):
        slope = (n * (high - low) + Z * (z1 - z0)).normalized()
        out = u.cross(slope)
        for t, h, w in ((.27, .50, .56), (.73, .48, .84)):
            p = c + n * (low + (high - low) * t) + Z * (z0 + (z1 - z0) * t)
            panel(p, w, h, u, slope, cut=.05)
        for a in (-1, 1):
            kit.beam('Hopper rib', c + (n + u * a) * low + Z * z0, c + (n + u * a) * high + Z * z1, .055, .055, 'Graphite', .008)
    kit.ring('Hopper rim', c + Z * (z1 + .03), kit.cutrect(1.42, 1.42, .06), kit.cutrect(1.20, 1.20, .03), .08, 'Accent', X, Y, .010)
    kit.box('Hopper neck', c + Z * 2.32, (.66, .66, .10), 'Graphite', .012)
    kit.box('Hopper fill', c + Z * 3.10, (.92, .92, .30), 'Fodder', .05)
    kit.box('Hopper fill', c + Z * 3.36, (1.08, 1.08, .24), 'Fodder', .05)
    r = kit.RNG
    for a, b, turn, h in ((-.24, -.22, .15, 3.62), (.28, .06, 1.35, 3.66), (-.18, .32, .5, 3.60)):
        bale(c + V((a, b, h)), (.52, .36, .30), turn)
    for _ in range(170):
        a, b = r.uniform(-.55, .55), r.uniform(-.55, .55)
        t = V((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-.2, .9))).normalized()
        s = t.cross(V((r.uniform(-1, 1), r.uniform(-1, 1), .3))).normalized()
        kit.box('Leaf cutting', c + V((a, b, 3.52 + r.uniform(-.05, .08))), (r.uniform(.12, .26), r.uniform(.03, .07), .008), r.choice(('Fodder', 'Fodder', 'Straw')), 0, (t, s, t.cross(s)))
    kit.box('Fill sensor', c + V((.55, -.66, 3.66)), (.09, .09, .16), 'Graphite', .01)
    kit.box('Fill sensor light', c + V((.55, -.708, 3.67)), (.05, .008, .08), 'Status', .002)


def generator():
    chassis()
    with at(-8):
        li.inlet()
    hopper()
    a = AXIS
    x0, x1 = -.42, .82            # visible cell stack
    # Glowing culture between electrode discs.
    lathe('Culture', a + X * x0, X, [(0, .50), (x1 - x0, .50)], 'Bio', 56)
    n = 9
    for i in range(n):
        x = x0 + (i + .5) * (x1 - x0) / n
        lathe('Electrode disc', a + X * (x - .011), X, [(0, .565), (.022, .565)], 'Copper' if i % 2 else 'Graphite', 56)
    r = kit.RNG
    for _ in range(130):
        q, x = r.uniform(0, tau), r.uniform(x0 + .04, x1 - .04)
        s = r.uniform(.02, .055)
        rock = kit.rock(a + V((x, .495 * cos(q), .495 * sin(q) - s / 2)), (s, s * .8, s))
        rock.data.materials[0] = kit.M['Algae']
    lathe('Glass tube', a + X * x0, X, [(0, .625), (x1 - x0, .625)], 'Glass', 64)
    for i in range(8):
        q = (i + .5) * tau / 8
        d = V((0, cos(q), sin(q)))
        kit.cyl('Cage rod', a + d * .70 + X * (x0 - .1), a + d * .70 + X * (x1 + .1), .026, 'Machined_Steel', sides=14, bevel=0)
    # Copper windings on both sides of the stack.
    for start in (x0 - .24, x1 + .02):
        lathe('Winding core', a + X * start, X, [(0, .60), (.22, .60)], 'Graphite', 56)
        for k in range(6):
            torus('Winding', a + X * (start + .022 + k * .036), X, .635, .021, 'Copper', 56, 8)
    # Octagonal frames carry the core.
    for x, wide in ((x0 - .33, .16), (x1 + .33, .16)):
        octagon('Core frame', x, 1.86, 1.34, wide, 'Graphite')
        octagon('Frame band', x, 1.885, 1.72, .045, 'Accent', .005)
        for s in (-1, 1):
            octagon('Frame cover', x + s * (wide / 2 + .012), 1.80, 1.42, .024, 'Shell', .006)
            for i in range(8):
                q = (i + .5) * tau / 8
                kit.bolt(a + X * (x + s * (wide / 2 + .025)) + V((0, cos(q), sin(q))) * .845, X * s, .024)
        kit.box('Converter mount', (x, a.y, 3.00), (.20, .62, .16), 'Accent', .015)
        kit.box('Frame saddle', (x, a.y, .90), (.34, 1.30, .42), 'Graphite', .02)
        panel((x, a.y - .65, .90), .30, .36, X, Z, cut=.03)
    # Rotor-less end section with converter: light segmented housing.
    e = x1 + .41
    lathe('End housing', a + X * e, X, [(0, .70), (.03, .74), (.30, .74), (.36, .62), (.38, .30)], 'Graphite', 56)
    for i in range(8):
        q = (i + .5) * tau / 8
        d, t = V((0, cos(q), sin(q))), V((0, -sin(q), cos(q)))
        panel(a + d * .705 + X * (e + .165), .25, .50, X, t if X.cross(t).dot(d) > 0 else -t, cut=.03, depth=.05)
    fan(a + X * (e + .375), X, .34)
    # Feed screw from hopper into the stack.
    lathe('Feed duct', V((-1.18, a.y, a.z)), X, [(0, .30), (.42, .30), (.43, .36), (.47, .36)], 'Shell', 40)
    lathe('Feed duct end', V((-1.20, a.y, a.z)), -X, [(0, .30), (.03, .33), (.10, .33), (.14, .22)], 'Graphite', 40)
    kit.box('Feed elbow', (-1.18, -.12, 2.02), (.50, .50, .52), 'Graphite', .04)
    # Converter on top, with the name plate.
    pod((.24, a.y, 3.34), (1.86, 1.36, .56), ((-Y, 1, 1), (X, 2, 1), (-X, 2, 1), (Y, 2, 1)))
    kit.box('Converter flange', (.24, a.y, 3.04), (1.92, 1.42, .06), 'Graphite', .012)
    with at(.24):
        sign('BIOGEN 05', a.y - .720, 3.36, 1.50)
    for x in (-.28, .76):
        fan((x, a.y - .14, 3.625), Z, .36)
        work_light(x, a.y - .60, 2.98, .34)
    for i in range(3):
        x = -.36 + i * .60
        with at(x, a.y + .48, 3.62):
            m3.insulator((0, 0, 0))
            kit.box('Busbar', (0, .02, .24), (.075, .16, .025), 'Copper', .004)
            kit.bolt((0, .02, .252), Z, .024)
        cable('Feeder', [(x, a.y + .52, 3.87), (x, a.y + .66, 3.92), (x, a.y + .84, 3.72), (x, a.y + .90, 3.2), (x, a.y + .90, 2.4), (x, a.y + .92, 1.7)], .026)
    mast_light(1.06, a.y + .50, 3.62, .50)
    # Transformer cabinet behind.
    pod((.24, 1.20, 1.22), (1.86, .40, 1.02), ((Y, 3, 1), (X, 1, 1), (-X, 1, 1), (Z, 3, 1)))
    # Battery bank in front, three heavy cables from the stack.
    pod((.42, -.98, 1.00), (1.92, .56, .58), ((X, 1, 1), (-X, 1, 1), (Z, 1, 1)))
    for i in range(4):
        x = -.27 + i * .46
        panel((x, -1.26, 1.00), .43, .52, X, Z, cut=.04)
        for k in range(5):
            kit.box('Charge bar', (x - .12 + k * .06, -1.299, 1.13), (.042, .010, .060), 'Status' if k < 4 - (i == 3) else 'Black_Iron', .002)
        kit.box('Cell handle', (x, -1.312, .92), (.18, .022, .026), 'Machined_Steel', .005)
        kit.box('Cell slot', (x, -1.298, .82), (.24, .008, .018), 'Black_Iron', 0)
    kit.box('Terminal rail', (.20, -.42, 1.42), (1.10, .16, .12), 'Graphite', .012)
    for i in range(3):
        x = -.16 + i * .36
        lathe('Stack terminal', (x, -.46, 1.47), V((0, -.5, 1)), [(0, .085), (.07, .085), (.09, .07)], 'Copper', 24)
        cable('Stack cable', [(x, -.49, 1.54), (x, -.60, 1.70), (x + .04, -.80, 1.74), (x + .07, -.95, 1.60), (x + .08, -.98, 1.38)], .058, 'Rubber', True)
        lathe('Battery socket', (x + .08, -.98, 1.31), Z, [(0, .11), (.05, .11), (.07, .09)], 'Accent', 24)
    # Fuel bales next to the inlet.
    bale((-.42, -1.76, .19), (.62, .42, .36), .06)
    bale((-.38, -1.75, .53), (.58, .40, .32), -.12)


# ---------------------------------------------------------------- assembly
PLACES = {'Generator': [(-6.4, 0)], 'Presse': [(0, 0)], 'Lager': [(8, 0)], 'Mast': [(-3.3, 1.35), (4.0, 1.35)], 'Band': [(0, 0)]}
HEADS = {'Presse': (-1.15, .62, 4.16), 'Lager': (.45, .92, 4.26)}
# Slab tiles added to the original ones: columns and rows, first to last. Then where trees and outcrops on them go instead.
SLABS = [((-4, -1), (0, 3))]
OUTLINE = [(-8.8, 10.392, -3.0035, 2.1835)]      # whole slab, as overlapping rectangles
MEADOWS, STANDS = [], {}             # extra grass areas; feet and half width of buildings that are not standard
TREE, OUTCROPS = (-12.2, 3.4), [(-13.2, -.2)]
OILS = [(1.95, -2.3, .20), (-2.6, -1.7, .18), (-4.2, -1.9, .22), (6.4, -2.2, .16)]
MODELS = {}                          # parts taken from another folder


def head(name, i=0):
    """Line connection of a placed building."""
    x, y = PLACES[name][i]
    return [p + V((x, y, 0)) for p in head_points(*HEADS[name])]


def belts():
    """Everything between the buildings."""
    infeed()
    plates()
    left, right = (pole_points(*p) for p in PLACES['Mast'])
    # The generator's three outlets sit in a row along x; the furthest one takes the rear conductor.
    line([V((-6.4 + x, .66, 3.875)) for x in (.84, .24, -.36)], left, .12)
    line(left, right, .34)
    line(head('Presse'), left, .10)
    line(head('Lager'), right, .18)


def export(name, parts, folder):
    """Bake one part around its own origin and write it as a GLB of its own."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    kit.M.clear()
    kit.FIXINGS.clear()
    kit.materials()
    finishes()
    kit.RNG.seed(500 + len(name))
    parts[name]()
    base.finish_miner()
    base.HERE = folder
    base.ATLAS = 2048 if name in ('Band', 'Mast') else 4096
    held = base.gather(list(bpy.data.objects), name + '_')
    for o in held:
        bpy.context.collection.objects.link(o)
    body = next(o for o in held if o.name == name + '_Miner')
    body.name = name
    base.bake(body, name)
    (folder / 'modelle').mkdir(exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(folder / 'modelle' / (name + '.glb')), export_format='GLB', export_apply=True,
                              export_yup=True, export_animations=False, export_extras=False)
    print('MODEL', name, [(o.name, sum(len(p.vertices) - 2 for p in o.data.polygons)) for o in held], flush=True)


PARTS = {'Generator': generator, 'Presse': press, 'Lager': depot, 'Mast': pole, 'Band': belts}

if __name__ == '__main__':
    export(sys.argv[-1], PARTS, HERE)
