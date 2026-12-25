# S300 / S1000 test field: cols x rows machines, 6 m apart, chequerboard miner/smelter, half of each type animated.
# Instanced (one MultiMesh per mesh part and state); no belts and no simulation. Babylon builds the same.
extends Node3D

const WB := preload("res://scripts/world_builder.gd")

var drills_anim: MultiMesh
var drill_xforms: Array = [] # base transforms of the animated drills
var glow_anim_mat: StandardMaterial3D
var t := 0.0
var created := 0


func setup(cols: int, rows: int, spacing: float) -> void:
	var ground := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(400, 400)
	ground.mesh = pm
	var gm := StandardMaterial3D.new()
	gm.albedo_color = Color(0.31, 0.43, 0.21)
	gm.roughness = 0.95
	ground.material_override = gm
	add_child(ground)
	var parts := {
		"miner": [], "miner_status": [], "drill_static": [], "drill_anim": [],
		"smelter": [], "smelter_status": [], "glow_static": [], "glow_anim": [],
	}
	var seen := {"miner": 0, "smelter": 0}
	for row in rows:
		for col in cols:
			var kind := "miner" if (col + row) % 2 == 0 else "smelter"
			var animated: bool = seen[kind] % 2 == 0
			seen[kind] += 1
			# Field centred on the origin; IF x maps to Godot -x (symmetric field, so only the sign of x flips).
			var x := -((col - (cols - 1) / 2.0) * spacing)
			var z := (row - (rows - 1) / 2.0) * spacing
			var xf := Transform3D(Basis(), Vector3(x, 0, z))
			parts[kind].append(xf)
			parts[kind + "_status"].append(xf)
			if kind == "miner":
				parts["drill_anim" if animated else "drill_static"].append(xf)
			else:
				parts["glow_anim" if animated else "glow_static"].append(xf)
	created = cols * rows
	_add(WB.asset_mesh("miner"), parts.miner)
	_add(WB.asset_mesh("miner", "Status"), parts.miner_status)
	_add(WB.asset_mesh("miner", "Drill"), parts.drill_static)
	drills_anim = _add(WB.asset_mesh("miner", "Drill"), parts.drill_anim).multimesh
	drill_xforms = parts.drill_anim
	_add(WB.asset_mesh("smelter"), parts.smelter)
	_add(WB.asset_mesh("smelter", "Status"), parts.smelter_status)
	_add(WB.asset_mesh("smelter", "Glow"), parts.glow_static)
	var glow_anim := _add(WB.asset_mesh("smelter", "Glow"), parts.glow_anim)
	glow_anim_mat = StandardMaterial3D.new()
	glow_anim_mat.albedo_color = Color(1.0, 0.61, 0.26)
	glow_anim_mat.emission_enabled = true
	glow_anim_mat.emission = Color(1.0, 0.61, 0.26)
	glow_anim.material_override = glow_anim_mat


func _add(mesh: Mesh, xforms: Array) -> MultiMeshInstance3D:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = mesh
	mm.instance_count = xforms.size()
	for k in xforms.size():
		mm.set_instance_transform(k, xforms[k])
	var mmi := MultiMeshInstance3D.new()
	mmi.multimesh = mm
	add_child(mmi)
	return mmi


# Driven by the benchmark clock, so both apps animate identically for a given time.
func animate(time_s: float) -> void:
	var rot := Basis(Vector3.UP, time_s * 5.0)
	for k in drill_xforms.size():
		drills_anim.set_instance_transform(k, Transform3D(rot, drill_xforms[k].origin))
	glow_anim_mat.emission_energy_multiplier = 2.5 + 1.5 * sin(time_s * 3.0)
