# First-person walker: eye height 1.75 m, WASD (+Shift to run), mouse look, Esc frees the mouse,
# click captures it again. No jump: the ford and the loop must be walkable without one.
extends CharacterBody3D

const EYE := 1.75
const SPEED := 5.0
const RUN := 9.0

var cam: Camera3D
var look_pitch := 0.0
var auto_target := Vector3.ZERO # set by tests: walk towards this point instead of reading input
var auto := false


func _ready() -> void:
	var shape := CollisionShape3D.new()
	var capsule := CapsuleShape3D.new()
	capsule.radius = 0.35
	capsule.height = 1.8
	shape.shape = capsule
	shape.position.y = 0.9
	add_child(shape)
	cam = Camera3D.new()
	cam.position.y = EYE
	cam.fov = 70.0
	cam.far = 1500.0
	add_child(cam)
	floor_max_angle = deg_to_rad(46.0)
	floor_snap_length = 0.6


func place(pos: Vector3, yaw: float) -> void:
	global_position = pos
	rotation = Vector3(0, yaw, 0)
	look_pitch = 0.0
	cam.rotation.x = 0.0
	velocity = Vector3.ZERO


func _unhandled_input(event: InputEvent) -> void:
	if auto:
		return
	if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		rotate_y(-event.relative.x * 0.003)
		look_pitch = clamp(look_pitch - event.relative.y * 0.003, -1.45, 1.45)
		cam.rotation.x = look_pitch
	elif event is InputEventMouseButton and event.pressed:
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	elif event.is_action_pressed("ui_cancel"):
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE


func _physics_process(delta: float) -> void:
	var dir := Vector3.ZERO
	var speed := SPEED
	if auto:
		var to := auto_target - global_position
		to.y = 0
		if to.length() > 0.05:
			dir = to.normalized()
	else:
		var v := Vector2(
			float(Input.is_physical_key_pressed(KEY_D)) - float(Input.is_physical_key_pressed(KEY_A)),
			float(Input.is_physical_key_pressed(KEY_S)) - float(Input.is_physical_key_pressed(KEY_W)))
		dir = (global_basis * Vector3(v.x, 0, v.y)).normalized() if v != Vector2.ZERO else Vector3.ZERO
		if Input.is_physical_key_pressed(KEY_SHIFT):
			speed = RUN
	velocity.x = dir.x * speed
	velocity.z = dir.z * speed
	if not is_on_floor():
		velocity.y -= 9.81 * delta
	else:
		velocity.y = 0.0
	move_and_slide()
