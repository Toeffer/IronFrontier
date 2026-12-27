"""Farm, water treatment and supply hub of the settlement. Conventions: ../teile.py."""
import sys
from math import cos, sin, radians, tau
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent)]
import bewegung
import schale as S
import teile as T
from teile import *

finishes = S.finishes
PORTS = {
    'Farm': dict(n=3, h=6.0, out=[1], pipes=[(1, 2, None, 0)], head=(-4.4, 4.6, 2.65)),
    'Wasserwerk': dict(n=2, h=5.0, pipes=[(0, 2, None, 0), (1, 0, None, 1)], head=(-2.5, 3.0, 2.75)),
    'Versorgung': dict(n=3, h=8.6, items=[(0, 0, 2, 'crate'), (1, 0, 2, 'crate'), (2, 0, 2, 'crate')], pipes=[(2, 1, 1, 0)], head=(4.4, 4.4, 2.85)),
}


def farm():
    """Glass vault over stacked beds with growing lamps; a harvester runs on a rail, biomass leaves in crates."""
    p = PORTS['Farm']
    deck(3)
    item_ports(p)
    # Vault: ribs along x, glass between, open gable frames.
    x0, x1, R, cy, foot = -3.3, 4.3, 3.75, .55, 1.55
    k = 12
    prof = [(cy - R * cos(i * tau / 2 / k), foot + 3.9 * sin(i * tau / 2 / k)) for i in range(k + 1)]
    n = 6
    for i in range(n + 1):
        x = x0 + i * (x1 - x0) / n
        for (a, b), (c, d) in zip(prof, prof[1:]):
            bar('Vault rib', (x, a, b), (x, c, d), .13, .17, 'Shell' if i in (0, n) else 'Graphite', .015)
        for s in (0, -1):
            kit.box('Rib shoe', (x, prof[s][0], foot - .05), (.26, .30, .26), 'Accent', .025)
    for i in range(n):
        x, w = x0 + (i + .5) * (x1 - x0) / n, (x1 - x0) / n
        for j, ((a, b), (c, d)) in enumerate(zip(prof, prof[1:])):
            v = V((0, c - a, d - b))
            m = V((x, (a + c) / 2, (b + d) / 2))
            if j in (5, 6) and i % 2:
                panel(m, w - .16, v.length - .04, X, v.normalized(), 'Shell', bolts=False)
            else:
                kit.plate('Vault glass', m, kit.cutrect(w - .13, v.length - .01, .02), .015, 'Glass', X, v.normalized(), 0)
    for j in range(1, k):
        kit.cyl('Purlin', (x0, *prof[j]), (x1, *prof[j]), .035, 'Shell' if j % 3 else 'Graphite', sides=12, bevel=0)
    for y in (prof[0][0], prof[-1][0]):
        s = -1 if y < 0 else 1
        kit.box('Plinth wall', ((x0 + x1) / 2, y, 1.10), (x1 - x0 + .2, .20, .80), 'Graphite', .02)
        for i in range(8):
            panel((x0 + (i + .5) * (x1 - x0) / 8, y + s * .10, 1.10), (x1 - x0) / 8 - .03, .72, X * -s, Z)
    for x in (x0, x1):
        for y in (-1.6, .55, 2.7):
            h = foot + 3.9 * (max(0, 1 - ((y - cy) / R) ** 2)) ** .5
            bar('Gable post', (x, y, F), (x, y, h), .13, .13, 'Graphite', .015)
        kit.box('Gable beam', (x, cy, 3.35), (.13, 6.4, .16), 'Graphite', .015)
    # Beds: three double racks, each level with soil, plants and lamps above.
    for j, y in enumerate((-2.05, .55, 3.10)):
        for lv, z in enumerate((1.05, 2.25, 3.35) if j == 1 else (1.05, 2.25)):
            m, w = (-.05, 5.8) if j == 1 else (.5, 6.9)             # the middle rack leaves room for the cross belt
            kit.box('Bed', (m, y, z), (w, 1.25, .28), 'Shell', .03)
            kit.box('Soil', (m, y, z + .13), (w - .2, 1.10, .06), 'Soil', 0)
            kit.box('Bed band', (m, y - .63, z - .04), (w - .2, .012, .04), 'Status' if lv else 'Accent', 0)
            kit.box('Grow lamp', (m, y, z + .92), (w - .4, .16, .04), 'Grow', 0)
            kit.box('Lamp body', (m, y, z + .97), (w - .3, .26, .06), 'Graphite', .012)
            for i in range(12 if j == 1 else 15):
                for m in (-1, 0, 1):
                    plant((-2.55 + i * .436 + .1 * (m % 2), y + m * .36, z + .15), .27 if (i // 3 + j + lv) % 3 else .20, 'Salad' if (i // 3 + j + lv) % 2 else 'Leaf')
        for x in (-2.85, -.6, 1.65, 2.75 if j == 1 else 3.85):
            for s in (-1, 1):
                kit.box('Rack post', (x, y + s * .60, 2.4 if j == 1 else 2.0), (.09, .09, 3.4 if j == 1 else 2.6), 'Graphite', .010)
    # One harvester per aisle; it lays the leaves straight into the trays on the belt below.
    for x, y, s in ((-1.15, -.75, -1), (1.05, 1.83, 1)):
        kit.box('Harvester rail', (.5, y, 3.55), (7.2, .14, .16), 'Machined_Steel', .012)
        kit.box('Harvester', (x, y, 3.28), (.72, .44, .40), 'Accent', .05)
        kit.box('Harvester mast', (x, y, 2.45), (.16, .16, 1.4), 'Shell', .02)
        kit.box('Harvester arm', (x, y + s * .37, 1.85), (.12, .75, .12), 'Graphite', .015)
        kit.box('Harvester grip', (x, y + s * .72, 1.75), (.34, .12, .26), 'Machined_Steel', .015)
    # A bow as wide as the house runs along the vault: it washes the dust off the glass and lights the beds below.
    x, r = -2.62, R + .42
    for y in (cy - r, cy + r):
        kit.box('Bow rail', ((x0 + x1) / 2 + .1, y, F + .10), (x1 - x0 + .5, .16, .20), 'Machined_Steel', .015)
        for i in range(6):
            kit.box('Bow sleeper', (x0 + .3 + i * 1.44, y, F + .02), (.26, .44, .14), 'Graphite', .02)

    def bow():
        line = [(x, cy - r * cos(i * tau / 48), foot - .35 + (3.9 + .42 + .35) * sin(i * tau / 48)) for i in range(25)]
        S.rib(S.curve(line), (.62, .62), (.34, .34), X, (.12, .37, .63, .88), (1, 4), bolts=False)
        S.strip(S.Line([V(q) for q in line], X), .06, .94, 0, -.20, 'Grow', .20, .05)
        for y in (cy - r, cy + r):
            kit.box('Bow truck', (x, y, F + .42), (1.10, .40, .44), 'Accent', .05)
            for s in (-1, 1):
                kit.cyl('Bow wheel', (x + s * .36, y - .10, F + .28), (x + s * .36, y + .10, F + .28), .14, 'Graphite', sides=16)
    way = x1 - .5 - x
    bewegung.add(S.made(bow), (x, cy, 3), Z, bewegung.eased((0, 0, 0, 0, 0), (.06, 0, 0, 0, 0), (.48, way, 0, 0, 0), (.56, way, 0, 0, 0), (1, 0, 0, 0, 0)), 260)
    # Water: buffer tank, dosing, lines to the beds.
    tank(-4.55, -.55 + 1.35, .68, F, 3.7, 'Water', .8)
    pipe_in(3, 1, 'Water', (-4.9, -.55, PORT), (-4.55, .20, PORT), end=False)
    for y in (-2.05, .55, 3.10):
        run('Bed water', [(-4.55, .8, 3.65), (-4.55, .8, 3.95), (-3.75, y, 3.95), (-3.75, y, 2.45), (-2.95, y, 2.45)], .06, 'Teal', ends=(False, False))
    servo((-4.55, -.75, 1.35), .20, .5)
    # Harvest: belt under the front bed to the outlet, crates full of leaves.
    # Belts run through both aisles, the rear one joins the front one over a cross belt.
    table(-2.8, 3.10, -.55, .78)
    table(-2.8, 3.10, 1.83, .78)
    turn(3.50, 1.83, .80)
    tabley(3.50, 1.43, -.15, .78)
    turn(3.50, -.55, .80)
    table(3.90, 4.9, -.55, .78)
    for x, y, full in ((-2.35, -.55, 0), (-1.15, -.55, 1), (.6, -.55, 1), (2.2, -.55, 1), (4.35, -.55, 1), (-1.9, 1.83, 0), (-.3, 1.83, 0), (1.05, 1.83, 1), (2.5, 1.83, 1), (3.50, .65, 1)):
        tray((x, y, 1.29), 'Leaf' if full else None, .66, .66)
        for m in range(6 * full):
            plant((x + (m % 3 - 1) * .2, y + (m // 3 - .5) * .3, 1.42), .16, 'Salad')
    S.head_cabinet(p, 1.5)
    for x in (-2.8, 3.8):
        kit.box('Planter', (x, -4.75, .92), (1.5, .55, .42), 'Shell', .04)
        for i in range(6):
            plant((x - .55 + i * .22, -4.75, 1.12), .28, 'Leaf' if i % 2 else 'Salad')
    railing([(-5.5, -5.5), (-5.5, -1.6)])
    mast_light(x1, cy, 5.45, .7)


def water_works():
    """Round settling basin with a turning bridge, sand filters, ultraviolet stage, clean water to the right."""
    p = PORTS['Wasserwerk']
    deck(2)
    c, R = V((-.75, -1.25, 0)), 1.85
    li.C = c
    lathe('Basin foot', c + Z * .69, Z, [(0, R + .10), (.10, R + .14), (.16, R + .06)], 'Graphite', 88)
    li.arc('Basin wall', R - .12, R, .84, 1.72, 0, 360, 'Concrete')
    for i in range(16):
        li.arc('Basin cover', R, R + .05, .88, 1.62, i * 22.5 + .6, i * 22.5 + 21.9, 'Shell')
    lathe('Basin floor', c + Z * .84, Z, [(0, R - .1), (.05, R - .1)], 'Concrete', 72)
    lathe('Raw water', c + Z * .90, Z, [(0, R - .13), (.66, R - .13)], 'Water', 88)
    li.hoop('Basin rim', R - .16, R + .08, 1.74, .08, 'Accent')
    kit.ring('Overflow', c + Z * 1.60, g.circle(R - .30, 72), g.circle(R - .40, 72), .14, 'Machined_Steel', X, Y, .006)
    lathe('Centre column', c + Z * .85, Z, [(0, .34), (1.25, .30), (1.3, .40), (1.42, .40)], 'Shell', 40)
    d = V((cos(.45), sin(.45), 0))
    s = Z.cross(d)
    kit.box('Bridge', c + Z * 2.05, (R * 2 + .3, .52, .08), 'Machined_Steel', .01, (d, s, Z))
    for e in (-1, 1):
        kit.box('Bridge beam', c + s * e * .29 + Z * 2.06, (R * 2 + .3, .07, .18), 'Graphite', .012, (d, s, Z))
        for k in range(6):
            q = c + s * e * .29 + d * (-R + k * R * .4)
            kit.cyl('Rail post', q + Z * 2.1, q + Z * 2.85, .020, 'Graphite', sides=10, bevel=0)
        kit.cyl('Handrail', c + s * e * .29 - d * R + Z * 2.85, c + s * e * .29 + d * R + Z * 2.85, .024, 'Accent', sides=12, bevel=0)
        kit.box('Bridge drive', c + d * e * (R - .02) + Z * 1.92, (.36, .60, .20), 'Accent', .03, (d, s, Z))
        for k in range(5):
            kit.box('Scraper', c + d * e * (.45 + k * .28) + Z * 1.35, (.03, .34, .75), 'Graphite', 0, (d, s, Z))
    servo(c + Z * 2.28, .22, .50)
    pipe_in(2, 0, 'Water', (-3.1, -2.55, PORT), (-2.4, -2.0, PORT), end=False)
    # Filters and UV tubes.
    for i in range(3):
        glass_tank(-1.9 + i * 1.25, 2.15, .52, 1.25, 3.55, ('Straw', 'Water', 'Water')[i], (.55, .8, .92)[i])
    kit.cyl('Filter header', (-2.4, 2.15, 4.0), (1.0, 2.15, 4.0), .11, 'Shell', sides=24)
    for i in range(3):
        kit.cyl('Filter tap', (-1.9 + i * 1.25, 2.15, 3.8), (-1.9 + i * 1.25, 2.15, 4.0), .09, 'Shell', sides=20)
    run('Basin line', [(-.75, .5, 1.30), (-.75, .95, 1.30), (-2.75, 1.2, 1.30), (-2.75, 2.15, 1.30), (-2.75, 2.15, 4.0), (-2.4, 2.15, 4.0)], .11, ends=(False, True))
    for k in range(3):
        z = 1.55 + k * .42
        kit.cyl('UV tube', (1.35, .75, z), (3.25, .75, z), .13, 'Glass', sides=28, bevel=0)
        kit.cyl('UV lamp', (1.40, .75, z), (3.20, .75, z), .05, 'Core', sides=16, bevel=0)
        for x in (1.30, 3.20):
            kit.cyl('UV cap', (x, .75, z), (x + .10, .75, z), .17, 'Accent', sides=28)
    for x in (1.35, 3.25):
        bar('UV post', (x, .75, F), (x, .75, 2.65), .10, .34, 'Graphite', .015)
    # Collector under all filters, manifolds on both ends of the tubes, then up into the clean water tank.
    for i in range(3):
        kit.cyl('Filter drain', (-1.9 + i * 1.25, 2.15, .92), (-1.9 + i * 1.25, 2.15, 1.10), .09, 'Shell', sides=20)
    run('Filtrate', [(-2.05, 2.15, .92), (1.12, 2.15, .92), (1.12, .75, .92), (1.12, .75, 2.52)], .10, ends=(True, True))
    run('Clean line', [(3.46, .75, 1.42), (3.46, .75, 3.0), (2.55, .75, 3.0), (2.55, 1.75, 3.0)], .10, ends=(True, True))
    for k in range(3):
        for x0, x1 in ((1.12, 1.32), (3.28, 3.46)):
            kit.cyl('Tube socket', (x0, .75, 1.55 + k * .42), (x1, .75, 1.55 + k * .42), .075, 'Shell', sides=20)
    tank(2.55, 2.35, .72, F, 3.4, 'Water', .9)
    pipe_out(2, 1, 'Water', (2.55, 1.45, PORT), start=False)
    cabinet(-2.5, 3.05, 1.4, .7, 2.05)
    g.line_head(*p['head'])
    machine(2.55, -2.35, 1.5, 1.1, 1.35, cols=2)
    display((2.55, -2.945, 1.55), .8, .42)
    for x in (1.35, 3.45):
        post(x, -3.35, F, 3.0, .18)
    name_plate('WATER 36', (2.40, -3.38, 3.18), 2.5, .22, .50, .27)
    work_light(2.4, -3.35, 2.90, .6)
    railing([(-3.5, -3.55), (.9, -3.55)])
    mast_light(3.45, 3.4, F, 2.8)


def hub():
    """Round market hall with a glazed ring, water tower and landing pad for couriers on the roof."""
    p = PORTS['Versorgung']
    deck(3)
    item_ports(p)
    c, R = V((.55, -.35, 0)), 3.55
    li.C = c
    lathe('Hall floor', c + Z * .69, Z, [(0, R + .35), (.10, R + .35), (.12, R + .25)], 'Clean', 96)
    li.arc('Hall core', 1.45, 1.55, .8, 4.2, 0, 360, 'Shell')
    # Ground floor: glass bays with counters; goods come in on the left side.
    for i in range(16):
        a = i * 22.5
        d = li.polar(a, 1) - c
        ax = (Z.cross(d), d, Z)
        kit.box('Hall column', li.polar(a, R, 1.95), (.16, .22, 2.30), 'Graphite', .02, ax)
        m = a + 11.25
        q = li.polar(m, 1) - c
        w = 2 * R * sin(radians(11.25)) - .18
        o = c + q * (R * cos(radians(11.25)))
        u = Z.cross(q)
        if 225 < m < 315:
            for k in range(2):
                panel(o + Z * (1.38 + k * 1.10), w, 1.06, u, Z)
        elif i in (0, 15):
            kit.ring('Door frame', o + Z * 1.95, kit.cutrect(w, 2.24, .05), kit.cutrect(w - .18, 2.06, .04), .14, 'Accent', u, Z, .015)
            kit.box('Door glow', o - q * .9 + Z * 1.95, (w, .02, 1.9), 'Warm', 0, (u, q, Z))
        else:
            kit.ring('Bay frame', o + Z * 1.95, kit.cutrect(w, 2.24, .05), kit.cutrect(w - .10, 2.12, .04), .08, 'Graphite', u, Z, .010)
            kit.plate('Bay glass', o + Z * 1.95, kit.cutrect(w - .10, 2.12, .04), .012, 'Glass', u, Z, 0)
            kit.box('Counter', o - q * .55 + Z * 1.10, (w * .9, .42, .62), 'Wood' if i % 2 else 'Clean', .02, (u, q, Z))
            for k in range(4):
                kit.box('Goods', o - q * .55 + u * (k - 1.5) * .28 + Z * 1.52, (.20, .24, .22), ('Accent', 'Teal', 'Cream', 'Leaf', 'Blue')[(i + k) % 5], .03, (u, q, Z))
            kit.box('Shelf light', o - q * 1.55 + Z * 2.6, (w * .7, .04, .06), 'Warm', 0, (u, q, Z))
            for k in range(2):
                kit.box('Shelf', o - q * 1.75 + Z * (1.4 + k * .65), (w * .55, .30, .05), 'Wood', .008, (u, q, Z))
                for v in range(3):
                    kit.box('Goods', o - q * 1.75 + u * (v - 1) * .24 + Z * (1.55 + k * .65), (.18, .22, .22), ('Teal', 'Cream', 'Accent', 'Clean')[(i + k + v) % 4], .03, (u, q, Z))
    kit.ring('Awning', c + Z * 3.18, g.circle(R + .75, 96), g.circle(2.85, 96), .10, 'Shell', X, Y, .03)
    torus('Awning edge', c + Z * 3.18, Z, R + .75, .045, 'Accent', 96, 8)
    torus('Awning light', c + Z * 3.11, Z, R + .45, .022, 'Warm', 96, 6)
    # Upper ring, slightly smaller, with lit windows and the name.
    R2 = 2.95
    li.arc('Upper core', R2 - .2, R2, 3.2, 4.65, 0, 360, 'Graphite')
    for i in range(12):
        a = i * 30
        li.arc('Upper cover', R2, R2 + .05, 3.30, 3.72, a + .5, a + 29.5, 'Shell')
        li.arc('Upper window', R2 - .01, R2 + .02, 3.78, 4.22, a + 1.5, a + 28.5, 'Warm' if i % 3 else 'Pool', 0)
        li.arc('Upper cover', R2, R2 + .05, 4.28, 4.60, a + .5, a + 29.5, 'Shell')
    name_plate('SUPPLY HUB 37', (c.x, c.y - R2 - .12, 3.98), 3.3, .36, .70, .30)
    lathe('Roof', c + Z * 4.64, Z, [(0, R2 + .12), (.10, R2 + .16), (.18, R2 + .10), (.22, R2 - .1)], 'Shell', 96)
    # Courier pad with drone.
    q = c + V((1.05, -.45, 0))
    lathe('Pad', q + Z * 4.86, Z, [(0, 1.35), (.10, 1.45), (.16, 1.45)], 'Graphite', 72)
    torus('Pad light', q + Z * 5.03, Z, 1.33, .025, 'Status', 72, 6)
    for s in (-1, 1):
        kit.box('Pad mark', q + V((s * .28, 0, 5.03)), (.12, .85, .012), 'Shell', 0)
    kit.box('Pad mark', q + Z * 5.03, (.50, .12, .012), 'Shell', 0)
    kit.box('Drone', q + Z * 5.62, (.62, .46, .22), 'Shell', .07)
    crate(q + Z * 5.33, (.44, .38, .32), 'Accent', 'Graphite')
    for sx in (-1, 1):
        for sy in (-1, 1):
            e = q + V((sx * .62, sy * .55, 5.72))
            bar('Drone arm', q + V((sx * .2, sy * .15, 5.66)), e, .06, .05, 'Graphite', .010)
            torus('Rotor guard', e + Z * .05, Z, .33, .022, 'Graphite', 36, 6)
            for k in range(3):
                n = V((cos(k * tau / 3 + sx), sin(k * tau / 3 + sx), 0))
                kit.box('Rotor blade', e + Z * .06 + n * .15, (.28, .05, .012), 'Machined_Steel', 0, (n, Z.cross(n), Z))
            kit.cyl('Drone leg', q + V((sx * .24, sy * .20, 5.05)), q + V((sx * .24, sy * .17, 5.55)), .018, 'Graphite', sides=8, bevel=0)
    # Tower: water tank for the settlement and mast.
    t = c + V((-1.15, .75, 0))
    lathe('Tower shaft', t + Z * 4.7, Z, [(0, .55), (1.35, .45)], 'Shell', 48)
    lathe('Tower tank', t + Z * 6.0, Z, [(0, .45), (.30, 1.15), (.42, 1.25), (1.15, 1.25), (1.27, 1.12), (1.50, .4)], 'Shell', 72)
    lathe('Tower window', t + Z * 6.52, Z, [(0, 1.262), (.42, 1.262)], 'Pool', 72)
    lathe('Tower band', t + Z * 7.14, Z, [(0, 1.265), (.08, 1.265)], 'Accent', 72)
    for i in range(12):
        n = V((cos(i * tau / 12), sin(i * tau / 12), 0))
        kit.box('Window bar', t + n * 1.265 + Z * 6.73, (.05, .04, .46), 'Graphite', .008, (Z.cross(n), n, Z))
    mast_light(t.x, t.y, 7.48, 1.0)
    # Drinking water enters at the rear.
    pipe_in(3, 2, 'Water', (-.55, 4.7, PORT), (-.55, 4.2, PORT), (-.55, 4.2, 2.6), (-.6, 2.4, 2.6), side=1, v=1, end=False)
    ring_mark((-.55, 4.2, 1.9), Z, .20, 'Pool')
    # Receiving belts from the left inlets.
    for y in (-4.55, -.55, 3.45):
        table(-4.9, -4.52, y, .74)
        turn(-4.13, y, .78)
    # All three meet on one cross belt and enter the hall through the goods lock.
    tabley(-4.13, -4.16, -.94, .74)
    tabley(-4.13, 3.06, -.16, .74)
    table(-3.74, -3.35, -.55, .74)
    for y, m in ((-3.6, 'Shell'), (-2.1, 'Accent'), (2.6, 'Shell'), (1.0, 'Graphite')):
        crate((-4.13, y, 1.55), (.62, .58, .48), m, 'Graphite' if m != 'Graphite' else 'Machined_Steel')
    crate((-3.78, -.55, 1.55), (.58, .62, .48), 'Shell', number='S1')
    machine(-3.0, -.55, .74, 1.30, 1.75, cols=1)
    kit.box('Lock mouth', (-3.40, -.55, 1.72), (.04, .86, .80), 'Black_Iron', .02)
    kit.box('Lock light', (-3.415, -.55, 2.20), (.03, .80, .04), 'Status', 0)
    machine(-3.0, 4.65, 1.4, 1.2, 1.9, cols=2, rows=2)
    cabinet(4.4, 4.4, 1.7, .9, 2.15)
    g.line_head(*p['head'])
    for x in (-1.95, 4.6):
        kit.box('Planter', (x, -5.0, .90), (1.4, .60, .40), 'Shell', .04)
        for i in range(6):
            plant((x - .5 + i * .2, -5.0, 1.10), .30, 'Leaf' if i % 2 else 'Salad')
    for i in range(3):
        kit.box('Step', (.55, -5.05 - i * .26, .64 - i * .19), (2.4, .30, .10), 'Machined_Steel', .012)


T.scene(globals(), HERE, PORTS, ['Farm', 'Wasserwerk', 'Versorgung'], {'Farm': farm, 'Wasserwerk': water_works, 'Versorgung': hub}, None)

if __name__ == '__main__':
    g.export(sys.argv[-1], PARTS, HERE)
