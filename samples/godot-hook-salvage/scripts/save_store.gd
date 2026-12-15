extends RefCounted
## save_store.gd — versioned local save in user:// (JSON). Isolated per game slug.
## Mirrors SaveStore.ts: bad data falls back safely, old versions migrate, settings are persisted.

const VERSION := 1

var key: String
var defaults: Dictionary
var data: Dictionary
var recovered: bool = false


func _init(game_id: String, default_values: Dictionary = {}) -> void:
	var safe := game_id.replace("/", "_").replace("\\", "_").replace(":", "_").replace(" ", "_")
	key = "user://dsg_%s_v1.json" % safe
	defaults = default_values.duplicate(true)
	data = _load()


func fresh() -> Dictionary:
	var d := {
		"v": VERSION,
		"unlocked": 1,
		"stars": {},
		"best": {},
		"totalClears": 0,
		"settings": {"music": true, "sfx": true, "haptic": true, "lowfx": false},
		"flags": {},
		"playSec": 0,
	}
	for k in defaults.keys():
		d[k] = defaults[k]
	return d


func _load() -> Dictionary:
	if not FileAccess.file_exists(key):
		return fresh()
	var f := FileAccess.open(key, FileAccess.READ)
	if f == null:
		return fresh()
	var raw := f.get_as_text()
	f.close()
	var parsed: Variant = JSON.parse_string(raw)
	if typeof(parsed) != TYPE_DICTIONARY:
		recovered = true
		return fresh()
	var pd: Dictionary = parsed
	if int(pd.get("v", 0)) > VERSION:
		# future version: don't clobber — keep a backup copy and fall back to a fresh state
		recovered = true
		var bf := FileAccess.open(key + ".future", FileAccess.WRITE)
		if bf != null:
			bf.store_string(raw)
			bf.close()
		return fresh()
	return _migrate(pd)


func _migrate(old: Dictionary) -> Dictionary:
	var out := fresh()
	# shallow + nested merge: keep defaults for missing keys (settings etc.)
	for k in old.keys():
		var pv: Variant = old[k]
		if pv is Dictionary and out.get(k) is Dictionary:
			var merged: Dictionary = (out[k] as Dictionary).duplicate(true)
			for kk in (pv as Dictionary).keys():
				merged[kk] = pv[kk]
			out[k] = merged
		else:
			out[k] = pv
	out["v"] = VERSION
	if not (out.get("settings") is Dictionary):
		out["settings"] = fresh()["settings"]
	return out


func flush() -> void:
	var f := FileAccess.open(key, FileAccess.WRITE)
	if f != null:
		f.store_string(JSON.stringify(data))
		f.close()


func reset() -> void:
	data = fresh()
	flush()


func setting(section: String, key2: String, fallback: Variant = null) -> Variant:
	var s: Dictionary = data.get("settings", {})
	return s.get(key2, fallback) if section == "settings" else data.get(key2, fallback)


func get_settings() -> Dictionary:
	return data.get("settings", {})


func set_setting(k: String, v: Variant) -> void:
	if not (data.get("settings") is Dictionary):
		data["settings"] = {}
	data["settings"][k] = v
	flush()


func star_of(level_id: int) -> int:
	return int(data.get("stars", {}).get(str(level_id), 0))


func is_unlocked(level_id: int) -> bool:
	return level_id <= int(data.get("unlocked", 1))


func best_of(level_id: int) -> int:
	return int(data.get("best", {}).get(str(level_id), 0))


func complete(level_id: int, stars: int, score: int) -> void:
	if not (data.get("stars") is Dictionary):
		data["stars"] = {}
	if not (data.get("best") is Dictionary):
		data["best"] = {}
	var k := str(level_id)
	data["stars"][k] = max(int(data["stars"].get(k, 0)), stars)
	if not data["best"].has(k) or score > int(data["best"][k]):
		data["best"][k] = score
	if level_id + 1 > int(data.get("unlocked", 1)):
		data["unlocked"] = level_id + 1
	data["totalClears"] = int(data.get("totalClears", 0)) + 1
	flush()


func total_stars() -> int:
	var t := 0
	for k in (data.get("stars", {}) as Dictionary).keys():
		t += int(data["stars"][k])
	return t
