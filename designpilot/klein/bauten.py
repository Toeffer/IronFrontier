"""Small parts of ../bauteile.py in the measures and directions of the game: belts at .61 m, tracks low enough to drive over.

The lab leads goods and rails along x, which is z in the game; what faces the front there (-y) faces +z here."""
import importlib.util
import sys
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent.parent)]
import bauteile as B
from bauteile import *

B.H = .61
B.goods = B.heap = lambda *_, **__: None             # goods are drawn by the game, loose stones are too fine
spec = importlib.util.spec_from_file_location('gebaeude7_bauten', Path(__file__).resolve().parent.parent / 'gebaeude7' / 'bauten.py')
g7 = importlib.util.module_from_spec(spec)            # containers and wheels of the freight yard
spec.loader.exec_module(g7)
older = g.finishes


def finishes():
    older()
    kit.M['Ore_Slate'] = base.finish('Bed', (.115, .108, .100), 0, .95, 'plain', .0010, .4, .5)      # as a baked surface
    kit.M['Tyre'] = base.finish('Tyre', (.024, .024, .026), 0, .80, 'plain', .0015, dust=.25)                     # it turns, so no mud at the bottom


g.finishes = finishes


def turned(build, angle):
    def run():
        with posed(Matrix.Rotation(radians(angle), 4, 'Z')):
            build()
    return run


def low(build):
    """Vehicles stand on the ground of the game, so the rails may only be a hand high."""
    def run():
        with posed(Matrix.Diagonal((1, 1, .48, 1))):
            build()
    return run


def track_both():
    """Rails along both axes, for bends and crossings of tracks."""
    for s in (0, 90):
        with posed(Matrix.Rotation(radians(s), 4, 'Z')):
            rail()
    kit.box('Track slab', (0, 0, .07), (3.998, 3.998, .14), 'Ore_Slate', .02)
    kit.box('Track plate', (0, 0, .17), (2.5, 2.5, .12), 'Concrete', .03)


def crossing_both():
    kit.box('Road bed', (0, 0, .03), (3.99, 3.99, .10), 'Concrete', .012)
    for s in (0, 90):
        with posed(Matrix.Rotation(radians(s), 4, 'Z')):
            for q in (-1, 1):
                kit.box('Groove', (0, q * .72, .086 + s * 1e-5), (3.98, .26, .030), 'Black_Iron', 0)
            rail(low=True)
    kit.plate('Rubber mat', (0, 0, .090), kit.cutrect(1.10, 1.10, .05), .035, 'Rubber', X, Y, .006)
    for x in (-1.42, 1.42):
        for y in (-1.42, 1.42):
            kit.plate('Road plate', (x, y, .085), kit.cutrect(1.02, 1.02, .08), .04, 'Graphite', X, Y, .008)
        kit.plate('Rubber mat', (x, 0, .090), kit.cutrect(1.0, 1.10, .05), .035, 'Rubber', X, Y, .006)
        kit.plate('Rubber mat', (0, x, .090), kit.cutrect(1.10, 1.0, .05), .035, 'Rubber', X, Y, .006)


# ---------------------------------------------------------------- mast and drilling tower
def grid_pole():
    """Mast that links two power grids: transformer on a bracket below the cross arm, wired overhead."""
    g.pole()
    z = 3.55
    for s in (-1, 1):
        bar('Bracket', (.10, s * .22, z - .10), (.98, s * .22, z - .10), .09, .12, 'Graphite', .012, Z)
        bar('Bracket stay', (.13, s * .22, z - .72), (.86, s * .22, z - .14), .06, .06, 'Graphite', .010)
    kit.box('Pole clamp', (0, 0, z - .10), (.36, .56, .16), 'Accent', .02)
    kit.box('Transformer', (.62, 0, z + .38), (.62, .74, .78), 'Shell', .05)
    kit.box('Transformer band', (.62, 0, z + .12), (.635, .755, .05), 'Accent', .004)
    kit.box('Transformer lid', (.62, 0, z + .80), (.70, .82, .07), 'Graphite', .02)
    for s in (-1, 1):
        for i in range(7):
            kit.box('Cooling fin', (.38 + i * .08, s * .42, z + .38), (.022, .11, .60), 'Graphite', .004)
    kit.box('Status light', (.938, .20, z + .52), (.012, .05, .16), 'Status', .003)
    for i in (-1, 0, 1):
        y = i * .26
        m3.insulator((.62, y, z + .83))
        kit.box('Bushing cap', (.62, y, z + 1.07), (.07, .07, .04), 'Copper', .006)
        end = V((.06, i * g.SPREAD, g.LINE_Z))
        kit.hose('Drop lead', [(.62, y, z + 1.08), (.60, y * 1.3, z + 1.45), (.36, i * .62, z + 2.10), end], .018, 'Graphite')


m3 = g.m3


def miner():
    """The drilling tower on the ground of the game: the outlet sinks to belt height and stands on the line."""
    m3.tower()
    m3.crown()
    m3.drill()
    m3.electrics()
    with posed(Matrix.Translation((0, .55, -.71))):
        lift = m3.bar
        m3.bar = lambda name, *rest: name == 'Ore lift' or lift(name, *rest)
        m3.processing()
        m3.bar = lift
    kit.box('Ore chute', (.80, 0, .92), (.44, .46, .30), 'Graphite', .03)
    kit.box('Chute lid', (.80, 0, 1.08), (.48, .50, .04), 'Accent', .012)


# ---------------------------------------------------------------- vehicles: nose at +x, wheels on the ground, 3.6 to 3.8 m long
def extrude(name, points, half, mat, bevel):
    k = len(points)
    verts = [V((a, s * half, b)) for s in (-1, 1) for a, b in points]
    kit.mesh(name, verts, [tuple(range(k)), tuple(reversed(range(k, 2 * k)))] + [(i + k, (i + 1) % k + k, (i + 1) % k, i) for i in range(k)], mat, bevel)


def windscreen(a, b, width):
    """Dark glass between two points of the nose, lower one first."""
    a, b = V((a[0], 0, a[1])), V((b[0], 0, b[1]))
    v = (b - a).normalized()
    kit.plate('Windscreen', (a + b) / 2 + Y.cross(v) * .012, kit.cutrect(width, (b - a).length * .84, .05), .03, 'Black_Iron', Y, v, .004)


ROAD = .105                                          # surface of the road in the game


def road_wheel(x, s, r=.355, w=.28):
    """Round tyre with tread blocks; the spokes show that it turns."""
    n, c = Y * s, V((x, s * .68, r))
    lathe('Tyre', c - n * w / 2, n, [(0, r * .58), (.015, r * .86), (.065, r * .985), (w - .065, r * .985), (w - .015, r * .86), (w, r * .62), (w - .03, r * .57)], 'Tyre', 30)
    for i in range(15):
        d = V((cos(i * tau / 15), 0, sin(i * tau / 15)))
        for q in (-1, 1):
            kit.box('Tread', c + d * (r - .008) + n * q * .055, (.068, .095, .016), 'Tyre', 0, (n.cross(d), n, d))
    face = c + n * (w / 2 - .035)
    lathe('Wheel dish', face - n * .03, n, [(0, r * .60), (.01, r * .58), (.015, r * .10)], 'Graphite', 20)
    kit.ring('Wheel ring', face, g.circle(r * .60), g.circle(r * .49), .035, 'Shell', X * s, Z, 0)
    for i in range(5):
        d = V((cos(i * tau / 5), 0, sin(i * tau / 5)))
        kit.box('Wheel spoke', face + d * r * .30, (.050, .030, r * .46), 'Shell', 0, (n.cross(d), n, d))
    lathe('Wheel hub', face - n * .01, n, [(0, r * .20), (.035, r * .20), (.050, r * .13)], 'Accent', 14)


def truck(loaded):
    build = truck_body(loaded)

    def run():
        with posed(Matrix.Translation((0, 0, ROAD))):
            build()
    return run


def truck_body(loaded):
    def run():
        kit.box('Truck frame', (-.02, 0, .66), (3.5, .78, .20), 'Graphite', .03)
        for x in (1.16, -.70, -1.47):
            for s in (-1, 1):
                road_wheel(x, s)
        nose = [(.62, .78), (1.74, .78), (1.80, 1.28), (1.58, 2.10), (1.42, 2.24), (.62, 2.24)]
        extrude('Cab', nose, .82, 'Shell', .06)
        windscreen(nose[2], nose[3], 1.38)
        kit.box('Cab back', (.60, 0, 1.52), (.06, 1.50, 1.30), 'Graphite', .02)
        for s in (-1, 1):
            kit.plate('Side window', (1.10, s * .825, 1.74), kit.cutrect(.62, .50, .07), .02, 'Black_Iron', X * -s, Z, .004)
            kit.box('Door stripe', (1.12, s * .830, 1.20), (.92, .012, .07), 'Accent', .002)
            kit.box('Head lamp', (1.78, s * .56, 1.04), (.05, .30, .09), 'Cyan', .01)
            kit.box('Tail lamp', (-1.79, s * .60, .80), (.03, .24, .07), 'Accent', .006)
            kit.box('Battery', (.20, s * .58, .62), (.86, .42, .40), 'Shell', .04)
            kit.box('Battery light', (.20, s * .795, .70), (.52, .012, .03), 'Status', 0)
            kit.box('Wheel guard', (-1.09, s * .68, .79), (1.42, .30, .05), 'Graphite', .015)
        kit.box('Bumper', (1.75, 0, .66), (.16, 1.62, .24), 'Graphite', .04)
        kit.box('Roof lamp', (1.10, 0, 2.27), (.09, .80, .06), 'Cyan', .01)
        kit.box('Truck bed', (-.63, 0, .87), (2.30, 1.56, .10), 'Graphite', .02)
        if loaded:
            g7.container((-.63, 0, 1.58), 1, (2.26, 1.60, 1.30), 'IF 07')
        else:
            flat(-.63, .92, 2.22, 1.50)
    return run


def flat(x, z, length, width):
    """Empty load bed: planks and the locks for a container."""
    for i in range(5):
        kit.box('Bed plank', (x, (i - 2) * width / 5, z + .012), (length - .10, width / 5 - .03, .03), 'Machined_Steel', .006)
    for s in (-1, 1):
        kit.box('Bed rim', (x, s * (width / 2 + .01), z + .03), (length, .06, .09), 'Accent', .010)
        for t in (-1, 1):
            kit.box('Twist lock', (x + t * (length / 2 - .10), s * (width / 2 - .12), z + .06), (.12, .12, .08), 'Shell', .015)


RAIL = .19                                           # top of the rails in the game


def bogie(x):
    z, r = RAIL + .32, .32
    kit.box('Bogie', (x, 0, z), (1.24, .96, .18), 'Graphite', .03)
    for dx in (-.42, .42):
        for s in (-1, 1):
            lathe('Train wheel', (x + dx, s * .63, z), Y * s, [(0, r + .035), (.03, r + .035), (.045, r), (.14, r), (.16, .13), (.20, .12)], 'Machined_Steel', 32)
            for i in range(6):
                d = V((cos(i * tau / 6), 0, sin(i * tau / 6)))
                p = V((x + dx, s * .785, z)) + d * .215
                kit.cyl('Wheel hole', p - Y * s * .02, p + Y * s * .006, .050, 'Black_Iron', sides=12, bevel=0)
            kit.box('Axle box', (x + dx, s * .87, z), (.22, .09, .18), 'Accent', .02)
    for s in (-1, 1):
        kit.box('Bogie frame', (x, s * .86, z + .08), (1.30, .07, .12), 'Graphite', .015)


def locomotive():
    for x in (-1.12, 1.12):
        bogie(x)
    kit.box('Loco frame', (0, 0, .95), (3.72, 1.70, .20), 'Graphite', .04)
    nose = [(-1.82, 1.05), (1.58, 1.05), (1.88, 1.34), (1.74, 1.80), (1.30, 2.54), (1.12, 2.64), (.12, 2.64), (.04, 2.16), (-1.82, 2.16)]
    extrude('Loco body', nose, .88, 'Shell', .05)
    windscreen(nose[3], nose[4], 1.44)
    for s in (-1, 1):
        kit.plate('Side window', (.76, s * .885, 2.18), kit.cutrect(.76, .50, .07), .02, 'Black_Iron', X * -s, Z, .004)
        kit.box('Loco stripe', (-.12, s * .888, 1.28), (3.30, .014, .12), 'Accent', .002)
        kit.box('Loco lamp', (1.835, s * .56, 1.52), (.06, .32, .09), 'Cyan', .01)
        for i in range(3):
            panel((-1.50 + i * .54, s * .88, 1.74), .50, .66, X * -s, Z, 'Graphite')
            kit.box('Charge light', (-1.50 + i * .54, s * .922, 1.94), (.28, .01, .035), 'Status', 0)
    base.label('IF 101', (.72, -.890, 1.58), .20, X, Z, 'Black_Iron')
    fan((-1.24, 0, 2.17), Z, .38)
    fan((-.42, 0, 2.17), Z, .38)
    kit.box('Coupler', (-1.86, 0, .86), (.12, .14, .14), 'Accent', .02)


def wagon(loaded):
    def run():
        for x in (-1.08, 1.08):
            bogie(x)
        kit.box('Wagon', (0, 0, .96), (3.46, 1.62, .20), 'Graphite', .04)
        for s in (-1, 1):
            kit.box('Coupler', (s * 1.76, 0, .86), (.12, .14, .14), 'Accent', .02)
            if loaded:
                g7.container((s * .86, 0, 1.70), 2 + s, (1.66, 1.50, 1.26), 'IF %d' % (31 + s))
        if not loaded:
            flat(0, 1.06, 3.36, 1.52)
    return run


def deck_rail():
    """Handrail on one edge of a deck: 4 m along x of the game, floor at 0."""
    for y in (-1.94, 0, 1.94):
        kit.box('Rail foot', (0, y, .025), (.12, .16, .05), 'Graphite', .008)
        kit.box('Rail post', (0, y, .55), (.055, .055, 1.08), 'Graphite', .008)
    kit.cyl('Handrail', (0, -2, 1.10), (0, 2, 1.10), .034, 'Accent', sides=12, bevel=0)
    for z in (.42, .74):
        kit.cyl('Knee rail', (0, -2, z), (0, 2, z), .018, 'Machined_Steel', sides=8, bevel=0)
    kit.box('Toe board', (0, 0, .10), (.025, 3.99, .13), 'Shell', 0)


signal = lambda track: lambda: rail_signal(None, 1.62, low(track))
PARTS = dict(
    belt=belt, belt_mk2=lambda: belt(True), curve=curve, curve_mk2=lambda: curve(True),
    splitter=lambda: splitter([(0, 0, '')]), merger=lambda: merger([(0, 0, '')]), lift=lift,
    pipe=pipe, pipe_curve=pipe_curve, pipe_tee=pipe_tee, valve=pipe_valve, pipe_riser=pipe_riser,
    deck=platform_deck, stairs=turned(stairs, -90), wall=turned(wall_panel, 90), hand_cart=turned(hand_cart, 180),
    signal_sensor=turned(signal_sensor, 90), signal_controller=turned(signal_controller, 90), road=road,
    rail_track=low(rail_track), rail_trackC=low(track_both), rail_crossing=rail_crossing, rail_crossingC=crossing_both,
    rail_signal=signal(rail_track), rail_signalX=signal(turned(rail_track, 90)), rail_signalC=signal(track_both),
    power_pole=g.pole, power_poleGrid=grid_pole, miner=miner,
    vehicle_truck=truck(True), vehicle_truck_empty=truck(False), vehicle_locomotive=locomotive, vehicle_wagon=wagon(True), vehicle_wagon_empty=wagon(False), deck_rail=deck_rail)

# Status lamps and the lights the game switches, as x, y, z of the game.
LAMPS = dict(miner=(-.60, 4.67, .60), valve=(.30, 1.28, .30), signal_sensor=(0, 2.80, -.10), signal_controller=(-.05, 2.08, .10))
