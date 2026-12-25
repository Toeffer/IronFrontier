extends Node

const WARMUP_FRAMES := 45
const SAMPLE_COUNT := 90
const DEFAULT_FIRE := Vector3(8, 1.97, 1.44)
const DEFAULT_SUN := Vector3(-0.55, 0.72, 0.42)

var camera: Camera3D
var water: BaseMaterial3D
var fatal_error := false

func _ready() -> void:
	get_window().size = Vector2i(1280, 720)
	get_viewport().use_taa = true
	call_deferred("_run_views")

func _run_views() -> void:
	var root_path := ProjectSettings.globalize_path("res://").simplify_path()
	var designpilot_dir := root_path.path_join("..").simplify_path()
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--dir="):
			designpilot_dir = designpilot_dir.path_join(arg.substr(6)).simplify_path()
	var views_path := designpilot_dir.path_join("views.json")
	var model_path := designpilot_dir.path_join("valley.glb")
	var out_dir := designpilot_dir.path_join("out")
	if not DirAccess.dir_exists_absolute(out_dir):
		var mk_err := DirAccess.make_dir_recursive_absolute(out_dir)
		if mk_err != OK:
			_fail("Cannot create output directory: %s (%d)" % [out_dir, mk_err])
			return
	if not FileAccess.file_exists(views_path) or not FileAccess.file_exists(model_path):
		_fail("Required input missing: %s and/or %s" % [views_path, model_path])
		return

	var config_file := FileAccess.open(views_path, FileAccess.READ)
	if config_file == null:
		_fail("Cannot read views.json: %s" % error_string(FileAccess.get_open_error()))
		return
	var parsed: Variant = JSON.parse_string(config_file.get_as_text())
	if not parsed is Dictionary or not _valid_config(parsed):
		_fail("views.json must have positive integer width/height, a sun vector, and a non-empty views array with id/eye/target/vfov")
		return
	var config: Dictionary = parsed
	get_window().size = Vector2i(int(config["width"]), int(config["height"]))
	get_viewport().size = Vector2i(int(config["width"]), int(config["height"]))

	var gltf_doc := GLTFDocument.new()
	var gltf_state := GLTFState.new()
	var load_err := gltf_doc.append_from_file(model_path, gltf_state)
	if load_err != OK:
		_fail("GLTFDocument failed to load valley.glb (error %d)" % load_err)
		return
	var world := gltf_doc.generate_scene(gltf_state)
	if world == null:
		_fail("GLTFDocument could not generate a scene from valley.glb")
		return
	add_child(world)
	for part in world.find_children("*", "MeshInstance3D", true, false):
		_tune_nature(part)
		if part.name.begins_with("Erdreich") or part.name in [&"Ufer", &"Wasser", &"Schaum"]:
			part.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		if part.name.begins_with("Atmosphere"):
			part.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			var backdrop := part.get_active_material(0) as BaseMaterial3D
			if backdrop != null:
				backdrop.disable_fog = true
	_setup_lighting(_vector3(config["sun"], DEFAULT_SUN), _vector3(config.get("fire", []), DEFAULT_FIRE))

	var result_rows: Array[Dictionary] = []
	for view_variant in config["views"]:
		var view: Dictionary = view_variant
		var view_id := str(view["id"])
		if not _safe_id(view_id):
			_fail("Unsafe view id: %s" % view_id)
			return
		if camera != null:
			camera.queue_free()
			await get_tree().process_frame
		camera = Camera3D.new()
		camera.name = "View_" + view_id
		camera.current = true
		camera.fov = float(view["vfov"])
		camera.near = 0.05
		camera.far = 2000.0
		add_child(camera)
		camera.look_at_from_position(_vector3(view["eye"], Vector3.ZERO), _vector3(view["target"], Vector3.ZERO), Vector3.UP)
		await get_tree().process_frame

		for _warmup_index in range(WARMUP_FRAMES):
			await RenderingServer.frame_post_draw
		var frame_samples: Array[float] = []
		var previous_frame_us := Time.get_ticks_usec()
		for _sample_index in range(SAMPLE_COUNT):
			await RenderingServer.frame_post_draw
			var frame_time_us := Time.get_ticks_usec()
			frame_samples.append(float(frame_time_us - previous_frame_us) / 1000.0)
			previous_frame_us = frame_time_us
		var image := get_viewport().get_texture().get_image()
		var png_path := out_dir.path_join("godot-%s.png" % view_id)
		var image_err := image.save_png(png_path)
		if image_err != OK:
			_fail("Could not save screenshot %s (error %d)" % [png_path, image_err])
			return
		var sorted_samples := frame_samples.duplicate()
		sorted_samples.sort()
		var median_ms := _percentile(sorted_samples, 0.5)
		var p95_ms := _percentile(sorted_samples, 0.95)
		result_rows.append({"id": view_id, "median_frame_ms": median_ms, "p95_frame_ms": p95_ms, "samples": sorted_samples.size()})
		print("VIEW %s median=%.3fms p95=%.3fms samples=%d" % [view_id, median_ms, p95_ms, sorted_samples.size()])

	var result := {
		"glb_sha256": FileAccess.get_sha256(model_path),
		"renderer": RenderingServer.get_current_rendering_method(),
		"rendering_driver": RenderingServer.get_video_adapter_name(),
		"os": OS.get_name(),
		"width": int(config["width"]),
		"height": int(config["height"]),
		"vsync": false,
		"warmup_frames": WARMUP_FRAMES,
		"sample_count": SAMPLE_COUNT,
		"views": result_rows
	}
	var out_file := FileAccess.open(out_dir.path_join("godot.json"), FileAccess.WRITE)
	if out_file == null:
		_fail("Cannot write godot.json: %s" % error_string(FileAccess.get_open_error()))
		return
	out_file.store_string(JSON.stringify(result, "\t") + "\n")
	print("Wrote %s" % out_dir.path_join("godot.json"))
	get_tree().quit(0)

func _tune_nature(part: MeshInstance3D) -> void:
	for index in part.mesh.get_surface_count():
		var material := part.mesh.surface_get_material(index) as BaseMaterial3D
		if material == null:
			continue
		if material.resource_name == "Laub":
			material.backlight_enabled = true
			material.backlight = Color(0.30, 0.40, 0.09)
			material.alpha_antialiasing_mode = BaseMaterial3D.ALPHA_ANTIALIASING_ALPHA_TO_COVERAGE
		elif material.resource_name == "Wasser":
			water = material

func _process(delta: float) -> void:
	if water != null:
		water.uv1_offset.x = fmod(water.uv1_offset.x - delta * 0.05, 1.0)

func _setup_lighting(sun_vector: Vector3, fire_position: Vector3) -> void:
	var sun_dir := sun_vector.normalized()
	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	var sky_mat := ProceduralSkyMaterial.new()
	sky_mat.sky_top_color = Color("547ca2")
	sky_mat.sky_horizon_color = Color("d8cbb1")
	sky_mat.ground_bottom_color = Color("343b3c")
	sky_mat.ground_horizon_color = Color("988d7b")
	sky_mat.sun_angle_max = 8.0
	sky_mat.sun_curve = 0.12
	sky.sky_material = sky_mat
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_sky_contribution = 0.78
	env.ambient_light_energy = 0.72
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = 0.96
	env.tonemap_white = 6.0
	env.ssao_enabled = true
	env.ssao_radius = 1.2
	env.ssao_intensity = 0.65
	env.ssil_enabled = false
	env.glow_enabled = true
	env.glow_intensity = 0.38
	env.glow_hdr_threshold = 1.25
	env.fog_enabled = true
	env.fog_light_color = Color("c4cbd0")
	env.fog_sun_scatter = 0.12
	env.fog_density = 0.0045
	env.fog_sky_affect = 0.12
	var env_node := WorldEnvironment.new()
	env_node.environment = env
	add_child(env_node)

	var sun := DirectionalLight3D.new()
	sun.name = "DesignPilotSun"
	sun.light_color = Color("fff0d6")
	sun.light_energy = 2.12
	sun.shadow_enabled = true
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
	sun.directional_shadow_max_distance = 120.0
	sun.directional_shadow_split_1 = 0.08
	sun.directional_shadow_split_2 = 0.22
	sun.directional_shadow_split_3 = 0.52
	sun.shadow_bias = 0.035
	sun.shadow_normal_bias = 1.1
	sun.rotation = Basis.looking_at(-sun_dir, Vector3.UP).get_euler()
	add_child(sun)
	var fire := OmniLight3D.new()
	fire.position = fire_position
	fire.light_color = Color("ff792b")
	fire.light_energy = 2.6
	fire.omni_range = 2.2
	add_child(fire)

func _valid_config(config: Dictionary) -> bool:
	if not config.has("width") or not _is_positive_integer(config["width"]):
		return false
	if not config.has("height") or not _is_positive_integer(config["height"]):
		return false
	if not config.has("sun") or not _valid_vector(config["sun"]):
		return false
	if not config.has("views") or not config.views is Array or config.views.is_empty():
		return false
	for item in config.views:
		if not item is Dictionary or not item.has("id") or not item.id is String or item.id.is_empty():
			return false
		if not item.has("eye") or not _valid_vector(item.eye) or not item.has("target") or not _valid_vector(item.target):
			return false
		if not item.has("vfov") or not (item.vfov is int or item.vfov is float) or float(item.vfov) <= 0.0 or float(item.vfov) >= 180.0:
			return false
	return true

func _is_positive_integer(value: Variant) -> bool:
	if not (value is int or value is float) or not is_finite(float(value)):
		return false
	return float(value) > 0.0 and float(value) <= 32768.0 and floor(float(value)) == float(value)

func _valid_vector(value: Variant) -> bool:
	if not value is Array or value.size() != 3:
		return false
	for component in value:
		if not (component is int or component is float) or not is_finite(float(component)):
			return false
	return true

func _vector3(value: Array, fallback: Vector3) -> Vector3:
	if not _valid_vector(value):
		return fallback
	return Vector3(float(value[0]), float(value[1]), float(value[2]))

func _safe_id(value: String) -> bool:
	return value.length() > 0 and value.validate_filename() == value and value != "." and value != ".."

func _percentile(sorted_values: Array[float], percentile: float) -> float:
	var index := int(ceil(percentile * sorted_values.size())) - 1
	return snappedf(sorted_values[clampi(index, 0, sorted_values.size() - 1)], 0.001)

func _fail(message: String) -> void:
	push_error(message)
	fatal_error = true
	get_tree().quit(1)
