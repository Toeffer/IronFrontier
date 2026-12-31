"""Second round, fifth group: fuel plant, reactor, spent fuel store, water treatment and chemical plant. Conventions: ../schale.py."""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent)]
import schale as S
from schale import *

SHOW = []
MID = -.55
older = S.finishes


def liquid(name, color, alpha, shine):
    """Clear liquid that glows a little of its own."""
    two.clear(name, color, alpha)
    s = next(x for x in kit.M[name].node_tree.nodes if x.type == 'BSDF_PRINCIPLED').inputs
    s['Emission Color'].default_value, s['Emission Strength'].default_value = (*color, 1), shine


def finishes():
    older()
    M = kit.M
    M['Cherenkov'] = base.lamp('Cherenkov', (.10, .45, 1.0), 1.5)
    M['Uranium'] = base.lamp('Uranium', (.75, .85, .05), .55)
    M['Blue_Light'] = base.lamp('Blue_Light', (.05, .42, 1.0), .9)
    M['Green_Light'] = base.lamp('Green_Light', (.40, .85, .06), .9)
    M['Amber_Light'] = base.lamp('Amber_Light', (1.0, .50, .05), .9)
    M['Bubble'] = base.lamp('Bubble', (.70, .92, 1.0), .7)
    M['White_Hot'] = base.lamp('White_Hot', (1.0, 1.0, 1.0), 1.5)
    M['Foam'] = base.lamp('Foam', (.42, .62, .62), .35)
    liquid('Pool_Water', (.03, .30, .62), .42, .45)
    liquid('Blue_Liquid', (.03, .28, .70), .62, .35)
    liquid('Green_Liquid', (.28, .62, .04), .66, .35)
    liquid('Amber_Liquid', (.85, .38, .03), .66, .35)
    for name, color in (('Raw_Water', (.16, .13, .035)), ('Mud_Water', (.12, .24, .12)), ('Mid_Water', (.05, .34, .36)), ('Clean_Water', (.03, .42, .72))):
        M[name] = base.lamp(name, color, .55)


g.finishes = finishes

PORTS = {
    'Brennelemente': dict(n=3, items=[(0, 0, 2, 'uranium'), (2, 0, 2, 'alloy')], out=[1], head=(3.9, 4.9, 2.85)),
    'Reaktor': dict(n=3, items=[(1, 0, 2, 'fuel')], out=[1], head=(3.6, 4.7, 3.25)),
    'Abklinglager': dict(n=2, items=[(0, 0, 2, 'fuel'), (1, 0, 2, 'fuel')], out=[1]),
    'Wasserwerk': dict(n=2, head=(-2.5, 3.0, 2.75)),
    'Chemie': dict(n=3, items=[(0, 1, 3, 'salt')], out=[0], head=(4.3, .9, 2.65)),
}


def element(q, h=.86, glowing='Uranium'):
    """Fuel element in the size of the belt: seven rods held by two red plates."""
    q = V(q)
    for k in range(6):
        d = V((cos(radians(60 * k)), sin(radians(60 * k)), 0)) * .19
        kit.cyl('Fuel rod', q + d + Z * .06, q + d + Z * h, .078, 'Ceramic', sides=12, bevel=0)
    kit.cyl('Fuel core', q + Z * .06, q + Z * (h - .04), .09, glowing, sides=12, bevel=0)
    for z, t in ((0, .08), (h * .52, .07), (h - .10, .08)):
        kit.plate('Fuel grid', q + Z * (z + t / 2), g.circle(.30, 6), t, 'Accent', X, Y, .01)


def cask(q):
    """Shielded cask with a thick lid."""
    lathe('Cask', q, Z, [(0, .30), (.03, .34), (.66, .34), (.70, .30)], 'Graphite', 28)
    lathe('Cask jacket', V(q) + Z * .12, Z, [(0, .36), (.42, .36)], 'Ceramic', 28)
    lathe('Cask band', V(q) + Z * .28, Z, [(0, .37), (.10, .37)], 'Accent', 28)
    lathe('Cask lid', V(q) + Z * .70, Z, [(0, .26), (.05, .26), (.07, .10)], 'Safety_Yellow', 24)


def bubbles(c, r, z0, z1, count, size=.07, period=40, mat='Bubble'):
    """Bubbles rise in a liquid, every one takes the place of the one above."""
    q, step = kit.RNG, (z1 - z0) / count
    column = [(q.uniform(0, tau), q.uniform(.15, 1) * r, q.uniform(.6, 1.2) * size) for _ in range(3)]

    def rise():
        for i in range(count):
            for a, w, s in column:             # all rows equal: the jump back is not seen
                lathe('Bubble', V(c) + V((cos(a) * w, sin(a) * w, z0 + i * step + a / tau * step * .8)), Z, [(-s, s * .1), (-s * .6, s * .8), (s * .1, s), (s * .7, s * .7), (s, s * .1)], mat, 8)
    bewegung.add(made(rise), c, Z, [(0, 0, 0, 0, 0), (1, 0, 0, step, 0)], period)


# ---------------------------------------------------------------- fuel plant: a fuel element as tall as a tower
def fuel_plant():
    """Six centrifuges stand round the shaft in which the elements are put together: the works looks like what it makes."""
    p = PORTS['Brennelemente']
    item_ports(p)
    c = V((.1, -.45, 0))
    low, high, r, ring_ = 2.35, 9.70, .66, 1.52
    socle(c, 2.75, .56, 4, .22, 17)
    lathe('Tower foot', c + Z * (G + .40), Z, [(0, 2.50), (.08, 2.60), (.62, 2.60), (.74, 2.42), (1.16, 2.30)], 'Graphite', 64)
    lathe('Tower ring', c + Z * (G + .66), Z, [(0, 2.615), (.14, 2.615)], 'Accent', 64)
    lathe('Tower light', c + Z * (G + .92), Z, [(0, 2.605), (.06, 2.605)], 'Uranium', 64)
    # Product shaft in the middle.
    lathe('Shaft', c + Z * low, Z, [(0, .62), (high - low + .4, .62)], 'Uranium', 24)
    for k in range(6):
        d = V((cos(radians(60 * k)), sin(radians(60 * k)), 0))
        bar('Shaft bar', c + d * .70 + Z * low, c + d * .70 + Z * high, .30, .10, 'Graphite', .01, Z.cross(d))
    # Centrifuges: closed housings with a window; the rotor behind it carries stripes.
    marks = [low + .55, (low + high) / 2, high - .55]
    for k in range(6):
        a = radians(60 * k + 30)
        d = V((cos(a), sin(a), 0))
        q = c + d * ring_
        lathe('Centrifuge foot', q + Z * (low - .20), Z, [(0, r), (.05, r + .05), (.26, r + .05), (.31, r - .02)], 'Graphite', 36)
        for z0, z1 in ((low + .15, marks[0] + .75), (marks[1] - 1.15, marks[1] + 1.15), (marks[2] - .75, high - .10)):
            lathe('Centrifuge shell', q + Z * z0, Z, [(0, r - .06), (.05, r), (z1 - z0 - .05, r), (z1 - z0, r - .06)], 'Ceramic', 36)
        lathe('Centrifuge head', q + Z * (high - .10), Z, [(0, r - .05), (.06, r + .04), (.26, r + .04), (.50, r * .55), (.60, r * .30)], 'Accent', 36)

        def rotor():
            for z0, z1 in ((marks[0] + .75, marks[1] - 1.15), (marks[1] + 1.15, marks[2] - .75)):
                lathe('Rotor', q + Z * z0, Z, [(0, r - .12), (z1 - z0, r - .12)], 'Machined_Steel', 32)
                for j in range(3):
                    b = radians(120 * j)
                    e = V((cos(b), sin(b), 0))
                    kit.box('Rotor stripe', q + e * (r - .115) + Z * (z0 + z1) / 2, (.22, .05, z1 - z0), 'Safety_Yellow', 0, (Z.cross(e), e, Z))
        bewegung.add(made(rotor), q, Z, [(0, 0, 0, 0, 0), (1, 0, 0, 0, 360)], 16, ('rotor',))
    # Spacer grids: thick hexagons, open at the back.
    for i, z in enumerate(marks):
        for k in range(6):
            a0, a1 = radians(60 * k), radians(60 * k + 60)
            u, v = (V((cos(t), sin(t), 0)) * 2.72 for t in (a0, a1))
            e = (v - u).normalized()
            if i == 1:
                continue
            bar('Grid', c + u + e * .06 + Z * z, c + v - e * .06 + Z * z, .30, .52, 'Accent', .05, Z.cross(e))
            bar('Grid inner', c + (u + v) * .5 * .97 + Z * z, c + (u + v) * .5 * .40 + Z * z, .16, .34, 'Graphite', .02, e)
    z = marks[0] + .42
    for k in range(6):                         # guide columns at the corners of the grids carry the carriage
        d = V((cos(radians(60 * k)), sin(radians(60 * k)), 0))
        kit.cyl('Carriage column', c + d * 2.86 + Z * (marks[0] - .30), c + d * 2.86 + Z * (marks[2] + .30), .10, 'Chrome', sides=12)
        for m in (marks[0], marks[2]):
            kit.box('Column bracket', c + d * 2.78 + Z * m, (.34, .40, .34), 'Graphite', .04, (d, Z.cross(d), Z))

    def carriage():
        for k in range(6):
            u, v = (V((cos(t), sin(t), 0)) * 2.86 for t in (radians(60 * k), radians(60 * k + 60)))
            e = (v - u).normalized()
            n = Z.cross(e) * -1
            bar('Carriage', c + u + e * .04 + Z * z, c + v - e * .04 + Z * z, .40, .66, 'Accent', .06, Z.cross(e))
            m = c + (u + v) / 2 + Z * z
            kit.box('Carriage panel', m + n * .215, (1.70, .05, .42), 'Ceramic', .02, (e, n, Z))
            kit.box('Carriage lamp', m + n * .245, (1.30, .03, .12), 'Uranium', 0, (e, n, Z))
            kit.box('Carriage shoe', m - n * .34, (.60, .34, .30), 'Graphite', .03, (e, n, Z))
            lathe('Carriage knee', c + u + Z * (z - .40), Z, [(0, .16), (.05, .22), (.75, .22), (.80, .16)], 'Graphite', 12)
    bewegung.add(made(carriage), c + Z * z, Z, eased((0, 0, 0, 0, 0), (.10, 0, 0, 0, 0), (.42, 0, 0, marks[2] - marks[0] - .84, 0), (.52, 0, 0, marks[2] - marks[0] - .84, 0), (.70, 0, 0, (marks[2] - marks[0]) * .45, 0), (.78, 0, 0, (marks[2] - marks[0]) * .45, 0), (.95, 0, 0, 0, 0), (1, 0, 0, 0, 0)), 140)
    # Head piece with the handle of a fuel element.
    lathe('Head plate', c + Z * (high + .42), Z, [(0, 2.05), (.06, 2.18), (.30, 2.18), (.36, 2.02)], 'Graphite', 6)
    lathe('Head light', c + Z * (high + .55), Z, [(0, 2.19), (.06, 2.19)], 'Uranium', 6)
    for s in (-1, 1):
        rib(curve([c + V((s * 1.55, 0, high + .70)), c + V((s * 1.62, 0, high + 1.50)), c + V((s * 1.15, 0, high + 2.05)), c + V((s * .30, 0, high + 2.18))]), (.44, .34), (.50, .40), Y, (.72,), (1,), bolts=False)
    railing([c + V((cos(tau * i / 12), sin(tau * i / 12), 0)) * (1.98 if i % 2 == 0 else 1.72) + Z * (high + .78) for i in range(12)])
    lathe('Handle grip', c + V((-.62, 0, high + 2.17)), X, [(0, .24), (.05, .31), (1.19, .31), (1.24, .24)], 'Accent', 28)
    # Uranium: ore drum on the front lane, a pipe leads the powder into the foot.
    y = -4.55
    table(-4.9, -3.42, y, .84)
    flow(lambda q: tray(q, 'Uranium', .58, .64), (-5.36, y, 1.29), (.72, 0, 0), 3)
    socle((-2.35, y), .95, .22, 2, .12)
    kit.box('Drum cradle', (-2.35, y, 1.28), (1.9, 1.0, .62), 'Graphite', .05)
    o = V((-3.35, y, 2.22))
    for x in (0, 1.02):
        lathe('Drum shell', o + X * (.08 + x), X, [(0, .72), (.05, .80), (.88, .80), (.93, .72)], 'Ceramic', 44)
    lathe('Drum core', o, X, [(0, .70), (2.12, .70)], 'Graphite', 40)
    lathe('Drum cap', o + X * 2.10, X, [(0, .60), (.06, .66), (.20, .60), (.24, .34)], 'Accent', 40)
    lathe('Drum cap', o + X * .02, -X, [(0, .60), (.06, .66), (.16, .60), (.18, .34)], 'Accent', 40)
    def mill():
        lathe('Mill band', o + X * 1.00, X, [(0, .83), (.03, .87), (.09, .87), (.12, .83)], 'Safety_Yellow', 44)
        for j in range(8):
            b = radians(45 * j)
            e = V((0, cos(b), sin(b)))
            kit.box('Mill tooth', o + X * 1.06 + e * .89, (.12, .16, .12), 'Black_Iron', .01, (X, Z if False else X.cross(e), e))
    bewegung.add(made(mill), o + X * 1.06, X, [(0, 0, 0, 0, 0), (1, 0, 0, 0, 360)], 60)
    run('Powder pipe', [(-1.05, y, 2.22), (-.35, y, 2.22), (-.35, -2.60, 1.95)], .22, ends=(True, True))
    ring_mark((-.35, -3.55, 2.08), (V((0, 1.95, -.27))).normalized(), .22, 'Uranium')
    # Cladding: alloy is drawn into tubes on the rear lane and pushed into the tower.
    y = 3.45
    table(-4.9, -3.10, y, .84)
    flow(lambda q: [kit.box('Ingot', V(q) + V((0, (i - .5) * .34, .09)), (.52, .26, .17), 'Straw_Heat', .02) for i in range(2)], (-5.36, y, 1.29), (.72, 0, 0), 4)
    kit.box('Draw bench', (-2.25, y, 1.55), (1.50, 1.30, 1.56), 'Graphite', .06)
    panel((-2.25, y - .66, 1.62), 1.30, 1.20, X, Z, 'Ceramic', cut=.12)
    panel((-2.25, y + .66, 1.62), 1.30, 1.20, -X, Z, 'Ceramic', cut=.12)
    panel((-2.25, y, 2.34), 1.40, 1.16, X, Y, 'Ceramic', cut=.12)
    kit.box('Bench band', (-2.25, y, 2.10), (1.54, 1.34, .10), 'Accent', .01)
    for j in range(4):                         # the tubes come out of it and climb to the tower
        off = (j - 1.5) * .24
        a, b = V((-1.5, y + off * .9, 1.86)), V((-.10 + off * .4, 1.90, 2.62))
        kit.cyl('Drawn tube', a, b, .075, 'Straw_Heat', sides=14, bevel=0)
    bar('Tube rest', (-.90, 2.10, 1.98), (-.62, 3.10, 1.98), .16, .12, 'Graphite', .02, Z)
    bar('Tube rest leg', (-.76, 2.62, G), (-.76, 2.62, 1.95), .16, .16, 'Graphite', .02, X)
    # Finished elements to the outlet on the right.
    gate(3.12, MID, 'Uranium', 1.98, 1.50, .74)
    table(3.40, 4.92, MID, .84)
    flow(element, (3.02, MID, 1.29), (.72, 0, 0), 4)
    # Two shield walls of molten rock.
    for a0, a1 in ((-78, -22), (26, 62)):
        n = 7
        for k in range(n):
            a = radians(a0 + (a1 - a0) * (k + .5) / n)
            d = V((cos(a), sin(a), 0))
            h = 1.0 + .45 * sin(pi_ * (k + .5) / n)
            kit.box('Shield', c + d * 4.55 + Z * (G + h / 2 - .1), (4.55 * radians(abs(a1 - a0)) / n - .05, .50, h + .2), 'Cast', .06, (Z.cross(d), d, Z))
            kit.box('Shield cap', c + d * 4.55 + Z * (G + h + .02), (4.55 * radians(abs(a1 - a0)) / n - .10, .56, .12), 'Ceramic' if k % 2 else 'Accent', .02, (Z.cross(d), d, Z))
    head_cabinet(p, 2.0, .62)


pi_ = tau / 2



# ---------------------------------------------------------------- reactor: an hourglass, its waist burns
def reactor():
    """The heat of the core stands in the narrow waist between a skirt that is rooted in the ground and an open funnel; vanes circle round the light."""
    p = PORTS['Reaktor']
    item_ports(p)
    c = V((0, -.45, 0))
    skirt = [(4.62, G + .30), (4.40, 1.90), (3.92, 3.10), (3.28, 4.20), (2.68, 5.10), (2.24, 5.85)]
    funnel = [(2.24, 7.35), (2.52, 8.00), (3.02, 8.85), (3.55, 9.85), (3.98, 10.85), (4.22, 11.60)]
    socle(c, 4.72, .50, 4, .14, 23)
    lathe('Skirt core', c, Z, [(G + .2, 4.34), *((z, r - .22) for r, z in skirt[1:]), (5.95, 1.7)], 'Graphite', 48)
    # Twelve plates; in front one of them is a window onto the core.
    petals(c, skirt, 11, 'Ceramic', .10, .14, -75, 255, 3)
    lathe('Skirt foot', c + Z * (G + .22), Z, [(0, 4.58), (.05, 4.76), (.30, 4.72), (.34, 4.52)], 'Graphite', 48)
    inner = [(r - .10, z) for r, z in skirt]
    petals(c, inner, 1, 'Cherenkov', .60, .03, -105, -75, 4, 'Window')
    for s in (-1, 1):                          # mullions
        a = radians(-90 + s * 15)
        d = V((cos(a), sin(a), 0))
        rib(curve([c + d * (r + .02) + Z * z for r, z in skirt]), (.34, .28), (.34, .28), Z.cross(d), (.5,), (1,), bolts=False)
    for i in (1, 2, 3, 4):
        r, z = skirt[i]
        kit.box('Window bar', c + V((0, -r - .02, z)), (2 * r * sin(radians(15)), .12, .12), 'Graphite', .02)
    low_, high_ = c + V((0, -4.60, 1.35)), c + V((0, -2.46, 5.55))
    along = (high_ - low_).normalized()
    count, step = 6, (high_ - low_).length / 6

    def pulses():                              # energy climbs towards the waist
        for i in range(count):
            for s in (-1, 1):
                kit.box('Pulse', low_ + along * step * (i + .12) + X * s * .17 + X.cross(along) * .10, (.44, .10, .06), 'White_Hot', 0, ((X * s - along * .75).normalized(), (along + X * s * .75).normalized(), X.cross(along) * 1))
    bewegung.add(made(pulses), low_, Z, [(0, 0, 0, 0, 0), (1, 0, *(along * step).yz, 0)], 14)
    # Waist.
    lathe('Waist lower ring', c + Z * 5.80, Z, [(0, 2.20), (.06, 2.40), (.32, 2.40), (.38, 2.22)], 'Accent', 56)
    lathe('Waist upper ring', c + Z * 7.02, Z, [(0, 2.22), (.06, 2.40), (.32, 2.40), (.38, 2.20)], 'Accent', 56)
    lathe('Core light', c + Z * 6.10, Z, [(0, 1.30), (.20, 1.42), (.80, 1.42), (1.0, 1.30)], 'Cherenkov', 40)
    lathe('Waist floor', c + Z * 6.12, Z, [(0, 2.16), (.04, 2.16), (.05, 1.4)], 'Graphite', 48)
    for k in range(6):
        d = V((cos(radians(60 * k + 30)), sin(radians(60 * k + 30)), 0))
        bar('Waist column', c + d * 2.04 + Z * 6.05, c + d * 2.04 + Z * 7.15, .30, .22, 'Ceramic', .03, Z.cross(d))

    def vanes():
        for z in (6.24, 6.96):
            kit.ring('Vane ring', c + Z * z, g.circle(1.74, 40), g.circle(1.62, 40), .08, 'Machined_Steel', X, Y, .01)
        for k in range(9):
            a = radians(40 * k)
            d = V((cos(a), sin(a), 0))
            f = (d * .8 + Z.cross(d) * .6).normalized()
            kit.box('Vane', c + d * 1.68 + Z * 6.60, (.40, .05, .80), 'Machined_Steel', .01, (f, Z.cross(f), Z))
    bewegung.add(made(vanes), c, Z, [(0, 0, 0, 0, 0), (1, 0, 0, 0, 120)], 60)
    # Funnel, open above: a slow wheel turns in the hot wind.
    lathe('Funnel core', c, Z, [(7.32, 1.7), (7.36, 2.10), *((z, r - .16) for r, z in funnel[1:]), (11.60, 4.00), (11.58, 3.92), (10.8, 3.68), (9.8, 3.24), (9.2, 2.95), (9.18, .3)], 'Graphite', 48)
    petals(c, funnel, 12, 'Ceramic', .12, .12, -90, 270, 3)
    for k in range(12):
        a0, a1 = -90 + 30 * k + 1.6, -90 + 30 * k + 28.4
        loft('Funnel rim', Line(arc_points(c + Z * 11.66, 4.12, a0, a1, X, Y, 12), Z), 0, 1, lambda t: (.34, .30), 'Accent' if k % 2 else 'Graphite', .24, .02)
    lathe('Funnel light', c + Z * 9.24, Z, [(0, 2.86), (.05, 2.86)], 'Cherenkov', 48)

    for k in range(12):                        # heat climbs in the joints of the funnel
        a = radians(-90 + 30 * k)
        d = V((cos(a), sin(a), 0))
        top_ = 3 if k % 3 == 0 else 2
        loft('Funnel seam', Line(curve([c + d * (r + .02) + Z * z for r, z in funnel[:top_ + 1]]), Z.cross(d)), .04, 1, lambda t: (.15, .07), 'Cherenkov', .1, .01)
        r, z = funnel[4]
        for j in range(3):                     # vents below the rim
            f = a + radians(15)
            e = V((cos(f), sin(f), 0))
            w = r + .02 - .235 * j
            up = (V((e.x, e.y, 0)) * .36 + Z * .93).normalized()
            kit.box('Vent', c + e * (w + .03) + Z * (z - .55 * j), (1.05 - .12 * j, .10, .17), 'Graphite', .02, (Z.cross(e), Z.cross(e).cross(up), up))
    lathe('Wheel mast', c + Z * 9.2, Z, [(0, .42), (2.8, .30)], 'Graphite', 24)

    def wheel():
        kit.ring('Wheel rim', c + Z * 12.94, g.circle(3.74, 48), g.circle(3.54, 48), .16, 'Accent', X, Y, .02)
        lathe('Wheel hub', c + Z * 11.95, Z, [(0, .55), (.08, .66), (.60, .66), (.84, .30)], 'Accent', 32)
        for k in range(6):
            a = radians(60 * k)
            d = V((cos(a), sin(a), 0))
            out = (d * .97 + Z * .25).normalized()     # the tips stand above the rim and show from the ground
            up = (out.cross(-Z.cross(d)) * .80 + Z.cross(d) * .60).normalized()
            kit.box('Wheel blade', c + d * 2.12 + Z * 12.55, (3.10, .92, .09), 'Ceramic' if k % 3 else 'Accent', .02, (out, up.cross(out), up))
    bewegung.add(made(wheel), c, Z, [(0, 0, 0, 0, 0), (1, 0, 0, 0, 360)], 110)
    def ring_():
        for k in range(8):
            loft('Magnet ring', Line(arc_points(c + Z * 5.95, 3.86, 45 * k + 1.5, 45 * k + 43.5, X, Y, 14), Z), 0, 1, lambda s: (.62, .56), 'Accent' if k % 2 else 'Ceramic', .28, .05, 0, 8)
        lathe('Magnet light', c + Z * 5.62, Z, [(0, 3.62), (.05, 3.62), (.051, 4.06), (0, 4.06)], 'Cherenkov', 56)
        lathe('Magnet light', c + Z * 6.23, Z, [(0, 3.66), (.05, 3.66), (.051, 4.02), (0, 4.02)], 'Cherenkov', 56)
    bewegung.add(made(ring_), c + Z * 6, Z, eased((0, 0, 0, 0, 0), (.5, 0, 0, 1.75, 90), (1, 0, 0, 0, 180)), 110)
    ring_walk(c, 2.36, 6.06, .84)
    railing([c + V((cos(tau * i / 20), sin(tau * i / 20), 0)) * 4.14 + Z * 11.78 for i in range(20)])
    # Four buttresses carry the current away; insulators where the field would close the ring.
    for a in (35, 145, 215, 325):
        d = V((cos(radians(a)), sin(radians(a)), 0))
        q = [c + d * 5.10 + Z * (G + .05), c + d * 5.20 + Z * 2.2, c + d * 4.30 + Z * 3.9, c + d * 3.05 + Z * 5.35, c + d * 2.42 + Z * 5.95]
        socle(c + d * 5.0, .60, .40, 3, .10, 9)
        rib(curve(q), (.62, .36), (.62, .40), Z.cross(d), (.34, .74), (1, 2))
    # Control rods beside the waist: they rise and sink against each other.
    for i, a in enumerate((0, 90, 180, 270)):
        d = V((cos(radians(a + 0)), sin(radians(a + 0)), 0))
        q = c + d * 2.0
        lathe('Rod guide', q + Z * 9.20, Z, [(0, .24), (.10, .24), (.14, .17), (.94, .17), (.96, .21), (1.06, .21), (1.08, .12)], 'Graphite', 20)
        rod = made(lambda: (kit.cyl('Control rod', q + Z * 10.10, q + Z * 11.4, .11, 'Chrome', sides=16), lathe('Rod grip', q + Z * 11.30, Z, [(0, .12), (.04, .22), (.22, .22), (.28, .10)], 'Safety_Yellow', 24)))
        bewegung.add(rod, q + Z * 11, Z, there_and_back((0, 0, -.95 if i % 2 else -.5), out=.40, hold=.52, back=.92), 220)
    # Fuel goes in on the left, spent elements come out on the right.
    for s in (-1, 1):
        q = V((s * 4.35, MID, 1.70))
        kit.ring('Portal', q, arch(.92, -.90, .92), arch(.62, -.60, .66), .70, 'Accent' if s > 0 else 'Graphite', Y, Z, .05)
        kit.box('Portal dark', q - X * s * .10, (.40, 1.20, 1.30), 'Black_Iron', 0)
    table(-4.9, -4.2, MID, .84)
    table(4.2, 4.9, MID, .84)
    flow(element, (-5.30, MID, 1.29), (.90, 0, 0), 2)
    flow(lambda q: element(q, .86, 'Cherenkov'), (4.16, MID, 1.29), (.90, 0, 0), 2)
    # Turbine set at the back, gangway round the waist.
    head_cabinet(p, 2.2, .70)


# ---------------------------------------------------------------- spent fuel store: a glass well stands in the rock
def spent_store():
    """Spent elements cool for years in blue water; the well rises out of the rock, casks go in and out below."""
    p = PORTS['Abklinglager']
    item_ports(p)
    c = V((.05, -.50, 0))
    socle(c, 2.05, 1.30, 6, .20, 15)
    R, z0, z1 = 1.72, 2.05, 6.30
    lathe('Well foot', c + Z * (z0 - .10), Z, [(0, R + .22), (.06, R + .34), (.30, R + .34), (.36, R + .20)], 'Graphite', 56)
    lathe('Well ring', c + Z * (z0 + .02), Z, [(0, R + .355), (.09, R + .355)], 'Accent', 56)
    lathe('Well floor', c + Z * z0, Z, [(0, R), (.30, R), (.34, .2)], 'Graphite', 48)
    lathe('Well floor light', c + Z * (z0 + .34), Z, [(0, R - .30), (.03, R - .30)], 'Cherenkov', 40)
    lathe('Well water', c + Z * (z0 + .30), Z, [(0, R - .04), (z1 - z0 - .55, R - .04)], 'Pool_Water', 40)
    lathe('Well glass', c + Z * (z0 + .28), Z, [(0, R), (z1 - z0 - .28, R)], 'Glass', 40)
    # Racks in the water: a carousel that turns on by one place after every element.
    turn_ = eased((0, 0, 0, 0, 0), (.62, 0, 0, 0, 0), (.90, 0, 0, 0, 40), (1, 0, 0, 0, 40))

    def racks():
        for level, z in enumerate((z0 + .42, z0 + 2.02)):
            kit.ring('Rack', c + Z * (z + .05), g.circle(1.44, 40), g.circle(.88, 40), .08, 'Machined_Steel', X, Y, 0)
            for k in range(9):
                a = radians(40 * k - 90 + (20 if level else 0))
                q = c + V((cos(a) * 1.16, sin(a) * 1.16, z + .10))
                kit.cyl('Stored rod', q, q + Z * 1.18, .15, 'Ceramic', sides=12, bevel=0)
                kit.cyl('Stored core', q + Z * .22, q + Z * .92, .168, 'Cherenkov', sides=12, bevel=0)
                kit.cyl('Stored head', q + Z * 1.18, q + Z * 1.28, .11, 'Accent', sides=10, bevel=0)
        kit.cyl('Rack post', c + Z * (z0 + .34), c + Z * (z0 + 2.4), .20, 'Graphite', sides=20)
    bewegung.add(made(racks), c, Z, turn_, 120)
    bubbles(c, .60, z0 + .4, z1 - .4, 5, .085, 26)
    # Cooling canopy: steam from the well condenses under the wide roof and runs back through copper pipes, without any pump.
    lathe('Well head', c + Z * (z1 - .06), Z, [(0, R + .10), (.06, R + .22), (.24, R + .22), (.30, R + .08)], 'Graphite', 48)
    roof = [(3.42, z1 - .92), (3.20, z1 - .46), (2.62, z1 + .12), (1.86, z1 + .62), (1.10, z1 + 1.00), (.58, z1 + 1.20)]
    petals(c, roof, 14, 'Ceramic', .10, .10, 0, 360, 2, 'Canopy')
    lathe('Canopy lining', c, Z, [(z - .13, r - .09) for r, z in roof], 'Graphite', 42)
    for r, z in ((2.62, z1 + .08), (1.86, z1 + .58)):
        lathe('Canopy seam', c + Z * (z - .03), Z, [(0, r + .05), (.09, r + .02)], 'Copper', 42)
    for k in range(6):                         # struts from the head of the well carry the roof
        d = V((cos(tau * k / 6 + .26), sin(tau * k / 6 + .26), 0))
        bar('Canopy strut', c + d * (R + .06) + Z * (z1 - .10), c + d * 2.72 + Z * (z1 - .14), .16, .20, 'Accent', .03, Z.cross(d))
    lathe('Canopy light', c + Z * (z1 - .80), Z, [(0, 3.20), (.05, 3.17)], 'Cherenkov', 42)
    lathe('Gutter', c + Z * (z1 - 1.06), Z, [(0, 3.36), (0, 3.56), (.10, 3.60), (.20, 3.56), (.20, 3.44)], 'Copper', 42)
    for k in range(8):
        a = tau * (k + .5) / 8 + .02
        d = V((cos(a), sin(a), 0))
        kit.hose('Return pipe', [c + d * 3.46 + Z * (z1 - 1.0), c + d * 3.44 + Z * (z1 - 1.55), c + d * 3.16 + Z * (z1 - 2.5), c + d * 2.62 + Z * 2.66, c + d * 2.05 + Z * 2.24], .095, 'Copper')
        lathe('Return collar', c + d * 2.24 + Z * 2.38, V((d.x * .80, d.y * .80, .60)).normalized(), [(0, .13), (.02, .18), (.16, .18), (.18, .13)], 'Accent', 14)
    lathe('Lid cap', c + Z * (z1 + 1.08), Z, [(0, .62), (.06, .74), (.34, .74), (.44, .52), (.80, .46), (.86, .26)], 'Accent', 36)

    for k in range(3):                         # the upper piece of every rope stays, so it still reaches the lid when the bell is down
        d = V((cos(tau * k / 3 + .5), sin(tau * k / 3 + .5), 0))
        kit.cyl('Hoist rope', c + d * .34 + Z * (z1 + .06), c + d * .34 + Z * (z1 + 1.3), .032, 'Machined_Steel', sides=8, bevel=0)

    def grab():                                # the bell hangs on three ropes and puts the next element down
        for k in range(3):
            d = V((cos(tau * k / 3 + .5), sin(tau * k / 3 + .5), 0))
            kit.cyl('Grab rope', c + d * .34 + Z * (z1 - .42), c + d * .34 + Z * (z1 + 1.3), .035, 'Machined_Steel', sides=8, bevel=0)
        lathe('Grab', c + Z * (z1 - .74), Z, [(0, .56), (.06, .64), (.22, .64), (.34, .42), (.40, .16)], 'Accent', 28)
        kit.cyl('Grab rod', c + Z * (z1 - 1.92), c + Z * (z1 - .72), .24, 'Ceramic', sides=16, bevel=0)
        kit.cyl('Grab core', c + Z * (z1 - 1.72), c + Z * (z1 - .96), .262, 'Cherenkov', sides=16, bevel=0)
    bewegung.add(made(grab), c + Z * z1, Z, there_and_back((0, 0, -1.15), out=.28, hold=.42, back=.60), 120)
    # Basalt: low columns hold the foot of the well, open towards the lanes.
    q_ = kit.RNG
    for ring, (rr, n) in enumerate(((2.44, 15), (3.02, 19))):
        for k in range(n):
            a = radians(360 * k / n + (9 if ring else 0))
            q = c + V((cos(a), sin(a), 0)) * (rr + q_.uniform(-.06, .10))
            if q.x < -.9 and abs(q.y + 2.55) < 1.15 or abs(q.x) > .9 and abs(q.y - 1.45) < 1.15 or sin(a) < -.62 or q.y > 2.9:
                continue
            r = q_.uniform(.40, .54)
            top_ = G + q_.uniform(.80, 1.30) * (.62 if ring else 1)
            kit.plate('Basalt', V((q.x, q.y, (G - .1 + top_) / 2)), [(cos(radians(60 * j + 13 * k)) * r, sin(radians(60 * j + 13 * k)) * r) for j in range(6)], top_ - G + .1, 'Cast', X, Y, .05)
    # Stock: four fields over the rock.
    y = c.y - R - .62
    kit.box('Stock board', ((c.x + .68), y + .05, z0 - .36), (2.72, .26, .58), 'Ceramic', .06)
    for i in range(4):
        x = (c.x + .68) - .93 + i * .62
        kit.box('Stock field', (x, y - .087, z0 - .36), (.52, .02, .28), 'Black_Iron', 0)
        SHOW.append(dict(at=(x, y - .104, z0 - .36), w=.44, h=.20, of=0, grow=None, **{'from': i / 4, 'to': (i + 1) / 4}))
    for x in ((c.x + .68) - 1.05, (c.x + .68) + 1.05):
        kit.box('Board leg', (x, y + .10, (G + z0 - .5) / 2), (.16, .16, z0 - .5 - G), 'Graphite', .02)
    # Portals in the rock: casks in on both lanes, out at the back right.
    for s, yy in ((-1, -2.55), (-1, 1.45), (1, 1.45)):
        x = s * 1.96
        kit.ring('Portal', (x, yy, 1.66), arch(.80, -.86, .84), arch(.58, -.56, .62), .52, 'Accent' if s > 0 else 'Ceramic', Y, Z, .04)
        kit.box('Portal dark', (x - s * .10, yy, 1.62), (.30, 1.10, 1.14), 'Black_Iron', 0)
        kit.box('Portal block', (x - s * .55, yy, 1.52), (.90, 1.44, 1.50), 'Cast', .10)
        table(-2.9, -1.95, yy, .84) if s < 0 else table(1.95, 2.9, yy, .84)
        flow(cask, (s * 1.95 if s > 0 else -3.51, yy, 1.29), (.78, 0, 0), 2)
    cabinet(2.75, -2.75, .80, .60, 1.35, z=G + .02)


# ---------------------------------------------------------------- water treatment: water steps down from bowl to bowl
def waterworks():
    """Raw water climbs inside the mast and falls through four bowls; each is larger and clearer than the one above."""
    p = PORTS['Wasserwerk']
    c = V((.05, -.42, 0))
    socle(c, 2.30, .44, 4, .24, 17)
    lathe('Mast', c + Z * (G + .3), Z, [(0, .66), (.10, .74), (.60, .66), (3.0, .50), (7.9, .30), (8.3, .30)], 'Ceramic', 36)
    for z in (3.15, 5.0, 6.9):
        w = .66 - (z - 1.7) * .05
        lathe('Mast band', c + Z * z, Z, [(0, w - .04), (.03, w + .06), (.20, w + .06), (.23, w - .04)], 'Accent', 32)
    # Bowls grow from the mast like shelves from a trunk: radius, height of the rim, distance and direction from the mast, direction of the spill, water.
    bowls = [(1.10, 8.35, .92, 270, None, 'Raw_Water'), (1.52, 6.45, 1.22, 30, None, 'Mud_Water'), (1.95, 4.45, 1.62, 150, 288, 'Mid_Water'), (2.80, 2.42, 0, 0, 0, 'Clean_Water')]
    polar = lambda r, a: V((cos(radians(a)) * r, sin(radians(a)) * r, 0))
    centres = [c + polar(off, a) for _, _, off, a, _, _ in bowls]
    spills = []
    for i, (r, z, off, a, out, water) in enumerate(bowls):
        m = centres[i]
        last = i == len(bowls) - 1
        if out is None:                        # over the rim that lies nearest to the next bowl
            out = (lambda e: degrees(atan2(e.y, e.x)))(centres[i + 1] - m)
        d = polar(1, out)
        spills.append(d)
        deep = .36 + r * .26
        shape = [(r * .30, z - deep), (r * .66, z - deep * .80), (r * .91, z - deep * .44), (r, z - .06)]
        lathe('Bowl core', m, Z, [(z - deep + .04, .1), (z - deep + .05, r * .28), *((h + .02, w - .05) for w, h in shape[1:]), (z, r - .05), (z, r - .12), (z - .20, r - .14), (z - .22, .2)], 'Graphite', 48)
        petals(m, shape, 6 if r < 1.6 else 9, 'Ceramic', .05, .05, out, out + 360, 5)
        lathe('Bowl water', m + Z * (z - .14), Z, [(0, r - .13), (.03, r - .13)], water, 48)
        gap = 4 if last else 13
        loft('Bowl rim', Line(arc_points(m + Z * z, r - .03, out + gap, out + 360 - gap, X, Y, 48), Z), 0, 1, lambda t: (.17, .20), 'Accent', .24, .01, 0, 14)
        if not last:                           # heavy bracket under the bowl
            e = polar(1, a)
            rib(curve([c + e * .30 + Z * (z - deep - 1.05), c + e * (off * .55) + Z * (z - deep - .62), c + e * off + Z * (z - deep + .02)]), (.46, .34), (.40, .30), Z.cross(e), (.5,), (1,), bolts=False)
    # Falls: a sheet of water from each lip into the next bowl.
    for i, d in enumerate(spills[:-1]):
        (r, z, *_, water), below, m = bowls[i], bowls[i + 1][1], centres[i]
        side = Z.cross(d)
        lip = m + d * (r + .02) + Z * (z - .10)
        wide = .50 + r * .30
        kit.box('Lip', lip + d * .08 - Z * .05, (.42, wide + .12, .07), 'Machined_Steel', .01, (d, side, Z))
        kit.box('Lip water', lip + d * .06, (.42, wide, .05), water, 0, (d, side, Z))
        drop = z - .10 - (below - .14)
        o = lip + d * .29
        way = lambda f, out=0.0: o - d * .10 + d * (.26 * f ** .5 + out) - Z * drop * f
        for s, w, out in ((-.41, .13, .0), (-.26, .19, .07), (-.08, .15, -.02), (.09, .21, .05), (.27, .14, -.01), (.40, .18, .06)):   # round jets that spread on the way, no sheet
            path = [way(j / 9, out * (j / 9) ** .5) + side * s * wide * (1 + .16 * j / 9) for j in range(10)]
            loft('Fall', Line(path, side), 0, 1, lambda q, w=w: (wide * w * (.95 - .35 * q), wide * w * (.80 - .30 * q)), water, .3, .01, 0, 14)
        step = drop / 3

        def streaks():                         # long drops slide down, every one takes the place of the next
            for j in range(3):
                for s, h, l in ((-.36, .15, .30), (-.15, .62, .38), (.10, .30, .34), (.33, .80, .30)):
                    f = (j + h) / 3
                    q = way(f, .085) + side * s * wide * (1 - .2 * f)
                    lathe('Streak', q - Z * l, Z, [(0, .012), (l * .35, .05), (l * .8, .045), (l * 1.3, .008)], 'Foam', 8)
        bewegung.add(made(streaks), o, Z, [(0, 0, 0, 0, 0), (1, 0, 0, -step, 0)], 7)
        for s in (-1, 1):
            kit.box('Fall cheek', o - d * .12 + side * s * (wide / 2 + .06) - Z * .06, (.40, .07, .30), 'Graphite', .02, (d, side, Z))
        o = way(1)
        q = V((o.x, o.y, below - .10))         # foam where it lands
        for k in range(9):
            lathe('Foam', q + side * (k - 4) * wide * .10 + d * (.14 if k % 2 else -.10), Z, [(-.02, .15), (.08, .14), (.15, .05)], 'Foam', 10)
    # A slow scraper walks round in the last basin and draws the mud to the middle.
    z = 2.42

    def scraper():
        lathe('Scraper hub', c + Z * (z - .04), Z, [(0, .62), (.05, .74), (.26, .74), (.32, .60)], 'Safety_Yellow', 32)
        for s in (-1, 1):
            bar('Scraper beam', c + V((s * .6, 0, z + .10)), c + V((s * 2.60, 0, z + .10)), .22, .14, 'Safety_Yellow', .02, Y)
            for j in range(4):
                kit.box('Scraper blade', c + V((s * (1.05 + .45 * j), 0, z - .06)), (.34, .06, .22), 'Graphite', .01, ((X + Y * .5).normalized(), (Y - X * .5).normalized(), Z))
    bewegung.add(made(scraper), c, Z, [(0, 0, 0, 0, 0), (1, 0, 0, 0, 180)], 150)
    # Raw water in, clean water out.
    pipe_in(2, 0, 'Raw_Water', (-3.10, -2.55, PORT), end=True)
    o = V((-3.02, -2.55, PORT))
    lathe('Pump', o, X, [(0, .42), (.06, .50), (.56, .50), (.62, .38)], 'Accent', 36)
    lathe('Pump motor', o + X * .31 + Z * .40, Z, [(0, .26), (.05, .30), (.56, .30), (.62, .18)], 'Graphite', 28)
    run('Riser', [o + X * .55, (-2.05, -2.40, 1.62), (-1.45, -1.80, 1.12)], .21, ends=(False, False))
    pipe_out(2, 1, 'Clean_Water', (1.95, .75, 1.55), (2.35, 1.45, 1.40), (2.62, 1.45, PORT), start=True)
    ring_walk(c, .34, 8.72, .74)
    lathe('Mast top', c + Z * 9.0, Z, [(0, .32), (.05, .38), (.18, .38), (.30, .14), (.62, .06)], 'Accent', 28)
    head_cabinet(p)


# ---------------------------------------------------------------- chemical plant: three flasks as tall as houses
def chemistry():
    """Water, light oil and salt react in three giant flasks; acid leaves by pipe, rubber as rolled bales."""
    p = PORTS['Chemie']
    item_ports(p)

    def flask(x, y, r, neck, mat, level, stop='Accent', coil_=False):
        c = V((x, y, G + .62 + r))
        socle((x, y), r * .92, .40, 4, .16, 15)
        lathe('Flask seat', (x, y, G + .30), Z, [(0, r * .62), (.06, r * .74), (.30, r * .72), (.42, r * .52)], 'Graphite', 44)
        lathe('Flask warmer', (x, y, G + .44), Z, [(0, r * .745), (.08, r * .745)], 'Warm', 44)
        top_ = 62
        body = [(h, w) for w, h in globe(r, -78, top_, 11)]
        lathe('Flask glass', c, Z, body, 'Glass', 44)
        fill = [(h, max(.05, w - .07)) for w, h in globe(r, -80, level, 9)]
        lathe('Flask liquid', c, Z, fill, mat, 40)
        z = r * sin(radians(top_))
        w = r * cos(radians(top_))
        lathe('Neck collar', c + Z * (z - .06), Z, [(0, w + .02), (.05, w + .16), (.24, w + .16), (.30, w + .02)], 'Accent', 44)
        n = 3 if neck > 3 else 2
        for k in range(n):                     # neck in ceramic rings, narrower towards the top
            a, b = k / n, (k + 1) / n
            wa, wb = (w * (1 - .42 * q) for q in (a, b))
            lathe('Neck', c + Z * (z + .22 + neck * a), Z, [(0, wa - .05), (.04, wa), (neck / n - .10, wb), (neck / n - .06, wb - .05)], 'Ceramic', 40)
        lathe('Neck core', c + Z * (z + .2), Z, [(0, w * .86), (neck, w * .48)], 'Graphite', 28)
        end = c + Z * (z + .18 + neck)
        lathe('Stopper', end, Z, [(0, w * .58 + .02), (.05, w * .58 + .14), (.24, w * .58 + .14), (.30, w * .58), (.56, w * .46), (.60, w * .30)], stop, 36)
        if coil_:
            path = [c + Z * (z + .55 + (neck - .9) * i / 90) + V((cos(tau * i / 15), sin(tau * i / 15), 0)) * (w * (1 - .42 * i / 90) + .17) for i in range(91)]
            cable('Condenser', path, .065, 'Copper')
        for k in range(4):                     # claws hold the glass
            b = radians(45 + 90 * k)
            d = V((cos(b), sin(b), 0))
            q = [c + d * r * m + Z * h for m, h in ((1.02, -r - .60), (1.20, -r * .62), (1.13, -r * .06), (.90, r * .58), (.60, r * .93))]
            rib(curve(q), (.36, .16), (.34, .14), Z.cross(d), (.46,), (1,), bolts=False)

        def stirrer():
            kit.cyl('Stirrer', c - Z * r * .60, c + Z * (z + .3), .06, 'Chrome', sides=14, bevel=0)
            for j in range(3):
                e = V((cos(tau * j / 3), sin(tau * j / 3), 0))
                for h in (-.52, -.05):
                    kit.box('Stirrer blade', c + e * r * .30 + Z * r * h, (r * .56, .05, r * .20), 'Machined_Steel', .01, (e, Z.cross(e), Z))
        bewegung.add(made(stirrer), c, Z, [(0, 0, 0, 0, 0), (1, 0, 0, 0, 360)], 48)
        bubbles(c, r * .62, -r * .60, r * sin(radians(level)) - .10, 4, .07 + .05 * r, 22)
        k = w + (.29 if coil_ else .10)        # outside of the condenser
        # Three spindles between two flanges carry the ring and drive it.
        lathe('Spindle flange', c + Z * (z + .20), Z, [(0, w - .06), (0, k + .12), (.07, k + .12), (.07, w - .06)], 'Graphite', 32)
        lathe('Spindle flange', c + Z * (z + neck + .08), Z, [(0, w * .48), (0, k + .12), (.08, k + .12), (.08, w * .48)], 'Graphite', 32)
        spindles = [c + V((cos(tau * i / 3 + .5), sin(tau * i / 3 + .5), 0)) * (k + .05) for i in range(3)]
        for o in spindles:
            kit.cyl('Spindle', o + Z * (z + .22), o + Z * (z + neck + .12), .035, 'Chrome', sides=8, bevel=0)

        def pulse():
            for o in spindles:
                lathe('Spindle nut', o + Z * (z + .30), Z, [(0, .05), (.03, .09), (.35, .09), (.38, .05)], 'Graphite', 10)
            lathe('Vapour ring', c + Z * (z + .34), Z, [(0, k - .02), (.06, k + .10), (.24, k + .10), (.30, k - .02)], 'Safety_Yellow', 32)
            lathe('Vapour ring core', c + Z * (z + .44), Z, [(0, k + .105), (.10, k + .105)], mat.replace('Liquid', 'Light'), 32)
        bewegung.add(made(pulse), c, Z, eased((0, 0, 0, 0, 0), (.62, 0, 0, neck - .62, 0), (.72, 0, 0, neck - .62, 0), (.96, 0, 0, 0, 0), (1, 0, 0, 0, 0)), round(40 + 14 * neck))
        return end + Z * .55, c
    a, ca = flask(-2.55, 1.35, 1.92, 2.7, 'Blue_Liquid', 24)
    b, cb = flask(1.55, 2.75, 1.46, 4.3, 'Green_Liquid', 12, coil_=True)
    d, cd = flask(3.05, -1.55, 1.24, 1.7, 'Amber_Liquid', 28)
    ring_walk(ca, 1.16, ca.z + 1.80, .80)
    ladder((ca.x - 1.98, ca.y, 0), -X, G + .10, ca.z + 1.85)
    ring_walk(cb, .92, cb.z + 1.38, .75)
    run('Vapour line', [a, a + Z * .75, V((b.x, b.y, a.z + .75)) if False else V(((a.x + b.x) / 2, (a.y + b.y) / 2, max(a.z, b.z) + .85)), b + Z * .55, b], .19, ends=(False, False))
    run('Vapour line', [b - Z * .20 + V((.0, 0, 0)), b + V((1.05, -.4, .25)), V((d.x + .1, d.y + 1.1, d.z + 1.3)), d + Z * .60, d], .15, ends=(False, False))
    # Pipes in and out.
    pipe_in(3, 0, 'Clean_Water', (-4.35, -4.55, PORT), (-3.30, -2.6, PORT), (-2.95, -.75, 1.35), end=False)
    pipe_in(3, 2, 'Amber', (-4.75, 3.45, PORT), (-3.55, 2.95, 1.30), end=False)
    pipe_out(3, 2, 'Acid', (2.55, 3.15, 1.35), (3.3, 3.45, PORT), start=False)
    # Salt comes from the front and is lifted into the amber flask.
    table_y = [(-4.95, -3.05)]
    for y0, y1 in table_y:
        tabley(0, y0, y1, .84)
    flow(lambda q: tray(q, 'Clean', .64, .58), (0, -5.38, 1.29), (0, .72, 0), 4)
    kit.box('Salt box', (.05, -2.50, 1.50), (1.20, 1.10, 1.50), 'Graphite', .06)
    panel((.05, -3.06, 1.72), .90, .70, X, Z, 'Ceramic', cut=.10)
    panel((-.56, -2.50, 1.52), .90, 1.20, -Y, Z, 'Ceramic', cut=.10)
    climb((.45, -2.45, 2.05), (2.55, -1.70, 4.95), .56, lambda q: lumps(q, ('Clean',), .13, (.14, .10), 4), 6, 30)
    kit.box('Salt head', (2.62, -1.68, 5.05), (.66, .80, .60), 'Accent', .06)
    # Rubber: two heavy rolls press it, bales go to the outlet.
    y = -4.55
    for s in (-1, 1):
        kit.box('Calender frame', (2.35, y + s * .82, 1.95), (1.30, .26, 2.36), 'Ceramic', .06)
        kit.box('Calender foot', (2.35, y + s * .82, G + .12), (1.60, .40, .30), 'Graphite', .04)
    kit.box('Calender head', (2.35, y, 3.18), (1.20, 1.90, .26), 'Accent', .05)
    for z, k in ((1.86, 1), (2.60, -1)):
        o = V((2.35, y, z))

        def roll():
            kit.cyl('Roll', o - Y * .66, o + Y * .66, .34, 'Machined_Steel', sides=32)
            for s in (-1, 1):
                kit.box('Roll mark', o + V((0, s * .662, .18)), (.10, .02, .20), 'Accent', 0)
        bewegung.add(made(roll), o, Y, [(0, 0, 0, 0, 0), (1, 0, 0, 0, 360 * k)], 40)
        lathe('Roll bearing', o - Y * .93, -Y, [(0, .36), (.05, .40), (.10, .40), (.12, .30)], 'Graphite', 28)

        def gear():
            lathe('Roll gear', o - Y * 1.05, -Y, [(0, .30), (.12, .30), (.14, .10)], 'Accent', 28)
            for j in range(10):
                e = V((cos(tau * j / 10), 0, sin(tau * j / 10)))
                kit.box('Gear tooth', o - Y * 1.11 + e * .335, (.11, .11, .09), 'Accent', .01, (e, Y, e.cross(Y)))
        bewegung.add(made(gear), o, Y, [(0, 0, 0, 0, 0), (1, 0, 0, 0, 360 * k)], 40)
    kit.box('Rubber feed', (1.45, y, 2.10), (1.10, 1.10, .72), 'Graphite', .08)
    run('Rubber line', [(2.95, -2.35, 1.72), (2.0, -3.1, 1.95), (1.45, -4.05, 2.10)], .20, ends=(False, True))
    table(2.75, 4.92, y, .84)

    def bale(q):
        lathe('Bale', V(q) + V((-.02, -.34, .32)), Y, [(0, .30), (.03, .32), (.65, .32), (.68, .30)], 'Rubber', 28)
        for s in (-.20, .20):
            lathe('Bale band', V(q) + V((-.02, s - .03, .32)), Y, [(0, .325), (.06, .325)], 'Safety_Yellow', 28)
    flow(bale, (2.46, y, 1.29), (.80, 0, 0), 4)
    head_cabinet(p, 1.5, .60)


PARTS = {'Brennelemente': fuel_plant, 'Reaktor': reactor, 'Abklinglager': spent_store, 'Wasserwerk': waterworks, 'Chemie': chemistry}
