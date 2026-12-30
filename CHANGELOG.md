# 更新日志

## v4.0.0 · 从资料创作独立玩法 · 2026-12-30

- 新增独立游戏程序格式。输入、状态、实时逻辑、画面、测试与关卡参数均可由项目自己定义。保留 11 种内置玩法。
- Harness 可用当前模型完成原创设计与编程。独立 CLI 可显式指定模型接口。自动核对资料引用，并将失败原因反馈给模型，最多生成三次。
- 支持本地资源转换规则编译，原创关卡数放宽到 1–60。编辑器读取各游戏的自定义参数。工作台修改游戏源码时保留运行库和规则适配器。
- 新增 QuickJS 独立执行、逐关输入重放、首关失败路线、行为断言和浏览器触控测试。
- [原创开发手册](docs/ORIGINAL-GAMES.md) · [试玩与验收](evidence/v4/README.md)

## v3.0.0 · 自研原生开发与关卡编辑器 · 2026-12-30

- 常规游戏默认用自研 JS 交付。明确 2D、WebGL 和外部引擎的适用范围，未知玩法进入定制流程。
- `forge --files` 和 `game_forge` 可从介绍、Markdown、CSV、JSON 生成关卡。按玩法校验参数，保留未映射列和人工验收项。
- 新增关卡编辑器、导出改动、只读预览、三方合并、冲突候选和批量发布回滚。新增原生玩法 `prism`，提供可解性检查与最短解提示。
- 11 种玩法支持 6–60 关。修复长关卡数值、变道、选关重叠、演示写档、坏存档、通关结尾和 2D 加载多余 3D 模块等问题。
- 用 Chrome 触控验证启动、刷新、设置、选关、暂停和继续。加入独立审计、全玩法矩阵和干净检出的插件回归。缺少外部运行环境时记录未评估。
- [开发手册](docs/NATIVE-V3.md) · [验证范围](evidence/v3/README.md)

## v2.6.0 · 品牌焕新「星核小宝」：把一句想法，捏成一个世界

> 用户原话：「这是小宝的照片，你根据照片形象重新设计一遍全案的品牌形象和icon和所有相关的资源。然后注意在标题上不用写泰迪狗，它就是小宝。美术质量3A级别，做到你能做到的最好水平，要有意象化的表达。我觉得之前的手柄在里面是不需要的，只需要有这个你认为的关于我们平台和我们引擎结合小宝的形象做一个顶级的表达和渲染。」

### 一句话
**小宝有了新的品牌形象「星核小宝」**：以用户的照片为原型重新绘制 —— 蓬松杏色卷毛、垂耳、黑亮圆眼 / 吐舌笑、海军蓝 × 奶油白条纹毛衣；**去掉手柄**，改为双爪捧着**星核**，头顶**灵感星**、四周**星环**。意象公式：**灵感星（想法）+ 星环（星夜工作台）+ 星核（引擎）= 一个可玩的世界**。全案更新：`icon.svg`、BrandMark、README 头图、品牌板、品牌手册、DSH 插件描述、README/UI-GUIDE，并发布 v2.6.0 离线安装包。

### 新品牌：星核小宝
- **Slogan**：**把一句想法，捏成一个世界。** 卷毛是星云，星环是工作台，掌心的星核是正在诞生的世界。
- **照片 → 品牌**：蓬松杏色卷毛 → **卷毛星云**（卷毛线 + 星屑）；垂耳 → 云朵轮廓；圆眼 / 小鼻子 / 吐舌 → 眼里两点星光 + 一点舌粉；海军蓝 × 奶油白横条纹毛衣 → **条纹毛衣**品牌签名；小爪子 → 捧星核（不再拿任何道具）。
- **五符号**：① 灵感星（头顶四角金星）② 星环（青→紫→金倾斜轨道 = 星夜工作台 / 星环飞行）③ 卷毛星云 ④ 条纹毛衣 ⑤ 星核（深靛蓝星球 + 金环 + 四角金星 + 星云漩涡 = 引擎 / 下一个世界）。
- **新 icon**：`icon.svg` 36×36 viewBox、透明底；31.1 KB、181 个矢量形状、20 个本地渐变；无 `<text>` / `<script>` / `<style>` / `<image>` / `foreignObject` / 外链，id 唯一。顶部灵感星 + 圆脸 + 金环 + 星核亮点，20px 仍可辨；深 / 浅底 80/56/40/30/24/20px 预览见 `docs/icon-showcase.png`（1600×1080 品牌板）。
- **BrandMark**：`client.js` 内嵌的新 `BRAND_ICON_SVG` 与 icon.svg 同稿；`.xb-brandmark` 底板改为深空靛蓝 + 暖金 / 冷白双径向星场；两个面板 appbar / 功能地图 / 加载态 / 顶栏入口 / 插件详情统一。
- **全案物料**：`docs/readme-hero.png`（1600×900，全新品牌头图：大字「小宝」+ 星核小宝 + 主句）；`docs/icon-showcase.png`（全新品牌板：五符号标注 + 意象公式 + 色板 + 尺寸 + 规则）；`docs/icon-1024.png`；新增 [`docs/BRAND.md`](docs/BRAND.md) 品牌手册（故事 / 符号 / 色板 / 字体 / 语调 / Do & Don't）；README 新增「品牌：星核小宝」并重写顶部品牌故事；`docs/UI-GUIDE.md` §2.5 同步。
- **称呼规范**：就叫**小宝**；**不写品种，不加「创作者」后缀**。标题、alt、README、locale、package description 全部按此更新；旧版「手柄 + 星笔」icon 只保留在 v2.5.1 历史与 `evidence/v2.5/icon/`。
- **版本 / 发布**：2.6.0（package / client / hub）；locale 中英描述重写；重新生成 v2.6.0 离线 zip / tar.gz 与 SHA256；DSH 实拍（插件详情 / 插件行 / 工作台 BrandMark）与设计复盘见 `evidence/v2.6-brand/`；对外 GitHub About 描述与 topics 同步。
- **边界**：品牌是依照照片的**插画化矢量重绘**，不是照片贴图；星环 / 星核为意象，不是实际产品部件；旧截图仍保留当时的 UI 状态。

---

## v2.5.1 · 新插件图标：泰迪狗创作者小宝

> 用户原话：「我想给小宝游戏引擎在DSH的插件画一个好看的icon。我的icon小宝是一只泰迪狗，以泰迪狗为形象，然后赋予游戏创作的这个感觉来作为它的icon。你直接画出极高质量，用你的最高水准。」

### 一句话
**小宝有了新面孔**：一只暖杏色卷毛泰迪狗，双爪握着紫罗兰游戏手柄，耳后别着金色星笔，右上落一颗四角金星与紫/青像素方块。**`icon.svg`（36×36 透明底）与工作台 `BrandMark` 同稿焕新**，在 DSH 插件详情、插件列表行、工作台面板顶栏三处均已实拍确认。

### 新图标：泰迪狗创作者小宝
- **主体**：泰迪狗小宝——云朵状卷毛头顶 + 卷毛领结般的垂耳（波浪耳缘）、奶白吻部、黑亮圆眼（暖棕虹膜 + 双高光）、深可可纽扣鼻、吐舌笑与腮红；暖杏→焦糖的 4 段毛色渐变，深棕描边保证深浅主题都可辨。
- **游戏**：两只奶油色小爪握着**紫罗兰游戏手柄**——青色十字键、金 / 粉 / 紫三色面键、中央星形键、手柄高光与浅紫描边；青绿项圈 + 金色「▶」铭牌；深靛蓝卫衣领口做衬底，让手柄轮廓更清晰。
- **创作**：耳后斜插一支**金色星笔**（露木笔尖 + 深色石墨 + 金杆高光）；右上**四角金星**与紫 / 青像素方块、星屑；大星带柔光但不抢脸。**游戏 + 创作**两重含义都在第一眼。
- **规格**：`icon.svg` 36×36 viewBox、**透明底**（遵循 DSH `artwork.md`：Plugin Manager 自绘圆角底板）；18.8 KB；纯本地渐变/图形，无 `<text>` / `<script>` / `<style>` / `<image>` / `foreignObject` / 外链；渐变 id 均带 `a-` 前缀、无重复；共 ~40 个矢量形状 + 16 个渐变（全手写）。
- **DSH 验收（CUA 实拍）**：`plugin_manager set_bundle` 重载后，插件详情页左上显示新图标；插件列表「已安装插件」行内 30px 图标可辨（泰迪狗 + 星笔 + 手柄）；工作台「游戏预览 / AI 开发引导」面板头与顶栏入口同步显示泰迪 BrandMark。见 `evidence/v2.5/icon/`。深色主题为主，另做了深/浅底 × 80/56/40/30/24/20px 的本地多尺寸预览（`docs/icon-showcase.png`）。
- **BrandMark 同稿**：`client.js` 新增 `BRAND_ICON_SVG` + `BRAND_ICON_URI`（`data:image/svg+xml`），`BrandMark` 由旧白色手柄改为 `<img>` 装载泰迪狗图标；`.xb-brandmark` 底色由亮紫蓝改为**深空靛蓝渐变**（`#3e3c92→#25255f→#111233`）以托出暖色小狗；所有面板 appbar / 空态 / 功能地图 / 顶栏实例自动同步。
- **文档 / 产物**：`docs/icon-showcase.png`（1600×1120 设计展示板）、`docs/icon-1024.png`（透明 PNG 导出）、`evidence/v2.5/icon/README.md`；`docs/UI-GUIDE.md` §2.5 品牌标识同步；README v2.5.1；locale 中英 `meta.description` 加一句图标说明；版本 2.5.1（package/client/hub）。
- **边界**：图标是纯矢量；16–20px 时依赖轮廓（脸 + 耳朵 + 金星）识别，细节（星笔尖、按钮）会自然简化；DSH 实际底板由 Plugin Manager 决定（深色下以自绘深靛底呈现）。

---

## v2.5.0 · WebGL 3D 直接开发 + AI 引导 2.0

> 用户原话（要点）：「继续全面增强 WebGL、原生直接开发能力，不管 2D 还是 3D，发挥模型能力、不限预算做到最强支持；用户可能用我们的引擎做各种类型/风格/题材的游戏。全面优化 AI 引导：用户不熟悉游戏全流程，不知道下一步做什么；要给出更好、更明确、更通俗的建议，提供功能、设计、游戏各方面的支持，让用户对现在状态做全面评审。本次是 2.5 新版本。」

### 一句话
**「用代码直接写 3D 游戏」跑通全链路**（GL3D 渲染器 → GLApp 壳层 → 3 个真 3D 基因 → bot/截图/自检/门禁/工作台），同时把 AI 引导变成**新手向导 2.0**：**7 步路线定位 + 6 维全流程体检 + 现在最值得做的一件事 + 术语人话**，规则引擎降级也给完整引导。新增 2D 打砖块与 4 套题材；10 个基因、14 套题材；三引擎与 24 门禁保持。

### WebGL 3D 直接开发
- **新增 `engine/base/js/gl3d.js`（~540 行）**：零依赖 WebGL2 渲染器——透视相机；平行光 + 环境光 + 指数雾；1024² 阴影贴图 + 4-tap PCF + 半影；渐变天空 + 太阳辉光；加色点粒子；`MeshBuilder` 程序化几何（box / cylinder / cone / sphere / torus / octa / quad / tri，顶点色 rgb + emissive）；`M4` 矩阵；`gl.frame(opts, cb)` 双 pass（同一回调先写阴影、再主渲染）；自动按距离衰减的 `gl.point` 光晕/星尘/拖尾。
- **新增 `engine/base/js/glapp.js`**：`GLApp extends App`。独立 WebGL 画布渲染 3D → `drawImage` 到主画布 → 叠 2D 标题 / HUD / 暂停 / 结算；`drawBg` no-op 让结算后 3D 画面保留；标题/HUD 新 2D 设计（`WEBGL 3D · 实时渲染` 标签、开始/关卡/玩法/设置按钮）。3D 内部分辨率自适应（正常 0.82×，`navigator.webdriver` 无头 0.5×）。`main.js` 按 `CONTENT.dimension==='3d' || renderer==='webgl'` 选 GLApp 并传 `title3D`；`writeProject` 自动拷贝 `gl3d.js/glapp.js`；`App.uiInventory` 增加 `render/dimension`。
- **新增 3 个 3D 基因**（内容生成器 + 纯逻辑规则 + 3D 场景 + bot + HUD + 标题 3D）：
  - `runner3d` **3D 星轨跑酷**（横屏 10 关）：三车道、矮路障可跳 / 星柱只能躲、能量 3–4、金币、终点距离 250→720m、速度 12.6→20；确定性轨道、碰撞按穿越帧判定、粒子/震动/拖尾；bot 安全车道规划 + 窗口跳跃，10/10 通关；3D 场景含路肩灯带/路缘小灯/拱门/灯柱/远山/终点光环/实时阴影。
  - `ring3d` **3D 星环飞行**（横屏 10 关）：拖动/方向键操控星梭；穿环心 + 连击、miss 计数；时限内穿够 need（6→13）个环；torus 星环（成功/失败变色）+ 行星/星原/浮空水晶；bot 逐环对心，10/10 通关 miss 0。
  - `stack3d` **3D 叠叠高**（横屏 10 关）：方块摆动，对齐放下；完美（<0.22）不缩边连击，偏移缩边，太偏掉落；目标 7→15 层、速度 1.22→2.4；8 色方块 + 镜头随塔高拉远 + 完美光环/粒子；bot 中心窗口落块，10/10 通关。
- **新增 2D 基因 `brick` 弹球打砖块**（竖屏 15 关）：3→7 行砖、第 5 关起 2 血金砖；球速 385→540；挡板落点角度反弹 + 强制最小横向分量（防垂直死球）+ 7 秒无碰砖改角（防卡死）；轨迹/粒子/震动/连击；bot 偏侧接球主动打斜线，15/15 通关（最长 222.5s）。修复：球半径常量改名 `BALL_R`，避免遮蔽 render 命名空间 `R`。
- **新增 4 套题材**（`themes.mjs` → 14 套）：`ink` 水墨山河 / `sakura` 樱夜和风 / `steampunk` 蒸汽朋克 / `aurora` 极光雪原（完整 palette/music/vocab/keywords）。
- **自检/引擎集成**：`headless.mjs` 仅加 `--enable-unsafe-swiftshader`（**不要**强制 `--use-angle=swiftshader`：会把 2D 画布拖到 ~12fps；仅 enable 时 2D 60fps、3D 60fps）；`chrome.mjs` 同样只加该开关。`GENRE_META` 加 `runner3d/ring3d/stack3d/brick`（`dimension/renderer/htmlOnly`）；`listGenres` 输出 `dimension/renderer/htmlOnly/native`；`planGame` 给 `dimension/renderer/htmlOnly`；CLI `plan` 摘要加 `dimension/renderer/htmlOnly`；`forge` 对 `htmlOnly` 基因用非 html 引擎返回 `E_ENGINE_GENRE`（说明 3D 仅 HTML5，Cocos/Godot 原生 3D 在路线图）；`docs`。
- **关键修复**：`GL3D.frame` 清屏前 `depthMask` 曾为 false → 深度缓冲永远不清、镜头一动画面被旧深度挡住（只剩自发光）；改为清屏时 `depthMask(true)` 后天空 `false`，3D 全场景正常（这是 3D 截图从「只剩发光点」变完整的关键）。另：`--use-angle=swiftshader` 与 `--enable-unsafe-swiftshader` 的性能差异、点精灵 `uScale` 过大导致光斑吞屏等均已修。
- **样例**：`examples/07-webgl-runner`《星轨快跑》（赛博朋克）、`examples/08-webgl-ring`《极光穿环》（极光雪原）、`examples/09-webgl-stack`《樱夜叠高》（樱夜和风）、`examples/10-steam-brick`《齿轮砖阵》（蒸汽朋克）；`game_check` data/sim/singlefile/browser 全 pass；bot 10/10、10/10、10/10、15/15、摆烂 0、60fps。文档 [`docs/WEBGL-3D.md`](docs/WEBGL-3D.md)；实拍 [`evidence/v2.5/`](evidence/v2.5/README.md)。

### AI 引导 2.0（新手向导）
- **新增 `engine/studio/guide.mjs`**：确定性的 `buildGuide({project,facts,focus,review})` → `review.guide`：`stage`（第几步 / 名字 / 一句话 / 细节 / 证据）、`stages[7]`（想清楚 → 第一版 → 关卡 → 画面 → 新手引导 → 试玩 → 发布；done/doing/todo + 当前）、`progress`、`scores[6]`（能顺利玩完吗 / 内容够玩吗 / 会报错卡住吗 / 新玩家看得懂吗 / 第一眼好不好看 / 离发布还差多少；good/ok/todo/unknown + plain + evidence）、`nextStep`（title/plain/why/steps/doneWhen/time/prompt）、`terms`（7 条术语人话词典）、`summary`、`facts`。`focus` 含美术/新手/数值/发布时优先对应下一步；默认优先级：无自检 → 修 fail → 机器人通关 → 新手说明 → 补关卡 → 看画面 → 发布清单 → 真人试玩 → 记忆点。
- **`director.mjs`**：`runDirector` 先算 `preGuide` 并注入 role/producer prompt（`guideLine`：当前步骤/6 维/nextStep），要求 assessment 第一句与 guide 步数一致；实测 `examples/07-webgl-runner` 多智能体评审首句「我现在在第 4 步…」与 guide 一致（`evidence/v2.5/guide/review-runner-multiagent.json`）。`normalizeReview` 为 option 新增 `plain/whatYouGet/time/doneWhen`（缺省自动补：按 effort 推时长、默认 doneWhen、plain fallback）；`review.guide=buildGuide(...)`；导出 `heuristicReview` 全量重写为新人语气（3–5 个通俗方案：先修没通过项 / 最拖关卡调顺 / 三句话教新手 / 录 8 秒演示 / 再加 4 关 / 打磨第一眼…），并修正旧版误读 `report.stats`（实际 collectFacts 把 sim/visual 放顶层）导致的问题；角色/制作人 prompt 追加「说人话」规则，制作人必须第一句答「我现在在第几步、整体怎么样」，schema 新增 4 字段；`PLAIN_RULE`。
- **`hub.mjs`**：`reviewSummary` 透传 `guide` + 新 option 字段（`game_director action=latest` 可拿）；`/api/review` 本就读完整 review；`VERSION 2.5.0`；`index.js` 的 `game_director` 描述更新为「向导 2.0」。
- **界面验收（CUA 实拍，已补）**：桌面解锁后实拍 `evidence/v2.5/shots/09–15`：7 步 stepper（5/7 已完成、第 4 步高亮）、「你现在在这里」、6 维体检（4 好 2 还行）、nextStep（15–30 分钟 + 3 步 + 做完怎么算成了）、方案 plain/whatYouGet/time/doneWhen、点击「复制这段话给 AI」出现「已复制，可以粘贴给 AI」toast。
- **`client.js`**：AI 引导面板在 Hero 之后新增 **v2.5 向导块**：7 步横向 stepper（当前高亮/完成勾/进度条）、「你现在在这里」卡、6 格全流程体检（好/还行/要补/没验 状态色 + 大白话 + 依据）、「现在最值得做的一件事」卡（标题/plain/why/steps/doneWhen/time + 复制给 AI + 聚焦重评）、折叠术语词典；方案卡显示 `plain` 大白话正文、`time` 标签、`whatYouGet`（做完能得到）、`doneWhen`；新增中英 DICT `guide.v25.*` 约 50 条与深/浅主题 CSS；`VERSION 2.5.0`、`app.version`/`tour.version`/`data-xb-ui` 文案。
- **文档**：新增 [`docs/AI-GUIDE-2.md`](docs/AI-GUIDE-2.md)（面板、模型、阈值、验收命令、边界）；`README` v2.5 两节 + 4 张实拍；`docs/WEBGL-3D.md`；`docs/ENGINE-CHOICE`、`AI-GAME-ROADMAP`、`docs/UI-GUIDE`、skill、locale 中英 `meta.description` 同步。
- **版本**：`package.json` / `client.js` / `hub.mjs` → `2.5.0`；描述改为 v2.5。

### 已知边界
- 3D 基因仅 `engine=html`（WebGL2）；Cocos/Godot 原生 3D 未实现（`E_ENGINE_GENRE` 明示）；3D 无外部模型/贴图/PBR/骨骼/后处理 Bloom（发光靠自发光+加色粒子）；仅一盏平行光阴影；3D 默认横屏；真机 iOS/Android 未实测。
- `game_check` HTML 只截开始时一张图；动起来的手感看 `game_video` / `evidence/v2.5/shots/*-play.png`（自动演示）。
- 规划/引导是新手向，不替代人工试玩；`guide` 阈值（8 关、help 完整性等）是启发式；历史评审无 `guide` 字段时界面兼容显示旧结构，重评即得。
- SwiftShader 仅适用于无头验证；真实浏览器会用硬件 WebGL。无头 3D 60fps 是 0.5× 内部分辨率下测得。

---

## v2.4.0 · 三引擎时代：Godot 4.8 / GDScript 原生运行时（merge / hook）

> 用户原话：「全面增强本插件引擎对 Godot 的支持。尽量做到最好，不限预算，火力全开。在游戏开发的时候，我们会让用户自己选择使用什么方式进行开发。是直接开发 JS 版本，还是 Cocos 版本，还是 GoDot 版本？……充分思考现在你的大模型能力对于游戏开发，我们此刻的状态还有哪些能够用到的能力和支持？打开想象力。」
> 补充：「最开始的预览版本，游戏开发版本，我们推荐直接使用代码进行 JS 的开发，以达到最好的效果。」

### 一句话
**JS（默认 · 首推原型/预览） / Cocos Creator 3.8 / Godot 4.8 三引擎可选**——三档共用同一份 `content.json` 与设计 token；Godot 是**真原生工程**，不是包装：GDScript 规则/视图 + headless 逐关 bot 仿真 + Godot 真机截图 + Web 导出 + 星夜工作台里实测可玩。

### 新增：`engine/godot/` 运行时（~2,600 行 GDScript）
- **真原生结构**：`main.tscn`（Control + `scripts/app.gd`）、`project.godot`（4.8 / GL Compatibility / 画布拉伸 / 触控映射）、`export_presets.cfg`（Web，`thread_support=false`）、`icon.svg`、`fonts/`（Noto Sans SC Regular/Bold，SIL OFL）。
- **壳层 `scripts/app.gd`**：标题 / 选关（星级、解锁、BOSS、锁）/ 战斗 HUD / 暂停 / 结算（星级、统计、下一关/重玩/选关）/ 设置（音乐、音效、震动、低动态、清档）/ 结局；固定 1/60 步；`_gui_input` 按钮命中 + 点按规则；Esc/P 暂停、Enter/Space；`user://` 版本化存档；运行时合成音效 + 4 秒循环主题；`--shot` 截图（`--shot-after` / `--level` / `--scene` / `--auto` / `--warmup`）CLI。
- **纯逻辑规则**（`scripts/rules/merge_rule.gd` / `hook_rule.gd`，无渲染依赖）：移植 Cocos 原生 TS 规则 + 重写 bot（merge 采用「能合就合→有空位就放兵（路径最近格）→满盘卖最低级」；hook 沿原策略）；`setup/update/tap/boost/swipe/bot/snapshot/drain_events/result/debug/get_status`。
- **独立视图**（`scripts/views/*_view.gd`）：Godot 2D 立即绘制——渐变天空、柔光、星尘、路径带/山门/5×4 格/单位/敌人/弹道/飘字/粒子；海/月/水波/光柱/气泡/菱形打捞物/绳/钩爪/体力/加速环/连击。`gd_util.gd`（颜色解析、渐变、柔光圆、文字基线/换行+行首禁则、圆角、环）、`rng.gd`（mulberry32）、`save_store.gd`。
- **真机截图 + Web 中文**：Godot `SystemFont` 在 Web 导出无中文字体（tofu）→ 内嵌 Noto Sans SC（`U.make_font` 优先加载，桌面 fallback 系统字体）；Web 截图中文正常。
- **Web 导出→工作台**：`build/web/index.html`（12 文件 / 45.9MiB，~3–4s）；`thread_support=false`，**无需 COOP/COEP**；hub `previewRoot` 对 Godot 指向 `build/web`；实测 `/p/<id>/` iframe 加载并点击「开始游戏」进入第 1 关游玩（证据 `evidence/v2.4-godot/04-workbench-godot-web-play.jpg`）；`game_preview capture` 可用（自动演示/选区为 generic/best-effort）。
- **headless 仿真 `tools/godot_sim.gd`**：逐关 bot + 摆烂反例 → JSON；本机 merge 8/8（摆烂 0/8）~1.1s、hook 6/6（摆烂 0/6）~0.1s；`--warmup` 可复现任意时刻画面。

### 引擎选择 / 生成 / 校验 / 预览集成
- `engine/lib/forge.mjs`：`ENGINES=[html,cocos,godot]`、`RUNTIMES+godot-gdscript`、`ENGINE_OPTIONS`（推荐 `html`，`bestFor`）、`ENGINE_GENRE_SUPPORT={godot:[merge,hook],cocos-native:[merge,hook]}`；`planGame` 识别 Godot 并给 `engineOptions`/`recommendedEngine`/`godotGenreSupported`；forge/rebuild/checkProject 增加 `engine=godot` 分支；不支持基因返回 `E_ENGINE_GENRE`。
- `engine/lib/godot-build.mjs` / `godot-check.mjs`：写工程；`findGodot` / `godotTemplatesDir` / `exportGodotWeb` / `checkGodot` / `buildGodot`；`godot-check.json` 与 `cocos-check.json` 同形（checks: structure/environment/parse/web-export/sim/browser/build/audit；stats 兼容 G16/G17/G18/G19 门禁）。
- `engine/lib/spec.mjs`：`RUNTIMES+godot-gdscript`、`defaultImplementation` Godot 文件映射、`specToPlan` 引擎推断；`game_spec build --engine godot` + `forge --spec` 已实测通过（merge 8 关 / hook 6 关）。
- `engine/lib/native-content.mjs`：空行 `startGold` 默认从固定 120 改为 `120 + index*10`（解决 spec 默认关 7/8 关在 native 规则下 bot 打不过；首关不变）。
- `engine/lib/studio.mjs`：`loadProjectContent` 读 `content.json`；`buildGates` G16/G19 支持 Godot；risk 三条；`contract.mjs` / `index.js` 工具描述与回执 `nextSteps`；`engine/studio/projects.mjs` engine=godot、previewRoot=build/web、stamps/buildStamp/sourceNewer/check-report；`hub.mjs` 补 `.pck` MIME。
- `client.js`：`proj.engine.godot`、Godot 徽章/图标/构建状态/stale 提示（v2.4.0 版本号）。
- **工具描述**：`game_genres` / `game_plan` / `game_forge` / `game_build` / `game_spec` 说明三引擎与「默认+首推 JS」；`game_forge` 回执 Godot `nextSteps`。

### 文档 / 选型 / AI 能力地图
- 新增 [`docs/ENGINE-CHOICE.md`](docs/ENGINE-CHOICE.md)：十秒决策树、对比矩阵、三引擎各自适合/不适合、迁移与命令；明确「先用 JS 做，再按需出 Cocos/Godot」。
- 新增 [`docs/GODOT.md`](docs/GODOT.md)：工程结构、CLI、`checkGodot` 检查表、Web 导出/工作台预览、字体授权、覆盖面与边界、实现索引、加新基因步骤。
- 新增 [`docs/AI-GAME-ROADMAP.md`](docs/AI-GAME-ROADMAP.md)：能力盘点（看图/看视频/多智能体/结构化/工具编排/模拟）+ 五条新战线（AI 试玩员 / 平衡 Copilot / 跨引擎等价性 / AI 美术声音导演 / 工作室记忆）+ 90 天优先级；明确 AI 评审不是验收。
- README v2.4 三引擎章节 + Godot 样例截图 + 工作台截图；skill 三引擎选择/命令；locale 中英 `meta.description`；版本 `2.4.0`。

### 样例 / 验收证据
- 新增 [`samples/godot-tower-merge/`](samples/godot-tower-merge/)（糖果森林合成记 · 横屏 1280×720 · 8 关 merge）与 [`samples/godot-hook-salvage/`](samples/godot-hook-salvage/)（珊瑚海打捞记 · 竖屏 720×1280 · 6 关 hook）：`game_check` **8/8 pass、delivery pass**；真机截图 `shots/godot-{title,play}.png`、`shots/godot-sim.json`、`godot-check.json`、`production/`（17 pass / 1 warn / 0 fail / 4 unevaluated / 2 manual）。
- 证据索引：[`evidence/v2.4-godot/README.md`](evidence/v2.4-godot/README.md)（Godot 标题/战斗截图、工作台内 Godot Web 标题/战斗实拍、计划/校验摘要）。
- 其它已验证：`game_build`（Godot 加载校验 + 重新 Web 导出）；spec→Godot（merge/hook）；`game_preview` 工程列表出现 2 个 Godot 工程并可 capture；hub `/p/<id>/` 显示 Godot Web 游戏。

### 已知边界（如实记录）
- Godot 原生目前仅 **merge / hook**；`game_spec update` 仍仅 `cocos-native`（Godot 用 spec→重新 forge 或手改后 check）；独立审计/视觉量测/策略退化门禁对 Godot 暂为 unevaluated（G24/G21/G22）；`--headless` 无法截图（真机截图需桌面窗口）；Windows/Linux 未实机验证；Android/iOS/Windows 导出模板与签名未验证。

---

## v2.3.1 · 插件介绍升级：实时 3D 概念演示《星陨之门》 + 六道 3D 制作工序

> 用户原话：「我想要的是更酷炫的图片。你的实时预览我希望是一个 3D 游戏的一个演示，然后介绍里面也是整讲一个 3D 游戏怎么去做的，要有顶级的画面质量，3A 的制作水平。注意，我只是讲在 DSH 的插件里面要去渲染这样一个东西。火力全开，不限预算，做到你能做到的最好，你能想到的最好水平。」

### 不是换图，是把「介绍」换成一场实时渲染的 3D 游戏演示
- **新增插件详情槽位区块（`plugins.detail.section`）**：`client.js` 的 `Intro3DSection` 在来源信息后渲染 16:9 的 **实时 WebGL iframe**（`<hub>/intro3d/?lang=zh|en`）+ 六道工序卡片 + 24 门禁表盘 + 概念演示脚注；`Intro3DBadge` 注册 `plugins.detail.badge` → 标题旁「▶ 3D 实机演示」药丸，点击平滑滚到区块。`package.json.dsh.client.inject` 增加 `@deepseek-ai/dsh-client-ui-plugin-manager`。
- **《星陨之门 · 永夜回响》——100% 代码生成的 3D 场景**（`engine/studio/intro3d/scene.js`，~1080 行）：14m 石环星门 + 日食紫色旋涡 portal（自定义对数极坐标 fbm shader）+ 16 石墩 + 34 符文环；镜面海（`Reflector` + 自定义 `StarfallWater`：实时平面反射 / 波纹 / 菲涅尔 / 星门辉光 / 雾）；6 孤塔、11 段栈道、26 碎岛、前景岩、芦苇、灯火、760 粒子、14 星芒；程序化 Canvas 天空（星云 / 极光 / 银河 / 带环行星 / 螺旋星系 / 远山 / 尖塔 / 断拱 / 1100 星）；星行者主角（rim shader / 程序化剑刃 / 围巾）；PBR + PMREM 环境反射 + 冷月/暖金/紫金点光 + FogExp2 + 雾团；后处理 `GodRays → UnrealBloomPass → OutputPass(ACES) → GradePass`（split-tone / CA / 暗角 / film grain）。**无预渲染视频、外链素材、模型或字体文件**。
- **四道制作阶段实时可切**（右侧「制作阶段」面板）：`01 白模 Blockout`（灰模 + 网格 + 暗色背景，HUD 自动隐藏）→ `02 线框 Wireframe` → `03 灯光 Lighting`（无 Bloom/调色/HUD）→ `04 成片 Final`（全量后处理 + 粒子 + HUD）。`setStage()` 同时更新阶段说明、高亮、HUD 显隐；切回成片即恢复。
- **六道 3D 制作工序**：概念 → 白模 → 线框 → 灯光 → 成片 → 交付。前五张卡为同一场景的确定性截帧（`stills/step-01..05*.webp`，1280×720；成片有中/英两版），第 6 张为纯 CSS/SVG「24 GATES」交付表盘。中英双语（`Intro3DSection` 按 `document.documentElement.lang` 选 lang；iframe 的 `?lang=en` 切换整套 HUD / 阶段名 / 阶段描述）。
- **实时交互**：鼠标移动 → 镜头视差；镜头慢漂移 + 呼吸；`requestAnimationFrame` 全实时（DSH 硬件 WebGL 实测 **108–145 FPS**）。`?shot=1&stage=...` 为无 HUD 静帧，`?still=1&t=2.2&lang=` 为带 HUD 确定性帧；`?t` 指定时间。
- **详情封面替换**：`docs/DETAIL.zh.md` / `DETAIL.en.md` → `docs/preview3d.{zh,en}.webp`（1280×720，`cover.html` 用 clean still 合成标题 lockup + 流程条；~114 KB）；旧 2D `docs/preview.*.webp` 删除。`meta.description` 重写：3D 概念演示 + 六工序 → 真实工作流 → 边界；并明确「3D 为介绍用概念视觉；引擎当前产出 HTML5 / Cocos Creator 3.8 游戏」。
- **缓存坑（已解决并记录）**：DSH detail 缓存 key = `(name, version, language)`（`detail-store.ts`）。只改 detail 文档/图片、不改版本 → 仍读旧 detail（旧图路径）。**bump `2.3.0 → 2.3.1`** + 新文件名 `preview3d.*` 后生效。`hub.mjs` 新增 `GET /intro3d/*` 本机回环静态路由（`engine/studio/intro3d`）。
- **真机验收**：DSH v2.3.1 深色：封面 + 徽标 + 3 行新描述 → 3D 区块（131 FPS）→ 六卡 → CUA 点「白模」实时切阶段 → 切回「成片」；浅色主题、English UI 实拍；`evidence/v2.3/plugin-intro-3d/`（01–06）。`docs/3D-SHOWCASE.md` / `engine/studio/intro3d/README.md` / `tools/{build.sh,capture.mjs}` 记录重建、截帧与坑。
- **清理**：删除 v2.3.0 的 `docs/poster/`（2D 生成器 / large webp）、`evidence/v2.3/plugin-intro/`（2D 实拍）、旧 `docs/preview.*.webp`；README / UI-GUIDE §10 / PREVIEW / DELIVERY / evidence README 同步为 3D 版本。

---

## v2.3.0 · 追加：DSH 插件介绍页「一图看懂」代码生成主视觉

> 同日追加（版本号仍为 v2.3.0；界面/功能不变，只改插件介绍页与美术资产）。用户原话：「我想要给小宝引擎 DeepSeek 插件里面的介绍，你直接用代码生成非常酷炫顶级的渲染图和示意图功能讲解图，在小宝引擎插件 DSH 里插件里面不要有大量的文字，直接用代码生成的酷炫图片来讲解，做出介绍。火力全开。」

### 插件详情页：从「整本手册」变成「一张图」
- **`locale` 的 `meta.detail` 改指向 `docs/DETAIL.zh.md` / `DETAIL.en.md`**（此前指向 `docs/PREVIEW.md`，插件页会展开整本操作手册 → 大量文字）。两个 DETAIL 文档严格 **只有一行图片**（DSH 插件详情规范：one feature image per bundle），带完整中文/英文 alt；`meta.description` 压缩为 3 行内（能力 + 顶栏「游戏」入口 + AI 模型/本机回环/只改所选工程等边界）。
- **主视觉 `docs/preview.zh.webp` / `preview.en.webp`**：640×300 设计稿（2× 输出 1280×600，~96KB），**全部由代码生成**：`docs/poster/generate.mjs`（已随 v2.3.1 清理） = HTML/CSS + 内联 SVG 棋盘/单位/星点 + 中英短文案表 → Chrome headless 截图 → cwebp。无外部图片/字体/设计稿。
  - 画面 =「渲染」+「示意图」：顶栏 BrandMark + 一句话 tagline + `自动验收 9/9 / DSH PLUGIN / v2.3` 药丸；左「一句话 / 一份资料」玻璃气泡（MD·CSV·XLSX·PDF·IMG）→ 中央「实时预览」合成棋盘（5×3 格、青/紫/金单位、合成弧光、开始游戏/选关/齿轮、**选区准星 + `选区 → AI 直接改`**）；右 **AI 开发引导**浮卡（5 角色头像 `关/数/玩/美/QA` + 制作人、3 条带排名/★首选的方案）；左下 **演示视频 · AI 审片 38** 胶片带；底部 6 格功能图例：一句话生成 / 实时预览选区 / AI 直接改 / AI 开发引导 / 视频审片 / 24 道门禁。
  - 3× 大图（1920×900）用于 README：`docs/poster/preview.{zh,en}.large.webp`；生成说明见 `docs/poster/README.md`（已随 v2.3.1 清理）；旧 `docs/preview.svg` 不再使用，删除。
- **真机验收**：`set_plugin` 重载后 DSH 插件页（深色 + 浅色主题）显示 3 行描述 + 主视觉，旧长文消失、无元数据诊断/回退；图片按页面宽度约 900px 清晰显示、一屏看完无内层滚动；`evidence/v2.3/plugin-intro/` 留前后 + 深/浅实拍。WebP 98/95KB（预算 ≤1MiB / 5MiB 上限）。
- 文档：README 顶部加「插件介绍：一图看懂」+ 大图；`docs/UI-GUIDE.md` §10 新增主视觉说明与文件地图；`docs/PREVIEW.md` 顶部注明插件页只显示一图、本文件仍是完整手册；`CHANGELOG` / `DELIVERY-REPORT` / `evidence/v2.3/README.md` 同步；`.gitignore` 忽略 `docs/poster/build/`。

---

## v2.3.0 · 「星夜工作台」全界面升级（艺术 / 交互 / 可读性）

> 用户原话：「对整个功能 UI 界面进行完整升级优化——美术界面清晰明确，美观，一定要好看。任何不好看或者错位都不想。做到你能做到最高质量美术。非常好看，用户一眼看懂本引擎插件所有功能界面。火力全开，不限预算」。
> 本轮**只升级界面与展示数据**：既有预览 / 选区 / AI 直接改 / 多智能体 / 视频 / 审片能力全部保留，重做渲染层、设计系统、状态与真机验收。证据见 `evidence/v2.3/`，设计规范见 [`docs/UI-GUIDE.md`](docs/UI-GUIDE.md)。

### 全新界面（`client.js` 渲染层 & CSS 整体重写，~3,400 行）
- **「星夜工作台 Starry Studio」设计系统**：深空靛蓝底 + 星云光晕 + 点阵 + 玻璃卡片 + 暖金点缀；自建 token（背景/四级文字/表面/边框/品牌紫蓝/金/绿/玫瑰/角色色/圆角/阴影/动效）；深色默认，浅色通过 `body:not([data-ds-dark-theme])` 覆写（修正了 DSH 主题标记为**无值布尔属性**的坑）；`prefers-reduced-motion` 支持。
- **品牌与图标**：新 `icon.svg`（深靛紫底板 + 白色游戏手柄 + 金/粉/青按键 + 金色星芒）在 20–256px 预览清晰；面板 `BrandMark` 与图标同构；新线性图标集（target / wandSpark / layers / sliders / heart / palette / shield / history / book / rocket 等 40+）。
- **顶部 AppBar**：BrandMark + 标题 + 副标；主操作（AI 引导 / 自动评审开关）+「功能地图」。**功能地图**弹窗：6 大功能卡（实时预览 / 选区修改 / AI 直接改 / 多智能体引导 / 演示视频 / AI 审片，含「怎么用」）、5 组快捷键、刷新界面入口。
- **工程切换**：自绘下拉（搜索、引擎图标、`引擎 · genre · N 关 · 比例`、当前勾、工作区路径、共 N 个工程）；不依赖原生 `<select>`。
- **工具栏**：选区+自动演示分段控件（紫蓝 / 绿色激活态）、构建验收、录制（暖金）、视频（数量角标）、「⋯ 更多」（刷新预览 / 浏览器打开 / 画面比例 自适应·16:9·9:16 / 重新构建 / 功能地图 / 刷新界面 / 快捷键）；≤540 短标签、≤400 两行布局（`构建验收 / 录制 / 视频` 整行）；`data-tip` 自定义 tooltip。
- **录制菜单**：5s 快速片段 / 8s 推荐·完整节奏 / 12s 多波次展示 三卡 + 推荐星标 +「录完顺便做 AI 审片」+ 金色「开始录制」。
- **舞台**：设备框（1px 亮边 + 外晕 + 阴影）；自适应 16:9 / 9:16；加载（BrandMark 双环 + 进度条）、错误（警示 + 重试/构建）、构建（4 步 + 进度）、录制（REC 呼吸点 + 秒数 + 进度）四态盖层；**窄栏（≤540）底部 3 张功能速览卡**（选区 → AI 直接改 / AI 引导（最新 headline）/ 演示视频（数量）），不再让横屏画面被空白包围；状态栏（场景 / 状态 / 分辨率 / FPS / 已构建·有改动 / 实时）。
- **选区模式**：玻璃提示条（悬停时实时更新「点击选中 设置；拖拽可框选任意区域」+ Esc + 退出）；悬停高亮紫边 + 光晕 + 标签（命中按钮/文字/区域）；拖拽框四角手柄 + 尺寸标尺；选区卡片内容重排：缩略图（棋盘格 + 截图 + 文件名）/ 画面 / 命中 + 等宽节点路径 chip / **中心 (59%, 74%) · 占画面 17%×8% · 约 309×76 px**；快捷 chips 带图标（更醒目/改配色/改文案/放大/简化/这是什么）；三出口说明卡；`⌘↵` 发送；错误块（回滚徽标 / 改用发送给 AI）。
- **AI 直接改进度 & 结果**：金色魔杖双环 + 计时；5 步流程（理解选区 → 生成校验 → 应用+备份 → 完整验收 → 保留/回滚，完成/进行中/等待三态）；成功后舞台底部绿色**结果浮卡**（摘要 / 文件 chip / 验收 9/9 / runId / 查看 AI 引导 / 关闭）。
- **视频窗口**：视频历史 tabs（>1 个）、16:9 播放器、元信息 chips、MP4/GIF/分镜/海报链接、**评分环**（≥80 绿 / ≥60 琥珀 / 否则玫瑰，38/100 实例）、结论 tag、摘要、**问题卡**（区域/严重度/问题/证据引用/箭头建议）、**编号建议**（P0–P2 标题+详情）、**亮点 chips**；空态插画 + 三步说明 + 录制 CTA；扫描态（scanline 动画 + 进度）；「AI 审片完成」toast 在窗口打开时切到顶部避免遮 footer。
- **AI 开发引导**：Hero 卡（eyebrow、来源 tag、聚焦 tag、已更新 tag、18px 标题、assessment、**评审团 5 角色胶囊** + 5/5 完成、触发/时间/模型/已评审次数 meta）；分区标题（色块图标 + 数量 + 渐隐线）；亮点绿卡、问题卡（严重度 + 证据引用）、分歧卡（角色头像+立场 + **制作人取舍**）、方案卡（排名渐变徽章 / 首选星标 / 类别·工作量·影响·文件数 tags / 为什么现在做 / 展开：依据、编号步骤、**相对路径**文件 chips、风险；采用并执行 / 放入输入框 / 复制方案 / 展开收起；已发送绿条）；「需要你拍板」；**角色意见**手风琴（verdict + findings（严重度点/证据）+ 提案）；**历史评审**菜单（回看 + 琥珀提示条 + 回到最新，不误报已更新）；自动评审、聚焦预设单行滚动、重新分析；空态 / 运行态（5 角色瓦片 + 骨架）/ 错误态。
- **其他**：选区/方案发送失败等 toast 统一玻璃胶囊；所有弹层支持 Esc / 点遮罩关闭；加载/错误/无工程/未构建空态全部重新设计（无工程欢迎页含 6 功能卡 + 让 AI 创建第一个游戏 + 工作区路径）；无工程/加载等状态使用同一套视觉。

### Host / 数据补充（支撑界面）
- **角色意见更丰富**：修复 `director.mjs` 保存 review 时把 `review.roles` 覆盖为精简字段（丢失 findings/proposals）的问题；现在 `review.roles[]` 带 `findings`（issue/evidence/severity，最多 4）与 `proposals`（title/why/effort/impact，最多 2）；`disagreements[]` 增加 `takeaway`（提示词 + 归一化）。
- **视频审片完整展示**：`listVideos()` 现在合并每条视频的完整 `review.json`（此前 state 里只有 meta 摘要 → 界面看不到 issues/suggestions）；视频审片 token 预算 1400→2800，并在 JSON 截断时用「精炼输出」提示再试一次（本次实测第一次截断降级 → 修复后 10.2s 成功：38 分 / 建议返工 / 7 问题 / 5 建议 / 4 亮点）。
- **预览壳页**：加载/错误盖层换为 BrandMark 双环 + 渐变进度条，与应用内加载态一致。
- **版本**：`package.json`、`engine/studio/hub.mjs`（health 版本 2.3.0）、`locale/zh.json`、`locale/en.json`、README / CHANGELOG / DELIVERY-REPORT / docs 全同步 2.3.0。

### 真机验收（DSH Desktop 1920×1080；证据见 `evidence/v2.3/`）
- 宽屏全屏右栏（830+830）与普通分屏（~448+448）截图核对，无横向溢出/错位；功能地图、工程菜单、录制菜单、选区悬停/卡片、历史评审、角色意见、浅色主题均实拍。
- 真实 **AI 直接改**：标题页「设置」按钮（309×76）→ 37s 通过：delivery=pass、9/9 检查、`GameApp.ts` 1 处、runId `20261215-143913-26757-0cbfe8`；结果浮卡 + 自动刷新到新构建；随后自动评审（45s）触达并显示新评审横幅/绿点。
- 真实 **8s 录制 + AI 审片**：第 5 关 三路激战 → MP4/GIF/海报/3×2 分镜；审片 10.2s 成功（38 分）；视频窗口可滚动看全 9 张审片卡内容。
- 历史评审切换/回最新、`Esc`、重载后状态、5 次评审历史、`samples/tower-merge` 快改/构建/录制链路均正常；提交前已恢复样例原状，运行时数据归档 `evidence/v2.3/`。
- 已知局限与后续：见 `docs/UI-GUIDE.md` §8（浅色 best-effort、极窄 <400 未逐像素实测、视频无音频、审片偶发截断已缓解）。

---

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
