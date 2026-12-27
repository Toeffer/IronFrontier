"""Food factory, housing, consumer goods, transit buffer and small miner. Conventions: ../teile.py."""
import sys
from math import cos, sin, radians, tau
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent)]
import teile as T
from teile import *
from schale import curve, rib

finishes = T.finishes
PORTS = {
    'Nahrung': dict(n=2, h=5.0, items=[(0, 0, 2, 'biomass'), (1, 0, 2, 'salt')], out=[1], head=(1.6, 3.0, 2.75)),
    'Wohnmodul': dict(n=2, h=7.4, head=(-2.5, 2.8, 6.92), cam=1.05),
    'Konsumgueter': dict(n=2, h=4.8, items=[(0, 0, 2, 'plastic'), (1, 0, 2, 'aluminium'), (0, 0, 3, 'pcb')], out=[1], head=(-.6, 3.0, 2.85)),
    'Durchgangslager': dict(n=1, h=4.4, items=[(0, 0, 2, 'crate')], out=[0]),
    'Kleinminer': dict(n=1, h=3.8, items=[(0, 0, 2, 'biomass')], out=[0]),
}


def food():
    """Biomass is washed and cooked in kettles, baked in a tunnel and packed for the outlet."""
    p = PORTS['Nahrung']
    deck(2)
    item_ports(p)
    # Washer behind the front inlet, conveyor up to the kettles.
    machine(-2.35, -2.55, 1.0, 1.25, .55, cols=1)
    kit.box('Wash trough', (-1.78, -2.55, 1.45), (1.90, .95, .40), 'Machined_Steel', .03)
    kit.box('Wash water', (-1.78, -2.55, 1.64), (1.75, .80, .04), 'Water', 0)
    for i in range(16):
        plant((-2.5 + (i % 8) * .21, -2.75 + (i // 8) * .36, 1.62), .17, 'Salad' if i % 3 else 'Leaf')
    for x in (-2.45, -1.85, -1.25):
        kit.cyl('Spray', (x, -3.0, 2.1), (x, -2.1, 2.1), .035, 'Chrome', sides=12, bevel=0)
        for s in (-1, 1):
            kit.cyl('Spray post', (x, -2.55 + s * .45, 1.6), (x, -2.55 + s * .45, 2.1), .025, 'Chrome', sides=10, bevel=0)
    # Three polished kettles with stirrers.
    for i, (x, y) in enumerate(((-1.95, -.35), (-.45, -.35), (1.05, -.35))):
        c = V((x, y, 0))
        legs(x, y, .52, F, 1.35)
        lathe('Kettle', c + Z * 1.05, Z, [(0, .20), (.12, .48), (.32, .64), (.50, .68), (1.25, .68), (1.27, .72), (1.33, .72)], 'Machined_Steel', 60)
        lathe('Kettle jacket', c + Z * 1.50, Z, [(0, .69), (.03, .72), (.55, .72), (.58, .69)], 'Shell', 60)
        lathe('Kettle band', c + Z * 2.22, Z, [(0, .70), (.06, .70)], 'Accent', 60)
        lathe('Kettle lid', c + Z * 2.38, Z, [(0, .70), (.05, .66), (.22, .40), (.28, .20)], 'Glass' if i == 1 else 'Machined_Steel', 60)
        lathe('Stew', c + Z * 2.28, Z, [(0, .64), (.02, .64)], ('Leaf', 'Bauxite', 'Cream')[i], 48)
        servo((x, y, 2.62), .17, .42)
        display((x, y - .735, 1.80), .34, .24)
        if i:
            run('Kettle link', [(x - 1.5, y, 1.15), (x - 1.5, y, .92), (x, y, .92), (x, y, 1.15)], .07, 'Chrome', ends=(False, False))
    bar('Lift belt', (-1.0, -2.45, 1.62), (-1.35, -.9, 2.75), .44, .14, 'Graphite', .02)
    kit.box('Lift spout', (-1.4, -.72, 2.80), (.55, .45, .24), 'Shell', .04)
    # Bake tunnel along the front right.
    kit.box('Tunnel bed', (1.24, -2.35, 1.05), (3.36, 1.10, .70), 'Graphite', .04)
    # The last kettle feeds the depositor, which puts the dough onto the oven belt.
    run('Dough line', [(1.05, -.35, .92), (1.05, -1.45, .92), (-.08, -1.45, .92), (-.08, -1.45, 2.62), (-.08, -2.35, 2.62), (-.08, -2.35, 2.30)], .08, 'Chrome', ends=(False, True))
    lathe('Depositor', (-.08, -2.35, 1.66), Z, [(0, .10), (.14, .14), (.34, .30), (.62, .30), (.66, .16)], 'Machined_Steel', 40)
    for s in (-1, 1):
        kit.box('Depositor post', (-.08, -2.35 + s * .46, 1.72), (.12, .08, .66), 'Shell', .015)
        kit.box('Loaf', (-.26, -2.35 + s * .20, 1.46), (.18, .16, .09), 'Cream', .04)
        kit.box('Loaf', (.04, -2.35 + s * .20, 1.46), (.18, .16, .09), 'Cream', .04)
    kit.box('Depositor beam', (-.08, -2.35, 1.92), (.14, 1.0, .10), 'Shell', .015)
    kit.box('Oven belt', (-.10, -2.35, 1.405), (.62, .80, .02), 'Rubber', .004)
    for i in range(3):
        x = .66 + i * .92
        prof = [(-.58, 1.40), (-.58, 1.95), (-.36, 2.25), (.36, 2.25), (.58, 1.95), (.58, 1.40)]
        kit.mesh('Tunnel cover', [V((x + sx * .445, -2.35 + a, b)) for sx in (-1, 1) for a, b in prof],
                 [(5, 4, 3, 2, 1, 0), (6, 7, 8, 9, 10, 11)] + [(a, (a + 1) % 6, (a + 1) % 6 + 6, a + 6) for a in range(6)], 'Shell', .03)
        window((x, -2.935, 1.70), .56, .30, 'Warm' if i else 'Furnace_Orange')
        panel((x, -2.905, 1.02), .89, .56, X, Z)
        fan((x, -2.35, 2.255), Z, .26)
    # Round the corner, through the packing tunnel, the robot moves the boxes to the outlet table.
    turn(3.20, -2.35, .62)
    tabley(3.15, -2.02, 1.0, .70)
    for yy in (-2.35, -1.80, -1.40):
        for s in (-1, 1):
            kit.box('Loaf', (3.15 + s * .14, yy, 1.36), (.18, .24, .14), 'Cream', .06)
    machine(3.15, -.75, .86, .80, .74, z=1.34, cols=1)
    window((2.715, -.75, 1.74), .46, .34, 'Warm', -X)
    for yy in (-.05, .55):
        ration(V((3.15, yy, 1.29)))
    # Salt: mill, lift into the silos, dosing line to the last kettle.
    table(-2.9, -.55, 1.45, .74)
    table(1.45, 2.9, 1.45, .74)
    heap((-2.4, 1.45, 1.36), .07, ('White_Ore',), 30, (.3, .22, .03))
    machine(-1.1, 1.45, 1.2, 1.15, .95, z=1.32, cols=2)
    window((-1.1, .84, 1.82), .72, .36, 'Warm')
    run('Salt lift', [(-1.35, 1.65, 2.25), (-1.35, 1.65, 4.35), (-1.35, 2.95, 4.35)], .10, ends=(True, False))
    for s in (-1, 1):
        run('Salt line', [(-1.35, 2.95, 4.35), (-1.35 + s * .75, 2.95, 4.35), (-1.35 + s * .75, 2.95, 3.95)], .10, ends=(False, True))
    run('Dosing line', [(-2.1, 2.95, 1.42), (-2.1, 2.95, 1.05), (.45, 2.95, 1.05), (.45, 2.20, 1.05), (.45, 2.20, 3.05), (.80, -.05, 3.05), (.80, -.05, 2.52)], .07, 'Chrome', ends=(False, True))
    kit.cyl('Dosing drop', (-.6, 2.95, 1.05), (-.6, 2.95, 1.42), .07, 'Chrome', sides=18)
    for x in (1.95, 2.52):
        ration(V((x, 1.45, 1.29)))
    robot((1.95, .35, F), (2.95, .15, 1.75), 'grip', .75, .60, .60)
    cabinet(1.6, 3.02, 1.7, .62, 2.05)
    g.line_head(*p['head'])
    for i in range(2):
        silo(-2.1 + i * 1.5, 2.95, .55, 2.05, 4.0, ('White_Ore', 'Cream')[i], .7)
    for x in (.2, 3.35):
        post(x, -3.3, F, 3.05, .18)
    name_plate('FOOD FACTORY 38', (1.78, -3.33, 3.24), 3.45, .22, .48, .24)
    for x in (1.0, 2.6):
        work_light(x, -3.3, 2.96, .5)
    mast_light(3.3, 3.2, F, 2.9)


def ration(c):
    kit.box('Ration box', c + Z * .15, (.42, .46, .28), 'Cream', .025)
    kit.box('Ration band', c + Z * .15, (.43, .47, .07), 'Leaf', .006)


def housing():
    """Stacked living pods, shifted against each other, with warm windows, balconies and planting."""
    p = PORTS['Wohnmodul']
    deck(2)
    def pod_home(x, y, z, w, d, h, front, side=None, mat='Shell', lit=(0, 1, 2)):
        """One pod; bevelled long edges, window band in front."""
        prof = [(-d / 2, .25), (-d / 2, h - .25), (-d / 2 + .25, h), (d / 2 - .25, h), (d / 2, h - .25), (d / 2, .25), (d / 2 - .25, 0), (-d / 2 + .25, 0)]
        k = len(prof)
        verts = [V((x + s * w / 2, y + a, z + b)) for s in (-1, 1) for a, b in prof]
        kit.mesh('Living pod', verts, [tuple(range(k)), tuple(reversed(range(k, 2 * k)))] + [(i + k, (i + 1) % k + k, (i + 1) % k, i) for i in range(k)], mat, .04)
        for s in (-1, 1):
            q = [(a * .985, h / 2 + (b - h / 2) * .985) for a, b in prof]
            for t in (w / 2 - .06, w * .17):
                kit.ring('Pod seam', (x + s * t, y, z), [(a * 1.012, h / 2 + (b - h / 2) * 1.012) for a, b in prof], q, .07, 'Graphite', Y, Z, .006)
        n = front
        for i in range(n):
            cx, cw = x - w / 2 + .25 + (i + .5) * (w - .5) / n, (w - .5) / n - .14
            kit.ring('Window frame', (cx, y - d / 2 - .02, z + h * .52), kit.cutrect(cw + .10, h * .56, .10), kit.cutrect(cw - .02, h * .56 - .12, .08), .10, 'Graphite', X, Z, .015)
            kit.plate('Window', (cx, y - d / 2 + .0, z + h * .52), kit.cutrect(cw, h * .56 - .10, .08), .03, 'Warm' if i in lit else 'Black_Iron', X, Z, 0)
            kit.box('Window bar', (cx + cw * .18, y - d / 2 - .03, z + h * .52), (.03, .03, h * .50), 'Graphite', 0)
            if i in lit:
                kit.box('Curtain', (cx - cw * .33, y - d / 2 - .022, z + h * .52), (cw * .26, .012, h * .45), ('Cream', 'Teal', 'Accent')[(i + int(z)) % 3], 0)
        for i in range(max(1, n - 1)):         # the rear has rooms too: a long window and a square one
            cw = (w - .9) * ((.62, .38) if n > 2 else (1,))[i] - .16
            cx = x + w / 2 - .45 - cw / 2 if i == 0 else x - w / 2 + .45 + cw / 2
            kit.ring('Window frame', (cx, y + d / 2 + .02, z + h * .52), kit.cutrect(cw + .10, h * .50, .10), kit.cutrect(cw - .02, h * .50 - .12, .08), .10, 'Accent' if i else 'Graphite', -X, Z, .015)
            kit.plate('Window', (cx, y + d / 2, z + h * .52), kit.cutrect(cw, h * .50 - .10, .08), .03, 'Warm' if i not in lit or n < 3 else 'Black_Iron', -X, Z, 0)
        if side:
            for yy in (-d * .22, d * .22):
                kit.ring('Round frame', (x + side * (w / 2 + .02), y + yy, z + h * .55), g.circle(.34, 40), g.circle(.26, 40), .08, 'Accent', Y * side, Z, .012)
                kit.plate('Round window', (x + side * (w / 2 + .01), y + yy, z + h * .55), g.circle(.27, 40), .03, 'Warm', Y * side, Z, 0)
    # Frame, then three storeys.
    for x in (-3.2, .2, 3.2):
        for y in (-1.9, 2.6):
            bar('House post', (x, y, F), (x, y, 5.1 if x < 3 else 3.2), .22, .22, 'Graphite', .02)
            kit.box('Post shoe', (x, y, .78), (.38, .38, .16), 'Accent', .025)
            for i in range(3):
                kit.box('Post cuff', (x, y, 2.74 + i * .09), (.34, .34, .05), 'Accent', .012)
    pod_home(-1.45, .35, .95, 3.4, 4.3, 1.85, 3, -1, lit=(0, 2))
    pod_home(2.05, .75, .95, 2.9, 3.6, 1.85, 2, 1, lit=(1,))
    pod_home(1.35, .15, 2.98, 3.9, 4.3, 1.85, 3, 1, lit=(0, 1))
    pod_home(-2.15, .75, 2.98, 2.5, 3.6, 1.85, 2, -1, lit=(1,))
    pod_home(-1.35, .55, 5.0, 3.8, 3.8, 1.85, 3, -1, lit=(0, 2))
    # Behind: a shaft for air and water ties the pods together, green climbs up beside it.
    rib([(.42, 2.76, F - .1), (.42, 2.76, 3.1), (.05, 2.70, 5.6), (-.25, 2.30, 7.05)], (.62, .44), (.34, .30), X, (.30, .62), (2,), bolts=False)
    for x in (1.35, 2.75):
        kit.box('Trellis post', (x, 2.62, 1.95), (.07, .07, 2.0), 'Graphite', .01)
    for i in range(4):
        kit.box('Trellis bar', (2.05, 2.62, 1.25 + i * .48), (1.46, .05, .05), 'Graphite', 0)
        for k in range(5):
            plant((1.45 + k * .30 + (i % 2) * .12, 2.68, 1.10 + i * .48), .30, 'Leaf' if (i + k) % 3 else 'Salad')
    kit.box('Trellis bed', (2.05, 2.78, F + .16), (1.7, .46, .40), 'Shell', .04)
    # Balconies with planting.
    def balcony(x, y, z, w, d):
        kit.box('Balcony', (x, y, z), (w, d, .12), 'Machined_Steel', .02)
        kit.box('Balcony edge', (x, y - d / 2, z), (w + .06, .08, .18), 'Accent', .02)
        railing([(x - w / 2 + .05, y - d / 2 + .05), (x + w / 2 - .05, y - d / 2 + .05)], z + .06)
        kit.box('Flower box', (x, y - d / 2 + .20, z + .20), (w * .7, .24, .26), 'Shell', .03)
        for i in range(int(w * 3)):
            plant((x - w * .32 + i * .64 * w / max(1, int(w * 3) - 1), y - d / 2 + .20, z + .32), .22, 'Leaf' if i % 2 else 'Salad')
    balcony(1.35, -2.45, 2.98, 3.7, .95)
    balcony(-1.35, -1.75, 5.0, 3.5, .85)
    # Roof terrace on the right pod: garden and solar sails.
    kit.box('Terrace', (2.35, .3, 4.90), (1.8, 3.6, .10), 'Wood', .015)
    railing([(1.55, -1.45), (3.2, -1.45), (3.2, 2.1)], 4.95)
    kit.box('Raised bed', (2.75, 1.2, 5.10), (.7, 1.4, .36), 'Shell', .04)
    for i in range(8):
        plant((2.58 + (i % 2) * .34, .72 + (i // 2) * .32, 5.26), .30, 'Salad' if i % 3 else 'Leaf')
    kit.box('Bench', (2.5, -.9, 5.28), (.9, .34, .06), 'Wood', .012)
    for s in (-1, 1):
        kit.box('Bench leg', (2.5 + s * .34, -.9, 5.11), (.06, .30, .30), 'Graphite', .008)
    # Stairs and entrance.
    n = 11
    for i in range(n):
        kit.box('Tread', (-3.35 + i * .30, -2.95, .82 + i * .195), (.32, .78, .05), 'Machined_Steel', .006)
    for s in (-1, 1):
        bar('Stringer', (-3.45, -2.95 + s * .40, .72), (-.15, -2.95 + s * .40, 2.88), .05, .16, 'Shell', .01, Y)
        kit.cyl('Stair rail', (-3.45, -2.95 + s * .40, 1.62), (-.15, -2.95 + s * .40, 3.80), .026, 'Accent', sides=12, bevel=0)
        for i in range(5):
            q = V((-3.35 + i * .8, -2.95 + s * .40, .78 + i * .52))
            kit.cyl('Rail post', q, q + Z * .95, .020, 'Graphite', sides=10, bevel=0)
    kit.ring('Door frame', (2.75, -1.10, 1.78), kit.cutrect(1.0, 1.72, .10), kit.cutrect(.80, 1.54, .08), .16, 'Accent', X, Z, .02)
    kit.plate('Door', (2.75, -1.06, 1.78), kit.cutrect(.82, 1.56, .08), .05, 'Shell', X, Z, .01)
    kit.box('Door light', (2.75, -1.24, 2.78), (.7, .16, .07), 'Warm', .015)
    for x in (.9, 3.4):
        kit.box('Planter', (x, -2.9, .92), (.9, .5, .42), 'Shell', .04)
        for i in range(4):
            plant((x - .28 + i * .19, -2.9, 1.12), .32, 'Leaf')
    for i in range(3):
        kit.plate('Solar panel', (-.2, .15 + i * .95, 7.02), kit.cutrect(1.7, .88, .03), .04, 'Blue', X, V((0, .95, .30)).normalized(), .006)
        bar('Solar stay', (-.2, .15 + i * .95, 6.82), (-.2, .15 + i * .95, 7.0), .08, .08, 'Graphite', .01)
    kit.box('Head base', (-2.5, 2.3, 6.87), (.6, 1.6, .10), 'Graphite', .02)
    g.line_head(*p['head'])
    mast_light(-3.0, 1.2, 6.85, .9)


def goods():
    """The press moulds housings, they are painted, joined with boards and stampings and packed as gifts."""
    p = PORTS['Konsumgueter']
    deck(2)
    item_ports(p)
    # Injection moulding press along the front.
    y = -.95
    kit.box('Press bed', (-.9, y, 1.0), (4.0, 1.1, .60), 'Graphite', .04)
    for i in range(4):
        panel((-2.4 + i, y - .55, 1.0), .97, .50, X, Z)
    lathe('Plastic hopper', (-2.2, y, 2.28), Z, [(0, .12), (.35, .44), (.80, .44), (.84, .34)], 'Glass', 40)
    lathe('Pellets', (-2.2, y, 2.32), Z, [(0, .10), (.28, .36), (.55, .38)], 'Pellet', 36)
    lathe('Injection barrel', (-2.7, y, 1.85), X, [(0, .32), (.10, .36), (1.5, .36), (1.6, .20), (1.8, .12)], 'Shell', 44)
    for i in range(3):
        lathe('Heater band', (-2.2 + i * .42, y, 1.85), X, [(0, .38), (.16, .38)], 'Copper', 44)
    for x, w in ((-.70, .22), (.25, .22), (1.0, .30)):
        kit.box('Press plate', (x, y, 1.95), (w, 1.20, 1.30), 'Shell', .05)
        kit.box('Plate band', (x, y, 2.54), (w + .02, 1.22, .06), 'Accent', .01)
    for sy in (-1, 1):
        for z in (1.50, 2.40):
            kit.cyl('Tie bar', (-.8, y + sy * .46, z), (1.15, y + sy * .46, z), .06, 'Chrome', sides=24)
    for x, m in ((-.46, 'Machined_Steel'), (.02, 'Machined_Steel')):
        kit.box('Mould', (x, y, 1.95), (.24, .72, .76), m, .03)
    lathe('Press ram', (.36, y, 1.95), X, [(0, .16), (.55, .16)], 'Chrome', 32)
    kit.box('Fresh part', (-.22, y, 1.95), (.14, .34, .34), 'Teal', .04)
    # Plastic inlet: pellets are blown up into the hopper of the press.
    machine(-2.44, -2.45, .84, .92, .62, cols=1, top=False)
    lathe('Pellet bin', (-2.44, -2.45, 1.32), Z, [(0, .36), (.34, .40), (.34, .34), (.20, .34)], 'Shell', 40)
    lathe('Pellets', (-2.44, -2.45, 1.50), Z, [(0, .34), (.08, .20)], 'Pellet', 32)
    run('Pellet lift', [(-2.44, -2.45, 1.62), (-2.44, -2.45, 3.45), (-2.2, -.95, 3.45), (-2.2, -.95, 3.08)], .09, ends=(True, True))
    # Front belt: circuit boards come in, moulded housings drop onto it, both pass the paint cell.
    f = -2.25
    tabley(-1.45, -2.90, -2.60, .62)
    turn(-1.45, f, .68)
    table(-1.11, 2.01, f, .62)
    board((-1.45, f, 1.31), 'pcb', .36, .44)
    board((-.78, f, 1.31), 'pcb', .36, .44)
    bar('Part chute', (-.22, y - .42, 1.62), (-.22, f + .26, 1.36), .42, .05, 'Machined_Steel', .01)
    for i, x in enumerate((-.22, .32)):
        kit.box('Housing', (x, f, 1.40), (.30, .30, .22), 'Clean', .04)
    for sx in (-1, 1):
        for sy in (-1, 1):
            kit.box('Paint post', (1.05 + sx * .46, f + sy * .42, 1.62), (.07, .07, 1.84), 'Graphite', .010)
    kit.box('Paint roof', (1.05, f, 2.62), (1.10, 1.02, .20), 'Shell', .04)
    kit.box('Paint band', (1.05, f, 2.51), (1.12, 1.04, .04), 'Accent', .008)
    for sy in (-1, 1):
        kit.box('Paint glass', (1.05, f + sy * .42, 2.0), (.84, .012, .90), 'Glass', 0)
    for k in range(3):
        kit.cyl('Spray head', (.80 + k * .25, f, 2.02), (.80 + k * .25, f, 2.5), .035, 'Chrome', sides=14)
        lathe('Spray cone', (.80 + k * .25, f, 1.92), Z, [(0, .07), (.10, .03)], ('Teal', 'Safety_Yellow', 'Blue')[k], 20)
        lathe('Paint can', (.80 + k * .25, f + .30, 2.72), Z, [(0, .10), (.24, .10), (.27, .05)], ('Teal', 'Safety_Yellow', 'Blue')[k], 28)
    kit.box('Housing', (1.05, f, 1.40), (.30, .30, .22), 'Safety_Yellow', .04)
    turn(2.35, f, .68)
    tabley(2.35, f + .34, .10, .62)
    for yy, m in ((f, 'Teal'), (-1.35, 'Blue'), (-.45, 'Safety_Yellow')):
        kit.box('Housing', (2.35, yy, 1.40), (.30, .30, .22), m, .04)
    # Assembly belt: aluminium is stamped, the robot joins housings and boards to it, then the gift box tunnel.
    table(-2.9, 2.9, 1.45, .80)
    kit.box('Ingot', (-2.66, 1.45, 1.36), (.20, .52, .12), 'Aluminium', .02)
    machine(-1.95, 1.45, .84, 1.0, .72, z=1.36, cols=1)
    window((-1.95, .935, 1.74), .46, .30, 'Black_Iron')
    lathe('Stamp ram', (-1.95, 1.45, 2.10), Z, [(0, .24), (.05, .26), (.42, .26), (.48, .14)], 'Accent', 32)
    for x in (-1.25, -.75, -.25):
        kit.box('Stamping', (x, 1.45, 1.315), (.32, .36, .03), 'Aluminium', .008)
    robot((1.08, .28, F), (.35, 1.36, 1.80), 'grip', .85, .68, .68)
    for i, x in enumerate((.35, .88)):
        gadget(V((x, 1.45, 1.29)), 1 + i * 2)
    machine(1.62, 1.45, .78, 1.0, .78, z=1.36, cols=1)
    window((1.62, .935, 1.78), .44, .34, 'Warm')
    c = V((2.42, 1.45, 1.29))
    kit.box('Gift box', c + Z * .20, (.56, .56, .38), 'Cream', .02)
    kit.box('Gift band', c + Z * .20, (.10, .57, .39), 'Accent', .004)
    stacker(-3.15, 1.25, 2.27, .55, F, 2.85, 1.62, .50)
    # Shelf wall with finished goods.
    for i in range(3):
        x = -2.6 + i * 1.30
        kit.box('Shelf case', (x, 3.05, 1.75), (1.26, .60, 2.1), 'Shell', .04)
        for k in range(3):
            kit.box('Shelf niche', (x, 2.74, 1.10 + k * .64), (1.10, .04, .54), 'Black_Iron', .01)
            kit.box('Shelf light', (x, 2.71, 1.34 + k * .64), (.9, .02, .03), 'Warm', 0)
            for m in range(4):
                kit.box('Toy', (x - .38 + m * .25, 2.66, .97 + k * .64), (.17, .16, .22), ('Teal', 'Accent', 'Safety_Yellow', 'Blue', 'Leaf')[(i + k * 2 + m) % 5], .035)
    g.line_head(*p['head'])
    cabinet(2.4, 3.0, 1.7, .7, 1.9)
    post(3.50, -3.1, F, 3.45, .18)
    name_plate('CONSUMER GOODS 40', (1.9, -3.1, 3.72), 3.5, .22, .46, .215)
    bar('Plate post', (.25, -3.1, F), (.25, -3.1, 3.55), .18, .18, 'Graphite', .02)
    mast_light(3.4, 3.2, 2.62, 1.2)


def gadget(c, i):
    """Lamp, radio, kettle or toy car."""
    if i % 4 == 0:
        lathe('Lamp', c, Z, [(0, .13), (.03, .13), (.05, .03), (.20, .03), (.21, .15), (.34, .08)], 'Safety_Yellow', 24)
    elif i % 4 == 1:
        kit.box('Radio', c + Z * .13, (.34, .18, .24), 'Teal', .04)
        lathe('Speaker', c + V((-.07, -.09, .13)), -Y, [(0, .08), (.012, .08)], 'Black_Iron', 24)
    elif i % 4 == 2:
        lathe('Kettle', c, Z, [(0, .14), (.03, .15), (.18, .11), (.24, .05), (.27, .02)], 'Accent', 28)
    else:
        kit.box('Toy car', c + Z * .10, (.34, .18, .10), 'Blue', .03)
        kit.box('Toy cab', c + V((-.03, 0, .19)), (.18, .15, .10), 'Clean', .03)
        for sx in (-1, 1):
            for s in (-1, 1):
                kit.cyl('Toy wheel', c + V((sx * .10, s * .08, .05)), c + V((sx * .10, s * .11, .05)), .05, 'Rubber', sides=16)


def buffer():
    """Paternoster store: crates circulate on two chains between inlet and outlet."""
    p = PORTS['Durchgangslager']
    deck(1)
    item_ports(p)
    for x in (-1.42, 1.42):
        for y in (-1.15, 1.25):
            post(x, y, F if y > 0 else 2.33 if x < 0 else 1.91, 4.0, .17)
    for y, n in ((-1.15, -Y), (1.25, Y)):
        kit.box('Beam', (0, y, 4.08), (3.05, .20, .34), 'Graphite', .02)
    for x in (-1.42, 1.42):
        kit.box('Beam', (x, .05, 4.08), (.20, 2.4, .30), 'Graphite', .02)
    for i in range(3):
        panel(((i - 1) * 1.0, .05, 4.24), .97, 2.4, X, Y, 'Glass' if i == 1 else 'Shell', bolts=i != 1)
    # Wheels, chains and hanging crates.
    top, low, R = 3.35, 1.55, .42
    for y in (-.98, .98):
        for z in (top, low):
            lathe('Chain wheel', (0, y - .03, z), Y, [(0, R), (.06, R)], 'Machined_Steel', 48)
            lathe('Wheel hub', (0, y - .05, z), Y, [(0, .13), (.10, .13)], 'Accent', 28)
        for s in (-1, 1):
            kit.box('Chain', (s * R, y, (top + low) / 2), (.05, .06, top - low), 'Graphite', .008)
        kit.box('Wheel bearing', (0, y * 1.13, (top + low) / 2), (.16, .08, 2.5), 'Graphite', .012)
    for z in (top, low):
        kit.cyl('Store shaft', (0, -1.05, z), (0, 1.05, z), .05, 'Chrome', sides=20)
    k = 0
    for s in (-1, 1):
        for z in (2.02, 2.68, 3.34):
            if s < 0 and z < 2.1:
                continue
            crate((s * .56, .28 if s < 0 and z < 2.4 else 0, z), (.70, 1.30, .50), ('Shell', 'Graphite', 'Accent', 'Shell', 'Teal')[k % 5], 'Graphite' if k % 5 != 1 else 'Machined_Steel', 'P%d' % (k + 1))
            kit.box('Carrier', (s * .56, 0, z - .28), (.74, 1.75, .05), 'Machined_Steel', .008)
            k += 1
    kit.box('Transfer', (.05, -.55, 1.20), (1.7, .84, .10), 'Graphite', .015)
    for i in range(11):
        kit.cyl('Transfer roller', (-.75 + i * .15, -.93, 1.27), (-.75 + i * .15, -.17, 1.27), .045, 'Machined_Steel', sides=16, bevel=.003)
    crate((-.05, -.55, 1.56), (.60, .62, .46), 'Shell', number='P9')
    machine(-.6, 1.15, 1.2, .55, 1.0, cols=2)
    name_plate('TRANSIT STORE 41', (0, -1.28, 4.08), 2.85, .18, .40, .165)
    for x in (-.8, .8):
        work_light(x, -1.1, 3.84, .5)
    mast_light(1.4, 1.2, 4.26, .5)


def small_miner():
    """Self-sufficient prototype: a biomass cell drives an upright auger; works without the grid."""
    p = PORTS['Kleinminer']
    deck(1)
    item_ports(p)
    r = kit.RNG
    # Auger mast over the opening on the left, behind the biomass inlet.
    with at(0, .32):
        a, b = V((-.95, .25, .35)), V((-.95, .25, 3.55))
        for s in (-1, 1):
            bar('Mast rail', (-.95 + s * .42, .62, F), (-.95 + s * .42, .62, 3.45), .14, .16, 'Graphite', .015)
            for i in range(2):
                panel((-.95 + s * .42, .54, 1.45 + i * 1.3), .13, 1.24, X, Z, cut=.025, depth=.022)
        kit.box('Mast head', (-.95, .60, 3.52), (1.10, .34, .24), 'Accent', .04)
        kit.box('Carriage', (-.95, .42, 2.55), (.96, .30, .46), 'Shell', .05)
        servo((-.95, .25, 2.72), .24, .58)
        kit.cyl('Auger core', (-.95, .25, .05), (-.95, .25, 2.4), .075, 'Machined_Steel', sides=20)
        verts, faces, k = [], [], 170
        for i in range(k + 1):
            t, z = i * tau / 20, .02 + 1.95 * i / k
            q = .32 * min(1, .35 + i / 24)
            verts += [(-.95 + .06 * cos(t), .25 + .06 * sin(t), z), (-.95 + q * cos(t), .25 + q * sin(t), z), (-.95 + q * cos(t), .25 + q * sin(t), z + .03), (-.95 + .06 * cos(t), .25 + .06 * sin(t), z + .03)]
        for i in range(k):
            for j in range(4):
                faces.append((4 * i + j, 4 * i + (j + 1) % 4, 4 * i + 4 + (j + 1) % 4, 4 * i + 4 + j))
        kit.mesh('Auger flight', verts, faces, 'Machined_Steel')
        lathe('Ground collar', (-.95, .25, -.02), Z, [(0, .56), (.05, .56), (.09, .42), (.16, .36)], 'Graphite', 40)
        lathe('Drill sleeve', (-.95, .25, .69), Z, [(0, .50), (.05, .52), (.12, .52), (.16, .40)], 'Accent', 44)
    # Chute to the outlet module.
    lathe('Ore collar', (-.95, .57, 1.42), Z, [(0, .36), (.04, .42), (.34, .42), (.38, .36)], 'Shell', 44)
    bar('Ore chute', (-.72, .34, 1.62), (.86, -.55, 1.36), .46, .10, 'Machined_Steel', .012)
    for s in (-1, 1):
        o = V((.34, .94, 0)) * s * .25
        bar('Chute wall', V((-.72, .34, 1.72)) + o, V((.86, -.55, 1.46)) + o, .05, .22, 'Shell', .010)
    for _ in range(26):
        q = r.uniform(.05, .95)
        two.glow(V((-.72, .34, 1.70)).lerp(V((.86, -.55, 1.44)), q) + V((0, r.uniform(-.15, .15), .03)), .085, r, ('Ore_Rock', 'Ore_Slate'))
    # Biomass cell: hopper with straw, digester glass, generator.
    lathe('Digester foot', (.62, .85, .69), Z, [(0, .52), (.08, .55), (.20, .55), (.24, .46)], 'Graphite', 48)
    lathe('Digester', (.62, .85, .93), Z, [(0, .44), (1.05, .44)], 'Glass', 48)
    lathe('Culture', (.62, .85, .94), Z, [(0, .39), (.80, .39)], 'Bio', 44)
    for i in range(6):
        d = V((cos(i * tau / 6), sin(i * tau / 6), 0)) * .47
        kit.cyl('Digester rod', V((.62, .85, .9)) + d, V((.62, .85, 2.0)) + d, .018, 'Chrome', sides=10, bevel=0)
    lathe('Hopper', (.62, .85, 1.96), Z, [(0, .48), (.05, .50), (.12, .40), (.55, .62), (.62, .62), (.62, .55), (.30, .40)], 'Shell', 48)
    lathe('Hopper band', (.62, .85, 2.50), Z, [(0, .635), (.05, .635)], 'Accent', 48)
    for _ in range(60):
        q, t = .48 * r.random() ** .5, r.uniform(0, tau)
        o = V((.62 + q * cos(t), .85 + q * sin(t), 2.48 + r.uniform(0, .10)))
        d = V((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(0, .7))).normalized() * .13
        kit.cyl('Stalk', o - d, o + d, .016, r.choice(('Straw', 'Fodder', 'Straw')), sides=6, bevel=0)
    # Biomass from the belt: a screw tube lifts it from the inlet over the chute into the hopper.
    a, b = V((-.92, -.62, 1.95)), V((.50, .74, 3.02))
    kit.box('Feed box', (-.92, -.62, 1.98), (.50, .72, .52), 'Shell', .05)
    kit.cyl('Feed tube', a, b, .17, 'Shell', sides=36, bevel=0)
    d = (b - a).normalized()
    for q in (.22, .52, .82):
        lathe('Feed ring', a.lerp(b, q), d, [(0, .18), (.01, .205), (.07, .205), (.08, .18)], 'Accent' if q > .8 else 'Graphite', 36)
    lathe('Feed spout', (b.x + .06, b.y + .06, 2.66), Z, [(0, .15), (.06, .19), (.44, .19), (.50, .12)], 'Graphite', 36)
    servo(b + d * .12 + Z * .12, .13, .30)
    bar('Feed stay', (1.02, .62, 2.55), (.66, .74, 2.92), .06, .06, 'Graphite', .010)
    machine(1.38, .85, .42, .9, .9, cols=1)
    cable('Drive lead', [(1.2, .85, 1.62), (.6, 1.45, 2.2), (-.2, 1.2, 3.1), (-.75, 1.07, 2.75)], .035)
    name_plate('SCOUT MINER 42', (-.30, -1.18, 1.05), 1.65, .16, .30, .125)
    for x in (-.9, .3):
        bar('Sign stay', (x, -1.15, F), (x, -1.15, .92), .08, .08, 'Graphite', .010)
    work_light(-.95, .62, 3.36, .5)
    mast_light(-.50, .94, 3.62, .45)


T.scene(globals(), HERE, PORTS, ['Nahrung', 'Wohnmodul', 'Konsumgueter', 'Durchgangslager', 'Kleinminer'],
        {'Nahrung': food, 'Wohnmodul': housing, 'Konsumgueter': goods, 'Durchgangslager': buffer, 'Kleinminer': small_miner}, None)

if __name__ == '__main__':
    g.export(sys.argv[-1], PARTS, HERE)
