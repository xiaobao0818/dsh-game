extends SceneTree
## godot_sim.gd — headless 逐关机器人仿真（Godot 4.8）
## Usage: Godot --headless --path <proj> --script tools/godot_sim.gd -- [--out=shots/godot-sim.json]
## Runs the pure rule classes (no scene rendering): bot clears each level; idle run checks the "do nothing" anti-example.

const GdRng = preload("res://scripts/rng.gd")
const GdMergeRule = preload("res://scripts/rules/merge_rule.gd")
const GdHookRule = preload("res://scripts/rules/hook_rule.gd")
const STEP := 1.0 / 60.0


func _init() -> void:
	var args := OS.get_cmdline_user_args()
	var out_path := ""
	for a in args:
		if a.begins_with("--out="):
			out_path = a.substr(6)
	var content: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://content.json"))
	var genre: String = str(content.get("genre", "merge"))
	var levels: Array = content.get("levels", [])
	var W: float = float(content.get("designResolution", {}).get("width", 1280))
	var H: float = float(content.get("designResolution", {}).get("height", 720))
	var seed0: int = int(content.get("config", {}).get("seed", 1))
	var rows: Array = []
	var wins := 0
	var idle_wins := 0
	var total := levels.size()
	var t0 := Time.get_ticks_msec()
	for lv in levels:
		var id: int = int(lv["id"])
		var r1 = _make_rule(genre, content, lv, seed0 + id * 7919, W, H)
		var bot_seconds := 0.0
		var max_bot := 300.0
		while str(r1.get_status()) == "playing" and bot_seconds < max_bot:
			r1.bot(STEP)
			r1.update(STEP)
			bot_seconds += STEP
		var res: Dictionary = r1.result()
		if bool(res.get("win", false)):
			wins += 1
		var dbg: Dictionary = r1.debug()

		# idle anti-example: no player input at all — must not win
		var r2 = _make_rule(genre, content, lv, seed0 + id * 7919, W, H)
		var idle_seconds := 0.0
		var max_idle := 150.0
		while str(r2.get_status()) == "playing" and idle_seconds < max_idle:
			r2.update(STEP)
			idle_seconds += STEP
		if str(r2.get_status()) == "won":
			idle_wins += 1

		rows.append({"id": id, "name": str(lv.get("name", "")), "boss": bool(lv.get("boss", false)), "status": str(r1.get_status()), "seconds": snappedf(bot_seconds, 0.1), "score": int(res.get("score", 0)), "stars": int(res.get("stars", 0)), "debug": dbg, "idleStatus": str(r2.get_status()), "idleSeconds": snappedf(idle_seconds, 0.1)})
		print("[godot_sim] L%d %s -> %s score=%d (%.1fs)" % [id, str(lv.get("name", "")), str(r1.get_status()), int(res.get("score", 0)), bot_seconds])

	var out := {
		"ok": wins == total and total > 0,
		"runtime": "godot-gdscript",
		"engine": "godot",
		"genre": genre,
		"levels": rows,
		"wins": wins,
		"total": total,
		"idleWins": idle_wins,
		"idleTotal": total,
		"seed": seed0,
		"seeds": 1,
		"botMaxSeconds": 300,
		"idleMaxSeconds": 150,
		"ms": Time.get_ticks_msec() - t0,
	}
	if out_path != "":
		var f := FileAccess.open(out_path, FileAccess.WRITE)
		if f != null:
			f.store_string(JSON.stringify(out, "\t"))
			f.close()
	print("GODOT_SIM_RESULT " + JSON.stringify({"ok": out["ok"], "wins": wins, "total": total, "idleWins": idle_wins}))
	print("GODOT_SIM_JSON_BEGIN")
	print(JSON.stringify(out))
	print("GODOT_SIM_JSON_END")
	quit(0 if out["ok"] else 1)


func _make_rule(genre: String, content: Dictionary, lv: Dictionary, seed_v: int, w: float, h: float):
	if genre == "hook":
		var r = GdHookRule.new()
		r.setup(content, lv, GdRng.new(seed_v), w, h)
		return r
	var m = GdMergeRule.new()
	m.setup(content, lv, GdRng.new(seed_v), w, h)
	return m
