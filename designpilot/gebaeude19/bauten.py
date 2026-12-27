"""Second round, sixth group: aluminium plant, polymer plant, supply hub and cooling station. Conventions: ../schale.py."""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent)]
import schale as S
from schale import *

SHOW = []
MID = -.55
older = S.finishes


def finishes():
    older()
    M = kit.M
    M['Melt'] = base.lamp('Melt', (1.0, .36, .05), 1.5)
    M['Melt_Pale'] = base.lamp('Melt_Pale', (1.0, .66, .28), 1.9)
    M['Field'] = base.lamp('Field', (.16, .55, 1.0), 1.7)
    M['Hot_Thread'] = base.lamp('Hot_Thread', (1.0, .45, .10), 1.1)
    M['Warm_Thread'] = base.lamp('Warm_Thread', (.95, .72, .42), .55)
    M['Cool_Thread'] = base.lamp('Cool_Thread', (.28, .62, .80), .40)
    M['Sun_Foil'] = base.finish('Sun_Foil', (.012, .035, .11), .3, .22, 'plain', .0004, 0, .2)
    M['Tent_Light'] = base.lamp('Tent_Light', (1.0, .70, .36), .75)
    M['Food_Sign'] = base.lamp('Food_Sign', (.16, .75, .10), .9)


g.finishes = finishes

PORTS = {
    'Aluminium': dict(n=3, items=[(0, 0, 2, 'bauxite'), (2, 0, 2, 'coke')], out=[1], head=(3.2, 5.0, 2.85)),
    'Polymer': dict(n=3, out=[0], head=(4.2, 1.0, 2.65)),
    'Versorgung': dict(n=3, items=[(0, 0, 2, 'crate'), (1, 0, 2, 'crate'), (2, 0, 2, 'crate')], head=(4.4, 4.4, 2.85)),
    'Kuehlstation': dict(n=2, head=(2.7, 3.0, 2.65)),
}


# ---------------------------------------------------------------- aluminium plant: the melt floats inside a standing coil
def aluminium():
    """Nothing may touch pure melt: a coil as high as a house holds it in the air. Ore comes from the front, carbon from behind, ready metal drips into the moulds below."""
    p = PORTS['Aluminium']
    item_ports(p)
    c, R = V((0, .30, 6.75)), 3.72
    # Coil: copper core in ten shells, red clamps between them.
    torus('Coil core', c, Y, R, .66, 'Copper', 60, 12)
    for k in range(10):
        a = 36 * k - 90 + 18
        loft('Coil shell', Line(arc_points(c, R, a - 14.4, a + 14.4, X, Z, 12), Y), 0, 1, lambda s: (1.96, 1.56), 'Ceramic', .30, .05, 0, 7)
        loft('Coil channel', Line(arc_points(c, R + .80, a - 11, a + 11, X, Z, 12), Y), 0, 1, lambda s: (.62, .07), 'Graphite', .2, .01, 0, 7)
        for y in (-.99, .99):
            loft('Coil light', Line(arc_points(c + Y * y, R, a - 11, a + 11, X, Z, 12), Y), 0, 1, lambda s: (.05, .13), 'Field', .2, 0, 0, 7)
        loft('Coil face', Line(arc_points(c, R - .79, a - 12.5, a + 12.5, X, Z, 12), Y), 0, 1, lambda s: (1.02, .06), 'Field', .1, 0, 0, 7)
        b = radians(a + 18)
        d = V((cos(b), 0, sin(b)))
        if k != 9:                             # the lowest clamp gives way to the basin
            loft('Coil clamp', Line(arc_points(c, R, a + 18 - 2.1, a + 18 + 2.1, X, Z, 4), Y), 0, 1, lambda s: (2.16, 1.76), 'Accent', .30, .03, 0, 7)
    top = c + Z * (R + .90)                    # up here somebody checks the clamps
    kit.box('Coil platform', top, (2.6, 2.0, .16), 'Graphite', .03)
    railing([top + V((x, y, .08)) for x, y in ((-1.25, -.95), (0, -.95), (1.25, -.95), (1.25, 0), (1.25, .95), (0, .95), (-1.25, .95), (-1.25, 0))])
    # Cradle: two saddles that rise from the ground.
    socle((0, .3), 3.30, .34, 3, .24, 17)
    for s in (-1, 1):
        for y in (-1.25, 1.85):
            rib(curve([(s * 4.55, y * 1.18, G + .05), (s * 4.40, y, 2.5), (s * 3.75, y * .82 + .05, 4.15)]), (.62, .52), (.70, .52), Y, (.5,), (1,), bolts=False)
        a0 = 270 + s * 35
        loft('Saddle', Line(arc_points(c, R + 1.02, a0 - 17, a0 + 17, X, Z, 12), Y), 0, 1, lambda q: (2.7, .46), 'Graphite', .24, .04, 0, 6)
        bar('Saddle leg', V((s * 2.62, .3, G)), V((s * 2.62, .3, 2.72)), .56, 1.7, 'Graphite', .06, X)
    # The floating melt sways, small drops circle round it.
    def drop_():
        lathe('Float', c, Z, [(-1.16, .10), (-1.08, .44), (-.86, .80), (-.50, 1.08), (0, 1.20), (.46, 1.10), (.80, .84), (1.00, .48), (1.08, .10)], 'Melt', 36)
        lathe('Float skin', c + Z * .03, (.25, -.45, 1), [(.26, 1.185), (.52, 1.09), (.80, .86)], 'Melt_Pale', 32)
        lathe('Float skin', c - Z * .02, (-.35, .2, -1), [(.52, 1.09), (.74, .92), (.92, .66)], 'Melt_Pale', 32)
    spin_ = eased((0, 0, 0, 0, 0), (.25, 0, 0, .22, 90), (.5, 0, 0, 0, 180), (.75, 0, 0, -.20, 270), (1, 0, 0, 0, 360))
    bewegung.add(made(drop_), c, Z, spin_, 90)

    def satellites():
        for k, (r, z, q) in enumerate(((.24, .35, 1.86), (.17, -.30, 1.98), (.20, .05, 1.90))):
            b = radians(120 * k)
            lathe('Drop', c + V((cos(b) * q, sin(b) * q * 1, z)), Z, [(-r, r * .1), (-r * .7, r * .7), (0, r), (r * .7, r * .7), (r, r * .1)], 'Melt', 14)
    bewegung.add(made(satellites), c, Z, [(0, 0, 0, 0, 0), (1, 0, 0, 0, 360)], 70)
    # Basin on the coil below the melt, a spout leads forward.
    z = c.z - R + .84
    kit.box('Basin', (0, -.10, z + .24), (2.10, 2.9, .46), 'Graphite', .08)
    kit.box('Basin rim', (0, -.10, z + .49), (2.2, 3.0, .09), 'Ceramic', .03)
    kit.box('Basin melt', (0, -.10, z + .535), (1.84, 2.64, .02), 'Melt', 0)
    kit.box('Spout', (0, -1.72, z + .30), (.76, .60, .30), 'Accent', .05)
    kit.box('Spout melt', (0, -1.74, z + .462), (.46, .62, .03), 'Melt', 0)
    y = -2.02
    lathe('Metal stream', (0, y, 2.30), Z, [(0, .15), (z + .10 - 2.30, .11), (z + .46 - 2.30, .19)], 'Melt', 16)

    def fall():
        for q in range(3):
            lathe('Falling drop', c + V((0, -.1, -1.35 - q * .52)), Z, [(-.10, .02), (-.05, .08), (.03, .085), (.16, .01)], 'Melt_Pale', 10)
    bewegung.add(made(fall), c, Z, [(0, 0, 0, 0, 0), (1, 0, 0, -.52, 0)], 8)
    # Casting house under the coil and the line of ingots to the outlet.
    kit.box('Caster', (0, -1.42, 1.66), (1.80, 2.0, 1.30), 'Graphite', .07)
    panel((0, -2.43, 1.62), 1.50, .90, X, Z, 'Ceramic', cut=.12)
    kit.box('Caster top', (0, -1.60, 2.33), (1.50, 1.40, .08), 'Ceramic', .03)
    lathe('Caster funnel', (0, y, 2.32), Z, [(0, .28), (.10, .40), (.16, .40), (.17, .30), (.05, .18)], 'Accent', 28)
    kit.box('Caster window', (0, -2.482, 1.62), (.80, .02, .30), 'Melt', 0)
    table(.9, 4.92, MID, .84)

    def ingots(q):
        for i in range(3):
            kit.box('Ingot', V(q) + V((0, (i - 1) * .24, .09)), (.60, .20, .17), 'Aluminium', .03)
        kit.box('Ingot', V(q) + V((0, -.12, .26)), (.60, .20, .17), 'Aluminium', .03)
        kit.box('Ingot', V(q) + V((0, .12, .26)), (.60, .20, .17), 'Aluminium', .03)
    flow(ingots, (.42, MID, 1.29), (.79, 0, 0), 7)
    gate(2.72, MID, 'Melt', 1.98, 1.50, .60)
    # Ore: crusher in front, a steep conveyor carries it to the melt.
    y = -4.55
    table(-4.9, -3.30, y, .84)
    flow(lambda q: lumps(V(q) + Z * .12, ('Bauxite',), .17, (.22, .20), 5), (-5.36, y, 1.29), (.78, 0, 0), 4)
    kit.box('Crusher', (-2.72, y, 1.72), (1.30, 1.36, 1.86), 'Graphite', .07)
    for s in (-1, 1):
        panel((-2.72, y + s * .69, 1.78), 1.06, 1.40, X * -s, Z, 'Ceramic', cut=.12)
    kit.box('Crusher band', (-2.72, y, 2.44), (1.34, 1.40, .10), 'Accent', .01)
    climb((-2.62, y + .35, 2.66), (-2.02, -1.55, 5.62), .66, lambda q: lumps(q, ('Bauxite',), .14, (.17, .10), 4), 6, 34)
    kit.box('Feeder', (-1.98, -1.36, 5.72), (.80, .72, .62), 'Accent', .07)
    kit.box('Feeder cap', (-1.98, -1.36, 6.07), (.70, .62, .10), 'Ceramic', .03)
    bar('Feeder tongue', (-1.80, -1.10, 5.80), (-1.12, -.42, 6.28), .34, .16, 'Graphite', .03, Z)
    rib(curve([(-2.15, -2.75, G), (-2.18, -2.55, 3.0), (-2.05, -1.70, 5.3)]), (.36, .28), (.42, .32), X, (.55,), (1,), bolts=False)
    # Carbon: pressed into an electrode that reaches the melt from behind.
    y = 3.45
    table(-4.9, -3.30, y, .84)
    flow(lambda q: lumps(V(q) + Z * .12, ('Coal',), .17, (.22, .20), 5), (-5.36, y, 1.29), (.78, 0, 0), 4)
    kit.box('Press', (-2.62, y, 1.66), (1.50, 1.36, 1.76), 'Graphite', .07)
    for s in (-1, 1):
        panel((-2.62, y + s * .69, 1.70), 1.24, 1.30, X * -s, Z, 'Ceramic', cut=.12)
    kit.box('Press band', (-2.62, y, 2.34), (1.54, 1.40, .10), 'Accent', .01)
    climb((-2.20, y + .05, 2.52), (-.42, 4.05, 6.35), .60, lambda q: lumps(q, ('Coal',), .14, (.15, .10), 4), 6, 34)
    socle((0, 4.55), .72, .30, 3, .10, 11)
    rib(curve([(0, 4.55, G + .1), (0, 4.75, 3.4), (0, 4.35, 6.05)]), (.86, .74), (.62, .56), X, (.30, .70), (2,))
    kit.box('Electrode head', (0, 4.05, 6.75), (1.20, 1.10, 1.20), 'Graphite', .10)
    for s in (-1, 1):
        panel((s * .61, 4.05, 6.75), .84, .90, Y * s, Z, 'Ceramic', cut=.12)
    kit.box('Electrode band', (0, 3.62, 6.75), (1.26, .16, 1.26), 'Accent', .03)

    def electrode():
        kit.cyl('Electrode', c + Y * 1.55, V((0, 4.5, c.z)), .30, 'Coal', sides=24)
        lathe('Electrode tip', c + Y * 1.46, Y, [(0, .16), (.05, .27), (.30, .305), (.34, .302)], 'Melt', 24)
    bewegung.add(made(electrode), c, Z, there_and_back((0, -.22, 0), out=.55, hold=.70, back=.95), 140)
    # Current: three copper ropes climb from the cabinet to the coil.
    for i in range(3):
        o = V((i - 1, 0, 0)) * .26
        cable('Coil feed', curve([V((3.2, 4.85, 2.7)) + o, V((3.45, 4.1, 4.3)) + o, V((3.45, 2.2, 5.3)) + o * .8, V((3.05, 1.25, 5.0 + i * .16))]), .09, 'Copper')
    kit.box('Feed clamp', (3.10, 1.36, 5.16), (.95, .30, .72), 'Accent', .05)
    head_cabinet(p, 2.0, .62)


# ---------------------------------------------------------------- polymer plant: a harp of hot threads
def polymer():
    """The screw in the column presses hot polymer into the neck, threads run down from it and cool on the way; the slanting trough gathers them for the cutter."""
    p = PORTS['Polymer']
    item_ports(p)
    y = .60
    col = V((-4.30, y, 0))
    neck = curve([(-4.30, y, 9.55), (-3.30, y, 10.75), (-1.40, y, 10.55), (.60, y, 9.35), (2.60, y, 8.75), (4.55, y, 9.55)])
    low_ = [V((-3.75, y, 2.10)), V((4.60, y, 7.30))]
    # Column: glass barrel with the turning screw.
    socle((-4.05, y), 1.35, .40, 4, .18, 15)
    lathe('Melter', col + Z * (G + .30), Z, [(0, 1.05), (.08, 1.16), (1.05, 1.16), (1.25, .92), (1.38, .74)], 'Graphite', 44)
    lathe('Melter ring', col + Z * (G + .78), Z, [(0, 1.175), (.14, 1.175)], 'Accent', 44)
    lathe('Melter light', col + Z * (G + 1.08), Z, [(0, 1.17), (.07, 1.17)], 'Hot_Thread', 44)
    z0, z1 = G + 1.60, 9.30
    lathe('Barrel melt', col + Z * z0, Z, [(0, .24), (z1 - z0, .24)], 'Hot_Thread', 20)
    lathe('Barrel glass', col + Z * z0, Z, [(0, .66), (z1 - z0, .66)], 'Glass', 32)
    for k in range(4):
        z = z0 + (z1 - z0) * k / 3
        lathe('Barrel band', col + Z * (z - .20), Z, [(0, .66), (.05, .82), (.35, .82), (.40, .66)], 'Accent' if k in (1, 2) else 'Graphite', 36)
    for a in (90, 180, 270):                   # three ribs carry the barrel, the front right stays open
        d = V((cos(radians(a)), sin(radians(a)), 0))
        rib([col + d * .88 + Z * (z0 - .15), col + d * .88 + Z * (z1 + .1)], (.40, .36), (.26, .24), Z.cross(d), (.33, .66), (1, 2), bolts=False)
    bewegung.add(made(flight, col + Z * z0, col + Z * z1, .10, .56, 9, 'Machined_Steel', .05, 14), col, Z, [(0, 0, 0, 0, 0), (1, 0, 0, 0, 360)], 22)
    lathe('Barrel motor', col + Z * (z1 + .1), Z, [(0, .70), (.10, .84), (.60, .84), (.74, .60), (1.30, .52), (1.40, .30)], 'Ceramic', 36)
    lathe('Motor band', col + Z * (z1 + .40), Z, [(0, .855), (.14, .855)], 'Accent', 36)
    ring_walk(col, 1.02, 9.10, .72, 38, 322)
    ladder((col.x - 1.04, y, 0), -X, G + 1.40, 8.40)
    # Neck and trough.
    rib(neck, (1.10, .92), (1.02, .74), Y, (.20, .47, .74), (1, 3), bolts=False)
    line = Line(neck, Y)
    trough = Line(low_, Y)
    loft('Trough', trough, 0, 1, lambda s: (1.60, .44), 'Graphite', .24, .04)
    e = (low_[1] - low_[0]).normalized()
    up = V((-e.z, 0, e.x))
    for s in (-1, 1):
        for k in range(5):
            a = low_[0].lerp(low_[1], k / 5 + .008)
            b = low_[0].lerp(low_[1], (k + 1) / 5 - .008)
            bar('Trough wall', a + Y * s * .82 + up * .16, b + Y * s * .82 + up * .16, .62, .12, 'Ceramic', .03, up)
        bar('Trough light', low_[0] + Y * s * .89 + up * .12, low_[1] + Y * s * .89 + up * .12, .06, .02, 'Cool_Thread', 0, up)
    # Threads: hot at the nozzle, cool in the trough.
    count, threads = 12, []
    for i in range(count):
        x = -3.25 + i * .60
        k = min(range(len(neck)), key=lambda j: abs(neck[j].x - x) + (9 if j < 3 else 0))
        top_ = neck[k].z - .48
        s = (x - low_[0].x) / (low_[1].x - low_[0].x)
        end = low_[0].lerp(low_[1], s).z + .26
        lathe('Nozzle', (x, y, top_ + .12), -Z, [(0, .24), (.05, .27), (.22, .27), (.34, .13)], 'Accent', 20)
        a, b = top_ - (top_ - end) * .30, top_ - (top_ - end) * .62
        for h0, h1, r, mat in ((top_, a, .085, 'Hot_Thread'), (a, b, .075, 'Warm_Thread'), (b, end - .2, .065, 'Cool_Thread')):
            kit.cyl('Thread', (x, y, h1), (x, y, h0), r, mat, sides=10, bevel=0)
        threads.append((x, top_, end))

    def beads():                               # thick places run down, every one takes the place of the next
        for i, (x, t, b) in enumerate(threads):
            z = t - .46 - (i * .37) % 1.0
            while z - 1.0 > b + .02:
                hot = (t - z) / (t - b)
                lathe('Bead', (x, y, z - .5), Z, [(-.17, .06), (-.08, .125), (.05, .13), (.17, .06)], 'Hot_Thread' if hot < .3 else 'Warm_Thread' if hot < .6 else 'Cool_Thread', 10)
                z -= 1.0
    bewegung.add(made(beads), (0, y, 5), Z, [(0, 0, 0, 0, 0), (1, 0, 0, -1.0, 0)], 16)
    # Two legs under the high end of the trough; the neck comes down onto it.
    rib(curve([(4.55, y, 9.55), (5.15, y, 8.75), (4.75, y, 7.35)]), (.92, 1.05), (.74, .60), Y, (), (), bolts=False)
    for s in (-1, 1):
        socle((3.95, y + s * 2.25), .60, .34, 3, .10, 9)
        rib(curve([(3.95, y + s * 2.25, G + .1), (4.05, y + s * 1.95, 3.4), (4.25, y + s * .62, 6.75)]), (.62, .42), (.62, .46), X, (.30, .66), (1,))
    # Water spray over the lower half: a cooling comb behind the threads.
    for k in range(3):
        z = 4.3 + k * 1.15
        x1 = low_[0].x + (z - low_[0].z) / (low_[1].z - low_[0].z) * (low_[1].x - low_[0].x) - .5
        kit.cyl('Cooling bar', (-3.5, y + .78, z), (x1, y + .78, z), .07, 'Machined_Steel', sides=14)
        n = max(2, round((x1 + 3.5) / .6))
        for j in range(n):
            lathe('Spray', (-3.3 + j * .6, y + .74, z), (0, -1, -.15), [(0, .05), (.10, .09), (.13, .05)], 'Cool_Thread', 10)
    # The strand leaves the trough and runs to the cutter in front.
    kit.box('Deflector', (-3.55, y - .15, 1.95), (1.20, 1.70, .80), 'Graphite', .08)
    kit.cyl('Deflector roll', (-3.98, y - 1.14, 2.02), (-3.00, y - 1.14, 2.02), .24, 'Accent', sides=24)
    for j in range(6):
        cable('Strand', curve([(-3.86 + j * .15, y - 1.0, 2.26), (-3.84 + j * .15, -1.9, 2.20), (-3.40 + j * .13, -3.3, 2.10), (-3.10 + j * .13, -3.95, 2.0)]), .045, 'Cool_Thread')
    for q in (-1.55, -2.75):
        kit.cyl('Strand roll', (-4.0 + (-1.55 - q) * .30, q, 2.02), (-2.75 + (-1.55 - q) * .30, q, 2.02), .11, 'Machined_Steel', sides=18)
        for s in (-1, 1):
            x = -3.375 + (-1.55 - q) * .30 + s * .66
            bar('Strand post', (x, q, G), (x, q, 2.12), .12, .16, 'Graphite', .02, X)
    yy = -4.55
    kit.box('Cutter', (-2.75, yy, 1.72), (1.50, 1.42, 1.90), 'Graphite', .08)
    panel((-2.75, yy - .72, 1.30), 1.24, .72, X, Z, 'Ceramic', cut=.12)
    panel((-2.75, yy, 2.68), 1.30, 1.24, X, Y, 'Ceramic', cut=.12)
    o = V((-2.75, yy - .76, 2.12))
    lathe('Knife well', o, -Y, [(0, .50), (.05, .54), (.10, .50)], 'Black_Iron', 32)

    def knives():
        lathe('Knife hub', o - Y * .10, -Y, [(0, .16), (.10, .16), (.13, .08)], 'Accent', 24)
        for j in range(5):
            b = tau * j / 5
            d = V((cos(b), 0, sin(b)))
            kit.box('Knife', o - Y * .14 + d * .28, (.38, .03, .14), 'Machined_Steel', .005, (d, Y, d.cross(Y)))
    bewegung.add(made(knives), o, Y, [(0, 0, 0, 0, 0), (1, 0, 0, 0, 360)], 10)
    table(-2.0, 4.92, yy, .84)
    flow(lambda q: tray(q, 'Pellet', .66, .66), (-2.46, yy, 1.29), (.84, 0, 0), 10)
    gate(1.10, yy, 'Cool_Thread', 1.98, 1.50, .60)
    # Oil in on the left, heavy residue leaves at the back right.
    pipe_in(3, 1, 'Amber', (-5.35, -.55, PORT), (-4.9, -.05, PORT), end=False)
    T.run('Residue pipe', [(-3.6, 1.35, 1.42), (-2.9, 3.1, PORT), (-1.8, 3.45, PORT)], .20, ends=(False, False))      # single pieces, so that the far model can stand in for each
    T.run('Residue pipe', [(-1.8, 3.45, PORT), (.35, 3.45, PORT)], .20, ends=(False, False))
    pipe_out(3, 2, 'Residue', (.35, 3.45, PORT), start=False)
    lathe('Residue tank', (.35, 3.45, G + .1), Z, [(0, .80), (.08, .90), (1.90, .90), (2.10, .74), (2.24, .30)], 'Ceramic', 40)
    lathe('Residue band', (.35, 3.45, G + 1.40), Z, [(0, .915), (.12, .915)], 'Accent', 40)
    head_cabinet(p, 1.9, .60)


# ---------------------------------------------------------------- supply hub: three tents over one market
def hub():
    """First thing settlers put up together: tents on masts. Below them the market, above them the couriers."""
    p = PORTS['Versorgung']
    item_ports(p)
    tents = [((-1.45, 1.05), 3.95, 3.45, 9.9, 12, 3), ((2.35, -1.95), 3.20, 3.05, 7.7, 10, 6), ((2.15, 2.20), 2.55, 2.75, 6.1, 9, 1)]      # last number: first of the gores with sun foil
    for (x, y), R, z0, z1, n, sun in tents:
        c = V((x, y, 0))
        h = z1 - z0
        shape = [(R, z0), (R * .80, z0 + h * .075), (R * .58, z0 + h * .20), (R * .38, z0 + h * .40), (R * .22, z0 + h * .66), (R * .12, z0 + h * .95)]
        for k in range(n):
            foil_ = (k - sun) % n < n // 3
            petals(c, shape, 1, 'Ceramic', .07, .07, 360 / n * k, 360 / n * (k + 1), 3, 'Tent')
            if foil_:                          # three cells on every gore that looks at the sun, they feed the market
                for i in range(3):
                    (r0, h0), (r1, h1) = shape[i], shape[i + 1]
                    cut = lambda f, r0=r0, h0=h0, r1=r1, h1=h1: (r0 + (r1 - r0) * f + .035, h0 + (h1 - h0) * f + .03)
                    petals(c, [cut(.08), cut(.92)], 1, 'Sun_Foil', .34 - .06 * i, .03, 360 / n * k, 360 / n * (k + 1), 3, 'Sun foil')
        petals(c, [(r - .09, z - .02) for r, z in shape[:5]], n, 'Tent_Light', .34, .02, 0, 360, 2, 'Tent lining')
        socle(c, .62, .30, 3, .10, 9)
        lathe('Tent mast', c + Z * (G + .2), Z, [(0, .30), (.10, .34), (.40, .26), (z1 - G + .55, .15), (z1 - G + .60, .10)], 'Graphite', 24)
        lathe('Mast collar', c + Z * (z1 - h * .08), Z, [(0, R * .12 + .06), (.06, R * .12 + .14), (.24, R * .12 + .14), (.30, R * .12)], 'Accent', 28)
        lathe('Mast tip', c + Z * (z1 + .72), Z, [(0, .12), (.06, .20), (.14, .20), (.22, .05), (.95, .03)], 'Graphite', 16)
        lathe('Mast light', c + Z * (z1 + .80), Z, [(0, .205), (.05, .205)], 'Status', 16)
        for k in range(n):                     # hem with poles; ropes hold the tent to the ground
            a = radians(360 / n * k)
            d = V((cos(a), sin(a), 0))
            e = c + d * R + Z * z0
            lathe('Hem knob', e - Z * .08, Z, [(0, .06), (.05, .10), (.14, .10), (.18, .05)], 'Graphite', 12)
            f = c + d * (R + .42)
            inside = any((V((*q, 0)) - f).length < r + .3 for q, r, *_ in tents if q != (x, y))
            if inside or abs(f.x) > 5.7 or f.y > 5.2 or f.y < -6.1 or k % 2 or (f.x < -3.2 and min(abs(f.y - v) for v in (-4.55, -.55, 3.45)) < .95):
                continue
            bar('Hem pole', c + d * (R - .05) + Z * (z0 - .02), f + Z * G, .12, .12, 'Ceramic', .02, Z.cross(d))
            kit.box('Pole foot', f + Z * (G + .06), (.34, .34, .20), 'Accent', .04, (d, Z.cross(d), Z))
    # Round market under the large tent.
    c = V((tents[0][0][0], tents[0][0][1], 0))
    socle((.6, .2), 4.3, .16, 2, .22, 19)
    fl = G + .17
    lathe('Counter', c + Z * fl, Z, [(0, 1.78), (.06, 1.86), (.80, 1.86), (.86, 1.96), (.96, 1.96), (.98, 1.4)], 'Ceramic', 40)
    lathe('Counter light', c + Z * (fl + .74), Z, [(0, 1.87), (.05, 1.87)], 'Tent_Light', 40)
    lathe('Counter foot', c + Z * fl, Z, [(0, 1.90), (.12, 1.90)], 'Accent', 40)
    lathe('Store', c + Z * (fl + .9), Z, [(0, .86), (1.7, .86), (1.8, .70)], 'Graphite', 28)
    for k in range(10):
        a = radians(36 * k + 10)
        d = V((cos(a), sin(a), 0))
        q = c + d * 1.42 + Z * (fl + .98)
        ax = (Z.cross(d), d, Z)
        if k % 3 == 0:                         # vegetables, crates and water in turn
            kit.box('Bed', q + Z * .09, (.62, .46, .18), 'Graphite', .02, ax)
            for j in range(3):
                plant(q + Z.cross(d) * (j - 1) * .19 + Z * .17, .22, 'Leaf' if j % 2 else 'Salad')
        elif k % 3 == 1:
            cargo(q, (.56, .48, .42), 'Accent' if k % 2 else 'Ceramic')
        else:
            for j in range(3):
                lathe('Water bottle', q + Z.cross(d) * (j - 1) * .20, Z, [(0, .08), (.02, .09), (.30, .09), (.38, .04), (.44, .04)], 'Pool', 12)
        kit.box('Store light', c + d * .87 + Z * (fl + 1.9), (.30, .03, .50), 'Tent_Light', 0, ax)
    # Two smaller stalls below the other tents.
    for (x, y), a0 in (((2.35, -1.95), 0), ((2.15, 2.20), 40)):
        for k in range(4):
            a = radians(a0 + 90 * k)
            d = V((cos(a), sin(a), 0))
            q = V((x, y, fl)) + d * 1.35
            ax = (Z.cross(d), d, Z)
            kit.box('Stall', q + Z * .42, (1.20, .62, .84), 'Ceramic', .05, ax)
            kit.box('Stall band', q + Z * .60, (1.22, .64, .08), 'Accent', .01, ax)
            for j in range(3):
                e = q + Z.cross(d) * (j - 1) * .36 + Z * .84
                if (k + j) % 2:
                    cargo(e, (.30, .40, .28), 'Accent' if j else 'Ceramic')
                else:
                    plant(e, .24, 'Salad' if j else 'Leaf')
    # Crates roll in on three lanes and vanish in the lockers of the market.
    for y, x1 in ((-4.55, .10), (-.55, -3.55), (3.45, -3.55)):
        n = round((x1 + 5.3) / .82) + 1
        table(-4.9, x1 - .3, y, .84)
        kit.box('Locker', (x1 + .35, y, 1.70), (1.20, 1.20, 1.86), 'Graphite', .08)
        for s in (-1, 1):
            panel((x1 + .35, y + s * .61, 1.72), .94, 1.40, X * -s, Z, 'Ceramic', cut=.12)
        kit.ring('Locker mouth', (x1 - .27, y, 1.72), kit.cutrect(1.06, .96, .12), kit.cutrect(.84, .76, .08), .10, 'Accent', Y, Z, .02)
        kit.box('Locker dark', (x1 - .235, y, 1.72), (.04, .84, .76), 'Black_Iron', 0)
        flow(lambda q: cargo(q, (.60, .60, .50), 'Accent' if y == -.55 else 'Ceramic'), (x1 + .10 - (n - 1) * .82, y, 1.29), (.82, 0, 0), n)
    # Stock boards in front: food, water, goods.
    for of, mat in enumerate(('Food_Sign', 'Pool', 'Amber')):
        x, y = 1.75 + of * 1.02, -5.62
        kit.box('Board foot', (x, y, G + .08), (.86, .46, .22), 'Cast', .04)
        kit.box('Board', (x, y, 1.98), (.80, .22, 2.24), 'Ceramic', .06)
        kit.box('Board field', (x, y - .113, 1.78), (.62, .02, 1.56), 'Black_Iron', 0)
        kit.box('Board sign', (x, y - .122, 2.82), (.48, .02, .24), mat, 0)
        for i in range(4):
            SHOW.append(dict(at=(x, y - .135, 1.18 + i * .39), w=.50, h=.28, of=of, grow=None, **{'from': i / 4, 'to': (i + 1) / 4}))
    # Couriers circle above the masts.
    m = V((.35, -.45, 0))

    def drones():
        for s, z in ((1, 8.55), (-1, 9.35)):
            q = m + V((s * 4.55, 0, z))
            slab(q, .74, 1.10, .26, .16, 'Ceramic', .04, 'Drone')
            kit.box('Drone belly', q - Z * .19, (.50, .74, .16), 'Graphite', .03)
            kit.box('Drone eye', q + V((0, s * .56, .02)), (.36, .03, .10), 'Cyan', 0)
            cargo(q - Z * .82, (.52, .52, .46), 'Accent')
            for sx in (-1, 1):
                for sy in (-1, 1):
                    e = q + V((sx * .66, sy * .66, .10))
                    bar('Drone arm', q + V((sx * .24, sy * .34, .02)), e, .10, .08, 'Graphite', .01, Z)
                    kit.ring('Rotor guard', e + Z * .06, g.circle(.42, 24), g.circle(.36, 24), .09, 'Accent' if sy * s > 0 else 'Graphite', X, Y, .01)
                    for j in range(2):
                        b = radians(35 + 90 * j)
                        d = V((cos(b), sin(b), 0))
                        kit.box('Rotor', e + Z * .07, (.70, .07, .02), 'Machined_Steel', 0, (d, Z.cross(d), Z))
    bewegung.add(made(drones), m, Z, [(0, 0, 0, 0, 0), (1, 0, 0, 0, 360)], 150)
    # Water enters at the rear and rises into a clear column.
    pipe_in(3, 2, 'Pool', (0, 5.0, PORT), side=1, v=1, end=True)
    q = V((0, 4.40, 0))
    lathe('Water foot', q + Z * G, Z, [(0, .62), (.08, .70), (.60, .70), (.70, .56)], 'Graphite', 32)
    lathe('Water column', q + Z * (G + .70), Z, [(0, .46), (1.7, .46)], 'Pool', 28)
    lathe('Water glass', q + Z * (G + .68), Z, [(0, .54), (1.76, .54)], 'Glass', 28)
    lathe('Water cap', q + Z * (G + 2.44), Z, [(0, .56), (.06, .64), (.22, .64), (.34, .36)], 'Accent', 32)
    head_cabinet(p, 1.8, .60)


# ---------------------------------------------------------------- cooling station: a wheel of radiator feathers
def cooling():
    """The air is thin, so heat leaves through surface: two rows of feathers spread from one hub. They close and open again, that throws the warm air off."""
    p = PORTS['Kuehlstation']
    c = V((0, .15, 2.95))
    socle((0, .15), 1.75, .46, 4, .24, 15)
    # Hub: a lying drum with a glowing face.
    for s in (-1, 1):
        rib(curve([(s * 1.55, .15, G + .1), (s * 1.42, .15, 1.9), (s * .80, .15, 2.65)]), (.86, .70), (.60, .52), Y, (.5,), (1,), bolts=False)
    kit.box('Hub foot', (0, .15, 1.55), (1.7, 1.5, 1.4), 'Graphite', .10)
    lathe('Hub', c - Y * 1.0, Y, [(0, .92), (.08, 1.04), (1.92, 1.04), (2.0, .92)], 'Graphite', 48)
    lathe('Hub band', c - Y * .12, Y, [(0, 1.06), (.05, 1.13), (.19, 1.13), (.24, 1.06)], 'Accent', 48)
    for s in (-1, 1):
        lathe('Hub face', c + Y * s, Y * s, [(0, .92), (.05, .86), (.08, .84), (.09, .1)], 'Ceramic', 44)
        lathe('Hub eye', c + Y * s * 1.08, Y * s, [(0, .62), (.05, .60), (.06, .1)], 'Pool', 40)

        def rotor():
            lathe('Pump hub', c + Y * s * 1.13, Y * s, [(0, .16), (.14, .16), (.18, .08)], 'Accent', 24)
            for j in range(3):
                b = radians(120 * j)
                d = V((cos(b), 0, sin(b)))
                kit.box('Pump blade', c + Y * s * 1.20 + d * .35, (.52, .05, .15), 'Ceramic', .02, (d, Y, d.cross(Y)))
        bewegung.add(made(rotor), c + Y * s, Y, [(0, 0, 0, 0, 0), (1, 0, 0, 0, 360)], 30)
    # Feathers: long ones lean back, short ones forward.
    def feather(a, r0, r1, lean, wide, eye, red, step):
        b = radians(a)
        d = V((cos(b), 0, sin(b)))
        side = V((-sin(b), 0, cos(b)))
        p0, p1 = c + d * r0 + Y * (lean * .30 + step), c + d * r1 + Y * (lean + step)      # neighbours lie one behind the other, so that they can close
        line = Line([p0, p1], side)
        L = line.length
        width = lambda s: .24 + (wide - .24) * s ** .8
        loft('Feather core', line, 0, 1, lambda s: (width(s) * .86, .07), 'Graphite', .2, .01, 0, 30)
        for q in (-1, 1):                      # white edges
            path = [line(i / 6)[0] + side * q * width(i / 6) / 2 for i in range(7)]
            loft('Feather edge', Line(path, side), 0, 1, lambda s: (.10, .17), 'Accent' if red else 'Ceramic', .3, .02, 0, 30)
        for q in (-1, 1):                      # coolant line on both faces
            strip(line, .02, .97, 0, q * .055, 'Pool', .085, .045)
        n = round(L / .27)
        t = (p1 - p0).normalized()
        nn = t.cross(side)
        for i in range(1, n):
            s = i / n
            kit.box('Feather fin', line(s)[0], (width(s) * .80, .05, .17), 'Machined_Steel', 0, (side, t, nn))
        o = p1 + t * (eye * .62)
        kit.ring('Eye ring', o, g.circle(eye, 28), g.circle(eye * .76, 28), .24, 'Ceramic' if red else 'Accent', side, t, .03)
        lathe('Eye glass', o - Y * .02, Y, [(0, eye * .78), (.04, eye * .78)], 'Pool', 24)

        lathe('Eye hub', o - Y * .10, Y, [(0, eye * .10), (.02, eye * .30), (.18, eye * .30), (.20, eye * .10)], 'Graphite', 14)

    def fold(objects, a, part):                # the outer ones go first and furthest, all of them settle a little too far
        turn = (90 - a) * part
        late = .06 * (1 - abs(90 - a) / 76)
        bewegung.add(objects, c, -Y, eased((0, 0, 0, 0, 0), (.22 + late, 0, 0, 0, 0), (.44 + late, 0, 0, 0, turn), (.54, 0, 0, 0, turn), (.80 - late, 0, 0, 0, -.05 * turn), (.88, 0, 0, 0, 0), (1, 0, 0, 0, 0)), 150)
    for i in range(9):
        a = 14 + 19 * i
        f = made(lambda: feather(a, 1.02, 2.75 + 2.88 * sin(radians(a)) ** 1.25, .85, .98, .40, i in (0, 4, 8), .13 * (-1) ** i))
        if i != 4:
            fold(f, a, .52)
    for i in range(8):
        a = 23.5 + 19 * i
        fold(made(lambda: feather(a, 1.02, 2.25 + 1.05 * sin(radians(a)), -.95, .60, .26, False, .13 * (-1) ** i)), a, .46)
    ladder((0, 1.19, 0), Y, G + .30, 3.85)
    # Water: in at the front left, two pumps, up into the hub.
    pipe_in(2, 0, 'Pool', (-3.0, -2.55, PORT), end=True)
    o = V((-2.95, -2.55, PORT))
    lathe('Pump', o, X, [(0, .42), (.06, .50), (.60, .50), (.66, .38)], 'Accent', 36)
    lathe('Pump motor', o + X * .33 + Z * .40, Z, [(0, .26), (.05, .30), (.56, .30), (.62, .18)], 'Graphite', 28)
    run('Riser', [o + X * .6, (-1.1, -2.45, PORT), (-.35, -1.9, 1.75), (-.10, -.75, 2.1)], .24, ends=(False, False))
    ring_mark((-1.55, -2.50, PORT), X, .24, 'Pool')
    head_cabinet(p, 1.5, .60)


PARTS = {'Aluminium': aluminium, 'Polymer': polymer, 'Versorgung': hub, 'Kuehlstation': cooling}
