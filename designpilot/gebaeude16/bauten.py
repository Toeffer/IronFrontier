"""Second round, third group: consumer goods, freight depot, food works and the three small stores. Conventions: ../schale.py, ../gebaeude14/bauten.py."""
import sys
from math import pi
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent)]
import schale as S
from schale import *

SHOW = []


def finishes():
    S.finishes()
    kit.M['Broth'] = base.lamp('Broth', (.80, .36, .03), .55)
    kit.M['Fuel'] = base.lamp('Fuel', (.95, .55, .05), .8)


g.finishes = finishes


PORTS = {
    'Konsumgueter': dict(n=2, items=[(0, 0, 2, 'plastic'), (1, 0, 2, 'aluminium'), (0, 0, 3, 'pcb')], out=[1], head=(-.6, 3.0, 2.85)),
    'Frachtdepot': dict(n=2, items=[(0, 0, 2, 'crate'), (1, 0, 2, 'crate')], out=[1]),
    'Nahrung': dict(n=2, items=[(0, 0, 2, 'biomass'), (1, 0, 2, 'salt')], out=[1], head=(1.6, 3.0, 2.75)),
    'Lager': dict(n=1, items=[(0, 0, 2, 'crate')], out=[0], head=(.45, 1.369, 4.26)),
    'Brennstoff': dict(n=1, pipes=[(0, 2, None, 0), (0, 0, None, 1)]),
    'Durchgangslager': dict(n=1, items=[(0, 0, 2, 'crate')], out=[0]),
}
MID = -.55


def desk(x, y):
    socle((x, y), .46, .12, 2, .08)
    cabinet(x, y, .74, .54, 1.15, z=G + .05)
    display((x, y - .20, 2.14), .60, .38)


# ---------------------------------------------------------------- consumer goods: a glass globe full of wares, a slide winds round its stem
def ware(q, i):
    """Things people buy, man-high as a sign for the works: lamp, radio, kettle, chair, car, clock."""
    q = V(q)
    if i % 6 == 0:
        lathe('Lamp', q, Z, [(0, .26), (.05, .26), (.08, .05), (.42, .05), (.44, .30), (.74, .14), (.76, .05)], 'Safety_Yellow', 28)
    elif i % 6 == 1:
        kit.box('Radio', q + Z * .27, (.70, .36, .50), 'Teal', .08)
        for n in (Y, -Y):
            lathe('Speaker', q + V((-.14, 0, .27)) + n * .18, n, [(0, .17), (.02, .17), (.025, .08)], 'Black_Iron', 28)
        cable('Aerial', [q + V((.28, 0, .5)), q + V((.44, 0, 1.0))], .018, 'Chrome')
    elif i % 6 == 2:
        lathe('Kettle', q, Z, [(0, .27), (.05, .30), (.36, .22), (.48, .10), (.50, .05), (.58, .05), (.60, .02)], 'Accent', 32)
        cable('Kettle spout', [q + V((.20, 0, .22)), q + V((.42, 0, .44))], .05, 'Accent')
    elif i % 6 == 3:
        kit.box('Chair seat', q + Z * .34, (.46, .46, .07), 'Safety_Yellow', .03)
        kit.box('Chair back', q + V((0, .21, .64)), (.46, .06, .56), 'Safety_Yellow', .03)
        for sx in (-1, 1):
            for sy in (-1, 1):
                kit.box('Chair leg', q + V((sx * .18, sy * .18, .16)), (.05, .05, .32), 'Clean', 0)
    elif i % 6 == 4:
        kit.box('Toy car', q + Z * .22, (.74, .36, .20), 'Blue', .06)
        kit.box('Toy cab', q + V((-.06, 0, .40)), (.38, .30, .20), 'Clean', .05)
        for sx in (-1, 1):
            kit.cyl('Toy wheel', q + V((sx * .22, -.21, .12)), q + V((sx * .22, .21, .12)), .12, 'Rubber', sides=20)
    else:
        kit.box('Clock foot', q + Z * .04, (.40, .20, .08), 'Graphite', .02)
        lathe('Clock', q + V((0, .07, .40)), -Y, [(0, .30), (.02, .34), (.12, .34), (.14, .30)], 'Teal', 36)
        lathe('Clock face', q + V((0, -.071, .40)), -Y, [(0, .27), (.006, .27)], 'Clean', 32)
        kit.box('Clock hand', q + V((0, -.085, .48)), (.03, .01, .18), 'Black_Iron', 0)
        kit.box('Clock hand', q + V((.06, -.085, .40)), (.13, .01, .03), 'Accent', 0)


def goods():
    """Raw material rides up inside the stem, wares are put together on a turntable in the globe, parcels slide down round the stem to the outlet."""
    p = PORTS['Konsumgueter']
    item_ports(p)
    c = V((0, MID, 0))
    R, zs = 2.05, 6.65
    # Stem: open on the front, trays rise in it.
    socle(c, 1.30, .34, 3, .16, 15)
    lathe('Stem foot', c + Z * (G + .28), Z, [(0, 1.05), (.06, 1.10), (.50, 1.10), (.58, .96)], 'Graphite', 48)
    lathe('Stem ring', c + Z * (G + .42), Z, [(0, 1.115), (.09, 1.115)], 'Accent', 48)
    lift(0, MID, G + .95, zs - R + .02, lambda q: tray(q, 'Pellet', .50, .46), 5, .50)
    kit.box('Stem spine', c + V((0, .42, (G + zs) / 2 - .5)), (.80, .30, zs - G - 1.5), 'Graphite', .04)
    for z in (G + 1.6, G + 2.7, G + 3.8):
        kit.box('Stem cover', c + V((0, .59, z)), (.70, .06, .98), 'Ceramic', .03)
    # Slide: a parcel comes out under the globe, goes round one and three quarter times and arrives in line with the outlet.
    r, top, drop, a0, a1 = 2.0, 4.72, 3.36, 720, 90
    s = c + Z * top
    sweep(s, [(r - .46, .26), (r - .40, .26), (r - .37, .02), (r + .37, .02), (r + .42, .40), (r + .49, .40), (r + .45, -.09), (r - .43, -.09)], a0, a1, drop, 'Accent', 66)
    sweep(s + Z * .025, [(r - .34, 0), (r - .34, .02), (r + .34, .02), (r + .34, 0)], a0, a1, drop, 'Machined_Steel', 66, 'Slide floor')
    for i in range(1, 7):                      # arms from the stem carry it
        a = radians(a0 + (a1 - a0) * i / 7.2)
        d = V((cos(a), sin(a), 0))
        z = top - drop * i / 7.2 - .12
        bar('Slide arm', c + d * .55 + Z * (z - .30), c + d * (r - .10) + Z * z, .16, .20, 'Ceramic', .03, Z)
        kit.box('Slide shoe', c + d * r + Z * (z - .03), (.90, .22, .10), 'Graphite', .02, (d, Z.cross(d), Z))
    n, b0 = 7, a0 + 12                         # the first parcel waits in the hatch, the last one arrives in the gate

    def parcels():
        for i in range(n):
            a = radians(b0 + (a1 - b0) * i / n)
            d = V((cos(a), sin(a), 0))
            f = (d, Z.cross(d), Z)
            q = c + d * r + Z * (top + (12 / 630 - i / n * (1 + 12 / 630)) * drop + .05)
            kit.box('Parcel', q + Z * .25, (.56, .60, .48), 'Safety_Yellow', .02, f)
            kit.box('Parcel band', q + Z * .25, (.13, .61, .49), 'Accent', 0, f)
            kit.box('Parcel band', q + Z * .25, (.57, .13, .49), 'Accent', 0, f)
    bewegung.add(made(parcels), c, Z, [(0, 0, 0, 0, 0), (1, 0, 0, -drop / n * (1 + 12 / 630), (a1 - b0) / n)], 26)
    d = V((1, 0, 0))                           # the hatch where it begins
    kit.box('Slide hatch', c + d * (r - .05) + Z * (top + .36) + Y * .42, (1.16, .94, 1.06), 'Graphite', .06)
    panel(c + V((r + .54, .42, top + .36)), .80, .90, Y, Z, 'Ceramic', cut=.10)
    kit.box('Hatch light', c + V((r - .05, -.056, top + .36)), (.92, .02, .80), 'Warm', 0)
    # Globe: dark cup, warm light, glass, four ribs, cap.
    o = c + Z * zs
    petals(o, globe(R + .06, -72, -30, 5), 10, 'Ceramic', .06, .12)
    lathe('Globe cup', o, Z, [(R * sin(radians(a)), R * cos(radians(a))) for a in (-84, -70, -55, -42, -31)], 'Graphite', 48)
    lathe('Globe ring', o - Z * (R * .5 + .02), Z, [(0, R * .87 + .10), (.05, R * .87 + .14), (.16, R * .87 + .14), (.21, R * .87 + .08)], 'Accent', 60)
    lathe('Globe light', o - Z * (R * .5 - .16), Z, [(0, R * .87 + .05), (.07, R * .87 + .05)], 'Warm', 60)
    lathe('Globe glass', o, Z, [(h, w) for w, h in globe(R, -28, 82, 10)], 'Glass', 40)
    for k in range(4):
        a = radians(45 + 90 * k)
        e = V((cos(a), sin(a), 0))
        loft('Globe rib', Line([o + (e * cos(radians(f)) + Z * sin(radians(f))) * (R + .07) for f in range(-24, 82, 7)], Z.cross(e)), 0, 1, lambda t: (.17, .13), 'Ceramic', .25)
    lathe('Globe cap', o + Z * (R - .10), Z, [(0, .62), (.06, .70), (.20, .70), (.28, .55), (.42, .50), (.46, .30)], 'Accent', 44)
    lathe('Show light', o + Z * (R - .16), Z, [(0, .40), (.05, .58), (.08, .58)], 'Warm', 40)
    for k in range(4):                         # strips along the ribs: at night the globe is a shop window
        a = radians(45 + 90 * k)
        e = V((cos(a), sin(a), 0))
        cable('Rib light', [o + (e * cos(radians(f)) + Z * sin(radians(f))) * (R - .05) for f in range(-20, 74, 9)], .035, 'Warm')
    lathe('Globe finial', o + Z * (R + .34), Z, [(0, .26), (.24, .24), (.30, .12), (.62, .07), (.64, .02)], 'Graphite', 28)
    # Turntable: wares travel past the plunger, one place at a time.
    stops = [k_ for k in range(6) for k_ in ((k / 6, 60 * k), ((k + .5) / 6, 60 * k))] + [(1, 360)]

    def table_():
        lathe('Ware table', o - Z * .98, Z, [(0, 1.46), (.05, 1.54), (.14, 1.54), (.16, 1.46)], 'Ceramic', 56)
        for i in range(6):
            a = radians(60 * i)
            with posed(Matrix.Translation(o + V((cos(a) * 1.08, sin(a) * 1.08, -.82))) @ Matrix.Scale(1.32, 4)):
                ware((0, 0, 0), i)
    bewegung.add(made(table_), o, Z, eased(*((t, 0, 0, 0, w) for t, w in stops)), 330)

    def plunger():
        kit.cyl('Plunger rod', o + V((0, 0, .55)), o + V((0, 0, R + .1)), .09, 'Chrome', sides=20)
        lathe('Plunger head', o + Z * .30, Z, [(0, .22), (.05, .30), (.20, .30), (.28, .12)], 'Accent', 32)
        for k in range(3):
            a = radians(120 * k + 30)
            e = V((cos(a), sin(a), 0))
            bar('Tool arm', o + e * .20 + Z * .42, o + e * .92 + Z * .42, .10, .12, 'Ceramic', .02)
            lathe('Tool', o + e * .92 + Z * .46, -Z, [(0, .07), (.16, .07), (.24, .03), (.32, .02)], 'Machined_Steel', 16)
    dips = [q for k in range(6) for q in ((k / 6, 0), ((k + .12) / 6, -.24), ((k + .22) / 6, -.12), ((k + .32) / 6, -.24), ((k + .46) / 6, 0))] + [(1, 0)]
    bewegung.add(made(plunger), o, Z, eased(*((t, 0, 0, z, 0) for t, z in dips)), 330)
    # Belts to the stem; the sheet from behind goes under the slide.
    table(-2.9, -.44, -2.55, .76)
    flow(lambda q: tray(q, 'Pellet', .50, .60), (-3.25, -2.55, 1.30), (.68, 0, 0), 5)
    turn(0, -2.55, .84)
    kit.box('Stem inlet', (0, -1.82, G + .62), (.96, 1.00, 1.10), 'Graphite', .05)
    panel((0, -1.82, G + 1.17), .88, .92, X, Y, 'Ceramic', cut=.10)
    for q in (-1, 1):
        panel((q * .48, -1.82, G + .64), .84, .82, Y * q, Z, 'Ceramic', cut=.10)
    table(-2.9, -2.6, 1.45, .74)
    gate(-2.50, 1.45, 'Cyan', 1.55, .90, .60)
    bar('Sheet duct', (-2.3, 1.10, G + .42), (-.55, -.15, G + .42), .66, .56, 'Ceramic', .06)
    gate(.24, 1.45, 'Warm', 1.72, 1.16, .92)
    table(.62, 2.86, 1.45, .82)

    def parcel(q):
        q = V(q)
        kit.box('Parcel', q + Z * .25, (.58, .60, .48), 'Safety_Yellow', .02)
        kit.box('Parcel band', q + Z * .25, (.13, .61, .49), 'Accent', 0)
        kit.box('Parcel band', q + Z * .25, (.59, .13, .49), 'Accent', 0)
    flow(parcel, (.30, 1.45, 1.29), (.76, 0, 0), 4)
    head_cabinet(p)
    desk(2.9, -3.3)


# ---------------------------------------------------------------- freight depot: a bundle of cargo tubes, open at both ends
def depot():
    """Crates come in on both sides, ride up between the lower tubes and are pushed into the middle row; on the other side they come down to the outlet."""
    p = PORTS['Frachtdepot']
    item_ports(p)
    R, pitch, y0, y1 = 1.0, 2.12, -2.05, .95
    rows = [(G + 2.62, (-1, 0, 1)), (G + 2.62 + pitch * .866, (-.5, .5)), (G + 2.62 + pitch * 1.732, (0,))]
    tubes = [(u * pitch, z) for z, us in rows for u in us]
    zm = rows[1][0]
    load = ('Accent', 'Teal', 'Ceramic', None, None, 'Safety_Yellow')
    for (x, z), mat in zip(tubes, load):
        busy = mat is None
        n = 4
        for k in range(n):                     # four rings of plates
            a, b = y0 + (y1 - y0) * k / n + .03, y0 + (y1 - y0) * (k + 1) / n - .03
            for j in range(6):
                vault((x, 0, z), R - .10, R, a, b, 60 * j + 1.6 + 30, 60 * j + 58.4 + 30, 'Ceramic', 4, 'Tube plate')
        vault((x, 0, z), R - .15, R - .035, y0 + .05, y1 - .05, 0, 360, 'Graphite', 28, 'Tube lining')
        for y, s in ((y0, -1), (y1, 1)):
            kit.ring('Tube rim', (x, y, z), g.circle(R + .07, 40), g.circle(R - .17, 40), .22, 'Accent' if busy else 'Graphite', X, Z, .03)
            kit.ring('Tube light', (x, y - s * .10, z), g.circle(R - .16, 36), g.circle(R - .22, 36), .06, 'Status' if busy else 'Warm', X, Z, 0)
        if busy:
            kit.box('Tube track', (x, (y0 + y1) / 2, z - .56), (.90, y1 - y0 - .10, .10), 'Machined_Steel', .01)
        else:
            for y, s in ((y0 + .42, -1), (y1 - .42, 1)):
                kit.box('Stored goods', (x, y, z), (1.16, .56, 1.16), 'Graphite', .03)
                for a in (-1, 1):
                    for b in (-1, 1):
                        kit.box('Stored plate', (x + a * .28, y + s * .28, z + b * .28), (.50, .05, .50), mat, .03)
                kit.box('Stored seal', (x, y + s * .31, z), (.20, .03, .20), 'Ceramic' if mat != 'Ceramic' else 'Accent', .01)
    # Two straps hold the bundle.
    corners = [V((tubes[2][0], 0, tubes[2][1])), V((tubes[5][0], 0, tubes[5][1])), V((tubes[0][0], 0, tubes[0][1]))]
    for y in (y0 + .80, y1 - .80):
        line = []
        for q, a in zip(corners, (-90, 30, 150)):
            line += [q + Y * y + V((cos(radians(a + t)), 0, sin(radians(a + t)))) * (R + .05) for t in range(0, 121, 15)]
        line.append(line[0])
        loft('Strap', Line(line, Y), 0, 1, lambda t: (.30, .09), 'Graphite', .2, 0, 0, 3)
        kit.box('Strap lock', V((pitch / 2, y, zm)) + V((cos(radians(30)), 0, sin(radians(30)))) * (R + .09), (.50, .40, .16), 'Accent', .04, (V((-sin(radians(30)), 0, cos(radians(30)))), Y, V((cos(radians(30)), 0, sin(radians(30))))))
    # Saddles on four legs.
    for y in (y0 + .80, y1 - .80):
        for s in (-1, 1):
            socle((s * 3.06, y), .52, .28, 3, .08)
            rib(curve([(s * 3.06, y, G + .1), (s * 3.10, y, G + 1.0), (s * 2.55, y, G + 1.58)]), (.62, .52), (.50, .46), Y, (.45,), (1,))
        socle((0, y), .44, .26, 2, .08)
        rib([(0, y, G + .1), (0, y, G + 1.66)], (.60, .52), (.56, .50), X, (.45,), (1,))
        kit.box('Saddle', (0, y, G + 1.62), (5.5, .46, .24), 'Graphite', .05)
        for u in (-1.5, -.5, .5, 1.5):
            x = u * pitch
            kit.plate('Saddle wedge', (x, y, G + 1.98), [(-.42, -.28), (.42, -.28), (.12, .28), (-.12, .28)] if abs(u) < 1 else ([(-.10, -.28), (.42, -.28), (.10, .16), (-.02, .16)] if u < 0 else [(-.42, -.28), (.10, -.28), (.02, .16), (-.10, .16)]), .40, 'Ceramic', X, Z, .02)
    # Belts and the rides up and down in the gaps between the tubes.
    box_ = lambda q, m='Ceramic': cargo(q, (.76, .78, .60), m)
    step, x0 = .90, -1.06
    for y, side in ((-2.62, -1), (1.45, 1)):
        table(-2.9, -.50, -2.55 if side < 0 else y, .90)
        flow(box_, (x0 - 3 * step, -2.55 if side < 0 else y, 1.29), (step, 0, 0), 3, (.52, .92))
    table(.52, 2.86, 1.45, .90)
    flow(box_, (-x0, 1.45, 1.29), (step, 0, 0), 3, (.52, .92))
    high = zm - .50 - 1.29

    def mast(x, y, s):
        """Guide between two tubes with a fork that carries a crate to the middle row or back."""
        for k in (-1, 1):
            kit.box('Mast rail', (x + k * .56, y - s * .16, (G + zm) / 2 + .35), (.22, .26, zm - G + .50), 'Ceramic', .03)
            kit.box('Mast light', (x + k * .56, y - s * .16 + s * .134, (G + zm) / 2 + .35), (.05, .012, zm - G - .4), 'Status', 0)
        kit.box('Mast head', (x, y - s * .16, zm + .62), (1.44, .40, .36), 'Accent', .06)
        kit.box('Mast foot', (x, y - s * .20, G + .22), (1.44, .44, .34), 'Graphite', .05)
    for y, s in ((-2.55, -1), (1.45, 1)):
        mast(x0, y, s)
        fork = made(lambda: (kit.box('Fork', (x0, y, 1.265), (.94, .66, .06), 'Accent', .01), [kit.box('Fork shoe', (x0 + k * .56, y - s * .14, 1.46), (.30, .36, .46), 'Graphite', .03) for k in (-1, 1)]))
        up = eased((0, 0, 0, 0, 0), (.06, 0, 0, 0, 0), (.36, 0, 0, high, 0), (.52, 0, 0, high, 0), (.80, 0, 0, 0, 0), (1, 0, 0, 0, 0))
        bewegung.add(fork, (x0, y, 1.3), Z, up, 0)
        ride = eased((0, 0, 0, 0, 0), (.06, 0, 0, 0, 0), (.36, 0, 0, high, 0), (.50, 0, -s * 1.30, high, 0)) + [(.56, 0, -s * 1.45, high, 0), (1, 0, -s * 1.45, high, 0)]
        bewegung.add(made(lambda: box_(V((x0, y, 1.29)))), (x0, y, 1.3), Z, ride, 0)
    mast(-x0, 1.45, 1)
    q = V((-x0, 0, 1.29 + high))               # the crate comes out of the tube and goes down; the belt takes it over at the end of the round
    bewegung.add(made(lambda: box_(q)), q, Z, eased((0, 0, 0, 0, 0), (.20, 0, 0, 0, 0), (.42, 0, 1.45, 0, 0), (.52, 0, 1.45, 0, 0), (.94, 0, 1.45, -high, 0), (1, 0, 1.45, -high, 0)), 0)
    fork = made(lambda: (kit.box('Fork', (-x0, 1.45, 1.265 + high), (.94, .66, .06), 'Accent', .01), [kit.box('Fork shoe', (-x0 + k * .56, 1.31, 1.46 + high), (.30, .36, .46), 'Graphite', .03) for k in (-1, 1)]))
    bewegung.add(fork, (-x0, 1.45, 1.3 + high), Z, eased((0, 0, 0, -high, 0), (.08, 0, 0, -high, 0), (.36, 0, 0, 0, 0), (.52, 0, 0, 0, 0), (.94, 0, 0, -high, 0), (1, 0, 0, -high, 0)), 0)


# ---------------------------------------------------------------- food: one giant pot, stirred from above
def food():
    """Plants and salt are lifted over the rim, a heavy stirrer turns in the pot, filled tins leave at the back."""
    p = PORTS['Nahrung']
    item_ports(p)
    c = V((.35, MID, 0))
    rim = 4.35
    bowl = [(.95, 1.72), (1.45, 1.86), (1.88, 2.18), (2.16, 2.62), (2.30, 3.15), (2.36, 3.70), (2.40, rim - .10)]
    socle(c, 1.75, .36, 3, .18, 17)
    lathe('Hearth', c + Z * (G + .30), Z, [(0, 1.42), (.06, 1.50), (.42, 1.50), (.50, 1.36), (.80, 1.20)], 'Graphite', 56)
    lathe('Hearth glow', c + Z * (G + .62), Z, [(0, 1.515), (.10, 1.515)], 'Furnace_Orange', 56)
    lathe('Hearth ring', c + Z * (G + .40), Z, [(0, 1.525), (.08, 1.525)], 'Accent', 56)
    for k in range(3):
        torus('Heating coil', c + Z * (1.70 + k * .15), Z, 1.25 + k * .22, .055, 'Copper', 48, 8)
    lathe('Pot', c, Z, [(1.62, .60), *((z + .03, r - .09) for r, z in bowl), (rim - .06, 2.30), (rim - .06, 2.20), (3.86, 2.16), (3.80, .2)], 'Graphite', 56)
    petals(c, bowl, 9, 'Ceramic', .07, .10, 10, 370)
    kit.ring('Pot rim', c + Z * (rim + .02), g.circle(2.52, 56), g.circle(2.22, 56), .28, 'Accent', X, Y, .07)
    lathe('Broth', c + Z * 3.90, Z, [(0, 2.17), (.02, 2.17)], 'Broth', 56)
    for k in range(3):                         # sight windows between the plates show the broth
        a = radians(250 + 40 * k)
        d = V((cos(a), sin(a), 0))
        q = c + d * 2.33 + Z * 3.22
        kit.ring('Pot window', q + d * .05, kit.cutrect(.62, .92, .16), kit.cutrect(.44, .74, .12), .12, 'Graphite', Z.cross(d), Z, .015)
        kit.plate('Pot glass', q + d * .035, kit.cutrect(.46, .76, .12), .03, 'Broth', Z.cross(d), Z, 0)
    # Walkway in front of the sight windows.
    ring_walk(c, 2.28, 2.60, .64, 234, 410)
    d = V((cos(radians(322)), sin(radians(322)), 0))
    ladder(c + d * 2.90, d, G + .05, 2.62)
    # Arch from behind carries the drive.
    foot = c + V((-.55, 2.72, 0))
    socle(foot, .62, .36, 3, .10)
    top = c + Z * 6.95
    rib(curve([foot + Z * (G + .1), foot + V((0, .12, 3.6)), foot.lerp(c, .28) + Z * 6.35, top + V((-.08, .52, .06))]), (.95, .66), (.86, .60), X, (.34, .72), (1,))
    lathe('Drive', top - Z * .52, Z, [(0, .42), (.06, .56), (.40, .60), (.90, .60), (1.02, .46), (1.12, .22)], 'Accent', 44)
    lathe('Drive band', top - Z * .02, Z, [(0, .615), (.07, .615)], 'Cyan', 44)

    def stirrer():
        kit.cyl('Stirrer shaft', c + Z * 3.4, top - Z * .40, .15, 'Chrome', sides=24)
        lathe('Stirrer hub', c + Z * 5.55, Z, [(0, .24), (.05, .40), (.34, .40), (.42, .24)], 'Graphite', 36)
        for k in range(3):
            a = radians(120 * k)
            d = V((cos(a), sin(a), 0))
            rib(curve([c + d * .30 + Z * 5.76, c + d * 1.25 + Z * 5.66, c + d * 1.86 + Z * 5.02, c + d * 1.90 + Z * 3.95]), (.30, .24), (.34, .22), Z.cross(d), (.62,), (1,), bolts=False)
            kit.box('Paddle', c + d * 1.45 + Z * 3.98, (1.00, .10, .46), 'Machined_Steel', .02, (d, Z.cross(d), Z))
        for k in range(16):                    # what floats turns with it
            a, r = radians(k * 137.5), .55 + 1.45 * (k / 16) ** .5
            lump(c + V((cos(a) * r, sin(a) * r, 3.95)), kit.RNG.uniform(.12, .22), ('Leaf', 'Leaf', 'Safety_Yellow', 'Accent')[k % 4])
    spin(made(stirrer), c, Z, 90)
    for k, (a, r, big, when) in enumerate(((20, 1.2, .30, 34), (150, 1.55, .24, 27), (265, .95, .34, 41), (320, 1.7, .22, 23))):      # it boils
        q = c + V((cos(radians(a)) * r, sin(radians(a)) * r, 3.92 - big))
        blob = made(lambda: [lathe('Bubble', q + V((cos(j * 2.1) * big * .9, sin(j * 2.1) * big * .9, 0)) * (j > 0), Z, [(0, big * f), (big * .5 * f, big * .86 * f), (big * .87 * f, big * .5 * f), (big * f, big * .1)], 'Broth', 14) for j, f in ((0, 1), (1, .6), (2, .45))])
        bewegung.add(blob, q, Z, [(0, 0, 0, 0, 0), (.70, 0, 0, big * .95, 0), (.80, 0, 0, big * 1.05, 0), (.84, 0, 0, 0, 0), (1, 0, 0, 0, 0)], when)
    # Two lifts pour over the rim.
    for x, y, mat, z1 in ((-2.45, -2.45, 'Leaf', 5.35), (-2.45, 1.45, 'Clean', 5.05)):
        d = (c - V((x, y, 0)))
        d.z = 0
        d.normalize()
        lift(x, y, 1.95, z1, lambda q, m=mat: (tray(q, None, .70, .56), lumps(V(q) + Z * .20, (m,), .15, (.24, .17), 8)), 5, .46, -Y if y < 0 else Y)
        kit.box('Lift head', (x, y, z1 + .28), (1.10, 1.10, .70), 'Graphite', .06)
        panel((x, y, z1 + .63), .98, .98, X, Y, 'Ceramic', cut=.14)
        for n in (X, -X, Y, -Y):
            panel(V((x, y, z1 + .30)) + n * .55, .94, .52, Z.cross(n), Z, 'Ceramic', cut=.10)
        a, b = V((x, y, z1 + .16)) + d * .45, c - d * 2.05 + Z * (rim + .20)
        bar('Chute', a, b, .62, .10, 'Machined_Steel', .01, Z)
        w = Z.cross(d)
        for s in (-1, 1):
            bar('Chute wall', a + w * s * .31 + Z * .12, b + w * s * .31 + Z * .12, .05, .30, 'Accent', .01, Z)
    table(-2.9, -2.35, -2.55, .70)
    # Tins: filled at the foot of the pot, closed in the tunnel.
    cable('Filling pipe', curve([c + V((.9, 1.0, 1.95)), c + V((.95, 1.5, 2.25)), (1.15, 1.45, 2.35), (1.15, 1.45, 1.9)], 16), .15, 'Copper')
    gate(1.10, 1.45, 'Warm', 1.66, 1.02, .84)
    table(1.50, 2.86, 1.45, .82)

    def tins(q):
        for k in range(4):
            o = V(q) + V(((k % 2 - .5) * .36, (k // 2 - .5) * .37, 0))
            lathe('Tin', o, Z, [(0, .16), (.02, .17), (.44, .17), (.46, .15)], 'Machined_Steel', 24)
            lathe('Tin label', o + Z * .08, Z, [(0, .176), (.28, .176)], 'Leaf' if k % 3 else 'Accent', 24)
    flow(tins, (1.12, 1.45, 1.29), (.76, 0, 0), 3)
    head_cabinet(p, 1.5)


# ---------------------------------------------------------------- small stores
def store():
    """Two stacks of crates with a shaft between them; a bent arm lifts every crate from the belt over the edge and lowers it into the shaft."""
    p = PORTS['Lager']
    item_ports(p)
    ys, top = .72, 4.05
    socle((0, ys - .05), 1.55, .20, 2, .10, 13)
    colors = {(-1, 0, 1): 'Teal', (1, 0, 0): 'Accent', (1, 0, 3): 'Safety_Yellow', (-1, 1, 2): 'Accent', (1, 1, 2): 'Teal'}
    for s in (-1, 1):
        for col in (0, 1):                     # the outer stacks begin above the gates
            for k in range(2 * col, 4 if s < 0 or not col else 3):
                x, z = s * (.93 + col * .82), G + .28 + k * .84
                w = .78 if col < 1 else .74
                cargo((x, ys, z), (w, 1.16, .74), colors.get((s, col, k), 'Ceramic'))
                for q in (-.22, .22):          # handles and a seam: single crates, not a wall
                    kit.box('Crate grip', (x + q * .8, ys - .60, z + .46), (.16, .05, .06), 'Black_Iron', .01)
                    kit.box('Crate grip', (x + q * .8, ys + .60, z + .46), (.16, .05, .06), 'Black_Iron', .01)
            z0_ = G if not col else G + 1.80
            high = top - (.84 if s > 0 and col else 0)
            for y in (ys - .60, ys + .60):
                kit.box('Rack post', (s * (.93 + col * .82 + .39), y, (z0_ + high) / 2), (.09, .12, high - z0_), 'Ceramic', .02)
        for k in range(4):
            wide = .82 if k < 2 else 1.66
            kit.box('Rack shelf', (s * (.52 + wide / 2), ys, G + .245 + k * .84), (wide, 1.24, .07), 'Graphite' if k != 2 else 'Accent', .01)
        bar('Rack stay', (s * 1.30, ys, G + 1.10), (s * 2.05, ys, G + 1.84), 1.0, .16, 'Graphite', .02, Y)
    for x in (-.50, .50):
        for y in (ys - .60, ys + .60):
            kit.box('Rack post', (x, y, (G + top) / 2 - .35), (.09, .12, top - G - .7), 'Ceramic', .02)
    for z in (G + 1.60, G + 2.42):             # front of the shaft; below it is open towards the belt
        kit.box('Shaft cover', (0, ys - .58, z), (.86, .07, .78), 'Graphite', .02)
        kit.box('Shaft lamp', (0, ys - .625, z), (.46, .014, .07), 'Status', 0)
    kit.box('Shaft back', (0, ys + .55, G + 1.75), (.90, .10, 3.2), 'Graphite', .03)
    kit.box('Shaft rim', (0, ys - .58, G + 2.86), (.98, .14, .12), 'Accent', .02)
    # The arm: out of the ground behind, over the shaft and on to the belt.
    a = V((0, 1.24, 0))
    beam = curve([a + Z * (G + .1), a + Z * 4.1, V((0, 1.02, 5.62)), V((0, .20, 6.02)), V((0, -1.10, 6.00))])
    rib(beam, (.60, .42), (.42, .34), X, (.42, .74), (1,))
    kit.box('Arm rail', (0, -.10, 5.80), (.20, 1.90, .10), 'Machined_Steel', .01)
    lathe('Arm end', (0, -1.04, 6.00), -Y, [(0, .20), (.05, .22), (.10, .22), (.12, .16)], 'Graphite', 28)
    x, y0 = 0, MID
    low, high_ = 1.29, 3.86
    run_ = [(0, 0, 0), (.16, 0, 0), (.36, 0, high_ - low), (.40, 0, high_ - low), (.56, ys - y0, high_ - low), (.60, ys - y0, high_ - low), (.68, ys - y0, high_ - low - .55), (.73, ys - y0, high_ - low - .55), (.97, ys - y0, 0)]
    hide = 1.48                                # so far do the goods stand inside the housings of inlet and outlet
    crate_path = eased((0, 0, 0, 0, 0), *((t if t else .12, hide, dy, dz, 0) for t, dy, dz in run_)) + [(1, hide, ys - y0, 0, 0)]
    box_ = lambda q: cargo(q, (.62, .62, .52))
    bewegung.add(made(lambda: box_(V((x - hide, y0, low)))), (x - hide, y0, low), Z, crate_path, 0)
    leave = eased((0, 0, 0, 0, 0), (.40, 0, 0, 0, 0), (.60, 0, y0 - ys, 0, 0), (.64, 0, y0 - ys, 0, 0), (.84, hide, y0 - ys, 0, 0), (1, hide, y0 - ys, 0, 0))
    bewegung.add(made(lambda: box_(V((x, ys, low)))), (x, ys, low), Z, leave, 0)
    kit.ring('Shaft door', (0, ys - .58, low + .40), kit.cutrect(.98, 1.02, .10), kit.cutrect(.78, .84, .06), .14, 'Accent', X, Z, .015)
    # The platform of the shaft takes the crate over from the claw and brings it down to the belt.
    kit.box('Shaft rail', (0, ys + .475, G + 1.80), (.16, .05, 3.0), 'Machined_Steel', .008)

    def platform():
        kit.box('Shaft platform', (0, ys, low - .035), (.68, .64, .06), 'Accent', .012)
        kit.box('Platform shoe', (0, ys + .39, low + .10), (.30, .13, .34), 'Graphite', .02)
    reach_ = high_ - low - .55
    bewegung.add(made(platform), (0, ys, low), Z, eased((0, 0, 0, 0, 0), (.61, 0, 0, 0, 0), (.69, 0, 0, reach_, 0), (.73, 0, 0, reach_, 0), (.97, 0, 0, 0, 0), (1, 0, 0, 0, 0)), 0)
    grip = [*run_[:-1], (.79, ys - y0, high_ - low + .20), (.91, 0, high_ - low + .20), (1, 0, 0)]
    z = low + .56

    def claw():
        kit.box('Claw', (x, y0, z + .07), (.60, .30, .14), 'Accent', .03)
        for s in (-1, 1):
            kit.box('Claw finger', (x + s * .345, y0, z - .16), (.06, .24, .46), 'Graphite', .015)
    bewegung.add(made(claw), (x, y0, z), Z, eased(*((t, 0, dy, dz, 0) for t, dy, dz in grip)), 0)
    up = high_ - low + .20                     # telescope: every sleeve ends at the claw when it is up and shares the way below it
    span = 5.72 - (z + .14)
    for k in range(5):
        o, f = span * k / 5, max(0, 1 - span * k / 5 / up)
        part = made(lambda: kit.cyl('Telescope', (x, y0, z + .14 + o), (x, y0, z + .14 + o + span / 5 + .05), .07 + k * .020, 'Chrome' if k % 2 == 0 else 'Machined_Steel', sides=16))
        bewegung.add(part, (x, y0, z), Z, eased(*((t, 0, dy, dz * f, 0) for t, dy, dz in grip)), 0)
    kit_trolley = made(lambda: (kit.box('Trolley', (x, y0, 5.70), (.50, .52, .18), 'Accent', .04), [kit.cyl('Trolley wheel', (x + s * .16, y0 + q * .16, 5.84), (x + s * .24, y0 + q * .16, 5.84), .07, 'Graphite', sides=16) for s in (-1, 1) for q in (-1, 1)]))
    bewegung.add(kit_trolley, (x, y0, 5.7), Z, eased(*((t, 0, dy, 0, 0) for t, dy, dz in grip)), 0)
    table(-.95, .82, MID, .80)
    hx, hy, hz = p['head']
    g.line_head(*p['head'])
    kit.box('Head post', (hx, .793, (hz + 3.3) / 2 - .10), (.30, .74, hz - 3.3 - .22), 'Ceramic', .04)
    bar('Head arm', (hx, .50, hz - .12), (hx, hy + .20, hz - .12), .34, .22, 'Accent', .04, X)
    kit.box('Head plate', (hx, hy, hz - .03), (.90, .36, .08), 'Graphite', .02)


def fuel():
    """A globe on three ribs over the main line; the strip on its front shows how full it is, the wheel turns when fuel flows."""
    p = PORTS['Brennstoff']
    c, R = V((0, -.50, 3.62)), 1.42
    SHOW.clear()
    a, b = port(1, 0, 2)[0], port(1, 0, 0)[0]
    run('Main line', [a, b], .20)
    for q in (a, b):
        ring_mark((q.x * .84, q.y, q.z), X, .20, 'Fuel')
    lathe('Globe core', c, Z, [(h, w) for w, h in globe(R - .10, -80, 80, 14)], 'Graphite', 44)
    petals(c, globe(R, -62, -8, 6), 8, 'Ceramic', .06, .10, 22.5, 382.5)
    petals(c, globe(R, 8, 66, 6), 8, 'Ceramic', .06, .10, 22.5, 382.5)
    lathe('Globe belt', c - Z * .16, Z, [(0, R - .02), (.05, R + .08), (.27, R + .08), (.32, R - .02)], 'Accent', 56)
    lathe('Globe cap', c + Z * (R - .16), Z, [(0, .50), (.05, .58), (.18, .58), (.26, .42), (.40, .38), (.44, .20)], 'Accent', 40)
    lathe('Vent', c + Z * (R + .26), Z, [(0, .15), (.20, .15), (.24, .24), (.34, .24), (.38, .10)], 'Graphite', 24)
    for w in (90, 210, 330):
        d = V((cos(radians(w)), sin(radians(w)), 0))
        f = V((c.x, c.y, 0)) + d * 1.52
        socle(f, .40, .26, 2, .08)
        rib(curve([f + Z * (G + .1), f + Z * 2.35 + d * .02, f + Z * 3.10 - d * .02, c + d * (R + .02) + Z * .30]), (.46, .36), (.36, .24), Z.cross(d), (.52,), (1,))
    # Riser, valve and flow wheel under the globe.
    lathe('Riser', (0, -.55, PORT), Z, [(0, .26), (.10, .30), (.16, .20), (.42, .20), (.46, .34), (.66, .40)], 'Machined_Steel', 32)
    o = V((.0, -.55 - .30, PORT))
    lathe('Flow housing', (0, -.55, PORT), -Y, [(0, .50), (.24, .56), (.34, .56), (.36, .48), (.28, .46)], 'Graphite', 36)
    spin(made(lambda: ([bar('Flow spoke', o - Y * .07 + V((cos(k * tau / 5), 0, sin(k * tau / 5))) * .05, o - Y * .07 + V((cos(k * tau / 5), 0, sin(k * tau / 5))) * .44, .15, .05, 'Accent', .01, Y) for k in range(5)], lathe('Flow hub', o - Y * .02, -Y, [(0, .12), (.10, .12), (.14, .06)], 'Chrome', 18))), o, Y, 22, 1)
    # Level strip in front of the globe.
    f = c - Y * (R + .10)
    kit.box('Strip body', f + Y * .16 + Z * .62, (.38, .46, .66), 'Graphite', .05)
    kit.box('Strip body', f + Y * .16 - Z * .62, (.38, .46, .66), 'Graphite', .05)
    kit.box('Strip', f, (.60, .18, 2.10), 'Ceramic', .07)
    kit.box('Strip field', f - Y * .092, (.40, .014, 1.84), 'Black_Iron', 0)
    SHOW.append(dict(at=(f.x, f.y - .102, f.z), w=.34, h=1.78, of=0, grow='y', **{'from': 0, 'to': 1}))
    cabinet(1.36, -1.95, .60, .46, 1.05, z=G + .02)


def buffer():
    """Endless chain of crates: up on one side, over the top and down on the other, in time with the belt below."""
    p = PORTS['Durchgangslager']
    item_ports(p)
    y, R, pitch = MID, .70, .70 * pi / 2
    zl, k_ = 3.18, 2                           # lower wheel, straight places on each side
    zh = zl + k_ * pitch
    socle((-.0, y + 1.25), .95, .26, 2, .10, 11)
    # Spine behind the chain, wheels on it.
    for s in (-1, 1):                          # two slender ribs, one sees the crates between them from behind too
        rib([(s * .52, y + 1.06, G + .1), (s * .42, y + 1.06, zh + .40)], (.42, .34), (.54, .42), X, (.30, .62), (1,))
    for k in range(6):
        kit.box('Spine rung', (0, y + 1.06, G + 1.0 + k * (zh - G - .8) / 5), (.70, .20, .16), 'Graphite' if k % 2 else 'Accent', .03)
    for z in (zl, zh):
        c = V((0, y, z))
        lathe('Wheel axle', c + Y * .30, Y, [(0, .16), (.60, .16)], 'Chrome', 24)
        lathe('Wheel bearing', c + Y * .52, Y, [(0, .30), (.05, .36), (.22, .36)], 'Graphite', 32)

        def wheel():
            lathe('Chain wheel', c + Y * .34, Y, [(0, R - .06), (.03, R - .02), (.09, R - .02), (.12, R - .06)], 'Ceramic', 40)
            lathe('Wheel boss', c + Y * .30, -Y, [(0, .20), (.06, .20), (.10, .12)], 'Accent', 28)
            for q in range(4):
                e = V((cos(q * pi / 2 + pi / 4), 0, sin(q * pi / 2 + pi / 4)))
                lathe('Wheel hole', c + e * .32 + Y * .335, -Y, [(0, .10), (.012, .10)], 'Black_Iron', 18)
        spin(made(wheel), c, Y, 50, .25)
    for s in (-1, 1):
        kit.box('Chain', (s * R, y + .40, (zl + zh) / 2), (.10, .10, zh - zl), 'Black_Iron', .01)
    for a0, z in ((0, zh), (180, zl)):
        vault((0, y + .40, z), R - .05, R + .05, -.05, .05, a0, a0 + 180, 'Black_Iron', 14, 'Chain')

    def spot(s):
        """Place on the chain, s in pitches from the lower end of the rising side."""
        s %= 2 * k_ + 4
        if s <= k_:
            return V((-R, 0, zl + s * pitch))
        if s <= k_ + 2:
            a = pi - (s - k_) * pi / 2
            return V((cos(a) * R, 0, zh + sin(a) * R))
        if s <= 2 * k_ + 2:
            return V((R, 0, zh - (s - k_ - 2) * pitch))
        a = -(s - 2 * k_ - 2) * pi / 2
        return V((cos(a) * R, 0, zl + sin(a) * R))
    hang = lambda q, tint=False: (kit.box('Hanger', q + V((0, .34, .06)), (.12, .16, .12), 'Accent', .02), kit.box('Hanger floor', q + V((0, 0, -.30)), (.80, .74, .06), 'Accent', .01), kit.box('Hanger back', q + V((0, .36, -.10)), (.16, .07, .46), 'Graphite', .01), cargo(q - Z * .27, (.74, .70, .58), 'Teal' if tint else 'Ceramic'))
    for i in range(2 * k_ + 4):
        q = [spot(i + t / 8) + Y * y for t in range(9)]
        straight = 'up' if i < k_ else 'down' if k_ + 2 <= i < 2 * k_ + 2 else i
        bewegung.add(made(lambda: hang(q[0])), q[0], Z, loop(q, 8), 50, ('chain', straight))
    # Belt through the foot, cover over the top wheel.
    table(-.95, .82, y, .80)
    flow(lambda q: cargo(q, (.70, .72, .52)), (-1.46, y, 1.29), (.98, 0, 0), 3, None, 50, 'belt')
    vault((0, y + .10, zh), 1.36, 1.44, -.52, .66, 20, 160, 'Ceramic', 10, 'Hood')
    for s in (-1, 1):
        vault((0, y + .10 + s * .59 + .07, zh), 1.34, 1.50, -.05, .05, 16, 164, 'Accent', 10, 'Hood rim')
    for s in (-1, 1):                          # light under the hood and along the chain
        vault((0, y + .10, zh), 1.33, 1.355, -.40, .50, 90 + s * 34 - 7, 90 + s * 34 + 7, 'Warm', 2, 'Hood light')
        kit.box('Chain light', (s * .76, y + .60, (zl + zh) / 2), (.05, .02, zh - zl), 'Status', 0)
        kit.box('Chain guide', (s * .76, y + .68, (zl + zh) / 2), (.16, .14, zh - zl + .3), 'Ceramic', .02)
    bar('Hood stay', (0, y + 1.02, zh + .30), (0, y + .72, zh + 1.38), .30, .16, 'Ceramic', .03)
    lathe('Beacon', (0, y + 1.02, zh + .40), Z, [(0, .12), (.10, .12), (.14, .07), (.60, .05), (.62, .02)], 'Graphite', 18)
    cabinet(1.30, .95, .66, .50, 1.30, z=G + .02)


PARTS = {'Konsumgueter': goods, 'Frachtdepot': depot, 'Nahrung': food, 'Lager': store, 'Brennstoff': fuel, 'Durchgangslager': buffer}
