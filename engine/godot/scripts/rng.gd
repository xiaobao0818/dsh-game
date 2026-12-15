extends RefCounted
## rng.gd — deterministic mulberry32 PRNG (port of engine Rng.ts / core-hash).
## No global RNG: every rule gets its own stream so sims are reproducible.

var seed: int = 1
var _a: int = 1


func _init(seed_value: Variant = 1) -> void:
	if seed_value is String:
		seed = hash_string(seed_value)
	else:
		seed = int(seed_value) & 0xFFFFFFFF
	_a = seed


static func hash_string(s: String) -> int:
	var h: int = 2166136261
	for i in range(s.length()):
		h = h ^ s.unicode_at(i)
		h = (h * 16777619) & 0xFFFFFFFF
	return h


func next() -> float:
	_a = (_a + 0x6D2B79F5) & 0xFFFFFFFF
	var t: int = _a
	t = ((t ^ (t >> 15)) * (1 | t)) & 0xFFFFFFFF
	t = (t + (((t ^ (t >> 7)) * (61 | t)) & 0xFFFFFFFF)) & 0xFFFFFFFF
	t = t ^ (t >> 14)
	return float(t & 0xFFFFFFFF) / 4294967296.0


func range_f(a: float, b: float) -> float:
	return a + (b - a) * next()


func int_range(a: int, b: int) -> int:
	return int(floor(float(a) + float(b - a + 1) * next()))


func pick(arr: Array) -> Variant:
	if arr.is_empty():
		return null
	var i := int(next() * float(arr.size()))
	return arr[clampi(i, 0, arr.size() - 1)]


func shuffle(arr: Array) -> Array:
	for i in range(arr.size() - 1, 0, -1):
		var j := int(next() * float(i + 1))
		var t = arr[i]
		arr[i] = arr[j]
		arr[j] = t
	return arr


func chance(p: float) -> bool:
	return next() < p
