# 原生 Cocos 流水线（v2）

本文记录 v2 新增的「资料 → 规格 → 原生 Cocos 工程 → 验收 → 增量更新」实现要点，供后续接手者对照代码。

## 1. 运行上下文与发布（`engine/lib/run.mjs`）

- 每次 CLI/插件调用生成唯一 `runId`（时间 + pid + 随机）。证据写在 `<工程>/delivery/runs/<runId>/`：`logs/`、`staging/`、`report.json`、`receipt.json`、`run.json`。
- 构建产物先在 `staging/` 里生成并校验完整性，**成功后才原子发布**到 `dist/` 或 `build/web-mobile`；被替换的旧产物归档到 `delivery/archive/<runId>/`，可 `forge restore` 回退。
- 同一工程写操作互斥：`.dsh-run.lock` 记录 pid/runId/时间；进程崩溃或超 2 小时的锁会被回收。
- `delivery/latest-run.json` 始终指向最近一次运行；失败时写明本次失败与可用旧产物。

## 2. HTML 档自检（`engine/tools/check.mjs`）

数据校验 → 逐关仿真（可 `--sim-seeds`）→ 摆烂反例 → **本次**单文件构建（构建脚本返回文件，不再扫「目录里最大的 html」）→ 零外链 → 无头浏览器（视口/按钮/截图）。

状态模型：`checks[].status = pass | fail | unevaluated`；`delivery.status = pass | incomplete | fail`。`--no-browser` 记为 unevaluated、退出码 2（完成但未完成交付）。

## 3. Cocos 档自检（`engine/lib/cocos-check.mjs` + `engine/cocos/tools/*`）

- `build-web.sh`：`DSH_BUILD_OUT` 指定本次暂存目录；逐次记录 Creator 退出码；以「本次产物完整」判定成功（3.8.8 CLI 偶发非零退出，实测产物仍完整）。macOS 上 `/tmp` 是符号链接，脚本用 `pwd -P` 与 `/private` 归一化，避免 Cocos 脚本打包 fallback（曾导致场景类缺失）。
- 原生工程额外跑 `engine/tools/native-sim.mjs`：Node 直接执行 `assets/scripts/rules/*.ts`（约定为无 TS 类型语法的 ESM，可用 data: URL import），给出逐关证据。
- `cocos-smoke.mjs`：WebGL 软件渲染无头 Chrome；启动 → 关卡 → 战斗 → `fastForward` → 结算 → **运行时逐关仿真**（`window.__game.simulateAll`）→ **玩家流程**（标题→暂停→音频→结算→下一关→刷新恢复）→ 性能采样（`--perf`）。

## 4. 原生工程生成（`engine/lib/cocos-native.mjs` + `engine/native/`）

- 场景：Canvas（Camera/UITransform/Canvas/Widget）→ GameRoot（GameApp 组件，序列化 Node/Prefab 引用与调参字段）→ WorldRoot + UIRoot → Title/Levels/Play/Result/Pause/Settings/Ending 七个屏幕节点。
- Prefab：Unit / Enemy / Pickup / PopText（UITransform + Sprite + Label + CompPrefabInfo），运行时用 `NodePool` 复用。
- 脚本分层：`app/GameApp.ts`（场景流/输入/HUD/存档/调试接口）、`app/RuleBridge.ts`（固定步长 1/60、种子、逐关仿真）、`app/views/*`（Cocos 原生渲染）、`rules/*.ts`（纯逻辑）、`game/content.ts`（数据）。
- 资源：`assets/resources/sprites/*.png`、`assets/resources/audio/*.wav`，生成时写入稳定 uuid 的 `.meta`（PNG 用 `sprite-frame` 类型的 image meta，sub-asset `@f9941`）。
- 调试接口：`window.__game` 暴露 `scene/levelId/rule/save/buttons(startLevel/fastForward/simulateAll/onDown/show/pause)`，供验收脚本驱动——与 HTML 档语义一致。

## 5. 规格与规则（`engine/lib/sources.mjs` / `spec.mjs`）

- 来源：原始文件复制到 `design/sources/raw/`，记录 sha256；md/txt/json/csv/图片直接解析并保留定位（段落/行/JSON Pointer/表格行）；DOCX/PDF/XLSX 由 Harness 抽取成 `<文件>.extracted.json` 旁车（保留段落/页码/单元格），扫描件 PDF 标 `partial`。
- 规格：`game-spec.json` 纯数据，包含 schemaVersion/gameId/runtime/orientation/designResolution/seed/platformTargets/sources/requirements/levels/screens/assets/save/tests/conflicts/pending/history。
- 类型化规则：从需求文本里抽取可判定数值（`5 列 4 行`/`等级上限 6`/`范围提升 12%`/`+8%`/`最多 3 层`/`放置价格 20`/`返还 50%`/`-75° 至 75°`/`重量 × 0.35`/`体力上限 3`/`每 5 秒恢复 1`），标 `origin: source` 并保留需求 ID；抽不到的用引擎默认值并标 `origin: engine-default`。
- 追溯：`traceability.json` 把每条需求映射到实现文件、测试与本次运行证据（`check` 时回填）。

## 6. 增量更新（`engine/lib/update.mjs`）

`delivery/generation-manifest.json` 记录：生成器/模板版本、规格哈希、每个文件哈希与类型、素材清单、生成器管理字段、上次生成的内容快照。

更新时先把新规格生成到暂存，再逐文件决策：

| 情况 | 动作 |
|---|---|
| 用户没改 | 用新生成覆盖（旧文件归档可回退） |
| content.ts 被手改 | 字段级合并：只把「旧生成→新生成」变化的字段写到用户当前内容上，其余手改保留 |
| 场景/Prefab/脚本被手改 | 保留用户版本，输出 `delivery/candidates/<路径>` 候选并记录冲突 |
| 素材被替换 | 保留用户素材（同名同尺寸替换约定） |
| 新增文件 | 直接加入 |

回执包含 `updated/keptUser/conflicts/contentFields/specHash`；同规格重跑保持语义一致。

## 7. 门禁与文档（`engine/lib/studio.mjs`）

- `check` 只更新验收证据与自动门禁文件（`production/GATES.md`、`production/studio.json`、`production/ACCEPTANCE.md`）。
- `docs` 重写 18 份设计文档；若检测到人工修改（与 `studio.json` 里记录的管理哈希不同），保留现有文件并输出 `production/candidates/*.candidate.md` 与差异。
- 门禁状态：pass/warn/fail/unevaluated/manual，并标注证据来源（实测/生成/推导/估算/人工）。G17 需要逐关证据；G11 读取本次实测按钮尺寸；G16 只认本次构建。

## 8. 已知坑

- `/tmp` 符号链接会让 Cocos 脚本打包 fallback（场景类缺失、黑屏）：项目/构建路径统一 realpath。
- 场景 JSON 的 `Canvas._components` 不能残留模板占位脚本；节点 `_children` 不能重复引用同一节点（会触发引擎遍历异常/阻塞）。
- Cocos 3.8.8 CLI 可能以非 0 退出但产物完整：以产物完整性判定，并把 Creator 退出码写日志。
- `class` 注册依赖脚本 `.meta` uuid 与场景 `__type__` 压缩 uuid 一致；重新生成 meta 后必须同步场景。
