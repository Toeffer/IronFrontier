"""What makes an animal of the second planet look alive: eyes with lids that blink, a jaw that opens, a coat of single tufts, a leap that obeys gravity.
Eyes and tufts are joined to the body mesh and use its atlas (a white, wet corner of it for the eyes), so they cost no extra draw call."""
from fauna import *
from mathutils.bvhtree import BVHTree

SEIT = (-1, 'l'), (1, 'r')
RAND = .96                                                     # the body uses this share of the atlas, the corner beyond it is white and wet


def einheit(a):
    a = np.asarray(a, float)
    return a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)


def feld(b, P):
    """The blended field at a few points, before the grid exists."""
    P = np.atleast_2d(np.asarray(P, F))
    d = np.full(len(P), 1e3, F)
    for f, _, _, _, _, k, cut in b.parts:
        e = -f(P) if cut else f(P)
        q = np.maximum(k - np.abs(d - e), 0) / k if k else 0
        d = np.maximum(d, e) + q * q * k * .25 if cut else np.minimum(d, e) - q * q * k * .25
    return d


def haut_bei(b, y, z, x1):
    """Where a ray from the side meets the body: x of the skin and its normal."""
    x = np.linspace(x1, 0, 900)
    d = feld(b, np.stack([x, x * 0 + y, x * 0 + z], 1))
    i = int(np.argmax(d < 0))
    p = T((x[i], y, z))
    e = x1 / 90
    n = einheit([feld(b, p + o)[0] - feld(b, p - o)[0] for o in np.eye(3) * e])
    return p, n


T = np.array


def vorn_bei(b, x, z, y1):
    """The point where a ray from the front meets the face."""
    y = np.linspace(y1, 0, 1500)
    i = int(np.argmax(feld(b, np.stack([y * 0 + x, y, y * 0 + z], 1)) < 0))
    return T((x, y[i], z))


def nuestern(b, x, z, y1, r, schlitz=1.6, schraeg=.5, tief=1.2):
    """Nostrils: hollows at both sides of the nose, returns their distance function for the paint."""
    p = vorn_bei(b, x, z, y1)
    ros = [egg(p * T((s, 1, 1)), (r, r * tief, r * schlitz), turn(Y, -s * schraeg)) for s, _ in SEIT]
    for e in ros:
        b.add(e, 'skin', None, r * .5, cut=True)
    return lambda P: np.minimum(ros[0][0](P.astype(F)), ros[1][0](P.astype(F)))


class Augen:
    """Two eyes.  r = radius of the ball, vor = how far it stands out of the skin (share of r), blick = extra turn of the gaze to the front, up.
    weit, hoch, tief = half width and height of the opening; pupille = (width, height) as a share of the iris."""

    def __init__(self, b, y, z, r, bone='kopf', vor=.5, blick=(.25, .05), iris='#6b4322', pupille=(.55, .55), weit=.95, hoch=.62, tief=.55, neig=.18, lid='#1b1412', hoehle=1.0, braue=1.0, x1=1.0, wimper=0.):
        self.__dict__.update(wimper=wimper, r=r, bone=bone, iris=hexrgb(iris), pupille=pupille, lid=hexrgb(lid), weit=weit, hoch=hoch, tief=tief)
        p, n = haut_bei(b, y, z, x1)
        a = einheit(n * T((1, .5, .4)) + T((.0, -blick[0], blick[1])))
        self.c, self.a = p - n * r * (1 - vor), a
        self.vorn = einheit(T((0, -1, -neig)) - a * (T((0, -1, -neig)) @ a))
        self.auf = np.cross(self.vorn, a)
        if self.auf[2] < 0:
            self.auf = -self.auf
        for s, _ in SEIT:
            m = T((s, 1, 1))
            if hoehle:                                         # the ball lies in a hollow of the skull, under a brow
                b.add(egg((p + n * r * .55 - self.auf * r * .1 + self.vorn * r * .5) * m, (r * .95, r * 1.7, r * 1.15)), 'skin', None, r * 1.3 * hoehle, cut=True)
            if braue:
                b.add(egg((self.c + self.auf * r * 1.05 + a * r * .22 - self.vorn * r * .1) * m, (r * .55, r * 1.25, r * .38)), 'skin', bone, r * .8 * braue)
                b.add(egg((self.c - self.auf * r * 1.05 + a * r * .02) * m, (r * .5, r * 1.1, r * .35)), 'skin', bone, r * .8 * braue)

    def bones(self):
        c, r = self.c, self.r
        return {'lid' + q: ((c * T((s, 1, 1))), ((c + self.auf * r) * T((s, 1, 1))), self.bone) for s, q in SEIT}

    def fern(self, P):
        """Distance from the nearer eye in radii of the ball"""
        return np.min([np.linalg.norm(P - self.c * T((s, 1, 1)), axis=1) for s, _ in SEIT], 0) / self.r

    def achse(self, s):
        """Turning by a positive angle about this axis shuts the upper lid."""
        return V(self.vorn * T((s, 1, 1))) * (1 if s < 0 else -1)

    def teile(self, uv_von, b):
        """Yields (points, normals, colours, uv, faces, bone)"""
        r, W = self.r, 16
        for s, q in SEIT:
            m = T((s, 1, 1))
            a, f, u, c = self.a * m, self.vorn * m, self.auf * m, self.c * m
            phi = np.arange(W) / W * tau
            ri = lambda x, y: einheit(a[None] + np.outer(x, f) + np.outer(y, u))
            ir = .86                                           # tangent of the edge of the iris
            pw, ph = self.pupille[0] * ir, self.pupille[1] * ir
            C, SI = np.cos(phi), np.sin(phi)
            nacht, hell = T((.004, .004, .005)), self.iris
            stufen = [(pw * .02, ph * .02, nacht, 1.04), (pw, ph, nacht, 1.035), (pw * 1.02 + .02, ph * 1.02 + .02, hell * .55, 1.035), (ir * .72, ir * .72, hell * 1.25, 1.03), (ir * .97, ir * .97, hell * .45, 1.012), (ir * 1.10, ir * 1.10, T((.03, .018, .014)), 1.0), (2.6, 2.6, T((.10, .055, .045)), .88)]
            P, N, K = [], [], []
            for k, (x, y, farbe, hoch) in enumerate(stufen):
                x, y = (max(x, pw + .02 * k), max(y, ph + .02 * k)) if 1 < k < 6 else (x, y)
                d = ri(x * C, y * SI)
                faser = 1 + (.35 * np.sin(phi * 5 + k * 2) * (k == 3))
                P.append(c + d * r * hoch); N.append(d); K.append(np.outer(faser, farbe))
            n = len(stufen)
            I = [(i * W + j, i * W + (j + 1) % W, (i + 1) * W + (j + 1) % W, (i + 1) * W + j) for i in range(n - 1) for j in range(W)] + [tuple(range(W))]
            P, N, K = np.vstack(P), np.vstack(N), np.clip(np.vstack(K), 0, 1)
            loc = np.stack([(P - c) @ f, (P - c) @ u], 1) / r
            yield P, N, K, .982 + .010 * loc, I, self.bone
            for oben in (True, False):                         # lids: shells around the ball, a wet dark rim, then skin
                M = 11
                t = np.linspace(0, pi, M)
                x = self.weit * np.cos(t)
                y = np.sin(t) ** .85 * (self.hoch if oben else -self.tief) - .10 * np.maximum(0, x) + (.06 * np.maximum(0, -x))
                rows = [(1.00, 1.00, 1.02, 0), (1.10, 1.20, 1.10, 0), (1.10, 1.20, 1.10, 1), (1.35, 1.75, 1.08, 1), (1.75, 2.60, 0, 1)]
                P, N, K, wer = [], [], [], []
                for reihe, (fx, fy, h, fell) in enumerate(rows):
                    xx = x * fx
                    yy = y * fy - (.05 if oben else -.05) * (fy - 1)  # the lids overlap in the corners
                    d = ri(xx, yy)
                    if h:
                        P.append(c + d * r * h); N.append(d if h > 1.05 else einheit(d - .5 * u * (1 if oben else -1)))
                    else:                                      # the last row lies in the skin of the head: no collar, the lid grows out of the face
                        e = c + a * r * .9 + np.outer(xx, f) * r + np.outer(yy, u) * r
                        for _ in range(8):
                            e = e - a * np.clip(b.sample(e.astype(F)) + r * .22, -r * .5, r * .5)[:, None]
                        P.append(e); N.append(einheit(b.normal(e.astype(F), 2 * b.h)))
                    K.append(np.tile(T((1., 1., 1.)) * (0, 0, .30, .62, .82)[reihe] if fell else self.lid, (M, 1))); wer += [fell] * M
                P, N, K, wer = np.vstack(P), np.vstack(N), np.vstack(K), T(wer)
                loc = np.stack([(P - c) @ f, (P - c) @ u], 1) / r
                uv = .982 + .010 * np.clip(loc, -1, 1)
                w = wer == 1
                uv[w] = uv_von(P[len(P) - M // 2 - 1], P[w], .5)
                n3 = (N[2 * M:3 * M] + N[4 * M:]) / 2
                N[3 * M:4 * M] = einheit(n3)
                I = [(i * M + j, i * M + j + 1, (i + 1) * M + j + 1, (i + 1) * M + j) for i in (0, 2, 3) for j in range(M - 1)]
                yield P, N, K, uv, I, 'lid' + q if oben else self.bone
                if oben and self.wimper:                       # lashes stand out from the rim of the upper lid
                    A, B = P[M:2 * M], N[M:2 * M]
                    p, k = [], []
                    for j in range(1, M - 1):
                        quer = einheit(A[j + 1] - A[j - 1]) * r * .045
                        raus = einheit(a * .9 + u * .55 + f * .5 * x[j]) * r * self.wimper * (.7 + .3 * sin(pi * j / M))
                        p += [A[j] - quer, A[j] + quer, A[j] + raus]
                        k.append((3 * j - 3, 3 * j - 2, 3 * j - 1))
                    p = T(p)
                    yield p, np.tile(u, (len(p), 1)), np.tile(T((.02, .016, .014)), (len(p), 1)), .982 + .008 * (p - c)[:, :2] / r, k, 'lid' + q


def haarbuesche(o, b, n, seed, wo, laenge, breite, wohin, heben=.18, hang=0., stufen=2, luft=.0, wurzel=.62, spitze=1.0, wirr=.25):
    """Tufts as tapered strips that grow out of the skin.  wo(P,N,tags) = density, laenge(P,rng) metres, wohin(P,N) = the way the coat lies, hang = pull of the ground per step."""
    rng = np.random.default_rng(seed)
    me = o.data
    me.calc_loop_triangles()
    tri = np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loop_triangles.foreach_get('vertices', tri)
    lo = np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loop_triangles.foreach_get('loops', lo)
    co = np.empty(len(me.vertices) * 3, F)
    me.vertices.foreach_get('co', co)
    uv = np.empty(len(me.loops) * 2, F)
    me.uv_layers[0].uv.foreach_get('vector', uv)
    A, U = co.reshape(-1, 3)[tri.reshape(-1, 3)], uv.reshape(-1, 2)[lo.reshape(-1, 3)]
    mitte, kreuz = A.mean(1), np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0])
    dichte = np.linalg.norm(kreuz, axis=1) * np.clip(wo(mitte, einheit(kreuz), b.tags(mitte, b.soft)), 0, None)
    # the same distance everywhere: many candidates, the farthest from all taken ones is not needed, a stratified draw is enough
    s = np.cumsum(dichte)
    t = np.searchsorted(s, (np.arange(n) + rng.random(n)) / n * s[-1]).clip(0, len(tri) // 3 - 1)
    q = rng.random((n, 2))
    q = np.where(q.sum(1, keepdims=True) > 1, 1 - q, q)
    w = np.stack([1 - q.sum(1), q[:, 0], q[:, 1]], 1)[..., None]
    P, UV0 = (A[t] * w).sum(1), (U[t] * w).sum(1)
    N = einheit(b.normal(P.astype(F), 2.5 * b.h))
    # change of uv for a step along the skin
    e1, e2, d1, d2 = A[t, 1] - A[t, 0], A[t, 2] - A[t, 0], U[t, 1] - U[t, 0], U[t, 2] - U[t, 0]
    g = np.stack([(e1 * e1).sum(1), (e1 * e2).sum(1), (e2 * e2).sum(1)], 1)
    det = np.maximum(g[:, 0] * g[:, 2] - g[:, 1] ** 2, 1e-14)

    def uv_schritt(d):
        x, y = (d * e1).sum(1), (d * e2).sum(1)
        a, c = (g[:, 2] * x - g[:, 1] * y) / det, (g[:, 0] * y - g[:, 1] * x) / det
        return a[:, None] * d1 + c[:, None] * d2
    L = laenge(P, rng)
    d = np.asarray(wohin(P, N), float) + rng.normal(0, wirr, (n, 3))
    d = einheit(d - N * (d * N).sum(1, keepdims=True))
    d = einheit(d + N * (heben * (.6 + .8 * rng.random((n, 1)))))
    hell = .88 + .12 * rng.random(n)
    p = P - N * (.05 * L)[:, None]
    R, NN, KK, UU = [], [], [], []
    B = breite * (.7 + .6 * rng.random(n)) if np.isscalar(breite) else breite(P, rng)
    schlank = np.minimum(1, L * .30 / B)                       # short hair is narrow too, or it looks like scales
    B = B * schlank
    wurzel = 1 - (1 - wurzel) * schlank ** 2                   # and throws less shade at its root
    for k in range(stufen + 1):
        u = k / stufen
        seite = einheit(np.cross(N, d))
        if k:
            p = p + d * (L / stufen)[:, None]
            if luft or hang:                                   # lies on what is below it, does not grow into it
                tief = luft * (1 - .3 * u) - b.sample(p.astype(F))
                p = p + b.normal(p.astype(F), 2.5 * b.h) * np.clip(tief, 0, L * .5)[:, None]
            d = einheit(d + T((0, 0, -1)) * hang + rng.normal(0, wirr * .3, (n, 3)))
        weit = B * (1 - u ** 1.7) * (.75 + .5 * (0 < u < 1))
        c = (wurzel + (spitze - wurzel) * u ** .8) * hell
        nn = einheit(N + d * .25 + seite * 0)
        du = uv_schritt((p - P)) * .30
        du *= np.minimum(1, .02 / np.maximum(np.linalg.norm(du, axis=1, keepdims=True), 1e-9))
        for e in ((-1, 1) if k < stufen else (0,)):
            R.append(p + seite * (weit * e * .5)[:, None]); NN.append(einheit(nn + seite * e * .30)); KK.append(np.repeat(c[:, None], 3, 1)); UU.append(UV0 + du + uv_schritt(seite * (weit * e * .15)[:, None]))
    I = []
    for k in range(stufen):
        a = 2 * k
        for i in range(n):
            I.append((a * n + i, (a + 1) * n + i, (a + 3) * n + i, (a + 2) * n + i) if k < stufen - 1 else (a * n + i, (a + 1) * n + i, (a + 2) * n + i))
    return np.vstack(R), np.vstack(NN), np.clip(np.vstack(KK), 0, 1), np.vstack(UU), I, P, 2 * stufen + 1


def schnurr(punkte, seiten, l, n, dick, uv, bone, farbe=(.9, .9, .9), hang=.25, seed=3):
    """Whiskers: thin single strips from the lip outwards and back."""
    rng = np.random.default_rng(seed)
    P, N, I = [], [], []
    for s, _ in SEIT:
        for k in range(n):
            a = T(punkte[k % len(punkte)]) * T((s, 1, 1)) + rng.normal(0, dick * 2, 3)
            d = einheit(T((s * (1 + .3 * rng.random()), -.15 + .55 * rng.random(), .25 - .5 * k / max(1, n - 1))))
            L = l * (.6 + .4 * rng.random())
            e, f = a + d * L * .5, a + d * L + T((0, L * .15, -L * hang))
            o = T((0, dick, dick * .6))
            i = len(P)
            P += [a - o, a + o, e - o * .7, e + o * .7, f]
            N += [einheit(T((s, -.3, .6)))] * 5
            I += [(i, i + 1, i + 3, i + 2), (i + 2, i + 3, i + 4)]
    P = T(P)
    return P, T(N), np.tile(T(farbe, float), (len(P), 1)), np.tile(T((.985, .985)), (len(P), 1)) + .004 * (P[:, :2] - P[:, :2].mean(0)) / l, I, bone


def gewichte(b, P, soft, fix=None):
    names, w = b.weights(P.astype(F), soft)
    if fix:
        names, w = fix(P, names, w)
    return names, w


def fertig(o, b, rig, soft, augen=None, haare=(), fix=None, fest=()):
    """Binds the body and joins eyes and tufts to it.  haare: results of haarbuesche."""
    me = o.data
    co = np.empty(len(me.vertices) * 3, F)
    me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    n0 = np.empty(len(me.loops) * 3, F)
    me.loops.foreach_get('normal', n0)
    me.calc_loop_triangles()
    lt = [t.vertices[:] for t in me.loop_triangles]
    ll = [t.loops[:] for t in me.loop_triangles]
    baum = BVHTree.FromPolygons([V(p) for p in co], lt)
    uvl = me.uv_layers[0].uv

    def uv_von(anker, P, k):
        """Colour of the skin under every point.  Where the map has a seam, the rest takes the colour of its neighbours, so that nothing is drawn across the atlas."""
        U = []
        for p in P:
            ort, _, i, _ = baum.find_nearest(V(p))
            A, u = co[list(lt[i])].astype(float), T([uvl[j].vector[:] for j in ll[i]])
            g = np.linalg.lstsq(np.stack([A[1] - A[0], A[2] - A[0]], 1), T(ort) - A[0], rcond=None)[0]
            U.append(u[0] + g[0] * (u[1] - u[0]) + g[1] * (u[2] - u[0]))
        U = T(U)
        nah = np.linalg.norm(U[:, None] - U[None], axis=2) < .05
        gut = nah[np.argmax(nah.sum(1))]
        fern = np.linalg.norm(P[:, None] - P[None], axis=2)
        fern[:, ~gut] = 9
        return U[np.argmin(fern, 1)]
    c = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    c.data.foreach_set('color', np.tile(T((.82, .82, .82, 1.), F), len(me.vertices)))
    names, w = gewichte(b, co, soft, fix)
    P, N, K, U, I, W = [], [], [], [], [], []
    nr = 0
    alle = list(names) + ['lidl', 'lidr']
    if augen:
        for p, n, k, u, f, bone in augen.teile(uv_von, b):
            g = np.zeros((len(alle), len(p)))
            g[alle.index(bone)] = 1
            P.append(p); N.append(n); K.append(k); U.append(u); W.append(g)
            I += [tuple(nr + j for j in q) for q in f]
            nr += len(p)
    for p, n, k, u, f, bone in fest:
        g = np.zeros((len(alle), len(p)))
        g[alle.index(bone)] = 1
        P.append(p); N.append(n); K.append(k); U.append(u); W.append(g)
        I += [tuple(nr + j for j in q) for q in f]
        nr += len(p)
    for p, n, k, u, f, wurzel, reihen in haare:
        nm, g = gewichte(b, wurzel, soft, fix)
        g = np.vstack([g, np.zeros((2, g.shape[1]))])
        P.append(p); N.append(n); K.append(k); U.append(u); W.append(np.tile(g, (1, reihen)))
        I += [tuple(nr + j for j in q) for q in f]
        nr += len(p)
    for nm, row in zip(names, w):
        g = o.vertex_groups.new(name=nm)
        for i in np.flatnonzero(row > 0):
            g.add([int(i)], float(row[i]), 'REPLACE')
    if nr:
        P, N, K, U, W = np.vstack(P), np.vstack(N), np.vstack(K), np.vstack(U), np.hstack(W)
        for i, q in enumerate(I):                              # wound so that the wanted normal is the front
            a_, b_, c_ = P[q[0]], P[q[1]], P[q[2]]
            if np.cross(b_ - a_, c_ - a_) @ N[list(q)].mean(0) < 0:
                I[i] = q[::-1]
        m2 = bpy.data.meshes.new('Zutat')
        m2.from_pydata(P.tolist(), [], I)
        vi = np.empty(len(m2.loops), np.int32)
        m2.loops.foreach_get('vertex_index', vi)
        l2 = m2.uv_layers.new(name=me.uv_layers[0].name)
        l2.uv.foreach_set('vector', U[vi].astype(F).ravel())
        c2 = m2.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        c2.data.foreach_set('color', np.hstack([K, np.ones((len(K), 1))]).astype(F).ravel())
        q = bpy.data.objects.new('Zutat', m2)
        bpy.context.collection.objects.link(q)
        m2.materials.append(me.materials[0])
        for nm, row in zip(alle, W):
            if (row > 0).any():
                g = q.vertex_groups.new(name=nm)
                for i in np.flatnonzero(row > 0):
                    g.add([int(i)], float(row[i]), 'REPLACE')
        m2.shade_smooth()
        bpy.ops.object.select_all(action='DESELECT')
        q.select_set(True); o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.join()
        me = o.data
        me.normals_split_custom_set(np.vstack([n0.reshape(-1, 3), N[vi]]).tolist())
    me.color_attributes.active_color = me.color_attributes['Color']
    me.color_attributes.render_color_index = 0
    mat = me.materials[0]
    mat.use_backface_culling = False
    mat.name = 'Fell_' + o.name                                # the viewer lights both sides of a tuft alike
    farbe(mat)
    rig.attach(o)
    say('fertig', o.name, sum(len(p.vertices) - 2 for p in me.polygons), 'triangles, of these', sum(len(f) - 2 for f in I), 'eyes and tufts')


def farbe(m):
    """The colour of the vertices multiplies the map."""
    tr = m.node_tree
    b = next(x for x in tr.nodes if x.type == 'BSDF_PRINCIPLED')
    l = b.inputs['Base Color'].links[0]
    aus = l.from_socket
    v = tr.nodes.new('ShaderNodeVertexColor')
    v.layer_name = 'Color'
    x = tr.nodes.new('ShaderNodeMix')
    x.data_type, x.blend_type = 'RGBA', 'MULTIPLY'
    x.inputs[0].default_value = 1
    s = [q for q in x.inputs if q.type == 'RGBA']
    tr.links.new(aus, s[0])
    tr.links.new(v.outputs[0], s[1])
    tr.links.new(next(q for q in x.outputs if q.type == 'RGBA'), b.inputs['Base Color'])


def haut(b, name, tris, dicht=None, maul=None):
    """Light mesh whose atlas leaves a corner free for the eyes."""
    o = b.light(name, tris, dicht=dicht)
    n = len(o.data.loops)
    uv = np.empty(n * 2, F)
    o.data.uv_layers[0].uv.foreach_get('vector', uv)
    uv = uv.reshape(-1, 2) * RAND
    if maul:                                                   # the roof of the mouth faces down like the chin and would lie on it in the atlas: the inside gets a place of its own
        me = o.data
        c = T([p.center[:] for p in me.polygons], F)
        q = c - maul.ecke
        innen = (maul.f(c) < maul.gap * .15) & (np.abs(q @ maul.du) < maul.gap)
        for p, i in zip(me.polygons, innen):
            if i:
                for l in p.loop_indices:
                    k = T(me.vertices[me.loops[l].vertex_index].co[:]) - maul.ecke
                    uv[l] = .982 + .010 * np.clip(k[0] / (2 * maul.L), -1, 1), .915 + .03 * np.clip(k @ maul.dv / maul.L, -.2, 1.6) / 1.6
    o.data.uv_layers[0].uv.foreach_set('vector', uv.astype(F).ravel())
    return o


def pelz(P, N, i, oben, unten, dunkel, fein, stehend=None, hoch=1., bauch=(-.55, .25)):
    """A coat painted hair by hair: strands run to the back along the body and downwards on the limbs (stehend = weight of the second)."""
    st = np.zeros(len(P), F) if stehend is None else stehend.astype(F)
    zug = lambda f, s: noise(P * vec(1, .13, .55), f, 3, seed=s) * (1 - st) + noise(P * vec(1, 1, .15), f, 3, seed=s) * st
    h = zug(fein, 0)
    grob = zug(fein * .28, 3)
    g = noise(P, 2.6 * fein / 60, 3)
    up = ramp(N[:, 2] + .30 * g + .15 * grob, *bauch)
    c = mix(unten, oben, up)
    c = mix(c, dunkel, .5 * ramp(g + .5 * grob, .08, .45) * up)
    c = c * (1 + .42 * h + .38 * grob)[:, None] * (.40 + .60 * i['ao'])[:, None]
    return dict(color=np.clip(c, 0, 1), rough=.85 + .08 * h, height=(.0011 * h + .0030 * grob) * hoch * 60 / fein, glow=np.zeros((len(P), 3), F))


class Maul:
    """A slit between the jaws.  ecke = corner of the mouth (y, z), spitze = its front end, x = half width, gap = height in front.  The model rests with the mouth a little open, every clip shuts it."""

    def __init__(self, b, ecke, spitze, x, gap, gelenk, lang=1.6):
        (ye, ze), (ys, zs) = ecke, spitze
        L = np.hypot(ys - ye, zs - ze)
        w = np.arctan2(zs - ze, -(ys - ye))                    # rise of the mouth line to the front
        self.ecke, self.w, self.L, self.gap, self.gelenk = T((0, ye, ze)), w, L, gap, gelenk
        dv, du = T((0, -cos(w), sin(w))), T((0, sin(w), cos(w)))
        self.dv, self.du = dv, du

        def f(p):
            q = p - self.ecke.astype(F)
            v, u = q @ dv.astype(F), q @ du.astype(F)
            bogen = .10 * L * np.sin(np.clip(v / L, 0, 1) * pi)   # a mouth line is never straight
            h = gap * (.35 + .65 * np.clip(v / L, 0, 1)) * .5
            return np.maximum(np.maximum(np.abs(u + bogen) - h, np.maximum(-v, v - lang * L)), np.abs(q[..., 0]) - x)
        self.f = f
        lo, hi = np.minimum(self.ecke, self.ecke + dv * L * 1.6) - gap - .12 * L, np.maximum(self.ecke, self.ecke + dv * L * 1.6) + gap + .12 * L
        lo[0], hi[0] = -x, x
        b.add((f, lo.astype(F), hi.astype(F)), 'skin', None, gap * .25, cut=True)
        self.zu = gap * .9 / max(1e-6, np.hypot(ys - gelenk[1], zs - gelenk[2]))

    def unten(self, P):
        """1 for what belongs to the lower jaw, by the line of the mouth"""
        q = P - self.ecke
        v, u = q @ self.dv, q @ self.du
        u = u + .10 * self.L * np.sin(np.clip(v / self.L, 0, 1) * pi)
        return np.where(v > 0, (u < 0) * 1., ramp(u, .0, -.35 * self.L) * ramp(v, -1.0 * self.L, -.0)), v

    def fix(self, P, names, w):
        """Weights near the mouth: what is above the slit follows the skull, what is below it the jaw."""
        if 'kiefer' not in names:
            names, w = [*names, 'kiefer'], np.vstack([w, np.zeros((1, w.shape[1]))])
        k, j = names.index('kopf'), names.index('kiefer')
        s = w[k] + w[j]
        unt, v = self.unten(P)
        w = w.copy()
        t = np.where(v > 0, unt, unt)
        w[j], w[k] = s * t, s * (1 - t)
        return names, w

    def malen(self, m, P, lippe, innen='#2a0f10', breit=.006):
        d = self.f(P.astype(F))
        q = P - self.ecke
        d = np.where(np.abs(q @ self.du + .10 * self.L * np.sin(np.clip(q @ self.dv / self.L, 0, 1) * pi)) > self.gap * .5 + breit * .6, 9, d)
        put(m, ramp(d, breit, breit * .3) * .85, color=hexrgb(lippe), rough=.5)
        put(m, ramp(d, .0012, -.0004) * 1., color=hexrgb(innen), rough=.35)


def lebt(rig, pose, sek, augen=None, maul=None, kau=None, blinzeln=(.31, .74)):
    """Adds what every animal does at any time: the mouth is shut unless kau(t) opens it (radians), and it blinks."""
    if sek < 3:                                                # a short clip repeats: it would blink with every step
        blinzeln = ()

    def f(t):
        p = pose(t)
        if maul:
            p.setdefault('kiefer', ('turn', rot(X, -maul.zu + (kau(t) if kau else 0))))
        if augen:
            z = max((max(0, 1 - abs(t - b) * sek / .13) for b in blinzeln), default=0)
            for s, q in SEIT:
                p.setdefault('lid' + q, ('turn', rot(augen.achse(s), (.95 * (augen.hoch + augen.tief)) * min(1, z * 1.3))))
        return p
    return f


def taten(rig, augen, maul, blinzeln=(.31, .74)):
    return lambda name, sek, pose, step, kau=None: rig.action(name, sek, lebt(rig, pose, sek, augen, maul, kau, blinzeln), step=step)


def kauen(t, n, an=1.):
    """Grinding: the jaw opens slowly and shuts fast."""
    a = (t * n) % 1
    return .13 * an * max(0, sin(pi * a ** .7)) ** 1.5


# ---------------------------------------------------------------- a leap: feet stand while the body moves over them, and in the air it falls like a stone
SATZ = (.14, .30, .72, .98)                                    # the push begins, the feet leave, the first feet land, the body stands: same numbers in welt/zwei/tiere.js


def weg(t, s=SATZ):
    """Share of the way at the share t of the clip."""
    a, b, c, d = s
    g = (b - a) / 2 + (c - b) + (d - c) / 2
    if t <= a:
        return 0.
    if t <= b:
        return (t - a) ** 2 / (2 * (b - a)) / g
    if t <= c:
        return ((b - a) / 2 + t - b) / g
    if t <= d:
        return 1 - (d - t) ** 2 / (2 * (d - c)) / g
    return 1.


def bodenprobe(rig, o, grenze):
    """No clip may push a foot through the ground."""
    s = bpy.context.scene
    schlecht = []
    for tr in rig.o.animation_data.nla_tracks:
        act = tr.strips[0].action
        rig.o.animation_data.action = act
        tief = (9, 0)
        n = int(act.frame_range[1])
        for f in range(0, n + 1, max(1, n // 40)):
            s.frame_set(f)
            e = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
            z = np.empty(len(e.data.vertices) * 3, F)
            e.data.vertices.foreach_get('co', z)
            tief = min(tief, (float(z[2::3].min()), f))
        say('Boden', act.name, f'tiefster Punkt {tief[0] * 1000:.1f} mm bei Bild {tief[1]} von {n}')
        if tief[0] < -grenze:
            schlecht.append(act.name)
    rig.o.animation_data.action = None
    return schlecht


def bilder(kind, rig, obs, H, kopf, r, clips=(), farbe=(.13, .15, .08)):
    """Pictures for judging: whole from the side and from the front, the head from three sides, moments of clips.  -> out/tier-<kind>.png (one sheet)"""
    N = []
    th = int(os.environ.get('T', 6))
    k = V(kopf)

    def bild(n, auge, ziel, fov=30, clip=None, t=0):
        look(f'{kind}-{n}', auge, ziel, (560, 420), fov, 20, threads=th, clip=(rig, clip) if clip else None, t=t)
        N.append(f'{kind}-{n}')
    ruhe = 'Gleiten' if kind == 'segler' else 'Fressen'
    hoehe = H * .5
    if not os.environ.get('NUR'):
        bild('seite', (-H * 2.3, -H * .1, H * .75), (0, H * .02, hoehe * .9), 34, ruhe)
        bild('vorn', (-H * 1.2, -H * 1.9, H * .8), (0, 0, hoehe * .9), 34, ruhe)
        bild('kopf', k + V((-r * 4.6, -r * .3, r * .5)), k, 30, ruhe)
        bild('kopf3', k + V((-r * 3.2, -r * 3.4, r * .9)), k, 30, ruhe)
        bild('kopfv', k + V((-r * .5, -r * 4.8, r * .4)), k, 30, ruhe)
        bild('hinten', (-H * 1.5, H * 1.7, H * 1.0), (0, 0, hoehe * .9), 34, ruhe)
    for n, (c, t) in enumerate(clips):
        bild(f'c{n}', (-H * 2.6, -H * .3, H * .6), (0, -H * .05, hoehe * .9), 38, c, t)
    ims = []
    for n in N:
        im = bpy.data.images.load(str(HERE / 'out' / f'probe-{n}.png'))
        ims.append(np.array(im.pixels[:], F).reshape(420, 560, 4))
    while len(ims) % 3:
        ims.append(ims[-1] * 0 + 1)
    Z = np.vstack([np.hstack(ims[i:i + 3]) for i in range(0, len(ims), 3)][::-1])
    im = bpy.data.images.new('sheet', Z.shape[1], Z.shape[0])
    im.pixels.foreach_set(Z.ravel())
    im.filepath_raw, im.file_format = str(HERE / 'out' / f'tier-{kind}.png'), 'PNG'
    im.save()
