extends RefCounted
## hook_view.gd — 钩爪打捞的 Godot 2D 绘制（immediate mode）
## 对应 native HookView.ts：水面 / 支点 / 摆角范围 / 钩爪 / 打捞物 / 体力 / 连击 / 飘字。

const U = preload("res://scripts/gd_util.gd")

var rings: Array = []
var W: float = 720.0
var H: float = 1280.0
var pal: Dictionary = {}
var time: float = 0.0
var font: Font
var font_bold: Font


func init_view(palette: Dictionary, w: float, h: float) -> void:
	pal = palette
	W = w
	H = h
	rings = []
	font = U.make_font(false)
	font_bold = U.make_font(true)


func tick(dt: float) -> void:
	time += dt
	var i := rings.size() - 1
	while i >= 0:
		rings[i]["t"] = float(rings[i]["t"]) + dt
		if float(rings[i]["t"]) > 0.5:
			rings.remove_at(i)
		i -= 1


func on_events(events: Array) -> void:
	for ev in events:
		var t := str(ev.get("type", ""))
		if t == "grab":
			rings.append({"x": float(ev.get("x", W * 0.5)), "y": float(ev.get("y", 0.0)), "t": 0.0, "col": "#ffcf5c"})
		elif t == "collect":
			rings.append({"x": float(ev.get("anchor_x", W * 0.5)), "y": float(ev.get("anchor_y", 228.0)), "t": 0.0, "col": "#ffd76a"})
		elif t == "boost":
			rings.append({"x": float(ev.get("anchor_x", W * 0.5)), "y": float(ev.get("anchor_y", 228.0)), "t": 0.0, "col": "#8fd3ff"})
	if rings.size() > 24:
		rings = rings.slice(rings.size() - 24)


func _c(key: String, fallback: String, alpha: float = 1.0) -> Color:
	return U.col(pal.get(key, fallback), alpha)


func draw(ci: CanvasItem, s: Dictionary, level: Dictionary) -> void:
	var p := pal
	var sky: Array = p.get("sky", ["#062a3a", "#0c5a6e"])
	var sky0: Color = U.col(sky[0]) if sky is Array and sky.size() > 0 else U.col("#062a3a")
	var sky1: Color = U.col(sky[1]) if sky is Array and sky.size() > 1 else U.col("#0c5a6e")
	var field: Dictionary = s.get("field", level.get("field", {"x": 40, "y": 360, "w": 640, "h": 810}))
	var fx: float = float(field["x"])
	var fy: float = float(field["y"])
	var fw: float = float(field["w"])
	var fh: float = float(field["h"])
	var sea_y: float = maxf(300.0, fy - 62.0)
	# ---------- backdrop: sky → sea → deep ----------
	U.draw_gradient(ci, Rect2(0, 0, W, sea_y), sky0, sky1)
	U.draw_gradient(ci, Rect2(0, sea_y, W, fy + fh - sea_y), U.mix(sky1, U.col("#0a2636"), 0.42), U.mix(sky0, U.col("#020a12"), 0.62))
	U.draw_gradient(ci, Rect2(0, fy + fh, W, H - fy - fh), U.mix(sky0, U.col("#020a12"), 0.72), U.col("#020810"))
	# sun / moon glow in the sky
	U.draw_soft_circle(ci, Vector2(W * 0.78, 94.0), 120.0, U.with_alpha(U.col("#ffe7a8"), 0.16), 5)
	ci.draw_circle(Vector2(W * 0.78, 94.0), 26.0, U.with_alpha(U.col("#fff2c7"), 0.88))
	# water surface waves (animated)
	for i in range(4):
		var wy: float = sea_y + 10.0 + float(i) * 14.0
		var prev := Vector2(0, wy)
		for x in range(0, int(W) + 24, 24):
			var yy: float = wy + sin(float(x) / 56.0 + time * (0.7 + 0.15 * float(i)) + float(i) * 1.3) * (5.0 + float(i) * 1.8)
			ci.draw_line(prev, Vector2(float(x), yy), U.with_alpha(_c("hero", "#8fd3ff"), 0.16 + 0.05 * float(i)), 2.5 - float(i) * 0.35)
			prev = Vector2(float(x), yy)
	# light shafts in the water
	for i in range(3):
		var sx: float = 130.0 + float(i) * 230.0 + sin(time * 0.25 + float(i)) * 26.0
		var pts := PackedVector2Array([Vector2(sx - 40.0, sea_y), Vector2(sx + 40.0, sea_y), Vector2(sx + 100.0, fy + fh), Vector2(sx - 90.0, fy + fh)])
		ci.draw_polygon(pts, PackedColorArray([U.with_alpha(U.col("#bff3ff"), 0.075), U.with_alpha(U.col("#bff3ff"), 0.075), Color(0, 0, 0, 0), Color(0, 0, 0, 0)]))
	# plenty of tiny bubbles
	for i in range(22):
		var bx: float = fmod(float(i) * 137.7 + 29.0, W - 20.0) + 10.0
		var by: float = sea_y + 30.0 + fmod(float(i) * 83.1 + time * (8.0 + float(i % 5) * 2.0), max(120.0, fy + fh - sea_y - 40.0))
		ci.draw_circle(Vector2(bx, by), 1.6 + float(i % 3) * 0.8, U.with_alpha(U.col("#d6fbff"), 0.20))
	# field inner glow/vignette
	ci.draw_rect(Rect2(fx, fy, fw, fh), U.with_alpha(U.col("#bff3ff"), 0.020))
	for i in range(8):
		var gx: float = fmod(float(i) * 181.3 + 61.0, fw) + fx
		var gy: float = fmod(float(i) * 121.7 + 47.0, fh) + fy
		U.draw_soft_circle(ci, Vector2(gx, gy), 68.0, U.with_alpha(_c("hero2", "#3f8fa8"), 0.10), 3)

	# ---------- anchor + swing limit rays ----------
	var anchor: Dictionary = s["anchor"]
	var ax: float = float(anchor["x"])
	var ay: float = float(anchor["y"])
	var max_len: float = float(s.get("maxLen", 900.0))
	var max_a: float = deg_to_rad(float(level.get("swingLimit", 68.0)))
	for ang in [-max_a, max_a]:
		var ex: float = ax + sin(ang) * max_len
		var ey: float = ay + cos(ang) * max_len
		var dx: float = (ex - ax) / max_len
		var dy: float = (ey - ay) / max_len
		var d := 30.0
		while d < max_len:
			ci.draw_line(Vector2(ax + dx * d, ay + dy * d), Vector2(ax + dx * min(d + 10.0, max_len), ay + dy * min(d + 10.0, max_len)), U.with_alpha(U.col("#ffffff"), 0.13), 2.0)
			d += 26.0
	U.draw_soft_circle(ci, Vector2(ax, ay), 44.0, U.with_alpha(_c("accent", "#ffcf5c"), 0.28), 4)
	ci.draw_circle(Vector2(ax, ay), 16.0, _c("accent", "#ffcf5c"))
	ci.draw_circle(Vector2(ax, ay), 8.0, U.col("#fff6d8"))
	# stamina dots under anchor
	var st_max: int = int(s["staminaMax"])
	var st_cur: int = int(s["stamina"])
	for i in range(st_max):
		var px: float = ax - float(st_max - 1) * 9.0 + float(i) * 18.0
		ci.draw_circle(Vector2(px, ay + 38.0), 6.0, _c("ok", "#62d68f") if i < st_cur else U.with_alpha(U.col("#ffffff"), 0.18))

	# ---------- items ----------
	for it in s["items"]:
		if bool(it["carried"]):
			continue
		var ix: float = float(it["x"])
		var iy: float = float(it["y"])
		var ir: float = float(it["r"])
		var ic: Color = U.col(str(it.get("color", "#ffcf5c")))
		U.draw_soft_circle(ci, Vector2(ix, iy), ir + 14.0, U.with_alpha(ic, 0.22), 3)
		# diamond silhouette with inner highlight
		U.draw_diamond(ci, Vector2(ix, iy), ir + 5.0, U.mix(ic, U.col("#06121c"), 0.55))
		U.draw_diamond(ci, Vector2(ix, iy), ir, ic)
		ci.draw_circle(Vector2(ix - ir * 0.26, iy - ir * 0.28), ir * 0.20, U.with_alpha(U.col("#ffffff"), 0.55))
		U.draw_text_c(ci, font_bold, str(int(it["value"])), ix, iy + 1.0, 16 if ir < 22.0 else 18, U.col("#071018"))
	# ---------- claw / rope ----------
	var tip: Dictionary = s["tip"]
	var tx: float = float(tip["x"])
	var ty: float = float(tip["y"])
	var rope_col: Color = U.col(p.get("text", "#ffffff"), 0.92)
	ci.draw_line(Vector2(ax, ay), Vector2(tx, ty), U.mix(rope_col, U.col("#0b1622"), 0.28), 4.0, true)
	ci.draw_line(Vector2(ax, ay), Vector2(tx, ty), rope_col, 2.0, true)
	# rope hook (3 little prongs)
	var dir := Vector2(tx - ax, ty - ay)
	if dir.length() > 0.01:
		dir = dir.normalized()
	var perp := Vector2(-dir.y, dir.x)
	ci.draw_line(Vector2(tx, ty), Vector2(tx, ty) + dir * 14.0, U.col("#e9f6ff"), 4.0)
	ci.draw_line(Vector2(tx, ty) + dir * 10.0, Vector2(tx, ty) + dir * 10.0 + perp * 11.0 - dir * 4.0, U.col("#e9f6ff"), 3.0)
	ci.draw_line(Vector2(tx, ty) + dir * 10.0, Vector2(tx, ty) + dir * 10.0 - perp * 11.0 - dir * 4.0, U.col("#e9f6ff"), 3.0)
	ci.draw_circle(Vector2(tx, ty), 9.0, _c("accent", "#ffcf5c"))
	ci.draw_circle(Vector2(tx, ty), 4.0, U.col("#fff7d6"))
	# carried item follows tip
	if s["item"] != null:
		var carried: Dictionary = s["item"]
		var cdef: Dictionary = {}
		for it2 in s["items"]:
			if int(it2["id"]) == int(carried["id"]):
				cdef = it2
				break
		var ccol: Color = U.col(str(cdef.get("color", "#ffcf5c"))) if not cdef.is_empty() else U.col("#ffcf5c")
		var cwt: float = float(carried["weight"])
		var cr: float = 17.0 + min(12.0, cwt * 2.4)
		U.draw_soft_circle(ci, Vector2(tx, ty + 28.0), cr + 14.0, U.with_alpha(ccol, 0.26), 3)
		U.draw_diamond(ci, Vector2(tx, ty + 28.0), cr, ccol)
		U.draw_text_c(ci, font_bold, str(int(carried["value"])), tx, ty + 29.0, 16, U.col("#071018"))
	# boost ring
	if float(s.get("boostT", 0.0)) > 0.0:
		U.draw_ring(ci, Vector2(tx, ty), 17.0, _c("accent", "#ffcf5c") if false else U.col("#8fd3ff"), 4.0)
	# combo badge
	if int(s.get("combo", 0)) > 0:
		var cbx: float = ax + 92.0
		var cby: float = ay + 8.0
		ci.draw_circle(Vector2(cbx, cby), 16.0, U.with_alpha(_c("accent2", "#ff7a59"), 0.95))
		U.draw_text_c(ci, font_bold, "×%d" % int(s["combo"]), cbx, cby, 14, U.col("#1a1006"))
	# rings
	for rg in rings:
		var k: float = clampf(float(rg["t"]) / 0.5, 0.0, 1.0)
		U.draw_ring(ci, Vector2(float(rg["x"]), float(rg["y"])), 14.0 + 56.0 * k, U.col(str(rg["col"]), 0.65 * (1.0 - k)), 2.0 + 3.0 * (1.0 - k))
	# popups
	for p2 in s["popups"]:
		var k3: float = clampf(float(p2["t"]) / float(p2["life"]), 0.0, 1.0)
		var alpha: float = 1.0 - k3 * k3
		U.draw_text_c(ci, font_bold, str(p2["text"]), float(p2["x"]), float(p2["y"]) - k3 * 40.0, 18, U.col(str(p2["color"]), alpha))
