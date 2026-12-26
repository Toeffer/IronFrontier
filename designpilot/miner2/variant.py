"""Second miner design: riveted cast iron, oxide red and brass, with baked wear.

Everything outside the miner and its ground stays as in ../valley.py (same seeds)."""
from math import cos, sin, tau, pi, sqrt, asin, radians
from pathlib import Path
import random
import time

import bpy
import numpy as np
from mathutils import Vector

import horizon
import machines as kit
import valley

HERE = Path(__file__).resolve().parent
X, Y, Z = kit.X, kit.Y, kit.Z
V = Vector
RED, WARM = (.27, .040, .022), (1, .56, .20)
ATLAS = 4096
CHIMNEY = V((1.0, 1.15, 4.9))
DRILL = V((-.59, -1.85, .16))
W = (V((-.59, -.60, 3.55)) - DRILL).normalized()    # up the drill axis
F = V((0, -W.z, W.y))                               # out of the mast, to the front
RUST, RUNS = (.155, .052, .020), .62
HEAP = 1.0                                          # size of the spoil heap
BODIES = [(-.05, .4, 1.45, 1.05)]                     # ground shaded by the housing: centre, half size
OILS = [(1.0, -1.35, .42), (.50, -2.15, .25), (-1.75, -1.0, .30), (2.15, -1.15, .27),
        (-1.95, -.1, .20), (1.75, -1.85, .13), (6.6, -2.35, .30)]
FEET = [(-1.39, -1.72), (.21, -1.72), (-1.62, 1.35), (1.42, 1.35), (1.42, -.95)]


# ---------------------------------------------------------------- finishes
class Nodes:
    """Terse arithmetic on shader sockets."""
    def __init__(self, tree):
        self.t = tree

    def new(self, kind, out=0, props=None, **inputs):
        n = self.t.nodes.new('ShaderNode' + kind)
        for k, v in (props or {}).items():
            setattr(n, k, v)
        for k, v in inputs.items():
            self.put(n.inputs[int(k[1:]) if k[1:].isdigit() else k.replace('_', ' ')], v)
        return n.outputs[out]

    def put(self, socket, v):
        if isinstance(v, bpy.types.NodeSocket):
            self.t.links.new(v, socket)
        elif isinstance(v, tuple) and len(v) == 3 and socket.type == 'RGBA':
            socket.default_value = (*v, 1)
        else:
            socket.default_value = v

    def math(self, op, a, b=0.0, clamp=False):
        return self.new('Math', props={'operation': op, 'use_clamp': clamp}, _0=a, _1=b)

    def mul(self, a, b): return self.math('MULTIPLY', a, b)
    def add(self, a, b, clamp=False): return self.math('ADD', a, b, clamp)
    def inv(self, a): return self.math('SUBTRACT', 1.0, a, True)

    def step(self, a, lo, hi):
        """Smooth 0..1 ramp; lo > hi inverts it."""
        if lo > hi:
            return self.inv(self.step(a, hi, lo))
        return self.new('MapRange', props={'interpolation_type': 'SMOOTHSTEP'},
                        Value=a, From_Min=lo, From_Max=hi)

    def mix(self, f, a, b):
        return self.new('MixRGB', _0=f, _1=a, _2=b)

    def noise(self, p, scale, detail=6.0):
        return self.new('TexNoise', Vector=p, Scale=scale, Detail=detail, Roughness=.6)

    def value(self, f, a, b):
        return self.add(self.mul(self.inv(f), a), self.mul(f, b))


DUST = (.215, .150, .092)                      # spiel.py takes the iron dust of the planet instead


def finish(name, color, metal, rough, kind, bump=.0015, wear=1.0, dust=1.0):
    """Layered finish: base, rust, worn edges, grime in the joints, dust and soot."""
    m = bpy.data.materials.new('M2_' + name)
    m.use_nodes = True
    m.node_tree.nodes.clear()
    n = Nodes(m.node_tree)
    geo = m.node_tree.nodes.new('ShaderNodeNewGeometry')
    p, normal = geo.outputs['Position'], geo.outputs['Normal']
    xyz = m.node_tree.nodes.new('ShaderNodeSeparateXYZ')
    n.put(xyz.inputs[0], p)
    z = xyz.outputs[2]
    up = m.node_tree.nodes.new('ShaderNodeSeparateXYZ')
    n.put(up.inputs[0], normal)
    up = up.outputs[2]
    big, mid, fine = n.noise(p, 1.7), n.noise(p, 9.0), n.noise(p, 55.0, 4.0)
    streak = n.noise(n.new('VectorMath', props={'operation': 'MULTIPLY'}, _0=p, _1=(13, 13, .9)), 1.0, 4.0)
    ao = {'samples': 6, 'only_local': True}
    cavity = n.inv(n.new('AmbientOcclusion', 1, ao, Distance=.22))
    joint = n.inv(n.new('AmbientOcclusion', 1, ao, Distance=.05))
    convex = n.inv(n.new('AmbientOcclusion', 1, {**ao, 'inside': True}, Distance=.018))
    # Convexity alone is a stripe. Noise breaks it into chips.
    edge = n.add(n.mul(convex, 1.25), n.mul(n.add(mid, -.5), 1.5))
    edge = n.add(edge, n.mul(n.add(fine, -.5), .7))
    tone = n.step(big, .33, .67)
    c = n.mix(tone, tuple(v * .78 for v in color), tuple(min(1, v * 1.2) for v in color))
    r = n.add(n.add(rough, n.mul(n.add(big, -.5), .34)), n.mul(n.add(fine, -.5), .16))
    mt = metal
    rust = RUST
    if kind == 'paint':
        faded = n.mul(n.step(up, .2, .9), .30)
        c = n.mix(faded, c, tuple(v * .6 + .16 for v in color))
        runs = n.mul(n.mul(n.step(streak, .56, .74), n.step(big, .42, .62)), RUNS)
        halo = n.math('MAXIMUM', n.mul(n.step(edge, .50, .70), .85 * wear), runs)
        halo = n.math('MAXIMUM', halo, n.mul(n.step(n.add(n.mul(mid, .62), n.mul(fine, .42)), .625, .66), wear))
        c, r = n.mix(halo, c, rust), n.value(halo, r, .84)
        chip = n.mul(n.step(edge, .72, .82), wear)
        c, r, mt = n.mix(chip, c, (.29, .275, .26)), n.value(chip, r, .42), n.mul(chip, .9)
    elif kind == 'iron':
        patch = n.mul(n.mul(n.step(mid, .5, .68), n.step(big, .4, .62)), .62)
        c, r = n.mix(patch, c, rust), n.value(patch, r, .86)
        mt = n.mul(n.inv(patch), metal)
        polish = n.mul(n.step(edge, .60, .84), .8 * wear)
        c, r, mt = n.mix(polish, c, (.33, .325, .32)), n.value(polish, r, .36), n.value(polish, mt, .95)
    elif kind == 'steel':
        scratch = n.noise(n.new('VectorMath', props={'operation': 'MULTIPLY'}, _0=p, _1=(26, 26, 90)), 1.0, 3.0)
        r = n.add(r, n.mul(n.add(scratch, -.5), .30))
        oil = n.mul(n.step(streak, .52, .74), .42)
        c, r = n.mix(oil, c, tuple(v * .28 for v in color)), n.value(oil, r, .24)
    elif kind == 'brass':
        dull = n.mul(n.step(n.add(n.mul(mid, .5), n.mul(cavity, .75)), .30, .62), .82)
        c, r = n.mix(dull, c, (.115, .062, .024)), n.value(dull, r, .58)
        green = n.mul(n.mul(n.step(joint, .3, .75), n.step(mid, .5, .62)), .55)
        c, mt = n.mix(green, c, (.07, .17, .13)), n.mul(n.inv(green), metal)
    # Grime collects in joints on every finish.
    grime = n.mul(.45 if kind == 'steel' else .84, n.step(n.add(n.mul(cavity, .55), n.add(n.mul(joint, .75), n.mul(mid, .35))), .34, 1.02))
    c, r, mt = n.mix(grime, c, (.021, .016, .011)), n.value(grime, r, .80), n.mul(n.inv(grime), mt)
    # Drilling dust: thick at the ground and lying on ledges.
    low = n.mul(n.step(n.add(z, n.mul(n.add(mid, -.5), 1.5)), 1.0, -.1), .58)
    ledge = n.mul(n.mul(n.step(up, .55, .95), n.step(n.add(big, n.mul(mid, .4)), .55, .9)), .42)
    d = n.mul(n.math('MAXIMUM', low, ledge), dust)
    c, r, mt = n.mix(d, c, DUST), n.value(d, r, .93), n.mul(n.inv(d), mt)
    # Soot below the stack.
    far = n.new('VectorMath', 1, {'operation': 'DISTANCE'}, _0=p, _1=tuple(CHIMNEY))
    s = n.mul(n.step(n.add(far, n.mul(mid, .7)), 1.75, .35), .86)
    c, r = n.mix(s, c, (.010, .009, .008)), n.value(s, r, .92)
    # Rounded edges and cast skin go to the normal map.
    relief = n.add(n.mul(fine, .45), n.mul(mid, .8))
    height = n.new('Bump', Strength=1.0, Distance=bump, Height=relief,
                   Normal=n.new('Bevel', props={'samples': 4}, Radius=.011))
    orm = n.new('CombineColor', _0=n.new('AmbientOcclusion', 1, ao, Distance=.7),
                _1=n.math('MAXIMUM', n.math('MINIMUM', r, 1.0), .12), _2=mt)
    emit = m.node_tree.nodes.new('ShaderNodeEmission')
    bsdf = m.node_tree.nodes.new('ShaderNodeBsdfDiffuse')
    n.put(bsdf.inputs['Normal'], height)
    out = m.node_tree.nodes.new('ShaderNodeOutputMaterial')
    PASSES[m] = {'color': (emit, c), 'orm': (emit, orm), 'normal': (bsdf, None)}, out
    return m


def lamp(name, color, strength):
    m = bpy.data.materials.new('M2_' + name)
    m.use_nodes = True
    b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
    for key, v in (('Base Color', (*color, 1)), ('Emission Color', (*color, 1)),
                   ('Emission Strength', strength), ('Roughness', .3)):
        b.inputs[key].default_value = v
    return m


PASSES = {}


def finishes():
    red = finish('Oxide_Red', RED, 0.0, .50, 'paint')
    iron = finish('Cast_Iron', (.050, .049, .050), .55, .60, 'iron', .0035)
    dark = finish('Black_Iron', (.022, .021, .021), .35, .70, 'iron', .0035, .7)
    steel = finish('Steel', (.40, .39, .375), 1.0, .32, 'steel', .0008)
    brass = finish('Brass', (.62, .37, .115), 1.0, .27, 'brass', .0008, dust=.7)
    copper = finish('Copper', (.55, .225, .115), 1.0, .30, 'brass', .0008, dust=.7)
    chrome = finish('Ram', (.58, .57, .55), 1.0, .15, 'steel', .0003, dust=.4)
    cream = finish('Cream', (.62, .53, .36), 0.0, .55, 'paint', .0008, .45)
    rubber = finish('Rubber', (.020, .018, .017), 0.0, .78, 'plain', .002)
    # Same keys as the shared kit, so its drill, vents and discharge fit in.
    return dict(Orange_Enamel=red, Graphite=iron, Cast_Steel=iron, Black_Iron=dark, Machined_Steel=steel,
                Chrome=chrome, Cyan=brass, Rubber=rubber, Lettering=cream, Brass=brass, Copper=copper,
                Lamp=lamp('Lamp', WARM, 5.0), Pane=lamp('Pane', (1, .42, .11), 1.6))


# ---------------------------------------------------------------- shapes
def lathe(name, base, axis, profile, mat, sides=32):
    """Closed turned part from (distance, radius) pairs."""
    base = V(base)
    u, v, w = kit.axis_frame(V(axis))
    verts = [base + w * t + r * (u * cos(tau * i / sides) + v * sin(tau * i / sides))
             for t, r in profile for i in range(sides)]
    last = (len(profile) - 1) * sides
    faces = [tuple(reversed(range(sides))), tuple(range(last, last + sides))]
    faces += [(k + i, k + (i + 1) % sides, k + (i + 1) % sides + sides, k + i + sides)
              for k in range(0, last, sides) for i in range(sides)]
    return kit.mesh(name, verts, faces, mat)


def torus(name, center, normal, R, r, mat, sides=36, tube=8):
    c = V(center)
    u, v, w = kit.axis_frame(V(normal))
    verts = []
    for i in range(sides):
        d = u * cos(tau * i / sides) + v * sin(tau * i / sides)
        verts += [c + d * (R + r * cos(tau * j / tube)) + w * r * sin(tau * j / tube) for j in range(tube)]
    faces = [(i * tube + j, (i + 1) % sides * tube + j, (i + 1) % sides * tube + (j + 1) % tube,
              i * tube + (j + 1) % tube) for i in range(sides) for j in range(tube)]
    return kit.mesh(name, verts, faces, mat)


def rivet(c, normal, r=.021, mat='Graphite'):
    c = V(c)
    u, v, w = kit.axis_frame(V(normal))
    verts = [c + w * (t * r) + r * s * (u * cos(tau * i / 8) + v * sin(tau * i / 8))
             for t, s in ((-.1, 1), (.38, .84), (.66, .42)) for i in range(8)]
    faces = [(k + i, k + (i + 1) % 8, k + (i + 1) % 8 + 8, k + i + 8) for k in (0, 8) for i in range(8)]
    vs, fs = kit.FIXINGS.setdefault(mat, ([], []))
    o = len(vs)
    vs.extend(verts)
    fs.extend(tuple(o + i for i in f) for f in faces + [tuple(range(16, 24))])


def seam(a, b, normal, gap=.105, r=.019, mat='Graphite'):
    a, b = V(a), V(b)
    k = max(1, round((b - a).length / gap))
    for i in range(k + 1):
        rivet(a.lerp(b, i / k), normal, r, mat)


def circle(r, sides=64):
    return [(r * cos(tau * i / sides), r * sin(tau * i / sides)) for i in range(sides)]


def wheel(c, axis, R, rim, depth, spokes, mat='Orange_Enamel', tread='Machined_Steel'):
    c = V(c)
    u, v, w = kit.axis_frame(V(axis))
    kit.ring('Wheel rim', c, circle(R), circle(R - rim), depth, mat, u, v, .008)
    kit.ring('Wheel tread', c, circle(R + .012), circle(R - .01), depth * .72, tread, u, v, .004)
    lathe('Wheel hub', c - w * depth * .75, w, [(0, R * .15), (.01, R * .19), (depth * 1.49, R * .19), (depth * 1.5, R * .15)], mat, 24)
    lathe('Hub cap', c + w * depth * .7, w, [(0, R * .13), (.05, R * .13), (.07, R * .08)], 'Brass', 20)
    for i in range(spokes):
        d = u * cos(tau * i / spokes) + v * sin(tau * i / spokes)
        kit.beam('Wheel spoke', c + d * R * .15, c + d * (R - rim * .6), R * .13, depth * .45, mat, .01)


def lantern(c, out):
    """Caged warm work lamp hanging below its bracket."""
    c, out = V(c), V(out)
    kit.beam('Lamp bracket', c - out * .17 + Z * .15, c + Z * .15, .035, .045, 'Graphite', .006)
    lathe('Lamp hood', c + Z * .05, Z, [(0, .105), (.015, .105), (.075, .045), (.12, .03)], 'Graphite', 20)
    lathe('Lamp glass', c - Z * .115, Z, [(0, .03), (.02, .052), (.165, .055)], 'Lamp', 16)
    torus('Lamp guard', c - Z * .055, Z, .078, .007, 'Brass', 20, 6)
    for i in range(4):
        d = V((cos(i * tau / 4 + .4), sin(i * tau / 4 + .4), 0))
        kit.beam('Lamp cage', c + d * .08 + Z * .05, c + d * .05 - Z * .135, .010, .010, 'Brass', 0)


def headlamp(c, axis, r=.15):
    c, w = V(c), V(axis).normalized()
    lathe('Headlamp shell', c, w, [(-.20, r * .35), (-.17, r * .6), (-.05, r), (.06, r)], 'Graphite', 28)
    lathe('Headlamp lens', c, w, [(.03, r * .8), (.065, r * .78), (.085, r * .4)], 'Lamp', 24)
    torus('Headlamp bezel', c + w * .06, w, r * .93, .022, 'Brass', 28)


def gauge(c, normal, r=.085):
    c, w = V(c), V(normal).normalized()
    u, v, _ = kit.axis_frame(w)
    lathe('Gauge case', c, w, [(-.06, r * .5), (0, r), (.045, r)], 'Brass', 24)
    lathe('Gauge dial', c, w, [(.03, r * .86), (.048, r * .86)], 'Lettering', 24)
    kit.beam('Gauge needle', c + w * .052 - (u + v) * r * .15, c + w * .052 + (u + v) * r * .5, .008, .004, 'Black_Iron', 0)
    torus('Gauge bezel', c + w * .045, w, r * .93, .010, 'Brass', 24, 6)


def label(text, c, size, u, v, mat):
    stock = kit.M['Lettering']
    kit.M['Lettering'] = kit.M[mat]
    kit.label(text, c, size, u, v)
    kit.M['Lettering'] = stock


def handwheel(c, axis, r=.11):
    c, w = V(c), V(axis).normalized()
    u, v, _ = kit.axis_frame(w)
    kit.cyl('Valve stem', c - w * .12, c + w * .015, .017, 'Machined_Steel', sides=10, bevel=0)
    torus('Valve handwheel', c, w, r, .014, 'Orange_Enamel', 24, 6)
    for d in (u, v):
        kit.beam('Valve spoke', c - d * r, c + d * r, .018, .014, 'Orange_Enamel', 0)


def foot(x, y, w=.56, h=.42):
    lo, hi = kit.cutrect(w, w, .10), kit.cutrect(w * .62, w * .62, .07)
    verts = [V((x + a * s, y + b * s, z)) for pts, s, z in
             ((lo, 1.14, -.02), (lo, 1.14, .055), (lo, .92, .075), (hi, 1, h)) for a, b in pts]
    faces = [tuple(reversed(range(8))), tuple(range(24, 32))]
    faces += [(k + i, k + (i + 1) % 8, k + (i + 1) % 8 + 8, k + i + 8) for k in (0, 8, 16) for i in range(8)]
    kit.mesh('Cast foot', verts, faces, 'Graphite', .014)
    for a in (-1, 1):
        for b in (-1, 1):
            kit.bolt((x + a * w * .43, y + b * w * .43, .058), Z, .034)


# ---------------------------------------------------------------- miner
def arch(grow=0.0, foot_z=.62):
    """Barrel-roofed engine house in the YZ plane."""
    a, b, c, spring = 1.135 + grow, .85 + grow, .515, 2.72
    top = [(c + a * cos(pi * i / 28), spring + b * sin(pi * i / 28)) for i in range(29)]
    return [(c - a, foot_z), (c + a, foot_z)] + top


def house():
    kit.plate('Engine house', (.1, 0, 0), arch(), 2.80, 'Orange_Enamel', Y, Z, .012)
    for x in (-1.25, .1, 1.45):
        kit.ring('House frame', (x, 0, 0), arch(.045), arch(-.10, .76), .13, 'Graphite', Y, Z, .012)
    # Riveted gable: iron angle around a red panel.
    for s, x in ((-1, -1.315), (1, 1.515)):
        outer, inner = arch(.045), arch(-.12, .80)
        kit.ring('Gable angle', (x + s * .012, 0, 0), outer, inner, .045, 'Graphite', Y, Z, .006)
        mids = arch(-.04, .71)
        seam((x + s * .034, *mids[0]), (x + s * .034, *mids[1]), X * s)
        seam((x + s * .034, *mids[1]), (x + s * .034, *mids[2]), X * s)
        seam((x + s * .034, *mids[-1]), (x + s * .034, *mids[0]), X * s)
        for p in mids[3:-1]:
            rivet((x + s * .034, *p), X * s, .019)
        for z in (1.75, 2.72):
            kit.box('Gable strap', (x + s * .006, .515, z), (.05, 2.02, .085), 'Graphite', .004)
            seam((x + s * .027, -.45, z), (x + s * .027, 1.48, z), X * s)
        # Porthole with the engine room lit behind it.
        c = V((x + s * .02, .40, 3.12))
        lathe('Porthole pane', c, X * s, [(-.05, .155), (.012, .155)], 'Pane', 32)
        torus('Porthole bezel', c + X * s * .012, X * s, .175, .030, 'Brass', 36)
        for i in range(8):
            rivet(c + X * s * .035 + V((0, cos(i * tau / 8), sin(i * tau / 8))) * .175, X * s, .012, 'Machined_Steel')
        for d in (Y, Z):
            kit.beam('Porthole bar', c + X * s * .018 - d * .16, c + X * s * .018 + d * .16, .020, .016, 'Brass', 0)
    # Front wall seams beside the mast.
    for z in (.78, 1.75, 2.66):
        kit.box('Front strap', (.1, -.622, z), (2.6, .05, .085), 'Graphite', .004)
        seam((-1.15, -.645, z), (1.35, -.645, z), -Y)
    # Roof seams on the barrel.
    for x in (-.58, .78):
        for y, z in arch(.0)[3:-1]:
            d = V((0, (y - .515) / 1.135, (z - 2.72) / .85)).normalized()
            rivet((x, y, z), d, .017)


def skid():
    for y in (-.72, 1.35):
        kit.box('Skid cross flange', (-.1, y, .60), (3.5, .30, .05), 'Graphite', .008)
        kit.box('Skid cross web', (-.1, y, .50), (3.46, .09, .20), 'Graphite', .006)
        kit.box('Skid cross flange', (-.1, y, .40), (3.5, .30, .05), 'Graphite', .008)
        seam((-1.75, y - .11, .627), (1.55, y - .11, .627), Z, .16)
    for x in (-1.62, 1.42):
        kit.box('Skid rail web', (x, .20, .50), (.09, 2.55, .24), 'Graphite', .006)
        for z in (.39, .61):
            kit.box('Skid rail flange', (x, .20, z), (.27, 2.62, .045), 'Graphite', .008)
        for y in (-.35, .05, .45, .85):
            for s in (-1, 1):
                kit.box('Skid stiffener', (x + s * .085, y, .50), (.08, .022, .19), 'Graphite', 0)
    for x, y in FEET:
        foot(x, y)
    for x in (-1.39, .21):
        kit.beam('Mast tie beam', (x, -1.72, .33), (x, -.72, .50), .15, .15, 'Graphite', .012)


def mast():
    def at(x, t, f):
        return V((x, DRILL.y, DRILL.z)) + W * t + F * f
    for x in (-1.39, .21):
        for f in (-.19, .19):
            kit.beam('Mast chord', at(x, .20, f), at(x, 4.08, f), .125, .115, 'Orange_Enamel', .012)
        for s in (-1, 1):
            for f in (-.19, .19):
                seam(at(x + s * .063, .55, f), at(x + s * .063, 3.9, f), X * s, .30, .021)
        # Lattice bracing with gusset plates.
        n = 5
        for i in range(n):
            a, b = .55 + i * .68, .55 + (i + 1) * .68
            for s, f in ((-1, -.19), (1, .19)):
                kit.beam('Mast lacing', at(x + s * .038, a, f), at(x + s * .038, b, -f), .062, .022, 'Graphite', .004)
        for i in range(n + 1):
            t = .55 + i * .68
            kit.beam('Mast strut', at(x, t, -.19), at(x, t, .19), .06, .06, 'Graphite', .006)
        kit.box('Mast shoe', at(x, .33, 0), (.24, .56, .20), 'Graphite', .02, (X, F, W))
        for f in (-.2, .2):
            for s in (-1, 1):
                kit.bolt(at(x + s * .122, .33, f), X * s, .036)
        # Feed rack beside the drill.
        s = 1 if x < 0 else -1
        kit.beam('Feed rack', at(x + s * .085, .9, .10), at(x + s * .085, 3.8, .10), .05, .06, 'Machined_Steel', .004)
        for i in range(48):
            kit.box('Rack tooth', at(x + s * .085, .93 + i * .06, .145), (.05, .035, .028), 'Machined_Steel', 0, (X, F, W))
        kit.beam('Mast back stay', at(x, 3.45, -.2), V((x + s * .05, .42, 3.40)), .08, .08, 'Graphite', .008)
    # Crown beam with name plate, lamps and hoist sheaves.
    kit.box('Crown beam', at(-.59, 4.0, 0), (2.02, .52, .36), 'Orange_Enamel', .02, (X, F, W))
    for t in (3.835, 4.165):
        kit.box('Crown flange', at(-.59, t, 0), (2.08, .60, .045), 'Graphite', .008, (X, F, W))
    kit.box('Name plate', at(-.59, 4.0, .268), (1.34, .022, .225), 'Rubber', .006, (X, F, W))
    label('IRON FRONTIER', at(-.59, 4.0, .2815), .128, X, W, 'Brass')
    for x in (-1.21, .03):
        for t in (3.915, 4.085):
            rivet(at(x, t, .28), F, .014, 'Machined_Steel')
    for x in (-1.45, .27):
        headlamp(at(x, 4.0, .36), (F + V((0, 0, -.25))))
    for x in (-1.49, -.73, -.45, .31):
        kit.box('Sheave cheek', at(x, 4.36, -.03), (.035, .17, .36), 'Graphite', .008, (X, F, W))
    for x in (-1.11, -.59, -.07):
        c = at(x, 4.50, -.03)
        if x == -.59:
            wheel(c, X, .33, .075, .13, 6)
    axle = at(-.59, 4.50, -.03)
    kit.cyl('Sheave axle', axle - X * .92, axle + X * .92, .045, 'Machined_Steel', sides=16)
    for x in (-1.5, .32):
        lathe('Axle bearing', (x - .05, axle.y, axle.z), X, [(0, .07), (.01, .09), (.09, .09), (.10, .07)], 'Brass', 20)
    # Hoist rope from the drill head over the sheave to the winch.
    winch = V((-.59, .50, 3.86))
    for dx in (-.03, .03):
        kit.cyl('Hoist rope', axle + X * dx + F * .335, at(-.59 + dx, 3.45, .20), .013, 'Rubber', sides=8, bevel=0)
        kit.cyl('Hoist rope', axle + X * dx + V((0, .20, .275)), winch + X * dx + V((0, .10, .14)), .013, 'Rubber', sides=8, bevel=0)
    lathe('Winch drum', winch - X * .30, X, [(0, .17), (.60, .17)], 'Machined_Steel', 28)
    for i in range(17):
        torus('Winch rope', winch + X * (-.24 + i * .03), X, .178, .014, 'Rubber', 28, 5)
    for s in (-1, 1):
        lathe('Winch flange', winch + X * s * .30, X * s, [(-.02, .26), (.03, .26), (.05, .10)], 'Orange_Enamel', 32)
        kit.box('Winch pedestal', winch + V((s * .42, 0, -.16)), (.10, .36, .50), 'Graphite', .012)
    kit.cyl('Winch shaft', winch - X * .5, winch + X * .5, .04, 'Brass', sides=14)


def flywheel():
    c, low = V((.95, -.95, 2.42)), V((.95, -.78, 1.16))
    wheel(c, -Y, .55, .10, .15, 6)
    kit.cyl('Flywheel shaft', c + Y * .40, c - Y * .02, .06, 'Machined_Steel', sides=20)
    lathe('Flywheel bearing', c + Y * .33, -Y, [(0, .19), (.10, .19), (.15, .12)], 'Graphite', 24)
    # Crank pin and connecting rod.
    pin = c + V((.21, -.10, -.21))
    kit.cyl('Crank pin', pin + Y * .06, pin - Y * .08, .045, 'Brass', sides=16)
    # Flat belt down to the motor pulley.
    up = V((c.x, low.y, c.z))
    lathe('Belt sheave', up + Y * .055, -Y, [(0, .29), (.11, .29)], 'Machined_Steel', 48)
    lathe('Motor pulley', low + Y * .06, -Y, [(0, .13), (.12, .13)], 'Machined_Steel', 28)
    f = asin((.29 - .13) / (up - low).length)
    for s in (-1, 1):
        n = V((s * cos(f), 0, sin(f)))
        a, b = up + n * .294, low + n * .134
        kit.box('Drive belt', (a + b) / 2, (.010, .085, (a - b).length), 'Rubber', 0, (n, Y, (a - b).normalized()))
    kit.ring('Drive belt', up, circle(.298), circle(.286), .085, 'Rubber', bevel=0)
    # Finned motor on the skid.
    lathe('Motor casing', low + Y * .06 + V((0, .0, 0)), Y, [(0, .20), (.03, .25), (.30, .25)], 'Graphite', 28)
    for i in range(16):
        d = V((cos(i * tau / 16), 0, sin(i * tau / 16)))
        kit.box('Motor fin', low + d * .26 + Y * .20, (.05, .22, .016), 'Graphite', 0, (d, Y, d.cross(Y)))
    kit.box('Motor bed', (.95, -.72, .77), (.62, .42, .30), 'Graphite', .015)
    for dx in (-.24, .24):
        kit.bolt((.95 + dx, -.935, .77), -Y, .032)


def boiler():
    """Riveted pressure vessel with copper pipework on the service side."""
    x, y, r = -1.60, .92, .35
    dome = [(.13 * (1 - cos(a)) * 1.6, r * sin(a)) for a in (radians(d) for d in (12, 30, 48, 66, 82))]
    top = 2.72
    profile = [(.64 + t, q) for t, q in dome] + [(top - t, q) for t, q in reversed(dome)]
    lathe('Boiler shell', (x, y, 0), Z, profile, 'Orange_Enamel', 48)
    for z in (.88, 1.70, 2.46):
        lathe('Boiler band', (x, y, z - .05), Z, [(0, r + .004), (.005, r + .016), (.095, r + .016), (.10, r + .004)],
              'Brass' if z == 1.70 else 'Graphite', 48)
        for i in range(28):
            d = V((cos(i * tau / 28), sin(i * tau / 28), 0))
            rivet(V((x, y, z)) + d * (r + .015), d, .016, 'Brass' if z == 1.70 else 'Graphite')
    lathe('Safety valve', (x, y, top - .02), Z, [(0, .10), (.05, .10), (.06, .05), (.17, .05), (.18, .075), (.22, .075), (.25, .03)], 'Brass', 20)
    out = V((-1, -.55, 0)).normalized()
    gauge(V((x, y, 2.10)) + out * (r + .055), out, .095)
    kit.cyl('Sight glass', V((x, y, 1.12)) + out * (r + .07), V((x, y, 1.52)) + out * (r + .07), .020, 'Lettering', sides=12, bevel=0)
    for z in (1.10, 1.54):
        kit.box('Sight fitting', V((x, y, z)) + out * (r + .045), (.05, .05, .045), 'Brass', .006)
    kit.hose('Steam main', [(x, y, 2.90), (x, y - .02, 3.02), (x, y - .20, 3.08), (x, y - .62, 3.02),
                            (x + .02, y - 1.05, 2.92), (x + .10, y - 1.32, 2.86), (x + .33, y - 1.50, 2.84)], .046, 'Copper')
    kit.hose('Feed pipe', [(x, y - r + .03, .98), (x, y - r - .14, .98), (x, y - r - .24, 1.10), (x, y - r - .24, 1.45),
                           (x + .02, y - r - .24, 1.62), (x + .28, y - r - .24, 1.66)], .036, 'Copper')
    handwheel((x - .13, y - r - .24, 1.27), -X)
    kit.box('Valve body', (x, y - r - .24, 1.27), (.11, .11, .14), 'Brass', .015)
    # Ladder beside the boiler.
    for dy in (-.17, .17):
        kit.beam('Ladder stile', (-1.46, -.34 + dy, .64), (-1.46, -.34 + dy, 2.86), .045, .026, 'Black_Iron', .003)
        for z in (.95, 1.75, 2.72):
            kit.beam('Ladder standoff', (-1.46, -.34 + dy, z), (-1.30, -.34 + dy, z), .03, .03, 'Black_Iron', 0)
    for i in range(9):
        z = .78 + i * .235
        kit.cyl('Ladder rung', (-1.46, -.51, z), (-1.46, -.17, z), .015, 'Machined_Steel', sides=8, bevel=0)


def stack():
    x, y, _ = CHIMNEY
    lathe('Stack skirt', (x, y, 3.05), Z, [(0, .34), (.28, .34), (.36, .20)], 'Graphite', 36)
    lathe('Stack', (x, y, 3.3), Z, [(0, .175), (1.25, .175)], 'Graphite', 36)
    lathe('Stack crown', (x, y, 4.42), Z, [(0, .185), (.04, .215), (.10, .20), (.30, .285), (.37, .29), (.385, .26), (.30, .16)], 'Brass', 40)
    for z in (3.62, 4.05):
        lathe('Stack band', (x, y, z), Z, [(0, .177), (.005, .192), (.065, .192), (.07, .177)], 'Graphite', 36)
        for i in range(14):
            d = V((cos(i * tau / 14), sin(i * tau / 14), 0))
            rivet(V((x, y, z + .035)) + d * .191, d, .014)
    kit.beam('Stack stay', (x - .18, y, 4.05), (.1, .75, 3.55), .025, .025, 'Machined_Steel', 0)


def discharge():
    """Same position and opening as before, so the conveyor still meets it."""
    c = V((1.60, -.55, 1.32))
    kit.plate('Discharge throat', (1.49, -.55, 1.32), kit.cutrect(1.21, .94, .06), .25, 'Black_Iron', Y, Z)
    kit.ring('Discharge collar', c + X * .05, kit.cutrect(1.30, 1.03, .06), kit.cutrect(.99, .75, .04), .24, 'Orange_Enamel', Y, Z, .016)
    for x in (-.055, .15):
        kit.ring('Discharge band', c + X * x, kit.cutrect(1.34, 1.07, .07), kit.cutrect(1.22, .95, .05), .045, 'Graphite', Y, Z, .006)
    kit.ring('Discharge lip', c + X * .188, kit.cutrect(1.06, .82, .05), kit.cutrect(.91, .67, .04), .075, 'Machined_Steel', Y, Z, .009)
    for z in (-.44, .44):
        seam(c + V((.172, -.56, z)), c + V((.172, .56, z)), X, .16, .024, 'Machined_Steel')
    for y in (-.565, .565):
        seam(c + V((.172, y, -.28)), c + V((.172, y, .28)), X, .14, .024, 'Machined_Steel')
    lantern((1.78, -.55, 2.06), X)
    kit.vent('House louvre', (1.545, .95, 2.24), .80, .62, Y, Z, rows=6)
    kit.plate('Unit plate', (1.55, -.10, 2.24), kit.cutrect(.62, .20, .02), .02, 'Rubber', Y, Z, .004)
    label('MINER 01', (1.562, -.10, 2.24), .115, Y, Z, 'Brass')


def new_miner():
    skid()
    house()
    mast()
    kit.drill()
    flywheel()
    boiler()
    stack()
    discharge()
    lantern((-1.52, -.78, 2.28), -X)
    # Freshly drilled ore on the spoil heap.
    for i in range(20):
        a, d = kit.RNG.uniform(0, tau), kit.RNG.uniform(.28, .78)
        x, y = DRILL.x + d * cos(a), DRILL.y + d * sin(a)
        kit.ore_cluster((x, y, mound(x, y) - .02), kit.RNG.uniform(.055, .14), crystal=i % 3 != 1)


def finish_miner():
    for name, (verts, faces) in kit.FIXINGS.items():
        kit.mesh('Fasteners', verts, faces, name)
    kit.FIXINGS.clear()


def gather(parts, prefix):
    """Join loose parts into baked, glowing and ore objects, held out of the scene until the valley is done."""
    groups = {'Ore': [], 'Lamp': [], 'Miner': []}
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.convert(target='MESH')
    for o in parts:
        m = o.data.materials[0]
        groups['Miner' if m in PASSES else 'Ore' if m.name.startswith('IF_Ore') else 'Lamp'].append(o)
    joined = []
    for name, members in groups.items():
        if not members:
            continue
        bpy.ops.object.select_all(action='DESELECT')
        for o in members:
            o.select_set(True)
        bpy.context.view_layer.objects.active = members[0]
        bpy.ops.object.join()
        o = members[0]
        o.name = prefix + name
        o.data.transform(o.matrix_world)
        o.matrix_world.identity()
        bpy.context.collection.objects.unlink(o)
        joined.append(o)
    return joined


def swap_miner(original):
    """Run the old miner first: the seeded ore on the belt and in the furnace then stays identical."""
    def run():
        before = set(bpy.data.objects)
        original()
        for o in set(bpy.data.objects) - before:
            bpy.data.objects.remove(o, do_unlink=True)
        kit.FIXINGS.clear()
        state, stock = kit.RNG.getstate(), dict(kit.M)
        ore = {k: v for k, v in stock.items() if k.startswith('Ore')}
        kit.M.clear()
        kit.M.update(finishes(), **ore)
        new_miner()
        finish_miner()
        kit.RNG.setstate(state)
        kit.M.clear()
        kit.M.update(stock)
        HELD.extend(gather([o for o in bpy.data.objects if o not in before], 'M2_'))
    return run


HELD = []


def warm_line(original):
    """Bring smelter and conveyor into the same colour family, shapes untouched."""
    def run():
        original()
        for key, strength in (('Cyan', 2.4), ('Glass_Cyan', .6)):
            b = next(x for x in kit.M[key].node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
            b.inputs['Base Color'].default_value = b.inputs['Emission Color'].default_value = (*WARM, 1)
            b.inputs['Emission Strength'].default_value = strength
    return run


def red_stain(original):
    def run(obj):
        original(obj)
        m = obj.data.materials[0]
        if m.name != 'IF_Orange_Enamel':
            return
        image = next(x for x in m.node_tree.nodes if x.type == 'TEX_IMAGE').image
        px = np.empty(len(image.pixels), np.float32)
        image.pixels.foreach_get(px)
        rgb = px.reshape(-1, 4)
        lin = rgb[:, :3] ** 2.2
        rgb[:, :3] = np.clip(lin * np.array(RED) * .8 / np.array([.865, .229, .016]), 0, 1) ** (1 / 2.2)
        image.pixels.foreach_set(px)
        image.update()
        image.pack()
        next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED').inputs['Metallic'].default_value = .05
    return run


# ---------------------------------------------------------------- baking
def bake(obj, name='Miner2'):
    scene = bpy.context.scene
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.shade_smooth_by_angle(angle=radians(32))
    for layer in list(obj.data.uv_layers):
        obj.data.uv_layers.remove(layer)
    obj.data.uv_layers.new(name='Atlas')
    before = np.empty(len(obj.data.polygons) * 3, np.float32)
    obj.data.polygons.foreach_get('normal', before)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    # Baked occlusion needs outward normals; the kit's screw flight has them reversed.
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.uv.smart_project(angle_limit=radians(62), island_margin=.0006)
    bpy.ops.object.mode_set(mode='OBJECT')
    after = np.empty(len(before), np.float32)
    obj.data.polygons.foreach_get('normal', after)
    print('Flipped faces', int(((before * after).reshape(-1, 3).sum(1) < -.5).sum()), flush=True)
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    if prefs.get_devices_for_type('OPTIX'):
        prefs.compute_device_type = 'OPTIX'
        for d in prefs.devices:
            d.use = d.type == 'OPTIX'
        scene.cycles.device = 'GPU'
    scene.render.bake.margin = 6
    scene.render.image_settings.file_format = 'JPEG'
    maps = {}
    for kind, samples in (('color', 32), ('orm', 32), ('normal', 24)):
        image = bpy.data.images.new(name + '_' + kind, ATLAS, ATLAS, alpha=False)
        if kind != 'color':
            image.colorspace_settings.name = 'Non-Color'
        for m, (sources, out) in PASSES.items():
            tree = m.node_tree
            shader, value = sources[kind]
            if value:
                tree.links.new(value, shader.inputs['Color'])
            tree.links.new(shader.outputs[0], out.inputs['Surface'])
            target = tree.nodes.get('Bake') or tree.nodes.new('ShaderNodeTexImage')
            target.name = 'Bake'
            target.image = image
            tree.nodes.active = target
        scene.cycles.samples = samples
        bpy.ops.object.bake(type='NORMAL' if kind == 'normal' else 'EMIT')
        maps[kind] = store(image, f'{name.lower()}_{kind}')
        print('Baked', kind, flush=True)
    obj.data.materials.clear()
    obj.data.materials.append(textured(name, maps))
    obj.data.polygons.foreach_set('material_index', np.zeros(len(obj.data.polygons), np.int32))


def store(image, name, kind='JPEG'):
    path = HERE / 'textures' / (name + ('.jpg' if kind == 'JPEG' else '.png'))
    path.parent.mkdir(exist_ok=True)
    space = image.colorspace_settings.name
    image.filepath_raw, image.file_format = str(path), kind
    image.save(quality=93)
    bpy.data.images.remove(image)
    loaded = bpy.data.images.load(str(path))
    loaded.colorspace_settings.name = space
    return loaded


def textured(name, maps, alpha=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = Nodes(m.node_tree)
    b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
    color = m.node_tree.nodes.new('ShaderNodeTexImage')
    color.image = maps['color']
    n.put(b.inputs['Base Color'], color.outputs[0])
    if alpha:
        n.put(b.inputs['Alpha'], color.outputs[1])
        m.surface_render_method = 'BLENDED'
    n.put(b.inputs['Normal'], n.new('NormalMap', Color=n.new('TexImage', props={'image': maps['normal']})))
    split = m.node_tree.nodes.new('ShaderNodeSeparateColor')
    n.put(split.inputs[0], n.new('TexImage', props={'image': maps['orm']}))
    n.put(b.inputs['Roughness'], split.outputs[1])
    n.put(b.inputs['Metallic'], split.outputs[2])
    # The glTF exporter reads ambient occlusion from this group.
    group = bpy.data.node_groups.get('glTF Material Output')
    if not group:
        group = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
        group.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    g = m.node_tree.nodes.new('ShaderNodeGroup')
    g.node_tree = group
    n.put(g.inputs['Occlusion'], split.outputs[0])
    return m


# ---------------------------------------------------------------- ground
GX, GY, TW, TH = (-6.4, 12.6), (-6.2, 3.3), 4096, 2048
PAD = (-2.392, 10.392, -3.0035, 2.1835)


def ramp(a, lo, hi):
    t = np.clip((a - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def mound(x, y):
    """Spoil heap around the drill tip."""
    d = np.hypot((x - DRILL.x) / 1.15, y - DRILL.y)
    lumps = .75 + .16 * np.sin(x * 9.1 + y * 4) + .13 * np.sin(y * 11.7 - x * 5)
    return .19 * np.exp(-(d / .50) ** 2) * lumps


def pad_distance(x, y):
    dx = np.maximum(PAD[0] - x, x - PAD[1])
    dy = np.maximum(PAD[2] - y, y - PAD[3])
    return np.where((dx > 0) & (dy > 0), np.hypot(dx, dy), np.maximum(dx, dy))


def terrain_height(x, y):
    """Height on the triangles valley.terrain() draws (0.25 m cells near the pad)."""
    i, j = np.floor(x * 4) / 4, np.floor(y * 4) / 4
    s, t = (x - i) * 4, (y - j) * 4
    a, c = valley.h(i, j), valley.h(i + .25, j + .25)
    return a + (s * (valley.h(i + .25, j) - a) + t * (c - valley.h(i + .25, j)) if s >= t
                else t * (valley.h(i, j + .25) - a) + s * (c - valley.h(i, j + .25)))


def tiled(name, x, y, size):
    image = bpy.data.images.load(str(valley.ROOT / 'assets' / name), check_existing=True)
    w, h = image.size
    px = np.empty(w * h * 4, np.float32)
    image.pixels.foreach_get(px)
    px = px.reshape(h, w, 4)[:, :, :3]
    return px[(y / size * h).astype(int) % h, (x / size * w).astype(int) % w]


def ground():
    rng = np.random.default_rng(91)
    x, y = np.meshgrid(np.linspace(*GX, TW, dtype='f'), np.linspace(*GY, TH, dtype='f'))
    def fbm(cells, octaves=5):
        s = sum(horizon.field((TH, TW), rng, cells * 2 * 2 ** i, cells * 2 ** i) * .55 ** i for i in range(octaves))
        return s / s.std()
    n, m, grain = fbm(5), fbm(18, 4), fbm(110, 3)
    mud = tiled('brown_mud_03_Diffuse.jpg', x, y, 2.6) ** 2.2
    grit = tiled('rocky_terrain_02_Diffuse.jpg', x, y, 3.1) ** 2.2
    # Pebbles of the scan shine through the mud, in the warm tone of the local rock.
    soil = (mud * .75 + grit * .35) * np.array([1.0, .86, .70]) * (1 + .13 * n[..., None])
    rgb, a = soil.copy(), np.zeros_like(x)
    rough = np.full_like(x, .93)
    sd = pad_distance(x, y)

    def over(color, alpha, r):
        nonlocal rgb, a, rough
        alpha = np.clip(alpha, 0, 1)
        out = alpha + a * (1 - alpha)
        k = (alpha / np.maximum(out, 1e-5))[..., None]
        rgb = rgb * (1 - k) + np.asarray(color) * k
        rough = rough * (1 - k[..., 0]) + r * k[..., 0]
        a = out
    # Dust film, joints, then soil creeping over the slab edge.
    inside = ramp(-sd, -.02, .05)
    fx = np.abs((x + 2.4 + .8) % 1.6 - .8)
    fy = np.abs((y + 3.01 + .65) % 1.3 - .65)
    joint = np.minimum(fx, fy)
    over(soil * .95, inside * ramp(n * .5 + m * .35, -.1, 1.5) * .62, .95)
    over(soil * .55, inside * (1 - ramp(joint, .008, .045 + .03 * np.clip(m, -1, 1.5))) * .92, .95)
    reach = .13 * n + .06 * m
    over(soil, (1 - ramp(-sd + reach, .06, .42)) * (1 - ramp(sd + reach, .10, .75)), .95)
    # Contact shade and rust where iron stands on stone.
    foot_d = np.min([np.maximum(abs(x - fx0), abs(y - fy0)) - .33 for fx0, fy0 in FEET], axis=0)
    over((.17, .063, .024), (1 - ramp(foot_d + .07 * n, .0, .34)) * .60, .9)
    over((.018, .014, .011), (1 - ramp(foot_d, .0, .11)) * .70, .95)
    for bx, by, bw, bh in BODIES:
        body = np.maximum(abs(x - bx) - bw, abs(y - by) - bh)
        over((.022, .018, .014), (1 - ramp(body + .07 * n, -.2, .55)) * .62, .9)
    # Oil from motor, rams and belt pulley.
    for ox, oy, r in OILS:
        d = np.hypot(x - ox, (y - oy) * 1.25) + .085 * n + .035 * m
        over((.012, .010, .009), (1 - ramp(d, r * .5, r)) * .83 * inside, .24)
    heap = np.hypot((x - DRILL.x) / 1.15, y - DRILL.y) + .10 * n + .05 * m
    over(soil * .72, 1 - ramp(heap, .62 * HEAP, 1.10 * HEAP), .96)
    over(np.array([.10, .105, .115]) * (1 + .3 * grain[..., None]), (1 - ramp(heap, .15 * HEAP, .62 * HEAP)) * .55, .8)
    rim = np.minimum.reduce([x - GX[0], GX[1] - x, y - GY[0], GY[1] - y])
    a *= ramp(rim, 0, .3)
    normal = tiled('brown_mud_03_nor_gl.jpg', x, y, 2.6) * 2 - 1
    normal[..., :2] *= (.9 * np.clip((rough - .3) / .6, 0, 1))[..., None]
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)

    def image(name, data, space, kind):
        im = bpy.data.images.new(name, TW, TH, alpha=data.shape[2] == 4)
        im.colorspace_settings.name = space
        px = np.ones((TH, TW, 4), np.float32)
        px[..., :data.shape[2]] = data
        im.pixels.foreach_set(px.ravel())
        return store(im, name, kind)
    maps = {'color': image('ground_color', np.dstack([np.clip(rgb, 0, 1) ** (1 / 2.2), a]).astype('f'), 'sRGB', 'PNG'),
            'normal': image('ground_normal', normal * .5 + .5, 'Non-Color', 'JPEG'),
            'orm': image('ground_orm', np.dstack([np.ones_like(rough), rough, np.zeros_like(rough)]), 'Non-Color', 'JPEG')}
    # Relief mesh: follows terrain and slab, with an earth ramp instead of the bare step.
    nx, ny = 191, 96
    gx, gy = np.linspace(*GX, nx), np.linspace(*GY, ny)
    verts, uvs, solid = [], [], []
    for j, yy in enumerate(gy):
        for i, xx in enumerate(gx):
            s = float(pad_distance(xx, yy))
            low = terrain_height(xx, yy)
            k = float(1 - ramp(s, .0, .34))
            crust = .020 * np.exp(-((s + .02) / .14) ** 2)
            verts.append((xx, yy, max(low, low * (1 - k)) + .009 + crust + float(mound(xx, yy))))
            uv = i / (nx - 1), j / (ny - 1)
            uvs.append(uv)
            py, px = int(uv[1] * (TH - 1)), int(uv[0] * (TW - 1))
            solid.append(a[max(0, py - 22):py + 23, max(0, px - 22):px + 23].max() > .02)
    faces = [(k, k + 1, k + nx + 1, k + nx) for j in range(ny - 1) for i in range(nx - 1)
             for k in [j * nx + i] if solid[k] or solid[k + nx + 1]]
    data = bpy.data.meshes.new('Erdreich')
    data.from_pydata(verts, [], faces)
    layer = data.uv_layers.new(name='Ground')
    for loop in data.loops:
        layer.data[loop.index].uv = uvs[loop.vertex_index]
    data.polygons.foreach_set('use_smooth', np.ones(len(data.polygons), bool))
    data.materials.append(textured('Erdreich', maps, True))
    bpy.context.collection.objects.link(bpy.data.objects.new('Erdreich', data))


def gravel():
    """Loose stones and tufts tie slab, heap and meadow together."""
    r = random.Random(404)
    u = r.uniform
    for i in range(620):
        if i % 4 == 0:
            a, d = u(0, tau), .35 + abs(r.gauss(0, .42))
            x, y = DRILL.x + d * 1.15 * cos(a), DRILL.y + d * sin(a)
        else:
            t = u(-2.6, 10.6)
            x, y = r.choice([(t, PAD[2] - r.gauss(.02, .20)), (t, PAD[2] - r.gauss(.02, .20)),
                             (t, PAD[3] + r.gauss(.02, .15)), (PAD[0] - r.gauss(.02, .20), u(-3.1, 2.2))])
        s = min(.11, .014 + r.expovariate(38))
        z = 0 if pad_distance(x, y) < 0 else terrain_height(x, y) + .03
        valley.boulder('Scree', x, y, z + float(mound(x, y)) + s * .08, s, s * u(.7, 1), s * u(.5, 1.0))
    for _ in range(330):
        t = u(-2.5, 10.4)
        x, y = r.choice([(t, PAD[2] + r.gauss(-.05, .10)), (PAD[0] + r.gauss(-.05, .10), u(-3, 2.1)),
                         (round((t + 2.4) / 1.6) * 1.6 - 2.4 + u(-.02, .02), PAD[2] + abs(r.gauss(0, .5)))])
        if abs(x - DRILL.x) < 1.1 and abs(y - DRILL.y) < 1.0:
            continue
        base = V((x, y, max(0, terrain_height(x, y)) if pad_distance(x, y) < .1 else terrain_height(x, y)))
        size = u(.05, .17)
        for _ in range(8):
            a = u(0, tau)
            d, w = V((cos(a), sin(a), 0)), V((-sin(a), cos(a), 0)) * u(.004, .009)
            root = base + d * u(0, .035)
            mid, tip = root + Z * size * .6 + d * size * .22, root + Z * size * u(.8, 1.2) + d * size * .75
            valley.batch(r.choice(['Moss', 'Bracken', 'Meadow', 'Gold']),
                         [root - w, root + w, mid + w * .6, mid - w * .6, tip], [(0, 1, 2, 3), (3, 2, 4)])


def build():
    start = time.monotonic()
    stamp = lambda what: print('TIME', what, round(time.monotonic() - start, 1), flush=True)
    kit.miner = swap_miner(kit.miner)
    kit.materials = warm_line(kit.materials)
    valley.stain_machine = red_stain(valley.stain_machine)
    planting = valley.planting

    def plant():
        planting()
        gravel()
    valley.planting = plant
    valley.build()
    stamp('valley')
    for o in HELD:
        bpy.context.collection.objects.link(o)
    bake(next(o for o in HELD if o.name == 'M2_Miner'))
    stamp('bake')
    ground()
    stamp('ground')
    count = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons)
    print('Miner triangles', [(o.name, count(o)) for o in HELD], flush=True)
