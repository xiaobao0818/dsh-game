extends Control
## app.gd — 小宝游戏引擎 · Godot 4.8 原生游戏壳（GDScript）
## 场景流：标题 → 选关 → 战斗(合成塔防 / 钩爪打捞) → 暂停 / 结算 / 设置 / 结局
## 纯 GDScript，不依赖 Cocos/HTML；与 native-content 产出的 content.json 共用内容/规则。

const U = preload("res://scripts/gd_util.gd")
const GdRng = preload("res://scripts/rng.gd")
const GdSaveStore = preload("res://scripts/save_store.gd")
const GdMergeRule = preload("res://scripts/rules/merge_rule.gd")
const GdHookRule = preload("res://scripts/rules/hook_rule.gd")
const GdMergeView = preload("res://scripts/views/merge_view.gd")
const GdHookView = preload("res://scripts/views/hook_view.gd")

const STEP := 1.0 / 60.0

var content: Dictionary = {}
var W: float = 1280.0
var H: float = 720.0
var portrait := false
var pal: Dictionary = {}
var font: Font
var font_bold: Font
var save
var rule = null
var view = null
var level_id := 0
var level: Dictionary = {}
var last_result: Dictionary = {}

var scene := "title"
var paused := false
var finishing := 0.0
var time := 0.0
var scene_t := 0.0
var acc := 0.0
var auto_mode := false
var spawn_seed := 0
var fps := 60.0
var fps_acc := 0.0
var fps_frames := 0
var buttons: Array = []
var press_pos := Vector2.ZERO
var press_active := false

# CLI / screenshot support (used by tools/godot_smoke or evidence capture)
var shot_path := ""
var shot_after := 0.9
var shot_timer := 0.0
var shot_taken := false
var cli_level := 0
var cli_scene := ""
var warmup := 0.0
var _rand_particles: Array = []
var _sfx_cache: Dictionary = {}
var _music_player: AudioStreamPlayer
var _sfx_player: AudioStreamPlayer


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_STOP
	set_process(true)
	content = JSON.parse_string(FileAccess.get_file_as_string("res://content.json"))
	if not (content is Dictionary):
		content = {}
	W = float(content.get("designResolution", {}).get("width", 1280))
	H = float(content.get("designResolution", {}).get("height", 720))
	portrait = str(content.get("orientation", "landscape")) == "portrait"
	pal = content.get("theme", {}).get("palette", {})
	font = U.make_font(false)
	font_bold = U.make_font(true)
	save = GdSaveStore.new(str(content.get("slug", content.get("gameId", "game"))), content.get("saveDefaults", {}))
	_make_particles()
	_setup_audio()
	_parse_cli()
	if cli_scene != "":
		show_screen(cli_scene)
	if cli_level > 0:
		start_level(cli_level)
		if warmup > 0.0 and rule != null:
			_warmup(warmup)
	elif cli_scene == "":
		show_screen("title")


func _make_particles() -> void:
	_rand_particles = []
	for i in range(46):
		_rand_particles.append({"x": fmod(float(i) * 173.3 + 13.0, 1.0), "y": fmod(float(i) * 97.1 + 7.0, 1.0), "r": 0.8 + float(i % 4) * 0.6, "p": float(i) * 0.7, "a": 0.18 + 0.22 * float((i * 7) % 5) / 4.0})


func _warmup(seconds: float) -> void:
	## advance the rule without rendering (for deterministic evidence captures / smoke tests)
	var steps: int = int(seconds / STEP)
	for i in range(steps):
		if auto_mode:
			rule.bot(STEP)
		rule.update(STEP)
		if str(rule.get_status()) != "playing":
			break
	var evs: Array = rule.drain_events()
	if view != null:
		view.on_events(evs)
	acc = 0.0
	finishing = 0.0


func _parse_cli() -> void:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--shot="):
			shot_path = a.substr(7)
		elif a.begins_with("--shot-after="):
			shot_after = float(a.substr(13))
		elif a.begins_with("--level="):
			cli_level = int(a.substr(8))
		elif a.begins_with("--scene="):
			cli_scene = a.substr(8)
		elif a == "--auto":
			auto_mode = true
		elif a.begins_with("--warmup="):
			warmup = float(a.substr(9))
		elif a.begins_with("--seed="):
			spawn_seed = int(a.substr(7))
	if shot_path != "":
		print("[godot_shot] target=", shot_path, " after=", shot_after, " level=", cli_level, " auto=", auto_mode)


# ------------------------------------------------------------------ audio (tiny procedural synth)
func _setup_audio() -> void:
	_music_player = AudioStreamPlayer.new()
	_music_player.volume_db = -18.0
	add_child(_music_player)
	_sfx_player = AudioStreamPlayer.new()
	_sfx_player.volume_db = -10.0
	add_child(_sfx_player)
	for name in ["click", "hit", "win", "lose"]:
		_sfx_cache[name] = _make_tone(_tone_for(name), 0.11 if name == "click" else 0.22, 0.35 if name == "click" else 0.5)
	_music_player.stream = _make_music_loop()
	_apply_audio_settings()


func _tone_for(name: String) -> float:
	if name == "win":
		return 880.0
	if name == "lose":
		return 196.0
	if name == "hit":
		return 520.0
	return 660.0


func _make_tone(freq: float, dur: float, vol: float) -> AudioStreamWAV:
	var rate := 22050
	var n := int(rate * dur)
	var data := PackedByteArray()
	data.resize(n * 2)
	for i in range(n):
		var k: float = float(i) / float(n)
		var env: float = min(1.0, float(i) / (rate * 0.008)) * (1.0 - k) * (1.0 - k)
		var s: float = sin(TAU * freq * float(i) / float(rate)) * env * vol
		var v := int(clampf(s, -1.0, 1.0) * 32767.0)
		data[i * 2] = v & 0xFF
		data[i * 2 + 1] = (v >> 8) & 0xFF
	var w := AudioStreamWAV.new()
	w.format = AudioStreamWAV.FORMAT_16_BITS
	w.mix_rate = rate
	w.stereo = false
	w.data = data
	return w


func _make_music_loop() -> AudioStreamWAV:
	# a 4-second gentle arpeggio derived from the theme's music metadata (if any)
	var rate := 16000
	var m: Dictionary = content.get("theme", {}).get("music", {})
	var root_note: int = int(m.get("root", -9))
	var scale: Array = m.get("scale", [0, 2, 4, 7, 9])
	var tempo: float = float(m.get("tempo", 84))
	var beat: float = 60.0 / max(40.0, tempo)
	var seq := [0, 2, 4, 1, 3, 2, 4, 0]
	var total: float = beat * 2.0 * float(seq.size())
	var n := int(rate * total)
	var data := PackedByteArray()
	data.resize(n * 2)
	var base_hz: float = 440.0 * pow(2.0, (root_note + 12.0) / 12.0)
	for i in range(n):
		var tt: float = float(i) / float(rate)
		var idx: int = int(tt / (beat * 2.0)) % seq.size()
		var k: float = fmod(tt, beat * 2.0) / (beat * 2.0)
		var semitone: float = float(scale[int(seq[idx]) % scale.size()])
		var hz: float = base_hz * pow(2.0, semitone / 12.0)
		var env: float = min(1.0, k * 12.0) * (1.0 - k) * 0.6
		var s: float = (sin(TAU * hz * tt) * 0.5 + sin(TAU * hz * 2.0 * tt) * 0.16) * env * 0.5
		var v := int(clampf(s, -1.0, 1.0) * 32767.0)
		data[i * 2] = v & 0xFF
		data[i * 2 + 1] = (v >> 8) & 0xFF
	var w := AudioStreamWAV.new()
	w.format = AudioStreamWAV.FORMAT_16_BITS
	w.mix_rate = rate
	w.stereo = false
	w.data = data
	w.loop_mode = AudioStreamWAV.LOOP_FORWARD
	w.loop_begin = 0
	w.loop_end = n
	return w


func _apply_audio_settings() -> void:
	var s: Dictionary = save.get_settings()
	var mus: bool = bool(s.get("music", true))
	var sfx: bool = bool(s.get("sfx", true))
	if _music_player != null:
		if mus:
			if not _music_player.playing:
				_music_player.play()
		else:
			_music_player.stop()
	_sfx_player.volume_db = -10.0 if sfx else -80.0


func _sfx(name: String) -> void:
	if _sfx_player == null or not bool(save.get_settings().get("sfx", true)):
		return
	if _sfx_cache.has(name):
		_sfx_player.stream = _sfx_cache[name]
		_sfx_player.play()


func _sfx_from_events(events: Array) -> void:
	for ev in events:
		var t := str(ev.get("type", ""))
		if t == "kill" or t == "grab" or t == "boost":
			_sfx("hit")
		elif t == "place" or t == "collect" or t == "fire" or t == "stamina":
			_sfx("click")
		elif t == "merge":
			_sfx("win")
		elif t == "leak" or t == "lose":
			_sfx("lose")
		elif t == "win":
			_sfx("win")


# ------------------------------------------------------------------ flow
func show_screen(name: String) -> void:
	scene = name
	scene_t = 0.0
	paused = false
	if name == "title":
		finishing = 0.0


func start_level(id: int) -> bool:
	var lv: Dictionary = {}
	for l in content.get("levels", []):
		if int(l["id"]) == id:
			lv = l
			break
	if lv.is_empty():
		return false
	level = lv
	level_id = id
	finishing = 0.0
	paused = false
	acc = 0.0
	last_result = {}
	var seed_v: int = int(content.get("config", {}).get("seed", 1)) + id * 7919 + spawn_seed
	if str(content.get("genre", "merge")) == "hook":
		rule = GdHookRule.new()
		view = GdHookView.new()
	else:
		rule = GdMergeRule.new()
		view = GdMergeView.new()
	rule.setup(content, lv, GdRng.new(seed_v), W, H)
	view.init_view(pal, W, H)
	scene = "play"
	scene_t = 0.0
	return true


func pause_game(on: bool) -> void:
	if on:
		if scene != "play":
			return
		paused = true
		scene = "pause"
	elif scene == "pause":
		paused = false
		scene = "play"


func finish_level() -> void:
	if rule == null:
		return
	var res: Dictionary = rule.result()
	last_result = res
	if bool(res.get("win", false)):
		save.complete(level_id, int(res.get("stars", 0)), int(res.get("score", 0)))
	var total: int = content.get("levels", []).size()
	if bool(res.get("win", false)) and level_id >= total:
		show_screen("ending")
	else:
		show_screen("result")


func next_level_id() -> int:
	return clampi(level_id + 1, 1, max(1, content.get("levels", []).size()))


func _on_action(action: String, arg: Variant = null) -> void:
	_sfx("click")
	match action:
		"start":
			start_level(int(arg))
		"levels":
			show_screen("levels")
		"settings":
			show_screen("settings")
		"title":
			show_screen("title")
		"resume":
			pause_game(false)
		"pause":
			pause_game(true)
		"retry":
			start_level(level_id)
		"next":
			start_level(next_level_id())
		"ending":
			show_screen("ending")
		"restart":
			start_level(1)
		"clear_save":
			save.reset()
			_apply_audio_settings()
			show_screen("title")
		"toggle_music":
			var cur: bool = bool(save.get_settings().get("music", true))
			save.set_setting("music", not cur)
			_apply_audio_settings()
		"toggle_sfx":
			var cur2: bool = bool(save.get_settings().get("sfx", true))
			save.set_setting("sfx", not cur2)
			if not cur2:
				_sfx("click")
		"toggle_haptic":
			save.set_setting("haptic", not bool(save.get_settings().get("haptic", true)))
		"toggle_lowfx":
			save.set_setting("lowfx", not bool(save.get_settings().get("lowfx", false)))


func _on_release(pos: Vector2) -> void:
	# buttons are rebuilt in _draw; hit test in reverse order (topmost last-drawn first)
	for i in range(buttons.size() - 1, -1, -1):
		var b: Dictionary = buttons[i]
		if (b["rect"] as Rect2).has_point(pos):
			_on_action(str(b["action"]), b.get("arg"))
			return
	if scene == "play" and not paused and rule != null:
		var d: Vector2 = pos - press_pos
		if str(content.get("genre", "merge")) == "hook" and absf(d.y) > 40.0 and absf(d.y) > absf(d.x) * 1.2:
			rule.swipe(d.x, d.y)
		else:
			rule.tap(pos.x, pos.y)


func _gui_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		if event.pressed:
			press_pos = event.position
			press_active = true
		elif press_active:
			press_active = false
			_on_release(event.position)
	elif event is InputEventMouseMotion and press_active:
		pass


func _unhandled_key_input(event: InputEvent) -> void:
	if not (event is InputEventKey and event.pressed and not event.echo):
		return
	var k: int = event.keycode
	if k == KEY_ESCAPE or k == KEY_P:
		if scene == "play":
			pause_game(true)
		elif scene == "pause":
			pause_game(false)
	elif k == KEY_ENTER or k == KEY_SPACE:
		if scene == "title":
			start_level(clampi(int(save.data.get("unlocked", 1)), 1, content.get("levels", []).size()))
		elif scene == "result" and bool(last_result.get("win", false)):
			start_level(next_level_id())


# ------------------------------------------------------------------ main loop
func _process(delta: float) -> void:
	time += delta
	scene_t += delta
	fps_acc += delta
	fps_frames += 1
	if fps_acc >= 0.5:
		fps = float(fps_frames) / fps_acc
		fps_acc = 0.0
		fps_frames = 0

	if scene == "play" and not paused and rule != null:
		acc += delta
		var guard := 0
		while acc >= STEP and guard < 4:
			if auto_mode and bool(save.get_settings().get("lowfx", false)) == false:
				rule.bot(STEP)
			rule.update(STEP)
			acc -= STEP
			guard += 1
		if guard >= 4:
			acc = 0.0
		if view != null:
			view.tick(delta)
		var evs: Array = rule.drain_events()
		if view != null:
			view.on_events(evs)
		_sfx_from_events(evs)
		if str(rule.get_status()) != "playing":
			if finishing <= 0.0:
				finishing = 0.0001
			finishing += delta
			if finishing > 1.15:
				finishing = 0.0
				finish_level()
	elif scene == "pause" or scene == "result":
		if view != null:
			view.tick(0.0)

	queue_redraw()

	if shot_path != "" and not shot_taken:
		shot_timer += delta
		if shot_timer >= shot_after:
			shot_taken = true
			_take_shot()


func _take_shot() -> void:
	await RenderingServer.frame_post_draw
	var img := get_viewport().get_texture().get_image()
	if img != null:
		var err := img.save_png(shot_path)
		print("[godot_shot] saved=", shot_path, " err=", err, " state=", scene, " level=", level_id, " fps=", snappedf(fps, 0.1))
		if rule != null:
			var dbg = rule.debug()
			print("[godot_state] ", JSON.stringify(dbg))
	get_tree().quit()


# ------------------------------------------------------------------ drawing helpers
func _c(key: String, fallback: String, alpha: float = 1.0) -> Color:
	return U.col(pal.get(key, fallback), alpha)


func _draw_stars(offset: int = 0) -> void:
	for i in range(_rand_particles.size()):
		var p: Dictionary = _rand_particles[i]
		var x: float = fmod(float(p["x"]) * W + float(offset) * 37.0, W)
		var y: float = fmod(float(p["y"]) * H * 0.9, H * 0.9)
		var tw: float = 0.55 + 0.45 * sin(time * 1.1 + float(p["p"]))
		draw_circle(Vector2(x, y), float(p["r"]), Color(1.0, 0.96, 0.86, float(p["a"]) * tw))


func _draw_ambient_bg(seed_shift: float = 0.0) -> void:
	var sky: Array = pal.get("sky", ["#101426", "#2a1633"])
	var c0: Color = U.col(sky[0]) if sky is Array and sky.size() > 0 else U.col("#101426")
	var c1: Color = U.col(sky[1]) if sky is Array and sky.size() > 1 else U.col("#2a1633")
	var top: Color = U.mix(c1, U.col("#050812"), 0.70)
	var bottom: Color = U.mix(c0, U.col("#050812"), 0.84)
	U.draw_gradient(self, Rect2(0, 0, W, H), top, bottom)
	# big soft light orbs
	U.draw_soft_circle(self, Vector2(W * 0.22 + sin(time * 0.15 + seed_shift) * 20.0, H * 0.20), min(W, H) * 0.42, U.with_alpha(_c("accent", "#ffcf5c"), 0.075), 5)
	U.draw_soft_circle(self, Vector2(W * 0.82, H * 0.42 + cos(time * 0.12) * 14.0), min(W, H) * 0.46, U.with_alpha(_c("accent2", "#ff7a59"), 0.075), 5)
	_draw_stars(int(seed_shift) + 1)
	# faint horizon lines
	for i in range(4):
		var ly: float = H * (0.62 + float(i) * 0.10)
		draw_line(Vector2(0, ly), Vector2(W, ly), U.with_alpha(U.col("#ffffff"), 0.035), 1.0)
	# vignette-ish top/bottom bands
	U.draw_gradient(self, Rect2(0, H - 180.0, W, 180.0), Color(0, 0, 0, 0), Color(0.0, 0.0, 0.02, 0.55))


func _brand_row() -> void:
	# emblem: small gold ring + star
	var ex := 40.0
	var ey := 40.0
	U.draw_ring(self, Vector2(ex, ey), 15.0, U.with_alpha(_c("accent", "#ffcf5c"), 0.95), 2.0)
	U.draw_ring(self, Vector2(ex, ey), 8.0, U.with_alpha(_c("accent", "#ffcf5c"), 0.6), 1.4)
	U.draw_diamond(self, Vector2(ex, ey), 4.0, _c("accent", "#ffcf5c"))
	U.draw_text(self, font_bold, "XIAOBAO GAME ENGINE", Vector2(ex + 26.0, ey - 14.0), 13, U.col("#f2e9d6"))
	U.draw_text(self, font, "GODOT 4.8 · GDSCRIPT RUNTIME", Vector2(ex + 26.0, ey + 5.0), 10, U.with_alpha(U.col("#f2e9d6"), 0.55))


func _chip(text: String, x: float, y: float, color: Color, align_right: bool = false) -> void:
	var tw: float = U.text_width(font_bold, text, 12)
	var w: float = tw + 26.0
	var rx: float = x - w if align_right else x
	U.draw_round_rect(self, Rect2(rx, y, w, 28.0), U.with_alpha(color, 0.11), 14, U.with_alpha(color, 0.45), 1)
	U.draw_text_c(self, font_bold, text, rx + w * 0.5, y + 14.0, 12, color)


func _btn(rect: Rect2, label: String, action: String, arg: Variant = null, style: String = "ghost", size: int = 22) -> void:
	var hovered: bool = rect.has_point(get_local_mouse_position())
	var fill: Color
	var border: Color
	var txt: Color
	if style == "accent":
		fill = _c("accent", "#ffcf5c") if not hovered else U.mix(_c("accent", "#ffcf5c"), U.col("#ffffff"), 0.16)
		border = U.with_alpha(U.col("#ffffff"), 0.45)
		txt = U.col("#1a1206")
	elif style == "danger":
		fill = U.with_alpha(U.col("#ff5d5d"), 0.22 if not hovered else 0.34)
		border = U.with_alpha(U.col("#ff8a8a"), 0.6)
		txt = U.col("#ffd6d6")
	elif style == "primary2":
		fill = U.with_alpha(_c("accent2", "#8f7bff"), 0.30)
		border = U.with_alpha(_c("accent2", "#8f7bff"), 0.7)
		txt = U.col("#ffffff")
	else:
		fill = U.with_alpha(U.col("#ffffff"), 0.085 if not hovered else 0.15)
		border = U.with_alpha(U.col("#ffffff"), 0.24)
		txt = U.col("#f6f2e8")
	U.draw_round_rect(self, rect, fill, 16, border, 1, Color(0, 0, 0, 0.28), 8)
	U.draw_text_c(self, font_bold, label, rect.position.x + rect.size.x * 0.5, rect.position.y + rect.size.y * 0.5 + 1.0, size, txt)
	buttons.append({"rect": rect, "action": action, "arg": arg})


func _back_button(action: String = "title") -> void:
	_btn(Rect2(18, 26, 58, 54), "‹", action, null, "ghost", 30)


# ------------------------------------------------------------------ title
func _draw_title() -> void:
	_draw_ambient_bg(0.0)
	_brand_row()
	# top-right status
	var n: int = content.get("levels", []).size()
	_chip("★ %d / %d" % [save.total_stars(), n * 3], W - 24.0, 28.0, _c("accent", "#ffcf5c"), true)
	# ornament: big eclipse ring behind title
	var cx := W * 0.5
	var cy: float = H * (0.30 if portrait else 0.34)
	var rr: float = min(W, H) * (0.19 if portrait else 0.24)
	U.draw_soft_circle(self, Vector2(cx, cy), rr * 2.2, U.with_alpha(_c("accent", "#ffcf5c"), 0.08), 5)
	U.draw_ring(self, Vector2(cx, cy), rr, U.with_alpha(_c("accent", "#ffcf5c"), 0.30), 1.5)
	U.draw_ring(self, Vector2(cx, cy), rr * 0.74, U.with_alpha(U.col("#ffffff"), 0.12), 1.0)
	for i in range(24):
		var a: float = TAU * float(i) / 24.0 + time * 0.05
		var p1 := Vector2(cx + cos(a) * rr * 1.08, cy + sin(a) * rr * 1.08)
		var p2 := Vector2(cx + cos(a) * rr * 1.14, cy + sin(a) * rr * 1.14)
		draw_line(p1, p2, U.with_alpha(_c("accent", "#ffcf5c"), 0.30), 1.5)
	U.draw_diamond(self, Vector2(cx, cy), rr * 0.18, U.with_alpha(_c("accent", "#ffcf5c"), 0.9))
	U.draw_ring(self, Vector2(cx, cy), rr * 0.30, U.with_alpha(_c("accent", "#ffcf5c"), 0.6), 2.0)

	var title_size: int = 58 if portrait else 78
	var ty: float = H * (0.41 if portrait else 0.17)
	# title (with subtle dark shadow to survive busy bg)
	U.draw_text_c(self, font_bold, str(content.get("title", "游戏")), cx, ty + 2.0, title_size, Color(0, 0, 0, 0.5))
	U.draw_text_c(self, font_bold, str(content.get("title", "游戏")), cx, ty, title_size, U.mix(_c("accent", "#ffcf5c"), U.col("#ffffff"), 0.22))
	var tag: String = str(content.get("tagline", ""))
	var tw: float = min(W - 100.0, 580.0 if portrait else 760.0)
	var tag_y: float = ty + float(title_size) * 0.68 + 22.0
	var wrapped: Array = U.wrap_text(font, tag, 19, tw)
	for i in range(wrapped.size()):
		U.draw_text_c(self, font, str(wrapped[i]), cx, tag_y + float(i) * 30.0, 19, U.with_alpha(U.col("#f1ede2"), 0.86))
	var after_tag: float = tag_y + float(wrapped.size()) * 30.0

	var next_id: int = clampi(int(save.data.get("unlocked", 1)), 1, n)
	var has_clears: bool = int(save.data.get("totalClears", 0)) > 0
	var bw: float = min(470.0, W - 80.0)
	var bh: float = 78.0
	var by: float = H * (0.635 if portrait else 0.58)
	_btn(Rect2((W - bw) * 0.5, by, bw, bh), ("继续游戏 · 第 %d 关" % next_id) if has_clears else "开始游戏", "start", next_id, "accent", 26)
	var sw: float = min(210.0, (bw - 16.0) * 0.5)
	var sy: float = by + bh + 14.0
	_btn(Rect2((W - bw) * 0.5, sy, sw, 50.0), "选择关卡", "levels", null, "ghost", 19)
	_btn(Rect2((W - bw) * 0.5 + sw + 16.0, sy, sw, 50.0), "设置", "settings", null, "ghost", 19)
	var goal: String = str(content.get("help", {}).get("goal", ""))
	var gy: float = sy + 68.0
	var glines: Array = U.wrap_text(font, "目标 · " + goal, 15, min(W - 80.0, 620.0))
	for i in range(min(2, glines.size())):
		U.draw_text_c(self, font, str(glines[i]), cx, gy + float(i) * 24.0, 15, U.with_alpha(U.col("#ffffff"), 0.62))
	# footer
	U.draw_text(self, font, "Godot 4.8 · GDScript · 触控 / 鼠标 · 本地存档", Vector2(26, H - 36), 12, U.with_alpha(U.col("#ffffff"), 0.38))
	U.draw_text(self, font, "题材 · %s  /  %d 关" % [str(content.get("theme", {}).get("name", "")), n], Vector2(W - 26, H - 36), 12, U.with_alpha(U.col("#ffffff"), 0.38), HORIZONTAL_ALIGNMENT_RIGHT)


# ------------------------------------------------------------------ levels
func _draw_levels() -> void:
	_draw_ambient_bg(2.0)
	_back_button("title")
	var cx := W * 0.5
	U.draw_text_c(self, font_bold, "选择关卡", cx, 56.0, 34 if portrait else 36, U.col("#fff7e6"))
	U.draw_text(self, font, "★ %d / %d" % [save.total_stars(), content.get("levels", []).size() * 3], Vector2(W - 24, 44), 17, _c("accent", "#ffcf5c"), HORIZONTAL_ALIGNMENT_RIGHT)
	var levels: Array = content.get("levels", [])
	var cols: int = 4 if portrait else 8
	var n: int = levels.size()
	var stride: float = min(124.0, (W - 80.0) / float(cols))
	var card: float = stride - 14.0
	var grid_w: float = float(cols) * stride
	var start_x: float = (W - grid_w) * 0.5 + stride * 0.5
	var start_y: float = 176.0 if portrait else 154.0
	for i in range(n):
		var lv: Dictionary = levels[i]
		var col: int = i % cols
		var row: int = i / cols
		var ccx: float = start_x + float(col) * stride
		var ccy: float = start_y + float(row) * (stride + 16.0)
		var r := Rect2(ccx - card * 0.5, ccy - card * 0.5, card, card)
		var unlocked: bool = save.is_unlocked(int(lv["id"]))
		var stars: int = save.star_of(int(lv["id"]))
		var boss: bool = bool(lv.get("boss", false))
		var fill: Color = U.with_alpha(U.col("#ffffff"), 0.075)
		var border: Color = U.with_alpha(U.col("#ffffff"), 0.14)
		if unlocked:
			if boss:
				fill = U.with_alpha(_c("enemy2", "#6f2436"), 0.55)
			if stars > 0:
				border = U.with_alpha(_c("accent", "#ffcf5c"), 0.75)
			else:
				border = U.with_alpha(U.col("#ffffff"), 0.22)
		else:
			fill = U.col("#0a0d16", 0.55)
			border = U.with_alpha(U.col("#ffffff"), 0.07)
		var hovered: bool = unlocked and r.has_point(get_local_mouse_position())
		if hovered:
			fill = U.mix(fill, U.col("#ffffff"), 0.06)
		U.draw_round_rect(self, r, fill, 16, border, 2 if unlocked else 1, Color(0, 0, 0, 0.25), 8)
		if unlocked:
			U.draw_text_c(self, font_bold, str(int(lv["id"])), ccx, ccy - 12.0, 27, U.col("#ffffff"))
			U.draw_text_c(self, font, ("★".repeat(stars) + "☆".repeat(3 - stars)) if stars > 0 else "未通关", ccx, ccy + 24.0, 14, _c("accent", "#ffcf5c") if stars > 0 else U.with_alpha(U.col("#ffffff"), 0.45))
			if boss:
				U.draw_text_c(self, font_bold, "BOSS", ccx + card * 0.5 - 22.0, ccy - card * 0.5 + 15.0, 10, U.col("#ffb0b0"))
			buttons.append({"rect": r, "action": "start", "arg": int(lv["id"])})
		else:
			U.draw_text_c(self, font, "锁", ccx, ccy - 8.0, 24, U.with_alpha(U.col("#ffffff"), 0.24))
			U.draw_text_c(self, font, "未解锁", ccx, ccy + 24.0, 13, U.with_alpha(U.col("#ffffff"), 0.26))
	U.draw_text_c(self, font, "点击已解锁关卡开始 · 通关解锁下一关", cx, H - 46.0, 14, U.with_alpha(U.col("#ffffff"), 0.52))


# ------------------------------------------------------------------ play (HUD)
func _draw_hud(s: Dictionary) -> void:
	var lv: Dictionary = level
	U.draw_gradient(self, Rect2(0, 0, W, 86.0), Color(0.03, 0.05, 0.08, 0.94), Color(0.03, 0.05, 0.08, 0.70))
	draw_line(Vector2(0, 86), Vector2(W, 86), U.with_alpha(_c("accent", "#ffcf5c"), 0.26), 1.0)
	var lv_name: String = str(lv.get("name", ""))
	var lv_title: String = lv_name if lv_name.begins_with("第") else ("第 %d 关 · %s" % [level_id, lv_name])
	U.draw_text(self, font_bold, lv_title, Vector2(22, 16), 20, U.col("#fff8e8"))
	if str(content.get("genre", "merge")) == "hook":
		U.draw_text(self, font, "时间 %s · 体力 %d/%d%s" % [U.fmt_time(float(s.get("time", 0.0))), int(s.get("stamina", 0)), int(s.get("staminaMax", 3)), (" · 抓住 " + str(s["item"]["name"])) if s["item"] != null else ""], Vector2(22, 48), 15, U.with_alpha(U.col("#f1ede2"), 0.80))
		U.draw_text(self, font_bold, "得分 %d / %d" % [int(round(float(s.get("score", 0.0)))), int(s.get("quota", 0))], Vector2(W - 86.0, 24), 19, _c("accent", "#ffcf5c"), HORIZONTAL_ALIGNMENT_RIGHT)
		var ratio: float = clampf(float(s.get("score", 0.0)) / max(1.0, float(s.get("quota", 0.0))), 0.0, 1.0)
		_draw_bar(Rect2(20, 92, W - 40, 10), ratio, _c("ok", "#62d68f"), _c("accent", "#ffcf5c"))
	else:
		U.draw_text(self, font, "山门 %d/%d · 波次 %d/%d · 击杀 %d" % [int(max(0.0, round(float(s.get("baseHp", 0.0))))), int(s.get("baseHpMax", 0)), int(s.get("spawned", 0)), int(s.get("totalEnemies", 0)), int(s.get("kills", 0))], Vector2(22, 48), 15, U.with_alpha(U.col("#f1ede2"), 0.80))
		U.draw_text(self, font_bold, "金币 %d" % int(round(float(s.get("gold", 0.0)))), Vector2(W - 86.0, 24), 19, _c("accent", "#ffcf5c"), HORIZONTAL_ALIGNMENT_RIGHT)
		var ratio2: float = clampf(float(s.get("baseHp", 0.0)) / max(1.0, float(s.get("baseHpMax", 1.0))), 0.0, 1.0)
		_draw_bar(Rect2(20, 92, W - 40, 10), ratio2, _c("ok", "#62d68f"), _c("danger", "#ff5d5d"))
	# pause button
	_btn(Rect2(W - 64.0, 18.0, 46.0, 48.0), "Ⅱ", "pause", null, "ghost", 20)
	# hints
	var hint: String = ""
	if str(content.get("genre", "merge")) == "hook":
		hint = "点击发射钩爪 · 再点提前收回 · 回收时下滑加速（消耗 1 体力）"
	else:
		var sel = null
		for u in s.get("units", []):
			if int(u["id"]) == int(s.get("selectedUnitId", 0)):
				sel = u
				break
		if sel != null:
			hint = "已选 Lv.%d（范围 %d，增益 +%d%%）· 点同级合成 / 再点出售" % [int(sel["tier"]), int(sel["range"]), int(round(float(sel["buff"]) * 100.0))]
		else:
			hint = "点空格放兵 · 点两个同级单位合成 · 再点已选单位出售"
	var hlines: Array = U.wrap_text(font, hint, 14, W - 44.0)
	for i in range(hlines.size()):
		U.draw_text(self, font, str(hlines[i]), Vector2(22, H - 34.0 - float(hlines.size() - 1 - i) * 20.0), 14, U.with_alpha(U.col("#ffffff"), 0.72))
	if finishing > 0.0:
		var a: float = clampf(finishing / 0.32, 0.0, 1.0)
		U.draw_text_c(self, font_bold, "胜利" if str(rule.get_status()) == "won" else "失败", W * 0.5, H * 0.5, 46, U.with_alpha(U.col("#fff2cc") if str(rule.get_status()) == "won" else U.col("#ffb0b0"), a))


func _draw_bar(r: Rect2, ratio: float, c1: Color, c2: Color) -> void:
	U.draw_round_rect(self, r, Color(0, 0, 0, 0.55), int(r.size.y * 0.5), U.with_alpha(U.col("#ffffff"), 0.08), 1)
	var ww: float = max(0.0, r.size.x * clampf(ratio, 0.0, 1.0))
	if ww > 2.0:
		U.draw_round_rect(self, Rect2(r.position.x, r.position.y, ww, r.size.y), U.mix(c1, c2, 1.0 - clampf(ratio, 0.0, 1.0)), int(r.size.y * 0.5), U.with_alpha(U.col("#ffffff"), 0.2), 1)


# ------------------------------------------------------------------ pause overlay
func _draw_pause() -> void:
	draw_rect(Rect2(0, 0, W, H), Color(0.01, 0.02, 0.04, 0.72))
	var pw: float = min(540.0, W * 0.74)
	var ph: float = 500.0
	var px: float = (W - pw) * 0.5
	var py: float = (H - ph) * 0.5 - 10.0
	U.draw_round_rect(self, Rect2(px, py, pw, ph), U.mix(U.col("#0c1120"), U.col("#1b1430"), 0.35), 26, U.with_alpha(_c("accent", "#ffcf5c"), 0.30), 2, Color(0, 0, 0, 0.55), 30)
	U.draw_text_c(self, font_bold, "已暂停", W * 0.5, py + 54.0, 34, U.col("#fff7e6"))
	U.draw_text_c(self, font, str(level.get("name", "")), W * 0.5, py + 92.0, 15, U.with_alpha(U.col("#ffffff"), 0.55))
	var bw: float = pw * 0.70
	var bx: float = (W - bw) * 0.5
	_btn(Rect2(bx, py + 124.0, bw, 60.0), "继续游戏", "resume", null, "accent", 24)
	_btn(Rect2(bx, py + 198.0, bw, 52.0), "重开本关", "retry", null, "ghost", 21)
	_btn(Rect2(bx, py + 262.0, bw, 48.0), "返回选关", "levels", null, "ghost", 19)
	var s: Dictionary = save.get_settings()
	var tw: float = (bw - 14.0) * 0.5
	_btn(Rect2(bx, py + 334.0, tw, 46.0), "音乐 · " + ("开" if bool(s.get("music", true)) else "关"), "toggle_music", null, "ghost", 17)
	_btn(Rect2(bx + tw + 14.0, py + 334.0, tw, 46.0), "音效 · " + ("开" if bool(s.get("sfx", true)) else "关"), "toggle_sfx", null, "ghost", 17)
	U.draw_text_c(self, font, "Esc / P 可继续", W * 0.5, py + ph - 26.0, 13, U.with_alpha(U.col("#ffffff"), 0.38))


# ------------------------------------------------------------------ result overlay
func _draw_result() -> void:
	draw_rect(Rect2(0, 0, W, H), Color(0.01, 0.02, 0.04, 0.78))
	var res: Dictionary = last_result
	var win: bool = bool(res.get("win", false))
	var pw: float = min(600.0, W * 0.80)
	var ph: float = 470.0
	var px: float = (W - pw) * 0.5
	var py: float = (H - ph) * 0.5 - 8.0
	U.draw_round_rect(self, Rect2(px, py, pw, ph), U.mix(U.col("#0c1120"), U.col("#24182c"), 0.4), 28, U.with_alpha(_c("accent", "#ffcf5c") if win else U.col("#ff5d5d"), 0.42), 2, Color(0, 0, 0, 0.55), 30)
	if win:
		U.draw_soft_circle(self, Vector2(W * 0.5, py + 86.0), 120.0, U.with_alpha(_c("accent", "#ffcf5c"), 0.12), 4)
	U.draw_text_c(self, font_bold, "通关！" if win else "再战一次", W * 0.5, py + 68.0, 46, _c("accent", "#ffcf5c") if win else U.col("#ff9a9a"))
	U.draw_text_c(self, font, "第 %d 关 · 得分 %d" % [level_id, int(res.get("score", 0))], W * 0.5, py + 120.0, 18, U.with_alpha(U.col("#ffffff"), 0.68))
	var stars: int = int(res.get("stars", 0)) if win else 0
	var star_cy: float = py + 168.0
	for i in range(3):
		var col: Color = _c("accent", "#ffcf5c") if i < stars else U.with_alpha(U.col("#ffffff"), 0.18)
		U.draw_text_c(self, font_bold, "★" if i < stars else "☆", W * 0.5 - 52.0 + float(i) * 52.0, star_cy, 40, col)
	var detail: String = ""
	if str(content.get("genre", "merge")) == "hook":
		detail = "打捞 %d 件 · 最佳一钩 %d · 用时 %.1fs" % [int(res.get("hauled", 0)), int(res.get("bestHaul", 0)), float(res.get("time", 0.0))]
	else:
		detail = "击杀 %d · 合成 %d 次 · 山门剩余 %d" % [int(res.get("kills", 0)), int(res.get("merges", 0)), int(res.get("baseHp", 0))]
	U.draw_text_c(self, font, detail, W * 0.5, py + 226.0, 15, U.with_alpha(U.col("#ffffff"), 0.60))
	var bw: float = pw * 0.68
	var bx: float = (W - bw) * 0.5
	if win:
		var is_last: bool = level_id >= content.get("levels", []).size()
		_btn(Rect2(bx, py + 268.0, bw, 58.0), "查看结局" if is_last else "下一关 →", "ending" if is_last else "next", null, "accent", 24)
		_btn(Rect2(bx, py + 336.0, bw, 46.0), "重玩本关", "retry", null, "ghost", 19)
		_btn(Rect2(bx, py + 390.0, bw, 42.0), "返回选关", "levels", null, "ghost", 18)
	else:
		_btn(Rect2(bx, py + 268.0, bw, 60.0), "再来一次", "retry", null, "accent", 24)
		_btn(Rect2(bx, py + 342.0, bw, 46.0), "返回选关", "levels", null, "ghost", 19)


# ------------------------------------------------------------------ settings
func _draw_settings() -> void:
	_draw_ambient_bg(4.0)
	_back_button("title")
	var cx := W * 0.5
	U.draw_text_c(self, font_bold, "设置", cx, 56.0, 36, U.col("#fff7e6"))
	var s: Dictionary = save.get_settings()
	var rows: Array = [
		["music", "音乐", "♫"],
		["sfx", "音效", "♪"],
		["haptic", "震动反馈", "◉"],
		["lowfx", "低动态效果", "✦"],
	]
	var bw: float = min(560.0, W * 0.78)
	var bx: float = (W - bw) * 0.5
	var y: float = 148.0 if portrait else 136.0
	for row in rows:
		var key: String = row[0]
		var on: bool = bool(s.get(key, true))
		var onoff: String = "开" if on else "关"
		_btn(Rect2(bx, y, bw, 56.0), str(row[2]) + "  " + str(row[1]) + "      " + onoff, "toggle_" + key, null, "ghost" if on else "primary2", 20)
		# small state dot at right
		draw_circle(Vector2(bx + bw - 30.0, y + 28.0), 7.0, _c("ok", "#62d68f") if on else U.with_alpha(U.col("#ffffff"), 0.25))
		y += 68.0
	y += 20.0
	_btn(Rect2(bx, y, bw, 52.0), "清除存档（回到第 1 关）", "clear_save", null, "danger", 18)
	y += 92.0
	var note: String = "存档只在本机（user://dsg_*.json）。\n本工程由 小宝游戏引擎 · Godot 4.8 运行时 生成：纯 GDScript · 无外部依赖。\n导出：Godot 编辑器 → 项目 → 导出（Web / macOS / Windows / Linux）。"
	var lines: Array = U.wrap_text(font, note, 14, min(bw + 40.0, W - 60.0))
	for i in range(lines.size()):
		U.draw_text_c(self, font, str(lines[i]), cx, y + float(i) * 24.0, 14, U.with_alpha(U.col("#ffffff"), 0.48))


# ------------------------------------------------------------------ ending
func _draw_ending() -> void:
	_draw_ambient_bg(6.0)
	_brand_row()
	var cx := W * 0.5
	# celebratory rings
	var cy: float = H * (0.30 if portrait else 0.34)
	var rr: float = min(W, H) * 0.22
	U.draw_soft_circle(self, Vector2(cx, cy), rr * 2.2, U.with_alpha(_c("accent", "#ffcf5c"), 0.12), 5)
	for i in range(3):
		U.draw_ring(self, Vector2(cx, cy), rr * (0.6 + float(i) * 0.22), U.with_alpha(_c("accent", "#ffcf5c"), 0.35 - float(i) * 0.08), 1.5 + float(i) * 0.5)
	U.draw_diamond(self, Vector2(cx, cy), rr * 0.18, _c("accent", "#ffcf5c"))
	U.draw_text_c(self, font_bold, "结局 · 守住了" if str(content.get("genre", "merge")) != "hook" else "结局 · 满载而归", cx, H * 0.5, 46 if portrait else 54, _c("accent", "#ffcf5c"))
	var sub: String = str(content.get("title", "")) + " · 全部 %d 关完成" % content.get("levels", []).size()
	U.draw_text_c(self, font, sub, cx, H * 0.5 + 54.0, 20, U.with_alpha(U.col("#ffffff"), 0.85))
	U.draw_text_c(self, font, "★ %d / %d · 通关次数 %d" % [save.total_stars(), content.get("levels", []).size() * 3, int(save.data.get("totalClears", 0))], cx, H * 0.5 + 94.0, 18, _c("accent", "#ffcf5c"))
	var story: String = "打捞队带着满船宝物返航，港口的灯为你亮起。" if str(content.get("genre", "merge")) == "hook" else "最后一只来敌倒下，山门的灯重新亮起。"
	U.draw_text_c(self, font, story, cx, H * 0.5 + 142.0, 17, U.with_alpha(U.col("#ffffff"), 0.62))
	var bw: float = min(440.0, W * 0.66)
	var bx: float = (W - bw) * 0.5
	var by: float = H * 0.74
	_btn(Rect2(bx, by, bw, 64.0), "再来一轮", "restart", null, "accent", 24)
	_btn(Rect2(bx, by + 80.0, bw, 50.0), "返回标题", "title", null, "ghost", 20)


# ------------------------------------------------------------------ _draw
func _draw() -> void:
	buttons.clear()
	if scene == "title":
		_draw_title()
	elif scene == "levels":
		_draw_levels()
	elif scene == "settings":
		_draw_settings()
	elif scene == "ending":
		_draw_ending()
	elif scene == "play" or scene == "pause" or scene == "result":
		if rule != null and view != null:
			var s: Dictionary = rule.snapshot()
			view.draw(self, s, level)
			if scene == "play":
				_draw_hud(s)
			elif scene == "pause":
				_draw_pause()
			elif scene == "result":
				_draw_result()
		else:
			_draw_title()
	else:
		_draw_title()
