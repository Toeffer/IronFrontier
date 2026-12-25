"""Moving parts of the buildings for the game: which objects move, around which point and along which path.

A path is a list of keys (t, dx, dy, dz, degrees) over one round, t from 0 to 1, in lab coordinates; the game runs straight
from key to key. period is the length of a round in ticks (ten per second), 0 stands for one job of the machine.
watch() is called before a building is made: it notes what the shared builders (fan, robot, crane ...) produce.
pick() is called afterwards and finds the special parts of single machines by name and place."""
from math import acos, atan2, cos, degrees, radians, sin, sqrt

import bpy
from mathutils import Matrix, Vector as V

X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))
TURN = [(0, 0, 0, 0, 0), (1, 0, 0, 0, 360)]
# Degrees every robot of a kind swings to, in the order in which they are built.
SWING = {}
PARTS = []


def eased(*keys):
    """Keys with a soft start and stop between them."""
    path = [keys[0]]
    for a, b in zip(keys, keys[1:]):
        if a[0] == b[0]:
            continue
        steps = 6 if a[1:] != b[1:] else 1
        for i in range(1, steps + 1):
            q = i / steps
            s = q * q * (3 - 2 * q)
            path.append((a[0] + (b[0] - a[0]) * q, *(u + (v - u) * s for u, v in zip(a[1:], b[1:]))))
    return path


def there_and_back(d=(0, 0, 0), angle=0, out=.40, hold=.55, back=.95):
    return eased((0, 0, 0, 0, 0), (out, *d, angle), (hold, *d, angle), (back, 0, 0, 0, 0), (1, 0, 0, 0, 0))


def add(objects, pivot, axis, path, period=0, like=None):
    """like: a key; parts with the same key are equal, only the first one is exported and shown at every place."""
    objects = list(objects)
    assert objects, 'Nothing to move'
    PARTS.append(dict(objects=objects, pivot=V(pivot), axis=V(axis).normalized(), path=path, period=period, like=like))


def plain(o):
    return o.name.split('.')[0]


def wrap(found, name, note):
    originals = {id(vars(m)[name]) for m in found if callable(vars(m).get(name))}
    for m in found:
        f = vars(m).get(name)
        if callable(f) and id(f) in originals:
            def run(*args, _f=f, **kw):
                before = set(bpy.data.objects)
                result = _f(*args, **kw)
                note([o for o in bpy.data.objects if o not in before], *args, **kw)
                return result
            setattr(m, name, run)


def watch(found, kind):
    swing = list(SWING.get(kind, []))

    def fan(made, c, n, r=.285):
        n = V(n).normalized()
        add([o for o in made if plain(o) in ('Fan blade', 'Fan hub')], c, n, TURN, 14 if r > .8 else 9, ('fan', round(r, 3), *(round(v, 2) for v in n)))

    def robot(made, foot, *_, **__):
        angle = swing.pop(0) if swing else 60
        fixed = ('Robot plinth', 'Robot band')
        add([o for o in made if plain(o) not in fixed], foot, Z, there_and_back(angle=angle))

    def gantry(made, x0, x1, y0, y1, z, x, *_, **__):
        a, b = x0 + .75 - x, x1 - .75 - x
        add([o for o in made if plain(o) not in ('Crane rail', 'Rail head')], (x, 0, z), Z, there_and_back((a if -a > b else b, 0, 0), out=.42, hold=.5, back=.92), 240)

    def stacker(made, x0, x1, y, x, z0, z1, shelf, w=.62):
        a, b = x0 + w / 2 + .22 - x, x1 - w / 2 - .22 - x
        add([o for o in made if plain(o) not in ('Stacker rail', 'Stacker guide')], (x, y, z0), Z,
            eased((0, 0, 0, 0, 0), (.22, a, 0, 0, 0), (.36, a, 0, 0, 0), (.68, b, 0, 0, 0), (.82, b, 0, 0, 0), (1, 0, 0, 0, 0)), 160)

    def glass_tank(made, x, y, *_, **__):
        stirrer = [o for o in made if plain(o) in ('Stirrer', 'Blade')]
        if stirrer:
            add(stirrer, (x, y, 0), Z, TURN, 22, ('stirrer', *(_[:3])))

    for name, note in dict(fan=fan, robot=robot, gantry=gantry, stacker=stacker, glass_tank=glass_tank).items():
        wrap(found, name, note)


def pick(kind):
    bpy.context.view_layer.update()
    centre = {o: sum(((o.matrix_world @ V(c)) for c in o.bound_box), V()) / 8 for o in bpy.data.objects}

    def those(*names, where=lambda c: True):
        return [o for o, c in centre.items() if plain(o) in names and where(c)]

    def near(p, r):
        return lambda c: (c.xy - V(p[:2])).length < r

    if kind == 'constructor':                    # the slide with its die comes down on the blank
        fixed = ('Roller screw', 'Screw thread', 'Guide pin', 'Energy chain')
        slide = [o for o, c in centre.items() if 2.05 < c.z < 2.95 and abs(c.x) < 1.0 and -.70 < c.y < .62 and plain(o) not in fixed
                 and max(o.dimensions) < 2.2 and o.dimensions.z < .8]
        add(slide, (0, -.12, 2.62), Z, there_and_back((0, 0, -.55), out=.45, hold=.52))
    elif kind == 'smelter':                      # the electrodes are lowered and raised while the arc burns
        moving = ('Electrode', 'Electrode joint', 'Arm carriage', 'Electrode arm', 'Copper bar', 'Bar holder', 'Electrode clamp', 'Clamp band', 'Clamp jaw')
        add(those(*moving), (0, 0, 3.4), Z, there_and_back((0, 0, .16), out=.5, hold=.5, back=1), 40)
    elif kind == 'coke_oven':
        moving = ('Door', 'Door strap', 'Door shoe', 'Door lug')
        add(those(*moving), (0, -.20, 3.24), Z, there_and_back((0, 0, -.30), out=.25, hold=.75, back=1))
    elif kind == 'steelworks':
        add(those('Shear blade', 'Blade holder'), (2.245, 0, 1.9), Z, eased((0, 0, 0, 0, 0), (.7, 0, 0, 0, 0), (.8, 0, 0, -.13, 0), (.9, 0, 0, 0, 0), (1, 0, 0, 0, 0)))
        lance = those('Lance carriage', 'Oxygen lance')
        add(lance, centre[lance[0]], Z, there_and_back((0, 0, .45), out=.12, hold=.3, back=.45))
    elif kind == 'miner':                        # the string turns while the top drive feeds it slowly down and lifts it again
        path = lambda turns: [(0, 0, 0, 0, 0), (.85, 0, 0, -.15, 306 * turns), (1, 0, 0, 0, 360 * turns)]
        add(those('Drill string', 'Auger flight', 'Drill chuck'), (0, 0, 0), Z, path(10), 120)
        drive = ('Motor core', 'Status ring', 'Motor band', 'Cover', 'Bolt recess', 'Cooling fin', 'Winding', 'Carriage block', 'Carriage arm', 'Feed rod')
        add(those(*drive, where=lambda c: c.xy.length < .80 and 2.3 < c.z < 3.95), (0, 0, 2.9), Z, path(0), 120)
    elif kind.startswith('vehicle_'):            # the period of a wheel is its circumference in metres: it rolls with the way driven
        for hub in those('Tyre', 'Train wheel'):
            c, r = centre[hub], .32 if kind[8] != 't' else hub.dimensions.z / 2
            wheel = those('Tyre', 'Tread', 'Wheel dish', 'Wheel ring', 'Wheel spoke', 'Wheel hub', 'Train wheel', 'Wheel hole', where=lambda q: (q - c).length < .40 and q.y * c.y > 0)
            add(wheel, c, Y, TURN, round(2 * 3.14159265 * r, 4), ('wheel', c.y > 0))
    elif kind == 'water_pump':
        wheel = those('Pump shaft', 'Impeller blade')
        add(wheel, centre[those('Pump shaft')[0]], Z, TURN, 9)
    elif kind == 'fuel_miner':
        add(those('Auger core', 'Auger flight'), centre[those('Auger core')[0]], Z, TURN, 12)
    elif kind == 'polymer_plant':
        add(those('Screw core', 'Screw flight'), centre[those('Screw core')[0]], X, TURN, 14)
    elif kind == 'coal_generator':
        add(those('Screw shaft', 'Screw flight'), centre[those('Screw shaft')[0]], X, TURN, 18)
    elif kind == 'water_treatment':
        c, wide = centre[those('Bridge')[0]], those('Bridge')[0].dimensions.x / 2 + .1
        add(those('Bridge', 'Bridge beam', 'Rail post', 'Handrail', 'Bridge drive', 'Scraper', where=lambda q: (q - c).length < wide), c, Z, TURN, 200)
    elif kind == 'wafer_station':
        c = (1.75, -1.85)
        add(those('Carousel hub', 'Carousel arm', 'Spindle', 'Spindle motor', 'Polishing head', 'Wafer', where=near(c, .95)), (*c, 1.3), Z, TURN, 60)
    elif kind == 'semiconductor_fab':
        c = (-.05, -.75)
        add(those('Transfer hub', 'Transfer arm', 'Wafer', where=near(c, .75)), (*c, 1.9), Z,
            eased((0, 0, 0, 0, 0), (.15, 0, 0, 0, 60), (.3, 0, 0, 0, 60), (.45, 0, 0, 0, 180), (.6, 0, 0, 0, 180), (.8, 0, 0, 0, -60), (.9, 0, 0, 0, -60), (1, 0, 0, 0, 0)))
    elif kind == 'pcb_line':
        add(those('Printer head'), (-2.45, -.55, 1.98), Z, there_and_back((0, -.55, 0), out=.25, hold=.3, back=.55))
        heads = sorted(those('Placing head'), key=lambda o: centre[o].x)
        for o, s in zip(heads, (-1, 1)):
            c = centre[o]
            nozzles = those('Nozzle', where=lambda q: abs(q.x - c.x) < .25)
            add([o, *nozzles], c, Z, eased(*((t, 0, -s * v, 0, 0) for t, v in ((0, 0), (.15, .42), (.3, .42), (.45, 0), (.55, 0), (.7, .3), (.85, .3), (1, 0)))))
    elif kind == 'aluminum_plant':
        trolley = those('Trolley', 'Trolley rod', 'New anode', where=lambda c: abs(c.x + 1.9) < .1 and c.z > 3.0)
        add(trolley, (-1.9, 0, 3.8), Z, there_and_back((4.4, 0, 0)), 160)
    elif kind == 'alloy_foundry':                # every job fills one mould, then the table moves on by one place
        m = (1.85, -1.55)
        add(those('Carousel', 'Mould', 'Mould band', 'Mould fill'), (*m, 1.2), Z, eased((0, 0, 0, 0, 0), (.75, 0, 0, 0, 0), (1, 0, 0, 0, 60)))
        bucket = those('Charge bucket', 'Lift shoe') + those('Ingot', where=lambda c: c.y < -1.9 and c.z > 2.2)
        add(bucket, (-1.95, -2.2, 2.3), Z, there_and_back((0, 0, 1.85), out=.35, hold=.45, back=.8))
    elif kind == 'consumer_goods_factory':
        shut = those('Mould', where=lambda c: c.x > -.2) + those('Press plate', 'Plate band', where=lambda c: abs(c.x - .25) < .1)
        add(shut + those('Press ram'), (.25, 0, 1.95), Z, there_and_back((.28, 0, 0), out=.15, hold=.35, back=.5))
    elif kind == 'farm':
        for front in (True, False):
            s = 1 if front else -1
            parts = those('Harvester', 'Harvester mast', 'Harvester arm', 'Harvester grip', where=lambda c: (c.y < .5) == front)
            add(parts, (0, 0, 3), Z, there_and_back((s * 2.6, 0, 0)), 300)
    elif kind == 'supply_hub':
        for guard in those('Rotor guard'):
            c = centre[guard]
            add(those('Rotor blade', where=near(c, .33)), c, Z, TURN, 5, 'rotor')
    elif kind == 'oil_pump':
        oil_pump(those, centre)


def oil_pump(those, centre):
    """Crank, connecting rods, beam and well rod follow from each other; the lengths stay the same all round."""
    y, pivot, hub = .42, V((.10, .42, 3.10)), V((1.30, .42, 1.86))
    tilt, start = radians(-9), radians(208)
    turn = lambda a: Matrix.Rotation(a, 3, 'Y')
    tail0 = turn(tilt) @ V((1.24, 0, -.10))
    pin = lambda a: hub + V((cos(a), 0, sin(a))) * .34
    length, reach = (pivot + tail0 - pin(start)).length, tail0.length
    rest = atan2(tail0.z, tail0.x)
    keys = 24
    crank, rods, beam, rod = [], [], [], []
    for i in range(keys + 1):
        t = i / keys
        p = pin(start - t * 2 * radians(180))    # turning about +Y runs from Z to X
        d = p - pivot
        u = atan2(d.z, d.x) + acos((reach ** 2 + d.length ** 2 - length ** 2) / (2 * reach * d.length))
        tail = pivot + V((cos(u), 0, sin(u))) * reach
        rock = -(u - rest)
        lean = lambda a, b: atan2((b - a).x, (b - a).z)
        crank.append((t, 0, 0, 0, 360 * t))
        rods.append((t, *(p - pin(start)), degrees(lean(p, tail) - lean(pin(start), pivot + tail0))))
        beam.append((t, 0, 0, 0, degrees(rock)))
        rod.append((t, 0, 0, 1.30 * sin(rock), 0))
    add(those('Crank', 'Counterweight', 'Crank pin', 'Crank shaft'), hub, Y, crank, 40)
    add(those('Connecting rod') + those('Rod eye', where=lambda c: (c - pin(start)).length < .8 and c.z < 2.3), pin(start), Y, rods, 40)
    fixed = ('Pivot bearing', 'Pivot light', 'Bridle')
    add([o for o, c in centre.items() if abs(c.y - y) < .22 and c.z > 2.55 and -1.6 < c.x < 1.5 and plain(o) not in fixed and o.dimensions.z < 1.6]
        + those('Rod eye', where=lambda c: c.z >= 2.3), pivot, Y, beam, 40)
    add(those('Bridle', 'Carrier bar', 'Polished rod', 'Rod clamp'), (-1.2, y, 2.3), Z, rod, 40)


def pose(t):
    """Show all parts at time t, for the quick look."""
    for p in PARTS:
        a, b = next((a, b) for a, b in zip(p['path'], p['path'][1:]) if a[0] <= t <= b[0])
        q = (t - a[0]) / max(1e-9, b[0] - a[0])
        _, x, y, z, angle = (u + (v - u) * q for u, v in zip(a, b))
        m = Matrix.Translation(p['pivot'] + V((x, y, z))) @ Matrix.Rotation(radians(angle), 4, p['axis']) @ Matrix.Translation(-p['pivot'])
        for o in p['objects']:
            o.matrix_world = m @ o.matrix_world


def look(path, times=(0, .5)):
    """Rest and end position side by side; moving parts in orange. No baking."""
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.color_type = 'OBJECT'
    scene.display.shading.light = 'STUDIO'
    scene.display.shading.show_cavity = True
    scene.render.resolution_x, scene.render.resolution_y = 640, 560
    for p in PARTS:
        for o in p['objects']:
            o.color = (1, .35, .02, 1)
    for o in bpy.data.objects:
        if tuple(o.color)[1] > .9:
            o.color = (.62, .66, .70, .12 if o.data.materials and 'Glas' in o.data.materials[0].name else 1)
    points = [o.matrix_world @ V(c) for o in bpy.data.objects for c in o.bound_box]
    top, wide = max(p.z for p in points), max(max(abs(p.x), abs(p.y)) for p in points)
    cam = bpy.data.objects.new('Look', bpy.data.cameras.new('Look'))
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.data.type, cam.data.ortho_scale = 'ORTHO', max(wide * 2.55, top * 1.5)
    d = V((.42, -1, .62)).normalized()
    cam.location = V((0, 0, top * .45)) + d * 40
    cam.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    rest = {o: o.matrix_world.copy() for p in PARTS for o in p['objects']}
    for i, t in enumerate(times):
        for o, m in rest.items():
            o.matrix_world = m
        pose(t)
        scene.render.filepath = f'{path}-{i}.png'
        bpy.ops.render.render(write_still=True)
