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
    if kind == 'valve':                          # the bar on the motor: along the pipe when open, across when closed
        return [plate(0, 0, 2.20, .20, .13)]
    if kind.startswith('rail_signal'):           # halt, clear; these face -x
        return [plate(1.35 - .245, 1.62, z, .24, .24) for z in (3.70, 3.18)]
    return []
