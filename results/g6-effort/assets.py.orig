"""All lab assets in IF game coordinates (metres, y up, +z = front/output side, origin = cell centre on the ground).

Run: build_assets.cmd  (or blender --background --factory-startup --python assets.py -- --out ..\\assets [--only miner])
Named parts become own glTF nodes: Drill (rotates about its vertical axis), Glow (smelter heat), Status (lamp).
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ifb import base, box, cyl, main, part, slab  # noqa: E402


def miner():
    base(3.7)
    # Tower: four legs and a top frame carry the drive above the drill string.
    for x in (-1.2, 1.2):
        for z in (-1.2, 1.2):
            box(0.14, 3.2, 0.14, x, 2.2, z, "steel")
    for z in (-1.2, 1.2):
        box(2.5, 0.12, 0.12, 0, 3.7, z, "steel")
    for x in (-1.2, 1.2):
        box(0.12, 0.12, 2.5, x, 3.7, 0, "steel")
    # Drive: deck plate on the frame, orange gear motor with steel end caps, gearbox over the drill axis.
    box(1.6, 0.12, 1.4, 0, 3.82, 0, "graphite")
    box(0.7, 0.5, 0.7, 0, 4.13, 0, "graphite")
    cyl(0.6, 1.0, 0.75, 4.2, 0, "orange", axis="x", segments=16)
    for x in (0.23, 1.27):
        cyl(0.66, 0.06, x, 4.2, 0, "steel", axis="x", segments=16)
    # Drill head collar at the ground; the drill string turns inside it.
    box(1.0, 0.8, 1.0, 0, 1.1, 0, "graphite")
    # Output chute towards the front (+z) and the status lamp under it.
    box(0.9, 0.3, 1.0, 0, 0.9, 1.2, "rubber")
    # Maintenance cabinet at the back with an orange hatch, two hinges and a handle.
    box(1.3, 1.3, 0.5, 0.95, 1.15, -1.45, "graphite")
    box(0.9, 0.9, 0.04, 0.95, 1.15, -1.72, "orange", bevel=0.01)
    for y in (0.85, 1.45):
        box(0.06, 0.12, 0.06, 0.48, y, -1.74, "steel", bevel=0)
    box(0.05, 0.25, 0.05, 1.3, 1.15, -1.76, "steel", bevel=0)
    # Cable: from the cabinet up the back-right leg to the motor, in a black rubber sheath.
    cyl(0.08, 0.5, 1.32, 1.95, -1.45, "rubber", segments=8)
    cyl(0.08, 2.05, 1.32, 3.18, -1.32, "rubber", segments=8)
    cyl(0.08, 1.3, 1.32, 4.2, -0.65, "rubber", segments=8, axis="z")
    with part("Drill", pivot=(0, 0, 0)):
        cyl(0.3, 3.3, 0, 2.25, 0, "steel", segments=12)
        cyl(0.42, 0.35, 0, 0.62, 0, "graphite", top=0.08, segments=12)
        for i in range(6):  # helical flights make the rotation readable
            box(0.85, 0.06, 0.14, 0, 1.6 + i * 0.32, 0, "orange", angle=i * 0.75, bevel=0.01)
    with part("Status"):
        box(0.7, 0.08, 0.08, 0, 0.62, 1.72, "status", bevel=0.01)


def smelter():
    base(3.7)
    box(2.6, 0.5, 2.6, 0, 0.55, 0, "graphite")
    cyl(2.4, 1.9, 0, 1.75, 0, "ceramic", segments=20)
    cyl(2.5, 0.25, 0, 2.0, 0, "orange", segments=20)
    cyl(0.9, 0.2, 0, 2.8, 0, "orange", segments=16)
    cyl(0.7, 1.4, 0, 3.4, 0, "steel", segments=16)
    # Furnace door frame on the front; the Glow plate sits inside it.
    box(0.9, 0.7, 0.12, 0, 1.3, 1.22, "graphite")
    # Input funnel at the back (ore arrives from -z).
    box(0.9, 0.35, 0.6, 0, 0.95, -1.45, "steel")
    box(1.1, 0.1, 0.8, 0, 1.15, -1.45, "orange", bevel=0.01)
    with part("Glow"):
        box(0.66, 0.46, 0.04, 0, 1.3, 1.3, "glow", bevel=0.005)
    with part("Status"):
        box(0.6, 0.08, 0.08, 0, 0.62, 1.72, "status", bevel=0.01)


def belt():
    # Belt surface top at 0.61 m (src/rendering/concept.ts beltTop); runs along z.
    box(1.3, 0.1, 4.0, 0, 0.56, 0, "rubber", bevel=0.01)
    for x in (-0.72, 0.72):
        box(0.12, 0.22, 4.0, x, 0.55, 0, "steel", bevel=0.01)
        box(0.05, 0.05, 4.0, x * 1.08, 0.78, 0, "orange", bevel=0.005)  # guard rail
        for z in (-1.5, 0, 1.5):
            box(0.1, 0.44, 0.1, x, 0.22, z, "graphite", bevel=0.01)
            box(0.04, 0.2, 0.04, x * 1.08, 0.66, z, "steel", bevel=0)
    for z in (-1.9, 1.9):
        cyl(0.16, 1.32, 0, 0.53, z, "steel", axis="x", segments=10)


def storage():
    base(3.7)
    box(3.0, 1.6, 3.0, 0, 1.15, 0, "petrol")
    for x in (-1.5, 1.5):
        for z in (-1.5, 1.5):
            box(0.16, 1.7, 0.16, x, 1.2, z, "orange")
    slab(3.0, 3.0, 0, 1.95, 0)
    box(1.0, 0.6, 0.08, 0, 1.0, -1.53, "graphite")  # input hatch at the back
    with part("Status"):
        box(0.6, 0.08, 0.08, 0, 0.62, 1.72, "status", bevel=0.01)


def arrow():
    """Orientation probe: the arrow and the cyan bar point to the model front (+z)."""
    base(3.7)
    box(0.4, 0.3, 1.6, 0, 0.6, 0, "orange")
    box(1.0, 0.3, 1.0, 0, 0.6, 1.0, "orange", angle=math.pi / 4)
    box(2.0, 0.2, 0.2, 0, 0.6, 1.75, "cyan")


def tree_pine():
    cyl(0.35, 2.2, 0, 1.1, 0, "bark", segments=8, top=0.25)
    for i, (w, h) in enumerate(((3.2, 2.6), (2.5, 2.3), (1.7, 2.0))):
        cyl(w, h, 0, 2.6 + i * 1.7, 0, "needle", top=0.05, segments=8)


def tree_leaf():
    cyl(0.4, 2.6, 0, 1.3, 0, "bark", segments=8, top=0.3)
    cyl(3.2, 2.0, 0, 3.4, 0, "leaf", top=2.4, segments=9)
    cyl(2.4, 1.4, 0, 5.1, 0, "leaf", top=0.9, segments=9)


def bush():
    cyl(1.5, 0.9, 0, 0.45, 0, "leaf", top=1.0, segments=7)
    cyl(1.0, 0.5, 0.2, 1.05, 0.1, "leaf", top=0.4, segments=7)


def rock():
    box(2.2, 1.2, 1.7, 0, 0.6, 0, "rock", angle=0.3, bevel=0.18)
    box(1.3, 0.9, 1.2, 0.5, 1.2, -0.2, "rock", angle=-0.5, bevel=0.15)


def ore_rock():
    rock()
    for x, y, z, a in ((-0.6, 1.0, 0.6, 0.2), (0.7, 1.55, 0.2, 0.9), (0.2, 0.4, 0.9, -0.4)):
        box(0.45, 0.3, 0.4, x, y, z, "ore", angle=a, bevel=0.04)


def ore_item():
    box(0.36, 0.24, 0.3, 0, 0.12, 0, "ore", angle=0.4, bevel=0.04)


def bar_item():
    box(0.46, 0.14, 0.2, 0, 0.07, 0, "bar", bevel=0.02)


main(
    {
        "miner": (miner, 1),
        "smelter": (smelter, 1),
        "belt": (belt, 1),
        "storage": (storage, 1),
        "arrow": (arrow, 1),
        "tree_pine": (tree_pine, 1),
        "tree_leaf": (tree_leaf, 1),
        "bush": (bush, 1),
        "rock": (rock, 1),
        "ore_rock": (ore_rock, 1),
        "ore_item": (ore_item, 1),
        "bar_item": (bar_item, 1),
    }
)
