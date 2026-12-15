extends RefCounted
## merge_rule.gd — 合成塔防「山门阵」纯逻辑（GDScript 版，对应 native/scripts/rules/merge.ts）
## 无节点 / 无 DOM 依赖；可在 headless 模式跑 bot 逐关仿真。
## 规则：网格放兵 → 同级两两合成（等级+1、范围随等级成长）→ 相邻（上下左右）增益最多 3 层 → 出售/消耗时回收。

var content: Dictionary
var level: Dictionary
var rng
var W: float = 1280.0
var H: float = 720.0

var grid: Dictionary
var path: Array
var segs: Array = []
var total_len: float = 0.0
var place_cost: float = 15.0
var base_range: float = 230.0
var range_bonus: float = 0.12
var range_per_tier: Variant = null
var adjacent_buff: float = 0.08
var max_buff_stacks: int = 3
var max_tier: int = 6
var attack_interval: float = 0.55
var leak_damage: float = 3.0
var sell_refund: float = 0.5
var base_atk: float = 11.0
var atk_per_tier: float = 2.0
var enemy_radius: float = 16.0
var target_x: float = -40.0
var base_hp_max: float = 100.0

var st: Dictionary = {}
var waves: Array = []
var spawn_queue: Array = []
var popups: Array = []
var events: Array = []
var bot_acc: float = 0.0
var _initialized := false


func setup(content_dict: Dictionary, level_dict: Dictionary, rng_obj, w: float = 1280.0, h: float = 720.0) -> void:
	content = content_dict
	level = level_dict
	rng = rng_obj
	W = w
	H = h
	_init_rules()


func _init_rules() -> void:
	var lv: Dictionary = level
	grid = lv.get("grid", {"x": 140, "y": 300, "cell": 100, "cols": 6, "rows": 3})
	path = lv.get("path", [{"x": 1340, "y": 170}, {"x": -40, "y": 170}])
	place_cost = float(lv.get("placeCost", 15))
	base_range = float(lv.get("baseRange", 230))
	range_bonus = float(lv.get("rangeBonus", 0.12))
	range_per_tier = lv.get("rangePerTier", null)
	adjacent_buff = float(lv.get("adjacentBuff", 0.08))
	max_buff_stacks = int(lv.get("maxBuffStacks", 3))
	max_tier = int(lv.get("maxTier", 6))
	attack_interval = float(lv.get("attackInterval", 0.55))
	leak_damage = float(lv.get("leakDamage", 3))
	sell_refund = float(lv.get("sellRefund", 0.5))
	base_atk = float(lv.get("baseAtk", 11))
	atk_per_tier = float(lv.get("atkPerTier", 2.0))
	enemy_radius = float(lv.get("enemyRadius", 16))
	base_hp_max = float(lv.get("baseHp", 100))

	segs = []
	total_len = 0.0
	for i in range(1, path.size()):
		var a: Dictionary = path[i - 1]
		var b: Dictionary = path[i]
		var dx := float(b["x"]) - float(a["x"])
		var dy := float(b["y"]) - float(a["y"])
		var ln := sqrt(dx * dx + dy * dy)
		segs.append({"a": a, "b": b, "len": ln, "start": total_len})
		total_len += ln

	# flat path also supplies target_x (for old data where target point is just off the end)
	if path.size() > 0:
		target_x = float(path[path.size() - 1]["x"])

	st = {
		"status": "playing",
		"gold": float(lv.get("startGold", 60)),
		"baseHp": base_hp_max,
		"time": 0.0,
		"units": [],
		"enemies": [],
		"nextUnitId": 1,
		"nextEnemyId": 1,
		"selectedUnitId": 0,
		"kills": 0,
		"leaks": 0,
		"score": 0,
		"waveIndex": 0,
		"spawned": 0,
		"totalEnemies": 0,
		"mergeCount": 0,
		"buffGiven": 0,
		"buffRecycled": 0,
		"combo": 0,
		"comboT": 0.0,
	}
	waves = []
	for wv in lv.get("waves", []):
		var wd: Dictionary = wv
		waves.append({"at": float(wd.get("at", 0)), "count": max(1, int(wd.get("count", 1))), "hp": float(wd.get("hp", 60)), "speed": float(wd.get("speed", 24)), "reward": float(wd.get("reward", 6)), "boss": bool(wd.get("boss", false))})
	waves.sort_custom(func(a, b): return a["at"] < b["at"])
	st["totalEnemies"] = 0
	for wv in waves:
		st["totalEnemies"] += int(wv["count"])
	spawn_queue = []
	for wv in waves:
		for i in range(int(wv["count"])):
			spawn_queue.append({"at": float(wv["at"]) + float(i) * (0.9 if bool(wv["boss"]) else 0.45), "hp": float(wv["hp"]), "speed": float(wv["speed"]), "reward": float(wv["reward"]), "boss": bool(wv["boss"]), "spawned": false})
	spawn_queue.sort_custom(func(a, b): return a["at"] < b["at"])
	popups = []
	events = []
	bot_acc = 0.0
	_initialized = true


# ------------------------------------------------------------------ helpers
func cell_center(col: int, row: int) -> Dictionary:
	return {"x": float(grid["x"]) + float(col) * float(grid["cell"]) + float(grid["cell"]) * 0.5, "y": float(grid["y"]) + float(row) * float(grid["cell"]) + float(grid["cell"]) * 0.5}


func unit_at(col: int, row: int) -> Variant:
	for u in st["units"]:
		if int(u["col"]) == col and int(u["row"]) == row:
			return u
	return null


func unit_by_id(id: int) -> Variant:
	for u in st["units"]:
		if int(u["id"]) == id:
			return u
	return null


func tier_atk(tier: int) -> float:
	return base_atk * pow(atk_per_tier, float(tier - 1))


func tier_range(tier: int) -> float:
	if range_per_tier != null:
		return base_range + float(tier - 1) * float(range_per_tier)
	return base_range * pow(1.0 + range_bonus, float(tier - 1))


func buff_of(u: Dictionary) -> float:
	var s := 0.0
	for b in u["buffs"]:
		s += float(b["amount"])
	return s


func unit_atk_of(u: Dictionary) -> float:
	return tier_atk(int(u["tier"])) * (1.0 + buff_of(u))


func _emit(type: String, data: Dictionary = {}) -> void:
	var ev := {"type": type, "t": float(st["time"])}
	for k in data.keys():
		ev[k] = data[k]
	events.append(ev)


func _popup(x: float, y: float, text: String, color_hex: String = "#ffffff") -> void:
	popups.append({"x": x, "y": y, "text": text, "color": color_hex, "t": 0.0, "life": 0.9})


# ------------------------------------------------------------------ units
func _place_unit(col: int, row: int, tier: int) -> Dictionary:
	var id := int(st["nextUnitId"])
	st["nextUnitId"] = id + 1
	var c := cell_center(col, row)
	var u := {"id": id, "col": col, "row": row, "tier": tier, "cd": 0.2, "buffs": [], "flash": 0.0, "kills": 0}
	(st["units"] as Array).append(u)
	_popup(c["x"], c["y"] - 24.0, ("Lv.%d" % tier) if tier > 1 else "+1", "#ffd76a")
	_emit("place", {"id": id, "col": col, "row": row, "tier": tier})
	return u


func _remove_unit(id: int, reason: String = "remove") -> Variant:
	var u = unit_by_id(id)
	if u == null:
		return null
	var keep := []
	var recycled := 0
	for x in st["units"]:
		if int(x["id"]) == id:
			continue
		var before: int = (x["buffs"] as Array).size()
		var nb := []
		for b in x["buffs"]:
			if int(b["srcId"]) != id:
				nb.append(b)
		x["buffs"] = nb
		recycled += before - nb.size()
		keep.append(x)
	st["units"] = keep
	st["buffRecycled"] = int(st["buffRecycled"]) + recycled
	if int(st["selectedUnitId"]) == id:
		st["selectedUnitId"] = 0
	_emit(reason, {"id": id, "tier": int(u["tier"]), "recycled": recycled})
	return u


func _apply_merge(pa: Dictionary, pb: Dictionary) -> Dictionary:
	_remove_unit(int(pa["id"]), "merge-consume")
	pb["tier"] = min(max_tier, int(pb["tier"]) + 1)
	pb["cd"] = 0.1
	pb["flash"] = 1.0
	st["mergeCount"] = int(st["mergeCount"]) + 1
	var given := 0
	for other in st["units"]:
		if int(other["id"]) == int(pb["id"]):
			continue
		var d: int = abs(int(other["col"]) - int(pb["col"])) + abs(int(other["row"]) - int(pb["row"]))
		if d != 1:
			continue
		var has_src := false
		for b in other["buffs"]:
			if int(b["srcId"]) == int(pb["id"]):
				has_src = true
				break
		if has_src:
			continue
		if (other["buffs"] as Array).size() >= max_buff_stacks:
			continue
		(other["buffs"] as Array).append({"srcId": int(pb["id"]), "amount": adjacent_buff})
		other["flash"] = 1.0
		given += 1
	st["buffGiven"] = int(st["buffGiven"]) + given
	var c := cell_center(int(pb["col"]), int(pb["row"]))
	_popup(c["x"], c["y"] - 30.0, "Lv.%d" % int(pb["tier"]) + ((" +%d 邻" % given) if given > 0 else ""), "#ff7a59")
	_emit("merge", {"id": int(pb["id"]), "tier": int(pb["tier"]), "buffGiven": given, "range": tier_range(int(pb["tier"]))})
	return pb


func _try_merge(a: Variant, b: Variant) -> bool:
	if a == null or b == null or int(a["id"]) == int(b["id"]):
		return false
	var c := cell_center(int(b["col"]), int(b["row"]))
	if int(a["tier"]) != int(b["tier"]):
		_popup(c["x"], c["y"], "同级才能合成", "#ff5d5d")
		return false
	if int(a["tier"]) >= max_tier:
		_popup(c["x"], c["y"], "已是最高级", "#ff5d5d")
		return false
	_apply_merge(a, b)
	st["selectedUnitId"] = 0
	return true


func _sell_selected() -> bool:
	var u = unit_by_id(int(st["selectedUnitId"]))
	if u == null:
		return false
	var refund: float = max(1.0, round(place_cost * sell_refund * float(u["tier"])))
	st["gold"] = float(st["gold"]) + refund
	var c := cell_center(int(u["col"]), int(u["row"]))
	_remove_unit(int(u["id"]), "sell")
	_popup(c["x"], c["y"] - 20.0, "+%d" % int(refund), "#ffd76a")
	return true


# ------------------------------------------------------------------ enemies
func _spawn(spec: Dictionary) -> void:
	if bool(spec.get("spawned", false)):
		return
	spec["spawned"] = true
	var p0: Dictionary = path[0]
	(st["enemies"] as Array).append({"id": int(st["nextEnemyId"]), "x": float(p0["x"]), "y": float(p0["y"]), "hp": float(spec["hp"]), "maxHp": float(spec["hp"]), "speed": float(spec["speed"]), "reward": float(spec["reward"]), "boss": bool(spec["boss"]), "prog": 0.0, "hitFlash": 0.0, "dead": false})
	st["nextEnemyId"] = int(st["nextEnemyId"]) + 1
	st["spawned"] = int(st["spawned"]) + 1
	st["waveIndex"] = max(int(st["waveIndex"]), int(st["spawned"]))


func pos_at(prog: float) -> Dictionary:
	var d: float = max(0.0, min(total_len, prog))
	for i in range(segs.size()):
		var s: Dictionary = segs[i]
		if d <= float(s["start"]) + float(s["len"]) or i == segs.size() - 1:
			var k: float = ((d - float(s["start"])) / float(s["len"])) if float(s["len"]) > 0.0 else 0.0
			var a: Dictionary = s["a"]
			var b: Dictionary = s["b"]
			return {"x": float(a["x"]) + (float(b["x"]) - float(a["x"])) * k, "y": float(a["y"]) + (float(b["y"]) - float(a["y"])) * k}
	var last: Dictionary = path[path.size() - 1]
	return {"x": float(last["x"]), "y": float(last["y"])}


# ------------------------------------------------------------------ main loop
func update(dt: float) -> void:
	if not (dt > 0.0):
		return
	if str(st["status"]) != "playing":
		_update_popups(dt)
		return
	st["time"] = float(st["time"]) + dt
	if float(st["comboT"]) > 0.0:
		st["comboT"] = float(st["comboT"]) - dt
		if float(st["comboT"]) <= 0.0:
			st["combo"] = 0

	for spec in spawn_queue:
		if not bool(spec["spawned"]) and float(st["time"]) >= float(spec["at"]):
			_spawn(spec)

	# enemies advance
	for e in st["enemies"]:
		if bool(e["dead"]):
			continue
		e["prog"] = float(e["prog"]) + float(e["speed"]) * dt
		var p := pos_at(float(e["prog"]))
		e["x"] = p["x"]
		e["y"] = p["y"]
		if float(e["hitFlash"]) > 0.0:
			e["hitFlash"] = float(e["hitFlash"]) - dt
		if float(e["prog"]) >= total_len or float(e["x"]) <= target_x:
			e["dead"] = true
			e["leaked"] = true
			var dmg: float = leak_damage * 2.0 if bool(e["boss"]) else leak_damage
			st["baseHp"] = float(st["baseHp"]) - dmg
			st["leaks"] = int(st["leaks"]) + 1
			st["combo"] = 0
			_popup(float(e["x"]) + 20.0, float(e["y"]), "-%d" % int(dmg), "#ff5d5d")
			_emit("leak", {"id": int(e["id"]), "boss": bool(e["boss"]), "baseHp": float(st["baseHp"])})
			if float(st["baseHp"]) <= 0.0:
				st["baseHp"] = 0.0
				st["status"] = "lost"
				_emit("lose", {"reason": "base-destroyed"})

	# units attack
	for u in st["units"]:
		if float(u["flash"]) > 0.0:
			u["flash"] = max(0.0, float(u["flash"]) - dt * 3.0)
		u["cd"] = float(u["cd"]) - dt
		if float(u["cd"]) > 0.0:
			continue
		var c := cell_center(int(u["col"]), int(u["row"]))
		var rng_len := tier_range(int(u["tier"]))
		var best = null
		var best_prog := -1.0
		for e in st["enemies"]:
			if bool(e["dead"]):
				continue
			var dx: float = float(c["x"]) - float(e["x"])
			var dy: float = float(c["y"]) - float(e["y"])
			if dx * dx + dy * dy <= rng_len * rng_len and float(e["prog"]) > best_prog:
				best = e
				best_prog = float(e["prog"])
		if best == null:
			u["cd"] = 0.1
			continue
		u["cd"] = attack_interval
		var dmg2: float = unit_atk_of(u)
		best["hp"] = float(best["hp"]) - dmg2
		best["hitFlash"] = 0.12
		_emit("hit", {"unitId": int(u["id"]), "enemyId": int(best["id"]), "x": c["x"], "y": c["y"], "tx": float(best["x"]), "ty": float(best["y"]), "dmg": dmg2})
		if float(best["hp"]) <= 0.0:
			best["dead"] = true
			st["kills"] = int(st["kills"]) + 1
			u["kills"] = int(u["kills"]) + 1
			st["gold"] = float(st["gold"]) + float(best["reward"])
			st["combo"] = int(st["combo"]) + 1
			st["comboT"] = 2.2
			st["score"] = int(st["score"]) + 10 + int(round(float(best["reward"]) * 0.5))
			_popup(float(best["x"]), float(best["y"]) - 8.0, "+%d" % int(best["reward"]), "#ffd76a")
			_emit("kill", {"id": int(best["id"]), "x": float(best["x"]), "y": float(best["y"]), "reward": float(best["reward"]), "boss": bool(best["boss"])})
	# filter dead
	var alive := []
	for e in st["enemies"]:
		if not bool(e["dead"]):
			alive.append(e)
	st["enemies"] = alive

	# win condition
	var all_spawned := true
	for s2 in spawn_queue:
		if not bool(s2["spawned"]):
			all_spawned = false
			break
	if all_spawned and (st["enemies"] as Array).is_empty() and str(st["status"]) == "playing":
		st["status"] = "won"
		st["score"] = int(st["score"]) + 60 + int(round(float(st["baseHp"]) * 2.0)) + int(st["kills"]) * 2
		_emit("win", {"score": int(st["score"]), "baseHp": float(st["baseHp"])})
	_update_popups(dt)


func _update_popups(dt: float) -> void:
	for p in popups:
		p["t"] = float(p["t"]) + dt
	var keep := []
	for p in popups:
		if float(p["t"]) < float(p["life"]):
			keep.append(p)
	popups = keep


# ------------------------------------------------------------------ input
func hit_cell(x: float, y: float) -> Variant:
	if x < float(grid["x"]) or y < float(grid["y"]):
		return null
	var col := int(floor((x - float(grid["x"])) / float(grid["cell"])))
	var row := int(floor((y - float(grid["y"])) / float(grid["cell"])))
	if col < 0 or row < 0 or col >= int(grid["cols"]) or row >= int(grid["rows"]):
		return null
	return {"col": col, "row": row}


func tap(x: float, y: float) -> bool:
	if str(st["status"]) != "playing":
		return false
	var cell = hit_cell(x, y)
	if cell == null:
		st["selectedUnitId"] = 0
		return false
	var u = unit_at(int(cell["col"]), int(cell["row"]))
	if u == null:
		if int(st["selectedUnitId"]) != 0:
			st["selectedUnitId"] = 0
			return false
		if float(st["gold"]) < place_cost:
			var cc := cell_center(int(cell["col"]), int(cell["row"]))
			_popup(cc["x"], cc["y"], "金币不足", "#ff5d5d")
			return false
		st["gold"] = float(st["gold"]) - place_cost
		_place_unit(int(cell["col"]), int(cell["row"]), 1)
		return true
	if int(st["selectedUnitId"]) == 0:
		st["selectedUnitId"] = int(u["id"])
		_emit("select", {"id": int(u["id"])})
		return true
	if int(st["selectedUnitId"]) == int(u["id"]):
		return _sell_selected()
	var a = unit_by_id(int(st["selectedUnitId"]))
	return _try_merge(a, u)


# ------------------------------------------------------------------ bot
func _best_place_cell() -> Variant:
	var best = null
	var best_d := INF
	for row in range(int(grid["rows"])):
		for col in range(int(grid["cols"])):
			if unit_at(col, row) != null:
				continue
			var c := cell_center(col, row)
			var d := INF
			for s in segs:
				var a: Dictionary = s["a"]
				var b: Dictionary = s["b"]
				var min_x: float = min(float(a["x"]), float(b["x"]))
				var max_x: float = max(float(a["x"]), float(b["x"]))
				var cx: float = max(min_x, min(max_x, float(c["x"])))
				var denom: float = float(b["x"]) - float(a["x"])
				var cy: float = float(a["y"]) + (float(b["y"]) - float(a["y"])) * ((cx - float(a["x"])) / (denom if denom != 0.0 else 1.0))
				var dx: float = float(c["x"]) - cx
				var dy: float = float(c["y"]) - cy
				d = min(d, dx * dx + dy * dy)
			if d < best_d:
				best_d = d
				best = {"col": col, "row": row}
	return best


func bot(dt: float) -> void:
	## 仿真机器人：能合就合（总是正收益且腾格子）→ 有空格就放兵（挑离路径最近的格）→ 满盘卖最低级。
	bot_acc += dt
	if bot_acc < 0.18:
		return
	bot_acc = 0.0
	if str(st["status"]) != "playing":
		return
	# 1) 能合就合：从低到高找第一对同级单位
	for tier in range(1, max_tier):
		var pick := []
		for u in st["units"]:
			if int(u["tier"]) == tier:
				pick.append(u)
				if pick.size() >= 2:
					break
		if pick.size() >= 2:
			st["selectedUnitId"] = int(pick[0]["id"])
			_try_merge(pick[0], pick[1])
			return
	# 2) 有空格就放兵
	var empty_count: int = int(grid["cols"]) * int(grid["rows"]) - (st["units"] as Array).size()
	if empty_count > 0:
		if float(st["gold"]) >= place_cost:
			var cell = _best_place_cell()
			if cell != null:
				st["gold"] = float(st["gold"]) - place_cost
				_place_unit(int(cell["col"]), int(cell["row"]), 1)
		return
	# 3) 满盘兜底：卖最低级（回收资源/腾格）
	var low = null
	for u in st["units"]:
		if low == null or int(u["tier"]) < int(low["tier"]):
			low = u
	if low != null:
		st["selectedUnitId"] = int(low["id"])
		_sell_selected()


# ------------------------------------------------------------------ result
func debug() -> Dictionary:
	return {
		"status": str(st["status"]), "gold": int(round(float(st["gold"]))), "baseHp": float(st["baseHp"]), "time": snappedf(float(st["time"]), 0.1),
		"units": (st["units"] as Array).size(), "enemies": (st["enemies"] as Array).size(), "kills": int(st["kills"]), "leaks": int(st["leaks"]),
		"waves": waves.size(), "spawned": int(st["spawned"]), "totalEnemies": int(st["totalEnemies"]),
		"merges": int(st["mergeCount"]), "buffGiven": int(st["buffGiven"]), "buffRecycled": int(st["buffRecycled"]),
		"score": int(st["score"]),
	}


func result() -> Dictionary:
	var ratio: float = (float(st["baseHp"]) / base_hp_max) if base_hp_max > 0.0 else 0.0
	var stars := 0
	if str(st["status"]) == "won":
		stars = 3 if ratio >= 0.8 else (2 if ratio >= 0.5 else 1)
	return {"win": str(st["status"]) == "won", "stars": stars, "score": int(st["score"]), "kills": int(st["kills"]), "baseHp": float(st["baseHp"]), "merges": int(st["mergeCount"]), "time": float(st["time"])}


func drain_events() -> Array:
	var out := events.duplicate(true)
	events = []
	return out


func snapshot() -> Dictionary:
	var units := []
	for u in st["units"]:
		units.append({"id": int(u["id"]), "col": int(u["col"]), "row": int(u["row"]), "tier": int(u["tier"]), "buff": buff_of(u), "buffs": (u["buffs"] as Array).size(), "range": tier_range(int(u["tier"])), "flash": float(u["flash"])})
	var enemies := []
	for e in st["enemies"]:
		enemies.append({"id": int(e["id"]), "x": float(e["x"]), "y": float(e["y"]), "hp": float(e["hp"]), "maxHp": float(e["maxHp"]), "boss": bool(e["boss"]), "prog": float(e["prog"])})
	var pops := []
	for p in popups:
		pops.append({"x": float(p["x"]), "y": float(p["y"]), "text": str(p["text"]), "color": str(p["color"]), "t": float(p["t"]), "life": float(p["life"])})
	return {
		"status": str(st["status"]), "gold": float(st["gold"]), "baseHp": float(st["baseHp"]), "baseHpMax": base_hp_max, "time": float(st["time"]), "score": int(st["score"]),
		"units": units, "enemies": enemies, "popups": pops, "selectedUnitId": int(st["selectedUnitId"]),
		"grid": grid, "path": path, "placeCost": place_cost, "kills": int(st["kills"]), "leaks": int(st["leaks"]),
		"config": {"maxTier": max_tier, "baseRange": base_range, "rangeBonus": range_bonus, "adjacentBuff": adjacent_buff, "maxBuffStacks": max_buff_stacks, "leakDamage": leak_damage, "sellRefund": sell_refund},
		"totalEnemies": int(st["totalEnemies"]), "spawned": int(st["spawned"]),
		"spawnQueue": spawn_queue.size(), "mergeCount": int(st["mergeCount"]), "waveIndex": int(st["waveIndex"]),
	}


func get_status() -> String:
	return str(st["status"])
