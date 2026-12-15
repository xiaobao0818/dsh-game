extends RefCounted
## hook_rule.gd — 钩爪打捞「深海捞金」纯逻辑（GDScript 版，对应 native/scripts/rules/hook.ts）
## 摆动 → 发射 → 命中/触底 → 回收（重物更慢、可下滑体力加速）→ 计分/补货；限时达标。

var content: Dictionary
var level: Dictionary
var rng
var W: float = 720.0
var H: float = 1280.0

var anchor: Dictionary
var max_len: float = 880.0
var min_len: float = 74.0
var swing_speed: float = 1.35
var swing_limit: float = 68.0
var claw_speed: float = 760.0
var weight_factor: float = 0.85
var quota: float = 120.0
var time_limit: float = 60.0
var boost_mul: float = 1.9
var boost_cost: float = 1.0
var stamina_max: int = 3
var stamina_regen: float = 5.0
var field: Dictionary
var refresh_interval: float = 1.2
var item_defs: Array = []

var st: Dictionary = {}
var items: Array = []
var mix: Array = []
var events: Array = []
var popups: Array = []
var bot_acc: float = 0.0
var next_item_id: int = 1


func setup(content_dict: Dictionary, level_dict: Dictionary, rng_obj, w: float = 720.0, h: float = 1280.0) -> void:
	content = content_dict
	level = level_dict
	rng = rng_obj
	W = w
	H = h
	_init_rules()


func _init_rules() -> void:
	var lv: Dictionary = level
	anchor = lv.get("anchor", {"x": W / 2.0, "y": 228.0})
	max_len = float(lv.get("maxLen", 880.0))
	swing_speed = float(lv.get("swingSpeed", 1.35)) * (PI / 180.0)
	swing_limit = float(lv.get("swingLimit", 68.0)) * PI / 180.0
	claw_speed = float(lv.get("clawSpeed", 760.0))
	weight_factor = float(lv.get("weightFactor", 0.85))
	quota = float(lv.get("quota", 120.0))
	time_limit = float(lv.get("timeLimit", 60.0))
	boost_mul = float(lv.get("boostMul", 1.9))
	boost_cost = float(lv.get("boostCost", 1.0))
	stamina_max = int(lv.get("staminaMax", 3))
	stamina_regen = float(lv.get("staminaRegen", 5.0))
	field = lv.get("field", {"x": 40.0, "y": 360.0, "w": W - 80.0, "h": H - 470.0})
	refresh_interval = float(lv.get("refreshInterval", 1.2))

	item_defs = []
	var defs: Array = lv.get("itemDefs", lv.get("items", []))
	if defs.is_empty():
		defs = [
			{"name": "铜箱", "weight": 1, "value": 12, "color": "#ffd76a"},
			{"name": "铁箱", "weight": 3, "value": 30, "color": "#8fd3ff"},
			{"name": "金像", "weight": 6, "value": 80, "color": "#ffcf5c"},
			{"name": "贝壳", "weight": 0.5, "value": 6, "color": "#62d68f"},
		]
	for d in defs:
		var dd: Dictionary = d.duplicate(true)
		if not dd.has("color"):
			dd["color"] = "#ffcf5c"
		item_defs.append(dd)
	mix = lv.get("itemMix", [])
	if mix.is_empty():
		mix = item_defs

	st = {
		"status": "playing", "phase": "swing", "angle": 0.0, "dir": 1, "len": min_len,
		"item": null, "hauled": [], "score": 0.0, "time": time_limit, "elapsed": 0.0,
		"stamina": stamina_max, "staminaT": 0.0, "boostT": 0.0, "boostUsed": 0, "combo": 0, "comboT": 0.0,
		"fired": 0, "hits": 0, "misses": 0, "bestHaul": 0.0, "lastValue": 0.0, "pending": 0, "spawnT": 0.0,
	}
	items = []
	events = []
	popups = []
	bot_acc = 0.0
	next_item_id = 1
	_seed_items()


func _pick_def() -> Dictionary:
	var i := int(rng.next() * float(mix.size()))
	return mix[clampi(i, 0, mix.size() - 1)]


func _add_item(def: Dictionary, x: float, y: float) -> void:
	items.append({"id": next_item_id, "def": def, "x": x, "y": y, "r": 14.0 + min(10.0, float(def.get("weight", 1)) * 2.0), "rot": rng.range_f(0.0, 6.28), "carried": false})
	next_item_id += 1


func _seed_items() -> void:
	var count: int = int(level.get("itemCount", 10))
	var fw: float = float(field["w"])
	var fh: float = float(field["h"])
	for i in range(count):
		var def := _pick_def()
		_add_item(def, float(field["x"]) + 30.0 + rng.next() * (fw - 60.0), float(field["y"]) + 40.0 + rng.next() * (fh - 80.0))


func tip_pos() -> Dictionary:
	return {"x": float(anchor["x"]) + sin(float(st["angle"])) * float(st["len"]), "y": float(anchor["y"]) + cos(float(st["angle"])) * float(st["len"])}


func _emit(type: String, data: Dictionary = {}) -> void:
	var ev := {"type": type, "t": float(st["elapsed"])}
	for k in data.keys():
		ev[k] = data[k]
	events.append(ev)


func _popup(x: float, y: float, text: String, color_hex: String = "#ffffff") -> void:
	popups.append({"x": x, "y": y, "text": text, "color": color_hex, "t": 0.0, "life": 1.0})


func update(dt: float) -> void:
	if not (dt > 0.0):
		return
	if str(st["status"]) != "playing":
		_update_popups(dt)
		return
	st["elapsed"] = float(st["elapsed"]) + dt
	st["time"] = max(0.0, time_limit - float(st["elapsed"]))
	if float(st["comboT"]) > 0.0:
		st["comboT"] = float(st["comboT"]) - dt
		if float(st["comboT"]) <= 0.0:
			st["combo"] = 0
	if float(st["boostT"]) > 0.0:
		st["boostT"] = max(0.0, float(st["boostT"]) - dt)
	if int(st["stamina"]) < stamina_max:
		st["staminaT"] = float(st["staminaT"]) + dt
		if float(st["staminaT"]) >= stamina_regen:
			st["staminaT"] = 0.0
			st["stamina"] = min(stamina_max, int(st["stamina"]) + 1)
			_emit("stamina", {"stamina": int(st["stamina"])})

	if str(st["phase"]) == "swing":
		st["angle"] = float(st["angle"]) + float(st["dir"]) * swing_speed * dt
		if float(st["angle"]) > swing_limit:
			st["angle"] = swing_limit
			st["dir"] = -1
		if float(st["angle"]) < -swing_limit:
			st["angle"] = -swing_limit
			st["dir"] = 1
		st["len"] = min_len
	elif str(st["phase"]) == "extend":
		st["len"] = float(st["len"]) + claw_speed * dt
		var tip := tip_pos()
		for it in items:
			if bool(it["carried"]):
				continue
			var dx: float = float(it["x"]) - float(tip["x"])
			var dy: float = float(it["y"]) - float(tip["y"])
			var rr: float = float(it["r"]) + 18.0
			if dx * dx + dy * dy <= rr * rr:
				it["carried"] = true
				st["item"] = it
				st["hits"] = int(st["hits"]) + 1
				_popup(float(tip["x"]), float(tip["y"]) - 10.0, "%s ×%d" % [str(it["def"]["name"]), int(it["def"]["value"])], "#ffcf5c")
				_emit("grab", {"id": int(it["id"]), "name": str(it["def"]["name"]), "weight": float(it["def"]["weight"]), "value": float(it["def"]["value"])})
				st["phase"] = "retract"
				break
		if str(st["phase"]) == "extend" and float(st["len"]) >= max_len:
			st["len"] = max_len
			st["phase"] = "retract"
			st["misses"] = int(st["misses"]) + 1
			_emit("reach", {"len": max_len})
	elif str(st["phase"]) == "retract":
		var weight: float = float(st["item"]["def"]["weight"]) if st["item"] != null else 0.0
		var boost: float = boost_mul if float(st["boostT"]) > 0.0 else 1.0
		var speed: float = (claw_speed * 1.55 * boost) / (1.0 + weight * weight_factor)
		st["len"] = float(st["len"]) - speed * dt
		if st["item"] != null:
			var tip2 := tip_pos()
			st["item"]["x"] = tip2["x"]
			st["item"]["y"] = tip2["y"]
		if float(st["len"]) <= min_len:
			st["len"] = min_len
			if st["item"] != null:
				_collect(st["item"])
			st["item"] = null
			st["phase"] = "swing"

	for it in items:
		it["rot"] = float(it["rot"]) + dt * 0.6
	if int(st["pending"]) > 0:
		st["spawnT"] = float(st["spawnT"]) + dt
		if float(st["spawnT"]) >= refresh_interval:
			st["spawnT"] = 0.0
			st["pending"] = int(st["pending"]) - 1
			var def := _pick_def()
			_add_item(def, float(field["x"]) + 30.0 + rng.next() * (float(field["w"]) - 60.0), float(field["y"]) + 40.0 + rng.next() * (float(field["h"]) - 80.0))

	if float(st["score"]) >= quota:
		st["status"] = "won"
		st["score"] = float(st["score"]) + 10.0 + round(float(st["time"]) * 2.0)
		_emit("win", {"score": float(st["score"]), "time": float(st["time"])})
	elif float(st["time"]) <= 0.0:
		st["status"] = "lost"
		_emit("lose", {"reason": "time-up", "score": float(st["score"])})
	_update_popups(dt)


func _collect(it: Dictionary) -> void:
	it["carried"] = false
	var idx := items.find(it)
	if idx >= 0:
		items.remove_at(idx)
	var combo_mul: float = 1.0 + min(0.5, float(st["combo"]) * 0.1)
	var gain: float = max(1.0, round(float(it["def"]["value"]) * combo_mul))
	st["score"] = float(st["score"]) + gain
	st["lastValue"] = gain
	st["bestHaul"] = max(float(st["bestHaul"]), gain)
	(st["hauled"] as Array).append({"name": str(it["def"]["name"]), "value": int(gain), "weight": float(it["def"]["weight"])})
	if (st["hauled"] as Array).size() > 12:
		(st["hauled"] as Array).pop_front()
	if float(it["def"]["weight"]) >= 3.0:
		st["combo"] = int(st["combo"]) + 1
		st["comboT"] = 3.0
	_popup(float(anchor["x"]), float(anchor["y"]) - 40.0, "+%d" % int(gain), "#ffd76a")
	_emit("collect", {"name": str(it["def"]["name"]), "value": gain, "score": float(st["score"]), "weight": float(it["def"]["weight"]), "combo": int(st["combo"])})
	if items.size() + int(st["pending"]) < int(level.get("itemCount", 10)):
		st["pending"] = int(st["pending"]) + 1


func _update_popups(dt: float) -> void:
	for p in popups:
		p["t"] = float(p["t"]) + dt
	var keep := []
	for p in popups:
		if float(p["t"]) < float(p["life"]):
			keep.append(p)
	popups = keep


# ------------------------------------------------------------------ input
func tap(_x: float = 0.0, _y: float = 0.0) -> bool:
	if str(st["status"]) != "playing":
		return false
	if str(st["phase"]) == "swing":
		st["phase"] = "extend"
		st["fired"] = int(st["fired"]) + 1
		_emit("fire", {"angle": float(st["angle"])})
		return true
	if str(st["phase"]) == "extend":
		st["phase"] = "retract"
		_emit("recall", {})
		return true
	return false


func boost() -> bool:
	if str(st["status"]) != "playing" or str(st["phase"]) != "retract":
		return false
	if float(st["stamina"]) < boost_cost:
		_popup(float(anchor["x"]), float(anchor["y"]) + 40.0, "体力不足", "#ff5d5d")
		return false
	st["stamina"] = float(st["stamina"]) - boost_cost
	st["boostT"] = 1.4
	st["boostUsed"] = int(st["boostUsed"]) + 1
	_emit("boost", {"stamina": int(st["stamina"])})
	return true


func swipe(dx: float, dy: float) -> bool:
	if str(st["status"]) != "playing":
		return false
	if dy > 40.0 and absf(dy) > absf(dx) * 1.2:
		return boost()
	return false


# ------------------------------------------------------------------ bot
func _best_target() -> Variant:
	var best = null
	var best_score := -1.0
	for it in items:
		if bool(it["carried"]):
			continue
		var dx: float = float(it["x"]) - float(anchor["x"])
		var dy: float = float(it["y"]) - float(anchor["y"])
		var dist: float = sqrt(dx * dx + dy * dy)
		if dist > max_len:
			continue
		var ang: float = atan2(dx, dy)
		if absf(ang) > swing_limit + 0.05:
			continue
		var ratio: float = float(it["def"]["value"]) / (1.0 + float(it["def"]["weight"]) * weight_factor)
		if ratio > best_score:
			best_score = ratio
			best = {"item": it, "angle": ang, "dist": dist}
	return best


func bot(dt: float) -> void:
	bot_acc += dt
	if bot_acc < 0.06:
		return
	bot_acc = 0.0
	if str(st["status"]) != "playing":
		return
	if str(st["phase"]) == "swing":
		var target = _best_target()
		if target == null:
			return
		if absf(float(st["angle"]) - float(target["angle"])) < 0.07:
			st["phase"] = "extend"
			st["fired"] = int(st["fired"]) + 1
			_emit("fire", {"angle": float(st["angle"])})
	elif str(st["phase"]) == "retract" and float(st["stamina"]) > 0.0:
		var w: float = float(st["item"]["def"]["weight"]) if st["item"] != null else 0.0
		if w >= 3.0 and float(st["stamina"]) >= 1.0:
			boost()


# ------------------------------------------------------------------ result
func debug() -> Dictionary:
	return {
		"status": str(st["status"]), "phase": str(st["phase"]), "score": int(round(float(st["score"]))), "quota": int(quota), "time": snappedf(float(st["time"]), 0.1),
		"angle": snappedf(float(st["angle"]) * 180.0 / PI, 0.1), "len": int(round(float(st["len"]))),
		"stamina": int(st["stamina"]), "carried": str(st["item"]["def"]["name"]) if st["item"] != null else null,
		"fired": int(st["fired"]), "hits": int(st["hits"]), "misses": int(st["misses"]), "boosts": int(st["boostUsed"]), "items": items.size(),
	}


func result() -> Dictionary:
	var ratio: float = (float(st["score"]) / quota) if quota > 0.0 else 0.0
	var stars := 0
	if str(st["status"]) == "won":
		stars = 3 if ratio >= 1.25 else (2 if ratio >= 1.05 else 1)
	return {"win": str(st["status"]) == "won", "stars": stars, "score": int(round(float(st["score"]))), "quota": int(quota), "hauled": (st["hauled"] as Array).size(), "bestHaul": float(st["bestHaul"]), "time": snappedf(time_limit - float(st["time"]), 0.1), "staminaUsed": int(st["boostUsed"])}


func drain_events() -> Array:
	var out := events.duplicate(true)
	events = []
	return out


func snapshot() -> Dictionary:
	var tip := tip_pos()
	var its := []
	for it in items:
		its.append({"id": int(it["id"]), "x": float(it["x"]), "y": float(it["y"]), "r": float(it["r"]), "rot": float(it["rot"]), "name": str(it["def"]["name"]), "weight": float(it["def"]["weight"]), "value": int(it["def"]["value"]), "color": str(it["def"].get("color", "#ffcf5c")), "carried": bool(it["carried"])})
	var pops := []
	for p in popups:
		pops.append({"x": float(p["x"]), "y": float(p["y"]), "text": str(p["text"]), "color": str(p["color"]), "t": float(p["t"]), "life": float(p["life"])})
	var hauled := []
	for h in st["hauled"]:
		hauled.append(h.duplicate(true))
	var item: Variant = null
	if st["item"] != null:
		item = {"id": int(st["item"]["id"]), "name": str(st["item"]["def"]["name"]), "value": int(st["item"]["def"]["value"]), "weight": float(st["item"]["def"]["weight"])}
	return {
		"status": str(st["status"]), "phase": str(st["phase"]), "angle": float(st["angle"]), "len": float(st["len"]), "tip": tip, "anchor": anchor, "maxLen": max_len,
		"score": float(st["score"]), "quota": quota, "time": float(st["time"]), "timeLimit": time_limit, "stamina": int(st["stamina"]), "staminaMax": stamina_max,
		"boostT": float(st["boostT"]), "item": item, "items": its, "field": field, "popups": pops, "hauled": hauled, "combo": int(st["combo"]),
		"fired": int(st["fired"]), "hits": int(st["hits"]), "bestHaul": float(st["bestHaul"]), "boostUsed": int(st["boostUsed"]),
	}


func get_status() -> String:
	return str(st["status"])
