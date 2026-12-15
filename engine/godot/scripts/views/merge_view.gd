extends RefCounted
## merge_view.gd — 合成塔防的 Godot 2D 绘制（immediate mode via CanvasItem draw_*）
## 对应 native MergeView.ts，但直接画在 Control._draw 里，无节点池/Prefab 依赖。

const U = preload("res://scripts/gd_util.gd")
const TIER_COLORS := ["#8fd3ff", "#62d68f", "#ffd76a", "#ff9f43", "#ff5d5d", "#c86bff"]

var tracers: Array = []
var rings: Array = []
var W: float = 1280.0
var H: float = 720.0
var pal: Dictionary = {}
var time: float = 0.0
var font: Font
var font_bold: Font


func init_view(palette: Dictionary, w: float, h: float) -> void:
	pal = palette
	W = w
	H = h
	tracers = []
	rings = []
	font = U.make_font(false)
	font_bold = U.make_font(true)


func tick(dt: float) -> void:
	time += dt
	var i := tracers.size() - 1
	while i >= 0:
		tracers[i]["life"] = float(tracers[i]["life"]) - dt
		if float(tracers[i]["life"]) <= 0.0:
			tracers.remove_at(i)
		i -= 1
	i = rings.size() - 1
	while i >= 0:
		rings[i]["t"] = float(rings[i]["t"]) + dt
		if float(rings[i]["t"]) > 0.42:
			rings.remove_at(i)
		i -= 1


func on_events(events: Array) -> void:
	for ev in events:
		var t := str(ev.get("type", ""))
		if t == "hit":
			tracers.append({"x1": float(ev["x"]), "y1": float(ev["y"]), "x2": float(ev["tx"]), "y2": float(ev["ty"]), "life": 0.14})
		elif t == "kill":
			rings.append({"x": float(ev["x"]), "y": float(ev["y"]), "t": 0.0, "col": "#ff5d5d" if bool(ev.get("boss", false)) else "#ffcf5c"})
		elif t == "place":
			rings.append({"x": float(ev.get("x", 0.0)), "y": float(ev.get("y", 0.0)), "t": 0.0, "col": "#ffffff"})
	if tracers.size() > 48:
		tracers = tracers.slice(tracers.size() - 48)
	if rings.size() > 24:
		rings = rings.slice(rings.size() - 24)


func _c(key: String, fallback: String, alpha: float = 1.0) -> Color:
	return U.col(pal.get(key, fallback), alpha)


func draw(ci: CanvasItem, s: Dictionary, level: Dictionary) -> void:
	var p := pal
	var sky0 := _c("sky", "#0d1024") if not (p.get("sky", []) is Array) else U.col(p["sky"][0])
	var sky1 := _c("sky", "#2a1633") if not (p.get("sky", []) is Array) else U.col(p["sky"][1], 0.9)
	# ---------- backdrop ----------
	var bg_top: Color = U.mix(sky1, U.col("#05070f"), 0.84)
	var bg_bot: Color = U.mix(sky0, U.col("#05070f"), 0.88)
	U.draw_gradient(ci, Rect2(0, 0, W, H), bg_top, bg_bot)
	U.draw_soft_circle(ci, Vector2(W * 0.78, H * 0.30), W * 0.42, U.with_alpha(_c("accent", "#ffcf5c"), 0.07), 4)
	U.draw_soft_circle(ci, Vector2(W * 0.18, H * 0.64), W * 0.36, U.with_alpha(_c("accent2", "#ff7a59"), 0.08), 4)
	# subtle star dust
	for i in range(26):
		var sx: float = fmod(float(i) * 173.3 + 31.0, W)
		var sy: float = fmod(float(i) * 97.7 + 13.0, H * 0.58) + 8.0
		var tw: float = 0.35 + 0.35 * sin(time * 1.4 + float(i))
		ci.draw_circle(Vector2(sx, sy), 1.2 + float(i % 3) * 0.5, Color(1.0, 0.94, 0.8, 0.10 + 0.10 * tw))
	# ---------- horizontal path ----------
	var path: Array = s.get("path", [])
	var py: float = float(path[0]["y"]) if path.size() > 0 else 150.0
	if path.size() > 1:
		for i in range(1, path.size()):
			var a: Dictionary = path[i - 1]
			var b: Dictionary = path[i]
			ci.draw_line(Vector2(float(a["x"]), float(a["y"])), Vector2(float(b["x"]), float(b["y"])), U.mix(U.col(p.get("ground", "#3b2b3f")), U.col("#0a0e18"), 0.58), 92.0, true)
		# road sheen + center dashes
		ci.draw_line(Vector2(-10.0, py), Vector2(W + 10.0, py), U.with_alpha(U.col("#0a0e18"), 0.30), 3.0)
		ci.draw_line(Vector2(-10.0, py - 18.0), Vector2(W + 10.0, py - 18.0), U.with_alpha(U.col("#ffffff"), 0.07), 1.0)
		ci.draw_line(Vector2(-10.0, py + 18.0), Vector2(W + 10.0, py + 18.0), U.with_alpha(_c("accent2", "#ff7a59"), 0.16), 1.0)
		var dash_x := 0.0
		while dash_x < W:
			ci.draw_line(Vector2(dash_x, py), Vector2(min(dash_x + 22.0, W), py), U.with_alpha(U.col("#ffffff"), 0.18), 2.0)
			dash_x += 44.0
		# little torch dots along the lane
		var dots := int(W / 180.0) + 1
		for i in range(dots):
			var dx: float = 90.0 + float(i) * 180.0
			U.draw_soft_circle(ci, Vector2(dx, py - 56.0), 17.0, U.with_alpha(_c("accent", "#ffcf5c"), 0.38), 3)
			ci.draw_circle(Vector2(dx, py - 56.0), 3.0, U.col("#ffe6a6"))
	# gate (left end of lane)
	var gx := 44.0
	var gy := py
	U.draw_round_rect(ci, Rect2(gx - 20.0, gy - 56.0, 40.0, 112.0), U.col(p.get("enemy2", "#6f2436"), 0.95), 8, U.col(p.get("accent", "#ffcf5c"), 0.8), 3)
	ci.draw_circle(Vector2(gx, gy - 12.0), 8.0, U.with_alpha(U.col("#ffdf9c"), 0.9))
	U.draw_soft_circle(ci, Vector2(gx, gy - 12.0), 22.0, U.with_alpha(U.col("#ffdf9c"), 0.25), 3)

	# ---------- grid ----------
	var gr: Dictionary = s["grid"]
	var cell: float = float(gr["cell"])
	var cols: int = int(gr["cols"])
	var rows: int = int(gr["rows"])
	var selected: int = int(s["selectedUnitId"])
	var units: Array = s["units"]
	var units_by_rc := {}
	for u in units:
		units_by_rc["%d,%d" % [int(u["col"]), int(u["row"])]] = u
	for row in range(rows):
		for col in range(cols):
			var x: float = float(gr["x"]) + float(col) * cell
			var y: float = float(gr["y"]) + float(row) * cell
			var r := Rect2(x + 5.0, y + 5.0, cell - 10.0, cell - 10.0)
			var u = units_by_rc.get("%d,%d" % [col, row])
			var fill := U.with_alpha(_c("accent", "#ffcf5c"), 0.12) if u != null else Color(1.0, 1.0, 1.0, 0.04)
			var border := Color(1.0, 1.0, 1.0, 0.13)
			if u != null and selected != 0 and int(u["id"]) == selected:
				border = U.with_alpha(_c("accent", "#ffcf5c"), 0.95)
			ci.draw_style_box(U.make_style(fill, 14, border, 2 if u != null and selected != 0 and int(u["id"]) == selected else 1), r)
			# corner accent
			ci.draw_circle(Vector2(r.position.x + 13.0, r.position.y + 13.0), 1.7, U.with_alpha(U.col("#ffffff"), 0.22))
	# selected range ring (behind units)
	if selected != 0:
		for u in units:
			if int(u["id"]) == selected:
				var cx: float = float(gr["x"]) + float(int(u["col"])) * cell + cell * 0.5
				var cy: float = float(gr["y"]) + float(int(u["row"])) * cell + cell * 0.5
				var rng_r: float = float(u["range"])
				ci.draw_circle(Vector2(cx, cy), rng_r, U.with_alpha(_c("accent", "#ffcf5c"), 0.075))
				U.draw_ring(ci, Vector2(cx, cy), rng_r, U.with_alpha(_c("accent", "#ffcf5c"), 0.55), 2.0)
				break

	# ---------- units ----------
	for u in units:
		var cx2: float = float(gr["x"]) + float(int(u["col"])) * cell + cell * 0.5
		var cy2: float = float(gr["y"]) + float(int(u["row"])) * cell + cell * 0.5
		var tier: int = int(u["tier"])
		var tcol: Color = U.col(TIER_COLORS[clampi(tier - 1, 0, TIER_COLORS.size() - 1)])
		var flash: float = clampf(float(u["flash"]), 0.0, 1.0)
		var rad: float = 27.0 + float(tier) * 2.4 + flash * 3.0
		U.draw_soft_circle(ci, Vector2(cx2, cy2), rad + 13.0, Color(tcol.r, tcol.g, tcol.b, 0.25 + 0.25 * flash), 4)
		ci.draw_circle(Vector2(cx2, cy2), rad, U.mix(U.col("#0b1020"), tcol, 0.20))
		U.draw_ring(ci, Vector2(cx2, cy2), rad - 1.0, tcol, 3.0 + (1.0 if tier >= 4 else 0.0))
		# inner plate ring for higher tiers
		if tier >= 3:
			U.draw_ring(ci, Vector2(cx2, cy2), rad - 7.0, U.with_alpha(tcol, 0.35), 1.5)
		U.draw_text_c(ci, font_bold, str(tier), cx2, cy2, 24 if tier < 4 else 27, U.col("#ffffff") if tier >= 3 else U.col("#0a1224"))
		if int(u["buffs"]) > 0:
			U.draw_text_c(ci, font_bold, "↑%d" % int(u["buffs"]), cx2 + rad + 8.0, cy2 - rad + 4.0, 14, U.col("#ffd76a"))
	# selection bracket around selected unit
	if selected != 0:
		for u in units:
			if int(u["id"]) == selected:
				var bx: float = float(gr["x"]) + float(int(u["col"])) * cell
				var by: float = float(gr["y"]) + float(int(u["row"])) * cell
				U.draw_round_rect(ci, Rect2(bx + 2.0, by + 2.0, cell - 4.0, cell - 4.0), Color(0, 0, 0, 0), 16, U.with_alpha(_c("accent", "#ffcf5c"), 0.95), 3)
				break

	# ---------- enemies ----------
	for e in s["enemies"]:
		var ex: float = float(e["x"])
		var ey: float = float(e["y"])
		var boss: bool = bool(e["boss"])
		var er: float = 19.0 if boss else 13.0
		if ex < -60.0 or ex > W + 60.0:
			continue
		var ecol: Color = _c("danger", "#ff5d5d") if boss else _c("enemy", "#c85a6a")
		U.draw_soft_circle(ci, Vector2(ex, ey), er + 12.0, U.with_alpha(ecol, 0.30), 3)
		ci.draw_circle(Vector2(ex, ey), er, ecol)
		ci.draw_circle(Vector2(ex - er * 0.28, ey - er * 0.24), er * 0.38, U.with_alpha(U.col("#ffffff"), 0.28))
		# hp bar
		var bw: float = 86.0 if boss else 46.0
		var bh: float = 6.0 if boss else 4.0
		var by2: float = ey - er - 15.0
		U.draw_round_rect(ci, Rect2(ex - bw * 0.5, by2, bw, bh), Color(0.0, 0.0, 0.0, 0.72), 3)
		var ratio: float = clampf(float(e["hp"]) / max(1.0, float(e["maxHp"])), 0.0, 1.0)
		U.draw_round_rect(ci, Rect2(ex - bw * 0.5, by2, max(2.0, bw * ratio), bh), U.with_alpha(ecol, 0.95), 3)
		if boss:
			U.draw_text_c(ci, font_bold, "BOSS", ex, ey - er - 26.0, 12, U.col("#ffd0d0"))

	# ---------- tracers / rings ----------
	for tr in tracers:
		var k: float = clampf(float(tr["life"]) / 0.14, 0.0, 1.0)
		ci.draw_line(Vector2(float(tr["x1"]), float(tr["y1"])), Vector2(float(tr["x2"]), float(tr["y2"])), U.with_alpha(_c("accent", "#ffcf5c"), 0.85 * k), 2.0 + 2.6 * k, true)
		ci.draw_circle(Vector2(float(tr["x2"]), float(tr["y2"])), 3.0 + 3.0 * k, U.with_alpha(U.col("#fff6d8"), 0.75 * k))
	for rg in rings:
		var k2: float = clampf(float(rg["t"]) / 0.42, 0.0, 1.0)
		ci.draw_circle(Vector2(float(rg["x"]), float(rg["y"])), 12.0 + 44.0 * k2, Color(0, 0, 0, 0))
		U.draw_ring(ci, Vector2(float(rg["x"]), float(rg["y"])), 12.0 + 44.0 * k2, U.col(str(rg["col"]), 0.65 * (1.0 - k2)), 2.0 + 3.0 * (1.0 - k2))

	# ---------- popups ----------
	for pp in s["popups"]:
		var k3: float = clampf(float(pp["t"]) / float(pp["life"]), 0.0, 1.0)
		var alpha: float = 1.0 - k3 * k3
		U.draw_text_c(ci, font_bold, str(pp["text"]), float(pp["x"]), float(pp["y"]) - k3 * 42.0, 17, U.col(str(pp["color"]), alpha))
