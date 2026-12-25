"""Places the finished models of a bauten.py on a wider slab in the valley of ../natur.

Also run by ../gebaeude2/variant.py: `bauten` is always the module next to the scene being built."""
import importlib.util
import random
import time
from math import cos, sin, tau
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector as V

import bauten
import valley

HERE = Path(bauten.__file__).resolve().parent
base = bauten.base
# Outer edges of the added tiles (1.6 x 1.3 m grid).
RECTS = [(-2.4 + 1.6 * a, -.8 + 1.6 * b, -3.01 + 1.3 * c, -1.71 + 1.3 * d) for (a, b), (c, d) in bauten.SLABS]
OLD = base.PAD


def outside(r, x, y):
    dx, dy = max(r[0] - x, x - r[1]), max(r[2] - y, y - r[3])
    return max(dx, dy)


def height(x, y):
    """valley.h, levelled where slab was added; the meadow fades in over about 1.2 m."""
    d = max(0, min(outside(r, x, y) for r in RECTS) - .16)
    return -.068 + (plain(x, y) + .068) * min(1, d * .85)


plain, valley.h = valley.h, height

spec = importlib.util.spec_from_file_location('natur_variant', Path(__file__).resolve().parent.parent / 'natur' / 'variant.py')
natur = importlib.util.module_from_spec(spec)
spec.loader.exec_module(natur)


def pad_distance(x, y):
    """Signed distance to the slab outline, given as overlapping rectangles."""
    out = np.inf
    for x0, x1, y0, y1 in bauten.OUTLINE:
        dx, dy = np.maximum(x0 - x, x - x1), np.maximum(y0 - y, y - y1)
        out = np.minimum(out, np.where((dx > 0) & (dy > 0), np.hypot(dx, dy), np.maximum(dx, dy)))
    return out


natur.base = base
base.HERE = HERE
base.pad_distance = pad_distance
west, south = min(r[0] for r in RECTS), min(OLD[2], *(r[2] for r in RECTS))
east = max(r[1] for r in RECTS)
base.GX, base.GY = (west - 4.0, max(12.6, east + 2.2)), (south - 3.2, 3.3)
DENSITY = min(215.6, (27e6 / ((base.GX[1] - base.GX[0]) * (base.GY[1] - base.GY[0]))) ** .5)      # caps the ground texture of long rows
base.TW, base.TH = (round((b - a) * k / 16) * 16 for (a, b), k in ((base.GX, DENSITY), (base.GY, DENSITY)))
base.DRILL = V((0, 60, 0))                    # no deposit here
base.mound = lambda x, y: 0 * x
STANDS = [(x, y, bauten.STANDS.get(name, (bauten.FEET, 1.5)))
          for name, spots in bauten.PLACES.items() if name not in ('Band', 'Mast') for x, y in spots]
base.FEET = [(x + a, y + b) for x, y, (feet, _) in STANDS for a, b in feet]
base.BODIES = [(x, y + .1, w, w - .2) for x, y, (_, w) in STANDS] + [(x, y, .35, .35) for x, y in bauten.PLACES['Mast']]
base.OILS = bauten.OILS


def on_new_slab(x, y, grow=0.0):
    return any(outside(r, x, y) < .15 + grow for r in RECTS)


def clear_slab():
    """Meadow and rocks are generated as before; what would stand on the new slab is left out."""
    batch, planting, stone, place = valley.batch, valley.planting, natur.stone, natur.place
    clearing = [True]

    def filtered(name, points, faces):
        p = points[0]
        if clearing[0] and name not in ('Highlands', 'Pavers', 'Seams', 'Silt', 'Cliff') and on_new_slab(p[0], p[1]):
            return
        batch(name, points, faces)

    def planted():
        planting()
        meadow()
        clearing[0] = False
        base.gravel()
        edge_gravel()

    def stones(x, y, z, w, d, h):
        if not on_new_slab(x, y, w * .8):
            stone(x, y, z, w, d, h)

    def placed(name, data, matrix=None):
        if name == 'Strauch' and on_new_slab(*matrix.translation.xy, .7):
            return
        place(name, data, matrix)
    valley.batch, valley.planting, natur.stone, natur.place = filtered, planted, stones, placed


def meadow():
    """Grass where the wider cameras look past the original meadow (x -9..15, y -10..6)."""
    r = random.Random(1212)
    u = r.uniform
    ground = lambda a: V((cos(a), sin(a), 0))
    for x0, x1, y0, y1 in bauten.MEADOWS:
        for _ in range(int((x1 - x0) * (y1 - y0) * 38)):
            x, y = u(x0, x1), u(y0, y1)
            if -9 < x < 15 and -10 < y < 6 or valley.h(x, y) < -.42:
                continue
            band = sin(x * 1.7 + y * .8) + cos(y * 2.6 - x * 1.4)
            if u(-1.95, .4) > band:
                continue
            root0, length = V((x, y, valley.h(x, y) - .032)), u(.083, .30) * (1 + band * .18)
            for _ in range(7):
                a = u(0, tau)
                root, blade = root0 + ground(a) * u(.01, .105), length * u(.46, 1.23)
                up, s = V((0, 0, blade)), ground(a + 1.57) * u(.006, .019)
                bend = (ground(a) * u(.25, 1) + V((.29, 0, 0))) * blade
                mid = root + up * .58 + bend * .23
                valley.batch(r.choice(['Moss', 'Bracken', 'Bracken', 'Meadow', 'Meadow', 'Gold']),
                             [root - s, root + s, mid + s * .64, mid - s * .64, root + up + bend * .7], [(0, 1, 2, 3), (3, 2, 4)])
            if u(0, 1) < .088:
                top = root0 + V((0, 0, length * 1.52))
                valley.rod(root0, top, .005, .003, 'Moss', 3)
                for a in range(5):
                    d = ground(a * tau / 5) * u(.029, .053)
                    p = V((-d.y, d.x, .01))
                    valley.batch('Ivory', [top, top + d * .75 - p * .4, top + 1.2 * d + V((0, 0, .017)), top + d * .75 + p * .4], [(0, 1, 2, 3)])


def edge_gravel():
    """Loose stones along the new edges, like those around the old ones."""
    r = random.Random(77)
    u = r.uniform
    for x0, x1, y0, y1 in RECTS:
        for _ in range(int(24 * (x1 - x0 + y1 - y0))):
            x, y = r.choice([(u(x0, x1), y0 - r.gauss(.02, .20)), (u(x0, x1), y1 + r.gauss(.02, .15)),
                             (x0 - r.gauss(.02, .20), u(y0, y1)), (x1 + r.gauss(.02, .20), u(y0, y1))])
            if outside(OLD, x, y) < -.2:
                continue
            s = min(.11, .014 + r.expovariate(38))
            z = 0 if float(pad_distance(x, y)) < 0 else base.terrain_height(x, y) + .03
            valley.boulder('Scree', x, y, z + s * .08, s, s * u(.7, 1), s * u(.5, 1.0))


def slab():
    """Concrete slabs in the same grid."""
    for (a, b), (c, d) in bauten.SLABS:
        x0, x1, y0, y1 = -2.4 + 1.6 * a, -.8 + 1.6 * b, -3.01 + 1.3 * c, -1.71 + 1.3 * d
        valley.block('Seams', (x0 + x1) / 2, (y0 + y1) / 2, -.092, x1 - x0 - .06, y1 - y0 - .06, .146)
        for i in range(a, b + 1):
            for j in range(c, d + 1):
                valley.block('Pavers', -1.6 + i * 1.6, -2.36 + 1.30 * j, -.079, 1.584, 1.287, .157)


def machines():
    """Finished models; import first, the importer must create the shared glTF settings group itself."""
    for name, spots in bauten.PLACES.items():
        folder = bauten.MODELS.get(name, HERE)
        model = folder / 'modelle' / (name + '.glb')
        if model.stat().st_mtime < (folder / 'bauten.py').stat().st_mtime:
            raise RuntimeError(f'{model} is older than its bauten.py, bake it again')
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=str(model), import_shading='NORMALS')
        for o in set(bpy.data.objects) - before:
            for i, (x, y) in enumerate(spots):
                p = o.copy() if i else o
                if i:
                    bpy.context.collection.objects.link(p)
                # A pole beyond the slab stands on the meadow.
                p.location = (x, y, max(0, valley.h(x, y)) if on_new_slab(x, y) or outside(OLD, x, y) < 0 else valley.h(x, y))
    base.ground()


def build():
    start = time.monotonic()
    clear_slab()
    terrain, basalt, trees = valley.terrain, valley.basalt, natur.plant_trees

    def wide_terrain():
        terrain()
        # valley.terrain() ends at y = -25; rows of wide buildings are seen from further away.
        for y in range(getattr(bauten, 'SOUTH', -25), -25):
            for x in range(-65, 65):
                valley.batch('Highlands', [(a, b, valley.h(a, b)) for a, b in ((x, y), (x + 1, y), (x + 1, y + 1), (x, y + 1))], [(0, 1, 2), (0, 2, 3)])
        slab()

    def less_basalt():
        basalt()
        spots = iter(bauten.OUTCROPS)
        for o in sorted((o for o in bpy.data.objects if o.name.startswith('Basalt') and on_new_slab(*o.location.xy, .5)), key=lambda o: o.location.x):
            x, y = next(spots)
            o.location = (x, y, valley.h(x, y) - .18)

    def moved_trees():
        spots = iter(bauten.TREE if isinstance(bauten.TREE, list) else [bauten.TREE] * 9)
        near = getattr(bauten, 'TREE_GAP', .5)
        natur.TREES[:] = [(*next(spots), *t[2:]) if on_new_slab(t[0], t[1], near) else t for t in natur.TREES]
        trees()
    valley.terrain, valley.basalt, natur.plant_trees, natur.load_line = wide_terrain, less_basalt, moved_trees, machines
    natur.build()
    print('TIME all', round(time.monotonic() - start, 1), flush=True)
