"""Snow that has thickness, for the cold land of the second planet.  Only the shape; the viewer lays it on the ground point by point (welt/zwei/schneeformen.js) and gives it the material of the ground.
schnee.py [-- look]   -> modelle/schnee_stein<i>.glb  a collar around a stone of radius 1, +y is the lee
uv.x = 0 at the rim, 1 where the snow is itself"""
import sys
from math import pi
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy
import numpy as np
from koerper import clean, export, look, noise, principled

glatt = lambda x, a=0., b=1.: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
kreis = lambda a, f, s, o=2: noise(np.stack([np.cos(a), np.sin(a), a * 0], -1), f, o, seed=s)      # noise that closes around a ring


def stein(s):
    a, u = np.meshgrid(np.linspace(0, 2 * pi, 57), np.linspace(0, 1, 15))
    lee = np.maximum(0, np.sin(a)) ** 2
    aussen = 1.75 + .25 * kreis(a, 1.3, 11 + s) + .45 * lee
    r = .001 + (aussen - .001) * u ** .7                                     # closed in the middle: snow lies in the cleft of a split stone too
    t = np.clip((r - .98) / (aussen - .98), 0, 1)
    hoch = .15 + .10 * kreis(a, 1.1, 21 + s) + .05 * kreis(a, 3.7, 23 + s) + .05 * lee
    hoch = .15 + (hoch - .15) * glatt(r, .1, .9)
    x, y = r * np.cos(a), r * np.sin(a)
    z = hoch * (1 - t) ** 2.0 + .02 * noise(np.stack([x, y, x * 0 + s], -1), 2.3, 3, seed=5) * (1 - t) * glatt(r, .1, .5) - .05 * glatt(t, .5, 1)
    return x, y, z, glatt(1 - t, .02, .5)


def netz(name, x, y, z, rand):
    rund = np.allclose(x[-1, 0], x[-1, -1]) and np.allclose(y[-1, 0], y[-1, -1])
    if rund:                                                                  # a ring is closed, or its light would show a seam
        x, y, z, rand = (q[:, :-1] for q in (x, y, z, rand))
    b, a = x.shape
    me = bpy.data.meshes.new(name)
    i = np.arange((b - 1) * a).reshape(b - 1, a)
    j = np.roll(i, -1, 1)
    i, j = (q.ravel() if rund else q[:, :-1].ravel() for q in (i, j))
    me.from_pydata(np.stack([x, y, z], -1).reshape(-1, 3).tolist(), [], np.stack([i, j, j + a, i + a], -1).tolist())
    uv = me.uv_layers.new(name='rand').data
    r = rand.ravel()
    for l in me.loops:
        uv[l.index].uv = (r[l.vertex_index], 0)
    me.shade_smooth()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    me.materials.append(principled('Schnee')[0])
    return o


for s in range(3):
    clean()
    n = f'schnee_stein{s}'
    export(n, [netz(n, *stein(s))])
    if 'look' in sys.argv and s == 0:
        look(n, (2.6, 4.2, 2.2), (0, .3, .1), (560, 380), 40, 12)
