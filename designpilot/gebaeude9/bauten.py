"""Fuel plant, reactor, cooling station and spent fuel store. Conventions: ../teile.py.

The reactor heats helium in a closed loop with a gas turbine: no steam, no cooling tower."""
import sys
from math import cos, sin, radians, tau
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent)]
import teile as T
from teile import *

finishes = T.finishes
PORTS = {
    'Brennelemente': dict(n=3, h=6.0, items=[(0, 0, 2, 'uranium'), (2, 0, 2, 'alloy')], out=[1], head=(3.9, 4.9, 2.85)),
    'Reaktor': dict(n=3, h=7.8, items=[(1, 0, 2, 'fuel')], out=[1], head=(3.6, 4.7, 3.25)),
    'Kuehlstation': dict(n=2, h=5.0, pipes=[(0, 2, None, 0)], head=(2.7, 3.0, 2.65)),
    'Abklinglager': dict(n=2, h=5.4, items=[(0, 0, 2, 'fuel'), (1, 0, 2, 'fuel')], out=[1]),
}


def element(x, y, z0, z1, r=.13, mat='Machined_Steel', glow=False):
    """Hexagonal fuel element with head piece and spacer grids."""
    kit.cyl('Element', (x, y, z0), (x, y, z1), r, mat, sides=6, bevel=.006)
    n = max(2, int((z1 - z0) / .45))
    for k in range(n):
        z = z0 + (k + .5) * (z1 - z0) / n
        kit.cyl('Spacer', (x, y, z - .025), (x, y, z + .025), r * 1.10, 'Core' if glow else 'Graphite', sides=6, bevel=0)
    lathe('Element head', (x, y, z1), Z, [(0, r * .9), (.05, r * .9), (.08, r * .5), (.16, r * .5), (.18, r * .3)], 'Gold', 24)


def fuel_plant():
    """Ore is dissolved and enriched in a centrifuge cascade, pressed into pellets behind glass and bundled into elements."""
    p = PORTS['Brennelemente']
    deck(3)
    item_ports(p)
    # Cascade: three rows of slender centrifuges with a pipe rack above.
    for j in range(3):
        for i in range(8):
            x, y = -2.9 + i * .62, 2.35 + j * .85
            lathe('Centrifuge foot', (x, y, F), Z, [(0, .23), (.06, .24), (.16, .18)], 'Graphite', 28)
            lathe('Centrifuge', (x, y, F + .14), Z, [(0, .15), (.03, .17), (2.75, .17), (2.80, .12)], 'Clean' if (i + j) % 4 else 'Aluminium', 28)
            lathe('Centrifuge light', (x, y, 2.2), Z, [(0, .174), (.03, .174)], 'Status', 28)
            lathe('Centrifuge head', (x, y, 3.62), Z, [(0, .13), (.12, .13), (.16, .08)], 'Accent', 24)
            kit.cyl('Cascade tap', (x, y, 3.75), (x, y, 4.05), .03, 'Chrome', sides=10, bevel=0)
        for q, m in ((4.05, 'Chrome'), (4.22, 'Gold')):
            kit.cyl('Cascade line', (-3.2, 2.35 + j * .85, q), (1.8, 2.35 + j * .85, q), .05, m, sides=16, bevel=0)
    for x in (-3.35, 1.95):
        for y in (1.9, 4.5):
            post(x, y, F, 4.4, .2)
        kit.box('Rack beam', (x, 3.2, 4.45), (.2, 2.8, .2), 'Graphite', .02)
    run('Gas line', [(-3.2, 2.35, 4.22), (-4.3, 2.0, 4.22), (-4.3, -.9, 4.22), (-4.3, -.9, 3.5)], .09, ends=(False, True))
    # Dissolver vessels at the front inlet.
    machine(-4.45, -2.9, 1.1, 1.5, 1.0, cols=1)
    glass_tank(-4.3, -.9, .62, 1.25, 3.3, 'Uranium', .7, False)
    machine(-4.40, -4.50, .92, .92, .52, cols=1, top=False)
    kit.box('Ore bin', (-4.40, -4.50, 1.36), (1.0, 1.0, .30), 'Graphite', .04)
    heap((-4.40, -4.50, 1.52), .12, ('Uranium',), 40, (.36, .36, .05))
    bar('Ore lift', (-4.45, -4.10, 1.45), (-4.35, -1.15, 3.45), .32, .28, 'Shell', .03)
    # Enriched gas leaves the cascade on the right and runs back to the pellet press.
    kit.cyl('Product header', (1.8, 2.35, 4.05), (1.8, 4.05, 4.05), .07, 'Chrome', sides=18)
    run('Product line', [(1.8, 2.35, 4.05), (1.8, 1.75, 4.05), (-3.0, 1.75, 4.05), (-3.0, -2.95, 4.05), (-3.0, -2.95, 3.16)], .08, 'Teal', ends=(False, True))
    # Alloy inlet: ingots go round the dissolver to the tube mill, cladding tubes on to the rod cell.
    turn(-4.30, 3.45, .78)
    tabley(-4.30, 3.06, 1.44, .70)
    turn(-4.30, 1.05, .78)
    table(-3.91, .36, 1.05, .70)
    for x in (-3.2, -2.2, -1.2, -.2):
        kit.box('Ingot', (x, 1.05, 1.36), (.20, .52, .12), 'Gold', .02)
    machine(1.02, 1.05, 1.30, 1.05, 1.20, cols=2)
    window((1.02, .515, 1.62), .72, .30, 'Furnace_Orange')
    tabley(1.02, .50, -1.82, .56)
    for i in range(4):
        kit.cyl('Cladding tube', (.84 + i * .12, -1.55, 1.33), (.84 + i * .12, -.30, 1.33), .035, 'Machined_Steel', sides=14, bevel=0)
    # Glove box line: sealed glass cells with arms inside.
    y = -2.7
    kit.box('Cell bench', (.15, y, 1.05), (7.0, 1.7, .70), 'Graphite', .04)
    for i in range(7):
        panel((-2.85 + i, y - .85, 1.05), .97, .60, X, Z)
    for i in range(4):
        x = -2.48 + i * 1.75
        for sx in (-1, 1):
            for sy in (-1, 1):
                bar('Cell post', (x + sx * .82, y + sy * .80, 1.40), (x + sx * .82, y + sy * .80, 2.95), .10, .10, 'Shell', .015)
        kit.box('Cell roof', (x, y, 3.05), (1.76, 1.72, .24), 'Shell', .05)
        kit.box('Cell band', (x, y, 2.92), (1.78, 1.74, .05), 'Accent', .008)
        kit.box('Cell light', (x, y - .55, 2.90), (1.3, .08, .03), 'Cyan', 0)
        for s in (-1, 1):
            kit.box('Cell glass', (x, y + s * .80, 2.15), (1.54, .02, 1.46), 'Glass', 0)
            lathe('Glove port', (x + s * .34, y - .81, 1.80), -Y, [(0, .16), (.04, .16), (.05, .12)], 'Black_Iron', 28)
            torus('Port ring', (x + s * .34, y - .84, 1.80), Y, .16, .020, 'Accent', 28, 6)
        lathe('Filter', (x, y, 3.17), Z, [(0, .26), (.35, .26), (.40, .16)], 'Clean', 28)
    kit.cyl('Exhaust', (-3.2, y + .25, 3.72), (3.7, y + .25, 3.72), .13, 'Shell', sides=28)
    lathe('Pellet press', (-2.48, y, 1.40), Z, [(0, .40), (.10, .40), (.14, .18), (.9, .18), (.94, .34), (1.2, .34)], 'Machined_Steel', 36)
    for i in range(14):
        lathe('Pellet', (-1.25 + i * .085, y - .1, 1.42), Z, [(0, .034), (.075, .034)], 'Uranium', 14)
    lathe('Sinter furnace', (-.73, y + .30, 1.42), Z, [(0, .34), (.8, .34), (.86, .2)], 'Shell', 36)
    window((-.73, y - .02, 1.95), .22, .34, 'Furnace_Orange', light=False)
    for i in range(6):
        kit.cyl('Fuel rod', (.35, y - .30 + i * .11, 1.62), (1.75, y - .30 + i * .11, 1.62), .035, 'Machined_Steel', sides=14, bevel=0)
    for x in (.5, 1.55):
        kit.box('Rod rest', (x, y, 1.50), (.08, .9, .16), 'Accent', .015)
    element(2.77, y, 1.42, 2.62, .17)
    # Bundling tower with crane, elements hang ready for the outlet.
    for x in (2.9, 5.2):
        for yy in (-.95, 1.35):
            post(x, yy, F, 5.2, .22)
        kit.box('Tower beam', (x, .2, 5.3), (.26, 2.6, .26), 'Graphite', .02)
    for yy in (-.95, 1.35):
        kit.box('Tower beam', (4.05, yy, 5.3), (2.5, .26, .36), 'Graphite', .02)
    name_plate('NUCLEAR FUEL 31', (4.05, -1.16, 5.35), 2.7, .20, .46, .195)
    for i in range(3):
        element(3.45 + i * .60, .75, 1.6, 4.1, .17)
        kit.box('Element hook', (3.45 + i * .60, .75, 4.4), (.12, .12, .5), 'Accent', .015)
    kit.box('Hook rail', (4.05, .75, 4.70), (2.2, .16, .16), 'Graphite', .015)
    table(2.6, 4.9, -.2 - .35, .8)
    for i in range(2):
        q = -.75 + i * .38
        kit.cyl('Element', (3.0, q, 1.46), (4.6, q, 1.46), .15, 'Machined_Steel', sides=6)
        for x in (3.2, 3.8, 4.4):
            kit.cyl('Spacer', (x - .03, q, 1.46), (x + .03, q, 1.46), .165, 'Gold', sides=6, bevel=0)
    table(-4.9, -4.69, 3.45, .7)
    # Transfer lock of the last cell, the robot lays the elements onto the outlet table or hands them to the hoist.
    machine(2.66, -1.62, .90, .42, .78, z=1.10, cols=1)
    kit.box('Lock mouth', (2.66, -1.40, 1.52), (.60, .03, .42), 'Black_Iron', .02)
    kit.box('Lock light', (2.66, -1.39, 1.79), (.5, .02, .03), 'Status', 0)
    robot((2.02, -.40, F), (3.05, -.56, 1.72), 'grip', 1.0, .80, .80)
    kit.box('Cross rail', (4.05, .10, 4.60), (.14, 1.60, .14), 'Accent', .012)
    kit.box('Hoist', (4.05, -.50, 4.42), (.30, .30, .26), 'Shell', .03)
    kit.cyl('Hoist rope', (4.05, -.50, 2.25), (4.05, -.50, 4.3), .016, 'Graphite', sides=8, bevel=0)
    kit.box('Hoist hook', (4.05, -.50, 2.18), (.20, .20, .16), 'Accent', .02)
    for i in range(2):
        cabinet(2.95 + i * 1.6, 4.9, 1.5, .9, 2.15)
    g.line_head(*p['head'])
    railing([(-3.4, -5.4), (5.5, -5.4), (5.5, -2.0)])
    mast_light(5.2, 1.35, 5.45, .8)


def reactor():
    """Glass-banded core under a domed shield; helium drives a closed gas turbine and generator."""
    p = PORTS['Reaktor']
    deck(3)
    item_ports(p)
    c = V((-1.25, .35, 0))
    li.C = c
    R = 2.65
    lathe('Shield foot', c + Z * .69, Z, [(0, R + .35), (.10, R + .40), (.45, R + .40), (.55, R + .10)], 'Graphite', 96)
    for i in range(18):
        li.arc('Foot cover', R + .40, R + .44, .80, 1.12, i * 20 + .7, i * 20 + 19.3, 'Shell')
    li.arc('Shield wall', R - .30, R, 1.2, 4.2, 52, 308, 'Graphite')
    for i in range(12):
        a = 54 + i * 21.0
        for z0, z1 in ((1.24, 2.68), (2.72, 4.16)):
            li.arc('Shield cover', R, R + .07, z0, z1, a + .5, a + 20.4, 'Shell')
            for s in (a + 3, a + 18):
                for z in (z0 + .12, z1 - .12):
                    kit.bolt(li.polar(s, R + .071, z), li.polar(s, 1) - c, .030)
    for s in (52, 308):
        d = li.polar(s, 1) - c
        kit.box('Shield jamb', li.polar(s, R - .12, 2.7), (.30, .48, 3.0), 'Shell', .05, (Z.cross(d), d, Z))
        kit.box('Jamb light', li.polar(s + (4.6 if s > 90 else -4.6), R - .06, 2.7), (.05, .06, 2.7), 'Cyan', .006, (Z.cross(d), d, Z))
    li.arc('Shield glass', R - .20, R - .14, 1.2, 4.2, -47, 47, 'Glass', 0)
    for a in (-24, 0, 24):
        li.arc('Glass rib', R - .24, R - .06, 1.2, 4.2, a - .9, a + .9, 'Graphite')
    li.hoop('Shield ring', R - .34, R + .16, 1.18, .16, 'Accent')
    li.hoop('Shield ring', R - .34, R + .16, 4.26, .20, 'Accent')
    lathe('Dome', c + Z * 4.34, Z, [(0, R + .02), (.12, R), (.75, R * .88), (1.30, R * .66), (1.68, R * .38), (1.80, R * .24)], 'Graphite', 96)
    prof = [(4.50, R + .03), (5.12, R * .90 + .05), (5.66, R * .68 + .05), (6.02, R * .40 + .05)]
    for i in range(12):
        for (z0, r0), (z1, r1) in zip(prof, prof[1:]):
            a0, k = i * 30 + 1.0, 5
            verts = [li.polar(a0 + 28 * j / k, q, z) for j in range(k + 1) for q, z in ((r0, z0 + .03), (r1, z1 - .03), (r1 - .07, z1 - .07), (r0 - .07, z0 - .01))]
            faces = [(4 * j + s, 4 * j + 4 + s, 4 * j + 4 + (s + 1) % 4, 4 * j + (s + 1) % 4) for j in range(k) for s in range(4)]
            kit.mesh('Dome cover', verts, faces + [(0, 1, 2, 3), (4 * k + 3, 4 * k + 2, 4 * k + 1, 4 * k)], 'Shell', .010)
    lathe('Dome hatch', c + Z * 6.08, Z, [(0, .78), (.10, .82), (.24, .82), (.34, .55)], 'Accent', 56)
    lathe('Control rod drive', c + Z * 6.38, Z, [(0, .42), (.05, .46), (.70, .46), (.80, .30)], 'Shell', 44)
    for i in range(6):
        d = V((cos(i * tau / 6), sin(i * tau / 6), 0)) * .28
        lathe('Rod drive', c + d + Z * 7.10, Z, [(0, .07), (.35, .07), (.38, .04)], 'Chrome', 18)
    # Core: glowing hexagonal elements in a blue pool.
    lathe('Core stand', c + Z * 1.2, Z, [(0, 1.75), (.20, 1.75), (.24, 1.60)], 'Clean', 72)
    lathe('Reflector', c + Z * 1.44, Z, [(0, 1.45), (.30, 1.45), (.30, 1.30)], 'Machined_Steel', 72)
    for q in range(-2, 3):
        for s in range(-2, 3):
            if abs(q + s) > 2:
                continue
            x, y = c.x + .40 * (q + s / 2), c.y + .40 * s * .866
            kit.cyl('Core element', (x, y, 1.5), (x, y, 3.25), .165, 'Core', sides=6, bevel=0)
            kit.cyl('Element cap', (x, y, 3.25), (x, y, 3.42), .175, 'Machined_Steel', sides=6)
            if (q + 2 * s) % 3 == 0:
                kit.cyl('Control rod', (x, y, 3.4), (x, y, 4.9), .05, 'Chrome', sides=14, bevel=0)
    for z in (1.95, 2.55, 3.10):
        torus('Core grid', c + Z * z, Z, 1.12, .045, 'Graphite', 64, 8)
    for i in range(6):
        d = V((cos(i * tau / 6 + .3), sin(i * tau / 6 + .3), 0))
        kit.cyl('Core column', c + d * 1.22 + Z * 1.5, c + d * 1.22 + Z * 4.3, .06, 'Clean', sides=16)
    # Fuel lock from the left inlet, spent fuel out to the right.
    machine(-4.45, -.55, 1.0, 1.0, 1.9, cols=1, rows=2)
    lathe('Fuel lock', (-4.1, -.55, 1.85), X, [(0, .42), (.10, .48), (.35, .48), (.42, .40), (.70, .40)], 'Accent', 44)
    lathe('Spent lock', (1.15, -.55, 1.75), X, [(0, .46), (.35, .46), (.42, .52), (.62, .52), (.70, .40)], 'Accent', 44)
    table(1.9, 4.9, -.55, .8)
    for x in (2.7, 3.9):
        lathe('Cask', (x - .42, -.55, 1.62), X, [(0, .20), (.04, .30), (.80, .30), (.84, .20)], 'Shell', 40)
        for k in (.18, .62):
            lathe('Cask band', (x - .42 + k, -.55, 1.62), X, [(0, .315), (.06, .315)], 'Gold', 40)
    # Turbine set: hot duct from the shield, compressor and turbine behind glass, generator.
    y, z = -3.85, 1.95
    kit.box('Turbine bed', (1.15, y, .98), (8.0, 1.35, .56), 'Graphite', .04)
    for i in range(8):
        panel((-2.35 + i, y - .675, .98), .97, .46, X, Z)
    lathe('Compressor', (-2.6, y, z), X, [(0, .40), (.08, .72), (.55, .78), (1.30, .58), (1.36, .50)], 'Shell', 60)
    lathe('Turbine glass', (-1.2, y, z), X, [(0, .66), (1.9, .74)], 'Glass', 60)
    kit.cyl('Shaft', (-1.3, y, z), (4.3, y, z), .12, 'Chrome', sides=28)
    for i in range(6):
        x, q = -1.0 + i * .30, .44 + i * .035
        lathe('Turbine disc', (x, y, z), X, [(0, .26), (.10, .26)], 'Gold', 40)
        for k in range(22):
            a = k * tau / 22 + i * .1
            d, s = V((0, cos(a), sin(a))), V((0, -sin(a), cos(a)))
            n = (X * .8 + s * .6).normalized()
            kit.box('Blade', V((x + .05, y, z)) + d * (.24 + q) / 2, (.11, .010, q - .22), 'Machined_Steel', 0, (n, n.cross(d), d))
    for x in (-1.24, .72):
        lathe('Casing flange', (x, y, z), X, [(0, .84), (.12, .84)], 'Accent', 60)
        for k in range(14):
            a = k * tau / 14
            kit.bolt((x + .125, y + cos(a) * .76, z + sin(a) * .76), X, .032)
    lathe('Exhaust casing', (.84, y, z), X, [(0, .78), (.55, .70), (.70, .40)], 'Shell', 60)
    lathe('Generator', (1.85, y, z), X, [(0, .50), (.08, .74), (2.2, .74), (2.28, .50)], 'Shell', 60)
    for i in range(9):
        lathe('Generator fin', (2.0 + i * .22, y, z), X, [(0, .775), (.05, .775)], 'Graphite', 60)
    lathe('Winding', (4.12, y, z), X, [(0, .60), (.24, .60)], 'Copper', 52)
    lathe('Generator cap', (4.34, y, z), X, [(0, .66), (.12, .66), (.24, .36)], 'Shell', 52)
    torus('Generator light', (4.40, y, z), X, .655, .014, 'Status', 56, 6)
    run('Hot duct', [(.35, -1.75, 3.35), (.35, y, 3.35), (.35, y, 2.60)], .30, ends=(False, True), bend=1.6)
    run('Return duct', [(-2.15, y, 2.65), (-2.15, y, 3.35), (-2.15, -1.95, 3.35)], .26, ends=(True, False), bend=1.6)
    ring_mark((.35, -2.6, 3.35), -Y, .30, 'Furnace_Orange')
    ring_mark((-2.15, -2.9, 3.35), -Y, .26, 'Pool')
    # Heat exchangers behind, bus to the switchgear.
    for i in range(3):
        tank(2.45 + i * 1.25, 2.0, .52, F, 3.7, 'Pool', .8)
    run('Exchanger line', [(1.2, 1.9, 4.0), (2.45, 2.0, 4.0), (4.95, 2.0, 4.0), (4.95, 2.0, 3.65)], .13, ends=(False, True))
    for x in (2.45, 3.70):
        run('Exchanger tap', [(x, 2.0, 4.0), (x, 2.0, 3.65)], .13, ends=(False, True))
    cabinet(3.6, 4.7, 3.2, .95, 2.55, cols=4)
    g.line_head(*p['head'])
    for i in range(3):
        cable('Generator lead', [(4.0 - i * .2, -3.2, 1.3), (4.7, -2.4 + i * .1, .82), (5.2 - i * .12, 0, .80), (5.2 - i * .12, 3.2, .82), (4.6 - i * .3, 4.2, 1.2)], .055, 'Copper')
    for x in (-.8, 3.6):
        bar('Plate stay', (x, y - .75, 1.1), (x, y - .95, 1.1), .1, .1, 'Graphite', .01)
    name_plate('REACTOR 32', (4.05, -5.25, 1.55), 2.6, .20, .56, .27)
    for x in (3.0, 5.1):
        bar('Plate stay', (x, -5.2, F), (x, -5.2, 1.4), .10, .10, 'Graphite', .012)
    railing([(-5.5, -5.5), (2.5, -5.5)])
    railing([(-5.5, 1.0), (-5.5, 5.5), (1.8, 5.5)])


def cooling():
    """Dry coolers: radiator walls in a V under four large fans; the loop stays closed, nothing evaporates."""
    p = PORTS['Kuehlstation']
    deck(2)
    for x in (-1.75, 1.75):
        # Radiator panels leaning outwards.
        for s in (-1, 1):
            a, b = V((x + s * .35, 0, 1.75)), V((x + s * 1.45, 0, 4.0))
            w = (b - a).normalized()
            n = Y.cross(w) * s
            kit.box('Radiator', (a + b) / 2 + Y * .25, (.10, 5.2, (b - a).length), 'Graphite', .015, (n, Y, w))
            for k in range(30):
                kit.box('Radiator fin', (a + b) / 2 + Y * (-2.2 + k * .17) + n * .07, (.05, .035, (b - a).length - .14), 'Aluminium', 0, (n, Y, w))
            for q in (0, 1):
                e = a.lerp(b, q)
                kit.cyl('Header', e + Y * -2.45, e + Y * 2.95, .10, 'Shell', sides=24)
                for t in (-2.45, 2.85):
                    kit.cyl('Header cap', e + Y * t, e + Y * (t + .10), .125, 'Accent', sides=24)
        for y in (-2.35, .25, 2.85):
            bar('Cooler post', (x, y, F), (x, y, 1.75), .20, .20, 'Graphite', .02)
            for s in (-1, 1):
                bar('Cooler strut', (x, y, 1.6), (x + s * 1.40, y, 3.95), .10, .12, 'Shell', .015)
        kit.box('Fan deck', (x, .25, 4.12), (3.2, 5.5, .22), 'Graphite', .03)
        for s in (-1, 1):
            for k in range(3):
                panel((x + s * 1.6, -1.55 + k * 1.8, 4.12), 1.74, .20, Y * s, Z, cut=.03)
        for k in range(2):
            c = (x, -1.05 + k * 2.65, 4.24)
            lathe('Fan cowl', c, Z, [(0, 1.18), (.05, 1.22), (.42, 1.16), (.46, 1.20), (.50, 1.16)], 'Shell', 72)
            fan((c[0], c[1], 4.70), Z, 1.08)
            torus('Cowl light', (c[0], c[1], 4.60), Z, 1.19, .014, 'Cyan', 72, 6)
        panel((x, -2.52, 4.12), 3.1, .20, X, Z, cut=.03)
    # Water: inlet front left, two pumps, manifold to the headers.
    pipe_in(2, 0, 'Pool', (-2.75, -2.55, PORT), end=True)
    run('Manifold', [(-2.75, -2.55, PORT), (3.3, -2.55, PORT)], .17, ends=(False, True))
    valve((-2.15, -2.55, PORT))
    for x in (-.45, .55):
        booster(x, -3.05)
        run('Pump line', [(x, -2.9, 1.06), (x, -2.55, 1.06)], .10, ends=(False, False))
    for x in (-1.75, 1.75):
        for s in (-1, 1):
            run('Riser', [(x + s * .35, -2.55, PORT), (x + s * .35, -2.55, 1.75), (x + s * .35, -2.35, 1.75)], .09, ends=(False, False))
            ring_mark((x + s * .35, -2.55, 1.32), Z, .09, 'Pool')
    name_plate('COOLING 33', (0, -2.78, 3.62), 2.35, .20, .50, .25)
    for s in (-1, 1):
        bar('Plate stay', (s * .9, -2.70, 3.75), (s * .9, -2.45, 4.05), .08, .08, 'Graphite', .01)
    cabinet(2.7, 3.0, 1.4, .7, 1.95)
    g.line_head(*p['head'])
    machine(3.0, -3.0, .7, .6, 1.0, cols=1)
    display((3.0, -3.34, 1.42), .48, .34)


def spent_store():
    """Deep pool with a glass front; elements glow blue in their racks below a bridge crane."""
    p = PORTS['Abklinglager']
    deck(2)
    item_ports(p)
    x0, x1, y0, y1, zt = -1.75, 2.35, -2.75, .55, 2.65
    kit.box('Pool floor', ((x0 + x1) / 2, (y0 + y1) / 2, .80), (x1 - x0, y1 - y0, .16), 'Concrete', .02)
    for y in (y1,):
        kit.box('Pool wall', ((x0 + x1) / 2, y, 1.68), (x1 - x0 + .3, .30, 1.95), 'Concrete', .03)
    for x in (x0, x1):
        kit.box('Pool wall', (x, (y0 + y1) / 2, 1.68), (.30, y1 - y0 + .3, 1.95), 'Concrete', .03)
        for i in range(3):
            panel((x + (.15 if x > 0 else -.15), y0 + .55 + i * 1.10, 1.68), 1.06, 1.70, Y * (1 if x > 0 else -1), Z)
    for i in range(4):
        x = x0 + (i + .5) * (x1 - x0) / 4
        kit.ring('Pool window', (x, y0, 1.72), kit.cutrect(1.02, 1.86, .08), kit.cutrect(.84, 1.62, .06), .20, 'Shell', X, Z, .02)
        kit.box('Pool glass', (x, y0 + .02, 1.72), (.86, .05, 1.64), 'Glass', 0)
    kit.box('Pool water', ((x0 + x1) / 2, (y0 + y1) / 2 + .05, 1.68), (x1 - x0 - .30, y1 - y0 - .30, 1.62), 'Water', 0)
    kit.box('Pool light', ((x0 + x1) / 2, y1 - .17, 1.55), (x1 - x0 - .5, .02, 1.1), 'Pool', 0)
    kit.ring('Pool rim', ((x0 + x1) / 2, (y0 + y1) / 2, zt + .03), kit.cutrect(x1 - x0 + .40, y1 - y0 + .40, .06), kit.cutrect(x1 - x0 - .28, y1 - y0 - .28, .04), .09, 'Accent', X, Y, .012)
    for i in range(7):
        for j in range(4):
            x, y = x0 + .50 + i * .52, y0 + .55 + j * .62
            if (i * 3 + j) % 9 == 4:
                continue
            kit.cyl('Stored element', (x, y, .92), (x, y, 1.95), .125, 'Core' if (i + 2 * j) % 3 else 'Pool', sides=6, bevel=0)
            kit.cyl('Element cap', (x, y, 1.95), (x, y, 2.06), .13, 'Machined_Steel', sides=6)
    for z in (1.15, 1.75):
        for j in range(5):
            kit.box('Store rack', ((x0 + x1) / 2, y0 + .24 + j * .62, z), (x1 - x0 - .4, .03, .05), 'Graphite', 0)
    # Bridge crane carries an element over the pool.
    for x in (-3.1, 3.1):
        for y in (-3.2, 2.9):
            post(x, y, F if not (x < 0 and y < 0) else F, 4.55, .24)
        kit.box('Crane beam', (x, -.15, 4.66), (.28, 6.4, .28), 'Graphite', .02)
    for y in (-3.2, 2.9):
        kit.box('Crane beam', (0, y, 4.66), (6.4, .26, .36), 'Graphite', .02)
    gantry(-3.1, 3.1, -3.05, 2.75, 4.82, .7, -1.2, 1.15)
    element(.7, -1.2, 2.15, 3.45, .15, glow=True)
    name_plate('SPENT FUEL 34', (0, -3.42, 4.66), 3.4, .16, .50, .25)
    for x in (-1.6, 0, 1.6):
        work_light(x, -3.2, 4.42, .5)
    # Inlets: the crane takes the elements into the pool, cooled ones go through the loading cell into casks.
    table(-2.9, -1.98, -2.55, .74)
    kit.cyl('Spent element', (-2.86, -2.55, 1.46), (-2.02, -2.55, 1.46), .13, 'Machined_Steel', sides=6)
    table(-2.9, -.45, 1.45, .74)
    table(.55, 2.9, 1.45, .74)
    lathe('Loading cask', (.08, 1.40, F), Z, [(0, .40), (.08, .44), (1.30, .44), (1.36, .40), (1.36, .20), (.4, .20)], 'Shell', 48)
    for q in (.28, 1.02):
        lathe('Cask band', (.08, 1.40, F + q), Z, [(0, .455), (.07, .455)], 'Gold', 48)
    kit.cyl('Cooled element', (.08, 1.40, 1.55), (.08, 1.40, 2.42), .13, 'Machined_Steel', sides=6)
    lathe('Element head', (.08, 1.40, 2.42), Z, [(0, .117), (.05, .117), (.08, .065), (.16, .065)], 'Gold', 24)
    for x in (1.10, 2.30):
        lathe('Cask', (x - .40, 1.45, 1.60), X, [(0, .20), (.04, .30), (.84, .30), (.88, .20)], 'Shell', 40)
        for k in (.18, .64):
            lathe('Cask band', (x - .40 + k, 1.45, 1.60), X, [(0, .315), (.06, .315)], 'Gold', 40)
    for x in (-2.55, -1.40):
        kit.cyl('Spent element', (x, 1.45, 1.46), (x + .95, 1.45, 1.46), .13, 'Machined_Steel', sides=6)
    for i in range(2):
        tank(-1.9 + i * 1.15, 2.85, .48, F, 2.9, 'Pool', .9)
        run('Filter line', [(-1.9 + i * 1.15, 2.85, 2.85), (-1.9 + i * 1.15, 2.85, 3.2), (-1.9 + i * 1.15, .55, 3.2), (-1.9 + i * 1.15 + .3, .1, 2.55)], .08, ends=(False, False))
    machine(1.9, 2.95, 1.8, .7, 1.7, cols=2)
    mast_light(3.1, 2.9, 4.9, .7)


T.scene(globals(), HERE, PORTS, ['Brennelemente', 'Reaktor', 'Kuehlstation', 'Abklinglager'],
        {'Brennelemente': fuel_plant, 'Reaktor': reactor, 'Kuehlstation': cooling, 'Abklinglager': spent_store}, None)

if __name__ == '__main__':
    g.export(sys.argv[-1], PARTS, HERE)
