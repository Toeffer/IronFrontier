"""Freight depot, freight terminal and rail station, with truck and train in front. Conventions: ../teile.py."""
import sys
from math import cos, sin, tau
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent)]
import teile as T
from teile import *

finishes = T.finishes
PORTS = {
    'Frachtdepot': dict(n=2, h=5.6, items=[(0, 0, 2, 'crate'), (1, 0, 2, 'crate')], out=[1], cam=1.1),
    'Terminal': dict(n=3, h=7.4, items=[(0, 0, 2, 'crate'), (2, 0, 2, 'crate')], out=[2], cam=1.05),
    'Bahnhof': dict(n=3, h=7.0, items=[(0, 0, 2, 'crate'), (2, 0, 2, 'crate')], out=[2], cam=1.12),
}
LOOK = ('Shell', 'Accent', 'Graphite', 'Teal', 'Shell', 'Blue')


def container(c, i, size=(1.9, .92, .86), number=None):
    """Freight container, longer and ribbed; the look follows from the index."""
    mat = LOOK[i % len(LOOK)]
    c, (w, d, h) = V(c), size
    crate(c, size, mat, 'Graphite' if mat != 'Graphite' else 'Machined_Steel', number)
    k = int(w / .16)
    for j in range(k):
        x = -w / 2 + .14 + j * (w - .28) / (k - 1)
        for s in (-1, 1):
            if number and s < 0 and x < -w * .02 or abs(x) < .08:
                continue
            kit.box('Rib', c + V((x, s * (d / 2 - .004), .02)), (.045, .030, h - .22), mat, .008)


def bay(x, y, number, w=2.3, slats=3):
    """Dock door towards the front with leveller, buffers and signal."""
    kit.box('Dock wall', (x, y + .10, 2.0), (w + .5, .16, 2.6), 'Graphite', .02)
    for s in (-1, 1):
        panel((x + s * (w / 2 + .10), y, 2.0), .26, 2.5, X, Z)
        kit.box('Dock buffer', (x + s * .8, y - .52, .62), (.26, .16, .34), 'Rubber', .03)
        kit.box('Dock light', (x + s * (w / 2 + .10), y - .05, 2.9), (.10, .03, .24), 'Status' if s < 0 else 'Cyan', .006)
    panel((x, y, 3.12), w - .10, .30, X, Z)
    for i in range(slats):
        kit.box('Shutter slat', (x, y - .01, 2.90 - i * .085), (w - .14, .05, .078), 'Shell', .010)
    kit.box('Shutter bar', (x, y - .02, 2.885 - slats * .085), (w - .12, .07, .06), 'Accent', .010)
    kit.box('Dock floor', (x, y - .28, .74), (w - .2, .70, .06), 'Machined_Steel', .010)
    kit.warning((x, y - .645, .70), w - .2, .10)
    base.label(number, (x, y - .040, 3.12), .26, X, Z, 'Black_Iron')


def depot():
    """Covered hall: goods run to a stacking crane, one dock door towards the road."""
    p = PORTS['Frachtdepot']
    deck(2)
    item_ports(p)
    hall((-3.3, 0, 3.3), (-2.9, .2, 3.3), 5.15, 'FREIGHT DEPOT 24', lambda i, j: 'Glass' if i == 1 else 'Shell', (3, 3), .26)
    wall((3.3, 3.44), (-3.3, 3.44), .9, 4.9, 4, 3)
    wall((-3.44, 3.2), (-3.44, .3), 2.6, 4.9, 2, 2)
    bay(1.55, -3.06, '1')
    gantry(-3.15, 3.15, -2.55, 2.95, 4.35, .55, .55, 1.05, 'frame')
    container((.55, .55, 2.72), 1, number='F4')
    # Outbound: from the front inlet round the corner into the open container on the transfer car, then through the door.
    table(-2.9, -1.02, -2.55, .8)
    turn(-.62, -2.55, .84)
    tabley(-.62, -2.12, -.92, .8)
    turn(-.62, -.50, .84)
    table(-.20, 1.12, -.50, .8)
    turn(1.55, -.50, .84)
    crate((-2.3, -2.55, 1.55), (.62, .66, .50), 'Shell', number='A1')
    crate((-.62, -1.60, 1.55), (.66, .62, .50), 'Graphite', 'Machined_Steel')
    crate((.45, -.50, 1.55), (.62, .66, .50), 'Shell', number='A2')
    z = car(1.55, -1.95, -2.80, 1.0, 1.0, 1.75)
    with posed(Matrix.Translation((1.55, -1.95, z + .46)) @ Matrix.Rotation(radians(90), 4, 'Z')):
        open_box((0, 0, 0), (1.85, 1.02, .92), 'Shell', 1)
        crate((-.42, 0, -.12), (.66, .62, .50), 'Accent')
        crate((.62, 0, -.12), (.66, .62, .50), 'Shell')
    # Storage: rear line, stacker and shelf rack.
    table(-2.9, 2.9, 1.45, .8)
    for x in (-2.1, 0.6, 2.3):
        crate((x, 1.45, 1.55), (.62, .66, .50), 'Shell' if x < 2 else 'Accent', number='B2')
    k = 0
    for z in rack(-3.0, 3.0, 2.72, .74, F, 4, .82):
        for i in range(7):
            k += 1
            if k % 6 != 4:
                crate((-2.55 + i * .85, 2.72, z + .30), (.62, .62, .54), LOOK[k * 5 % 6])
    stacker(-3.0, 3.0, 2.10, -.55, F, 4.15, 1.98)
    machine(-2.6, -.3, .9, .9, 1.1, cols=1)
    display((-2.6, -.80, 1.45), .5, .34)
    fan((-1.7, 1.9, 5.40), Z, .45)
    mast_light(3.2, 3.2, 5.35, .7)


def packing(c, foot):
    """Open container, robot at foot lowers a crate into it."""
    c = V(c)
    open_box(c, (2.1, 1.0, .95), 'Teal', 0, True)
    for x in (-.68, .68):
        crate(c + V((x, 0, -.14)), (.60, .66, .54), 'Shell' if x < 0 else 'Accent')
    t = c + V((0, 0, .52))
    crate(t, (.58, .62, .50), 'Shell')
    robot(foot, t + Z * .28, 'grip', 1.25, 1.05, 1.0)


def terminal():
    """Three dock doors, a high crane over the stacking yard and a control bridge."""
    p = PORTS['Terminal']
    deck(3)
    item_ports(p)
    # Dock hall in front.
    hall((-5.2, -1.75, 1.75, 5.2), (-4.95, -1.9), 4.0, 'FREIGHT TERMINAL 25', lambda i, j: 'Glass' if i in (1, 4) else 'Shell', (6, 1), .30)
    for i in range(3):
        bay(-3.47 + i * 3.47, -5.10, str(i + 1), 2.7, (24, 14, 3)[i])
    # Transfer cars bring the containers from the yard lengthwise to the doors.
    for i in range(3):
        x, y = -3.47 + i * 3.47, (-3.75, -2.1, -3.75)[i]
        z = car(x, y, -4.75, -.95, 1.0, 2.0)
        with posed(Matrix.Translation((x, y, z + .46)) @ Matrix.Rotation(radians(90), 4, 'Z')):
            container((0, 0, 0), i * 2 + 1, (2.1, 1.0, .92), number='T%d' % (i + 1))
    # Crane bridge over the yard.
    for x in (-5.2, 5.2):
        for y in (-1.2, 5.1):
            post(x, y, F, 6.0, .30)
        kit.box('Crane beam', (x, 1.95, 6.1), (.34, 6.8, .34), 'Graphite', .03)
    gantry(-5.3, 5.3, -1.2, 5.1, 6.35, 1.6, 1.55, 2.0, 'frame')
    container((1.6, 1.55, 3.80), 1, (2.3, 1.0, .95), 'X7')
    k = 0
    for y in (.35, 1.55, 4.75):
        for x in (-2.9, -.65, 1.6, 3.85):
            for z in range((3, 2, 1, 2)[(k * 3 + int(y)) % 4]):
                if y == 1.55 and x == 1.6:
                    continue
                container((x, y, 1.20 + z * .97), k * 5 + z, (2.1, 1.0, .95), '%s%d' % ('KLMN'[k % 4], z + 1))
            k += 1
    # The robot packs crates from the line into the open container below the crane.
    packing((1.6, 1.55, 1.20), (.35, 2.52, F))
    table(-4.9, 4.9, 3.45, .8)
    for x in (-4.0, -2.2, -.9, 1.9, 3.6):
        crate((x, 3.45, 1.55), (.62, .66, .50), ('Shell', 'Graphite', 'Accent')[int(x * 3) % 3], number='S')
    tabley(-4.55, -4.2, 3.05, .8)
    for y in (-2.6, -.4, 1.7):
        crate((-4.55, y, 1.55), (.66, .62, .50), 'Shell' if y < 0 else 'Graphite', number='V')
    # Control bridge.
    two.cabin(3.9, -3.3, 5.35)
    machine(3.9, -3.3, 1.5, 1.9, .55, z=4.24, cols=2, top=False)
    mast_light(4.4, -2.7, 5.95, 1.0)
    display((-3.4, -5.13, 3.55), 1.1, .26)


def station():
    """Platform with a curved canopy; a portal crane lifts containers between train and yard."""
    p = PORTS['Bahnhof']
    deck(3)
    item_ports(p)
    kit.box('Platform', (0, -4.55, .82), (9.0, 1.9, .20), 'Concrete', .03)
    kit.warning((0, -5.505, .82), 9.0, .12)
    # Canopy: one row of masts, ribs and light covers.
    xs = (-3.75, -1.55, 1.55, 4.6)
    prof = [(-6.0, 4.55), (-5.2, 4.95), (-4.2, 5.15), (-3.2, 5.10), (-2.3, 4.85)]
    for x in xs:
        post(x, -3.0, F, 4.75, .28)
        for (a, b), (c, d) in zip(prof, prof[1:]):
            bar('Canopy rib', (x, a, b - .10), (x, c, d - .10), .16, .20, 'Graphite', .015)
        bar('Canopy brace', (x, -3.0, 3.9), (x, -4.6, 4.98), .11, .11, 'Accent', .015)
    for i in range(6):
        x = -4.05 + i * 1.62
        for j, ((a, b), (c, d)) in enumerate(zip(prof, prof[1:])):
            v = V((0, c - a, d - b))
            panel((x, (a + c) / 2, (b + d) / 2 + .01), 1.58, v.length - .03, X, v.normalized(), 'Glass' if j == 2 else 'Shell', bolts=j != 2)
    name_plate('RAIL STATION 26', (0, -6.0, 4.42), 5.2, .20, .56, .30)
    for i in range(5):
        work_light(-3.8 + i * 1.9, -5.0, 4.86, .7)
    display((-2.9, -3.18, 2.9), 1.5, .75)
    display((2.9, -3.18, 2.9), 1.5, .75)
    # Benches and freight waiting on the platform.
    for x in (3.1,):
        kit.box('Bench', (x, -4.0, 1.22), (1.1, .34, .06), 'Wood', .01)
        for s in (-1, 1):
            kit.box('Bench leg', (x + s * .42, -4.0, 1.05), (.06, .30, .30), 'Graphite', .01)
    # The transfer car runs from the crane across the platform up to the wagon.
    for s in (-1, 1):
        bar('Car beam', (-.08 + s * .70, -5.35, .86), (-.08 + s * .70, -.95, .86), .16, .12, 'Graphite', .012)
    z = car(-.08, -3.35, -5.35, -.95, 2.2, 1.05, .92)
    container((-.08, -3.35, z + .48), 1, (2.25, 1.0, .95), 'R4')
    # Yard with crane.
    for x in (-5.3, 5.3):
        for y in (-1.6, 5.0):
            post(x, y, F, 5.6, .30)
        kit.box('Crane beam', (x, 1.7, 5.7), (.34, 7.1, .34), 'Graphite', .03)
    gantry(-5.4, 5.4, -1.6, 5.0, 5.95, -1.2, .4, 1.8, 'frame')
    container((-1.2, .4, 3.62), 5, (2.3, 1.0, .95), 'W2')
    k = 0
    for y in (-.35, 1.0, 4.75):
        for x in (-2.9, -.65, 1.6, 3.85):
            for z in range((2, 1, 3, 2)[(k * 3 + int(y + 1)) % 4]):
                if x == 1.6 and .5 < y < 2 or x == -.65 and y < 2 and z > 0:
                    continue
                container((x, y, 1.20 + z * .97), k * 5 + z + 2, (2.1, 1.0, .95), 'GH'[k % 2] + str(z + 1))
            k += 1
    packing((1.6, 1.0, 1.20), (.35, 2.45, F))
    table(-4.9, 4.9, 3.45, .8)
    for x in (-3.8, -2.1, -.9, 1.9, 3.4):
        crate((x, 3.45, 1.55), (.62, .66, .50), ('Graphite', 'Shell', 'Accent')[int(x * 2) % 3])
    tabley(-4.55, -4.2, 3.05, .8)
    for y in (-3.3, -1.2, .9):
        crate((-4.55, y, 1.55), (.66, .62, .50), 'Shell' if y < 0 else 'Accent', number='V')
    mast_light(4.9, 5.0, 5.9, .9)


# ---------------------------------------------------------------- vehicles, part of the scene only
def wheel(x, y, z, r=.42, w=.30, s=-1):
    lathe('Tyre', (x, y - w / 2, z), Y, [(0, r * .86), (.04, r), (w - .04, r), (w, r * .86)], 'Rubber', 40)
    lathe('Rim', (x, y + s * w / 2, z), Y * s, [(-.02, r * .58), (.012, r * .58), (.03, r * .40), (.05, r * .18)], 'Shell', 32)
    for i in range(6):
        kit.bolt((x + cos(i * tau / 6) * r * .42, y + s * (w / 2 + .02), z + sin(i * tau / 6) * r * .42), Y * s, .028)


def truck():
    """Electric truck standing with its tail at a dock; driving direction -y, built along x and turned."""
    kit.box('Truck frame', (0, 0, .74), (6.2, .95, .24), 'Graphite', .03)
    for x in (-2.2, -1.2, 2.2):
        for s in (-1, 1):
            wheel(x, s * .82, .43, s=s)
    # Cab in front at +x.
    pts = [(1.45, .86), (3.10, .86), (3.18, 1.50), (2.86, 2.55), (2.60, 2.72), (1.45, 2.72)]
    k = len(pts)
    verts = [V((a, s * .98, b)) for s in (-1, 1) for a, b in pts]
    kit.mesh('Cab', verts, [tuple(range(k)), tuple(reversed(range(k, 2 * k)))] + [(i + k, (i + 1) % k + k, (i + 1) % k, i) for i in range(k)], 'Shell', .07)
    v = (V((2.86, 0, 2.55)) - V((3.18, 0, 1.50))).normalized()
    kit.plate('Windscreen', V((3.035, 0, 2.03)), kit.cutrect(1.62, .82, .06), .03, 'Black_Iron', Y, v, .004)
    for s in (-1, 1):
        kit.plate('Side window', (2.15, s * .985, 2.10), kit.cutrect(.92, .62, .08), .02, 'Black_Iron', X * -s, Z, .004)
        kit.box('Door stripe', (2.2, s * .992, 1.42), (1.3, .012, .06), 'Accent', .002)
        kit.box('Head lamp', (3.17, s * .68, 1.16), (.06, .34, .09), 'Cyan', .01)
        kit.box('Battery', (.55, s * .66, .72), (1.5, .46, .42), 'Shell', .05)
        kit.box('Battery light', (.55, s * .895, .80), (.8, .01, .03), 'Status', 0)
    kit.box('Bumper', (3.14, 0, .72), (.20, 1.96, .30), 'Graphite', .05)
    container((-1.15, 0, 1.55), 1, (4.1, 1.9, 1.35), 'IF 07')
    kit.box('Roof lamp', (2.0, 0, 2.77), (.10, 1.0, .07), 'Cyan', .01)


def track(x0, x1, y):
    """Rails on sleepers in a ballast bed."""
    r = kit.RNG
    kit.mesh('Ballast', [V((x, y + a, z)) for x in (x0, x1) for a, z in ((-1.55, -.02), (-1.15, .14), (1.15, .14), (1.55, -.02))],
             [(0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (0, 1, 2, 3), (7, 6, 5, 4)], 'Ore_Slate')
    for i in range(int((x1 - x0) / .62)):
        kit.box('Sleeper', (x0 + .3 + i * .62, y, .17), (.25, 2.3, .12), 'Concrete', .02)
    for s in (-1, 1):
        for z, w, h in ((.24, .15, .03), (.30, .035, .10), (.37, .075, .05)):
            kit.box('Rail', ((x0 + x1) / 2, y + s * .72, z), (x1 - x0, w, h), 'Machined_Steel', .004)


def bogie(x, y):
    kit.box('Bogie', (x, y, .72), (1.75, 1.0, .22), 'Graphite', .04)
    for dx in (-.55, .55):
        for s in (-1, 1):
            lathe('Train wheel', (x + dx, y + s * .66, .76), Y * s, [(0, .40), (.03, .40), (.05, .36), (.13, .36), (.15, .16), (.20, .14)], 'Machined_Steel', 36)
        kit.box('Axle box', (x + dx, y - .92, .76), (.26, .10, .22), 'Accent', .03)
    kit.box('Bogie frame', (x, y - .90, .82), (1.7, .08, .16), 'Graphite', .02)


def train(x, y):
    """Battery locomotive and two container wagons."""
    for dx in (-1.35, 1.35):
        bogie(x + dx, y)
    kit.box('Loco frame', (x, y, .98), (5.0, 1.8, .26), 'Graphite', .05)
    pts = [(-2.4, 1.10), (2.05, 1.10), (2.48, 1.45), (2.30, 1.95), (1.70, 2.80), (1.45, 2.92), (.10, 2.92), (.0, 2.35), (-2.4, 2.35)]
    k = len(pts)
    verts = [V((x + a, y + s * .92, b)) for s in (-1, 1) for a, b in pts]
    kit.mesh('Loco body', verts, [tuple(range(k)), tuple(reversed(range(k, 2 * k)))] + [(i + k, (i + 1) % k + k, (i + 1) % k, i) for i in range(k)], 'Shell', .06)
    v = V((-.60, 0, .85)).normalized()
    kit.plate('Windscreen', V((x + 2.01, y, 2.39)), kit.cutrect(1.50, .74, .06), .03, 'Black_Iron', Y, v, .004)
    for s in (-1, 1):
        kit.plate('Side window', (x + .95, y + s * .925, 2.36), kit.cutrect(1.0, .56, .08), .02, 'Black_Iron', X * -s, Z, .004)
        kit.box('Loco stripe', (x - .1, y + s * .928, 1.36), (4.4, .014, .13), 'Accent', .002)
        kit.box('Loco lamp', (x + 2.44, y + s * .60, 1.58), (.06, .36, .10), 'Cyan', .01)
        for i in range(4):
            panel((x - 2.05 + i * .56, y + s * .92, 1.88), .52, .72, X * -s, Z, 'Graphite')
            kit.box('Charge light', (x - 2.05 + i * .56, y + s * .962, 2.10), (.30, .01, .035), 'Status', 0)
    base.label('IF 101', (x + .95, y - .928, 1.66), .22, X, Z, 'Black_Iron')
    fan((x - 1.6, y, 2.36), Z, .42)
    fan((x - .6, y, 2.36), Z, .42)
    for w in (1, 2):
        c = x - 5.6 * w + .05
        for dx in (-1.6, 1.6):
            bogie(c + dx, y)
        kit.box('Wagon', (c, y, 1.0), (5.2, 1.7, .22), 'Graphite', .04)
        kit.box('Coupler', (c + 2.75, y, .92), (.5, .14, .14), 'Accent', .02)
        for i in (-1, 1):
            container((c + i * 1.27, y, 1.78), w * 2 + i + 1, (2.4, 1.5, 1.32), 'IF %d' % (30 + w * 2 + i))


def yard(places):
    from mathutils import Matrix
    (x, y), = places['Frachtdepot']
    with posed(Matrix.Translation((x + 1.55, y - 7.55, 0)) @ Matrix.Rotation(-tau / 4, 4, 'Z')):
        truck()
    (x, y), = places['Terminal']
    with posed(Matrix.Translation((x + 3.47, y - 9.55, 0)) @ Matrix.Rotation(-tau / 4, 4, 'Z')):
        truck()
    (x, y), = places['Bahnhof']
    track(x - 9.5, x + 8.3, y - 7.75)
    train(x + 4.2, y - 7.75)


T.scene(globals(), HERE, PORTS, ['Frachtdepot', 'Terminal', 'Bahnhof'], {'Frachtdepot': depot, 'Terminal': terminal, 'Bahnhof': station}, None, gap=2.6, front=4.6, extra=yard)

if __name__ == '__main__':
    g.export(sys.argv[-1], PARTS, HERE)
