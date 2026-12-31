"""Second round: buildings whose largest step of work is the building (../GEBAEUDE_VISION.md). Ports and line heads are those of the first round,
the shapes come from ../schale.py, exported with ../spiel.py."""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent)]
import schale as S
from schale import *

finishes = S.finishes
PORTS = {
    'Montage': dict(n=2, items=[(0, 0, 2, 'steel'), (1, 0, 2, 'crate'), (0, 0, 3, 'wire')], out=[1], head=(-3.36, 2.70, 4.79)),
    'Elektronik': dict(n=2, items=[(0, 0, 2, 'pcb'), (1, 0, 2, 'chip'), (0, 0, 3, 'crate')], out=[1], head=(-.4, 3.0, 3.15)),
    'Siliziumofen': dict(n=2, items=[(0, 0, 2, 'quartz'), (1, 0, 2, 'coke')], out=[1], head=(1.2, 3.04, 5.35)),
    'Wafer': dict(n=2, items=[(0, 0, 2, 'silicon'), (1, 0, 2, 'earth')], out=[1], head=(-.4, 2.95, 2.75)),
}
MID = -.55                                     # the middle of the footprint lies here, belts run at -2.55 and 1.45


# ---------------------------------------------------------------- assembler: three giant fingers hold the work
def finger(c, a, R, tool, dip, when):
    """One finger: turret, bearing rib, upper link, tip with its tool. It dips onto the work in its part of the job."""
    d = V((cos(radians(a)), sin(radians(a)), 0))
    s = Z.cross(d)
    b = c + d * R
    socle(b, .66, .30, 3, .10)
    lathe('Turret', b + Z * (G + .28), Z, [(0, .60), (.06, .67), (.22, .67), (.28, .57), (.50, .53), (.56, .60)], 'Graphite', 44)
    lathe('Turret ring', b + Z * (G + .36), Z, [(0, .685), (.09, .685)], 'Accent', 44)
    lathe('Turret light', b + Z * (G + .66), Z, [(0, .585), (.045, .585)], 'Cyan', 44)
    j1, j2, tip = c + d * (R + .40) + Z * 4.95, c + d * 1.75 + Z * 7.75, c + d * .95 + Z * 3.95
    low = rib(curve([b + Z * (G + .80), b + d * .20 + Z * 2.7, j1 - Z * .28 + d * .02]), (.98, .70), (1.08, .74), s, (.18, .62), (1,))
    strip(low, .24, .56, 0, -.49)
    for k in (-1, 1):                          # tendons along the outside
        kit.cyl('Tendon', b + s * k * .26 + d * .60 + Z * (G + .72), j1 + s * k * .22 + d * .42 - Z * .34, .045, 'Chrome', sides=12, bevel=0)
        lathe('Tendon motor', b + s * k * .26 + d * .60 + Z * (G + .60), (j1 + s * k * .20 + d * .34) - (b + s * k * .26 + d * .60 + Z * (G + .60)), [(0, .09), (.03, .11), (.62, .11), (.66, .07)], 'Graphite', 20)
    joint(j1, s, .54, .48)
    for k in (-1, 1):
        kit.box('Knuckle cheek', j1 + s * k * .41 - Z * .32, (.13, .62, .68), 'Ceramic', .04, (s, d, Z))
    e = (j2 - j1).normalized()
    out = e.cross(s)
    out = out if out.dot(Z) > 0 else -out

    def upper():
        line = rib(curve([j1 + e * .32, j1.lerp(j2, .5) + out * .16, j2 - e * .30]), (.66, .50), (.72, .52), s, (.5,), ())
        for k in (-1, 1):
            kit.cyl('Tendon', j1 + e * .42 + out * .50 + s * k * .16, j2 - e * .30 + out * .42 + s * k * .13, .040, 'Chrome', sides=10, bevel=0)
        kit.box('Tendon guide', j1.lerp(j2, .5) + out * .50, (.52, .14, .14), 'Accent', .02, (s, e, out))
        joint(j2, s, .42, .39)

    def last():
        f = (tip - j2).normalized()
        rib(curve([j2 + f * .24, j2.lerp(tip, .45) + d * .16, tip + Z * .42]), (.50, .26), (.54, .28), s, (.34, .70), (2,))
        lathe('Wrist', tip + Z * .46, -Z, [(0, .10), (.03, .15), (.16, .15), (.20, .11)], 'Graphite', 28)
        if tool == 'weld':
            lathe('Torch', tip + Z * .28, -Z, [(0, .08), (.12, .08), (.20, .045), (.30, .026)], 'Copper', 22)
            lathe('Torch tip', tip - Z * .01, -Z, [(0, .030), (.05, .016)], 'Furnace_Yellow', 12)
        elif tool == 'driver':
            lathe('Driver', tip + Z * .28, -Z, [(0, .12), (.10, .13), (.20, .09), (.21, .035), (.33, .035)], 'Accent', 22)
        else:
            for k in range(3):
                q = V((cos(k * tau / 3), sin(k * tau / 3), 0))
                bar('Gripper finger', tip + q * .10 + Z * .26, tip + q * .17 - Z * .06, .05, .07, 'Machined_Steel', .008)
        kit.box('Tool light', tip + d * .16 + Z * .40, (.12, .02, .04), 'Status', 0, (s, d, Z))

    first, second = made(upper), made(last)
    goal = c + d * dip[0] + Z * dip[1]
    t1, t2 = reach(j1, j2, tip, goal, s)
    a_, b_ = when
    m = (a_ + b_) / 2
    near, near2 = reach(j1, j2, tip, goal + Z * .22, s)
    chain(j1, j2, s, first, second, [(0, 0, 0), (a_, 0, 0), (m - .07, t1, t2), (m - .02, t1, t2), (m + .01, near, near2), (m + .04, t1, t2), (m + .08, t1, t2), (b_, 0, 0), (1, 0, 0)])


def beam_item(p):
    S.T.three.girder(p, .66)


def assembler():
    p = PORTS['Montage']
    item_ports(p)
    c = V((.10, MID, 0))
    socle(c, 1.80, .34, 3, .16, 17)
    lathe('Table foot', c + Z * (G + .30), Z, [(0, 1.62), (.06, 1.68), (.20, 1.68), (.26, 1.46), (.62, 1.34), (.70, 1.40)], 'Graphite', 72)
    S.li.C = c
    for i in range(10):
        S.li.arc('Table cover', 1.36, 1.46, G + .62, G + 1.10, i * 36 + 1.6, i * 36 + 34.4, 'Ceramic')
        S.li.arc('Table band', 1.455, 1.480, G + .72, G + .80, i * 36 + 4, i * 36 + 32, 'Accent')
    ring = lambda r: g.circle(r, 72)
    kit.ring('Table core', c + Z * (G + .86), ring(1.40), ring(.86), .56, 'Graphite', X, Y, 0)
    kit.ring('Table rim', c + Z * (G + 1.16), ring(1.46), ring(.84), .10, 'Graphite', X, Y, .012)
    kit.ring('Table light', c + Z * (G + 1.215), ring(1.42), ring(1.37), .02, 'Warm', X, Y, 0)
    kit.ring('Shaft light', c + Z * (G + 1.215), ring(.90), ring(.86), .02, 'Status', X, Y, 0)
    kit.plate('Shaft floor', c + Z * (G + .40), ring(1.0), .02, 'Black_Iron', X, Y, 0)
    for i in range(24):
        q = V((cos(i * tau / 24), sin(i * tau / 24), 0))
        kit.box('Index mark', c + q * 1.20 + Z * (G + 1.214), (.16, .03, .008), 'Accent' if i % 6 == 0 else 'Black_Iron', 0, (q, Z.cross(q), Z))
    # The frame comes up through the table with its lift, is worked on, and slides down to the outlet.
    top = G + 1.26
    lift = made(lambda: (kit.plate('Lift plate', c + Z * (top - .045), kit.cutrect(1.12, 1.12, .20), .08, 'Accent', X, Y, .012),
                         kit.cyl('Lift ram', c + Z * (G + .42), c + Z * (top - .08), .16, 'Chrome', sides=20)))

    def product():
        S.T.three.frame(c + Z * top, (.96, .92, .66))
        lathe('Drive', c + Z * (top + .10), Z, [(0, .24), (.05, .30), (.34, .30), (.40, .18), (.52, .10)], 'Copper', 28)
        for s in (-1, 1):
            kit.box('Side plate', c + V((s * .20, -.44, top + .33)), (.34, .04, .44), 'Ceramic', .02)
            kit.box('Side plate', c + V((s * .20, .44, top + .33)), (.34, .04, .44), 'Ceramic', .02)
    work = made(product)
    low = 1.29 - top
    down = [(.86, 0, 0, 0, 0), (.905, 0, 0, -.80, 0), (.915, 0, 0, -.80, 0), (.99, 0, 0, 0, 0), (1, 0, 0, 0, 0)]
    bewegung.add(lift, c + Z * top, Z, [(0, 0, 0, 0, 0), *eased(*down)])
    bewegung.add(work, c + Z * top, Z, [*eased((0, 0, 0, 0, 0), (.74, 0, 0, 0, 0), (.765, 0, 1.0, .03, 0), (.80, 0, 2.0, low, 0), (.89, 2.95, 2.0, low, 0)), (.8905, 0, 0, -.80, 0), *eased((.915, 0, 0, -.80, 0), (.99, 0, 0, 0, 0), (1, 0, 0, 0, 0))])
    bar('Slide', (c.x, c.y + 1.30, top - .06), (c.x, 1.05, 1.20), .98, .08, 'Machined_Steel', .01)
    for s in (-1, 1):
        bar('Slide cheek', (c.x + s * .52, c.y + 1.30, top), (c.x + s * .52, 1.05, 1.26), .06, .22, 'Ceramic', .02)
    # Three fingers: gripper between the inlets, welder in front, screwdriver behind.
    finger(c, 180, 2.62, 'grip', (.50, top + .70), (.02, .40))
    finger(c, 302, 2.78, 'weld', (.46, top + .70), (.20, .56))
    finger(c, 78, 3.12, 'driver', (.44, top + .70), (.40, .74))
    # Beams, crates and wire go into the magazine under the table.
    table(-2.9, -1.30, -2.55, .80)
    flow(beam_item, (-3.25, -2.55, 1.37), (.55, 0, 0), 4, (.70, .92))
    for x, y, a in ((-1.05, -2.10, 0), (-1.25, 1.10, 0)):
        pod((x, y, 1.30), (.62, .92, 1.02), ((-Y, 1, 1), (Y, 1, 1), (Z, 1, 1), (X, 1, 1), (-X, 1, 1)))
        kit.box('Magazine band', (x, y, 1.62), (.66, .96, .07), 'Accent', .01)
        kit.plate('Magazine mouth', (x - .32, y - .20 if y < 0 else y + .20, 1.40), kit.cutrect(.62, .46, .06), .06, 'Black_Iron', Y, Z)
        bar('Magazine duct', (x + .2, y, 1.15), (c.x - .8, c.y + (y - c.y) * .45, 1.15), .55, .34, 'Graphite', .03)
    turn(-2.0, -2.55, .82)
    table(-2.9, -1.56, 1.45, .74)
    flow(lambda q: crate(q, (.44, .50, .34), 'Shell', 'Graphite'), (-3.25, 1.45, 1.46), (.60, 0, 0), 3, (.70, .92))
    # Finished frames leave across a turntable.
    turn(c.x, 1.45, .98)
    table(.62, 2.86, 1.45, .96)
    power_mast(*p['head'])
    for i, x in enumerate((-2.30, -1.44)):
        g.crate((x, 3.0, G + .32), (.76, .62, .60), ('Shell', 'Accent')[i], 'Graphite', ('T1', 'T2')[i])
    # Control desk with a door-high mast light: the measure of a person.
    socle((3.0, -2.9), .55, .14, 2, .10)
    cabinet(3.0, -2.85, .90, .62, 1.50, z=G + .05)
    display((3.0, -3.20, 1.90), .60, .42)
    mast_light(3.0, -2.7, 2.35, .7)


# ---------------------------------------------------------------- electronics: a standing magazine wheel
def computer(c, d):
    """Colony computer as it leaves the works: the same case as on the wheel, with a running screen."""
    c, d = V(c), V(d)
    ax = (Z.cross(d), d, Z)
    kit.box('Computer', c + Z * .32, (.66, .66, .58), 'Shell', .06, ax)
    kit.box('Computer band', c + Z * .50, (.68, .68, .05), 'Accent', .01, ax)
    for s in (-1, 1):
        kit.box('Screen', c + d * s * .335 + Z * .30, (.50, .02, .28), 'Black_Iron', .02, ax)
        for k, w in enumerate((.38, .26, .32)):
            kit.box('Screen line', c + d * s * .348 + Z * (.38 - k * .075) - ax[0] * (.21 - w / 2), (w, .012, .036), 'Cyan' if k != 1 else 'Status', 0, ax)


def electronics():
    """Boards and chips go into the cassettes of a wheel; every job it moves on by two places, passes the test arc at the top and gives off a computer behind."""
    p = PORTS['Elektronik']
    item_ports(p)
    c, R = V((.10, MID, 4.62)), 3.02
    # Bed that carries the rings.
    socle((c.x, c.y), 1.75, .26, 3, .16, 15)
    for y in (c.y - .82, c.y + .82):
        kit.box('Cradle', (c.x, y, G + .90), (3.5, .44, 1.44), 'Graphite', .06)
        for s in (-1, 1):
            panel((c.x + s * .86, y - .22 if y < c.y else y + .22, G + .94), 1.66, 1.12, X * (1 if y < c.y else -1), Z, 'Ceramic', cut=.12)
            kit.box('Chock', (c.x + s * 1.62, y, G + 1.62), (.42, .56, .40), 'Accent', .05, (V((cos(s * .5), 0, sin(s * .5))), Y, V((-sin(s * .5), 0, cos(s * .5)))))
        open_ring((c.x, y, c.z), R + .22, 126, 414, .34, .44, X, Z, (.17, .335, .5, .665, .83), (1, 5))
        line = Line(arc_points((c.x, y, c.z), R + .22, 130, 410), Y)
        strip(line, .02, .98, 0, .235, 'Cyan')
    # Two ribs behind and in front hold the axle.
    for s in (-1, 1):
        y = c.y + s * 1.30
        kit.box('Axle foot', (c.x, c.y + s * 1.42, G + .42), (1.0, .50, .70), 'Graphite', .05)
        rib(curve([(c.x, c.y + s * 1.50, G + .50), (c.x, c.y + s * 1.48, 2.8), (c.x, y - s * .02, c.z - .30)]), (.62, .46), (.36, .30), X, (.55,), (1,))
        lathe('Axle bearing', (c.x, y - s * .22, c.z), Y * s, [(0, .56), (.05, .62), (.28, .62), (.34, .50), (.36, .30), (.44, .26)], 'Ceramic', 48)
        lathe('Axle ring', (c.x, y - s * .22 + s * .12, c.z), Y * s, [(0, .64), (.08, .64)], 'Accent', 48)
        torus('Axle light', (c.x, y + s * .15, c.z), Y, .40, .02, 'Status', 40, 6)

    def wheel():
        lathe('Hub', c - Y * .86, Y, [(0, .34), (.10, .52), (.40, .60), (1.32, .60), (1.62, .52), (1.72, .34)], 'Graphite', 40)
        for i in range(12):
            a = (i + .5) * tau / 12
            d = V((cos(a), 0, sin(a)))
            t = V((-sin(a), 0, cos(a)))
            if i % 2 == 0:
                for s in (-1, 1):
                    bar('Spoke', c + d * .50 + Y * s * .42, c + d * (R - .62) + Y * s * .50, .20, .10, 'Ceramic', .02, t)
                kit.box('Spoke tie', c + d * (R - 1.1), (.10, .92, .12), 'Accent', .02, (t, Y, d))
            q = c + d * (R - .22)
            kit.box('Cassette floor', q - d * .38, (1.10, 1.16, .08), 'Graphite', .02, (t, Y, d))
            if 4 <= i <= 9:                    # on the way up: a frame with five boards
                for s in (-1, 1):
                    kit.ring('Cassette cheek', q + Y * s * .56, kit.cutrect(1.12, .88, .14), kit.cutrect(.94, .68, .08), .08, 'Ceramic', t, d, .010)
                for k in range(5):
                    y = (k - 2) * .235
                    kit.box('Board', q + Y * y + d * .02, (.96, .030, .76), 'Board', .004, (t, Y, d))
                    kit.box('Gold edge', q + Y * y + d * .405, (.84, .034, .04), 'Gold', 0, (t, Y, d))
                    if abs(k - 2) == 2:        # the outer faces are seen from the side: conductors and parts
                        n = Y * (1 if k == 4 else -1)
                        for m, (a_, b_, w_, h_) in enumerate(((-.28, .20, .22, .16), (.05, .22, .16, .20), (.30, -.05, .20, .30), (-.25, -.16, .26, .12), (.04, -.20, .12, .10))):
                            kit.box('Chip', q + Y * y + n * .025 + t * a_ + d * b_, (w_, .03, h_), ('Black_Iron', 'Machined_Steel', 'Black_Iron', 'Gold', 'Machined_Steel')[m], 0, (t, Y, d))
            else:                              # on the way down: a finished computer, its screen runs
                kit.box('Computer', q + d * .06, (1.00, 1.06, .74), 'Shell', .07, (t, Y, d))
                kit.box('Computer band', q + d * .30, (1.02, 1.08, .06), 'Accent', .01, (t, Y, d))
                for s in (-1, 1):
                    kit.box('Screen', q + Y * s * .535 + d * .04, (.78, .02, .42), 'Black_Iron', .02, (t, Y, d))
                    for k, w_ in enumerate((.60, .42, .52)):
                        kit.box('Screen line', q + Y * s * .550 + d * (.17 - k * .12) - t * (.33 - w_ / 2), (w_, .012, .055), 'Cyan' if k != 1 else 'Status', 0, (t, Y, d))
    turning = made(wheel)
    bewegung.add(turning, c, Y, eased((0, 0, 0, 0, 0), (.62, 0, 0, 0, 0), (.94, 0, 0, 0, 60), (1, 0, 0, 0, 60)))
    # Assembly house at the top: boards go in on the left, computers come out on the right. It hides the change.
    S.li.C = c
    n = 14
    for s in (-1, 1):                          # side walls follow the wheel
        a0, a1, r0, r1 = 57, 123, R - .78, R + .62
        rim = [V((cos(radians(a0 + (a1 - a0) * k / n)), 0, sin(radians(a0 + (a1 - a0) * k / n)))) for k in range(n + 1)]
        for y0, y1, r0_, r1_, mat in ((.86, .98, r0, r1, 'Ceramic'), (.80, .90, r0 - .04, r1 - .06, 'Graphite')):
            verts = [c + q * r + Y * s * y for q in rim for r, y in ((r0_, y0), (r1_, y0), (r1_, y1), (r0_, y1))]
            faces = [(4 * i + j, 4 * i + (j + 1) % 4, 4 * i + 4 + (j + 1) % 4, 4 * i + 4 + j) for i in range(n) for j in range(4)] + [(3, 2, 1, 0), (4 * n, 4 * n + 1, 4 * n + 2, 4 * n + 3)]
            kit.mesh('House wall', verts, faces if s < 0 else [f[::-1] for f in faces], mat)
        for k, (a, mat) in enumerate(((104, 'Status'), (90, 'Warm'), (76, 'Cyan'))):
            q = V((cos(radians(a)), 0, sin(radians(a))))
            t = V((-q.z, 0, q.x))
            kit.ring('House window frame', c + q * (R - .06) + Y * s * 1.0, kit.cutrect(.66, .84, .12), kit.cutrect(.52, .70, .09), .08, 'Accent', t, q, .012)
            kit.plate('House window', c + q * (R - .06) + Y * s * .99, kit.cutrect(.54, .72, .09), .02, mat, t, q, 0)
        rib(curve([(c.x, c.y + s * 1.46, c.z + .55), (c.x, c.y + s * 1.52, c.z + 1.5), (c.x, c.y + s * 1.12, c.z + 2.45)]), (.40, .34), (.30, .28), X, (.55,), (1,))
    for k in range(3):                         # roof, open towards the wheel
        a = radians(68 + 22 * k)
        q = V((cos(a), 0, sin(a)))
        t = V((-q.z, 0, q.x))
        kit.box('House roof', c + q * (R + .60), (1.40, 1.92, .12), 'Ceramic', .03, (t, Y, q))
        kit.box('House beam', c + q * (R + .70), (.16, 1.6, .16), 'Accent', .02, (t, Y, q))
    for a in (57, 123):
        q = V((cos(radians(a)), 0, sin(radians(a))))
        t = V((-q.z, 0, q.x))
        for s in (-1, 1):
            kit.box('House gate', c + q * (R - .08) + Y * s * .92, (.14, .18, 1.44), 'Accent', .03, (t, Y, q))
        kit.box('House gate', c + q * (R + .60), (.14, 1.9, .16), 'Accent', .03, (t, Y, q))
    antenna = c + Z * (R + .74)
    mast_light(antenna.x, antenna.y, antenna.z - .05, .55)
    # Front line: boards from the left, cases from the front, a robot puts them in.
    tabl = table
    tabl(-2.9, -.62, -2.55, .80)
    turn(-2.0, -2.55, .82)
    flow(lambda q: board(q, 'chip', .44, .56), (-3.25, -2.55, 1.315), (.62, 0, 0), 4, (.10, .42))
    robot((.95, -2.95, G + .02), (-.22, -2.40, 1.62), 'grip', 1.45, 1.20, 1.25)
    # Rear line: chips from the left, computers to the right.
    tabl(-2.9, -1.55, 1.45, .74)
    flow(lambda q: tray(q, 'Gold', .42, .50), (-3.25, 1.45, 1.30), (.62, 0, 0), 3, (.10, .42))
    robot((-.72, 2.28, G + .02), (-1.62, 1.52, 1.52), 'grip', 1.0, .85, .90)
    tabl(.35, 2.86, 1.45, .84)
    flow(lambda q: computer(q, -Y), (.05 + .10, 1.45, 1.29), (.90, 0, 0), 3, (.10, .42))
    kit.box('Unloader', (c.x + .06, 1.34, 1.62), (.66, .84, .84), 'Graphite', .05)
    for n in (X, -X, Y, Z):
        panel(V((c.x + .06, 1.34, 1.62)) + V((n.x * .33, n.y * .42, n.z * .42)), .60 if n.y or n.z else .76, .76 if not n.z else .76, (Z.cross(n) if not n.z else X), (Z if not n.z else Y), 'Ceramic', cut=.10)
    display((c.x + .06, 1.80, 1.75), .40, .30, Y)
    head_cabinet(p)
    kit.box('Desk', (2.9, -2.9, G + .50), (.80, .56, 1.0), 'Graphite', .05)
    panel((2.9, -3.18, G + .55), .72, .80, X, Z, 'Ceramic', cut=.08)
    display((2.9, -2.95, 1.92), .66, .44)


# ---------------------------------------------------------------- silicon furnace: a tower that pulls crystals out of the melt
def silicon_furnace():
    """Quartz and coke are melted at the foot; crystals are drawn slowly turning through the glass slit to the top, cut and lowered to the outlet."""
    p = PORTS['Siliziumofen']
    item_ports(p)
    c = V((-.05, MID, 0))
    socle(c, 2.20, .44, 3, .18, 17)
    lathe('Hearth', c + Z * (G + .30), Z, [(0, 1.94), (.08, 2.04), (.22, 2.04), (.30, 1.78), (1.30, 1.70), (1.36, 1.74), (1.44, 1.74), (1.48, 1.62)], 'Graphite', 72)
    for k, mat in enumerate(HEAT[::-1]):       # the closer to the melt, the hotter: temper colours
        lathe('Heat band', c + Z * (G + .72 + k * .24), Z, [(0, 1.755 - k * .010), (.02, 1.775 - k * .010), (.20, 1.768 - k * .010), (.22, 1.748 - k * .010)], mat, 72)
    # The melt shows through a ring of openings.
    lathe('Melt', c + Z * 2.52, Z, [(0, 1.50), (.44, 1.44)], 'Furnace_Yellow', 60)
    for i in range(12):
        a = radians(i * 30 + 15)
        d = V((cos(a), sin(a), 0))
        kit.box('Melt post', c + d * 1.58 + Z * 2.74, (.20, .22, .52), 'Black_Iron', .03, (d, Z.cross(d), Z))
    lathe('Melt collar', c + Z * 2.96, Z, [(0, 1.60), (.02, 1.76), (.16, 1.78), (.20, 1.70)], 'Accent', 72)
    # Shoulder and pulling tube.
    S.li.C = c
    prof = [(3.16, 1.72), (3.60, 1.60), (4.05, 1.34), (4.45, 1.08), (4.80, .90), (5.10, .82)]
    lathe('Shoulder core', c + Z * 3.12, Z, [(z - 3.12, r - .05) for z, r in prof], 'Graphite', 64)
    for i in range(8):
        a0, a1 = i * 45 + 2.0, i * 45 + 43.0
        verts, faces, n = [], [], 7
        for z, r in prof:
            for k in range(n + 1):
                a = radians(a0 + (a1 - a0) * k / n)
                shrink = 1
                verts.append(c + V((cos(a) * r * shrink, sin(a) * r * shrink, z)))
        w = n + 1
        faces = [(j * w + k, j * w + k + 1, (j + 1) * w + k + 1, (j + 1) * w + k) for j in range(len(prof) - 1) for k in range(n)]
        inner = len(verts)
        verts += [c + (v - c - Z * v.z) * (1 - .05 / max(.3, (v - c - Z * v.z).length)) + Z * v.z for v in verts]
        rim = [k for k in range(n)] + [n + j * w for j in range(len(prof) - 1)] + [len(prof) * w - 1 - k for k in range(n)] + [(len(prof) - 1 - j) * w for j in range(len(prof) - 1)]
        faces += [(a, b, b + inner, a + inner)[::-1] for a, b in zip(rim, rim[1:] + rim[:1])]
        kit.mesh('Shoulder skin', verts, faces, 'Ceramic')
    z0, z1, r = 5.10, 9.55, .82
    slit = 52                                  # half angle of the glass, towards the front
    for k, (a, b) in enumerate(((z0, 6.55), (6.60, 8.05), (8.10, z1))):
        S.li.arc('Tube skin', r - .07, r, a + .02, b, slit, 360 - slit, 'Ceramic', 0)
        S.li.arc('Tube core', r - .12, r - .06, a, b + .05, slit - 3, 363 - slit, 'Graphite', 0)
        kit.box('Tube clamp', c + V((0, r - .02, (a + b) / 2)), (.30, .16, b - a - .2), 'Graphite', .03)
    for k in range(5):                         # rows of heaters behind the crystal, it stands dark in front of them
        S.li.arc('Heater', r - .15, r - .13, z0 + .15 + k * .88, z0 + .85 + k * .88, 180 - 62, 180 + 62, ('Furnace_Orange', 'Furnace_Orange', 'Amber', 'Warm', 'Warm')[k], 0)
    S.li.arc('Slit glass', r - .10, r - .08, z0 + .05, z1, -slit, slit, 'Glass', 0)
    for s in (-1, 1):
        a = radians(-90 + s * slit)
        d = V((cos(a), sin(a), 0))
        kit.box('Slit frame', c + d * (r - .03) + Z * (z0 + z1) / 2, (.14, .09, z1 - z0), 'Graphite', .015, (d, Z.cross(d), Z))
        kit.box('Slit light', c + d * (r + .045) + Z * (z0 + z1) / 2, (.02, .035, z1 - z0 - .3), 'Cyan', 0, (d, Z.cross(d), Z))
    for z in (6.575, 8.075):
        S.li.arc('Tube band', r - .02, r + .05, z - .06, z + .06, slit, 360 - slit, 'Accent', 0)
    # Walkway round the back of the tube, the slit in front stays free; a ladder leads on to the crown.
    ring_walk(c, r + .06, 6.58, .62, -26, 206)
    ladder(c + Y * (r + .02), Y, 6.60, z1)
    # Crown: cutting head and the big winding wheel that draws the crystals, held by two cheeks that do not touch.
    lathe('Crown', c + Z * z1, Z, [(0, .86), (.08, 1.12), (.22, 1.18), (.62, 1.18), (.74, 1.02), (.80, .70)], 'Ceramic', 64)
    for z, m in ((z1 + .20, 'Graphite'), (z1 + .50, 'Accent')):
        lathe('Crown band', c + Z * z, Z, [(0, 1.17), (.01, 1.22), (.10, 1.22), (.11, 1.17)], m, 64)
    wheel = V((c.x, c.y + .10, z1 + 1.62))
    for s in (-1, 1):
        rib(curve([(c.x + s * .42, c.y - .62, z1 + .62), (c.x + s * .42, c.y - .30, z1 + 1.20), (c.x + s * .42, wheel.y, wheel.z)]), (.16, .16), (.34, .30), X, (.5,), (), bolts=False)
        rib(curve([(c.x + s * .42, c.y + .82, z1 + .62), (c.x + s * .42, c.y + .50, z1 + 1.20), (c.x + s * .42, wheel.y, wheel.z)]), (.16, .16), (.34, .30), X, (.5,), (), bolts=False)
        lathe('Wheel bearing', wheel + X * s * .32, X * s, [(0, .26), (.04, .30), (.22, .30), (.26, .20)], 'Accent', 32)

    def winding():
        lathe('Winding hub', wheel - X * .24, X, [(0, .20), (.48, .20)], 'Graphite', 28)
        for s in (-1, 1):
            torus('Winding rim', wheel + X * s * .12, X, .98, .075, 'Graphite', 44, 8)
        lathe('Winding rope', wheel - X * .10, X, [(0, .93), (.20, .93)], 'Copper', 44)
        for i in range(6):
            a = i * tau / 6
            d = V((0, cos(a), sin(a)))
            bar('Winding spoke', wheel + d * .15, wheel + d * .94, .16, .11, 'Ceramic', .02, X)
    spin(made(winding), wheel, X, 409)         # the rim runs exactly as fast as the rope: 6 m in 420 ticks at a radius of .93 m
    kit.cyl('Pulling rope', c + Z * 4.6, c + Z * (z1 + 1.0), .026, 'Chrome', sides=8, bevel=0)
    # Two crystals on their way up; both ends of the way are hidden in the shoulder and in the crown.
    way, slow = 6.0, 420

    def grown(at_):
        lathe('Crystal', c + Z * at_, Z, [(0, .06), (.16, .30), (.40, .42), (1.42, .425), (1.66, .30), (1.82, .07), (2.05, .045)], 'Silicon', 40)
        lathe('Crystal foot', c + Z * (at_ - .02), Z, [(0, .05), (.17, .305), (.32, .39)], 'Furnace_Orange', 36)
        for k in range(4):                     # the four growth lines of a single crystal
            a = k * tau / 4
            d = V((cos(a), sin(a), 0))
            kit.box('Growth line', c + d * .425 + Z * (at_ + .91), (.03, .035, 1.02), 'Machined_Steel', 0, (d, Z.cross(d), Z))
    turns = 6
    low = 3.05
    for i, z in enumerate((low, low + way / 2)):
        q = i / 2
        first = made(grown, z)
        path = [(0, 0, 0, 0, 0)]
        n = 24
        for k in range(1, n + 1):
            t = k / n
            u = t + q
            if u <= 1 + 1e-9:
                path.append((t, 0, 0, way * t, 360 * turns * t))
            else:
                if path[-1][3] > 0:
                    path.append((path[-1][0] + .0004, 0, 0, -way * q, 360 * turns * path[-1][0]))
                path.append((t, 0, 0, way * (t - 1), 360 * turns * t))
        bewegung.add(first, c + Z * z, Z, path, slow)
    # Field coils: open rings that calm the melt.
    for z in (1.42, 1.72, 2.02):
        cable('Field coil', arc_points(c + Z * z, 2.12, -62, 242, X, Y, 44), .075, 'Copper')
    for a in (-62, 242, 0, 60, 120, 180):
        d = V((cos(radians(a)), sin(radians(a)), 0))
        kit.box('Coil holder', c + d * 2.10 + Z * 1.72, (.24, .20, 1.0), 'Accent' if a in (-62, 242) else 'Graphite', .04, (d, Z.cross(d), Z))
    # Open climbs carry quartz and coke up to the shoulder, one from each inlet.
    for y, mats in ((-2.55, ('White_Ore', 'Clean')), (1.45, ('Coal', 'Coal'))):
        a, b = V((-2.95, y + (.0 if y < 0 else -.0), 1.30)), V((-.92, MID + (y - MID) * .40, 4.22))
        climb(a, b, .86, lambda q, m=mats: lumps(q, m), 7, 34, 'climb' + mats[0])
        e = (b - a).normalized()
        side = Z.cross(e).normalized()
        kit.box('Charge hood', b + Z * .16, (1.20, .84, .80), 'Ceramic', .08, (side, side.cross(Z), Z))
        kit.box('Charge band', b + Z * .02 - e * .30, (1.24, .10, .64), 'Accent', .02, (side, side.cross(Z), Z))
        m = a.lerp(b, .55)
        socle(m, .42, .20, 2, .10)
        bar('Climb leg', (m.x, m.y, G + .1), m - Z * .30, .22, .30, 'Ceramic', .03)
        kit.box('Climb insulator', (m.x, m.y, m.z - .55), (.30, .38, .12), 'Accent', .02)
    # Cutter and lift behind: the crystal comes down in slices.
    x = 1.62
    socle((x, .55), .40, .18, 2, .08)
    mast = rib([(x, .62, G + .1), (x, .62, 9.5)], (.40, .30), (.34, .26), X, (.10, .32, .54, .76), (1, 4))
    bar('Crown arm', (c.x + .8, c.y + .45, 9.86), (x, .62, 9.76), .30, .36, 'Ceramic', .05)
    kit.box('Mast head', (x, .62, 9.72), (.50, .46, .34), 'Accent', .05)
    kit.box('Lift rail', (x + .22, .62, 5.4), (.05, .12, 8.0), 'Machined_Steel', .006)

    def slice_(q):
        q = V(q)
        lathe('Slice', q, Z, [(0, .28), (.02, .31), (.40, .31), (.42, .28)], 'Silicon', 32)

    def carriage():
        q = V((x + .60, .62, 9.0))
        kit.box('Carriage', q - X * .30, (.18, .50, .60), 'Accent', .04)
        for s in (-1, 1):
            kit.box('Carriage fork', q + Y * s * .24 - Z * .18, (.60, .07, .09), 'Machined_Steel', .012)
        slice_(q - Z * .13)
    bewegung.add(made(carriage), (x + .3, .62, 9.0), Z, there_and_back((0, 0, -7.45), out=.42, hold=.52, back=.94))
    table(.62, 2.86, 1.45, .80)
    flow(slice_, (.42, 1.45, 1.29), (.80, 0, 0), 4, (.54, .80))
    kit.box('Slice gate', (.36, 1.45, 1.52), (.60, .92, .78), 'Graphite', .05)
    panel((.36, 1.45, 1.92), .54, .86, X, Y, 'Ceramic', cut=.08)
    # Transformer pylon.
    hx, hy, hz = p['head']
    socle((hx, hy), .62, .22, 2, .12)
    rib([(hx, hy, G + .1), (hx, hy, hz - .02)], (.92, .70), (.86, .92), X, (.42, .74), (2,))
    g.line_head(*p['head'])
    for k in (-1, 0, 1):
        cable('Power lead', [(hx + k * .16, hy - .40, 4.7), (hx + k * .16, hy - .75, 4.2), (c.x + .85 + k * .12, 1.40, 2.6), (c.x + .95 + k * .10, 1.28, 2.05)], .045, 'Copper')
    hatch((hx, hy - .43, G + 1.12), -Y, .56, 1.5)
    cabinet(2.95, -2.7, .80, .62, 1.35, z=G)
    display((2.95, -3.05, 1.85), .50, .36)


# ---------------------------------------------------------------- wafer station: discs on a column, each cuts and polishes on its floor
def wafer():
    """The crystal stands in the middle of the tower. Every disc is a saw round it: the cut wafers ride round on the disc and go down the lift in cassettes."""
    p = PORTS['Wafer']
    item_ports(p)
    c = V((.10, MID, 0))
    socle(c, 1.55, .40, 3, .18, 15)
    lathe('Column foot', c + Z * (G + .34), Z, [(0, 1.22), (.08, 1.30), (.34, 1.30), (.44, 1.12), (.62, .92)], 'Graphite', 60)
    lathe('Foot light', c + Z * (G + .60), Z, [(0, 1.315), (.04, 1.315)], 'Cyan', 60)
    floors = [(2.05, 2.40, 20), (3.35, 2.66, 200), (4.65, 2.46, 95), (5.95, 2.10, 300)]
    lathe('Column', c + Z * 1.4, Z, [(0, .50), (4.75, .50)], 'Graphite', 40)
    for z in (2.72, 4.02, 5.32):
        lathe('Column ring', c + Z * z, Z, [(0, .50), (.01, .56), (.16, .56), (.17, .50)], 'Ceramic', 40)

    def ingot():                               # the crystal turns in the saw ring on the top floor
        lathe('Crystal', c + Z * 6.16, Z, [(0, .54), (1.32, .55), (1.62, .40), (1.74, .16), (1.95, .10)], 'Silicon', 44)
        for k in range(4):
            a = k * tau / 4
            d = V((cos(a), sin(a), 0))
            kit.box('Growth line', c + d * .55 + Z * 6.80, (.05, .07, 1.26), 'Chrome', .01, (d, Z.cross(d), Z))
    spin(made(ingot), c + Z * 6.5, Z, 50)
    lathe('Saw ring', c + Z * 6.10, Z, [(0, .60), (.02, .92), (.26, .96), (.30, .90), (.32, .62)], 'Accent', 56)
    lathe('Saw light', c + Z * 6.36, Z, [(0, .935), (.05, .925)], 'Cyan', 56)
    # Spine behind: carries the discs through red insulators.
    spine = rib(curve([(c.x, 2.35, G + .1), (c.x, 2.62, 3.0), (c.x, 2.30, 5.6), (c.x, 1.05, 7.95), (c.x, MID + .25, 8.48)]), (.74, .46), (.62, .44), X, (.16, .36, .56, .76), (1, 4))
    socle((c.x, 2.45), .58, .30, 3, .10)
    strip(spine, .06, .94, .0, lambda s: -(.62 + (.44 - .62) * s) / 2 - .008)
    lathe('Crystal chuck', c + Z * 7.92, Z, [(0, .22), (.05, .44), (.30, .50), (.42, .50), (.56, .30), (.66, .26)], 'Accent', 44)
    servo((c.x, c.y, 8.56), .30, .5)
    for i, (z, R, open_) in enumerate(floors):
        # Fixed saw housing: open ring, thin at the rim.
        a0, a1 = open_ + 13, open_ + 347
        n = 54
        prof = [(R * .30, -.10), (R - .26, -.10), (R - .02, .0), (R, .06), (R - .02, .11), (R - .20, .14), (R * .30, .14)]
        verts, faces = [], []
        for k in range(n + 1):
            a = radians(a0 + (a1 - a0) * k / n)
            verts += [c + V((cos(a) * r, sin(a) * r, z + h)) for r, h in prof]
        m = len(prof)
        faces = [(k * m + j, k * m + (j + 1) % m, (k + 1) * m + (j + 1) % m, (k + 1) * m + j) for k in range(n) for j in range(m)]
        faces += [tuple(range(m))[::-1], tuple(n * m + j for j in range(m))]
        kit.mesh('Disc', verts, faces, 'Ceramic')
        lathe('Disc hub', c + Z * (z - .20), Z, [(0, .52), (.06, .70), (.34, .70), (.42, .50)], 'Graphite', 48)
        for a in (a0, a1):
            d = V((cos(radians(a)), sin(radians(a)), 0))
            kit.box('Disc insulator', c + d * R * .64 + Z * (z + .02), (R * .70, .10, .30), 'Accent', .03, (d, Z.cross(d), Z))
        path = arc_points(c + Z * (z + .055), R + .006, a0 + 3, a1 - 3, X, Y, 60)
        loft('Rim light', Line(path, Z), 0, 1, lambda s: (.026, .016), 'Cyan', .2, 0, 0, 12)
        # Arms to the spine.
        k = min(range(200), key=lambda q: abs(spine(q / 199)[0].z - z))
        b = spine(k / 199)[0]
        if b.y > c.y + R * .8:
            bar('Disc arm', (c.x, c.y + R * .82, z), (c.x, b.y - .16, z), .46, .22, 'Graphite', .03)
            kit.box('Arm insulator', (c.x, (c.y + R + b.y - .2) / 2, z), (.54, .16, .30), 'Accent', .03)
        # The turning floor with its wafers.

        def floor():
            r1 = R - .24
            lathe('Turning floor', c + Z * (z + .145), Z, [(0, r1), (.025, r1), (.03, r1 - .03)], 'Graphite', 64)
            count = 8 if R > 2.5 else 7 if R > 2.2 else 6
            for j in range(count):
                a = (j + .5) * tau / count
                d = V((cos(a), sin(a), 0))
                kit.box('Floor spoke', c + d * (r1 * .62) + Z * (z + .178), (r1 * .66, .07, .02), 'Accent', 0, (d, Z.cross(d), Z))
            for j in range(count):
                a = j * tau / count
                d = V((cos(a), sin(a), 0))
                q = c + d * (r1 - .56) + Z * (z + .175)
                lathe('Chuck', q, Z, [(0, .40), (.06, .46), (.09, .46)], 'Black_Iron', 28)
                lathe('Wafer', q + Z * .10, Z, [(0, .54), (.022, .54)], ('Wafer_Gold', 'Wafer_Violet', 'Wafer_Blue', 'Silicon')[i], 36)
                for k in (-1, 0, 1):           # the lines between the chips
                    kit.box('Chip line', q + Z * .124 + d * k * .22, (.012, .98 - abs(k) * .14, .004), 'Black_Iron', 0, (d, Z.cross(d), Z))
        spin(made(floor), c + Z * z, Z, (110, 140, 90, 120)[i], (1, -1)[i % 2])
        # Hoods over the wafers: grinding, etching, washing; the light under each tells which.
        S.li.C = c
        for k, mat in enumerate((('Amber', 'Pool'), ('Pool', 'Status'), ('Amber', 'Cyan'), ('Cyan',))[i]):
            a = open_ + 90 + (110 + k * 125)
            h0, h1 = z + .36, z + .74
            S.li.arc('Hood', R - 1.36, R - .10, h0, h1, a - 21, a + 21, 'Ceramic', .02)
            S.li.arc('Hood core', R - 1.30, R - .14, h0 - .05, h0 + .02, a - 19, a + 19, 'Graphite', 0)
            S.li.arc('Hood light', R - 1.20, R - .22, h0 - .07, h0 - .045, a - 16, a + 16, mat, 0)
            S.li.arc('Hood lamp', R - .10, R - .085, h0 + .12, h0 + .24, a - 13, a + 13, mat, 0)
            for q in (-17, 17):
                d = V((cos(radians(a + q - 90)), sin(radians(a + q - 90)), 0))
                kit.box('Hood post', c + d * (R - .12) + Z * (z + .24), (.12, .12, .34), 'Accent', .015, (d, Z.cross(d), Z))
    # Crystals come in lying and are set upright into the column.
    table(-2.9, -1.35, -2.55, .84)

    def lying(q):
        q = V(q)
        lathe('Crystal', q - Y * .34 + Z * .23, Y, [(0, .05), (.10, .20), (.56, .20), (.66, .08)], 'Silicon', 32)
    flow(lying, (-3.25, -2.55, 1.29), (.60, 0, 0), 3, (.10, .45))
    robot((-.55, -3.05, G + .02), (-1.45, -2.60, 1.72), 'grip', 1.0, .95, .95)
    # Rare earth is ground into the polishing slurry.
    table(-2.9, -2.25, 1.45, .72)
    heap((-2.58, 1.45, 1.36), .07, ('Bauxite', 'Ore_Slate'), 24, (.22, .22, .02))
    socle((-1.62, 1.62), .62, .20, 2, .1)
    glass_tank(-1.62, 1.62, .50, G + .30, 2.90, 'Teal', .70, True, False)
    run('Slurry line', [(-1.62, 1.62, 2.95), (-1.62, 1.62, 3.30), (-1.62, 2.55, 3.30), (c.x - .45, 2.72, 3.30), (c.x - .45, 2.50, 5.4)], .065, 'Teal', ends=(False, True))
    # Cassette lift down to the outlet.
    x, y = 2.55, .62
    mast = rib([(x, y - .25, G + .1), (x, y - .25, 6.9)], (.34, .26), (.32, .24), X, (.14, .46, .78), (1, 3))
    socle((x, y - .25), .40, .18, 2, .08)

    def cage():
        q = V((x, y + .22, 5.60))
        kit.box('Lift shoe', q - Y * .24, (.50, .12, .52), 'Accent', .03)
        kit.box('Lift floor', q - Z * .24, (.56, .52, .06), 'Graphite', .012)
        cassette(q - Z * .20, 6)
    bewegung.add(made(cage), (x, y, 5.6), Z, eased((0, 0, 0, 0, 0), (.08, 0, 0, 0, 0), (.42, 0, 0, -4.10, 0), (.55, 0, 0, -4.10, 0), (.90, 0, 0, 0, 0), (1, 0, 0, 0, 0)))
    table(1.0, 2.86, 1.45, .74)
    flow(lambda q: cassette(q, 6), (.86, 1.45, 1.29), (.66, 0, 0), 4, (.55, .85))
    kit.box('Pack station', (.80, 1.45, 1.55), (.62, .92, .90), 'Graphite', .05)
    for n in (Y, -Y):
        window(V((.80, 1.45, 1.62)) + n * .46, .36, .40, 'Pool', n)
    panel((.80, 1.45, 2.00), .56, .86, X, Y, 'Ceramic', cut=.08)
    head_cabinet(p)
    display((3.0, -3.40, 1.6), .5, .4)
    kit.box('Desk', (3.0, -3.1, G + .42), (.62, .56, .84), 'Graphite', .05)


PARTS = {'Montage': assembler, 'Elektronik': electronics, 'Siliziumofen': silicon_furnace, 'Wafer': wafer}
