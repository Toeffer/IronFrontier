"""Displays the game switches: takes the painted state out of a model and says where the game draws the real one.

An entry is {at, w, h, from, to, grow}: a lit plate of w x h metres whose centre is `at`. It shows the part of the stock
between `from` and `to`; grow 'x' or 'y' fills it steadily, without it the plate is lit as soon as the stock passes `from`.
All plates face -y in the lab. of: number of the stock, for buildings with several."""
import bpy
from mathutils import Vector as V


def plain(o):
    return o.name.split('.')[0]


def drop(*names, where=lambda c: True):
    bpy.context.view_layer.update()
    gone = [o for o in bpy.data.objects if plain(o) in names and where(o.matrix_world @ (sum((V(c) for c in o.bound_box), V()) / 8))]
    assert gone, names
    for o in gone:
        bpy.data.objects.remove(o)


def plate(x, y, z, w, h, start=0, end=1, grow=None, of=0):
    return dict(at=(x, y, z), w=w, h=h, of=of, grow=grow, **{'from': start, 'to': end})


def displays(kind, kit, lamp):
    if kind == 'tank':                           # a sheet of fluid right behind the window
        drop('Oil', 'Oil surface', 'Float', 'Float light')
        return [plate(0, -.96, 2.47, 1.36, 2.10, grow='y')]
    if kind == 'fuel_storage':                   # the sight strip of the upper drum; pipes hide the lower one
        drop('Sight level')
        return [plate(0, .58 - .64 - .060, 3.06, 1.20, .14, grow='x')]
    if kind == 'storage_bank':                   # one strip per drawer, every tower the same
        drop('Level light')
        out = []
        for j, y in enumerate((-2.35, -.35)):
            for i in range(5 if j else 4):
                for k in range(5):
                    x, z = -2.75 + i * 1.18 + .2675, .98 + k * .50
                    kit.box('Level field', (x, y - .682, z), (.36, .012, .20), 'Black_Iron', 0)
                    out.append(plate(x, y - .692, z, .30, .11, k / 5, (k + 1) / 5))
        return out
    if kind == 'spent_fuel_store':               # one light over each window of the pool
        out = []
        for i in range(4):
            x = -1.75 + (i + .5) * 1.025
            kit.box('Stock field', (x, -2.862, 2.59), (.80, .02, .10), 'Black_Iron', 0)
            out.append(plate(x, -2.876, 2.59, .72, .055, i / 4, (i + 1) / 4))
        return out
    if kind == 'supply_hub':                     # board beside the steps: food, water, goods
        x0, y = 2.85, -4.95
        kit.M['Food_Sign'] = lamp('Food_Sign', (.16, .75, .10), .9)
        kit.box('Board foot', (x0, y, .76), (1.30, .50, .12), 'Graphite', .03)
        kit.box('Board', (x0, y, 1.86), (1.24, .22, 2.10), 'Shell', .05)
        kit.box('Board cap', (x0, y, 2.94), (1.30, .28, .10), 'Accent', .02)
        kit.box('Board field', (x0, y - .112, 1.80), (1.10, .02, 1.72), 'Black_Iron', 0)
        out = []
        for of, mat in enumerate(('Food_Sign', 'Pool', 'Amber')):
            x = x0 + (of - 1) * .34
            kit.box('Board sign', (x, y - .124, 2.46), (.26, .012, .16), mat, 0)
            for i in range(4):
                out.append(plate(x, y - .130, 1.12 + i * .32, .26, .22, i / 4, (i + 1) / 4, of=of))
        return out
    if kind == 'valve':                          # the bar on the motor: along the pipe when open, across when closed
        return [plate(0, 0, 2.20, .20, .13)]
    if kind.startswith('rail_signal'):           # halt, clear; these face -x
        return [plate(1.35 - .245, 1.62, z, .24, .24) for z in (3.70, 3.18)]
    return []
