<p align="center">
  <img src="docs/icon-1024.png" width="112" alt="小宝 — 泰迪狗创作者" />
</p>

<h1 align="center">小宝游戏引擎 · Xiaobao Game Engine</h1>

<p align="center"><b>一句话，或一份资料 → 一款完整可玩、可编辑、可构建、可验收的三引擎游戏。</b></p>

<p align="center">
  <a href="#install"><img alt="DeepSeek Harness plugin" src="https://img.shields.io/badge/DeepSeek%20Harness-plugin-7c6cff?style=flat-square"></a>
  <a href="CHANGELOG.md"><img alt="version" src="https://img.shields.io/badge/version-v2.5.1-ffbd68?style=flat-square"></a>
  <a href="#engines"><img alt="engines" src="https://img.shields.io/badge/engines-HTML5%20%C2%B7%20Cocos%203.8%20%C2%B7%20Godot%204.8-4fa7ff?style=flat-square"></a>
  <a href="#genres"><img alt="genres" src="https://img.shields.io/badge/genres-10%20%C3%97%20themes%2014-5ce1ff?style=flat-square"></a>
  <a href="#quality"><img alt="gates and tools" src="https://img.shields.io/badge/delivery%20gates-24%20%C2%B7%20tools%2011-ffd76a?style=flat-square"></a>
  <a href="#license"><img alt="license" src="https://img.shields.io/badge/license-not%20declared-8b91b4?style=flat-square"></a>
</p>

<p align="center"><sub>DeepSeek Harness（DSH）插件 · 11 个模型工具 · <code>/xb-game</code> 命令 · 随包 skill · 星夜工作台</sub></p>

![小宝游戏引擎 · 一句话，做出一个真正能玩的游戏](docs/readme-hero.png)

> **小宝**是一只泰迪狗 —— 卷毛垂耳、奶白吻部、吐舌笑；双爪握着紫罗兰游戏手柄，耳后别一支金色星笔，右上落着星芒与像素方块。**一手游戏，一手创作**，这就是小宝游戏引擎的吉祥物与品牌符号（[新图标 v2.5.1](docs/icon-showcase.png)）。

**目录** · [它是什么](#what) · [效果画廊](#gallery) · [三引擎](#engines) · [基因 × 题材](#genres) · [星夜工作台](#studio) · [AI 引导 2.0](#guide) · [资料工程](#spec) · [验收与门禁](#quality) · [11 个工具](#tools) · [安装](#install) · [30 秒上手](#start) · [样例库](#examples) · [仓库地图](#tree) · [文档地图](#docs) · [边界](#limits) · [更新摘要](#changelog) · [License](#license)

---

<a id="what"></a>
## 它是什么

**小宝游戏引擎是 [DeepSeek Harness（DSH）](https://github.com/deepseek-ai) 的一个插件，也是一条可以单独运行的游戏生成 + 验收流水线。**

在对话里说一句玩法——比如「做一个 3D 星环飞行游戏，10 关横屏，极光雪原」——或丢来一份策划资料，它会：

1. **选型**：从 10 个玩法基因 × 14 套题材中确定玩法、题材、标题、关卡数、方向与引擎；
2. **生成 + 构建**：写出完整工程并构建可玩产物 —— **HTML5 单文件**（默认）/ **Cocos Creator 3.8** / **Godot 4.8**；
3. **真的玩一遍**：逐关机器人仿真 + 摆烂反例 + 真实无头浏览器（或 Godot 真机窗口）→ 截图 → **24 道交付门禁**；
4. **陪你继续做**：在 DSH 右侧「星夜工作台」里实时预览、框选画面让 AI 直接改、看 5 角色 **AI 开发引导 2.0**、录视频 + 多模态审片。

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
| “看起来能跑”就算完 | **逐关机器人**必须真操作通关；**摆烂不操作必须 0 通关**；还会测「不合成 / 乱点 / 不加速」等退化策略 |
| 说改了一行，不知道影响什么 | 每次操作生成**唯一 runId**；自检/构建写独立暂存目录，成功才发布；旧产物可回退；未评估不冒充通过 |
| 改一次就从头再生 | 资料 → 结构化规格（`game-spec.json` + 追溯矩阵）→ 生成 → **规格增量更新 / 预览差异 / 回滚** |
| 单轮聊天结束 | 星夜工作台：实时预览、**选区 → AI 直接改**（失败回滚）、5 角色评审、**AI 引导 2.0**、录视频 + AI 审片 |
| 一个引擎定死 | 同一份 `content.json`：**先用 HTML5 把玩法做对**，再出 **Cocos Creator 3.8 / Godot 4.8** 原生工程 |

> **它不是什么**：不是通用游戏编辑器、不是美术/音效素材库、不生成联网玩法、不代签 Android/iOS 安装包。默认美术与音频是**程序生成占位**（正式素材同名同尺寸替换即可）；3D 基因目前只走 HTML5 / WebGL2；Godot 原生只覆盖 `merge` / `hook`。先看清[边界](#limits)，再决定要不要用。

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

<a id="engines"></a>
## 三引擎：先用 HTML5 把玩法做对，再出原生工程

`game_plan` / `game_forge` 的 `engine` 可选 **`html`（默认 · 推荐）**、**`cocos`**、**`godot`**。三档共用同一份 `content.json`（关卡、数值、题材、帮助文案）；**首版原型、玩法探索、实时预览、AI 闭环一律先用 HTML5**。

| | HTML5 / JavaScript（默认 · 首推） | Cocos Creator 3.8 | Godot 4.8 / GDScript |
|---|---|---|---|
| **定位** | 玩法原型 + 实时迭代；AI 闭环最完整 | Cocos 生态跨端原生工程 | 开源原生管线 · 轻量 GDScript |
| **交付物** | `dist/<名>.html` 单文件，双击即玩 | 原生工程 + `build/web-mobile/index.html` | 原生工程 + `build/web/index.html` + 真机截图 |
| **构建** | 自写零依赖单文件打包（秒级） | Cocos CLI（3.8.8）构建 | Godot 4.8 加载；Web 导出需 4.8 export templates |
| **规则仿真** | Node 逐关 bot + 摆烂反例 + 多策略批测 | Cocos 运行时内同一份规则逐关仿真 | `tools/godot_sim.gd` headless 逐关 bot + 摆烂反例 |
| **画面验证** | 无头 Chrome 真跑 + 截图 + 视觉清单 | 无头 Chrome（WebGL）启动 / 战斗 / 结算 + 截图 | **Godot 真机窗口**截图（标题 + 战斗）+ 无头 Chrome 跑 Web 导出 |
| **支持基因** | **全部 10 个**（2D + WebGL 3D） | 2D 系列：`cocos-native` 验证 merge / hook，其余 2D 走 `cocos-bridge` | **merge / hook**（2D） |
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
## 10 个玩法基因 × 14 套题材

`game_genres` 可列出全部基因与适配关键词；`game_plan({brief})` 会给出推断依据与 `engineOptions`。

| 基因 | 玩法 | 维度 | 默认方向 / 关卡 | 一句话 |
|---|---|---|---|---|
| `horde` | 自走塔防 | 2D | 横屏 30 | 造屋自动派兵，与来敌在一条战线上对冲；资源滚雪球，法术救场 |
| `merge` | 合成塔防 | 2D | 竖屏 24 | 同级单位两两合成，越合越强，自动攻击来敌守住底线 |
| `sort` | 排序解谜 | 2D | 竖屏 30 | 把队列物件送进有限环道，凑满同色整排清空 —— 顺序就是策略 |
| `survivor` | 割草生存 | 2D | 横屏 24 | 走位躲弹幕、自动攻击、升级选能力，撑过时间 |
| `hook` | 钩爪打捞 | 2D | 竖屏 24 | 摆钩、伸爪、拖回宝物：越重越慢，瞄准与时机 |
| `idle` | 放置经营 | 2D | 竖屏 24 | 自动产资源、升级设备、扩规模，随时回来收菜 |
| `brick` | 弹球打砖块（v2.5 新） | 2D | 竖屏 15 | 挡板角度反弹、清空砖阵；反死球 / 反卡死 / bot 主动打斜线 |
| `runner3d` | 3D 星轨跑酷（v2.5 新） | 3D WebGL2 | 横屏 10 | 三车道冲刺 + 跳跃路障 + 躲星柱 + 金币 + 能量 |
| `ring3d` | 3D 星环飞行（v2.5 新） | 3D WebGL2 | 横屏 10 | 拖动 / 方向键操控星梭穿环心、连击、限时达标 |
| `stack3d` | 3D 叠叠高（v2.5 新） | 3D WebGL2 | 横屏 10 | 等方块摆到塔顶正中时放下；完美不缩边、连击加分 |

**14 套题材**：`jiangshi` 中式僵尸 · `space` 太空科幻 · `forest` 森林动物 · `city` 都市夜景 · `ocean` 海底打捞 · `kitchen` 厨房餐厅 · `cyber` 赛博朋克 · `wuxia` 武侠三国 · `candy` 糖果童话 · `wasteland` 末日废土 · `ink` 水墨山河（新）· `sakura` 樱夜和风（新）· `steampunk` 蒸汽朋克（新）· `aurora` 极光雪原（新）。

- 基因与关卡数可覆盖 6–60 关（按描述里的数字），方向（横 / 竖屏）自动识别，也可显式指定。
- **3D 基因与 `brick` 目前只支持 HTML5**；其余 2D 基因支持 Cocos / Godot 的范围见[三引擎](#engines)。
- 想看具体每款的截图和验收数据 → [样例库](#examples)；想加自己的玩法 / 题材 → `engine/lib/genres.mjs` / `engine/lib/themes.mjs`。

<a id="studio"></a>
## 星夜工作台：在 DSH 右侧栏里，把游戏做出来

`client.js` 注册的 DSH 客户端插件。**不是静态截图**：预览、选区、AI 改、引导、视频都连到同一个回环 hub（`127.0.0.1`），直接在对话旁边工作。

![v2.3 星夜工作台：实时预览 + 多智能体开发引导](evidence/v2.3/screenshots/01-preview-and-director-wide.jpg)

| ① 实时预览 | ② 选区 → AI 直接改 |
|---|---|
| 源码直出 / Cocos 构建产物 / Godot Web 导出；自动演示、FPS 状态栏、源码或构建变化自动刷新；`⌥⌘↩` 全屏大画面 | 点选按钮或拖拽框选任意区域 → 从实时画面裁剪截图 → 写一句要求 → 「放入输入框」「发送给 AI 修改」或 **AI 直接改**：构建模型精确 find/replace → 完整验收 → 失败自动回滚 |
| ![实时预览与分屏](evidence/v2.3/screenshots/02-preview-and-director-split.jpg) | ![选区卡片](evidence/v2.3/screenshots/05-selection-sheet.jpg) |
| **③ 视频 + AI 审片** | **④ 浅色主题** |
| 录 5–12 秒真实游戏画面 → MP4 / GIF / 海报 / 3×2 分镜；多模态模型看画面 + 验收数据，给评分、返工结论、问题与建议 | 深 / 浅双主题；容器查询自适应分屏 / 全屏 / 窄栏；自绘工程下拉、录制菜单、提示气泡、选区卡片、视频窗口、引导 Hero |
| ![视频与 AI 审片](evidence/v2.3/screenshots/09-video-review-details.jpg) | ![浅色主题](evidence/v2.3/screenshots/13-light-theme.jpg) |

- **品牌焕新（v2.5.1）**：插件图标、插件详情、工作台 `BrandMark` 都换成「泰迪狗创作者小宝」——工作台两个面板头、加载态、顶栏入口同步。实拍：[evidence/v2.5/icon/README.md](evidence/v2.5/icon/README.md)。
- **功能地图**：一张卡看 6 大能力 + 快捷键（[截图](evidence/v2.3/screenshots/03-feature-map.jpg)）；**工程切换**：可切换本工作区所有游戏工程；状态栏显示方向 / 分辨率 / FPS / 构建状态。
- **可测**：`game_preview` 支持 `status / projects / select_project / last_selection / capture`；视频、评审、选区数据落在 `.xiaobao/`（gitignore）与 `videos/`。
- **详细操作 + API + 安全边界**：[docs/PREVIEW.md](docs/PREVIEW.md)；界面规范：[docs/UI-GUIDE.md](docs/UI-GUIDE.md)。

<a id="guide"></a>
## AI 引导 2.0：不只说哪不好，还告诉你「现在先做什么」

`game_director` 会拉 5 个角色（关卡与玩法 / 系统与数值 / 玩家体验 / 美术与 UI / QA 与风险）并行评审，再由制作人综合成 3–5 个带证据、步骤、风险、可直接发给 AI 的方案。v2.5 把结论变成新人也能照着走的向导：

- **7 步开发路线**：想清楚要做啥 → 做出能玩的第一版 → 做够关卡 → 打磨手感与画面 → 让新玩家一学就会 → 试玩修问题 → 上线准备；标出 **「你现在在这里」**。
- **6 维全流程体检**：能玩吗 / 内容够吗 / 会报错吗 / 新玩家看得懂吗 / 第一眼好看吗 / 离发布还差什么 —— 每项「好 / 还行 / 要补 / 没验」+ 大白话解释。
- **现在最值得做的一件事**：为什么先做它 / 2–3 步怎么做 / 做完怎么算成了 / 大概多久 / 一键复制给 AI。
- **方案卡说人话**：`plain`（大白话）/ `whatYouGet`（做完能得到什么）/ `time`（大概多久）/ `doneWhen`（做完怎么检查）；提示词要求黑话必须括号解释；模型不可用时**规则引擎降级也给完整引导**。
- 触发时机：工具完成、源码 / 构建变化、快改、录视频后自动评审；也可在面板输入关注点「重新分析」。

<table>
  <tr>
    <td align="center" width="50%"><img src="evidence/v2.5/shots/09b-guide-v25-panel.png" width="360" alt="AI 引导 2.0：7 步路线 + 6 维体检"><br><sub>7 步路线「你现在在这里」+ 5 角色评审结论</sub></td>
    <td align="center" width="50%"><img src="evidence/v2.5/shots/11b-guide-v25-nextstep-panel.png" width="360" alt="AI 引导 2.0：现在最值得做的一件事"><br><sub>「现在最值得做的一件事」+ 三档下一步方案</sub></td>
  </tr>
</table>

详解：[docs/AI-GUIDE-2.md](docs/AI-GUIDE-2.md) · 验收记录：[evidence/v2.5/README.md](evidence/v2.5/README.md) （含 09–15 号 UI 实拍与下拉 / 复制交互）。

<a id="spec"></a>
## 资料 → 规格 → 工程 → 增量更新

不是只接受一句话：**已经有一份策划 / 规则 / 关卡表 / 参考图？** 走「资料工程」流程，产物可追溯，可增量更新。

1. **导入资料**（`game_spec action=import`）：`md` / `txt` / `json` / `csv` / 图片；`docx` / `pdf` / `xlsx` 需旁车 `.extracted.json`。生成 `design/sources.json`：原始文件 sha256、原文定位、提取状态。
2. **生成结构化规格**（`action=build`）：`design/game-spec.json`、人读 `game-spec.md`、`traceability.json`（需求 → 实现 → 测试 → 本次运行证据）。
3. **生成工程**：`action=update` / `game_forge({spec})` 把规格落到工程；验证 `validate`，差异 `preview`。
4. **增量更新**：改 `game-spec.json` 后 `action=update` 字段级合并、保留手改，冲突进 `delivery/candidates/`；`preview` 先看差异；旧产物归档可 `restore`。

| 资料工程样例 | 资料 | 玩法 / 方向 | 验收结果 |
|---|---|---|---|
| [`samples/tower-merge`](samples/tower-merge/) 合成塔防·山门阵 | 简介 / 规则 / 关卡 CSV / 参考图 / DOCX / XLSX / PDF / JSON | merge · 横屏 1280×720 · 8 关；合成范围 ×1.12、相邻 +8% | Node 8/8、运行时 8/8、摆烂 0/8、玩家流程 8/8；门禁仅 G20 人工 |
| [`samples/hook-salvage`](samples/hook-salvage/) 深海钩爪·打捞队 | 含扫描件 PDF 的多格式资料 | hook · 竖屏 720×1280 · 6 关；重量 / 体力 / 限时 | Node 6/6、运行时 6/6、摆烂 0/6、玩家流程 8/8 |

**资料工程的完整链路**：`design/` → `assets/` → `build/web-mobile/` → `shots/` → `production/GATES.md` → `delivery/runs/<runId>/`。施工与验收方案见 [docs/资料到Cocos游戏_施工与验收方案.md](docs/资料到Cocos游戏_施工与验收方案.md)、[docs/NATIVE-PIPELINE.md](docs/NATIVE-PIPELINE.md)、[docs/AI-STUDIO.md](docs/AI-STUDIO.md)。

<a id="quality"></a>
## 验收与 24 道门禁：不认旧账

**核心原则：每次运行都有唯一 `runId`；本次的构建 / 自检在独立暂存目录里做，成功才发布；旧产物归档可回退；未评估就写未评估，不冒充通过。**

- **数据 / 规格**：`game-spec.json` 校验（版本、字段类型、跨表引用、关卡 id 连续、数值有限、需求 → 来源 → 测试闭环）。
- **规则 / 关卡**：Node 逐关机器人仿真（多种子）+ **摆烂反例**（不操作必须 0 通关）；Cocos 运行时内同一份规则再跑一遍；Godot 用 `tools/godot_sim.gd` 跑同一内容。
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
| `game_genres` | 列出玩法基因、引擎、适配关键词与支持关系 |
| `game_plan` | 一句话 → 题材 / 基因 / 标题 / 关卡数 / 方向 / 运行时 + `engineOptions`（推荐 html） / `engineGenreSupport`（不落盘） |
| `game_forge` | 一句话或 spec → 完整工程 + 构建 + 自检；`engine: html \| cocos \| godot`，`runtime: cocos-native \| cocos-bridge \| godot-gdscript` |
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

**要求**：DeepSeek Harness 桌面版 / Web 版，实测 **0.3.0-rc.2**（建议同版本或更新）；macOS 实机验证，Windows / Linux 未实机验证；可选 Google Chrome（浏览器自检 / 截图）；Godot / Cocos 仅在生成对应原生工程时需要。

```bash
git clone https://github.com/xiaobao0818/dsh-game.git
# 记住仓库目录的绝对路径，例如 /Users/you/dsh-game
```

然后：

1. 打开 DSH → 左侧 **插件** → 右上 **「+ 添加插件」**。
2. 把仓库文件夹的**绝对路径**粘进去 → **安装**（支持本地目录路径；不是只复制文件）。
3. 在「已安装插件」里开启 **启用 小宝游戏引擎**，按 **⌘R / Ctrl+R** 重载；必要时完全退出 DSH 重开。
4. 验证：顶栏出现 **「游戏」** 入口；插件详情是 v2.5.1 + 泰迪狗图标；对话里说一句：
   > 用小宝游戏引擎做一个 3D 星轨跑酷游戏，10 关横屏，赛博朋克
5. 或让 Agent 代装：

```text
plugin_manager { action: "install_bundle", target: "<绝对路径>/dsh-game" }
```

> ⚠️ DSH 用 `link:` 指向本地目录（不是复制）。**装完不要删除 / 移动 / 改名仓库文件夹**。  
> 从 GitHub 下载 zip 解压也可以：解压到固定位置（如 `~/dsh-plugins/dsh-game`），用同一套「添加插件 → 粘贴绝对路径」。  
> 已经装过旧版：先在「已安装插件」卸载旧同名插件，再装新版（否则提示 `already-installed`）。

### 方式 B · 不能访问 GitHub？用离线安装包

[`release/dsh-xiaobao-game-engine-2.5.1-offline.zip`](release/dsh-xiaobao-game-engine-2.5.1-offline.zip)（17 MB，解压约 21 MB；[tar.gz](release/dsh-xiaobao-game-engine-2.5.1-offline.tar.gz)）—— 解压 → 添加插件 → 粘贴 `dsh-xiaobao-game-engine/` 文件夹绝对路径 → 安装 → 启用 → 刷新。无第三方依赖，运行时不访问 GitHub。
完整步骤 / 常见问题 / 校验：[docs/INSTALL-OFFLINE.md](docs/INSTALL-OFFLINE.md) · 校验和：[release/SHA256SUMS.txt](release/SHA256SUMS.txt) · 发布目录：[release/README.md](release/README.md)。

### 方式 C · 不用 DSH，直接 CLI

只需要 **Node.js**（本机实测 v26.4；无第三方依赖），在仓库根目录：

```bash
# 一句话 → 默认 HTML5 单文件（推荐先做原型）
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
icon.svg  locale/         v2.5.1 新图标 + 中英文标题 / 描述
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
release/                  离线安装包（17 MB zip / tar.gz + SHA-256）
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
- **Godot 4.8**：原生支持 `merge` / `hook`；Web 导出需要 4.8 export templates；工作台自动演示 / 选区节点命中对 Godot 画布为 best-effort；`game_spec update` 仍仅 cocos-native（Godot 走 spec → 重新 forge）；独立审计 / 视觉量测 / 策略退化门禁对 Godot 暂时为 unevaluated（详见 docs/GODOT.md §7）。
- **无头 Chrome 的 FPS 是 SwiftShader 软件渲染**，仅做回归对比；不代表真机 GPU。
- **星夜工作台**：视频录制无音频（实时录画面）；`game_ai_edit` 只改源码文本（不改二进制资源 / 规格数值），验收失败必回滚；generic / 旧工程（无 `__game` / `uiInventory`）会降级为区域选择 / 静态录制；Windows / Linux 未实机验证；详见 docs/PREVIEW.md §10。
- **AI 评审需要 DSH 已配置模型**；没有模型时走规则引擎降级（7 步引导仍完整）；模型输出偶有截断/重试逻辑，详见 docs/AI-GUIDE-2.md。
- **DSH 版本**：实测 0.3.0-rc.2（macOS）；更新/更旧版本可能 API 变化。`plugin_manager install_bundle` 的本地目录在 profile 里是 link；移动文件夹会失效。
- **许可证未声明**：仓库目前没有 `LICENSE`，默认保留所有权利；如果你想让别人自由使用 / 修改 / 再分发，建议补一个开源许可证。第三方字体（Noto Sans SC，OFL）见 `engine/godot/fonts/OFL.txt` 与 [docs/LICENSE-ATTRIBUTION.md](docs/LICENSE-ATTRIBUTION.md)。

<a id="changelog"></a>
## 更新摘要

- **v2.5.1**（2026-12-16）· 新插件图标「**泰迪狗创作者小宝**」+ 工作台 BrandMark 同稿焕新。[展示板](docs/icon-showcase.png) · [实拍与复盘](evidence/v2.5/icon/README.md)  
  ![icon showcase](docs/icon-showcase.png)  
  <sub>暖杏卷毛泰迪狗 × 紫罗兰游戏手柄 × 耳后金色星笔 × 四角金星与像素方块；36×36 透明底 SVG（18.8 KB；DSH 自绘底板）。</sub>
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
- 这个插件由 **DeepSeek Harness** 的 Agent 与制作人合力做成；图标「泰迪狗创作者小宝」为原创矢量设计。

---

<details>
<summary><b>English at a glance</b>（点开）</summary>

**Xiaobao Game Engine** is a [DeepSeek Harness](https://github.com/deepseek-ai) plugin that turns **one sentence or a folder of design materials into a complete, playable, editable and automatically verified game** — with **10 gameplay genres × 14 themes**, **3 targets** (HTML5 default, Cocos Creator 3.8, Godot 4.8), and **24 delivery gates**.

- **HTML5 / JS** (recommended first): zero-dependency single-file games (`dist/<name>.html`), Canvas2D + a custom **zero-dependency WebGL2 3D renderer**; all 10 genres; real browser smoke test + screenshots; 60 fps in headless Chrome.
- **Cocos Creator 3.8**: native scene/prefab TS project + Web Mobile build (validated for `merge`/`hook`; other 2D genres via bridge); 6 Cocos examples.
- **Godot 4.8 / GDScript**: native project + headless per-level bot simulation + real Godot window screenshots + Web export + workbench preview (`merge`/`hook`).
- **Verification-first**: per-level bot must clear every level while an idle bot must clear none; `game_check` runs data checks, build/single-file checks, browser (or real device) runs, player-flow checks and 24 gates; `audit` independently reconciles evidence.
- **Workbench**: DSH right-side “Starry Studio” — live preview, select-an-area → AI code edit with rollback, 5-role **AI Director 2.0** (7-step roadmap / 6-dimension check-up / the one next thing), video recording + multimodal review.
- **Install**: DSH → Plugins → Add plugin → paste the absolute path of this repo (or use the 17 MB [offline zip](release/dsh-xiaobao-game-engine-2.5.1-offline.zip)); or run `node engine/forge.mjs forge --brief "..." --dir ...` directly.
- **Boundaries**: procedural placeholder art/audio; 3D and `brick` are HTML5-only; Godot/Cocos native 3D is roadmap; macOS + DSH 0.3.0-rc.2 tested; license not declared (all rights reserved).

Start here: [`docs/ENGINE-CHOICE.md`](docs/ENGINE-CHOICE.md) · [`docs/WEBGL-3D.md`](docs/WEBGL-3D.md) · [`docs/AI-GUIDE-2.md`](docs/AI-GUIDE-2.md) · [`examples/README.md`](examples/README.md).

</details>
