"""Silicon furnace, wafer station, semiconductor fab, circuit board line and electronics assembler. Conventions: ../teile.py."""
import sys
from math import cos, sin, radians, tau
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent)]
import teile as T
from teile import *

finishes = T.finishes
PORTS = {
    'Siliziumofen': dict(n=2, h=6.0, items=[(0, 0, 2, 'quartz'), (1, 0, 2, 'coke')], out=[1], head=(1.2, 2.95, 5.35)),
    'Wafer': dict(n=2, h=4.0, items=[(0, 0, 2, 'silicon'), (1, 0, 2, 'earth')], out=[1], head=(-.4, 2.95, 2.75)),
    'Halbleiter': dict(n=2, h=5.0, items=[(0, 0, 2, 'wafer')], out=[1], pipes=[(1, 2, None, 0)], head=(2.2, 2.5, 4.31)),
    'Leiterplatten': dict(n=2, h=4.2, items=[(0, 0, 2, 'plastic'), (1, 0, 2, 'chip'), (0, 0, 3, 'wire')], out=[1], head=(-.6, 3.0, 2.75)),
    'Elektronik': dict(n=2, h=5.0, items=[(0, 0, 2, 'pcb'), (1, 0, 2, 'chip'), (0, 0, 3, 'crate')], out=[1], head=(-.4, 3.0, 3.15)),
}


def silicon_furnace():
    """Three electrodes melt quartz and coke in a covered pot; silicon runs into moulds towards the outlet."""
    p = PORTS['Siliziumofen']
    deck(2)
    item_ports(p)
    c = V((.05, -.45, 0))
    li.C = c
    lathe('Pot foot', c + Z * .69, Z, [(0, 1.45), (.10, 1.50), (.20, 1.50), (.24, 1.36), (.50, 1.36)], 'Graphite', 72)
    lathe('Pot', c + Z * 1.1, Z, [(0, 1.44), (.96, 1.44)], 'Graphite', 72)
    for i in range(12):
        if i not in (3,):                                  # tap hole on the right
            li.arc('Pot cover', 1.44, 1.50, 1.16, 2.02, i * 30 - 13.6, i * 30 + 13.6, 'Shell')
    lathe('Glow gap', c + Z * 2.08, Z, [(0, 1.41), (.13, 1.41)], 'Furnace_Orange', 72)
    li.hoop('Pot ring', 1.36, 1.56, 2.27, .13, 'Accent')
    lathe('Lid', c + Z * 2.32, Z, [(0, 1.44), (.10, 1.44), (.34, 1.02), (.44, .95), (.46, .60)], 'Shell', 72)
    for i in range(3):
        d = V((cos(i * tau / 3 + .52), sin(i * tau / 3 + .52), 0))
        e = c + d * .60
        lathe('Electrode seal', e + Z * 2.60, Z, [(0, .34), (.20, .34), (.26, .26)], 'Copper', 36)
        kit.cyl('Electrode', e + Z * 2.5, e + Z * 5.0, .19, 'Black_Iron', sides=32)
        kit.box('Electrode clamp', e + Z * 3.75, (.58, .58, .26), 'Accent', .05, (d, Z.cross(d), Z))
        kit.box('Clamp jaw', e + d * .38 + Z * 3.75, (.30, .30, .20), 'Copper', .02, (d, Z.cross(d), Z))
        cable('Electrode lead', [e + d * .50 + Z * 3.75, e + d * .85 + Z * 3.5, V((e.x * .5 + .5, 2.3, 3.9 + i * .1)), V((.75 + i * .45, 2.6, 4.2))], .055, 'Copper')
    hall((-1.75, 1.85), (-2.35, 2.35), 5.10, 'SILICON FURNACE 19', lambda i, j: 'Shell' if j == 2 else None, (2, 3), .20)
    pod((.95, 2.95, 4.62), (1.9, .80, 1.30), ((Y, 2, 1), (X, 1, 1), (-X, 1, 1), (-Y, 2, 1), (Z, 2, 1)))
    for x in (.25, 1.65):
        post(x, 2.95, F, 3.95, .2)
    g.line_head(*p['head'])
    # Bucket lifts from both inlets.
    for y, m in ((-2.55, 'White_Ore'), (1.45, 'Coal')):
        kit.box('Lift foot', (-2.62, y, 1.42), (.62, .86, 1.10), 'Graphite', .04)
        machine(-2.62, y, .56, .62, 3.0, cols=1, rows=3)
        window((-2.62, y - .35, 2.4), .24, 1.2, m)
        bar('Charge chute', (-2.45, y, 3.62), (-.68, -.55 + (y + .55) * .22, 2.72), .34, .26, 'Shell', .025)
    # Tap, runner, mould table.
    two.launder((1.45, -.45, 1.62), (2.55, -.45, 1.52), ('Furnace_Yellow', 'Furnace_Orange'))
    lathe('Ladle turntable', (2.75, -.45, F), Z, [(0, .52), (.10, .55), (.30, .50), (.36, .56), (.44, .56)], 'Graphite', 48)
    for i in range(4):
        d = V((cos(i * tau / 4 + .4), sin(i * tau / 4 + .4), 0))
        kit.box('Mould', V((2.75, -.45, 1.23)) + d * .34, (.30, .26, .18), 'Black_Iron', .02, (d, Z.cross(d), Z))
        kit.box('Mould fill', V((2.75, -.45, 1.322)) + d * .34, (.24, .20, .02), 'Furnace_Orange' if i < 2 else 'Silicon', 0, (d, Z.cross(d), Z))
    # Pusher, cross conveyor and turntable carry the cooled blocks to the outlet.
    kit.box('Pusher', (2.75, -1.16, 1.30), (.34, .46, .24), 'Accent', .03)
    kit.box('Pusher foot', (2.75, -1.20, .94), (.26, .30, .50), 'Graphite', .02)
    tabley(2.36, .12, 1.04, .62)
    turn(2.36, 1.45, .82)
    for yy in (.34, .82, 1.45):
        kit.box('Silicon block', (2.36, yy, 1.42), (.46, .30, .22), 'Silicon', .03)
    machine(2.75, -2.75, .9, .7, 1.05, cols=1)
    display((2.75, -3.17, 1.45), .55, .36)
    mast_light(-1.75, 2.35, 5.3, .7)


def wafer():
    """A crystal is cut by a wire saw, the discs are polished and leave in cassettes."""
    p = PORTS['Wafer']
    deck(2)
    item_ports(p)
    hall((-3.3, 0, 3.3), (-3.3, 2.4), 3.85, 'WAFER STATION 20', lambda i, j: 'Shell' if j == 1 else 'Glass', (4, 2), .24)
    wall((3.3, 2.54), (-3.3, 2.54), .9, 3.6, 4, 2)
    # Crystal store behind the front inlet.
    table(-2.9, -1.5, -2.55, .80)
    for i in range(2):
        a = V((-2.62 + i * .55, -2.86, 1.52))
        lathe('Crystal', a, Y, [(0, .05), (.10, .20), (.56, .20), (.62, .12)], 'Silicon', 40)
    # Wire saw in a glass cabinet.
    machine(-.55, -1.9, 1.7, 1.5, .55, cols=2)
    for sx in (-1, 1):
        for sy in (-1, 1):
            bar('Saw post', (-.55 + sx * .78, -1.9 + sy * .68, 1.25), (-.55 + sx * .78, -1.9 + sy * .68, 2.65), .09, .09, 'Graphite', .012)
    kit.box('Saw head', (-.55, -1.9, 2.78), (1.76, 1.56, .28), 'Shell', .05)
    kit.box('Saw head band', (-.55, -1.9, 2.66), (1.78, 1.58, .05), 'Accent', .01)
    for y in (-2.60, -1.20):
        kit.box('Saw glass', (-.55, y, 1.95), (1.50, .015, 1.32), 'Glass', 0)
    a = V((-1.10, -1.9, 1.66))
    lathe('Crystal in work', a, X, [(0, .10), (.06, .27), (1.02, .27), (1.08, .20)], 'Silicon', 48)
    for z in (1.42, 2.16):
        for y in (-2.28, -1.52):
            lathe('Wire roll', (-1.12, y, z), X, [(0, .10), (.04, .12), (1.10, .12), (1.14, .10)], 'Chrome', 28)
    for i in range(16):
        x = -1.03 + i * .064
        for y in (-2.40, -1.40):
            kit.cyl('Saw wire', (x, y, 1.42), (x, y, 2.16), .0045, 'Copper', sides=5, bevel=0)
        kit.cyl('Saw wire', (x, -2.28, 2.28), (x, -1.52, 2.28), .0045, 'Copper', sides=5, bevel=0)
    kit.box('Saw light', (-.55, -2.52, 2.60), (1.3, .03, .03), 'Cyan', 0)
    # Polishing carousel.
    c = V((1.75, -1.85, 0))
    lathe('Polisher foot', c + Z * .69, Z, [(0, 1.06), (.06, 1.10), (.36, 1.10), (.42, 1.0)], 'Shell', 72)
    lathe('Polisher light', c + Z * 1.10, Z, [(0, 1.02), (.025, 1.02)], 'Cyan', 72)
    lathe('Polishing plate', c + Z * 1.13, Z, [(0, 1.04), (.10, 1.04), (.11, 1.02)], 'Clean', 72)
    lathe('Carousel post', c + Z * 1.2, Z, [(0, .16), (1.25, .16)], 'Chrome', 32)
    lathe('Carousel hub', c + Z * 2.35, Z, [(0, .30), (.05, .36), (.30, .36), (.38, .24)], 'Shell', 44)
    for i in range(4):
        d = V((cos(i * tau / 4 + .6), sin(i * tau / 4 + .6), 0))
        bar('Carousel arm', c + d * .2 + Z * 2.5, c + d * .80 + Z * 2.5, .20, .18, 'Shell', .03, Z.cross(d))
        kit.cyl('Spindle', c + d * .64 + Z * 1.42, c + d * .64 + Z * 2.42, .055, 'Chrome', sides=18)
        lathe('Spindle motor', c + d * .64 + Z * 1.95, Z, [(0, .12), (.04, .16), (.36, .16), (.40, .12)], 'Graphite', 28)
        lathe('Polishing head', c + d * .64 + Z * 1.28, Z, [(0, .30), (.09, .30), (.15, .20)], 'Accent', 40)
        lathe('Wafer', c + d * .64 + Z * 1.255, Z, [(0, .31), (.012, .31)], 'Silicon', 44)
    # Rare earth becomes the polishing slurry, it never touches the wafer line.
    table(-2.9, -2.32, 1.45, .72)
    heap((-2.62, 1.45, 1.36), .07, ('Bauxite', 'Ore_Slate'), 24, (.22, .22, .02))
    machine(-1.62, 1.45, 1.30, 1.10, 1.05, cols=2)
    glass_tank(-1.62, 1.45, .42, 2.0, 2.95, 'Teal', .65, False, False)
    run('Slurry line', [(-1.62, .92, 1.45), (-1.62, .62, 1.45), (-1.62, .62, 3.35), (c.x, .62, 3.35), (c.x, c.y, 3.35), (c.x, c.y, 2.7)], .06, 'Teal', ends=(True, False))
    # Discs go from the saw to the polisher and on through the washing tunnel into cassettes.
    robot((-2.15, -1.42, F), (-1.80, -2.35, 1.80), 'grip', .85, .66, .66)
    table(.32, .66, -1.90, .62)
    lathe('Wafer', (.49, -1.90, 1.292), Z, [(0, .24), (.012, .24)], 'Silicon', 44)
    robot((.35, .22, F), (1.12, -.92, 1.30), 'grip', .90, .86, .86)
    table(-.75, 2.9, 1.45, .72)
    for x in (-.45, .02):
        lathe('Wafer', (x, 1.45, 1.292), Z, [(0, .24), (.012, .24)], 'Silicon', 44)
    machine(.95, 1.45, 1.30, 1.10, .95, z=1.32, cols=2)
    window((.95, .86, 1.80), .95, .44, 'Pool')
    for x in (1.92, 2.52):
        cassette((x, 1.45, 1.30))
    cabinet(-.4, 2.98, 1.7, .56, 2.05)
    g.line_head(*p['head'])
    display((3.0, -3.48, 1.6), .34, .5)


def fab():
    """Clean room: a robot in the hexagonal vacuum chamber serves etching chambers under yellow light."""
    p = PORTS['Halbleiter']
    deck(2)
    item_ports(p)
    x0, x1, y0, y1, z0, z1 = -2.75, 2.75, -3.2, 3.2, .85, 3.75
    kit.box('Clean floor', (0, 0, .80), (5.5, 6.4, .10), 'Clean', .01)
    for x in (x0, x1):
        for y in (y0, y1):
            kit.box('Corner post', (x, y, (z0 + z1) / 2), (.22, .22, z1 - z0), 'Graphite', .03)
    wall((x0 + .1, y0), (x1 - .1, y0), z0, z1 - .1, 4, 1, lambda i, j: 'Glass')
    wall((x1, y0 + .1), (x1, y1 - .1), z0, z1 - .1, 5, 3, lambda i, j: None if (i == 3 and j < 2) else 'Glass' if i < 2 and j else 'Clean')
    wall((x1 - .1, y1), (x0 + .1, y1), z0, z1 - .1, 5, 3, lambda i, j: 'Clean')
    wall((x0, y1 - .1), (x0, y0 + .1), z0, z1 - .1, 5, 3, lambda i, j: None if i == 4 and j < 2 else 'Clean')
    pod((0, 0, z1 + .16), (5.75, 6.65, .48), ((-Y, 1, 1), (Y, 4, 1), (X, 4, 1), (-X, 4, 1), (Z, 4, 4)))
    kit.plate('Accent stripe', (0, y0 - .165, z1 + .02), kit.cutrect(3.2, .036, .004), .012, 'Accent', X, Z, .002)
    base.label('SEMICONDUCTOR FAB 21', (0, y0 - .1635, z1 + .20), .235, X, Z, 'Black_Iron')
    for i in range(3):
        for j in range(2):
            kit.box('Filter unit', (-1.75 + i * 1.45, -1.9 + j * 1.75, z1 + .55), (1.2, 1.4, .26), 'Shell', .04)
            fan((-1.75 + i * 1.45, -1.9 + j * 1.75, z1 + .69), Z, .42)
    for i in range(4):
        kit.box('Yellow light', (-1.95 + i * 1.3, -.6, z1 - .13), (.16, 4.2, .04), 'Amber', 0)
    # Cluster tool.
    c = V((-.05, -.75, 0))
    hexa = [(.86 * cos(i * tau / 6), .86 * sin(i * tau / 6)) for i in range(6)]
    kit.plate('Transfer chamber', c + Z * 1.40, hexa, .95, 'Shell', X, Y, .05)
    kit.plate('Chamber lid', c + Z * 1.93, [(a * .88, b * .88) for a, b in hexa], .06, 'Glass', X, Y, 0)
    kit.plate('Chamber well', c + Z * 1.89, [(a * .86, b * .86) for a, b in hexa], .02, 'Black_Iron', X, Y, 0)
    lathe('Transfer hub', c + Z * 1.89, Z, [(0, .13), (.03, .13)], 'Chrome', 24)
    bar('Transfer arm', c + Z * 1.91, c + V((.5, -.25, 1.91)), .10, .02, 'Chrome', 0, Z)
    lathe('Wafer', c + V((.55, -.28, 1.905)), Z, [(0, .19), (.01, .19)], 'Silicon', 36)
    for i in range(6):
        a = i * tau / 6 + tau / 12
        d = V((cos(a), sin(a), 0))
        if i == 4:
            continue                                        # loading side in front
        q = c + d * 1.32
        lathe('Process chamber', q + Z * .85, Z, [(0, .36), (.05, .42), (.75, .42), (.80, .38)], 'Clean', 44)
        lathe('Plasma window', q + Z * 1.64, Z, [(0, .36), (.14, .36)], 'Core' if i % 2 else 'Grow', 40)
        lathe('Chamber head', q + Z * 1.78, Z, [(0, .42), (.05, .43), (.22, .43), (.30, .30), (.52, .28), (.56, .18)], 'Shell', 44)
        run('Gas line', [q + Z * 2.3, q + Z * 2.75, q + d * .15 + Z * 3.6], .045, 'Chrome', ends=(False, False))
        bar('Gate', c + d * .70 + Z * 1.45, c + d * .98 + Z * 1.45, .44, .34, 'Graphite', .03, Z.cross(d))
    # Cassettes ride along the front, pass the load ports, then inspection on the right and leave behind.
    table(-2.85, 1.95, -2.78, .56)
    machine(-.05, -2.10, 1.9, .50, .62, z=.85, cols=3)
    bar('Load lock', (-.05, -1.90, 1.45), (-.05, -1.45, 1.45), .50, .36, 'Graphite', .03, X)
    for x in (-.65, -.05, .55):
        cassette((x, -2.10, 1.48), 6)
    for x in (-2.35, -1.70, 1.45):
        cassette((x, -2.78, 1.29), 6)
    kit.box('Handler rail', (-.05, -2.44, 3.30), (3.6, .14, .14), 'Machined_Steel', .012)
    for x in (-1.6, 1.5):
        kit.box('Handler hanger', (x, -2.44, 3.52), (.10, .10, .34), 'Graphite', .01)
    kit.box('Handler', (.95, -2.44, 3.14), (.34, .30, .22), 'Accent', .03)
    kit.box('Handler mast', (.95, -2.44, 2.55), (.10, .10, 1.0), 'Shell', .015)
    kit.box('Handler grip', (.95, -2.44, 2.05), (.36, .50, .06), 'Graphite', .01)
    machine(-2.12, -1.68, .86, 1.0, 1.85, z=.85, cols=1, rows=2)
    window((-2.12, -2.22, 2.15), .44, .52, 'Amber')
    turn(2.28, -2.78, .66)
    tabley(2.28, -2.44, 1.03, .56)
    turn(2.32, 1.45, .84)
    machine(2.28, -1.15, .86, 1.0, 1.15, z=1.36, cols=1)
    window((2.28, -1.69, 2.05), .46, .46, 'Pool')
    for yy in (.05, 1.45):
        cassette((2.30, yy, 1.30), 6)
    pipe_in(2, 1, 'Acid', (-2.4, 1.45, PORT), (-2.4, 1.45, 1.7), (-2.1, 1.45, 1.7), end=False, r=.16)
    machine(-1.6, 1.6, 1.3, 1.1, 2.2, z=.85, cols=2, rows=2)
    run('Acid feed', [(-1.6, 1.10, 2.72), (-1.6, .55, 2.72), (-1.19, -.05, 2.72), (-1.19, -.09, 2.25)], .07, 'Acid', ends=(True, False))
    for x in (-2.0, -1.0):
        run('Exhaust', [(x, 2.3, 4.1), (x, 2.3, 4.85), (x, 3.3, 4.85), (x, 3.45, 3.0)], .20, ends=(False, False))
    g.line_head(*p['head'])
    mast_light(-2.6, 3.0, 4.15, .7)


def pcb_line():
    """Printing, placing under a gantry with reels, reflow oven, transfer to the outlet."""
    p = PORTS['Leiterplatten']
    deck(2)
    item_ports(p)
    y = -1.75
    # Plastic turns into the printer, copper wire is drawn in from the front inlet.
    turn(-2.45, -2.55, .84)
    tabley(-2.45, -2.13, -1.50, .62)
    tray((-2.45, -2.55, 1.29), 'Pellet')
    tray((-2.45, -1.86, 1.29), 'Pellet')
    tabley(-1.45, -2.90, -2.22, .62)
    lathe('Wire coil', (-1.68, -2.56, 1.54), X, [(0, .24), (.03, .24), (.03, .18), (.43, .18), (.43, .24), (.46, .24)], 'Copper', 32)
    for i in range(3):
        cable('Copper feed', [(-1.55 + i * .10, -2.40, 1.58), (-1.62 + i * .08, -1.90, 1.95), (-1.80, -1.45 + i * .10, 2.02), (-1.99, -1.25 + i * .12, 1.96)], .012, 'Copper')
    machine(-2.45, -.75, 1.0, 1.5, 1.15, cols=1)
    kit.box('Printer hood', (-2.45, -.75, 2.05), (.96, 1.46, .36), 'Glass', 0)
    kit.box('Printer head', (-2.45, -.55, 1.98), (.90, .20, .12), 'Accent', .02)
    board((-2.45, -.85, 1.92), 'pcb', .55, .70)
    y += 1.0
    table(-1.95, 2.02, y, .62)
    for x, k in ((-1.82, 'none'), (-.75, 'pcb'), (.10, 'pcb')):
        board((x, y, 1.31), k, .40, .50)
    # Placer: two gantries over the belt, component reels in front.
    p0 = -.75
    machine(p0, y, 2.0, 1.45, .42, z=.72, cols=3, top=False)
    for x in (p0 - .87, p0 + .87):
        for s in (-1, 1):
            post(x, y + s * .72, F, 2.55, .15)
    kit.box('Placer roof', (p0, y, 2.72), (2.1, 1.75, .26), 'Shell', .05)
    kit.box('Placer band', (p0, y, 2.60), (2.12, 1.77, .05), 'Accent', .01)
    for x, s in ((p0 - .5, -1), (p0 + .5, 1)):
        kit.box('Placer beam', (x, y, 2.20), (.16, 1.40, .18), 'Graphite', .02)
        kit.box('Placing head', (x, y + .12 * s, 1.98), (.34, .30, .36), 'Shell', .04)
        for k in range(4):
            kit.cyl('Nozzle', (x - .11 + k * .073, y + .12 * s, 1.52), (x - .11 + k * .073, y + .12 * s, 1.82), .016, 'Chrome', sides=10, bevel=0)
    for s in (-1, 1):
        kit.box('Hood glass', (p0, y + s * .72, 2.30), (1.55, .012, .40), 'Glass', 0)
    for i in range(8):
        x = p0 - .62 + i * .19
        lathe('Reel', (x, y - 1.02, 1.62), X, [(0, .24), (.012, .24), (.012, .16), (.06, .16), (.06, .24), (.072, .24)], ('Blue', 'Clean', 'Teal')[i % 3], 32)
        kit.box('Tape', (x + .036, y - .80, 1.40), (.05, .32, .012), 'Black_Iron', 0, (X, V((0, .9, -.43)), V((0, .43, .9))))
    kit.box('Reel bank', (p0 + .10, y - 1.0, 1.10), (1.75, .55, .62), 'Graphite', .03)
    for i in range(3):
        panel((p0 - .47 + i * .57, y - 1.277, 1.08), .54, .50, X, Z)
    # Reflow oven.
    kit.box('Oven core', (1.25, y, 1.45), (2.0, 1.05, .95), 'Graphite', .04)
    for i in range(3):
        li.C = V((.63 + i * .62, y, 0))
        kit.mesh('Oven cover', [V((.63 + i * .62 + sx * .295, y + yy, zz)) for sx in (-1, 1) for yy, zz in ((-.56, 1.45), (-.56, 2.02), (-.38, 2.22), (.38, 2.22), (.56, 2.02), (.56, 1.45))],
                 [(5, 4, 3, 2, 1, 0), (6, 7, 8, 9, 10, 11)] + [(a, (a + 1) % 6, (a + 1) % 6 + 6, a + 6) for a in range(6)], 'Shell', .02)
        window((.63 + i * .62, y - .565, 1.74), .34, .24, ('Furnace_Ember', 'Furnace_Orange', 'Pool')[i])
        lathe('Oven fan', (.63 + i * .62, y, 2.22), Z, [(0, .18), (.10, .18), (.14, .12)], 'Copper', 28)
    # Round the corner, through the test gate and out.
    turn(2.42, y, .80)
    tabley(2.42, y + .40, 1.05, .62)
    turn(2.42, 1.45, .80)
    machine(2.42, .30, .96, .62, .78, z=1.36, cols=1)
    display((2.42, -.05, 1.78), .56, .38)
    for yy in (y, .86, 1.45):
        board((2.42, yy, 1.31), 'chip', .40, .50)
    # Component tower behind the rear inlet blows the chips over to the placer.
    machine(-2.2, 1.45, 1.35, 1.35, 2.35, cols=2, rows=3)
    for i in range(3):
        for k in range(2):
            kit.box('Drawer light', (-2.53 + k * .66, .735, 1.32 + i * .76), (.30, .012, .03), 'Status' if (i + k) % 3 else 'Cyan', 0)
    cable('Feed hose', [(-1.6, .85, 2.9), (-1.3, .4, 3.2), (-.95, -.1, 3.0), (-.80, -.3, 2.82)], .05, 'Rubber', True)
    machine(.45, 1.55, 1.3, .8, 1.0, cols=2)
    display((.45, 1.10, 1.45), .70, .40)
    cabinet(-.6, 3.02, 1.7, .62, 2.05)
    g.line_head(*p['head'])
    for x in (-.88, 2.9):
        post(x, -2.95, F, 3.2, .20)
    name_plate('CIRCUIT LINE 22', (.9, -2.95, 3.38), 4.1, .26, .50, .24)
    for x in (-.1, .9, 1.9):
        work_light(x, -2.95, 3.08, .5)
    mast_light(3.2, 3.0, F, 2.6)


def electronics():
    """Two robots assemble computers on a ring conveyor; the test rack behind burns them in."""
    p = PORTS['Elektronik']
    deck(2)
    item_ports(p)
    hall((-3.3, 3.3), (-3.3, 2.3), 4.55, 'ELECTRONICS 23', lambda i, j: 'Glass' if j == 0 else 'Shell', (3, 3), .24)
    c = V((.25, -.75, 0))
    lathe('Ring foot', c + Z * .69, Z, [(0, 1.55), (.06, 1.60), (.40, 1.60), (.46, 1.52)], 'Shell', 80)
    lathe('Ring light', c + Z * 1.14, Z, [(0, 1.54), (.025, 1.54)], 'Cyan', 80)
    kit.ring('Ring belt', c + Z * 1.20, g.circle(1.62, 80), g.circle(.95, 80), .07, 'Graphite', X, Y, .012)
    kit.ring('Ring rim', c + Z * 1.24, g.circle(1.66, 80), g.circle(1.60, 80), .09, 'Machined_Steel', X, Y, .008)
    lathe('Hub', c + Z * 1.15, Z, [(0, .92), (.05, .92), (.30, .55), (.34, .30)], 'Graphite', 64)
    lathe('Hub mast', c + Z * 1.45, Z, [(0, .20), (.9, .16)], 'Shell', 36)
    for i in range(4):
        d = V((cos(i * tau / 4 + .3), sin(i * tau / 4 + .3), 0))
        display(c + d * .20 + Z * 2.05, .52, .34, d)
    for i in range(8):
        a = i * tau / 8 + .2
        d = V((cos(a), sin(a), 0))
        q = c + d * 1.28 + Z * 1.24
        kit.box('Pallet', q + Z * .03, (.46, .46, .05), 'Accent', .012, (d, Z.cross(d), Z))
        if i % 4 == 0:
            board(q + Z * .07, 'chip', .32, .36)
        else:
            computer(q + Z * .06, d, i % 4)
    robot((-1.75, 1.0, F), (-.65, .10, 1.62), 'grip')
    robot((2.55, .35, F), (1.45, -.28, 1.62), 'grip')
    # Every inlet ends within reach of a robot; the right one lifts finished computers onto the outlet table.
    robot((-2.12, -1.35, F), (-1.02, -1.62, 1.62), 'grip')
    table(-2.9, -1.92, -2.55, .74)
    for x in (-2.62, -2.16):
        board((x, -2.55, 1.31), 'pcb', .38, .50)
    tabley(-1.45, -2.90, -2.36, .68)
    crate((-1.45, -2.66, 1.50), (.56, .48, .40), 'Shell', 'Graphite')
    table(-2.9, -2.28, 1.45, .74)
    board((-2.58, 1.45, 1.31), 'chip', .38, .50)
    table(1.75, 2.9, 1.45, .74)
    computer(V((2.35, 1.45, 1.29)), X, 3)
    # Burn-in rack.
    for i in range(5):
        x = -2.4 + i * 1.02
        machine(x, 2.98, .98, .60, 2.45, cols=1, rows=1)
        for k in range(6):
            kit.box('Rack slot', (x, 2.665, 1.05 + k * .34), (.78, .02, .24), 'Black_Iron', .006)
            for m in range(5):
                kit.box('Rack light', (x - .28 + m * .10, 2.650, 1.05 + k * .34), (.05, .012, .035), 'Status' if (i * 7 + k * 3 + m) % 4 else 'Cyan', 0)
    g.line_head(*p['head'])
    railing([(1.5, -3.5), (3.0, -3.5)])


def computer(c, d, state=3):
    """Colony computer: white case, dark front with light bar."""
    c, d = V(c), V(d)
    ax = (d, Z.cross(d), Z)
    kit.box('Case', c + Z * .17, (.34, .30, .34), 'Shell', .03, ax)
    if state > 1:
        kit.box('Case front', c + d * .172 + Z * .17, (.012, .24, .26), 'Black_Iron', .004, ax)
        kit.box('Case light', c + d * .180 + Z * .24, (.008, .16, .022), 'Status' if state == 3 else 'Cyan', 0, ax)


T.scene(globals(), HERE, PORTS, ['Siliziumofen', 'Wafer', 'Halbleiter', 'Leiterplatten', 'Elektronik'],
        {'Siliziumofen': silicon_furnace, 'Wafer': wafer, 'Halbleiter': fab, 'Leiterplatten': pcb_line, 'Elektronik': electronics}, None)

if __name__ == '__main__':
    g.export(sys.argv[-1], PARTS, HERE)
