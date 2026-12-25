# The production line in the world: machines from the shared GLBs, interaction hit boxes, drill/glow/status
# animation from the simulation state, items interpolated between simulation ticks (owner changes only in ticks).
extends Node3D

const WD := preload("res://scripts/world_data.gd")
const WB := preload("res://scripts/world_builder.gd")
const STATUS_COLORS := {
	"working": Color(0.33, 0.81, 0.82), "blocked": Color(1.0, 0.61, 0.26),
	"idle": Color(0.6, 0.62, 0.64), "unpowered": Color(0.75, 0.12, 0.1), "paused": Color(0.95, 0.95, 0.9),
}

var sim
var paused := false
var entries: Array = [] # {kind, node, front (Godot dir), status_mat, glow_mat, drill}
var slot_pos: Array = [] # Godot positions of item slots 0..7
var items := {} # id -> MeshInstance3D
var prev_slots := {}
var cur_slots := {}
var acc := 0.0 # seconds since the last tick
var drill_angle := 0.0
var blink := 0.0


func setup(line: Array, simulation) -> void:
	sim = simulation
	for k in line.size():
		var e: Dictionary = line[k]
		var node: Node3D = load("res://assets/%s.glb" % e.kind).instantiate()
		node.name = "%s_%d" % [e.kind, k]
		node.position = WD.ga(e.pos)
		node.rotation.y = WD.yaw_rot(int(e.rot))
		add_child(node)
		var hit := StaticBody3D.new()
		hit.name = "Hit"
		hit.set_meta("machine", k)
		var cs := CollisionShape3D.new()
		var box := BoxShape3D.new()
		# Hit box from the ground to 2.6 m (belts 1.4 m): the E ray at aim height 1.2 m always reaches it.
		box.size = Vector3(1.6, 1.4, 4.0) if e.kind == "belt" else Vector3(3.7, 2.6, 3.7)
		cs.shape = box
		cs.position.y = box.size.y / 2.0
		hit.add_child(cs)
		node.add_child(hit)
		# Model front is local +Z in Godot (IF +z mirrored on x only), turned by the machine rotation.
		var entry := {"kind": e.kind, "node": node, "front": Basis(Vector3.UP, node.rotation.y).z}
		var status := node.find_child("Status", true, false) as MeshInstance3D
		if status:
			entry.status_mat = _emissive(STATUS_COLORS.idle, 2.0)
			status.material_override = entry.status_mat
		var glow := node.find_child("Glow", true, false) as MeshInstance3D
		if glow:
			entry.glow_mat = _emissive(Color(1.0, 0.61, 0.26), 0.0)
			glow.material_override = entry.glow_mat
		entry.drill = node.find_child("Drill", true, false)
		entries.append(entry)
	# Item slots: miner chute, the four belt centres on the belt top (0.61 m), smelter input, furnace, bar chute.
	var miner: Node3D = entries[0].node
	var smelter: Node3D = entries[5].node
	var f: Vector3 = entries[0].front
	slot_pos = [miner.position + f * 1.55 + Vector3(0, 0.75, 0)]
	for k in 4:
		slot_pos.append(entries[1 + k].node.position + Vector3(0, 0.61, 0))
	slot_pos.append(smelter.position - f * 1.45 + Vector3(0, 1.15, 0))
	slot_pos.append(smelter.position + Vector3(0, 1.2, 0))
	slot_pos.append(smelter.position + f * 1.9 + Vector3(0, 0.62, 0))
	cur_slots = sim.item_slots()
	prev_slots = cur_slots.duplicate()


static func _emissive(c: Color, energy: float) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.emission_enabled = true
	m.emission = c
	m.emission_energy_multiplier = energy
	return m


func on_tick() -> void:
	prev_slots = cur_slots
	cur_slots = sim.item_slots()
	acc = 0.0


func step(delta: float) -> void:
	if not paused:
		acc += delta
		while acc >= 1.0 / sim.TPS:
			acc -= 1.0 / sim.TPS
			sim.tick()
			prev_slots = cur_slots
			cur_slots = sim.item_slots()
	update_visuals(delta)


func machine_state(kind: String) -> String:
	if paused:
		return "paused"
	match kind:
		"miner":
			return sim.miner_state()
		"smelter":
			return sim.smelter_state()
		"storage":
			return sim.storage_state()
	return "working" if sim.powered else "unpowered"


func update_visuals(delta: float) -> void:
	blink += delta
	var alpha: float = clamp(acc * sim.TPS, 0.0, 1.0)
	for e in entries:
		var state := machine_state(e.kind)
		if e.has("status_mat"):
			var col: Color = STATUS_COLORS[state]
			e.status_mat.albedo_color = col
			e.status_mat.emission = col
			# Stau blinks, the other states are steady, so colour is not the only cue.
			e.status_mat.emission_energy_multiplier = (2.5 if fmod(blink, 0.8) < 0.4 else 0.2) if state == "blocked" else 2.0
		if e.drill and state == "working":
			drill_angle += delta * 5.0
			e.drill.rotation.y = drill_angle
		if e.has("glow_mat"):
			var heat := 0.0
			if state == "working":
				heat = 1.0 + 3.0 * float(sim.smelter_progress) / sim.SMELT_TICKS
			elif state == "blocked" or state == "paused":
				heat = 2.0
			e.glow_mat.emission_energy_multiplier = heat
	# Items: lerp between the slot of the previous tick and the current one; furnace contents are hidden.
	for id in items.keys():
		if not cur_slots.has(id):
			items[id].queue_free()
			items.erase(id)
	for id in cur_slots:
		var slot: int = cur_slots[id]
		if not items.has(id):
			var mi := MeshInstance3D.new()
			mi.mesh = WB.asset_mesh("bar_item" if slot == 7 else "ore_item")
			add_child(mi)
			items[id] = mi
		var from: int = prev_slots.get(id, slot)
		var item: MeshInstance3D = items[id]
		item.visible = slot != 6
		if slot == 7:
			item.mesh = WB.asset_mesh("bar_item")
		item.position = slot_pos[from].lerp(slot_pos[slot], alpha if from != slot else 1.0)


func info_text(k: int) -> String:
	var kind: String = entries[k].kind
	var s := "%s · Zustand: %s" % [kind, machine_state(kind)]
	match kind:
		"miner":
			s += "\nAusgabe belegt: %s · Gefördert: %d" % [sim.miner_out != -1, sim.mined]
		"smelter":
			s += "\nEingang: %s · Fortschritt: %d/%d · Barren bereit: %s" % [sim.smelter_in != -1, sim.smelter_progress, sim.SMELT_TICKS, sim.smelter_out != -1]
		"storage":
			s += "\nBestand: %d/%d · Entnommen: %d" % [sim.storage, sim.STORAGE_CAP, sim.withdrawn]
		"belt":
			s += "\nBelegung: %s" % str(sim.belts)
	return s
