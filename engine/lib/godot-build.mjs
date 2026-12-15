/* =========================================================================
 * godot-build.mjs —— 生成「Godot 4.8 原生」工程（GDScript）
 *
 * 与 HTML / Cocos 共用同一套 content（native-content）与设计 token；
 * 产物是可直接用 Godot 4.8 打开、运行、导出的工程：
 *   project.godot / main.tscn / content.json / scripts/app.gd / scripts/rules/*.gd / scripts/views/*.gd
 *   tools/godot_sim.gd（headless 逐关机器人仿真）
 *
 * 支持基因：merge（合成塔防）· hook（钩爪打捞）—— 与 cocos-native 对齐。
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ENGINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ENGINE, 'godot');

export const GODOT_ENGINE = 'godot';
export const GODOT_RUNTIME = 'godot-gdscript';
export const GODOT_SUPPORTED_GENRES = ['merge', 'hook'];
export const GODOT_MIN_VERSION = '4.8';

function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
}

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    if (e.name === '.DS_Store') continue;
    const a = path.join(from, e.name);
    const b = path.join(to, e.name);
    if (e.isDirectory()) copyDir(a, b);
    else fs.copyFileSync(a, b);
  }
}

export function renderProjectGodot({ content }) {
  const W = content.designResolution.width;
  const H = content.designResolution.height;
  const pal = (content.theme && content.theme.palette) || {};
  const sky = pal.sky && pal.sky[0] ? pal.sky[0] : '#0b1020';
  // clear color: dark tint of theme sky (Color(r,g,b,a) floats)
  function rgb(hex) {
    const h = String(hex).replace('#', '');
    const n = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6);
    return [0, 2, 4].map((i) => (parseInt(n.slice(i, i + 2), 16) || 0) / 255).map((v) => (v * 0.28).toFixed(3)).join(', ');
  }
  return `; 小宝游戏引擎 · Godot 4.8 工程（自动生成；可用 Godot 编辑器打开）
config_version=5

[application]

config/name=${JSON.stringify(content.title + ' · Godot')}
config/description=${JSON.stringify((content.tagline || '') + ' — 小宝游戏引擎 Godot 4.8 / GDScript 运行时')}
run/main_scene="res://main.tscn"
config/features=PackedStringArray("4.8", "GL Compatibility")
config/icon="res://icon.svg"
boot_splash/show_image=false
boot_splash/bg_color=Color(${rgb(sky)}, 1)

[display]

window/size/viewport_width=${W}
window/size/viewport_height=${H}
window/size/window_width_override=${W}
window/size/window_height_override=${H}
window/stretch/mode="canvas_items"
window/stretch/aspect="keep"
window/handheld/orientation=${content.orientation === 'portrait' ? 1 : 0}

[input_devices]

pointing/emulate_touch_from_mouse=true
pointing/emulate_mouse_from_touch=true

[rendering]

renderer/rendering_method="gl_compatibility"
renderer/rendering_method.mobile="gl_compatibility"
environment/defaults/default_clear_color=Color(${rgb(sky)}, 1)
anti_aliasing/quality/msaa_2d=1
textures/default_filters/use_nearest_mipmap_filter=false

[gui]

theme/default_font_multichannel_signed_distance_field=true
`;
}

export function renderGodotReadme({ content, plan }) {
  const g = content.genre;
  const isHook = g === 'hook';
  const controls = (content.help && content.help.controls) || (isHook
    ? ['点击画面发射钩爪（再点提前收回）', '回收时下滑加速（消耗 1 点体力）', 'Esc / P 暂停']
    : ['点空格放兵；点两个同级单位合成', '再点已选中的单位出售（返还 40%）', 'Esc / P 暂停']);
  return `# ${content.title} · Godot 4.8 原生工程

> 由 **小宝游戏引擎** 生成 · 运行时 **Godot 4.8 / GDScript** · 引擎 ${content.engine || 'godot'} / runtime \`${content.runtime || 'godot-gdscript'}\`
> 同一个 \`content.json\` 与设计 token 同时驱动 HTML5（JS 原型，推荐先做）与 Cocos Creator 3.8 工程；本目录是 **Godot 原生版**。

## 一键跑起来

\`\`\`bash
# 需要 Godot 4.8（PATH 或 /Applications/Godot.app）
godot --path . --resolution ${content.designResolution.width}x${content.designResolution.height}   # 直接运行
godot -e --path .                                                                                      # 用 Godot 编辑器打开（改场景/脚本/资源）
\`\`\`

> 没有 \`godot\` 命令？macOS 可用 \`/Applications/Godot.app/Contents/MacOS/Godot\`；或者从 https://godotengine.org/download 装一份。
> 第一次打开会导入资源（\`.godot/\`）。不需要 Node / Cocos / 浏览器。

## 操作与目标

- 目标：${(content.help && content.help.goal) || ''}
${controls.map((c) => `- ${c}`).join('\n')}
- 关卡：${content.levels.length} 关 · 方向：${content.orientation} · 设计分辨率 ${content.designResolution.width}×${content.designResolution.height} · 固定步长 1/60
- 存档：\`user://dsg_<slug>_v1.json\`（本地 JSON，版本化；设置里可清除）

## 工程结构

| 路径 | 说明 |
|---|---|
| \`project.godot\` / \`main.tscn\` | Godot 4.8 工程配置 / 入口场景（Control + app.gd） |
| \`content.json\` | 全部内容：关卡 / 波次 / 数值 / 主题 / 帮助（与 HTML、Cocos 同源） |
| \`scripts/app.gd\` | 游戏壳：标题 / 选关 / 战斗 HUD / 暂停 / 结算 / 设置 / 结局 / 输入 / 存档 / 音效合成 / 截图 CLI |
| \`scripts/rules/\` | **纯逻辑规则**（\`merge_rule.gd\` / \`hook_rule.gd\`）；headless 可跑 bot 逐关仿真 |
| \`scripts/views/\` | 2D 即时绘制（调色板 / 粒子 / 网格 / 钩爪 / 飘字 / 打击感） |
| \`scripts/rng.gd\` / \`save_store.gd\` / \`gd_util.gd\` | 确定性 PRNG / 版本化存档 / 绘制与文本小工具 |
| \`tools/godot_sim.gd\` | headless 逐关仿真（bot 通关 + 摆烂反例） |
| \`design/game-spec.json\` | 规格（若从资料/规格生成） |
| \`production/\` | 设计文档包 + 24 门禁 + 验收证据（由 \`game_docs\` / \`game_check\` 写） |
| \`shots/\` | Godot 真机截图（\`godot-title.png\` / \`godot-play.png\`） |
| \`godot-check.json\` | 本次验收报告（runId / 检查 / 仿真 / 截图） |

## 改什么（推荐顺序）

| 想改 | 改哪里 |
|---|---|
| 关卡 / 数值 / 波次 | \`content.json\`（或 \`design/game-spec.json\` 后重新生成；\`content\` 直接手改也行） |
| 规则 / 平衡 | \`scripts/rules/*_rule.gd\`（纯逻辑，无渲染依赖） |
| 画面 / 动效 | \`scripts/views/*_view.gd\` |
| 壳层 / 按钮 / HUD | \`scripts/app.gd\` |
| 主题 / 颜色 | \`content.json → theme.palette\`（\`#rrggbb\` / \`rgba()\` 都支持） |

## 验收 / 仿真 / 截图

\`\`\`bash
# 1) 无头脚本校验（解析错误/启动错误）
godot --headless --path . --quit-after 5
# 2) 逐关机器人仿真（bot 全通关 + 不操作不通关）
godot --headless --path . --script tools/godot_sim.gd -- --out=shots/godot-sim.json
# 3) 真机截图（需要桌面；会短暂弹窗）
godot --path . --resolution ${content.designResolution.width}x${content.designResolution.height} --quit-after 600 -- --shot=shots/godot-title.png --shot-after=0.9
godot --path . --resolution ${content.designResolution.width}x${content.designResolution.height} --quit-after 600 -- --shot=shots/godot-play.png --shot-after=1.0 --level=1 --auto --warmup=${isHook ? 7.5 : 40}
# 或走插件：game_check({dir}) / game_build({dir})
\`\`\`

\`--warmup=秒\` 会不渲染地快进机器人到指定时间，\`--shot-after=秒\` 到点保存截图后自动退出；\`--scene=title|levels|settings|ending\` 可直接切屏；\`--level=N\` 直接进关。

## 导出（Godot 编辑器）

- 打开 \`godot -e --path .\` → 项目 → 导出 → 添加 Web / macOS / Windows / Linux → 导出项目。
- 若无导出模板，点 Project → Export → 安装模板（或从 godotengine.org 下载同版本 export templates）。
- 本生成器只保证 headless 校验 + 真机截图 + 规则仿真；平台包由 Godot 官方导出链完成。
- 可选：\`godot --headless --path . --export-release "Web" build/web/index.html\`（需已装 Web 导出模板）。

## 与 HTML / Cocos 版本的关系

- **HTML5 / JS（推荐首选原型）**：最快迭代 + 实时预览 + 选区 AI 改 + 视频审片 + 24 门禁，先在这里把玩法做对。
- **Cocos Creator 3.8**：跨端发行（Web / Android / iOS / 鸿蒙），原生工程 + Prefab。
- **Godot 4.8（本工程）**：开源原生管线 · GDScript · 轻量可读；同一份 \`content.json\` 和数值表；桌面/移动导出走 Godot 官方模板。

## 元信息

- 方向 ${content.orientation} · 关卡 ${content.levels.length} · 种子 ${(content.config && content.config.seed) || plan?.seed || ''}
- 主题 ${content.theme?.name || ''}（${content.theme?.id || ''}） · 引擎 ${content.engine || 'godot'} / ${content.runtime || 'godot-gdscript'}
- 3D 介绍：本插件介绍页的《星陨之门》是概念演示；实际游戏引擎产出以本工程 / HTML / Cocos 为准。
`;
}

function iconSvg(content) {
  const accent = (content.theme && content.theme.palette && content.theme.palette.accent) || '#ffcf5c';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#141a2e"/><stop offset="1" stop-color="#2a1a3a"/></linearGradient></defs>
<rect width="128" height="128" rx="28" fill="url(#g)"/>
<circle cx="64" cy="64" r="38" fill="none" stroke="${accent}" stroke-width="5" opacity=".9"/>
<circle cx="64" cy="64" r="22" fill="none" stroke="${accent}" stroke-width="3" opacity=".55"/>
<path d="M64 28l8 22 22 8-22 8-8 22-8-22-22-8 22-8 8-22z" fill="${accent}"/>
</svg>
`;
}

export function writeGodotProject({ dir, content, plan, spec, runId }) {
  const slug = content.slug || (content.genre + '-' + ((content.config && content.config.seed) || plan.seed || 1).toString(36));
  const W = content.designResolution.width;
  const H = content.designResolution.height;
  const c = { ...content, engine: GODOT_ENGINE, runtime: GODOT_RUNTIME, slug };
  write(path.join(dir, 'project.godot'), renderProjectGodot({ content: c }));
  write(path.join(dir, 'main.tscn'), fs.readFileSync(path.join(SRC, 'main.tscn'), 'utf8'));
  write(path.join(dir, 'icon.svg'), iconSvg(c));
  write(path.join(dir, 'content.json'), JSON.stringify(c, null, 2) + '\n');
  if (fs.existsSync(path.join(SRC, 'export_presets.cfg'))) write(path.join(dir, 'export_presets.cfg'), fs.readFileSync(path.join(SRC, 'export_presets.cfg'), 'utf8'));
  copyDir(path.join(SRC, 'scripts'), path.join(dir, 'scripts'));
  if (fs.existsSync(path.join(SRC, 'fonts'))) copyDir(path.join(SRC, 'fonts'), path.join(dir, 'fonts'));
  copyDir(path.join(SRC, 'tools'), path.join(dir, 'tools'));
  // Runner helper for non-macOS / custom Godot paths
  write(path.join(dir, 'tools', 'run.sh'), `#!/bin/bash
# Run this Godot project. Usage: tools/run.sh [extra godot args...]
set -euo pipefail
cd "$(dirname "$0")/.."
GODOT_BIN="\${GODOT_BIN:-}"
if [ -z "$GODOT_BIN" ]; then
  if command -v godot >/dev/null 2>&1; then GODOT_BIN="$(command -v godot)"
  elif [ -x /Applications/Godot.app/Contents/MacOS/Godot ]; then GODOT_BIN=/Applications/Godot.app/Contents/MacOS/Godot
  else echo "Godot 4.8 not found; set GODOT_BIN or install from https://godotengine.org/download" >&2; exit 1; fi
fi
exec "$GODOT_BIN" --path . --resolution ${W}x${H} "$@"
`);
  fs.chmodSync(path.join(dir, 'tools', 'run.sh'), 0o755);
  write(path.join(dir, '.gitignore'), '.godot/\nbuild/\n*.import\n*.uid\n');
  const manifest = {
    generator: 'dsh-game-studio', engine: GODOT_ENGINE, runtime: GODOT_RUNTIME, godot: GODOT_MIN_VERSION,
    slug, gameId: c.gameId, title: c.title, subtitle: c.subtitle, tagline: c.tagline,
    genre: c.genre, theme: c.theme && c.theme.id, orientation: c.orientation, levels: c.levels.length,
    seed: (c.config && c.config.seed) || plan.seed, brief: plan.brief || '',
    plan: plan.reason || null, createdAt: new Date().toISOString(),
  };
  write(path.join(dir, 'game.json'), JSON.stringify(manifest, null, 2) + '\n');
  write(path.join(dir, 'README.md'), renderGodotReadme({ content: c, plan }));
  write(path.join(dir, 'docs', 'GODOT.md'), renderGodotReadme({ content: c, plan }));
  fs.mkdirSync(path.join(dir, 'shots'), { recursive: true });
  return { W, H, slug, files: ['project.godot', 'main.tscn', 'content.json', 'scripts/app.gd', 'README.md'] };
}
