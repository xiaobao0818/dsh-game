# 界面设计指南 · 星夜工作台（Starry Studio）v2.3

> 小宝游戏引擎 v2.3 对**整个插件界面**做了一次完整升级：右侧栏「游戏预览」与「AI 开发引导」、顶栏入口、选区卡片、视频窗口、功能地图、加载/空/错误状态、插件图标、预览壳页，全部按同一套设计语言重做。
>
> 目标很直接：**美术界面清晰、明确、好看；任何宽度都不错位；用户一眼看懂这个插件的全部功能。**
>
> 实现全部在单文件 [`client.js`](../client.js)（CSS 设计 token + 组件化 JSX）；设计验收用真实的 DSH Desktop 逐屏截取，见 [`evidence/v2.3/`](../evidence/v2.3/README.md)。

![v2.3 全屏右侧栏：游戏预览 + AI 开发引导](../evidence/v2.3/screenshots/01-preview-and-director-wide.jpg)

---

## 1. 一眼看懂：功能地图

插件的能力都在对话右侧栏与顶栏「游戏」入口里。第一次打开时，右上角的 **功能地图** 会把这张表变成可扫读的卡片；窄栏的预览舞台底部也会出现 3 张快捷卡（选区 / AI 引导 / 演示视频），把「下一步能做什么」摆在眼前。

| 功能 | 在哪里 | 一眼怎么认 | 背后做什么 |
|---|---|---|---|
| **关卡编辑器** | v3 自研工程 → 更多 → 关卡编辑器 | 选关、调参数、独立试玩和试跑 | 导出改动交给 game_spec 的 preview 和 update，详见[原生开发](NATIVE-V3.md) |
| **实时预览** | 顶栏「游戏」→「游戏预览」；舞台中央的设备框 | 实时画面 + 底部状态栏（场景 / 分辨率 / FPS / 已构建 / 实时） | HTML 源码直出，Cocos 加载 `build/web-mobile`；源码/构建 stamp 变化自动刷新；`⌥⌘↩` 全屏右栏最大化画面 |
| **选区修改** | 工具栏「选区」；悬停高亮、点选、拖拽框选 | 蓝色十字准星 + 悬停标签「按钮「设置」」+ 尺寸标尺 | 实时 canvas 裁剪 + 命中测试（`uiInventory` / 旧 `buttons`）→ 选区截图 + 节点路径 + 归一化坐标 |
| **AI 直接改** | 选区卡片 →「AI 直接改」 | 金色魔杖图标；进度页 5 步流程 + 计时；成功后舞台底部绿色结果卡 | 构建模型精确 find/replace → 备份 → 改源码 → 完整 `check`（9 项，Cocos 含构建/仿真/浏览器/视觉/Bot/审计）→ 失败自动回滚 |
| **发送给 AI / 放入输入框** | 选区卡片右下角主按钮 / 次按钮 | 紫蓝渐变「发送给 AI 修改」；浅色「放入输入框」 | 发送 = 带截图的真实用户消息（`agent.followup`）；放入输入框 = 先编辑提示词再发 |
| **AI 开发引导** | 「AI 引导」标签；预览面板的「AI 引导」按钮 | 品牌紫渐变卡片：现状判断 + 评审团 5 角色 + 3–5 个方案 | 5 角色（关卡/系统/玩家/美术/QA，附截图）+ 制作人综合；自动评审；历史评审可回看；角色意见含 findings + 提案 |
| **演示视频** | 工具栏「录制」→ 5/8/12 秒；「视频」窗口 | 胶片图标 + 暖金；视频窗口含播放器、素材链接、历史视频切换 | 无头 Chrome 真实录制 → MP4 / GIF / 海报 / 3×2 分镜；`录制` 菜单可勾选「录完顺便做 AI 审片」 |
| **AI 审片** | 视频窗口底部 / 空态 CTA | 分数环（38/100 玫瑰红 = 建议返工）+ 问题卡 / 建议 / 亮点 | 多模态模型看海报 + 分镜 + GIF 关键帧 + 验收数据 → 评分 / 结论 / 摘要 / 问题（带证据）/ 建议 |
| **重新构建并验收** | 工具栏「构建验收」；源码变旧时出现的琥珀色横幅 | 锤子图标；构建时舞台盖层显示 4 步 | Cocos CLI 构建 → 运行时仿真 → 浏览器验收 → 视觉 / Bot / 审计 |
| **功能地图 / 快捷键** | 两个面板右上角「功能地图」；「⋯ 更多」 | 书本图标；打开 6 功能卡 + 5 组快捷键 + 刷新界面 | 新手 30 秒看懂全部入口；`⌥⌘↩` 全屏、`⌘\` 分屏、`⌥⌘B` 收起、`Esc` 退出弹层、`⌘↵` 发送选区 |
| **工程切换 / 历史评审** | 工程条（点击展开搜索菜单）；引导面板「历史评审 N」 | Cocos 紫色立方 / HTML 青色代码图标；选中带勾；历史带来源标签 | 10 个工程可搜索切换；评审历史最多 12 次，可回看后一键「回到最新评审」 |

![功能地图（6 大能力 + 快捷键）](../evidence/v2.3/screenshots/03-feature-map.jpg)

---

## 2. 设计语言：「星夜工作台 Starry Studio」

### 2.1 气质与原则

- **深空靛蓝底 + 星云光晕 + 玻璃卡片 + 暖金点缀**：专业游戏工作台的气质，安静、有层次，不抢游戏画面的主角位置。
- **一屏一个主角**：预览的舞台、引导的 Hero 卡分别是每个面板唯一的高对比焦点；其余信息用低对比卡片分层。
- **宽窄都成立**：右侧栏可能只有 330px，也可能是 830px；用 CSS **容器查询**（不是媒体查询）驱动布局，不依赖窗口宽度。
- **可扫读优先于装饰**：分区标题带图标色块 + 数量 + 渐隐分隔线；状态一定有文字（不只是颜色）；主操作固定为紫蓝渐变、AI 直接改为金色、成功为绿色、警告为琥珀。
- **零原生控件依赖**：原生 `<select>` 换成自绘工程菜单；原生 `title` 之外补 `data-tip` 悬浮提示；开关、分段控件、chip、进度条全部自绘。

### 2.2 颜色 Token

全部定义在 `.xb-root` 上（深色为默认），浅色通过 `body:not([data-ds-dark-theme]) .xb-root` 覆写。**注意 DSH 的暗色标记是 `body[data-ds-dark-theme]`（存在即为暗色，值可能为空）**，不要写 `="true"`。

| Token | 深色 | 浅色 | 用途 |
|---|---|---|---|
| `--xb-bg` | `#0b0e18` | `#f2f4fb` | 面板底 |
| `--xb-surface` / `-2` / `-3` | `#111627` / `#161c31` / `#1d2440` | `#ffffff` / `#f5f7fd` / `#e9edf9` | 卡片 / 浮起 / 胶囊 |
| `--xb-text` / `-2` / `-3` / `-4` | `#f2f4fb` / `#bcc5da` / `#8a94ad` / `#69738c` | `#101828` / `#475467` / `#667085` / `#98a2b3` | 正文四级 |
| `--xb-violet` / `--xb-blue` / `--xb-cyan` | `#8b7bff` / `#5b8cff` / `#3dd6ff` | 同色 | 品牌、选区、信息 |
| `--xb-gold` / `--xb-amber` | `#ffcf5c` / `#ffb84d` | 同色 | 录制、AI 直接改、首选方案 |
| `--xb-green` / `--xb-rose` / `--xb-pink` | `#3ddc97` / `#ff7b93` / `#ff7ad9` | 同色 | 成功 / 高危 / 玩家角色 |
| `--xb-grad` | `135deg, #7c6cff → #5b7cff → #4fa7ff` | 同 | 主按钮 / 选中态 / 品牌标识 |
| `--xb-grad-gold` | `135deg, #ffd77a → #ff9f43` | 同 | 录制主 CTA |

语义色永远配文字/图标：例如「高/中/低」既有颜色点与色块，也有文字；「已构建」是绿色勾，`有改动` 是琥珀警告，`实时` 是绿点。

### 2.3 字体与节奏

- 字体：`-apple-system, "SF Pro Text", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC"`；数字统一 `font-variant-numeric: tabular-nums`（FPS、坐标、评分、方案序号、计时）。
- 字号：面板标题 14.5 / Hero 标题 18（窄屏 16.5）/ 卡片标题 12.4–14 / 正文 11.8–12.8 / 说明 10.4–11.5 / 微标签 9.8–10.4。避免 < 9.5px 的可读性下限。
- 间距：4 的倍数为主（4 / 6 / 8 / 10 / 12 / 14 / 18）；面板内边距 14，窄屏 11；卡片内边距 11–12；卡片间距 10。
- 圆角：胶囊 999；按钮 9–11；卡片 14–16；Hero 18；弹层 20–22；设备框 14。
- 阴影：`--xb-elev`（卡片）、`--xb-shadow`（弹层）、`inset 0 1px 0 rgba(255,255,255,.07)` 高光；浅色用更淡的墨色阴影。
- 背景：`radial-gradient` 星云（左上紫 / 右上蓝）+ 22px 点阵（上半渐隐）；舞台有自己的暗色「影院」底 + 20px 点阵 + 中心微光，始终深色，保证游戏画面的对比。

### 2.4 动效

- 统一缓动：`cubic-bezier(.2,.9,.3,1)`；入场 0.16–0.26s（`xbUp` 上浮 + 淡入）；`xbPop` 菜单缩放。
- 有意义的动态：选区准星脉动、加载品牌标识双环旋转 + 进度条不确定态、录制 REC 红点呼吸、AI 直接改轨道环旋转 + 流程步进、视频审片扫描线、`已更新` 4.6s 后自动消失。
- `prefers-reduced-motion: reduce` 下所有动画/过渡缩短到 0.001s。

### 2.5 品牌标识与图标（v2.6.0 · 星核小宝）

- **品牌**：**小宝 · 星核小宝** —— 「把一句想法，捏成一个世界。」卷毛是星云，星环是星夜工作台，掌心的星核是正在诞生的世界。完整品牌手册见 [`docs/BRAND.md`](BRAND.md)，品牌板见 [`docs/icon-showcase.png`](icon-showcase.png)、README 头图 [`docs/readme-hero.png`](readme-hero.png)。
- **插件图标** [`icon.svg`](../icon.svg)：以小宝的真实照片为原型 —— 暖杏色蓬松卷毛、垂耳、黑亮圆眼 / 吐舌笑、海军蓝 × 奶油白条纹毛衣；**双爪捧着星核**（深靛蓝球 + 金环 + 四角金星 + 星云漩涡）、头顶**灵感星**、倾斜**星环**（青 → 紫 → 金）。**不加手柄 / 星笔**。36×36 viewBox、透明底、31.1 KB、181 个矢量形状 / 20 个本地渐变（无文字/脚本/外链）。
- **遵循 DSH `artwork.md`**：不画底板，由 Plugin Manager 自绘圆角深色底板；深/浅底与 80/56/40/30/24/20px 预览见 [`icon-showcase.png`](icon-showcase.png)（另附透明 [`icon-1024.png`](icon-1024.png)）。
- **面板 BrandMark**：`client.js` 的 `BrandMark` 用同一份 `icon.svg`（`BRAND_ICON_SVG` → `data:image/svg+xml` → `<img>`）装进深空靛蓝小底板；v2.6 底板加入暖金 / 冷白双径向星场。两个面板 appbar、功能地图、加载/空态与顶栏入口按钮全部同步。
- **DSH 实拍**：插件详情页 / 插件列表行 / 工作台面板头三处均用 CUA 验证（[`evidence/v2.6-brand/README.md`](../evidence/v2.6-brand/README.md)）。
- **线性图标**：24×24 手写 SVG path（`ICON_PATHS`），1.8 描边、圆头圆角；功能图标都有语义：选区=target、AI 直接改=wandSpark、AI 引导=sparkles、视频=video/film、构建=hammer、历史=history、角色=layers/sliders/heart/palette/shield。

---

## 3. 布局与自适应

```
.xb-root (container-name: xb; 100% 高；flex column)
├─ .xb-appbar        BrandMark + 标题/副标 + [AI 引导 / 自动评审开关] [功能地图]
├─ .xb-context       工程切换条 (+ 引导面板: 历史评审)
├─ .xb-focusbar      (仅引导) 聚焦输入 + 重新分析 + 快捷聚焦 chips
├─ .xb-tools         (仅预览) [选区|自动演示] [构建验收][录制][视频 N] … [⋯ 更多]
├─ .xb-banners       新评审 / 源码变旧 / 构建中（带图标色的横幅）
├─ .xb-stage-wrap    舞台 + 状态栏 + 弹层（选区卡片 / 视频窗口 / 结果卡 / toast）
├─ .xb-guide-body    引导内容（唯一滚动容器）
└─ .xb-toast / FeatureTour modal
```

**容器查询断点**（对 `.xb-root` 生效）：

| 断点 | 调整 |
|---|---|
| `≤ 540px` | 隐藏副标题；工具按钮改用短标签（构建 / 录制 / 视频）；stage 底部出现 **3 张功能速览卡**（选区 / AI 引导 / 演示视频），舞台加 `padding-bottom` 让设备框上移；Hero 标题降一档；sheet 缩略图收窄；功能地图改单列 |
| `≤ 400px` | 工具栏变**两行**：第一行 [选区|演示] … [⋯]；第二行 `构建验收 / 录制 / 视频`（`flex-basis:100%` 的 `.xb-tools-extra`）；sheet 变上下布局 + 主按钮整行；故事/审片字号微调 |
| `宽屏 ≥ 541px` | 完整标签 + 单行工具栏；舞台只留设备框（不留速览卡），画面最大化；功能地图 2 列 |

**真实宽度验证**：全屏右栏 `830 + 830`（两张 16:9 卡片并排，游戏框约 815×458）；普通分屏 `约 448 + 448`（两面板各一屏，工具单行 + 速览卡）；窄分屏 `≈ 320` 依赖 ≤400 规则（两行工具栏、上下结构 sheet）；这些都用真机截图/检查确认。

---

## 4. 组件清单

| 组件 | 关键细节 |
|---|---|
| **BrandMark** | 纯 CSS 渐变 + 内联 SVG；不依赖外部图片；`glow` 光晕层 |
| **工程切换 `ProjectSwitcher`** | 自绘 listbox：搜索（工程 > 5 个时出现）、引擎图标、标题、`Cocos/HTML · genre · N 关 · 比例`；选中行渐变底 + 勾；底部显示工程数 + 工作区路径；点击外部/Esc 关闭；焦点可见 |
| **工具条** | 分段控件（选区 / 自动演示）：激活态分别是紫蓝渐变 / 绿色渐变；构建锤、录制暖金描边、视频带数量角标；`⋯` 菜单：视图（刷新预览 / 浏览器打开 / 画面比例自适应·16:9·9:16）、重新构建、功能地图、刷新界面、快捷键提示；右上 `data-tip` 自定义 tooltip |
| **录制菜单** | 3 张时长卡（5s 快速片段 / 8s 推荐·完整节奏 / 12s 多波次展示）+「录完顺便做 AI 审片」+ 提示 + 金色主按钮 |
| **舞台** | 设备框：1px 亮边 + 5px 外晕 + 深阴影；16:9 或 9:16 自适应 `ResizeObserver` 计算像素宽高；四态盖层：加载（BrandMark 双环 + 进度条）、错误（警示 + 重试/构建）、构建（4 步 + 进度）、录制（REC 呼吸点 + 秒数 + 进度） |
| **选区模式** | 顶部玻璃胶囊条：「点击选中 设置；拖拽可框选任意区域」+ `Esc` + 退出；悬停：紫边 1.5px + 内高光 + 发光 + 标签「按钮「设置」」（命中元素时贴边自动上下翻转）；拖拽框：四角手柄 + 尺寸标尺；暗化遮罩 + crosshair |
| **选区卡片（底部 sheet）** | 顶边渐变线；标题栏（十字准星图标 + 标题 + 副标 + 关闭）；左缩略图（棋盘格底 + 截图 + 文件名）右事实（画面 / 命中 + 等宽节点路径 chip / 选区「中心 (59%, 74%) · 占画面 17%×8% · 约 309×76 px」）；「想怎么改？」textarea（⌘↵ 发送）+ 6 个快捷 chip（更醒目/改配色/改文案/放大/简化/这是什么）；**3 种出口说明卡**（发送给 AI / AI 直接改 / 放入输入框）；底部左侧「重新选择 / 复制描述 / 功能地图」，右侧「放入输入框 / AI 直接改 / 发送给 AI 修改」；错误时红色错误块 + 回滚徽标 + 「改用发送给 AI」 |
| **AI 直接改进度** | 金色魔杖 + 双环轨道 + 计时 chip；5 步流程（理解选区 → 生成校验 → 应用+备份 → 完整验收 → 保留/回滚），完成 = 绿勾「完成」、当前 = 渐变编号「进行中」、未到 = 「等待」；进度条 + 「预计流程 · HTML 约 5–15s / Cocos 约 40–90s」 |
| **结果浮卡** | 舞台底部绿色玻璃卡：✓ 图标 + 「AI 已直接修改并通过验收」+ 37s + 摘要 + 文件 chip + `验收 9/9` + `runId` + 「查看 AI 引导」/关闭；可关闭，不阻塞预览 |
| **视频窗口** | 胶片图标标题 + 视频切换条（>1 个视频时缩略图 tabs）；16:9 播放器 + 元信息 chips（关卡/时长/分辨率/引擎）；操作链接（MP4/GIF/分镜/海报）；审片卡：分数环（颜色按分数：≥80 绿、≥60 琥珀、否则玫瑰）+ 结论 tag + 模型/时间 + 摘要 + 问题卡（严重度点/问题/证据引用/箭头建议）+ 编号建议（P0/P1/P2）+ 绿色亮点 chip；空态：插画 + 3 步说明 + 录制/审片 CTA；扫描态：扫描线动画 + 进度 |
| **引导 Hero** | 紫蓝星云卡：eyebrow `AI DIRECTOR · 现状判断` + 来源 tag + 聚焦 tag + 已更新 tag；18px 标题；assessment；评审团 5 个角色胶囊（角色色 + 图标 + 成功点）+ `5/5 角色完成`；meta（触发方式、时间、模型、已评审次数） |
| **方案卡** | 排名徽章（首选=渐变）；标题 + `首选` 星形 tag；一句话；tags（类别 / 工作量 / 影响 / 文件数）；「为什么现在做」；默认仅首选手风琴展开：依据（引用）/ 执行步骤（编号）/ 可能涉及（相对路径 chips）/ 风险（琥珀块）；操作：`采用并执行` 主按钮、`放入输入框`、`复制方案`、右侧「展开/收起依据与步骤」；已发送绿条 |
| **角色意见** | 手风琴：标题 + 5/5 tag + 提示；展开后 5 张角色卡：色块图标、名称、完成耗时、verdict、带严重度点的 findings（问题 + 证据）、「提案：」列表 |
| **历史评审** | 工程条右侧「历史评审 N」；菜单：headline + 来源 tag + 时间 + 方案数；当前带勾；回看历史时顶部琥珀条「正在查看历史评审 · 时间」+「回到最新评审」；回看历史不触发「已更新」 |
| **功能地图** | 720px 弹窗：BrandMark + 标题 + 6 功能卡（编号/图标/标题/说明/怎么用）；5 组快捷键；提示；版本号 + 「刷新界面」+「开始使用」；遮罩点击/Esc 关闭 |
| **Toast** | 底部居中玻璃胶囊（视频窗口打开时切换为顶部，避免盖住窗口 footer）；成功/错误/紫/金四类图标 |
| **顶栏入口** | 20px BrandMark + 「游戏」+ 有工程时渐变小圆点；`title` 含当前工程名；首次进入工作区有工程时自动打开一次工作台 |

---

## 5. 状态覆盖

- **加载**：面板首屏 = 旋转环 + BrandMark + 「正在连接游戏工作台…」；预览 iframe 首载 = 舞台加载盖层；视频审片 = 扫描态。
- **错误**：面板连不上（重试 / 刷新界面 / 功能地图）；预览加载失败（重试 / 构建）；构建失败 toast + 横幅；发送失败错误块；AI 直接改失败 = 错误块 + 回滚徽标 + 改用发送给 AI；视频审片失败 = 规则引擎降级（明确标注来源）。
- **空态**：无工程 = 欢迎页（6 功能卡 + 让 AI 创建第一个游戏 + 工作区路径 + 功能地图）；Cocos 未构建 = 琥珀锤子 art + 说明 + 构建 CTA；无引导 = 5 角色预览 + 开始分析；无视频 = 插画 + 3 步 + 录制 8 秒 CTA；无审片 = 扫描卡 + 「AI 审片」CTA；历史为空。
- **加载中并发**：构建/录制/快改时禁用相关按钮；重新评审时保留上次结果并显示「正在重新评审，下方为上一次结果…」。
- **数据过期**：源码比构建新 → 琥珀横幅 + 一键重新构建；HTML 直接实时无需构建。

---

## 6. 无障碍与国际化

- 可操作元素都是真实 `<button>` / `<input>` / `<textarea>` / `<a>`；`aria-label`、`aria-expanded`、`aria-haspopup`、`role="switch"`、`aria-checked`、`role="dialog"` 按语义使用。
- 键盘：`Esc` 关闭功能地图 / 视频窗口 / 选区卡片 / 录制、更多菜单 / 退出选区；`⌘↵`（Ctrl+Enter）在 textarea 中直接「发送给 AI 修改」；`Enter` 在聚焦输入中重新分析；所有控件 `:focus-visible` 2px 紫色 outline。
- 对比度：正文 ≥ 4.5:1（深色）；技能色只做强调，文字始终可读；浅色主题针对 eyebrow、严重度标签、角色图标做了对比度覆写。
- 中英双语（`DICT.zh` / `DICT.en`）：全部新组件键都有英文；窄屏短标签（选区 / 演示 / 构建 / 录制 / 视频 / 引导 / 导览）也有对应英文。
- 触控/点击目标：工具栏按钮高 28–32px，chip 26px，主按钮 32–36px；在桌面端足够舒适。
- 动效尊重 `prefers-reduced-motion`。

> 浅色主题是「best effort」：通过 DSH 主题切换实测过一版（`13-light-theme.jpg`），深色为默认与主要验收目标。

---

## 7. 设计验收记录（2026-12-15，真机 DSH Desktop，1920×1080）

| 验收项 | 方法 | 结果 |
|---|---|---|
| 宽屏全屏右栏（两栏并排） | `⌥⌘↩` 展开，`evidence/v2.3/screenshots/01` | ✅ 830+830，Hero/工具/舞台/状态栏对齐；无横向溢出 |
| 普通分屏（左右两标签） | 还原右栏，`02` | ✅ ~448 宽：单行工具 + 舞台 3 张速览卡；引导 Hero/方案/角色正常换行 |
| 功能地图 | 点「功能地图」，03 | ✅ 6 卡 + 5 组快捷键；在预览/引导两侧都能打开 |
| 选区 → 卡片 | 「选区」→ 悬停「设置」→ 点击 | ✅ 高亮 + 标签；裁剪 309×76；节点路径、中心/占比/像素；Esc 关闭 |
| AI 直接改 | 点快捷 chip「更醒目」→「AI 直接改」 | ✅ 进度 5 步/计时；37s 后通过：`delivery=pass`、9/9 检查（structure/sim/build/runtime-sim/browser/flow/visual/bot-batch/audit）、runId `20261215-143913-26757-0cbfe8`；源码 `GameApp.ts` 改 1 处；结果浮卡 + 预览自动刷新到新构建 |
| 选区错误/回滚 UI | 设计走查 + 实际 quick-edit 失败路径（v2.2 已测） | ✅ 错误块 + 回滚徽标 + 「改用发送给 AI」按钮（未在 v2.3 测试中触发失败） |
| 自动评审触发 | 快改完成 → 自动评审（约 45s） | ✅ 新评审到达：AI 引导按钮绿点 + 预览横幅「导师已更新建议」+ 查看方案；已评审计数 +1 |
| 角色意见 | 展开「5 位角色意见」 | ✅ 5 角色 verdict + findings（含严重度点、证据）+ 提案；来源 `multi-agent 5 角色` |
| 历史评审 | 「历史评审 5」→ 点旧评审 → 回到最新 | ✅ 旧评审加载 + 琥珀提示条；不误报「已更新」 |
| 视频录制（8s，自动演示 + AI 审片） | 录制菜单 → 开始录制 | ✅ REC 盖层；约 14s 生成视频并打开窗口；AI 审片第一次因 JSON 截断降级（已暴露）；提高预算 + 精简重试后 10.2s 成功：38 分 / 建议返工 / 7 个问题 / 5 条建议 / 4 个亮点 |
| 视频窗口滚动与全量审片 | 打开有完整审片的视频 → 滚轮 | ✅ 修复视频列表只带摘要的问题后（`listVideos` 合并 `review.json`），审片卡高度正常、可滚轮查看全部问题/建议/亮点；滚动条可见 |
| 工程菜单 | 打开工程条 | ✅ 10 个工程、搜索框、引擎图标、当前勾、工作区路径 |
| 录制菜单 | 打开录制 | ✅ 3 时长卡 + 推荐星标 + 审片勾选 + 金色主按钮 |
| 浅色主题 | DevTools 移除 `body[data-ds-dark-theme]` 后截图 13 | ✅ 面板变浅色、文字/严重度/角色图标对比度可读；舞台保持深色影院底 |
| 无工程 / 未构建 / 加载 / 错误 / 空视频 / 空审片 / 历史空 | 代码走查 + 空态截图与组件样式（部分状态由真实数据触发：空视频/空审片/扫描中/加载/新评审） | ✅ 均有专门设计态；无工程欢迎页用同一套卡片与 CTA |
| i18n | 切换 `en` 走查 DICT（全部键）+ 短标签 | ✅ zh/en 键集一致（脚本比对无缺键） |
| 语法/回归 | `node --check client.js`、`node --check engine/studio/*.mjs`、真机 reload | ✅ 无控制台运行时错误（旧版 React `allowFullScreen` 警告已移除） |

原始截图在 [`evidence/v2.3/screenshots/`](../evidence/v2.3/screenshots/)；本次快改/视频/评审的证据在 `evidence/v2.3/quick-edit/` 与 `evidence/v2.3/video-demo/`。

---

## 8. 已知局限（诚实说明）

- **选区卡片首次出现时位于舞台底部**；在极矮的窗口（< 560px 高）sheet 会贴满可用高度，需要滚动（正常 1080p 下 450px 高，完整可见）。
- **自定义 tooltip**（`data-tip`）仅在少数 icon-only 按钮上使用；其余按钮保留原生 `title` 作为无障碍兜底。悬浮在 `⋯` 上时提示出现在下方，若靠近窗口底部可能被裁切（实测 1080p 正常）。
- **浅色主题**做了专门覆写与一次实机切换检查，但默认设计目标仍是 DSH 深色主题；极浅色下的少量彩色边线/渐变强度未逐屏像素验收。
- **视频 `<video controls>`** 依赖浏览器原生控制条；录制视频没有音频，海报/分镜由 ffmpeg 生成。AI 审片偶发 JSON 截断：已提高 token 预算到 2800 并加一次「精炼输出」重试；仍失败会明确标注「规则引擎降级」而不是伪装成 AI 结论。
- **窄栏 320–400px** 已按容器查询实现两行工具栏/单列布局，但真机只覆盖到约 448px 分屏与 830px 全屏；更窄的极限宽度未逐像素截图。
- Windows / Linux 未实机验证（界面用系统字体回退与 Chromium 标准能力：container query、ResizeObserver、backdrop-filter）。
- 插件列表图标（`icon.svg`）的大小由 DSH 插件中心决定；v2.6.0 星核小宝图标用 80/56/40/30/24/20px 多尺寸 + 深/浅底预览（`docs/icon-showcase.png`），并实拍 DSH 插件详情与插件行确认。

---

## 9. 文件地图 / 如何继续迭代

| 位置 | 内容 |
|---|---|
| `client.js` | 头部注释；`DICT`（中英）；`ICON_PATHS` + `Icon`；`BrandMark`；`CSS` 字符串（tokens → 组件 → 弹层 → 引导 → 功能地图 → 容器查询 → 浅色覆写 → 减少动效）；`ProjectSwitcher`、`FeatureTour`、`ScoreRing`、`QuickSteps`、`SelectionSheet`、`VideoReviewPanel`、`VideoModal`、`PreviewBody`、`GuideBody`、`HeaderGameButton`、`apply` |
| `engine/studio/director.mjs` | 角色 findings/proposals 进入保存后的 `review.roles`；分歧 `takeaway` 随 `disagreements` 落盘 |
| `engine/studio/video.mjs` | 视频审片：2800 token + 截断后的「精炼 JSON」重试；`listVideos` 合并完整 `review.json` 给前端 |
| `engine/studio/shell.mjs` | 预览壳页加载/错误盖层升级（BrandMark + 双环 + 渐变进度条） |
| `icon.svg` | 插件图标：**星核小宝**（36×36 透明底；BrandMark 与它同稿） |
| `docs/icon-showcase.png` / `docs/icon-1024.png` / `docs/readme-hero.png` / `docs/BRAND.md` | 品牌板（1600×1080）/ 透明 PNG / README 头图 / 品牌手册。逐条设计与实拍：[`evidence/v2.6-brand/`](../evidence/v2.6-brand/README.md) |
| `docs/DETAIL.zh.md` / `docs/DETAIL.en.md` | 插件详情页的「介绍」：**只有一行 3D 封面图**（中 / 英各一份，alt 完整描述）；`locale` 的 `meta.detail` 指向它们 |
| `docs/preview3d.zh.webp` / `preview3d.en.webp` | 1280×720 3D 概念封面（由 `intro3d/cover.html` + `stills/step-01-concept.webp` 合成；~114 KB）；详情区 `.document` 内一屏看完 |
| `engine/studio/intro3d/` | **3D 概念演示《星陨之门》**：`scene.js` / `app.js` / `index.html`（HUD + 4 阶段 + i18n）/ `cover.html` / `stills/` / `tools/`；实机入口 `GET /intro3d/*`（hub）；说明见 `docs/3D-SHOWCASE.md` |
| `client.js` 的 `Intro3DSection` / `Intro3DBadge` | `plugins.detail.section`：实时 iframe + 六工序卡片 + 24 门禁表盘；`plugins.detail.badge`：标题旁「▶ 3D 实机演示」滚到演示 |
| `docs/PREVIEW.md` | 工作台完整操作手册 / API / 安全 / 验证 |
| `evidence/v2.3/` | 本轮 16 张截图、演示视频与审片 JSON、快改结果 JSON |

**改 UI 的流程**：改 `DICT` 文案 → 改 `CSS` 的 token/组件类 → 改对应子组件的 JSX → `node --check client.js` → 重载插件/刷新页面（面板「⋯ 更多 → 刷新工作台界面」或 DevTools `location.reload()`）→ 在 DSH 真机按 `01/02/03/05/08` 的顺序重拍关键状态。

**容易踩的坑**：
1. DSH 主题是 `body[data-ds-dark-theme]` **布尔属性**；写成 `="true"` 会让深色主题下错误地落到浅色分支。
2. 在 flex 列滚动容器（`.xb-guide-body` / `.xb-tour-body` / `.xb-sheet-body` / `.xb-card-body`）里，子元素默认会被压缩；务必保持 `flex-shrink: 0`（已统一写在尾部规则）。
3. 面板使用 `container-type: inline-size`，不要在 `.xb-root` 内部再用 `position: fixed` 的弹层；弹层用根级 absolute 或舞台级 absolute。
4. 新加中英键务必两边都加；`DICT` 键集合可直接用脚本比对（本轮 317 个键，zh/en 完全一致）。
5. 历史评审/新评审的「已更新」判定看 `review.id === latestIdRef.current` 且 `createdAt` 更大——回看历史不应点亮它。


---

## 10. 插件详情页「介绍」· 3D 概念演示《星陨之门》

v2.3.1 起，DSH 插件页（插件 → 小宝游戏引擎）的介绍不是长文、也不是一张 2D 图，而是 **一场在插件页内实时渲染的 3D 概念演示 + 六道制作工序**。3D 为介绍用概念视觉；引擎当前产出 HTML5 / Cocos 3.8 游戏（页面与 description 均已标注）。

### 页面结构（自上而下）
1. **3 行描述**（`locale/*.json` 的 `meta.description`）：3D 概念演示 + 六工序 → 真实工作流 → 边界。
2. **3D 封面**（`docs/DETAIL.*.md` 一行图片 → `docs/preview3d.*.webp`，1280×720）：`星陨之门` 标题 lockup + 一句话 + 六工序 flow chips + 场景（`cover.html` 用 clean still 合成）。
3. **标题旁徽标**「▶ 3D 实机演示」：`plugins.detail.badge` 槽位（`Intro3DBadge`），点击平滑滚到 3D 区块。
4. **3D 实时演示区块**：`plugins.detail.section` 槽位（`Intro3DSection`，在来源信息之后）：
   - `INTERACTIVE · 3D SHOWCASE` / 「一部 3D 游戏，是怎么做出来的？」/ 一句说明；
   - 16:9 `<iframe src="<hub>/intro3d/?lang=zh|en">`，`aspect-ratio:16/9`，`border-radius:16`，边框/阴影用页面 token；加载前显示「正在连接 3D 实时渲染…」；无 hub 时优雅显示空态；
   - 提示行：实时渲染 · WebGL 2 / PBR / Bloom / 0 张预渲染素材；移动鼠标看镜头视差；
   - `MAKING OF · SIX STEPS` 六张卡片（01 概念 → 02 白模 → 03 线框 → 04 灯光 → 05 成片 → 06 交付）：前五张来自 `intro3d/stills/step-0*.webp`（同一个场景的确定性截帧；05 有 en 专用 `step-05-final-en.webp`），第 6 张是纯 CSS/SVG 的 24 门禁表盘；
   - 脚注说明：3D 为概念演示；真实工作流 = 星夜工作台（预览 / 选区 AI 改 / 5 角色引导 / 视频审片 / 24 门禁）。
5. **iframe 内部**（`intro3d/index.html`，900×506 在 DSH 中实测）：
   - 游戏 HUD：品牌 `星陨之门 / STARFALL GATE / 永夜回响`、`3D · CONCEPT SHOWCASE · REALTIME`、实时预览 pill + FPS + `WebGL 2` + `HDR · PBR · BLOOM`；Boss 条（星陨守卫 · 守望者 LV.30 · STAGE 1/3）；角色 HUD（星行者 Lv.12 · HP / 星能）；4 技能位；主线目标；底部小字；
   - **制作阶段面板**（右侧）：`01 白模 → 02 线框 → 03 灯光 → 04 成片`；点击调 `window.__XB3D.setStage()`；面板下方显示当前阶段一句说明；当前阶段金色高亮；非成片阶段自动隐藏 Boss/角色/技能 HUD；
   - `?lang=en`：整套 HUD、阶段面板与阶段说明切英文（`XB3D_T` / `XB3D_HOOK`）；`?shot=1` 隐藏 HUD 用作洁净截帧，`?still=1` 为确定性带 HUD 帧，`?t=2.2` 指定时间；
   - 鼠标移动 → 相机 `pointer` 视差；镜头慢漂移 + 呼吸；`requestAnimationFrame` 全实时（硬件 WebGL 实测 108–145 FPS）。
6. **`meta.detail` 缓存**：DSH 的详情缓存 key 是 `(name, version, language)`（`detail-store.ts`）；**只改介绍内容也要 bump 版本或重命名图片**。v2.3.0 → v2.3.1 即因此升级（新版本号 + 新文件名 `preview3d.*`），否则页面会一直读旧 detail 文档（旧图路径 `preview.zh.webp`）。

### 3D 场景（`engine/studio/intro3d/scene.js`，~1080 行）
- 天空：2048×1024 Canvas 程序化（星云/极光/银河/带环行星/螺旋星系/远山/尖塔/断拱/1100 星）；
- 海：`Reflector` + `StarfallWater` shader（实时平面反射、波 normals、菲涅尔、星门辉光、雾）；
- 星门：石环 + 16 石墩 + 金/青环 + 34 符文环 + portal shader（对数极坐标旋涡、fbm、filaments、金环、日食 + 光晕）；
- 资产：6 孤塔、11 段栈道、26 碎岛、前景岩、芦苇、星行者（rim shader、程序化剑刃、围巾）、灯火、760 粒子、星芒；
- 光/后：PBR + PMREM env + 冷月/暖金/紫金点光 + FogExp2 + 雾团；`RenderPass → GodRays → UnrealBloomPass → OutputPass (ACES) → GradePass`（split tone/CA/暗角/grain）；
- 阶段：`setStage('blockout'|'wireframe'|'lighting'|'final')`；`window.__XB3D` 暴露 `setStage / fps`（`?shot` 时 `fps:60`）；`window.__XB3D_HOOK(stage)` 更新 HUD 与文案。

### 文件与职责
| 位置 | 职责 |
|---|---|
| `engine/studio/intro3d/scene.js` + `app.js` | 3D 源码 / esbuild 打包产物（Three.js 0.187 已内含，无外链） |
| `engine/studio/intro3d/index.html` | 实时页 HUD / 阶段面板 / i18n / `?shot` `?still` 模式 |
| `engine/studio/intro3d/cover.html` | 详情封面（1280×720；`?lang=en`） |
| `engine/studio/intro3d/stills/*.webp` | 六张卡片图（05 中/英；1280×720） |
| `engine/studio/intro3d/tools/` | `build.sh`（scene → app.js）、`capture.mjs`（CDP 无头截图） |
| `engine/studio/hub.mjs` | `GET /intro3d/*` 静态路由（`ENGINE_DIR/studio/intro3d`） |
| `client.js` | `INTRO3D_CSS` / `INTRO3D_STEPS` / `Intro3DSection` / `Intro3DBadge`；注册 `plugins.detail.section` + `plugins.detail.badge` |
| `package.json` | `dsh.client.inject` 增加 `@deepseek-ai/dsh-client-ui-plugin-manager`；`version 2.3.1` |
| `locale/*.json` | 新 description（中英）；`meta.detail` 仍指 `docs/DETAIL.*.md` |

### 验证（v2.3.1）
- 实拍证据：`evidence/v2.3/plugin-intro-3d/`（01 封面+徽标+描述；02 实时 3D 区块；03 六工序卡；04 点「白模」后的阶段切换；05/05b 浅色；06/07 英文）。
- 深/浅主题：标题/卡片/脚注用 `--dsw-alias-label-*` / `--dsw-alias-border-l2` / `--dsw-alias-bg-layer-3` 等 host token；3D 画面本身深色，浅色页下仍清晰（圆角 + 边框）。
- 英文：DSH `document.documentElement.lang` → `Intro3DSection` 选 `lang=en`；iframe HUD 全英文；卡片 05 用英文 still；封面 `preview3d.en.webp`。
- 实测阶段切换（CUA 点击 iframe 内「01 白模」→ 画面切素模 + 描述切白模；切回「04 成片」）。`?shot` 静帧、`?still` + `?lang=en` 经 CDP 验证。
- 包体：`app.js` 627 KB、`stills` 约 590 KB、封面 114 KB；`npm pack --dry-run` 含 `engine/studio/intro3d` 与 docs。
- 详见 [`docs/3D-SHOWCASE.md`](../docs/3D-SHOWCASE.md)；工程构建/截帧见 [`engine/studio/intro3d/README.md`](../engine/studio/intro3d/README.md)。

> 旧 v2.3.0 的 2D「一图看懂」主视觉已归档移除（`docs/poster/` 删除）；历史记录见 `CHANGELOG.md`。


## v2.5 · AI 引导 2.0 界面（星夜工作台）

在既有「AI 引导」Hero 下新增一块 **`xb-v25` 向导卡**：7 步 stepper（完成勾 / 当前高亮 / 进度条）→「你现在在这里」→ 6 格全流程体检（好 / 还行 / 要补 / 没验 + 大白话）→「现在最值得做的一件事」hero（为什么先做它 / 3 步怎么做 / 做完怎么算成了 / 大概多久 / 复制给 AI / 聚焦重评）→ 可折叠「术语翻译成人话」。配色沿用星夜工作台：靛紫渐变边、圆角 18、surface 底、状态绿/琥珀/玫红；深/浅主题均有对比度覆盖；窄屏体检与术语网格改单列。方案卡新增 `plain` 正文与 `time` / `whatYouGet` / `doneWhen` 行。组件与 CSS 见 `client.js` 的 `xb-v25*` / `xb-opt-get` / `xb-opt-done`。
