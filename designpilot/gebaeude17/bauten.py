"""Second round, fourth group: constructor, tank, polymer depot, small miner, alloy foundry, freight terminal and rail station. Conventions: ../schale.py."""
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
    kit.M['Melt'] = base.lamp('Melt', (1.0, .36, .05), 1.5)
    kit.M['Culture_Light'] = base.lamp('Culture_Light', (.26, .80, .10), .32)


g.finishes = finishes

PORTS = {
    'Presse': dict(n=1, items=[(0, 0, 2, 'ingot')], out=[0], head=(-1.15, .64, 4.16)),
    'Tank': dict(n=1),
    'Polymerlager': dict(n=1, items=[(0, 0, 2, 'plastic')]),
    'Kleinminer': dict(n=1, items=[(0, 0, 2, 'biomass')], out=[0]),
    'Legierung': dict(n=2, items=[(0, 0, 2, 'aluminium'), (1, 0, 2, 'steel'), (0, 0, 3, 'copper')], out=[1], head=(1.9, 3.0, 3.05)),
    'Terminal': dict(n=3, items=[(0, 0, 2, 'crate'), (2, 0, 2, 'crate')], out=[2]),
    'Bahnhof': dict(n=3, items=[(0, 0, 2, 'crate'), (2, 0, 2, 'crate')], out=[2]),
}


# ---------------------------------------------------------------- constructor: a star of six tools hammers from above
def constructor():
    """Three strikes would be too hasty: every job uses two of the six tools, the star drops with all its weight, rises and turns on."""
    p = PORTS['Presse']
    item_ports(p)
    R, work, stroke = 1.70, 1.50, .55
    c = V((0, MID, work + R + stroke))
    # Bed with the anvil.
    socle((0, MID), 1.05, .20, 3, .14, 13)
    kit.box('Bed', (0, MID, 1.02), (1.76, 1.06, .56), 'Graphite', .04)
    for s in (-1, 1):
        kit.box('Bed skin', (0, MID + s * .545, 1.03), (1.62, .05, .40), 'Ceramic', .02)
        kit.box('Bed line', (0, MID + s * .574, 1.03), (1.30, .012, .05), 'Cyan', 0)
    for k in range(7):
        x = -.81 + k * .27
        if abs(x) > .30:
            kit.cyl('Bed roller', (x, MID - .40, 1.345), (x, MID + .40, 1.345), .05, 'Machined_Steel', sides=14, bevel=0)
    kit.box('Anvil', (0, MID, 1.29), (.66, .98, .22), 'Accent', .03)
    kit.box('Anvil face', (0, MID, 1.395), (.54, .80, .03), 'Machined_Steel', .008)
    # Frame behind: two leaning ribs and a head that holds the cylinder and the overhead line.
    for s in (-1, 1):
        socle((s * 1.18, 1.02), .40, .26, 3, .08)
        rib(curve([(s * 1.18, 1.02, G + .1), (s * 1.12, 1.02, 2.6), (s * .66, 1.02, 5.05)]), (.46, .36), (.60, .50), Y, (.34, .70), (2,))
        kit.box('Slide rail', (s * .40, .74, 3.45), (.14, .16, 3.10), 'Machined_Steel', .01)
    kit.box('Frame head', (0, .96, 5.10), (1.70, .66, .44), 'Graphite', .06)
    kit.box('Frame tie', (0, 1.02, 2.05), (1.90, .26, .26), 'Graphite', .04)
    panel((0, .62, 5.10), 1.46, .34, X, Z, 'Ceramic', cut=.07)
    lathe('Cylinder', (0, .66, 5.26), -Z, [(0, .20), (.05, .26), (.66, .26), (.72, .19)], 'Accent', 28)
    hx, hy, hz = p['head']
    bar('Line arm', (-.72, 1.0, hz - .42), (hx, hy + .02, hz - .16), .34, .24, 'Accent', .04, Y)
    kit.box('Line plate', (hx, hy, hz - .07), (.90, .38, .14), 'Graphite', .03)
    g.line_head(hx, hy, hz)
    # Slide: carriage with the axle. It is the first moving part, its stroke is .55 m.
    beat = [(0, 0, 0), (.10, 0, 0), (.17, 1, 0), (.24, 1, 0), (.34, 0, 0), (.44, 0, 60), (.50, 1, 60), (.57, 1, 60), (.67, 0, 60), (.80, 0, 120), (1, 0, 120)]

    def path(turn_):
        keys = [(t, 0, 0, -stroke * d, a * turn_) for t, d, a in beat]
        out = [keys[0]]
        for a, b in zip(keys, keys[1:]):       # falls faster and faster, rises softly
            fall = b[3] < a[3] - .01
            for i in range(1, 5 if a[1:] != b[1:] else 2):
                q = i / (4 if a[1:] != b[1:] else 1)
                w = q * q if fall else q * q * (3 - 2 * q)
                out.append((a[0] + (b[0] - a[0]) * q, 0, 0, a[3] + (b[3] - a[3]) * w, a[4] + (b[4] - a[4]) * w))
        return out

    def slide():
        kit.box('Carriage', c + V((0, 1.10, 0)), (1.06, .30, 1.10), 'Ceramic', .06)
        kit.box('Carriage core', c + V((0, 1.02, 0)), (.80, .30, .86), 'Graphite', .04)
        for s in (-1, 1):
            for z in (-.42, .42):
                kit.box('Slide shoe', c + V((s * .40, 1.27, z)), (.28, .16, .22), 'Accent', .02)
        kit.cyl('Axle', c + Y * .30, c + Y * 1.02, .22, 'Machined_Steel', sides=28)
        kit.cyl('Ram', (0, .66, 4.45), (0, .66, 5.20), .12, 'Chrome', sides=20)
        kit.box('Ram foot', (0, .66, 4.38), (.40, .26, .16), 'Graphite', .02)
    bewegung.add(made(slide), c, Z, path(0), 0)

    def star():
        lathe('Hub', c - Y * .36, Y, [(0, .30), (.05, .40), (.67, .40), (.72, .30)], 'Graphite', 36)
        lathe('Hub cap', c - Y * .36, -Y, [(0, .34), (.05, .36), (.09, .30), (.12, .16)], 'Accent', 36)
        torus('Hub light', c - Y * .375, Y, .375, .014, 'Status', 36, 5)
        for k in range(6):
            a = radians(-90 + 60 * k)
            d = V((cos(a), 0, sin(a)))
            f = (Y.cross(d), Y, d)
            loft('Arm', Line([c + d * .34, c + d * 1.12], Y), 0, 1, lambda t: (.40 - .08 * t, .46 - .10 * t), 'Ceramic', .22)
            kit.box('Arm collar', c + d * 1.10, (.40, .46, .10), 'Accent', .02, f)
            if k % 2 == 0:                     # stamp: block with a hard face
                kit.box('Stamp', c + d * 1.36, (.56, .78, .46), 'Graphite', .05, f)
                kit.box('Stamp face', c + d * 1.64, (.46, .66, .12), 'Machined_Steel', .015, f)
            else:                              # rolling tool: fork with a ribbed roll
                for s in (-1, 1):
                    kit.box('Roll fork', c + d * 1.32 + Y * s * .30, (.26, .09, .42), 'Graphite', .02, f)
                o = c + d * 1.44
                kit.cyl('Roll', o - Y * .25, o + Y * .25, .255, 'Machined_Steel', sides=24)
                for q in (-.15, 0, .15):
                    lathe('Roll ring', o + Y * (q - .025), Y, [(0, .258), (0, .262), (.05, .262), (.05, .258)], 'Copper', 24)
    bewegung.add(made(star), c, Y, path(1), 0)

    # Ingots go in; under the second strike the ingot sinks into the anvil and the plate comes up.
    def ingot(q):
        for s in (-1, 1):
            kit.box('Ingot', V(q) + V((0, s * .18, .08)), (.50, .30, .16), 'Machined_Steel', .035)

    def plate_(q):
        for i in range(2):
            kit.box('Plate', V(q) + Z * (.02 + i * .05), (.50, .62, .035), 'Machined_Steel', .004)
    z, d = 1.41, .67
    go = ((0, 0, 0, 0, 0), (.02, 0, 0, 0, 0), (.10, d, 0, 0, 0))
    bewegung.add(made(ingot, (-2 * d, MID, z)), (-2 * d, MID, z), Z, eased(*go, (1, d, 0, 0, 0)))
    bewegung.add(made(ingot, (-d, MID, z)), (-d, MID, z), Z, [*eased(*go), (.52, d, 0, 0, 0), (.525, d, 0, -.30, 0), (1, d, 0, -.30, 0)])
    bewegung.add(made(plate_, (0, MID, z)), (0, MID, z), Z, [(0, 0, 0, 0, 0), *[(t, x, 0, 0, 0) for t, x, *_ in eased(*go)[1:]], (.51, d, 0, 0, 0), (1, d, 0, 0, 0)])
    bewegung.add(made(plate_, (d, MID, z)), (d, MID, z), Z, eased(*go, (1, d, 0, 0, 0)))
    bewegung.add(made(plate_, (0, MID, z - .30)), (0, MID, z - .30), Z, [(0, 0, 0, 0, 0), (.52, 0, 0, 0, 0), (.525, 0, 0, .30, 0), (1, 0, 0, .30, 0)])


# ---------------------------------------------------------------- tank: a drop that stands in the ground
def tank():
    """Everything that flows is kept in a drop: heavy below, drawn out to a tip above. Five sight glasses show the level."""
    c = V((0, MID, 0))
    shape = [(1.12, 1.02), (1.42, 1.42), (1.56, 1.95), (1.57, 2.45), (1.46, 2.98), (1.22, 3.52), (.93, 4.02), (.65, 4.50), (.42, 4.98), (.26, 5.42), (.17, 5.80)]
    socle(c, 1.38, .46, 4, .14, 15)
    lathe('Drop core', c, Z, [(.9, .95), *((z, r - .07) for r, z in shape), (5.85, .05)], 'Graphite', 48)
    petals(c, shape, 8, 'Ceramic', .055, .08, 22.5, 382.5, 5)
    lathe('Drop belt', c + Z * 1.70, Z, [(0, 1.47), (.03, 1.57), (.15, 1.62), (.18, 1.55)], 'Accent', 56)
    lathe('Drop tip', c + Z * 5.74, Z, [(0, .20), (.04, .25), (.13, .25), (.17, .16), (.40, .10), (.46, .15), (.55, .15), (.60, .06)], 'Accent', 28)
    kit.cyl('Drop mast', c + Z * 6.3, c + Z * 6.72, .022, 'Machined_Steel', sides=8, bevel=0)
    lathe('Drop beacon', c + Z * 6.70, Z, [(0, .03), (.03, .055), (.07, .055), (.10, .02)], 'Status', 16)
    # Claws of the foundation hold it like the leaves of a bud.
    for k in range(4):
        a = radians(45 + 90 * k)
        d = V((cos(a), sin(a), 0))
        q = [c + d * r + Z * z for r, z in ((1.78, G - .02), (1.86, 1.5), (1.80, 2.35), (1.56, 3.10))]
        rib(curve(q), (.62, .26), (.34, .20), Z.cross(d), (.70,), (1,), bolts=False)
        kit.box('Claw nail', c + d * 1.80 + Z * (G + .10), (.80, .52, .26), 'Graphite', .05, (Z.cross(d), d, Z))
    # Pipe through the foot, a flanged collar on both sides.
    for s in (-1, 1):
        run('Socket pipe', [(s * 1.96, MID, PORT), (s * 1.10, MID, PORT)], .20, ends=(True, False))
        ring_mark((s * 1.74, MID, PORT), X, .20, 'Water_Mark')
        lathe('Socket collar', (s * 1.30, MID, PORT), X * s, [(0, .40), (.10, .40), (.16, .30), (.22, .27)], 'Graphite', 36)
    # Sight glasses front and rear, they follow the swelling of the drop.
    for n, turn_ in ((-1, 0), (1, 2)):
        for i, z in enumerate((1.40, 2.06, 2.74, 3.40, 4.02)):
            r = next(a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) for a, b in zip(shape, shape[1:]) if a[1] <= z <= b[1])
            w = (.50, .56, .52, .44, .34)[i]
            y = MID + n * (r + .05)
            kit.plate('Glass bezel', (0, y - n * .03, z), kit.cutrect(w + .20, w + .16, .10), .26, 'Graphite', X, Z, .02)
            kit.ring('Glass ring', (0, y + n * .115, z), kit.cutrect(w + .19, w + .15, .10), kit.cutrect(w + .02, w + .01, .05), .05, 'Accent' if i == 4 else 'Ceramic', X, Z, .008)
            kit.plate('Glass field', (0, y + n * .102, z), kit.cutrect(w + .04, w + .03, .05), .012, 'Black_Iron', X, Z, 0)
            SHOW.append(dict(at=(0, y + n * .155, z), w=w - .02, h=w - .02, of=0, grow='y', turn=turn_, **{'from': i / 5, 'to': (i + 1) / 5}))


# ---------------------------------------------------------------- polymer depot: a cargo balloon on a rope
def polymer_depot():
    """Here the plastic leaves the ground: crates climb the rope to a balloon that sways in the wind."""
    p = PORTS['Polymerlager']
    item_ports(p)
    c = V((.10, MID, 0))
    socle(c, 1.12, .30, 3, .16, 13)
    lathe('Winch base', c + Z * (G + .24), Z, [(0, .98), (.06, 1.04), (.34, 1.04), (.42, .92)], 'Graphite', 48)
    lathe('Winch ring', c + Z * (G + .38), Z, [(0, 1.055), (.08, 1.055)], 'Accent', 48)
    lathe('Winch light', c + Z * (G + .52), Z, [(0, 1.05), (.03, 1.05)], 'Cyan', 48)
    table(-.92, -.30, MID, .80)
    for k in range(4):                         # four fingers guide the crate onto the rope
        a = radians(45 + 90 * k)
        d = V((cos(a), sin(a), 0))
        q = [c + d * r + Z * z for r, z in ((.98, G + .5), (1.06, 1.9), (.92, 2.65), (.66, 3.05))]
        rib(curve(q), (.24, .14), (.30, .16), Z.cross(d), (.62,), (1,), bolts=False)
        lathe('Finger light', c + d * .62 + Z * 3.06, Z, [(0, .05), (.03, .06), (.07, .06), (.10, .03)], 'Status', 14)
    socle((1.45, 1.02), .40, .14, 2, .08)
    cabinet(1.45, 1.02, .74, .56, 1.20, z=G + .06)
    # Balloon, gondola and rope sway together about the winch.
    pivot, zg = c + Z * 1.45, 5.05
    top = zg + 2.95
    skin = [(.34, zg + .92), (.72, zg + 1.32), (1.14, zg + 1.78), (1.50, zg + 2.34), (1.68, zg + 2.95), (1.64, zg + 3.50), (1.42, zg + 4.02), (1.02, zg + 4.44), (.55, zg + 4.68), (.16, zg + 4.76)]

    def balloon():
        lathe('Balloon core', c, Z, [(zg + .86, .28), *((z, r - .05) for r, z in skin), (zg + 4.74, .05)], 'Graphite', 40)
        petals(c, skin, 12, 'Ceramic', .05, .05, 0, 360, 2)
        lathe('Balloon belt', c + Z * (zg + 2.62), Z, [(0, 1.62), (.02, 1.69), (.30, 1.715), (.32, 1.65)], 'Accent', 48)
        lathe('Balloon cap', c + Z * (zg + 4.66), Z, [(0, .42), (.05, .46), (.12, .40), (.18, .12), (.42, .05)], 'Accent', 28)
        lathe('Balloon neck', c + Z * (zg + .74), Z, [(0, .30), (.05, .38), (.16, .38), (.22, .32)], 'Accent', 32)
        kit.box('Gondola', c + Z * (zg + .30), (1.12, 1.12, .20), 'Graphite', .05)
        kit.box('Gondola roof', c + Z * (zg + .62), (.92, .92, .34), 'Ceramic', .10)
        kit.box('Gondola light', c + Z * (zg + .17), (.90, .90, .05), 'Warm', 0)
        for k in range(4):
            a = radians(45 + 90 * k)
            d = V((cos(a), sin(a), 0))
            kit.box('Gondola leg', c + d * .70 + Z * (zg - .12), (.12, .12, .80), 'Ceramic', .02, (d, Z.cross(d), Z))
            cable('Rigging', [c + d * .74 + Z * (zg + .34), c + d * 1.02 + Z * (zg + 1.10), c + d * 1.46 + Z * (zg + 2.20)], .028, 'Graphite')
        for s in (-1, 1):                      # two small propellers hold it against the wind
            kit.box('Prop arm', c + V((s * 1.10, 0, zg + 1.10)), (1.10, .10, .10), 'Graphite', .02)
            lathe('Prop duct', c + V((s * 1.62, -.11, zg + 1.10)), Y, [(0, .30), (0, .34), (.22, .34), (.22, .30), (0, .30)], 'Accent', 28)
            for j in range(3):
                b = radians(120 * j)
                kit.box('Prop blade', c + V((s * 1.62, 0, zg + 1.10)) + V((cos(b), 0, sin(b))) * .14, (.26, .02, .09), 'Machined_Steel', 0, (V((cos(b), 0, sin(b))), Y, V((-sin(b), 0, cos(b)))))
        for k in range(4):                     # four ropes make the shaft the crates climb in
            d = V((cos(radians(45 + 90 * k)), sin(radians(45 + 90 * k)), 0))
            kit.cyl('Rope', pivot - Z * .10 + d * .60, c + d * .60 + Z * (zg + .2), .045, 'Graphite', sides=8, bevel=0)
        for z in (2.35, 3.25, 4.15):
            kit.ring('Rope frame', c + Z * z, kit.cutrect(1.02, 1.02, .16), kit.cutrect(.90, .90, .12), .06, 'Accent', X, Y, 0)
        for level, z in enumerate((zg + .02, zg + .60)):   # the stock hangs round the gondola
            for k in range(8 if level == 0 else 5):
                a = radians(45 * k + 22.5 * level + 11)
                d = V((cos(a), sin(a), 0))
                kit.box('Stock crate', c + d * (1.12 - .10 * level) + Z * z, (.52, .56, .50), 'Safety_Yellow' if (k + level) % 3 else 'Teal', .03, (d, Z.cross(d), Z))
                kit.box('Stock strap', c + d * (1.12 - .10 * level) + Z * z, (.54, .10, .52), 'Graphite', 0, (d, Z.cross(d), Z))
    sway = lambda t: 1.5 * sin(tau * t)
    keys = [k / 16 for k in range(17)]
    bewegung.add(made(balloon), pivot, Y, [(t, 0, 0, .05 * sin(2 * tau * t), sway(t)) for t in keys], 160)
    # Two crates climb, one half a round behind the other; they begin in the winch and end in the gondola.
    high = zg - .62 - 1.42

    def crate_():
        q = c + Z * 1.42
        kit.box('Climber', q + Z * .60, (.30, .30, .16), 'Accent', .03)
        cargo(q, (.74, .74, .54), 'Safety_Yellow')
    for late in (0, .5):
        path = []
        for t in keys:
            h = high * ((t + late) % 1 if (t, late) != (1, 0) else 1)
            path.append((t, h * sin(radians(sway(t))), 0, h, sway(t)))
        if late:                               # back to the ground while it is inside the gondola
            i = keys.index(.5)
            path[i:i + 1] = [(.4995, 0, 0, high, sway(.5)), (.5, 0, 0, 0, sway(.5))]
        bewegung.add(made(crate_), pivot, Y, path, 160)


# ---------------------------------------------------------------- small miner: a corkscrew as tall as a house
def small_miner():
    """A huge screw turns itself into the ore; the plant cell in front drives it, the ore falls out of the red collar."""
    p = PORTS['Kleinminer']
    item_ports(p)
    a, r = V((0, .44, 0)), .70
    top = V((0, .44, 4.95))
    socle(a, .86, .20, 2, .10, 13)
    lathe('Bore ring', a + Z * (G + .10), Z, [(0, .88), (.06, .92), (.20, .92), (.24, .86), (.24, .78), (.10, .78)], 'Graphite', 40)
    lathe('Bore ring band', a + Z * (G + .20), Z, [(0, .925), (.07, .925)], 'Accent', 40)
    for x, y in ((-1.46, -2.02), (1.46, -2.02), (-1.46, 1.02), (1.46, 1.02)):
        socle((x, y), .32, .20, 2, .08)
        d = V((x - a.x, y - a.y, 0))
        q = [(x, y, G + .05), (x * 1.04, y if y > 0 else y * .99, 2.2), (x * .80, a.y + (y - a.y) * .74, 3.8), (x * .30, a.y + (y - a.y) * .24, 4.98)]
        rib(curve(q), (.40, .28), (.42, .30), Z.cross(d).normalized(), (.30, .66), (2,), bolts=y < 0)
    lathe('Drive', top - Z * .16, Z, [(0, .44), (.05, .56), (.42, .56), (.50, .46), (.56, .46)], 'Accent', 36)
    lathe('Drive band', top + Z * .06, Z, [(0, .565), (.05, .580), (.12, .580), (.17, .565)], 'Graphite', 36)
    # Plant cell: the biomass from the inlet rises in a tube and feeds a lantern full of leaves.
    b = top + Z * .40
    lathe('Cell base', b, Z, [(0, .46), (.05, .52), (.14, .52), (.18, .44)], 'Graphite', 36)
    lathe('Culture', b + Z * .16, Z, [(0, .34), (.50, .38), (.58, .33)], 'Culture_Light', 32)
    lathe('Cell glass', b + Z * .14, Z, [(0, .41), (.62, .50), (.92, .44), (1.02, .30)], 'Glass', 32)
    lathe('Cell cap', b + Z * 1.12, Z, [(0, .34), (.04, .42), (.12, .42), (.22, .16), (.40, .06)], 'Accent', 32)
    for k in range(3):
        t = radians(120 * k + 30)
        d = V((cos(t), sin(t), 0))
        kit.box('Cell rod', b + d * .50 + Z * .62, (.07, .07, 1.06), 'Ceramic', .01, (Z.cross(d), d, Z))
    for k in range(6):
        t = radians(60 * k + 20)
        plant(b + V((cos(t) * .18, sin(t) * .18, .66)), .19, 'Salad')
    f = V((-.54, MID, 0))
    kit.box('Feed box', f + Z * 1.42, (.66, .86, 1.16), 'Graphite', .05)
    panel(f + V((0, -.44, 1.46)), .56, .90, X, Z, 'Ceramic', cut=.09)
    kit.box('Feed window', f + V((0, -.475, 1.62)), (.30, .012, .26), 'Culture_Light', 0)
    lathe('Feed neck', f + Z * 1.98, Z, [(0, .26), (.05, .28), (.16, .24), (.22, .16)], 'Accent', 28)
    cable('Feed tube', curve([f + Z * 2.05, V((-.86, -.80, 2.9)), V((-.98, -.62, 4.0)), V((-.62, .10, 5.1)), b + V((-.40, -.05, .10))]), .105, 'Ceramic')
    def screw():
        kit.cyl('Screw core', a + Z * .10, a + Z * 4.6, .17, 'Machined_Steel', sides=24)
        kit.cyl('Spline shaft', a + Z * 4.5, a + Z * 5.30, .15, 'Chrome', sides=16)      # slides in the drive and still turns with it
        for k in range(4):
            d = V((cos(tau * k / 4), sin(tau * k / 4), 0))
            kit.box('Spline', a + d * .16 + Z * 4.98, (.06, .07, .60), 'Machined_Steel', .008, (d, Z.cross(d), Z))
        flight(a + Z * .10, a + Z * 4.25, .14, r, 5, 'Machined_Steel', .06, 20)
        flight(a + Z * .10, a + Z * 4.25, r - .05, r + .03, 5, 'Bronze_Heat', .10, 20, 'Screw edge')
        lathe('Screw chuck', a + Z * 4.28, Z, [(0, .22), (.06, .34), (.36, .34), (.42, .24)], 'Graphite', 24)
        q = kit.RNG
        for i in range(17):                    # ore lies on the thread
            t = 1.2 + 1.9 * i / 17
            w = tau * t
            u, v, _ = kit.axis_frame(Z)
            lump(a + (u * cos(w) + v * sin(w)) * .48 + Z * (.10 + 4.15 * t / 5 + .12), q.uniform(.10, .16), ('Ore_Rock', 'Ore_Slate')[i % 2], 'Ore')
    bewegung.add(made(screw), a, Z, [(0, 0, 0, 0, 0), (.80, 0, 0, -.30, 360 * 4), (1, 0, 0, 0, 360 * 5)], 130)
    # Collar with the chute to the outlet; above it the screw runs free.
    zc = 2.00
    kit.ring('Collar', a + Z * (zc + .24), g.circle(r + .19, 36), g.circle(r + .06, 36), .48, 'Accent', X, Y, .03)
    kit.ring('Collar rim', a + Z * (zc + .50), g.circle(r + .22, 36), g.circle(r + .07, 36), .07, 'Graphite', X, Y, .015)
    for s in (-1, 1):
        bar('Collar arm', a + V((s * .86, .20, zc + .24)), (s * 1.44, 1.0, 2.24), .14, .18, 'Graphite', .02, Z)
    m, n = V((.50, -.10, zc + .16)), V((.74, MID, 1.62))
    e = (n - m).normalized()
    w = Z.cross(e).normalized()
    up = e.cross(w)
    kit.box('Ore chute', (m + n) / 2, (.46, (n - m).length + .10, .05), 'Machined_Steel', .008, (w, e, up))
    for s in (-1, 1):
        kit.box('Chute side', (m + n) / 2 + w * s * .24 + up * .12, (.05, (n - m).length + .10, .28), 'Ceramic', .012, (w, e, up))
    table(.30, .92, MID, .80)
    fall = lambda q: lumps(V(q), ('Ore_Rock', 'Ore_Slate'), .10, (.14, .05), 4)
    bewegung.add(made(lambda: [fall(m + (n - m) * k / 3 + up * .12) for k in range(3)]), m, Z, [(0, 0, 0, 0, 0), (1, *((n - m) / 3), 0)], 9)
    flow(lambda q: lumps(V(q) + Z * .10, ('Ore_Rock', 'Ore_Slate'), .15, (.20, .24), 6), (.46, MID, 1.29), (.56, 0, 0), 2, None, 24, 'ore')


# ---------------------------------------------------------------- alloy foundry: two ladles pour into one bowl
def foundry():
    """Light metal in one ladle, steel in the other: both tip towards the middle, the mixed metal runs into the moulds of the turntable."""
    p = PORTS['Legierung']
    item_ports(p)
    c = V((0, MID, 0))
    zl, xl, lean = 5.10, 1.92, 32
    # Turntable with six moulds.
    socle(c, 1.55, .30, 3, .18, 17)
    lathe('Table foot', c + Z * (G + .22), Z, [(0, 1.20), (.06, 1.28), (.34, 1.28), (.40, 1.16)], 'Graphite', 56)
    lathe('Table light', c + Z * (G + .42), Z, [(0, 1.29), (.04, 1.29)], 'Cyan', 56)

    def wheel():
        lathe('Turntable', c + Z * 1.42, Z, [(0, 1.60), (.04, 1.70), (.13, 1.70), (.16, 1.62)], 'Ceramic', 56)
        for i in range(6):
            a = radians(-90 + 60 * i)
            d = V((cos(a), sin(a), 0))
            f = (Z.cross(d), d, Z)
            kit.box('Mould', c + d * 1.18 + Z * 1.80, (.78, .72, .46), 'Graphite', .05, f)
            kit.box('Mould band', c + d * 1.18 + Z * 1.80, (.80, .74, .08), 'Accent', .008, f)
            kit.box('Mould melt', c + d * 1.18 + Z * 2.035, (.54, .48, .02), 'Melt' if i in (0, 1) else 'Furnace_Orange' if i == 2 else 'Straw_Heat', 0, f)
    bewegung.add(made(wheel), c, Z, eased((0, 0, 0, 0, 0), (.72, 0, 0, 0, 0), (.96, 0, 0, 0, 60), (1, 0, 0, 0, 60)))
    # Bowl on a neck; its spout lies over the front mould.
    lathe('Bowl neck', c + Z * 1.55, Z, [(0, .42), (.06, .46), (.85, .34), (1.05, .34)], 'Graphite', 36)
    lathe('Bowl', c + Z * 2.55, Z, [(0, .36), (.10, .62), (.46, 1.02), (.80, 1.16), (.84, 1.14), (.84, 1.02), (.50, .86), (.42, .1)], 'Graphite', 48)
    petals(c + Z * 2.50, [(.60, .12), (.90, .32), (1.14, .60), (1.24, .84)], 8, 'Ceramic', .05, .06, 22.5, 382.5, 3)
    kit.ring('Bowl rim', c + Z * 3.40, g.circle(1.30, 48), g.circle(1.04, 48), .13, 'Accent', X, Y, .03)
    lathe('Bowl melt', c + Z * 3.12, Z, [(0, .99), (.02, .99)], 'Melt', 40)
    kit.box('Spout', c + V((0, -1.10, 2.78)), (.34, .70, .20), 'Graphite', .03)
    kit.box('Spout melt', c + V((0, -1.12, 2.89)), (.18, .66, .02), 'Melt', 0)
    stream = made(lambda: kit.cyl('Mix stream', c + V((0, -1.34, 2.06)), c + V((0, -1.34, 2.90)), .055, 'Melt', sides=12, bevel=0))
    off, on = (0, .55, .10, 0), (0, 0, 0, 0)     # between two moulds it hides in the neck of the bowl
    bewegung.add(stream, c + V((0, -1.34, 2.5)), Z, [(0, *off), (.24, *off), (.245, *on), (.40, *on), (.405, *off), (.60, *off), (.605, *on), (.70, *on), (.705, *off), (1, *off)])
    # The ladles, each in an open fork on its own rib.
    for s, when in ((-1, (.02, .16, .30, .44)), (1, (.40, .54, .66, .82))):
        o = V((s * xl, MID, zl))
        socle((s * 3.35, MID), .56, .34, 3, .10)
        rib(curve([(s * 3.35, MID, G + .1), (s * 3.54, MID, 2.6), (s * 3.46, MID, 4.3), (s * 3.02, MID, zl)]), (.92, .62), (.66, .46), Y, (.30, .62), (2,))
        rib(arc_points(o, 1.14, 90 if s < 0 else -90, 270 if s < 0 else 90, X, Y), (.30, .26), (.30, .26), Z, (.5,), (), bolts=False)
        for k in (-1, 1):
            q = o + Y * k * 1.14
            lathe('Trunnion', q - Y * k * .24, Y * k, [(0, .26), (.05, .32), (.36, .32), (.42, .20)], 'Accent', 32)
        tilt = Matrix.Translation(o) @ Matrix.Rotation(radians(-s * lean), 4, 'Y') @ Matrix.Translation(-o)

        def ladle():
            with posed(tilt):
                pot = [(.42, -.86), (.66, -.74), (.80, -.42), (.86, .10), (.90, .62)]
                lathe('Ladle core', o, Z, [(-.84, .36), *((z, r - .06) for r, z in pot), (.70, .84), (.26, .74), (.24, .10)], 'Graphite', 48)
                petals(o, pot, 7, 'Ceramic', .06, .07, 0, 360, 4)
                lathe('Ladle rim', o + Z * .60, Z, [(0, .88), (.03, .97), (.13, .97), (.16, .90), (.16, .80), (-.30, .74), (-.32, .06)], 'Accent', 48)
                lathe('Ladle melt', o + Z * .46, Z, [(0, .72), (.02, .72)], 'Melt', 40)
                kit.box('Ladle lip', o - X * s * .98 + Z * .68, (.34, .40, .16), 'Graphite', .03)
                kit.box('Ladle lip melt', o - X * s * .92 + Z * .765, (.42, .22, .02), 'Melt', 0)
                lathe('Ladle foot', o - Z * .98, Z, [(0, .22), (.04, .30), (.16, .34)], 'Accent', 28)
        t0, t1, t2, t3 = when
        bewegung.add(made(ladle), o, Y, eased((0, 0, 0, 0, 0), (t0, 0, 0, 0, 0), (t1, 0, 0, 0, -s * 46), (t2, 0, 0, 0, -s * 46), (t3, 0, 0, 0, 0), (1, 0, 0, 0, 0)))
        # The stream of the ladle is out of sight until it is needed.
        lip = o + Matrix.Rotation(radians(-s * (lean + 46)), 3, 'Y') @ V((-s * 1.10, 0, .74))
        end = V((c.x + s * .42, MID, 3.14))
        pour = made(lambda: loft('Pour', Line(curve([lip, lip.lerp(end, .4) + Z * .10 - X * s * .10, end]), Y), 0, 1, lambda t: (.15 - .05 * t, .15 - .05 * t), 'Melt', .3, .01))
        along = lip - end                      # it waits lying down in the foot of the turntable
        w = degrees(atan2(along.z, along.x)) if s > 0 else -degrees(atan2(along.z, -along.x))
        hide = V((-s * (abs(end.x - c.x) + along.length / 2), 0, G + .43 - end.z))
        lie = Matrix.Translation(end + hide) @ Matrix.Rotation(radians(w), 4, 'Y') @ Matrix.Translation(-end)
        for o_ in pour:
            o_.matrix_world = lie @ o_.matrix_world
        rest, pours = (0, 0, 0, 0), (*-hide, -w)
        bewegung.add(pour, end + hide, Y, [(0, *rest), (t1 - .02, *rest), (t1 - .015, *pours), (t2 + .01, *pours), (t2 + .015, *rest), (1, *rest)])
    # Metal comes up in two open lifts, one behind the left ladle, one in front of the right one.
    def bars(mat):
        return lambda q: [kit.box('Ingot', V(q) + V(((i % 2 - .5) * .34, 0, .08 + (i // 2) * .16)), (.30, .66, .15), mat, .02) for i in range(4)]
    for x, y, mat, front in ((-1.92, 1.45, 'Machined_Steel', False), (1.92, -2.55, 'Aluminium', True)):
        lift(x, y, 1.60, 6.55, bars(mat), 6, .50, Y if front is False else -Y)
        kit.box('Lift head', (x, y, 6.82), (1.24, 1.24, .54), 'Graphite', .06)
        kit.box('Lift hood', (x, y, 7.12), (1.10, 1.10, .14), 'Ceramic', .04)
        q, e = V((x, y - .4 if y > 0 else y + .4, 6.72)), V((x, MID + (.42 if y > 0 else -.42), 6.10))
        bar('Lift chute', q, e, .56, .10, 'Accent', .02, X)
    table(-2.9, -2.44, 1.45, .78)
    flow(bars('Machined_Steel'), (-3.40, 1.45, 1.29), (.74, 0, 0), 2)
    table(-2.9, 1.34, -2.55, .78)
    flow(bars('Aluminium'), (-3.30, -2.55, 1.29), (.76, 0, 0), 6)
    # Finished pieces to the outlet.
    gate(1.42, 1.45, 'Amber', 1.72, 1.10, .74)
    table(1.70, 2.86, 1.45, .84)

    def piece(q):
        q = V(q)
        for i in range(3):
            kit.box('Alloy', q + V((0, (i - 1) * .22, .09)), (.56, .18, .17), 'Straw_Heat', .03)
        kit.box('Alloy', q + V((0, 0, .26)), (.56, .18, .15), 'Straw_Heat', .03)
    flow(piece, (1.42, 1.45, 1.29), (.76, 0, 0), 3)
    head_cabinet(p)


# ---------------------------------------------------------------- freight terminal: a wheel of containers
def terminal():
    """Eight containers hang in a wheel twelve metres tall. Crates are packed below on the left, on the right the containers are emptied to the outlet; lorries dock in front."""
    p = PORTS['Terminal']
    item_ports(p)
    c, R, y0, y1 = V((.2, .10, 6.95)), 4.40, -1.15, 1.35
    period = 1080
    size, N = (2.30, 1.40, 1.26), 8
    # Two rims; three strong spokes, the rest are rods.
    def rims():
        for y in (y0, y1):
            for k in range(3):                 # the rim is interrupted by three insulators
                a0, a1 = 120 * k + 30 + 2.4, 120 * k + 150 - 2.4
                line = Line(arc_points(c + Y * y, R, a0, a1, X, Z), Y)
                loft('Rim', line, 0, 1, lambda t: (.36, .62), 'Ceramic', .24, .03)
                strip(line, .02, .98, -.19 if y < 0 else .19, 0, 'Status', .02, .08)
                a = radians(120 * k + 30)
                d = V((cos(a), 0, sin(a)))
                kit.box('Rim insulator', c + Y * y + d * R, (.42, .46, .74), 'Accent', .07, (Y.cross(d), Y, d))
                loft('Spoke', Line([c + Y * y + d * .70, c + Y * y + d * (R - .30)], Y), 0, 1, lambda t: (.80 - .30 * t, .32), 'Ceramic', .24)
                for m in (40, 80):
                    b = radians(120 * k + 30 + m)
                    e = V((cos(b), 0, sin(b)))
                    kit.cyl('Spoke rod', c + Y * y + e * .70, c + Y * y + e * (R - .28), .06, 'Machined_Steel', sides=10, bevel=0)
        kit.cyl('Hub', c + Y * (y0 - .10), c + Y * (y1 + .10), .62, 'Graphite', sides=40)
        for y in (y0, y1):
            lathe('Hub ring', c + Y * (y - .20), Y, [(0, .80), (.04, .88), (.36, .88), (.40, .80)], 'Accent', 44)
        for k in range(N):
            a = radians(360 / N * k - 90)
            q = c + V((cos(a), 0, sin(a))) * R
            kit.cyl('Hanger axle', q + Y * y0, q + Y * y1, .08, 'Machined_Steel', sides=14, bevel=0)
    bewegung.add(made(rims), c, Y, [(k / 12, 0, 0, 0, 30 * k) for k in range(13)], period)
    colors = ('Safety_Yellow', 'Ceramic', 'Teal', 'Ceramic', 'Accent', 'Ceramic', 'Teal', 'Safety_Yellow', 'Ceramic')
    for k in range(N):
        a0 = radians(360 / N * k - 90)
        at_ = lambda t: c + V((cos(a0 - tau * t), 0, sin(a0 - tau * t))) * R
        q = at_(0) + Y * .10

        def box_():
            cargo(q - Z * (.16 + size[2]), size, colors[k])
            for s in (-1, 1):
                kit.box('Hanger', q + V((0, s * (size[1] / 2 + .07), -.40)), (.26, .09, .92), 'Graphite', .02)
            kit.box('Hanger beam', q - Z * .06, (.30, size[1] + .22, .14), 'Graphite', .02)
        n = 36
        bewegung.add(made(box_), q, Y, [(i / n, (at_(i / n) - at_(0)).x, 0, (at_(i / n) - at_(0)).z, 0) for i in range(n)] + [(1, 0, 0, 0, 0)], period)
    # Two pairs of ribs lean against the hub.
    for y, s in ((y0 - .62, -1), (y1 + .62, 1)):
        for k in (-1, 1):
            foot = V((c.x + k * 2.75, y + s * .30, 0))
            socle(foot, .86, .42, 3, .18)
            rib(curve([foot + Z * (G + .1), foot + V((-k * .15, 0, 2.4)), V((c.x + k * .42, y, c.z - .15))]), (.95, .55), (.62, .46), Y, (.30, .64), (2,))
        lathe('Hub bearing', c + Y * (y - s * .20), Y * s, [(0, .60), (.06, .72), (.42, .72), (.50, .56), (.58, .30)], 'Graphite', 40)
        lathe('Hub cap', c + Y * (y + s * .30), Y * s, [(0, .48), (.05, .50), (.10, .30)], 'Accent', 36)
    # Front lane: crates to the packing arm.
    box_ = lambda q: cargo(q, (.76, .78, .60), 'Ceramic')
    y = -4.55
    table(-4.9, -1.75, y, .90)
    flow(box_, (-5.40, y, 1.29), (.95, 0, 0), 4)
    slab((-1.30, y + .1, G + .62), 1.9, 1.7, 1.24, .30, 'Graphite')
    slab((-1.30, y + .1, G + 1.34), 1.7, 1.5, .22, .26, 'Ceramic')
    # Loading floor under the wheel.
    socle((c.x, .1), 1.9, .20, 2, .16, 13)
    kit.box('Loading floor', (c.x, .10, G + .24), (3.3, 1.7, .20), 'Graphite', .04)
    kit.box('Loading edge', (c.x, .10, G + .30), (3.36, 1.76, .06), 'Accent', .01)
    j1, j2 = V((-1.30, y + .1, 2.55)), V((-1.30, -3.05, 4.10))
    lathe('Arm foot', V((-1.30, y + .1, G + 1.42)), Z, [(0, .52), (.05, .60), (.30, .60), (.36, .46)], 'Accent', 36)
    first = made(lambda: (rib([j1, j2], (.50, .40), (.50, .40), X, (), (), bolts=False), joint(j1, X, .36, .34), joint(j2, X, .30, .30)))
    tip = V((-1.30, -1.70, 2.75))
    second = made(lambda: (rib([j2, tip], (.36, .26), (.36, .26), X, (), (), bolts=False), kit.box('Arm grip', tip - Z * .10, (.86, .50, .12), 'Accent', .03),
                           [kit.box('Arm claw', tip + V((s * .40, 0, -.34)), (.07, .40, .44), 'Graphite', .01) for s in (-1, 1)], box_(tip - Z * .80)))
    chain(j1, j2, X, first, second, [(0, 0, 0), (.10, 0, 0), (.45, -34, 42), (.55, -34, 42), (.90, 0, 0), (1, 0, 0)], 180)
    # Two docks for lorries.
    for x in (1.75, 4.55):
        ring_ = lambda name, a, b, outer, inner, mat, bevel=.02: kit.ring(name, (x, (a + b) / 2, 2.05), outer, inner, b - a, mat, X, Z, bevel)
        ring_('Dock collar', -6.16, -5.70, arch(1.22, -1.24, 1.14), arch(.96, -1.20, .92), 'Rubber', .06)
        ring_('Dock rim', -5.72, -5.52, arch(1.28, -1.26, 1.24), arch(.98, -1.20, .94), 'Accent', .04)
        ring_('Dock light', -5.60, -5.50, arch(.985, -1.20, .945), arch(.93, -1.15, .89), 'Warm', 0)
        for a, b in ((-5.50, -4.66), (-4.60, -3.76)):
            ring_('Dock shell', a, b, arch(1.24, -1.24, 1.20), arch(1.12, -1.20, 1.08), 'Ceramic', .02)
        ring_('Dock core', -5.52, -3.70, arch(1.14, -1.24, 1.10), arch(1.02, -1.10, .98), 'Graphite', 0)
        kit.box('Dock floor', (x, -4.70, 1.02), (2.0, 2.2, .20), 'Graphite', .02)
        kit.box('Dock back', (x, -3.68, 2.0), (2.1, .12, 2.1), 'Graphite', .03)
        kit.box('Dock sill', (x, -5.98, .92), (2.1, .16, .24), 'Safety_Yellow', .02)
        cargo((x, -4.55, 1.13), (1.30, 1.30, 1.20), 'Teal' if x < 3 else 'Safety_Yellow')
    # Rear lane: straight through, past the place where the wheel is emptied.
    y = 3.45
    table(-4.9, 4.9, y, .90)
    flow(box_, (-5.40, y, 1.29), (.95, 0, 0), 11)
    gate(c.x, y, 'Status', 1.78, 1.24, 1.5)
    bar('Unload chute', (c.x, 1.05, 2.25), (c.x, 2.95, 1.75), .92, .12, 'Machined_Steel', .02, X)
    for s in (-1, 1):
        bar('Unload side', (c.x + s * .50, 1.05, 2.42), (c.x + s * .50, 2.95, 1.92), .08, .40, 'Ceramic', .02, X)
    # Control room on a stalk.
    q = V((4.75, 1.10, 0))
    socle(q, .62, .26, 3, .12)
    rib([q + Z * (G + .1), q + Z * 4.2], (.66, .50), (.66, .50), X, (.5,), (1,))
    lathe('Tower floor', q + Z * 4.10, Z, [(0, .50), (.20, 1.12), (.34, 1.16), (.38, 1.10)], 'Graphite', 40)
    lathe('Tower glass', q + Z * 4.46, Z, [(0, 1.02), (.70, 1.14)], 'Glass', 32)
    lathe('Tower light', q + Z * 5.10, Z, [(0, 1.06), (.05, 1.06)], 'Warm', 32)
    lathe('Tower roof', q + Z * 5.14, Z, [(0, 1.22), (.06, 1.28), (.18, 1.28), (.34, .90), (.42, .40)], 'Ceramic', 40)
    lathe('Tower band', q + Z * 5.20, Z, [(0, 1.29), (.08, 1.29)], 'Accent', 40)
    ladder(q + V((0, .30, 0)), Y, G + .2, 4.1)


# ---------------------------------------------------------------- rail station: a wave of ribs breaks over the platform
def station():
    """Seven ribs rise behind the platform and curl over it towards the train; a crab under the crest carries containers from the yard to the wagon."""
    p = PORTS['Bahnhof']
    item_ports(p)
    kit.box('Platform', (.35, -4.35, G + .10), (8.6, 2.5, .44), 'Cast', .04)
    kit.box('Platform top', (.35, -4.35, G + .34), (8.5, 2.4, .06), 'Concrete', .01)
    kit.warning((.35, -5.42, G + .37), 8.4, .14)
    kit.box('Platform light', (.35, -5.605, G + .22), (8.3, .014, .07), 'Cyan', 0)
    wave = [(2.10, G + .1), (2.75, 2.7), (2.35, 5.2), (.75, 7.35), (-1.55, 8.35), (-3.85, 8.05), (-5.45, 6.85), (-6.05, 5.75)]
    xs = [-3.95 + i * 1.43 for i in range(7)]
    grow = lambda i: 1 - .05 * abs(i - 3) ** 1.3     # the crest is highest in the middle
    lines = []
    for i, x in enumerate(xs):
        socle((x, 2.10), .52, .34, 3, .10, 9)
        pts = curve([(x, yy, G + (zz - G) * grow(i)) for yy, zz in wave])
        lines.append(rib(pts, (.34, .20), (.86, .34), X, (.20, .52, .80), (1, 3), bolts=False))
        q, t, u, n = lines[-1](1)
        cap(q, t, .15)
    for i, (x, w) in enumerate(zip(xs, xs[1:])):     # skin between the ribs, behind and over the crest
        m, k = (x + w) / 2, (grow(i) + grow(i + 1)) / 2
        line = Line(curve([(m, yy, G + (zz - G) * k) for yy, zz in wave]), X)
        for j, (a, b) in enumerate(((.13, .30), (.31, .44), (.45, .58), (.59, .72), (.73, .86))):
            glass = j == 2 and i % 2 == 0
            loft('Wave skin', line, a, b, lambda t: (1.05, .07), 'Warm' if glass else 'Ceramic', .1, .015, -.10)
        strip(line, .50, .88, 0, .06, 'Cyan', .05, .03)
    # Crab under the crest: rails along the station, a gantry foot is not needed.
    zr, yr = 6.30, -2.95
    for s in (-1, 1):
        kit.box('Crab rail', (.35, yr + s * .62, zr), (8.9, .16, .26), 'Graphite', .03)
        for i, x in enumerate(xs):
            if i % 2 == 0:
                kit.cyl('Rail hanger', (x, yr + s * .62, zr), (x, yr + s * .62, G + 7.25 * grow(i)), .05, 'Machined_Steel', sides=10, bevel=0)

    def crab():
        kit.box('Crab', (0, yr, zr + .22), (1.10, 1.62, .30), 'Accent', .06)
        kit.box('Crab motor', (0, yr, zr + .44), (.60, .70, .26), 'Graphite', .04)
        for s in (-1, 1):
            for k in (-1, 1):
                kit.cyl('Crab rope', (s * .36, yr + k * .30, 3.35), (s * .36, yr + k * .30, zr + .1), .028, 'Machined_Steel', sides=8, bevel=0)
        kit.box('Crab frame', (0, yr, 3.32), (1.60, .96, .16), 'Accent', .03)
        cargo((0, yr, 2.18), (1.90, 1.04, 1.05), 'Safety_Yellow')
    for x, way in ((-3.0, 2.35), (3.7, -2.35)):    # two crabs meet in the middle and part again
        with at(x):
            bewegung.add(made(crab), (x, yr, zr), Z, there_and_back((way, 0, 0), out=.42, hold=.55, back=.97), 160)
    # Yard behind: containers and the lane to the outlet.
    colors = ('Teal', 'Ceramic', 'Accent', 'Ceramic', 'Safety_Yellow', 'Ceramic', 'Teal')
    for i, (x, h) in enumerate(((-3.1, 2), (-.95, 1), (1.25, 2), (3.45, 1))):
        for k in range(h):
            cargo((x, .20, G + .04 + k * 1.10), (1.92, 1.06, 1.06), colors[(i * 2 + k) % 7])
    box_ = lambda q: cargo(q, (.76, .78, .60), 'Ceramic')
    table(-4.9, -4.15, -4.55, .90)
    turn(-4.55, -4.55, .90)
    tabley(-4.55, -4.1, 3.05, .90)
    flow(lambda q: cargo(q, (.78, .76, .60), 'Ceramic'), (-4.55, -4.55, 1.29), (0, .94, 0), 8, None, 60, 'up')
    turn(-4.55, 3.45, .90)
    table(-4.1, 4.9, 3.45, .90)
    flow(box_, (-5.40, 3.45, 1.29), (.95, 0, 0), 11, None, 60, 'along')
    gate(-4.55, 3.45, 'Status', 1.85, 1.30, 1.4)
    gate(2.9, 3.45, 'Amber', 1.85, 1.30, 1.4)
    # Signal clock at the end of the platform.
    q = V((5.15, -4.9, 0))
    socle(q, .36, .20, 2, .08)
    rib([q + Z * (G + .1), q + Z * 4.3], (.28, .20), (.28, .20), X, (.6,), (1,), bolts=False)
    lathe('Clock', q + V((0, .10, 4.75)), -Y, [(0, .50), (.03, .56), (.17, .56), (.20, .50)], 'Graphite', 40)
    lathe('Clock face', q + V((0, -.105, 4.75)), -Y, [(0, .46), (.006, .46)], 'Warm', 36)
    kit.box('Clock hand', q + V((0, -.12, 4.92)), (.05, .012, .34), 'Black_Iron', 0)
    kit.box('Clock hand', q + V((.11, -.12, 4.75)), (.24, .012, .05), 'Accent', 0)
    for x in (-2.4, 3.1):                      # benches for people
        kit.box('Bench', (x, -4.0, G + .80), (1.3, .40, .08), 'Ceramic', .02)
        for s in (-1, 1):
            kit.box('Bench leg', (x + s * .45, -4.0, G + .57), (.10, .32, .40), 'Graphite', .01)


PARTS = {'Presse': constructor, 'Tank': tank, 'Polymerlager': polymer_depot, 'Kleinminer': small_miner, 'Legierung': foundry, 'Terminal': terminal, 'Bahnhof': station}
