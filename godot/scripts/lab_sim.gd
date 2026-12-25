# Lab production line: miner -> 4 belt segments -> smelter -> storage (G2 lab rules, not game balance).
# 10 ticks/s; the miner makes at most one ore every 10 ticks and waits while its output is occupied;
# one item per belt segment, one segment per tick; one ore becomes one bar after 20 work ticks;
# the storage holds 10 bars. Items change owner only inside tick(); views interpolate between ticks.
extends RefCounted

const TPS := 10
const ORE_EVERY := 10
const SMELT_TICKS := 20
const STORAGE_CAP := 10
const BELTS := 4

var tick_count := 0
var powered := true
var mine_timer := 0
var miner_out := -1 # item id or -1
var belts := [-1, -1, -1, -1]
var smelter_in := -1
var smelter_proc := -1
var smelter_progress := 0
var smelter_out := -1
var storage := 0
var withdrawn := 0
var mined := 0
var next_id := 1


func tick() -> void:
	tick_count += 1
	if not powered:
		return # power cut: positions, stocks and progress stay as they are
	# Downstream first, so a slot freed this tick can be refilled this tick, but no item moves twice.
	if smelter_out != -1 and storage < STORAGE_CAP:
		storage += 1
		smelter_out = -1
	if smelter_proc != -1:
		if smelter_progress < SMELT_TICKS:
			smelter_progress += 1
		if smelter_progress >= SMELT_TICKS and smelter_out == -1:
			smelter_out = smelter_proc
			smelter_proc = -1
			smelter_progress = 0
	if smelter_proc == -1 and smelter_in != -1:
		smelter_proc = smelter_in
		smelter_in = -1
		smelter_progress = 0
	if belts[BELTS - 1] != -1 and smelter_in == -1:
		smelter_in = belts[BELTS - 1]
		belts[BELTS - 1] = -1
	for k in range(BELTS - 2, -1, -1):
		if belts[k] != -1 and belts[k + 1] == -1:
			belts[k + 1] = belts[k]
			belts[k] = -1
	if miner_out != -1 and belts[0] == -1:
		belts[0] = miner_out
		miner_out = -1
	if miner_out == -1:
		mine_timer += 1
		if mine_timer >= ORE_EVERY:
			mine_timer = 0
			miner_out = next_id
			next_id += 1
			mined += 1


func withdraw(n: int) -> int:
	var k: int = min(n, storage)
	storage -= k
	withdrawn += k
	return k


func items_in_line() -> int:
	var n := 0
	for id in [miner_out, smelter_in, smelter_proc, smelter_out] + belts:
		if id != -1:
			n += 1
	return n


func balance_ok() -> bool:
	# Every mined ore is counted exactly once: in the line (ore or bar), in storage, or withdrawn.
	return mined == items_in_line() + storage + withdrawn


# Completely jammed: every slot holds an item and the furnace has finished its bar but cannot hand it over.
func fully_backed_up() -> bool:
	if storage < STORAGE_CAP or smelter_out == -1 or smelter_proc == -1 or smelter_in == -1 or miner_out == -1:
		return false
	if smelter_progress < SMELT_TICKS:
		return false
	return not belts.has(-1)


# Machine states for the views: working, blocked (stau), idle, unpowered.
func miner_state() -> String:
	if not powered:
		return "unpowered"
	return "blocked" if miner_out != -1 and belts[0] != -1 else "working"


func smelter_state() -> String:
	if not powered:
		return "unpowered"
	if smelter_proc == -1:
		return "idle"
	return "blocked" if smelter_progress >= SMELT_TICKS else "working"


func storage_state() -> String:
	if not powered:
		return "unpowered"
	return "blocked" if storage >= STORAGE_CAP else "working"


# Where each item sits: slot 0 = miner output, 1..4 = belts, 5 = smelter input, 6 = in the furnace, 7 = bar out.
func item_slots() -> Dictionary:
	var d := {}
	if miner_out != -1:
		d[miner_out] = 0
	for k in BELTS:
		if belts[k] != -1:
			d[belts[k]] = k + 1
	if smelter_in != -1:
		d[smelter_in] = 5
	if smelter_proc != -1:
		d[smelter_proc] = 6
	if smelter_out != -1:
		d[smelter_out] = 7
	return d


func to_dict() -> Dictionary:
	return {
		"tick": tick_count, "powered": powered, "mine_timer": mine_timer, "miner_out": miner_out,
		"belts": belts.duplicate(), "smelter_in": smelter_in, "smelter_proc": smelter_proc,
		"smelter_progress": smelter_progress, "smelter_out": smelter_out, "storage": storage,
		"withdrawn": withdrawn, "mined": mined, "next_id": next_id,
	}


func from_dict(d: Dictionary) -> void:
	tick_count = int(d.tick)
	powered = bool(d.powered)
	mine_timer = int(d.mine_timer)
	miner_out = int(d.miner_out)
	belts = []
	for b in d.belts:
		belts.append(int(b))
	smelter_in = int(d.smelter_in)
	smelter_proc = int(d.smelter_proc)
	smelter_progress = int(d.smelter_progress)
	smelter_out = int(d.smelter_out)
	storage = int(d.storage)
	withdrawn = int(d.withdrawn)
	mined = int(d.mined)
	next_id = int(d.next_id)


func save_json(path: String) -> void:
	var f := FileAccess.open(path, FileAccess.WRITE)
	f.store_string(JSON.stringify(to_dict()))
	f.close()


func load_json(path: String) -> bool:
	if not FileAccess.file_exists(path):
		return false
	var d = JSON.parse_string(FileAccess.get_file_as_string(path))
	if typeof(d) != TYPE_DICTIONARY:
		return false
	from_dict(d)
	return true
