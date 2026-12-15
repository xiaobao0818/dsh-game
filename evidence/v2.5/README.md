# v2.5 证据包 · WebGL 3D 直接开发 + AI 引导 2.0

> 生成时间：2026-12-15（Asia/Shanghai）· 版本 `2.5.0` → `2.5.1` · 本机 macOS
> 4 个新样例 · 3 个真 3D 基因 + 1 个 2D 弹球 · 4 套新题材 · 新渲染器与壳层 · 新手向导 2.0
>
> **v2.5.1 追加**：新插件图标「**泰迪狗创作者小宝**」→ [`icon/README.md`](icon/README.md)
> （设计展示板 `icon/icon-showcase.png`、透明 PNG、DSH 插件详情 / 插件列表行 / 工作台 BrandMark 实拍）。

## 1. 交付物一览

| 新增 | 位置 |
|---|---|
| 零依赖 WebGL2 渲染器 | `engine/base/js/gl3d.js`（~540 行：相机/光照/雾/阴影/天空/点粒子/程序化几何）|
| 3D 游戏壳层 | `engine/base/js/glapp.js`（离屏 WebGL → 2D 画布叠加；复用 App 全部能力）|
| 3D 基因 | `engine/lib/genre-runner3d.mjs` + `engine/rules/runner3d.js`、`genre-ring3d.mjs` + `ring3d.js`、`genre-stack3d.mjs` + `stack3d.js` |
| 2D 新基因 | `engine/lib/genre-brick.mjs` + `engine/rules/brick.js`（弹球打砖块）|
| 新题材（4 套，共 14） | `engine/lib/themes.mjs`：`ink` 水墨山河 / `sakura` 樱夜和风 / `steampunk` 蒸汽朋克 / `aurora` 极光雪原 |
| AI 引导 2.0 | `engine/studio/guide.mjs`（确定性 7 步路线/6 维体检/nextStep/术语）、`director.mjs`（prompt+normalize+heuristic）、`client.js`（`xb-v25` 向导 UI）、`hub.mjs`（reviewSummary 透传 guide）|
| 样例（examples 07–10） | `examples/07-webgl-runner`《星轨快跑》/ `08-webgl-ring`《极光穿环》/ `09-webgl-stack`《樱夜叠高》/ `10-steam-brick`《齿轮砖阵》|
| 文档 | `docs/WEBGL-3D.md`、`docs/AI-GUIDE-2.md`、`README` v2.5、`CHANGELOG` v2.5.0、`docs/ENGINE-CHOICE` 补充、`docs/AI-GAME-ROADMAP`、`docs/UI-GUIDE`、skill、locale 中英 |

## 2. 四个样例的 `game_check` 结果（data / sim / singlefile / browser 全 pass）

| 样例 | 基因 / 题材 | 关卡 | bot 通关 | 摆烂 | 单关用时 | 单文件 | 无头 Chrome FPS | runId |
|---|---|---|---|---|---|---|---|---|
| `examples/07-webgl-runner` 星轨快跑 | runner3d / cyber | 10 | **10/10** | 0/10 | 19.9–36.7s | 140.8 KB | **60** | `20261215-190944-79858-fa42a9` |
| `examples/08-webgl-ring` 极光穿环 | ring3d / aurora | 10 | **10/10** | 0/10 | 9.4–16.3s | 133.5 KB | **60** | `20261215-191352-80431-12b2f8` |
| `examples/09-webgl-stack` 樱夜叠高 | stack3d / sakura | 10 | **10/10** | 0/10 | 8.7–9.6s | 130.8 KB | **60** | `20261215-190908-79787-023767` |
| `examples/10-steam-brick` 齿轮砖阵 | brick / steampunk | 15 | **15/15** | 0/15 | 76.2–222.5s | 134.9 KB | **60** | `20261215-190951-79887-ae48a1` |

- 证据文件：每个样例目录下的 `check-report.json`（含 checks / stats / browser diag / failures / warnings / delivery）。
- 3D 页面无头截图：`shots/play.png`（由 check 产出，1688×780）；下面 `shots/` 内是本次另拍的 **1280×720** 标题 / 自动演示图。
- 3D 截图与 fps 是用「无头 Chrome + `--enable-unsafe-swiftshader`」实际跑出的：3D 内部分辨率无头环境为 0.5×（`navigator.webdriver`），阴影开启；真实浏览器使用 0.82×。**不要同时加 `--use-angle=swiftshader`**：它会把 2D Canvas 也拖到 ~12fps（已在 2D `examples/05-deepsea-hook` 上验证：仅 enable 时 60fps；强制 angle 时 12fps）。
- 回归：`examples/07` 的 `game_check` 在 bot 修复后重跑通过；`examples/08` 在加宽星环分布（让摆烂无法蒙混）后重跑通过；`examples/05` 2D 流程在无头新开关下仍 60fps。

## 3. 截图

| 3D 星轨跑酷 · 标题 | 3D 星轨跑酷 · 自动演示 |
|---|---|
| ![runner title](shots/01-runner-title.png) | ![runner play](shots/02-runner-play.png) |
| **3D 星环飞行 · 标题** | **3D 星环飞行 · 自动演示** |
| ![ring title](shots/03-ring-title.png) | ![ring play](shots/04-ring-play.png) |
| **3D 叠叠高 · 标题** | **3D 叠叠高 · 自动演示** |
| ![stack title](shots/05-stack-title.png) | ![stack play](shots/06-stack-play.png) |
| **弹球打砖块（2D 竖屏）· 标题** | **弹球打砖块（2D 竖屏）· 自动演示** |
| ![brick title](shots/07-brick-title.png) | ![brick play](shots/08-brick-play.png) |

> 玩法动作截图用 `window.__game.setAuto(true)`（机器人自动演示）后截取；3D 标题截图先 `window.__game.begin(); document.getElementById('boot')?.remove()` 再截。

## 4. AI 引导 2.0 验收

### 4.1 确定性 guide（不依赖模型）
对 `examples/07-webgl-runner`（真实 check 数据）运行 `buildGuide` / `runDirector({get:()=>null})`（无模型 → `heuristic-fallback`）得到：

- `guide.stage`：`headline="你正在第 4 步：打磨手感和画面"`，`detail="有截图了，但还没跑视觉体检或还没过关；建议先打开预览，自己看一眼第一关。"`，`evidence="已有截图，还没做视觉体检"`。
- `guide.progress`：`{done:5,total:7,percent:71}`（idea/prototype/content/onboard/test = done；feel、release = 进行中）。
- `guide.scores` 6 维：`playable good`（机器人 10/10）、`content good`（10 关 3 章）、`stable good`、`onboard good`、`look ok`、`release ok`。
- `guide.nextStep`：`title="打开预览，亲自看一眼第一关"`，带 `why / steps[3] / doneWhen / time="15–30 分钟" / prompt`（含工程路径 + `game_build + game_check` 要求）。
- `review.options` 3 个通俗方案：`把最拖的第 9 关调顺一点` / `录 8 秒自动演示，看看真正的手感` / `打磨第一眼：标题、主按钮和 HUD 更清楚`；每个都有 `plain / whatYouGet / time / doneWhen / whyNow / evidence / plan / prompt`。
- `review.headline` = `打开预览，亲自看一眼第一关`；`assessment` 是新人语气（先说现在在哪、可能卡住的地方、照第 1 个开始）。

### 4.2 LLM 多智能体路径（真实模型，已测）
- 运行 `game_director({action:"review", dir:"<绝对路径>/examples/07-webgl-runner"})` → `source="multi-agent"`、`model="deepseek-account/deepseek-flash · max"`、耗时 39.8s、5 个角色全 ok；结果已存 [`guide/review-runner-multiagent.json`](guide/review-runner-multiagent.json)（含完整 `roles` / `guide` / `options`）。
  - `guide.stage.headline = "你正在第 4 步：打磨手感和画面"`；`assessment` 第一句「我现在在第 4 步「打磨手感和画面」…」与 guide **一致**（已把确定性 guide 注入 role/producer prompt：`guideLine`，防止模型自己猜步数；`director.mjs` 的 `preGuide`）。
  - 5 个方案全部带 `plain / whatYouGet / time / doneWhen`：例如 opt-1「先补跑多种子+乱按测试，并做一次带截图视觉体检」/ `whatYouGet="一份能证明好不好看、有没有真难度的数据报告和 4 张截图"` / `time="30–45 分钟"` / `doneWhen=...` / `recommended=true`。
  - 同一次评审还产出 `guide.scores` 6 维（4 good + 2 ok）、`nextStep`（打开预览亲自看一眼）、7 条术语。
- 另一份 `game_director`（早先对 `examples/08-webgl-ring`，同样真实模型 39.7s）存 [`guide/review-ring-multiagent.json`](guide/review-ring-multiagent.json)：5 个方案 / guide 一致；其 `assessment` 在注入 `preGuide` 前生成，写了「第 3 步」而 guide 算的是「第 4 步」——这正是随后加 `preGuide` 注入的原因，runner 复测已一致。
- 无模型降级：`guide/review-runner-heuristic.json` + `guide/guide-runner-heuristic.json`（`source="heuristic-fallback"`，3 个通俗方案 + 完整 guide）。

### 4.3 界面实拍（已补 · 桌面解锁后 CUA 验收）
- 状态：桌面解锁后，用 CUA 打开 DSH 顶栏「游戏」→ 星夜工作台（当前工程「星轨快跑」，AI 开发引导显示「已评审 2 次」），完整看到并截图：
  1) **7 步路线 stepper**（含进度条 5/7 步已完成、完成勾 / 进行中高亮 / 待做）；
  2) **「你现在在这里」**：「你正在第 4 步：打磨手感和画面」+ 细节 + 证据；
  3) **6 格全流程体检**（好 / 还行 / 要补 / 没验 + 大白话 + 依据）；
  4) **「现在最值得做的一件事」hero**（15–30 分钟 / 为什么先做 / 3 步怎么做 / 做完怎么算成了 / 复制这段话给 AI / 聚焦这件事再分析 / 术语词典折叠）；
  5) **下一步方案 5**：大白话 `plain`、`30–45 分钟`、`做完能得到`、`做完怎么算成了`、`依据`、`执行步骤`，以及「采用并执行 / 放入输入框 / 复制方案」；
  6) **交互**：点击「复制这段话给 AI」→ 右下出现「已复制，可以粘贴给 AI」toast（见 `15-guide-v25-copied-toast.png`）。
- 实拍（深色主题，macOS DSH 窗口 1920×970 → 截图 1820×919）：
  - [`09-guide-v25-overview.png`](shots/09-guide-v25-overview.png)（整窗：左侧对话 + 中间游戏预览 + 右侧 AI 引导）· 右侧栏特写 [`09b-guide-v25-panel.png`](shots/09b-guide-v25-panel.png)
  - [`10-guide-v25-checkup.png`](shots/10-guide-v25-checkup.png)（全流程体检 6 格）
  - [`11-guide-v25-next-step.png`](shots/11-guide-v25-next-step.png)（「现在最值得做的一件事」）· 特写 [`11b-guide-v25-nextstep-panel.png`](shots/11b-guide-v25-nextstep-panel.png)
  - [`12-guide-v25-problems.png`](shots/12-guide-v25-problems.png)（值得优先解决的问题 6 条）
  - [`13-guide-v25-option-plain.png`](shots/13-guide-v25-option-plain.png)（方案大白话 + 做完能得到 + 用时）
  - [`14-guide-v25-option-done.png`](shots/14-guide-v25-option-done.png)（方案「做完怎么算成了」+ 操作按钮）
  - [`15-guide-v25-copied-toast.png`](shots/15-guide-v25-copied-toast.png)（复制成功 toast）
- 检查结论：7 步 stepper、6 维体检、nextStep、术语折叠、方案新字段均按预期渲染；未出现 React/CSS 异常或明显错位；深色主题文字对比正常。文字说明：本次没有实拍浅色主题（CSS 已写覆盖）与窄屏布局（媒体查询已写）。
- 复现路径：DSH 顶栏「游戏」→ 星夜工作台（当前工程「星轨快跑」）→ 查看「AI 引导」；若工程没有评审，点「重新分析」或 `game_director`。
- 历史评审兼容：没有 `guide` 的旧 review 仍按旧 UI 显示（`review.guide ? ... : null`）。

### 4.4 复现命令
```bash
# 确定性 guide + 规则降级 review（无需模型）
node --input-type=module -e "import { collectFacts, projectMeta } from './engine/studio/projects.mjs'; import { buildGuide } from './engine/studio/guide.mjs'; const m=projectMeta('examples/07-webgl-runner'); const g=buildGuide({project:m,facts:collectFacts(m)}); console.log(g.stage.headline, '|', g.nextStep.title, '|', g.scores.map(s=>s.key+':'+s.status).join(','))"

node --input-type=module -e "import { runDirector } from './engine/studio/director.mjs'; import { projectMeta } from './engine/studio/projects.mjs'; const r=await runDirector({get:()=>null},{project:projectMeta('examples/07-webgl-runner'),trigger:'test'}); console.log(r.source, r.options.map(o=>o.title), r.guide.stage.headline, r.guide.nextStep.title)"
```

## 5. 实现 / 修复记录（可复核）

- **深度缓冲不清屏 bug（关键）**：`GL3D.frame` 清屏前 `gl.depthMask(false)` → `gl.clear(DEPTH_BUFFER_BIT)` 无效 → 第二帧起旧深度挡住新画面（镜头一移动，3D 只剩自发光点）。修复：清屏前 `depthMask(true)`，天空阶段再 `false`、主几何前 `true`。修复后完整场景（道路、山体、玩家、阴影）出现。
- **点精灵尺寸**：`uScale` 原先用 `h/(2*tan(fov/2))` → 光斑 120px 糊屏；改为 `(h/720)*7.5`，光晕/星尘尺寸正常。
- **无头 WebGL 开关**：`--disable-gpu` 下 WebGL2 不可用；测试证明只需 `--enable-unsafe-swiftshader`（`--use-angle=swiftshader` 会把 2D 也拖慢到 12fps）。`headless.mjs` / `chrome.mjs` 只加这一个开关。
- **runner3d bot 稳健性**：v1 在部分 seed 下撞 block（换入带 block 的车道 / 两次威胁连续）；改为「当前到威胁后 2.4m 内无 block 才候选；barrier 只扣分不排除（可跳）；计划锁 + 近 block 提前解除；威胁后 8m 有 block 扣分」；`examples/07` 10/10 通关（0–2 次碰撞）。
- **ring3d 摆烂反例**：初版环集中在中线，静止不操作也能穿 10/10 → 加宽环位（左右交替 ±1.9–2.9、上下交替 1.45/3.45）后 10/10 关 idle 全失败（1/6、3/7、…、0/13），bot 仍 10/10 miss 0。
- **brick 反死球/反卡死**：接球强制 `|vx| ≥ 0.24×speed`；`sinceHit>7s` 时 ±0.38 rad 改角；15/15 通关（最长单关 222.5s）。
- **brick 渲染命名遮蔽**：规则内球半径常量 `R=11` 遮蔽 `import * as R from '../render.js'` → `R.roundRect is not a function`；改名 `BALL_R`。
- **guide 旧 fallback 读数 bug**：`heuristicReview` 之前读 `facts.report.stats`（实际 collectFacts 把 `sim/visual/botBatch/audit` 直接挂在 `report` 下）→ 很多数据用不到；v2.5 已按实际结构读取。

## 6. 边界（如实）
- 3D 基因仅 `engine=html`（WebGL2），Cocos/Godot 原生 3D 未实现；`game_forge` 非 html 会报 `E_ENGINE_GENRE`。`brick` 也标记 `htmlOnly`（目前只有 HTML 链接通，Cocos/Godot 未适配）。
- 3D 无外部模型/贴图/PBR/骨骼/Bloom 后处理；仅 1 盏平行光阴影；默认横屏；真机 iOS/Android 未测。
- `game_check` 的 HTML 浏览器阶段只截开始图；动作截图是另用 `headless` + `setAuto(true)` 拍的，不是 check 自动产出。
- `guide` 是新手向导（启发式阈值），不是硬性验收；「好看/好玩」仍需人看/真人试玩。
- 界面实拍在桌面解锁后已补齐（09–15，共 8 张 + 2 张右侧栏特写）；实拍环境为 macOS DSH 深色主题，浅色主题与窄屏布局尚未实拍（CSS 覆盖已写）。

## 7. 文件清单
```
evidence/v2.5/
  README.md
  shots/01-runner-title.png  02-runner-play.png
        03-ring-title.png    04-ring-play.png
        05-stack-title.png   06-stack-play.png
        07-brick-title.png   08-brick-play.png
  guide/review-runner-multiagent.json + .md    # 真实模型 5 角色 + guide（已对齐第 4 步）
  guide/review-ring-multiagent.json + .md      # 真实模型（preGuide 前）
  guide/review-runner-heuristic.json            # 无模型降级 review
  guide/guide-runner-heuristic.json             # 确定性 guide
  shots/09-guide-v25-overview.png        # 整窗：预览 + AI 引导 2.0
        09b-guide-v25-panel.png           # 右侧栏特写：7 步 stepper + 你现在在这里
        10-guide-v25-checkup.png          # 6 维全流程体检
        11-guide-v25-next-step.png        # 现在最值得做的一件事
        11b-guide-v25-nextstep-panel.png  # 右侧栏特写
        12-guide-v25-problems.png         # 值得优先解决的问题
        13-guide-v25-option-plain.png     # 方案大白话 + 做完能得到
        14-guide-v25-option-done.png      # 做完怎么算成了 + 操作按钮
        15-guide-v25-copied-toast.png     # 点击复制 → toast
```
