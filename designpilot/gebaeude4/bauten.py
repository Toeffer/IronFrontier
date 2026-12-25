"""Oil pump, tank and refinery on one pipeline, tied to the grid by poles and overhead lines.

Conventions and shared parts: ../gebaeude, ../gebaeude2 and ../gebaeude3. The refinery covers 3 x 3 cells (12 x 12 m).
Pipe ports lie at y = -.55 and z = 1.06 of their cell, inlet left, outlet right."""
import importlib.util
import sys
from math import cos, sin, radians, tan, tau
from pathlib import Path

import bpy
from mathutils import Matrix, Vector as V

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('gebaeude3_bauten', HERE.parent / 'gebaeude3' / 'bauten.py')
three = importlib.util.module_from_spec(spec)
spec.loader.exec_module(three)
two, g, li, m3, base, kit, lathe, torus = three.two, three.g, three.li, three.m3, three.base, three.kit, three.lathe, three.torus
bar, panel, pod, cable, at, posed, flange = three.bar, three.panel, three.pod, three.cable, three.at, three.posed, three.flange
X, Y, Z, FEET, finishes = three.X, three.Y, three.Z, three.FEET, three.finishes
PORT = 1.06


def fluids():
    """Crude oil, light and heavy fraction; they glow a little so that they read behind glass."""
    kit.M['Oil'] = base.lamp('Oil', (.150, .046, .008), .75)
    kit.M['Light'] = base.lamp('Light', (.90, .46, .07), .85)
    kit.M['Heavy'] = base.lamp('Heavy', (.34, .075, .016), .55)
    two.clear('Glass', (.10, .19, .21), .10)


def run(name, points, r, mat='Shell', ends=(True, True), bend=2.0, sides=28):
    """Pipe with round elbows and flanges at its ends."""
    pts = [V(p) for p in points]
    path = [pts[0]]
    for a, p, b in zip(pts, pts[1:], pts[2:]):
        u, v = (a - p).normalized(), (b - p).normalized()
        half = u.angle(v) / 2
        cut = min(bend * r / tan(half), (a - p).length * .49, (b - p).length * .49)
        s, e = p + u * cut, p + v * cut
        for k in range(9):                                  # quadratic curve through the corner
            t = k / 8
            path.append(s * (1 - t) ** 2 + p * 2 * t * (1 - t) + e * t * t)
    path.append(pts[-1])
    verts, side = [], None
    for i, p in enumerate(path):
        w = (path[min(i + 1, len(path) - 1)] - path[max(0, i - 1)]).normalized()
        side = (w.orthogonal() if side is None else side - w * side.dot(w)).normalized()
        up = w.cross(side)
        verts += [p + (side * cos(k * tau / sides) + up * sin(k * tau / sides)) * r for k in range(sides)]
    n = len(path)
    faces = [(i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k) for i in range(n - 1) for k in range(sides)]
    kit.mesh(name, verts, faces + [tuple(reversed(range(sides))), tuple(range((n - 1) * sides, n * sides))], mat)
    if ends[0]:
        flange(pts[0], pts[1] - pts[0], r)
    if ends[1]:
        flange(pts[-1], pts[-2] - pts[-1], r)


def ring_mark(p, d, r, mat):
    """Coloured band naming the fluid in a pipe."""
    lathe('Fluid band', V(p) - V(d) * .05, d, [(0, r + .002), (.004, r + .012), (.096, r + .012), (.10, r + .002)], mat, 28)


def valve(p, d=X, r=.20):
    """Gate valve with hand wheel in a pipe along d."""
    p, d = V(p), V(d)
    side = Z.cross(d)
    kit.box('Valve body', p, (r * 1.7, r * 2.5, r * 2.6), 'Accent', .05, (d, side, Z))
    kit.cyl('Valve stem', p + Z * r * 1.2, p + Z * (r * 1.2 + .34), .032, 'Chrome', sides=16)
    top = p + Z * (r * 1.2 + .31)
    torus('Hand wheel', top, Z, .19, .024, 'Graphite', 36, 10)
    for i in range(4):
        n = V((cos(i * tau / 4), sin(i * tau / 4), 0))
        kit.cyl('Wheel spoke', top, top + n * .185, .013, 'Graphite', sides=10, bevel=0)


def saddle(p, r, floor=.70):
    p = V(p)
    kit.box('Pipe saddle', p - Z * (r + .02), (.16, r * 2.3, .09), 'Accent', .012)
    for s in (-1, 1):
        bar('Pipe stand', p + V((0, s * r * .8, -r - .04)), V((p.x, p.y + s * r * 1.0, floor)), .08, .08, 'Graphite', .010)


# ---------------------------------------------------------------- oil pump
def oil_pump():
    """Beam pump with servo drive: rod into the well on the left, separator with sight glass, outlet right."""
    g.chassis()
    fluids()
    r = kit.RNG
    y, well, pivot = .42, -1.20, V((.10, .42, 3.10))
    tilt = radians(-9)                                      # well side down
    # Well head: casing through the chassis, preventer block, stuffing box.
    lathe('Casing', (well, y, -.05), Z, [(0, .24), (.72, .24)], 'Machined_Steel', 36)
    lathe('Ground collar', (well, y, -.02), Z, [(0, .50), (.05, .50), (.08, .38), (.14, .30)], 'Graphite', 40)
    lathe('Well flange', (well, y, .69), Z, [(0, .36), (.02, .38), (.10, .38), (.12, .28)], 'Graphite', 40)
    for i in range(10):
        n = V((cos(i * tau / 10), sin(i * tau / 10), 0))
        kit.bolt(V((well, y, .795)) + n * .325, Z, .026)
    kit.box('Preventer', (well, y, 1.06), (.50, .50, .46), 'Accent', .05)
    for s in (-1, 1):
        lathe('Preventer ram', (well, y + s * .24, 1.10), Y * s, [(0, .14), (.10, .14), (.13, .10), (.20, .10)], 'Machined_Steel', 28)
    lathe('Tubing head', (well, y, 1.28), Z, [(0, .20), (.03, .24), (.09, .24), (.11, .15), (.30, .15), (.32, .19), (.40, .19), (.44, .09)], 'Graphite', 36)
    # Beam with horse head, built level about the pivot.
    reach = pivot.x - well - .10
    with posed(Matrix.Translation(pivot) @ Matrix.Rotation(tilt, 4, 'Y')):
        verts = [V((x, sy * .15, z)) for x, lo, hi in ((-reach + .10, -.15, .15), (-.05, -.25, .25), (1.34, -.14, .14)) for sy, z in ((-1, lo), (1, lo), (1, hi), (-1, hi))]
        faces = [(3, 2, 1, 0), (8, 9, 10, 11)] + [(4 * i + a, 4 * i + (a + 1) % 4, 4 * i + 4 + (a + 1) % 4, 4 * i + 4 + a) for i in range(2) for a in range(4)]
        kit.mesh('Beam core', verts, faces, 'Graphite', .025)
        for s in (-1, 1):
            u = X * -s
            panel((-.40, s * .15, 0), 1.10, .36, u, Z, cut=.05)
            panel((.62, s * .15, 0), .88, .32, u, Z, cut=.05)
        base.label('OIL PUMP 12', (-.575, -.1885, -.005), .098, X, Z, 'Black_Iron')
        # Horse head: circular face, so the rope always hangs over the well.
        k, R = 14, reach + .10
        arc = [radians(180 + 24 - 48 * i / k) for i in range(k + 1)]
        outline = [(R * cos(a), -R * sin(a) * 1.0) for a in arc]
        pts = outline + [(-R + .30, -.30), (-R + .30, .30)]
        verts = [V((px, e * .16, pz)) for e in (-1, 1) for px, pz in pts]
        n = len(pts)
        kit.mesh('Horse head', verts, [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(a, a + n, (a + 1) % n + n, (a + 1) % n) for a in range(n)], 'Shell', .02)
        for s in (-1, 1):
            verts = [V((px * f + (1 - f) * (-R + .16), s * .166, pz * f)) for f in (1.0, .86) for px, pz in outline]
            m = len(outline)
            kit.mesh('Head stripe', verts, [(a, a + 1, a + 1 + m, a + m)[::-s] for a in range(m - 1)], 'Accent')
    rod = V((well, y, 0))
    for s in (-1, 1):
        kit.cyl('Bridle', rod + V((-.004, s * .09, 2.30)), rod + V((-.004, s * .09, 3.35)), .016, 'Machined_Steel', sides=10, bevel=0)
    kit.box('Carrier bar', rod + Z * 2.28, (.12, .30, .09), 'Accent', .014)
    kit.cyl('Polished rod', rod + Z * 1.60, rod + Z * 2.36, .034, 'Chrome', sides=20)
    lathe('Rod clamp', rod + Z * 2.33, Z, [(0, .06), (.07, .06), (.09, .04)], 'Machined_Steel', 6)
    # Samson post.
    for sx in (-1, 1):
        for s in (-1, 1):
            a, b = V((pivot.x + sx * .52, y + s * .44, .70)), V((pivot.x + sx * .10, y + s * .25, 3.00))
            bar('Post leg', a, b, .15, .15, 'Graphite', .016)
            w = (b - a).normalized()
            t = (X - w * X.dot(w)).normalized()
            panel(a.lerp(b, .47) + w.cross(t) * (.078 if w.cross(t).y * s > 0 else -.078), .13, 1.55, t if t.cross(w).y * s > 0 else -t, w, cut=.03, depth=.026)
            kit.box('Post shoe', a + Z * .04, (.26, .26, .10), 'Accent', .016)
    for z, q in ((1.55, .37), (2.35, .22)):
        for s in (-1, 1):
            kit.box('Post tie', (pivot.x, y + s * (.25 + (3.0 - z) / 2.3 * .19), z), (q * 2 + .08, .07, .09), 'Graphite', .010)
    for s in (-1, 1):
        lathe('Pivot bearing', pivot + Y * s * .17, Y * s, [(0, .16), (.02, .19), (.14, .19), (.17, .13)], 'Accent', 36)
        torus('Pivot light', pivot + Y * s * .335, Y, .135, .010, 'Status', 36, 6)
    # Drive: servo gearbox, cranks with counterweights, connecting rods to the beam tail.
    hub = V((1.30, y, 1.86))
    tail = pivot + Matrix.Rotation(tilt, 3, 'Y') @ V((1.24, 0, -.10))
    pod((1.28, y, 1.32), (.74, .56, 1.20), ((X, 1, 2), (-Y, 1, 2), (Y, 1, 2)))
    kit.cyl('Crank shaft', hub - Y * .52, hub + Y * .52, .085, 'Machined_Steel', sides=28)
    kit.box('Gear head', hub, (.48, .50, .44), 'Graphite', .05)
    ang = radians(208)
    arm = V((cos(ang), 0, sin(ang)))
    pin = hub + arm * .34
    for s in (-1, 1):
        c = hub + Y * s * .43
        across = Y.cross(arm)
        bar('Crank', c - arm * .46, c + arm * .42, .09, .20, 'Graphite', .020, Y)
        kit.box('Counterweight', c - arm * .34 + Y * s * .02, (.30, .15, .46), 'Accent', .05, (arm, Y, arm.cross(Y)))
        lathe('Crank pin', pin + Y * s * .40, Y * s, [(0, .07), (.17, .07), (.19, .05)], 'Chrome', 24)
        bar('Connecting rod', pin + Y * s * .53, tail + Y * s * .53, .06, .10, 'Shell', .014, Y)
        lathe('Rod eye', pin + Y * s * .49, Y * s, [(0, .10), (.08, .10)], 'Graphite', 28)
        lathe('Rod eye', tail + Y * s * .49, Y * s, [(0, .09), (.08, .09)], 'Graphite', 28)
    kit.cyl('Tail axle', tail - Y * .56, tail + Y * .56, .045, 'Chrome', sides=20)
    lathe('Drive motor', (1.28, y + .28, 1.30), Y, [(0, .22), (.04, .25), (.44, .25), (.50, .20)], 'Graphite', 40)
    lathe('Motor winding', (1.28, y + .36, 1.30), Y, [(0, .258), (.18, .258)], 'Copper', 40)
    lathe('Motor cap', (1.28, y + .68, 1.30), Y, [(0, .27), (.10, .27), (.16, .20), (.18, .10)], 'Shell', 40)
    torus('Motor light', (1.28, y + .64, 1.30), Y, .262, .010, 'Status', 40, 6)
    # Flow line: well head to separator to outlet.
    run('Flow line', [(well, y - .25, 1.06), (well, -.55, 1.06), (-.62, -.55, 1.06)], .13)
    s = V((-.12, -.70, 0))
    lathe('Separator foot', s + Z * .69, Z, [(0, .44), (.05, .47), (.12, .47), (.15, .42)], 'Graphite', 48)
    lathe('Separator', s + Z * .83, Z, [(0, .40), (.03, .43), (.40, .43), (.43, .40)], 'Shell', 52)
    lathe('Separator glass', s + Z * 1.26, Z, [(0, .39), (.62, .39)], 'Glass', 52)
    lathe('Oil', s + Z * 1.27, Z, [(0, .345), (.40, .345)], 'Oil', 44)
    lathe('Oil surface', s + Z * 1.671, Z, [(0, .345), (.006, .345)], 'Light', 44)
    for i in range(6):
        n = V((cos(i * tau / 6 + .26), sin(i * tau / 6 + .26), 0))
        kit.cyl('Separator rod', s + n * .415 + Z * 1.24, s + n * .415 + Z * 1.92, .020, 'Chrome', sides=12)
    lathe('Separator head', s + Z * 1.88, Z, [(0, .42), (.02, .46), (.10, .46), (.17, .37), (.25, .16)], 'Shell', 52)
    lathe('Separator band', s + Z * 1.85, Z, [(0, .43), (.04, .43)], 'Accent', 52)
    lathe('Vent valve', s + Z * 2.10, Z, [(0, .07), (.10, .07), (.12, .11), (.17, .11), (.19, .05)], 'Copper', 24)
    run('Outlet pipe', [(.28, -.55, PORT), (1.86, -.55, PORT)], .20)
    valve((.98, -.55, PORT))
    ring_mark((1.44, -.55, PORT), X, .20, 'Oil')
    g.screen((-1.20, -1.257, 1.02))
    pod((-1.20, -1.08, 1.02), (.42, .28, .62), ((-Y, 1, 1), (X, 1, 1), (-X, 1, 1), (Z, 1, 1)))
    # Control cabinet behind with the line head.
    pod((-.55, 1.36, 1.66), (1.30, .50, 1.90), ((Y, 2, 2), (-X, 1, 2), (X, 1, 2), (-Y, 2, 2), (Z, 2, 1)))
    kit.vent('Cabinet vent', (-.86, 1.63, 1.16), .50, .46, -X, Z, rows=5)
    g.line_head(*HEADS['Oelpumpe'])
    g.mast_light(-1.10, 1.30, 2.64, .60)


# ---------------------------------------------------------------- tank
def tank():
    """Upright pressure tank in a cradle; a tall window shows the level."""
    g.chassis()
    fluids()
    c, R = V((0, .12, 0)), 1.40
    li.C = c
    open_, low, high = 34, 1.42, 3.52
    for i in range(8):
        a = i * 45 + 22.5
        d = V((sin(radians(a)), -cos(radians(a)), 0))
        t = V((-d.y, d.x, 0))
        bar('Cradle leg', c + d * 1.18 + Z * .70, c + d * 1.10 + Z * 1.16, .22, .20, 'Graphite', .018, t)
        kit.box('Cradle shoe', c + d * 1.18 + Z * .75, (.32, .30, .10), 'Accent', .016, (t, d, Z))
    lathe('Tank bottom', c + Z * .92, Z, [(0, .55), (.10, .95), (.24, R - .10), (.36, R - .02), (.46, R - .02)], 'Graphite', 88)
    li.hoop('Cradle ring', R - .06, R + .09, 1.26, .12, 'Graphite')
    # Wall: dark shell, light covers, window in front.
    li.arc('Wall', R - .09, R, 1.34, 3.62, open_, 360 - open_, 'Graphite')
    li.arc('Wall', R - .09, R, 1.34, low, -open_, open_, 'Graphite')
    li.arc('Wall', R - .09, R, high, 3.62, -open_, open_, 'Graphite')
    n = 7
    step = (360 - 2 * open_ - 8) / n
    for i in range(n):
        a0 = open_ + 4 + i * step
        for z0, z1 in ((1.36, 2.09), (2.12, 2.85), (2.88, 3.60)):
            if z0 < 1.4 and i in (1, n - 2):
                continue                                    # pipe sockets
            li.arc('Wall cover', R - .005, R + .045, z0, z1, a0 + .7, a0 + step - .7, 'Shell')
            for a in (a0 + 3.6, a0 + step - 3.6):
                for z in (z0 + .07, z1 - .07):
                    kit.bolt(li.polar(a, R + .046, z), li.polar(a, 1) - c, .017)
    for s in (-1, 1):
        d = li.polar(s * open_, 1) - c
        ax = (V((-d.y, d.x, 0)), d, Z)
        kit.box('Window jamb', li.polar(s * open_, R - .02, 2.48), (.13, .20, 2.28), 'Graphite', .020, ax)
        kit.box('Window light', li.polar(s * (open_ - 3.4), R - .035, 2.47), (.020, .03, 2.04), 'Cyan', .003, ax)
    li.arc('Window glass', R - .055, R - .040, low, high, -open_, open_, 'Glass', 0)
    li.arc('Tank inside', R - .74, R - .70, low, high, -62, 62, 'Black_Iron', 0)
    level = 2.86
    li.arc('Oil', R - .72, R - .10, low, level, -open_ - 3, open_ + 3, 'Oil', 0)
    li.arc('Oil surface', R - .72, R - .10, level, level + .012, -open_ - 3, open_ + 3, 'Light', 0)
    for i in range(9):                                      # scale
        z = low + .16 + i * .235
        for a, w in ((open_ - 8, 5 if i % 2 == 0 else 3),):
            li.arc('Scale mark', R - .036, R - .028, z - .010, z + .010, a - w, a, 'Shell', 0)
    for z in (2.10, 2.84):
        li.arc('Window rib', R - .06, R + .035, z - .035, z + .035, -open_, open_, 'Graphite')
    # Float with status light on the surface.
    p = li.polar(-9, R - .24, level)
    lathe('Float', p - Z * .05, Z, [(0, .10), (.03, .15), (.09, .15), (.13, .08)], 'Shell', 28)
    lathe('Float light', p + Z * .08, Z, [(0, .05), (.03, .05), (.05, .02)], 'Status', 20)
    # Dome, manway, safety valves, walkway.
    li.hoop('Upper ring', R - .06, R + .09, 3.67, .11, 'Accent')
    lathe('Dome', c + Z * 3.70, Z, [(0, R + .02), (.06, R + .02), (.16, R - .10), (.34, .95), (.46, .55), (.50, .30)], 'Graphite', 88)
    for i in range(10):
        a0, k = i * 36 + 1.8, 6
        verts = [li.polar(a0 + 32.4 * j / k, q, z) for j in range(k + 1) for q, z in ((1.27, 3.855), (1.27, 3.905), (.62, 4.165), (.62, 4.115))]
        faces = [(4 * j + s, 4 * j + (s + 1) % 4, 4 * j + 4 + (s + 1) % 4, 4 * j + 4 + s) for j in range(k) for s in range(4)]
        kit.mesh('Dome cover', verts, faces + [(3, 2, 1, 0), (4 * k, 4 * k + 1, 4 * k + 2, 4 * k + 3)], 'Shell', .007)
    lathe('Manway', c + Z * 4.16, Z, [(0, .40), (.03, .42), (.12, .42), (.14, .38), (.20, .34)], 'Graphite', 48)
    for i in range(12):
        d = li.polar(i * 30, 1) - c
        kit.bolt(c + d * .385 + Z * 4.295, Z, .024)
    lathe('Manway cap', c + Z * 4.34, Z, [(0, .31), (.03, .30), (.06, .14)], 'Shell', 40)
    for a in (120, 240):
        q = li.polar(a, .82, 4.02)
        lathe('Safety valve', q, Z, [(0, .07), (.16, .07), (.18, .11), (.30, .11), (.34, .05)], 'Copper', 24)
    # Ladder at the right rear.
    d = li.polar(128, 1) - c
    t = V((-d.y, d.x, 0))
    for s in (-1, 1):
        bar('Ladder stile', c + d * 1.56 + t * s * .19 + Z * .72, c + d * 1.56 + t * s * .19 + Z * 4.10, .05, .03, 'Graphite', .005, t)
        for z in (1.6, 3.2):
            kit.cyl('Ladder stay', c + d * 1.44 + t * s * .19 + Z * z, c + d * 1.56 + t * s * .19 + Z * z, .018, 'Graphite', sides=10, bevel=0)
    for i in range(12):
        z = .92 + i * .27
        kit.cyl('Ladder rung', c + d * 1.56 - t * .19 + Z * z, c + d * 1.56 + t * .19 + Z * z, .015, 'Machined_Steel', sides=10, bevel=0)
    # Pipe sockets left and right.
    for s in (-1, 1):
        run('Socket pipe', [(s * 1.86, -.55, PORT), (s * .92, -.55, PORT)], .20, ends=(True, False))
        ring_mark((s * 1.62, -.55, PORT), X, .20, 'Oil')
        lathe('Socket collar', (s * 1.02, -.55, PORT), X * s, [(0, .27), (.10, .27), (.14, .22)], 'Graphite', 40)
    two.name_plate('TANK 13', (0, -1.40, 1.12), 1.50, .16, .32, .13)
    for s in (-1, 1):
        bar('Sign stay', (s * .60, -1.36, .70), (s * .60, -1.36, 1.00), .08, .08, 'Graphite', .010)
    g.mast_light(.50, .70, 4.02, .62)


# ---------------------------------------------------------------- refinery
GRID = (-5.45, -1.82, 1.82, 5.45)
BIG3 = [(x, y) for x in GRID for y in GRID]


def deck():
    for x, y in BIG3:
        m3.landing_foot(V((x, y, 0)))
        bar('Foot socket', (x, y, .50), (x, y, .72), .34, .34, 'Graphite', .03)
    kit.box('Deck', (0, 0, .60), (11.30, 11.30, .20), 'Graphite', .03)
    for s in (-1, 1):
        for i in range(10):
            t = (i - 4.5) * 1.12
            panel((t, s * 5.65, .60), 1.09, .20, X * -s, Z, depth=.03, cut=.025)
            panel((s * 5.65, t, .60), 1.09, .20, Y * s, Z, depth=.03, cut=.025)
    for x in (-4.5, -2.24, 0, 2.24, 4.5):
        kit.light_strip('Deck light', (x, -5.65, .60), .40, .045)
    for i in range(9):
        for y in (-5.14, -2.30, 1.70):
            kit.plate('Deck plate', (-4.60 + i * 1.15, y, .712), kit.cutrect(1.11, .74, .04), .022, 'Machined_Steel' if (i * 2 + int(y)) % 5 == 0 else 'Graphite', X, Y, .005)


def platform(c, r0, r1, z, a0, a1):
    """Round service platform with railing on a column."""
    li.C = V((c.x, c.y, 0))
    li.arc('Platform', r0, r1, z - .05, z, a0, a1, 'Graphite')
    li.arc('Platform edge', r1 - .01, r1 + .03, z - .09, z + .05, a0, a1, 'Shell')
    n = max(3, round((a1 - a0) / 24))
    ring = [li.polar(a0 + (a1 - a0) * i / n, r1 - .04, z) for i in range(n + 1)]
    for p in ring:
        kit.cyl('Rail post', p, p + Z * .84, .020, 'Graphite', sides=10, bevel=0)
        d = (p - li.C - Z * z).normalized()
        bar('Bracket', p - Z * .06, li.C + d * r0 + Z * (z - .42), .05, .05, 'Graphite', .006)
    for h, q, mat in ((.84, .024, 'Accent'), (.46, .014, 'Graphite')):
        fine = [li.polar(a0 + (a1 - a0) * i / (n * 3), r1 - .04, z + h) for i in range(n * 3 + 1)]
        for a, b in zip(fine, fine[1:]):
            kit.cyl('Handrail', a, b, q, mat, sides=10, bevel=0)


def column(c, R, z0, z1, bands, window, levels):
    """Distillation column: light covers, tall front window, one tray per fraction."""
    li.C = c = V((c[0], c[1], 0))
    lathe('Column skirt', c + Z * .69, Z, [(0, R + .22), (.06, R + .24), (.14, R + .24), (.20, R + .06), (z0 - .69, R)], 'Graphite', 64)
    for i in range(12):
        d = li.polar(i * 30 + 15, 1) - c
        kit.bolt(c + d * (R + .16) + Z * .835, Z, .030)
    w0, w1 = z0 + .35, z1 - .45
    li.arc('Column wall', R - .08, R, z0, z1, window, 360 - window, 'Graphite')
    for a, b in ((z0, w0), (w1, z1)):
        li.arc('Column wall', R - .08, R, a, b, -window, window, 'Graphite')
    h, n = (z1 - z0) / bands, 6
    step = (360 - 2 * window - 10) / n
    for j in range(bands):
        a, b = z0 + j * h + .015, z0 + (j + 1) * h - .015
        for i in range(n):
            s = window + 5 + i * step
            li.arc('Column cover', R - .005, R + .04, a, b, s + .8, s + step - .8, 'Shell')
            for q in (s + 6, s + step - 6):
                for z in (a + .07, b - .07):
                    kit.bolt(li.polar(q, R + .041, z), li.polar(q, 1) - c, .016)
    for s in (-1, 1):
        d = li.polar(s * window, 1) - c
        ax = (V((-d.y, d.x, 0)), d, Z)
        kit.box('Column jamb', li.polar(s * window, R - .01, (w0 + w1) / 2), (.10, .16, w1 - w0 + .10), 'Graphite', .016, ax)
        kit.box('Column light', li.polar(s * (window - 4.5), R - .03, (w0 + w1) / 2), (.018, .026, w1 - w0 - .10), 'Cyan', .003, ax)
    li.arc('Column glass', R - .045, R - .032, w0, w1, -window, window, 'Glass', 0)
    li.arc('Column inside', .10, .14, w0, w1, -89, 89, 'Black_Iron', 0)
    k = len(levels)
    for i, mat in enumerate(levels):
        z = w0 + (w1 - w0) * i / k
        t = (w1 - w0) / k
        li.arc('Tray', .14, R - .06, z, z + .035, -window - 8, window + 8, 'Machined_Steel', 0)
        li.arc('Fraction', .16, R - .10, z + .036, z + .036 + t * .34, -window - 5, window + 5, mat, 0)
        for a in (-window * .55, 0, window * .55):
            p = li.polar(a, R - .24, z + .036 + t * .34)
            lathe('Bubble cap', p, Z, [(0, .055), (.05, .055), (.08, .03)], 'Copper', 16)
        li.arc('Window rib', R - .05, R + .03, z - .025, z + .045, -window, window, 'Graphite') if i else None
    li.hoop('Column band', R - .02, R + .06, z0 + .02, .07, 'Accent')
    li.hoop('Column band', R - .02, R + .06, z1, .08, 'Accent')
    lathe('Column head', c + Z * (z1 + .02), Z, [(0, R), (.06, R), (.20, R * .86), (.34, R * .55), (.42, R * .28)], 'Shell', 64)


def drum(c, R, length, mat, level=.5):
    """Lying receiver with sight glass, axis along x."""
    c = V(c)
    a = c - X * length / 2
    lathe('Drum', a, X, [(0, R * .30), (.05, R * .66), (.16, R * .92), (.28, R), (length - .28, R), (length - .16, R * .92), (length - .05, R * .66), (length, R * .30)], 'Shell', 56)
    for q in (.36, length - .36):
        lathe('Drum band', a + X * (q - .04), X, [(0, R + .004), (.006, R + .022), (.074, R + .022), (.08, R + .004)], 'Graphite', 56)
        for s in (-1, 1):
            bar('Drum leg', a + V((q, s * R * .62, -R * .62)), V((a.x + q, c.y + s * R * .80, .70)), .12, .12, 'Graphite', .012)
        kit.box('Drum saddle', a + V((q, 0, -R * .93)), (.14, R * 1.5, .12), 'Accent', .014)
    f = c - Y * R
    kit.box('Sight body', f - Y * .010, (length * .46, .07, .26), 'Graphite', .020)
    kit.box('Sight back', f - Y * .046, (length * .42, .006, .18), 'Black_Iron', 0)
    kit.box('Sight level', f - Y * .051 - Z * (.09 - .09 * level), (length * .42, .006, .18 * level), mat, 0)
    for i in range(6):
        kit.bolt(f + V(((i - 2.5) * length * .084, -.045, .112)), -Y, .016)


def cooler(x, y, z, length=3.10, depth=1.70):
    """Air cooler on legs; carries the name on its front."""
    for sx in (-1, 1):
        for sy in (-1, 1):
            p = V((x + sx * (length / 2 - .16), y + sy * (depth / 2 - .16), 0))
            bar('Cooler leg', p + Z * .70, p + Z * (z - .20), .17, .17, 'Graphite', .018)
            for n in (Y * sy, X * sx):
                for z0, z1 in ((.80, 1.90), (1.93, z - .28)):
                    panel(p + n * .085 + Z * (z0 + z1) / 2, .15, z1 - z0, Z.cross(n), Z, cut=.03, depth=.026)
            kit.box('Leg node', p + Z * 1.915, (.25, .25, .15), 'Accent', .02)
    pod((x, y, z), (length, depth, .46), ((X, 2, 1), (-X, 2, 1), (Y, 3, 1)))
    for i in range(30):                                     # finned tubes seen from below
        kit.box('Cooler fin', (x - length / 2 + .16 + i * (length - .32) / 29, y, z - .27), (.014, depth - .24, .12), 'Machined_Steel', 0)
    for i in range(3):
        g.fan((x + (i - 1) * length * .315, y + .06, z + .24), Z, .42)
    two.name_plate('REFINERY 14', (x, y - depth / 2 - .04, z + .02), length - .10, .14, .52, .20)
    for s in (-1, 1):
        g.work_light(x + s * 1.0, y - depth / 2 + .12, z - .36, .46)


def booster(x, y, z=.70):
    """Small pump: servo on a spiral housing."""
    lathe('Booster foot', (x, y, z - .01), Z, [(0, .34), (.05, .36), (.10, .30)], 'Graphite', 40)
    lathe('Booster housing', (x, y, z + .09), Z, [(0, .26), (.06, .33), (.46, .33), (.54, .24)], 'Shell', 44)
    lathe('Booster band', (x, y, z + .60), Z, [(0, .24), (.05, .24)], 'Accent', 40)
    g.servo((x, y, z + .64), .20, .50)


def refinery():
    """Crude enters left, is heated and split in the column; light fraction leaves in front, heavy behind."""
    deck()
    fluids()
    r = kit.RNG
    main, second = V((-1.15, -.55, 0)), V((1.55, 1.15, 0))
    # Feed, filter valve and electric heater with glowing coils.
    run('Feed pipe', [(-5.86, -.55, PORT), (-4.80, -.55, PORT), (-4.80, -.55, 1.62), (-4.42, -.55, 1.62)], .20)
    ring_mark((-5.56, -.55, PORT), X, .20, 'Oil')
    a, L, R = V((-4.40, -.55, 1.62)), 1.70, .56
    for e in (0, L - .24):
        lathe('Heater end', a + X * e, X, [(0, R * .80), (.03, R + .06), (.21, R + .06), (.24, R * .80)], 'Shell', 52)
        lathe('Heater band', a + X * (e + .09), X, [(0, R + .064), (.006, R + .078), (.054, R + .078), (.06, R + .064)], 'Accent', 52)
        kit.box('Heater foot', a + V((e + .12, 0, -.70)), (.22, .84, .46), 'Graphite', .02)
    lathe('Heater glass', a + X * .22, X, [(0, R - .05), (L - .44, R - .05)], 'Glass', 52)
    lathe('Heater core', a + X * .20, X, [(0, .20), (L - .40, .20)], 'Oil', 32)
    for i in range(9):
        torus('Heater coil', a + X * (.30 + i * (L - .60) / 8), X, .33, .040, 'Furnace_Orange' if i % 3 else 'Furnace_Yellow', 44, 8)
    for i in range(5):
        t = i * tau / 5 + .3
        o = V((0, cos(t), sin(t))) * (R - .01)
        kit.cyl('Heater rod', a + X * .20 + o, a + X * (L - .20) + o, .022, 'Chrome', sides=12)
    run('Hot feed', [(-2.70, -.55, 1.62), (-2.36, -.55, 1.62), (-2.36, -.55, 3.00), (-1.95, -.55, 3.00)], .17)
    # Main column: light fractions rise, heavy ones stay at the bottom.
    column(main, .86, 1.50, 8.30, 6, 27, ('Oil', 'Heavy', 'Heavy', 'Heavy', 'Light', 'Light', 'Light', 'Light'))
    platform(main, .93, 1.52, 4.86, 50, 294)
    platform(main, .93, 1.46, 7.10, 50, 250)
    li.C = main
    d = li.polar(152, 1) - main
    t = V((-d.y, d.x, 0))
    for s in (-1, 1):
        bar('Ladder stile', main + d * 1.08 + t * s * .19 + Z * .72, main + d * 1.08 + t * s * .19 + Z * 8.0, .05, .03, 'Graphite', .005, t)
    for i in range(26):
        z = .95 + i * .27
        kit.cyl('Ladder rung', main + d * 1.08 - t * .19 + Z * z, main + d * 1.08 + t * .19 + Z * z, .015, 'Machined_Steel', sides=10, bevel=0)
    g.mast_light(main.x + .20, main.y + .20, 8.62, .80)
    # Light fraction: head vapour to the cooler, receiver below, outlet front right.
    cx, cy, cz = 2.05, -4.10, 3.66
    run('Vapour line', [(main.x, main.y, 8.68), (main.x, main.y, 9.02), (.62, -1.60, 9.02), (.62, -3.05, 9.02), (.62, -3.05, 4.10)], .19, ends=(True, False))
    lathe('Cooler inlet', (.62, -3.05, 3.86), Z, [(0, .30), (.16, .30), (.22, .23)], 'Accent', 32)
    ring_mark((.62, -3.05, 6.60), Z, .19, 'Light')
    cooler(cx, cy, cz, 3.30, 2.30)
    drum((2.05, -4.10, 1.76), .58, 2.50, 'Light', .62)
    run('Condensate', [(2.70, -4.10, 3.40), (2.70, -4.10, 2.28)], .12, ends=(False, True))
    run('Light outlet', [(2.75, -4.10, 1.24), (2.75, -4.10, PORT), (3.60, -4.55, PORT), (5.86, -4.55, PORT)], .20, ends=(False, True), bend=1.2)
    valve((4.40, -4.55, PORT))
    saddle((3.70, -4.55, PORT), .20)
    ring_mark((5.10, -4.55, PORT), X, .20, 'Light')
    # Part of the condensate goes back to the top of the column.
    booster(-.72, -4.10)
    run('Reflux suction', [(.84, -4.10, 1.62), (.30, -4.10, 1.62), (.30, -4.10, 1.06), (-.40, -4.10, 1.06)], .10)
    run('Reflux line', [(-1.02, -4.10, 1.06), (-1.45, -4.10, 1.06), (-1.45, -4.10, 1.80), (-2.30, -1.55, 1.80), (-2.30, -1.55, 7.70), (-1.72, -1.05, 7.70)], .10, ends=(True, False))
    ring_mark((-2.30, -1.55, 3.90), Z, .10, 'Light')
    # Heavy fraction: second column strips it, tank behind, outlet rear right.
    column(second, .56, 1.30, 5.60, 4, 30, ('Heavy', 'Heavy', 'Heavy', 'Heavy', 'Light'))
    platform(second, .62, 1.12, 4.20, 60, 300)
    run('Bottoms line', [(main.x + .70, main.y + .35, 2.10), (.42, .15, 2.10), (.42, 1.15, 2.10), (1.06, 1.15, 2.10)], .15, ends=(False, True), bend=1.4)
    run('Return line', [(second.x, second.y, 5.94), (second.x, second.y, 6.30), (.10, .10, 6.30), (main.x + .72, main.y + .22, 6.30)], .12, ends=(True, False))
    ring_mark((.42, .72, 2.10), Y, .15, 'Heavy')
    tk = V((2.90, 3.85, 0))
    lathe('Heavy tank', tk + Z * .69, Z, [(0, .86), (.06, .92), (.16, .92), (.20, .84), (2.10, .84), (2.26, .74), (2.42, .44), (2.48, .20)], 'Shell', 64)
    for z in (1.10, 1.90, 2.68):
        lathe('Tank band', tk + Z * z, Z, [(0, .845), (.008, .868), (.072, .868), (.08, .845)], 'Accent' if z > 2.5 else 'Graphite', 64)
    kit.box('Level body', tk + V((-.30, -.80, 1.90)), (.17, .09, 1.24), 'Graphite', .020)
    kit.box('Level', tk + V((-.30, -.850, 1.72)), (.08, .012, .74), 'Heavy', 0)
    run('Stripped line', [(second.x + .20, second.y + .45, 1.62), (second.x + .20, 3.40, 1.62), (2.16, 3.62, 1.62)], .14, ends=(False, False), bend=1.4)
    run('Heavy outlet', [(3.66, 3.45, PORT), (5.86, 3.45, PORT)], .20, ends=(True, True))
    valve((4.40, 3.45, PORT))
    ring_mark((5.10, 3.45, PORT), X, .20, 'Heavy')
    # Control room, switchgear, coolant skid.
    two.cabin(4.35, -.55, 2.86)
    pod((-3.70, 3.75, 1.72), (2.90, 1.00, 2.02), ((-Y, 4, 2), (Y, 4, 2), (X, 1, 2), (-X, 1, 2), (Z, 4, 1)))
    for i in range(4):
        kit.box('Cabinet light', (-4.76 + i * .707, 3.212, 2.46), (.22, .012, .028), 'Status' if i != 1 else 'Cyan', .002)
    for x in (-4.4, -3.0):
        kit.vent('Switchgear vent', (x, 4.29, 1.24), .60, .50, -X, Z, rows=5)
    for i in range(3):
        cable('Heater feeder', [(-4.30 + i * .16, 3.24, 1.20), (-4.30 + i * .16, 2.90, 1.05), (-4.30 + i * .16, 2.00, .78), (-4.28 + i * .16, .60, .78), (-4.26 + i * .16, .08, 1.10), (-4.24 + i * .16, -.02, 1.42)], .040)
    pod((-3.80, -3.85, 1.20), (1.90, 1.10, 1.00), ((-Y, 2, 1), (Y, 2, 1), (X, 1, 1), (-X, 1, 1), (Z, 2, 1)))
    for s in (-1, 1):
        g.fan((-3.80 + s * .46, -3.85, 1.745), Z, .34)
        run('Coolant pipe', [(-2.82, -3.85 + s * .22, 1.10 + s * .14), (-2.20, -3.85 + s * .22, 1.10 + s * .14), (-2.20, -4.86 - s * .12, 1.10 + s * .14), (.45, -4.86 - s * .12, 1.10 + s * .14), (.45, -4.86 - s * .12, 3.60)], .065, 'Machined_Steel', ends=(True, False))
    two.railing([(-5.45, -5.55), (-2.60, -5.55)])
    two.railing([(3.80, -5.55), (5.55, -5.55), (5.55, -5.05)])
    two.railing([(5.55, -3.90), (5.55, 2.80)])
    two.railing([(-5.55, .40), (-5.55, 5.45), (-1.0, 5.55)])
    g.crate((4.70, 1.95, 1.00), (.80, .64, .60), 'Shell', 'Graphite', 'R1')
    g.line_head(*HEADS['Raffinerie'])


# ---------------------------------------------------------------- scene
HEADS = {'Oelpumpe': (-.30, 1.36, 2.65), 'Raffinerie': (-4.70, 3.75, 2.77)}
PLACES = {'Oelpumpe': [(-10.6, -4)], 'Tank': [(-4.6, -4)], 'Raffinerie': [(5.5, -4)],
          'Mast': [(-7.6, -2.75), (-1.75, -.55), (-26, -2.75)], 'Band': [(0, 0)]}
SLABS = [((-7, 0), (-3, 0)), ((1, 8), (-6, -1)), ((8, 8), (0, 3))]
OUTLINE = [(-13.6, 12.0, -6.91, -1.71), (-2.392, 12.0, -6.91, 2.1835), (-.8, 12.0, -10.81, 2.1835)]
MEADOWS = [(-28, 27, -22, 5)]
STANDS = {'Raffinerie': (BIG3, 5.4)}
TREE_GAP = 2.0                                              # the crown must not reach into the refinery
TREE, OUTCROPS = [(-18.5, 3.6), (21, 6)], [(-19.5, -5.6), (-5.6, -11.6), (15.6, -9.6)]
OILS = [(-9.0, -6.3, .22), (-2.3, -5.9, .18), (-7.3, -4.6, .20)]
MODELS = {'Mast': HERE.parent / 'gebaeude'}


def head(name):
    (x, y), = PLACES[name]
    return [p + V((x, y, 0)) for p in g.head_points(*HEADS[name])]


def belts():
    """Pipeline between the buildings and overhead lines. The tank needs no power."""
    fluids()
    y = -4.55
    for a, b in ((-8.74, -6.46), (-2.74, -.36)):
        run('Pipeline', [(a, y, PORT), (b, y, PORT)], .20)
        m = (a + b) / 2
        ring_mark((m - .45, y, PORT), X, .20, 'Oil')
        saddle((m + .30, y, PORT), .20, 0)
    for y1, mat in ((-8.55, 'Light'), (-.55, 'Heavy')):        # capped stubs on the two outlets
        run('Outlet stub', [(11.36, y1, PORT), (11.80, y1, PORT)], .20)
        lathe('Blind cap', (11.80, y1, PORT), X, [(0, .28), (.05, .28), (.09, .16)], 'Accent', 36)
    a, b, far = (g.pole_points(*p) for p in PLACES['Mast'])
    g.line(far, a, .55)
    g.line(a, b, .22)
    g.line(head('Oelpumpe'), a, .10)
    g.line(head('Raffinerie'), b, .06)


PARTS = {'Oelpumpe': oil_pump, 'Tank': tank, 'Raffinerie': refinery, 'Band': belts}

if __name__ == '__main__':
    g.export(sys.argv[-1], PARTS, HERE)
