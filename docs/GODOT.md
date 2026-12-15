# Godot 4.8 / GDScript 原生运行时（v2.4）

> **一句话**：同一个 `content.json`，一键生成「Godot 4.8 原生工程」——真 `project.godot`、真 GDScript 规则/视图、真机窗口截图、headless 逐关仿真、Web 导出能在星夜工作台里直接玩。
>
> 适用基因（当前）：**merge（合成塔防） / hook（钩爪打捞）**；其它基因请先用 HTML5（默认推荐）或 Cocos。要求：Godot **4.8.stable**（`/Applications/Godot.app` 或 `GODOT_BIN`/PATH 里的 `godot`）。Web 导出需要 4.8.stable export templates。

## 1. 生成一个 Godot 工程

```bash
# 一句话（描述里有 Godot 会自动选；也可显式 --engine godot）
node engine/forge.mjs forge --brief "做一个合成塔防，横屏 8 关，糖果童话" \
  --dir games/tower-merge-godot --engine godot --title "糖果森林合成记"

# 素材：竖屏钩爪
node engine/forge.mjs forge --brief "做一个海底钩爪打捞，竖屏 6 关" \
  --dir games/hook-godot --engine godot --orientation portrait

# 以资料/规格走：先 game_spec build（engine=godot），再 forge --spec
node engine/forge.mjs spec --dir work/proj --brief "做一个合成塔防，8 关，横屏" --engine godot --genre merge
node engine/forge.mjs forge --spec work/proj/design/game-spec.json --dir games/spec-godot
```

仓库里两个来自本引擎、已通过 `game_check` 的 Godot 样例：

| 样例 | 类型 | 目录 | 关键结果 |
|---|---|---|---|
| 糖果森林合成记 | 横屏 1280×720 · merge · 8 关 | [`samples/godot-tower-merge/`](../samples/godot-tower-merge/) | bot 8/8、摆烂 0/8、真机截图、Web 导出 45.9MiB |
| 珊瑚海打捞记 | 竖屏 720×1280 · hook · 6 关 | [`samples/godot-hook-salvage/`](../samples/godot-hook-salvage/) | bot 6/6、摆烂 0/6、真机截图、工作台内实测可玩 |

截图：`samples/godot-tower-merge/shots/godot-{title,play}.png`、`samples/godot-hook-salvage/shots/godot-{title,play}.png`；工作台实机图见 [`evidence/v2.4-godot/`](../evidence/v2.4-godot/README.md)。

## 2. 工程里有什么

```
game.json                     engine=godot, runtime=godot-gdscript, 题材/关卡/种子等
project.godot                 Godot 4.8 工程配置（GL Compatibility / 视口 / 画布拉伸 / 触控映射）
main.tscn                     入口场景（Control + scripts/app.gd）
export_presets.cfg            Web 预设（thread_support=false，无需 COOP/COEP）
content.json                  ★ 与 HTML / Cocos 同源的全部内容（关卡 / 波次 / 数值 / 主题 / 帮助）
icon.svg                      程序生成的项目图标
fonts/                        Noto Sans SC Regular + Bold（OFL）—— Web 导出也能显示中文
scripts/
  app.gd                      壳层：标题 / 选关 / 战斗 HUD / 暂停 / 结算 / 设置 / 结局 / 输入 / 存档 / 音效合成 / 截图 CLI
  gd_util.gd                  调色板解析 / 渐变 / 柔光 / 文字排版 / 圆角 / 环形 / 文本换行（含中文行首禁则）
  rng.gd                      mulberry32 确定性 PRNG（与 JS/TS 对照）
  save_store.gd               user://dsg_<slug>_v1.json 版本化存档（星级/解锁/最佳/设置/清档）
  rules/merge_rule.gd         纯逻辑：网格合成、相邻增益、出售、波次、胜负/星级、bot、事件流
  rules/hook_rule.gd          纯逻辑：摆动、发射、回收、重量、体力加速、配额、倒计时、补货、bot
  views/merge_view.gd         立即绘制：渐变/星尘/路径带/山门/5×4 格/单位/敌人/弹道/飘字/粒子
  views/hook_view.gd          立即绘制：海/月/水波/光柱/气泡/打捞物菱形/绳/钩爪/加速环/连击
tools/
  godot_sim.gd                headless 逐关仿真（bot 全通关 + 摆烂反例 → JSON）
  run.sh                      GODOT_BIN 自适应运行封装
shots/                        godot-title.png / godot-play.png / godot-sim.json
godot-check.json              本次验收报告（结构/加载/Web 导出/仿真/截图/构建/审计）
production/                   AI 工作室文档包 + 24 门禁（同 HTML/Cocos）
design/                       spec 资料工程带来的规格与追溯
AGENT-CONTRACT.md             给人和 Agent 的协作边界（Godot 专用路径与命令）
README.md / docs/GODOT.md     本工程的使用说明
```

`content.json` 里的 `theme.palette` 同时作用于三档；调色板支持 `#rgb` / `#rrggbb` / `#rrggbbaa` / `rgb()` / `rgba()`。

## 3. 直接运行 / 编辑器 / 截图 / 仿真

```bash
# 运行（需要桌面；会弹 1280×720 或 720×1280 窗口）
godot --path . --resolution 1280x720
godot -e --path .                                   # Godot 编辑器：改场景/脚本/资源/导出

# 无头加载（捕获 GDScript 解析/运行错误）
godot --headless --path . --quit-after 5

# 逐关 bot 仿真（纯规则，不渲染；很快：merge 8 关 ~1.1s，hook 6 关 ~0.1s）
godot --headless --path . --script tools/godot_sim.gd -- --out=shots/godot-sim.json

# 真机截图：0.9s 后保存标题；--warmup=40 不渲染快进 40 秒后截战斗（都是自动机器人）
godot --path . --resolution 1280x720 --audio-driver Dummy --quit-after 1200 -- \
  --shot=shots/godot-title.png --shot-after=0.9
godot --path . --resolution 1280x720 --audio-driver Dummy --quit-after 3000 -- \
  --shot=shots/godot-play.png --shot-after=1.0 --level=1 --auto --warmup=40

# 或走插件（推荐）：加载 + 仿真 + 截图 + Web 导出 + 报告 + 门禁
node engine/forge.mjs check --dir samples/godot-tower-merge
node engine/forge.mjs build --dir samples/godot-tower-merge     # 只做加载校验 + Web 导出（快）
```

CLI 参数（`--` 后）：`--shot=<png>`、`--shot-after=<秒>`、`--level=<id>`、`--scene=title|levels|settings|ending`、`--auto`、`--seed=<int>`、`--warmup=<秒>`。
`--warmup` 只在启动时快进规则（不渲染、不写屏），用于稳定复现某个时刻的截图；不影响正常游玩。

游戏内：鼠标/触屏点按（`app.gd` 用 `_gui_input` 做按钮命中；play 时把坐标传给规则）；`Esc` / `P` 暂停；标题 `Enter/Space` 开始、结算 `Enter/Space` 下一关。
存档在 `user://dsg_<slug>_v1.json`（macOS: `~/Library/Application Support/Godot/app_userdata/<项目名>/`）；设置里可清档；坏档/未来版本自动回退。

## 4. 验收都在做什么（`checkGodot`）

`godot-check.json` 的 `checks[]` 与 `stats`：

| 检查 | 做法 | 通过条件 |
|---|---|---|
| `structure` | 检查 `project.godot` / `main.tscn` / `content.json` / 核心脚本 / `tools/godot_sim.gd` | 齐备、JSON 可读、designResolution 有效 |
| `environment` | `findGodot()`：`GODOT_BIN` → `/Applications/Godot.app/...` → PATH | 能跑 `--version` 且为 4.x |
| `parse` | `godot --headless --path . --quit-after 5` | exit 0 且无 `SCRIPT ERROR` / `Parse Error`（4.8 会把 `:=` Variant 推断当 error——已全部修） |
| `web-export` | `godot --headless --export-release "Web" build/web/index.html` | 有 index.html/js/wasm/pck 且 >5MiB；`thread_support=false`；无 ERROR |
| `sim` | `tools/godot_sim.gd` | bot 全关赢 + 摆烂 0 关赢（逐关记录在 `stats.sim.levels`） |
| `browser` | 真机窗口跑 2 次：标题 / 第 1 关 bot（`--warmup`） | 两张 PNG 存在 >5KB、stdout 有 `[godot_shot] saved=`、无 SCRIPT ERROR；记录 FPS 与 `[godot_state]` |
| `build` | 统计工程文件（排除 build/.godot 等）+ 记录 Web 导出 | `stats.build.ok=true`；Web 导出信息在 `stats.build.web` |
| `audit` | 证据说明（bot 全通关 / 摆烂 0 / 真机截图） | 仅记录；独立深度审计不适用 Godot 档（G24 保持未评估） |

- `report.stats.browser` 兼容门禁 G19（`status / viewport / scene / fps / shots`）；`stats.build` 兼容 G16；G17/G18 读 `stats.sim`。
- 当前 Godot 档门禁实测：**17 pass · 1 warn（G12 调色板对比度） · 0 fail · 4 unevaluated（G11 输入可达性 / G21 视觉清单 / G22 策略退化 / G24 独立审计） · 2 manual（G20 发布/法务、G23 真人盲测）** —— 与 HTML 档相同的"未评估不冒充通过"口径。
- 真实运行在 Godot 窗口（`--audio-driver Dummy` 静音）；检查会在桌面短暂弹窗，结束后自动退出。无头模式没有渲染设备，**不能在 `--headless` 下截图**（Godot 的 dummy renderer 拿不到 texture）。

### 仿真的两个反例（为什么可信）

- `bot`: 每 0.18s 决策：能合就合（同级低→高）→ 有空位且金币够就放兵（优先离路径最近的格）→ 满盘卖最低级。merge 8 关全通关（约 55–87s 游戏内时间）；hook 6 关全通关（约 10–22s）。
- `idle`: 完全不操作，只跑 `update()` 直到时间上限 150s → 每一关都输（`idleWins: 0`）。防止"不管怎样都会赢"的假难度。
- 仿真与截图用的是同一份规则；`--warmup` 的机器人操作与正常 `--auto` 相同。

## 5. Web 导出 & 星夜工作台实时预览（已实测）

Godot 4.8 的 Web 导出可以**不用多线程、不用 COOP/COEP**：

- 模板安装（一次）：下载 `Godot_v4.8-stable_export_templates.tpz`（约 1.35GB），把 `templates/web_nothreads_release.zip`、`web_nothreads_debug.zip`、`version.txt` 解到
  `~/Library/Application Support/Godot/export_templates/4.8.stable/`（注意目录名是完整版本 `4.8.stable`）。
  未安装时 `web-export` 记为未评估，`build` 仍可做原生校验/截图。
- 预设写在工程根 `export_presets.cfg`：`variant/thread_support=false`、`variant/extensions_support=false`、`html/canvas_resize_policy=2`、`export_path="build/web/index.html"`。
- 导出命令：`godot --headless --path . --export-release "Web" build/web/index.html`（本机 ~3–4s，产出 12 个文件、约 45.9 MiB，其中 wasm 32MB + pck 15.7MB 含字体）。
- **无需 COOP/COEP**；MIME：`.wasm application/wasm`、`.pck application/octet-stream`（hub 已补 `.pck`）。hub 的 `previewRoot` 对 Godot 指向 `build/web`。
- 实测：
  - 无头 Chrome 158 / SwiftShader WebGL2：加载约 2–3s，~60fps，无异常；标题与中文显示正常（内嵌 Noto Sans SC 后）。
  - **DSH 星夜工作台**：`engine=godot` 工程出现在工程下拉（Godot 徽章）；预览 iframe 真加载 Godot Web 构建；在预览里点「开始游戏」进入第 1 关并实时游玩（`evidence/v2.4-godot/04-workbench-godot-web-play.jpg`）。
  - `game_preview({action:'capture'})` 也可用；但 shell 的「自动演示」/选区节点命中依赖 `window.__game` 调试接口，Godot 画布目前返回 safe fallback（`generic` / 区域选择）；需要点击游戏内按钮时请手动或按坐标点。
- 为什么 **Web 版必须内嵌字体**：Godot Web 里 `SystemFont` 没有可用的系统中文字体（会 tofu）。`U.make_font()` 优先加载 `res://fonts/NotoSansSC-{Regular,Bold}.otf`，桌面端也可用；字体来自 Noto CJK（SIL Open Font License 1.1，`fonts/OFL.txt` 随工程）。
- 别忘了 `build/` 与 `.godot/` 已进工程 `.gitignore`：源码提交后，重新 `game_build` 就能再次导出（前提：本机有模板）。

## 6. 渲染与手感（与 HTML/Cocos 的关系）

- `views/*View.gd` 是**独立重画**，不是 Qt/QML/WebView 包装：渐变、柔光圆、圆角、环形、菱形、粒子、飘字、屏幕抖动、描边都是 Godot 2D `_draw` 原语。
- 视觉 token 直接读 `content.theme.palette`；同一主题的配色/英文名/关卡文案与 HTML/Cocos 同源。
- 字体：Noto Sans SC（Regular/Bold）；所有文本用 `U.draw_text` / `draw_text_c` 做基线校正；中文折行带行首禁则。
- 音效：运行时合成（点击/放兵/合成/金币/受击/胜利/失败 + 4 秒循环主题音，按 `theme.music.tempo/root/scale`），受设置里的音乐/音效开关控制；没有音频文件依赖。
- 与 HTML 的差异：字体/渲染细节（抗锯齿、渐变/柔光近似）、UI 位置、动画/粒子细节；数值与规则相同（要求通关）。
- 目前 Godot 没有：手选 `--bridge` 之类旧运行时、自动演示（`__game` 桥）、AI 选区精准改写（可用区域/直接对话改 `scripts/*.gd`）、Cocos 的 Prefab 编辑器。选区/工作台 UI 适配见 §5。

## 7. 覆盖面与已知边界

- **基因**：merge / hook。`engine=godot` + 其它基因 → CLI receipt `error.code = E_ENGINE_GENRE`（提示用 html/cocos），不会悄悄降级。
- **关卡数**：merge 默认 8、hook 默认 6（同 native 默认）；`--levels` 在 native 路径按默认模板，极端规模请改 `content.json`。
- **`game_spec update`**：仍只支持 `cocos-native` 的字段级合并；Godot 档请用 spec → 重新 forge（或手改 `content.json`/`scripts` 后 `game_check`）。Godot 支持 spec 驱动**首次生成**（`game_spec build` → `forge --spec`，已实测通过）。
- **平台导出**：只验证了 Web 导出与 macOS 本机运行；Android/iOS/Windows 的导出模板与签名未验证。用 Godot 编辑器安装对应模板后按官方流程导出。
- **无头/无桌面环境**：`parse`/`sim` 可跑；`browser` 截图需要桌面窗口，无桌面会失败（不会冒充通过）。CI 上可设 `--no-browser`（→ 未评估）。
- **Windows/Linux**：`findGodot()` 支持 `GODOT_BIN`/PATH；字体与脚本跨平台；但本机只在 macOS Apple Silicon 实测。
- **独立审计/视觉清单/策略退化**：Godot 档未实现独立 audit/视觉量测/多策略 bot-batch（门禁如实 unevaluated）；HTML/Cocos 档已有。
- **Noto 字体**：OFL 1.1；随工程分发时保留 `fonts/OFL.txt` 即可。

## 8. 实现索引（给改引擎的人）

| 文件 | 作用 |
|---|---|
| `engine/godot/scripts/rules/merge_rule.gd` | merge 规则（TS 版移植）；`setup(content, level, rng, W, H)` → `update/tap/bot/snapshot/drain_events/result/debug/get_status` |
| `engine/godot/scripts/rules/hook_rule.gd` | hook 规则；`tap/boost/swipe/bot/...` |
| `engine/godot/scripts/views/merge_view.gd` / `hook_view.gd` | `init_view(palette,W,H)` → `tick(dt)` / `on_events(events)` / `draw(ci,s,level)` |
| `engine/godot/scripts/app.gd` | 场景/输入/CLI/存档/音效合成；`_draw()` 分屏绘制；`_process` 固定 1/60 步；`buttons` 每帧重建 |
| `engine/godot/scripts/gd_util.gd` | `col()` `with_alpha()` `mix()` `make_font()` `draw_gradient()` `draw_soft_circle()` `draw_text()` `wrap_text()`… |
| `engine/godot/scripts/rng.gd` / `save_store.gd` | PRNG / 存档 |
| `engine/godot/tools/godot_sim.gd` | SceneTree 脚本；`_init()` 里读 content、逐关 bot + idle，写 `GODOT_SIM_JSON_BEGIN..END` 和 `--out` JSON |
| `engine/godot/project.godot` 模板（生成器内联） | `renderProjectGodot()`：GL Compatibility、viewport/window override、canvas_items/keep、触控映射、默认清屏色 |
| `engine/lib/godot-build.mjs` | `writeGodotProject()`：写工程/复制脚本/字体/预设/README/game.json |
| `engine/lib/godot-check.mjs` | `findGodot()` / `checkGodot()` / `buildGodot()` / `exportGodotWeb()` / `godotTemplatesDir()` |
| `engine/lib/forge.mjs` | `engine=godot` 分支（plan / forge / rebuild / checkProject）；`ENGINE_OPTIONS` |
| `engine/lib/spec.mjs` | `RUNTIMES` 加 `godot-gdscript`、`defaultImplementation` Godot 路径 |
| `engine/lib/studio.mjs` | `loadProjectContent()` 读 `content.json`；门禁 G16/G19 文案；Godot 风险条目 |
| `engine/studio/projects.mjs` | `projectMeta()` → engine=godot / previewRoot=build/web；stamps/来源文件/buildStamp/sourceNewer |
| `engine/studio/hub.mjs` | `.pck` MIME；Godot 走通用静态预览（`/g` 不拦 build/web 内文件） |
| `client.js` | `proj.engine.godot`、Godot 徽章/图标、构建状态 chip、stale 提示 |

### 加一个新基因（未来工作）

1. 写 `scripts/rules/<genre>_rule.gd`（纯逻辑、`setup/update/bot/snapshot/drain_events/result/debug/get_status`）；
2. 写 `scripts/views/<genre>_view.gd`（`init_view/tick/on_events/draw`）；
3. 在 `app.gd` 的规则/视图构造分支里接上（当前是 `genre == "hook"` else merge 的二元判断）；
4. `godot_sim.gd` 已按 `content.genre == "hook"` 分发，加分支；
5. 把 `GODOT_SUPPORTED_GENRES`、`engine/godot` 模板与测试补齐；建议先对照 HTML/TS 规则与 bot，用 `bot` 全通关 + 摆烂 0 作为门槛。

## 9. 复现证据

- `samples/godot-tower-merge/godot-check.json`（runId `20261215-182936-36715-9f2814`）
- `samples/godot-hook-salvage/godot-check.json`
- `evidence/v2.4-godot/README.md`：截图/工作台/规划输出/命令记录索引
- `engine/godot/tools/godot_sim.gd` 输出 JSON：`samples/*/shots/godot-sim.json`
