extends RefCounted
## gd_util.gd — Godot 运行时小工具（颜色解析 / 绘制 / 文本 / 渐变）
## Pure static helpers, usable from App and views without a scene node.

const DEFAULT_FONT_NAMES := ["PingFang SC", "Hiragino Sans GB", "Heiti SC", "STHeiti", "Arial Unicode MS", "Noto Sans CJK SC"]


static func col(value: Variant, alpha_mul: float = 1.0) -> Color:
	## Accept #rgb / #rrggbb / #rrggbbaa / rgb() / rgba() / Color; returns Color with a multiplied.
	var c := Color.WHITE
	if value is Color:
		c = value
	elif value is Array:
		var a: Array = value
		if a.size() >= 3:
			c = Color(float(a[0]) / 255.0, float(a[1]) / 255.0, float(a[2]) / 255.0, (float(a[3]) / 255.0) if a.size() >= 4 else 1.0)
	else:
		var s := str(value).strip_edges()
		if s.begins_with("#"):
			var h := s.substr(1)
			if h.length() == 3:
				h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]
			if h.length() >= 6:
				var r := ("0x" + h.substr(0, 2)).hex_to_int()
				var g := ("0x" + h.substr(2, 2)).hex_to_int()
				var b := ("0x" + h.substr(4, 2)).hex_to_int()
				var al := 1.0
				if h.length() >= 8:
					al = float(("0x" + h.substr(6, 2)).hex_to_int()) / 255.0
				c = Color(float(r) / 255.0, float(g) / 255.0, float(b) / 255.0, al)
		elif s.begins_with("rgb"):
			var l := s.find("(")
			var r2 := s.find(")")
			if l >= 0 and r2 > l:
				var parts := s.substr(l + 1, r2 - l - 1).split(",")
				if parts.size() >= 3:
					var r := float(parts[0].strip_edges())
					var g := float(parts[1].strip_edges())
					var b := float(parts[2].strip_edges())
					var al := float(parts[3].strip_edges()) if parts.size() >= 4 else 1.0
					c = Color(r / 255.0, g / 255.0, b / 255.0, al)
	c.a = clampf(c.a * alpha_mul, 0.0, 1.0)
	return c


static func with_alpha(c: Color, a: float) -> Color:
	return Color(c.r, c.g, c.b, clampf(a, 0.0, 1.0))


static func mix(a: Color, b: Color, k: float) -> Color:
	return a.lerp(b, clampf(k, 0.0, 1.0))


static func make_font(bold: bool = false, names: Array = DEFAULT_FONT_NAMES) -> Font:
	# Prefer the bundled Noto Sans SC (works in Web exports where system fonts don't exist).
	var bundled := "res://fonts/NotoSansSC-Bold.otf" if bold else "res://fonts/NotoSansSC-Regular.otf"
	if ResourceLoader.exists(bundled):
		var ff := load(bundled)
		if ff != null:
			return ff
	# Desktop fallback: system CJK fonts.
	var f := SystemFont.new()
	f.font_names = PackedStringArray(names)
	f.font_weight = 700 if bold else 400
	f.antialiasing = TextServer.FONT_ANTIALIASING_GRAY
	f.subpixel_positioning = TextServer.SUBPIXEL_POSITIONING_AUTO
	return f


static func make_style(fill: Color, radius: int = 14, border: Color = Color(0, 0, 0, 0), border_w: int = 0, shadow: Color = Color(0, 0, 0, 0), shadow_size: int = 0) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = fill
	sb.corner_radius_top_left = radius
	sb.corner_radius_top_right = radius
	sb.corner_radius_bottom_left = radius
	sb.corner_radius_bottom_right = radius
	sb.border_color = border
	sb.border_width_left = border_w
	sb.border_width_right = border_w
	sb.border_width_top = border_w
	sb.border_width_bottom = border_w
	sb.shadow_color = shadow
	sb.shadow_size = shadow_size
	sb.anti_aliasing = true
	return sb


static func draw_gradient(ci: CanvasItem, rect: Rect2, top: Color, bottom: Color) -> void:
	var pts := PackedVector2Array([rect.position, Vector2(rect.end.x, rect.position.y), rect.end, Vector2(rect.position.x, rect.end.y)])
	var cols := PackedColorArray([top, top, bottom, bottom])
	ci.draw_polygon(pts, cols)


static func draw_gradient_h(ci: CanvasItem, rect: Rect2, left: Color, right: Color) -> void:
	var pts := PackedVector2Array([rect.position, Vector2(rect.end.x, rect.position.y), rect.end, Vector2(rect.position.x, rect.end.y)])
	var cols := PackedColorArray([left, right, right, left])
	ci.draw_polygon(pts, cols)


static func draw_soft_circle(ci: CanvasItem, center: Vector2, radius: float, color: Color, steps: int = 4) -> void:
	## Cheap glow: concentric translucent circles.
	for i in range(steps, 0, -1):
		var k := float(i) / float(steps)
		ci.draw_circle(center, radius * k, Color(color.r, color.g, color.b, color.a * (1.0 - k * 0.82)))


static func text_width(font: Font, s: String, size: int) -> float:
	return font.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x


static func draw_text(ci: CanvasItem, font: Font, s: String, pos: Vector2, size: int, color: Color, align: int = HORIZONTAL_ALIGNMENT_LEFT) -> void:
	## pos = top-left of the text box (we offset to baseline); align = left/center/right relative to pos.x.
	var w := font.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x
	var x := pos.x
	if align == HORIZONTAL_ALIGNMENT_CENTER:
		x -= w * 0.5
	elif align == HORIZONTAL_ALIGNMENT_RIGHT:
		x -= w
	ci.draw_string(font, Vector2(x, pos.y + float(size) * 0.82), s, HORIZONTAL_ALIGNMENT_LEFT, -1, size, color)


static func draw_text_c(ci: CanvasItem, font: Font, s: String, cx: float, cy: float, size: int, color: Color) -> void:
	## Centered around (cx, cy).
	var w := font.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x
	ci.draw_string(font, Vector2(cx - w * 0.5, cy + float(size) * 0.34), s, HORIZONTAL_ALIGNMENT_LEFT, -1, size, color)


static func wrap_text(font: Font, s: String, size: int, max_w: float) -> Array:
	## Character-aware wrapping that works for CJK + Latin.
	var out: Array = []
	if s == "":
		return out
	var line := ""
	for ch in s:
		if ch == "\n":
			out.append(line)
			line = ""
			continue
		var test := line + ch
		if font.get_string_size(test, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x > max_w and line != "":
			# 行首禁则：不要让闭标点/句号掉到下一行开头
			if "，。；：、！？）》」』…,.!?;:%)]".find(ch) >= 0:
				out.append(test)
				line = ""
			else:
				out.append(line)
				line = ch
		else:
			line = test
	if line != "":
		out.append(line)
	return out


static func draw_wrapped(ci: CanvasItem, font: Font, s: String, pos: Vector2, size: int, color: Color, max_w: float, line_h: float = -1.0) -> float:
	## Returns the y coordinate after the last block.
	var lines := wrap_text(font, s, size, max_w)
	var lh := line_h if line_h > 0.0 else float(size) * 1.42
	var y := pos.y
	for ln in lines:
		ci.draw_string(font, Vector2(pos.x, y + float(size) * 0.82), ln, HORIZONTAL_ALIGNMENT_LEFT, -1, size, color)
		y += lh
	return y


static func draw_round_rect(ci: CanvasItem, rect: Rect2, color: Color, radius: int = 14, border: Color = Color(0, 0, 0, 0), border_w: int = 0, shadow: Color = Color(0, 0, 0, 0), shadow_size: int = 0) -> void:
	var sb := make_style(color, radius, border, border_w, shadow, shadow_size)
	ci.draw_style_box(sb, rect)


static func draw_ring(ci: CanvasItem, center: Vector2, radius: float, color: Color, width: float = 2.0, from: float = 0.0, to: float = TAU) -> void:
	ci.draw_arc(center, radius, from, to, 64, color, width, true)


static func draw_diamond(ci: CanvasItem, center: Vector2, radius: float, color: Color) -> void:
	ci.draw_colored_polygon(PackedVector2Array([center + Vector2(0, -radius), center + Vector2(radius, 0), center + Vector2(0, radius), center + Vector2(-radius, 0)]), color)


static func fmt_time(sec: float) -> String:
	var s := maxf(0.0, sec)
	return "%02d:%02d" % [int(s) / 60, int(s) % 60]


static func clamp_str(s: String, n: int) -> String:
	if s.length() <= n:
		return s
	return s.substr(0, n - 1) + "…"
