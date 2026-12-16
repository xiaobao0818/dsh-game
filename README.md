# 小宝游戏引擎 · Xiaobao Game Engine

> **一句话或一份资料 → 一款完整可玩、可编辑、可构建、可验收的三引擎游戏。**
> **v2.5.1 新图标：泰迪狗创作者小宝** —— 卷毛垂耳泰迪狗 × 紫罗兰游戏手柄 × 耳后金色星笔 × 星芒与像素方块；插件图标与工作台 BrandMark 一起焕新（[icon-showcase](docs/icon-showcase.png)）。
> **v2.5 新：WebGL 3D 直接开发 + AI 引导 2.0** —— 真 3D 星轨跑酷 / 星环飞行 / 叠叠高，2D 弹球打砖块，4 套新题材；AI 引导变成「7 步路线 → 全流程体检 → 现在就做这一件事」的新手向导（规则引擎降级也给完整引导）。
> **三引擎可选**：**HTML5 / JavaScript 单文件**（默认 · 首推首版原型与实时预览）、**Cocos Creator 3.8 原生工程**（场景 / Prefab / 组件 / 序列化属性）、**Godot 4.8 / GDScript 原生工程**（逐关仿真 + 真机截图 + Web 导出 + 工作台实测可玩；原生支持 merge / hook）。
> 自带验收：逐关机器人仿真（bot 全通关 + 摆烂反例）→ 引擎构建/加载 → 真机或浏览器截图 → 24 道交付门禁。**选型建议见 [docs/ENGINE-CHOICE.md](docs/ENGINE-CHOICE.md)。**

这是 [DeepSeek Harness](https://github.com/deepseek-ai) 的插件（bundle），中文名 **小宝游戏引擎**：注册 **11 个模型工具**、`/xb-game` 命令、一个随包 skill，以及 **v2.3「星夜工作台」右侧栏实时游戏工作台**（`client.js`）。

## 插件介绍：3D 概念演示《星陨之门》（实时 WebGL）

![星陨之门 · 3D 概念演示主视觉](docs/preview3d.zh.webp)

> DSH 插件页「小宝游戏引擎 → 介绍」在 v2.3.1 升级为一场**可直接操作的 3D 概念演示**：实时 WebGL 渲染《星陨之门 · 永夜回响》+ 四道制作阶段（白模 / 线框 / 灯光 / 成片，右侧面板一键切换）+ 六道 3D 制作工序卡片（概念 → 白模 → 线框 → 灯光 → 成片 → 交付）。标题旁「▶ 3D 实机演示」可一键跳到演示；移动鼠标有镜头视差。**全部像素由代码生成**——Three.js + 自定义 GLSL + 程序化 Canvas 天空 + 实时镜面海反射 + Bloom / GodRays / ACES；没有预渲染视频、外链素材或模型文件。源码：[`engine/studio/intro3d/`](engine/studio/intro3d/)；说明：[`docs/3D-SHOWCASE.md`](docs/3D-SHOWCASE.md)。
> 详情文档仍只有一行图片：[`docs/DETAIL.zh.md`](docs/DETAIL.zh.md) / [`docs/DETAIL.en.md`](docs/DETAIL.en.md)（`docs/preview3d.{zh,en}.webp`，1280×720）。完整操作手册见 [`docs/PREVIEW.md`](docs/PREVIEW.md)。3D 演示为介绍用概念视觉；引擎实际产出 **HTML5 / Cocos Creator 3.8 / Godot 4.8** 三档游戏（推荐先用 JS 原型）。

- **三引擎（v2.4）**：`game_plan` 返回 `engineOptions` + `recommendedEngine: "html"`；`engine: html | cocos | godot`。三档共用同一份 `content.json` 与设计 token。Godot 原生支持 **merge / hook**（与 cocos-native 对齐），其它基因请先用 HTML5。
- **资料工作流**：导入资料 → 结构化规格（`game-spec.json`）→ 原生 Cocos / Godot 生成 → 构建/游玩验收 → 用改过的规格增量更新。
- **原生 Cocos**：真实场景层级（Canvas/GameRoot/WorldRoot/UIRoot/7 个屏幕节点）、Unit/Enemy/Pickup/PopText 四个 Prefab（节点池复用）、可在 Inspector 改的序列化字段（颜色、timeScale、Prefab 引用）、资源 PNG/WAV + 稳定 uuid。
- **规则与视图分离**：规则层是纯逻辑 TS（无 `cc` 依赖），既能被 Cocos 组件驱动，也能在 Node 里跑逐关仿真；视图用 Cocos 原生 Graphics/Sprite/Label/Prefab 渲染。
- **验收不认旧账**：每次运行有唯一 `runId`，构建/自检都写本次独立暂存目录，成功才发布；旧产物归档可回退；`--no-browser` 记为**未评估**而不是通过。
- **独立审查 + 量化试玩**（v2.1）：`audit` 不信任生成器报告、独立对账；`bot-batch` 用多策略跑出「不合成/乱点/不加速也能通关」的退化问题；`visual` 清单检查越界/裁切/压盖/对比度；`playtest-pack` 生成真人盲测包。见 [AGENT-PLAYBOOK](docs/AGENT-PLAYBOOK.md)。
- **实时工作台**（v2.3「星夜工作台」界面全面升级，见 [docs/PREVIEW.md](docs/PREVIEW.md)；设计规范见 [docs/UI-GUIDE.md](docs/UI-GUIDE.md)）：
  - **界面**：自建「星夜工作台」设计系统（深空靛蓝 + 星云光晕 + 玻璃卡片 + 暖金点缀；深/浅双主题）；容器查询自适应分屏/全屏/窄栏；新 BrandMark 与插件图标；功能地图（6 大能力 + 快捷键）；自绘工程下拉、录制菜单、提示气泡；选区卡片/视频窗口/引导 Hero 全量重做；
  - **实时预览**：右侧栏里看当前游戏（HTML 源码直出 / Cocos 构建产物），自动演示、状态栏 FPS、源码/构建变化自动刷新、`⌥⌘↩` 全屏大画面；
  - **选区 → AI 修改**：点选按钮/元素或拖拽框选任意区域，从实时画面裁剪截图，写一句要求即可「放入输入框」「发送给 AI 修改」或「**AI 直接改**」（构建模型精确改源码 → 完整验收 → 失败自动回滚）；
  - **AI 开发引导 2.0（v2.5）**：5 个智能体并行评审 + 制作人综合 → 3–5 个带证据/步骤/风险/可直接执行 prompt 的方案（每个方案还有大白话 `plain` / 做完能得到什么 / 大概多久 / 做完怎么检查）；结果新增 `review.guide`：**7 步开发路线「你现在在这里」→ 6 维全流程大白话体检 → 现在最值得做的一件事 → 术语人话词典**；规则引擎降级也给完整引导；工具完成、源码/构建变化、快改、录视频后**自动评审**；
  - **视频与 AI 审片**：录制 5–12 秒真实游戏画面 → MP4/GIF/海报/3×2 分镜；多模态模型看画面+验收数据给评分/返工结论/问题/建议。

![v2.3 星夜工作台：全屏预览 + 多智能体开发引导](evidence/v2.3/screenshots/01-preview-and-director-wide.jpg)

| 功能地图（6 大能力 + 快捷键） | 选区卡片 → AI 直接改 | 视频 + AI 审片（评分 / 问题 / 建议） |
|---|---|---|
| ![功能地图](evidence/v2.3/screenshots/03-feature-map.jpg) | ![选区卡片](evidence/v2.3/screenshots/05-selection-sheet.jpg) | ![视频与 AI 审片](evidence/v2.3/screenshots/09-video-review-details.jpg) |

| 普通分屏（窄栏 + 功能速览卡） | 角色意见（findings + 提案） | 浅色主题 |
|---|---|---|
| ![分屏](evidence/v2.3/screenshots/02-preview-and-director-split.jpg) | ![角色意见](evidence/v2.3/screenshots/11-role-opinions.jpg) | ![浅色主题](evidence/v2.3/screenshots/13-light-theme.jpg) |

> v2.3 全部界面截图与验收记录：[`evidence/v2.3/`](evidence/v2.3/README.md)；设计 token / 组件 / 响应式 / 无障碍约定：[`docs/UI-GUIDE.md`](docs/UI-GUIDE.md)。

![合成塔防 · 标题](samples/tower-merge/shots/cocos-title.png)
![合成塔防 · 战斗](samples/tower-merge/shots/cocos-play.png)
![深海钩爪 · 战斗](samples/hook-salvage/shots/cocos-play.png)

## v2.5.1 新图标：泰迪狗创作者小宝

![icon showcase](docs/icon-showcase.png)

> 小宝是一只**泰迪狗**：云朵般的卷毛、垂耳、奶白吻部、黑亮圆眼与吐舌笑。它双爪握着紫罗兰游戏手柄（青十字键、金/粉/紫按钮、中央星键、金色「▶」铭牌），耳后别着金色星笔，右上落着四角金星与紫/青像素方块 —— 一眼是**游戏**，再看是**创作**。

- **文件**：`icon.svg`（36×36 viewBox、透明底、纯本地渐变/图形、无文字/脚本/外链、18.8 KB；DSH Plugin Manager 自绘圆角底板）；`docs/icon-showcase.png`（设计展示板）、`docs/icon-1024.png`（透明 PNG）。
- **BrandMark 同稿**：`client.js` 的 `BrandMark` 换成同一只泰迪狗（data URI SVG），`.xb-brandmark` 底板改为深空靛蓝；工作台「游戏预览 / AI 开发引导」面板头与顶栏入口一起焕新。
- **DSH 实拍验收**：插件详情页、插件列表行（30px）、工作台 BrandMark 均已用 CUA 实拍确认；深/浅底 × 80/56/40/30/24/20px 预览见 `docs/icon-showcase.png`。证据：[`evidence/v2.5/icon/README.md`](evidence/v2.5/icon/README.md)。

## v2.5 新：WebGL 3D 直接开发 + AI 引导 2.0

### 3D 直接开发（HTML5 / WebGL2，零依赖）
- **零依赖 WebGL2 渲染器** `engine/base/js/gl3d.js`：透视相机、平行光 + 环境光 + 雾、1024² 实时阴影（4-tap PCF 半影）、渐变天空 + 太阳辉光、加色点粒子（星尘/光晕/拖尾）、程序化几何（box / cylinder / cone / sphere / torus / octa）；静态世界合并成 1 个 draw call。无 Three.js、无模型/贴图/外链，单文件仍零外部请求。
- **`GLApp` 3D 壳层** `engine/base/js/glapp.js`：独立 WebGL2 画布先渲染 3D → `drawImage` 到主 Canvas2D → 再叠 2D 标题 / HUD / 暂停 / 结算。完整复用 App 的存档、输入、音频、按钮命中、`window.__game`；**game_check / bot / 预览 / 视频 / 选区修改整条链路可复用**。
- **3 个 3D 基因（各 10 关）**：
  - `runner3d` **3D 星轨跑酷**：三车道高速冲刺 + 跳跃路障 + 躲星柱 + 金币 + 能量；`← →` 变道、`↑/空格` 跳；带金框拱门、灯柱、远山、终点光环、拖尾与阴影。
  - `ring3d` **3D 星环飞行**：拖动 / 方向键操控星梭，穿环心得分、连击、时限内达成目标；大行星 + 行星环 + 浮空水晶 + 发光 torus 星环。
  - `stack3d` **3D 叠叠高**：等方块摆到塔顶正中时放下；完美不缩边、连击加分，放歪缩边，太偏掉落；镜头随塔高拉远。
- **2D 新基因** `brick` **弹球打砖块**（竖屏 15 关；挡板角度反弹 / 反死球 / 反卡死 / bot 主动打斜线），以及 **4 套新题材**：`ink` 水墨山河、`sakura` 樱夜和风、`steampunk` 蒸汽朋克、`aurora` 极光雪原（共 **14 套题材**、**10 个基因**：7 个 2D + 3 个 3D）。
- **实测（examples/07–10）**：`game_check` 全部 pass；bot 10/10、10/10、10/10、15/15；摆烂 0；无头 Chrome 60fps（3D 阴影开启）；单文件 ~130–150KB。`node engine/forge.mjs genres` 可见 `dimension/renderer/htmlOnly`；`game_plan` 返回 `dimension: "3d" | "2d"`、`renderer`。
- **边界**：3D 基因目前**仅 HTML5/WebGL2**（Cocos/Godot 3D 运行时在路线图；非 html 引擎会返回 `E_ENGINE_GENRE` 并说明）。详解：[docs/WEBGL-3D.md](docs/WEBGL-3D.md)。

### AI 引导 2.0（面向第一次做游戏的人）
- 评审结果新增 `review.guide`：**7 步开发路线**（想清楚 → 做出能玩的第一版 → 做够关卡 → 打磨画面 → 新手引导 → 试玩修问题 → 上线准备）「你现在在这里」、**6 维全流程体检**（能玩吗 / 内容够吗 / 会报错吗 / 新玩家看得懂吗 / 第一眼好看吗 / 离发布还差什么，全部好/还行/要补/没验 + 大白话解释）、**现在最值得做的一件事**（为什么先做它 / 2–3 步怎么做 / 做完怎么算成了 / 大概多久 / 一键复制给 AI）、**术语翻译成人话**。
- 方案卡新增 `plain`（大白话）/ `whatYouGet`（做完能得到什么）/ `time`（大概多久）/ `doneWhen`（做完怎么检查）；5 个角色与制作人的提示词都要求「说人话，黑话要括号解释」；`buildGuide` 是纯确定性函数，**规则引擎降级也有完整通俗引导**（`heuristicReview` 一并重写为新人语气）。
- 详解：[docs/AI-GUIDE-2.md](docs/AI-GUIDE-2.md)；UI 实拍与记录：[evidence/v2.5/README.md](evidence/v2.5/README.md)。

![AI 引导 2.0 · 7 步路线 / 你现在在这里 / 6 维体检](evidence/v2.5/shots/09b-guide-v25-panel.png)

![AI 引导 2.0 · 现在最值得做的一件事](evidence/v2.5/shots/11b-guide-v25-nextstep-panel.png)

| 3D 星轨跑酷（runner3d） | 3D 星环飞行（ring3d） |
|---|---|
| ![星轨快跑](evidence/v2.5/shots/02-runner-play.png) | ![极光穿环](evidence/v2.5/shots/04-ring-play.png) |
| **3D 叠叠高（stack3d）** | **弹球打砖块（brick · 2D）** |
| ![樱夜叠高](evidence/v2.5/shots/06-stack-play.png) | ![齿轮砖阵](evidence/v2.5/shots/08-brick-play.png) |

> 4 个新样例：`examples/07-webgl-runner`《星轨快跑》/ `examples/08-webgl-ring`《极光穿环》/ `examples/09-webgl-stack`《樱夜叠高》/ `examples/10-steam-brick`《齿轮砖阵》。全部 `game_check` 通过，bot 全通关、摆烂 0，浏览器截图与真实 FPS 均通过。

## v2.4 新：Godot 4.8 / GDScript 原生运行时

- **真原生工程**：`project.godot` + `main.tscn` + `scripts/rules/*.gd` + `scripts/views/*.gd` + `content.json`（同源）+ `export_presets.cfg`；Godot 4.8 编辑器直接打开/运行/导出。
- **完整验收链**：headless 加载（GDScript 解析）→ **逐关机器人仿真**（`tools/godot_sim.gd`，bot 全通关 + 摆烂 0 通关）→ **Godot 真机截图**（标题 + 战斗）→ **Web 导出**（`build/web/`，thread_support=false，无需 COOP/COEP）→ `godot-check.json` → 24 门禁。
- **工作台实测可玩**：`engine=godot` 工程进「星夜工作台」工程下拉（Godot 徽章），预览 iframe 加载 Godot Web 构建；点「开始游戏」进入第 1 关实时游玩。证据：[`evidence/v2.4-godot/`](evidence/v2.4-godot/README.md)。
- **中文 Web 渲染**：内嵌 Noto Sans SC（OFL），修复 Godot Web 无系统字体导致的方块字；Godot 版为独立 `_draw` 重画（渐变/柔光/粒子/飘字），运行时合成音效与循环主题。
- **两个 Godot 样例**：[`samples/godot-tower-merge`](samples/godot-tower-merge/)（横屏 8 关 merge）、[`samples/godot-hook-salvage`](samples/godot-hook-salvage/)（竖屏 6 关 hook）——均 `game_check` 通过（bot 8/8、6/6；摆烂 0；真机截图；Web 导出）。
- 详细文档：[docs/GODOT.md](docs/GODOT.md)；选型：[docs/ENGINE-CHOICE.md](docs/ENGINE-CHOICE.md)；AI 能力地图：[docs/AI-GAME-ROADMAP.md](docs/AI-GAME-ROADMAP.md)。

![Godot 4.8 · 糖果森林合成记 · 标题](samples/godot-tower-merge/shots/godot-title.png)
![Godot 4.8 · 糖果森林合成记 · 战斗](samples/godot-tower-merge/shots/godot-play.png)
![Godot 4.8 · 珊瑚海打捞记 · 战斗](samples/godot-hook-salvage/shots/godot-play.png)

| 星夜工作台里运行 Godot Web 预览 | 点「开始游戏」→ 第 1 关实时游玩 |
|---|---|
| ![工作台 · Godot Web 标题](evidence/v2.4-godot/03-workbench-godot-web-title.jpg) | ![工作台 · Godot Web 战斗](evidence/v2.4-godot/04-workbench-godot-web-play.jpg) |

## 两个验收样例（由本仓库自建资料生成）

| 样例 | 资料 | 玩法 | 方向 | 关卡 | 关键新规则 | 验收结果 |
|---|---|---|---|---|---|---|
| [合成塔防·山门阵](samples/tower-merge/) | `samples/tower-merge/sources/`（简介/规则/关卡 CSV/参考图/DOCX/XLSX/PDF/JSON） | 合成塔防 | 横屏 1280×720 | 8 | 合成后范围按等级 ×1.12 累乘；上下左右相邻 +8%，最多 3 层；源单位被合成/出售时增益回收；等级上限 6 | Node 8/8、运行时 8/8、摆烂 0/8、玩家流程 8/8、交付门禁仅 G20 人工 |
| [深海钩爪·打捞队](samples/hook-salvage/) | `samples/hook-salvage/sources/`（含扫描件 PDF） | 钩爪打捞 | 竖屏 720×1280 | 6 | 重量越重回收越慢；下滑加速消耗 1 点体力、上限 3、每 5 秒回 1；限时达标 | Node 6/6、运行时 6/6、摆烂 0/6、玩家流程 8/8 |

每款工程内都有：`design/`（资料索引/规格/追溯）、`assets/`（场景/Prefab/脚本/资源）、`build/web-mobile/`（可打开产物）、`shots/`（本次截图）、`production/`（文档包 + 24 道门禁）、`delivery/`（每次运行的日志/报告/清单/归档）。

## 快速开始

### 作为 DSH 插件安装

```
plugin_manager { action: "install_bundle", target: "<此目录绝对路径>" }
```

然后对话里直接说：

> 用 samples/tower-merge/sources 的资料做一个原生 Cocos 塔防，8 关横屏

或一句话：

> 做一个僵尸围山门的塔防，30 关，手机横屏

### 不能访问 GitHub？用离线安装包

把 [`release/dsh-xiaobao-game-engine-2.5.1-offline.zip`](release/dsh-xiaobao-game-engine-2.5.1-offline.zip)（或 [`.tar.gz`](release/dsh-xiaobao-game-engine-2.5.1-offline.tar.gz)）发给对方 → 对方解压 → DSH 左栏「插件」→ 右上「添加插件」→ 粘贴解压出的 `dsh-xiaobao-game-engine/` 文件夹**绝对路径** → 安装 → 启用 → ⌘R/Ctrl+R。离线包约 21 MB、无第三方依赖、不访问 GitHub；完整步骤 / 常见问题见 **[docs/INSTALL-OFFLINE.md](docs/INSTALL-OFFLINE.md)**，校验用 `release/SHA256SUMS.txt`。

### CLI（不进 DSH 也能用）

```bash
# 一句话
node engine/forge.mjs plan  --brief "海底钩爪打捞，24关竖屏"
node engine/forge.mjs forge --brief "做一个塔防，30关横屏" --dir /tmp/my-game            # 默认 engine=html（JS 原型，推荐先做）
node engine/forge.mjs forge --brief "做一个合成塔防，8关横屏" --dir /tmp/my-godot --engine godot  # Godot 4.8 GDScript 原生
node engine/forge.mjs forge --brief "做一个塔防，30关横屏" --dir /tmp/my-cocos --engine cocos   # Cocos Creator 3.8 原生

# 资料工程（推荐）
node engine/forge.mjs import --dir /abs/proj --files 简介.md,规则.md,关卡.csv,参考图.png
node engine/forge.mjs spec   --dir /abs/proj --engine cocos --runtime cocos-native
node engine/forge.mjs validate-spec --spec /abs/proj/design/game-spec.json
node engine/forge.mjs forge  --spec /abs/proj/design/game-spec.json --dir /abs/proj/game --overwrite
node engine/forge.mjs check  --dir /abs/proj/game
node engine/forge.mjs update --dir /abs/proj/game            # 改完 game-spec.json 后增量更新
node engine/forge.mjs update --dir /abs/proj/game --preview  # 只看差异
node engine/forge.mjs restore --dir /abs/proj/game --run <runId>   # 回滚被归档的旧产物

# 仓库级回归（快速 / 需要 Cocos 的分开）
node engine/tools/regress.mjs --fast       # 解析/规格/规则仿真/6 个 HTML 样例
node engine/tools/regress.mjs --cocos      # 6 个 Cocos 样例：构建 + 冒烟
node engine/tools/regress.mjs --fixcases   # 旧产物误报 / 跳过浏览器 / 方向 / 并发锁

# 质量与流程（v2.1）
node engine/tools/native-rule-test.mjs     # 规则断言 + 属性测试（21 项）
node engine/tools/visual-test.mjs          # 视觉清单纯函数测试（16 项）
node engine/tools/audit.mjs --dir samples/tower-merge       # 独立审计
node engine/tools/bot-batch.mjs --project samples/tower-merge --seeds 20  # 难度/退化策略
node engine/tools/balance-probe.mjs --project samples/tower-merge --sweep waveHpMul=1,1.5,2 --per-level  # 调参台
node engine/tools/playtest-pack.mjs --project samples/tower-merge         # 真人盲测包
```

## 工具

| 工具 | 作用 |
|---|---|
| `game_genres` | 列出玩法基因、引擎与适配关键词 |
| `game_plan` | 一句话 → 题材/基因/标题/关卡数/方向/运行时 + `engineOptions`（推荐 html）/ `engineGenreSupport`（不落盘） |
| `game_forge` | 一句话**或 spec** → 完整工程 + 构建 + 自检；`engine: html \| cocos \| godot`，`runtime: cocos-native \| cocos-bridge \| godot-gdscript` |
| `game_build` | 重新构建（HTML 单文件 / Cocos Web Mobile / Godot 加载校验 + Web 导出） |
| `game_spec` | 资料工程：`import` / `build`(规格) / `validate` / `update` / `preview` |
| `game_check` | 本次运行自检：数据/逐关仿真/构建/浏览器(或 Godot 真机截图与仿真)/玩家流程/门禁 |
| `game_docs` | 刷新 `production/` 文档包与 24 道门禁（保留人工修改，输出候选差异） |
| `game_preview` | **v2.2+** 实时工作台（v2.3 UI）：`status` / `projects` / `select_project` / `last_selection` / `capture`（无头截图） |
| `game_director` | **v2.2+** 多智能体开发引导：`review`（5 角色 + 制作人，约 40–60s）或 `latest`；可传 `focus` |
| `game_video` | **v2.2+** 录制演示视频（`record`）、多模态 AI 审片（`review`）、列出视频（`list`） |
| `game_ai_edit` | **v2.2+** 选区/指令 → 代码构建模型直接改源码 + 完整验收 + 失败回滚（`dryRun` 可只校验计划） |

命令 `/xb-game`：`info` / `status` / `review [focus]` / `video [seconds]` / `preview`（无客户端时的诊断/触发入口）。

> 实时工作台（右侧栏 UI）需要 DSH Web 客户端插件（`client.js`，`package.json` 的 `dsh.client` 已声明）；Host 侧回环服务随插件启动。详细操作、API、安全边界与已知局限见 **[docs/PREVIEW.md](docs/PREVIEW.md)**。

## 目录与证据

```
design/sources.json            资料索引（原始文件 sha256 + 原文定位 + 提取状态）
design/game-spec.json          结构化规格（纯数据，含类型化规则与来源）
design/game-spec.md            人读规格（需求→来源→测试）
design/traceability.json       需求 → 实现文件 → 测试 → 本次运行证据
assets/                        原生 Cocos：场景 / Prefab / 脚本 / 资源
build/web-mobile/index.html    Web Mobile 产物（可双击/静态服务打开）
shots/                         本次运行截图（标题/战斗/暂停/结算）
production/GATES.md            24 道门禁（通过/有保留/不通过/未评估/人工 + 证据来源）
delivery/runs/<runId>/         本次运行的日志、报告、暂存产物、预览
delivery/latest-run.json       最近一次运行
delivery/archive/<runId>/      被替换的旧产物（回退用）
delivery/candidates/           增量更新时与用户手改冲突的候选文件
delivery/generation-manifest.json  生成清单（文件哈希、规格哈希、管理字段、内容快照）

# 工作台运行时数据（v2.2+，gitignore；不污染源码）
.xiaobao/selections/           选区 json + 裁剪 png + latest.json
.xiaobao/reviews/<id>/         角色原始 JSON + 制作人返回 + review.json；latest.json / latest.md（保留最近 12 次）
.xiaobao/edits/                每次「AI 直接改」记录（指令/编辑/验收结果/是否回滚）
.xiaobao/backups/<editId>/     修改前源码备份
videos/<v-id>/                 演示视频 mp4/gif/webm + poster + storyboard + meta.json + review.json
```

## 验收口径

- **数据/规格**：`game-spec.json` 校验（版本、字段类型、跨表引用、关卡 id 连续、数值有限、素材状态、需求→来源→测试闭环）。
- **规则/关卡**：Node 逐关机器人仿真（可多种子）+ 摆烂反例；**Cocos 运行时**内同一份规则再跑一遍逐关仿真；**Godot** 用 `tools/godot_sim.gd` 跑同一内容的逐关 bot + 摆烂反例。
- **Godot 档**：`godot --headless` 加载校验 → 真机窗口标题/战斗截图 → Web 导出 → `godot-check.json`；G16/G19 读取本次实测，未做的（G11/G21/G22/G24）如实 unevaluated，未评估不冒充通过。
- **工程/构建**：本次运行的 Cocos CLI 构建（Creator 退出码写日志；以本次产物完整性为准，绝不读旧产物）。
- **玩家路径**：真实无头浏览器点击：标题→战斗→暂停→音频开关→继续→结算→下一关→刷新后存档恢复。
- **界面/触控**：实测最小触控目标（≥44px）、视口、方向一致性、截图。
- **性能**：同环境（无头 Chrome + SwiftShader 软件渲染）FPS 采样，只用于回归对比；真机需另测。
- **门禁（24 道）**：G17 只在有逐关证据时给全通关结论；G11 读取本次实际视口/按钮；G21 视觉清单（越界/裁切/压盖/对比度）；G22 策略退化反例（不合成/乱点/不加速）；G23 真人盲测（人工）；G24 独立审计；未评估不冒充通过。

退出码：`0` 通过；`2` 完成但必验项未评估（交付未完成）；`1` 本次失败。

## 回归与兼容

- **HTML 档**：6 个示例继续按原路径打开/构建/自检（Canvas 壳层与规则不变）。
- **Cocos 档**：6 个旧桥接工程继续可构建；新项目默认走原生工程。旧桥接运行时仍可用 `--runtime cocos-bridge` 显式选择。
- **Godot 档（v2.4 新）**：只新增 `engine=godot` 分支；不指定引擎的默认仍是 HTML（推荐），描述含 Godot 才自动选 Godot。Godot 原生支持 merge / hook；其它基因返回 `E_ENGINE_GENRE`。Web 导出依赖本机 4.8 export templates（没有时 web-export 记未评估）。
- 旧工程调用 `check` 时会自动同步构建/冒烟脚本模板，因此也能拿到「本次运行」判定。

已知边界：

- 美术/音频为**程序生成占位**（几何 PNG / 合成 WAV），正式素材同名同尺寸替换即可，需用户提供授权。
- 不生成联网玩法；平台安装包（Android/iOS/鸿蒙）需在 Cocos Creator 用对应 SDK 构建，本机缺 SDK/签名/真机时按缺口记录。
- 无头环境用软件渲染，帧率不能代表真机。
- **v2.2/v2.3 工作台**：视频录制无音频、实时录制；AI 直接改只改源码文本（不改二进制资源/规格数值），验收失败必回滚；generic/旧工程（无 `__game`/`uiInventory`）命中降级为区域选择/静态录制；Windows/Linux 未实机验证；详见 [docs/PREVIEW.md](docs/PREVIEW.md) 第 10 节。
- **v2.4 Godot 档**：原生支持 merge / hook；Web 导出无 COOP/COEP 但需 4.8 export templates；工作台「自动演示」/选区节点命中依赖 `window.__game`，Godot 画布为 best-effort（可手动点玩）；`game_spec update` 仍仅 cocos-native（Godot 走 spec→重新 forge）；独立审计/视觉量测/策略退化门禁对 Godot 暂为 unevaluated；详见 [docs/GODOT.md](docs/GODOT.md) §7。

## 文档

- [Godot 4.8 / GDScript 原生运行时（v2.4：工程结构 / 仿真 / 真机截图 / Web 导出 / 工作台预览）](docs/GODOT.md)
- [引擎选择指南：JS / Cocos / Godot 怎么选（v2.4）](docs/ENGINE-CHOICE.md)
- [AI 时代游戏开发能力地图与路线（v2.4）](docs/AI-GAME-ROADMAP.md)
- [v2.4 Godot 验收证据索引](evidence/v2.4-godot/README.md)
- [实时游戏工作台（v2.3 星夜工作台：预览 / 选区 AI 修改 / 多智能体引导 / 视频与审片）](docs/PREVIEW.md)
- [界面设计指南 · 星夜工作台（v2.3：设计系统 / 组件 / 响应式 / 验收）](docs/UI-GUIDE.md)
- [资料到 Cocos 游戏施工与验收方案](docs/资料到Cocos游戏_施工与验收方案.md)
- [《驯服 Agent 做游戏》→ 本项目落地清单](docs/AGENT-PLAYBOOK.md)
- [原生 Cocos 流水线说明](docs/NATIVE-PIPELINE.md)
- [AI 游戏工作室层（20 门禁）](docs/AI-STUDIO.md)
- [交付说明](docs/DELIVERY.md)
- [方法论](docs/PLAYBOOK.md)
- [作业手册（随包 skill）](skills/xiaobao-game-engine/SKILL.md)
- [更新日志](CHANGELOG.md)

## License

未声明开源许可证。如需开源请补充 `LICENSE`（默认保留所有权利）。
