#!/bin/bash
# Run this Godot project. Usage: tools/run.sh [extra godot args...]
set -euo pipefail
cd "$(dirname "$0")/.."
GODOT_BIN="${GODOT_BIN:-}"
if [ -z "$GODOT_BIN" ]; then
  if command -v godot >/dev/null 2>&1; then GODOT_BIN="$(command -v godot)"
  elif [ -x /Applications/Godot.app/Contents/MacOS/Godot ]; then GODOT_BIN=/Applications/Godot.app/Contents/MacOS/Godot
  else echo "Godot 4.8 not found; set GODOT_BIN or install from https://godotengine.org/download" >&2; exit 1; fi
fi
exec "$GODOT_BIN" --path . --resolution 1280x720 "$@"
