"""Research lab, electric coke oven and steelworks, tied to the grid by poles and overhead lines.

Conventions and shared parts: ../gebaeude/bauten.py. The steelworks covers 2 x 2 cells (8 x 8 m)."""
import importlib.util
import sys
from contextlib import contextmanager
from math import cos, sin, radians, tau
from pathlib import Path

import bpy
from mathutils import Matrix, Vector as V

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('gebaeude_bauten', HERE.parent / 'gebaeude' / 'bauten.py')
g = importlib.util.module_from_spec(spec)
spec.loader.exec_module(g)
li, m3, base, kit, lathe, torus = g.li, g.m3, g.base, g.kit, g.lathe, g.torus
bar, panel, pod, cable, at = g.bar, g.panel, g.pod, g.cable, g.at
X, Y, Z, FEET, finishes = g.X, g.Y, g.Z, g.FEET, g.finishes


@contextmanager
def posed(m):
    """Place everything built inside with a matrix, bolts included."""
    before = set(bpy.data.objects)
    marks = {k: len(v[0]) for k, v in kit.FIXINGS.items()}
    yield
    bpy.context.view_layer.update()
    for o in set(bpy.data.objects) - before:
        o.matrix_world = m @ o.matrix_world
    for k, (verts, _) in kit.FIXINGS.items():
        for i in range(marks.get(k, 0), len(verts)):
            verts[i] = m @ verts[i]


def glow(c, size, r, mats, count=1, spread=(0, 0, 0)):
    """Loose lumps of hot or cooled material."""
    for _ in range(count):
        p = V(c) + V([r.uniform(-1, 1) * q for q in spread])
        s = size * r.uniform(.7, 1.3)
        rock = kit.rock(p, (s, s * r.uniform(.7, 1), s * r.uniform(.7, 1.1)))
        rock.data.materials[0] = kit.M[r.choice(mats)]


def name_plate(text, c, width, depth=.30, height=.40, size=.135):
    """Crosshead bearing the name of the building."""
    c = V(c)
    pod(c, (width, depth, height), ((-Y, 1, 1), (X, 1, 1), (-X, 1, 1), (Z, 2, 1), (Y, 2, 1)))
    f = c - Y * (depth / 2 + .040)
    kit.plate('Accent stripe', f - Z * height * .27, kit.cutrect(width * .84, .032, .004), .012, 'Accent', X, Z, .002)
    base.label(text, f - Y * -.0035 + Z * height * .08, size, X, Z, 'Black_Iron')


# ---------------------------------------------------------------- research lab
def rustic():
    """Fired brick, mortar and cast iron for the coke oven."""
    f = base.finish
    kit.M['Brick'] = f('Brick', (.300, .105, .052), 0.0, .86, 'plain', .005)
    kit.M['Brick_Dark'] = f('Brick_Dark', (.170, .062, .036), 0.0, .88, 'plain', .005)
    kit.M['Mortar'] = f('Mortar', (.120, .098, .078), 0.0, .95, 'plain', .006)
    kit.M['Cast_Iron'] = f('Cast_Iron', (.085, .070, .060), .45, .60, 'iron', .0030, 1.0)


def clear(name, color, alpha, glow_strength=0.0):
    """Transparent pane; with a strength it reads as a projection."""
    m = base.lamp(name, color, glow_strength)
    b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
    b.inputs['Alpha'].default_value, b.inputs['Roughness'].default_value = alpha, .06
    m.surface_render_method = 'BLENDED'
    kit.M[name] = m


CORE = V((-.08, .14, 0))


def egg(z):
    k = (z - 2.15) / (2.15 if z > 2.15 else 1.90)
    return 1.50 * (1 - k * k) ** .5


def skin(name, a0, a1, z0, z1, lo, hi, mat, bevel=.008, m=12):
    """Piece of the capsule wall between two angles (0 = front); lo = hi gives a single sheet."""
    n = max(2, round((a1 - a0) / 6))
    grid = [(a0 + (a1 - a0) * i / n, z0 + (z1 - z0) * j / m) for i in range(n + 1) for j in range(m + 1)]
    at_ = lambda a, z, o: CORE + V((sin(radians(a)) * (egg(z) + o), -cos(radians(a)) * (egg(z) + o), z))
    verts, w = [at_(a, z, hi) for a, z in grid], m + 1
    quads = [(i * w + j, i * w + w + j, i * w + w + j + 1, i * w + j + 1) for i in range(n) for j in range(m)]
    if lo == hi:
        return kit.mesh(name, verts, quads, mat, 0)
    q = len(verts)
    verts += [at_(a, z, lo) for a, z in grid]
    rim = [i * w for i in range(n)] + [n * w + j for j in range(m)] + [(n - i) * w + m for i in range(n)] + [m - j for j in range(m)]
    faces = quads + [tuple(q + k for k in reversed(f)) for f in quads]
    faces += [(b, a, q + a, q + b) for a, b in zip(rim, rim[1:] + rim[:1])]
    return kit.mesh(name, verts, faces, mat, bevel)


def lab():
    """Glass capsule between white ribs; a sample floats between two field emitters inside gimbal rings."""
    clear('Glass', (.10, .19, .21), .16)
    clear('Holo', (.03, .50, .72), .30, .9)
    clear('Field', (.10, .60, .80), .045, .8)
    for key in ('Ore_Crystal', 'Ore_Crystal_Light'):        # the sample glows in the field
        b = next(x for x in kit.M[key].node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
        b.inputs['Emission Color'].default_value, b.inputs['Emission Strength'].default_value = (.03, .42, .85, 1), 1.6
    g.chassis()
    c, r = CORE, kit.RNG
    low, top = 1.00, 4.06
    # Plinth with a continuous light joint.
    lathe('Plinth', c + Z * .69, Z, [(0, 1.30), (.05, 1.36), (.16, 1.36), (.20, 1.27), (.31, 1.24)], 'Graphite', 80)
    lathe('Light joint', c + Z * .862, Z, [(0, 1.335), (.030, 1.335)], 'Cyan', 80)
    li.C = c
    for i in range(10):
        li.arc('Plinth cover', 1.22, 1.33, .905, .985, i * 36 + 1.5, i * 36 + 34.5, 'Shell')
    lathe('Floor', c + Z * .96, Z, [(0, 1.16), (.05, 1.16)], 'Graphite', 64)
    # Closed back in petals, four ribs in front, glass between them.
    for i in range(4):
        a0, a1 = 97 + i * 41.5, 97 + (i + 1) * 41.5
        for z0, z1 in ((low, 1.78), (1.80, 2.92), (2.94, top)):
            skin('Petal', a0 + .7, a1 - .7, z0, z1, -.03, .03, 'Shell')
        skin('Petal lining', a0, a1, low, top, -.09, -.04, 'Graphite', 0)
    for i in range(3):
        skin('Light seam', 97 + (i + 1) * 41.5 - .45, 97 + (i + 1) * 41.5 + .45, 1.2, 3.9, -.03, .012, 'Cyan', 0)
    for a in (-94, -58, 22, 94):
        skin('Rib', a - 3.6, a + 3.6, low, top, -.09, .085, 'Shell', .014, 18)
        skin('Rib light', a - .7, a + .7, 1.25, 3.86, .08, .094, 'Cyan', 0, 18)
        skin('Rib foot', a - 4.6, a + 4.6, low - .02, 1.22, -.10, .11, 'Accent', .012, 3)
    skin('Capsule glass', -94, 94, low, top, -.01, -.01, 'Glass', 0, 24)
    for z in (1.62, 3.24):
        for a0, a1 in ((-90, -62), (-54, 18), (26, 90)):
            if (a0, z) != (26, 1.62):
                skin('Glass joint', a0, a1, z, z + .028, -.03, .012, 'Graphite', 0, 1)
    # Crown with field emitter pointing down.
    lathe('Crown', c + Z * 4.02, Z, [(0, .74), (.05, .78), (.14, .74), (.24, .50), (.28, .30)], 'Graphite', 64)
    lathe('Crown band', c + Z * 4.10, Z, [(0, .768), (.035, .772)], 'Accent', 64)
    lathe('Crown cap', c + Z * 4.24, Z, [(0, .47), (.05, .46), (.11, .36), (.14, .20)], 'Shell', 48)
    lathe('Crown light', c + Z * 4.205, Z, [(0, .565), (.018, .555)], 'Cyan', 64)
    lathe('Upper emitter', c + Z * 4.02, -Z, [(0, .46), (.10, .44), (.42, .16), (.50, .16), (.54, .10)], 'Shell', 48)
    torus('Emitter coil', c + Z * 3.72, Z, .29, .030, 'Copper', 40, 8)
    torus('Emitter light', c + Z * 3.52, Z, .165, .016, 'Cyan', 40, 6)
    lathe('Lower emitter', c + Z * 1.00, Z, [(0, .60), (.10, .58), (.16, .34), (.42, .20), (.50, .20), (.54, .12)], 'Shell', 48)
    torus('Emitter coil', c + Z * 1.24, Z, .325, .030, 'Copper', 40, 8)
    torus('Emitter light', c + Z * 1.50, Z, .205, .016, 'Cyan', 40, 6)
    torus('Floor light', c + Z * 1.02, Z, .92, .018, 'Cyan', 64, 6)
    # Sample held by the field, gimbal rings around it.
    kit.RNG.seed(61)
    core = c + Z * 2.50
    kit.ore_cluster(core, .33)
    for d in ((.20, .02, .10), (-.17, .10, .13), (.02, -.17, .15), (-.10, -.12, -.16), (.12, .10, -.18)):
        kit.ore_cluster(core + V(d) * 1.25, .17)
    for k in range(9):
        a = k * 2.4
        kit.ore_cluster(core + V((.50 * cos(a), .50 * sin(a), .10 * sin(k * 1.7))), .035, False)
    lathe('Field', c + Z * 1.54, Z, [(0, .10), (.50, .40), (.96, .50), (1.42, .40), (1.94, .10)], 'Field', 48)
    for q, mat, n, w in ((.64, 'Machined_Steel', (.35, -.25, .9), .022), (.76, 'Shell', (-.62, -.35, .7), .030), (.88, 'Accent', (.50, .62, .62), .022)):
        n = V(n).normalized()
        torus('Gimbal ring', core, n, q, w, mat, 72, 10)
        u, v, _ = kit.axis_frame(n)
        for s in (-1, 1):
            lathe('Gimbal drive', core + u * s * (q - .05), u * s, [(0, .045), (.02, .06), (.10, .06), (.12, .04)], 'Graphite', 20)
            kit.box('Gimbal light', core + v * s * (q + w * .6), (.09, .02, .05), 'Status', .004, (u, v, n))
    # Projected displays behind the sample, console desk in front of them.
    for a, w, h, z in ((128, .62, .56, 2.30), (180, .84, .70, 2.44), (232, .62, .56, 2.30)):
        d = V((sin(radians(a)), -cos(radians(a)), 0))
        ax = (V((d.y, -d.x, 0)), -d, Z)
        o = c + d * 1.06 + Z * z
        kit.box('Projection', o, (w, .006, h), 'Holo', 0, ax)
        for k in range(7):
            l = w * (.72, .45, .60, .30, .66, .38, .52)[(k + a) % 7]
            kit.box('Projection line', o - d * .012 + ax[0] * (w * -.42 + l / 2) + Z * (h * .36 - k * h * .12), (l, .006, .014), 'Status' if (k + a) % 5 == 0 else 'Cyan', 0, ax)
    for a in (124, 180, 236):
        d = V((sin(radians(a)), -cos(radians(a)), 0))
        ax = (V((d.y, -d.x, 0)), -d, Z)
        kit.box('Console', c + d * .98 + Z * 1.30, (.80, .22, .60), 'Shell', .03, ax)
        kit.box('Console top', c + d * .95 + Z * 1.62, (.78, .30, .035), 'Graphite', .010, ax)
        kit.box('Console light', c + d * .862 + Z * 1.50, (.62, .010, .020), 'Cyan', 0, ax)
    # Airlock on the right.
    with posed(Matrix.Translation(c) @ Matrix.Rotation(radians(62), 4, 'Z')):
        lens = lambda w, h: kit.cutrect(w, h, .24)
        kit.ring('Lock tube', (0, -1.40, 1.86), lens(1.06, 1.86), lens(.82, 1.62), .56, 'Graphite', bevel=.02)
        kit.ring('Lock collar', (0, -1.58, 1.86), lens(1.16, 1.96), lens(.84, 1.64), .16, 'Shell', bevel=.022)
        kit.ring('Lock light', (0, -1.664, 1.86), lens(.90, 1.70), lens(.85, 1.65), .012, 'Cyan', bevel=0)
        kit.plate('Lock door', (0, -1.52, 1.86), lens(.84, 1.64), .05, 'Graphite')
        for s in (-1, 1):
            panel((s * .20, -1.545, 1.52), .37, .84, X, Z, cut=.08, depth=.022)
        kit.ring('Door eye frame', (0, -1.560, 2.28), g.circle(.20, 36), g.circle(.145, 36), .035, 'Accent', bevel=.006)
        kit.plate('Door eye', (0, -1.552, 2.28), g.circle(.15, 36), .014, 'Cyan', bevel=0)
        kit.box('Lock sill', (0, -1.60, .89), (1.02, .30, .06), 'Machined_Steel', .010)
    name_plate('RESEARCH 06', (-.46, -1.40, .93), 1.42, .16, .30, .12)
    # Power and cooling module behind.
    pod((1.22, 1.22, 1.34), (.80, .84, 1.28), ((X, 1, 2), (Y, 1, 2), (-Y, 1, 2), (Z, 1, 1)))
    g.fan((1.63, 1.22, 1.66), X, .22)
    for z in (1.20, 1.55):
        cable('Field coolant', [(.90, 1.52, z), (.72, 1.60, z + .02), (.52, 1.60, z + .04), (.34, 1.46, z + .04)], .05, 'Rubber', True)
    g.line_head(*HEADS['Forschung'])


# ---------------------------------------------------------------- coke oven
def arch(half, foot, spring, n=18):
    """Outline of an arched opening as x, z pairs."""
    return [(-half, foot), (half, foot)] + [(half * cos(i * tau / 2 / n), spring + half * sin(i * tau / 2 / n)) for i in range(n + 1)]


def coker():
    """One large vaulted brick chamber in iron hoops; the raised door shows the glowing charge."""
    rustic()
    g.chassis()
    r = kit.RNG
    with at(-8):
        li.inlet()
    pod((1.16, -.55, 1.30), (.66, 1.06, 1.18), ((-Y, 1, 1), (Z, 1, 1), (Y, 1, 1)))
    g.outlet()
    g.screen((1.16, -1.122, 1.42))
    # Trough: the pushed coke falls here and cools on its way to the outlet.
    kit.box('Trough bed', (-.02, -.90, 1.00), (1.74, .66, .10), 'Cast_Iron', .015)
    kit.box('Trough front', (-.02, -1.25, 1.12), (1.76, .08, .32), 'Cast_Iron', .016)
    for i in range(9):
        kit.bolt((-.82 + i * .20, -1.292, 1.20), -Y, .026)
    kit.box('Trough band', (-.02, -1.296, 1.05), (1.60, .012, .045), 'Accent', .002)
    pod((-.02, -.92, .84), (1.60, .46, .24), ((-Y, 3, 1),), .04)
    for i in range(70):
        x = r.uniform(-.80, .80)
        hot = ('Furnace_Orange', 'Furnace_Red', 'Furnace_Ember') if x < .05 else ('Furnace_Red', 'Furnace_Ember', 'Coal') if x < .42 else ('Coal', 'Coal', 'Furnace_Ember')
        glow((x, r.uniform(-1.14, -.66), 1.12 + r.uniform(0, .10)), .080, r, hot)
    half, y0, y1, foot, spring = 1.16, .04, 1.52, .72, 2.04
    door, sill, dspring = .66, 1.22, 2.02           # opening
    vault = lambda a, q: V((q * cos(a), 0, spring + q * sin(a)))
    # Mortar body with the opening, brickwork laid onto it.
    outer, inner = arch(half, foot, spring), arch(door, sill, dspring)
    kit.ring('Front wall', (0, y0 + .10, 0), outer, inner, .20, 'Mortar', X, Z, 0)
    kit.plate('Rear wall', (0, y1 - .06, 0), outer, .12, 'Mortar', X, Z, 0)
    n = 24
    for name, q, mat, a, b in (('Vault', half - .02, 'Mortar', y0 + .02, y1 - .02),):
        ring = [(q, foot)] + [(q * cos(i * tau / 2 / n), spring + q * sin(i * tau / 2 / n)) for i in range(n + 1)] + [(-q, foot)]
        verts = [V((x, y, z)) for y in (a, b) for x, z in ring]
        m = len(ring)
        kit.mesh(name, verts, [(k, k + m, k + m + 1, k + 1) for k in range(m - 1)], mat)
    def brick(c, size, axes=(X, Y, Z)):
        kit.box('Brick', c, size, r.choice(('Brick', 'Brick', 'Brick_Dark')), .010, axes)
    def course(a, b, place, shift):
        """Fill a stretch with bricks, cut ones at the ends."""
        x = a - shift
        while x < b - .02:
            lo, hi = max(a, x), min(b, x + .25)
            if hi - lo > .05:
                place((lo + hi) / 2, hi - lo - .014)
            x += .25
    row = 0
    z = foot + .06
    while z < spring + half - .20:
        reach = half if z < spring else (half ** 2 - (z + .05 - spring) ** 2) ** .5
        hole = 0
        if z > sill - .16:
            t = max(0, z - .05 - dspring)
            hole = (max(0, (door + .21) ** 2 - t ** 2)) ** .5
        for a, b in (((-reach, -hole), (hole, reach)) if hole > 0 else ((-reach, reach),)):
            course(a, b, lambda x, w: brick((x, y0 - .012, z), (w, .06, .091)), .125 * (row % 2))
        if z < spring:
            for s in (-1, 1):
                course(y0 + .02, y1, lambda y, w: brick((s * (half + .004), y, z), (.06, w, .091)), .125 * (row % 2))
        course(-reach, reach, lambda x, w: brick((x, y1 + .004, z), (w, .05, .091)), .125 * (row % 2)) if z > 2.4 else None
        z += .105
        row += 1
    k = 34
    for i in range(k):
        a = (i + .5) * tau / 2 / k
        d, t = V((cos(a), 0, sin(a))), V((-sin(a), 0, cos(a)))
        course(y0 + .02, y1, lambda y, w: brick(vault(a, half + .004) + Y * y, (.06, w, .093), (d, Y, t)), .125 * (i % 2))
    # Voussoirs, jambs and lining of the opening.
    for i in range(15):
        a = (i + .5) * tau / 2 / 15
        d, t = V((cos(a), 0, sin(a))), V((-sin(a), 0, cos(a)))
        kit.box('Voussoir', V((0, y0 - .035, dspring)) + d * (door + .10), (.20, .13, .150), 'Brick_Dark' if i % 2 else 'Brick', .014, (d, Y, t))
    for s in (-1, 1):
        for j in range(5):
            kit.box('Jamb stone', (s * (door + .10), y0 - .035, sill + .085 + j * .162), (.20, .13, .150), 'Brick_Dark' if j % 2 else 'Brick', .014)
    kit.box('Sill plate', (0, y0 - .06, sill - .03), (1.50, .30, .07), 'Cast_Iron', .012)
    for i in range(16):
        a = (i + .5) * tau / 2 / 16
        d, t = V((cos(a), 0, sin(a))), V((-sin(a), 0, cos(a)))
        for yy in (.26, .50):
            kit.box('Lining', V((0, yy, dspring)) + d * (door + .03), (.06, .225, .122), 'Refractory_Brick' if (i + int(yy * 9)) % 3 else 'Molten_Crust', .006, (d, Y, t))
    for s in (-1, 1):
        for j in range(6):
            for yy in (.26, .50):
                kit.box('Lining', (s * (door + .03), yy, sill + .06 + j * .135), (.06, .225, .125), 'Refractory_Brick' if (j + int(yy * 9)) % 3 else 'Molten_Crust', .006)
    # Glowing charge, sliding out over the sill.
    kit.plate('Charge', (0, .62, 0), arch(door, sill - .10, dspring), .06, 'Furnace_Red', X, Z, 0)
    for i in range(190):
        t = r.random()                                      # 0 deep and high, 1 at the sill
        width = .58
        x = r.uniform(-width, width)
        zz = 1.28 + (1 - t) ** 1.2 * 1.16 * (1 - .42 * (x / width) ** 2) + r.uniform(-.03, .03)
        glow((x, .56 - .50 * t, zz), .098, r, ('Furnace_Orange', 'Furnace_Orange', 'Furnace_Red', 'Furnace_Yellow', 'Furnace_Ember') if t < .8 else ('Furnace_Red', 'Furnace_Ember', 'Furnace_Orange'))
    for i in range(36):
        t = r.random()
        glow((r.uniform(-.52, .40), -.10 - .55 * t, 1.27 - .12 * t), .082, r, ('Furnace_Orange', 'Furnace_Red', 'Furnace_Ember'))
    bar('Chute', (0, .02, 1.17), (0, -.62, 1.06), 1.30, .05, 'Cast_Iron', .008)
    # Iron hoops with turnbuckles hold the vault.
    for y in (.20, .80, 1.40):
        q, m = half + .055, 26
        verts = [vault(i * tau / 2 / m, q + o) + Y * (y + e) for i in range(m + 1) for o, e in ((0, -.075), (.045, -.075), (.045, .075), (0, .075))]
        faces = [(4 * i + a, 4 * i + (a + 1) % 4, 4 * i + 4 + (a + 1) % 4, 4 * i + 4 + a) for i in range(m) for a in range(4)]
        kit.mesh('Hoop', verts, faces + [(3, 2, 1, 0), (4 * m, 4 * m + 1, 4 * m + 2, 4 * m + 3)], 'Cast_Iron', .006)
        for i in range(1, 12):
            a = i * tau / 24
            kit.bolt(vault(a, q + .046) + Y * y, V((cos(a), 0, sin(a))), .030)
        for s in (-1, 1):
            kit.box('Buckstay', (s * (q + .045), y, 1.36), (.11, .17, 1.34), 'Cast_Iron', .012)
            kit.box('Hoop shoe', (s * (q + .06), y, spring), (.15, .23, .17), 'Accent', .016)
            for dz in (-.045, .045):
                kit.bolt((s * (q + .136), y, spring + dz), X * s, .026)
    # Heating elements: ceramic heads in both flanks, joined by copper bars from the converter.
    for s in (-1, 1):
        for y in (.50, 1.10):
            lathe('Element head', (s * (half + .02), y, 1.62), X * s, [(0, .13), (.05, .13), (.07, .09), (.12, .09), (.13, .11), (.16, .11), (.18, .06)], 'Shell', 28)
            lathe('Element terminal', (s * (half + .20), y, 1.62), X * s, [(0, .045), (.06, .045)], 'Copper', 18)
        kit.box('Copper bar', (s * (half + .235), 1.06, 1.62), (.030, 1.30, .085), 'Copper', .006)
    pod((0, 1.68, 1.56), (2.36, .24, 1.68), ((Y, 3, 2), (X, 1, 2), (-X, 1, 2), (Z, 3, 1)))
    for x in (-.78, .78):
        kit.vent('Converter vent', (x, 1.835, 1.16), .52, .50, -X, Z, rows=5)
    # Lift from the inlet, spout and charging hopper on the crown.
    kit.box('Lift foot', (-1.62, .28, 1.30), (.42, .66, 1.16), 'Cast_Iron', .02)
    pod((-1.62, .46, 2.92), (.40, .50, 2.10), ((-Y, 1, 3), (-X, 1, 3), (X, 1, 3), (Y, 1, 3)))
    kit.box('Lift head', (-1.62, .46, 4.02), (.46, .56, .12), 'Accent', .02)
    bar('Lift spout', (-1.44, .50, 3.88), (-.44, .74, 3.62), .30, .22, 'Cast_Iron', .015, Y)
    kit.box('Charge neck', (0, .80, 3.34), (.66, .66, .30), 'Cast_Iron', .02)
    taper = [V((a * q, .80 + b * q, zz)) for q, zz in ((.32, 3.42), (.56, 3.92)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    kit.mesh('Hopper', taper, [(3, 2, 1, 0), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)], 'Cast_Iron', .012)
    kit.ring('Hopper rim', (0, .80, 3.95), kit.cutrect(1.22, 1.22, .06), kit.cutrect(1.04, 1.04, .05), .09, 'Accent', X, Y, .010)
    glow((0, .80, 3.95), .095, r, ('Coal',), 80, (.42, .42, .04))
    for s in (-1, 1):
        for zz in (3.56, 3.80):
            kit.bolt((s * .36, .80 - .32 - (zz - 3.42) * .48 - .012, zz), V((0, -1, -.45)), .026)
    # Lifting door in its guides, chains to the winch in the crosshead.
    for s in (-1, 1):
        low = 2.30 if s < 0 else 1.89
        bar('Door post', (s * .99, -.20, low), (s * .99, -.20, 4.02), .15, .17, 'Cast_Iron', .014)
        kit.box('Door track', (s * .90, -.20, (2.0 + 4.0) / 2), (.045, .10, 1.98), 'Machined_Steel', .006)
        kit.box('Post foot', (s * .99, -.20, low + .06), (.26, .30, .12), 'Accent', .014)
        bar('Post tie', (s * .99, -.12, 3.78), (s * .99, .34, 3.10), .09, .09, 'Cast_Iron', .010)
    kit.plate('Door', (0, -.20, 3.24), kit.cutrect(1.72, .92, .10), .10, 'Cast_Iron')
    for zz in (2.92, 3.24, 3.56):
        kit.box('Door strap', (0, -.262, zz), (1.66, .035, .11), 'Graphite', .010)
        for i in range(8):
            kit.bolt((-.735 + i * .21, -.281, zz), -Y, .028)
    kit.box('Door shoe', (0, -.20, 2.79), (1.70, .16, .07), 'Molten_Crust', .010)
    for s in (-1, 1):
        kit.box('Door lug', (s * .56, -.20, 3.74), (.14, .10, .14), 'Accent', .014)
        for i in range(5):
            torus('Chain link', (s * .56, -.20, 3.84 + i * .052), X if i % 2 else Y, .030, .010, 'Machined_Steel', 14, 6)
    name_plate('COKE OVEN 07', (0, -.24, 4.20), 2.24, .30, .38)
    for x in (-.70, .70):
        g.work_light(x, -.34, 3.97, .40)
    for s in (-1, 1):
        lathe('Winch drum', (s * .30, .06, 4.22), X * s, [(0, .11), (.02, .15), (.05, .15), (.06, .10), (.34, .10), (.35, .15), (.38, .15)], 'Cast_Iron', 28)
    kit.box('Winch gear', (0, .06, 4.22), (.40, .30, .30), 'Graphite', .02)
    g.line_head(*HEADS['Koksofen'])
    g.mast_light(.99, -.10, 4.02, .56)


# ---------------------------------------------------------------- steelworks
BIG = [(a * 3.45, b * 3.45) for a in (-1, 0, 1) for b in (-1, 0, 1)]


def deck():
    for x, y in BIG:
        m3.landing_foot(V((x, y, 0)))
        bar('Foot socket', (x, y, .50), (x, y, .72), .34, .34, 'Graphite', .03)
    kit.box('Deck', (0, 0, .60), (7.30, 7.30, .20), 'Graphite', .03)
    for s in (-1, 1):
        for i in range(8):
            t = (i - 3.5) * .90
            panel((t, s * 3.65, .60), .87, .20, X * -s, Z, depth=.03, cut=.025)
            panel((s * 3.65, t, .60), .87, .20, Y * s, Z, depth=.03, cut=.025)
    for x in (-2.7, -.9, .9, 2.7):
        kit.light_strip('Deck light', (x, -3.65, .60), .40, .045)
    # Walkway plates.
    for i in range(6):
        for y in (-3.16, -.62):
            kit.plate('Deck plate', (-2.80 + i * 1.12, y, .712), kit.cutrect(1.09, .72, .04), .022, 'Machined_Steel' if (i + (y < -1)) % 3 == 0 else 'Graphite', X, Y, .005)


def railing(points, z=.70):
    """Handrail along the deck."""
    pts = [V((x, y, z)) for x, y in points]
    for a, b in zip(pts, pts[1:]):
        n = max(1, round((b - a).length / 1.0))
        for i in range(n + 1):
            p = a.lerp(b, i / n)
            kit.cyl('Rail post', p, p + Z * .92, .024, 'Graphite', sides=12, bevel=0)
        for h, q in ((.92, .026), (.50, .016)):
            kit.cyl('Handrail', a + Z * h, b + Z * h, q, 'Accent' if h > .6 else 'Graphite', sides=12, bevel=0)


FURNACE = V((-1.35, -.55, 0))


def bucket_lift(y, load):
    """Closed lift behind an inlet, loaded buckets behind a slot; a chute drops the charge into the furnace."""
    x, top = -3.02, 5.50
    kit.box('Lift core', (x, y, (.70 + top) / 2), (.74, .92, top - .70), 'Graphite', .03)
    for z0, z1 in ((2.42, 3.40), (3.43, 4.41), (4.44, 5.42)):
        m = (z0 + z1) / 2
        panel((x - .37, y, m), .86, z1 - z0, -Y, Z)
        panel((x, y + .46, m), .68, z1 - z0, -X, Z)
        for s in (-1, 1):
            panel((x + s * .26, y - .46, m), .16, z1 - z0, X, Z, cut=.03, bolts=False)
        for s in (-1, 1) if z1 < 4.42 else ():
            panel((x + .37, y + s * .22, m), .42, z1 - z0, Y, Z)
    kit.box('Lift slot', (x, y - .466, 3.92), (.33, .012, 2.96), 'Black_Iron', 0)
    for i in range(6):
        z = 2.62 + i * .48
        kit.box('Bucket', (x, y - .49, z), (.29, .10, .17), 'Machined_Steel', .012)
        load((x, y - .50, z + .11))
    for s in (-1, 1):
        kit.box('Slot light', (x + s * .175, y - .474, 3.92), (.014, .012, 2.90), 'Cyan', 0)
    kit.box('Lift collar', (x, y, 2.36), (.84, 1.02, .10), 'Accent', .02)
    pod((x, y, top + .10), (.90, 1.08, .24), ((-Y, 1, 1), (X, 1, 1), (-X, 1, 1), (Y, 1, 1), (Z, 1, 1)), .04)


def charge_chute(y, load):
    """Open chute from the lift head to the furnace throat."""
    s = 1 if y > FURNACE.y else -1
    a, b = V((-2.72, y - s * .12, 5.02)), FURNACE + V((-.30, s * .34, 4.42))
    w = (b - a).normalized()
    side = Z.cross(w).normalized()
    up = w.cross(side)
    bar('Chute floor', a, b, .50, .05, 'Graphite', .010, side)
    for e in (-1, 1):
        bar('Chute wall', a + side * e * .25 + up * .10, b + side * e * .25 + up * .10, .05, .26, 'Shell', .010, side)
        bar('Chute edge', a + side * e * .25 + up * .245, b + side * e * .25 + up * .245, .075, .035, 'Accent', .006, side)
    kit.box('Chute mouth', a - w * .06, (.68, .16, .62), 'Graphite', .02, (side, w, up))
    n = int((b - a).length / .15)
    for i in range(n):
        load(a.lerp(b, (i + .5) / n) + up * .09 + side * kit.RNG.uniform(-.12, .12))


def furnace():
    """Upright electric converter: charged from above, window in front, taps on the right."""
    r, c = kit.RNG, FURNACE
    li.C = c
    R, level = 1.16, 2.02
    for i in range(6):
        a = i * 60 + 30
        d = V((sin(radians(a)), -cos(radians(a)), 0))
        bar('Furnace leg', c + d * 1.02 + Z * .70, c + d * .98 + Z * 1.36, .22, .22, 'Graphite', .02, V((-d.y, d.x, 0)))
        kit.box('Leg shoe', c + d * 1.02 + Z * .78, (.34, .34, .12), 'Accent', .02, (V((-d.y, d.x, 0)), d, Z))
    lathe('Hearth', c + Z * 1.22, Z, [(0, .70), (.10, .96), (.24, R - .02), (.66, R - .02)], 'Graphite', 80)
    for k in range(4):
        torus('Induction coil', c + Z * (1.50 + k * .085), Z, R + .035, .036, 'Copper', 80, 8)
    li.hoop('Coil clamp', R - .02, R + .06, 1.415, .05, 'Accent')
    # Middle zone: closed wall with a wide window, bath behind it.
    li.arc('Rear wall', R - .16, R, 1.86, 2.86, 50, 310, 'Graphite')
    li.hoop('Lower ring', R - .16, R + .02, 1.88, .08, 'Machined_Steel')
    li.hoop('Upper ring', R - .16, R + .02, 2.84, .08, 'Machined_Steel')
    for i in range(6):
        a0 = 54 + i * 42.2
        if 1 <= i <= 1:
            continue                                        # taps
        li.arc('Wall cover', R - .005, R + .045, 1.94, 2.79, a0 + 1, a0 + 41, 'Shell')
        for a in (a0 + 5, a0 + 37):
            for z in (2.00, 2.73):
                kit.bolt(li.polar(a, R + .046, z), li.polar(a, 1) - c, .017)
    for s in (-1, 1):
        d = li.polar(s * 50, 1) - c
        kit.box('Window jamb', li.polar(s * 50, R - .05, 2.36), (.16, .26, .92), 'Graphite', .02, (V((-d.y, d.x, 0)), d, Z))
        kit.box('Status light', li.polar(s * 50, R + .084, 2.36), (.034, .012, .22), 'Status', .003, (V((-d.y, d.x, 0)), d, Z))
    for row in range(5):
        for i in range(17):
            a = 40 + (i + (row % 2) * .5) * 14.6
            if a < 322:
                d = li.polar(a, 1) - c
                kit.box('Lining', li.polar(a, R - .19, 2.08 + row * .165), (.235, .08, .152), r.choice(('Furnace_Ember', 'Refractory_Brick', 'Molten_Crust') if row < 3 else ('Refractory_Brick', 'Molten_Crust')), .008, (V((-d.y, d.x, 0)), d, Z))
    lathe('Steel bath', c + Z * (level - .06), Z, [(0, R - .15), (.06, R - .15)], 'Furnace_Orange', 64)
    for i in range(46):
        a, q = r.uniform(0, tau), .90 * r.random() ** .5
        glow(c + V((q * cos(a), q * sin(a), level + .01)), r.uniform(.05, .11), r, ('Molten_Crust', 'Furnace_Ember', 'Furnace_Yellow'))
    lathe('Lance jet', c + Z * level, Z, [(0, .26), (.02, .18), (.10, .07), (.62, .045)], 'Furnace_Yellow', 28)
    # Shaft narrowing to the throat.
    lathe('Shaft', c + Z * 2.88, Z, [(0, R - .03), (.10, R - .03), (1.02, .80), (1.22, .80)], 'Graphite', 80)
    lathe('Chamber ceiling', c + Z * 2.86, Z, [(0, R - .10), (.02, R - .10)], 'Molten_Crust', 48)
    for i in range(10):
        a0, k = i * 36 + 1.6, 6
        prof = ((R + .010, 3.00), (R + .050, 3.00), (.855, 3.86), (.815, 3.86))
        verts = [li.polar(a0 + 32.8 * j / k, q, z) for j in range(k + 1) for q, z in prof]
        faces = [(4 * j + s, 4 * j + (s + 1) % 4, 4 * j + 4 + (s + 1) % 4, 4 * j + 4 + s) for j in range(k) for s in range(4)]
        kit.mesh('Shaft cover', verts, faces + [(3, 2, 1, 0), (4 * k, 4 * k + 1, 4 * k + 2, 4 * k + 3)], 'Shell', .007)
        for a in (a0 + 4, a0 + 29):
            for t in (.08, .92):
                kit.bolt(li.polar(a, R + .052 + (.857 - R - .050) * t, 3.0 + .86 * t), (li.polar(a, 1) - c) + Z * .35, .018)
    li.hoop('Shaft band', .78, .87, 3.92, .09, 'Accent')
    lathe('Throat', c + Z * 3.96, Z, [(0, .80), (.06, .84), (.34, .98), (.40, .98), (.40, .90), (.12, .74)], 'Graphite', 64)
    lathe('Throat rim', c + Z * 4.34, Z, [(0, .97), (.02, 1.01), (.07, 1.01), (.08, .97), (.08, .90), (0, .90)], 'Machined_Steel', 64)
    lathe('Throat glow', c + Z * 4.06, Z, [(0, .74), (.02, .74)], 'Furnace_Ember', 48)


def launder(a, b, mats, width=.30):
    """Lined channel with running melt."""
    a, b = V(a), V(b)
    w = (b - a).normalized()
    side = Z.cross(w).normalized()
    bar('Launder', a, b, width + .16, .12, 'Graphite', .014, side)
    for e in (-1, 1):
        bar('Launder wall', a + side * e * (width / 2 + .05) + Z * .10, b + side * e * (width / 2 + .05) + Z * .10, .08, .20, 'Shell', .012, side)
    n = len(mats)
    for i, mat in enumerate(mats):
        bar('Melt', a.lerp(b, i / n) + Z * .085, a.lerp(b, (i + 1) / n) + Z * .085, width, .05, mat, 0, side)


def roller_table(x0, x1, y, width=.62):
    for s in (-1, 1):
        kit.box('Table side', ((x0 + x1) / 2, y + s * (width / 2 + .05), 1.16), (x1 - x0, .07, .20), 'Shell', .014)
        kit.box('Table band', ((x0 + x1) / 2, y + s * (width / 2 + .088), 1.11), (x1 - x0 - .2, .010, .03), 'Accent', .002)
        for x in (x0 + .20, x1 - .20):
            bar('Table leg', (x, y + s * width / 2, .70), (x, y + s * width / 2, 1.08), .11, .11, 'Graphite', .012)
    n = int((x1 - x0) / .135)
    for i in range(n):
        x = x0 + (i + .5) * (x1 - x0) / n
        kit.cyl('Table roller', (x, y - width / 2, 1.17), (x, y + width / 2, 1.17), .050, 'Machined_Steel', sides=16, bevel=.003)


def entry(x, y):
    """Opening where a table runs into an outlet module."""
    kit.ring('Entry frame', (x, y, 1.40), kit.cutrect(.94, .72, .08), kit.cutrect(.70, .48, .05), .08, 'Shell', Y, Z, .012)
    kit.plate('Entry', (x + .01, y, 1.40), kit.cutrect(.72, .50, .05), .03, 'Black_Iron', Y, Z)


def cabin(x, y, z):
    """Control room on its own service block, lit from inside."""
    pod((x, y, (z - .65 + .70) / 2), (1.40, 1.80, z - .65 - .70), ((-Y, 1, 1), (Y, 1, 1), (X, 2, 1), (-X, 2, 1)))
    cab = V((x, y, z))
    kit.box('Cabin floor', cab - Z * .60, (1.66, 2.06, .10), 'Graphite', .02)
    pod(cab - Z * .33, (1.44, 1.84, .42), ((-Y, 2, 1), (Y, 2, 1), (X, 3, 1), (-X, 3, 1)))
    kit.box('Cabin room', cab + Z * .17, (1.20, 1.60, .60), 'Black_Iron', .01)
    for n, w, o in ((-Y, 1.36, .85), (Y, 1.36, .85), (X, 1.76, .65), (-X, 1.76, .65)):
        u, o = Z.cross(n), cab + n * o + Z * .17
        kit.plate('Cabin glass', o + n * .02, kit.cutrect(w, .54, .03), .012, 'Glass', u, Z, 0)
        kit.box('Cabin light', o - n * .035 + Z * .22, (w * .80, .02, .035), 'Cyan', .003, (u, n, Z))
        for k in (0, 2, 4):
            kit.box('Cabin display', o - n * .04 + u * (k - 2) * w * .17 - Z * .10, (.16, .012, .12), 'Status' if k == 2 else 'Cyan', 0, (u, n, Z))
        for s in (-1, 1):
            kit.box('Cabin post', o + u * s * w / 2 + n * .02, (.09, .09, .60), 'Graphite', .012)
    pod(cab + Z * .60, (1.62, 2.02, .24), ((-Y, 1, 1), (Y, 1, 1), (X, 2, 1), (-X, 2, 1), (Z, 2, 2)))
    g.mast_light(x + .60, y + .80, z + .74, .60)


def steelworks():
    """Reads from left to right: two lifts, one furnace, steel strand in front, slag line behind."""
    deck()
    r = kit.RNG
    for y in (-2, 2):
        with at(-10, y):
            li.inlet()
        with at(2, y):
            pod((1.16, -.55, 1.30), (.66, 1.06, 1.18), ((-Y, 1, 1), (Z, 1, 1), (Y, 1, 1)))
            g.outlet()
    g.screen((3.16, -3.122, 1.42))
    front, rear = -2.55, 1.45

    def ingot(p):
        kit.box('Ingot', p, (.20, .11, .09), 'Machined_Steel', .014, kit.axis_frame(V((r.uniform(-.2, .2), r.uniform(-.2, .2), 1)))[:3])

    def coke(p):
        glow(p, .075, r, ('Coal',), 3, (.07, .03, .02))
    for y, load in ((front, ingot), (rear, coke)):
        bucket_lift(y, load)
        charge_chute(y, load)
    furnace()
    # Lance bridge on the two lifts, name in front.
    kit.box('Bridge beam', (-3.02, -.55, 5.90), (.42, 5.00, .36), 'Graphite', .03)
    for i in range(4):
        panel((-3.23, -.55 + (i - 1.5) * 1.22, 5.90), 1.18, .31, -Y, Z, cut=.04)
    pod((-1.62, -.55, 5.98), (3.10, 1.00, .56), ((-Y, 1, 1), (Y, 2, 1), (X, 1, 1), (Z, 3, 1)))
    kit.plate('Accent stripe', (-1.62, -1.092, 5.83), kit.cutrect(2.70, .036, .004), .012, 'Accent', X, Z, .002)
    base.label('STEELWORKS 08', (-1.62, -1.0885, 6.03), .20, X, Z, 'Black_Iron')
    for x in (-2.35, -.40):
        g.work_light(x, -.80, 5.66, .46)
    c = FURNACE
    for s in (-1, 1):
        bar('Lance guide', c + V((s * .20, .06, 4.95)), c + V((s * .20, .06, 5.72)), .06, .08, 'Machined_Steel', .006)
    kit.box('Lance carriage', c + Z * 5.10, (.52, .26, .24), 'Accent', .02)
    kit.cyl('Oxygen lance', c + Z * 2.60, c + Z * 5.70, .065, 'Chrome', sides=24)
    lathe('Lance hood', c + Z * 4.62, Z, [(0, .34), (.04, .34), (.12, .20), (.24, .14)], 'Shell', 36)
    cable('Lance hose', [c + V((.10, .12, 5.16)), c + V((.36, .26, 5.20)), c + V((.52, .30, 5.42)), c + V((.52, .24, 5.72))], .045, 'Rubber', True)
    # Transformer between the lifts feeds the coil.
    pod((-3.02, -.55, 1.72), (.86, 2.70, 2.02), ((-X, 3, 2), (X, 3, 2), (Z, 3, 1)))
    for i in range(3):
        kit.box('Coil busbar', (-2.54, -.55 + (i - 1) * .18, 1.54 + i * .085), (.36, .07, .05), 'Copper', .006)
    # Steel: tap, tundish, horizontal mould, strand, cooling, shear.
    launder(c + V((1.04, -.40, 1.98)), (.42, front + .42, 1.86), ('Furnace_Yellow', 'Furnace_Yellow', 'Furnace_Orange'))
    x = .46
    kit.ring('Tundish', (x, front, 1.62), kit.cutrect(.84, 1.02, .12), kit.cutrect(.62, .80, .08), .42, 'Shell', X, Y, .016)
    kit.ring('Tundish rim', (x, front, 1.84), kit.cutrect(.90, 1.08, .13), kit.cutrect(.62, .80, .08), .05, 'Accent', X, Y, .008)
    kit.box('Tundish floor', (x, front, 1.40), (.78, .96, .08), 'Graphite', .012)
    kit.box('Tundish melt', (x, front, 1.74), (.63, .81, .06), 'Furnace_Yellow', 0)
    for sx in (-1, 1):
        for sy in (-1, 1):
            bar('Tundish leg', (x + sx * .30, front + sy * .40, .70), (x + sx * .30, front + sy * .40, 1.38), .12, .12, 'Graphite', .012)
    kit.box('Copper mould', (1.04, front, 1.33), (.34, .62, .34), 'Copper', .018)
    for z in (1.24, 1.42):
        kit.box('Mould clamp', (1.04, front, z), (.38, .66, .05), 'Graphite', .008)
    roller_table(1.24, 2.82, front)
    stops = [(1.20, 1.52, 'Furnace_Yellow'), (1.52, 1.90, 'Furnace_Orange'), (1.90, 2.22, 'Furnace_Red')]
    for a, b, mat in stops:
        kit.box('Strand', ((a + b) / 2, front, 1.30), (b - a, .36, .16), mat, 0)
    for a, b, mat in ((2.27, 2.52, 'Furnace_Red'), (2.57, 2.82, 'Furnace_Ember')):
        kit.box('Billet', ((a + b) / 2, front, 1.30), (b - a, .36, .16), mat, .014)
    for px in (1.42, 1.74):
        for s in (-1, 1):
            kit.cyl('Spray riser', (px, front + s * .40, 1.10), (px, front + s * .40, 1.66), .026, 'Machined_Steel', sides=14, bevel=0)
            kit.cyl('Spray nozzle', (px, front + s * .38, 1.50), (px, front + s * .26, 1.43), .020, 'Copper', sides=12, bevel=0)
        kit.cyl('Spray header', (px, front - .41, 1.66), (px, front + .41, 1.66), .034, 'Machined_Steel', sides=16)
    for s in (-1, 1):
        kit.box('Shear column', (2.245, front + s * .44, 1.40), (.20, .14, 1.30), 'Graphite', .016)
        panel((2.245, front + s * .51, 1.62), .17, .74, X * -s, Z, cut=.03, depth=.025)
    pod((2.245, front, 2.14), (.36, 1.08, .30), ((-Y, 1, 1), (X, 2, 1), (-X, 2, 1), (Z, 1, 1)), .04)
    kit.box('Shear blade', (2.245, front, 1.72), (.045, .60, .46), 'Machined_Steel', .006)
    kit.box('Blade holder', (2.245, front, 1.92), (.14, .68, .14), 'Accent', .012)
    entry(2.79, front)
    # Slag: second notch, quench trough, pan table to the rear outlet.
    launder(c + V((1.00, .52, 2.12)), (.42, rear - .30, 1.90), ('Furnace_Orange', 'Furnace_Red', 'Furnace_Red'), .26)
    pod((.58, rear, 1.24), (.96, 1.06, 1.06), ((-Y, 1, 1), (Y, 1, 1), (-X, 1, 1)))
    kit.ring('Quench rim', (.58, rear, 1.80), kit.cutrect(1.02, 1.12, .12), kit.cutrect(.76, .86, .08), .08, 'Accent', X, Y, .010)
    kit.box('Quench bed', (.58, rear, 1.76), (.76, .86, .05), 'Molten_Crust', 0)
    glow((.58, rear, 1.81), .085, r, ('Furnace_Red', 'Furnace_Ember', 'Molten_Crust', 'Furnace_Orange'), 46, (.32, .36, .03))
    roller_table(1.08, 2.82, rear)
    kit.box('Pan', (1.95, rear, 1.235), (1.70, .54, .03), 'Machined_Steel', .004)
    for i in range(70):
        t = r.random()
        glow((1.14 + 1.62 * t, rear + r.uniform(-.21, .21), 1.29 + r.uniform(0, .05)), .080, r, ('Furnace_Ember', 'Furnace_Red', 'Molten_Crust') if t < .30 else ('Molten_Crust', 'Coal', 'Coal') if t < .55 else ('Coal', 'Graphite'))
    entry(2.79, rear)
    cabin(2.10, -.55, 2.86)
    # Closed water circuit behind.
    pod((-.40, 3.02, 1.30), (2.60, .84, 1.20), ((Y, 3, 1), (X, 1, 1), (-X, 1, 1), (-Y, 3, 1), (Z, 3, 1)))
    for i in range(3):
        g.fan((-.40 + (i - 1) * .84, 3.02, 1.945), Z, .32)
    for s in (0, 1):
        cable('Coil coolant', [(-1.40 + s * .30, 2.58, 1.50), (-1.40 + s * .30, 2.30, 1.52), (-1.38 + s * .24, 1.40, 1.60), (-1.36 + s * .16, .80, 1.60)], .055, 'Rubber', True)
    railing([(-2.20, -3.55), (2.30, -3.55)])
    railing([(1.10, 3.55), (3.50, 3.55), (3.50, 2.40)])
    g.line_head(*HEADS['Stahlwerk'])


# ---------------------------------------------------------------- scene
HEADS = {'Forschung': (1.22, 1.22, 2.02), 'Koksofen': (.86, 1.40, 3.66), 'Stahlwerk': (-3.02, 1.42, 6.10)}
PLACES = {'Forschung': [(-9.8, 0)], 'Koksofen': [(-4, 0)], 'Stahlwerk': [(6, -2)],
          'Mast': [(-14.4, .9), (-6.95, 1.15), (.5, 1.15), (-25, -.8)], 'Band': [(0, 0)]}
SLABS = [((-6, -1), (0, 3)), ((1, 7), (-3, -1))]
OUTLINE = [(-12.0, 10.392, -3.0035, 2.1835), (-.8, 10.392, -6.91, 2.1835)]
MEADOWS = [(-26, 17, -13.5, 5)]
STANDS = {'Stahlwerk': (BIG, 3.5)}
TREE, OUTCROPS = (-17.5, 4.2), [(-18.5, -2.6), (-3.6, -8.6), (13.6, -6.6)]
OILS = [(-1.9, -2.2, .20), (1.6, -5.9, .22), (9.9, -5.6, .24), (-7.4, -1.8, .16)]
MODELS = {'Mast': HERE.parent / 'gebaeude'}


def head(name):
    (x, y), = PLACES[name]
    return [p + V((x, y, 0)) for p in g.head_points(*HEADS[name])]


def belts():
    """Conveyor with coke, ingot table and coal table, overhead lines."""
    coal = kit.ore_cluster

    def coke(c, radius, crystal=True):
        kit.rock(c, (radius, radius * .81, radius * .94)).data.materials[0] = kit.M['Coal']
    kit.ore_cluster = coke
    with at(-4):
        kit.conveyor()
        for _ in range(26):
            x = kit.RNG.uniform(1.95, 5.9)
            coke(V((x, -.55 + kit.RNG.uniform(-.30, .30), 1.10 + (x - 1.74) * .1187 + .13)), kit.RNG.uniform(.07, .13))
    kit.ore_cluster = coal
    with at(4, -4):
        g.infeed()
    with at(-4):
        g.infeed(False)
        for _ in range(60):
            coke(V((kit.RNG.uniform(-3.15, -2.10), -.55 + kit.RNG.uniform(-.34, .34), 1.56 + kit.RNG.uniform(0, .05))), kit.RNG.uniform(.07, .13))
    a, b, c, d = (g.pole_points(x, y) for x, y in PLACES['Mast'])
    g.line(d, a, .55)
    g.line(a, b, .34)
    g.line(b, c, .34)
    g.line(head('Forschung'), b, .10)
    g.line(head('Koksofen'), b, .08)
    g.line(head('Stahlwerk'), c, .06)


PARTS = {'Forschung': lab, 'Koksofen': coker, 'Stahlwerk': steelworks, 'Band': belts}

if __name__ == '__main__':
    g.export(sys.argv[-1], PARTS, HERE)
