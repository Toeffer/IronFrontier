"""Koksofen (coke_oven), 1x1 cell = 4 x 4 m. Overhaul of the concept model in src/rendering/concept.ts.

Kept from the game model so the animated glow pool and labels still fit: three oven doors at x -0.7/0/0.7
on the front face (z ~1.58, centre y 0.95), chimney at (-0.7, -0.7), cyan light strip at y 1.9, roof top 2.5.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from ifb import base, box, cyl, run, slab  # noqa: E402


def build():
    base(3.7)

    # Oven battery: graphite firing chamber below, orange charging deck above.
    box(2.9, 1.0, 2.9, 0, 0.8, 0, "graphite")
    box(3.0, 0.9, 3.0, 0, 1.75, 0, "orange")

    # Front: door wall, three oven doors with steel frames and latch bars.
    box(2.6, 1.0, 0.1, 0, 0.85, 1.5, "graphite")
    for x in (-0.7, 0, 0.7):
        box(0.5, 0.62, 0.1, x, 0.95, 1.58, "graphite")
        # Orange door frame so the doors read against the dark wall even when the oven is cold.
        for dy in (-0.34, 0.34):
            box(0.6, 0.07, 0.08, x, 0.95 + dy, 1.62, "orange", bevel=0.01)
        for dx in (-0.27, 0.27):
            box(0.07, 0.75, 0.08, x + dx, 0.95, 1.62, "orange", bevel=0.01)
        cyl(0.16, 0.06, x, 0.95, 1.66, "steel", segments=10, axis="z")  # door handwheel
    # Buckstays: vertical steel columns that hold the battery together, between and beside the doors.
    for x in (-1.3, -0.35, 0.35, 1.3):
        box(0.1, 1.9, 0.12, x, 1.25, 1.55, "steel")
    box(2.5, 0.22, 0.14, 0, 0.42, 1.56, "orange")
    box(2.4, 0.06, 0.08, 0, 1.9, 1.52, "cyan", bevel=0)

    # Side buckstays and tie rods so the battery reads from the side as well.
    for side in (-1, 1):
        for z in (-0.9, 0.0, 0.9):
            box(0.14, 1.9, 0.12, side * 1.53, 1.25, z, "steel")
        box(0.06, 0.06, 2.6, side * 1.56, 2.12, 0, "steel", bevel=0)

    # Back = pusher side: buckstays, a steel service door per oven and an orange walkway rail.
    for x in (-1.3, -0.35, 0.35, 1.3):
        box(0.1, 1.9, 0.12, x, 1.25, -1.55, "steel")
    for x in (-0.7, 0, 0.7):
        box(0.4, 0.5, 0.06, x, 0.95, -1.5, "steel", bevel=0.01)
    box(2.9, 0.08, 0.08, 0, 1.45, -1.62, "orange", bevel=0.01)

    slab(3.0, 3.0, 0, 2.2, 0)

    # Charging hoppers on the roof (coal goes in from above), one per oven.
    for x in (-0.7, 0, 0.7):
        cyl(0.42, 0.3, x, 2.65, 0.55, "steel", top=0.3, segments=12)
        cyl(0.46, 0.06, x, 2.83, 0.55, "orange", segments=12)

    # Gas main: collecting pipe along the roof to the chimney.
    cyl(0.22, 1.9, 0.25, 2.68, -0.7, "petrol", axis="x", segments=12)
    cyl(0.3, 0.08, 1.2, 2.68, -0.7, "petrol", axis="x", segments=12)  # end flange
    for x in (0.0, 0.9):
        box(0.1, 0.12, 0.26, x, 2.56, -0.7, "steel", bevel=0)  # pipe saddles on the roof

    # Chimney: tapered graphite stack, orange bands, orange cap.
    cyl(0.62, 3.0, -0.7, 4.2, -0.7, "graphite", top=0.46, segments=16)
    for y in (3.2, 4.6):
        cyl(0.66, 0.16, -0.7, y, -0.7, "orange", top=0.6, segments=16)
    cyl(0.6, 0.3, -0.7, 5.85, -0.7, "orange", segments=16)
    # Access ladder on the chimney's front side.
    for x in (-0.85, -0.55):
        box(0.04, 2.6, 0.04, x, 4.05, -0.38, "steel", bevel=0)
    for i in range(7):  # 7 rungs: every bevelled part costs ~120 triangles
        box(0.34, 0.03, 0.03, -0.7, 2.95 + i * 0.37, -0.38, "steel", bevel=0)

    # Status light on the roof (same spot as the game model).
    cyl(0.24, 0.2, 1.0, 2.8, 0.5, "cyan", segments=12)


run("coke_oven", build)
