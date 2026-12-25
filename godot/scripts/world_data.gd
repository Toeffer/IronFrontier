# Shared lab world (res://data/world.json, copied from shared/world/world.json and checksum-verified).
# All stored coordinates are Iron Frontier's (left-handed, x east, z north). Godot is right-handed:
# a point (x, y, z) maps to (-x, y, z), which is also how Godot imports the shared GLBs (see shared/blender/ifb.py).
extends RefCounted

var data: Dictionary
var heights: PackedFloat32Array
var res: int
var cell: float


static func load_default():
	var wd = load("res://scripts/world_data.gd").new()
	var text := FileAccess.get_file_as_string("res://data/world.json")
	wd.data = JSON.parse_string(text)
	wd.res = int(wd.data.res)
	wd.cell = float(wd.data.cell)
	wd.heights = PackedFloat32Array(wd.data.heights)
	return wd


static func g(x: float, y: float, z: float) -> Vector3:
	return Vector3(-x, y, z)


static func ga(a: Array) -> Vector3:
	return Vector3(-float(a[0]), float(a[1]), float(a[2]))


# IF rotation r (0..3, output +Z, +X, -Z, -X) or an IF yaw angle -> Godot yaw.
static func yaw_rot(r: int) -> float:
	return -r * PI / 2.0


static func yaw(a: float) -> float:
	return -a


# Bilinear height on the stored grid (IF coordinates), the same rule as shared/gen_world.py.
func height_at(x: float, z: float) -> float:
	var n := res - 1
	var fx: float = clamp(x / cell, 0.0, n - 1e-6)
	var fz: float = clamp(z / cell, 0.0, n - 1e-6)
	var i := int(fx)
	var j := int(fz)
	var tx := fx - i
	var tz := fz - j
	var a := heights[j * res + i]
	var b := heights[j * res + i + 1]
	var c := heights[(j + 1) * res + i]
	var d := heights[(j + 1) * res + i + 1]
	return lerp(lerp(a, b, tx), lerp(c, d, tx), tz)


