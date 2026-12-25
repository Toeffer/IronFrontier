"""Fine detail for the animals: creases at joints, veins, warts, and hair, moss or tentacles as tapered strips."""
from koerper import *

N3 = lambda *a: np.array(a, float)


def gelenke(legs, k=1.0):
    """Places where a limb folds: (centre, direction of the limb, radius)."""
    out = []
    for par, hip, kn, an, toe, *_ in legs.values():
        hip, kn, an, toe = (np.array(q, float) for q in (hip, kn, an, toe))
        for a, c, e in ((hip, kn, an), (kn, an, toe)):
            ax = (e - a) / np.linalg.norm(e - a)
            out.append((c, ax, .55 * k * min(np.linalg.norm(c - a), np.linalg.norm(e - c) + .05)))
    return out


def falten(places, depth, lines=9):
    """Creases across the limb, dense at the joint and running out above and below."""
    def f(p, n):
        g = np.zeros(len(p), F)
        for c, ax, r in places:
            e = p - vec(c)
            near = ramp(np.sqrt((e * e).sum(1)), r, r * .3)
            i = np.flatnonzero(near > .01)
            if len(i):
                s = np.sin((e[i] @ vec(ax)) * lines / r + 2.4 * noise(p[i], 1.4 / r, 2))
                g[i] = np.maximum(g[i], near[i] * (1 - np.abs(s) * 1.7).clip(-.5, 1))
        return depth * g
    return f


def adern(p, freq, width=.09):
    """1 on thin branching lines."""
    return 1 - ramp(np.abs(noise(p, freq, 3)), width * .35, width)


def rille(m, d, w, depth, dark=.7):
    """Engraved line where d is 0."""
    g = np.exp(-(d / w) ** 2)
    m['color'] = m['color'] * (1 - dark * g)[:, None]
    m['height'] = m['height'] - depth * g


def streu(b, count, test, gap=0.0, seed=1):
    """Random points on the solved surface with their normals; test(P, N) -> chance 0..1."""
    rng = np.random.default_rng(seed)
    i = np.argwhere(np.abs(b.d) < .62 * b.h)
    p = b.lo + i[rng.permutation(len(i))[:count * 60]].astype(F) * b.h + rng.normal(0, .3, (min(len(i), count * 60), 3)).astype(F) * b.h
    for _ in range(3):
        n = b.normal(p)
        p = p - n * b.sample(p)[:, None]
    n = b.normal(p)
    ok = rng.random(len(p)) < np.clip(test(p, n), 0, 1)
    p, n = p[ok], n[ok]
    if gap:
        keep, grid = [], {}
        for j, q in enumerate(p):
            c = tuple((q // gap).astype(int))
            if all(np.linalg.norm(q - p[k]) > gap for a in (-1, 0, 1) for e in (-1, 0, 1) for g in (-1, 0, 1) for k in grid.get((c[0] + a, c[1] + e, c[2] + g), ())):
                grid.setdefault(c, []).append(j)
                keep.append(j)
                if len(keep) >= count:
                    break
        return p[keep], n[keep]
    return p[:count], n[:count]


def einheit(v):
    return v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-9)


def haare(name, b, rig, soft, P, N, D, L, W, farben, droop=.4, seg=3, wave=.0, seed=3, rough=.8, glow=0.0, bone=None, flat=.75):
    """One ribbon per root: P roots, N surface normals, D directions, L lengths, W widths; farben: [(root, tip), ...] as hex.
    Shaded with the normals of the body underneath, so a coat reads as one soft surface."""
    n = len(P)
    if not n:
        return None
    rng = np.random.default_rng(seed)
    L, W = np.broadcast_to(np.asarray(L, F), n), np.broadcast_to(np.asarray(W, F), n)
    D = einheit(D.astype(F))
    side = einheit(np.cross(D, N) + 1e-5)
    turn_ = rng.normal(0, .35, n)[:, None]
    side = einheit(side + np.cross(D, side) * turn_)
    ph, fr = rng.random(n) * tau, rng.uniform(.7, 1.4, n)
    pick = rng.integers(0, len(farben), n)
    co, uv, no, face = [], [], [], []
    for k in range(seg + 1):
        t = k / seg
        c = P + D * (L * t)[:, None] + np.outer(L * droop * t * t, (0, 0, -1)) + side * (np.sin(ph + t * 4 * fr) * wave * L * t)[:, None] - N * (.25 * W)[:, None] * (1 - t)
        w = side * (W * .5 * (1 - t ** 1.7))[:, None]
        nn = einheit(N * flat + D * (1 - flat) * .4 + rng.normal(0, .06, (n, 3)))
        for s in ((-1, 1) if k < seg else (0,)):
            co.append(c + w * s), no.append(nn), uv.append(np.stack([(pick + .5 + .32 * s) / len(farben), np.full(n, .02 + .96 * t)], 1))
    row = len(co)
    co, no, uv = (np.stack(a, 1).reshape(-1, a[0].shape[1]).astype(F) for a in (co, no, uv))
    for k in range(seg):
        a = 2 * k
        face += [(a, a + 1, a + 3, a + 2)] if k < seg - 1 else [(a, a + 1, a + 2)]
    faces = [tuple(j * row + q for q in f) for j in range(n) for f in face]
    me = bpy.data.meshes.new(name)
    me.from_pydata(co.tolist(), [], faces)
    lay = me.uv_layers.new(name='UV')
    vi = np.empty(len(me.loops), np.int32)
    me.loops.foreach_get('vertex_index', vi)
    lay.data.foreach_set('uv', uv[vi].ravel())
    me.normals_split_custom_set_from_vertices(no.tolist())
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    px = np.zeros((64, 16 * len(farben), 3), F)
    v = np.linspace(0, 1, 64)[:, None]
    for j, (a, e) in enumerate(farben):
        c = mix(np.broadcast_to(hexrgb(a), (64, 3)), hexrgb(e), ramp(v[:, 0], .05, .95))
        streak = 1 + .22 * np.sin(np.arange(16) * 2.4 + j)[None, :, None]
        px[:, j * 16:j * 16 + 16] = c[:, None] * streak * (.45 + .55 * ramp(v, 0, .45))[..., None]
    maps = {'color': store(name + '_color', srgb(px), kind='PNG'), 'rough': rough}
    if glow:
        maps['glow'] = store(name + '_glow', srgb(px * glow), kind='PNG')
    me.materials.append(material(('HaarGlut_' if glow else 'Haar_') + name, maps, two_sided=True))
    if rig:
        if bone:
            rig.attach(o, bone)
        else:
            names, w = b.weights(P.astype(F), soft)
            for g_, r_ in zip(names, w):
                g = o.vertex_groups.new(name=g_)
                for j in np.flatnonzero(r_ > .03):
                    g.add(list(range(int(j) * row, int(j) * row + row)), float(r_[j]), 'REPLACE')
            rig.attach(o)
    say('hair', name, n, 'strands', len(faces), 'faces')
    return o
