"""Bleibt jedes bewegte Teil an seinem Antrieb?  python mechanik.py [Ordner] [Arten…]
Every moving part of spiel/<kind>.glb is followed over its round. Reported is the largest gap between the part and
everything it could hang on (the standing building, other parts at the same moment). A part that touches at the start and
floats later has lost its drive. Goods on belts (parts that are shown at several places) only count when they float all the time."""
import json, struct, sys, pathlib
import numpy as np
from scipy.spatial import cKDTree

KIND = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8, 5122: np.int16, 5120: np.int8}
WIDE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
STEP, GAP = 0.08, 0.07


def meshes(path):
    raw = path.read_bytes()
    n = struct.unpack('<I', raw[12:16])[0]
    d, blob = json.loads(raw[20:20 + n]), raw[28 + n:]

    def read(i):
        a = d['accessors'][i]; v = d['bufferViews'][a['bufferView']]; t = np.dtype(KIND[a['componentType']]); w = WIDE[a['type']]
        at, step = v.get('byteOffset', 0) + a.get('byteOffset', 0), v.get('byteStride') or t.itemsize * w
        rows = np.lib.stride_tricks.as_strided(np.frombuffer(blob, np.uint8, count=step * (a['count'] - 1) + t.itemsize * w, offset=at), (a['count'], t.itemsize * w), (step, 1))
        out = np.frombuffer(rows.tobytes(), t).reshape(-1, w).astype(float)
        return out / np.iinfo(t).max if a.get('normalized') else out

    def walk(i, m):
        k = d['nodes'][i]
        if 'matrix' in k: m = m @ np.array(k['matrix']).reshape(4, 4).T
        else:
            x, y, z, w = k.get('rotation', [0, 0, 0, 1]); s = k.get('scale', [1, 1, 1]); l = np.eye(4)
            l[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * s
            l[:3, 3] = k.get('translation', [0, 0, 0]); m = m @ l
        if 'mesh' in k:
            for p in d['meshes'][k['mesh']]['primitives']:
                v = read(p['attributes']['POSITION']) @ m[:3, :3].T + m[:3, 3]
                yield k.get('name') or d['meshes'][k['mesh']]['name'], v[read(p['indices']).astype(int).reshape(-1, 3)]
        for c in k.get('children', []): yield from walk(c, m)
    for r in d['scenes'][0]['nodes']: yield from walk(r, np.eye(4))


def dots(tri):
    """Points on the surface about STEP apart."""
    a, b, c = tri[:, 0], tri[:, 1], tri[:, 2]
    n = np.clip(np.ceil(np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2 / STEP ** 2 * 1.5).astype(int), 1, 4000)
    r = np.random.default_rng(1); k = np.repeat(np.arange(len(tri)), n); u, v = r.random(len(k)), r.random(len(k)); f = u + v > 1; u[f], v[f] = 1 - u[f], 1 - v[f]
    return np.vstack([tri.reshape(-1, 3), a[k] + (b - a)[k] * u[:, None] + (c - a)[k] * v[:, None]])


def placed(p, m, at, t):
    k = np.array(m['path']); dx, dy, dz, w = (np.interp(t, k[:, 0], k[:, i]) for i in (1, 2, 3, 4)); a = np.array(m['axis']) / np.linalg.norm(m['axis'])
    c, s = np.cos(w), np.sin(w)
    return p * c + np.cross(a, p) * s + np.outer(p @ a, a) * (1 - c) + np.array(at) + [dx, dy, dz]


def check(folder, kind):
    info = json.loads((folder / f'{kind}.json').read_text('utf8'))['moving']
    if not info: return []
    static, part = [], {}
    for name, tri in meshes(folder / f'{kind}.glb'):
        if '_Far' in name: continue
        tri = tri * [-1, 1, 1]                 # the game mirrors x on loading
        if 'Move' in name: part.setdefault(int(''.join(c for c in name.split('Move')[1].split('_')[0].split('.')[0] if c.isdigit())), []).append(dots(tri))
        else: static.append(dots(tri))
    part = {i: np.vstack(v) - info[i]['at'][0] for i, v in part.items()}; still = cKDTree(np.vstack(static)); out = []
    times = [0, .06, .15, .26, .37, .48, .59, .7, .81, .92]
    # contact[i][t]: gap to the standing building; near[i, j][t]: gap between two parts with the same round
    held = {}
    for ti, t in enumerate(times):
        now = {(i, a): placed(part[i], m, at, t) for i, m in enumerate(info) for a, at in enumerate(m['at'])}
        trees = {k: cKDTree(v) for k, v in now.items()}
        gap = {k: still.query(v, distance_upper_bound=3)[0].min() for k, v in now.items()}
        on = {k for k, g in gap.items() if g < GAP}
        grown = True
        while grown:
            grown = False
            for k, v in now.items():
                if k in on: continue
                for o in list(on):
                    if info[o[0]]['period'] != info[k[0]]['period']: continue
                    g = trees[o].query(v, distance_upper_bound=3)[0].min(); gap[k] = min(gap[k], g)
                    if g < GAP: on.add(k); grown = True; break
        for k, g in gap.items(): held.setdefault(k, []).append(0 if k in on else g)
    for k, g in held.items():
        if max(g) > 0:
            free = [round(times[i], 2) for i in range(len(g)) if g[i] > 0]
            if len(info[k[0]]['at']) > 1 and len(free) < len(g): continue
            out.append((k, round(max(g), 2), len(free), len(g), free[:5]))
    return out


if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    args = sys.argv[1:]; folder = pathlib.Path(args[0] if args else 'spiel')
    kinds = [k for k in args[1:] or sorted(p.stem for p in folder.glob('*.glb')) if not k.startswith('vehicle')]
    with ProcessPoolExecutor(6) as pool:
        for kind, r in zip(kinds, pool.map(check, [folder] * len(kinds), kinds)):
            for (i, a), g, n, of, free in r: print(f'{kind:24} Teil {i}.{a}: bis {g} m frei, {n} von {of} Zeitpunkten {free}')
