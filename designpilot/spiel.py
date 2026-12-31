"""Game version of one building: the lab model in the coordinates of IronFrontier, lighter, with a distant model.

blender --background ... --python spiel.py -- <kind of the game> <output folder> <atlas size>
Atlas size -1 only adds the ends of the overhead line to an earlier export; 0 only takes two quick pictures of the moving parts (bewegung.py).

The lab builds mirror images of the game's port tables (right-handed against left-handed), its line runs .55 m in front of
the cell centre and its belt lies .77 m higher than in the game. All of that is changed before baking, so light and text fit."""
import importlib.util
import json
import sys
from math import cos, radians, sin, tau
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector as V

ROOT = Path(__file__).resolve().parent
kind, out, ATLAS = sys.argv[-3], Path(sys.argv[-2]), int(sys.argv[-1])
folder, part, cells, title = json.loads((ROOT / 'spiel.json').read_text(encoding='utf-8'))[kind]
folder = ROOT / folder
SMALL = folder.name == 'klein'                    # belts, pipes, tracks ...: already in the measures of the game
OFFSET, SINK, PIPE = (0, 0, .90) if SMALL else (.55, .77, .90)      # line beside the cell centre, belt height difference, pipe height in the game
NEAR = cells if SMALL else {1: 14000, 2: 24000, 3: 36000}[cells]     # triangles; small parts have their own number in spiel.json
FAR = max(120, min(880, NEAR // 6) if kind[:4] != 'vehi' else NEAR // 6) if SMALL else {1: 1700, 2: 2700, 3: 3900}[cells]
FAR = dict(smelter=1800, coal_generator=1800, oil_pump=1900, deck_rail=260, stairs=560, pipe=420, power_poleGrid=980, pipe_tee=520, refinery=4900, polymer_plant=4300, rail_station=4800, chemical_plant=4700, alloy_foundry=3300, assembler=3300, freight_depot=3700, storage_bank=3300, wafer_station=3300, electronics_assembler=3300, semiconductor_fab=3200, steelworks=3400, water_treatment=3000).get(kind, FAR)      # thin rails and posts need a little more
if SMALL:
    cells = 1
EDGE = 2 * cells - .03

sys.path[:0] = [str(folder), str(ROOT)]
import anzeigen
import bewegung
import fern
import grund

spec = importlib.util.spec_from_file_location('bauten', folder / 'bauten.py')
bauten = importlib.util.module_from_spec(spec)
sys.modules['bauten'] = bauten
spec.loader.exec_module(bauten)


def modules(m, seen):
    if id(m) in seen:
        return
    seen[id(m)] = m
    for v in list(vars(m).values()):
        if type(v) is type(sys) and str(ROOT) in str(getattr(v, '__file__', '')):
            modules(v, seen)


found = {}
modules(bauten, found)
found = list(found.values())
for m in found:
    if getattr(m, 'PORT', None) == 1.06:
        m.PORT = PIPE + SINK
g = next(m for m in found if Path(m.__file__).parent.name == 'gebaeude')
base, kit = g.base, g.kit
gates = next((m for m in found if Path(m.__file__).name == 'teile.py'), None)
if not gates:                                    # the oldest buildings do not know the shared parts; they get the gates built with their own kit
    import teile as gates
    gates.kit, gates.base = kit, base
for m in found:
    for name in ('inlet', 'outlet'):
        if m is not gates and hasattr(m, name):
            setattr(m, name, getattr(gates, name))
write_label = kit.label


def label(text, c, size, u=V((1, 0, 0)), v=V((0, 0, 1))):
    """Buildings are told apart by their shape, only small parts keep a label. It is mirrored in itself: it reads correctly once the part is mirrored."""
    if not SMALL:
        return
    before = set(bpy.data.objects)
    if len(text) > 6:
        size, text = size * min(1, len(text) / len(title)), title
    write_label(text, c, size, u, v)
    for o in set(bpy.data.objects) - before:
        o.data.transform(Matrix.Scale(-1, 4, V((1, 0, 0))))
        o.data.flip_normals()


kit.label = label


def side_ports():
    """Ports on the front and rear also move to the cell centre and out to the new edge; a trough bridges the gap behind them."""
    turned = {3: V((-OFFSET, -OFFSET, 0)), 1: V((OFFSET, -OFFSET, 0))}
    for m in found:
        if m.__name__ == 'teile' and hasattr(m, 'pose'):
            pose = m.pose
            m.pose = lambda n, u, v, side: Matrix.Translation(turned.get(side, V())) @ pose(n, u, v, side)
        if Path(m.__file__).parent.name == 'gebaeude3' and hasattr(m, 'posed'):        # the assembler places its front inlet itself
            posed = m.posed
            m.posed = lambda t: posed(Matrix.Translation(turned[3]) @ t if t.to_euler().z > 1.5 and t.translation.xy == V((-2, -2)) else t)


def bridges():
    for v in BRIDGES.get(kind, ()):
        x, y = -(cells - 1) * 2 + 4 * v, -2 * cells + .72
        kit.box('Feed trough', (x, y, 1.12), (1.06, 1.0, .44), 'Graphite', .02)
        kit.box('Feed belt', (x, y, 1.36), (.86, 1.0, .05), 'Rubber', .005)
        for s in (-1, 1):
            kit.box('Trough rim', (x + s * .49, y, 1.40), (.09, 1.0, .16), 'Accent', .01)


BRIDGES = dict(assembler=[0], chemical_plant=[1], pcb_line=[0], electronics_assembler=[0], alloy_foundry=[0], battery_factory=[0, 1], consumer_goods_factory=[0])      # front inlets


def triangles(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def reduce(o, count):
    n = triangles(o)
    if n <= count:
        return
    m = o.modifiers.new('Reduce', 'DECIMATE')
    m.ratio = count / n
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier='Reduce')


def row(y):
    """Depth in the game of a point of the lab."""
    if SMALL:
        return y
    y = (y + OFFSET) * depth
    if y > EDGE - 1:                             # no port lies this far back; what sticks out behind is pushed in
        y = EDGE - 1 + (y - EDGE + 1) / max(1, rear * depth - EDGE + 1)
    return y


def into_game(o):
    """Belt axis to the cell centre, belt to the height of the game, mirrored; what lies in the ground is dropped."""
    b = bmesh.new()
    b.from_mesh(o.data)
    layer = b.faces.layers.int.get('move')
    for v in b.verts:
        x, y, z = v.co
        p = PARTS[v.link_faces[0][layer] - 1] if layer and v.link_faces and v.link_faces[0][layer] else None
        if p and any(k[4] for k in p['path']) and abs(p['axis'].y) < .9:         # what turns must stay round where the building is squeezed
            d = v.co - p['pivot']
            along = p['axis'] * d.dot(p['axis'])
            x, y, z = p['pivot'] + along + (d - along) * p['scale']
            y = row(p['pivot'].y) + y - p['pivot'].y
        else:
            y = row(y)
        v.co = (-y, -x, z - SINK)
    bmesh.ops.reverse_faces(b, faces=b.faces)
    bmesh.ops.delete(b, geom=[f for f in b.faces if all(v.co.z < -.03 for v in f.verts)], context='FACES')
    for v in b.verts:
        v.co.z = max(v.co.z, -.08)
    b.to_mesh(o.data)
    b.free()


def split(o, i, name, mark='move'):
    """The faces of moving part i as an object of their own."""
    q = o.copy()
    q.data = o.data.copy()
    q.name = name
    b = bmesh.new()
    b.from_mesh(q.data)
    layer = b.faces.layers.int.get(mark)
    bmesh.ops.delete(b, geom=[f for f in b.faces if not layer or f[layer] != i], context='FACES')
    b.to_mesh(q.data)
    empty = not b.faces
    b.free()
    if empty:
        bpy.data.objects.remove(q)
        return None
    bpy.context.collection.objects.link(q)
    return q


def strip(name, colors, alphas=None):
    """Tiny texture with one field per colour."""
    image = bpy.data.images.new(name, 64, 4, alpha=bool(alphas))
    srgb = lambda c: 12.92 * c if c <= .0031308 else 1.055 * c ** (1 / 2.4) - .055
    row = []
    for i in range(64):
        k = i * len(colors) // 64
        row += [srgb(min(1, v)) for v in colors[k]] + [alphas[k] if alphas else 1]
    image.pixels = row * 4
    image.file_format = 'PNG'
    image.pack()
    return image


def shader(m):
    return next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')


def glow(o):
    """One material for all lamps and one for all glass: a strip of colours, each face points at its own."""
    clear = [shader(m).inputs['Alpha'].default_value < .99 for m in o.data.materials]
    made = []
    for glass in (False, True):
        used = [i for i, c in enumerate(clear) if c == glass]
        faces = [p.index for p in o.data.polygons if p.material_index in used]
        if not faces:
            continue
        q = o.copy()
        q.data = o.data.copy()
        q.name = part + ('_Glass' if glass else '_Lamp')
        bpy.context.collection.objects.link(q)
        b = bmesh.new()
        b.from_mesh(q.data)
        bmesh.ops.delete(b, geom=[f for f in b.faces if f.material_index not in used], context='FACES')
        b.to_mesh(q.data)
        b.free()
        inputs = [shader(o.data.materials[i]).inputs for i in used]
        light = [[c * s['Emission Strength'].default_value for c in s['Emission Color'].default_value[:3]] for s in inputs]
        power = max(1e-3, max(map(max, light)))
        for layer in list(q.data.uv_layers):
            q.data.uv_layers.remove(layer)
        uv = q.data.uv_layers.new(name='Atlas').data
        for p in q.data.polygons:
            for i in p.loop_indices:
                uv[i].uv = ((used.index(p.material_index) + .5) / len(used), .5)
            p.material_index = 0
        m = bpy.data.materials.new(q.name)
        m.use_nodes = True
        s, links = shader(m), m.node_tree.links
        if power > .01:
            t = m.node_tree.nodes.new('ShaderNodeTexImage')
            t.image = strip(q.name + '_glow', [[c / power for c in v] for v in light])
            links.new(t.outputs[0], s.inputs['Emission Color'])
            s.inputs['Emission Strength'].default_value = power
        t = m.node_tree.nodes.new('ShaderNodeTexImage')
        t.image = strip(q.name + '_color', [x['Base Color'].default_value[:3] for x in inputs], [x['Alpha'].default_value for x in inputs] if glass else None)
        links.new(t.outputs[0], s.inputs['Base Color'])
        if glass:
            links.new(t.outputs[1], s.inputs['Alpha'])
            s.inputs['Roughness'].default_value = .08
            m.surface_render_method = 'BLENDED'
        q.data.materials.clear()
        q.data.materials.append(m)
        made.append(q)
    bpy.data.objects.remove(o)
    return made


def smelter():
    """The arc smelter stands in the scene of ../linie, eight metres to the right."""
    li = g.li
    kit.M['Arc'] = base.lamp('Arc', (.70, .86, 1.0), 11.0)
    for key, color, strength in (('Furnace_Ember', (.60, .060, .006), 1.9), ('Molten_Crust', (.42, .040, .006), .9), ('Refractory_Brick', (.30, .035, .010), .6)):
        b = shader(kit.M[key]).inputs
        b['Emission Color'].default_value, b['Emission Strength'].default_value = (*color, 1), strength
    with g.at(-8):
        for build in (li.chassis, li.vessel, li.hot_chamber, li.roof, li.mast, li.power, li.inlet, li.casting):
            build()
        li.m3.line_head(*li.HEAD)
        with g.at(-2.85, -.62):
            li.controls()
    # The game takes the ingots at the cell centre and higher up: a cleated belt lifts them from the table into the outlet.
    a, b, x = V((1.38, -1.62, .84)), V((1.38, -.62, 1.36)), V((1, 0, 0))
    li.bar('Lift belt', a, b, .62, .07, 'Rubber', .01)
    for s in (-1, 1):
        li.bar('Lift side', a + x * s * .35, b + x * s * .35, .07, .20, 'Shell', .015)
        li.bar('Lift edge', a + x * s * .35 + V((0, 0, .11)), b + x * s * .35 + V((0, 0, .11)), .075, .025, 'Accent', .005)
        kit.box('Lift leg', (1.38 + s * .30, -.80, .95), (.08, .08, .50), 'Graphite', .01)
    for i in range(7):
        q = a.lerp(b, (i + .5) / 7) + V((0, 0, .06))
        kit.box('Cleat', q, (.56, .03, .06), 'Machined_Steel', .004)
    for i, mat in ((1, 'Machined_Steel'), (4, 'Machined_Steel')):
        kit.box('Ingot', a.lerp(b, (i + 1) / 7) + V((0, 0, .10)), (.50, .15, .09), mat, .02)
    kit.box('Outlet floor', (1.42, -.45, 1.34), (.70, .60, .06), 'Rubber', .01)
    g.outlet()


def closed(path):
    """The game wants every path to end where it began: a flow that ends one piece further jumps back at the very end, unseen."""
    t, *last = path[-1]
    if max(map(abs, last[:3])) < 1e-6 and abs(sin(3 * radians(last[3]))) < .005:
        return path
    return [*path[:-1], (1 - 5e-4, *last), (1, 0, 0, 0, 0)]


def lamp_spot(o):
    """Highest flat place near the outside for the status lamp of the game, as x, y, z of the game."""
    best, mark = None, o.data.attributes.get('move')
    for p in o.data.polygons:
        if mark and mark.data[p.index].value:    # the lamp stands still
            continue
        if p.normal.z > .97 and p.area > .03 and max(abs(p.center.x), abs(p.center.y)) < EDGE - .25:
            if best is None or p.center.z > best.z:
                best = p.center.copy()
    return [round(c, 3) for c in (-best.x, best.z, -best.y)]


bpy.ops.wm.read_factory_settings(use_empty=True)
kit.M.clear()
kit.FIXINGS.clear()
kit.materials()
if not SMALL:
    base.DUST = (.150, .092, .098)               # rust-violet iron dust of the planet
g.finishes()
kit.M['Cast'] = base.finish('Cast', (.040, .030, .037), .15, .62, 'plain', .014, 0, .28)      # foundations: the ground of the planet, melted and cast
kit.RNG.seed(500 + len(part))
side_ports()
if not SMALL:
    bewegung.watch(found, kind)
{'smelter': smelter}.get(kind, bauten.PARTS.get(part))()
bridges()
bpy.context.view_layer.update()
# Where the overhead line ends: the three terminals on the roof or on the arm of the mast.
ends = ('Line terminal', 'Line clamp')
HEAD = [o.matrix_world @ (sum((V(c) for c in o.bound_box), V()) / 8) for o in bpy.data.objects if o.name.split('.')[0] in ends]
bewegung.pick(kind)
SHOW = getattr(bauten, 'SHOW', None) or anzeigen.displays(kind, kit, base.lamp)      # the newer buildings bring their own
if not ATLAS:
    out.mkdir(parents=True, exist_ok=True)
    bewegung.look(str(out / kind))
    print('MOVES', kind, [(len(p['objects']), p['period'], p['like']) for p in bewegung.PARTS], flush=True)
    sys.exit()
kit.FIXINGS.clear()                              # bolts are smaller than a pixel at playing distance
base.HERE, base.ATLAS = out, ATLAS
PARTS = bewegung.PARTS
everything = [o for o in bpy.data.objects]
for o in everything:
    o.select_set(True)
bpy.context.view_layer.objects.active = everything[0]
bpy.ops.object.make_single_user(object=True, obdata=True)
bpy.ops.object.convert(target='MESH')
for i, p in enumerate(PARTS):                    # the mark survives joining, thinning out and baking
    for o in p['objects']:
        mark = o.data.attributes.new('move', 'INT', 'FACE')
        mark.data.foreach_set('value', [i + 1] * len(o.data.polygons))
fern.mark(everything)
print('RAW', kind, sum(map(triangles, bpy.data.objects)), flush=True)
held = base.gather(list(bpy.data.objects), part + '_')
for o in held:
    bpy.context.collection.objects.link(o)
rear = max(v.co.y for o in held for v in o.data.vertices if v.co.z > SINK + .03) + OFFSET
front = -min(v.co.y for o in held for v in o.data.vertices if v.co.z > SINK + .03) - OFFSET
# Only single cells may be squeezed: the rows of larger buildings must keep the 4 m grid.
depth = min(1, EDGE / max(rear, front)) if cells == 1 and not SMALL else 1
head = sorted([round(c, 3) for c in (row(p.y), p.z - SINK, p.x)] for p in HEAD)
if ATLAS < 0:                                    # only adds the line terminals to an earlier export
    table = out / (kind + '.json')
    table.write_text(json.dumps({**json.loads(table.read_text()), 'head': head}, indent=1))
    print('HEAD', kind, head, flush=True)
    sys.exit()
for p in PARTS:
    p['scale'] = min(1, (row(p['pivot'].y + .1) - row(p['pivot'].y - .1)) / .2)
body = next(o for o in held if o.name == part + '_Miner')
body.name = part
for o in held:
    into_game(o)
root = None
if not SMALL and kind not in ('water_pump', 'miner') and kind[:8] != 'workshop':      # the pump stands on piles, the drill goes into the open vein, the workshop is put up on the grass
    before = set(bpy.data.objects)
    root = grund.build([body], cells, kit, len(part) * 7 + cells)
    cast = [o for o in bpy.data.objects if o not in before]
    bpy.ops.object.select_all(action='DESELECT')
    for o in cast:
        o.select_set(True)
    bpy.context.view_layer.objects.active = cast[0]
    bpy.ops.object.make_single_user(object=True, obdata=True)
    bpy.ops.object.convert(target='MESH')
    for o in cast:
        for v in o.data.vertices:                # the game allows .4 m beyond the cells
            v.co.x, v.co.y = (max(-2 * cells - .36, min(2 * cells + .36, c)) for c in v.co.xy)
        mark = o.data.attributes.new('root', 'INT', 'FACE')
        mark.data.foreach_set('value', [1] * len(o.data.polygons))
start = triangles(body)
raw = body.copy()                                # the far model is chosen from the parts before they are thinned out
raw.data = body.data.copy()
raw.name = 'Raw'
reduce(body, NEAR - (sum(map(triangles, cast)) if root else 0))
if root:                                         # joined now, so that it is neither thinned out nor bent
    bpy.ops.object.select_all(action='DESELECT')
    for o in (*cast, body):
        o.select_set(True)
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.join()
for o in held:
    if o is not body:
        reduce(o, NEAR // 6)
spot = bauten.LAMPS.get(kind) if SMALL else lamp_spot(body)
base.bake(body, part)
lamps, ore = (next((o for o in held if o.name == part + end), None) for end in ('_Lamp', '_Ore'))
if ore:                                          # loose ore has no place in the atlas either
    bpy.ops.object.select_all(action='DESELECT')
    ore.select_set(True)
    lamps.select_set(True)
    bpy.context.view_layer.objects.active = lamps
    held.remove(ore)
    bpy.ops.object.join()
if lamps:
    held.remove(lamps)
    held += glow(lamps)
distant = fern.build(raw, [o for o in held if o is not body], part, FAR, depth, root, SMALL)
distant = fern.paint(distant, body, part, base)
bpy.data.objects.remove(raw)
firsts, moving, count = {}, [], len(held)
for i, p in enumerate(PARTS):
    x, y, z = p['pivot']
    place = [round(c, 4) for c in (row(y), z - SINK, x)]
    if p['like'] and p['like'] in firsts:        # the same fan again: only one more place
        firsts[p['like']]['at'].append(place)
        continue
    n = len(moving)
    made = [split(o, i + 1, f'{part}_Move{n}{o.name[len(part):]}') for o in held[:count]]
    assert any(made), f'part {i} is empty'
    held += [o for o in made if o]
    a = p['axis']
    entry = dict(at=[place], axis=[round(c, 4) for c in (a.y, a.z, a.x)], period=p['period'],
                 path=[[round(c, 4) for c in (t, dy * depth, dz, dx, radians(w))] for t, dx, dy, dz, w in closed(p['path'])])
    moving.append(entry)
    if p['like']:
        firsts[p['like']] = entry
if PARTS:
    for o in held[:count]:                       # what moves is no longer part of the building
        b = bmesh.new()
        b.from_mesh(o.data)
        layer = b.faces.layers.int.get('move')
        if layer:
            bmesh.ops.delete(b, geom=[f for f in b.faces if f[layer]], context='FACES')
        b.to_mesh(o.data)
        b.free()
if root:                                         # what lies in the ground is a mesh of its own: the game checks it on its own
    under = split(body, 1, part + '_Root', 'root')
    b = bmesh.new()
    b.from_mesh(body.data)
    layer = b.faces.layers.int['root']
    bmesh.ops.delete(b, geom=[f for f in b.faces if f[layer]], context='FACES')
    b.to_mesh(body.data)
    b.free()
    held.append(under)
size = [round(c, 2) for c in (max(v.co.x for v in body.data.vertices), max(v.co.y for v in body.data.vertices), max(v.co.z for v in body.data.vertices))]
low = [round(c, 2) for c in (min(v.co.x for v in body.data.vertices), min(v.co.y for v in body.data.vertices), min(v.co.z for v in body.data.vertices))]
if not SMALL and max(-min(low[:2]), *size[:2]) > 2 * cells + .19:
    print('WARN', kind, 'wider than the game allows:', low, size, flush=True)
info = dict(kind=kind, part=part, cells=cells, depth=round(depth, 3), lamp=spot, triangles={o.name: triangles(o) for o in [*held, *distant]}, before=start, low=low, high=size, moving=moving, head=head,
            show=[{**q, 'at': [round(c, 3) for c in (row(q['at'][1]), q['at'][2] - SINK, q['at'][0])]} for q in SHOW])
out.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(out / (kind + '.glb')), export_format='GLB', export_apply=True, export_yup=True, export_animations=False,
                          export_extras=False, export_image_format='WEBP', export_image_quality=82)
info['bytes'] = (out / (kind + '.glb')).stat().st_size
(out / (kind + '.json')).write_text(json.dumps(info, indent=1))
print('GAME', json.dumps({k: v for k, v in info.items() if k not in ('moving', 'show')}), len(moving), flush=True)
