#!/usr/bin/env bash
# 启动本地静态服务器（盲测用）
set -euo pipefail
cd "$(dirname "$0")/.."
PORT="${1:-8801}"
echo "打开 http://127.0.0.1:${PORT}/build/web-mobile/index.html"
if command -v python3 >/dev/null 2>&1; then
  exec python3 -m http.server "${PORT}" --bind 127.0.0.1
else
  exec npx --yes serve -l "${PORT}" .
fi
