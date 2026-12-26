"""Second round, second group: circuit board line, chip works, battery works and power bank. Conventions: ../schale.py, ../gebaeude14/bauten.py."""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent)]
import schale as S
from schale import *

finishes = S.finishes
PORTS = {
    'Leiterplatten': dict(n=2, items=[(0, 0, 2, 'plastic'), (1, 0, 2, 'chip'), (0, 0, 3, 'wire')], out=[1], head=(-.6, 3.0, 2.75)),
    'Halbleiter': dict(n=2, items=[(0, 0, 2, 'wafer')], out=[1], pipes=[(1, 2, None, 0)], head=(2.2, 2.5, 4.31)),
    'Batterien': dict(n=2, items=[(0, 0, 2, 'lithium'), (1, 0, 2, 'cells'), (0, 0, 3, 'aluminium'), (0, 1, 3, 'pcb')], out=[1], head=(-.6, 3.0, 2.95)),
    'Speicherbank': dict(n=2, head=(2.2, 2.4, 3.55)),
}
MID = -.55


def head_cabinet(p, w=1.7, d=.60):
    x, y, z = p['head']
    cabinet(x, y + .05, w, d, z - G, z=G)
    g.line_head(x, y, z)


def desk(x, y):
    socle((x, y), .46, .12, 2, .08)
    cabinet(x, y, .74, .54, 1.15, z=G + .05)
    display((x, y - .20, 2.14), .60, .38)


def gate(x, y=1.45, mat='Pool', z=1.60, h=.92, w=.64):
    """Housing from which finished goods come out onto the last table."""
    kit.box('Gate', (x, y, z), (w, .96, h), 'Graphite', .05)
    for n in (Y, -Y):
        window(V((x, y, z + .06)) + n * .48, w * .55, h * .42, mat, n)
    panel((x, y, z + h / 2), w - .08, .88, X, Y, 'Ceramic', cut=.10)
    kit.box('Gate band', (x, y, z - h * .30), (w + .04, 1.0, .07), 'Accent', .01)


# ---------------------------------------------------------------- circuit boards: one green web over tall rollers
def pcb_line():
    """The web is unwound on the left, climbs over four rollers, dips into a bath between them and is cut into boards on the right."""
    p = PORTS['Leiterplatten']
    item_ports(p)
    y0, y1 = -1.72, .48                        # the web lies between both rows of belts
    ym, wide = (y0 + y1) / 2, y1 - y0
    r = .42
    tops = [(-2.10, 5.55), (-.70, 7.15), (.70, 7.15), (2.10, 5.55)]
    bath = 2.05                                # rim of the baths
    # The baths: one long trough, its windows show the colour of each step.
    socle((-1.3, ym), 1.70, .18, 2, .12, 15)
    socle((1.3, ym), 1.70, .18, 2, .12, 15)
    kit.box('Trough', (0, ym, (G + bath) / 2), (5.9, wide + .30, bath - G - .1), 'Graphite', .05)
    for k, (x, mat) in enumerate(((-2.1, 'Pool'), (-.70, 'Acid'), (.70, 'Residue'), (2.10, 'Pool'))):
        kit.box('Trough skin', (x, y0 - .17, G + .30), (1.36, .06, .42), 'Ceramic', .02)
        kit.ring('Bath frame', (x, y0 - .18, G + .86), kit.cutrect(1.30, .62, .12), kit.cutrect(1.10, .44, .08), .10, 'Accent', X, Z, .012)
        kit.plate('Bath window', (x, y0 - .165, G + .86), kit.cutrect(1.12, .46, .08), .02, mat, X, Z, 0)
        kit.box('Bath rear', (x, y1 + .17, G + .62), (1.30, .06, .95), 'Ceramic', .02)
        kit.box('Bath level', (x, ym, bath - .12), (1.24, wide + .10, .04), mat, 0)
    for x in (-2.95, -1.4, 0, 1.4, 2.95):
        kit.box('Trough rib', (x, ym, (G + bath) / 2 + .06), (.12, wide + .46, bath - G + .10), 'Ceramic', .03)
    # Rollers under their hoods, each held by one rib from behind.
    for i, (x, z) in enumerate(tops):
        c = V((x, 0, z))
        spin(made(lambda: (kit.cyl('Roller', c + Y * (y0 - .04), c + Y * (y1 + .04), r - .015, 'Copper', sides=28),
                           [kit.box('Roller mark', c + Y * (y0 - .05) + V((cos(a), 0, sin(a))) * r * .55, (.34, .02, .12), 'Ceramic', 0, (V((cos(a), 0, sin(a))), Y, V((-sin(a), 0, cos(a))))) for a in (0, tau / 3, 2 * tau / 3)])),
             c, Y, 99, (1, -1)[0], ('roller',))
        for k in range(3):
            q0 = y0 + .02 + k * (wide - .04) / 3
            vault(c, r + .16, r + .23, q0 + .012, q0 + (wide - .04) / 3 - .012, -12, 192, 'Ceramic', 12)
        vault(c, r + .13, r + .17, y0 + .04, y1 - .04, -8, 188, 'Graphite', 12)
        for s in (-1, 1):                      # long sides: the web slips under them by a whole board
            kit.box('Hood side', c + V((s * (r + .185), ym, -.40)), (.07, wide - .02, .66), 'Ceramic', .015)
            for y in (y0 - .02, y1 + .02):
                kit.box('Hood end', c + V((s * (r + .19), y, -.40)), (.18, .10, .66), 'Accent', .02)
        for y in (y0 - .02, y1 + .02):
            vault(c, r + .10, r + .28, y - .05, y + .05, -6, 186, 'Accent', 12)
        rib([(x, y1 + .28, G + .1), (x, y1 + .28, z + .1)], (.50, .38), (.30, .26), X, (.36, .70), (2,) if i % 2 else (1,))
        lathe('Roller bearing', c + Y * (y1 + .05), Y, [(0, .22), (.04, .30), (.36, .30), (.42, .18)], 'Graphite', 32)
        lathe('Bearing cap', c + Y * (y1 + .45), Y, [(0, .26), (.05, .24), (.07, .12)], 'Accent', 32)
        lathe('Roller cap', c + Y * (y0 - .06), -Y, [(0, .16), (.05, .20), (.10, .20), (.14, .10)], 'Accent', 28)
    # The web itself: eight straight runs, printed with boards. Each moves on by one board; its upper edge stays under the hood, the lower one in the bath.
    pitch, slow = S.BOARD[1], 24

    def run_of(x, top, up):
        high, low = top - .60 + (0 if up else pitch), bath - .20 - (pitch if up else 0)
        sheet = made(lambda: kit.box('Web', (x, ym, (high + low) / 2), (.035, wide, high - low), 'Web', 0))
        bewegung.add(sheet, (x, ym, bath), Z, [(0, 0, 0, 0, 0), (1, 0, 0, pitch if up else -pitch, 0)], slow, ('web', round(top, 2), up))
    for i, (x, z) in enumerate(tops):
        run_of(x - r, z, True)
        run_of(x + r, z, False)
    # Between the runs: exposure and placing, one light each.
    for x, z, mat in ((-1.40, 3.7, 'Grow'), (0, 4.6, 'Amber'), (1.40, 3.7, 'Status')):
        kit.box('Process head', (x, ym, z), (.26, wide + .10, 1.30), 'Ceramic', .05)
        for s in (-1, 1):
            kit.box('Process light', (x + s * .135, ym, z), (.014, wide - .20, .90), mat, 0)
        kit.box('Process end', (x, y0 - .08, z), (.34, .08, 1.40), 'Accent', .02)
        kit.box('Process sign', (x, y0 - .13, z), (.16, .02, 1.0), mat, 0)
        bar('Process post', (x, y1 + .16, G + .1), (x, y1 + .16, z + .5), .16, .16, 'Graphite', .02)
    # Raw foil: a thick roll above the first bath, fed with plastic and copper.
    m = V((-3.05, ym, 3.35))
    tabl = table
    tabl(-2.9, -.95, -2.55, .76)
    turn(-2.0, -2.55, .80)
    flow(lambda q: tray(q, 'Pellet', .50, .60), (-3.25, -2.55, 1.30), (.66, 0, 0), 4)
    kit.box('Extruder', (-.45, -2.62, G + .72), (1.10, .86, 1.36), 'Graphite', .05)
    for q in (-1, 1):
        panel((-.45 + q * .27, -3.05, G + .76), .50, 1.10, X, Z, 'Ceramic', cut=.08)
    panel((-.45, -2.62, G + 1.40), 1.02, .78, X, Y, 'Ceramic', cut=.10)
    lathe('Extruder hopper', (-.45, -2.62, G + 1.40), Z, [(0, .22), (.10, .26), (.42, .46), (.50, .48), (.52, .42)], 'Accent', 32)
    heap((-.45, -2.62, G + 1.90), .07, ('Pellet',), 30, (.22, .22, .03))
    # Chips from behind, placed on the way down; finished boards to the outlet.
    tabl(-2.9, -1.70, 1.45, .74)
    flow(lambda q: tray(q, 'Gold', .42, .50), (-3.25, 1.45, 1.30), (.62, 0, 0), 3)
    gate(-1.40, 1.45, 'Status', 1.62, .96, .70)
    tabl(1.0, 2.86, 1.45, .82)
    flow(lambda q: stack(q), (.72, 1.45, 1.29), (.72, 0, 0), 4)
    gate(.70, 1.45, 'Amber', 1.62, .96, .70)
    kit.box('Cutter', (2.55, ym + .75, bath + .25), (.60, .60, .60), 'Ceramic', .06)
    head_cabinet(p)
    desk(2.6, -2.9)


def stack(q):
    """One large finished board on a carrier, printed like the web."""
    q = V(q)
    kit.box('Board carrier', q + Z * .03, (.60, .72, .06), 'Graphite', .01)
    kit.box('Board', q + Z * .09, (.56, .68, .04), 'Board', 0)
    for x, y, w, d, h, mat in ((-.08, -.12, .28, .28, .09, 'Black_Iron'), (-.08, -.12, .16, .16, .11, 'Machined_Steel'), (.16, .18, .14, .22, .08, 'Black_Iron'), (-.16, .20, .16, .12, .12, 'Machined_Steel'), (.18, -.16, .08, .24, .06, 'Gold')):
        kit.box('Chip', q + V((x, y, .11 + h / 2)), (w, d, h), mat, 0)


# ---------------------------------------------------------------- chips: a clean block that hovers on spring legs inside an open coil
def fab():
    """Nothing may shake or bend the field here: the works stands on four spring legs, an open coil round it holds the pulse off, amber light behind the windows."""
    p = PORTS['Halbleiter']
    item_ports(p)
    c = V((0, MID, 0))
    w, d, z0, z1 = 5.5, 4.5, 3.05, 6.55
    legs_ = [(sx * 2.05, MID + sy * 1.02) for sx in (-1, 1) for sy in (-1, 1)]
    for x, y in legs_:
        damper(x, y, G + .34, z0 + .06, .30)
    # Body in layers: keel, floor band, window band, upper body, roof.
    slab(c + Z * (z0 + .10), w - 1.0, d - 1.0, .30, .70, 'Graphite')
    kit.ring('Keel light', c + Z * (z0 - .045), kit.cutrect(w - 1.3, d - 1.3, .60), kit.cutrect(w - 1.5, d - 1.5, .55), .03, 'Cyan', X, Y, 0)
    slab(c + Z * (z0 + .36), w - .30, d - .30, .30, .75, 'Ceramic', .05)
    slab(c + Z * 4.40, w - .22, d - .22, 1.90, .80, 'Graphite')
    outline = kit.cutrect(w, d, .85)

    def around(z, h, depth, mat, per, gap=.04, grow=0, bevel=.012, skip=()):
        """Panels on the eight faces of the body."""
        pts = [V((x, y, 0)) for x, y in outline]
        for k, (a, b) in enumerate(zip(pts, pts[1:] + pts[:1])):
            u = (b - a).normalized()
            n = u.cross(Z)
            m = max(1, round((b - a).length / per))
            for j in range(m):
                if (k, j) in skip:
                    continue
                q = c + a.lerp(b, (j + .5) / m) + Z * z + n * (grow - depth / 2)
                kit.plate('Skin', q, kit.cutrect((b - a).length / m - gap, h - gap, min(.08, h * .2)), depth, mat, u, Z, bevel)
    around(3.82, .62, .10, 'Ceramic', 1.35)
    around(4.50, .60, .04, 'Amber', 2.2, .10, -.05, 0)
    around(5.12, .56, .10, 'Ceramic', 1.35)
    around(5.56, .22, .08, 'Accent', 2.0, .05, -.01)
    pts = [V((x, y, 0)) for x, y in outline]   # mullions in front of the light
    for a, b in zip(pts, pts[1:] + pts[:1]):
        u = (b - a).normalized()
        n = u.cross(Z)
        m = max(1, round((b - a).length / .68))
        for j in range(m + 1):
            kit.box('Mullion', c + a.lerp(b, j / m) + Z * 4.50 + n * .0, (.09, .14, .66), 'Graphite', .015, (u, n, Z))
    slab(c + Z * 5.88, w - .5, d - .5, .46, .85, 'Ceramic', .10)
    slab(c + Z * 6.18, w - 1.3, d - 1.3, .24, .70, 'Graphite')
    # Clean air: four fans in the roof.
    for sx in (-1, 1):
        for sy in (-1, 1):
            q = c + V((sx * 1.05, sy * .82, 6.32))
            lathe('Fan housing', q - Z * .10, Z, [(0, .74), (.06, .78), (.40, .78), (.44, .74), (.44, .66), (.12, .66)], 'Ceramic', 40)
            kit.ring('Fan throat', q + Z * .35, g.circle(.76, 40), g.circle(.66, 40), .06, 'Accent', X, Y, .01)
            kit.plate('Fan floor', q + Z * .05, g.circle(.655, 32), .02, 'Black_Iron', X, Y, 0)
            blades = made(lambda: (lathe('Rotor hub', q + Z * .12, Z, [(0, .15), (.14, .15), (.18, .08)], 'Graphite', 20),
                                   [kit.box('Rotor vane', q + Z * .19 + V((cos(a), sin(a), 0)) * .38, (.50, .20, .025), 'Machined_Steel', 0, (V((cos(a), sin(a), 0)), V((-sin(a) * .85, cos(a) * .85, .52)), V((sin(a) * .52, -cos(a) * .52, .85)))) for a in (i * tau / 5 for i in range(5))]))
            spin(blades, q, Z, 13, 1, ('clean fan',))
    # The carrier runs behind the front windows: a dark shape against the amber light.
    def carrier():
        y = c.y - d / 2 - .006
        kit.box('Carrier', (-1.35, y, 4.50), (.30, .02, .50), 'Black_Iron', 0)
        kit.box('Carrier arm', (-1.10, y, 4.62), (.34, .02, .08), 'Black_Iron', 0)
        kit.box('Carrier disc', (-.90, y, 4.52), (.22, .02, .24), 'Black_Iron', 0)
    bewegung.add(made(carrier), (-1.35, c.y - d / 2, 4.5), Z, eased((0, 0, 0, 0, 0), (.10, 0, 0, 0, 0), (.42, 2.45, 0, 0, 0), (.58, 2.45, 0, 0, 0), (.90, 0, 0, 0, 0), (1, 0, 0, 0, 0)), 130)
    # Open coil: three copper windings round the works, its ends stand on both sides of the pylon.
    X1, Y1, cc = w / 2 + .58, d / 2 + .50, 1.15
    round_ = []
    corners = [(X1, .55), (X1, -Y1 + cc), (X1 - cc, -Y1), (-X1 + cc, -Y1), (-X1, -Y1 + cc), (-X1, Y1 - cc), (-X1 + cc, Y1), (1.05, Y1)]
    for a, b in zip(corners, corners[1:]):
        for k in range(5):
            round_.append(V((a[0] + (b[0] - a[0]) * k / 5, a[1] + (b[1] - a[1]) * k / 5, 0)))
    round_.append(V((*corners[-1], 0)))
    zc = 3.62
    for k in (-1, 0, 1):
        cable('Field coil', [c + q + Z * (zc + k * .17) for q in round_], .062, 'Copper')
    line = Line([c + q + Z * zc for q in round_], Z)
    for s in (.04, .145, .27, .38, .50, .62, .73, .855, .965):
        q, t, u, n = line(s)
        kit.box('Coil clamp', q, (.62, .26, .20), 'Ceramic', .04, (u, n, t))
    for s, t_ in ((0, -1), (1, 1)):
        q, t, u, n = line(s)
        kit.box('Coil end', q + t * t_ * .06, (.70, .32, .22), 'Accent', .05, (u, n, t))
    for s in (.04, .27, .50, .62, .855, .965):  # arms from the keel carry it, the ground below stays free
        q, t, u, n = line(s)
        inner = c + (q - c) * .74
        inner.z = z0 + .20
        bar('Coil arm', inner, q - Z * .16, .20, .16, 'Graphite', .02, Z)
    # Lift for the wafers on the left, for the chips on the right; umbilical in the middle.
    lathe('Umbilical', c + Z * (G + .1), Z, [(0, .62), (.12, .68), (.20, .60)] + [(q, r) for k in range(9) for q, r in ((.26 + k * .22, .40), (.36 + k * .22, .49))] + [(2.24, .60), (2.30, .70), (2.42, .70)], 'Black_Iron', 40)
    socle(c, .95, .22, 3, .12, 13)
    table(-2.9, -1.70, -2.55, .74)
    flow(lambda q: cassette(q, 6), (-3.25, -2.55, 1.29), (.62, 0, 0), 3, (.05, .30))

    def tube(x, y, goods, up):
        kit.box('Lift base', (x, y, G + .36), (.92, .92, .56), 'Graphite', .05)
        kit.box('Lift band', (x, y, G + .58), (.96, .96, .07), 'Accent', .01)
        for a in range(4):
            q = V((cos(a * tau / 4 + tau / 8), sin(a * tau / 4 + tau / 8), 0)) * .50
            kit.box('Lift post', V((x, y, (G + z0) / 2 + .3)) + q, (.07, .07, z0 - G - .5), 'Ceramic', .01)
        lathe('Lift glass', (x, y, G + .64), Z, [(0, .44), (z0 - G - .60, .44)], 'Glass', 28)
        lathe('Lift collar', (x, y, z0 - .10), Z, [(0, .50), (.05, .60), (.24, .60)], 'Accent', 32)
        a, b = (0, 1.42) if up else (1.42, 0)
        cage_ = made(lambda: (goods(V((x, y, 1.60 + a))), kit.box('Lift floor', (x, y, 1.57 + a), (.58, .58, .05), 'Graphite', .01)))
        bewegung.add(cage_, (x, y, 1.6 + a), Z, eased((0, 0, 0, 0, 0), (.32, 0, 0, 0, 0), (.72, 0, 0, b - a, 0), (.80, 0, 0, b - a, 0)) + [(.801, 0, 0, 0, 0), (1, 0, 0, 0, 0)])
    tube(-1.18, -2.46, lambda q: cassette(q, 6), True)
    tube(1.10, 1.32, lambda q: chips(q), False)
    table(1.60, 2.86, 1.45, .74)
    flow(lambda q: chips(q), (1.34, 1.45, 1.29), (.58, 0, 0), 4, (.05, .30))
    # Water for rinsing goes up in one bend.
    pipe_in(2, 1, 'Water_Mark', (-2.3, 1.45, PORT), (-2.3, 1.45, 2.4), (-2.3, 1.10, 2.8), (-2.3, 1.10, z0 + .40), end=False, r=.16)
    lathe('Pipe collar', (-2.3, 1.10, z0 - .02), Z, [(0, .22), (.04, .30), (.22, .30)], 'Accent', 28)
    hx, hy, hz = p['head']
    socle((hx, hy), .44, .20, 2, .10)
    rib([(hx, hy, G + .1), (hx, hy, hz - .02)], (.52, .34), (.60, .74), X, (.36, .70), (2,))
    g.line_head(*p['head'])
    for k in (-1, 1):
        cable('Coil feed', [(hx + k * .10, hy - .32, 3.9), (hx + k * .16, hy - .42, 3.6), V((*line(1 if k < 0 else 0)[0].xy, zc)) + Y * .05], .05, 'Copper')


def chips(q):
    """Tray with finished chips."""
    q = V(q)
    kit.box('Chip tray', q + Z * .04, (.46, .56, .08), 'Ceramic', .015)
    for i in range(2):
        for j in range(3):
            kit.box('Chip', q + V(((i - .5) * .21, (j - 1) * .17, .11)), (.16, .13, .06), 'Black_Iron', 0)
            kit.box('Chip top', q + V(((i - .5) * .21, (j - 1) * .17, .145)), (.09, .07, .012), 'Gold', 0)


# ---------------------------------------------------------------- batteries: two reels of foil feed one winder
def reel(c, R, w, mat, period, turns):
    """Open flanges on both sides, the foil shines between them."""
    c = V(c)

    def body():
        lathe('Foil', c - Y * w / 2, Y, [(0, R * .90), (.03, R * .92), (w - .03, R * .92), (w, R * .90)], mat, 64)
        for k, q in enumerate((.90, .76, .62)):
            torus('Foil layer', c - Y * (w / 2 + .004), Y, R * q, .010, 'Black_Iron', 48, 5)
        for s in (-1, 1):
            q = c + Y * s * (w / 2 + .05)
            for a in (25, 145, 265):           # three segments with gaps: no closed ring
                verts, faces, n = [], [], 9
                for i in range(n + 1):
                    b = radians(a + 100 * i / n)
                    e = V((cos(b), 0, sin(b)))
                    verts += [q + e * r + Y * y for r, y in ((R * .80, -.045), (R * 1.03, -.045), (R * 1.03, .045), (R * .80, .045))]
                faces = [(4 * i + j, 4 * i + (j + 1) % 4, 4 * i + 4 + (j + 1) % 4, 4 * i + 4 + j) for i in range(n) for j in range(4)] + [(3, 2, 1, 0), tuple(4 * n + j for j in range(4))]
                kit.mesh('Flange', verts, [f[::-1] for f in faces], 'Ceramic')
                b = radians(a + 110)
                e = V((cos(b), 0, sin(b)))
                kit.box('Flange insulator', q + e * R * .92, (R * .24, .12, R * .26), 'Accent', .03, (e, Y, V((-sin(b), 0, cos(b)))))
                b = radians(a + 50)
                e = V((cos(b), 0, sin(b)))
                bar('Reel spoke', q + e * R * .16, q + e * R * .84, .24, .09, 'Ceramic', .03, V((-sin(b), 0, cos(b))))
            lathe('Reel hub', q, Y * s, [(0, R * .24), (.05, R * .26), (.14, R * .22), (.18, R * .12)], 'Accent', 36)
    spin(made(body), c, Y, period, turns)


def foil(points, y, w, mat, t=.03):
    """Tight band of foil along a line in the plane of the reels."""
    for a, b in zip(points, points[1:]):
        a, b = V((a[0], y, a[1])), V((b[0], y, b[1]))
        bar('Foil band', a, b, w, t, mat, 0, Y)


def batteries():
    p = PORTS['Batterien']
    item_ports(p)
    y, w = MID, 1.10
    cu, al, core = V((-1.72, y, 6.05)), V((1.85, y, 4.95)), V((.12, y, 3.02))
    # Winder: drum housing on a heavy bed.
    socle((-.2, y), 1.75, .34, 3, .16, 17)
    kit.box('Winder bed', (0, y, G + .62), (4.3, 2.0, .92), 'Graphite', .08)
    for x in (-1.45, 0, 1.45):
        for s in (-1, 1):
            panel((x, y + s * 1.0, G + .62), 1.36, .74, X * -s, Z, 'Ceramic', cut=.12)
    kit.box('Bed band', (0, y, G + 1.02), (4.36, 2.06, .07), 'Accent', .01)
    for s in (-1, 1):
        open_ring(core + Y * s * .78, .98, 135, 405, .24, .26, X, Z, (.33, .66), (1,))
        kit.box('Winder cheek', core + Y * s * .78 - Z * .82, (1.30, .30, .70), 'Graphite', .05)

    def winding():                             # the cell in the making, the spiral shows on its face
        lathe('Cell roll', core - Y * w / 2, Y, [(0, .60), (.02, .62), (w - .02, .62), (w, .60)], 'Foil_Copper', 48)
        for s in (-1, 1):
            pts = []
            for k in range(64):
                a, r_ = tau * 4 * k / 63, .10 + .48 * k / 63
                pts.append(core + Y * s * (w / 2 + .006) + V((cos(a) * r_, 0, sin(a) * r_)))
            cable('Spiral', pts, .016, 'Clean')
            lathe('Mandrel', core + Y * s * w / 2, Y * s, [(0, .12), (.30, .12), (.34, .07)], 'Chrome', 20)
            kit.box('Mandrel key', core + Y * s * (w / 2 + .34), (.30, .05, .07), 'Accent', .01)
    spin(made(winding), core, Y, 22)
    # Reels on two ribs that lean apart.
    for q, foot in ((cu, V((-1.15, y + .98, 0))), (al, V((1.45, y + .98, 0)))):
        back = q + Y * .98
        socle((foot.x, foot.y), .48, .30, 2, .08)
        rib(curve([foot + Z * (G + .1), foot.lerp(back, .45) + Z * .0 + X * (back.x - foot.x) * -.10, back - Z * .10]), (.62, .46), (.40, .34), X, (.30, .66), (2,))
        lathe('Reel axle', q + Y * .60, Y, [(0, .20), (.24, .20)], 'Chrome', 28)
        lathe('Reel bearing', back - Y * .20, Y, [(0, .38), (.05, .44), (.40, .44), (.46, .30), (.48, .16)], 'Graphite', 40)
        lathe('Reel ring', back + Y * .02, Y, [(0, .455), (.09, .455)], 'Accent', 40)
        torus('Reel light', back + Y * .27, Y, .30, .02, 'Status', 32, 6)
    reel(cu, 1.70, w, 'Foil_Copper', 66, 1)
    reel(al, 1.42, w, 'Aluminium', 55, -1)
    # Foil runs over guide rollers down to the winder.
    g1, g2 = V((-1.30, y, 3.72)), V((1.42, y, 3.12))
    for q in (g1, g2):
        kit.cyl('Guide roller', q - Y * .72, q + Y * .72, .13, 'Chrome', sides=20)
        for s in (-1, 1):
            bar('Guide arm', q + Y * s * .74, V((q.x * .92, y + s * .74, G + 1.0)), .14, .10, 'Ceramic', .02)
    foil([(-2.69, 4.83), (g1.x - .12, g1.z - .05)], y, w - .10, 'Foil_Copper')
    foil([(g1.x, g1.z - .13), (core.x - .10, core.z + .60)], y, w - .10, 'Foil_Copper')
    foil([(2.56, 3.85), (g2.x + .11, g2.z - .07)], y, w - .10, 'Aluminium')
    foil([(g2.x, g2.z + .13), (core.x + .20, core.z + .58)], y, w - .10, 'Aluminium')
    # Front: lithium and sheet go into the bed; cells are charged in a bank, one light ring after the other.
    table(-2.9, -1.30, -2.55, .76)
    turn(-2.0, -2.55, .80)
    flow(lambda q: tray(q, 'Clean', .50, .60), (-3.25, -2.55, 1.30), (.66, 0, 0), 4)
    gate(-.95, -2.30, 'Teal_Light', 1.55, .90, .80)
    tabley(2.0, -2.80, -2.20, .70)
    for i in range(4):
        x = .05 + i * .62
        socle((x, -2.55), .24, .10, 1, 0, 9) if i % 3 == 0 else None
        cell_big((x, -2.42 if i < 3 else -2.42, G + .06), i / 3)
    # Rear: cases in, finished packs out.
    table(-2.9, -1.30, 1.45, .74)

    def cases(q):
        for k in range(4):
            lathe('Cell', V(q) + V(((k % 2 - .5) * .26, (k // 2 - .5) * .28, 0)), Z, [(0, .11), (.36, .11), (.37, .06), (.41, .06)], 'Teal', 20)
    flow(cases, (-3.25, 1.45, 1.29), (.62, 0, 0), 4)
    gate(-.98, 1.45, 'Status', 1.62, .96, .70)
    kit.box('Pack line', (.0, 1.45, 1.42), (1.30, .80, .60), 'Graphite', .04)
    gate(.86, 1.45, 'Status', 1.62, .96, .70)
    table(1.20, 2.86, 1.45, .82)
    flow(pack, (.86, 1.45, 1.29), (.84, 0, 0), 3)
    head_cabinet(p)


def cell_big(c, level):
    """Man-high cell on charge: the ring rises with the level."""
    c = V(c)
    lathe('Big cell', c, Z, [(0, .24), (.04, .27), (1.30, .27), (1.36, .22), (1.38, .10)], 'Teal', 36)
    lathe('Big cell pole', c + Z * 1.36, Z, [(0, .11), (.12, .11), (.14, .07)], 'Accent', 24)
    for k in range(4):
        lathe('Charge ring', c + Z * (.16 + k * .30), Z, [(0, .276), (.10, .276)], 'Status' if k <= level * 3.2 else 'Black_Iron', 36)


def pack(q):
    """Finished battery: green case, red poles, light."""
    q = V(q)
    kit.box('Pack', q + Z * .24, (.66, .74, .46), 'Teal', .04)
    kit.box('Pack band', q + Z * .24, (.68, .76, .08), 'Ceramic', .01)
    for s in (-1, 1):
        lathe('Pack pole', q + V((0, s * .20, .46)), Z, [(0, .07), (.10, .07), (.12, .04)], 'Accent', 18)
    for s in (-1, 1):
        kit.box('Pack light', q + V((0, s * .375, .36)), (.44, .012, .07), 'Status', 0)


# ---------------------------------------------------------------- power bank: a circle of columns round a flywheel, open to the front
SHOW = []


def bank():
    """Eight storage columns stand in an open circle; between them turns a heavy flywheel. A bar on every column shows the charge."""
    p = PORTS['Speicherbank']
    c, R = V((0, MID, 0)), 2.92
    SHOW.clear()
    socle(c, 3.05, .22, 2, .18, 21)
    for a in (-52, -18, 16, 90, 126, 162, 198, 232):
        d = V((cos(radians(a)), sin(radians(a)), 0))
        q = c + d * R
        h = 4.3 + 2.9 * (max(0, sin(radians((a + 52) / 284 * 180)))) ** 1.2
        r = .56
        socle(q, r + .12, .32, 2, .08, 13)
        prof = [(0, r + .06), (.10, r + .10), (.34, r + .10), (.40, r - .10)]
        lathe('Column foot', q + Z * (G + .26), Z, prof, 'Graphite', 40)
        # Discs like a giant insulator: dark core, white sheds.
        z0, z1 = G + .66, G + h - .55
        kit.cyl('Column core', q + Z * z0, q + Z * z1, r - .15, 'Graphite', sides=28, bevel=0)
        n = round((z1 - z0) / .84)
        high = (z1 - z0) / n                   # one turned part: the far model keeps its outline that way
        lathe('Sheds', q + Z * z0, Z, [(k * high + o, r + w) for k in range(n) for o, w in ((.03, -.13), (.13, .13), (high, -.13))], 'Ceramic', 36)
        lathe('Column head', q + Z * z1, Z, [(0, r - .12), (.04, r + .06), (.20, r + .08), (.26, r - .02), (.40, r - .22)], 'Accent', 40)
        lathe('Column pole', q + Z * (z1 + .38), Z, [(0, .20), (.18, .20), (.22, .12)], 'Copper', 28)
        # Bus bar bends inwards and ends in the air above the wheel.
        end = c + d * 1.02 + Z * (4.55 + (h - 4.3) * .35)
        up = q + Z * (z1 + .48)
        cable('Bus', curve([up, up - d * .30 + Z * .30, up.lerp(end, .60) + Z * .55, end], 20), .075, 'Copper')
        lathe('Bus insulator', end + Z * .10, -Z, [(0, .09), (.05, .15), (.10, .15), (.13, .10), (.18, .10), (.21, .14), (.26, .14), (.30, .06)], 'Accent', 24)
        # Charge bar towards the front.
        zb, hb = G + 1.05 + (h - 1.7) / 2, h - 1.75
        for k in (-1, 1):                      # one towards the front, one towards the back
            f = q + Y * k * (r + .16)
            kit.box('Bar body', f - Y * k * .12 + Z * zb, (.46, .30, hb + .26), 'Graphite', .04)
            kit.box('Bar field', f + Y * k * .032 + Z * zb, (.32, .012, hb), 'Black_Iron', 0)
            SHOW.append(dict(at=(f.x, f.y + k * .044, zb), w=.27, h=hb - .06, of=0, grow='y', turn=0 if k < 0 else 2, **{'from': 0, 'to': 1}))
    # Flywheel in an open cage.
    lathe('Wheel foot', c + Z * (G + .18), Z, [(0, 1.20), (.08, 1.28), (.30, 1.28), (.38, 1.10), (.50, .60)], 'Graphite', 56)
    lathe('Foot light', c + Z * (G + .40), Z, [(0, 1.29), (.05, 1.29)], 'Cyan', 56)
    zc = G + 1.55

    def wheel():
        lathe('Rotor', c + Z * (zc - .55), Z, [(0, .30), (.02, .95), (.10, 1.12), (1.00, 1.12), (1.08, .95), (1.10, .30)], 'Graphite', 60)
        for i in range(8):
            a = i * tau / 8
            d = V((cos(a), sin(a), 0))
            kit.box('Rotor magnet', c + d * 1.10 + Z * zc, (.12, .52, .72), 'Copper' if i % 2 else 'Ceramic', .03, (d, Z.cross(d), Z))
            kit.box('Rotor rib', c + d * .62 + Z * (zc + .57), (.80, .12, .08), 'Accent' if i % 2 else 'Ceramic', .015, (d, Z.cross(d), Z))
        lathe('Shaft', c + Z * (zc + .55), Z, [(0, .24), (.60, .20), (.64, .26), (.80, .26)], 'Chrome', 32)
    spin(made(wheel), c + Z * zc, Z, 26)
    # Field above the shaft: a pillar of light, taller than a man, between the ends of the bus bars.
    lathe('Core', c + Z * (zc + 1.40), Z, [(0, .10), (.12, .26), (1.30, .30), (2.10, .16), (2.30, .05)], 'Core', 32)
    lathe('Core glass', c + Z * (zc + 1.30), Z, [(0, .42), (2.40, .42)], 'Glass', 32)
    for z in (zc + 1.24, zc + 3.66):
        lathe('Core collar', c + Z * z, Z, [(0, .36), (.03, .50), (.14, .50), (.17, .36)], 'Accent', 36)
    for k in range(3):
        cable('Field coil', arc_points(c + Z * (zc + 1.80 + k * .62), .62, -70 + k * 40, 250 + k * 40, X, Y, 32), .055, 'Copper')
        for e in (-70 + k * 40, 250 + k * 40):
            d = V((cos(radians(e)), sin(radians(e)), 0))
            lathe('Coil end', c + d * .62 + Z * (zc + 1.80 + k * .62) - Z * .07, Z, [(0, .07), (.02, .10), (.12, .10), (.14, .07)], 'Accent', 16)
    for a in (35, 145, 270):                   # cage posts carry the pillar
        d = V((cos(radians(a)), sin(radians(a)), 0))
        rib(curve([c + d * 1.42 + Z * (G + .3), c + d * 1.40 + Z * (zc + .5), c + d * .55 + Z * (zc + 1.36)]), (.20, .15), (.24, .18), Z.cross(d), (.5,), (1,), bolts=False)
    hx, hy, hz = p['head']
    socle((hx, hy), .46, .24, 2, .10)
    rib([(hx, hy, G + .1), (hx, hy, hz - .02)], (.60, .40), (.66, .76), X, (.40, .72), (2,))
    g.line_head(*p['head'])
    cable('Feed', [(hx, hy - .36, 3.1), (hx - .25, hy - .80, 2.2), (1.05, .35, G + .55)], .07, 'Copper')
    desk(1.55, -4.0)


PARTS = {'Leiterplatten': pcb_line, 'Halbleiter': fab, 'Batterien': batteries, 'Speicherbank': bank}
