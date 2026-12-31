"""Second round, eighth group: supply station at the start, the field workshop beside it and the homes of the settlers. Conventions: ../schale.py.

Both stand in the game without ports. The counter looks along +x of the game, which is +y here."""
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
    M['Glow'] = base.lamp('Glow', (1.0, .22, .02), .95)
    M['Home_Light'] = base.lamp('Home_Light', (1.0, .56, .22), .62)
    M['Bay_Light'] = base.lamp('Bay_Light', (1.0, .72, .40), .9)


g.finishes = finishes
PORTS = {}


# ---------------------------------------------------------------- supply station: the capsule the settlers came down in
def station():
    """A landed capsule on its legs. One plate of the hull is folded up as a roof; below it the counter takes deliveries."""
    c = V((0, MID, G))
    hull = [(1.52, .46), (1.55, .70), (1.50, 1.10), (1.40, 1.50), (1.22, 1.95), (.96, 2.32), (.62, 2.58)]
    parapet = [(1.52, .46), (1.55, .70), (1.515, 1.00)]
    socle((0, MID), 1.18, .20, 3, .15, 13)
    # Heat shield: the entry has tinted it from straw to blue.
    lathe('Shield core', c + Z * .16, Z, [(0, .70), (.05, .95), (.14, 1.28), (.24, 1.46), (.30, 1.46)], 'Graphite', 48)
    for z, r0, r1, mat in ((.18, .98, 1.18, 'Blue_Heat'), (.25, 1.19, 1.35, 'Purple_Heat'), (.32, 1.36, 1.47, 'Bronze_Heat'), (.39, 1.485, 1.51, 'Straw_Heat')):
        lathe('Shield tint', c + Z * z, Z, [(0, r0), (.062, r1)], mat, 48)
    # Hull: open towards the counter, from 32 to 148 degrees.
    a0, a1 = 32, 148
    petals(c, hull, 7, 'Ceramic', .05, .07, a1, a0 + 360, 5, 'Hull')
    petals(c, parapet, 3, 'Ceramic', .05, .07, a0, a1, 5, 'Parapet')
    petals(c, [(r - .08, z) for r, z in hull], 1, 'Graphite', .0, .04, a1 - 1, a0 + 361, 24, 'Hull lining')
    band = lambda z, h, r, mat, b0, b1: petals(c, [(r, z), (r, z + h)], 1, mat, 0, .05, b0, b1, 36, 'Hull band')
    band(1.30, .10, 1.50, 'Accent', a1 + 1, a0 + 359)
    band(.52, .035, 1.555, 'Cyan', a1 + 1, a0 + 359)
    for a in (a0, a1):                         # frame of the bay
        d = V((cos(radians(a)), sin(radians(a)), 0))
        loft('Bay frame', Line(curve([c + d * (r - .03) + Z * z for r, z in hull]), Z.cross(d)), 0, 1, lambda s: (.13, .17), 'Accent', .26)
    # Counter with a weighing plate, the dark store behind it.
    top = 1.02
    petals(c, [(1.60, top), (1.60, top + .07)], 1, 'Machined_Steel', 0, .52, a0 + 2, a1 - 2, 24, 'Counter')
    petals(c, [(1.615, top + .005), (1.615, top + .045)], 1, 'Cyan', 0, .02, a0 + 5, a1 - 5, 24, 'Counter light')
    kit.box('Scale', c + V((-.45, 1.26, top + .09)), (.56, .38, .04), 'Graphite', .01)
    kit.box('Scale plate', c + V((-.45, 1.26, top + .115)), (.50, .32, .02), 'Chrome', .005)
    cargo(c + V((-.45, 1.26, top + .125)), (.36, .28, .26), 'Accent')
    bar('Screen arm', c + V((.52, 1.20, top + .05)), c + V((.52, 1.24, top + .34)), .05, .05, 'Graphite', .01)
    display(c + V((.52, 1.28, top + .42)), .46, .30, Y)
    lathe('Store floor', c + Z * .50, Z, [(0, 1.40), (.05, 1.40)], 'Graphite', 40)
    for z in (1.10, 1.62):
        for k in range(5):
            a = radians(50 + 20 * k)
            d = V((cos(a), sin(a), 0))
            q = c + d * .62 + Z * z
            kit.box('Shelf', q - Z * .02, (.30, .36, .035), 'Machined_Steel', 0, (Z.cross(d), d, Z))
            if (k + round(z)) % 4:
                state = (Z.cross(d), d, Z)
                kit.box('Stock', q + Z * .17, (.24, .28, .30), ('Safety_Yellow', 'Teal', 'Ceramic')[(k + round(z)) % 3], .02, state)
                kit.box('Stock strap', q + Z * .17, (.25, .07, .31), 'Graphite', 0, state)
    lathe('Store core', c + Z * .5, Z, [(0, .44), (1.75, .44)], 'Graphite', 24)
    petals(c, [(1.04, 2.08), (.80, 2.24)], 1, 'Bay_Light', 0, .03, a0 + 12, a1 - 12, 16, 'Bay light')
    # The upper plate of the hull is folded up as a roof on two rams.
    hinge = c + V((0, .86, 2.36))
    flap = [(1.42, 1.42), (1.40, 1.50), (1.22, 1.95), (.96, 2.32)]
    turn_ = Matrix.Translation(hinge) @ Matrix.Rotation(radians(62), 4, 'X') @ Matrix.Translation(-hinge)
    folded = made(petals, c, flap, 3, 'Ceramic', .05, .07, a0 + 6, a1 - 6, 5, 'Roof plate')
    folded += made(petals, c, [(r - .08, z) for r, z in flap], 1, 'Graphite', 0, .03, a0 + 7, a1 - 7, 14, 'Roof lining')
    folded += made(petals, c, [(1.435, 1.42), (1.435, 1.48)], 1, 'Accent', 0, .11, a0 + 6, a1 - 6, 18, 'Roof edge')
    for o in folded:
        o.data.transform(turn_)
    for s in (-1, 1):
        kit.cyl('Roof hinge', hinge + X * s * .40 - Y * .02, hinge + X * s * .62 - Y * .02, .055, 'Graphite', sides=16)
        a = radians(90 - s * 47)
        foot, tip = c + V((cos(a) * 1.40, sin(a) * 1.40, 1.42)), turn_ @ (c + V((cos(a) * 1.20, sin(a) * 1.20, 1.76)))
        kit.cyl('Roof ram', foot, foot.lerp(tip, .55), .045, 'Accent', sides=14)
        kit.cyl('Roof rod', foot.lerp(tip, .5), tip, .026, 'Chrome', sides=12)
    # Name board on two arms over the roof; the game writes on it.
    kit.box('Name board', (0, 1.02, G + 3.05), (2.56, .10, .95), 'Graphite', .03)
    for s in (-1, 1):
        kit.box('Board end', (s * 1.33, 1.02, G + 3.05), (.12, .14, 1.03), 'Ceramic', .03)
        kit.box('Board foot', (s * 1.33, 1.02, G + 2.50), (.13, .15, .08), 'Accent', .02)
        bar('Board arm', c + V((s * .42, .36, 2.52)), (s * .80, .98, G + 2.80), .09, .09, 'Graphite', .015, X)
    # Four landing legs with red dampers.
    for a in (18, 162, 222, 318):
        d = V((cos(radians(a)), sin(radians(a)), 0))
        rib(curve([c + d * 1.42 + Z * 1.32, c + d * 1.72 + Z * .92, c + d * 1.80 + Z * .12], 24), (.24, .16), (.22, .14), Z.cross(d), (.52,), (1,), bolts=False)
        bar('Leg stay', c + d * 1.30 + Z * .34, c + d * 1.76 + Z * .50, .08, .08, 'Graphite', .01, Z.cross(d))
        lathe('Leg foot', c + d * 1.76 - Z * .02, Z, [(0, .20), (.05, .20), (.09, .13), (.18, .10)], 'Graphite', 20)
    # Rear: ladder up to the roof hatch, power unit below.
    machine(0, MID - 1.48, .74, .40, .92, z=G + .04, cols=1)
    kit.box('Unit light', (0, MID - 1.695, G + .76), (.30, .02, .04), 'Status', 0)
    cable('Unit cable', [c + V((.30, -1.55, .60)), c + V((.62, -1.66, .40)), c + V((.80, -1.36, .60))], .035, 'Graphite')
    # Collar of the parachute, mast with a slowly turning antenna.
    lathe('Chute collar', c + Z * 2.50, Z, [(0, .66), (.06, .70), (.20, .70), (.26, .62)], 'Accent', 40)
    lathe('Chute lid', c + Z * 2.70, Z, [(0, .60), (.08, .60), (.18, .46), (.24, .20)], 'Ceramic', 40)
    m = c + V((0, -.02, 0))
    lathe('Mast', m + Z * 2.86, Z, [(0, .17), (.10, .19), (.16, .10), (1.02, .075), (1.06, .13), (1.16, .13)], 'Graphite', 20)
    head = m + Z * 4.02

    def antenna():
        lathe('Antenna drum', head, Z, [(0, .11), (.03, .13), (.16, .13), (.20, .08)], 'Accent', 24)
        dish = [(r, .30 * r * r / .16) for r in (.05, .15, .25, .34, .40)]
        o = made(petals, V((0, 0, 0)), dish, 6, 'Ceramic', .02, .03, 0, 360, 4, 'Dish')
        o += made(lathe, 'Dish back', V((0, 0, -.06)), Z, [(0, .06), (.05, .14), (.07, .14)], 'Graphite', 20)
        o += made(kit.cyl, 'Feed', V((0, 0, .0)), V((0, 0, .36)), .014, 'Machined_Steel', sides=8)
        o += made(lathe, 'Feed tip', V((0, 0, .34)), Z, [(0, .03), (.06, .045), (.08, .02)], 'Accent', 12)
        place = Matrix.Translation(head + V((0, .13, .42))) @ Matrix.Rotation(radians(-62), 4, 'X')
        for q in o:
            q.data.transform(place)
        bar('Dish fork', head + Z * .16, head + V((0, .10, .42)), .09, .07, 'Graphite', .01, X)
        kit.box('Dish weight', head + V((0, -.16, .20)), (.16, .20, .14), 'Graphite', .02)
        kit.cyl('Antenna rod', head + V((0, -.10, .2)), head + V((0, -.10, .92)), .016, 'Graphite', sides=8)
        lathe('Antenna light', head + V((0, -.10, .92)), Z, [(0, .03), (.03, .05), (.09, .05), (.12, .02)], 'Status', 14)
    spin(made(antenna), head, Z, 160)
    # Goods that wait beside the counter.
    cargo((-1.42, 1.02, G + .02), (.52, .52, .44), 'Ceramic')
    cargo((-1.40, 1.04, G + .46), (.42, .42, .34), 'Safety_Yellow')


# ---------------------------------------------------------------- field workshop: grows with the settlers' work
def spot(a, b, z=0.0):
    """Place in the cell of the workshop: a along the bench (x of the game), b towards its working side (z of the game)."""
    return V((b, MID + a, G + z))


BENCH, KILN, PILE = (-.95, -.95), (.62, -.85), (.72, .62)


def hand_hammer(p, u, v):
    """The compact breaker of the settlers, lying on the bench: u along the tool, v towards its grip."""
    n = u.cross(v)
    ax = (u, v, n)
    kit.box('Tool body', p, (.26, .10, .09), 'Ceramic', .02, ax)
    kit.box('Tool collar', p + u * .15, (.05, .09, .085), 'Accent', .012, ax)
    kit.cyl('Tool bit', p + u * .17, p + u * .36, .014, 'Machined_Steel', sides=8)
    kit.box('Tool grip', p - u * .07 + v * .11, (.055, .16, .05), 'Rubber', .012, ax)
    kit.box('Tool light', p + n * .047, (.12, .02, .006), 'Status', 0, ax)


def vice(p):
    kit.box('Vice foot', p + Z * .04, (.16, .16, .08), 'Graphite', .02)
    for s, mat in ((-1, 'Graphite'), (1, 'Accent')):
        kit.box('Vice jaw', p + V((s * .055, 0, .13)), (.05, .15, .12), mat, .012)
    kit.cyl('Vice spindle', p + V((.06, 0, .10)), p + V((.20, 0, .10)), .013, 'Chrome', sides=8)
    kit.cyl('Vice handle', p + V((.19, -.06, .10)), p + V((.19, .06, .10)), .008, 'Machined_Steel', sides=6)


def folding_bench():
    h = .84
    for s in (-1, 1):                          # two leaves on a red hinge
        c = spot(BENCH[0] + s * .325, BENCH[1], h)
        kit.box('Leaf', c, (.66, .63, .05), 'Ceramic', .018)
        kit.box('Leaf core', c - Z * .035, (.58, .56, .03), 'Graphite', .008)
        kit.box('Leaf edge', c + X * .333 - Z * .002, (.012, .50, .040), 'Cyan', 0)
    kit.cyl('Leaf hinge', spot(BENCH[0], BENCH[1] - .33, h - .03), spot(BENCH[0], BENCH[1] + .33, h - .03), .028, 'Accent', sides=12)
    for b in (-.25, .25):                      # scissor legs with a common axle
        for s in (-1, 1):
            foot, tip = spot(BENCH[0] + s * .54, BENCH[1] + b, .03), spot(BENCH[0] - s * .46, BENCH[1] + b, h - .05)
            side = X * (.018 * s)
            bar('Folding leg', foot + side, tip + side, .034, .06, 'Graphite', .008, X)
            kit.box('Leg pad', foot + side - Z * .008, (.09, .13, .04), 'Rubber', .01)
        kit.cyl('Leg axle', spot(BENCH[0] + .04, BENCH[1] + b - .05, h * .47), spot(BENCH[0] + .04, BENCH[1] + b + .05, h * .47), .035, 'Accent', sides=14)
    kit.cyl('Leg tie', spot(BENCH[0] + .04, BENCH[1] - .25, h * .47), spot(BENCH[0] + .04, BENCH[1] + .25, h * .47), .014, 'Machined_Steel', sides=8)
    vice(spot(BENCH[0] + .46, BENCH[1] + .16, h + .025))
    hand_hammer(spot(BENCH[0] - .22, BENCH[1] + .05, h + .075), Y, X)


def kiln():
    c = spot(*KILN)
    for k in range(3):
        a = radians(30 + 120 * k)
        d = V((cos(a), sin(a), 0))
        bar('Kiln leg', c + d * .30 + Z * .30, c + d * .47 + Z * .03, .10, .08, 'Graphite', .015, Z.cross(d))
        lathe('Kiln foot', c + d * .47, Z, [(0, .10), (.03, .10), (.05, .06)], 'Graphite', 14)
    lathe('Kiln core', c + Z * .20, Z, [(0, .30), (.06, .42), (.50, .42), (.80, .28), (1.0, .13)], 'Graphite', 32)
    skin = [(.44, .26), (.49, .36), (.49, .62), (.42, .86), (.29, 1.06), (.17, 1.17)]
    petals(c, skin, 5, 'Ceramic', .035, .05, 35, 325, 5, 'Kiln shell')
    petals(c, [(.47, .74), (.38, .95), (.29, 1.06), (.17, 1.17)], 1, 'Ceramic', .035, .05, 325, 395, 6, 'Kiln shell')
    lathe('Kiln band', c + Z * .22, Z, [(0, .43), (.02, .475), (.07, .475), (.09, .44)], 'Accent', 36)
    lathe('Kiln neck', c + Z * 1.12, Z, [(0, .19), (.03, .21), (.10, .21), (.13, .16)], 'Accent', 24)
    lathe('Kiln flue', c + Z * 1.22, Z, [(0, .12), (.30, .11), (.32, .15), (.38, .15), (.40, .09)], 'Graphite', 24)
    m = c + V((.44, 0, .50))                   # mouth towards the working side
    kit.box('Kiln glow', m - X * .02, (.03, .34, .28), 'Glow', 0)
    kit.ring('Kiln mouth', m + X * .02, kit.cutrect(.50, .42, .10), kit.cutrect(.34, .27, .06), .12, 'Graphite', Y, Z, .015)
    kit.box('Kiln sill', m + V((.10, 0, -.20)), (.20, .44, .04), 'Machined_Steel', .008)


def pile():
    """Charcoal under a cast cover: the old mound, now with a lid that keeps the air out."""
    c = spot(*PILE)
    socle(c, .40, .16, 2, .10, 11)
    lathe('Pile core', c + Z * .12, Z, [(0, .38), (.10, .37), (.30, .25), (.36, .10)], 'Black_Iron', 24)
    petals(c, [(.41, .20), (.39, .30), (.28, .46), (.15, .54)], 6, 'Graphite', .05, .04, 0, 360, 3, 'Pile cover')
    lathe('Pile ember', c + Z * .165, Z, [(0, .400), (.045, .400)], 'Glow', 28)
    lathe('Pile lid', c + Z * .50, Z, [(0, .17), (.03, .19), (.08, .19), (.11, .13)], 'Accent', 24)
    cable('Pile pipe', [c + Z * .58, c + Z * .74, c + V((-.10, 0, .84)), c + V((-.24, 0, .84))], .035, 'Machined_Steel')
    for x, y in ((.40, -.34), (.50, .22), (-.28, .46)):
        lump(c + V((x, y, .05)), .075, 'Black_Iron', 'Charcoal')


def metal_bench():
    a0, b0 = BENCH
    h = .92
    kit.box('Bench top', spot(a0, b0, h), (.74, 1.46, .06), 'Machined_Steel', .015)
    kit.box('Bench core', spot(a0, b0, h - .06), (.66, 1.36, .07), 'Graphite', .012)
    kit.box('Bench light', spot(a0, b0 + .372, h), (.012, 1.20, .044), 'Cyan', 0)
    for s in (-1, 1):                          # one rib each: foot, leg and arm for the lamp
        rib(curve([spot(a0 + s * .62, b0 + .30, .05), spot(a0 + s * .62, b0 + .04, .16), spot(a0 + s * .62, b0 - .24, .52), spot(a0 + s * .62, b0 - .33, 1.05), spot(a0 + s * .62, b0 - .20, 1.52), spot(a0 + s * .62, b0 + .10, 1.76)], 40),
            (.12, .08), (.14, .09), Y, (.56,), (1,), bolts=False)
        kit.box('Rib foot', spot(a0 + s * .62, b0 + .28, .03), (.24, .16, .06), 'Graphite', .015)
        bar('Top stay', spot(a0 + s * .62, b0 - .22, .56), spot(a0 + s * .62, b0 + .26, h - .08), .07, .07, 'Graphite', .012, Y)
    kit.box('Lamp bar', spot(a0, b0 + .08, 1.76), (.12, 1.26, .06), 'Ceramic', .02)
    kit.box('Lamp', spot(a0, b0 + .08, 1.725), (.06, 1.10, .02), 'Bay_Light', 0)
    # Tool wall with the charging cradle, drawer below.
    kit.box('Tool wall', spot(a0, b0 - .34, 1.24), (.03, 1.12, .44), 'Graphite', .01)
    hand_hammer(spot(a0 - .26, b0 - .27, 1.32), Y, -Z)
    kit.box('Cradle', spot(a0 - .28, b0 - .30, 1.32), (.06, .10, .16), 'Accent', .015)
    display(spot(a0 + .28, b0 - .315, 1.27), .40, .28, X)
    machine(b0 - .02, MID + a0 + .20, .50, .62, .50, z=G + .22, cols=1)
    kit.box('Drawer grip', spot(a0 + .20, b0 + .26, .56), (.03, .30, .03), 'Machined_Steel', .008)
    cargo(spot(a0 - .34, b0, .10), (.40, .36, .32), 'Safety_Yellow')
    kit.box('Bench shelf', spot(a0, b0 - .02, .08), (.44, 1.16, .035), 'Graphite', .008)
    vice(spot(a0 + .48, b0 + .20, h + .03))
    # Small jointed arm that holds the work piece.
    p = spot(a0 - .46, b0 - .12, h + .03)
    lathe('Arm foot', p, Z, [(0, .09), (.05, .09), (.08, .06)], 'Graphite', 18)
    e, f = p + V((.02, .06, .34)), p + V((.16, .34, .22))
    bar('Arm link', p + Z * .06, e, .05, .05, 'Ceramic', .012, X)
    bar('Arm link', e, f, .042, .042, 'Ceramic', .012, X)
    for q in (e, f):
        lathe('Arm joint', q - X * .04, X, [(0, .035), (.01, .045), (.07, .045), (.08, .035)], 'Accent', 16)
    kit.cyl('Arm tip', f, f - Z * .12, .014, 'Chrome', .006, 10)


def workshop(stage):
    def run():
        (metal_bench if stage > 2 else folding_bench)()
        if stage > 1:
            kiln()
            pile()
    return run


# ---------------------------------------------------------------- homes of the settlers around a supply hub
# Three shapes, so that a village does not repeat itself. The body stays within 1.3 m of the middle (collision in the game),
# only the rock below, the step and the planters reach further. The door looks along +y.
WARM = 'Home_Light'


def porthole(p, n, r=.24):
    """Round window: red ring in a dark seat, warm light behind it."""
    p, n = V(p), V(n).normalized()
    lathe('Port seat', p - n * .10, n, [(0, r + .10), (.12, r + .10), (.16, r + .06)], 'Graphite', 24)
    lathe('Port ring', p + n * .03, n, [(0, r + .065), (.05, r + .055), (.07, r + .01), (.03, r)], 'Accent', 24)
    lathe('Port light', p + n * .055, n, [(0, r + .01), (.012, r + .008), (.02, 0)], WARM, 20)


def door(y, w=.80, h=1.72, z=.30, leaf='Accent', hood=.44):
    """Entrance with a hood, a lamp and a step; y is the plane of the door."""
    c = V((0, y, G + z + h / 2))
    before = set(bpy.data.objects)
    hatch(c, Y, w, h, WARM)
    for o in set(bpy.data.objects) - before:
        if o.name.startswith('Door leaf'):
            o.data.materials.clear()
            o.data.materials.append(kit.M[leaf])
    top = G + z + h + .26
    kit.box('Hood', (0, y + .10, top), (w + hood, .50, .07), 'Ceramic', .02)
    kit.box('Hood edge', (0, y + .355, top), (w + hood - .04, .02, .035), 'Cyan', 0)
    for s in (-1, 1):
        bar('Hood stay', (s * (w / 2 + .16), y + .02, top - .34), (s * (w / 2 + .16), y + .28, top - .03), .05, .05, 'Accent', .01, X)
    kit.box('Step', (0, y + .30, G + z - .06), (w + .34, .56, .10), 'Machined_Steel', .015)
    kit.box('Step foot', (0, y + .26, G + z - .20), (w + .10, .44, .20), 'Graphite', .02)


def planter(x, y, w=.62, side=X):
    """Trough with salad: the settlers grow a little of their food at the door."""
    c = V((x, y, G + .24))
    v = Z.cross(side)
    kit.box('Trough', c, (w, .26, .24), 'Ceramic', .03, (side, v, Z))
    kit.box('Trough band', c - Z * .06, (w + .012, .272, .05), 'Accent', .008, (side, v, Z))
    kit.box('Soil', c + Z * .115, (w - .07, .19, .02), 'Soil', 0, (side, v, Z))
    for i in range(4):
        plant(c + side * (w * (-.33 + .22 * i)) + Z * .12, .13, 'Salad' if i % 2 else 'Leaf')


def flue(p, h=.50):
    p = V(p)
    lathe('Flue', p, Z, [(0, .15), (.05, .17), (.12, .17), (.15, .10), (h, .10), (h + .02, .15), (h + .09, .15), (h + .12, .08)], 'Graphite', 20)
    lathe('Flue band', p + Z * h * .62, Z, [(0, .102), (.0, .118), (.06, .118), (.06, .102)], 'Accent', 20)


def home_dome():
    """Low dome of six plates, round windows, a skylight on top."""
    c = V((0, MID, G))
    socle((0, MID), 1.02, .20, 3, .15, 13)
    hull = [(1.20, .22), (1.25, .55), (1.24, 1.05), (1.14, 1.52), (.94, 1.96), (.66, 2.28), (.40, 2.44)]
    lathe('Dome core', c, Z, [(z, r - .07) for r, z in hull], 'Graphite', 40)
    petals(c, hull, 6, 'Ceramic', .05, .06, 30, 390, 6, 'Dome plate')
    petals(c, [(1.262, .62), (1.262, .72)], 1, 'Accent', 0, .05, 118, 422, 40, 'Dome band')
    loft('Porch', Line([V((0, MID + .70, G + 1.25)), V((0, MID + 1.28, G + 1.25))], X), 0, 1, lambda s: (1.18, 2.14), 'Ceramic', .16)
    door(MID + 1.28)
    for a in (208, 332):
        d = V((cos(radians(a)), sin(radians(a)), .16)).normalized()
        porthole(c + V((d.x, d.y, 0)) * 1.21 + Z * 1.30, d, .27)
    d = V((0, -1, .16)).normalized()
    porthole(c + d * 1.20 + Z * 1.12, d, .27)
    lathe('Skylight collar', c + Z * 2.38, Z, [(0, .46), (.05, .50), (.15, .50), (.19, .43)], 'Accent', 32)
    lathe('Skylight', c + Z * 2.55, Z, [(0, .42), (.10, .36), (.17, .22), (.20, .04)], WARM, 28)
    flue(c + V((-.62, -.46, 2.02)), .62)
    planter(.94, MID + 1.26, .60)


def home_barrel():
    """Half barrel on a plinth: red hoops, one large lit gable beside the door, solar foil on the roof."""
    c = V((0, MID, G + 1.02))
    socle((0, MID), 1.02, .20, 3, .15, 11)
    kit.box('Plinth', (0, MID, G + .43), (2.30, 2.34, .86), 'Graphite', .06)
    for s in (-1, 1):
        kit.box('Plinth skin', (s * 1.165, MID, G + .56), (.05, 2.16, .44), 'Ceramic', .015)
    vault(c, 1.10, 1.16, -1.20, 1.20, -8, 188, 'Graphite', 22, 'Barrel core')
    for i in range(3):
        y = -.80 + .80 * i
        for a0, a1 in ((-4, 58), (61, 119), (122, 184)):
            vault(c, 1.16, 1.215, y - .36, y + .36, a0, a1, 'Ceramic', 8, 'Barrel plate')
    for y in (-1.20, -.40, .40, 1.20):
        vault(c, 1.10, 1.265, y - .045, y + .045, -6, 186, 'Accent' if abs(y) > 1 else 'Graphite', 22, 'Hoop')
    # Gables: dark wall, a fan of lit panes over the door, one tall window behind.
    for s in (-1, 1):
        kit.plate('Gable', c + Y * s * 1.12, [(cos(radians(-10 + 10 * i)) * 1.12, sin(radians(-10 + 10 * i)) * 1.12) for i in range(21)], .07, 'Ceramic', X * s, Z, 0)
    yf = MID + 1.16
    for a in (26, 50, 130, 154):
        d = V((cos(radians(a)), 0, sin(radians(a))))
        kit.box('Gable frame', c + d * .80 + Y * 1.17, (.36, .06, .30), 'Graphite', .02, (d, Y, d.cross(Y)))
        kit.box('Gable pane', c + d * .80 + Y * 1.20, (.29, .03, .23), WARM, 0, (d, Y, d.cross(Y)))
    door(yf + .02, .78, 1.60, .22, 'Safety_Yellow', .10)
    window((0, MID - 1.17, G + 1.45), .96, .62, WARM, -Y)
    # Foil on the sunny side of the roof, a flue on the other.
    for i in range(2):
        for j in range(3):
            a = radians(62 - 17 * j)
            d = V((cos(a), 0, sin(a)))
            kit.box('Foil frame', c + d * 1.235 + Y * (-.40 + .80 * i), (.02, .64, .31), 'Machined_Steel', .004, (d, Y, d.cross(Y)))
            kit.box('Foil', c + d * 1.250 + Y * (-.40 + .80 * i), (.012, .58, .26), 'Silicon', 0, (d, Y, d.cross(Y)))
    flue(c + V((-.55, -.62, 1.00)), .55)
    planter(-.90, MID + 1.36, .56)


def home_tower():
    """Two storeys: a narrow foot and a wider room above it with a belt of windows."""
    c = V((0, MID, G))
    socle((0, MID), 1.00, .20, 3, .15, 12)
    foot = [(1.06, .22), (1.08, .60), (1.06, 1.30), (1.02, 2.02)]
    lathe('Foot core', c, Z, [(z, r - .06) for r, z in foot], 'Graphite', 36)
    petals(c, foot, 5, 'Ceramic', .05, .05, 54, 414, 6, 'Foot plate')
    lathe('Storey collar', c + Z * 2.00, Z, [(0, 1.02), (.05, 1.12), (.17, 1.12), (.22, 1.04)], 'Accent', 40)
    room = [(1.10, 2.22), (1.27, 2.36), (1.29, 2.62)]
    top = [(1.29, 3.12), (1.27, 3.32), (1.10, 3.56), (.70, 3.74), (.42, 3.79)]
    lathe('Room core', c, Z, [(2.24, 1.04), (2.40, 1.20), (3.30, 1.20), (3.54, 1.02), (3.72, .60), (3.76, .30)], 'Graphite', 40)
    petals(c, room, 8, 'Ceramic', .04, .06, 0, 360, 4, 'Room plate')
    petals(c, top, 8, 'Ceramic', .04, .06, 0, 360, 4, 'Roof plate')
    for k in range(8):                         # the belt: lit panes with one closed shutter in between
        a = radians(22.5 + 45 * k)
        d = V((cos(a), sin(a), 0))
        lit = k not in (3, 6)
        petals(c, [(1.235, 2.66), (1.235, 3.08)], 1, WARM if lit else 'Teal', 0, .03, 45 * k + 5, 45 * k + 40, 6, 'Belt pane')
        e = V((cos(radians(45 * k)), sin(radians(45 * k)), 0))
        kit.box('Belt post', c + e * 1.245 + Z * 2.87, (.07, .11, .54), 'Graphite', .015, (e, Z.cross(e), Z))
    loft('Porch', Line([V((0, MID + .60, G + 1.19)), V((0, MID + 1.12, G + 1.19))], X), 0, 1, lambda s: (1.14, 2.02), 'Ceramic', .16)
    door(MID + 1.12, .78, 1.62, .30, 'Teal')
    d = V((0, -1, 0))
    porthole(c + d * 1.05 + Z * 1.30, d, .24)
    ladder(c + V((-1.04, 0, 0)), -X, G + .35, G + 2.0, .36)
    lathe('Roof hatch', c + Z * 3.76, Z, [(0, .42), (.04, .46), (.12, .46), (.16, .36), (.20, .10)], 'Accent', 28)
    machine(.60, MID - .30, .42, .42, .30, z=G + 3.62, cols=1)
    kit.cyl('Aerial', c + V((-.52, -.30, 3.62)), c + V((-.52, -.30, 4.55)), .018, 'Graphite', sides=8)
    lathe('Aerial light', c + V((-.52, -.30, 4.53)), Z, [(0, .03), (.03, .05), (.09, .05), (.12, .02)], 'Status', 12)
    planter(1.02, MID + 1.10, .56)


PARTS = {'Station': station, **{f'Werkstatt{n}': workshop(n) for n in (1, 2, 3)},
         'Haus1': home_dome, 'Haus2': home_barrel, 'Haus3': home_tower}
