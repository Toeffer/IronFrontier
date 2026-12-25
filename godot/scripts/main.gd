# Entry point. Modes via user args after "--":
#   (none)                               play: world, line, first-person walker, HUD
#   --shot 01_miner_mittag --out DIR     G3: freeze time, camera preset, save DIR/<shot>_godot.png, quit
#   --bench S300 --out DIR [--run N]     G5: 10 s warm-up + 60 s flight, frame times to DIR/<scene>_godot_<N>.json
#   --g4 save|load --out DIR             G4: operate the line, save/load the lab state, report JSON, quit
extends Node3D

const WD := preload("res://scripts/world_data.gd")
const WB := preload("res://scripts/world_builder.gd")
const Sim := preload("res://scripts/lab_sim.gd")
const LineView := preload("res://scripts/line_view.gd")
const Player := preload("res://scripts/player.gd")
const EnvRig := preload("res://scripts/env_rig.gd")
const Field := preload("res://scripts/field.gd")
const SAVE_PATH := "user://lab_state.json"
const HELP := "WASD gehen · Shift rennen · Maus schauen · Esc Maus frei · E Info · O Strom · P Pause · T 5 Barren entnehmen\nR Start · F1-F5 Aufnahmepunkte · N Tageslauf an/aus · 1/2/3 Mittag/Dämmerung/Mitternacht · F9 speichern · F10 laden"

var args := {}
var wd
var sim
var line: Node3D
var player: CharacterBody3D
var rig: Node3D
var field: Node3D
var hud: Label
var info: Label
var info_until := 0.0
var cam: Camera3D


func _ready() -> void:
	var a := OS.get_cmdline_user_args()
	for i in a.size():
		if a[i].begins_with("--"):
			args[a[i].substr(2)] = a[i + 1] if i + 1 < a.size() and not a[i + 1].begins_with("--") else "1"
	wd = WD.load_default()
	if args.has("bench"):
		await _bench(args.bench)
	elif args.has("shot"):
		await _shot(args.shot)
	elif args.has("g4"):
		await _g4(args.g4)
	else:
		_build_play()


func _build_world(with_line: bool) -> void:
	var built: Dictionary = WB.build_world(wd)
	add_child(built.node)
	rig = EnvRig.new()
	add_child(rig)
	rig.setup(wd.data, wd.data.work_lights if with_line else [])
	if with_line:
		sim = Sim.new()
		line = LineView.new()
		line.name = "Line"
		add_child(line)
		line.setup(wd.data.line, sim)


func _build_play() -> void:
	_build_world(true)
	rig.running = true
	player = Player.new()
	add_child(player)
	_reset_player()
	var layer := CanvasLayer.new()
	add_child(layer)
	hud = Label.new()
	hud.position = Vector2(12, 8)
	layer.add_child(hud)
	info = Label.new()
	info.position = Vector2(12, 120)
	layer.add_child(info)
	var cross := Label.new()
	cross.text = "+"
	cross.set_anchors_preset(Control.PRESET_CENTER)
	layer.add_child(cross)


func _reset_player() -> void:
	var s: Array = wd.data.start
	var from := WD.g(s[0], wd.height_at(s[0], s[1]) + 0.1, s[1])
	_look_player(from, WD.g(182.0, 13.0, 258.0))


func _look_player(feet: Vector3, target: Vector3) -> void:
	var d := (target - (feet + Vector3(0, Player.EYE, 0))).normalized()
	player.place(feet, atan2(-d.x, -d.z))
	player.look_pitch = asin(d.y)
	player.cam.rotation.x = player.look_pitch


func _process(delta: float) -> void:
	if player == null:
		return
	line.step(delta)
	if player.global_position.y < -50.0:
		_reset_player()
	var t := Time.get_ticks_msec() / 1000.0
	if t > info_until:
		info.text = ""
	hud.text = "Tick %d · Strom %s%s · Lager %d/%d · Entnommen %d · %02d:%02d Uhr%s · %d FPS\n%s" % [
		sim.tick_count, "an" if sim.powered else "AUS", " · PAUSE" if line.paused else "", sim.storage, sim.STORAGE_CAP,
		sim.withdrawn, int(rig.hours), int(fmod(rig.hours, 1.0) * 60), "" if rig.running else " (fest)",
		Engine.get_frames_per_second(), HELP]


func _unhandled_input(event: InputEvent) -> void:
	if player == null or not (event is InputEventKey and event.pressed and not event.echo):
		return
	match event.physical_keycode:
		KEY_E:
			_interact()
		KEY_O:
			sim.powered = not sim.powered
		KEY_P:
			line.paused = not line.paused
		KEY_T:
			_show("%d Barren entnommen" % sim.withdraw(5))
		KEY_R:
			_reset_player()
		KEY_N:
			rig.running = not rig.running
		KEY_1, KEY_2, KEY_3:
			rig.running = false
			rig.set_time([12.0, 19.5, 0.0][event.physical_keycode - KEY_1])
		KEY_F1, KEY_F2, KEY_F3, KEY_F4, KEY_F5:
			var name: String = wd.data.cameras.keys()[event.physical_keycode - KEY_F1]
			var c: Dictionary = wd.data.cameras[name]
			rig.running = false
			rig.set_time(c.time)
			_look_player(WD.ga(c.pos) - Vector3(0, Player.EYE, 0), WD.ga(c.target))
		KEY_F9:
			sim.save_json(SAVE_PATH)
			_show("Laborzustand gespeichert: " + ProjectSettings.globalize_path(SAVE_PATH))
		KEY_F10:
			_show("Geladen" if sim.load_json(SAVE_PATH) else "Kein Spielstand")
			line.on_tick()


func _show(text: String) -> void:
	info.text = text
	info_until = Time.get_ticks_msec() / 1000.0 + 4.0


# E: ray from the eye 4 m forward; machines carry their line index on the hit body.
func _interact() -> void:
	var hit := interact_ray(player.cam.global_position, -player.cam.global_basis.z)
	if hit.is_empty():
		_show("Keine Maschine in Reichweite")
	else:
		_show(line.info_text(hit.collider.get_meta("machine")))


func interact_ray(from: Vector3, dir: Vector3) -> Dictionary:
	var q := PhysicsRayQueryParameters3D.create(from, from + dir.normalized() * 4.0)
	if player:
		q.exclude = [player.get_rid()]
	var hit := get_world_3d().direct_space_state.intersect_ray(q)
	return hit if not hit.is_empty() and hit.collider.has_meta("machine") else {}


func _camera() -> Camera3D:
	cam = Camera3D.new()
	cam.fov = wd.data.render.fov_v_deg
	cam.near = wd.data.render.near
	cam.far = wd.data.render.far
	add_child(cam)
	cam.make_current()
	return cam


func _out_dir() -> String:
	var d: String = args.get("out", "user://out")
	DirAccess.make_dir_recursive_absolute(d)
	return d


# ---------------------------------------------------------------- G3 shots


func _shot(name: String) -> void:
	_build_world(true)
	var c: Dictionary = wd.data.cameras[name]
	rig.set_time(float(args.get("time", c.time)))
	# Line state for the shots: running at noon/dusk, backed up (stau) at night so 03 shows both states.
	for i in (400 if name.begins_with("03") else 60):
		sim.tick()
	line.on_tick()
	line.update_visuals(0.016)
	_camera().look_at_from_position(WD.ga(c.pos), WD.ga(c.target))
	for i in 90:
		line.update_visuals(0.0)
		await RenderingServer.frame_post_draw
	var path := _out_dir().path_join("%s_godot.png" % name)
	get_viewport().get_texture().get_image().save_png(path)
	print("SHOT ", path, " | ", RenderingServer.get_current_rendering_driver_name(), " | ", RenderingServer.get_video_adapter_name(),
		" | ", ProjectSettings.get_setting("rendering/renderer/rendering_method"), " | ", get_viewport().get_visible_rect().size)
	get_tree().quit()


# ---------------------------------------------------------------- G5 benchmark


func _flight_at(keys: Array, t: float) -> Array:
	for i in keys.size() - 1:
		if t >= keys[i].t and t <= keys[i + 1].t:
			var u: float = (t - keys[i].t) / max(1e-6, keys[i + 1].t - keys[i].t)
			return [WD.ga(keys[i].pos).lerp(WD.ga(keys[i + 1].pos), u), WD.ga(keys[i].target).lerp(WD.ga(keys[i + 1].target), u)]
	var last: Dictionary = keys[-1]
	return [WD.ga(last.pos), WD.ga(last.target)]


func _bench(scene: String) -> void:
	DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_DISABLED)
	Engine.max_fps = 0
	var spec: Dictionary = wd.data.scenes[scene]
	if spec.has("field"):
		field = Field.new()
		add_child(field)
		field.setup(int(spec.field[0]), int(spec.field[1]), wd.data.field.spacing)
		rig = EnvRig.new()
		add_child(rig)
		rig.setup(wd.data, [])
	else:
		_build_world(spec.line)
	rig.set_time(12.0)
	var keys: Array = wd.data.flights[spec.flight]
	_camera()
	var pose := _flight_at(keys, 0.0)
	cam.look_at_from_position(pose[0], pose[1])
	await RenderingServer.frame_post_draw
	var load_ms := Time.get_ticks_msec()
	var phases := [["warmup", 10.0], ["measure", 60.0]]
	var frames := PackedInt64Array()
	var samples := []
	for ph in phases:
		var start := Time.get_ticks_usec()
		var next_sample := 1.0
		while true:
			var t := (Time.get_ticks_usec() - start) / 1e6
			if t >= ph[1]:
				break
			pose = _flight_at(keys, t)
			cam.look_at_from_position(pose[0], pose[1])
			if field:
				field.animate(t)
			elif line:
				_animate_line(t)
			await RenderingServer.frame_post_draw
			if ph[0] == "measure":
				frames.append(Time.get_ticks_usec())
				if t >= next_sample:
					next_sample += 1.0
					samples.append({
						"t": snappedf(t, 0.01),
						"draw_calls": Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME),
						"objects": Performance.get_monitor(Performance.RENDER_TOTAL_OBJECTS_IN_FRAME),
						"primitives": Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME),
						"video_mem_mb": snappedf(Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED) / 1048576.0, 0.1),
						"static_mem_mb": snappedf(Performance.get_monitor(Performance.MEMORY_STATIC) / 1048576.0, 0.1),
					})
	var report := {
		"app": "godot", "scene": scene, "run": args.get("run", "1"),
		"engine": Engine.get_version_info().string, "renderer": ProjectSettings.get_setting("rendering/renderer/rendering_method"),
		"driver": RenderingServer.get_current_rendering_driver_name(), "adapter": RenderingServer.get_video_adapter_name(),
		"adapter_vendor": RenderingServer.get_video_adapter_vendor(), "api": RenderingServer.get_video_adapter_api_version(),
		"viewport": [get_viewport().get_visible_rect().size.x, get_viewport().get_visible_rect().size.y],
		"vsync": DisplayServer.window_get_vsync_mode(), "load_ms_to_first_frame": load_ms,
		"created_instances": field.created if field else (wd.data.line.size() if line else 0),
		"frame_timestamps_us": frames, "samples": samples,
	}
	var path := _out_dir().path_join("%s_godot_%s.json" % [scene, args.get("run", "1")])
	var f := FileAccess.open(path, FileAccess.WRITE)
	f.store_string(JSON.stringify(report))
	f.close()
	print("BENCH ", path, " frames ", frames.size())
	get_tree().quit()


# Benchmark line animation is time-driven (identical in Babylon): drills turn, glow pulses, no simulation.
func _animate_line(t: float) -> void:
	for e in line.entries:
		if e.drill:
			e.drill.rotation.y = t * 5.0
		if e.has("glow_mat"):
			e.glow_mat.emission_energy_multiplier = 2.5 + 1.5 * sin(t * 3.0)


# ---------------------------------------------------------------- G4 exported build check


func _g4(step: String) -> void:
	_build_world(true)
	rig.set_time(12.0)
	_camera().look_at_from_position(WD.ga(wd.data.cameras["02_linie_daemmerung"].pos), WD.ga(wd.data.cameras["02_linie_daemmerung"].target))
	var out := _out_dir()
	var report := {"step": step, "user_dir": OS.get_user_data_dir(), "save": ProjectSettings.globalize_path(SAVE_PATH),
		"driver": RenderingServer.get_current_rendering_driver_name(), "adapter": RenderingServer.get_video_adapter_name()}
	if step == "save":
		# Operate the line like a player would: run, cut power, run again, take bars, keep running.
		for i in 300:
			sim.tick()
		sim.powered = false
		for i in 30:
			sim.tick()
		sim.powered = true
		for i in 300:
			sim.tick()
		report.withdrawn_now = sim.withdraw(5)
		for i in 77:
			sim.tick()
		sim.save_json(SAVE_PATH)
		report.state = sim.to_dict()
		report.ok = sim.balance_ok() and FileAccess.file_exists(SAVE_PATH)
	else:
		var expected = JSON.parse_string(FileAccess.get_file_as_string(out.path_join("g4_save.json")))
		report.loaded = sim.load_json(SAVE_PATH)
		report.state = sim.to_dict()
		# JSON numbers come back as floats: normalise the saved state through the same from_dict before comparing.
		var ref = Sim.new()
		if expected != null:
			ref.from_dict(expected.state)
		report.same_as_saved = expected != null and JSON.stringify(ref.to_dict()) == JSON.stringify(report.state)
		var mined_before: int = sim.mined
		for i in 200:
			sim.tick()
		report.continues = sim.mined > mined_before and sim.balance_ok()
		report.ok = report.loaded and report.same_as_saved and report.continues
	line.on_tick()
	for i in 30:
		line.update_visuals(0.016)
		await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(out.path_join("g4_%s.png" % step))
	var f := FileAccess.open(out.path_join("g4_%s.json" % step), FileAccess.WRITE)
	f.store_string(JSON.stringify(report, "  "))
	f.close()
	print("G4 ", step, " ok=", report.ok)
	get_tree().quit(0 if report.ok else 1)
