"""Second round, seventh group: steelworks, refinery, coal generator and generator. Conventions: ../schale.py."""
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
    M['Melt_Red'] = base.lamp('Melt_Red', (.95, .16, .02), .95)
    M['Melt_Dark'] = base.lamp('Melt_Dark', (.45, .05, .01), .35)
    M['Oil_Light'] = base.lamp('Oil_Light', (1.0, .58, .08), 1.2)
    M['Oil_Heavy'] = base.lamp('Oil_Heavy', (.80, .14, .03), .85)
    M['Oil_Gas'] = base.lamp('Oil_Gas', (.30, .75, .95), 1.0)
    M['Culture_Light'] = base.lamp('Culture_Light', (.26, .80, .10), .75)
    M['Glow'] = base.lamp('Glow', (1.0, .30, .04), 1.7)


g.finishes = finishes

PORTS = {
    'Stahlwerk': dict(n=2, items=[(0, 0, 2, 'iron'), (1, 0, 2, 'coke')], out=[0, 1], head=(-3.02, 1.42, 6.10)),
    'Raffinerie': dict(n=3, head=(-4.70, 3.75, 2.77)),
    'Kohlekraft': dict(n=1, items=[(0, 0, 2, 'coke')], head=(-.62, 1.06, 2.74)),
    'Generator': dict(n=1, items=[(0, 0, 2, 'biomass')], head=(.24, .78, 3.505)),
}


# ---------------------------------------------------------------- steelworks: a glowing strand leaves the pot in one great bow
def steelworks():
    """The melt stays up in the pot. Below it the steel sets while it runs down a bow of rolls, and it reaches the ground as a finished beam."""
    p = PORTS['Stahlwerk']
    item_ports(p)
    y0 = -2.55
    c = V((-1.05, -1.35, 0))                   # pot
    R = 3.05
    m = V((1.95, y0, 1.42 + R))                # centre of the bow
    socle((-1.0, -.8), 1.9, .34, 3, .22, 15)
    # Pot: ceramic staves round a glowing heart, a wide crown on top.
    shape = [(.62, 5.35), (1.10, 5.62), (1.40, 6.20), (1.46, 6.90), (1.34, 7.55)]
    lathe('Pot core', c, Z, [(5.30, .2), (5.32, .60), *((z, r - .10) for r, z in shape[1:]), (7.62, 1.22), (7.60, 1.10), (7.0, 1.05), (6.98, .1)], 'Graphite', 44)
    petals(c, shape, 9, 'Ceramic', .17, .12, 10, 370, 4)
    lathe('Pot seam', c, Z, [(z, r - .075) for r, z in shape[1:]], 'Melt_Red', 44)
    lathe('Pot belt', c + Z * 6.52, Z, [(0, 1.42), (.05, 1.56), (.27, 1.56), (.32, 1.42)], 'Accent', 48)
    ring_walk(c, 1.50, 6.32, .85, 250, 555)
    lathe('Pot melt', c + Z * 7.24, Z, [(0, 1.08), (.05, 1.08), (.06, .2)], 'Melt', 40)
    crown = [(1.30, 7.62), (1.42, 7.95), (1.70, 8.40)]
    petals(c, crown, 9, 'Accent', .08, .09, 10, 370, 4)
    lathe('Crown core', c, Z, [(7.60, 1.18), (8.36, 1.56), (8.32, 1.50), (7.66, 1.06)], 'Graphite', 40)
    for a in (18, 98, 172):                    # three legs, none in front of the bow
        d = V((cos(radians(a)), sin(radians(a)), 0))
        f = c + d * 1.75
        socle(f, .46, .30, 3, .10, 9)
        rib(curve([f + Z * (G + .1), f + d * .10 + Z * 2.7, c + d * 1.62 + Z * 4.9, c + d * 1.38 + Z * 6.05]), (.60, .44), (.64, .46), Z.cross(d), (.30, .66), (1,))
    # Distributor and mould under the pot.
    kit.box('Distributor', (-1.10, -2.28, 5.32), (1.15, 1.30, .50), 'Graphite', .06)
    kit.box('Distributor melt', (-1.10, -2.40, 5.58), (.86, .90, .03), 'Melt', 0)
    lathe('Pot stream', (-1.10, -1.92, 5.56), Z, [(0, .10), (.42, .08), (.50, .12)], 'Melt', 14)
    bar('Pot lip', c + V((0, -.95, 5.98)), c + V((0, -1.55, 6.12)) + V((0, .82, 0)), .5, .2, 'Accent', .03, X)
    kit.box('Mould', (-1.10, y0, 4.82), (.80, 1.02, .62), 'Accent', .06)
    # Bow: white spine outside, the strand inside, rolls all along.
    way = arc_points(m, R, 180, 270, X, Z, 40)
    way = [V((-1.10, y0, 4.9)), *way] if abs(way[0].x + 1.10) < .02 else way
    line = Line(way, Y)
    loft('Strand bed', line, 0, 1, lambda s: (.60, .16), 'Black_Iron', .2, 0, 0, 8)

    def strand():                              # the mould lets go of one glowing length after the other, they cool on the way down
        for i in range(6):
            piece = Line(arc_points(m, R, 180 + 15 * i, 191 + 15 * i, X, Z, 12), Y)
            loft('Strand', piece, 0, 1, lambda s: (.76, .32), ('Melt', 'Melt', 'Melt_Red', 'Melt_Red', 'Melt_Dark', 'Melt_Dark')[i], .2, .03, 0, 4)
    bewegung.add(made(strand), m, Y, [(0, 0, 0, 0, 0), (1, 0, 0, 0, -15)], 30)
    spine = Line(arc_points(m, R + .66, 181, 248, X, Z, 40), Y)
    for k in range(5):
        loft('Spine', spine, k / 5 + .008, (k + 1) / 5 - .008, lambda s: (1.24 - .20 * s, .56), 'Ceramic', .30, .05, 0, 7)
    loft('Spine core', spine, 0, 1, lambda s: (.90, .40), 'Graphite', .2, 0, 0, 7)
    kit.box('Spine foot', (m.x - 1.05, y0, G + .22), (1.30, 1.40, .60), 'Cast', .08)
    for i in range(7):
        a = radians(189 + 13 * i)
        d = V((cos(a), 0, sin(a)))
        t = V((-sin(a), 0, cos(a)))
        for s in (-1, 1):
            kit.box('Roll cheek', m + d * R + Y * s * .48, (.66, .10, .24), 'Accent' if i % 3 == 1 else 'Graphite', .03, (d, Y, d.cross(Y)))
        for q in (-1, 1):
            o = m + d * (R + q * .245)
            kit.cyl('Guide roll', o - Y * .44, o + Y * .44, .095, 'Machined_Steel', sides=14, bevel=0)

    # Shear and beams to the outlet in front.
    kit.box('Shear', (2.30, y0, 1.86), (.44, 1.24, 1.50), 'Graphite', .05)
    kit.box('Shear band', (2.30, y0, 2.48), (.48, 1.28, .12), 'Accent', .01)
    for s in (-1, 1):
        panel((2.30, y0 + s * .63, 1.90), .34, 1.0, X * -s, Z, 'Ceramic', cut=.06)
    table(2.50, 2.98, y0, .84)

    def beam(q):
        q = V(q)
        for z in (.05, .29):
            kit.box('Beam flange', q + Z * z, (.74, .44, .07), 'Machined_Steel', .008)
        kit.box('Beam web', q + Z * .17, (.74, .08, .20), 'Machined_Steel', 0)
    flow(beam, (2.02, y0, 1.27), (.90, 0, 0), 2)
    # Slag runs off behind and sets in a drum.
    a, b = c + V((.62, 1.05, 6.10)), V((1.05, 1.45, 3.05))
    side = Z.cross((b - a)).normalized()
    chute = curve([a, a + (b - a) * .30 + Z * .30, a + (b - a) * .80 + Z * .25, b])
    loft('Slag chute', Line(chute, side), 0, 1, lambda s: (.72, .26), 'Ceramic', .3, .03)
    loft('Slag melt', Line([q + Z * .11 for q in chute], side), 0, 1, lambda s: (.42, .12), 'Melt_Red', .2, 0)
    for s in (.30, .62):
        q = chute[round(48 * s)]
        kit.box('Chute band', q, (.80, .16, .36), 'Accent', .03, (side, Z.cross(side), Z))
    socle((1.15, 1.45), .95, .24, 2, .12)
    kit.box('Drum cradle', (1.15, 1.45, 1.35), (1.50, 1.05, .70), 'Graphite', .05)
    o = V((.25, 1.45, 2.32))
    lathe('Slag drum', o, X, [(0, .50), (.06, .74), (1.74, .74), (1.80, .50)], 'Ceramic', 40)
    lathe('Drum mouth', (1.05, 1.45, 2.98), Z, [(0, .46), (.10, .56), (.24, .56), (.26, .42), (.12, .30)], 'Accent', 28)

    def tyre():
        for x in (.34, 1.34):
            lathe('Drum tyre', o + X * x, X, [(0, .75), (.03, .80), (.13, .80), (.16, .75)], 'Graphite', 40)
            for j in range(8):
                w = tau * j / 8
                d = V((0, cos(w), sin(w)))
                kit.box('Drum lug', o + X * (x + .08) + d * .82, (.14, .13, .07), 'Safety_Yellow', .01, (X, X.cross(d), d))
    bewegung.add(made(tyre), o, X, [(0, 0, 0, 0, 0), (1, 0, 0, 0, 360)], 60)
    table(2.02, 2.98, 1.45, .84)
    flow(lambda q: lumps(V(q) + Z * .12, ('Cast', 'Melt_Dark'), .17, (.22, .20), 5), (1.60, 1.45, 1.29), (.78, 0, 0), 3)
    # Two lifts bring ore and coke up to the crown.
    for y, mats in ((y0, ('Ore_Slate', 'Bauxite')), (1.45, ('Coal',))):
        table(-2.95, -2.75, y, .84)
        lift(-2.42, y, 1.30, 8.45, lambda q, mats=mats: lumps(V(q) + Z * .10, mats, .15, (.16, .12), 4), 9, .40, -Y if y < 0 else Y)
        kit.box('Lift head', (-2.42, y, 8.74), (1.00, 1.00, .56), 'Graphite', .06)
        kit.box('Lift cap', (-2.42, y, 9.05), (.92, .92, .08), 'Ceramic', .03)
        e = V((c.x, c.y, 0)) - V((-2.42, y, 0))
        e.normalize()
        q = V((-2.42, y, 8.72)) + e * .42
        f = V((c.x, c.y, 8.42)) - e * 1.10
        bar('Feed chute', q, f, .52, .24, 'Accent', .04, Z.cross((f - q).normalized()))
    # Bracket of the overhead line on the rear lift.
    x, y, z = p['head']
    bar('Line arm', (-2.55, 1.45, z - .16), (x - .42, 1.45, z - .16), .30, .26, 'Accent', .04, Y)
    kit.box('Line plate', (x, y, z - .05), (.86, .40, .10), 'Graphite', .02)
    g.line_head(x, y, z)


# ---------------------------------------------------------------- refinery: three columns wound round one fire
def refinery():
    """Three columns share the heat of one fire, so they wind round it: gas and light oil climb, heavy oil sinks."""
    p = PORTS['Raffinerie']
    c, R = V((-.35, -.45, 0)), 2.75
    z0, z1, turn_ = 1.10, 11.30, 235.0
    rise = (z1 - z0) / turn_                   # metres per degree: the same everywhere, so rings can run along the columns
    at_ = lambda a0, s: c + V((cos(radians(a0 + turn_ * s)) * R, sin(radians(a0 + turn_ * s)) * R, z0 + (z1 - z0) * s))
    wide = lambda s: 1.50 - .34 * s
    socle(c, 3.75, .34, 4, .26, 19)
    for k, (a0, mat, climbs) in enumerate(((-150, 'Oil_Gas', 1), (-30, 'Oil_Light', 1), (90, 'Oil_Heavy', -1))):
        path = [at_(a0, i / 60) for i in range(61)]
        # The side of the profile follows the radius, so the edges run cleanly along the helix.
        n = 8
        for i in range(n):
            a, b = i / n, (i + 1) / n
            mid = radians(a0 + turn_ * (a + b) / 2)
            line = Line(path, V((cos(mid), sin(mid), 0)))
            loft('Column shell', line, a + .008, b - .008, lambda s: (wide(s), wide(s)), 'Ceramic', .29, .04, 0, 6)
            loft('Column core', line, a, b, lambda s: (wide(s) - .22, wide(s) - .22), 'Graphite', .29, 0, 0, 8)
            for f in (.27, .73):               # tall sight glasses in the colour of the oil
                s = a + (b - a) * f
                q, t, u, w = line(s)
                kit.box('Column frame', q + u * (wide(s) / 2 + .002), (.60, .62, .06), 'Graphite', .02, (t.cross(u), t, u))
                kit.box('Column window', q + u * (wide(s) / 2 + .02), (.46, .50, .06), mat, 0, (t.cross(u), t, u))
        line = Line(path, V((cos(radians(a0 + turn_ / 2)), sin(radians(a0 + turn_ / 2)), 0)))
        for m in (-1, 1):                      # two rails carry and drive the rings; they fill the gap that grows towards the head
            way = []
            for i in range(41):
                s = i / 40
                q, t, _, _ = line(s)
                b = radians(a0 + turn_ * s)
                u = V((cos(b), sin(b), 0))
                n_ = t.cross((u - t * u.dot(t)).normalized())
                way.append(q + n_ * m * (.81 + wide(s) / 2) / 2)
            loft('Ring rail', Line(way, V((cos(b), sin(b), 0))), .01, .99, lambda s: (.16, .85 - wide(s) / 2), 'Machined_Steel', .12, 0, 0, 12)
        foot = at_(a0, 0)
        socle(foot, 1.10, .34, 3, .14, 11)
        lathe('Column foot', V((foot.x, foot.y, G + .1)), Z, [(0, 1.02), (.10, 1.12), (.70, 1.12), (.92, .92), (1.02, .70)], 'Graphite', 40)
        lathe('Foot ring', V((foot.x, foot.y, G + .46)), Z, [(0, 1.135), (.14, 1.135)], 'Accent', 40)
        step, count = 1 / 3, 3

        def rings(shift):
            for i in range(count):
                s = (i + .10 + shift) * step
                q, t = at_(a0, s), (at_(a0, s + .004) - at_(a0, s - .004)).normalized()
                lathe('Flow ring', q - t * .30, t, [(0, .80), (.06, .95), (.54, .95), (.60, .80)], 'Accent', 28)
                lathe('Flow light', q - t * .17, t, [(0, .965), (.34, .965)], mat, 28)
        bewegung.add(made(rings, 0 if climbs > 0 else 1), c, Z, [(0, 0, 0, 0, 0), (1, 0, 0, climbs * (z1 - z0) * step, climbs * turn_ * step)], 128)      # heavy oil sinks
    # Crown that ties the three heads together, flare in the middle.
    lathe('Crown ring', c + Z * (z1 - .30), Z, [(0, R - .40), (.02, R + .50), (.10, R + .62), (.46, R + .62), (.56, R + .50), (.58, R - .44), (.48, R - .54), (.10, R - .54)], 'Ceramic', 60)
    lathe('Crown band', c + Z * (z1 - .10), Z, [(0, R + .625), (.01, R + .66), (.15, R + .66), (.16, R + .625)], 'Accent', 60)
    for k in range(6):
        d = V((cos(radians(60 * k)), sin(radians(60 * k)), 0))
        bar('Crown spoke', c + d * .5 + Z * (z1 + .30), c + d * (R - .5) + Z * (z1 + .14), .30, .20, 'Ceramic', .03, Z.cross(d))
    lathe('Flare', c + Z * (z1 + .05), Z, [(0, .62), (.08, .72), (.50, .72), (.62, .50), (1.55, .34), (1.62, .44), (1.86, .44), (1.88, .30)], 'Ceramic', 36)
    lathe('Flare band', c + Z * (z1 + .28), Z, [(0, .735), (.14, .735)], 'Accent', 36)

    def flame():
        for r, h, a in ((.26, .95, 0), (.17, .70, 2.1), (.15, .62, 4.2)):
            q = c + V((cos(a) * .12 * (a > 0), sin(a) * .12 * (a > 0), z1 + 1.80))
            lathe('Flame', q, Z, [(0, r * .7), (h * .25, r), (h * .6, r * .6), (h, .02)], 'Glow', 12)
    bewegung.add(made(flame), c + Z * z1, Z, eased((0, 0, 0, 0, 0), (.3, 0, 0, .16, 100), (.55, 0, 0, -.05, 190), (.8, 0, 0, .10, 280), (1, 0, 0, 0, 360)), 18)
    # Fire in the middle, crude oil turns round it in a coil.
    lathe('Fire bowl', c + Z * (G + .3), Z, [(0, 1.05), (.10, 1.20), (.50, 1.20), (.60, 1.05), (.62, .2)], 'Graphite', 40)
    lathe('Fire', c + Z * (G + .85), Z, [(0, .55), (.30, .78), (1.1, .84), (2.0, .60), (2.7, .30), (3.2, .04)], 'Glow', 28)
    for i in range(7):
        kit.ring('Crude coil', c + Z * (1.95 + i * .38), g.circle(1.16, 36), g.circle(.98, 36), .15, 'Copper', X, Y, .03)
    for k in range(4):
        d = V((cos(radians(90 * k + 45)), sin(radians(90 * k + 45)), 0))
        bar('Coil post', c + d * 1.17 + Z * (G + .4), c + d * 1.17 + Z * 4.6, .18, .12, 'Graphite', .02, Z.cross(d))
    lathe('Hood', c + Z * 4.55, Z, [(0, 1.24), (.08, 1.32), (.22, 1.32), (.9, .50), (z1 - 4.4, .40)], 'Ceramic', 32)
    lathe('Hood band', c + Z * 4.62, Z, [(0, 1.33), (.10, 1.33)], 'Accent', 32)
    ring_walk(c, .98, 4.80, .90)
    railing([c + V((cos(tau * i / 18), sin(tau * i / 18), 0)) * (R + .40) + Z * (z1 + .26) for i in range(18)])
    # Pipes: crude in on the left, light oil out in front, heavy oil out behind.
    pipe_in(3, 1, 'Oil', (-4.9, -.55, PORT), (-3.6, -.55, PORT), (-1.5, -.5, PORT), end=False)
    q = V((-4.75, -.55, PORT))
    lathe('Crude pump', q, X, [(0, .42), (.06, .52), (.66, .52), (.72, .38)], 'Accent', 36)
    lathe('Crude motor', q + X * .36 + Z * .42, Z, [(0, .26), (.05, .32), (.62, .32), (.70, .18)], 'Graphite', 28)
    for y, mat, foot in ((-4.55, 'Oil_Light', at_(-30, 0)), (3.45, 'Oil_Heavy', at_(90, 0))):
        o = V((3.35, y, 0))
        socle(o, 1.20, .22, 3, .12, 11)
        run('Product line', [V((foot.x, foot.y, PORT - .2)) + (o - V((foot.x, foot.y, 0))).normalized() * .9, V((o.x, o.y, PORT - .2)) - (o - V((foot.x, foot.y, 0))).normalized() * .6], .22, ends=(False, False))
        lathe('Receiver foot', o + Z * (G + .2), Z, [(0, .70), (.10, 1.00), (.42, 1.14), (.50, 1.14), (.52, 1.02)], 'Ceramic', 40)
        lathe('Receiver oil', o + Z * (G + .72), Z, [(0, .98), (1.10, .98), (1.12, .2)], mat, 36)
        lathe('Receiver glass', o + Z * (G + .72), Z, [(0, 1.06), (1.62, 1.06)], 'Glass', 40)
        for i in range(7):
            w = tau * (i + .5) / 7
            kit.box('Receiver stave', o + V((cos(w) * 1.09, sin(w) * 1.09, G + 1.52)), (.07, .12, 1.66), 'Graphite', .015, (V((cos(w), sin(w), 0)), V((-sin(w), cos(w), 0)), Z))
        lathe('Receiver band', o + Z * (G + 2.28), Z, [(0, 1.06), (.02, 1.17), (.14, 1.17), (.16, 1.06)], 'Accent', 40)
        lathe('Receiver lid', o + Z * (G + 2.42), Z, [(0, 1.10), (.12, 1.08), (.36, .80), (.48, .42)], 'Ceramic', 40)
        ladder((o.x, o.y - 1.17 if y < 0 else o.y + 1.17, 0), -Y if y < 0 else Y, G + .10, G + 2.75)
        lathe('Receiver cap', o + Z * (G + 2.86), Z, [(0, .42), (.06, .48), (.20, .48), (.26, .30)], 'Graphite', 28)
    pipe_out(3, 0, 'Oil_Light', (4.1, -4.55, PORT), start=False)
    pipe_out(3, 2, 'Oil_Heavy', (4.1, 3.45, PORT), start=False)
    head_cabinet(p, 1.8, .60)


# ---------------------------------------------------------------- coal generator: a lantern of turning rotors round a fire
def coal_power():
    """No steam: the fire stands in the middle, wide rotors turn in its draught one above the other and give current at once."""
    p = PORTS['Kohlekraft']
    item_ports(p)
    c = V((.62, -.50, 0))
    socle(c, 1.18, .24, 3, .12, 13)
    lathe('Hearth', c + Z * (G + .16), Z, [(0, 1.02), (.06, 1.14), (.56, 1.14), (.70, .96), (.78, .78)], 'Graphite', 40)
    lathe('Hearth ring', c + Z * (G + .34), Z, [(0, 1.155), (.12, 1.155)], 'Accent', 40)
    lathe('Hearth glow', c + Z * (G + .60), Z, [(0, 1.145), (.06, 1.145)], 'Glow', 40)
    low_, high_ = G + .92, 4.72
    lathe('Fire column', c + Z * low_, Z, [(0, .52), (high_ - low_, .46)], 'Glow', 28)
    for k in range(4):                         # posts between the rotors and the fire
        d = V((cos(radians(90 * k + 45)), sin(radians(90 * k + 45)), 0))
        bar('Fire post', c + d * .62 + Z * (low_ - .05), c + d * .58 + Z * (high_ + .05), .16, .12, 'Graphite', .02, Z.cross(d))
    levels = [low_ + .36 + .68 * i for i in range(5)]
    for i in range(6):                         # bearings between the rotors
        lathe('Bearing', c + Z * (low_ + .68 * i - .02), Z, [(0, .70), (.03, .76), (.11, .76), (.14, .70)], 'Accent', 32)

    def rotor(z, r, way):
        lathe('Rotor ring', c + Z * (z - .10), Z, [(0, .72), (.03, .80), (.17, .80), (.20, .72), (.10, .66)], 'Graphite', 32)
        n = 10
        for j in range(n):
            a = tau * j / n
            d, s = V((cos(a), sin(a), 0)), V((-sin(a), cos(a), 0))
            up = (Z * .86 + s * way * .5).normalized()
            kit.box('Rotor blade', c + d * (r + .72) / 2 + Z * z, (r - .72, .34, .05), 'Accent' if j == 0 else 'Ceramic', .01, (d, up.cross(d), up))
        kit.ring('Rotor rim', c + Z * z, g.circle(r + .05, 40), g.circle(r - .05, 40), .13, 'Machined_Steel', X, Y, .02)
        for j in range(5):
            a = tau * j / 5
            d = V((cos(a), sin(a), 0))
            kit.box('Magnet', c + d * (r + .06) + Z * z, (.10, .26, .20), 'Accent', .02, (d, Z.cross(d), Z))
    radii = (1.12, 1.24, 1.28, 1.20, 1.04)
    bewegung.add(made(lambda: [rotor(levels[i], radii[i], 1) for i in (0, 2, 4)]), c, Z, [(0, 0, 0, 0, 0), (1, 0, 0, 0, 360)], 44)
    bewegung.add(made(lambda: [rotor(levels[i], radii[i], -1) for i in (1, 3)]), c, Z, [(0, 0, 0, 0, 0), (1, 0, 0, 0, -360)], 44)
    lathe('Hat', c + Z * high_, Z, [(0, .74), (.06, .98), (.14, .98), (.62, .50), (.70, .42)], 'Accent', 40)
    lathe('Hat vent', c + Z * (high_ + .70), Z, [(0, .40), (.04, .46), (.34, .46), (.40, .34), (.66, .30), (.68, .20)], 'Graphite', 32)
    lathe('Hat glow', c + Z * (high_ + .80), Z, [(0, .467), (.10, .467)], 'Glow', 32)
    # Coal: the belt ends in a stoker that pushes it into the hearth.
    table(-.90, -.62, MID, .80)
    flow(lambda q: lumps(V(q) + Z * .12, ('Coal',), .16, (.20, .20), 5), (-1.42, MID, 1.29), (.62, 0, 0), 2)
    kit.box('Stoker', (-.50, MID, 1.52), (.42, 1.10, 1.02), 'Graphite', .06)
    # Open bunker above it: the coal lies there in plain sight.
    q = V((-.72, MID, 2.02))
    for s in (-1, 1):
        kit.box('Bunker wall', q + Y * s * .66 + Z * .26, (.92, .08, .62), 'Ceramic', .02, (X, (Y - Z * s * .34).normalized(), (Z + Y * s * .34).normalized()))
        kit.box('Bunker edge', q + Y * s * .77 + Z * .55, (.98, .12, .08), 'Accent', .02)
    kit.box('Bunker wall', q - X * .48 + Z * .24, (.08, 1.34, .60), 'Ceramic', .02, ((X + Z * .34).normalized(), Y, (Z - X * .34).normalized()))
    kit.box('Bunker floor', q, (.90, 1.12, .10), 'Graphite', .02)
    for k in range(22):
        a, r = 2.4 * k, .10 * sqrt(k)
        lump(q + V((cos(a) * r * .72, sin(a) * r * 1.15, .40 + .46 * (1 - r / .5))), .19, 'Coal', 'Coal heap')
    kit.box('Stoker band', (-.50, MID, 1.92), (.46, 1.14, .10), 'Accent', .01)
    kit.ring('Stoker mouth', (-.72, MID, 1.52), kit.cutrect(.94, .66, .10), kit.cutrect(.74, .48, .06), .08, 'Ceramic', Y, Z, .015)
    kit.box('Stoker dark', (-.70, MID, 1.52), (.03, .74, .48), 'Glow', 0)
    # Line carrier behind.
    x, y, z = p['head']
    socle((x, y - .10), .42, .22, 2, .06, 9)
    rib([(x, y, G + .1), (x, y, z - .18)], (.62, .84), (.46, .38), X, (.40,), (1,), bolts=False)
    kit.box('Line plate', (x, y, z - .10), (1.02, .42, .20), 'Graphite', .04)
    g.line_head(x, y, z)
    for i in (-1, 1):
        cable('Dynamo lead', curve([(x + .22, y - .10 + i * .10, 2.25), (.05, .72 + i * .10, 2.05), (.40, .52 + i * .10, G + .55)], 14), .05, 'Copper')


# ---------------------------------------------------------------- generator: a snail shell that digests plants
def snail():
    """Plants slide into the mouth of the shell. On the way inwards they rot to gas, the wheel in the middle turns it into current."""
    p = PORTS['Generator']
    item_ports(p)
    y = -.52
    c = V((.16, y, 2.90))
    r0, r1, w0, w1 = 1.32, .46, 1.06, .40
    turns = 1.45
    pts = [V((-.98, y, c.z - r0)), V((-.55, y, c.z - r0))]
    n = 60
    for i in range(n + 1):
        s = i / n
        a = radians(270 + 360 * turns * s)
        r = r0 + (r1 - r0) * s ** .85
        pts.append(c + V((cos(a) * r, 0, sin(a) * r)))
    line = Line(pts, Y)
    size = lambda s: (w0 + (w1 - w0) * s ** .8) * 1.0
    shift = lambda s: V((0, -.30 * s, 0))
    # Living heart that shines through the joints; the inner turn comes forward like a real shell.
    line = Line([q + shift(i / (len(pts) - 1)) for i, q in enumerate(pts)], Y)
    loft('Shell heart', line, .02, 1, lambda s: (size(s) * .90, size(s) * .90), 'Culture_Light', .29, 0, 0, 9)
    joints = [0, .085, .165, .245, .325, .405, .485, .565, .645, .725, .80, .87, .935, 1]
    for i, (a, b) in enumerate(zip(joints, joints[1:])):
        loft('Shell', line, a + .011, b - .011, lambda s: (size(s) * 1.04, size(s) * 1.04), 'Accent' if i in (3, 7, 11) else 'Ceramic', .29, .035, 0, 9)
    # Mouth.
    q = V((-1.02, y, c.z - r0))
    kit.ring('Mouth', q, kit.cutrect(1.22, 1.16, .32), kit.cutrect(.92, .86, .24), .20, 'Graphite', Y, Z, .04)
    kit.box('Mouth glow', q + X * .06, (.05, .84, .80), 'Culture_Light', 0)
    flow(lambda e: [kit.box('Straw bale', V(e) + V((0, 0, .17)), (.46, .54, .32), 'Straw', .05), kit.box('Bale band', V(e) + V((0, 0, .17)), (.10, .56, .34), 'Leaf', .01), plant(V(e) + Z * .30, .20, 'Leaf')], (-1.62, y, 1.27), (.60, 0, 0), 2)
    # Wheel in the middle, in front and behind.
    hub = c + V((0, -.30, 0))
    lathe('Hub ring', hub - Y * .02, -Y, [(0, .36), (.05, .60), (.34, .60), (.40, .48), (.36, .38), (.10, .36)], 'Graphite', 36)
    lathe('Hub light', hub - Y * .10, -Y, [(0, .46), (.02, .46)], 'Culture_Light', 28)

    def wheel():
        lathe('Wheel hub', hub - Y * .16, -Y, [(0, .13), (.20, .13), (.27, .05)], 'Accent', 24)
        for j in range(7):
            a = tau * j / 7
            d = V((cos(a), 0, sin(a)))
            f = (Y * .55 + d.cross(Y) * .84).normalized()
            kit.box('Wheel blade', hub - Y * .24 + d * .27, (.30, .19, .025), 'Machined_Steel', .004, (d, f, d.cross(f)))
    bewegung.add(made(wheel), hub, Y, [(0, 0, 0, 0, 0), (1, 0, 0, 0, 360)], 12)
    kit.cyl('Shaft', c + Y * .1, c + Y * .98, .12, 'Chrome', sides=20)

    def fly():                                 # heavy flywheel behind
        o = c + Y * .88
        kit.ring('Flywheel', o, g.circle(1.02, 44), g.circle(.80, 44), .22, 'Accent', X, Z, .03)
        for j in range(5):
            a = tau * j / 5
            d = V((cos(a), 0, sin(a)))
            bar('Flywheel spoke', o + d * .10, o + d * .84, .15, .11, 'Ceramic', .02, Y)
        lathe('Flywheel hub', o - Y * .14, Y, [(0, .16), (.04, .22), (.24, .22), (.28, .16)], 'Graphite', 24)
    bewegung.add(made(fly), c, Y, [(0, 0, 0, 0, 0), (1, 0, 0, 0, 360)], 36)
    # Bed and carrier.
    socle((.26, -.40), 1.24, .20, 3, .12, 13)
    kit.box('Bed', (.26, y, 1.00), (1.70, .94, .22), 'Graphite', .05)
    for s in (1,):
        bar('Bed cheek', (.26 + s * .84, y, 1.0), (.26 + s * 1.22, y, 1.66), .80, .16, 'Accent', .03, Y)
    x, yy, z = p['head']
    socle((x, 1.06), .52, .22, 2, .08, 9)
    rib(curve([(x, 1.10, G + .1), (x, 1.14, 2.2), (x, 1.02, 3.05), (x, yy + .05, z - .18)]), (.56, .80), (.36, .34), X, (.45,), (1,), bolts=False)
    kit.box('Line plate', (x, yy, z - .10), (1.02, .40, .20), 'Graphite', .04)
    g.line_head(x, yy, z)


PARTS = {'Stahlwerk': steelworks, 'Raffinerie': refinery, 'Kohlekraft': coal_power, 'Generator': snail}
