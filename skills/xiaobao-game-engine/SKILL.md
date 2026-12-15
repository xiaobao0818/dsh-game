---
name: xiaobao-game-engine
description: 小宝游戏引擎：把一句玩法描述变成完整可玩的 HTML5 游戏、Cocos Creator 3.8 工程或 Godot 4.8 GDScript 原生工程，或按已沉淀的流水线手工开发/迭代游戏。用于"做一个小游戏/复刻某玩法/把原型做成完整游戏/要 Cocos 工程做多端发行/要 Godot 工程做原生管线/加关卡加美术加音效/游戏上线前自检"，也用于审查游戏工程质量与移动端体验。
---

# 小宝游戏引擎 · 作业手册

一句话或一份资料 → 完整游戏。本技能配套 **11 个工具**：`game_genres` / `game_plan` / `game_forge` / `game_build` / `game_spec` / `game_check` / `game_docs`，以及实时工作台（v2.2 功能 + v2.3「星夜工作台」界面）的 `game_preview` / `game_director` / `game_video` / `game_ai_edit`；另有 `/xb-game` 诊断命令与右侧栏实时工作台（`client.js`）。
**v2.5 新**：**WebGL 3D 直接开发**（`runner3d` 3D 星轨跑酷 / `ring3d` 3D 星环飞行 / `stack3d` 3D 叠叠高；零依赖 WebGL2 渲染器：实时阴影、雾、粒子、程序化几何；HTML5 独占，Cocos/Godot 原生 3D 在路线图）＋ **2D 弹球打砖块 `brick`** ＋ 4 套新题材（水墨山河 / 樱夜和风 / 蒸汽朋克 / 极光雪原，共 14 套；共 10 个基因）。**AI 引导 2.0**：`game_director` 的 review 里新增 `guide`（7 步路线定位 / 6 维全流程大白话体检 / 现在最值得做的一件事 / 术语人话）；每个方案新增 `plain / whatYouGet / time / doneWhen`。读 [`docs/WEBGL-3D.md`](../../docs/WEBGL-3D.md)、[`docs/AI-GUIDE-2.md`](../../docs/AI-GUIDE-2.md)。

支持三种运行时（用 `game_plan` 可看 `engineOptions` / `engineGenreSupport` / `dimension` / `renderer`，**默认与首推都是 HTML5/JS**）：

- **HTML5 / JavaScript（默认 · 首推原型与实时预览）**：零依赖、零外部请求、双击即玩的单文件 HTML5 游戏（Canvas2D 程序化美术 + WebAudio 合成 + localStorage 存档；v2.5 起 3D 基因用 WebGL2，仍零外链）；最快迭代，支持完整实时预览 / 选区 AI 改 / 视频审片 / 逐关仿真。当前 7 个 2D 基因（horde / merge / sort / survivor / hook / idle / brick）＋ 3 个 3D 基因（runner3d / ring3d / stack3d）。
- **Cocos Creator 3.8**：生成可打开的 Cocos 工程（场景/TS 脚本/项目配置齐全），与 HTML 版共用同一套内容与规则，可用 Cocos CLI 构建 Web/Android/iOS/鸿蒙（`bash tools/build-web.sh`）。
- **Godot 4.8 / GDScript（v2.4 新）**：真实 `project.godot` + `main.tscn` + GDScript 规则/视图工程；含 headless 逐关机器人仿真（`tools/godot_sim.gd`）、真机标题/战斗截图、Godot Web 导出（`build/web/`，thread_support=false，无需 COOP/COEP；可进工作台 iframe 预览）、`godot-check.json`；**原生当前支持 merge / hook 两个基因**（与 cocos-native 对齐，其它基因请先用 HTML5）。

三种目标都保留可编辑的多文件工程（内容表与规则分离）；Godot 档同一份 `content.json` 直接由 `buildNativeContent` 生成。

### v2.5 速查：3D 与新 2D 基因

| 用户说法 | 基因 | 备注 |
|---|---|---|
| 3D 跑酷 / 极速跑 / 三车道冲刺 | `runner3d` | 横屏 10 关；`←→` 变道、`↑/空格` 跳；HTML5 WebGL2 |
| 3D 穿环 / 星环飞行 / 滑翔穿越 | `ring3d` | 横屏 10 关；拖动/方向键操控；`--theme aurora` 很搭 |
| 3D 叠高 / 叠叠乐 / 堆塔平衡 | `stack3d` | 横屏 10 关；点击/空格放下；完美连击 |
| 打砖块 / 弹球 / 挡板 | `brick` | 竖屏 15 关；拖动挡板 + 点击发射 |
| 水墨 / 樱夜和风 / 蒸汽朋克 / 极光 | `--theme ink|sakura|steampunk|aurora` | 所有 2D/3D 基因通用；共 14 套题材 |

- 3D 基因只支持 `engine=html`（`htmlOnly: true`）；`game_forge --engine godot|cocos` 会返回 `E_ENGINE_GENRE` 并解释边界。`game_plan` 的 `dimension` 为 `"3d"` 或 `"2d"`；`game_genres` 含 `renderer/htmlOnly`。
- 3D 自检用 `game_check`（无头 Chrome 默认加 `--enable-unsafe-swiftshader`；**不要**额外强制 `--use-angle=swiftshader`，2D 会掉到 ~12fps）；3D 页面正常 60fps。**不要**在 `game_check` 之外假设 WebGL 在所有环境都可用来做验收。
- 3D 截图/自动演示：`game_video` 录制或 `game_preview capture`；标题页可 `headless --eval "window.__game.begin(); document.getElementById('boot')?.remove()"` 后截屏。


## 1. 什么时候用哪个工具

| 用户说 | 动作 |
|---|---|
| "做一个小游戏：……" / "复刻这个玩法" | 直接 `game_forge({brief, dir})`，一句话即可；不要先写代码 |
| "要 Cocos 工程 / 要能打包安卓鸿蒙 / 用 Cocos 做" | `game_forge({brief, dir, engine: "cocos"})`；描述里出现 Cocos 也会自动选 Cocos |
| "要 Godot 工程 / 用 Godot 4.8 做 / 用 GDScript" | `game_forge({brief, dir, engine: "godot"})`；描述里出现 Godot 也会自动选 Godot。当前 Godot 原生支持 merge / hook；其它基因先 HTML 后 Cocos（或等扩展） |
| "用哪种开发方式？JS 还是 Cocos 还是 Godot？" | 先读 `docs/ENGINE-CHOICE.md`；`game_plan` 会返回 `engineOptions` + `recommendedEngine: "html"`；推荐 **先用 JS 把玩法做对**，需要原生工程时再选 Cocos / Godot |
| "补项目文档 / 设计文档 / GDD / 发布清单 / 门禁报告" | `game_docs({dir})`；`game_check` 会顺带刷新并给出 20 道门禁判定 |
| "先看看你会做成什么" / 描述很模糊 | `game_plan({brief})` 确认题材/基因/标题/关卡数，再 forge |
| "换个题材/换风格/改关卡数" | 重新 `game_forge`（新 dir），或改 `js/content.js` 的 theme/levels 后 `game_build` |
| "改玩法/加机制/修 bug" | 编辑工程 `js/rules/<genre>.js` 或 `js/content.js` → `game_build` → `game_check` |
| "上线前检查/手机能不能玩" | `game_check({dir})`，看 `shots/` 截图与 `check-report.json` |
| "生成的新游戏打不开/不好玩" | 先 `game_check` 拿到失败项，再按 §10 的坑排查 |
| "打开实时预览 / 在右边看游戏 / 选一块让它改" | 顶栏「🎮 游戏」打开右侧栏工作台；或 `game_preview({action:"status"|"projects"|"select_project"|"last_selection"|"capture"})`；用户做了选区（选区卡片/配置）时按 §1.9 的选区约定处理 |
| "下一步做什么 / 给我几个优化方案 / 评审一下 / 我现在做到哪一步了" | `game_director({action:"review", dir?, focus?})`（多智能体 5 角色+制作人，约 40–60s）；或读 `game_director({action:"latest"})`；返回含 `guide`（7 步路线 / 6 维体检 / nextStep / 术语人话），先看 `guide.stage` 与 `guide.nextStep` 再用通俗语言回答，不要堆术语；面板里「采用并执行」的方案会以用户消息形式发来 |
| "录一段演示视频 / 看看视频有什么问题" | `game_video({action:"record", dir?, level?, seconds?, review?})` → `game_video({action:"review", videoId?})`；视频在 `<工程>/videos/<id>/` |
| "就改这一块 / 把暂停按钮放大 / 按选区直接改" | 优先 `game_ai_edit({instruction, dir?, selectionId?, dryRun?})`（不经过对话直接改+验收+失败回滚）；复杂/涉及数值走 `game_spec` 或对话修改 |

`dir` 用工作区内新目录（英文/拼音），例如 `<workspace>/games/moon-defense`。默认不覆盖非空目录。

## 1.9 实时工作台与选区修改（v2.2 功能 · v2.3 星夜工作台界面）

工作台由 `client.js`（右侧栏「游戏预览」+「AI 引导」，顶栏「🎮 游戏」）与 `engine/studio/`（本机回环服务 + 工具）组成；详细操作见 `docs/PREVIEW.md`，v2.3 设计系统/组件/验收见 `docs/UI-GUIDE.md`。**v2.3 界面速记**：右上「功能地图」= 6 大能力 + 快捷键；工程条可搜索切换、可回看历史评审；「AI 直接改」有 5 步进度与成功结果浮卡；「AI 引导」含评审团 5 角色、亮点/问题/分歧/方案/拍板 + 角色 findings 与提案手风琴；视频窗口含评分环与完整审片（问题/建议/亮点）；选区坐标在卡片里展示为「中心 (cx%,cy%) · 占画面 w%×h% · 约 px×px」，但**发送给 AI 的消息格式仍为 `x=… y=… w=… h=…`**（服务端/Agent 约定不变）。

Agent 需要知道的行为约定：

### 选区消息（「发送给 AI 修改」/ 方案「采用并执行」）

用户点「发送给 AI 修改」时，会收到一条**用户消息**（可能是带图片附件的多模态消息），格式固定：

```
【选区修改 · 小宝游戏引擎】
- 工程：<标题>（<引擎>，<关卡数>），目录：<绝对路径>
- 画面：<场景/关卡>
- 命中：按钮「<label>」· <节点路径>  或  区域（未命中按钮/文字节点）
- 选区：x=… y=… w=… h=…（约 WxH px，归一化画布坐标）
- 截图：已保存 <工程>/.xiaobao/selections/sel-….png（可能已附在消息里；也可 read_image 打开）
- 我的修改要求：<用户输入>
要求：1) 先看截图与相关源码，只改与选中区域/指令相关的部分，保持现有手感与已过门禁；
2) 涉及数值/规则参数改 design/game-spec.json 后 game_spec update，不要手改生成字段；
3) 改完必须 game_build 与 game_check（不跳过浏览器与审计），失败修到通过或如实报告；
4) 最后 2–4 句总结：改了什么（文件/位置）、验收结果（runId/门禁）、需要确认的取舍。
```

处理原则：**只改选中区域/指令直接相关的部分**；不要顺手重做无关玩法/数值/美术；改完必须跑完整验收；别动用户其它工程。选区元数据最新一份在 `<工程>/.xiaobao/selections/latest.json`（`game_preview({action:"last_selection", dir?})` 可读）。

### AI 直接改（`game_ai_edit` / 面板「AI 直接改」）

- 同一套 `quick-edit`：按指令/选区挑源码上下文 → 模型输出 `{summary, design, edits:[{file,find,replace}], risk, needSpecUpdate?}` → 每条 find 唯一匹配且 edits 互不重叠（否则自动纠错重试最多 2 轮）→ 备份 `.xiaobao/backups/<editId>/` → 应用 → `forge check` 完整验收 → **通过保留 / 失败回滚并恢复现场** → 记录 `.xiaobao/edits/`。
- 只改**源码文本**；不自动改二进制资源、不改 `design/game-spec.json`（`needSpecUpdate` 时返回 `NEED_SPEC_UPDATE` 提示）；无模型返回 `E_NO_LLM`。
- 适合：按钮位置/大小/文案/配色、HUD、提示语、简单绘制/逻辑；耗时 HTML 5–10s、Cocos 40–90s。涉及数值/关卡/新机制请走正常对话或 `game_spec`。
- `dryRun:true` 只生成并校验编辑计划不落盘；失败后旧源码在备份目录可恢复，工程 `cocos-check.json`/`check-report.json` 回到修改前状态。

### 多智能体开发引导（`game_director` / 「AI 引导」）

- 5 角色并行：关卡与玩法 / 系统与数值 / 玩家体验 / 美术与 UI（附真实截图）/ QA 与发布风险；输入是 `collectFacts` 的真实数据（验收报告、门禁、关卡+BOT 时长/退化策略、规格、截图、视频、历史评审）；制作人综合为 3–5 个方案（含 whyNow/evidence/plan/effort/impact/risk/files/prompt/recommended）+ 现状判断/问题/分歧/待拍板问题。
- 自动评审触发：`game_forge/game_build/game_check/game_spec update|import|build` 成功 3.5s、快改 2.5s、录制 2.5s、源码/构建/报告变化去抖 7s（最小间隔 40s）；面板右上角可关；自动评审会写 `.xiaobao/reviews/`（保留 12 次）并在预览面板横幅提示。
- 失败分级降级：单角色失败→其余角色继续（partial/role-fallback）；制作人失败→角色意见合并；全失败/无模型→规则引擎启发式并用界面明确标注「规则引擎（AI 不可用）」；**不得把启发式结果冒充多智能体结果**。
- 用户点「采用并执行」= 把方案 `prompt` 作为用户消息发来（带工程/目录/要求）；按方案步骤执行并验收；「放入输入框」只插入草稿；「复制方案」仅复制。

### 视频与审片（`game_video` / 面板「录制」「视频」）

- `record`：无头 Chrome 打开预览壳页，自动进典型关卡并演示 → `captureStream` + `MediaRecorder`(VP9) → 上传 → ffmpeg 转 `gameplay.mp4`(H.264)/`gameplay.gif`/`poster.png`/`storyboard.png`(3×2) + `meta.json`，写 `<工程>/videos/<id>/`；`seconds` 2–30（面板 5/8/12），`review:true` 顺带审片；`level` 可指定。
- `review`：多模态模型看海报+分镜+GIF 关键帧+验收摘要 → `{score, verdict(ship/polish/rework), summary, strengths, issues[{area,issue,evidence,severity,suggestion}], suggestions[{title,detail,priority}]}`；写 `review.json` 回写 meta；无模型时启发式（`source: heuristic`）。审片是发现问题，不替代 `game_check`/人工验收。
- 录制无音频、实时（8s 视频约 12–15s 完成）；generic/旧工程无 `__game`/`setAuto` 时自动演示/命中降级（外部 `rule.bot` 或静态录制 / 区域选择）。

### 预览与安全

- 服务只监听回环 `127.0.0.1:57321..57348`（`DSH_XB_PORT` 覆盖）；`/p/<projectId>/` 壳页、`/g/<projectId>/*` 实时源文件或 `build/web-mobile`、`/media` 仅白名单目录；写操作只落在已发现工程目录的 `.xiaobao/`、`videos/`；预览/评审只读。
- 工作台数据不手工改；不要清 `.xiaobao/` 里用户的选区/评审/备份（除非用户同意）。测试工作台/快改/录制请用 `samples/*` 或 `examples/*` 或副本，**不要动用户的真实工程**（如工作区的 `yangcun-jam` 堵羊啦、`cocos-niandai-zahuopu`；堵羊啦只读预览，`cocos-niandai-zahuopu` 无 `__game` 仅区域/静态）。

## 1.5 三种运行时怎么选

| | HTML5 / JS（默认 · 首推） | Cocos Creator 3.8 | Godot 4.8 / GDScript（v2.4） |
|---|---|---|---|
| 交付物 | `dist/<名>.html` 单文件，双击即玩 | Cocos 工程 + `build/web-mobile/index.html` | Godot 工程 + `build/web/index.html`（Web 导出，工作台可 iframe 预览） |
| 适合 | 首版原型、实时预览、AI 选区改、视频审片、网页/小游戏/IAA | Cocos 生态、原生包、Prefab/Inspector、团队美术动效、渠道发行 | 开源原生管线、轻量 GDScript、Godot 编辑器/桌面或移动导出 |
| 构建 | 自写零依赖打包器，秒级 | Cocos CLI，首次约 40~60s（缓存后 5~20s） | 免编译；`godot --headless --path . --quit-after 5` 加载校验；Web 导出 ~3s（需 4.8 export templates） |
| 自检 | 数据 + 机器人逐关仿真 + 单文件 + 无头 Chrome | 工程结构 + Cocos CLI 构建 + 无头 Chrome(WebGL) 启动/战斗/结算 + 截图 | 结构 + headless 加载 + **逐关 bot 仿真（含摆烂反例）** + **Godot 真机标题/战斗截图** + Web 导出 + `godot-check.json` |
| 渲染 | Canvas2D 立即模式，视觉最接近设计 | Cocos Graphics + Label 桥；径向光晕/阴影/虚线为近似 | Godot `_draw` 立即模式重画（同调色板/粒子/飘字）；内嵌 Noto Sans SC，Web 也可显示中文 |
| 性能 | 60fps（本机） | 真机/有 GPU 60fps；无头约 20~26fps | 真机 ~90–145fps（本机）；无头 Chrome Web 导出约 60fps（SwiftShader）；原生截图 133–144fps |
| 支持基因 | 全部 | 原生：merge/hook；桥接：全部 | **merge / hook**（其它基因会返回 `E_ENGINE_GENRE` 并建议 HTML/Cocos） |

选型原则：**先用 HTML 验证玩法与数值**（最快、可视化验收成本最低），玩法成立后按需 `engine: "cocos"` 或 `engine: "godot"` 出原生工程。完整对比、适用场景与迁移建议见 `docs/ENGINE-CHOICE.md`；Godot 细节见 `docs/GODOT.md`。

**Godot 档常用命令**（工作目录 = 工程 dir）：

```bash
godot --headless --path . --quit-after 5                                   # 加载/解析校验
godot --headless --path . --script tools/godot_sim.gd -- --out=shots/godot-sim.json   # bot 逐关 / 摆烂反例
godot --path . --resolution 1280x720 -- --shot=shots/godot-play.png --shot-after=1.0 --level=1 --auto --warmup=40
godot --headless --path . --export-release "Web" build/web/index.html    # Web 导出（templates 4.8.stable）
# 或者直接：node engine/forge.mjs check --dir <proj> / build --dir <proj>（插件 game_check / game_build 同源）
```

注意：Godot `--headless` 无渲染（不能截图）；截图要走真机窗口（会短暂弹窗）；`--warmup=N` 不渲染快进机器人到第 N 秒；Web 导出需 `~/Library/Application Support/Godot/export_templates/4.8.stable/`（`web_nothreads_release.zip`）——没装时 `web-export` 记为未评估，不影响原生校验；Godot 4.8 的 Web 导出启用 `thread_support=false`，**无需 COOP/COEP 头**。Web 预览里工作台「自动演示」按钮对 Godot 暂为 best-effort（手动点击游戏可玩；需在画布里点按钮）。

## 1.6 AI 工作室层（项目文档 + 20 门禁 + 三档流程）

`game_forge` 会同时生成 `production/` 文档包（18 份 + GATES + studio.json），`game_docs` 可随时刷新；
`game_check` 会重算 20 道门禁（通过 / 有保留 / 不通过 / 未评估）。

**三档流程（默认最轻）**：

| 档位 | 关卡数 | 文档 | 用法 |
|---|---|---|---|
| minimal | ≤10 | 一页纸 + 支柱 + GATES | jam / 验证想法 |
| standard | 11–30 | 全部 18 份 | 要发布的小游戏 |
| full | >30 | 全部 + 更细的表 | 交接 / 外包 / 长线 |

**默认只读 3 份**：`00-一页纸`、`02-游戏支柱`、`GATES`。其余按需取用。
**门禁不是拦你**：`warn` 要把风险写进 `12-风险登记`；`未评估` 不能当通过。
**看一眼规则**：改了玩家可见的东西，必须真的启动/截图看一次（浏览器冒烟 + shots/）。
**协作协议**：先问 → 给 2–4 个选项 → 你决定 → 出草稿 → 批准后才落盘。
**砍范围不降质量**：范围可以少一关，完成度不能打折。
完整说明见 `docs/AI-STUDIO.md`（上游 MIT 归属见 `docs/LICENSE-ATTRIBUTION.md`）。

## 2. 交付闸（六道，缺一不可）

1. **数据校验**：关卡 id 从 1 连续、章节全覆盖、无 NaN/Infinity。
2. **无头仿真**：机器人策略以固定 1/60 步长逐关试玩，**全部通关**；且"摆烂不操作"应基本不通关（证明有挑战）。
3. **单文件构建**：`dist/<名>.html` 内联全部 JS/CSS，**零 src/href 外部引用**，体积受控（< 350KB 为佳）。
4. **浏览器冒烟**：无头 Chrome 打开工程版，无异常/console.error，FPS ≥ 45，截图落盘。
5. **截图人工验收**：标题/选关/战斗/结算/暂停 + 手机竖屏或横屏各看一遍，无遮挡、可读、按钮可点。
6. **可玩性**：3 秒看懂目标、30 秒完成一次完整循环（开始→操作→反馈→结算→下一关）。

任何一道不过就不算"完整游戏"。`game_forge` 默认全跑；大改后必须再跑 `game_check`。

## 3. 工程骨架（生成物，可直接改）

```
index.html / css/style.css      入口与基础样式（自适应、禁用选择/缩放、启动遮罩）
js/core.js                      纯逻辑：数学、可复现 RNG、版本化存档（可在 Node 跑）
js/platform.js                  布局/WebAudio/粒子/输入（浏览器专用）
js/render.js                    绘制工具：面板/按钮/文字/进度/星星/图标
js/art.js                       程序化美术：按主题调色板绘制场景/角色/建筑/投射物
js/app.js                       外壳：固定步长主循环、场景栈、存档、暂停、结算、设置
js/content.js                   全部内容数据：theme / chapters / levels / defs（数值都在这）
js/rules/<genre>.js             玩法规则：init/update/drawWorld/drawHUD/pointer/bot
tools/{serve,build-single,headless,sim,check}.mjs
docs/{DESIGN,TESTING}.md        README.md、game.json（生成记录）
```

铁律：**规则层不碰 DOM、不碰 canvas 于 update 中**；`update()` 只吃 `dt` 与注入的 `rng`，这样才能在 Node 里无头仿真。
场景外壳（标题/选关/暂停/结算/设置/说明）已实现，新玩法只写规则与内容。

## 4. 玩法设计公式（从 12 个上线项目提炼）

- **一个动词**：先定玩家每 5 秒重复的动词（造/合成/投/躲/抓/选），所有系统围绕它。
- **核心循环**：`操作 → 即时反馈（飘字/粒子/音效/屏震）→ 资源 → 更大操作`。资源必须有出口（升级/建造/消耗）。
- **局内 90~180 秒**：3~6 个波次/阶段，首段教学、中段加压、末段 Boss；击杀/得分/连击给多巴胺。
- **难度锯齿**：Boss 关比前一关高 1.1~1.65 倍，Boss 后回落 0.6~0.8 倍，而不是一条直线。
- **局外长线**：星级/金币/解锁/图鉴/无尽，给重玩理由；首通奖励 > 重复刷。
- **失败要快**：死因看得懂、1 秒内可重开、不扣资源。
- **表演 > 系统**：同屏数字、慢镜、特写、环境粒子，比再加一套系统更划算。

## 5. 内容与数值

- **数据驱动**：所有关卡/单位/敌人/升级进 `content.js`，规则只读表；禁止把数值散落在绘制代码。
- **预算曲线**：敌人血量/数量 = `base × growth^(关)`，玩家侧靠金币滚雪球与升级抵消；每关跑仿真校准。
- **关卡生成三阶段**（解谜类）：构造 → 门禁（可解性/步数上限/难度区间）→ 候选池按目标胜率挑选；生成器必须确定性（seed）。
- **Boss**：独立形态+一个必须应对的机制（高护甲→法术、召唤→AOE、冲锋→控制）；血量按"击杀时间 25~45 秒"定。
- **经济**：产出/消耗比控制在 1.15~1.35；首关给 2~3 次建造的选择空间，后期靠升级而不是无限加建筑。

## 6. 表现层（程序化美术）

- **palette 单一色源**：所有颜色来自 `theme.palette`；`fill/stroke/logo/背景` 不写死色值，换题材=换一个对象。
- **分层**：天空渐变 → 远景剪影 → 中景 → 地面 → 实体（按 y 排序）→ 粒子 → HUD。
- **角色配方**：身体/头/眼睛/武器由 `art.char` 统一定义，靠 role/kind/tier 变化；比逐张画省 10 倍代码。
- **动效**：呼吸缩放、走路摆腿、受击白闪、死亡爆散、飘字、屏震、冲击环；每 0.3 秒内必须有反馈。
- **UI**：圆角面板 + 金色描边 + 高光条；按钮有按下位移；禁用态降饱和并给出原因（"铜钱不足"）。
- **安全区**：所有 HUD 距边 ≥ 16px（设计分辨率），竖屏注意顶部刘海与底部手势条。

## 7. 音频（WebAudio，零素材）

- 必须**用户手势后** `ensure()` 创建 AudioContext；页面切后台时暂停音乐、回来重对齐。
- 音效配方：`tone({type,freq,dur,gain,slide})` + `noise({dur,gain,freq,filter})` 组合出 点击/金币/命中/爆炸/升级/胜利/失败。
- BGM：五声/小调音阶 + 4 小节和弦循环 + 琶音；`setInterval` 预排（不要用 rAF，后台会冻结），同曲不重启。
- 设置里音乐/音效独立开关，写进存档；默认开启但绝不自动播放人声/大音量。

## 8. 移动端与单文件

- 设计分辨率固定（横 1280×720 / 竖 720×1280），按 `min(vw/W, vh/H)` 等比缩放并居中；canvas 按 DPR 渲染（上限 2）。
- 触摸：`pointerdown/move/up` + `touch-action:none`；按钮命中区 ≥ 44×44 设计像素；别用 hover 作为唯一反馈。
- 单文件：自写 ESM→IIFE 打包器，内联 CSS/JS；构建后**断言**无 `import/export` 残留、无外部 `src/href`、`new Function` 语法通过。
- 体积：程序化美术的游戏一般 60~300KB；超过 1MB 要先查是不是把大 JSON/base64 塞进去了。
- `file://` 下 `fetch`/`<img src>` 会失败：单文件必须构建期内联，不能运行时加载。

## 9. 存档 / 商业化

- 存档 schema 带版本号 + `deepMerge(DEFAULT, saved)` 迁移；坏档回退默认而不是崩。
- 记录：`unlocked/stars/best/coins/settings/stats`；页面隐藏时 flush；导入/重置时抑制自动保存，防旧内存覆盖。
- IAA：激励视频只在"主动选择"处（复活/翻倍/抽奖），`onReward` 才发奖、`onClose` 必回调一次；插屏间隔 ≥ 90 秒；离线降级为无广告但功能完整。
- 广告/支付不得阻断首局 30 秒体验。

## 10. 测试与常见坑

**测试组合**（生成物里已带）：
- `tools/sim.mjs`：Node 直接 import 规则 + 固定步长 + 机器人；断言全通关、时长区间、debug 数值有限。
- `tools/headless.mjs`：静态服务 + 无头 Chrome/CDP；收集 `exceptionThrown`/`console.error`/`Log`，点击、截图、读 `window.__game` 诊断。
- `tools/check.mjs`：把上面串起来 + 单文件离线断言，输出 `check-report.json`。
- 回归方式：每修一个 bug，把它写成 check 里的断言，而不是只改代码。

**真实踩过的坑（按症状）**：
1. 规则里用了 DOM/window → Node 仿真直接崩；改成注入服务（audio/fx 空实现）。
2. 用了 `Math.random` → 关卡不可复现、测试飘；统一 `svc.rng`（mulberry32）。
3. 生成物某个字段 `undefined` 参与数值 → `NaN` 扩散（敌人打不死、进度卡住）；仿真里断言 debug 数值 `Number.isFinite`。
4. 指针坐标没换算设计分辨率 → 按钮点不中；统一 `layout.toDesign()`。
5. HUD 绘制后才更新命中区 → 第一帧点不到；在 `init()` 里算好 `rule.ui` 命中矩形。
6. 移动端安全区/横屏 CTA 掉出视口 → 竖屏与横屏各截一张图检查。
7. 启动遮罩没移除、音频未解锁 → 用户"点了没反应"；启动层点击即 `begin()`。
8. 单文件残留外链/字体 → 断网白屏；构建后断言零外部引用。
9. 文档与代码漂移（数值公式只在文档里改）→ 公式必须有单点断言，或只写在一处。
10. 帧率塌方：每帧 new 对象/重建路径太多 → 复用数组/路径缓存；目标中端机 60fps。
11. Cocos 端 `window.__game` 没就绪 → GameRoot 的 `start()` 里异常被吞；先看浏览器控制台 `[GS] ready` 日志。
12. Cocos CLI 构建偶发非 0 退出但产物已生成 → 以 `build/web-mobile/index.html` 是否存在为准，按脚本重试 3 次。
13. Cocos 无头冒烟必须带 WebGL 软件渲染参数（`--enable-unsafe-swiftshader --use-angle=swiftshader`），否则黑屏。
14. 改 Cocos 工程后不重新构建就发版 → `game_build` 会强制跑一次 Cocos CLI 构建，产物与源码版本一致。
15. 文档写太多导致停滞 → 默认只读 00/02/GATES，升档只在需要交接/证明/长线时。
16. 门禁 warn 当通过 → 把风险写进 12-风险登记；fail 必须修。
17. 改了内容不刷新文档 → `game_docs` / `game_check` 会重算（文档与实现漂移是真实风险）。

## 11. 生成之后怎么继续做

1. **换皮**：改 `content.js` 的 `theme`（调色板/mood/词库）→ `game_build`；不需要动代码。
2. **加关卡**：在 `levels` 里按同一 schema 追加；必须保持难度单调并重跑 `game_check`（仿真会逐关验）。
3. **加机制**：在 `rules` 里加状态与 `pointer` 分支；先加机器人策略（bot），保证可仿真再打磨表现。
4. **接正式美术**：`art.js` 里每个绘制函数改成"有图用图、无图程序化"的双轨制（`if (img) drawImage...; return;`）；
   资源清单（manifest）晚于代码，缺图不能 404/白屏。
5. **接正式音频/配音**：音频 manifest 记录源文件/裁切/字节，构建期内联为 base64；循环 BGM 用 WAV 防接缝。
6. **上线前**：`game_check` 全绿 → `shots/` 人工过一遍 → 真机（iOS Safari / Android Chrome / 鸿蒙 ArkWeb）各跑一次
   → 检查首屏时间、包体、断网、后台切回、存档迁移。

## 12. 汇报口径

给用户的回执包含：一句话结论、工程目录、单文件路径（可直接双击）、自检数字（模拟通关率/体积/FPS）、
3 条"接下来可以怎么改"、以及明确未验证项（如真机、正式素材授权）。不要把内部日志整段贴给用户。

---

## 资料工程流程（v2 推荐路径）

当用户给的是**资料**（策划案、规则表、关卡 CSV、参考图、DOCX/PDF/XLSX）而不是一句话时：

1. **导入资料** → `game_spec { action: "import", dir, files }`
   - 支持 md/txt/json/csv/png/jpg；DOCX/PDF/XLSX 由你（Harness）用解析工具抽成 `<文件>.extracted.json` 旁车（保留段落/页码/单元格），引擎会把旁车当同一来源索引；
   - 产物 `design/sources.json`：原始文件复制到 `design/sources/raw/`（sha256 + 原文定位）；扫描件 PDF 标 `partial`，提取失败标 `failed`，不伪造内容。
2. **形成规格** → `game_spec { action: "build", dir }`
   - 产物 `design/game-spec.json`（纯数据：需求/关卡/素材/测试/类型化规则）、`design/game-spec.md`（人读）、`design/traceability.json`；
   - 需求表来自资料的 Markdown 表格（编号/优先级/类型/要求/验收），数值规则（+12% 范围、+8% 增益、3 层、体力 3/5 秒…）会从需求文本抽取成 `gameplay.rules`，并标 `origin: source | engine-default`。
3. **确认与实现**：把歧义项写进 `spec.conflicts` / `pending`；只挂起依赖该决策的工作。实现计划写进 traceability 的 implementation 列。
4. **原生 Cocos 生成** → `game_forge { spec: "<dir>/design/game-spec.json", dir, overwrite: true }`
   - 运行时默认 `cocos-native`：真实场景层级（Canvas/GameRoot/WorldRoot/UIRoot/7 个屏幕节点）、4 个 Prefab、序列化可调字段、纯逻辑规则层（Node 可直接跑）；
   - 验收：`check` 会做 Node 逐关仿真 + Cocos 构建 + 运行时逐关仿真 + 无头浏览器 + 玩家流程 + 截图。
5. **修改与再交付** → 改 `design/game-spec.json`（或再 import 新资料后 build）→ `game_spec { action: "update", dir }`
   - 字段级合并：新规则/关卡数值写进 `content.ts`；手工改的文案保留；场景/Prefab 等不可合并文件保留用户版本并输出 `delivery/candidates/` 候选与冲突；
   - 回滚：`node engine/forge.mjs restore --dir <工程> --run <runId>`（`delivery/archive/<runId>/`）。
6. **证据**：每个工程 `delivery/runs/<runId>/` 有日志/报告/暂存产物；`delivery/latest-run.json` 指向最近一次；`production/GATES.md` 20 道门禁区分通过/有保留/不通过/未评估/人工。

## 交付口径（必须区分）

- 退出码：`0` 通过；`2` 完成但必验项未评估（交付未完成）；`1` 本次失败。
- `--no-browser` = 浏览器**未评估**，不是通过；G19/G11 会显示未评估。
- 旧产物永远不会让本次失败变绿：构建/自检都写本次独立暂存目录，成功才发布，旧产物归档可回退。
- 平台缺口（Android SDK/签名/真机、iOS、鸿蒙）要按项记录，不要把 Web Mobile 的结论外推。

---

## 质量与流程（v2.1：把「驯服 Agent」的经验变成基础设施）

**原则**：AI 负责制作，人负责创作与判断；「通过了」必须能被独立验证，不能被生成器自己说。

1. **先读边界**：每个工程根目录有 `AGENT-CONTRACT.md`——推荐修改路径、生成器管理文件、update 冲突语义、禁止事项、验收命令。改任何东西前先看它。
2. **开发与审查分离**：实现完必须跑
   ```bash
   node engine/tools/audit.mjs --dir <工程>          # 独立审计：规格对账/构建哈希/证据诚实/规则探针
   node engine/tools/bot-batch.mjs --project <工程> --seeds 20   # 难度与退化策略
   ```
   审查者只找问题、不修；不要用「门禁 pass」代替审计。
3. **审美清单化**：原生工程 `check` 会采集 `uiInventory` 并用 `visual` 清单检查越界/文字裁切/压盖/小按钮/对比度（G21）；问题带节点路径，按路径改。
4. **例子不是规则**：`native-rule-test.mjs`（21 项属性测试）与 `visual-test.mjs`（16 项，含随机布局）要求「换一个没见过的布局/配置也成立」。
5. **数值别靠对话**：用 `balance-probe.mjs` 扫倍率（`--sweep waveHpMul=1,1.5,2 --per-level`），改关卡 CSV → `import` → `spec` → `forge`，记录通关率。
6. **体验必须真人测**：`playtest-pack.mjs` 生成盲测包；G23 是人工门禁，机器人通关率不等于好玩。
7. **退化策略是敌人**：如果「不合成/乱点/不加速」也能通关，说明核心机制不承重——用 `bot-batch` 的对应策略检出，再调数值/规则。

### 常用命令

```bash
node engine/forge.mjs forge --spec design/game-spec.json --dir . --overwrite
node engine/forge.mjs check --dir .
node engine/tools/audit.mjs --dir .
node engine/tools/bot-batch.mjs --project . --seeds 20
node engine/tools/balance-probe.mjs --project . --sweep waveHpMul=1,1.5,2 --per-level
node engine/tools/native-rule-test.mjs
node engine/tools/visual-test.mjs
node engine/tools/playtest-pack.mjs --project .
```
