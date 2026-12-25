# Light, sky colour, fog and work lights from the shared time-of-day table (world.json "lighting").
# One directional light (sun by day, faint moon at night) with 4 shadow cascades, fixed exposure, linear tonemap.
extends Node3D

const WD := preload("res://scripts/world_data.gd")

var keys: Array
var render: Dictionary
var env: Environment
var sun: DirectionalLight3D
var work_lights: Array = []
var hours := 12.0
var running := false # accelerated day: 24 h in 240 s
var current := {}


func setup(world: Dictionary, lamp_positions: Array) -> void:
	keys = world.lighting
	render = world.render
	env = Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.tonemap_mode = Environment.TONE_MAPPER_LINEAR
	env.tonemap_exposure = render.exposure
	env.fog_enabled = true
	env.fog_mode = Environment.FOG_MODE_EXPONENTIAL
	env.fog_sky_affect = 0.0
	env.fog_aerial_perspective = 0.0
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	sun = DirectionalLight3D.new()
	sun.name = "Sun"
	sun.shadow_enabled = true
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
	sun.directional_shadow_max_distance = render.shadow_max
	add_child(sun)
	for p in lamp_positions:
		var base := WD.ga(p)
		var post := MeshInstance3D.new() # 4.5 m post under the lamp
		var pm := BoxMesh.new()
		pm.size = Vector3(0.15, 4.5, 0.15)
		post.mesh = pm
		post.position = base - Vector3(0, 2.25, 0)
		add_child(post)
		var omni := OmniLight3D.new()
		omni.omni_range = render.work_light_range
		omni.light_color = Color(1.0, 0.85, 0.6)
		omni.shadow_enabled = false
		omni.position = Vector3(base.x, base.y, base.z)
		add_child(omni)
		var lamp := MeshInstance3D.new()
		var lm := BoxMesh.new()
		lm.size = Vector3(0.5, 0.2, 0.5)
		lamp.mesh = lm
		var mat := StandardMaterial3D.new()
		mat.emission_enabled = true
		mat.emission = Color(1.0, 0.85, 0.6)
		lamp.material_override = mat
		lamp.position = omni.position + Vector3(0, 0.1, 0)
		add_child(lamp)
		work_lights.append({"light": omni, "mat": mat})
	set_time(hours)


static func _lerp_key(a: Dictionary, b: Dictionary, t: float) -> Dictionary:
	var d := {}
	for k in a:
		if k == "h":
			continue
		if a[k] is Array:
			d[k] = Color(lerp(a[k][0], b[k][0], t), lerp(a[k][1], b[k][1], t), lerp(a[k][2], b[k][2], t))
		else:
			d[k] = lerp(float(a[k]), float(b[k]), t)
	return d


func params_at(h: float) -> Dictionary:
	h = fposmod(h, 24.0)
	for i in keys.size() - 1:
		if h >= keys[i].h and h <= keys[i + 1].h:
			var span: float = keys[i + 1].h - keys[i].h
			return _lerp_key(keys[i], keys[i + 1], 0.0 if span == 0 else (h - keys[i].h) / span)
	return _lerp_key(keys[0], keys[0], 0.0)


func set_time(h: float) -> void:
	hours = fposmod(h, 24.0)
	var p := params_at(hours)
	current = p
	var e := deg_to_rad(p.elev)
	var a := deg_to_rad(p.az)
	var to_light := WD.g(sin(a) * cos(e), sin(e), cos(a) * cos(e))
	sun.basis = Basis.looking_at(-to_light, Vector3.UP)
	sun.light_color = p.light
	sun.light_energy = p.energy
	env.background_color = p.sky
	env.ambient_light_color = p.ambient
	env.ambient_light_energy = p.ambient_energy
	env.fog_light_color = p.sky
	env.fog_density = p.fog
	for w in work_lights:
		w.light.light_energy = render.work_light_energy * p.work
		w.mat.emission_energy_multiplier = 4.0 * p.work
		w.light.visible = p.work > 0.01


func _process(delta: float) -> void:
	if running:
		set_time(hours + delta * 24.0 / 240.0)
