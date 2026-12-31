"""Second round, eighth group: water pump, generator and drilling tower. Conventions: ../schale.py."""
import sys
from math import pi
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent)]
import schale as S
from schale import *

SHOW = []
PORTS = {'Pumpe': dict(n=1, head=(-.72, .857, 5.77)), 'Generator': dict(n=1, items=[(0, 0, 2, 'biomass')], head=(.24, .65, 3.505)), 'Bohrturm': dict(n=1, out=[0], head=(-.70, -.70, G + 4.67))}
MID = -.55
older = S.finishes


def finishes():
    older()
    kit.M['Culture_Light'] = base.lamp('Culture_Light', (.26, .80, .10), .75)
    kit.M['River_Glass'] = base.finish('River_Glass', (.035, .19, .31), 0, .10, 'plain', .0002, 0, .15)


g.finishes = finishes
BED = G                                         # the game puts the pump on the river bed, up to 1.4 m under water


# ---------------------------------------------------------------- water pump: a spiral of glass screws the river up into the tank
def spiral():
    """The lower end lies under water. Every turn scoops one mouthful, and it climbs the spiral in plain sight until it falls into the tank."""
    y = -.42
    a, b = V((-1.22, y, BED + .52)), V((.56, y, BED + 3.62))
    u, length = (b - a).normalized(), (b - a).length
    e1 = Y.cross(u).normalized()               # e1, e2 and the axis are right-handed; the lowest place of a turn lies at -e1 or e1
    e2 = u.cross(e1)
    r, turns = .60, 4
    pitch = length / turns
    at_ = lambda q: a + u * (pitch * q / tau) + (e1 * cos(q) + e2 * sin(q)) * r
    low = 0 if e1.z < 0 else pi

    def screw():
        n = 20 * turns
        tube = Line([at_(tau * turns * i / n) for i in range(n + 1)], u)
        for i in range(3 * turns):             # in pieces, so that the far model can stand in for each
            loft('Spiral tube', tube, i / (3 * turns), (i + 1) / (3 * turns), lambda s: (.42, .42), 'River_Glass', .30, 0, 0, 15)
        k = 3 * turns
        for i in range(k + 1):                 # clamps hold the tube on the shaft
            p, t, side, m = tube(i / k)
            loft('Spiral clamp', tube, max(0, i / k - .010), min(1, i / k + .010), lambda s: (.52, .52), 'Accent' if i % 3 == 0 else 'Ceramic', .30, .02, 0, 30)
            c = a + u * (pitch * turns * i / k)
            bar('Spiral arm', c, c.lerp(p, .70), .08, .10, 'Graphite', .01, u)
        kit.cyl('Shaft', a - u * .30, b + u * .20, .12, 'Machined_Steel', sides=20)
        lathe('Scoop', at_(0) - tube(0)[1] * .16, tube(0)[1], [(0, .29), (.03, .32), (.18, .25), (.18, .18), (.04, .26), (0, .29)], 'Accent', 20)
    bewegung.add(made(screw), a, u, [(0, 0, 0, 0, 0), (1, 0, 0, 0, -360)], 48)
    for i in range(turns):                     # one mouthful of water in every turn
        q0 = low + tau * i
        lump_ = made(lambda: loft('Mouthful', Line([at_(q0 + radians(w)) for w in range(-66, 67, 12)], u), 0, 1, lambda s: (.455, .455), 'Pool', .30, .04, 0, 20))
        bewegung.add(lump_, at_(q0), Z, [(0, 0, 0, 0, 0), (1, *(u * pitch), 0)], 48, ('mouthful',))

    # Head drum: motor ring round the upper end, the water falls out of it into the tank.
    f = b - u * .52
    lathe('Head drum', f, u, [(0, .80), (.04, .90), (.56, .90), (.62, .84)], 'Graphite', 44)
    lathe('Head cap', f + u * .62, u, [(0, .86), (.05, .86), (.22, .50), (.28, .34)], 'Ceramic', 40)
    lathe('Head hub', f + u * .84, u, [(0, .40), (.06, .40), (.20, .26), (.22, .10)], 'Accent', 28)
    lathe('Head mouth', f - u * .10, u, [(0, .82), (.02, .98), (.16, .98), (.18, .82), (0, .82)], 'Accent', 44)
    for i in range(9):
        w = tau * i / 9
        d = e1 * cos(w) + e2 * sin(w)
        kit.box('Head plate', f + d * .925 + u * .36, (.54, .36, .09), 'Ceramic', .03, (u.cross(d), u, d))
    lathe('Motor light', f + u * .585, u, [(0, .905), (.04, .895)], 'Status', 44)
    # Tank under the head.
    x = 1.10
    lathe('Tank floor', (x, y, BED + 1.36), Z, [(0, .20), (.02, .50), (.10, .60), (.18, .60)], 'Graphite', 36)
    lathe('Tank glass', (x, y, BED + 1.54), Z, [(0, .56), (1.16, .56)], 'Glass', 36)
    lathe('Tank water', (x, y, BED + 1.55), Z, [(0, .50), (.86, .50), (.87, .10)], 'Pool', 32)
    lathe('Tank lid', (x, y, BED + 2.68), Z, [(0, .60), (.10, .62), (.22, .56), (.34, .34)], 'Ceramic', 36)
    lathe('Tank belt', (x, y, BED + 2.66), Z, [(0, .57), (.01, .65), (.09, .65), (.10, .57)], 'Accent', 36)
    for i in range(6):
        w = tau * (i + .5) / 6
        kit.box('Tank stave', (x + cos(w) * .585, y + sin(w) * .585, BED + 2.10), (.05, .09, 1.18), 'Graphite', .01, (V((cos(w), sin(w), 0)), V((-sin(w), cos(w), 0)), Z))
    bar('Fall pipe', (x - .02, y, BED + 2.90), (x - .22, y, BED + 3.30), .46, .46, 'Ceramic', .08, Y)
    pipe_out(1, 0, 'Pool', (x, y, BED + 1.42), (x, -.55, PORT), gate=False)

    # Legs on wide shoes; the one behind reaches over and carries the overhead line.
    def shoe(p, r_=.30):
        lathe('Pile shoe', V((p[0], p[1], BED - .03)), Z, [(0, r_), (.09, r_), (.24, r_ * .52)], 'Graphite', 26)
    for s in (-1, 1):
        q = V((1.52, y + s * .98, BED))
        rib([q, (1.30, y + s * .82, BED + 1.7), (.78, y + s * .72, BED + 3.05)], (.26, .24), (.30, .24), Y, (.45,), bolts=False)
        shoe(q)
        bar('Tank arm', (x, y + s * .56, BED + 1.46), (1.33, y + s * .84, BED + 1.46), .16, .14, 'Graphite', .02)
    hx, hy, z = PORTS['Pumpe']['head']
    spine = [(.40, 1.05, BED + .05), (.46, 1.08, 1.9), (.36, 1.02, 3.4), (-.02, .94, 4.70), (-.48, .87, 5.34), (hx, hy, z - .10)]
    rib(curve(spine), (.44, .30), (.38, .26), Y, (.30, .62, .93), (3,), bolts=False)
    shoe((.40, 1.03), .36)
    kit.box('Line plate', (hx, hy, z - .05), (.42, 1.06, .16), 'Graphite', .04)
    g.line_head(hx, hy, z)
    bar('Head yoke', (.38, 1.02, BED + 3.22), (.38, y + .80, BED + 3.22), .34, .30, 'Accent', .05, Z)
    # Lower bearing on the bed, a cage keeps stones out.
    q = a - u * .30
    lathe('Lower bearing', q - u * .10, u, [(0, .16), (.03, .24), (.18, .24), (.22, .16)], 'Accent', 28)
    for s in (-1, 1):
        bar('Bearing leg', q, (q.x + .10, y + s * .80, BED + .06), .13, .15, 'Graphite', .02)
        shoe((q.x + .10, y + s * .82), .22)
    bar('Cradle beam', (q.x + .10, y + .92, BED + .16), (.52, y + .92, BED + 2.70), .16, .14, 'Graphite', .02)
    ladder((x, y - .60, 0), -Y, BED + .15, BED + 2.60, .38)


# ---------------------------------------------------------------- generator: a wheel of fermenting chambers that is its own dynamo
def ferment():
    """Every step one bale goes into the next chamber. Gas from the chambers runs down the spokes to the hub, and the rim turns between copper coils."""
    p = PORTS['Generator']
    item_ports(p)
    c = V((.36, MID, G + 2.26))
    R, n = 1.52, 8

    def wheel():
        for s in (-1, 1):
            kit.ring('Wheel rim', c + Y * s * .46, g.circle(R, 48), g.circle(R - .17, 48), .12, 'Ceramic', X, Z, .03)
            kit.ring('Wheel seam', c + Y * s * .53, g.circle(R - .05, 48), g.circle(R - .11, 48), .03, 'Copper', X, Z, 0)
        for i in range(2 * n):                 # magnets between the rims
            w = tau * i / (2 * n)
            d = V((cos(w), 0, sin(w)))
            kit.box('Rim magnet', c + d * (R - .05), (.12, .80, .22), 'Accent' if i % 2 else 'Machined_Steel', .02, (d, Y, d.cross(Y)))
        for i in range(n):
            w = tau * (i + .5) / n
            d, t = V((cos(w), 0, sin(w))), V((-sin(w), 0, cos(w)))
            m = c + d * 1.02
            kit.box('Chamber floor', c + d * 1.34, (.06, .78, .70), 'Graphite', .02, (d, Y, t))
            kit.box('Chamber glass', m, (.58, .74, .60), 'Glass', .06, (d, Y, t))
            for s in (-1, 1):
                kit.ring('Chamber frame', m + Y * s * .38, kit.cutrect(.68, .72, .14), kit.cutrect(.54, .58, .10), .06, 'Graphite', d, t, .01)
            r = kit.RNG
            for k in range(6):
                q = m + d * r.uniform(-.08, .18) + t * r.uniform(-.16, .16) + Y * r.uniform(-.24, .24)
                lump(q, r.uniform(.15, .21), ('Leaf', 'Leaf', 'Straw')[k % 3], 'Greens')
            for s in (-1, 1):
                plant(m + Y * s * .22 + d * .02, .26, 'Leaf')
            bar('Gas spoke', c + d * .30, c + d * .74, .13, .13, 'Culture_Light', .03, Y)
            for s in (-1, 1):
                w2 = tau * i / n
                e = V((cos(w2), 0, sin(w2)))
                bar('Wheel spoke', c + e * .30 + Y * s * .42, c + e * (R - .10) + Y * s * .46, .16 if i % 4 == 0 else .10, .08, 'Accent' if i % 4 == 0 else 'Ceramic', .02, Y)
        lathe('Wheel hub', c - Y * .56, Y, [(0, .26), (.05, .36), (1.07, .36), (1.12, .26)], 'Graphite', 32)
    keys = [(0, 0, 0, 0, 0)]
    for i in range(n):
        keys += [((i + q) / n, 0, 0, 0, (i + a) * 360 / n) for q, a in ((.42, 0), (.80, 1.05), (.92, 1), (1, 1))]
    bewegung.add(made(wheel), c, Y, eased(*keys), 34 * n)
    lathe('Hub lantern', c - Y * .56, -Y, [(0, .20), (.04, .27), (.10, .27), (.16, .12)], 'Culture_Light', 28)
    # Bales come from the belt and slip into the chamber that waits below.
    def bale(e):
        q = V(e) + V((0, 0, .17))
        kit.box('Straw bale', q, (.44, .52, .32), 'Straw', .05)
        kit.box('Bale band', q, (.10, .54, .34), 'Leaf', .01)
        plant(V(e) + Z * .30, .22, 'Leaf')
    flow(bale, (-1.62, MID, 1.29), (.62, 0, .02), 3, (.02, .40), 34)
    table(-.96, -.30, MID, .74)
    # Copper coils of the stator reach round the rim on the right.
    for w in (-34, -8, 18):
        d = V((cos(radians(w)), 0, sin(radians(w))))
        t = V((-d.z, 0, d.x))
        for s in (-1, 1):
            q = c + d * (R - .16) + Y * s * .76
            kit.box('Coil core', q, (.36, .34, .30), 'Graphite', .03, (d, Y, t))
            for k in range(4):
                kit.box('Coil', q + Y * s * (-.10 + k * .075), (.46, .052, .40), 'Copper', .02, (d, Y, t))
    for s in (-1, 1):
        arc = arc_points(c + Y * s * .98, R - .16, -62, 40, X, Z, 24)
        rib(arc, (.24, .20), (.34, .28), Y, (.5,), bolts=False)
        q = arc[0]
        bar('Stator foot', q, (q.x + .10, q.y, G + .12), .34, .24, 'Ceramic', .04, Y)
        # Front and back legs of the axle.
        for k in (-1, 1) if s < 0 else ():
            rib([(c.x + k * .78, MID - .94, G + .1), (c.x + k * .10, MID - .78, c.z - .10)], (.24, .20), (.24, .18), Y, (.62,), bolts=False)
    lathe('Axle', c - Y * .92, Y, [(0, .10), (.03, .17), (.30, .17)], 'Accent', 28)
    x, yy, z = p['head']
    rib([(x, yy, G + .05), (x, yy, z - .18)], (.60, .80), (.42, .36), X, (.30, .84), (2,), bolts=False)
    kit.cyl('Axle', (c.x, MID + .5, c.z), (c.x, yy, c.z), .15, 'Machined_Steel', sides=22)
    kit.box('Line plate', (x, yy, z - .02), (1.52, .36, .24), 'Graphite', .04)
    for i in (-1, 0, 1):                       # the row of the first round: across the building, .60 apart
        g.m3.insulator((x + i * .60, yy, z + .12))
        kit.box('Line terminal', (x + i * .60, yy, z + .355), (.12, .07, .035), 'Copper', .006)
    for i in (-1, 0, 1):
        cable('Dynamo lead', curve([(1.30, MID + 1.05, 2.0 + i * .16), (1.0, .72, 1.75 + i * .16), (.50, .70, 1.95 + i * .16)], 12), .045, 'Copper')
    socle((.42, -.40), 1.10, .12, 2, .16, 13)


# ---------------------------------------------------------------- drilling tower: a bow whose string is the drill
def bow():
    """The drive slides down the string and turns the auger into the vein; the bow takes the force. Loose rock leaves over the collar."""
    p = PORTS['Bohrturm']
    item_ports(p)
    y, c = MID, V((0, MID, 0))
    x, yy, z = p['head']
    path = [(-1.26, y, G - .05), (-1.52, y, G + 1.25), (-1.54, y, G + 2.55), (-1.28, y, G + 3.62), (-.74, y, G + 4.24), (.12, y, G + 4.22)]
    line = rib(curve(path), (1.44, .92), (.72, .60), Y, (.10, .36, .62, .82), (1, 4), bolts=False)
    for s in (-1, 1):                          # energy runs up both flanks
        strip(line, .14, .58, lambda q, s=s: s * ((1.44 - .52 * q) * .5 - .20), lambda q: -.362 + .06 * q, 'Cyan', .06, .03)
    kit.box('Line plate', (x, yy, z - .06), (.50, 1.10, .16), 'Graphite', .04)
    g.line_head(x, yy, z)
    display((-1.42, y - .66, G + 1.55), .40, .30)
    # Tip of the bow with the head of the string.
    lathe('String head', V((0, y, G + 3.72)), Z, [(0, .20), (.06, .34), (.26, .36), (.32, .30), (.62, .30)], 'Graphite', 36)
    lathe('String cap', V((0, y, G + 3.80)), Z, [(0, .345), (.01, .39), (.11, .39), (.12, .345)], 'Accent', 36)
    kit.box('Rod bridge', (0, y, G + 3.92), (.36, 2.48, .28), 'Graphite', .04)
    for s in (-1, 1):
        r = V((0, y + s * 1.07, 0))
        kit.cyl('Guide rod', r + Z * (G + .40), r + Z * (G + 3.90), .085, 'Chrome', sides=18)
        lathe('Rod cap', r + Z * (G + 4.0), Z, [(0, .15), (.10, .15), (.18, .08)], 'Accent', 20)
    # Feed spindle: the drive climbs on its thread. It reaches down into the drill string, so it never leaves the drive.
    lathe('Feed spindle', c + Z * (G + 1.84), Z, [(0, .07), *((.02 + .07 * i, .115 if i % 2 else .080) for i in range(27)), (1.96, .08)], 'Chrome', 16)

    # Collar on the ground: rods, bow and outlet hang on it.
    kit.ring('Collar', c + Z * (G + .36), g.circle(1.16, 40), g.circle(.92, 40), .30, 'Graphite', X, Y, .03)
    for i in range(9):
        a = radians(40 + i * 40)
        d, t = V((cos(a), sin(a), 0)), V((-sin(a), cos(a), 0))
        kit.box('Collar plate', c + d * 1.10 + Z * (G + .36), (.66, .12, .25), 'Ceramic' if i % 3 else 'Accent', .03, (t, d, Z))
    for s in (-1, 1):
        bar('Collar arm', (-.80, y + s * .34, G + .34), (-1.34, y + s * .34, G + .42), .20, .22, 'Graphite', .03)
        # Long toes left and right of the bow; screw anchors hold them in the ground.
        q = V((-.86, y + s * 1.46, G))
        rib(curve([(-1.34, y + s * .30, G + .62), (-1.28, y + s * .86, G + .52), q + Z * .12]), (.40, .30), (.34, .20), X, (.55,), bolts=False)
        lathe('Anchor', q - Z * .03, Z, [(0, .30), (.09, .30), (.16, .17), (.34, .15), (.40, .09)], 'Accent', 24)
        a = radians(s * 52)                    # short legs under the open side of the collar
        d = V((cos(a), sin(a), 0))
        bar('Collar leg', c + d * 1.10 + Z * (G + .36), c + d * 1.42 + Z * (G + .02), .20, .18, 'Graphite', .03)
        lathe('Leg pad', c + d * 1.44 + Z * (G - .03), Z, [(0, .20), (.08, .20), (.13, .12)], 'Graphite', 20)
    # Loose rock slides from the collar into the outlet.
    kit.box('Chute floor', (1.10, y, G + .40), (.78, .62, .06), 'Machined_Steel', .01)
    for s in (-1, 1):
        kit.box('Chute wall', (1.08, y + s * .34, G + .52), (.74, .07, .30), 'Graphite', .02)
    flow(lambda e: lumps(e, ('Ore_Slate', 'Ore_Slate', 'Black_Iron'), .13, (.14, .18), 5), (.72, y, G + .47), (.42, 0, .03), 2, None, 20)

    # Bank of broken rock round the hole, open towards the bow and the outlet.
    r_ = kit.RNG
    for a0, a1 in ((44, 150), (210, 316)):
        n_, prof, verts = 11, [(1.14, -.10), (1.20, .30), (1.44, .40), (1.74, .16), (1.98, -.12)], []
        for i in range(n_ + 1):
            a, end = radians(a0 + (a1 - a0) * i / n_), min(1, .25 + min(i, n_ - i) * .5)
            for j, (rr, h) in enumerate(prof):
                rr = rr + (r_.uniform(-.06, .06) if 0 < j < 4 else 0)
                verts.append((cos(a) * rr, y + max(-1.96, min(1.96, sin(a) * rr)), G + (h * end + r_.uniform(-.05, .07) if 0 < j < 4 else h)))
        k = len(prof)
        kit.mesh('Spoil', verts, [(i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j) for i in range(n_) for j in range(k - 1)], 'Cast')
    for i in range(26):
        a = radians(r_.uniform(42, 318))
        d = r_.uniform(1.30, 1.72)
        size = r_.uniform(.16, .26) * (2.0 - d)
        if abs(sin(a)) > .42:
            lump((cos(a) * d, y + sin(a) * d, G + size * .5), size * 1.5, ('Ore_Slate', 'Ore_Rock', 'Ore_Slate')[i % 3], 'Vein')

    def housing():
        k = c + Z * G
        lathe('Drive core', k, Z, [(2.12, .40), (2.16, .72), (3.14, .72), (3.30, .50), (3.44, .26)], 'Graphite', 40)
        petals(k, [(.74, 2.62), (.86, 2.72), (.86, 3.06), (.62, 3.34)], 6, 'Ceramic', .05, .09, 0, 360, 5)
        lathe('Drive belt', k + Z * 2.50, Z, [(0, .72), (.01, .87), (.11, .87), (.12, .72)], 'Accent', 40)
        for i in range(16):                    # open windings
            a = tau * i / 16
            kit.box('Winding', k + V((cos(a) * .735, sin(a) * .735, 2.34)), (.12, .19, .27), 'Copper', .02, (V((cos(a), sin(a), 0)), V((-sin(a), cos(a), 0)), Z))
        lathe('Drive light', k + Z * 2.17, Z, [(0, .72), (.005, .77), (.055, .77), (.06, .72)], 'Status', 40)
        for s in (-1, 1):
            kit.cyl('Slide', k + V((0, s * 1.07, 2.30)), k + V((0, s * 1.07, 3.14)), .18, 'Machined_Steel', sides=20)
            bar('Slide arm', k + V((0, s * .60, 2.92)), k + V((0, s * 1.04, 2.92)), .40, .26, 'Graphite', .03, Z)
            for h in (2.30, 3.06):
                lathe('Slide collar', k + V((0, s * 1.07, h)), Z, [(0, .18), (.01, .235), (.09, .235), (.10, .18)], 'Accent', 20)

    def auger():
        k = c + Z * G
        lathe('Drill string', k, Z, [(.06, .02), (.24, .17), (2.06, .17), (2.08, .27), (2.20, .27)], 'Machined_Steel', 24)
        flight(k + Z * .18, k + Z * 1.96, .15, .82, 3, 'Machined_Steel', .10, 22)
        flight(k + Z * .18, k + Z * 1.96, .79, .88, 3, 'Accent', .15, 22, 'Screw edge')
        r_ = kit.RNG                           # what it brings up lies on the turns
        for i in range(13):
            q = i / 13 * 2.5 + .25
            a = tau * q
            lump(k + V((cos(a) * .56, sin(a) * .56, .18 + 1.78 * q / 3 + .13)), r_.uniform(.13, .20), ('Ore_Slate', 'Ore_Rock', 'Ore_Slate')[i % 3], 'Core')
        for i in range(3):
            a = tau * i / 3
            d = V((cos(a), sin(a), 0))
            bar('Tooth', k + d * .16 + Z * .16, k + d * .58 + Z * .04, .12, .16, 'Accent', .02)
    fall = 1.42
    way = eased((0, 0, 0, 0, 0), (.64, 0, 0, -fall, 0), (.70, 0, 0, -fall, 0), (.95, 0, 0, 0, 0), (1, 0, 0, 0, 0))
    bewegung.add(made(housing), c + Z * (G + 2.7), Z, way, 160)
    spin_ = lambda t: 360 * (5 * min(t, .70) / .70 + max(0, t - .70) / .30)
    bewegung.add(made(auger), c + Z * (G + 1), Z, [(t, a, b, h, spin_(t)) for t, a, b, h, _ in way], 160)


PARTS = {'Pumpe': spiral, 'Bohrturm': bow, 'Generator': ferment}
