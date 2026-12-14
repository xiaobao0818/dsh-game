# 更新日志

## v2.2.0 · 实时游戏工作台（预览 · 选区 AI 修改 · 多智能体引导 · 视频与 AI 审片）

> 用户原话要的是「1.1 / 2.1 迭代」；仓库基线已经是 v2.1.0（`docs/AGENT-PLAYBOOK.md` 那批），为了不打乱版本线，本轮迭代记为 **v2.2.0**。三大功能全部落地并完成真机 UI 验证，证据见 `evidence/v2.2/`，完整说明见 `docs/PREVIEW.md`。

### 新增
- **实时游戏工作台（DSH 右侧栏 + 顶栏入口）**：
  - `client.js`（单文件手写 Web 客户端插件，无构建）：顶栏「🎮 游戏」按钮（首次进入有工程的工作区自动打开一次）；右侧栏「游戏预览」与「AI 引导」标签，支持左右并排、`⌥⌘↩` 全屏、自动刷新、工程切换、自动演示、构建验收、录制/视频窗口。
  - `engine/studio/` Host 模块（`hub` / `shell` / `chrome` / `projects` / `director` / `quick-edit` / `video` / `llm` / `prompts`）：自起本机回环预览服务（`127.0.0.1:57321..57348`，`/p` 壳页、`/g` 游戏文件、`/media` 媒体、`/api/*`），CORS/PNA 允许 `dsh-app://app`；不占用 DSH webServer（其 request-trust 栅栏不允许自定义协议 origin）。
  - **实时预览**：HTML 工程实时服务源码、Cocos 工程服务 `build/web-mobile`；预览壳页注入 `preserveDrawingBuffer`，`uiInventory()`/旧 `buttons` 命中测试，实时 canvas 裁剪，状态栏场景/FPS/实时，源码/构建 stamp 变化自动刷新。
  - **选区 → AI 修改**：悬停高亮 → 点选按钮/元素或拖拽框选 → 选区卡片（缩略图/画面/命中/归一化坐标/截图/快捷 chips）；三种出口：放入输入框、发送给 AI（带截图附件的结构化用户消息）、**AI 直接改**（`quick-edit`：构建模型输出精确 find/replace → 唯一匹配/不重叠校验+纠错重试 → 备份 → 改源码 → 完整 `check` → 通过保留 / 失败自动回滚；`NEED_SPEC_UPDATE` 守卫数值改动）。
  - **AI 开发引导**：5 角色并行（关卡与玩法 / 系统与数值 / 玩家体验 / 美术与 UI 附截图 / QA 与发布风险）+ 制作人综合 → 现状判断、做得好、优先问题（带证据）、角色分歧、3–5 个方案（whyNow/evidence/plan/effort/impact/risk/files/prompt/推荐）、待拍板问题；落盘 `.xiaobao/reviews/`（角色/制作人原始 JSON + latest）；自动评审：工具完成 3.5s、快改 2.5s、录制后 2.5s、轮询去抖 7s/最小间隔 40s；失败按角色→启发式→规则引擎分级降级并在界面标注来源；自动评审开关持久化。
  - **视频与 AI 审片**：无头 Chrome 打开壳页自动演示并 `captureStream`+`MediaRecorder`(VP9) 录真实画面 → ffmpeg 转 MP4(H.264)/GIF/海报/3×2 分镜；多模态模型看海报+分镜+GIF 关键帧+验收数据 → 评分/结论/摘要/问题（带画面证据）/建议，写 `review.json` 并回写 meta；视频窗口回放/下载/审片。
- **新工具**：`game_preview`、`game_director`、`game_video`、`game_ai_edit`；新增 `/xb-game` 命令（`info/status/review/video/preview`）；`game_forge/game_build/game_check/game_spec` 完成后通知工作台触发自动评审与刷新。
- **引擎模板**（`engine/base/js/app.js`）：新增 `setAuto(v)`/`autoPlay`（规则 bot 自动演示）与 `uiInventory()`（按钮 id/label/归一化矩形 + 场景/关卡/状态摘要），供选区命中与自动录制使用。
- **文档与证据**：`docs/PREVIEW.md`（操作/架构/API/安全/验证/局限）、`engine/studio/README.md`、`evidence/v2.2/`（11 张真机截图、8 秒演示视频与 AI 审片、一次完整多智能体评审原始 JSON、选区与快改成功/回滚记录）。

### 修复 / 改进（开发期实测发现）
- **模型输出截断导致多智能体降级**：角色/制作人 token 预算偏小，中文 JSON 被截断 → 解析失败走启发式；提高预算（角色 2300 / 制作人 4400）并在 `studioJson` 检测 `max-tokens`/解析失败时自动扩预算重试一次 + 提示精炼输出；复测 5/5 角色 + 制作人成功（`multi-agent`，40.8s）。
- **CLI stdout 混入构建日志**：`forge check` stdout 前置内容（含 `{`）使首个 `{` 解析失败，快改误判失败；`quick-edit.mjs`/`hub.mjs`/`index.js` 统一改为从最后一个行首 `{` 解析并回退读报告文件。
- **快速修改写入路径**：`applyEdits`/回滚曾按宿主 `process.cwd()`（DSH profile 目录）解析相对路径，导致写错位置；改为按工程目录解析，并在测试后清理了误写文件；复测改动真实落到 `assets/scripts/app/GameApp.ts` 且验收全绿。
- **上下文截断被写回（严重）**：快速修改曾把 LLM 的截断上下文文本用于校验/备份/写回，对大文件（如 HTML `content.js`）会把文件截断；修复为**校验/备份/写回一律读取磁盘完整源文件**（上下文只给模型看），备份失败不落盘、回滚后逐字节比对；用真实失败用例（清空 `slug` → data 检查失败 → 回滚 → 恢复 `delivery=pass`、文件字节一致）复测通过。
- **HTML 检查结果映射**：`forge check` 对 HTML 报告把明细放在 `report.checks` 且用 `ok` 而非 `status`，快改结果里曾出现 `checks: []`/`data:undefined`；统一 `checksSummary`/`failuresOf` 归一化。
- **自动打开布局重复**：刷新后恢复布局时再次 `preferNewPane` 会在两栏里重复打开引导；改为首次自动打开记 localStorage、已展开时只把预览带到前面；`openWorkbench` 依据 `isExpanded()` 决定是否同时开引导。
- **工程切换同步**：客户端不再用 localStorage 覆盖 `/api/state` 的工程，改为以 Host 会话工程为准；工具 `game_preview select_project` 与 UI 下拉双向一致。
- **视频 API `agent` 未定义**：`/api/video` + `review:true` 分支引用未定义变量导致 500/不弹窗；修复并把录制与审片拆开（先弹视频窗口、再在窗口内单独审片显示进度），审片失败不影响已录视频。
- **更多 UI 打磨**：主按钮改用固定紫蓝渐变（避免暗色主题下 `--dsw-alias-brand-primary` 近白导致文字不可见）；工具栏收拢进「⋯ 更多」（刷新/重构/比例/浏览器打开/快捷键提示）；悬停标签定位；选区卡片主按钮换行右对齐；预览 iframe 标题中文化。

### 兼容
- v2.0/v2.1 的 7 个工具、规格/原生/增量流程、24 道门禁与两个样例保持可用；工作台只新增文件与读路径，不改变既有 CLI/报告格式。
- 示例工程 `samples/tower-merge` 在本轮验证中被真实快改/构建/录制过，提交前已恢复原状（证据留档在 `evidence/v2.2/`）。


## v2.1.0 · 把「驯服 Agent」的经验变成基础设施

参考《驯服Agent后，我觉得冯骥说得太对了》（4D Games Steven 分享），落地见 `docs/AGENT-PLAYBOOK.md`。

### 新增
- **`AGENT-CONTRACT.md`**：每个工程生成边界契约（推荐修改路径 / 生成器管理文件 / update 冲突语义 / 禁止事项 / 验收命令 / 待办），人和 Agent 共用。
- **独立审计** `engine/tools/audit.mjs`：不信任生成器报告，独立核对规格↔内容、manifest specHash、构建产物哈希、报告与 latest-run、追溯/门禁证据、截图新鲜度、规则探针（摆烂必输、机器人真操作）。
- **视觉清单**：运行时 `uiInventory/layoutInfo/paletteInfo` + `engine/lib/visual.mjs` 纯函数分析（越界/文字裁切/压盖/小按钮/对比度），`check` 记录 `visual` 检查与 **G21** 门禁；配套 `visual-test.mjs`（16 项，含 40 组随机布局属性测试）。
- **Bot 批量难度验证** `engine/tools/bot-batch.mjs`：多种子 × 多策略（bot/摆烂/不合成/卖兵/乱点/不加速）跑通关率与耗时分布，检出「退化策略也能通关」；`check` 内置 4 seed 快速版并记录 **G22** 门禁。
- **数值调参台** `engine/tools/balance-probe.mjs`：扫倍率（波次血量/目标价值/攻击/冷却…）看通关率，替代「靠对话调数值」。
- **真人盲测包** `engine/tools/playtest-pack.mjs`：`playtest/`（启动脚本、盲测须知、feedback.csv、记录模板），**G23** 人工门禁。
- **门禁扩到 24 道**：G21 视觉清单、G22 策略退化反例、G23 真人盲测、G24 独立审计；GATES/ACCEPTANCE 同步。
- **属性测试**：`native-rule-test.mjs` 从「固定例子」升级为随机配置/随机操作/随机重量/随机种子的不变量（21 项），对应「例子不是规则」。

### 修复 / 改进
- **合成机制不承重**：Bot 批量发现塔防「不合成也能 75% 通关」；用调参台改关卡表（第 3 关血量 ×1.4、第 4–8 关 ×1.5）并将基础攻击/每级倍率调为 11 / 2.0，现在 noMerge 仅教学 1–2 关可通过，常规关必须合成。
- **钩爪难度虚低**：按机器人实测速率重定每关目标值（210/240/450/700/720/1300），避免 12 秒通关 60 秒关卡。
- **HUD 裁切/压盖**：视觉清单可定位（节点路径 + 问题类型），HUD 锚点/位置问题据此修复。
- **HTML 冒烟 CDP**：`headless.mjs` 改用 `DevToolsActivePort` 发现端口，恢复 HTML 档无头浏览器检查。

### 兼容
- v2.0.0 的 7 个工具、规格/原生/增量流程与两个样例保持可用；新检查项对旧工程按 `unevaluated` 处理，不冒充通过。


## v2.0.0 · 资料 → 原生 Cocos 工程（切线与验收重做）

### 新增
- **资料工程流程**：`game_spec`（import/build/validate/update/preview）+ CLI `import`/`spec`/`validate-spec`/`update`/`restore`。
  - 资料索引 `design/sources.json`：原始文件 sha256、原文定位、提取状态；md/txt/json/csv/图片原生解析；DOCX/PDF/XLSX 走 Harness 旁车 `.extracted.json`（保留段落/页码/单元格），扫描件 PDF 标 partial。
  - 结构化规格 `design/game-spec.json` + 人读 `game-spec.md` + `traceability.json`（需求→实现→测试→本次证据）。
  - 从需求文本抽取**类型化规则**（范围 ×1.12、相邻 +8%/最多 3 层、等级上限 6、体力 3/5 秒…），标 `origin: source` 或 `engine-default`。
- **原生 Cocos 工程生成**（`runtime: cocos-native`）：真实场景层级、4 个 Prefab、序列化可调字段、纯逻辑规则层、PNG/WAV 资源与稳定 uuid；旧 Canvas 桥保留为 `cocos-bridge`。
- **两款验收样例**：`samples/tower-merge`（8 关横屏，合成范围成长 + 相邻增益叠加/回收）与 `samples/hook-salvage`（6 关竖屏，重量回收 + 下滑加速/体力）；含资料、规格、工程、Web Mobile 构建、截图、文档与门禁。
- **增量更新**：`generation-manifest.json` + 字段级合并 + 冲突候选 + 归档回滚 + 同规格重跑一致性。
- **验收工具**：`native-sim`（Node 逐关）、`native-rule-test`（15 条规则断言）、`editor-edit-evidence`（序列化字段/SpriteFrame 替换生效）、`update-evidence`、`acceptance`、`plugin-mock-test`、`regress`（fast/cocos/fixcases）。

### 修复
- **旧产物误报**：Cocos 构建曾以「目录里存在 build/web-mobile/index.html」判定成功（旧产物让本次失败变绿）；HTML 自检崩溃时会读到旧 `check-report.json`。现在每次运行独立暂存 + 本次报告 + 成功才发布 + 旧产物归档。
- **跳过浏览器被当成通过**：`--no-browser` 现在记 `unevaluated`、`delivery.incomplete`、退出码 2；G19/G11 不再冒充通过。
- **方向未生效**：一句话里的「手机横屏/竖屏」之前被玩法默认方向覆盖（如「火锅店合成塔防…手机横屏」仍生成竖屏）；现在描述关键词生效，并贯穿解析、关卡、Creator 工程配置与验收，`--orientation` 可显式指定。
- **60 关放置经营退化**：目标曲线指数外推导致机器人 35/60 通关；改为用真实规则层机器人实测可达值校准目标（含失败回退），60 关 60/60、摆烂 0。
- **Cocos 脚本打包 fallback**：macOS `/tmp` 符号链接导致 Cocos 脚本 bundle 缺 class 绑定（场景组件丢失、页面卡死）；项目/构建路径统一 realpath。
- **场景序列化错误**：Canvas 残留模板占位组件、节点 `_children` 重复引用导致引擎遍历异常；生成器已修正。

### 变更
- 新项目默认 `cocos-native`；`--runtime cocos-bridge` 显式回到旧桥。
- `game_forge` 支持 `spec` / `runtime` / `orientation`；新增 `game_spec` 工具。
- `check` 只更新验收证据与自动门禁文件；`docs` 保留人工修改并输出候选差异。
- 门禁增加证据来源标注（实测/生成/推导/估算/人工），未评估与人工确认不再等同通过。

### 兼容
- v1.3.0 的 6 个玩法、6 个 HTML 示例、6 个 Cocos 桥接示例与 6 个既有工具保持可用；旧工程 `check` 会自动同步新构建/冒烟脚本。

## v1.3.0 · AI 游戏工作室层
（历史内容见 git 历史）
