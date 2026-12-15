# 交付说明（v2.0.0 · 资料 → 原生 Cocos / HTML5 / AI 工作室层）

> **v2.4 更新**：新增第三运行时 **Godot 4.8 / GDScript**（merge / hook）与 `engineOptions` 引擎选择；详见 [GODOT.md](GODOT.md)、[ENGINE-CHOICE.md](ENGINE-CHOICE.md)、[AI-GAME-ROADMAP.md](AI-GAME-ROADMAP.md)、[evidence/v2.4-godot/](../evidence/v2.4-godot/README.md)。以下为 v2.0 的交付说明基线（三档均适用同一 24 门禁与追溯口径）。

> 一句话**或一份资料**生成完整可玩的游戏：原生 Cocos Creator 3.8 工程（可构建 Web / Android / iOS / 鸿蒙）或 HTML5 单文件离线版，
> 并自动产出结构化规格、追溯表、AI 游戏工作室层的 18 份项目文档与 20 道交付门禁。三种产物共用同一套规则与内容数据。
>
> v2 新增：资料导入 → 规格确认 → 原生 Cocos 生成 → 可玩验收 → 增量更新。所有验收结论都绑定本次运行 ID 与证据目录。

## 1. 插件能力

| 工具 | 作用 |
|---|---|
| `game_genres` | 列出 6 种玩法基因、10 套题材与支持的引擎（html / cocos，含 cocos-native / cocos-bridge） |
| `game_plan` | 只解析：题材、基因、标题、关卡数、横竖屏、引擎、运行时 |
| `game_forge` | **核心**：一句话**或 spec** → 完整工程 → 构建 → 自检；`engine: "html" \| "cocos"`，`runtime: "cocos-native" \| "cocos-bridge"` |
| `game_build` | HTML → 单文件 `dist/<名>.html`；Cocos → `build/web-mobile/index.html` |
| `game_spec` | 资料工程：`import` 资料 / `build` 规格 / `validate` 校验 / `update` 增量更新 / `preview` 差异预览 |
| `game_check` | HTML 档跑数据/机器人仿真/单文件/浏览器；Cocos 档跑结构/CLI 构建/运行时逐关仿真/玩家流程/无头 WebGL 截图；两者都重算 20 道门禁 |
| `game_docs` | 刷新 `production/` 项目文档包并重算门禁（不重新构建；保留人工修改并输出候选差异） |

描述里出现「Cocos」会自动选 Cocos 工程；否则默认 HTML5。

## 2. 内置演示（全部由本插件生成并通过验收）

### HTML5（`examples/`，双击 `dist/*.html` 即玩）

| 游戏 | 玩法 | 机器人仿真 | 摆烂 | 单文件 | 浏览器 |
|---|---|---|---|---|---|
| 僵尸围山门 | 自走塔防 | 30/30 | 0/30 | 166.7 KB | 60fps |
| 星海幸存者 | 割草生存 | 24/24 | 0/24 | 132.4 KB | 60fps |
| 火锅店合成记 | 合成塔防 | 24/24 | 0/24 | 153.4 KB | 60fps |
| 老小区归位 | 排序解谜 | 25/25 | 0/25 | 141.1 KB | 60fps |
| 深海打捞 | 钩爪打捞 | 24/24 | 0/24 | 131.6 KB | 60fps |
| 三十天开播 | 放置经营 | 24/24 | 0/24 | 132.0 KB | 60fps |

### Cocos Creator 3.8（`examples/cocos/`，可直接用编辑器打开）

| 工程 | 分辨率 | CLI 构建 | 无头冒烟（软件渲染） | 有头 GPU |
|---|---|---|---|---|
| `01-zombie-defense` | 1280×720 | 通过 | 启动/战斗/结算通过，60fps | — |
| `02-star-survivor` | 1280×720 | 通过 | 60fps | — |
| `03-hotpot-merge` | 720×1280 | 通过 | 60fps | — |
| `04-parking-sort` | 720×1280 | 通过 | 60fps | — |
| `05-deepsea-hook` | 720×1280 | 通过 | 58fps | **60fps**（390×844） |
| `06-streamer-idle` | 720×1280 | 通过 | 46fps | **58fps**（390×844） |

> 无头 Chrome 用 swiftshader 软件渲染，FPS 只用于回归；真机/有头 GPU 实测 58~60fps。

![Cocos 版僵尸围山门](examples/cocos/01-zombie-defense/shots/cocos-play.png)
![HTML 版僵尸围山门](examples/01-zombie-defense/shots/play.png)

## 2.5 AI 工作室层（v1.3.0）

每个工程自动生成 `production/`：

| 类别 | 文档 |
|---|---|
| 设计 | 00-一页纸、01-概念、02-支柱、03-系统 GDD、04-关卡与难度、05-经济模型 |
| 表现/体验 | 06-UX 与 HUD、07-美术圣经、08-音频圣经、09-无障碍、14-玩家旅程 |
| 交付 | 10-测试计划、11-发布清单、12-风险登记、13-本地化、15-复盘、16-团队角色、GATES |

- 20 道门禁自动判定（通过 / 有保留 / 不通过 / 未评估），证据来自 check-report / cocos-check。
- 三档流程：minimal（≤10 关，默认）/ standard（11–30）/ full（>30）。
- 默认只读 3 份：一页纸、支柱、GATES。
- 方法改编自 Donchitos/Claude-Code-Game-Studios（MIT），详见 [AI-STUDIO.md](AI-STUDIO.md) 与 [LICENSE-ATTRIBUTION.md](LICENSE-ATTRIBUTION.md)。

## 3. 架构

```
一句话 → brief 解析（题材 × 基因 × 标题/关卡/横竖屏/引擎）
      → 内容生成（关卡曲线、单位/敌人/法术、章节、文案）
      → 固定壳层（标题/选关/战斗/暂停/结算/设置/说明/存档/合成音频）
      → HTML5：Canvas2D 渲染 → 自写打包器 → 单文件零外链
      → Cocos：GameRoot 宿主 + CanvasSurface（Canvas2D→Graphics/Label 桥）→ Cocos 工程 → CLI 构建
      → 交付闸：数据/仿真/单文件/浏览器（HTML）｜结构/构建/无头 WebGL 冒烟（Cocos）
```

- Cocos 端与 HTML 端共用 `content`（关卡/数值/主题）与 `rules`（update/pointer/bot），只替换渲染/输入/循环宿主。
- Cocos 绘制桥覆盖 Canvas2D 子集：路径/填充/文字/渐变/变换/裁剪；离屏背景一次性转为静态 Graphics 节点。
- 已知近似：径向光晕与暗角省略、阴影忽略、虚线近似、clip 仅轴对齐矩形；文字用 Label，总在图形之上。

## 4. 复现

```bash
# 插件已安装后，对话里直接说：
#   "做一个僵尸围山门的塔防，30关横屏"            → HTML5
#   "用 Cocos 做一个海底钩爪打捞，24关竖屏"        → Cocos 工程

# 或走 CLI
node engine/forge.mjs genres
node engine/forge.mjs plan  --brief "用 Cocos 做一个僵尸塔防，30关横屏"
node engine/forge.mjs forge --brief "做一个僵尸塔防，30关横屏" --dir /tmp/demo-html
node engine/forge.mjs forge --brief "做一个僵尸塔防，30关横屏" --dir /tmp/demo-cocos --engine cocos
node engine/forge.mjs check --dir /tmp/demo-cocos
```

Cocos 工程内：`bash tools/build-web.sh` 构建，`node tools/cocos-smoke.mjs --project .` 冒烟并截图。

## 5. 已知边界

- 美术为程序化占位风格，不是正式素材；替换入口：HTML `js/art.js`、Cocos `CanvasSurface.ts` / 项目资源。
- 音频为 WebAudio 合成；Cocos 原生平台建议替换为 AudioSource。
- 不生成联机玩法；Cocos 档只产出工程与 Web Mobile 构建，原生安装包需在 Cocos Creator 中构建（需对应平台 SDK）。
- 无头浏览器为软件渲染，FPS 数字不代表真机性能。
- 插件 UI 的 locale/icon/preview 已按 DSH 规范提供，页面实际渲染效果需在 GUI 中确认。

## 6. 相关文档

- [游戏开发方法论](PLAYBOOK.md)（14 个项目 + Cocos 双运行时经验）
- [作业手册（随包 skill）](../skills/xiaobao-game-engine/SKILL.md)
- [演示索引](../examples/README.md)

## 5. v2 交付形态（资料工程）

| 层 | 路径 | 说明 |
|---|---|---|
| 资料 | `design/sources/raw/*` + `design/sources.json` | 原始文件 sha256 + 原文定位 + 提取状态（ok/partial/failed） |
| 规格 | `design/game-spec.json` / `game-spec.md` | 纯数据；需求/关卡/素材/测试/冲突/历史 + 类型化规则（来源或引擎默认） |
| 追溯 | `design/traceability.json` | 需求 → 实现文件 → 测试 → 本次运行证据 |
| 工程 | `assets/`、`settings/`、`package.json`、`tsconfig.json` | 原生 Cocos：场景/Prefab/组件/序列化字段/资源 |
| 产物 | `build/web-mobile/index.html` | Web Mobile；Android/iOS/鸿蒙需在 Creator 用对应 SDK 构建 |
| 证据 | `delivery/runs/<runId>/`、`delivery/generation-manifest.json`、`delivery/candidates/`、`delivery/archive/` | 每次运行日志/报告/暂存；生成清单；冲突候选；可回滚归档 |
| 文档 | `production/`（18 份 + GATES/ACCEPTANCE/studio.json） | AI 工作室层；人工修改会被保留并输出候选 |

### v2.1 质量与流程（把「驯服 Agent」的经验变成基础设施）

- **边界契约**：每个工程 `AGENT-CONTRACT.md`（可改/生成器管理/冲突语义/禁止事项/验收命令）。
- **独立审计**：`node engine/tools/audit.mjs --dir <工程>`（不信任生成器报告；规格对账、构建哈希、证据诚实、截图新鲜度、摆烂/操作探针）。
- **视觉清单**：原生 `check` 采集 UI 并检查越界/文字裁切/压盖/小按钮/对比度（G21）。
- **量化难度**：`bot-batch.mjs` 多种子 × 多策略（摆烂/不合成/卖兵/乱点/不加速）→ G22；`balance-probe.mjs` 扫参数调数值。
- **真人盲测**：`playtest-pack.mjs` → `playtest/`（G23 人工）；`feedback.csv` 回收体验问题。
- **属性测试**：`native-rule-test.mjs`（21 项）、`visual-test.mjs`（16 项）——换没见过的配置/布局也要成立。
- 门禁扩到 24 道；完整方法见 `docs/AGENT-PLAYBOOK.md`。

### 验收结论口径

- `delivery: pass | incomplete | fail`，退出码 `0 | 2 | 1`。
- 必验项：规格校验、逐关仿真（多种子 + 摆烂）、本次构建、运行时逐关、玩家流程、截图/触控尺寸。
- 缺 Cocos/SDK/浏览器时记 `unevaluated`（交付未完成），绝不写成通过。
- 平台缺口（Android/iOS/鸿蒙/真机/正式素材/资料授权）逐项记录在 `evidence/m5/acceptance.md` 第 8 节。

### 样例与证据

- `samples/tower-merge`（8 关横屏）、`samples/hook-salvage`（6 关竖屏）：资料 → 规格 → 原生工程 → 构建 → 截图 → 文档 → 门禁。
- 仓库证据：`evidence/m0`（基线/缺陷复现）、`m1`（验收链）、`m2`（资料→规格）、`m3`（编辑器可编辑性）、`m4`（增量更新）、`m5`（验收汇总）、`m6`（插件接入）、`regress/`（回归）。
