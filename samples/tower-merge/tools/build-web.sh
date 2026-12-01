#!/usr/bin/env bash
# Cocos Creator 3.8 Web Mobile 构建（macOS / Linux）。
#
#   bash tools/build-web.sh
#   DSH_BUILD_OUT=<staging>/build bash tools/build-web.sh   # 引擎侧：只写本次 run 的暂存目录
#   COCOS_CREATOR=/path/to/CocosCreator bash tools/build-web.sh
#
# 成功判定：本次运行的暂存目录里出现完整产物（index.html + index.js + src/ + assets/ + cocos-js/）。
# Creator 的退出码逐次记录到 stdout（COCOS_EXIT pass n = ?），但不作为唯一成功依据：
# 3.8.8 CLI 在部分机器上构建成功仍返回非 0（实测），因此以「本次产物」为准，绝不读取旧产物。
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd -P)"
COCOS="${COCOS_CREATOR:-/Applications/CocosCreator.app/Contents/MacOS/CocosCreator}"
# macOS 上 /tmp 是 /private/tmp 的符号链接；Cocos CLI 混用两种路径会让脚本打包
# 走 fallback（生成无 class 绑定的 bundle）。这里统一解析成真实路径。
BUILD="${DSH_BUILD_OUT:-$ROOT/build}"
case "$BUILD" in
  /tmp/*) BUILD="/private${BUILD}" ;;
esac
mkdir -p "$BUILD"

if [ ! -x "$COCOS" ]; then
  echo "COCOS_ERROR 找不到 Cocos Creator：${COCOS}（可用 COCOS_CREATOR 环境变量指定）" >&2
  exit 2
fi

# 只认本次运行新生成的产物（暂存目录每次都是新的；若调用方复用目录，先清空 platform 子目录）
rm -rf "$BUILD/web-mobile"

for i in 1 2 3; do
  echo "== Cocos build pass ${i}（buildPath=${BUILD}）=="
  env -u ELECTRON_RUN_AS_NODE "$COCOS" --project "$ROOT" \
    --build "platform=web-mobile;debug=true;buildPath=$BUILD" --nologin
  code=$?
  echo "COCOS_EXIT pass$i=$code"
  if [ -f "$BUILD/web-mobile/index.html" ]; then
    # 产物完整性（Cocos 3.8 web-mobile 结构）
    miss=""
    for f in index.html index.js application.js src assets cocos-js style.css; do
      [ -e "$BUILD/web-mobile/$f" ] || miss="$miss $f"
    done
    if [ -z "$miss" ]; then
      echo "== build ok: $BUILD/web-mobile =="
      exit 0
    fi
    echo "COCOS_ERROR 产物不完整，缺少：$miss" >&2
  fi
  sleep 1
done
echo "COCOS_ERROR build failed: 见 $ROOT/temp/builder/log（退出码见上）" >&2
exit 1
