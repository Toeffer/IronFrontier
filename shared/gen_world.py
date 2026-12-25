"""Generate the shared lab world once: shared/world/world.json (both apps load it; neither re-generates).

Coordinates are Iron Frontier's: metres, x east, z north, y up, left-handed like Babylon.
Godot maps a point (x, y, z) to (-x, y, z) (see shared/blender/ifb.py). World = 128 x 128 cells of 4 m = 512 m.
Seed 9146 (IF terrain.ts) drives a value noise; the same seed alone would not reproduce IF's landscape.

Run: python -I gen_world.py   (stdlib only, deterministic; self-checks at the end)
"""

import json
import math
import os

SEED = 9146
CELL = 4.0
CELLS = 128
SIZE = CELL * CELLS  # 512 m
WATER = 10.0  # water surface height
GROUND = 12.0  # build area height
RIVER_HALF = 9.0  # half width of the river bed
FORD = (244.0, 268.0)  # z range of the shallow ford
FORD_BED = WATER - 0.35
BED = WATER - 3.0
MOUNTAIN = (440.0, 410.0, 58.0, 55.0)  # x, z, height, sigma
BUILD = (150.0, 215.0, 250.0, 295.0)  # x0, z0, x1, z1 flattened to GROUND


# Time-of-day keys, interpolated linearly by both apps (hours 0..24). The directional light is the sun by day
# and a faint moon at night. elev/az in degrees (az from north +z towards east +x); colours sRGB 0..1.
# work = 0..1 share of the work lights. Sky = background and fog colour.
def _lk(h, elev, az, col, energy, amb, amb_e, sky, fog, work):
    return {"h": h, "elev": elev, "az": az, "light": col, "energy": energy, "ambient": amb, "ambient_energy": amb_e,
            "sky": sky, "fog": fog, "work": work}


LIGHTING = [
    _lk(0.0, 40, 200, [0.55, 0.62, 0.85], 0.12, [0.07, 0.09, 0.15], 1.0, [0.02, 0.03, 0.07], 0.003, 1.0),
    _lk(5.0, 40, 200, [0.55, 0.62, 0.85], 0.12, [0.07, 0.09, 0.15], 1.0, [0.02, 0.03, 0.07], 0.003, 1.0),
    _lk(6.0, 2, 95, [1.0, 0.55, 0.3], 0.5, [0.25, 0.22, 0.25], 1.0, [0.75, 0.5, 0.4], 0.0035, 0.6),
    _lk(8.0, 25, 115, [1.0, 0.85, 0.7], 0.9, [0.35, 0.4, 0.48], 1.0, [0.5, 0.65, 0.85], 0.0025, 0.0),
    _lk(12.0, 60, 170, [1.0, 0.97, 0.9], 1.1, [0.4, 0.45, 0.52], 1.0, [0.55, 0.7, 0.9], 0.0022, 0.0),
    _lk(17.0, 30, 235, [1.0, 0.88, 0.72], 0.95, [0.36, 0.4, 0.47], 1.0, [0.55, 0.66, 0.84], 0.0025, 0.0),
    _lk(19.5, 4, 265, [1.0, 0.5, 0.28], 0.55, [0.24, 0.2, 0.24], 1.0, [0.8, 0.45, 0.35], 0.0035, 0.8),
    _lk(21.0, 40, 200, [0.55, 0.62, 0.85], 0.12, [0.07, 0.09, 0.15], 1.0, [0.02, 0.03, 0.07], 0.003, 1.0),
    _lk(24.0, 40, 200, [0.55, 0.62, 0.85], 0.12, [0.07, 0.09, 0.15], 1.0, [0.02, 0.03, 0.07], 0.003, 1.0),
]


def river_x(z):
    return 330.0 + 10.0 * math.sin(z / 70.0)


def _hash(ix, iz, octave):
    h = (ix * 374761393 + iz * 668265263 + octave * 2147483647 + SEED * 1274126177) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((h ^ (h >> 16)) & 0xFFFFFF) / float(0x1000000)


def _value(x, z, octave):
    ix, iz = math.floor(x), math.floor(z)
    fx, fz = x - ix, z - iz
    sx, sz = fx * fx * (3 - 2 * fx), fz * fz * (3 - 2 * fz)
    a, b = _hash(ix, iz, octave), _hash(ix + 1, iz, octave)
    c, d = _hash(ix, iz + 1, octave), _hash(ix + 1, iz + 1, octave)
    return (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sz


def fbm(x, z, octaves=4):
    total, amp, freq, norm = 0.0, 1.0, 1.0, 0.0
    for o in range(octaves):
        total += amp * _value(x * freq, z * freq, o)
        norm += amp
        amp, freq = amp * 0.5, freq * 2.0
    return total / norm - 0.5  # about -0.5 .. 0.5


def smooth(e0, e1, v):
    t = min(1.0, max(0.0, (v - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def height(x, z):
    h = GROUND + 5.0 * fbm(x / 90.0, z / 90.0)
    mx, mz, mh, ms = MOUNTAIN
    m = math.exp(-((x - mx) ** 2 + (z - mz) ** 2) / (2 * ms * ms))
    h += mh * m + 14.0 * m * fbm(x / 25.0, z / 25.0, 3)  # rocky surface on the mountain only
    # Build area: flat at GROUND, blended over 16 m.
    x0, z0, x1, z1 = BUILD
    dx, dz = max(x0 - x, 0.0, x - x1), max(z0 - z, 0.0, z - z1)
    h = GROUND + (h - GROUND) * smooth(0.0, 16.0, math.hypot(dx, dz))
    # River channel; shallow ford with gentle banks between FORD.
    d = abs(x - river_x(z))
    fz = min(abs(z - FORD[0]), abs(z - FORD[1])) if not FORD[0] <= z <= FORD[1] else 0.0
    bed = FORD_BED + (BED - FORD_BED) * smooth(0.0, 10.0, fz)
    bank = 12.0 + 10.0 * (1 - smooth(0.0, 10.0, fz))  # wider, gentler banks at the ford
    channel = bed + (h - bed) * smooth(RIVER_HALF, RIVER_HALF + bank, d)
    return min(h, channel)


def densify(points, step):
    out = []
    for (ax, az), (bx, bz) in zip(points, points[1:]):
        n = max(1, int(math.hypot(bx - ax, bz - az) / step))
        out += [(ax + (bx - ax) * i / n, az + (bz - az) * i / n) for i in range(n)]
    return out + [points[-1]]


def seg_dist(px, pz, path):
    best = 1e9
    for (ax, az), (bx, bz) in zip(path, path[1:]):
        vx, vz = bx - ax, bz - az
        t = max(0.0, min(1.0, ((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz or 1)))
        best = min(best, math.hypot(px - ax - t * vx, pz - az - t * vz))
    return best


class Rng:
    """mulberry32, so the object lists are reproducible from SEED."""

    def __init__(self, seed):
        self.s = seed & 0xFFFFFFFF

    def __call__(self):
        self.s = (self.s + 0x6D2B79F5) & 0xFFFFFFFF
        t = self.s
        t = ((t ^ (t >> 15)) * (t | 1)) & 0xFFFFFFFF
        t ^= (t + (((t ^ (t >> 7)) * (t | 61)) & 0xFFFFFFFF)) & 0xFFFFFFFF
        return ((t ^ (t >> 14)) & 0xFFFFFFFF) / 4294967296.0


def r2(v):
    return round(v, 2)


def main():
    res = CELLS + 1
    heights = [r2(height(i * CELL, j * CELL)) for j in range(res) for i in range(res)]

    def h_at(x, z):  # bilinear on the stored grid, the same rule both apps use
        fx, fz = min(max(x / CELL, 0), CELLS - 1e-6), min(max(z / CELL, 0), CELLS - 1e-6)
        i, j = int(fx), int(fz)
        tx, tz = fx - i, fz - j
        g = lambda a, b: heights[b * res + a]  # noqa: E731
        return (g(i, j) * (1 - tx) + g(i + 1, j) * tx) * (1 - tz) + (g(i, j + 1) * (1 - tx) + g(i + 1, j + 1) * tx) * tz

    # Production line along +x (rotation 1): miner, four belts, smelter, storage. Cells z = 64 (centre z 258 m).
    kinds = ["miner", "belt", "belt", "belt", "belt", "smelter", "storage"]
    line = [{"kind": k, "cell": [42 + i, 64], "rot": 1, "pos": [42 * 4 + 2 + i * 4.0, GROUND, 258.0]} for i, k in enumerate(kinds)]

    start = (200.0, 238.0)
    # Loop: factory -> forest -> west bank -> ford -> mountain viewpoint -> back over the ford -> factory.
    loop = [start, (160.0, 232.0), (125.0, 210.0), (110.0, 290.0), (150.0, 330.0), (240.0, 318.0), (296.0, 290.0),
            (300.0, 256.0), (330.0, 256.0), (360.0, 256.0), (378.0, 290.0), (392.0, 322.0), (404.0, 348.0),
            (378.0, 332.0), (366.0, 298.0), (360.0, 262.0), (330.0, 258.0), (300.0, 258.0), (262.0, 250.0), start]
    path = densify(loop, 6.0)
    viewpoint = (404.0, 348.0)

    rng = Rng(SEED)
    trees, bushes, rocks, ores = [], [], [], []
    x0, z0, x1, z1 = BUILD

    def free(x, z, margin):
        if seg_dist(x, z, loop) < margin or (x0 - 8 < x < x1 + 8 and z0 - 8 < z < z1 + 8):
            return False
        return abs(x - river_x(z)) > RIVER_HALF + 3

    for _ in range(9000):
        x, z = 8 + rng() * (SIZE - 16), 8 + rng() * (SIZE - 16)
        y = h_at(x, z)
        d_river = abs(x - river_x(z))
        forest = x < 150 and 40 < z < 470
        ufer = RIVER_HALF + 4 < d_river < RIVER_HALF + 18
        slope = abs(h_at(x + 2, z) - h_at(x - 2, z)) + abs(h_at(x, z + 2) - h_at(x, z - 2))
        if not free(x, z, 5.0) or y < WATER + 0.4:
            continue
        roll = rng()
        if forest and roll < 0.55:
            trees.append([r2(x), r2(y - 0.2), r2(z), r2(0.8 + rng() * 0.5), r2(rng() * 6.28), "tree_pine" if rng() < 0.7 else "tree_leaf"])
        elif ufer and roll < 0.35:
            if rng() < 0.6:
                bushes.append([r2(x), r2(y - 0.1), r2(z), r2(0.7 + rng() * 0.6), r2(rng() * 6.28)])
            else:
                trees.append([r2(x), r2(y - 0.2), r2(z), r2(0.7 + rng() * 0.4), r2(rng() * 6.28), "tree_leaf"])
        elif y > 30 and slope > 3 and roll < 0.12:
            rocks.append([r2(x), r2(y - 0.3), r2(z), r2(0.7 + rng() * 1.2), r2(rng() * 6.28)])
        elif 18 < y < 30 and roll < 0.04:
            trees.append([r2(x), r2(y - 0.2), r2(z), r2(0.7 + rng() * 0.4), r2(rng() * 6.28), "tree_pine"])
    # Visible ore deposit on the mountain flank below the viewpoint.
    for k in range(14):
        a, r = rng() * 6.28, 4 + rng() * 10
        x, z = 418.0 + math.cos(a) * r, 362.0 + math.sin(a) * r
        if seg_dist(x, z, loop) > 3.5:
            ores.append([r2(x), r2(h_at(x, z) - 0.3), r2(z), r2(0.9 + rng() * 0.6), r2(rng() * 6.28)])

    # Water surface strip along the river (both apps triangulate it the same way).
    water = [[r2(river_x(z)), r2(z)] for z in [i * 8.0 for i in range(int(SIZE / 8) + 1)]]

    def cam(px, pz, tx, ty, tz, eye=1.75):
        return {"pos": [px, r2(h_at(px, pz) + eye), pz], "target": [tx, ty, tz]}

    cameras = {
        "01_miner_mittag": {**cam(178.0, 251.0, 170.0, 13.6, 258.0), "time": 12.0},
        "02_linie_daemmerung": {**cam(184.0, 243.0, 184.0, 12.8, 258.0), "time": 19.5},
        "03_linie_nacht": {**cam(184.0, 243.0, 184.0, 12.8, 258.0), "time": 0.0},
        "04_fluss_waldrand": {**cam(292.0, 236.0, 330.0, 10.0, 256.0), "time": 12.0},
        "05_aussicht_berg": {**cam(viewpoint[0], viewpoint[1], 184.0, 12.0, 258.0), "time": 12.0},
    }

    # 60 s benchmark flights: 0-20 s close-up, 20-40 s across, 40-60 s overview. Linear between keys.
    def key(t, p, tg):
        return {"t": t, "pos": p, "target": tg}

    y0 = GROUND
    flights = {
        "world": [
            key(0, [166, y0 + 2.5, 246], [176, y0 + 1, 258]), key(20, [196, y0 + 2.5, 246], [186, y0 + 1, 258]),
            key(20.001, [150, y0 + 15, 200], [330, 12, 256]), key(40, [380, 30, 300], [200, 12, 258]),
            key(40.001, [256, 190, -40], [256, 10, 256]), key(60, [560, 190, 256], [256, 10, 256]),
        ],
        "field": [
            key(0, [-28, 3, -30], [-18, 1.5, -20]), key(20, [10, 3, -30], [20, 1.5, -20]),
            key(20.001, [-60, 14, -60], [0, 0, 0]), key(40, [60, 14, 60], [0, 0, 0]),
            key(40.001, [0, 160, -170], [0, 0, 0]), key(60, [170, 160, 0], [0, 0, 0]),
        ],
    }
    scenes = {
        "S0": {"world": True, "line": False, "flight": "world"},
        "S1": {"world": True, "line": True, "flight": "world"},
        "S300": {"field": [20, 15], "flight": "field"},
        "S1000": {"field": [40, 25], "flight": "field"},
    }

    world = {
        "version": 1, "seed": SEED, "cell": CELL, "cells": CELLS, "size": SIZE, "res": res,
        "heights": heights, "water": {"level": WATER, "half_width": 15.0, "river": water,
                                       "wall_half": RIVER_HALF + 1.0, "ford": list(FORD)},
        "build_area": list(BUILD), "ground": GROUND, "line": line,
        "work_lights": [[176.0, GROUND + 4.5, 264.0], [188.0, GROUND + 4.5, 264.0]],  # lamp height 4.5 m on posts
        "trees": trees, "bushes": bushes, "rocks": rocks, "ores": ores,
        "path": [[r2(x), r2(z)] for x, z in path], "start": [start[0], start[1], 0.0],
        "viewpoint": list(viewpoint), "cameras": cameras, "flights": flights, "scenes": scenes,
        "field": {"spacing": 6.0, "rule": "type = miner if (col + row) % 2 == 0 else smelter; "
                  "animated = every second instance of each type in row-major order"},
        "lab": {"tps": 10, "ore_every": 10, "smelt_ticks": 20, "storage_cap": 10},
        "lighting": LIGHTING,
        "render": {"fov_v_deg": 60.0, "near": 0.1, "far": 1500.0, "shadow_max": 250.0, "shadow_cascades": 4,
                   "msaa": 4, "exposure": 1.0, "tonemap": "linear", "work_light_range": 22.0, "work_light_energy": 3.0},
    }
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "world", "world.json")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w", encoding="utf-8") as f:
        json.dump(world, f, separators=(",", ":"))

    # Self-checks: ford is wadeable, river is deep elsewhere, build area flat, path dry except at the ford.
    fx = river_x(256.0)
    assert WATER - 0.5 < height(fx, 256.0) < WATER, height(fx, 256.0)
    assert height(river_x(120.0), 120.0) < WATER - 2.5
    assert all(abs(h_at(c["pos"][0], c["pos"][2]) - GROUND) < 0.01 for c in line)
    wet = [(x, z) for x, z in path if h_at(x, z) < WATER]
    assert all(FORD[0] <= z <= FORD[1] for _, z in wet), wet[:3]
    steep = max(abs(h_at(bx, bz) - h_at(ax, az)) / max(1e-6, math.hypot(bx - ax, bz - az)) for (ax, az), (bx, bz) in zip(path, path[1:]))
    assert steep < 0.7, steep  # < 35 deg, walkable without jumping
    print(f"world.json: {len(heights)} heights, {len(trees)} trees, {len(bushes)} bushes, {len(rocks)} rocks, "
          f"{len(ores)} ore rocks, path {len(path)} points, max path slope {math.degrees(math.atan(steep)):.1f} deg, "
          f"viewpoint {h_at(*viewpoint):.1f} m, {os.path.getsize(out) // 1024} KiB")


if __name__ == "__main__":
    main()
