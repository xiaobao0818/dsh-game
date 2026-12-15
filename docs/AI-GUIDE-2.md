# AI 引导 2.0 —— 给第一次做游戏的人一个「现在该做什么」（v2.5）

> 问题不是「AI 能提多少建议」，而是**用户不知道下一步该做什么**。
> v2.5 把 AI 引导从「5 角色评审 + 3–5 个专业方案」升级为**一套完整的新手向导**：
> **7 步开发路线「你现在在这里」→ 6 个维度的全流程大白话体检 → 现在最值得做的一件事（为什么 / 怎么做 / 做完怎么检查 / 大概多久 / 可直接给 AI 的话）→ 术语人话词典 → 方案卡也全部说人话。**
> 关键点：**不依赖模型也能给完整引导**。规则引擎从真实工程事实推导出的 `review.guide`，始终存在；LLM 负责把建议讲得更贴合、更有洞察。

## 1. 用户看到什么（右侧「AI 引导」面板）

评审结果（`review`）除原有 Hero / 亮点 / 问题 / 分歧 / 方案 / 需要拍板 / 5 角色意见外，新增：

1. **7 步开发路线**
   - `想清楚要做什么 → 做出能玩的第一版 → 做够可玩的关卡 → 打磨手感和画面 → 让新玩家一学就会 → 试玩、找问题、修问题 → 整理上线、准备发布`
   - 顶部进度条 + 7 个步骤卡（已完成 ✓ / 进行中 / 待做），当前步骤高亮。
   - 每步一句话大白话解释（`stage.plain`）。
2. **你现在在这里**（`guide.stage`）
   - `headline`：「你正在第 4 步：打磨手感和画面」
   - `detail`：根据事实给出具体判断，例如「有截图了，但还没跑视觉体检或还没过关；建议先打开预览，自己看一眼第一关。」
   - `evidence`：一行证据（如「已有截图，还没做视觉体检」）。
3. **全流程体检**（`guide.scores`，6 个维度）
   - 能顺利玩完吗 / 内容够玩吗 / 会不会报错卡住 / 新玩家看得懂吗 / 第一眼好不好看 / 离能发出去还差多少。
   - 每项：状态（挺好 / 还行 / 要补 / 没验）+ 大白话结论 + 依据。**好/还行/要补/没验**，不用专业词。
4. **现在最值得做的一件事**（`guide.nextStep`）
   - 标题、`plain`（要做什么，大白话）、`why`（为什么先做它）、`steps`（2–3 步可执行）、`doneWhen`（做完怎么算成了）、`time`（大概多久）。
   - 两个按钮：**复制这段话给 AI**（复制 `prompt`）、**聚焦这件事再分析**（写入聚焦输入框，重新评审）。
5. **术语翻译成人话**（可折叠）：基因 / 机器人通关 / 自检 / 验收门禁 / 多智能体评审 / 选区修改 / WebGL 3D。
6. **方案卡更通俗**：每个 option 新增
   - `plain`：一句大白话（≤60 字，具体会改变什么）
   - `whatYouGet`：做完能得到什么
   - `time`：大概多久
   - `doneWhen`：做完怎么检查
   - 原 `whyNow / evidence / plan / risk` 等字段保留，且提示词要求 LLM 也说人话。

> 顶部原有 hero 的 headline/assessment/strengths/problems 等照旧显示；老评审（没有 `guide`）仍兼容渲染，不会崩。

## 2. 确定性模型（`engine/studio/guide.mjs`）

`buildGuide({ project, facts, focus, review })` 是纯函数（不调模型、不读时间无关的外部数据）。每次 `runDirector` 都会调用它并写进 `review.guide`。主要逻辑：

### 7 步状态（依据真实事实，不是文案模板）
| 步骤 | 完成条件（概要） |
|---|---|
| 想清楚要做什么 | 有内容与关卡（`content.levels > 0`）|
| 做出能玩的第一版 | `report.sim.wins === report.sim.total`（机器人逐关全通关）|
| 做够可玩的关卡 | `levelCount ≥ 8` 且有 ≥2 章 |
| 打磨手感和画面 | `report.visual.ok` 且有截图（`facts.shots`）|
| 让新玩家一学就会 | `content.help` 有 goal + ≥2 条 controls + ≥1 条 tips |
| 试玩、找问题、修问题 | 最近自检 delivery=pass、无 fail、无高优问题 |
| 整理上线、准备发布 | delivery=pass 且门禁无 fail（有 warn/unevaluated 时仍显示「进行中」提醒）|

当前步骤 = 第一个未完成步骤；全部完成则 `stage.completed=true`。
每一步都有 `detail`（带具体数字）与 `evidence`；`progress = {done,total,percent}`。

### 6 维体检（`scores[]`）
- `playable` 能顺利玩完吗 ← sim wins/total、idle
- `content` 内容够玩吗 ← levelCount、chapters
- `stable` 会不会报错卡住 ← delivery、checks fail、failures
- `onboard` 新玩家看得懂吗 ← content.help 完整度
- `look` 第一眼好不好看 ← visual.ok、shots
- `release` 离能发出去还差多少 ← delivery、gates counts(fail/warn/unevaluated/manual)
- 状态：`good | ok | todo | unknown`；每项 `plain` 与 `evidence` 都是人话。

### 「现在最值得做的一件事」选择顺序
1. 没有自检报告 → 先跑一次完整自检。
2. 有 fail / delivery fail → 先修没通过的那项（带首条失败信息）。
3. 机器人有没过关的关卡 → 先让机器人能通关所有关。
4. 新手说明不完整 → 用三句话写清目标/操作/技巧。
5. 关卡 < 8 → 再加 4 关并分章节。
6. 还没视觉体检 / 无截图 → 打开预览，亲自看一眼第一关。
7. 发布门禁还有待确认项 → 对着发布清单补齐。
8. 全部通过 → 找 2–3 个没玩过的人试玩 5 分钟。
- `focus` 命中「美术/画面/UI」「新手/引导」「数值/平衡/难度」「发布」时，会优先给出对应主题的下一步；其余用上面的默认链。
- `prompt` 是可一键复制的完整指令，包含工程名、目标、步骤与「game_build + game_check（不跳过浏览器与审计）」验收要求。
- 兜底优先级保证：**总有且只有一件事**，不会让用户面对 5 条同等重要的建议而更加迷茫。

### 术语
`guide.terms`：`[{term, plain}]`；UI 折叠展示。可在 `guide.mjs` 的 `GLOSSARY` 继续扩充。

## 3. LLM 提示词改动（`engine/studio/director.mjs`）
- **角色评审**追加 `PLAIN_RULE`：用大白话、短句；黑话必须括号解释。
- **制作人**：
  - 第一句 assessment 必须答「我现在在第几步、整体怎么样」；
  - 每个方案必须写 `plain / whatYouGet / time / doneWhen`（schema 新字段），仍保留 `prompt`、排序、推荐 1 个、证据引用；
  - 强调「先讲清做完玩家/用户会看到什么变化」。
- **先算后写**：`runDirector` 在调模型前先跑 `buildGuide(facts)` 得 `preGuide`，把「当前第几步 / 6 维体检 / 下一步」注入 5 个角色与制作人的 prompt（`guideLine`），并在制作人要求里写「assessment 第一句必须与它一致」→ 避免模型自己乱猜步数（实测：注入后 runner 评审首句「我现在在第 4 步…」与 guide 完全一致；注入前 ring 评审曾写「第 3 步」）。
- **归一化** `normalizeReview`：新字段清洗 + 默认值（缺 `time` 时按 effort 推 10–20 分钟 / 30–60 分钟 / 1–3 小时；缺 `doneWhen` 给默认验收句；缺 `plain` 用 oneLiner）。`review.guide = buildGuide(...)` 在 return 前挂上。
- **降级路径** `heuristicReview` 完全重写为新人语气：不再出现「退化解/门禁红线/bot-batch」等黑话；正确读取 `facts.report.sim/visual/botBatch/audit`（旧版误读了 report.stats）；每个 option 也带 `plain/whatYouGet/time/doneWhen`；`headline` 直接用 `guide.nextStep.title`。
- **hub**：`reviewSummary()` 透传 `guide` 与新 option 字段（`game_director(action=latest)` 也能拿到）。

## 4. 怎么验收

```bash
# 1) 纯确定性 guide（不需要模型）：对任一真实工程生成 facts 后调用
node --input-type=module -e "import { collectFacts, projectMeta } from './engine/studio/projects.mjs'; import { buildGuide } from './engine/studio/guide.mjs'; const m=projectMeta('examples/07-webgl-runner'); console.log(JSON.stringify(buildGuide({project:m,facts:collectFacts(m)}),null,2))"

# 2) 走了完整 runDirector（无模型时自动 heuristic-fallback）
node --input-type=module -e "import { runDirector } from './engine/studio/director.mjs'; import { projectMeta } from './engine/studio/projects.mjs'; const r=await runDirector({get:()=>null},{project:projectMeta('examples/07-webgl-runner'),trigger:'test'}); console.log(r.source, r.options.map(o=>o.title), r.guide.stage.headline, r.guide.nextStep.title)"
```
- 已实测（`examples/07-webgl-runner`，无模型）：`source=heuristic-fallback`，3 个通俗方案（关卡节奏 / 录演示 / 第一眼），`guide.stage=「你正在第 4 步：打磨手感和画面」`，`nextStep=「打开预览，亲自看一眼第一关」`；6 维体检状态：playable good / content good / stable good / onboard good / look ok / release ok。
- 预期：LLM 可用时 `source=multi-agent*`，仍会带 `review.guide`（确定性）；option 的 `plain/whatYouGet/time/doneWhen` 来自模型；缺失的由 normalizeReview 自动补默认。
- UI 实拍与完整记录：[`evidence/v2.5/README.md`](../evidence/v2.5/README.md)（CUA 已实拍：`09–15`，含 7 步 stepper、6 维体检、nextStep、方案新字段与复制 toast）。

## 5. 已知边界
- `guide` 的 7 步判断来自固定阈值（8 关、help 完整性等），是「新手向导」不是硬性验收；真实标准以 `game_check`/门禁为准。
- 「好看 / 好玩 / 真人反馈」这类判断无法由数据完全证明：模型会点出方向，最后仍需你打开预览或找人试玩。`guide` 在 `look` 维度会明确写「还得用眼睛判断」。
- 规则引擎的 3 个方案是按「高优问题 → 关卡时长 → 新手说明 → 录像 → 内容量 → 首屏观感」挑的；没有模型时无法理解项目独有创意，但不会编造数字。
- 历史评审（v2.5 之前生成）没有 `guide` 字段，界面兼容显示旧结构；重新分析一次即可获得。
