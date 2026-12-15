# 引擎选择指南：JS / Cocos / Godot（v2.4）

> 用户问「我们该用 JS 直接做，还是 Cocos，还是 Godot？」时，先看这一页。
> 结论先说：**首版原型、玩法探索、实时预览 → 一律先用 HTML5/JavaScript。**
> 玩法、数值、手感被验证之后，再根据发行与团队需要，把**同一份 `content.json`** 交给 Cocos Creator 3.8 或 Godot 4.8 出原生工程。

## 1. 十秒钟决策树

```
你在做什么阶段？
├─ 刚有想法 / 找玩法 / 调数值 / 做 AI 迭代与预览
│     → engine=html（默认；零依赖单文件；实时预览、选区 AI 改、视频审片、24 门禁）
│
├─ 玩法成立，要做正式工程 → 目标平台是什么？
│  ├─ 要 Cocos 生态 / Prefab + Inspector / Android·iOS·鸿蒙渠道包
│  │     → engine=cocos（Cocos Creator 3.8；cocos-native 支持 merge / hook，其余基因可用 cocos-bridge）
│  ├─ 要开源原生管线 / GDScript / Godot 编辑器 / 桌面或移动导出
│  │     → engine=godot（Godot 4.8 / GDScript；当前支持 merge / hook）
│  └─ 只要网页 / 小游戏平台 / 邮件试玩包
│        → 继续 engine=html，导出 dist/<名>.html 即可
│
└─ 还没想清楚？→ game_plan({brief}) 的 engineOptions 会再次把推荐（html）摆在你面前。
```

`game_plan` / `game_genres` 现在返回：

- `engineOptions`：每个引擎的 `{id, name, recommended, bestFor}`；
- `recommendedEngine: "html"`；
- `engineGenreSupport`：`godot: ["merge","hook"]`、`cocos-native: ["merge","hook"]`（`cocos-bridge` 覆盖全部 HTML 基因）；
- 若指定 `engine: "godot"` 而基因暂不支持，`forge` 会返回 `E_ENGINE_GENRE` 并建议先用 html 或 cocos，不会悄悄降级。

## 2. 横向对比（v2.4 实测口径）

| 维度 | HTML5 / JS（默认 · 首推） | Cocos Creator 3.8 | Godot 4.8 / GDScript |
|---|---|---|---|
| 一句话定位 | 玩法原型与实时迭代，最快 | Cocos 生态的跨端正式工程 | 开源原生管线，轻量 GDScript |
| 交付物 | `dist/<名>.html` 单文件，双击即玩 | 原生 Cocos 工程 + `build/web-mobile/index.html` | 原生 Godot 工程 + `build/web/index.html`（Web 导出）+ 真机截图 |
| 生成时长（本机） | 秒级（写文件+单文件打包） | 首次 40–60s（CLI 构建），缓存后 5–20s | 写工程 <1s；Web 导出 ~3s；全量 `game_check` ~15–25s |
| 构建方式 | 自写零依赖单文件打包 | Cocos CLI（Creator 3.8.8） | Godot 4.8 免编译加载；Web 导出需 4.8 export templates（一次安装） |
| 规则仿真 | Node 逐关 bot + 摆烂反例 + bot-batch 多策略 | Cocos 运行时内同一份规则逐关仿真 | `tools/godot_sim.gd` headless 逐关 bot + 摆烂反例（实测 merge 8/8, idle 0/8；hook 6/6, idle 0/6） |
| 画面验证 | 无头 Chrome 真跑 + 截图 + 视觉清单 | 无头 Chrome(WebGL) 启动/战斗/结算 + 截图 | **Godot 真机窗口**截图（标题 + 战斗）+ 无头 Chrome 跑 Web 导出 |
| 实时工作台 | 源码直出 iframe；选区 AI 改、自动演示、视频审片全链路 | 构建产物 iframe；选区可读节点/按钮 | **Web 导出 `build/web` iframe（已实测可玩）**；自动演示/选区对画布为 best-effort |
| 渲染实现 | Canvas2D 立即模式，质量最高、最贴设计 | Cocos Graphics + Label 桥（近似项：径向光晕/阴影/虚线） | Godot `_draw` 立即模式重画（同调色板、粒子、飘字、圆角、渐变；另有实时合成音效） |
| 中文渲染 | 浏览器系统字体 | Cocos Label | 内置 **Noto Sans SC**（Regular 8.3MB + Bold 8.5MB，OFL）；Web 导出不再 tofu |
| 性能（本机参考） | 60fps | 无头软件渲染 ~20–26fps；真机 60fps | 真机窗口 134–144fps（merge 截图 run）；无头 Chrome SwiftShader ~60fps |
| 支持基因 | 全部（6+ 基因，24–60 关扩展） | cocos-native：**merge / hook**；cocos-bridge：全部 | **merge / hook** |
| 引擎版本 | 浏览器 | Cocos Creator 3.8.8 | Godot 4.8.stable |
| 最小依赖 | 无 | Cocos Creator 安装 | Godot 4.8 可执行；Web 导出需模板 |

> 数字来自本机 macOS Apple Silicon 2026-12 的实测（见 `evidence/v2.4-godot/`）；无头 SwiftShader 的 FPS 只用于回归对比，不代表真机。

## 3. 三种开发方式分别得到什么

### 3.1 HTML5 / JavaScript（默认；推荐先做）

- **速度**：`game_forge` 默认 `engine=html`，写工程 → 打包单文件 → 逐关仿真 → 无头浏览器 → 24 门禁，几十秒内可迭代一轮。
- **AI 闭环最完整**：实时预览、选区块 → 模型看图 → 精准 find/replace → 自动验收 → 失败回滚（`game_ai_edit`）、5 角色 AI 开发引导（`game_director`）、录视频 + 多模态审片（`game_video`）都为 HTML 引擎做了最深的适配。
- **所有基因**（merge / hook / horde / survivor / sort / idle …）只在 HTML 档完整覆盖；新玩法探索永远先走这里。
- 适用：原型、IAA 试玩、网页、小游戏平台、发朋友试玩、给 AI 看。

### 3.2 Cocos Creator 3.8

- 真实场景层级（Canvas/GameRoot/WorldRoot/UIRoot/7 屏）、4 个 Prefab、Inspector 可改序列化字段、PNG/WAV 资源、稳定 uuid。
- 用 Cocos CLI 构建 `web-mobile`，再按团队流程接 Android/iOS/鸿蒙 SDK。
- `cocos-native` 与 `cocos-bridge` 两种：前者真实原生工程（merge / hook），后者旧 Canvas 桥（覆盖全部 HTML 基因）。
- 适用：团队已有 Cocos 管线、需要 Prefab/编辑器/渠道发行。

### 3.3 Godot 4.8 / GDScript（v2.4 新）

- **真原生**：`project.godot` + `main.tscn` + `scripts/`（规则/视图/壳层）+ `content.json` + `export_presets.cfg`，可用 Godot 4.8 编辑器打开、运行、导出。
- **同一份内容**：`buildNativeContent` 产出的 `content.json` 与 HTML/Cocos 同源；主题调色板、关卡、数值、帮助文案逐字一致。
- **完整验收链**：headless 加载检查 → 逐关机器人仿真（含摆烂反例）→ Godot 真机截图（标题/战斗）→ Godot Web 导出 → `godot-check.json` → 24 门禁。
- **工作台真预览**：Web 导出（`thread_support=false`，无需 COOP/COEP）落在 `build/web/`，hub 以 iframe 加载；实测在 DSH 星夜工作台里能点「开始游戏」并游玩（见 `evidence/v2.4-godot/04-workbench-godot-web-play.jpg`）。
- **程序化美术与音效**：2D 立即绘制（背景渐变/柔光/星尘/格子/钩爪/飘字/粒子），音效与循环音乐在运行时合成，无外部素材依赖。
- 适用：开源/自有原生管线，轻量、可读、可改；想学/教引擎；Godot 团队。
- 详情与限制：[docs/GODOT.md](GODOT.md)。

## 4. 怎么切换 / 迁移

```bash
# 1) 先用 JS 把玩法做对（默认，可省略 --engine）
node engine/forge.mjs forge --brief "做一个合成塔防，横屏 8 关" --dir games/demo-js

# 2) 同题材生成 Godot 原生工程（同一 brief，同种子可复现同一套关卡/数值）
node engine/forge.mjs forge --brief "做一个合成塔防，横屏 8 关" --dir games/demo-godot --engine godot

# 3) 或进入 Cocos
node engine/forge.mjs forge --brief "做一个合成塔防，横屏 8 关" --dir games/demo-cocos --engine cocos

# 对话里：game_forge({brief:"...", dir:"...", engine:"godot"})；说“用 Godot 做”也会自动识别。
```

- 从 HTML → 原生：**content 同源**（关卡、主题、数值）天然一致；渲染层各自一套（HTML Canvas2D / Cocos Graphics / Godot `_draw`），观感会有细节差（按各自截图验收）。
- 自定义规则：HTML 改 `js/rules/<genre>.js`；Cocos 改 `assets/scripts/rules/<genre>.ts`；Godot 改 `scripts/rules/<genre>_rule.gd`。三者是独立实现，**不会自动同步手改**——改完请分别在对应档跑 `game_check`。
- 想从 JS 移植到 Godot：`docs/AI-GAME-ROADMAP.md` 的「跨引擎等价性」是目前最值得做的下一步；当前 Godot 覆盖 merge/hook 两基因的规则/视图。

## 5. 一句话建议（可直接回给用户）

> **先用 JS 做。** 它最快、AI 闭环最全、能先验证好不好玩；玩法成立后，要 Cocos 生态就走 `engine=cocos`，要轻量开源原生管线就走 `engine=godot`。三档共用同一份内容，随时可以加做另一档。


## v2.5 补充：3D 基因只走 HTML5（WebGL2）

- `runner3d` / `ring3d` / `stack3d` 是 **HTML5 直写 WebGL2** 的 3D 基因（`dimension: "3d"`, `renderer: "webgl"`, `htmlOnly: true`）：默认/首推仍 `engine=html`，在浏览器里真 3D 实时渲染，工作台预览/选区/视频/自检全支持。
- **Cocos / Godot 目前没有 3D 运行时**：`game_forge --engine godot|cocos` + 3D 基因会返回 `E_ENGINE_GENRE` 并提示改用 `engine=html`。Godot 4.8 / Cocos 3.8 原生（2D）支持基因仍是 **merge / hook**；其余 2D 基因请先用 HTML（`cocos-bridge` 仍按原样支持 HTML 2D 基因）。
- 选型速记：**要真 3D → HTML5**；要 Godot/Cocos 原生 → 用 merge/hook（2D）；要最快看效果/迭代 → HTML5（2D 或 3D）。新题材（水墨/樱夜/蒸汽/极光）对三引擎通用。
