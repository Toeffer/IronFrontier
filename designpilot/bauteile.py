"""Small parts: belts, junctions, lift, pipes, signals, traffic, storeys. One function per kind of the game.

Each part fills one cell of 4 m around its own origin, ground at z = 0. Goods and fluids enter at -x (rear in the game) and leave
at +x; lines run through the middle of the cell. H is the belt surface: it passes the outlet (.98 to 1.66) and the inlet
(1.33 to 2.13) of every building."""
import teile as T
from teile import *

H, STOREY = 1.38, 4.0


def grid(items):
    """items: function, x, y, turn in degrees, storey, keyword arguments."""
    for f, x, y, turned, storey, kw in items:
        with posed(Matrix.Translation((x, y, storey * STOREY)) @ Matrix.Rotation(radians(turned), 4, 'Z')):
            f(**kw)


def pad_leg(x, y, top):
    kit.cyl('Line leg', (x, y, .10), (x, y, top), .042, 'Chrome', sides=16)
    lathe('Leg sleeve', (x, y, top * .36), Z, [(0, .062), (.02, .07), (top * .50, .07)], 'Graphite', 18)
    lathe('Line pad', (x, y, -.01), Z, [(0, .15), (.03, .15), (.05, .07), (.12, .055)], 'Graphite', 24)


def goods(kind, x, y=0.0, z=None):
    z = H if z is None else z
    if kind == 'crate':
        crate((x, y, z + .20), (.62, .56, .40), 'Shell')
    elif kind == 'red':
        crate((x, y, z + .20), (.62, .56, .40), 'Accent')
    elif kind == 'dark':
        crate((x, y, z + .20), (.62, .56, .40), 'Graphite', 'Machined_Steel')
    elif kind == 'ingot':
        for i in (-1, 0, 1):
            kit.box('Ingot', (x + i * .24, y, z + .058), (.17, .52, .112), 'Machined_Steel', .024)
    elif kind == 'copper':
        for i in (-1, 0, 1):
            kit.box('Ingot', (x + i * .24, y, z + .058), (.17, .52, .112), 'Copper', .024)
    elif kind == 'plastic':
        tray((x, y, z), 'Pellet', .56, .56)


# ---------------------------------------------------------------- belts
def straight(x0, x1, mk2=False):
    """Belt body between x0 and x1 without legs."""
    z = H
    m, w = (x0 + x1) / 2, x1 - x0
    k = max(1, round(w))
    for s in (-1, 1):
        kit.box('Belt side', (m, s * .52, z - .06), (w - .01, .10, .26), 'Graphite', .016)
        for i in range(k):
            panel((x0 + (i + .5) * w / k, s * .57, z - .055), w / k - .03, .21, X * -s, Z, cut=.035, depth=.028)
        if mk2:
            kit.box('Belt line', (m, s * .605, z - .035), (w - .10, .016, .035), 'Cyan', 0)
            kit.box('Belt rim', (m, s * .52, z + .080), (w - .02, .11, .030), 'Accent', .008)
        else:
            kit.box('Belt line', (m, s * .602, z - .035), (w - .10, .010, .030), 'Accent', 0)
        for x in (x0 + .04, x1 - .04):
            kit.box('Belt joint', (x, s * .54, z - .06), (.075, .16, .30), 'Machined_Steel', .012)
    kit.box('Belt', (m, 0, z - .025), (w, .93, .05), 'Rubber', 0)
    kit.box('Belt pan', (m, 0, z - .21), (w - .02, .96, .06), 'Shell' if mk2 else 'Graphite', .012)
    pitch = .166 if mk2 else .25
    for i in range(round(w / pitch)):
        x = x0 + (i + .5) * w / round(w / pitch)
        if mk2:
            kit.box('Slat', (x, 0, z + .006), (pitch - .026, .88, .022), 'Machined_Steel', .004)
        else:
            kit.box('Cleat', (x, 0, z + .004), (.030, .84, .012), 'Graphite', 0)


def belt(mk2=False, load=()):
    straight(-2, 2, mk2)
    for x in (-1.15, 1.15):
        for s in (-1, 1):
            pad_leg(x, s * .44, H - .22)
        kit.box('Leg tie', (x, 0, .52 * H), (.09, .86, .09), 'Graphite', .010)
        kit.box('Leg head', (x, 0, H - .27), (.16, 1.10, .08), 'Accent' if mk2 else 'Graphite', .012)
    for x, k in load:
        goods(k, x)
    if mk2:                                             # linear motor under the belt instead of a drum drive
        pod((0, 0, H - .42), (.90, .60, .34), ((-Y, 1, 1), (Y, 1, 1)))
        for s in (-1, 1):
            for i in range(4):
                kit.box('Coil', (-.30 + i * .20, s * .325, H - .42), (.11, .05, .20), 'Copper', .015)


def curve(mk2=False, load=()):
    """Quarter turn between the ports at -x and +y; the way round is up to the neighbours."""
    li.C = V((-2, 2, 0))
    z = H
    li.arc('Belt', 1.535, 2.465, z - .05, z, 0, 90, 'Rubber', 0)
    li.arc('Belt pan', 1.52, 2.48, z - .24, z - .18, 0, 90, 'Shell' if mk2 else 'Graphite', .008)
    for r0, r1, c0, c1, k in ((1.43, 1.53, 1.402, 1.43, 2), (2.47, 2.57, 2.57, 2.598, 4)):
        li.arc('Belt side', r0, r1, z - .19, z + .07, 0, 90, 'Graphite')
        for i in range(k):
            li.arc('Belt cover', c0, c1, z - .16, z + .05, i * 90 / k + .5, (i + 1) * 90 / k - .5, 'Shell')
        e = (c0 - .006, c0 + .002) if k == 2 else (c1 - .002, c1 + .006)
        li.arc('Belt line', *e, z - .052, z - .018, 1.5, 88.5, 'Cyan' if mk2 else 'Accent', 0)
        if mk2:
            li.arc('Belt rim', r0 - .005, r1 + .005, z + .065, z + .095, .3, 89.7, 'Accent')
        for a in (1.2, 88.8):
            d = (li.polar(a, 1) - li.C)
            kit.box('Belt joint', li.polar(a, (r0 + r1) / 2, z - .06), (.075, .16, .30), 'Machined_Steel', .012, (Z.cross(d), d, Z))
    n = 19 if mk2 else 12
    for i in range(n):
        a = (i + .5) * 90 / n
        if mk2:
            w = 90 / n * .43
            li.arc('Slat', 1.56, 2.44, z - .005, z + .017, a - w, a + w, 'Machined_Steel', .003)
        else:
            d = li.polar(a, 1) - li.C
            kit.box('Cleat', li.polar(a, 2, z + .004), (.030, .84, .012), 'Graphite', 0, (Z.cross(d), d, Z))
    for a in (24, 66):
        d = li.polar(a, 1) - li.C
        for r in (1.58, 2.42):
            p = li.polar(a, r)
            pad_leg(p.x, p.y, H - .22)
        kit.box('Leg tie', li.polar(a, 2, .52 * H), (.09, .82, .09), 'Graphite', .010, (Z.cross(d), d, Z))
        kit.box('Leg head', li.polar(a, 2, H - .27), (.16, 1.10, .08), 'Accent' if mk2 else 'Graphite', .012, (Z.cross(d), d, Z))
    for a, k in load:
        p = li.polar(a, 2)
        with posed(Matrix.Translation((p.x, p.y, 0)) @ Matrix.Rotation(radians(a), 4, 'Z')):
            goods(k, 0)


def arrow(c, size, mat, d):
    """Flat arrow head pointing along d."""
    c, d = V(c), V(d)
    s = Z.cross(d)
    top = [c + d * size * .6, c - d * size * .35 + s * size * .6, c - d * size * .10, c - d * size * .35 - s * size * .6]
    kit.mesh('Arrow', [p + Z * .018 for p in top] + top, [(0, 1, 2), (0, 2, 3), (6, 5, 4), (7, 6, 4)] + [(i, i + 4, (i + 1) % 4 + 4, (i + 1) % 4) for i in range(4)], mat)


def junction(merger=False, load=()):
    """Four belt ends below a head; a powered turntable passes the goods on. Splitter: one way in, three out. Merger: the reverse."""
    up = H - 1.38                                       # the game has lower belts; the head follows them
    for i in range(4):
        with posed(Matrix.Rotation(radians(90 * i), 4, 'Z')):
            straight(.80, 2)
            for s in (-1, 1):
                pad_leg(1.55, s * .44, H - .22)
            kit.box('Leg head', (1.55, 0, H - .27), (.16, 1.10, .08), 'Graphite', .012)
            bar('Head post', (.80, .80, .10), (.80, .80, 2.42 + up), .19, .19, 'Shell', .025)
            kit.box('Post shoe', (.80, .80, .07), (.40, .40, .14), 'Graphite', .03)
            kit.box('Post node', (.80, .80, H + .16), (.25, .25, .12), 'Accent', .02)
            panel((0, -1.02, 2.62 + up), 1.66, .32, X, Z)
            out = (i == 0) if merger else (i != 2)
            kit.box('Way light', (1.065, 0, 2.62 + up), (.02, .56, .05), 'Status' if out else 'Amber', 0)
            arrow((.72, 0, 2.86 + up), .34, 'Status' if out else 'Accent', X if out else -X)
    kit.box('Head', (0, 0, 2.62 + up), (2.04, 2.04, .40), 'Graphite', .04)
    kit.plate('Head cover', (0, 0, 2.82 + up), kit.cutrect(1.96, 1.96, .16), .035, 'Shell', X, Y, .010)
    kit.box('Head band', (0, 0, 2.44 + up), (2.08, 2.08, .05), 'Accent', .010)
    lathe('Head hub', (0, 0, 2.84 + up), Z, [(0, .30), (.10, .30), (.15, .22)], 'Accent' if merger else 'Cyan', 44)
    kit.box('Head light', (0, 0, 2.41 + up), (1.1, 1.1, .02), 'Cyan', 0)
    # Turntable with driven rollers and its motor below.
    lathe('Turntable', (0, 0, H - .16), Z, [(0, .70), (.02, .76), (.10, .76), (.12, .73)], 'Graphite', 64)
    lathe('Turntable ring', (0, 0, H - .055), Z, [(0, .745), (.03, .755), (.05, .74)], 'Accent', 64)
    for i in range(7):
        q = (i - 3) * .19
        b = (.70 ** 2 - q * q) ** .5
        kit.cyl('Turn roller', (q, -b, H - .045), (q, b, H - .045), .050, 'Machined_Steel', sides=16, bevel=.003)
    if H > 1:
        servo((0, 0, .55), .24, .62)
    kit.box('Motor foot', (0, 0, min(.30, H / 2 - .10)), (.80, .80, min(.50, H - .20)), 'Graphite', .05)
    for x, y, k in load:
        goods(k, x, y)
    if not load:
        goods('crate', 0)


def splitter(load=()):
    junction(False, load)


def merger(load=()):
    junction(True, load)


def lift():
    """Goods lift: takes from the belt at -x and hands over one storey higher at +x."""
    top = 7.55
    for x in (-1.06, 1.06):
        for y in (-1.0, 1.0):
            post(x, y, .10, top, .20)
            kit.box('Lift shoe', (x, y, .08), (.50, .50, .16), 'Graphite', .04)
    for z in (min(.42, H - .36), 2.62, 4.0, 6.62, top):
        for s in (-1, 1):
            kit.box('Lift beam', (0, s * 1.0, z), (2.1, .16, .20), 'Graphite', .015)
            if not (s < 0 and .5 < z < 2.7) and not (s > 0 and z in (6.62, 4.0)):
                kit.box('Lift beam', (s * 1.06, 0, z), (.16, 1.9, .20), 'Graphite', .015)
    for s in (-1, 1):
        n = Y * s
        u = Z.cross(n)
        for z0, z1 in ((.55, 2.50), (2.74, 3.88), (4.12, 6.50)):
            kit.ring('Lift frame', (0, s * 1.05, (z0 + z1) / 2), kit.cutrect(1.86, z1 - z0, .07), kit.cutrect(1.62, z1 - z0 - .24, .05), .07, 'Shell', u, Z, .012)
            kit.box('Lift glass', (0, s * 1.05, (z0 + z1) / 2), (1.64, .014, z1 - z0 - .22), 'Glass', 0)
        panel((0, s * 1.08, 7.08), 1.86, .70, u, Z)
        kit.box('Lift band', (0, s * 1.125, 6.80), (1.80, .012, .045), 'Accent', 0)
        kit.box('Lift light', (0, s * 1.125, 7.30), (.9, .014, .045), 'Cyan', 0)
        # Closed sides away from the two belts.
        for z0, z1 in ((2.74, 3.88), (4.12, 6.50), (6.74, 7.44)) if s < 0 else ((.55, 2.50), (2.74, 3.88), (6.74, 7.44)):
            panel((s * 1.12, 0, (z0 + z1) / 2), 1.74, z1 - z0, Y * s, Z)
        # Chains with carriers.
        kit.box('Lift guide', (0, s * .80, 3.95), (.14, .08, 6.4), 'Machined_Steel', .008)
        kit.box('Chain', (0, s * .72, 3.95), (.06, .05, 6.2), 'Graphite', 0)
        for z in (.86, 7.0):
            lathe('Chain wheel', (0, s * .69, z), n, [(0, .22), (.06, .22)], 'Machined_Steel', 36)
    for z in (.86, 7.0):
        kit.cyl('Lift shaft', (0, -.8, z), (0, .8, z), .05, 'Chrome', sides=20)
    for i in range(5):
        z = H + i * 1.0
        kit.box('Carrier', (0, 0, z - .035), (.92, 1.26, .07), 'Accent' if i % 4 == 0 else 'Machined_Steel', .012)
        if i != 2:
            goods(('crate', 'dark', '', 'crate', 'red')[i], 0, 0, z)
    straight(-2, -.52)
    with posed(Matrix.Translation((0, 0, STOREY))):
        straight(.52, 2)
        for s in (-1, 1):
            bar('Belt brace', (1.12, s * .5, H - .85), (1.8, s * .5, H - .20), .08, .08, 'Graphite', .010)
    for s in (-1, 1):
        pad_leg(-1.62, s * .44, H - .22)
    kit.box('Leg head', (-1.62, 0, H - .27), (.16, 1.10, .08), 'Graphite', .012)
    kit.plate('Lift roof', (0, 0, top + .12), kit.cutrect(2.38, 2.26, .14), .06, 'Shell', X, Y, .012)
    servo((0, .1, top + .18), .30, .62)
    mast_light(.85, .80, top + .16, .55)


# ---------------------------------------------------------------- storeys
def platform_deck(rails=''):
    """Steel platform, floor at 4 m; rails names the edges with a handrail: l r f b."""
    z = STOREY
    for x in (-1.74, 1.74):
        for y in (-1.74, 1.74):
            post(x, y, .10, z - .30, .22)
            kit.box('Deck shoe', (x, y, .08), (.48, .48, .16), 'Graphite', .04)
            for d in (V((-1 if x > 0 else 1, 0, 0)), V((0, -1 if y > 0 else 1, 0))):
                bar('Deck brace', V((x, y, z - .95)) + d * .08, V((x, y, z - .28)) + d * .80, .09, .10, 'Graphite', .012)
    for s in (-1, 1):
        kit.box('Deck beam', (0, s * 1.88, z - .20), (3.98, .20, .30), 'Graphite', .018)
        kit.box('Deck beam', (s * 1.88, 0, z - .20), (.20, 3.6, .30), 'Graphite', .018)
        for i in (-1, 1):
            panel((i * .99, s * 1.98, z - .20), 1.94, .25, X * -s, Z, depth=.016)
            panel((s * 1.98, i * .99, z - .20), 1.94, .25, Y * s, Z, depth=.016)
    for x in (-.9, 0, .9):
        kit.box('Deck joist', (x, 0, z - .20), (.12, 3.6, .20), 'Machined_Steel', .010)
    kit.box('Deck pan', (0, 0, z - .035), (3.99, 3.99, .03), 'Graphite', 0)     # closes the joints: the game aims at the floor
    for i in (-1, 1):
        for j in (-1, 1):
            kit.plate('Deck floor', (i * .995, j * .995, z - .025), kit.cutrect(1.97, 1.97, .05), .05, 'Graphite', X, Y, .008)
            for k in range(6):
                kit.box('Grip bar', (i * .995, j * .995 + (k - 2.5) * .28, z + .003), (1.62, .05, .012), 'Machined_Steel', 0)
    edge = {'l': ((-1.92, -1.92), (-1.92, 1.92)), 'r': ((1.92, -1.92), (1.92, 1.92)), 'f': ((-1.92, -1.92), (1.92, -1.92)), 'b': ((-1.92, 1.92), (1.92, 1.92))}
    for k in rails:
        railing(edge[k], z)
    for s in (-1, 1):
        kit.box('Deck lamp', (s * 1.0, -1.995, z - .30), (.5, .02, .035), 'Cyan', 0)


def stairs():
    """Sixteen steps of 25 cm towards +y."""
    for i in range(16):
        y, z = -1.86 + i * .25, .215 + i * .25
        kit.box('Step', (0, y, z), (1.62, .30, .06), 'Machined_Steel', .008)
        kit.box('Step edge', (0, y - .150, z + .004), (1.62, .025, .068), 'Accent', .004)
    for s in (-1, 1):
        a, b = V((s * .88, -1.98, .10)), V((s * .88, 1.90, 3.98))
        bar('String', a, b, .10, .34, 'Graphite', .015)
        d = (b - a).normalized()
        n = X * s
        for k in range(3):
            panel(a.lerp(b, (k + .5) / 3) + n * .05, (b - a).length / 3 - .05, .26, d * s, n.cross(d * s), depth=.022)
        p, q = a + V((0, .12, .20)), b + V((0, -.02, .10))
        for k in range(5):
            r_ = p.lerp(q, k / 4)
            kit.cyl('Rail post', r_, r_ + Z * .95, .024, 'Graphite', sides=12, bevel=0)
        for h, r in ((.95, .028), (.52, .016)):
            kit.cyl('Handrail', p + Z * h, q + Z * h, r, 'Accent' if h > .6 else 'Graphite', sides=12, bevel=0)
        kit.box('Stair shoe', (s * .88, -1.86, .06), (.34, .30, .12), 'Graphite', .03)
        post(s * .88, 1.0, .10, 2.80, .16)


def wall_panel():
    """Closed wall, one storey high, along x."""
    kit.box('Wall core', (0, 0, 2.0), (3.99, .16, 3.98), 'Graphite', 0)
    kit.box('Wall foot', (0, 0, .16), (3.99, .34, .32), 'Graphite', .03)
    kit.box('Wall head', (0, 0, 3.86), (3.99, .32, .26), 'Graphite', .025)
    for x in (-1.88, 0, 1.88):
        kit.box('Wall post', (x, 0, 2.0), (.20 if x else .16, .30, 3.5), 'Graphite', .02)
        kit.box('Wall node', (x, 0, 2.42), (.24, .34, .14), 'Accent', .015)
    for s in (-1, 1):
        u = X * -s
        for x in (-.94, .94):
            panel((x, s * .09, 1.35), 1.62, 1.96, u, Z, cut=.09)
            panel((x, s * .09, 3.06), 1.62, 1.16, u, Z, cut=.09)
            panel((x, s * .165, 3.86), 1.84, .19, u, Z, depth=.02)
            kit.vent('Wall vent', (x, s * .135, 3.06), .84, .42, u, Z, rows=5)
            kit.box('Wall light', (x, s * .132, 2.42), (1.1, .02, .04), 'Cyan', 0)


def hand_cart():
    """Electric trolley, handle at -x."""
    kit.box('Cart bed', (0, 0, .56), (2.0, 1.16, .14), 'Graphite', .03)
    for s in (-1, 1):
        for i in (-1, 1):
            panel((i * .49, s * .58, .56), .95, .11, X * -s, Z, depth=.022, cut=.02)
        kit.box('Cart bumper', (s * 1.02, 0, .54), (.08, 1.0, .12), 'Accent', .02)
        for x in (-.62, .62):
            lathe('Cart tyre', (x, s * .46 - .08, .27), Y, [(0, .23), (.03, .27), (.13, .27), (.16, .23)], 'Rubber', 40)
            lathe('Cart rim', (x, s * .55, .27), Y * s, [(0, .16), (.02, .16), (.035, .08)], 'Shell', 28)
            kit.box('Cart fork', (x, s * .46, .44), (.12, .22, .10), 'Graphite', .015)
        bar('Cart handle', (-.92, s * .42, .62), (-1.12, s * .42, 1.32), .06, .06, 'Shell', .012)
    kit.cyl('Cart grip', (-1.12, -.48, 1.32), (-1.12, .48, 1.32), .035, 'Accent', sides=18)
    kit.box('Cart panel', (-1.05, 0, 1.12), (.06, .44, .26), 'Black_Iron', .02)
    kit.box('Cart display', (-1.085, 0, 1.14), (.012, .32, .05), 'Cyan', 0)
    kit.box('Cart battery', (-.70, 0, .74), (.40, .80, .22), 'Shell', .04)
    kit.box('Cart charge', (-.70, -.405, .74), (.24, .012, .05), 'Green_Cell', 0)
    crate((.02, 0, .93), (.72, .90, .58), 'Shell')
    crate((.68, .14, .85), (.52, .62, .42), 'Accent')


# ---------------------------------------------------------------- pipes
R = .20


def stand(p, d=X):
    """Pipe saddle on a landing pad; d is the direction of the pipe."""
    p, d = V(p), V(d)
    s = Z.cross(d)
    ax = (d, s, Z)
    kit.box('Pipe saddle', p - Z * (R + .02), (.18, R * 2.5, .10), 'Accent', .015, ax)
    torus('Pipe clamp', p, d, R + .012, .022, 'Graphite', 40, 8)
    kit.box('Pipe column', p - Z * ((p.z % STOREY + R + .02) / 2 + .02), (.16, .20, p.z % STOREY - R - .10), 'Graphite', .02, ax)
    z = p.z - p.z % STOREY
    lathe('Pipe pad', (p.x, p.y, z - .01), Z, [(0, .25), (.04, .25), (.07, .16), (.16, .13)], 'Graphite', 32)


def pipe(fluid='Pool'):
    """Straight pipe with a sight glass."""
    for s in (-1, 1):
        run('Pipe', [(s * 2, 0, PORT), (s * .34, 0, PORT)], R)
        ring_mark((s * 1.55, 0, PORT), X, R, fluid)
        stand((s * 1.0, 0, PORT))
        kit.cyl('Sight rod', (-.36, s * .20, PORT + .20), (.36, s * .20, PORT + .20), .018, 'Chrome', sides=10, bevel=0)
        kit.cyl('Sight rod', (-.36, s * .20, PORT - .20), (.36, s * .20, PORT - .20), .018, 'Chrome', sides=10, bevel=0)
    kit.cyl('Sight glass', (-.34, 0, PORT), (.34, 0, PORT), R * .92, 'Glass', sides=36, bevel=0)
    kit.cyl('Fluid', (-.34, 0, PORT), (.34, 0, PORT), R * .78, fluid, sides=28, bevel=0)


def pipe_curve(fluid='Pool'):
    """Bend between -x and +y."""
    run('Pipe', [(-2, 0, PORT), (0, 0, PORT), (0, 2, PORT)], R, bend=5.5)
    ring_mark((-1.55, 0, PORT), X, R, fluid)
    ring_mark((0, 1.55, PORT), Y, R, fluid)
    stand((-1.15, 0, PORT))
    stand((0, 1.15, PORT), Y)


def pipe_tee(fluid='Pool'):
    """Branch: in at -x, out at both sides."""
    run('Pipe', [(-2, 0, PORT), (0, 0, PORT)], R, ends=(True, False))
    run('Pipe', [(0, -2, PORT), (0, 2, PORT)], R)
    lathe('Tee body', (0, 0, PORT - .34), Z, [(0, .16), (.04, .27), (.14, .33), (.54, .33), (.64, .27), (.68, .16)], 'Shell', 48)
    for d in (-X, Y, -Y):
        lathe('Tee collar', V((0, 0, PORT)) + d * .30, d, [(0, R + .06), (.05, R + .07), (.12, R + .07), (.14, R + .02)], 'Accent', 40)
    lathe('Tee cap', (0, 0, PORT + .33), Z, [(0, .17), (.05, .17), (.08, .10)], 'Graphite', 32)
    ring_mark((-1.55, 0, PORT), X, R, fluid)
    for s in (-1, 1):
        ring_mark((0, s * 1.55, PORT), Y, R, fluid)
        stand((0, s * 1.05, PORT), Y)
    stand((-1.05, 0, PORT))


def pipe_valve(fluid='Pool'):
    """Motor valve with hand wheel; the lamp shows open."""
    run('Pipe', [(-2, 0, PORT), (2, 0, PORT)], R)
    for s in (-1, 1):
        ring_mark((s * 1.55, 0, PORT), X, R, fluid)
        stand((s * 1.15, 0, PORT))
        lathe('Valve flange', (s * .42, 0, PORT), X * s, [(0, R + .10), (.07, R + .10), (.09, R + .02)], 'Graphite', 40)
        for i in range(8):
            a = i * tau / 8
            q = V((s * .50, cos(a) * (R + .055), PORT + sin(a) * (R + .055)))
            kit.bolt(q, X * s, .018)
    pod((0, 0, PORT), (.72, .74, .74), ((-Y, 1, 1), (Y, 1, 1), (Z, 1, 1)))
    kit.box('Valve band', (0, 0, PORT + .30), (.75, .82, .06), 'Accent', .012)
    lathe('Valve neck', (0, 0, PORT + .37), Z, [(0, .20), (.05, .22), (.20, .16), (.28, .16)], 'Graphite', 36)
    servo((0, 0, PORT + .64), .22, .52)
    # Hand wheel towards the front.
    kit.cyl('Wheel shaft', (0, -.36, PORT), (0, -.62, PORT), .035, 'Chrome', sides=16)
    torus('Hand wheel', (0, -.60, PORT), Y, .25, .028, 'Accent', 44, 10)
    for i in range(4):
        n = V((cos(i * tau / 4 + .4), 0, sin(i * tau / 4 + .4)))
        kit.cyl('Wheel spoke', V((0, -.60, PORT)), V((0, -.60, PORT)) + n * .245, .015, 'Accent', sides=10, bevel=0)
    kit.box('Valve foot', (0, 0, .38), (.34, .34, .66), 'Graphite', .03)
    kit.box('Valve shoe', (0, 0, .05), (.62, .62, .10), 'Graphite', .03)
    kit.box('Valve lamp', (0, -.415, PORT + .24), (.34, .014, .05), 'Status', 0)


def pipe_riser(fluid='Pool'):
    """Leads the pipe one storey up; both ports at -x."""
    z1 = PORT + STOREY
    run('Pipe', [(-2, 0, PORT), (0, 0, PORT), (0, 0, z1), (-2, 0, z1)], R, bend=3.2)
    for z in (PORT, z1):
        ring_mark((-1.55, 0, z), X, R, fluid)
    ring_mark((0, 0, 3.0), Z, R, fluid)
    stand((-1.15, 0, PORT))
    post(.46, 0, .10, z1 + .10, .20)
    kit.box('Riser shoe', (.40, 0, .08), (.70, .60, .16), 'Graphite', .04)
    for z in (1.95, 3.0, 4.15):
        kit.box('Riser arm', (.28, 0, z - .16), (.30, .16, .12), 'Accent', .015)
        torus('Pipe clamp', (0, 0, z - .16), Z, R + .015, .026, 'Graphite', 40, 8)
    fan_z = z1 + .14
    kit.box('Riser cap', (.46, 0, fan_z), (.30, .30, .08), 'Shell', .02)


# ---------------------------------------------------------------- signals
def signal_sensor():
    """Measuring point: sensor eye on a mast, watches the neighbour towards -y."""
    m3.landing_foot(V((0, 0, 0)))
    post(0, 0, .30, 2.30, .18)
    pod((0, .02, 1.10), (.62, .44, .72), ((-Y, 1, 1), (Y, 1, 1), (X, 1, 1), (-X, 1, 1), (Z, 1, 1)))
    display((0, -.25, 1.22), .40, .26)
    kit.box('Sensor key', (0, -.25, .92), (.30, .03, .06), 'Accent', .01)
    d = V((0, -.92, -.39)).normalized()
    c = V((0, -.10, 2.52))
    lathe('Sensor body', c - d * .34, d, [(0, .16), (.05, .27), (.16, .31), (.46, .31), (.52, .27)], 'Shell', 52)
    lathe('Sensor ring', c + d * .10, d, [(0, .33), (.08, .33), (.10, .30)], 'Accent', 52)
    lathe('Sensor glass', c + d * .17, d, [(0, .25), (.05, .20), (.08, .10)], 'Black_Iron', 44)
    torus('Sensor light', c + d * .185, d, .245, .016, 'Cyan', 52, 8)
    lathe('Sensor pupil', c + d * .25, d, [(0, .07), (.015, .06)], 'Cyan', 28)
    for s in (-1, 1):
        kit.box('Sensor yoke', (s * .36, -.06, 2.44), (.07, .16, .46), 'Graphite', .02)
    kit.box('Sensor yoke', (0, -.04, 2.24), (.78, .18, .08), 'Graphite', .02)
    kit.cyl('Antenna', (.20, .10, 1.46), (.20, .10, 3.30), .012, 'Graphite', sides=8, bevel=0)
    lathe('Antenna tip', (.20, .10, 3.28), Z, [(0, .02), (.02, .035), (.09, .035), (.11, .015)], 'Status', 16)


def signal_controller():
    """Rule controller: console with a large screen, four channels and radio link to the measuring points."""
    for x in (-.62, .62):
        for y in (-.34, .34):
            kit.box('Console foot', (x, y, .06), (.26, .22, .12), 'Graphite', .03)
    pod((0, 0, 1.10), (1.62, .92, 1.92), ((-Y, 2, 2), (Y, 2, 2), (X, 1, 2), (-X, 1, 2), (Z, 2, 1)))
    kit.box('Console band', (0, 0, .30), (1.66, .96, .06), 'Accent', .012)
    window((0, -.49, 1.62), 1.12, .56, 'Black_Iron', light=False)
    # Rule on the screen: measured curve against a limit line.
    for i in range(9):
        h = (.10, .16, .24, .33, .28, .20, .14, .18, .22)[i]
        kit.box('Screen bar', (-.42 + i * .085, -.512, 1.42 + h / 2), (.055, .010, h), 'Status' if h < .27 else 'Amber', 0)
    kit.box('Screen limit', (-.08, -.514, 1.69), (.80, .010, .014), 'Accent', 0)
    for i in range(3):
        kit.box('Screen text', (.44, -.512, 1.80 - i * .10), ((.16, .10, .14)[i], .010, .03), 'Cyan', 0)
    kit.box('Desk', (0, -.62, 1.10), (1.30, .36, .07), 'Graphite', .02)
    for i in range(4):
        x = -.48 + i * .32
        kit.box('Channel', (x, -.62, 1.145), (.24, .24, .03), 'Shell', .01)
        kit.box('Channel light', (x, -.70, 1.165), (.14, .03, .012), 'Status' if i != 2 else 'Amber', 0)
        lathe('Channel knob', (x, -.58, 1.155), Z, [(0, .05), (.05, .045), (.055, .03)], 'Accent', 24)
    fan((.42, .02, 2.12), Z, .24)
    kit.cyl('Antenna', (-.55, .20, 2.05), (-.55, .20, 3.25), .014, 'Graphite', sides=8, bevel=0)
    lathe('Antenna tip', (-.55, .20, 3.22), Z, [(0, .02), (.02, .035), (.09, .035), (.11, .015)], 'Status', 16)
    for s in (-1, 1):
        torus('Radio ring', (-.55, .20, 2.78 + s * .12), Z, .10, .010, 'Cyan', 28, 6)


# ---------------------------------------------------------------- traffic
def slab(mat='Graphite'):
    kit.box('Road bed', (0, 0, .03), (3.99, 3.99, .10), 'Concrete', .012)
    for i in (-1, 1):
        for j in (-1, 1):
            kit.plate('Road plate', (i * .92, j * .92, .085), kit.cutrect(1.80, 1.80, .10), .04, mat, X, Y, .008)


def road():
    """Drive-over plate without a direction, so that streets can turn and cross anywhere."""
    slab()
    for i in range(4):
        with posed(Matrix.Rotation(radians(90 * i), 4, 'Z')):
            kit.box('Road edge', (0, -1.925, .092), (3.7, .10, .030), 'Shell', .008)
            for s in (-1, 1):
                kit.box('Road light', (s * 1.45, -1.925, .110), (.34, .045, .012), 'Cyan', 0)
            for a in (0, 1):
                kit.box('Road mark', (1.52 - a * .16, 1.70 - (1 - a) * .16, .108), ((.10, .40), (.40, .10))[a] + (.008,), 'Safety_Yellow', 0)


def rail(y0=-2, y1=2, z=.0, low=False):
    for s in (-1, 1):
        for h, w, t in ((.24, .15, .03), (.30, .035, .10), (.37, .075, .05)) if not low else ((.115, .075, .035),):
            kit.box('Rail', (0, s * .72, h + z), (3.995, w, t), 'Machined_Steel', .004)


def rail_track():
    kit.mesh('Ballast', [V((x, a, z)) for x in (-1.998, 1.998) for a, z in ((-1.70, -.02), (-1.20, .14), (1.20, .14), (1.70, -.02))],
             [(0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (0, 1, 2, 3), (7, 6, 5, 4)], 'Ore_Slate')
    heap((0, 0, .13), .045, ('Ore_Slate',), 420, (1.95, 1.25, .02))
    for i in range(6):
        x = -1.667 + i * .667
        kit.box('Sleeper', (x, 0, .17), (.27, 2.3, .12), 'Concrete', .02)
        for s in (-1, 1):
            kit.box('Rail plate', (x, s * .72, .236), (.22, .30, .02), 'Accent', .006)
            for t in (-1, 1):
                kit.bolt((x, s * .72 + t * .115, .246), Z, .024)
    rail()


def rail_crossing():
    """Road plate with sunk rails and rubber infill."""
    kit.box('Road bed', (0, 0, .03), (3.99, 3.99, .10), 'Concrete', .012)
    for s in (-1, 1):
        kit.plate('Road plate', (0, s * 1.42, .085), kit.cutrect(3.90, 1.02, .08), .04, 'Graphite', X, Y, .008)
        kit.box('Groove', (0, s * .72, .086), (3.98, .26, .030), 'Black_Iron', 0)
        for i in range(8):
            kit.box('Warning bar', (-1.71 + i * .49, s * 1.78, .110), (.28, .16, .010), 'Safety_Yellow', 0)
            if i % 2:
                kit.box('Road light', (-1.71 + i * .49, s * 1.02, .110), (.24, .045, .012), 'Amber', 0)
    for i in range(4):
        kit.plate('Rubber mat', (-1.47 + i * .98, 0, .090), kit.cutrect(.95, 1.10, .05), .035, 'Rubber', X, Y, .006)
    rail(low=True)


def rail_signal(clear=True, y=-1.62, track=None):
    """Track with a light signal at the side; clear=None leaves both lamps dark."""
    (track or rail_track)()
    x = 1.35
    kit.box('Signal foot', (x, y, .16), (.62, .52, .36), 'Graphite', .05)
    kit.box('Signal shoe', (x, y, .36), (.40, .36, .08), 'Accent', .02)
    post(x, y, .36, 2.90, .16)
    f = -X
    pod((x, y, 3.42), (.34, .56, 1.16), ((X, 1, 1), (Y, 1, 1), (-Y, 1, 1), (Z, 1, 1)))
    kit.box('Signal field', (x - .18, y, 3.42), (.03, .50, 1.08), 'Black_Iron', .02)
    for z, lit, mat in ((3.70, clear is False, 'Furnace_Red'), (3.18, clear, 'Status')):
        lathe('Signal hood', (x - .17, y, z), f, [(0, .20), (.20, .20), (.20, .175), (.02, .175)], 'Graphite', 36)
        lathe('Signal lamp', (x - .185, y, z), f, [(0, .16), (.03, .15), (.05, .08)], mat if lit else 'Black_Iron', 32)
    kit.box('Signal band', (x, y, 2.80), (.38, .60, .06), 'Accent', .012)
    kit.box('Signal box', (x + .02, y - .16, 1.10), (.30, .22, .50), 'Shell', .03)
    kit.box('Signal box light', (x - .02, y - .276, 1.24), (.16, .012, .04), 'Cyan', 0)
