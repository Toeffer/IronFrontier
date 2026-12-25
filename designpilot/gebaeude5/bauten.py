"""Polymer plant, chemical plant, polymer depot and fuel storage. Shared parts and conventions: ../teile.py."""
import sys
from math import cos, sin, tau
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent)]
import teile as T
from teile import *

finishes = T.finishes
PORTS = {
    'Polymer': dict(n=3, h=8.6, out=[0], pipes=[(1, 2, None, 0), (2, 0, None, 1)], head=(4.2, 1.0, 2.65)),
    'Chemie': dict(n=3, h=7.2, items=[(0, 1, 3, 'salt')], out=[0], pipes=[(0, 2, None, 0), (2, 2, None, 0), (2, 0, None, 1)], head=(4.3, .9, 2.65)),
    'Polymerlager': dict(n=1, h=4.6, items=[(0, 0, 2, 'plastic')]),
    'Brennstoff': dict(n=1, h=4.4, pipes=[(0, 2, None, 0), (0, 0, None, 1)]),
}


def polymer():
    """Light oil circulates in a tall loop reactor; the powder is degassed, melted in the extruder and cut into pellets."""
    p = PORTS['Polymer']
    deck(3)
    item_ports(p)
    r, y, top, low = .29, 1.9, 8.1, 1.65
    xs = (-4.0, -2.75, -1.5, -.25)
    # Closed loop: four jacketed legs, return line behind.
    pts = [(xs[0], y, low), (xs[0], y, top), (xs[1], y, top), (xs[1], y, low), (xs[2], y, low), (xs[2], y, top), (xs[3], y, top), (xs[3], y, low),
           (xs[3], y + 1.2, low), (xs[0], y + 1.2, low), (xs[0], y, low)]
    run('Loop', pts, r, ends=(False, False), bend=1.9)
    for i, x in enumerate(xs):
        for z0, z1 in ((2.45, 3.95), (5.75, 7.15)):
            lathe('Cooling jacket', (x, y, z0), Z, [(0, r + .02), (.05, r + .13), (z1 - z0 - .05, r + .13), (z1 - z0, r + .02)], 'Shell', 40)
            for z in (z0 + .07, z1 - .13):
                lathe('Jacket band', (x, y, z), Z, [(0, r + .15), (.06, r + .15)], 'Accent' if z > 6 else 'Graphite', 40)
        lathe('Loop window', (x, y, 4.20), Z, [(0, r + .012), (1.30, r + .012)], 'Light', 36)
        for z in (4.12, 5.48):
            lathe('Window flange', (x, y, z), Z, [(0, r + .09), (.10, r + .09)], 'Graphite', 36)
        for k in range(5):
            a = k * tau / 5
            kit.cyl('Window rod', (x + (r + .05) * cos(a), y + (r + .05) * sin(a), 4.2), (x + (r + .05) * cos(a), y + (r + .05) * sin(a), 5.5), .014, 'Chrome', sides=8, bevel=0)
    for x in (-4.75, .5):
        for yy in (1.15, 3.75):
            post(x, yy, F, 7.6, .22)
        kit.box('Tower beam', (x, 2.45, 7.55), (.18, 2.8, .22), 'Graphite', .02)
    for z in (4.05, 7.55):
        for yy in (1.15, 3.75):
            kit.box('Tower beam', (-2.12, yy, z), (5.3, .16, .20), 'Graphite', .015)
    for x in (-4.0, -2.9, -1.8, -.7, .15):
        kit.box('Grating', (x, 3.05, 4.17), (1.02, 1.25, .04), 'Machined_Steel', .004)
    railing([(-4.7, 3.7), (.45, 3.7)], 4.19)
    servo((-2.1, y + 1.2, low + .25), .27, .62)
    lathe('Loop pump', (-2.1, y + 1.2, low - .42), Z, [(0, .30), (.08, .46), (.60, .46), (.70, .28)], 'Accent', 44)
    pipe_in(3, 1, 'Light', (-4.75, -.55, PORT), (-4.75, .35, PORT), (-4.0, .35, PORT), (-4.0, 1.75, 1.45), end=False)
    # Degassing vessel: solids drop to the extruder, the residue leaves at the rear right.
    tank(1.75, 1.9, .82, 1.75, 5.2, 'Pellet', .75, True)
    run('Product line', [(xs[3], y, 4.0), (.45, 1.75, 5.55), (1.75, 1.9, 5.55), (1.75, 1.9, 5.1)], .16, ends=(False, False), bend=1.5)
    pipe_out(3, 2, 'Residue', (1.75, 2.5, 2.15), (1.75, 3.45, 2.15), (2.55, 3.45, PORT))
    run('Powder line', [(1.75, 1.25, 1.95), (1.75, .15, 1.95), (1.75, .15, 4.35), (-3.3, .15, 4.35), (-3.3, -2.5, 4.35), (-3.3, -2.5, 3.5)], .13, ends=(False, True))
    ring_mark((-1.0, .15, 4.35), X, .13, 'Pellet')
    # Extruder along the front: screw behind glass, heater bands, cooled strands, pelletiser.
    a = -2.5
    lathe('Hopper', (-3.3, a, 2.25), Z, [(0, .16), (.25, .18), (.85, .52), (1.10, .52), (1.14, .46), (1.22, .20)], 'Shell', 44)
    lathe('Hopper band', (-3.3, a, 3.13), Z, [(0, .535), (.06, .535)], 'Accent', 44)
    machine(-4.45, a, 1.10, .95, 1.55, cols=1)
    lathe('Drive cap', (-4.45, a - .47, 1.75), -Y, [(0, .30), (.05, .32), (.10, .26)], 'Copper', 40)
    kit.box('Extruder bed', (-1.3, a, .98), (5.1, .72, .50), 'Graphite', .03)
    for i in range(5):
        panel((-3.30 + i, a - .36, .98), .96, .42, X, Z)
    lathe('Barrel', (-3.9, a, 1.75), X, [(0, .30), (4.3, .30)], 'Glass', 44)
    kit.cyl('Screw core', (-3.95, a, 1.75), (.45, a, 1.75), .12, 'Chrome', sides=24)
    verts, faces, k = [], [], 220
    for i in range(k + 1):
        t = i * tau / 14
        for q in (.11, .265):
            for d in (0, .035):
                verts.append((-3.85 + 4.2 * i / k + d, a + q * cos(t), 1.75 + q * sin(t)))
    for i in range(k):
        b = 4 * i
        faces += [(b, b + 4, b + 6, b + 2), (b + 1, b + 3, b + 7, b + 5), (b + 2, b + 6, b + 7, b + 3)]
    kit.mesh('Screw flight', verts, faces, 'Machined_Steel')
    lathe('Melt', (-1.2, a, 1.75), X, [(0, .24), (1.6, .24)], 'Pellet', 36)
    for i in range(6):
        x = -3.75 + i * .82
        lathe('Heater band', (x, a, 1.75), X, [(0, .35), (.02, .38), (.22, .38), (.24, .35)], 'Accent' if i in (0, 5) else 'Shell', 44)
        kit.box('Band clamp', (x + .12, a - .40, 1.75), (.12, .08, .12), 'Copper', .012)
    kit.box('Strand die', (.52, a, 1.75), (.22, .80, .34), 'Graphite', .03)
    kit.box('Water bath', (1.72, a, 1.36), (2.1, .86, .08), 'Shell', .012)
    for s in (-1, 1):
        kit.box('Bath wall', (1.72, a + s * .43, 1.52), (2.1, .05, .30), 'Shell', .012)
        for x in (.9, 2.5):
            bar('Bath leg', (x, a + s * .36, F), (x, a + s * .36, 1.33), .10, .10, 'Graphite', .01)
    kit.box('Bath water', (1.72, a, 1.52), (2.06, .80, .20), 'Water', 0)
    for i in range(8):
        yy = a - .30 + i * .086
        kit.cyl('Strand', (.62, yy, 1.72), (2.95, yy, 1.66), .019, 'Pellet', sides=8, bevel=0)
    machine(3.25, a, .80, 1.05, 1.55, cols=1)
    window((3.25, a - .565, 1.65), .44, .44, 'Pellet')
    bar('Pellet chute', (3.25, -3.0, 1.75), (3.25, -4.15, 1.62), .40, .16, 'Shell', .02)
    table(1.3, 4.9, -4.55, .78)
    # Empty trays wait upstream of the chute, full ones leave behind it.
    for i in range(3):
        tray((1.72, -4.55, 1.29 + i * .22), None, .62, .66)
    for x, m in ((2.48, None), (3.25, 'Pellet'), (4.20, 'Pellet')):
        tray((x, -4.55, 1.29), m, .62, .66)
    cabinet(4.2, 1.0, 1.7, .8, 1.95)
    g.line_head(*p['head'])
    for x in (-2.6, 1.4):
        post(x, -3.35, F, 3.35, .20)
    name_plate('POLYMER PLANT 15', (-.6, -3.38, 3.55), 4.3, .26, .52, .24)
    for x in (-1.8, -.6, .6):
        work_light(x, -3.38, 3.24, .5)
    railing([(-5.5, -5.5), (-3.4, -5.5)])
    railing([(-5.5, 1.0), (-5.5, 5.5), (5.5, 5.5), (5.5, 4.4)])
    mast_light(.5, 3.75, 7.62, .7)


def chemistry():
    """Two stock tanks feed two glass reactors; solids arrive in front, acid leaves behind, rubber bales in front."""
    p = PORTS['Chemie']
    deck(3)
    item_ports(p)
    glass_tank(-4.0, -3.6, .95, 1.35, 4.1, 'Water', .78)
    glass_tank(-4.0, 3.1, .95, 1.35, 4.1, 'Light', .62)
    pipe_in(3, 0, 'Water', (-4.0, -4.55, PORT), (-4.0, -3.6, PORT), (-4.0, -3.6, 1.25), end=False)
    pipe_in(3, 2, 'Light', (-4.0, 3.45, PORT), (-4.0, 3.1, PORT), (-4.0, 3.1, 1.25), end=False)
    hall((-2.45, 2.65), (-1.75, 2.05), 5.55, 'CHEM PLANT 16', lambda i, j: None, size=.24)
    for x, fluid_, lvl in ((-1.15, 'Acid', .72), (1.35, 'Residue', .60)):
        glass_tank(x, .15, .98, 1.75, 4.15, fluid_, lvl, True)
    run('Water feed', [(-4.0, -3.6, 4.2), (-4.0, -3.6, 4.75), (-1.55, -3.6, 4.75), (-1.55, -.35, 4.75), (-1.55, -.35, 4.1)], .13, ends=(True, False))
    run('Oil feed', [(-4.0, 3.1, 4.2), (-4.0, 3.1, 4.75), (-4.0, .75, 4.75), (1.75, .75, 4.75), (1.75, .60, 4.1)], .13, ends=(True, False))
    ring_mark((-2.8, -3.6, 4.75), X, .13, 'Water')
    ring_mark((-3.2, .75, 4.75), X, .13, 'Light')
    run('Reactor link', [(-1.15, .15, 1.5), (-1.15, .15, 1.15), (.1, .15, 1.15), (.1, .15, 1.5), (.55, .15, 1.6)], .12, ends=(False, False))
    # Solids: bucket elevator from the front inlet to the first reactor.
    kit.box('Receiving bin', (.55, -4.35, 1.35), (.95, .85, .90), 'Graphite', .04)
    bar('Elevator', (.45, -4.1, 1.45), (-.62, -.55, 4.75), .46, .40, 'Graphite', .03)
    w = (V((-.62, -.55, 4.75)) - V((.45, -4.1, 1.45)))
    side = w.normalized().cross(Z).normalized()
    for i in range(6):
        c = V((.45, -4.1, 1.45)) + w * (i + .5) / 6
        panel(c + side * .24, w.length / 6 - .03, .34, w.normalized(), side.cross(w.normalized()))
        panel(c + side.cross(w.normalized()) * .21, w.length / 6 - .03, .40, w.normalized(), -side, 'Shell' if i % 5 else 'Accent')
    kit.box('Elevator head', (-.68, -.50, 4.72), (.62, .62, .40), 'Shell', .04)
    run('Charge drop', [(-.72, -.42, 4.62), (-.78, -.30, 4.05)], .15, ends=(False, False))
    # Absorption column and acid tank on the rear side.
    column((-1.5, 4.1), .55, 1.40, 6.4, 5, 30, ('Acid', 'Acid', 'Acid', 'Water', 'Water', 'Water'))
    run('Gas line', [(-1.15, .75, 4.45), (-1.15, 1.6, 4.9), (-1.5, 2.6, 6.95), (-1.5, 4.1, 6.95), (-1.5, 4.1, 6.75)], .12, ends=(False, True))
    tank(2.0, 3.75, .85, 1.0, 3.3, 'Acid', .75)
    run('Acid line', [(-.95, 4.1, 1.75), (.2, 4.1, 1.75), (1.2, 3.9, 1.75)], .13, ends=(False, False))
    pipe_out(3, 2, 'Acid', (2.75, 3.45, PORT))
    # Rubber: calender with two rolls, bales on the way out.
    for x in (2.05, 3.35):
        kit.box('Calender frame', (x, -3.1, 1.70), (.22, 1.10, 2.0), 'Shell', .05)
        lathe('Calender hub', (x + (.11 if x > 3 else -.11), -3.1, 2.05), X * (1 if x > 3 else -1), [(0, .17), (.06, .17), (.08, .10)], 'Accent', 28)
    for z, m in ((1.55, 'Chrome'), (2.10, 'Chrome')):
        lathe('Roll', (2.15, -3.1, z), X, [(0, .20), (.02, .26), (1.08, .26), (1.10, .20)], m, 44)
    kit.box('Rubber sheet', (2.70, -3.46, 1.74), (.92, .75, .025), 'Rubber', .004, (X, V((0, .91, .41)), V((0, -.41, .91))))
    run('Latex line', [(1.35, -.2, 1.50), (1.35, -1.2, 1.35), (2.70, -2.0, 2.6), (2.70, -2.75, 2.75), (2.70, -2.95, 2.45)], .11, ends=(False, True))
    # The sheet runs into the baler, bales leave to the right.
    table(2.1, 4.9, -4.55, .78)
    machine(2.70, -4.42, 1.0, 1.10, 1.0, z=1.36, cols=1)
    window((2.70, -4.985, 1.80), .50, .40, 'Rubber')
    kit.box('Baler mouth', (2.70, -3.85, 1.62), (1.0, .05, .22), 'Black_Iron', .01)
    lathe('Baler ram', (2.70, -4.42, 2.36), Z, [(0, .24), (.05, .26), (.40, .26), (.46, .14)], 'Accent', 32)
    for x in (3.60, 4.38):
        kit.box('Rubber bale', (x, -4.55, 1.50), (.58, .62, .40), 'Rubber', .05)
        kit.box('Bale strap', (x, -4.55, 1.50), (.07, .64, .415), 'Accent', .004)
    cabinet(4.3, .9, 1.6, .8, 1.95)
    g.line_head(*p['head'])
    railing([(-5.5, -2.6), (-5.5, 2.0)])
    railing([(-3.0, 5.5), (5.5, 5.5), (5.5, 4.4)])
    mast_light(-2.45, 2.05, 5.75, .7)


def polymer_depot():
    """Two hopper silos fed by a blower line; a filling station puts the pellets into sacks."""
    p = PORTS['Polymerlager']
    deck(1)
    item_ports(p)
    silo(-.72, .72, .70, 2.05, 4.15, 'Pellet', .8)
    silo(.82, .72, .70, 2.05, 4.15, 'Rubber', .6)
    machine(-.60, -.55, .52, .82, 1.15, cols=1)            # tips the incoming trays into the blower
    run('Blower line', [(-.55, -.55, 1.80), (-.55, -.55, 4.55), (-.72, .72, 4.55), (-.72, .72, 4.15)], .10, ends=(False, True))
    run('Blower line', [(-.62, -.10, 4.55), (.82, -.10, 4.55), (.82, .72, 4.55), (.82, .72, 4.15)], .10, ends=(False, True))
    machine(.72, -.66, 1.00, .62, .55, cols=2)
    # Screws bring the pellets from both silo gates to the filling head.
    run('Screw line', [(-.72, .72, 1.26), (-.72, .72, .96), (.20, .72, .96), (.82, .72, .96)], .09, ends=(False, False))
    run('Screw line', [(.82, .72, 1.26), (.82, .72, .96), (.82, .10, 1.10), (.72, -.12, 2.12), (.72, -.62, 2.12)], .09, ends=(False, False))
    kit.box('Filling head', (.72, -.66, 2.08), (.78, .34, .24), 'Shell', .04)
    for i in (-1, 1):
        kit.cyl('Filling spout', (.72 + i * .24, -.66, 1.74), (.72 + i * .24, -.66, 1.98), .07, 'Accent', sides=20)
    for i in (-1, 1):
        kit.box('Sack', (.72 + i * .24, -.66, 1.50), (.40, .44, .48), 'Clean', .11)
        kit.box('Sack mark', (.72 + i * .24, -.885, 1.50), (.20, .012, .16), 'Blue' if i < 0 else 'Black_Iron', .003)
    screen((1.42, -.985, 1.35))
    kit.box('Screen stand', (1.42, -.90, 1.06), (.32, .14, .80), 'Shell', .03)
    for x in (-1.35, 1.35):
        post(x, -1.05, F if x > 0 else 2.35, 3.0, .16)
    name_plate('POLYMER DEPOT 17', (0, -1.05, 3.12), 2.95, .22, .40, .165)
    work_light(.6, -1.0, 2.86, .5)
    mast_light(1.4, 1.2, 4.0, .5)


def fuel_storage():
    """Two lying drums above each other in a drip tray, meter run in front."""
    p = PORTS['Brennstoff']
    deck(1)
    for z in (1.62, 3.06):
        drum((0, .58, z), .64, 3.0, 'Light', .7 if z < 2 else .45)
    for x in (-.95, .95):
        for s in (-1, 1):
            post(x, .58 + s * .82, F, 3.05, .15)
        kit.box('Cradle', (x, .58, 2.36), (.15, 1.6, .14), 'Accent', .02)
    for s in (-1, 1):
        kit.box('Tray wall', (0, .55 + s * .93, .84), (3.2, .06, .26), 'Shell', .012)
        kit.box('Tray wall', (s * 1.60, .55, .84), (.06, 1.9, .26), 'Shell', .012)
    a, b = port(1, 0, 2)[0], port(1, 0, 0)[0]
    run('Main line', [a, b], .20)
    for q in (a, b):
        ring_mark((q.x * .84, q.y, q.z), X, .20, 'Light')
    valve((-.95, -.55, PORT))
    lathe('Flow meter', (.55, -.55, PORT), X, [(0, .24), (.05, .33), (.45, .33), (.50, .24)], 'Shell', 40)
    display((.80, -.90, 1.30), .42, .30)
    for x in (-.30, .15):
        run('Riser', [(x, -.55, PORT), (x, -.55, 1.62 if x > 0 else 3.02), (x, .10, 1.62 if x > 0 else 3.02)], .09, ends=(False, False))
    name_plate('FUEL STORAGE 18', (0, -.34, 3.86), 2.75, .22, .40, .165)
    for x in (-1.0, 1.0):
        bar('Plate stay', (x, .3, 3.68), (x, -.30, 3.75), .08, .08, 'Graphite', .01)
    mast_light(1.3, .6, 3.68, .6)


T.scene(globals(), HERE, PORTS, ['Polymer', 'Chemie', 'Polymerlager', 'Brennstoff'],
        {'Polymer': polymer, 'Chemie': chemistry, 'Polymerlager': polymer_depot, 'Brennstoff': fuel_storage}, None)

if __name__ == '__main__':
    g.export(sys.argv[-1], PARTS, HERE)
