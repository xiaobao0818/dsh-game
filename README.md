<p align="center">
  <img src="docs/icon-1024.png" width="112" alt="小宝 — 星核小宝，我们的 icon 与吉祥物" />
</p>

<h1 align="center">小宝游戏引擎 · Xiaobao Game Engine</h1>

<p align="center"><b>从一份资料开始，为每款游戏独立编写玩法、画面和验收用例。</b></p>

<p align="center">
  <a href="#install"><img alt="DeepSeek Harness plugin" src="https://img.shields.io/badge/DeepSeek%20Harness-plugin-7c6cff?style=flat-square"></a>
  <a href="CHANGELOG.md"><img alt="version" src="https://img.shields.io/badge/version-v4.0.0-ffbd68?style=flat-square"></a>
  <a href="#engines"><img alt="engines" src="https://img.shields.io/badge/engines-HTML5%20%C2%B7%20Cocos%203.8%20%C2%B7%20Godot%204.8-4fa7ff?style=flat-square"></a>
  <a href="#genres"><img alt="genres" src="https://img.shields.io/badge/genres-11%20%C3%97%20themes%2014-5ce1ff?style=flat-square"></a>
  <a href="#quality"><img alt="gates and tools" src="https://img.shields.io/badge/delivery%20gates-24%20%C2%B7%20tools%2011-ffd76a?style=flat-square"></a>
  <a href="#license"><img alt="license" src="https://img.shields.io/badge/license-not%20declared-8b91b4?style=flat-square"></a>
</p>

<p align="center"><sub>DeepSeek Harness（DSH）插件 · 11 个模型工具 · <code>/xb-game</code> 命令 · 随包 skill · 游戏预览 · AI 引导 2.0</sub></p>

![星核小宝 · 把一句想法，捏成一个世界](docs/readme-hero.png)

> **小宝**，我们的 icon 与吉祥物 —— **星核小宝**：卷毛是星云，星环是星夜工作台，双爪捧着的星核是正在诞生的世界。**头顶一颗灵感星，掌托一颗星核；把一句想法，捏成一个世界。** 品牌故事与规范见 [docs/BRAND.md](docs/BRAND.md)，完整品牌板见 [docs/icon-showcase.png](docs/icon-showcase.png)。

## v4.0.0 · 先读资料，再设计玩法

在 DeepSeek Harness 中说清玩家的行动和目标，或者提供一份策划资料。小宝会判断现成玩法能否覆盖核心规则。新机制可直接独立编写，不需要从列表里选类型。

> 做一款海岛接送游戏。每次行动潮水都会交替，涨潮只能走深水，退潮只能走浅滩。可以原地等潮。先接到旅客再送往灯塔，燃料用尽就失败。

用 `game_forge({brief, files, dir, genre:"original"})` 强制原创，也可省略 genre 让引擎判断。创作流程会整理原文和设计假设，编写独立程序，在新实例里重放操作，并针对失败原因尝试修正。自由描述的自动创作需要模型。离线可运行现有程序和从明确资源转换关系生成的游戏。

[原创游戏开发手册](docs/ORIGINAL-GAMES.md) · [程序接口](engine/original-api.md) · [下载 v4 离线包](release/dsh-xiaobao-game-engine-4.0.0-offline.zip) · [v4 实测记录](evidence/v4/README.md)

| 可下载试玩 | 开发输入 | 实际机制 |
|---|---|---|
| [潮汐渡口](release/tide.html) | [原创源码和关卡表](engine/examples/tide/) | 随潮位切换可航行水道，规划接人和燃料消耗 |
| [弧光信使](release/orbit.html) | [原创源码](engine/examples/orbit/) | 实时飞行，估计变轨时间，避开碎片 |
| [星港急送](release/port.html) | [中文说明和 CSV](engine/examples/port/) | 根据任意资源名、消耗和产出建立工序并搜索可行操作 |

![潮汐渡口的关卡编辑与独立试玩](docs/original-editor.png)

## 自研原生游戏开发

**普通游戏用小宝自研 JS 做到交付。** 2D 使用 Canvas，轻量 3D 使用 WebGL。涉及模型或三维物理时评估 Godot，确需复杂组件和原生发行管线时评估 Cocos。自研工程可独立编辑和运行。

[原生开发手册](docs/NATIVE-V3.md) · [选型与边界](docs/ENGINE-CHOICE.md) · [下载离线插件](release/dsh-xiaobao-game-engine-4.0.0-offline.zip) · [下载可玩示例](release/night-prism.html) · [旧版验收](evidence/v3/README.md)

```sh
node engine/forge.mjs forge --brief "《夜航折光》转动镜片，反射光束，18关竖屏" --seed 703 --dir games/night
node games/night/tools/serve.mjs 8080
```

打开 [关卡编辑器](http://127.0.0.1:8080/designer.html) 或工作台的“更多 → 关卡编辑器”。可以单关调整数值、试玩或跑机器人，导出改动后用 `game_spec preview` 和 `update` 进行合并。

![编辑器实测，折光解谜第二关](docs/native-editor.png)

**目录** · [它是什么](#what) · [星夜工作台](#studio) · [游戏预览](#preview) · [选区 AI 改](#selection) · [AI 引导 2.0](#guide) · [视频审片](#video-review) · [效果画廊](#gallery) · [品牌：星核小宝](#brand) · [三引擎](#engines) · [基因 × 题材](#genres) · [资料工程](#spec) · [验收与门禁](#quality) · [11 个工具](#tools) · [安装](#install) · [30 秒上手](#start) · [样例库](#examples) · [仓库地图](#tree) · [文档地图](#docs) · [边界](#limits) · [更新摘要](#changelog) · [License](#license)

---

<a id="what"></a>
## 它是什么

**小宝游戏引擎是 [DeepSeek Harness（DSH）](https://github.com/deepseek-ai) 的一个插件，也是一条可以单独运行的游戏生成 + 验收流水线。**

在对话里说一句玩法——比如「做一个 3D 星环飞行游戏，10 关横屏，极光雪原」——或丢来一份策划资料，它会：

1. **理解资料**，从玩家操作、状态、反馈、胜负条件确定独立设计，或复用完全匹配的内置玩法。
2. **生成 + 构建**：写出完整工程并构建可玩产物 —— **HTML5 单文件**（默认）/ **Cocos Creator 3.8** / **Godot 4.8**；
3. **真的玩一遍**：逐关机器人仿真 + 摆烂反例 + 真实无头浏览器（或 Godot 真机窗口）→ 截图 → **24 道交付门禁**；
4. **陪你继续做**：在 DSH 右侧「星夜工作台」里实时预览、框选画面让 AI 直接改、看 5 角色 **AI 引导 2.0**、录视频 + 多模态审片。

**两个最不一样的地方**：**[星夜工作台](#studio)**（游戏预览 · 选区 AI 改 · 视频审片）与 **[AI 引导 2.0](#guide)**（7 步路线 · 6 维体检 · 现在最值得做的一件事）。下面先展开这两块，再讲引擎与样例。

```mermaid
flowchart LR
    A["一句话 / 一份资料"] --> B["选型 + 规格<br/>game_plan · game_spec"]
    B --> C["生成 + 构建<br/>game_forge · game_build"]
    C --> D["本次验收<br/>game_check"]
    D --> E["24 道门禁<br/>production/GATES.md"]
    D --> F["星夜工作台<br/>预览 · 选区 AI 改 · AI 引导 · 视频"]
    F --> C
    F --> D
```

一张 **「AI 写游戏」通常不会给你** 的验收清单：

| 只让模型写代码 | 小宝游戏引擎 |
|---|---|
| 只交付一段代码或一份说明 | 交付**可打开的完整工程 + 可玩产物 + 构建 + 24 门禁报告 + 本次 run 证据** |
| “看起来能跑”就算完 | **逐关机器人**必须真操作通关；**摆烂记录不操作时的通关数**；还会测「不合成 / 乱点 / 不加速」等退化策略 |
| 说改了一行，不知道影响什么 | 每次操作生成**唯一 runId**；自检/构建写独立暂存目录，成功才发布；旧产物可回退；未评估不冒充通过 |
| 改一次就从头再生 | 资料 → 结构化规格（`game-spec.json` + 追溯矩阵）→ 生成 → **规格增量更新 / 预览差异 / 回滚** |
| 单轮聊天结束 | 星夜工作台：实时预览、**选区 → AI 直接改**（失败回滚）、5 角色评审、**AI 引导 2.0**、录视频 + AI 审片 |
| 技术选型 | 默认使用自研原生 JS，按需评估外部引擎，保留现有工程的技术栈 |

> **它不是什么**：不是通用游戏编辑器、不是美术/音效素材库、不生成联网玩法、不代签 Android/iOS 安装包。默认美术与音频是**程序生成占位**（正式素材同名同尺寸替换即可）；3D 基因目前只走 HTML5 / WebGL2；Godot 原生只覆盖 `merge` / `hook`。先看清[边界](#limits)，再决定要不要用。

<a id="studio"></a>
## 星夜工作台：在 DSH 右边栏里，把游戏做出来

> **这是小宝最不一样的部分。** 不是生成完就丢给你一段代码，而是在 DSH 右侧栏里给你一个 **能真的玩、能点着改、有人评、能出片、做完还接着告诉你下一步** 的实时游戏工作台：**游戏预览 + 选区 AI 改 + AI 引导 2.0 + 视频审片**，全部连到同一个工程、同一个本机回环 hub（`127.0.0.1`）和同一份验收证据。

![v2.3 星夜工作台：左侧实时预览 + 右侧 AI 开发引导](evidence/v2.3/screenshots/01-preview-and-director-wide.jpg)

<sub>↑ 左边「游戏预览」是真的能玩的游戏；右边「AI 开发引导」正在评审同一个工程 —— 不是静态截图，也不是各说各话。</sub>

**入口**：对话顶栏 **「游戏」** 按钮；首次进入有工程的工作区会自动打开。右侧栏两个 Tab：**游戏预览** / **AI 引导**。快捷键：`⌥⌘↩` 全屏、`⌘\` 分屏、`⌥⌘B` 开关右栏；「功能地图」里有 6 大能力 + 5 组快捷键。

<a id="preview"></a>
### ① 游戏预览：真的在玩，不是截图

- **实时 iframe**：画面是真正在运行的游戏（`/p/<projectId>/` 预览壳页），不是静态截图；状态栏显示场景 / 关卡、FPS、「实时」。
- **工程切换**：工作区里所有可预览工程都在下拉里 —— HTML / Cocos / Godot 徽章 + 基因 + 关卡数 + 比例；切换即加载。切到没有评审（或评审已过期）的工程，会自动开始一次 AI 引导。
- **改了立刻看到**：客户端每 2.2s 拉 `/api/state`，对比 `sourceStamp` / `buildStamp`；源码或构建一变就重载 iframe，并提示「检测到更新，已自动刷新」。HTML 直接服务源码（改 `js/` / `index.html` 刷新即生效），Cocos 服务最近一次 `build/web-mobile`，Godot 服务 Web 导出 `build/web/`。
- **源码比构建新** → 横幅提醒 + **一键「重新构建并验收」**：跑完整 `game_check`（数据 / 逐关 bot / 浏览器 / 门禁），完成后自动刷新预览并触发 AI 引导评审。
- **自动演示**：`▶ 自动演示` 让内置 bot 真的玩（新工程 `setAuto(true, level)`；旧工程 / 无 `setAuto` 用 rAF 外部驱动 `rule.bot(dt)`）；可指定关卡，录视频时也能自动演示。
- **画面比例 / 全屏**：自适应 · 16:9 · 9:16；`⌥⌘↩` 全屏大画面；`⋯ 更多` 可「在浏览器打开」「重新构建并验收」「刷新预览」。
- **Cocos / Godot**：Cocos WebGL 注入 `preserveDrawingBuffer`，让选区裁剪 / 录像拿得到真实画面；Godot 用 Web 导出可实际点玩（自动演示 / 选区命中对 Godot 画布为 best-effort，见[边界](#limits)）。
- **可测**：`game_preview` = `status / projects / select_project / last_selection / capture`（无头截图可进指定关卡并自动演示）。

<a id="selection"></a>
### ② 指哪改哪：选区 → 发送给 AI / AI 直接改

不用再说「左上角那个按钮」——**直接在实时画面上点或拖框**。

1. **选**：点工具栏「选区」→ 鼠标悬停高亮。命中按钮 / 元素 → 高亮矩形并显示 `按钮「⏸」` / 节点路径（`window.__game.uiInventory()`；旧工程 `buttons` 自动换算；空白处给智能区域；也可以拖拽框选）。
2. **裁**：从**实时 canvas** 裁出选区缩略图（不是整屏截图）。选区卡片显示：画面 / 命中节点 / 归一化矩形 + 像素 / 截图文件；6 个快捷 chip：**更醒目 / 改配色 / 改文案 / 放大 / 简化 / 这是什么**。
3. **改**（三个出口）：
   - **放入输入框** → 结构化修改指令写进对话输入框，可继续编辑；
   - **发送给 AI 修改** → 指令 + 选区截图作为一条用户消息发给当前会话 Agent，自动带工程 / 命中 / 坐标 / 截图，以及「改完必须 `game_build` + `game_check`」的约定；
   - **AI 直接改** → 不经过对话：构建模型输出精确 `find/replace` → 备份 → 改源码 → 跑完整 `game_check` → **通过才保留，失败自动回滚并恢复现场**。
4. **AI 直接改的内部**：按指令 / 命中路径 / 文件名挑约 60KB 最相关源码；每条 `find` 必须在当前文件唯一匹配、`edits` 互不重叠（最多 2 轮纠错）；只允许工程内文本源码；修改前备份到 `.xiaobao/backups/<editId>/`；成功自动刷新预览 + 触发 AI 引导；结果写 `.xiaobao/edits/`（摘要 / 文件 / runId / 门禁 / 耗时）。
5. **保护**：模型判断是数值 / 规格问题 → 返回 `NEED_SPEC_UPDATE`，不硬改（走 `game_spec update` 或「发送给 AI 修改」）；无可用模型 → `E_NO_LLM`，提示改用「发送给 AI 修改」；`game_ai_edit(dryRun:true)` 只生成并校验编辑计划、不落盘。

| 选区卡片 → 6 个快捷 chip | AI 直接改：验收通过 → 保留 + 查看 AI 引导 |
|---|---|
| ![选区卡片](evidence/v2.3/screenshots/05-selection-sheet.jpg) | ![AI 直接改结果](evidence/v2.3/screenshots/07-quick-edit-result.jpg) |

> 边界：AI 直接改只改**文本源码**（`js/`、`assets/scripts/`、样式等），不改二进制资源 / 规格数值；需要改数值请走 `game_spec update`。验收失败必定回滚；成功后旧源码仍可在 `.xiaobao/backups/` 手工恢复。

<a id="video-review"></a>
### ③ 视频 + 多模态 AI 审片

- 录 **5 / 8 / 12 秒**真实游戏画面：无头 Chrome 打开预览壳页 → 自动演示 → `canvas.captureStream()` + `MediaRecorder` 录 VP9 → ffmpeg 转 **MP4 (H.264) / GIF / 海报 / 3×2 分镜**；写 `videos/<id>/meta.json`，可回放、下载、看历史。
- **AI 审片**：把 `poster` + 3×2 分镜 + GIF 多帧 + 验收数据（bot / 门禁 / 时长）一起给多模态模型 → 输出 **0–100 分、ship / polish / rework 结论、带画面证据的问题与优先级建议**；可在录制时直接勾「录完顺便做 AI 审片」。
- 实测（塔防 8 秒视频）：多模态模型 12.6s 返回 **52 分 / 返工**，7 条带画面证据的问题 + 4 条优先级建议；结果写 `videos/<id>/review.json` 并回写 `meta.json`。
- 边界：录像**无音频**、**实时**录制（8 秒视频约 12–15 秒完成）；generic 工程只能录初始静态画面；AI 审片基于关键帧 / 海报 / 分镜，不替代真人验收。

| 视频窗口：评分 / 结论 / 画面证据 | 视频 + AI 审片详情 |
|---|---|
| ![视频审片摘要](evidence/v2.3/screenshots/08-video-review-summary.jpg) | ![视频审片详情](evidence/v2.3/screenshots/09-video-review-details.jpg) |

### ④ 工作台的记忆：数据落在工程里

```text
.xiaobao/selections/   选区 json + 裁剪 png + latest.json
.xiaobao/reviews/      每次评审的 role-*.json / producer-raw.json / review.json + latest.json/latest.md（最近 12 次）
.xiaobao/edits/        每次 AI 直接改：指令 / edits / 验收结果 / 是否回滚
.xiaobao/backups/<id>/ 改前源码备份
videos/<id>/           gameplay.mp4 / .gif / .webm / poster / storyboard / meta.json / review.json
```

`client.js` 是 DSH 客户端插件；`engine/studio/hub.mjs` 是随插件启动的本机回环服务（`127.0.0.1:57321–57348`）。**不依赖外网**——只有调用模型时才走 DSH 的模型路由。  
小彩蛋：v2.6.0 起，插件图标与工作台 BrandMark 都是「**星核小宝**」——[品牌板](docs/icon-showcase.png) · [品牌手册](docs/BRAND.md) · [实拍与设计复盘](evidence/v2.6-brand/README.md)。  
完整操作 / API / 安全边界：[docs/PREVIEW.md](docs/PREVIEW.md) · 界面规范：[docs/UI-GUIDE.md](docs/UI-GUIDE.md)

<a id="guide"></a>
## AI 引导 2.0：不只说哪里不好，还告诉你「现在先做什么」

> 大多数 AI 评审会给你 10 条建议，看完更迷茫。
> **AI 引导 2.0** 把这套话讲完：**7 步路线里标出「你现在在这里」→ 6 个维度全流程大白话体检 → 只给「现在最值得做的一件事」→ 为什么 / 2–3 步怎么做 / 做完怎么检查 / 大概多久 / 可直接发给 AI 的话 → 做完自动再评。**

它不只「多智能体评审」：更是一套**从真实验收数据长出来的新手向导**。即使模型不可用，规则引擎也能给出完整 7 步路线、6 维体检与下一步。

### 一、它替你回答 4 个问题

| 你的困惑 | AI 引导 2.0 的回答 |
|---|---|
| **我现在做到哪了？** | **7 步开发路线** + 「你现在在这里」+ 每步完成情况 + 进度（如 `5/7 步已完成`） |
| **整体到底怎么样？** | **6 维全流程体检**：能玩 / 内容 / 稳定 / 新手 / 画面 / 发布 —— 每项 `挺好 / 还行 / 要补 / 没验` + 大白话结论 + 数据依据 |
| **现在先做什么？** | **现在最值得做的一件事**：唯一优先项 —— 为什么先做它 / 2–3 步怎么做 / 做完怎么算成了 / 大概多久 |
| **做完之后呢？** | 一键复制或「采用并执行」→ 改完 `game_check` → **自动重新评审** → 进度前进、下一件事更新、历史留档 |

### 二、7 步开发路线：从「有想法」到「能发布」

`想清楚要做什么 → 做出能玩的第一版 → 做够可玩的关卡 → 打磨手感和画面 → 让新玩家一学就会 → 试玩、找问题、修问题 → 整理上线、准备发布`

- 顶部**进度条 + 7 个步骤卡**：已完成 ✓ / 进行中 / 待做；当前步高亮。
- **「你现在在这里」**：例如「你正在第 4 步：打磨手感和画面」，下面给出具体判断（「有截图了，但还没跑视觉体检或还没过关；建议先打开预览，自己看一眼第一关」）+ 一行证据。
- **步数不是文案模板**，是从真实事实算出来的：

| 步骤 | 什么算完成（判定依据） |
|---|---|
| 想清楚要做什么 | 有内容与关卡（`content.levels > 0`） |
| 做出能玩的第一版 | 机器人逐关仿真 `wins === total`（全通关） |
| 做够可玩的关卡 | `levelCount ≥ 8` 且至少 2 章 |
| 打磨手感和画面 | 视觉检查通过 + 已有截图 |
| 让新玩家一学就会 | 帮助说明有目标 + ≥2 条操作 + ≥1 条技巧 |
| 试玩、找问题、修问题 | 最近自检 delivery 通过、无 fail、无高优问题 |
| 整理上线、准备发布 | delivery 通过且门禁无 fail（仍有 warn / 未评估会显示「进行中」提醒） |

### 三、6 维全流程体检：不懂术语，也知道哪里要补

| 体检项 | 它在看什么真实数据 |
|---|---|
| **能顺利玩完吗** | 机器人逐关胜率 / 通关时长、摆烂是否 0 通关 |
| **内容够玩吗** | 关卡数、章节数、每关时长分布 |
| **会不会报错卡住** | 本次自检 delivery、失败检查项、报错 |
| **新玩家看得懂吗** | 帮助文案是否有目标 + 操作 + 技巧、教学关 |
| **第一眼好不好看** | 视觉检查、真实截图（并明确写「最终还要用眼睛判断」） |
| **离能发出去还差多少** | 门禁的 fail / warn / unevaluated / manual 计数与未通过项 |

- 每项都是 **`挺好 / 还行 / 要补 / 没验`** 四档之一 + 一句大白话 + 数据依据；**没测的写「没验」**，不冒充好。
- 实测（《星轨快跑》）：能玩 挺好 · 内容 挺好 · 稳定 挺好 · 新手 挺好 · 第一眼 还行 · 发布 还行 —— 于是「现在最值得做的一件事」是 **「打开预览，亲自看一眼第一关」**（15–30 分钟）。
- 截图：见下方左二「全流程体检」。

### 四、现在最值得做的一件事：只给一个下一步

> 5 条同等重要的建议 = 没有建议。这里永远只给**一件**事。

`guide.nextStep` 有：`title`（现在最值得做的一件事）、`plain`（要做什么）、`why`（为什么先做）、`steps`（2–3 步可执行）、`doneWhen`（做完怎么算成了）、`time`（大概多久）—— 以及可一键复制的 `prompt`。

**确定性优先链**（先修硬伤，再谈美化；无模型也一样）：

1. 还没有自检报告 → 先跑一次完整自检
2. 有 fail / delivery 失败 → 先修第一条没通过项
3. 机器人有未过关的关卡 → 先让机器人全通关
4. 新手说明不完整 → 用三句话写清目标 / 操作 / 技巧
5. 关卡 < 8 → 再加 4 关并分章节
6. 还没视觉体检 / 没截图 → 打开预览，亲自看一眼第一关
7. 发布门禁还有待确认项 → 对着发布清单补齐
8. 全部通过 → 找 2–3 个没玩过的人试玩 5 分钟

- **聚焦方向**：输入或点快捷 chip「关卡节奏 / 美术观感 / 新手引导 / 数值平衡 / 发布风险」→ 「重新分析」会让下一步优先匹配这个主题。
- **两个动作**：**复制这段话给 AI**（一键复制完整 prompt）；**聚焦这件事再分析**（把它写入聚焦框并重评）。

### 五、3–5 张方案卡：每张都能直接执行

制作人不是给「建议」，而是给 **3–5 个按优先级排序、可以直接执行** 的方案；每张卡同时有专业字段与说人话字段：

- **说人话四件套**：`plain`（一句大白话，≤60 字，具体会改变什么）、`whatYouGet`（做完能得到什么）、`time`（大概多久）、`doneWhen`（做完怎么检查）。
- **可执行**：`whyNow`（为什么现在做）、`evidence`（引用真实数据）、`plan`（步骤）、`effort / impact / risk`、`files`（涉及文件）、`prompt`（可直接发给 Agent 的完整指令）。
- **怎么用**：`★ 首选` 高亮；**采用并执行**（把 prompt 作为用户消息发给当前会话 Agent）、**放入输入框**、**复制方案**；可展开「依据与步骤」。还有 5 个角色意见、**分歧 + 制作人取舍**、需要用户拍板的问题。
- 例（《星轨快跑》）：首选「先补跑多种子 + 乱按测试，并做一次带截图视觉体检」（质量 / 工作量中 / 30–45 分钟 / 影响大 / 3 个文件）；做完能得到「一份能证明好不好看、有没有难度的数据报告 + 4 张截图」。

<table>
  <tr>
    <td align="center" width="50%"><img src="evidence/v2.5/shots/09b-guide-v25-panel.png" width="320" alt="AI 引导 2.0：5 角色评审 + 7 步路线 + 你现在在这里"><br><sub>5 角色评审 → 现状判断 → 7 步路线 → 「你现在在这里」</sub></td>
    <td align="center" width="50%"><img src="docs/readme-guide-checkup.png" width="320" alt="AI 引导 2.0：6 维全流程体检"><br><sub>6 维全流程体检：每项都是「挺好 / 还行 / 要补 / 没验」+ 人话 + 依据</sub></td>
  </tr>
  <tr>
    <td align="center" width="50%"><img src="evidence/v2.5/shots/11b-guide-v25-nextstep-panel.png" width="320" alt="AI 引导 2.0：现在最值得做的一件事"><br><sub>「现在最值得做的一件事」：为什么 / 怎么做 / 多久 / 怎么算成</sub></td>
    <td align="center" width="50%"><img src="docs/readme-guide-options.png" width="320" alt="AI 引导 2.0：方案卡的白话字段与可执行按钮"><br><sub>方案卡：为什么现在做 / 做完能得到什么 / 依据 / 步骤 / 采用并执行</sub></td>
  </tr>
</table>

### 六、5 个角色 + 1 个制作人：评审来自事实，不是泛泛而谈

| 角色 | 关注什么 |
|---|---|
| 关卡与玩法设计师 | 关卡节奏、时长分布、机制承重（bot / 退化策略）、难度上限、新手引导 |
| 系统与数值设计师 | 数值公式、经济 / 成长、合成 / 出售收益、规则一致性与可复现性 |
| 玩家体验官 | 第一眼吸引力、目标感 / 反馈、挫败点、重玩动力（结合真实数据） |
| 美术与 UI 审片 | **带上真实截图（最多 3–4 张）**：构图、层级、可读性、题材气质 |
| QA 与发布风险 | 验收绿灯是否可信、未评估 / 人工项、规格 ↔ 实现一致性、证据缺口 |

**输入不是「空泛描述」**，每个角色拿到的都是事实：`check-report.json` 各项检查与 delivery、逐关 bot 时长 / 胜率 / 摆烂、退化策略通关率（bot-batch）、独立审计（audit）、视觉检查、门禁计数、截图 / 视频列表、`game-spec` 摘要、上一轮评审摘要（避免重复建议）。制作人（第 6 次调用）再综合：现状判断、做得好、带证据的问题与严重度、角色分歧与取舍、3–5 个方案、需要拍板的问题。

- **先算后写**：调模型前先用确定性函数算出「当前第几步 / 6 维体检 / 下一步」，注入 5 个角色与制作人的 prompt；制作人 `assessment` 的第一句必须与之一致 —— 防止模型自己乱猜步数。
- **角色彼此独立**：5 个角色并行（本机实测约 10–20s）；制作人再约 20s；端到端约 **40–60 秒**（本机实测 40–45s）。5/5 角色完成、模型名、时间、触发原因、已评审次数都显示在面板上。
- **容错**：单角色失败继续用其余角色（`multi-agent-partial` / `role-fallback`）；制作人失败用角色意见合并（`roles+heuristic`）；全部失败 / 没模型走规则引擎（`heuristic-fallback`）—— 界面明确标注来源，**不冒充多智能体结果**。

### 七、自动评审：不是「点一下才评」

| 什么时候评 | 规则 |
|---|---|
| 首次打开 / 切工程 | 没有评审，或评审超过 8 分钟 / 工程变化 → 自动评 |
| 工具成功后 | `game_forge` / `game_build` / `game_check` / `game_spec update|import|build` 成功 → 3.5 秒后触发（原因写入 meta，如「验收 / 构建更新」） |
| 源码 / 构建 / 报告变了 | 2.5s 轮询 stamp 变化 → 去抖 7 秒 → 触发（最小间隔 40 秒，如「源码变更」） |
| AI 直接改成功后 | 2.5 秒后自动重评 |
| 录完视频后 | 自动重评 |
| 手动 | 「重新分析」/ 填聚焦方向 / 点 `game_director review` |

- **自动评审开关**（面板右上）持久化在 hub（`POST /api/settings`）；重评中保留上一次结果，提示「正在重新评审，下方为上一次结果」。
- **新结果** 自动切到最新，预览面板顶部出现「新的 AI 引导建议 → 查看方案」；**历史保留最近 12 次**，`latest.json` / `latest.md` 方便工具读取。
- 每次评审的原始角色返回、制作人返回、`review.json` 都在 `.xiaobao/reviews/<id>/`，可回看。

### 八、没有模型也不空白：确定性向导 + 规则引擎降级

- `engine/studio/guide.mjs` 的 `buildGuide({project, facts, focus, review})` 是纯函数：**不调模型、不读时钟**；7 步状态、6 维体检、「现在最值得做的一件事」全部从真实工程事实推导；每次 `game_director` 都会把它挂进 `review.guide`。
- 无可用模型 / 模型全失败时，`heuristicReview` 用新人语气给出完整的现状、问题、3 个通俗方案（也带 `plain / whatYouGet / time / doneWhen`）；不会编造数字，也不使用「退化解 / 门禁红线 / bot-batch」这种黑话。
- **术语人话词典**（可折叠）：基因 / 机器人通关 / 自检 / 验收门禁 / 多智能体评审 / 选区修改 / WebGL 3D 等，都能一键看懂。
- **诚实边界**：`guide` 的 7 步是新手向导（按 8 关、帮助完整度等阈值），不是硬性验收；「好看 / 好玩 / 真人反馈」必须打开预览、找人试玩；规则引擎无法理解你独有的创意。硬标准仍以 `game_check` / 24 门禁为准。

> 详解：[docs/AI-GUIDE-2.md](docs/AI-GUIDE-2.md) · UI 实拍与验收：[evidence/v2.5/README.md](evidence/v2.5/README.md)（09–15 号截图）· 工具：`game_director({action:"review"|"latest", focus?})`。

<a id="gallery"></a>
## 效果画廊

全是本仓库里可复跑的样例实拍，不是概念图。

> 打开 DSH 插件详情还能直接玩一场 **3D 概念演示《星陨之门》**：实时 WebGL 渲染 + 白模 / 线框 / 灯光 / 成片四阶段切换 + 六道 3D 工序卡片 + 24 门禁表盘（插件页内可交互）。说明：[docs/3D-SHOWCASE.md](docs/3D-SHOWCASE.md)。

### v2.5 新：3D 直写 WebGL2（+ 弹球打砖块）

<table>
  <tr>
    <td align="center" width="50%"><a href="examples/07-webgl-runner/"><img src="evidence/v2.5/shots/02-runner-play.png" width="420" alt="3D 星轨跑酷 · 星轨快跑 实机画面"></a><br><sub><b>3D 星轨跑酷</b> · 《星轨快跑》 · <code>runner3d</code> · 10 关 · 10/10 通关</sub></td>
    <td align="center" width="50%"><a href="examples/08-webgl-ring/"><img src="evidence/v2.5/shots/04-ring-play.png" width="420" alt="3D 星环飞行 · 极光穿环 实机画面"></a><br><sub><b>3D 星环飞行</b> · 《极光穿环》 · <code>ring3d</code> · 10 关 · 10/10 通关</sub></td>
  </tr>
  <tr>
    <td align="center" width="50%"><a href="examples/09-webgl-stack/"><img src="evidence/v2.5/shots/06-stack-play.png" width="420" alt="3D 叠叠高 · 樱夜叠高 实机画面"></a><br><sub><b>3D 叠叠高</b> · 《樱夜叠高》 · <code>stack3d</code> · 10 关 · 10/10 通关</sub></td>
    <td align="center" width="50%"><a href="examples/10-steam-brick/"><img src="evidence/v2.5/shots/07-brick-title.png" width="180" alt="2D 弹球打砖块 · 齿轮砖阵 标题画面"></a><br><sub><b>2D 弹球打砖块</b> · 《齿轮砖阵》 · <code>brick</code> · 竖屏 15 关 · 15/15 通关</sub></td>
  </tr>
</table>

<p align="center"><sub>零依赖 WebGL2 渲染器：实时阴影 / 雾 / 加色粒子 / 程序化几何；无 Three.js、无模型贴图外链；单文件约 131–141 KB，无头 Chrome 60 fps。</sub></p>

### 六个 2D 一句话样例（HTML5 单文件 · 双击即玩）

<table>
  <tr>
    <td align="center" width="50%"><a href="examples/01-zombie-defense/"><img src="examples/01-zombie-defense/shots/play.png" width="410" alt="自走塔防 · 僵尸围山门"></a><br><sub><b>自走塔防</b> · 《僵尸围山门》 · 30 关横屏 · 30/30 通关</sub></td>
    <td align="center" width="50%"><a href="examples/02-star-survivor/"><img src="examples/02-star-survivor/shots/play.png" width="410" alt="割草生存 · 星海幸存者"></a><br><sub><b>割草生存</b> · 《星海幸存者》 · 24 关横屏 · 24/24 通关</sub></td>
  </tr>
</table>
<table>
  <tr>
    <td align="center"><a href="examples/03-hotpot-merge/"><img src="examples/03-hotpot-merge/shots/play.png" width="150" alt="合成塔防 · 火锅店合成记"></a><br><sub><b>合成塔防</b><br>《火锅店合成记》<br>24 关竖屏</sub></td>
    <td align="center"><a href="examples/04-parking-sort/"><img src="examples/04-parking-sort/shots/play.png" width="150" alt="排序解谜 · 老小区归位"></a><br><sub><b>排序解谜</b><br>《老小区归位》<br>25 关竖屏</sub></td>
    <td align="center"><a href="examples/05-deepsea-hook/"><img src="examples/05-deepsea-hook/shots/play.png" width="150" alt="钩爪打捞 · 深海打捞"></a><br><sub><b>钩爪打捞</b><br>《深海打捞》<br>24 关竖屏</sub></td>
    <td align="center"><a href="examples/06-streamer-idle/"><img src="examples/06-streamer-idle/shots/play.png" width="150" alt="放置经营 · 三十天开播"></a><br><sub><b>放置经营</b><br>《三十天开播》<br>24 关竖屏</sub></td>
  </tr>
</table>

<p align="center"><sub>全部 HTML5 单文件（129–166 KB，零外链）、60 fps、逐关 bot 全通关、摆烂 0 通关；每一款都有一句原始需求，见 <a href="examples/README.md">examples/README.md</a>。</sub></p>


<a id="brand"></a>
## 品牌：星核小宝

![星核小宝 · 品牌形象板（1600×1080）](docs/icon-showcase.png)

**小宝就是小宝。** 我们的 icon 与吉祥物 —— 新品牌「**星核小宝**」以小宝的照片为原型重新绘制：蓬松的杏色卷毛、垂耳、黑亮圆眼与吐舌笑、海军蓝 × 奶油白条纹毛衣。旧手柄不在了：它双爪捧着**星核**，头顶悬着**灵感星**，倾斜的**星环**环抱着它。

**意象公式：灵感星（想法）+ 星环（星夜工作台）+ 星核（引擎）= 一个可玩的世界。**

| 符号 | 意象 | 来自照片 / 产品 |
|---|---|---|
| **灵感星** | 每一个「如果……会怎样？」 | 头顶四角金星 —— 想法落地前的那一点光 |
| **星环** | **星夜工作台** / 星轨、轨道、星环飞行 | 倾斜椭圆轨道，青 → 紫 → 金 |
| **卷毛星云** | 星云 / 想象 / 柔软 | 蓬松杏色卷毛、垂耳；毛里藏着星屑 |
| **条纹毛衣** | 品牌签名、真实的小宝 | 海军蓝 × 奶油白横条纹 —— 照片里最醒目的穿搭 |
| **星核** | **引擎** / 正在诞生的世界 | 深靛蓝星球 + 金环 + 四角金星 + 星云漩涡，双爪捧着 |

**主句**：把一句想法，捏成一个世界。  
**品牌色**：星夜靛 `#0B1026` · 星核金 `#FFCB62` · 卷毛杏 `#F7D6A0` · 焦糖棕 `#9A5C2F` · 条纹海军蓝 `#1D2949` · 奶油白 `#F3E4C5` · 星环青 `#6FE9FF` · 星云紫 `#9A8CFF` · 舌粉 `#F27D8D`。

完整品牌手册（故事 / 五符号 / 色彩 / 字体 / 语调 / Do & Don't / icon 规范）：**[docs/BRAND.md](docs/BRAND.md)** · 品牌板：[docs/icon-showcase.png](docs/icon-showcase.png) · 实拍与复盘：[evidence/v2.6-brand/README.md](evidence/v2.6-brand/README.md)。  
图标是 36×36 透明底、31.1 KB、181 个矢量形状 / 20 个本地渐变的 `icon.svg`；20px 仍可辨，不画底板（DSH 自绘）。**称呼规范：就叫小宝，不写品种，不加后缀。**

<a id="engines"></a>
## 三引擎：先用 HTML5 把玩法做对，再出原生工程

新项目默认 `engine=html`，也可写 `native`。`game_plan` 分开返回生成目标和技术选型建议。各运行时保留自己的规则和内容结构。

| | HTML5 / JavaScript（默认 · 首推） | Cocos Creator 3.8 | Godot 4.8 / GDScript |
|---|---|---|---|
| **定位** | 自研原生 JS 设计、开发、迭代、交付 | Cocos 生态跨端原生工程 | 开源原生管线 · 轻量 GDScript |
| **交付物** | `dist/<名>.html` 单文件，双击即玩 | 原生工程 + `build/web-mobile/index.html` | 原生工程 + `build/web/index.html` + 真机截图 |
| **构建** | 自写零依赖单文件打包（秒级） | Cocos CLI（3.8.8）构建 | Godot 4.8 加载；Web 导出需 4.8 export templates |
| **规则仿真** | Node 逐关仿真、无操作对照和触控测试 | Cocos 运行时内同一份规则逐关仿真 | `tools/godot_sim.gd` headless 逐关 bot + 摆烂反例 |
| **画面验证** | 无头 Chrome 真跑 + 截图 + 视觉清单 | 无头 Chrome（WebGL）启动 / 战斗 / 结算 + 截图 | **Godot 真机窗口**截图（标题 + 战斗）+ 无头 Chrome 跑 Web 导出 |
| **支持基因** | **全部 11 个**（2D + WebGL 3D） | 原生 merge / hook，桥接另支持 horde / sort / survivor / idle | **merge / hook**（2D） |
| **渲染** | Canvas2D + WebGL2（3D） | Cocos Graphics / Prefab / 序列化属性 | Godot `_draw` + 内嵌 Noto Sans SC |
| **最小依赖** | 浏览器 | Cocos Creator 3.8.8 | Godot 4.8（Web 导出另需模板） |

- **原生 Cocos**：真实场景层级（Canvas / GameRoot / WorldRoot / UIRoot / 7 个屏幕节点）、Unit / Enemy / Pickup / PopText 四个 Prefab（节点池复用）、可在 Inspector 改的序列化字段、PNG / WAV 资源 + 稳定 uuid。6 个 Cocos 样例构建 + 无头冒烟通过。
- **原生 Godot**：`project.godot` + `main.tscn` + `scripts/rules/*.gd` + `scripts/views/*.gd` + `content.json` + `export_presets.cfg`；Godot 4.8 编辑器可直接打开 / 运行 / 导出。内嵌 Noto Sans SC（OFL）解决中文 Web 渲染；Web 导出 `thread_support=false`，无需 COOP/COEP。
- **3D 只走 HTML5**：`runner3d` / `ring3d` / `stack3d` 是 `dimension: "3d"`、`renderer: "webgl"` 的 HTML5 直写基因；对 `cocos` / `godot` 指定 3D 会返回 `E_ENGINE_GENRE` 并提示改用 `html`。Cocos / Godot 的 3D 运行时在路线图中。
- 选型细节：[docs/ENGINE-CHOICE.md](docs/ENGINE-CHOICE.md) · Godot 细节：[docs/GODOT.md](docs/GODOT.md) · 3D 架构：[docs/WEBGL-3D.md](docs/WEBGL-3D.md)
- 兼容性：HTML5 旧样例的路径 / 构建 / 自检不变；旧 Cocos 桥接工程仍可显式 `--runtime cocos-bridge`；旧工程 `check` 会自动同步构建/冒烟模板。

<table>
  <tr>
    <td align="center" width="34%"><img src="evidence/v2.4-godot/01-godot-merge-title.png" width="250" alt="Godot 4.8 · 糖果森林合成记 · 标题"><br><sub>Godot 4.8 · 糖果森林合成记（横屏 8 关 merge）</sub></td>
    <td align="center" width="34%"><img src="evidence/v2.4-godot/05-godot-hook-title.png" width="250" alt="Godot 4.8 · 珊瑚海打捞记 · 标题"><br><sub>Godot 4.8 · 珊瑚海打捞记（竖屏 6 关 hook）</sub></td>
    <td align="center" width="32%"><img src="evidence/v2.4-godot/04-workbench-godot-web-play.jpg" width="320" alt="星夜工作台里运行 Godot Web 预览"><br><sub>工作台里运行 Godot Web 导出 → 点「开始游戏」实时玩</sub></td>
  </tr>
</table>

<a id="genres"></a>
## 可选的 11 个玩法基底与 14 套题材

`game_genres` 可列出全部基因与适配关键词；`game_plan({brief})` 会给出推断依据与 `engineOptions`。

| 基因 | 玩法 | 维度 | 默认方向 / 关卡 | 一句话 |
|---|---|---|---|---|
| `horde` | 自走塔防 | 2D | 横屏 30 | 造屋自动派兵，与来敌在一条战线上对冲；资源滚雪球，法术救场 |
| `merge` | 合成塔防 | 2D | 竖屏 24 | 同级单位两两合成，越合越强，自动攻击来敌守住底线 |
| `sort` | 排序解谜 | 2D | 竖屏 30 | 把队列物件送进有限环道，凑满同色整排清空 —— 顺序就是策略 |
| `survivor` | 割草生存 | 2D | 横屏 24 | 走位躲弹幕、自动攻击、升级选能力，撑过时间 |
| `hook` | 钩爪打捞 | 2D | 竖屏 24 | 摆钩、伸爪、拖回宝物：越重越慢，瞄准与时机 |
| `idle` | 放置经营 | 2D | 竖屏 24 | 自动产资源、升级设备、扩规模，随时回来收菜 |
| `prism` | 折光解谜 | 2D | 竖屏 18 | 转动镜片，点亮镜心和星门，支持撤回、实时求解和最短路线提示 |
| `brick` | 弹球打砖块（v2.5 新） | 2D | 竖屏 15 | 挡板角度反弹、清空砖阵；反死球 / 反卡死 / bot 主动打斜线 |
| `runner3d` | 3D 星轨跑酷（v2.5 新） | 3D WebGL2 | 横屏 10 | 三车道冲刺 + 跳跃路障 + 躲星柱 + 金币 + 能量 |
| `ring3d` | 3D 星环飞行（v2.5 新） | 3D WebGL2 | 横屏 10 | 拖动 / 方向键操控星梭穿环心、连击、限时达标 |
| `stack3d` | 3D 叠叠高（v2.5 新） | 3D WebGL2 | 横屏 10 | 等方块摆到塔顶正中时放下；完美不缩边、连击加分 |

**14 套题材**：`jiangshi` 中式僵尸 · `space` 太空科幻 · `forest` 森林动物 · `city` 都市夜景 · `ocean` 海底打捞 · `kitchen` 厨房餐厅 · `cyber` 赛博朋克 · `wuxia` 武侠三国 · `candy` 糖果童话 · `wasteland` 末日废土 · `ink` 水墨山河（新）· `sakura` 樱夜和风（新）· `steampunk` 蒸汽朋克（新）· `aurora` 极光雪原（新）。

- 原创程序支持 1–60 关。内置玩法支持 6–60 关（按描述里的数字），方向（横 / 竖屏）自动识别，也可显式指定。
- **3D 基因、`prism` 与 `brick` 目前只支持 HTML5**；其余 2D 基因支持 Cocos / Godot 的范围见[三引擎](#engines)。
- 想看具体每款的截图和验收数据 → [样例库](#examples)；想加自己的玩法 / 题材 → `engine/lib/genres.mjs` / `engine/lib/themes.mjs`。

<a id="spec"></a>
## 资料 → 规格 → 工程 → 增量更新

直接用 `game_forge({brief,files,dir})` 生成自研工程，或按下列步骤先审阅规格。数值优先级为关卡行、全局规则、内置曲线，支持的字段见[开发手册](docs/NATIVE-V3.md)。

1. **导入资料**（`game_spec action=import`）：`md` / `txt` / `json` / `csv` / 图片；`docx` / `pdf` / `xlsx` 需旁车 `.extracted.json`。生成 `design/sources.json`：原始文件 sha256、原文定位、提取状态。
2. **生成结构化规格**（`action=build`）：`design/game-spec.json`、人读 `game-spec.md`、`traceability.json`（需求 → 实现 → 测试 → 本次运行证据）。
3. **生成工程**：`action=update` / `game_forge({spec})` 把规格落到工程；验证 `validate`，差异 `preview`。
4. **增量更新**：改 `game-spec.json` 后 `action=update` 字段级合并、保留手改，冲突进 `delivery/candidates/`；`preview` 先看差异；旧产物归档可 `restore`。

| 资料工程样例 | 资料 | 玩法 / 方向 | 验收结果 |
|---|---|---|---|
| [`samples/tower-merge`](samples/tower-merge/) 合成塔防·山门阵 | 简介 / 规则 / 关卡 CSV / 参考图 / DOCX / XLSX / PDF / JSON | merge · 横屏 1280×720 · 8 关；合成范围 ×1.12、相邻 +8% | Node 8/8、运行时 8/8、摆烂 0/8、玩家流程 8/8；门禁仅 G20 人工 |
| [`samples/hook-salvage`](samples/hook-salvage/) 深海钩爪·打捞队 | 含扫描件 PDF 的多格式资料 | hook · 竖屏 720×1280 · 6 关；重量 / 体力 / 限时 | Node 6/6、运行时 6/6、摆烂 0/6、玩家流程 8/8 |

**历史 Cocos 样例链路**：`design/` → `assets/` → `build/web-mobile/` → `shots/` → `production/GATES.md` → `delivery/runs/<runId>/`。施工与验收方案见 [docs/资料到Cocos游戏_施工与验收方案.md](docs/资料到Cocos游戏_施工与验收方案.md)、[docs/NATIVE-PIPELINE.md](docs/NATIVE-PIPELINE.md)、[docs/AI-STUDIO.md](docs/AI-STUDIO.md)。

<a id="quality"></a>
## 验收与 24 道门禁：不认旧账

**核心原则：每次运行都有唯一 `runId`；本次的构建 / 自检在独立暂存目录里做，成功才发布；旧产物归档可回退；未评估就写未评估，不冒充通过。**

- **数据 / 规格**：`game-spec.json` 校验（版本、字段类型、跨表引用、关卡 id 连续、数值有限、需求 → 来源 → 测试闭环）。
- **规则 / 关卡**：Node 逐关机器人仿真（多种子）+ **摆烂反例**（记录不操作时的通关数）；Cocos 运行时内同一份规则再跑一遍；Godot 用 `tools/godot_sim.gd` 跑同一内容。
- **工程 / 构建**：Cocos CLI 构建日志 + 产物完整性；HTML5 单文件零外链；Godot headless 加载 + Web 导出。
- **玩家路径**：真实无头 Chrome 点击：标题 → 战斗 → 暂停 → 音频 → 继续 → 结算 → 下一关 → 刷新后存档恢复；Godot 用真机窗口截图 + Web 导出。
- **界面 / 触控 / 无障碍**：最小触控目标 ≥44px、视口、方向一致、WCAG 对比度、减少动态效果设置。
- **额外质量工具**：`audit.mjs` 独立对账（不信生成器报告）；`bot-batch.mjs` 多策略退化测试；`visual-test.mjs` 视觉清单（越界 / 裁切 / 压盖 / 对比度）；`playtest-pack.mjs` 真人盲测包；`balance-probe.mjs` 调参台。
- 退出码：`0` 通过；`2` 完成但必验项未评估（交付未完成）；`1` 本次失败。

常用回归 / 质量工具（在仓库根目录跑）：

```bash
node engine/tools/regress.mjs --fast       # 解析 / 规格 / 规则仿真 / HTML 样例
node engine/tools/regress.mjs --cocos      # 6 个 Cocos 样例：构建 + 冒烟
node engine/tools/audit.mjs --dir samples/tower-merge
node engine/tools/bot-batch.mjs --project samples/tower-merge --seeds 20
node engine/tools/visual-test.mjs
node engine/tools/playtest-pack.mjs --project samples/tower-merge
```

<details>
<summary><b>24 道门禁完整列表（点开）</b></summary>

| # | 门禁 | 自动证据 |
|---|---|---|
| G01 | 一页纸完整性 | 标题 / 副标题 / 卖点 / 目标 / 操作 + 关卡数 |
| G02 | 支柱压力测试 | 3 条可证伪支柱 + 张力 + 反支柱 |
| G03 | 系统拆解 | 数据表清单 |
| G04 | 关卡覆盖 | id 连续 + 章节覆盖 |
| G05 | 难度曲线 | 相邻目标失败率跳变 ≤25%（Boss 例外） |
| G06 | 教学关 | 第 1 关承担教学 |
| G07 | 经济水龙头 / 水池 | 按基因算出的资源流向 |
| G08 | 数值离群 | 全表有限正数 |
| G09 | 存档版本 / 迁移 | save.v + deepMerge |
| G10 | 确定性 | content 指纹 |
| G11 | 输入可达性 | 触达 ≥44 + 键盘 |
| G12 | 对比度 | WCAG 实测（正文 4.5:1） |
| G13 | 减少动态效果 | lowfx 设置（P0 光敏安全） |
| G14 | 本地化就绪 | 字符串 / 字数清单 |
| G15 | 无占位内容 | TODO / 占位扫描 |
| G16 | 构建与单文件 | check-report / Cocos build |
| G17 | 机器人全通关 | 仿真 wins/total |
| G18 | 摆烂反例 | idleWins |
| G19 | 浏览器冒烟 / 截图 | 无头浏览器 scene / fps |
| G20 | 发布清单 / 法务 | 人工确认项 |
| G21 | 视觉清单 / 可读性 | 运行时 UI 采集：越界 / 文字裁切 / 压盖 / 小按钮 / 对比度（v2.1） |
| G22 | 策略退化反例 | Bot 批量：不合成 / 乱点 / 不加速等退化策略是否也能通关（v2.1） |
| G23 | 真人盲测 | 人工：`playtest/` 盲测包 + feedback.csv（v2.1） |
| G24 | 独立审计 | 规格 ↔ 内容对账、构建哈希、证据诚实、规则探针（v2.1） |

</details>

> 门禁报告在每款工程的 `production/GATES.md`；本次 run 的原始检查、截图、日志在 `delivery/runs/<runId>/`。`--no-browser` 会记为**未评估**，而不是通过。完整门禁说明：[docs/AI-STUDIO.md](docs/AI-STUDIO.md)；审查与试玩方法：[docs/AGENT-PLAYBOOK.md](docs/AGENT-PLAYBOOK.md)。

<a id="tools"></a>
## 11 个模型工具 & `/xb-game`

| 工具 | 作用 |
|---|---|
| `game_genres` | 查看原创程序入口以及可复用的内置玩法和引擎 |
| `game_plan` | 一句话 → 题材 / 基因 / 标题 / 关卡数 / 方向 / 运行时 + `engineOptions`（推荐 html） / `engineGenreSupport`（不落盘） |
| `game_forge` | 介绍、资料、原创程序或规格 → 设计、开发、完整工程和自检；`engine: html \| cocos \| godot`，`runtime: cocos-native \| cocos-bridge \| godot-gdscript` |
| `game_build` | 重新构建（HTML 单文件 / Cocos Web Mobile / Godot 加载校验 + Web 导出） |
| `game_spec` | 资料工程：`import` / `build`（规格） / `validate` / `update` / `preview` |
| `game_check` | 本次运行自检：数据 / 逐关仿真 / 构建 / 浏览器（或 Godot 真机截图与仿真）/ 玩家流程 / 门禁 |
| `game_docs` | 刷新 `production/` 文档包与 24 门禁（保留人工修改，输出候选差异） |
| `game_preview` | 星夜工作台：`status` / `projects` / `select_project` / `last_selection` / `capture`（无头截图） |
| `game_director` | 多智能体开发引导：`review`（5 角色 + 制作人，约 40–60s）或 `latest`；可传 `focus` |
| `game_video` | 录制演示视频（`record`）、多模态 AI 审片（`review`）、列出视频（`list`） |
| `game_ai_edit` | 选区 / 指令 → 构建模型直接改源码 + 完整验收 + 失败回滚（`dryRun` 可只校验计划） |

命令 **`/xb-game`**：`info` / `status` / `review [focus]` / `video [seconds]` / `preview` —— 没有客户端时的诊断与触发入口。

随包 **skill**：[`skills/xiaobao-game-engine/SKILL.md`](skills/xiaobao-game-engine/SKILL.md)（DSH 里的 Agent 自动加载）。

**常见组合**：

- 新游戏：`game_plan` → `game_forge` → `game_preview` → 看 `production/GATES.md`
- 想改：`game_preview last_selection` → `game_ai_edit`（失败自动回滚）
- 想变得更好：`game_director review` → 按「现在最值得做的一件事」做 → `game_check`
- 出片：`game_video record` → `game_video review` → AI 审片报告

<a id="install"></a>
## 安装

### 方式 A · 作为 DSH 插件（推荐）

**要求**：DeepSeek Harness 桌面版 / Web 版，旧版插件曾实测 **0.3.0-rc.2**（建议同版本或更新）；macOS 实机验证，Windows / Linux 未实机验证；可选 Google Chrome（浏览器自检 / 截图）；Godot / Cocos 仅在生成对应原生工程时需要。

```bash
git clone https://github.com/xiaobao0818/dsh-game.git
# 记住仓库目录的绝对路径，例如 /Users/you/dsh-game
```

然后：

1. 打开 DSH → 左侧 **插件** → 右上 **「+ 添加插件」**。
2. 把仓库文件夹的**绝对路径**粘进去 → **安装**（支持本地目录路径；不是只复制文件）。
3. 在「已安装插件」里开启 **启用 小宝游戏引擎**，按 **⌘R / Ctrl+R** 重载；必要时完全退出 DSH 重开。
4. 验证：顶栏出现 **「游戏」** 入口；插件详情是 v4.0.0 + 星核小宝图标；对话里说一句：
   > 用小宝游戏引擎做一个 3D 星轨跑酷游戏，10 关横屏，赛博朋克
5. 或让 Agent 代装：

```text
plugin_manager { action: "install_bundle", target: "<绝对路径>/dsh-game" }
```

> ⚠️ DSH 用 `link:` 指向本地目录（不是复制）。**装完不要删除 / 移动 / 改名仓库文件夹**。  
> 从 GitHub 下载 zip 解压也可以：解压到固定位置（如 `~/dsh-plugins/dsh-game`），用同一套「添加插件 → 粘贴绝对路径」。  
> 已经装过旧版：先在「已安装插件」卸载旧同名插件，再装新版（否则提示 `already-installed`）。

### 方式 B · 不能访问 GitHub？用离线安装包

[`release/dsh-xiaobao-game-engine-4.0.0-offline.zip`](release/dsh-xiaobao-game-engine-4.0.0-offline.zip)（[tar.gz](release/dsh-xiaobao-game-engine-4.0.0-offline.tar.gz)）—— 解压 → 添加插件 → 粘贴 `dsh-xiaobao-game-engine/` 文件夹绝对路径 → 安装 → 启用 → 刷新。无第三方依赖，运行时不访问 GitHub。
完整步骤 / 常见问题 / 校验：[docs/INSTALL-OFFLINE.md](docs/INSTALL-OFFLINE.md) · 校验和：[release/SHA256SUMS.txt](release/SHA256SUMS.txt) · 发布目录：[release/README.md](release/README.md)。

### 方式 C · 不用 DSH，直接 CLI

只需要 **Node.js**（本机实测 v26.4；无第三方依赖），在仓库根目录：

```bash
# 一句话 → 默认全程使用小宝自研原生 JS
node engine/forge.mjs forge --brief "做一个 3D 星轨跑酷，10 关横屏，赛博朋克" --dir games/my-runner

# 同题生成 Godot 4.8 / Cocos Creator 3.8 原生工程
node engine/forge.mjs forge --brief "做一个合成塔防，8 关横屏" --dir games/my-godot --engine godot
node engine/forge.mjs forge --brief "做一个合成塔防，8 关横屏" --dir games/my-cocos --engine cocos

# 其它
node engine/forge.mjs plan --brief "海底钩爪打捞，24 关竖屏"
node engine/forge.mjs check --dir games/my-runner
node engine/forge.mjs genres
node engine/forge.mjs --help
```

单文件产物在 `games/my-runner/dist/<游戏名>.html`，双击即玩；工程里带 `shots/`、`production/GATES.md`、`delivery/`。

<a id="start"></a>
## 30 秒上手

装好插件后，直接在 DSH 对话里说（或让 Agent 调工具）：

```text
用小宝游戏引擎做一个 3D 星环飞行游戏，10 关横屏，极光雪原
用 samples/tower-merge/sources 的资料做一个原生 Cocos 塔防，8 关横屏
做一个僵尸围山门的塔防，30 关，手机横屏
```

打开 **「游戏」** 入口 → 星夜工作台后：

- 看不清 / 想改哪里 → 在预览上 **框选**，写一句「把按钮加大一点，颜色更亮」→ 选「AI 直接改」或「发送给 AI 修改」；
- 想听建议 → 打开 **AI 开发引导** →「重新分析」→ 看「现在最值得做的一件事」→ 一键复制给 AI；
- 想发朋友圈 → 录制 8 秒演示 → 看 AI 审片评分与返工建议；
- 每次自检后看 `production/GATES.md`：通过 / 有保留 / 不通过 / 未评估 + 证据来源，一目了然。

完整工作台手册：[docs/PREVIEW.md](docs/PREVIEW.md)；资料工程：[docs/PLAYBOOK.md](docs/PLAYBOOK.md)；Agent 复盘：[docs/AGENT-PLAYBOOK.md](docs/AGENT-PLAYBOOK.md)。

<a id="examples"></a>
## 样例库

### 10 个 `examples/`（全部一句话生成 · `game_check` 通过）

| # | 样例目录 | 一句话需求 | 基因 · 题材 | 关卡·方向 | Bot / 摆烂 | 单文件 | 无头 FPS |
|---|---|---|---|---|---|---|---|
| 01 | [`01-zombie-defense`](examples/01-zombie-defense/) 《僵尸围山门》 | 做一个僵尸围山门的塔防，30 关，手机横屏 | horde · jiangshi | 30 · 横屏 | 30/30 · 0 | 166.3 KB | 60 |
| 02 | [`02-star-survivor`](examples/02-star-survivor/) 《星海幸存者》 | 太空科幻题材的割草生存，24 关，横屏 | survivor · space | 24 · 横屏 | 24/24 · 0 | 130.1 KB | 60 |
| 03 | [`03-hotpot-merge`](examples/03-hotpot-merge/) 《火锅店合成记》 | 厨房餐厅题材的合成塔防，24 关，竖屏 | merge · kitchen | 24 · 竖屏 | 24/24 · 0 | 151.2 KB | 60 |
| 04 | [`04-parking-sort`](examples/04-parking-sort/) 《老小区归位》 | 都市小区停车排序解谜，25 关，竖屏 | sort · city | 25 · 竖屏 | 25/25 · 0 | 138.9 KB | 60 |
| 05 | [`05-deepsea-hook`](examples/05-deepsea-hook/) 《深海打捞》 | 海底钩爪打捞寻宝，24 关，竖屏 | hook · ocean | 24 · 竖屏 | 24/24 · 0 | 129.4 KB | 60 |
| 06 | [`06-streamer-idle`](examples/06-streamer-idle/) 《三十天开播》 | 主播模拟经营的放置游戏，24 关，竖屏 | idle · city | 24 · 竖屏 | 24/24 · 0 | 129.8 KB | 60 |
| 07 | [`07-webgl-runner`](examples/07-webgl-runner/) 《星轨快跑》 | 3D 星轨跑酷，10 关，横屏，赛博朋克 | runner3d · cyber | 10 · 横屏 | 10/10 · 0 | 140.8 KB | 60 |
| 08 | [`08-webgl-ring`](examples/08-webgl-ring/) 《极光穿环》 | 3D 星环飞行，10 关，横屏，极光雪原 | ring3d · aurora | 10 · 横屏 | 10/10 · 0 | 133.5 KB | 60 |
| 09 | [`09-webgl-stack`](examples/09-webgl-stack/) 《樱夜叠高》 | 3D 叠叠高，10 关，横屏，樱夜和风 | stack3d · sakura | 10 · 横屏 | 10/10 · 0 | 130.8 KB | 60 |
| 10 | [`10-steam-brick`](examples/10-steam-brick/) 《齿轮砖阵》 | 弹球打砖块，15 关，竖屏，蒸汽朋克 | brick · steampunk | 15 · 竖屏 | 15/15 · 0 | 134.9 KB | 60 |

每个样例目录内：`dist/<名>.html`（双击即玩）、`shots/`（标题 / 战斗 / 结算）、`production/`（文档包 + 24 门禁）、`delivery/`（本次 run 证据）、`check-report.json`。源头清单：[examples/README.md](examples/README.md)。

### 原生样例 `samples/`

- **Cocos Creator 3.8**：`samples/tower-merge`（8 关 merge，资料工程生成）、`samples/hook-salvage`（6 关 hook，资料工程生成），`examples/cocos/01–06`（6 个 2D 基因的 Cocos 版）。
- **Godot 4.8 / GDScript**：`samples/godot-tower-merge`（横屏 8 关 merge）、`samples/godot-hook-salvage`（竖屏 6 关 hook）——均 `game_check` 通过：bot 8/8、6/6，摆烂 0，真机截图，Web 导出。
- 证据索引：[evidence/v2.4-godot/README.md](evidence/v2.4-godot/README.md) · [evidence/v2.5/README.md](evidence/v2.5/README.md) · [evidence/v2.3/README.md](evidence/v2.3/README.md) · [evidence/v2.2/README.md](evidence/v2.2/README.md)。

<a id="tree"></a>
## 仓库地图

```text
index.js                  Host 入口：11 个模型工具 + /xb-game（DSH Host 插件）
client.js                 DSH 客户端插件：星夜工作台 / 选区 AI 改 / AI 引导 / 视频审片
icon.svg  locale/         v2.6.0 星核小宝品牌 icon + 中英文标题 / 描述
cordis.patch.yml          DSH bundle patch
engine/
  base/js/                Canvas2D App + WebGL2 GL3D / GLApp（零依赖）
  lib/                    forge 编排、genres 基因、themes 题材、spec/update/contract、cocos/godot 构建…
  rules/                  各基因规则 + 逐关 bot 仿真
  studio/                 hub 回环服务、AI 引导 / director / guide、视频审片、intro3d 3D 演示
  tools/                  headless Chrome、audit、bot-batch、visual-test、playtest-pack、regress…
  godot/  cocos/          Godot 字体/模板 / Cocos 运行时支持
examples/                 10 个一句话样例（HTML5 单文件 + 工程）
samples/                  Cocos 3.8 / Godot 4.8 原生样例 + 2 个资料工程样例
evidence/                 v2.2–v2.5 的验收截图、报告与证据索引（约 2 GB）
docs/                     全部文档 + 新图标展示板 + 3D 概念演示封面
skills/                   随包 skill（Agent 作业手册）
release/                  离线安装包（zip / tar.gz + SHA-256）
```

<details>
<summary><b>一个生成的工程里有什么（点开）</b></summary>

```text
design/sources.json         资料索引（原始文件 sha256 + 原文定位 + 提取状态）
design/game-spec.json       结构化规格（纯数据，类型化规则 + 来源）
design/game-spec.md         人读规格（需求 → 来源 → 测试）
design/traceability.json    需求 → 实现文件 → 测试 → 本次运行证据
assets/                     原生 Cocos：场景 / Prefab / 脚本 / 资源
build/web-mobile/index.html Web Mobile 产物（可双击 / 静态服务打开）
shots/                      本次运行截图（标题 / 战斗 / 暂停 / 结算）
production/GATES.md         24 道门禁（通过 / 有保留 / 不通过 / 未评估 / 人工 + 证据）
delivery/runs/<runId>/      本次运行日志、报告、暂存产物、预览
delivery/latest-run.json    最近一次运行
delivery/archive/<runId>/   被替换的旧产物（回退用）
delivery/candidates/        增量更新时与用户手改冲突的候选文件
delivery/generation-manifest.json  生成清单（文件哈希、规格哈希、管理字段、内容快照）
```

工作台运行时数据（gitignore）：`.xiaobao/selections/`（选区）、`.xiaobao/reviews/`（评审）、`.xiaobao/edits/`（AI 改记录）、`.xiaobao/backups/`（改前备份）、`videos/<id>/`（演示视频 + 审片）。

</details>

<a id="docs"></a>
## 文档地图

| 想了解 | 看这里 |
|---|---|
| **怎么选引擎**（JS / Cocos / Godot） | [docs/ENGINE-CHOICE.md](docs/ENGINE-CHOICE.md) |
| **WebGL 3D 直接开发**（渲染器 / GLApp / 3D 基因） | [docs/WEBGL-3D.md](docs/WEBGL-3D.md) |
| **Godot 4.8 原生运行时**（工程结构 / 仿真 / 真机 / Web 导出） | [docs/GODOT.md](docs/GODOT.md) |
| **AI 引导 2.0**（7 步路线 / 6 维体检 / 下一步） | [docs/AI-GUIDE-2.md](docs/AI-GUIDE-2.md) |
| **星夜工作台操作手册**（预览 / 选区 / 视频 / API） | [docs/PREVIEW.md](docs/PREVIEW.md) |
| **界面设计规范**（设计系统 / 组件 / 响应式 / 验收） | [docs/UI-GUIDE.md](docs/UI-GUIDE.md) |
| 资料 → Cocos 施工与验收 | [docs/资料到Cocos游戏_施工与验收方案.md](docs/资料到Cocos游戏_施工与验收方案.md) |
| 原生 Cocos 流水线 / 交付说明 | [docs/NATIVE-PIPELINE.md](docs/NATIVE-PIPELINE.md) · [docs/DELIVERY.md](docs/DELIVERY.md) |
| AI 游戏工作室层 / 24 门禁 | [docs/AI-STUDIO.md](docs/AI-STUDIO.md) |
| 方法论 / Agent 复盘 | [docs/PLAYBOOK.md](docs/PLAYBOOK.md) · [docs/AGENT-PLAYBOOK.md](docs/AGENT-PLAYBOOK.md) |
| 能力地图与路线 / 3D 概念演示 | [docs/AI-GAME-ROADMAP.md](docs/AI-GAME-ROADMAP.md) · [docs/3D-SHOWCASE.md](docs/3D-SHOWCASE.md) |
| 离线 / 不能访问 GitHub | [docs/INSTALL-OFFLINE.md](docs/INSTALL-OFFLINE.md) · [release/README.md](release/README.md) |
| 随包 skill / 更新日志 | [skills/xiaobao-game-engine/SKILL.md](skills/xiaobao-game-engine/SKILL.md) · [CHANGELOG.md](CHANGELOG.md) |

<a id="limits"></a>
## 边界与已知限制（先说清楚）

- **美术 / 音频是程序生成的占位**（几何 PNG / 合成 WAV / WebAudio）：正式素材同名同尺寸替换即可，需用户提供授权。没有外链模型 / 贴图 / 字体素材。
- **不生成联网玩法**；Android / iOS / 鸿蒙平台安装包需在 Cocos Creator 用对应 SDK 构建，本机缺 SDK / 签名 / 真机时按缺口记录，不冒充通过。
- **3D 基因目前只支持 HTML5 / WebGL2**；Cocos / Godot 的 3D 运行时未实现。`brick` 也是 HTML5 only。
- **Godot 4.8**：原生支持 `merge` / `hook`；Web 导出需要 4.8 export templates；工作台自动演示 / 选区节点命中对 Godot 画布为 best-effort；`game_spec update` 支持自研 JS 和 cocos-native（Godot 走 spec → 重新 forge）；独立审计 / 视觉量测 / 策略退化门禁对 Godot 暂时为 unevaluated（详见 docs/GODOT.md §7）。
- **无头 Chrome 的 FPS 是 SwiftShader 软件渲染**，仅做回归对比；不代表真机 GPU。
- **星夜工作台**：视频录制无音频（实时录画面）；`game_ai_edit` 只改源码文本（不改二进制资源 / 规格数值），验收失败必回滚；generic / 旧工程（无 `__game` / `uiInventory`）会降级为区域选择 / 静态录制；Windows / Linux 未实机验证；详见 docs/PREVIEW.md §10。
- **AI 评审需要 DSH 已配置模型**；没有模型时走规则引擎降级（7 步引导仍完整）；模型输出偶有截断/重试逻辑，详见 docs/AI-GUIDE-2.md。
- **DSH 版本**：实测 0.3.0-rc.2（macOS）；更新/更旧版本可能 API 变化。`plugin_manager install_bundle` 的本地目录在 profile 里是 link；移动文件夹会失效。
- **许可证未声明**：仓库目前没有 `LICENSE`，默认保留所有权利；如果你想让别人自由使用 / 修改 / 再分发，建议补一个开源许可证。第三方字体（Noto Sans SC，OFL）见 `engine/godot/fonts/OFL.txt` 与 [docs/LICENSE-ATTRIBUTION.md](docs/LICENSE-ATTRIBUTION.md)。

<a id="changelog"></a>
## 更新摘要

- **v4.0.0**（2026-12-30）· [独立玩法创作](docs/ORIGINAL-GAMES.md)，含规则程序、逐关重放、原文行为测试、模型修复和三款可玩示例。
- **v3.0.0**（2026-12-30）· [自研原生开发](docs/NATIVE-V3.md)，含关卡编辑器、规格编译、增量合并、触控验收和原创折光解谜。
- **v2.6.0**（2026-12-16）· **品牌焕新「星核小宝」** —— 以小宝的照片为原型：卷毛是星云、星环是星夜工作台、掌心的星核是正在诞生的世界。去掉旧手柄，全案重做 icon / BrandMark / 品牌板 / README 头图 / 品牌手册。[品牌板](docs/icon-showcase.png) · [品牌手册](docs/BRAND.md) · [实拍与复盘](evidence/v2.6-brand/README.md)  
  <sub>**星核小宝**：卷毛星云 × 灵感星 × 星环 × 星核 × 条纹毛衣；36×36 透明底 SVG（31.1 KB；DSH 自绘底板）。</sub>
- **v2.5.1** · 初代「手柄 + 星笔」icon（已被 v2.6.0 星核小宝取代，仅留作历史：[旧展示板](evidence/v2.5/icon/README.md)）
- **v2.5**（2026-12-15）· **WebGL 3D 直接开发**（零依赖 WebGL2 渲染器 + `runner3d` / `ring3d` / `stack3d` + `brick` + 4 新题材 → 共 10 基因 / 14 题材）+ **AI 引导 2.0**（7 步路线 / 6 维体检 / 现在最值得做的一件事 / 术语人话）→ [evidence/v2.5/README.md](evidence/v2.5/README.md)
- **v2.4**（2026-12）· **Godot 4.8 / GDScript 原生运行时** + 2 个 Godot 样例 + 工作台可玩 Web 导出 → [docs/GODOT.md](docs/GODOT.md) · [evidence/v2.4-godot/README.md](evidence/v2.4-godot/README.md)
- **v2.3** · **星夜工作台**界面全面升级（深 / 浅主题、自绘菜单、容器查询、功能地图、选区、视频窗口）→ [docs/UI-GUIDE.md](docs/UI-GUIDE.md) · [evidence/v2.3/README.md](evidence/v2.3/README.md)
- **v2.2** · 实时工作台 + `game_preview` / `game_director` / `game_video` / `game_ai_edit` 四个工具 → [docs/PREVIEW.md](docs/PREVIEW.md) · [evidence/v2.2/README.md](evidence/v2.2/README.md)
- **v2.1 / v2.0** · 独立审计、`bot-batch`、视觉清单、真人盲测包、24 门禁与资料工程 → [CHANGELOG.md](CHANGELOG.md)

更早的故事、每次 run 的截图与证据索引都在 [CHANGELOG.md](CHANGELOG.md) 与 [evidence/](evidence/)。

<a id="license"></a>
## License & credits

- **本仓库目前未声明开源许可证**（默认保留所有权利）。如果你希望别人可以自由使用、修改与再分发，建议补充一个 `LICENSE`（例如 MIT / Apache-2.0）；在补充之前，代码默认保留所有权利。
- 第三方字体：**Noto Sans SC**（SIL Open Font License），放在 `engine/godot/fonts/`；见 [docs/LICENSE-ATTRIBUTION.md](docs/LICENSE-ATTRIBUTION.md)。
- 所有示例的截图 / 画面 / 音效默认由本项目**程序生成**；DeepSeek Harness 的商标与软件归其权利人所有。
- 这个插件由 **DeepSeek Harness** 的 Agent 与制作人合力做成；图标「小宝」为原创矢量设计（以用户提供的小宝照片为原型，见 [docs/BRAND.md](docs/BRAND.md)）。

---

<details>
<summary><b>English at a glance</b>（点开）</summary>

**Xiaobao Game Engine** is a [DeepSeek Harness](https://github.com/deepseek-ai) plugin that turns **one sentence or a folder of design materials into a complete, playable, editable and automatically verified game** — with **10 gameplay genres × 14 themes**, **3 targets** (HTML5 default, Cocos Creator 3.8, Godot 4.8), and **24 delivery gates**.

- **HTML5 / JS** (recommended first): offline single-file games (`dist/<name>.html`), Canvas2D + a custom **zero-dependency WebGL2 3D renderer**; original JS programs plus 11 starter genres; real browser smoke test + screenshots; 60 fps in headless Chrome.
- **Cocos Creator 3.8**: native scene/prefab TS project + Web Mobile build (validated for `merge`/`hook`; other 2D genres via bridge); 6 Cocos examples.
- **Godot 4.8 / GDScript**: native project + headless per-level bot simulation + real Godot window screenshots + Web export + workbench preview (`merge`/`hook`).
- **Verification-first**: per-level bot must clear every level while an idle bot must clear none; `game_check` runs data checks, build/single-file checks, browser (or real device) runs, player-flow checks and 24 gates; `audit` independently reconciles evidence.
- **Workbench**: DSH right-side “Starry Studio” — live preview, select-an-area → AI code edit with rollback, 5-role **AI Director 2.0** (7-step roadmap / 6-dimension check-up / the one next thing), video recording + multimodal review.
- **Brand**: **Xiaobao — the Star-Core Spirit**. Curls are a nebula, the orbit is the Starry Studio workbench, the star core in Xiaobao’s paws is a world being born. *Turn one idea into a playable world.* See [docs/BRAND.md](docs/BRAND.md).
- **Install**: DSH → Plugins → Add plugin → paste the absolute path of this repo (or use the [offline zip](release/dsh-xiaobao-game-engine-4.0.0-offline.zip)); or run `node engine/forge.mjs forge --brief "..." --dir ...` directly.
- **Boundaries**: procedural placeholder art/audio; 3D and `brick` are HTML5-only; Godot/Cocos native 3D is roadmap; macOS + DSH 0.3.0-rc.2 tested; license not declared (all rights reserved).

Start here: [`docs/ENGINE-CHOICE.md`](docs/ENGINE-CHOICE.md) · [`docs/WEBGL-3D.md`](docs/WEBGL-3D.md) · [`docs/AI-GUIDE-2.md`](docs/AI-GUIDE-2.md) · [`examples/README.md`](examples/README.md).

</details>
