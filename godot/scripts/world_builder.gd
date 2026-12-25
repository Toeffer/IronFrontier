# Builds the lab world from world_data: terrain (+ trimesh collision), river water, invisible river walls
# outside the ford, trees/bushes/rocks/ore rocks as MultiMeshes (+ simple colliders). Babylon builds the same.
extends RefCounted

const WD := preload("res://scripts/world_data.gd")

static var _mesh_cache := {}


# Mesh of a GLB node: the static body has the asset's name, named parts (Drill, Glow, Status) their own.
static func asset_mesh(asset: String, node := "") -> Mesh:
	var key := asset + "/" + node
	if not _mesh_cache.has(key):
		var root: Node = load("res://assets/%s.glb" % asset).instantiate()
		var mi := root.find_child(node if node != "" else asset, true, false) as MeshInstance3D
		_mesh_cache[key] = mi.mesh if mi else null
		root.free()
	return _mesh_cache[key]


# Terrain colour rule shared with babylon/src/world.ts: sand near water, rock on steep or high ground, else grass.
static func terrain_color(h: float, slope: float, water: float) -> Color:
	if h < water + 0.8:
		return Color(0.56, 0.51, 0.39)
	var grass := Color(0.31, 0.43, 0.21).lerp(Color(0.43, 0.46, 0.27), clamp((h - 12.0) / 25.0, 0.0, 1.0))
	return grass.lerp(Color(0.46, 0.46, 0.44), clamp((slope - 0.45) / 0.25, 0.0, 1.0) if h < 44.0 else 1.0)


static func build_terrain(wd) -> MeshInstance3D:
	var res: int = wd.res
	var c: float = wd.cell
	var water: float = wd.data.water.level
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for j in res:
		for i in res:
			var h: float = wd.heights[j * res + i]
			var sx: float = (wd.heights[j * res + min(i + 1, res - 1)] - wd.heights[j * res + max(i - 1, 0)]) / (2.0 * c)
			var sz: float = (wd.heights[min(j + 1, res - 1) * res + i] - wd.heights[max(j - 1, 0) * res + i]) / (2.0 * c)
			st.set_color(terrain_color(h, sqrt(sx * sx + sz * sz), water))
			st.add_vertex(WD.g(i * c, h, j * c))
	for j in res - 1:
		for i in res - 1:
			var a := j * res + i
			var b := a + 1
			var d := a + res
			var e := d + 1
			# Winding checked by tests/run_tests.gd (terrain normals must point up after the x mirror).
			for k in [a, d, b, b, d, e]:
				st.add_index(k)
	st.generate_normals()
	var mesh := st.commit()
	var mat := StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo = true
	mat.vertex_color_is_srgb = true
	mat.roughness = 0.95
	mesh.surface_set_material(0, mat)
	var mi := MeshInstance3D.new()
	mi.name = "Terrain"
	mi.mesh = mesh
	return mi


static func build_water(wd) -> MeshInstance3D:
	var w: Dictionary = wd.data.water
	var half: float = w.half_width
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	st.set_normal(Vector3.UP)
	var pts: Array = w.river
	for p in pts:
		st.add_vertex(WD.g(p[0] - half, w.level, p[1]))
		st.add_vertex(WD.g(p[0] + half, w.level, p[1]))
	for k in pts.size() - 1:
		var a := k * 2
		for idx in [a, a + 2, a + 1, a + 1, a + 2, a + 3]:
			st.add_index(idx)
	var mesh := st.commit()
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.16, 0.36, 0.42, 0.78)
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.roughness = 0.08
	mat.metallic = 0.1
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mesh.surface_set_material(0, mat)
	var mi := MeshInstance3D.new()
	mi.name = "Water"
	mi.mesh = mesh
	return mi


# Invisible walls on both river banks except across the ford: water outside the ford is impassable.
static func build_river_walls(wd) -> StaticBody3D:
	var w: Dictionary = wd.data.water
	var body := StaticBody3D.new()
	body.name = "RiverWalls"
	var pts: Array = w.river
	for k in pts.size() - 1:
		var p0: Array = pts[k]
		var p1: Array = pts[k + 1]
		if max(p0[1], p1[1]) >= w.ford[0] - 2.0 and min(p0[1], p1[1]) <= w.ford[1] + 2.0:
			continue
		for side in [-1.0, 1.0]:
			var a := WD.g(p0[0] + side * w.wall_half, w.level, p0[1])
			var b := WD.g(p1[0] + side * w.wall_half, w.level, p1[1])
			var cs := CollisionShape3D.new()
			var box := BoxShape3D.new()
			box.size = Vector3(0.6, 10.0, a.distance_to(b) + 0.6)
			cs.shape = box
			cs.transform = Transform3D(Basis(Vector3.UP, atan2(b.x - a.x, b.z - a.z)), (a + b) / 2.0)
			body.add_child(cs)
	return body


static func _multimesh(mesh: Mesh, xforms: Array, name: String) -> MultiMeshInstance3D:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = mesh
	mm.instance_count = xforms.size()
	for k in xforms.size():
		mm.set_instance_transform(k, xforms[k])
	var mmi := MultiMeshInstance3D.new()
	mmi.name = name
	mmi.multimesh = mm
	return mmi


static func _xform(e: Array) -> Transform3D:
	var s: float = e[3]
	return Transform3D(Basis(Vector3.UP, WD.yaw(e[4])).scaled(Vector3(s, s, s)), WD.g(e[0], e[1], e[2]))


# Returns {node, instances, signature}; the signature hashes every placed transform (G1 restart check).
static func build_world(wd, with_collision := true) -> Dictionary:
	var root := Node3D.new()
	root.name = "World"
	root.add_child(build_terrain(wd))
	root.add_child(build_water(wd))
	var groups := {"tree_pine": [], "tree_leaf": [], "bush": [], "rock": [], "ore_rock": []}
	for t in wd.data.trees:
		groups[t[5]].append(_xform(t))
	for b in wd.data.bushes:
		groups.bush.append(_xform(b))
	for r in wd.data.rocks:
		groups.rock.append(_xform(r))
	for o in wd.data.ores:
		groups.ore_rock.append(_xform(o))
	var sig := PackedStringArray()
	var count := 0
	for kind in groups:
		root.add_child(_multimesh(asset_mesh(kind), groups[kind], kind))
		count += groups[kind].size()
		for x in groups[kind]:
			sig.append("%s %.2f %.2f %.2f %.3f" % [kind, x.origin.x, x.origin.y, x.origin.z, x.basis.get_euler().y])
	if with_collision:
		var terrain: MeshInstance3D = root.get_node("Terrain")
		var ground := StaticBody3D.new()
		ground.name = "TerrainBody"
		var cs := CollisionShape3D.new()
		cs.shape = terrain.mesh.create_trimesh_shape()
		ground.add_child(cs)
		root.add_child(ground)
		root.add_child(build_river_walls(wd))
		var props := StaticBody3D.new()
		props.name = "PropBodies"
		for kind in ["tree_pine", "tree_leaf"]:
			for x in groups[kind]:
				var s: float = x.basis.get_scale().x
				var c := CollisionShape3D.new()
				var cyl := CylinderShape3D.new()
				cyl.radius = 0.25 * s
				cyl.height = 4.0 * s
				c.shape = cyl
				c.position = x.origin + Vector3(0, 2.0 * s, 0)
				props.add_child(c)
		for kind in ["rock", "ore_rock"]:
			for x in groups[kind]:
				var s: float = x.basis.get_scale().x
				var c := CollisionShape3D.new()
				var box := BoxShape3D.new()
				box.size = Vector3(2.0, 1.4, 1.6) * s
				c.shape = box
				c.transform = Transform3D(x.basis.orthonormalized(), x.origin + Vector3(0, 0.7 * s, 0))
				props.add_child(c)
		root.add_child(props)
	return {"node": root, "instances": count, "signature": sig}
