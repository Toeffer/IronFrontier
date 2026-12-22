"""Reference-based diagonal miner for the 4 m cell.

Build in Blender 5.3 with --python-exit-code 1 --python this-file -- [--out DIR]
All dimensions are game coordinates (X, Y up, Z outlet), converted at construction.
The export has three mesh nodes, with Y-local drill rotation after glTF conversion.
"""
import argparse
import json
import math
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import ifb

# The reference machine is warm graphite and dark, worn steel; the shared kit colours read blue under the sky light.
ifb.PALETTE.update(graphite=("#4A4743", .3, .62, 0), steel=("#77736D", .8, .4, 0), orange=("#D98030", .2, .55, 0))

ROOT = Path(__file__).resolve().parents[3]
QA = ROOT / "art/qa/miner/pilot/model"
GLB = ROOT / "public/models/miner-pilot.glb"
PIVOT = Vector((-0.32, 3.12, 0.0))
DIRECTION = Vector((-0.36, -0.93295, 0)).normalized()
DRILL_START = 1.21
GROUPS = {"MinerBody": [], "MinerHead": [], "MinerDrill": []}
PI = math.pi


def surface_textures():
    """Small, self-generated tileable paint and metal albedos, packed into the GLB."""
    size = 256
    yy, xx = np.mgrid[:size, :size]

    def noise(rng, cells):
        lattice = rng.random((cells, cells))
        fx, fy = xx * cells / size, yy * cells / size
        x, y = fx.astype(int), fy.astype(int)
        sx, sy = fx-x, fy-y
        sx, sy = sx*sx*(3-2*sx), sy*sy*(3-2*sy)
        top = lattice[y,x]*(1-sx)+lattice[y,(x+1)%cells]*sx
        bottom = lattice[(y+1)%cells,x]*(1-sx)+lattice[(y+1)%cells,(x+1)%cells]*sx
        return top*(1-sy)+bottom*sy

    for seed, family in enumerate(("orange","graphite","steel"),101):
        rng = np.random.default_rng(seed)
        palette = ifb.PALETTE[family][0].lstrip("#")
        base = np.array([int(palette[i:i+2],16)/255 for i in (0,2,4)])
        coarse = noise(rng,8)
        fine = noise(rng,48) if family != "steel" else rng.random((size,1))
        # Dirt mottling and a fine grain preserve the nominal palette at a distance.
        amount = .18 if family == "orange" else .13
        tone = .96+amount*(coarse-.5)+.095*(fine-.5)+.055*(rng.random((size,size))-.5)
        rgb = tone[:,:,None]*base
        if family != "steel":
            # A restrained scattering of exposed chips and thin handling scratches.
            worn = np.array([.37,.39,.39]) if family == "orange" else np.array([.33,.36,.37])
            for _ in range(95):
                sx,sy = rng.integers(0,size,2)
                length = rng.integers(2,8)
                for step in range(length):
                    tx,ty = (sx+step)%size,(sy+step//3)%size
                    rgb[ty,tx] = worn*(.8+.28*rng.random())
        alpha = np.ones((size,size,1))
        data = np.concatenate((np.clip(rgb,0,1),alpha),axis=2).astype(np.float32)
        img = bpy.data.images.new("Miner_"+family+"_wear",width=size,height=size,alpha=False)
        img.colorspace_settings.name = "sRGB"
        img.pixels.foreach_set(data.ravel())
        img.update()
        img.pack()
        mat = ifb.mat(family)
        nodes = mat.node_tree.nodes
        tex = nodes.new("ShaderNodeTexImage")
        tex.image = img
        mat.node_tree.links.new(tex.outputs["Color"], nodes["Principled BSDF"].inputs["Base Color"])


def b(point):
    x, y, z = point
    # Babylon's AUTO glTF root rotates pi around Y and scales Z by -1.
    return Vector((-x, -z, y))


def station(t, z=0.0):
    return PIVOT + DIRECTION * t + Vector((0, 0, z))


def create(name, vertices, faces, material, group, face_materials=None, smooth=False):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    mesh.materials.append(ifb.mat(material))
    if face_materials:
        slots = {material: 0}
        for polygon, mat in zip(mesh.polygons, face_materials):
            if mat not in slots:
                slots[mat] = len(mesh.materials)
                mesh.materials.append(ifb.mat(mat))
            polygon.material_index = slots[mat]

    # Repeating planar UV projection at the project's 2 m texture scale.
    uv = mesh.uv_layers.new(name="UVMap")
    for polygon in mesh.polygons:
        axes = sorted(range(3), key=lambda i: abs(polygon.normal[i]))[:2]
        polygon.use_smooth = smooth and polygon.loop_total == 4
        for loop_index in polygon.loop_indices:
            vertex = mesh.vertices[mesh.loops[loop_index].vertex_index].co
            uv.data[loop_index].uv = (vertex[axes[0]] / 2, vertex[axes[1]] / 2)
    if smooth:
        mesh.set_sharp_from_angle(angle=math.radians(42))
    GROUPS[group].append(obj)
    return obj


def frame(a, end):
    origin = b(a)
    direction = b(end) - origin
    length = direction.length
    q = Vector((0, 0, 1)).rotation_difference(direction.normalized())
    return origin, q, length


def rings(name, a, end, sections, material, group="MinerBody", smooth=False, bands=None):
    """Prism surface made of a sequence of closed cross-sections along its axis."""
    origin, q, length = frame(a, end)
    count = len(sections[0][1])
    vertices = [origin + q @ Vector((x, y, t * length)) for t, ring in sections for x, y in ring]
    faces = [tuple(reversed(range(count)))]
    mats = [material]
    for j in range(len(sections) - 1):
        for i in range(count):
            n = (i + 1) % count
            p = j * count
            faces.append((p+i, p+n, p+count+n, p+count+i))
            mats.append(bands[j] if bands else material)
    faces.append(tuple(range(len(vertices) - count, len(vertices))))
    mats.append(material)
    return create(name, vertices, faces, material, group, mats, smooth)


def rectangle(w, d, cut):
    x, y = w / 2, d / 2
    if not cut:
        return [(-x, -y), (x, -y), (x, y), (-x, y)]
    c = min(cut, x * 0.8, y * 0.8)
    return [(-x+c, -y), (x-c, -y), (x, -y+c), (x, y-c),
            (x-c, y), (-x+c, y), (-x, y-c), (-x, -y+c)]


def box(name, w, h, d, center, mat, group="MinerBody", cut=0.0, endcut=0.0):
    x, y, z = center
    a, end = (x, y-h/2, z), (x, y+h/2, z)
    if endcut:
        edge = min(endcut, h / 3, w / 4, d / 4)
        section = rectangle(w-2*edge, d-2*edge, cut/2)
        profile = [(0, section), (edge/h, rectangle(w,d,cut)),
                   (1-edge/h, rectangle(w,d,cut)), (1, section)]
    else:
        profile = [(0, rectangle(w,d,cut)), (1, rectangle(w,d,cut))]
    return rings(name, a, end, profile, mat, group)


def beam(name, a, end, width, depth, mat, cut=0.045, group="MinerBody"):
    profile = rectangle(width, depth, cut)
    return rings(name, a, end, [(0, profile), (1, profile)], mat, group)


def round_ring(radius, n):
    return [(radius * math.cos(2*PI*i/n), radius * math.sin(2*PI*i/n)) for i in range(n)]


def tube(name, a, end, profile, mat, group="MinerBody", n=12, bands=None):
    return rings(name, a, end, [(t, round_ring(r, n)) for t,r in profile],
                 mat, group, smooth=True, bands=bands)


def taper(name, center_x, center_z, profile, mat, bands=None):
    a, end = (center_x, 0, center_z), (center_x, profile[-1][0], center_z)
    return rings(name, a, end, [(y/profile[-1][0], rectangle(w,d,cut))
                                for y,w,d,cut in profile], mat, bands=bands)


def pin(name, center, length, radius, mat, axis=(0,0,1), group="MinerBody", n=10):
    c = Vector(center)
    h = Vector(axis).normalized() * (length / 2)
    return tube(name, c-h, c+h, [(0, radius*0.83), (0.18, radius),
                                (0.82, radius), (1, radius*0.83)], mat, group, n)


def louver(name, center, width, height, face, count=5):
    """Recessed air intake, fins lit on their upper edges."""
    x,y,z = center
    if face == "z+" or face == "z-":
        s = 1 if face == "z+" else -1
        box(name+" bezel", width+.10,height+.09,.08,center,"steel",cut=.025)
        box(name+" recess", width,height,.045,(x,y,z+s*.05),"rubber",cut=.02)
        for i in range(count):
            yy = y-height*.39 + i*height*.78/(count-1)
            box(name+" fin",width*.94,.048,.045,(x,yy,z+s*.08),"graphite")
    else:
        s = 1 if face == "x+" else -1
        box(name+" bezel", .08,height+.09,width+.10,center,"steel",cut=.025)
        box(name+" recess", .045,height,width,(x+s*.05,y,z),"rubber",cut=.02)
        for i in range(count):
            yy = y-height*.39 + i*height*.78/(count-1)
            box(name+" fin",.045,.048,width*.94,(x+s*.08,yy,z),"graphite")


def build_body(detail=True):
    # Four independent ground shoes keep the mining surface exposed.
    for x, z in [(-1.39,-1.23),(-1.39,1.23),(1.29,-1.25),(1.29,1.25)]:
        taper("Load-spreading shoe",x,z,
              [(0, .92,.98,.12),(.055,.99,1.02,.12),(.13,.96,1.00,.12),
               (.49,.61,.64,.08),(.57,.60,.63,.08)],
              "graphite",["rubber","graphite","steel","orange"])
        if detail:
            # Front-facing wear plate inset in the sloped casting.
            box("Foot wear plate",.03,.12,.43,(x-.445,.185,z),"rubber",cut=.01)
            box("Foot worklight",.035,.058,.24,(x-.465,.185,z),"cyan")
    # Grounded rear chassis is offset so the drill reaches the deposit, not a closed foundation.
    box("Rear chassis",1.82,.25,2.38,(.76,.125,-.04),"graphite",cut=.12,endcut=.025)
    # Fixed collection casing behind the auger, with clearance for the rotating flight.
    # Also provides a centre-line pickable surface at player eye/interaction height.
    box("Ore collection casing",.81,.76,.86,(.05,1.02,0),"graphite",cut=.085,endcut=.025)
    box("Collection casing wear lip",.075,.60,.68,(-.37,1.02,0),"steel",cut=.025)
    box("Conveyor drive foundation",1.48,.24,.68,(0,.38,1.46),"graphite",cut=.04)
    box("Discharge belt",1.37,.11,1.12,(0,.555,1.39),"rubber",cut=.025)
    for side in (-1,1):
        box("Belt edge",.11,.18,1.10,(side*.725,.59,1.39),"steel",cut=.025)
        box("Outlet cheek",.24,.80,.52,(side*.89,1.00,1.49),"orange",cut=.07,endcut=.025)
    box("Outlet lintel",1.96,.29,.60,(0,1.53,1.49),"orange",cut=.09,endcut=.035)
    box("Outlet throat roof",1.49,.12,.78,(0,1.35,1.37),"rubber",cut=.035)
    box("Shaded chute inner wall",1.50,.77,.13,(0,.985,.79),"rubber",cut=.035)
    box("Chute passage",1.36,.11,.73,(0,.555,.79),"rubber",cut=.025)
    if detail:
        box("Outlet worklight",.92,.05,.06,(0,1.365,1.78),"cyan")
        for side in (-1, 1):
            box("Outlet wear rail",.10,.66,.07,(side*.76,.99,1.76),"steel",cut=.02)
    # Rear vertical engine block and offset upper cabin.
    box("Rear pedestal",1.47,1.26,2.10,(.99,.85,-.20),"graphite",cut=.11,endcut=.045)
    box("Main motor envelope",1.79,1.33,2.40,(.76,2.10,-.04),"graphite",cut=.15,endcut=.09)
    taper("Upper engine hood",.81,-.06,
          [(2.50,1.74,2.42,.09),(2.62,1.80,2.42,.12),(3.04,1.40,1.86,.13),
           (3.15,1.22,1.70,.12)],"orange",["orange","orange","graphite"])
    box("Motor lid",.80,.31,1.17,(.77,3.17,-.27),"graphite",cut=.11,endcut=.035)
    # Steel ribs outside the engine and massive inclined A-frame supports.
    for z in (-1.20,1.20):
        beam("Splayed load column",(-1.39,.55,z),(-.13,2.95,z*.81),.44,.43,"graphite",.075)
        beam("Column reinforcing flange",(-1.42,.65,z*1.05),(-.13,2.87,z*.86),.27,.12,"steel",.036)
        beam("Rear brace",(1.28,.53,z),(.68,2.70,z*.88),.34,.33,"graphite",.06)
        if z < 0:
            beam("Cross bracing",(-.87,1.62,z),(1.13,.63,z),.18,.19,"graphite",.035)
        box("Pivot cheek",.72,.66,.43,(-.17,2.98,z*.82),"orange",cut=.09,endcut=.05)
        # Bearing mounts and hydraulic cylinders go to actual clevises, both ends.
        lower = Vector((-1.43,.67,z*.80))
        upper = Vector((-.46,2.72,z*.80))
        stroke = upper-lower
        tube("Cylinder barrel",lower,lower+stroke*.56,
             [(0,.12),(.08,.16),(.88,.16),(1,.12)],"orange",n=10,bands=["steel","orange","steel"])
        tube("Exposed chrome ram",lower+stroke*.5,upper,[(0,.088),(1,.088)],"steel",n=12)
        pin("Lower clevis",lower,.37,.19,"graphite",n=8)
        pin("Upper clevis",upper,.34,.18,"graphite",n=8)
        if detail:
            pin("Cylinder pin steel",lower,.39,.09,"steel",n=8)
            pin("Pivot axle",(-.19,3.06,z*.82),.52,.23,"steel",n=12)
    box("Pivot cross member",.58,.44,2.17,(-.29,3.10,0),"graphite",cut=.075,endcut=.035)
    box("Status mount",.26,.16,.28,(-.25,3.37,-1.08),"graphite",cut=.035)
    if detail:
        # Motive power equipment and service access; reverse side is functional too.
        louver("Belt side radiator",(.86,2.15,1.19),1.48,.72,"z+",6)
        louver("Rear radiator",(1.66,2.18,-.09),1.88,.8,"x+",6)
        louver("Other side radiator",(.88,2.14,-1.26),1.47,.74,"z-",6)
        box("Service access inset",.055,.83,1.25,(1.76,.94,-.21),"rubber",cut=.01)
        box("Service access panel",.04,.72,1.12,(1.8,.94,-.21),"steel",cut=.015)
        box("Service panel seam",.024,.68,.018,(1.825,.94,-.21),"rubber")
        for z in (-.58,.16):
            box("Recessed handle",.036,.07,.17,(1.84,.99,z),"graphite",cut=.008)
        box("Service light",.05,.06,.58,(1.82,1.40,-.21),"cyan")
        box("Service electrical box",.65,.69,.34,(.94,.97,-1.24),"graphite",cut=.05,endcut=.02)
        box("Service box face",.52,.55,.045,(.94,.97,-1.43),"steel",cut=.035)
        box("Service box indicator",.24,.05,.04,(.94,1.15,-1.46),"cyan")
        for s in (-1,1):
            box("Radiator work light",.82,.06,.06,(.83,1.73,s*1.29),"cyan")
        # Offset paired pneumatic tanks, ringed exhaust and short capped antenna.
        for z in (.38,.92):
            tube("Auxiliary reservoir",(-.01,1.64,z),(-.01,2.46,z),
                 [(0,.09),(.16,.19),(.46,.19),(.60,.195),
                  (.84,.19),(1,.11)],"steel",n=10,
                 bands=["graphite","steel","orange","steel","graphite"])
        tube("Exhaust stack",(1.35,2.70,-.70),(1.35,3.58,-.70),
             [(0,.17),(.13,.24),(.2,.18),(.77,.18),(.82,.22),(.94,.22),(1,.16)],
             "graphite",n=12,bands=["graphite","steel","steel","cyan","graphite","graphite"])
        tube("Antenna",(.75,3.27,-.63),(.75,3.89,-.63),
             [(0,.07),(.15,.06),(.79,.025),(.82,.046),(1,.046)],
             "graphite",n=8,bands=["graphite","steel","graphite","orange"])
        # Stepped deck / access strip leaves the chute and its item trajectory clear.
        box("Service step",.64,.10,1.35,(1.35,.49,-1.02),"steel",cut=.045)
        box("Side walkway",.73,.11,.73,(1.33,1.64,1.44),"graphite",cut=.06)
        for x in (1.05,1.62):
            beam("Service rail stanchion",(x,1.69,1.73),(x,2.04,1.73),.035,.035,"orange",0)
        beam("Service rail",(1.05,2.04,1.73),(1.62,2.04,1.73),.045,.045,"orange",0)
        # Flat warning inlays on the front-facing portion of the two leg castings.
        for z in (-1.23,1.23):
            origin, q, length = frame((-1.39,.55,z),(-.13,2.95,z*.81))
            sign = 1 if (q @ Vector((1,0,0))).x > 0 else -1
            x = sign*.222
            for i in range(3):
                t = .25+i*.16
                coords = [(x,-.12,t),(x,.12,t+.16),(x,.12,t+.10),(x,-.12,t-.06)]
                vertices=[origin+q@Vector(c) for c in coords]
                face = (3,2,1,0) if sign > 0 else (0,1,2,3)
                create("Leg warning inlay",vertices,[face],"orange","MinerBody")
        # Small retaining bolts on the massive outlet frame.
        for side in (-1,1):
            for y in (.70,1.21,1.53):
                tube("Outlet retaining bolt",(side*.89,y,1.79),(side*.89,y,1.825),
                     [(0,.035),(1,.035)],"steel",n=6)


def build_head(detail=True):
    g = "MinerHead"
    # Transmission housing: upper wedge-hood plus heavy articulated barrel.
    beam("Angled transmission crown",station(-.49),station(.19),1.18,1.26,"orange",.16,g)
    beam("Transmission inner case",station(-.24),station(.39),.96,1.07,"graphite",.085,g)
    tube("Head motor",station(.05),station(.94),
         [(0,.43),(.12,.47),(.23,.48),(.27,.40),(.64,.40),(.73,.48),(.95,.48),(1,.41)],
         "graphite",g,n=12,bands=["graphite","steel","orange","graphite","orange","graphite","steel"])
    tube("Bearing flange",station(.9),station(1.17),
         [(0,.42),(.18,.48),(.70,.48),(.78,.44),(1,.39)],
         "steel",g,n=12,bands=["steel","graphite","cyan","graphite"])
    # Motor housing has the same axial pivot as the auger and an evident machined nose.
    if detail:
        for side in (-1,1):
            beam("Motor side clamp",station(.02,side*.44),station(.65,side*.44),
                 .20,.23,"orange",.04,g)
            pin("Housing side fastener",station(.56,side*.48),.075,.095,"steel",group=g,n=8)
        front = Vector((DIRECTION.y, -DIRECTION.x, 0))
        # Dark inlet inset into the orange transmission cover.
        beam("Crown radiator bezel",station(-.44)+front*.59,station(-.03)+front*.59,
             .06,.86,"steel",.015,g)
        beam("Crown radiator recess",station(-.405)+front*.625,station(-.065)+front*.625,
             .044,.77,"rubber",0,g)
        for i in range(5):
            t = -.38 + i*.069
            beam("Crown radiator fin",station(t)+front*.65,station(t+.035)+front*.65,
                 .035,.73,"graphite",0,g)
        # Straight front-plane cyan bar; offset outside the upper motor.
        c = station(.13)+front*.56
        beam("Head lamp carrier",c-Vector((0,0,.33)),c+Vector((0,0,.33)),.14,.11,"rubber",.025,g)
        beam("Head task light",c+front*.06-Vector((0,0,.26)),c+front*.06+Vector((0,0,.26)),.07,.06,"cyan",.01,g)
        # Parallel hoses disappear into the upper housing and fixed pivot area.
        for z in (-.38,.38):
            tube("Hydraulic socket",station(-.24,z),station(.30,z),[(0,.067),(.13,.085),(.9,.085),(1,.067)],"steel",g,n=8)


def build_drill(detail=True):
    g = "MinerDrill"
    # Tapered central shaft. The spiral is a closed volumetric ribbon, not stacked discs.
    tube("Auger shaft",station(DRILL_START),station(3.21),
         [(0,.29),(.10,.31),(.18,.25),(.67,.16),(.92,.08),(1,.014)],
         "steel",g,n=12,bands=["graphite","steel","steel","steel","steel"])
    nodes, faces, materials = [], [], []
    origin, q, length = frame(station(DRILL_START+.08),station(3.13))
    steps = 62 if detail else 36
    turns = 3.4
    for i in range(steps+1):
        f = i/steps
        theta = 2*PI*turns*f
        r_inner = .25*(1-f)+.065*f
        r_outer = .50*(1-f)+.13*f
        t = f*length
        # Slightly sloped flight face, distinct machined cutting edge.
        for radius, zoff in [(r_inner,-.06),(r_outer,-.07),(r_outer,.05),(r_inner,.045)]:
            nodes.append(origin + q @ Vector((radius*math.cos(theta), radius*math.sin(theta), t+zoff)))
    faces.append((3,2,1,0))
    materials.append("steel")
    for i in range(steps):
        for j in range(4):
            k = i*4
            j2 = (j+1)%4
            faces.append((k+j, k+j2, k+4+j2, k+4+j))
            materials.append("steel" if j != 2 else "graphite")
    faces.append(tuple(range(len(nodes)-4,len(nodes))))
    materials.append("steel")
    create("Continuous auger flight",nodes,faces,"steel",g,materials,smooth=False)


def join(group, pivot, rotation=None):
    bpy.ops.object.select_all(action="DESELECT")
    items = GROUPS[group]
    for obj in items:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = items[0]
    bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = group
    obj.data.name = group
    origin = b(pivot)
    q = rotation or Vector((0,0,1)).rotation_difference(Vector((0,0,1)))
    inv = q.inverted()
    for v in obj.data.vertices:
        v.co = inv @ (v.co-origin)
    obj.location = origin
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = q
    obj.data.update()
    if obj.data.validate(clean_customdata=False):
        raise RuntimeError(group+" contained invalid mesh geometry")
    return obj


def stats(objects):
    result = {}
    lo = Vector((1e9,1e9,1e9))
    hi = -lo
    bpy.context.view_layer.update()
    for ob in objects:
        ob.data.calc_loop_triangles()
        result[ob.name] = {"triangles":len(ob.data.loop_triangles),"materials":[m.name for m in ob.data.materials],
                           "pivot":list(ob.location),"quaternion_wxyz":list(ob.rotation_quaternion)}
        for v in ob.data.vertices:
            w = ob.matrix_world @ v.co
            for i in range(3):
                lo[i] = min(lo[i], w[i])
                hi[i] = max(hi[i], w[i])
    return {"nodes":result,"triangles":sum(x["triangles"] for x in result.values()),
            "bounds_blender":{"min":list(lo),"max":list(hi)}}


def save_source(path, rotation):
    """Keep independently editable components and the two animation pivots."""
    pivots = {
        "MinerBody": ((0,0,0), None),
        "MinerHead": (PIVOT, None),
        "MinerDrill": (station(DRILL_START), rotation),
    }
    roots = []
    for name, items in GROUPS.items():
        collection = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(collection)
        root = bpy.data.objects.new(name, None)
        collection.objects.link(root)
        roots.append(root)
        root.location = b(pivots[name][0])
        if pivots[name][1] is not None:
            root.rotation_mode = "QUATERNION"
            root.rotation_quaternion = pivots[name][1]
        bpy.context.view_layer.update()
        for obj in items:
            for current in list(obj.users_collection):
                current.objects.unlink(obj)
            collection.objects.link(obj)
            obj.parent = root
            obj.matrix_parent_inverse = root.matrix_world.inverted()
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(path))
    bpy.context.view_layer.update()
    for root in roots:
        for obj in list(root.children):
            matrix = obj.matrix_world.copy()
            obj.parent = None
            obj.matrix_world = matrix
        bpy.data.objects.remove(root, do_unlink=True)


def reimport(glb, out, expected):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(glb))
    imported = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
    actual = stats(imported)
    if set(actual["nodes"]) != set(expected["nodes"]):
        raise RuntimeError("GLB import node names differ")
    for name in actual["nodes"]:
        a = actual["nodes"][name]
        e = expected["nodes"][name]
        if a["triangles"] != e["triangles"] or set(a["materials"]) != set(e["materials"]):
            raise RuntimeError("GLB import triangles or materials differ: "+name)
        if (Vector(a["pivot"])-Vector(e["pivot"])).length > 1e-4:
            raise RuntimeError("GLB import pivot differs: "+name)
    for key in ("min","max"):
        if (Vector(actual["bounds_blender"][key])-Vector(expected["bounds_blender"][key])).length > 1e-4:
            raise RuntimeError("GLB import bounds differ")
    axis = bpy.data.objects["MinerDrill"].matrix_world.to_3x3() @ Vector((0,0,1))
    if axis.normalized().dot(b(DIRECTION)) < .9999:
        raise RuntimeError("GLB import drill axis differs")
    # Sample a full revolution including the two extreme housing vibration positions.
    def tree(obj, matrix):
        return BVHTree.FromPolygons([matrix @ v.co for v in obj.data.vertices],
                                   [tuple(p.vertices) for p in obj.data.polygons])
    body = bpy.data.objects["MinerBody"]
    drill = bpy.data.objects["MinerDrill"]
    head = bpy.data.objects["MinerHead"]
    fixed = [tree(body,body.matrix_world)] + [
        tree(head,Matrix.Translation(Vector((0,0,height))) @ head.matrix_world)
        for height in (-.03,0,.03)]
    for angle in range(72):
        rotating = tree(drill,drill.matrix_world @ Matrix.Rotation(angle*PI/36,4,"Z"))
        if any(rotating.overlap(part) for part in fixed):
            raise RuntimeError("Rotating drill overlaps housing or body at "+str(angle*5)+" degrees")
    actual["drill_axis_blender"] = list(axis.normalized())
    actual["rotation_clearance"] = {"tested_angles":72,"head_vertical_offsets":[-.03,0,.03],"status":"passed"}
    actual["images"] = [image.name for image in bpy.data.images if image.packed_file]
    actual["status"] = "passed"
    (out/"reimport-stats.json").write_text(json.dumps(actual,indent=2),encoding="utf-8")
    print("Miner reimport verified",flush=True)


def preview(out, objects, clay=False):
    scene = bpy.context.scene
    scene.render.resolution_x = 900
    scene.render.resolution_y = 760
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.film_transparent = False
    cam = bpy.data.objects.new("Camera",bpy.data.cameras.new("Camera"))
    scene.collection.objects.link(cam)
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 6.05
    scene.camera = cam
    focus = Vector((0,0,1.83))
    if clay:
        scene.render.engine = "BLENDER_WORKBENCH"
        scene.display.shading.light = "STUDIO"
        scene.display.shading.color_type = "SINGLE"
        scene.display.shading.show_shadows = True
        scene.display.shading.show_cavity = True
        scene.display.shading.cavity_type = "BOTH"
    else:
        scene.render.engine = "CYCLES"
        scene.cycles.samples = 20
        scene.cycles.use_denoising = True
        scene.world = bpy.data.worlds.new("Miner preview sky")
        scene.world.use_nodes = True
        nt = scene.world.node_tree
        env_path = ROOT / "art/blender/cache/industrial_sunset_puresky_1k.hdr"
        if env_path.exists():
            env = nt.nodes.new("ShaderNodeTexEnvironment")
            env.image = bpy.data.images.load(str(env_path))
            nt.links.new(env.outputs["Color"],nt.nodes["Background"].inputs["Color"])
        else:
            nt.nodes["Background"].inputs["Color"].default_value = (.31,.35,.40,1)
        nt.nodes["Background"].inputs["Strength"].default_value = .7
        scene.view_settings.view_transform = "AgX"
        scene.view_settings.look = "AgX - Medium High Contrast"
        scene.view_settings.exposure = -.65
        for name, pos, power, size, color in [
                ("Key",(5,-3,7),1400,4,(1,.89,.76)),
                ("Fill",(1,6,5),700,4,(.77,.88,1)),
                ("Rim",(-5,-3,6),1800,3,(1,.94,.86))]:
            data = bpy.data.lights.new(name,"AREA")
            data.energy, data.size, data.color = power,size,color
            light=bpy.data.objects.new(name,data)
            scene.collection.objects.link(light)
            light.location=pos
            light.rotation_euler=(focus-light.location).to_track_quat("-Z","Y").to_euler()
        bpy.ops.mesh.primitive_plane_add(size=200, location=(0,0,-.015))
        ground = bpy.context.object
        m = bpy.data.materials.new("Preview neutral ground")
        m.use_nodes = True
        m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value=(.105,.12,.135,1)
        m.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value=.82
        ground.data.materials.append(m)
    views = {
        "front":(8,0,3.8),
        "side":(0,-8,3.6),
        "three_quarter":(7,-8,4.6),
        "rear":(-7,8,3.8),
    }
    for name, pos in views.items():
        cam.location=pos
        cam.rotation_euler=(focus-cam.location).to_track_quat("-Z","Y").to_euler()
        scene.render.filepath=str(out / (("clay_" if clay else "miner_")+name+".png"))
        bpy.ops.render.render(write_still=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out",type=Path,default=QA)
    parser.add_argument("--glb",type=Path,default=GLB)
    parser.add_argument("--no-render",action="store_true")
    parser.add_argument("--blockout",action="store_true")
    parser.add_argument("--cells",type=int,default=1)
    args = parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    if args.cells != 1:
        parser.error("The miner occupies exactly one 4 m cell.")
    args.out.mkdir(parents=True,exist_ok=True)
    args.glb.parent.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"
    bpy.context.scene.name = "MinerPilot"
    build_body(not args.blockout)
    build_head(not args.blockout)
    build_drill(not args.blockout)
    if args.blockout:
        preview(args.out, bpy.context.scene.objects, True)
        return
    surface_textures()
    q = Vector((0,0,1)).rotation_difference(b(DIRECTION))
    save_source(args.out/"miner-pilot.blend",q)
    objects = [join("MinerBody",(0,0,0)),join("MinerHead",PIVOT),join("MinerDrill",station(DRILL_START),q)]
    report = stats(objects)
    print(json.dumps(report,indent=2))
    bounds = report["bounds_blender"]
    if min(bounds["min"][:2]) < -2.0001 or max(bounds["max"][:2]) > 2.0001 or bounds["min"][2] < -1e-4:
        raise RuntimeError("Miner geometry exceeds its 4 m ground cell")
    if report["triangles"] > 5500:
        raise RuntimeError("Pilot triangulation exceeds 5500 triangles")
    ifb._procedural(False)
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(args.glb), export_format="GLB",
                              use_selection=True, export_apply=True, export_lights=False, export_cameras=False)
    report["glb_bytes"] = args.glb.stat().st_size
    (args.out/"source-stats.json").write_text(json.dumps(report,indent=2),encoding="utf-8")
    print("Miner export complete",args.glb,flush=True)
    if not args.no_render:
        ifb._procedural(True)
        preview(args.out,objects)
    reimport(args.glb,args.out,report)


if __name__ == "__main__":
    main()

