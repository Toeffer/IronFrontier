"""Aluminium plant, alloy foundry, battery factory and storage bank. Conventions: ../teile.py."""
import sys
from math import cos, sin, tau
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent)]
import teile as T
from teile import *

finishes = T.finishes
PORTS = {
    'Aluminium': dict(n=3, h=6.4, items=[(0, 0, 2, 'bauxite'), (2, 0, 2, 'coke')], out=[1], head=(3.2, 5.0, 2.85)),
    'Legierung': dict(n=2, h=5.6, items=[(0, 0, 2, 'aluminium'), (1, 0, 2, 'steel'), (0, 0, 3, 'copper')], out=[1], head=(1.9, 3.0, 3.05)),
    'Batterien': dict(n=2, h=4.6, items=[(0, 0, 2, 'lithium'), (1, 0, 2, 'cells'), (0, 0, 3, 'aluminium'), (0, 1, 3, 'pcb')], out=[1], head=(-.6, 3.0, 2.95)),
    'Speicherbank': dict(n=2, h=4.6, head=(2.2, 2.4, 3.55)),
}


def aluminium():
    """Bauxite is dissolved in a row of electrolysis pots under copper busbars; the metal is tapped and cast into ingots."""
    p = PORTS['Aluminium']
    deck(3)
    item_ports(p)
    hall((-3.9, 0, 3.9), (-4.5, .42), 5.4, 'ALUMINIUM PLANT 27', lambda i, j: 'Shell' if j or i in (0, 5) else 'Glass', (6, 2), .32)
    # Four pots in a row, anode bridges above.
    y = -2.6
    for i in range(4):
        x = -2.85 + i * 1.9
        kit.box('Pot shell', (x, y, 1.20), (1.62, 2.5, .96), 'Graphite', .05)
        for s in (-1, 1):
            for k in range(3):
                panel((x - .53 + k * .53, y + s * 1.25, 1.16), .50, .74, X * -s, Z)
        kit.box('Pot rim', (x, y, 1.70), (1.70, 2.58, .08), 'Accent', .012)
        kit.box('Bath', (x, y, 1.735), (1.36, 2.24, .02), 'Furnace_Orange', 0)
        kit.box('Crust', (x, y, 1.75), (.50, 2.0, .03), 'White_Ore', .01)
        for sx in (-1, 1):
            for k in range(4):
                q = V((x + sx * .43, y - .84 + k * .56, 0))
                kit.box('Anode', q + Z * 1.92, (.48, .44, .36), 'Black_Iron', .03)
                kit.cyl('Anode rod', q + Z * 2.1, q + Z * 3.05, .045, 'Aluminium', sides=14)
                kit.box('Anode clamp', q + Z * 2.92, (.16, .16, .14), 'Accent', .015)
            kit.box('Busbar', (x + sx * .43, y, 3.10), (.13, 2.6, .24), 'Copper', .012)
        for s in (-1, 1):
            kit.box('Bridge foot', (x, y + s * 1.42, 2.0), (.30, .16, 2.6), 'Shell', .03)
        kit.box('Anode bridge', (x, y, 3.42), (.95, 3.0, .30), 'Shell', .04)
        kit.box('Bridge band', (x, y, 3.29), (.97, 3.02, .05), 'Graphite', .008)
        kit.box('Pot light', (x, y - 1.515, 3.45), (.5, .012, .04), 'Status', 0)
        run('Ore feed', [(x, y, 4.35), (x, y, 3.55)], .10, ends=(False, True))
        if i:
            for k in (-1, 1):
                kit.box('Bus link', (x - .95, y + k * .7, 3.10), (1.0, .22, .10), 'Copper', .012)
    run('Ore line', [(-4.55, y, 4.35), (3.1, y, 4.35)], .16)
    # Feeds from both inlets up to the ore line.
    for yy, m in ((-4.55, 'Bauxite'), (3.45, 'Coal')):
        machine(-4.55, yy, .75, .85, 1.75, cols=1)
        window((-4.55, yy - .46, 1.85), .32, .70, m)
    run('Bauxite riser', [(-4.6, -4.35, 2.45), (-4.6, -4.35, 4.35), (-4.6, y, 4.35)], .15, ends=(True, False))
    run('Coke riser', [(-4.6, 3.45, 2.45), (-4.6, 3.45, 4.1), (-4.6, 1.35, 4.1), (-4.6, 1.35, 3.5)], .15, ends=(True, True))
    # Anode baking behind the left inlet.
    machine(-3.7, 1.35, 2.3, 1.5, 1.75, cols=3)
    for i in range(3):
        window((-4.45 + i * .75, .56, 1.60), .42, .44, 'Furnace_Ember')
    lathe('Coke hopper', (-4.6, 1.35, 2.45), Z, [(0, .20), (.6, .52), (1.05, .52), (1.10, .3)], 'Shell', 40)
    for i in range(3):
        kit.box('New anode', (-3.8 + i * .50, 1.35, 2.62), (.42, .60, .34), 'Black_Iron', .03)
    # A monorail carries the baked anodes from the oven to the pots.
    m = y + .85
    bar('Monorail', (-3.3, 2.45, 4.0), (-3.3, m, 4.0), .12, .18, 'Accent', .010)
    bar('Monorail', (-3.36, m, 4.0), (3.4, m, 4.0), .12, .18, 'Accent', .010)
    post(-3.3, 2.45, F, 3.92, .18)
    for x, yy in ((-3.3, .42), (-1.35, m), (-.05, m), (1.25, m), (2.55, m)):
        kit.box('Rail hanger', (x, yy, 4.68), (.08, .08, 1.24), 'Graphite', .008)
    for x, yy, z in ((-3.3, 1.35, 2.62), (-3.3, -.35, 3.18), (-1.9, m, 3.32)):
        kit.box('Trolley', (x, yy, 3.86), (.22, .22, .14), 'Shell', .02)
        kit.cyl('Trolley rod', (x, yy, z + .1), (x, yy, 3.82), .03, 'Chrome', sides=12, bevel=0)
        kit.box('New anode', (x, yy, z), (.42, .44, .34), 'Black_Iron', .03)
    # Siphons lift the metal out of each pot into one launder; it feeds the holding vessel and the casting belt.
    for i in range(4):
        x = -2.85 + i * 1.9 + .56
        run('Siphon', [(x, y + .95, 1.72), (x, y + .95, 2.12), (x, -.80, 2.12), (x, -.80, 1.86)], .07, 'Graphite')
    two.launder((3.6, -.80, 1.76), (-1.42, -.80, 1.64), ('Furnace_Orange',) * 3 + ('Furnace_Yellow',), .15)
    two.launder((-2.5, -.80, 1.72), (-1.42, -.80, 1.64), ('Furnace_Orange', 'Furnace_Yellow'), .15)
    lathe('Holding vessel', (-1.42, -.30, F), Z, [(0, .44), (.08, .50), (.62, .54), (.80, .54), (.80, .44), (.74, .42)], 'Graphite', 48)
    lathe('Vessel band', (-1.42, -.30, 1.18), Z, [(0, .535), (.07, .545)], 'Accent', 48)
    lathe('Metal', (-1.42, -.30, 1.42), Z, [(0, .43), (.03, .43)], 'Furnace_Yellow', 48)
    run('Metal pump', [(-1.25, -.25, 1.42), (-1.25, -.25, 1.80), (-.42, -.20, 1.80), (-.42, -.20, 1.58)], .065, 'Graphite')
    servo((-1.55, -.12, 1.62), .14, .34)
    table(-.75, 4.9, -.20, .74)
    for i in range(9):
        x = -.42 + i * .60
        kit.box('Ingot mould', (x, -.20, 1.36), (.44, .60, .12), 'Black_Iron', .015)
        kit.box('Ingot', (x, -.20, 1.425 if i < 3 else 1.46), (.32, .50, .03 if i < 3 else .12), 'Furnace_Orange' if i < 2 else 'Aluminium', .01)
    # Gas cleaning behind the pots.
    for x in (1.95, 3.75):
        tank(x, 2.35, .66, 1.05, 3.55, 'Clean', .5, True)
    run('Fume duct', [(-2.85, -.30, 4.72), (2.85, -.30, 4.72), (2.85, 2.35, 4.72)], .20, ends=(True, False))
    for x in (1.95, 3.75):
        run('Fume duct', [(2.85, 2.35, 4.72), (x, 2.35, 4.72), (x, 2.35, 3.5)], .18, ends=(False, True))
    for i in range(4):
        x = -2.85 + i * 1.9
        run('Hood duct', [(x, -.30, 4.72), (x, -1.38, 4.45), (x, -1.38, 3.55)], .12, ends=(False, True))
    # Rectifiers: the plant takes more power than any other.
    for i in range(3):
        cabinet(.1 + i * 1.55, 5.0, 1.45, .85, 2.15)
    g.line_head(*p['head'])
    for i in range(3):
        kit.box('Main bus', (-.5, 2.9 + i * .22, 3.05), (3.0, .06, .22), 'Copper', .008)
    for i in (0, 1):
        kit.box('Bus riser', (-1.95 + i * .2, .65, 3.05), (.06, 5.4, .20), 'Copper', .008)
    for x in (-1.7, .6):
        post(x, 3.12, F, 2.92, .18)
    for i in range(3):
        cable('Bus drop', [(.1 + i * .16, 2.9 + i * .22, 3.05), (.15 + i * .3, 3.6, 3.15), (.2 + i * .35, 4.7, 2.95)], .055, 'Copper')
    railing([(-5.5, -2.9), (-5.5, 1.9)])
    mast_light(3.9, .42, 5.6, .8)


def foundry():
    """Vacuum induction furnace with a glowing crucible pours into moulds on a carousel."""
    p = PORTS['Legierung']
    deck(2)
    item_ports(p)
    c = V((-.95, .35, 0))
    li.C = c
    # Vacuum vessel with an open sector in front, copper coil round the crucible.
    lathe('Vessel foot', c + Z * .69, Z, [(0, 1.38), (.10, 1.42), (.30, 1.42), (.36, 1.30)], 'Graphite', 72)
    li.arc('Vessel wall', 1.22, 1.32, 1.02, 3.45, 46, 314, 'Graphite')
    for i in range(7):
        a = 50 + i * 37.2
        for z0, z1 in ((1.05, 2.22), (2.25, 3.42)):
            li.arc('Vessel cover', 1.32, 1.37, z0, z1, a, a + 36, 'Shell')
    for s in (46, 314):
        d = li.polar(s, 1) - c
        kit.box('Door jamb', li.polar(s, 1.27, 2.24), (.14, .22, 2.45), 'Graphite', .02, (Z.cross(d), d, Z))
        kit.box('Door light', li.polar(s + (2.6 if s > 90 else -2.6), 1.27, 2.24), (.03, .05, 2.2), 'Cyan', .004, (Z.cross(d), d, Z))
    li.arc('Vessel glass', 1.26, 1.28, 1.05, 3.42, -44, 44, 'Glass', 0)
    li.hoop('Vessel ring', 1.18, 1.42, 1.02, .10, 'Accent')
    li.hoop('Vessel ring', 1.18, 1.42, 3.48, .12, 'Accent')
    lathe('Vessel dome', c + Z * 3.52, Z, [(0, 1.36), (.12, 1.34), (.40, 1.05), (.62, .60), (.70, .30)], 'Shell', 72)
    lathe('Crucible', c + Z * 1.45, Z, [(0, .50), (.08, .62), (1.05, .66), (1.05, .54), (.95, .52)], 'Clean', 56)
    lathe('Melt', c + Z * 2.38, Z, [(0, .54), (.03, .54)], 'Furnace_Yellow', 48)
    for i in range(8):
        torus('Induction coil', c + Z * (1.60 + i * .115), Z, .74, .038, 'Copper', 56, 8)
    for s in (-1, 1):
        cable('Coil lead', [c + V((s * .1 - .5, .55, 1.6 + (s + 1) * .4)), c + V((-.3 + s * .1, 1.2, 1.7)), V((1.3 + s * .15, 2.75, 1.9))], .05, 'Copper')
    lathe('Charge lock', c + Z * 4.15, Z, [(0, .34), (.05, .42), (.50, .42), (.56, .30)], 'Graphite', 44)
    lathe('Lock cap', c + Z * 4.70, Z, [(0, .38), (.08, .38), (.16, .20)], 'Accent', 40)
    for a in (120,):
        q = li.polar(a, 1.7)
        lathe('Vacuum pump', q + Z * .70, Z, [(0, .26), (.05, .30), (.85, .30), (.95, .18)], 'Shell', 36)
        run('Vacuum line', [q + Z * 1.6, q + Z * 2.3, li.polar(a, 1.3, 2.3)], .11, ends=(True, False))
    # Runner into the mould carousel.
    two.launder((.25, -.25, 2.05), (1.15, -.95, 1.86), ('Furnace_Yellow', 'Furnace_Yellow', 'Furnace_Orange'), .20)
    m = V((1.85, -1.55, 0))
    lathe('Carousel foot', m + Z * .69, Z, [(0, 1.12), (.06, 1.16), (.34, 1.16), (.40, 1.05)], 'Shell', 72)
    lathe('Carousel light', m + Z * 1.09, Z, [(0, 1.08), (.025, 1.08)], 'Cyan', 72)
    lathe('Carousel', m + Z * 1.12, Z, [(0, 1.12), (.09, 1.12), (.11, 1.09)], 'Machined_Steel', 72)
    for i in range(6):
        d = V((cos(i * tau / 6 + .6), sin(i * tau / 6 + .6), 0))
        ax = (d, Z.cross(d), Z)
        kit.box('Mould', m + d * .72 + Z * 1.46, (.44, .50, .46), 'Graphite', .03, ax)
        kit.box('Mould band', m + d * .72 + Z * 1.46, (.46, .52, .06), 'Accent', .006, ax)
        kit.box('Mould fill', m + d * .72 + Z * 1.695, (.24, .28, .015), ('Furnace_Yellow', 'Furnace_Orange', 'Furnace_Ember', 'Gold', 'Gold', 'Black_Iron')[(i - 1) % 6], 0, ax)
    # Turbine wheel as finished piece, robot unloading to the outlet table.
    robot((2.55, .30, F), (2.05, 1.05, 1.85), 'grip', .95, .72, .72)
    table(1.60, 2.9, 1.45, .78)
    t = V((2.02, 1.45, 1.42))
    lathe('Turbine hub', t - Z * .10, Z, [(0, .16), (.26, .13), (.30, .06)], 'Gold', 32)
    for i in range(18):
        a = i * tau / 18
        d, s = V((cos(a), sin(a), 0)), V((-sin(a), cos(a), 0))
        kit.box('Turbine blade', t + d * .25, (.24, .012, .16), 'Machined_Steel', 0, (d, (s + Z * .7).normalized(), d.cross((s + Z * .7).normalized())))
    kit.box('Alloy module', (2.62, 1.45, 1.42), (.34, .52, .24), 'Gold', .03)
    # Charging table joins the three inlets.
    table(-2.9, -1.0, -2.55, .74)
    for i, mat in enumerate(('Aluminium', 'Machined_Steel', 'Copper')):
        kit.box('Ingot', (-2.55 + i * .5, -2.55, 1.36), (.20, .52, .12), mat, .02)
    turn(-2.66, 1.45, .48)
    tabley(-2.68, 1.18, -1.72, .44)
    for yy in (1.45, .55, -.35, -1.3):
        kit.box('Ingot', (-2.68, yy, 1.36), (.40, .20, .12), 'Machined_Steel', .02)
    bar('Charge lift', (-1.95, -1.72, F), (-1.95, -1.72, 4.55), .30, .26, 'Shell', .03)
    bar('Charge arm', (-1.95, -1.72, 4.55), (-1.05, .25, 4.95), .20, .24, 'Shell', .03)
    kit.box('Lift node', (-1.95, -1.72, 4.55), (.42, .42, .34), 'Accent', .04)
    kit.box('Lift shoe', (-1.95, -1.90, 2.30), (.42, .12, .30), 'Accent', .02)
    kit.box('Charge bucket', (-1.95, -2.20, 2.30), (.56, .48, .40), 'Graphite', .04)
    for i, mat in enumerate(('Aluminium', 'Machined_Steel', 'Copper')):
        kit.box('Ingot', (-2.11 + i * .16, -2.20, 2.48), (.12, .38, .14), mat, .02)
    cabinet(1.9, 3.0, 2.2, .75, 2.35)
    g.line_head(*p['head'])
    for x in (.35, 3.35):
        post(x, -3.35, F, 3.0, .20)
    name_plate('ALLOY FOUNDRY 28', (1.85, -3.35, 3.18), 3.25, .24, .46, .215)
    for x in (1.2, 2.5):
        work_light(x, -3.35, 2.90, .5)
    mast_light(3.35, 3.0, 3.05, 1.0)


def batteries():
    """Coated foils are wound into cells, robots stack them, the formation rack charges them."""
    p = PORTS['Batterien']
    deck(2)
    item_ports(p)
    # Winding machine: copper and aluminium foil rolls feed a mandrel, seen from the front.
    y = -.85
    kit.box('Winder wall', (-1.55, y + .32, 2.15), (2.6, .30, 2.2), 'Shell', .05)
    kit.box('Winder foot', (-1.55, y, .92), (2.7, 1.0, .42), 'Graphite', .03)
    for x, z, R, mat in ((-2.35, 2.62, .46, 'Clean'), (-.75, 2.62, .46, 'Aluminium'), (-1.55, 1.75, .26, 'Teal')):
        lathe('Foil roll', (x, y + .15, z), -Y, [(0, R), (.55, R)], mat, 56)
        lathe('Roll core', (x, y + .15, z), -Y, [(0, .13), (.62, .13), (.64, .10)], 'Accent', 28)
    for x, z in ((-2.05, 1.95), (-1.05, 1.95), (-1.85, 2.25), (-1.25, 2.25)):
        lathe('Guide roll', (x, y + .15, z), -Y, [(0, .06), (.60, .06)], 'Chrome', 20)
    for a, b, mat in (((-2.72, 2.35), (-2.10, 1.92), 'Clean'), ((-2.05, 1.89), (-1.70, 1.60), 'Clean'), ((-.38, 2.35), (-1.0, 1.92), 'Aluminium'), ((-1.05, 1.89), (-1.40, 1.60), 'Aluminium')):
        q, r_ = V((a[0], y - .10, a[1])), V((b[0], y - .10, b[1]))
        kit.box('Foil', (q + r_) / 2, ((r_ - q).length, .46, .010), mat, 0, ((r_ - q).normalized(), Y, (r_ - q).normalized().cross(Y)))
    display((-1.55, y + .155, 3.05), .7, .28)
    # Lithium inlet: mixer and pump line to the coating head over the left roll.
    machine(-2.44, -2.40, .84, 1.20, .85, cols=1)
    glass_tank(-2.44, -2.40, .36, 1.80, 2.75, 'Clean', .6, True, False)
    run('Slurry line', [(-2.86, -2.0, 1.40), (-2.98, -1.65, 1.40), (-2.98, -1.0, 1.70), (-2.98, -1.0, 3.35), (-2.35, -1.0, 3.35), (-2.35, -1.0, 3.18)], .06, 'Teal')
    kit.box('Coating head', (-2.35, -1.0, 3.14), (.24, .62, .12), 'Accent', .02)
    # Aluminium inlet: rolling mill, the robot hangs the coils onto the winder.
    machine(-1.45, -2.38, .92, .98, .62, cols=1, top=False)
    for z in (1.42, 1.66):
        kit.cyl('Mill roll', (-1.86, -2.38, z), (-1.04, -2.38, z), .11, 'Chrome', sides=36)
    for s in (-1, 1):
        kit.box('Mill stand', (-1.45 + s * .40, -2.38, 1.58), (.10, .42, .60), 'Shell', .02)
    kit.box('Mill head', (-1.45, -2.38, 1.92), (.92, .46, .12), 'Accent', .02)
    kit.box('Strip', (-1.45, -2.38, 1.54), (.56, 1.0, .012), 'Aluminium', 0)
    lathe('Foil roll', (-1.73, -1.80, 1.52), X, [(0, .19), (.56, .19)], 'Aluminium', 44)
    robot((-.40, -1.98, F), (-.75, -1.42, 2.20), 'grip', .95, .80, .80)
    # Cells on the line, both cell streams and the circuit boards meet at the module robot.
    table(-2.9, 2.9, 1.45, .80)
    table(-.05, 2.10, y, .74)
    tabley(2.55, -2.90, -.42, .62)
    for yy in (-2.55, -1.75, -.80):
        board((2.55, yy, 1.31), 'pcb', .40, .46)
    for i in range(8):
        lathe('Cell', (.15 + i * .25, y - .12 + (i % 2) * .24, 1.30), Z, [(0, .10), (.30, .10), (.31, .06), (.34, .06)], 'Teal', 24)
        lathe('Cell band', (.15 + i * .25, y - .12 + (i % 2) * .24, 1.52), Z, [(0, .103), (.03, .103)], 'Copper', 24)
    for i in range(10):
        lathe('Cell', (-2.7 + i * .27, 1.33 + (i % 2) * .24, 1.30), Z, [(0, .10), (.30, .10), (.31, .06), (.34, .06)], 'Teal', 24)
        lathe('Cell band', (-2.7 + i * .27, 1.33 + (i % 2) * .24, 1.52), Z, [(0, .103), (.03, .103)], 'Copper', 24)
    robot((1.35, .30, F), (.75, 1.15, 1.85), 'grip', .95, .74, .74)
    for i, x in enumerate((.72, 1.55, 2.40)):
        battery(V((x, 1.45, 1.30)), i)
    stacker(-2.9, 1.9, 2.22, -.35, F, 3.05, 1.62, .55)
    # Formation rack: rows of cells with their charge levels.
    for i in range(4):
        x = -2.4 + i * 1.18
        kit.box('Formation rack', (x, 3.0, 1.82), (1.14, .62, 2.25), 'Graphite', .03)
        for k in range(4):
            kit.box('Rack shelf', (x, 2.70, 1.00 + k * .50), (1.0, .05, .40), 'Black_Iron', .01)
            for m in range(5):
                lathe('Rack cell', (x - .38 + m * .19, 2.66, .86 + k * .50), Z, [(0, .07), (.27, .07)], 'Green_Cell' if (i + k + m) % 4 else 'Teal', 16)
        panel((x, 3.0, 2.95), 1.08, .56, X, Y)
    g.line_head(*p['head'])
    machine(2.65, 2.95, 1.2, .8, 1.9, cols=1, rows=2)
    display((2.65, 2.52, 2.2), .7, .42)
    for x in (.05, 3.4):
        post(x, -2.2, F, 3.3, .20)
    name_plate('BATTERY FACTORY 29', (1.72, -2.2, 3.50), 3.6, .24, .48, .215)
    for x in (1.0, 2.4):
        work_light(x, -2.2, 3.20, .5)
    mast_light(3.3, 3.2, 2.6, 1.1)


def battery(c, i=0):
    """Finished battery module."""
    kit.box('Battery', c + Z * .20, (.62, .54, .36), 'Shell', .04)
    kit.box('Battery base', c + Z * .05, (.64, .56, .08), 'Graphite', .02)
    kit.box('Battery band', c + Z * .30, (.63, .55, .04), 'Accent', .006)
    kit.box('Battery level', c + V((0, -.274, .19)), (.34, .010, .05), 'Green_Cell', 0)
    for s in (-1, 1):
        lathe('Terminal', c + V((s * .18, .1, .38)), Z, [(0, .05), (.07, .05)], 'Copper', 18)


def bank():
    """Rows of battery towers with charge levels, converter and transformer. No goods, only the overhead line."""
    p = PORTS['Speicherbank']
    deck(2)
    for j, y in enumerate((-2.35, -.35)):
        for i in range(5):
            x = -2.75 + i * 1.18
            if j == 0 and i > 3:
                continue
            kit.box('Tower core', (x, y, 2.05), (1.10, 1.25, 2.70), 'Graphite', .04)
            for s in (-1, 1):
                panel((x + s * .55, y, 2.05), 1.16, 2.58, Y * s, Z)
            panel((x, y, 3.40), 1.02, 1.17, X, Y)
            for k in range(5):
                z = .98 + k * .50
                kit.box('Battery drawer', (x, y - .64, z), (.98, .08, .44), 'Shell', .025)
                kit.box('Drawer grip', (x - .24, y - .70, z), (.30, .04, .05), 'Graphite', .012)
                lit = 5 - (i + j) % 3
                for m in range(4):
                    kit.box('Level light', (x + .14 + m * .085, y - .685, z), (.05, .012, .16), 'Green_Cell' if k * 4 + m < lit * 4 else 'Black_Iron', 0)
            kit.box('Tower stripe', (x, y - .645, 3.335), (1.0, .05, .07), 'Accent', .01)
            for s in (-1, 1):
                lathe('Tower bush', (x + s * .22, y + .25, 3.43), Z, [(0, .07), (.04, .07), (.06, .04), (.18, .04)], 'Shell', 20)
    for y in (-2.10, -.10):
        n = 3.3 if y > -1 else 1.3
        for s in (-1, 1):
            kit.box('Bank bus', ((n - 3.2) / 2, y + .0 + s * .0, 3.66 + s * .035), (n + 3.2 - .6, .16, .045), 'Copper', .008)
    # Converter hall behind with fans.
    machine(-1.2, 2.3, 4.0, 1.7, 2.0, cols=4, rows=2)
    for i in range(4):
        fan((-2.68 + i * .99, 2.3, 2.75), Z, .40)
        kit.vent('Converter vent', (-2.68 + i * .99, 3.20, 1.35), .60, .50, -X, Z, rows=5)
    # Transformer with radiators and bushings carries the line.
    kit.box('Transformer', (2.2, 2.4, 1.95), (1.25, 1.5, 2.1), 'Shell', .06)
    kit.box('Transformer lid', (2.2, 2.4, 3.05), (1.40, 1.65, .12), 'Accent', .03)
    for s in (-1, 1):
        for k in range(7):
            kit.box('Radiator', (2.2 + s * .80, 1.80 + k * .20, 1.90), (.30, .05, 1.6), 'Graphite', .012)
    kit.box('Head base', (2.2, 2.4, 3.32), (.55, 1.2, .46), 'Graphite', .03)
    g.line_head(*p['head'])
    for i in range(2):
        cable('Bus lead', [(2.9 - i * .2, .15, 3.66), (2.85 - i * .2, .9, 3.75), (2.6 - i * .2, 1.7, 3.25)], .05, 'Copper')
    machine(2.75, -2.55, 1.0, .75, 1.35, cols=1)
    display((2.75, -2.97, 1.60), .66, .50)
    name_plate('STORAGE BANK 30', (-.98, -3.18, 3.95), 3.6, .22, .50, .25)
    for x in (-2.4, .45):
        bar('Plate stay', (x, -2.6, 3.42), (x, -3.05, 3.80), .09, .09, 'Graphite', .012)
    railing([(1.85, -3.5), (3.5, -3.5), (3.5, .5)])
    mast_light(-3.0, 3.0, 2.75, 1.4)


T.scene(globals(), HERE, PORTS, ['Aluminium', 'Legierung', 'Batterien', 'Speicherbank'],
        {'Aluminium': aluminium, 'Legierung': foundry, 'Batterien': batteries, 'Speicherbank': bank}, None)

if __name__ == '__main__':
    g.export(sys.argv[-1], PARTS, HERE)
