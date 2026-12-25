# Headless acceptance tests for G1/G2. Run (from the lab root):
#   tools\Godot\Godot_console.exe --headless --fixed-fps 60 --path godot -s res://tests/run_tests.gd -- --out <dir> [--only sim,orient,...]
# Writes <dir>/godot_tests.json and <dir>/world_signature.txt; exit code 1 if any test fails.
extends SceneTree

const WD := preload("res://scripts/world_data.gd")
const WB := preload("res://scripts/world_builder.gd")
const Sim := preload("res://scripts/lab_sim.gd")
const LineView := preload("res://scripts/line_view.gd")
const Player := preload("res://scripts/player.gd")
const DIRS := [Vector2(0, 1), Vector2(1, 0), Vector2(0, -1), Vector2(-1, 0)] # IF output per rotation

var results := []
var out := "user://test-out"
var wd


func _initialize() -> void:
	_run()


func _check(name: String, ok: bool, detail = "") -> void:
	results.append({"test": name, "ok": ok, "detail": str(detail)})
	print(("PASS " if ok else "FAIL ") + name + ("" if str(detail) == "" else " · " + str(detail)))


func _run() -> void:
	await process_frame # the root viewport is only inside the tree once the main loop runs
	var a := OS.get_cmdline_user_args()
	var only := ""
	for i in a.size():
		if a[i] == "--out":
			out = a[i + 1]
		elif a[i] == "--only":
			only = a[i + 1]
	DirAccess.make_dir_recursive_absolute(out)
	wd = WD.load_default()
	var tests := ["orient", "geometry", "terrain", "signature", "sim", "longrun", "anim", "reach", "walk"]
	for t in tests:
		if only == "" or only.split(",").has(t):
			await call("test_" + t)
	var ok := results.all(func(r): return r.ok)
	var f := FileAccess.open(out.path_join("godot_tests.json"), FileAccess.WRITE)
	f.store_string(JSON.stringify({"engine": Engine.get_version_info().string, "ok": ok, "results": results}, "  "))
	f.close()
	print("ALL ", "PASS" if ok else "FAIL", " (%d tests)" % results.size())
	quit(0 if ok else 1)


func _aabb_of(node: Node, material := "") -> AABB:
	var box := AABB()
	var first := true
	for mi in node.find_children("*", "MeshInstance3D", true, false):
		for s in mi.mesh.get_surface_count():
			if material != "" and mi.mesh.surface_get_material(s).resource_name != material:
				continue
			var arr: PackedVector3Array = mi.mesh.surface_get_arrays(s)[Mesh.ARRAY_VERTEX]
			for v in arr:
				var p: Vector3 = mi.global_transform * v
				if first:
					box = AABB(p, Vector3.ZERO)
					first = false
				else:
					box = box.expand(p)
	return box


# G2 Ausrichtung: the arrow's cyan bar (model front) must land on IF output +Z, +X, -Z, -X for rotation 0..3.
func test_orient() -> void:
	var bad := []
	for r in 4:
		var n: Node3D = load("res://assets/arrow.glb").instantiate()
		root.add_child(n)
		n.rotation.y = WD.yaw_rot(r)
		var c := _aabb_of(n, "IF_cyan").get_center()
		var if_xz := Vector2(-c.x, c.z) / 1.75 # back to IF coordinates
		if if_xz.distance_to(DIRS[r]) > 0.05:
			bad.append("rot %d -> %s" % [r, if_xz])
		n.free()
	_check("G2 Ausrichtung Rotation 0..3 = +Z,+X,-Z,-X", bad.is_empty(), ", ".join(bad))


# G2 Geometrie: 4 x 4 m machines, pivot at the ground centre, belt surface at 0.61 m.
func test_geometry() -> void:
	var notes := []
	var ok := true
	for kind in ["miner", "smelter", "storage"]:
		var n: Node3D = load("res://assets/%s.glb" % kind).instantiate()
		root.add_child(n)
		var b := _aabb_of(n)
		var fits := b.size.x <= 4.0 and b.size.z <= 4.0 and absf(b.position.y) < 0.01 and absf(b.get_center().x) < 0.01 and absf(b.get_center().z) < 0.01
		ok = ok and fits
		notes.append("%s %.2fx%.2f h%.2f y0 %.2f" % [kind, b.size.x, b.size.z, b.size.y, b.position.y])
		n.free()
	var belt: Node3D = load("res://assets/belt.glb").instantiate()
	root.add_child(belt)
	var top := _aabb_of(belt, "IF_rubber").end.y
	ok = ok and absf(top - 0.61) < 0.005
	notes.append("Bandoberkante %.3f m" % top)
	belt.free()
	_check("G2 Geometrie 4x4 m, Drehpunkt Bodenmitte, Band 0,61 m", ok, ", ".join(notes))


func test_terrain() -> void:
	var mi := WB.build_terrain(wd)
	var normals: PackedVector3Array = mi.mesh.surface_get_arrays(0)[Mesh.ARRAY_NORMAL]
	var down := 0
	for nrm in normals:
		if nrm.y <= 0.0:
			down += 1
	_check("G1 Gelaendenormalen zeigen nach oben (Wicklung nach x-Spiegelung)", down == 0, "%d von %d nach unten" % [down, normals.size()])
	mi.free()


# G1 Neustart: the same data must place the same objects at the same spots. Hash goes to a file so the
# runner can compare two separate processes.
func test_signature() -> void:
	var a: Dictionary = WB.build_world(wd, false)
	var b: Dictionary = WB.build_world(wd, false)
	var ha := "\n".join(a.signature).sha256_text()
	var hb := "\n".join(b.signature).sha256_text()
	var f := FileAccess.open(out.path_join("world_signature.txt"), FileAccess.WRITE)
	f.store_string(ha)
	f.close()
	_check("G1 gleiche Objekte an gleichen Stellen (2 Aufbauten)", ha == hb and a.instances > 1000, "%d Instanzen, sha256 %s" % [a.instances, ha.substr(0, 16)])
	a.node.free()
	b.node.free()


func _same_but_tick(x: Dictionary, y: Dictionary) -> bool:
	var a := x.duplicate(true)
	var b := y.duplicate(true)
	a.erase("tick")
	b.erase("tick")
	return JSON.stringify(a) == JSON.stringify(b)


func test_sim() -> void:
	var s = Sim.new()
	var balance := true
	for i in 120:
		s.tick()
		balance = balance and s.balance_ok()
	_check("G2 120 Ticks mit Strom: mindestens ein Barren im Lager", s.storage + s.withdrawn >= 1, "Lager %d nach 120 Ticks" % s.storage)
	# Power cut: nothing moves for 50 ticks, then the line restarts by itself.
	s.powered = false
	var before: Dictionary = s.to_dict()
	for i in 50:
		s.tick()
		balance = balance and s.balance_ok()
	var frozen := _same_but_tick(before, s.to_dict())
	s.powered = true
	var mined0: int = s.mined
	var store0: int = s.storage
	for i in 40:
		s.tick()
	_check("G2 Stromausfall 50 Ticks: Stand eingefroren, danach Wiederanlauf", frozen and s.mined > mined0 and s.storage > store0,
		"eingefroren %s, Erz %d->%d, Lager %d->%d" % [frozen, mined0, s.mined, store0, s.storage])
	# Back-pressure: fill the storage until the whole line is backed up, then 100 more ticks.
	var n := 0
	while not s.fully_backed_up() and n < 5000:
		s.tick()
		balance = balance and s.balance_ok()
		n += 1
	var full: Dictionary = s.to_dict()
	for i in 100:
		s.tick()
		balance = balance and s.balance_ok()
	var no_extra: bool = s.mined == int(full.mined) and _same_but_tick(full, s.to_dict())
	_check("G2 Rueckstau: nach vollem Stau 100 Ticks kein zusaetzliches Erz", s.fully_backed_up() and no_extra,
		"Stau nach %d Ticks, gefoerdert %d unveraendert %s" % [n, s.mined, no_extra])
	var took: int = s.withdraw(5)
	var mined1: int = s.mined
	var t_store := -1
	var t_mine := -1
	for i in 300:
		var st: int = s.storage
		s.tick()
		balance = balance and s.balance_ok()
		if t_store < 0 and s.storage > st:
			t_store = i + 1
		if t_mine < 0 and s.mined > mined1:
			t_mine = i + 1
	_check("G2 Entnahme von 5 Barren: Linie nimmt Arbeit wieder auf", took == 5 and t_store > 0 and t_mine > 0,
		"Lager fuellt nach %d Ticks, neues Erz nach %d Ticks" % [t_store, t_mine])
	_check("G2 Bilanz in jedem Tick (Erz = Linie + Lager + entnommen)", balance)


func _long_run(with_view: bool) -> Dictionary:
	var s = Sim.new()
	var view: Node3D = null
	if with_view:
		view = LineView.new()
		root.add_child(view)
		view.setup(wd.data.line, s)
	var balance := true
	var hidden_ticks := 0
	for t in range(1, 18001):
		s.tick()
		if t % 250 == 0:
			s.withdraw(5)
		balance = balance and s.balance_ok()
		if view:
			view.visible = not (t > 4000 and t <= 7000) # factory hidden for a while
			if not view.visible:
				hidden_ticks += 1
			view.on_tick()
			view.update_visuals(0.1)
			if t == 9000:
				s.save_json("user://longrun_state.json")
				var restored = Sim.new()
				restored.load_json("user://longrun_state.json")
				s = restored
				view.sim = s
	if view:
		view.free()
	return {"state": s.to_dict(), "balance": balance, "hidden": hidden_ticks}


func test_longrun() -> void:
	var a := _long_run(false)
	var b := _long_run(true)
	var same := JSON.stringify(a.state) == JSON.stringify(b.state)
	_check("G2 18.000 Ticks: zweite Ausfuehrung mit Ausblenden + Speichern/Laden bei 9.000 identisch",
		same and a.balance and b.balance and b.hidden == 3000,
		"gefoerdert %d, entnommen %d, Lager %d, Baender %s, Bilanz %s/%s" % [a.state.mined, a.state.withdrawn, a.state.storage, a.state.belts, a.balance, b.balance])


# G2 Animation: exactly one drill turns while the miner works; it stops on power cut and in the jam;
# glow follows the furnace; status lamps differ for working, jam (blinking), power cut and pause.
func test_anim() -> void:
	var s = Sim.new()
	var view: Node3D = LineView.new()
	root.add_child(view)
	view.setup(wd.data.line, s)
	var drills := 0
	for e in view.entries:
		if e.drill:
			drills += 1
	var miner: Dictionary = view.entries[0]
	var smelter: Dictionary = view.entries[5]
	var colors := {}
	for i in 30:
		s.tick()
		view.on_tick()
		view.update_visuals(0.1)
	var r0: float = miner.drill.rotation.y
	view.update_visuals(0.1)
	var turns_working: bool = miner.drill.rotation.y != r0
	colors.working = miner.status_mat.albedo_color
	var glow_working: float = smelter.glow_mat.emission_energy_multiplier
	s.powered = false
	view.update_visuals(0.1)
	r0 = miner.drill.rotation.y
	view.update_visuals(0.1)
	var stops_unpowered: bool = miner.drill.rotation.y == r0
	colors.unpowered = miner.status_mat.albedo_color
	var glow_off: float = smelter.glow_mat.emission_energy_multiplier
	s.powered = true
	view.paused = true
	view.update_visuals(0.1)
	colors.paused = miner.status_mat.albedo_color
	view.paused = false
	while not s.fully_backed_up():
		s.tick()
	view.on_tick()
	view.update_visuals(0.1)
	r0 = miner.drill.rotation.y
	view.update_visuals(0.1)
	var stops_blocked: bool = miner.drill.rotation.y == r0
	colors.blocked = miner.status_mat.albedo_color
	var distinct := {}
	for k in colors:
		distinct[colors[k].to_html()] = k
	_check("G2 Animation: ein Bohrer, dreht nur bei Arbeit; Glut folgt Prozess; 4 unterscheidbare Zustaende",
		drills == 1 and turns_working and stops_unpowered and stops_blocked and glow_working > 0.5 and glow_off == 0.0 and distinct.size() == 4,
		"Bohrer %d, Arbeit %s, Strom aus %s, Stau %s, Glut %.1f/%.1f, Farben %d" % [drills, turns_working, stops_unpowered, stops_blocked, glow_working, glow_off, distinct.size()])
	view.free()


# G2 Bedienung: from 3 m (1.15 m before the machine edge) at eye height 1.75 m, aiming at 1.2 m height,
# the E ray (4 m) must hit the machine from all four sides.
func test_reach() -> void:
	var s = Sim.new()
	var view: Node3D = LineView.new()
	root.add_child(view)
	view.setup(wd.data.line, s)
	await physics_frame
	await physics_frame
	var space := view.get_world_3d().direct_space_state
	var misses := []
	for k in [0, 1, 5, 6]:
		var c: Vector3 = view.entries[k].node.position
		var target := c + Vector3(0, 1.2, 0)
		for d: Vector3 in [Vector3(3, 0, 0), Vector3(-3, 0, 0), Vector3(0, 0, 3), Vector3(0, 0, -3)]:
			if view.entries[k].kind == "belt" and d.z == 0: # belts sit in a row: only their sides are free
				continue
			var eye := c + d + Vector3(0, 1.75, 0)
			var q := PhysicsRayQueryParameters3D.create(eye, eye + (target - eye).normalized() * 4.0)
			var hit := space.intersect_ray(q)
			if hit.is_empty() or not hit.collider.has_meta("machine") or hit.collider.get_meta("machine") != k:
				misses.append("%s von %s" % [view.entries[k].kind, d])
	_check("G2 Bedienung: E-Strahl trifft Maschine aus 3 m auf 1,2 m Hoehe", misses.is_empty(), ", ".join(misses))
	view.free()


# G1 Rundweg: an automated walker follows the loop twice; it must not get stuck or fall through the ground.
func test_walk() -> void:
	var built: Dictionary = WB.build_world(wd)
	root.add_child(built.node)
	var s = Sim.new()
	var view: Node3D = LineView.new()
	root.add_child(view)
	view.setup(wd.data.line, s)
	var p: CharacterBody3D = Player.new()
	root.add_child(p)
	p.auto = true
	var path: Array = wd.data.path
	var start: Array = path[0]
	p.place(WD.g(start[0], wd.height_at(start[0], start[1]) + 0.2, start[1]), 0.0)
	await physics_frame
	var frames := 0
	var problem := ""
	var ford_min := 999.0
	var laps := 0
	for lap in 2:
		for k in range(1, path.size()):
			var w: Array = path[k]
			p.auto_target = WD.g(w[0], 0.0, w[1])
			var best := 1e9
			var since := 0
			while true:
				await physics_frame
				frames += 1
				var pos := p.global_position
				var ground: float = wd.height_at(-pos.x, pos.z)
				if pos.y < ground - 1.0:
					problem = "durch Gelaende gefallen bei IF (%.1f, %.1f)" % [-pos.x, pos.z]
					break
				if absf(-pos.x - 330.0) < 12.0:
					ford_min = min(ford_min, pos.y)
				var dist := Vector2(pos.x - p.auto_target.x, pos.z - p.auto_target.z).length()
				if dist < 1.5:
					break
				if dist < best - 0.2:
					best = dist
					since = 0
				else:
					since += 1
				if since > 240: # 4 s without progress
					problem = "festgehangen vor Wegpunkt %d (IF %.0f, %.0f), Abstand %.1f m" % [k, w[0], w[1], dist]
					break
			if problem != "":
				break
		if problem != "":
			break
		laps += 1
	_check("G1 Rundweg zweimal ohne Festhaengen/Absturz, Furt ohne Sprung", problem == "" and laps == 2,
		problem if problem != "" else "%d Runden, %.0f s Spielzeit, tiefster Punkt an der Furt %.2f m (Wasser %.1f m)" % [laps, frames / 60.0, ford_min, wd.data.water.level])
	# Water outside the ford: walking straight into the river must be stopped by the bank wall.
	var bank_z := 120.0
	var rx: float = 330.0 + 10.0 * sin(bank_z / 70.0)
	p.place(WD.g(rx - 26.0, wd.height_at(rx - 26.0, bank_z) + 0.2, bank_z), 0.0)
	p.auto_target = WD.g(rx + 30.0, 0.0, bank_z)
	for i in 600:
		await physics_frame
	var reached: float = -p.global_position.x
	_check("G1 Wasser ausserhalb der Furt unpassierbar", reached < rx - wd.data.water.wall_half + 0.5,
		"stehen geblieben bei IF x %.1f (Flussmitte %.1f)" % [reached, rx])
	p.free()
	view.free()
	built.node.free()
