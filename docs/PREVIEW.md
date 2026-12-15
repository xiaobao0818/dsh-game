# 实时游戏工作台（v2.3 · 星夜工作台）

> 小宝游戏引擎的**实时游戏工作台**：在 DSH 右侧栏里直接看到当前游戏、点选/框选画面让 AI 修改、让 5 个智能体评审并给出 3–5 个可执行下一步方案、录制演示视频并让多模态 AI 审片。
>
> **插件详情页（介绍，v2.3.1）**：现在是**实时渲染的 3D 概念演示《星陨之门》**（`engine/studio/intro3d/` → 插件页 iframe，可切白模 / 线框 / 灯光 / 成片）+ 六道 3D 制作工序卡片；详情文档 `docs/DETAIL.zh.md` / `DETAIL.en.md` 仍只有一行 3D 封面图（`docs/preview3d.*.webp`）+ 新版描述。3D 为介绍用概念视觉，引擎当前产出 HTML5 / Cocos Creator 3.8 游戏。本文件继续作为完整操作手册 / API 参考。
>
> **v2.3 界面全面升级**：整套 UI 换为「星夜工作台 Starry Studio」设计系统（深/浅主题、容器查询响应式、功能地图、自绘工程/录制菜单、选区卡片、视频审片、角色意见、历史评审、结果浮卡等）。设计规范、组件清单与验收见 **[docs/UI-GUIDE.md](UI-GUIDE.md)**；v2.3 截图见 **[evidence/v2.3/](../evidence/v2.3/README.md)**。下面的操作与 API 说明仍适用。
>
> 入口：对话顶栏右侧的 **🎮 游戏** 按钮；或直接让 Agent 调用 `game_preview` / `game_director` / `game_video` / `game_ai_edit`。
>
> **v2.4 Godot 支持**：`engine=godot` 的工程会出现在工程下拉（Godot 徽章），预览 iframe 加载其 Web 导出 `build/web/` 并可实际点玩（已实测：点「开始游戏」进第 1 关）；构建状态 chip 读 `godot-check.json`。不过 shell 的「自动演示」与选区节点命中依赖 `window.__game`，Godot 画布是 `generic` 兜底（选区走区域/直接对话改脚本，`game_preview capture` 对 Godot 截到的是标题）；详见 [GODOT.md](GODOT.md) §5。

![实时工作台（v2.3）：左侧预览 + 右侧 AI 开发引导](../evidence/v2.3/screenshots/01-preview-and-director-wide.jpg)

> v2.3 截图在 `evidence/v2.3/screenshots/`（设计规范与验收见 [UI-GUIDE.md](UI-GUIDE.md)）；v2.2 的历史证据保留在 `evidence/v2.2/`。

## 0. v2.3 界面升级速览

| 改动 | 说明 |
|---|---|
| **设计系统** | 深空靛蓝 + 星云光晕 + 玻璃卡片 + 暖金点缀；统一 token（色/字/间距/圆角/阴影/动效）；深色默认 + 浅色覆写（`body:not([data-ds-dark-theme])`） |
| **功能地图** | 两个面板右上角「功能地图」：6 大功能卡 + 5 组快捷键 + 刷新界面；首次打开不再需要猜按钮。窄栏舞台底部另有三张快捷卡（选区 / AI 引导 / 演示视频） |
| **工程切换** | 自绘下拉：搜索、引擎图标（Cocos 紫 / HTML 青）、`引擎 · genre · N 关 · 比例` 元信息、当前勾、工作区路径 |
| **工具栏 / 菜单** | 选区+自动演示分段控件；短标签自适应；自绘录制菜单（5/8/12s 卡 + 审片勾选）与「⋯ 更多」（比例/刷新/打开浏览器/重构/功能地图/刷新界面）；`data-tip` 自定义 tooltip |
| **选区卡片** | 底部 sheet：缩略图 + 画面/命中/节点路径/中心·占比·像素；快捷指令 chips；3 种出口说明卡；`⌘↵` 发送；错误 + 回滚徽标 + 改用发送给 AI |
| **AI 直接改** | 5 步进度（计时/当前步骤/预计时长）→ 成功绿色结果浮卡（摘要/文件/验收/runId/查看 AI 引导）；失败错误块含回滚状态 |
| **视频窗口** | 视频历史 tabs、播放器、素材链接、评分环（38 分=建议返工）、问题卡（严重度/画面证据/箭头建议）、编号建议（P0–P2）、亮点 chips；空态/扫描态/审片降级态 |
| **AI 引导** | Hero（eyebrow/来源/聚焦/已更新 + 评审团 5 角色 + meta）；分区卡（亮点/问题/分歧/方案/拍板）；方案卡（首选高亮、展开依据+步骤+路径+风险）；**角色意见**展示 findings + 提案；**历史评审**回看（回到最新） |
| **数据补充** | `review.roles[].findings/proposals` 与 `disagreements[].takeaway` 落盘；视频审片提升 token 预算（2800）+ 截断重试；`listVideos` 合并完整 `review.json`（前端可看全部问题/建议） |
| **图标 / 壳页** | 新 `icon.svg`（与 BrandMark 同构）；预览壳页加载/错误盖层改为品牌双环 + 渐变进度条 |
| **版本** | `2.3.0`：`package.json` / `locale` / `README` / `CHANGELOG` / `DELIVERY-REPORT` / 本文件 |

> 详细设计规范：**[UI-GUIDE.md](UI-GUIDE.md)**；真机截图与验收：**[evidence/v2.3/](../evidence/v2.3/README.md)**。

## 1. 一眼看懂

| 能力 | 用户怎么用 | 背后发生什么 |
|---|---|---|
| **实时预览** | 点顶栏「游戏」，右侧栏出现「游戏预览」；切工程、选区、自动演示、构建验收、录制 | 本机回环服务 `127.0.0.1:57321..57348` 启动；HTML 工程直接服务源码（改文件即刷新），Cocos 工程服务 `build/web-mobile` 构建产物；预览壳页注入 `preserveDrawingBuffer` 并监听源码/构建 stamp 自动刷新 |
| **选区 → AI 修改** | 点「选区」→ 悬停高亮 → 点按钮或拖拽框选 → 选区卡片里写要求 → 「发送给 AI 修改」/「放入输入框」/「AI 直接改」 | 选区从**实时 canvas** 裁剪成 PNG（存 `.xiaobao/selections/`）；命中信息来自 `uiInventory()`（按钮 id/label/AABB）或旧版 `buttons`；发送时把指令 + 画面 + 命中 + 截图路径作为一条用户消息发进当前会话（带附件）；「AI 直接改」由构建模型输出精确 find/replace → 备份 → 改源码 → 跑完整 `check` → 通过才保留，失败自动回滚 |
| **AI 开发引导** | 右侧栏「AI 引导」标签；自动评审默认开启；也可填聚焦方向点「重新分析」 | 5 个角色并行看真实事实（验收报告、门禁、关卡时长、Bot 退化、截图等）：关卡与玩法 / 系统与数值 / 玩家体验 / 美术与 UI（附截图）/ QA 与发布风险；制作人再综合成：现状判断、做得好、优先问题（带证据）、角色分歧、3–5 个可选方案（含证据/步骤/涉及文件/风险/可直接执行的 prompt）；落盘 `.xiaobao/reviews/` |
| **视频与审片** | 「录制」→ 选 5/8/12 秒；录完打开视频窗口，播放 MP4、看 GIF/分镜/海报，点「AI 审片」 | 无头 Chrome 打开预览壳页，自动演示并录真实 `canvas`（`captureStream` + MediaRecorder VP9）→ ffmpeg 转 MP4(H.264)/GIF/海报/3×2 分镜；多模态模型看海报 + 分镜 + GIF 关键帧 + 验收数据，输出评分/结论/问题/建议 |

所有结果都留在工程目录（不污染源码）：

```
.xiaobao/
  selections/      选区 json + 裁剪 png + latest.json
  reviews/         每次评审的 role-*.json / producer-raw.json / review.json + latest.json + latest.md（保留最近 12 次）
  edits/           每次「AI 直接改」的记录（指令、生成的 edits、验收结果、是否回滚）
  backups/<editId>/  修改前源码备份
videos/<v-id>/     gameplay.mp4 / gameplay.gif / gameplay.webm / poster.png / storyboard.png / meta.json / review.json
```

## 2. 入口与布局

1. **顶栏「🎮 游戏」按钮**（对话 header utilities）：点一下打开工作台。
2. **首次进入有工程的工作区时自动打开**（每个会话只自动打开一次，之后记住用户自己的布局）：
   - 右侧栏已关闭 → 打开「游戏预览」并在新分栏打开「AI 引导」，左右并排；
   - 右侧栏已经展开（例如刷新后恢复布局）→ 只把「游戏预览」带到前面，不重复开 tab。
3. **快捷键**（DSH 右侧栏自带）：
   - `⌥⌘↩`：右侧栏全屏/还原（**横屏游戏建议全屏看**，预览会大很多）；
   - `⌘\`：分屏；
   - `⌥⌘B`：展开/收起右侧栏；
   - `⌘R`：刷新当前右侧栏页面（焦点在右侧栏时）；`Esc` 退出选区/关闭弹窗。
4. 右侧栏里的两个标签页：
   - **游戏预览**：预览 + 选区 + 录制 + 视频；
   - **AI 引导**：多智能体评审 + 方案卡片。
   - 也可以在预览面板里点「✨ AI 引导」按钮，把引导打开到新分栏。

> 提示：右侧栏宽度可拖动分隔条调整；如果右侧栏较窄，横屏游戏会比较小，按 `⌥⌘↩` 全屏是最舒服的看片/选区方式。

## 3. 游戏预览

![选区悬停高亮：开始游戏按钮](../evidence/v2.2/screenshots/06-hover-highlight-start-button.jpg)

### 3.1 工程切换与自动刷新

- 顶部下拉列出**工作区里所有可预览工程**（发现规则：工作区内含 `design/game-spec.json` / `assets/` + `project.json` / `examples/*` / `samples/*` 等，过滤模板目录与 `__TITLE__` 占位工程），带引擎标签（Cocos / HTML）与玩法标签。
- 切换工程后：预览源码/构建重新加载；若该工程还没有评审或评审已过期，会自动开始一次 AI 引导评审。
- 自动刷新：客户端每 2.2s 拉 `/api/state`，比对 `sourceStamp` / `buildStamp`；源文件或构建变化时重载 iframe（`?v=buildStamp&r=nonce`），并提示「检测到更新，已自动刷新」。
- 预览服务每次请求都读实时文件；HTML 工程**不是**构建快照，改 `js/` 或 `index.html` 后刷新即可看到；Cocos 工程看到的是最近一次构建产物，源码比构建新时会出现横幅 X 提示（见 3.3）。

### 3.2 预览舞台

- 画面是真实游戏 iframe（`/p/<projectId>/` 壳页），**不是截图**；状态栏实时显示场景/关卡、FPS、「实时」。
- 画面比例：`自适应 / 横屏 16:9 / 竖屏 9:16`（在「⋯ 更多」菜单里）；默认按工程 `orientation` 自适应。
- Cocos 预览壳页会注入 `preserveDrawingBuffer: true`，使 WebGL canvas 可被裁剪/录制；同时对游戏本身无感。
- 自动演示：`▶ 自动演示` 调用壳页 `setAuto(true, level)`：
  - 新工程（含 `engine/base/js/app.js` 的 `setAuto`/`rule.bot`）直接驱动内部 bot；
  - 旧工程/`堵羊啦` 等没有 `setAuto` 的工程，由壳页用 rAF 外部调用 `g.rule.bot(dt)` 驱动（不影响 `window.__game` 逻辑）；
  - 可在「录制」菜单勾选「录完顺便做 AI 审片」。
- 「⋯ 更多」：刷新预览、重新构建并验收、在浏览器打开预览（大窗口看横屏更爽）、画面比例、快捷键提示。

### 3.3 构建验收与提示横幅

- 锤子图标 / 更多菜单里的「重新构建并验收」：调用 `/api/build` 跑**完整** `forge check --dir`（HTML：数据/仿真/单文件/浏览器；Cocos：结构/仿真/Cocos CLI 构建/运行时/浏览器/流程/视觉/Bot 批量/独立审计），完成后自动刷新预览并触发一次 AI 引导自动评审。
- 横幅会提示：
  - 源码比构建新（可能未重新构建）→ 一键构建；
  - 新的 AI 引导建议 → 「查看方案」跳到引导；
  - 构建进行中 → 进度；
  - AI 直接修改成功/失败 → 结果提示（失败会说明已回滚）。
- 工程无构建（Cocos 还没 build）时舞台显示空状态与构建按钮；游戏加载失败显示错误浮层与重试。

## 4. 选区 → 让 AI 直接改这一块

![选区卡片：暂停按钮命中 + 快捷指令](../evidence/v2.2/screenshots/05-selection-dialog-pause-button.jpg)

### 4.1 选取

1. 点工具栏「选区」（进入选区模式，画面变暗并出现提示条：`点击选中 按钮/元素，或拖拽框选区域（Esc 退出）`）。
2. **悬停高亮**：
   - 命中按钮/元素 → 高亮其矩形并标注 `按钮「⏸」` / 节点路径；
   - 否则高亮最小区域并标注「区域」。
   - 悬停高亮优先级：新工程 `window.__game.uiInventory()` → 旧工程 `buttons` 设计坐标（自动换算到当前 iframe 视口）→ 否则按指针位置生成 12% 智能区域（拖拽则用框选矩形）。
3. **点击**：选中命中的按钮/元素（若点在空白处，选中以点击点为中心的智能区域）；**拖拽**：框选任意矩形。
4. 选区确定后弹出**选区卡片**（底部弹层，不离开画面）：
   - 裁剪缩略图（从实时 canvas 裁出，非整屏截图）；
   - **画面**：当前场景/关卡，如「第 1 关 · 新兵试阵」；
   - **命中**：`按钮「⏸」· Canvas/GameRoot/UIRoot/PlayScreen/Btn_pause`，或 `区域（未命中按钮/文字节点）`；
   - **选区**：归一化 `x, y, w, h` 与约多少像素；
   - **截图**：`已保存 · sel-<时间>-<hash>.png`（同时存 `.xiaobao/selections/latest.json` 供 Agent/工具读取）；
   - 指令输入框 + 6 个快捷 chip：**更醒目 / 改配色 / 改文案 / 放大 / 简化 / 这是什么**（点 chip 自动填入可编辑指令）；
   - 三种出口：
     - **放入输入框**：把结构化修改指令插进对话输入框（可继续改再发；若插入 API 不可用则复制到剪贴板并提示）；
     - **发送给 AI 修改**：直接作为一条用户消息发给当前会话（带选区截图附件；若当前模型不支持图片，会自动改为文字指令并给出截图路径让 Agent `read_image`）；需要当前会话有活动 Agent；
     - **AI 直接改**：不经过对话，由代码构建模型直接产出精确编辑并跑完整验收，见 4.3。
   - 「复制描述」复制结构化指令；「重新选择」回到选区模式。

### 4.2 发送给 AI 的修改指令（选区约定）

`client.js` 生成的结构化消息（`POST /api/prompt`，kind=selection）：

```
【选区修改 · 小宝游戏引擎】
- 工程：合成塔防·山门阵（Cocos，8 关），目录：/abs/path
- 画面：第 1 关 · 新兵试阵
- 命中：按钮「⏸」· Canvas/GameRoot/UIRoot/PlayScreen/Btn_pause
- 选区：x=0.94 y=0.02 w=0.05 h=0.07（约 89×75px，归一化画布坐标）
- 截图：已保存 /abs/path/.xiaobao/selections/sel-….png（已附在本条消息里；也可以用 read_image 打开该文件）
- 我的修改要求：<用户输入>
要求：
1. 先看截图与相关源码，只改与选中区域/这条指令相关的部分；不要顺手重做无关玩法、数值或美术风格，保持现有手感与已通过的门禁。
2. 如果涉及关卡数值/规则参数（金币、血量、波次、目标、倍率等），走规格流程（改 design/game-spec.json 后 game_spec update），不要手改 content 里的生成字段；纯展示/文案/规则逻辑/绘制代码可以直接改对应源文件。
3. 改完必须运行 game_build 与 game_check（不要跳过浏览器和审计），确认门禁通过；失败要修到通过或如实报告。
4. 最后用 2–4 句总结：改了什么（文件/位置）、验收结果（runId/门禁）、有什么需要我确认的取舍。
```

消息发送方式：`agent.followup`（`role:'user'`，内容为 `[text, image attachment]`，`source:{kind:'user'}`），并立即在对话里出现；Agent 下一轮按同样约定修改并验收。

### 4.3 「AI 直接改」：快改 + 自动验收 + 自动回滚

适合**局部、展示/代码级**的小改动（按钮位置/大小/文案/配色、HUD、某段绘制、提示语等），无需对话、一次点击完成：

1. **取上下文**：`pickSourceContext` 按指令/命中路径/文件名关键词，从工程挑最相关的源码（预算约 60KB，按优先级裁剪）；附上选区命中、快照尺寸、当前构建/验收摘要。
2. **模型生成**：要求只输出 JSON `{summary, design, edits:[{file, find, replace}], risk, needSpecUpdate?}`；每条 `find` 必须在**当前源文件**中唯一匹配（否则自动纠错重试，最多 2 轮生成）；`edits` 必须互不重叠。
3. **备份**：修改前把原文件复制到 `.xiaobao/backups/<editId>/`。
4. **应用**：只允许改工程内相对路径的文本源文件（路径校验），UTF-8 写入。
5. **完整验收**：跑 `forge check --dir <工程>`（HTML：数据/仿真/单文件/浏览器；Cocos：结构/仿真/Cocos CLI 构建/运行时/浏览器/流程/视觉/Bot/审计）。耗时参考：HTML 约 5–10s，Cocos 约 40–90s（页面显示进度与已用秒数）。
6. **结果**：
   - 通过 → 保留改动，自动刷新预览、触发一次 AI 引导自动评审、记录 `.xiaobao/edits/`，返回改动摘要/文件/runId/门禁/耗时；
   - 失败或超时 → **回滚源码**，再跑一次 `check` 恢复现场（构建/报告回到修改前），记录失败原因并提示用户；
   - 模型判断该改规格数值 → 返回 `NEED_SPEC_UPDATE` 提示，不直接改（走 `game_spec update` 或「发送给 AI 修改」）；
   - 没配可用模型 → `E_NO_LLM`，提示用「发送给 AI 修改」。
7. **工具**：`game_ai_edit({ instruction, dir?, selectionId?, dryRun? })`：与面板同一套逻辑；`dryRun:true` 只生成并校验编辑计划不落盘。

边界：
- 只改**源码文本**（`assets/scripts`、`js/`、`index.html`、样式等），不改二进制资源（PNG/WAV/预制体）。
- 不自动改 `design/game-spec.json` / 生成内容数值；需要改数值/关卡请用对话流程或 `game_spec update`。
- 验收失败一定回滚；成功后旧源码在 `.xiaobao/backups/<editId>/` 可手工恢复。
- 生成质量依赖模型：若模型给出不唯一/重叠/语法坏的编辑，校验会拦截并重试；仍失败则不应用。

## 5. AI 开发引导（多智能体评审）

![AI 引导：5 角色 + 制作人综合，3–5 个可选方案](../evidence/v2.2/screenshots/01-workbench-guide.jpg)

### 5.1 角色与输入

5 个角色**并行**调用模型（同一路由，低推理档，较快）：

| 角色 | 关注点 |
|---|---|
| 关卡与玩法设计师 | 关卡节奏、时长分布、机制承重（Bot/退化策略）、难度上限、新手引导 |
| 系统与数值设计师 | 数值公式、经济/成长、退款/出售/合成收益、规则一致性与可复现性 |
| 玩家体验官 | 第一眼吸引力、目标感/反馈、挫败点、重玩动力（结合真实数据） |
| 美术与 UI 审片 | **附上本次运行的真实截图**（最多 3–4 张），看构图、层级、可读性、题材气质；无图时退化为纯文字 |
| QA 与发布风险 | 验收绿灯是否可信、未评估/人工项、规格↔实现一致性、平台/性能/证据缺口 |

每个角色输入的是**事实数据**（`collectFacts`），不是空泛描述：

- 工程元信息：标题/引擎/玩法/方向/关卡数/规格摘要；
- 本次验收：`cocos-check.json` / `check-report.json`（各项检查状态、delivery、runId、时间）、独立审计摘要；
- 关卡与 Bot：每关机器人时长/胜率、平均/最短/最长、大关与普通关对比、退化策略（不合成/乱点/不加速等）通关率与耗时、种子数；
- 内容/规则：`design/game-spec.json` 摘要、`js/content.js` 或 `game-spec` 里的关卡/规则要点；
- 门禁：`production/GATES.md` 通过/人工/未评估计数与未通过项；
- 素材与视觉：截图列表（选标题/战斗/结算等典型图）、视频列表；
- 历史评审摘要（最近一次 headline/方案，避免重复给同样建议）。

### 5.2 制作人输出

制作人（第 6 次调用）读取 5 个角色的 JSON 意见 + 事实摘要，输出：

```json
{
  "headline": "一句话结论",
  "assessment": "现状判断（2–4 句，引用数据）",
  "strengths": ["做得好的地方（带证据）"],
  "problems": [{ "issue": "…", "evidence": "…", "severity": "high|medium|low" }],
  "disagreements": [{ "topic": "…", "views": [{ "role": "…", "view": "…" }], "producer": "制作人取舍" }],
  "options": [{
    "rank": 1, "category": "质量/玩法/美术/文案/关卡/视频/发布…",
    "title": "…", "oneLiner": "…", "whyNow": "为什么现在做",
    "evidence": ["依据（引用事实）"], "plan": ["步骤 1", "步骤 2"],
    "effort": "小|中|大", "impact": "小|中|大", "risk": "风险与注意",
    "files": ["可能涉及的文件"], "prompt": "可直接发给实现 Agent 的指令",
    "recommended": true
  }],
  "nextQuestion": "需要用户拍板的问题",
  "roleSummaries": [{ "role": "关卡与玩法设计师", "verdict": "…" }]
}
```

面板把 `options` 渲染成 **3–5 张方案卡**（按 rank 排序）：
- 标签：`★ 首选`（推荐）、分类、`工作量/影响`、涉及文件数；
- 展开「依据与步骤」看证据、执行步骤、风险、涉及文件；
- 操作：**采用并执行**（把方案 prompt 作为用户消息发给当前会话 Agent，自动带上工程/指令；若发送失败回退「放入输入框」）、**放入输入框**、**复制方案**。

### 5.3 自动评审与历史

- 触发：
  - 首次打开工程（无评审或最新评审超过 8 分钟/工程变了）；
  - **工具完成**：`game_forge` / `game_build` / `game_check` / `game_spec update|import|build` 成功后，3.5 秒触发（触发原因写入 meta，如「验收/构建更新」）；
  - **源码/构建/报告变化**：2.5s 轮询检测 stamp 变化，去抖 7 秒触发（最小间隔 40 秒）；如「源码变更」；
  - **AI 直接改**成功后 2.5 秒触发；
  - **录制视频**后触发；
  - 手动点「重新分析」可随时重评，可填聚焦方向（如「关卡节奏」「美术观感」「新手引导」）。
- 自动评审开关：面板右上角「自动评审」；持久化在 hub（`POST /api/settings`）。
- 运行中：显示 5 个角色 chips + 骨架屏；若已有上一次结果会保留显示并提示「正在重新评审，下方为上一次结果」。
- 更新：新评审 id 变化时面板自动切到新结果，预览面板顶部横幅提示；历史保留最近 12 次，`latest.json` / `latest.md` 便于外部读取。
- 容错：
  - 单个角色失败/超时（默认 90s）→ 继续用其余角色；`source` 标 `multi-agent-partial` 或 `role-fallback`；
  - 制作人失败 → 用角色意见合并出方案（`roles+heuristic`）；
  - 全部失败/无模型 → 基于真实验收数据、关卡时长、门禁、视觉/截图、Bot 的**规则引擎降级方案**（`heuristic-fallback`），并在界面明确标注「规则引擎（AI 不可用）」，不冒充多智能体结果。
- 模型/耗时：`deepseek-account/deepseek-flash · max`，5 角色并行约 10–20s + 制作人约 20s，端到端实测 **40–45 秒**；每个角色/制作人原始返回保存在 `.xiaobao/reviews/<id>/role-*.json`、`producer-raw.json`，便于审计。

### 5.4 工具

- `game_director({ action: "review" | "latest", dir?, focus? })`：手动触发/读取最近一次评审（review 会等完整多智能体流程，约 40–60s）。
- 自动评审会由工具完成和轮询触发；工具 `game_director action=latest` 直接返回最新评审摘要。

## 6. 视频能力

![视频窗口：真实画面录制 + AI 审片（评分/返工/摘要）](../evidence/v2.2/screenshots/02-video-modal-ai-review.jpg)

### 6.1 录制

- 入口：「录制」→ `5 秒 / 8 秒（推荐）/ 12 秒`；或工具 `game_video({ action: "record", dir?, level?, seconds?, fps?, review? })`。
- 流程：
  1. 选一个典型关卡（`pickDemoLevel`：优先有挑战/中位时长且可自动演示的关卡，`level` 可覆盖）；
  2. 无头 Chrome 打开预览壳页 `?record=1&upload=TOKEN&level=…&seconds=…&fps=…&auto=1`；
  3. 自动进入对应关卡并开始演示（新工程 `setAuto`；旧工程/堵羊啦外部 `rule.bot` 驱动；generic/无 `__game` 工程也可静态录制）；
  4. 壳页用 `canvas.captureStream()` + `MediaRecorder` 录制真实渲染画面（VP9 WebM）→ 分块上传回本机 hub；
  5. ffmpeg 转 `gameplay.mp4`（H.264 + faststart）、`gameplay.gif`、`poster.png`、`storyboard.png`（3×2 分镜）；写 `meta.json`（关卡、时长、canvas 尺寸、录制状态、文件大小、耗时）。
- 实测（`samples/tower-merge`，8 秒）：webm 329KB → mp4 57KB、gif 174KB、poster 58KB、分镜 95KB；总耗时约 12.5s（含 Chrome 启动/编码/ffmpeg）。
- 视频写入工程 `videos/<v-id>/`，预览面板「视频」按钮旁显示数量，点开可回放/下载 MP4、GIF、分镜，查看历史视频。

### 6.2 AI 审片（多模态）

- 入口：录制时勾选「录完顺便做 AI 审片」；或视频窗口点「AI 审片」；或工具 `game_video({ action: "review", dir?, videoId? })`。
- 输入：`poster.png` + `storyboard.png`（3×2 关键帧）+ `gameplay.gif`（多帧）+ `frame-early.png`（截取的关键帧，若有）+ 验收摘要（关卡时长、Bot、门禁）+ 视频元信息；路由要求模型 `inputModalities` 包含 image；不支持图片时退化为仅文字+元信息。
- 输出 JSON：`score`（0–100）、`verdict`（`ship`/`polish`/`rework`）、`summary`、`strengths[]`、`issues[{area, issue, evidence, severity, suggestion}]`、`suggestions[{title, detail, priority}]`、`reviewedAt`、`model`、`frames`、`ms`；无模型时给出启发式审片（`source: heuristic`）。
- 实测（塔防 8 秒视频）：多模态模型 12.6s 返回 **52 分 / 返工**，7 条带画面证据的问题（占位圆片无美术、棋盘偏左/右侧空黑、背景色带、HUD 拥挤、缺动效、缺引导…）与 4 条优先级建议；界面显示评分、结论、摘要与问题列表；结果写 `videos/<id>/review.json` 并回写到 `meta.json`。
- 工具：`game_video({ action: "record" | "review" | "list", dir?, level?, seconds?, fps?, review?, videoId? })`。

局限：
- 录制**无音频**（仅画面；游戏本身音频不采集）；
- 录制是**实时**的（8 秒视频需要 8 秒 + 编码/转码 ≈ 12–15 秒）；
- 自动演示对没有 bot/脚本接口的工程只能录静态或手动可交互的初始状态；
- 审片基于关键帧/海报/分镜/GIF，不是逐帧视频理解；结论用于发现问题，不替代人工验收。

## 7. 新工具与命令（v2.2）

| 工具/命令 | 作用 |
|---|---|
| `game_preview` | 工作台状态/工程列表/切工程/最近选区/无头截图：`action: status \| projects \| select_project \| last_selection \| capture`（`dir`, `level`, `auto`, `seconds`） |
| `game_director` | 触发多智能体评审或读最近评审：`action: review \| latest`（`dir`, `focus`）；`review` 期间会并行调用模型，约 40–60s |
| `game_video` | 录屏/审片/列表：`action: record \| review \| list`（`dir`, `level`, `seconds`, `fps`, `review`, `videoId`） |
| `game_ai_edit` | 选区定位 + 代码构建模型直接改源码 + 自动验收 + 失败回滚：`instruction`, `dir?`, `selectionId?`, `dryRun?` |
| `/xb-game` 命令 | `info`（当前工程/预览地址/工具入口）、`status`、`review [focus]`、`video [seconds]`、`preview`；用于诊断与无客户端场景 |

原有 7 个工具（`game_genres`/`game_plan`/`game_forge`/`game_build`/`game_spec`/`game_check`/`game_docs`）保持不变；其中 `game_forge`/`game_build`/`game_check`/`game_spec` 完成后会通知 hub 触发自动评审（并刷新预览状态）。

## 8. 架构与接口

```
client.js（DSH Web 客户端插件，单文件手写，无构建）
  ├─ 顶栏「🎮 游戏」按钮（header utilities）+ 自动打开逻辑
  ├─ 右侧栏两个 tab：游戏预览（PreviewBody）/ AI 引导（GuideBody）
  ├─ 轮询 /api/state（2.2s），按 buildStamp/sourceStamp 自动刷新 iframe
  ├─ 选区：与壳页 postMessage〔status/hit/crop/auto/startLevel/reload〕+ overlay 高亮
  └─ fetch 本地回环服务（端口探测 57321..57348；/api/health 识别 xiaobao-studio）

engine/studio/*.mjs（Host 侧，Node）
  ├─ hub.mjs        本机回环 HTTP 服务（/p 壳页, /g 游戏文件, /media 媒体, /api/*）+ 会话状态 + 自动评审调度
  ├─ shell.mjs      预览壳页（iframe 游戏 + postMessage + 注入 preserveDrawingBuffer + 录制模式）
  ├─ chrome.mjs     无头 Chrome / CDP（截图、录制、选区裁剪测试复用）
  ├─ projects.mjs   工程发现、事实采集（报告/门禁/关卡/Bot/截图/视频）、源码上下文挑选
  ├─ director.mjs   5 角色并行 + 制作人综合 + 归一化 + 降级启发式 + 评审落盘/历史
  ├─ quick-edit.mjs 选区快改：LLM JSON 编辑 → 唯一匹配校验 → 备份 → 应用 → check → 回滚
  ├─ video.mjs      录制（Chrome+ffmpeg）/ 多模态审片 / 视频列表
  ├─ llm.mjs        路由解析（当前会话模型↔默认↔在线 agents）、流式/JSON 调用、图片附件、模型视觉能力
  └─ prompts.mjs    结构化选区消息 / 方案 prompt / 快速修改守卫
```

### 8.1 为什么自起回环服务而不是复用 DSH webServer

DSH 的 webServer 有 `api-request-trust` 栅栏：Host 必须是回环、拒绝 `Sec-Fetch-Site: cross-site`、`Origin` 必须与 authority 一致；而 DSH Desktop 页面 origin 是 `dsh-app://app`，不能直接访问 DSH webserver。因此工作台在 Host 侧起一个**仅回环**的小 HTTP 服务（优先 `127.0.0.1:57321..57348`，`DSH_XB_PORT` 可覆盖），客户端按端口并行探测 `/api/health`（`{app:'xiaobao-studio'}`）。CORS 允许 `dsh-app://app`、`null`、loopback http(s)，并返回 `Access-Control-Allow-Private-Network: true`；不匹配的 Origin 一律 403。

### 8.2 HTTP API（本机回环）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/health` | 服务识别与版本/端口 |
| GET | `/api/state?sessionId&workspace` | 当前工程/工程列表/评审摘要/视频/忙碌状态/设置 |
| GET | `/api/review?sessionId&workspace&id?` | 评审详情 + 历史列表（`id` 缺省最近一次） |
| GET | `/api/videos?...` | 视频列表 |
| GET | `/api/logs` | 内存最近的 hub 日志 |
| POST | `/api/selection` | 保存选区（dataURL → `.xiaobao/selections/`） |
| POST | `/api/prompt` | 生成/发送结构化指令（`kind: selection \| option \| custom`，`mode: send \| prompt`） |
| POST | `/api/quick-edit` | AI 直接改（同 `game_ai_edit`） |
| POST | `/api/build` | 运行完整 `forge check`（含构建与验收） |
| POST | `/api/review` | 运行多智能体评审（可带 focus） |
| POST | `/api/video` | 录制演示视频（可 `review:true`） |
| POST | `/api/video/review` | 审片 |
| POST | `/api/video-blob?token=` | 录制上传（壳页 → hub） |
| POST | `/api/select-project` | 切换会话当前工程 |
| POST | `/api/settings` | 自动评审开关 |

### 8.3 预览路由与安全

- `/p/<projectId>/`：壳页（支持 `?record=1&upload=...&level=&seconds=&fps=&auto=0|1`）；
- `/g/<projectId>/*`：HTML 工程 = **实时源文件**（`index.html`/`js/`/`css/` 等，禁止路径穿越/点文件/`node_modules`）；Cocos 工程 = `build/web-mobile/*`；
- `/media/<projectId>/*`：仅允许 `shots/`、`videos/`、`.xiaobao/selections/`、`.xiaobao/reviews/`（只读）；
- API 仅回环监听、校验 Origin；所有写操作目标都限定在已发现的工作区工程目录内（`resolve` 后校验前缀）；视频上传带一次性 token 且限时。
- 选区/评审/视频/备份/编辑记录全部写进工程目录的 `.xiaobao/`、`videos/`；不改源码的预览/评审是只读的；「AI 直接改」是唯一会改源码的入口，且必先备份并验收。
- 插件不会主动操作用户工程源码；只有用户点「AI 直接改」/「构建验收」/「录制」/「采用并执行」或调用相应工具时才产生写入。

## 9. 验证记录（v2.2）

真机环境：macOS arm64、DSH Desktop 2.2（Electron，右侧栏 v2.2 客户端）、Node v24/v26、Chrome 158、Cocos Creator 3.8.8、模型 `deepseek-account/deepseek-flash`。

| 项 | 结果 | 证据 |
|---|---|---|
| 插件加载（新客户端 + 4 个工具） | ✅ 插件重载生效，顶栏「🎮 游戏」、右侧栏「游戏预览」「AI 引导」正常；4 个新工具可调用 | `evidence/v2.2/screenshots/01..04` |
| 首次自动打开工作台 | ✅ 右侧栏左右并排（预览 + 引导），堵羊啦（Cocos 竖屏 60关）实时预览 60FPS | 实机验证 |
| 工程切换 | ✅ 堵羊啦 → 合成塔防·山门阵（Cocos 横屏 8关）；预览自动重载、自动评审触发 | 实机 + `review-tower-merge/` |
| 选区：悬停/点击/拖拽 | ✅ 堵羊啦「开始游戏」、塔防「⏸」暂停按钮悬停高亮 + 命中 `Btn_pause`；裁剪缩略图 89×75；选区保存 `.xiaobao/selections/` | `05`, `06`, `07`, `selection/` |
| 放入输入框 | ✅ 结构化指令插入对话输入框（可继续编辑）；toast 正常 | 实机验证（已清空） |
| 多智能体评审（5 角色 + 制作人） | ✅ 5/5 角色成功，`source: multi-agent`，5 个方案；`deepseek-flash` 端到端 40.8s；角色原始 JSON 落盘 | `review-tower-merge/`（role-*.json、producer-raw.json、review.json）、`01` |
| 自动评审（源码/验收/工具/视频触发） | ✅ 自动触发 6 次（首次打开、验收/构建更新、源码变更、录制视频…）；去抖/最小间隔生效；触发原因与模型/耗时写入 meta | `review-tower-merge/`、`01` |
| 引导降级 | ✅ 无模型/首次失败时自动落 `heuristic-fallback`，界面明确标注「规则引擎（AI 不可用）」并给出来自真实数据的方案（开发期修复了角色输出被截断导致的降级问题，调高预算后 5/5 成功） | 早期日志与 `review-tower-merge/` |
| AI 直接改（成功路径） | ✅ 选中暂停按钮 + 快捷 chip「放大」→ 模型给出 1 处精确编辑（62×52 → 74×62、x/y/字号微调）→ 36.5s → `cocos-check.json` 全绿（structure/sim/build/runtime-sim/browser/flow/visual/bot-batch/audit = pass，delivery=pass）→ 保留改动、预览自动重建刷新、触发自动评审 | `quick-edit/success-*.json`、`backup/GameApp.ts`、`08`；测试后已把样例恢复原状 |
| AI 直接改（失败回滚路径） | ✅ **真实失败用例**（HTML 副本）：清空 `content.js` 的 `slug` → 应用 → `data` 检查失败（缺字段 content.slug）→ 自动回滚 → 恢复验收 `delivery=pass`（runId `20261215-030627-13861-868572`）→ `content.js` 与原始文件逐字节一致；界面横幅清晰提示「修改后的验收未通过，已回滚源码」 | `quick-edit/rollback-real-*.json`、`09` |
| AI 直接改（守卫） | ✅ 目标文件不在上下文 → `NEED_AGENT`；涉及生成字段/超长 → `NEED_SPEC_UPDATE` 提示；`maxLevel` 类规格字段返回 `needSpecUpdate` 提示（HTML 检查不拦截，交由用户/Agent 走规格流程） | 开发期调用返回 |
| 录制演示视频 | ✅ 面板录制 8 秒（塔防第 5 关自动演示）→ webm 329KB → mp4 57KB / gif 174KB / poster 58KB / 分镜 95KB；元信息含关卡/canvas/状态；约 12.5s | `demo-video/`（meta.json、mp4、gif、poster、storyboard）、`02` |
| AI 审片（多模态） | ✅ 模型看海报+分镜+GIF 关键帧 + 验收摘要 → 52 分 / 返工 / 7 条带画面证据问题 + 4 条建议，12.6s；写 `review.json` 并回写 meta；面板展示评分/摘要/问题 | `demo-video/review.json`、`02` |
| 视频窗口 | ✅ 视频播放、MP4/GIF/分镜链接、AI 审片结果、重新录制、关闭；时间/关卡显示正确 | `02` |
| HTML 工程预览 | ✅ 示例 `01-zombie-defense` 在预览壳页渲染（1280×720，标题→自动演示进入第 2 关 60FPS，区域选区/裁剪可用；旧 HTML 示例无 `uiInventory` → 命中回退为区域选择，提示明确） | `11-html-example-preview.jpg` |
| 源码/构建自动刷新 | ✅ 快速修改后构建更新 → 客户端按 `buildStamp` 自动刷新 iframe；源码 stamp 变化触发引导自动评审 | 实机 + review meta |
| 回归 | ✅ 原有 7 工具与 `/xb-game` 命令保持；`forge check` 对样例全绿；新增代码通过 `node --check` | 本轮命令记录 |

证据目录：`evidence/v2.2/`
- `screenshots/`：01 工作台引导、02 视频窗口+AI审片、03 全屏预览+引导、04 分屏预览+引导、05 选区卡片、06/07 悬停高亮、08 快改进行中、09 快改失败回滚、10 快捷 chip、11 HTML 示例预览；
- `demo-video/`：一次完整的 8 秒视频（mp4/gif/poster/storyboard/meta/review）；
- `review-tower-merge/`：一次完整的多智能体评审（5 角色原始 JSON、制作人原始返回、归一化评审、latest.md）；
- `quick-edit/`、`selection/`：成功/失败编辑记录、备份源码、选区 json/png。

## 10. 已知局限与注意

1. **AI 直接改的边界**：只改源码文本（展示/文案/绘制/逻辑），不改二进制资源、不自动改 `game-spec.json` 数值；涉及数值/关卡走规格流程或对话。验收失败必回滚；超时可重试。**编辑/备份/写回基于磁盘完整源文件**（LLM 上下文可能截断，只用于阅读；校验唯一匹配仍要求 find 在全文中恰好出现一次），回滚后逐字节校验。
2. **generic/旧工程命中**：没有 `window.__game` 的 Cocos 工程（如年代杂货铺）只能区域选择/静态录制；旧 HTML 示例没有 `uiInventory` 时命中降级为区域选择（仍能裁剪 + 让 AI 改）。新生成工程（`engine/base/js/app.js`）已带 `uiInventory()`/`setAuto`。
3. **视频无音频、实时录制**；审片基于关键帧/海报/分镜/GIF，不能替代完整人工验收。
4. **成本与耗时**：一次多智能体评审约 40–45s、5+1 次模型调用；AI 直接改（Cocos）约 40–90s（其中构建/验收是大头）；视频审片约 12–20s。自动评审去抖 7s、最小间隔 40s，避免频繁触发；关闭右上角「自动评审」可完全手动。
5. **模型多模态能力**：只有路由模型声明支持图片时才会附图（选区发送/美术审片/视频审片）；否则自动退化为文字+路径/数据。
6. **平台**：本轮在 macOS + DSH Desktop 实测；Windows/Linux 未实机验证（回环服务/无头 Chrome/ffmpeg 路径探测已做通用化，`CHROME` 环境变量可指定浏览器）。视频编码依赖系统 ffmpeg（未安装时仍能得到 webm/元数据，MP4/GIF 会降级并提示）。
7. **右侧栏布局**：DSH 会记住上次布局；首次自动打开是左右并排，之后尊重用户布局；横屏游戏建议 `⌥⌘↩` 全屏。`⌘R` 在右侧栏聚焦时是刷新右侧栏页面，不是整页刷新（整页刷新请点会话区后 `⌘R` 或重开窗口）。
8. **安全**：服务仅回环；Origin 白名单；路径白名单；AI 直接改前备份；不向外部上传源码/截图（只发给用户配置的模型路由，与对话本身相同）。

## 11. 复现与自测

```bash
# 1) 插件已安装并链接本仓库（profile desktop）；重载插件
plugin_manager { action: "list_plugins" }          # 找 include:dsh-xiaobao-game-engine
plugin_manager { action: "set_plugin", target: "include:dsh-xiaobao-game-engine", enabled: true }

# 2) 工具冒烟（DSH 会话内）
game_preview  { action: "status" }
game_preview  { action: "select_project", dir: "/abs/path/to/samples/tower-merge" }
game_director { action: "review", dir: "/abs/path/to/samples/tower-merge" }
game_video    { action: "record", dir: "/abs/path/to/samples/tower-merge", seconds: 8, review: true }
game_ai_edit  { instruction: "把暂停按钮放大约 20%", dir: "/abs/path/to/samples/tower-merge" }

# 3) 服务与状态（本机回环）
curl -s http://127.0.0.1:57321/api/health
curl -s "http://127.0.0.1:57321/api/state?sessionId=dev&workspace=/abs/workspace"
# 预览页（浏览器直接打开也可看，选区/录制交互在 DSH 内）
open http://127.0.0.1:57321/p/<projectId>/
```

> 首次接入请先重载插件（Host 会重启回环服务并加载新工具/新客户端）；DSH 页面会自动加载新的 `client.js`，必要时整页刷新一次。详细实机验证见 `evidence/v2.2/` 与本轮交付报告 `DELIVERY-REPORT.md`。
