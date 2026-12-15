#!/bin/bash
# Rebuild app.js from scene.js (Three.js 0.187 + esbuild 0.25, used only at build time).
set -euo pipefail
cd "$(dirname "$0")/.."
if [ ! -d node_modules/three ] || [ ! -d node_modules/esbuild ]; then
  npm install --no-save --no-package-lock three@0.187.0 esbuild@0.25.0
fi
NODE_PATH="$PWD/node_modules" npx esbuild scene.js \
  --bundle --format=iife --minify --target=chrome110 --outfile=app.js
echo "built $(pwd)/app.js"
