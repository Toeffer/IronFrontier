"""Iron Frontier Blender kit: shared palette, part helpers, export and preview render.

Building scripts call box()/cyl() in GAME coordinates (Babylon: metres, y up, +z = front of the cell,
origin = cell centre on the ground), exactly like box()/cyl() in src/rendering/factory.ts.
Blender is z up. A game point (x, y, z) lands at Blender (-x, -z, y): the exporter writes glTF (-x, y, z), and
Babylon's glTF loader (root rotated 180 deg about y, z mirrored) turns that back into the game point (x, y, z).
Godot imports glTF unchanged, so Godot sees (-x, y, z): the lab maps every shared IF coordinate the same way.
LAB COPY of IronFrontier/art/blender/ifb.py with named parts (part()) and the corrected axis mapping.

Run through build.cmd, not directly. Requires Blender 5.3 (bpy API checked against 5.3.1).
"""

import argparse
import math
import os
import sys

import bpy

# Frontier Industrial palette (design/ARTWORK_HANDOVER.md, PBR values from src/rendering/concept.ts).
PALETTE = {
    "orange": ("#D88A2D", 0.2, 0.55, 0),
    "graphite": ("#3B4850", 0.3, 0.6, 0),
    "steel": ("#849398", 0.8, 0.35, 0),
    "petrol": ("#32666A", 0.2, 0.5, 0),
    "cyan": ("#53CFD0", 0.0, 0.4, 2.0),  # last value = emission strength
    "hot": ("#FF9B42", 0.0, 0.4, 3.0),
    "ceramic": ("#CFD3CC", 0.0, 0.7, 0),
    "rubber": ("#252B2E", 0.0, 0.9, 0),
    "concrete": ("#8E9290", 0.0, 0.9, 0),
    "glow": ("#FF9B42", 0.0, 0.4, 4.0),  # smelter glow, own material so engines can dim it
    "status": ("#53CFD0", 0.0, 0.4, 2.0),  # status lamp, own material so engines can recolour it
    "bark": ("#5A4632", 0.0, 0.9, 0),
    "needle": ("#2F5236", 0.0, 0.85, 0),
    "leaf": ("#4F7A3A", 0.0, 0.8, 0),
    "rock": ("#7D7F7A", 0.0, 0.9, 0),
    "ore": ("#8A4B2E", 0.3, 0.6, 0),
    "bar": ("#B9C3C7", 0.9, 0.3, 0),
}

# Budget per 1x1 building; scaled by footprint cells.
# shortcut: 10k allows the 2-segment bevels of quality rule 1 (~3.5x the triangles); before GLBs go into the
# game (up to 4,096 buildings, D-81) they need a low-poly LOD or a smaller budget.
TRIS_PER_CELL = 10000
MAX_MATERIALS = 6


def _linear(hex_color):
    def ch(v):
        v /= 255
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

    h = hex_color.lstrip("#")
    return tuple(ch(int(h[i : i + 2], 16)) for i in (0, 2, 4)) + (1.0,)


_mats = {}
_part = [""]  # current named part; "" = static body of the asset
_pivots = {}


class part:
    """with part("Drill", pivot=(0, 2, 0)): parts built inside become one separate glTF node named "Drill",
    its origin at the game-space pivot (the engines rotate or recolour it)."""

    def __init__(self, name, pivot=(0, 0, 0)):
        self.name, self.pivot = name, pivot

    def __enter__(self):
        _part[0] = self.name
        _pivots[self.name] = self.pivot

    def __exit__(self, *exc):
        _part[0] = ""


def mat(name):
    """Principled BSDF in a palette colour with procedural roughness and bump variation (README quality rule 3).
    shortcut: the glTF exporter drops procedural nodes, so the GLB keeps only colour/metallic/base roughness;
    bake to textures if the game should ever show the variation."""
    if name in _mats:
        return _mats[name]
    color, metal, rough, emit = PALETTE[name]
    m = bpy.data.materials.new("IF_" + name)
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = _linear(color)
    p.inputs["Metallic"].default_value = metal
    p.inputs["Roughness"].default_value = rough
    if emit:
        p.inputs["Emission Color"].default_value = _linear(color)
        p.inputs["Emission Strength"].default_value = emit
    else:
        coord = nt.nodes.new("ShaderNodeTexCoord")
        noise = nt.nodes.new("ShaderNodeTexNoise")  # Musgrave was merged into Noise (fBM) in Blender 4.1
        noise.inputs["Scale"].default_value = 4.0
        noise.inputs["Detail"].default_value = 8.0
        nt.links.new(coord.outputs["Object"], noise.inputs["Vector"])
        vary = nt.nodes.new("ShaderNodeMapRange")
        vary.inputs["To Min"].default_value = max(0.0, rough - 0.15)
        vary.inputs["To Max"].default_value = min(1.0, rough + 0.15)
        nt.links.new(noise.outputs["Fac"], vary.inputs["Value"])
        nt.links.new(vary.outputs["Result"], p.inputs["Roughness"])
        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.12
        bump.inputs["Distance"].default_value = 0.01
        nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], p.inputs["Normal"])
    _mats[name] = m
    return m


def _procedural(on):
    """Link or unlink the noise variation. Off for the GLB export: a linked Roughness input makes the
    exporter drop roughnessFactor, and glTF then defaults to fully rough."""
    for m in _mats.values():
        nt = m.node_tree
        p, vary, bump = nt.nodes["Principled BSDF"], nt.nodes.get("Map Range"), nt.nodes.get("Bump")
        if not vary:
            continue
        for link in [lk for lk in nt.links if lk.to_node == p and lk.to_socket.name in ("Roughness", "Normal")]:
            nt.links.remove(link)
        if on:
            nt.links.new(vary.outputs["Result"], p.inputs["Roughness"])
            nt.links.new(bump.outputs["Normal"], p.inputs["Normal"])


def _place(obj, x, y, z, m, bevel):
    obj.location = (-x, -z, y)
    obj.data.materials.append(mat(m))
    obj["part"] = _part[0]
    # Every part gets a bevel with at least 2 segments (quality rule 1); 0 asks for the thinnest one.
    mod = obj.modifiers.new("bevel", "BEVEL")
    mod.width = bevel or 0.008
    mod.segments = 2
    mod.limit_method = "ANGLE"
    mod.use_clamp_overlap = True
    return obj


def box(w, h, d, x, y, z, m, angle=0.0, bevel=0.03):
    """Box of w (x) by h (y) by d (z) centred at game point (x, y, z); angle turns it about the vertical axis."""
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.scale = (w, d, h)
    bpy.ops.object.transform_apply(scale=True)
    o.rotation_euler[2] = -angle  # game y-rotation, seen from above, maps to -z in Blender
    return _place(o, x, y, z, m, bevel)


def cyl(w, h, x, y, z, m, top=None, segments=16, axis="y", bevel=0.0):
    """Vertical cylinder of diameter w (top diameter `top`) and height h centred at (x, y, z).
    axis='x' or 'z' lays it along that game axis."""
    bpy.ops.mesh.primitive_cone_add(vertices=segments, radius1=w / 2, radius2=(w if top is None else top) / 2, depth=h)
    o = bpy.context.object
    if axis == "x":
        o.rotation_euler[1] = math.pi / 2
    elif axis == "z":
        o.rotation_euler[0] = math.pi / 2
    return _place(o, x, y, z, m, bevel)


def base(plate):
    """Foundation plate as in concept.ts base(): graphite plate, steel edge rails, four orange pads."""
    edge, pad = plate / 2 - 0.05, plate / 2 - 0.5
    box(plate, 0.3, plate, 0, 0.15, 0, "graphite")
    for e in (-1, 1):
        box(plate, 0.06, 0.1, 0, 0.33, e * edge, "steel", bevel=0)
        box(0.1, 0.06, plate, e * edge, 0.33, 0, "steel", bevel=0)
    for px in (-pad, pad):
        for pz in (-pad, pad):
            box(0.9, 0.42, 0.9, px, 0.51, pz, "orange")


def slab(w, d, x, y0, z):
    """Roof as in concept.ts slab(): graphite rim plus overhanging ceramic cap; top at y0 + 0.3."""
    box(w + 0.1, 0.1, d + 0.1, x, y0 + 0.05, z, "graphite", bevel=0.02)
    box(w + 0.2, 0.2, d + 0.2, x, y0 + 0.2, z, "ceramic")


# ---------------------------------------------------------------- build, check, export, render


def _args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True, help="folder for <name>.glb and previews")
    ap.add_argument("--only", default="", help="comma-separated asset names (default: all)")
    ap.add_argument("--no-render", action="store_true")
    return ap.parse_args(argv)


def _stats():
    deps = bpy.context.evaluated_depsgraph_get()
    tris, mats = 0, set()
    lo, hi = [1e9] * 3, [-1e9] * 3
    for o in bpy.context.scene.objects:
        if o.type != "MESH":
            continue
        me = o.evaluated_get(deps).to_mesh()
        me.calc_loop_triangles()
        tris += len(me.loop_triangles)
        mats |= {m.name for m in o.data.materials if m}
        for v in me.vertices:
            w = o.matrix_world @ v.co
            for i in range(3):
                lo[i], hi[i] = min(lo[i], w[i]), max(hi[i], w[i])
        o.evaluated_get(deps).to_mesh_clear()
    return tris, sorted(mats), lo, hi


def _check(name, cells):
    tris, mats, lo, hi = _stats()
    half = cells * 2.0
    size = f"{hi[0]-lo[0]:.2f} x {hi[1]-lo[1]:.2f} m, hoch {hi[2]:.2f} m"
    print(f"[ifb] {name}: {tris} Dreiecke, {len(mats)} Materialien, {size}")
    problems = []
    if tris > TRIS_PER_CELL * cells * cells:
        problems.append(f"{tris} Dreiecke > Budget {TRIS_PER_CELL * cells * cells}")
    if len(mats) > MAX_MATERIALS:
        problems.append(f"{len(mats)} Materialien > {MAX_MATERIALS}")
    if min(lo[0], lo[1]) < -half - 1e-3 or max(hi[0], hi[1]) > half + 1e-3:
        problems.append(f"ragt ueber die Grundflaeche {2*half:g} x {2*half:g} m hinaus")
    if lo[2] < -1e-3:
        problems.append(f"liegt unter dem Boden (z min {lo[2]:.3f})")
    return problems


HDRI = "industrial_sunset_puresky"  # Poly Haven, CC0


def polyhaven_hdri(asset=HDRI, res="1k"):
    """Download a Poly Haven HDRI once into cache/ (md5-checked against the Poly Haven API) and return its path."""
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "cache", f"{asset}_{res}.hdr")
    if not os.path.exists(path):
        import hashlib
        import json
        import urllib.request

        def get(url):
            req = urllib.request.Request(url, headers={"User-Agent": "blender-asset-script/1.0"})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()

        info = json.loads(get(f"https://api.polyhaven.com/files/{asset}"))["hdri"][res]["hdr"]
        data = get(info["url"])
        if hashlib.md5(data).hexdigest() != info["md5"]:
            raise RuntimeError(f"Poly Haven {asset}: Pruefsumme stimmt nicht")
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "wb") as f:
            f.write(data)
    return path


def _area(name, energy, size, loc, target):
    light = bpy.data.objects.new(name, bpy.data.lights.new(name, "AREA"))
    light.data.energy, light.data.size = energy, size
    light.location = loc
    bpy.context.scene.collection.objects.link(light)
    c = light.constraints.new("TRACK_TO")
    c.target = target
    return light


def _render(name, out, cells):
    scene = bpy.context.scene
    engines = {e.identifier for e in scene.render.bl_rna.properties["engine"].enum_items}
    scene.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in engines else "BLENDER_EEVEE_NEXT"
    scene.render.resolution_x, scene.render.resolution_y = 960, 720
    scene.render.film_transparent = False
    # Quality rule 4: Poly Haven HDRI as world, three-point area lights, camera with depth of field.
    world = bpy.data.worlds.new("IF_hdri")
    world.use_nodes = True
    env = world.node_tree.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(polyhaven_hdri())
    world.node_tree.links.new(env.outputs["Color"], world.node_tree.nodes["Background"].inputs["Color"])
    scene.world = world

    bpy.ops.mesh.primitive_plane_add(size=cells * 4 * 20)
    ground = bpy.context.object
    gm = bpy.data.materials.new("ground")
    gm.diffuse_color = (0.25, 0.28, 0.22, 1)
    gm.use_nodes = True
    gm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.12, 0.14, 0.10, 1)
    ground.data.materials.append(gm)

    *_, hi = _stats()
    # Frame the bounding sphere of the building (ground plane excluded: it is flat at z 0).
    target = (0, 0, hi[2] / 2)
    radius = math.sqrt((cells * 2.0) ** 2 * 2 + (hi[2] / 2) ** 2)
    dist = radius / math.sin(math.radians(17))  # 50 mm lens, ~20 deg half-angle vertical, small margin

    aim = bpy.data.objects.new("aim", None)
    aim.location = target
    scene.collection.objects.link(aim)
    r, e = radius * 1.8, radius * radius * 40  # watts scale with distance squared
    _area("key", e, radius, (-r * 0.7, -r * 0.8, target[2] + r * 0.8), aim)  # front right, high
    _area("fill", e * 0.35, radius * 1.5, (r * 0.9, -r * 0.6, target[2] + r * 0.3), aim)  # front left, soft
    _area("rim", e * 0.6, radius * 0.7, (r * 0.3, r, target[2] + r * 0.9), aim)  # behind, edge light

    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.lens = 50
    cam.data.dof.use_dof = True
    cam.data.dof.focus_object = aim
    cam.data.dof.aperture_fstop = 4.0
    scene.collection.objects.link(cam)
    scene.camera = cam
    # front = game +z = Blender +y
    # front = game +z = Blender -y; right = game +x = Blender -x
    views = {"vorne": (0, -1, 0.35), "schraeg": (-0.75, -0.75, 0.6), "hinten": (0.7, 0.7, 0.5), "oben": (-0.05, -0.3, 1.6)}
    paths = []
    for view, (dx, dy, dz) in views.items():
        n = math.sqrt(dx * dx + dy * dy + dz * dz)
        cam.location = (target[0] + dx / n * dist, target[1] + dy / n * dist, target[2] + dz / n * dist)
        d = [target[i] - cam.location[i] for i in range(3)]
        cam.rotation_euler = (math.atan2(math.hypot(d[0], d[1]), -d[2]), 0, math.atan2(d[1], d[0]) - math.pi / 2)
        scene.render.filepath = os.path.join(out, f"{name}_{view}.png")
        bpy.ops.render.render(write_still=True)
        paths.append(scene.render.filepath)
    bpy.data.objects.remove(ground)
    return paths


def _join_parts(name):
    """Join every named part into one object (one glTF node); the static body takes the asset name."""
    groups = {}
    for o in list(bpy.context.scene.objects):
        groups.setdefault(o.get("part", ""), []).append(o)
    for part_name, objs in groups.items():
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.convert(target="MESH")  # applies the bevel modifiers before the join drops them
        if len(objs) > 1:
            bpy.ops.object.join()
        obj = bpy.context.view_layer.objects.active
        obj.name = part_name or name
        px, py, pz = _pivots.get(part_name, (0, 0, 0))
        bpy.context.scene.cursor.location = (-px, -pz, py)
        bpy.ops.object.origin_set(type="ORIGIN_CURSOR")


def build_asset(name, build, out, cells=1, render=True):
    """Clean scene, build(), join parts, check budget, export <out>/<name>.glb, render previews. Returns problems."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()
    _pivots.clear()
    _part[0] = ""
    build()
    _join_parts(name)
    problems = _check(name, cells)
    os.makedirs(out, exist_ok=True)
    glb = os.path.join(out, name + ".glb")
    _procedural(False)
    bpy.ops.export_scene.gltf(filepath=glb, export_format="GLB", export_apply=True, export_lights=False, export_cameras=False)
    _procedural(True)
    print(f"[ifb] GLB: {glb} ({os.path.getsize(glb) // 1024} KiB)")
    if render:
        for p in _render(name, os.path.join(out, "previews"), cells):
            print(f"[ifb] Vorschau: {p}")
    return problems


def main(assets):
    """assets: {name: (build, cells)}. Builds all (or --only), exits 1 if any asset breaks a rule."""
    a = _args()
    names = [n for n in a.only.split(",") if n] or list(assets)
    failed = []
    for n in names:
        build, cells = assets[n]
        problems = build_asset(n, build, a.out, cells, not a.no_render)
        if problems:
            print(f"[ifb] FEHLER {n}: " + "; ".join(problems))
            failed.append(n)
    if failed:
        sys.exit(1)
