# 更新日志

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
