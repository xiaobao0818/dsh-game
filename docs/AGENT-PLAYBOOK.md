# 《驯服 Agent 做游戏》→ 本项目的落地清单（v2.1）

> 来源：游戏葡萄整理稿《驯服Agent后，我觉得冯骥说得太对了》（4D Games Steven 分享）+ 冯骥「哑铃结构」讨论。
> 本文只记**可执行**的部分：每条经验对应到本仓库的哪个工具/文件/门禁，以及我们实际改了什么。
> 原文摘要：`~/Desktop/驯服Agent后我觉得冯骥说得太对了-摘要.md`（用户提供）。

## 0. 一句话

AI 让「制作」变便宜，但「创作/判断」仍是人的价值。要让 Agent 真的能交付，靠的不是更会写 prompt，
而是**把边界、验收、审查、量化试玩变成项目里的基础设施**。v2.1 把这些经验落成了工具与门禁。

## 1. 十条经验 → 本项目对应物

| # | 经验（原文） | 本项目的落地 | 怎么用/怎么验证 |
|---|---|---|---|
| 1 | **执行循环**：人定体验目标 → 委托 AI 端到端做 → 人体验 → 说差距 | `game_plan`（定方向/规模）→ `game_forge`（端到端）→ `game_check` + 截图 → 改 `game-spec.json` 再 `update` | 每轮都有 runId 与截图；差距写进 `AGENT-CONTRACT.md` §7 或盲测反馈 |
| 2 | **每次执行划边界**：AI 不需要懂全部，只要知道能改/不能改 | 每个工程生成 `AGENT-CONTRACT.md`：推荐修改路径、生成器管理文件、update 冲突语义、禁止事项 | `audit` 的 A11 检查契约存在；`update` 按契约做字段级合并/候选 |
| 3 | **抽象与具象平衡**；「例子不是规则」：让 AI 自己举没见过的例子自查 | `native-rule-test.mjs` 增加**属性测试**：随机配置/随机操作序列/随机重量，验证不变量（范围倍率=配置、增益≤3、对角不生效、回收速度公式…）；`visual-test.mjs` 用 40 组随机布局验证结论自洽 | `node engine/tools/native-rule-test.mjs`（21 项）和 `visual-test.mjs`（16 项） |
| 4 | **审美清单化 + 多模态自检**：让 AI 自己截图看画面 | 原生工程 `uiInventory/layoutInfo/paletteInfo` 暴露画面事实 → `engine/lib/visual.mjs` 检查越界/文字裁切/压盖/小按钮/对比度；`check` 输出 `visual` 检查与 G21 门禁 | `cocos-check` 里的 `visual` 项；问题列表带节点路径 |
| 5 | **低效就出框**：数值不要靠对话，直接填表/扫参数 | 关卡表是 CSV（资料的一部分）；`balance-probe.mjs` 扫倍率看通关率；改表 → `import` → `spec` → `forge` | `node engine/tools/balance-probe.mjs --project <工程> --sweep waveHpMul=1,1.5,2` |
| 6 | **模型分工**：贵的当汇报人，便宜的当执行者 | 不写进代码；写进作业规范：实现者与审查者分开（见 #8），审查用干净上下文跑 `audit` | 本文件 §3 的分工建议 |
| 7 | **调试入口 / 测试控制台 + 量化 Bot** | 运行时 `window.__game`（跳关/快进/逐关仿真/UI 清单）；`bot-batch.mjs` 多种子 × 多策略跑通关率；`check` 内置 4 seed 快速版，`acceptance` 跑 20 seed | `node engine/tools/bot-batch.mjs --project <工程> --seeds 20`；G22 门禁 |
| 8 | **审查与开发必须分离**（逃逸原则：开发会「糊弄出通过」） | `engine/tools/audit.mjs`：不信生成器报告，独立核对规格↔内容、manifest specHash、构建产物哈希、报告/ latest-run、追溯与门禁证据、截图时间戳、规则探针（摆烂必输、机器人真操作）；G24 门禁 | `node engine/tools/audit.mjs --dir <工程>`；篡改样例后必须 fail |
| 9 | **体验必须真人盲测**：机器人测不出「玩家用非常规手段破规则」 | `playtest-pack.mjs` 生成 `playtest/`（启动脚本、盲测须知、feedback.csv、记录模板）；G23 为人工门禁 | `bash playtest/start.sh`；3 位没看过项目的玩家填表 |
| 10 | **用浏览器当引擎，不被专业引擎吓退** | 保留 HTML5 单文件路径做「一下午验证玩法」；验证后再用 `cocos-native` 出可编辑/多端工程 | `game_forge --engine html` → 验证 → `--spec ... --engine cocos` |

## 2. 这次真正被这些经验改掉的东西

1. **发现「合成机制不承重」**：用 `bot-batch` 的 noMerge 策略跑塔防，发现不合成也能 75% 通关——这正是原文「体验失真」类问题。
   随后用 `balance-probe` 扫参数、改关卡表（第 3 关血量 ×1.4、第 4–8 关 ×1.5）并把基础攻击/每级倍率调到 11 / 2.0，
   现在 noMerge 只在**教学 1–2 关**能过，常规关必须合成。钩爪则按机器人实测速率重定每关目标值（210/240/450/700/720/1300），
   避免「12 秒通关 60 秒关卡」的假难度。
2. **HUD 裁切**：之前靠肉眼看截图；现在 `visual` 清单会给出「节点越界/文字裁切/压盖/对比度」问题列表（带节点路径），HUD 锚点问题就是靠它定位并修掉的。
3. **「通过了」不再可信**：`audit` 会独立对账；开发侧自检（`check`）与审查侧审计（`audit`）是两套代码、两套判断，避免同一个 Agent 既写又判。
4. **规则测试从「一个例子」升级为「属性」**：不再只测固定的 8 关/6 关，而是随机配置、随机操作、随机重量/种子；换一个没见过的布局也要成立。
5. **把「体验判断」明确交回人**：G23 真人盲测 + `playtest/feedback.csv`，不再用「机器人 100% 通关」冒充好玩。

## 3. 给后续 Agent 的分工建议（写进作业规范）

- **实现者**：只改任务范围内的工程文件；先读 `AGENT-CONTRACT.md`；改完必须跑 `check`。
- **审查者（独立上下文）**：只跑 `audit` + 看 `cocos-check.json`/`shots/`/`bot-batch.json`，目标是**找问题**，不负责修；发现「无证据的 pass」直接报。
- **数值/关卡**：不要靠对话猜；用 `balance-probe` 扫参数、改 CSV、重新 `import/spec/forge`，每轮记录通关率。
- **体验/审美**：实现者只保证清单项（G11/G12/G19/G21）；「好不好玩」由人盲测（G23）决定。

## 4. 命令速查

```bash
# 生成 / 修改 / 验收
node engine/forge.mjs forge --spec design/game-spec.json --dir . --overwrite
node engine/forge.mjs check --dir .
node engine/tools/audit.mjs --dir .
node engine/tools/bot-batch.mjs --project . --seeds 20
node engine/tools/balance-probe.mjs --project . --sweep waveHpMul=1,1.5,2 --per-level

# 规则/视觉的「例子不是规则」测试
node engine/tools/native-rule-test.mjs
node engine/tools/visual-test.mjs

# 盲测
node engine/tools/playtest-pack.mjs --project .
bash playtest/start.sh
```

## 5. 不做什么（边界）

- 不把「机器人通关率」当「好玩」；不把「门禁 pass」当「可发布」。
- 不在生成器里替用户做审美/题材判断；题材与体验目标由人定。
- 不为了绿灯改测试/门禁；发现口径不对先改口径并记录，再跑。
