# 资料 → Cocos 游戏 · 最终交付报告

## 0. v2.3 迭代交付（「星夜工作台」全界面升级）

> 交付日期：2026-12-15 · 仓库：`/Volumes/张小宝/202612/dsh-game` · 版本：**v2.3.0**
> 环境：macOS arm64 · DSH Desktop（Electron）· 1920×1080 · Chrome 158 · Cocos Creator 3.8.8 · `deepseek-account/deepseek-flash · max`
> 设计规范：[docs/UI-GUIDE.md](docs/UI-GUIDE.md) · 操作手册：[docs/PREVIEW.md](docs/PREVIEW.md) · 证据：[evidence/v2.3/](evidence/v2.3/README.md)

### 追加（同日 · v2.3.1）：3D 概念演示《星陨之门》 — 插件页实时 WebGL 3D 游戏演示 + 六道 3D 制作工序

| 用户要求 | 交付 | 验证 |
|---|---|---|
| 「更酷炫的图片／实时预览要是 3D 游戏演示／整讲一个 3D 游戏怎么去做／顶级画面质量、3A 制作水平／只在 DSH 插件里渲染」 | ① **`plugins.detail.section` 实时 3D 区块**：Three.js + 自定义 GLSL + 程序化 Canvas 天空 + `Reflector` 镜面海 + `GodRays → Bloom → ACES → Grade` 后处理；《星陨之门 · 永夜回响》星门/日食漩涡/孤塔/栈道/碎岛/星行者/灯火/760 粒子/星芒。② **四道制作阶段**（白模 / 线框 / 灯光 / 成片）右侧一键切；**六道工序卡**（概念→白模→线框→灯光→成片→24 门禁表盘）；`plugins.detail.badge`「▶ 3D 实机演示」。③ 封面 `docs/preview3d.{zh,en}.webp`（1280×720）+ DETAIL alt + 新 `meta.description`；`engine/studio/intro3d/`（`scene.js` ~1080 行 / `app.js` 627KB / `index.html` / `cover.html` / `stills/` / `tools/`）。 | ✅ 深色实拍 `evidence/v2.3/plugin-intro-3d/01..04`（v2.3.1、3D 封面、131 FPS 实时块、六卡、点白模实时切换）；浅色 + English `05/06`；`?shot` / `?still` / `?lang=en` CDP 验证 |
| 3A 级画面 & 火力全开 | 画面：2048×1024 程序化星空（星云/极光/银河/带环行星/螺旋星系/远山/尖塔/断拱）、实时平面反射海、对数极坐标 fbm 星门 portal、34 符文环、PBR+PMREM、体积雾、GodRays、UnrealBloom、ACES、split-tone/CA/暗角/grain；HUD（Boss 条 / 角色 / 技能 / 目标 / 制作阶段 / FPS）；中英双语；`108–145 FPS`。 | ✅ 实机 DSH 窗口 + CDP 静帧（`stills/step-01..05*.webp` 1280×720）；工具 `tools/build.sh` / `tools/capture.mjs` 可复现；`docs/3D-SHOWCASE.md` |
| 只讲 DSH 插件里渲染，不假装引擎会做 3D | 页面标注 `3D · CONCEPT SHOWCASE`；脚注与 `meta.description` 明确「3D 为介绍用概念视觉；引擎当前产出 HTML5 / Cocos Creator 3.8 游戏」；未改引擎能力/工具契约。 | ✅ 文案核对：zh/en description + section 脚注；`engine/studio/intro3d/README.md` 同样注明 |
| 版本 / 缓存 / 集成 | `2.3.0 → 2.3.1`；`docs/preview3d.*` 新文件名；`hub.mjs` `/intro3d/*` 路由；`package.json` 加 `@deepseek-ai/dsh-client-ui-plugin-manager`；`client.js` 新增 `Intro3DSection`/`Intro3DBadge`；删除旧 `docs/poster` 与旧 `plugin-intro`。 | ✅ 发现 DSH detail 缓存 key=`(name,version,language)`：不改版本会读旧 detail/旧图；bump 后 v2.3.1 新封面生效；`evidence/v2.3/README.md`、`CHANGELOG` 记录 |

### 追加（同日 · v2.3.0）：插件介绍页「一图看懂」代码生成主视觉

| 用户要求 | 交付 | 验证 |
|---|---|---|
| 插件介绍不要大量文字，直接用代码生成酷炫顶级的渲染图 / 示意图功能讲解图 | ① `meta.detail` 从整本 `docs/PREVIEW.md` 改为 **只有一行图片** 的 `docs/DETAIL.zh.md` / `DETAIL.en.md`；`meta.description` 压到 3 行内。② **代码生成主视觉** `docs/preview.{zh,en}.webp`（640×300 设计稿 / 1280×600 2×，~96KB）：星夜实景渲染（一句话气泡 → 合成棋盘实时预览 → 选区准星 → AI 开发引导浮卡 → 演示视频审片）+ 底部 6 格功能图例（一句话生成 / 实时预览选区 / AI 直接改 / AI 开发引导 / 视频审片 / 24 门禁）。③ 生成器 `docs/poster/generate.mjs`：HTML/CSS/内联 SVG + 中英短文案 + Chrome headless + cwebp；3× 大图供 README。 | ✅ DSH 插件页深/浅主题实拍 `evidence/v2.3/plugin-intro/plugin-detail-{dark,light}.jpg`（+ before）；旧长文消失、无诊断、一屏看完；WebP 96KB；中英版本与 alt 齐全；`package.json.files` 已含 docs |
| 火力全开 | 主视觉包含 1 个代码绘制游戏棋盘（5×3、3 级单位、合成弧光）、5 角色头像、3 条方案、选区准星与标签、胶片带、金/紫/蓝极光、星点/星芒、透视网格、玻璃卡片、3 枚状态药丸；同一张图讲完 6 大能力 + 顶栏入口 | ✅ 生成器可一条命令复现：`node docs/poster/generate.mjs --large`（旧 2D 生成器，已随 v2.3.1 清理） |



| 用户要求 | 交付 | 真机验证 |
|---|---|---|
| 「对整个功能 UI 界面进行完整升级优化，美术界面清晰明确、美观、好看」 | 全新「星夜工作台 Starry Studio」设计系统：自建 token（深空靛蓝 / 星云光晕 / 玻璃卡片 / 暖金点缀；深+浅色）；重写 3,400 行 CSS+JSX；BrandMark 与新 `icon.svg`；统一卡片/按钮/标签/弹层/空态/加载/错误态；预览壳页盖层同步 | ✅ 16 张真机截图 `evidence/v2.3/screenshots/01..16`；宽屏 830+830 与分屏 ~448 逐屏核对无错位 |
| 「任何不好看或者错位都不想；做到你能做到最高质量美术」 | 设计细节：设备框/光晕/点阵舞台、Hero 星云卡、评分环、严重度点+证据引用、四角手柄拖拽框、进度步骤、结果浮卡、扫描线、深浅主题对比度覆写、微动效与 reduced-motion；`prefers-reduced-motion`；容器查询 540/400 两档 | ✅ 全屏/分屏/窄栏实拍；浅色主题实拍 `13-light-theme.jpg`；无横向溢出；选区卡片/视频窗口/审片可滚动 |
| 「用户一眼看懂本引擎插件所有功能界面」 | **功能地图**（6 功能卡 + 5 组快捷键 + 刷新界面）；窄栏舞台 3 张功能速览卡；每个按钮带图标+文字（短标签可读）；3 种选区出口说明卡；录制菜单时长卡与审片说明；引导角色/方案/历史/状态全部自解释；空态给出 CTA 与下一步 | ✅ 功能地图截图 `03`；分屏速览卡 `02`；工程/录制菜单 `14/15`；引导选项/角色 `11/12` |
| 功能不回退（预览 / 选区 / AI 直接改 / 多智能体 / 视频 / 审片） | 保留全部 v2.2 逻辑；数据展示增强：角色 findings+提案、分歧 takeaway、完整视频审片（listVideos 合并 review.json）；视频审片预算 2800 + 截断重试；历史评审回看；新评审横幅/绿点联动 | ✅ 真实快改「设置」按钮 37s，delivery=pass，9/9 检查，runId `20261215-143913-26757-0cbfe8`；8s 视频录制 + 审片 10.2s 成功（38 分 / 返工 / 7 问题 / 5 建议 / 4 亮点）；自动评审 45s 触达；历史评审 5 条可切换 |

**关键修复（开发期实测暴露）**
- DSH 主题是 `body[data-ds-dark-theme]` **无值属性**：初版选择器写 `="true"` 导致深色下落到浅色；改为 `body:not([data-ds-dark-theme])`。
- flex 列滚动容器里的 Hero/审片卡被压缩：补 `.xb-guide-body > *` 等 `flex-shrink:0`。
- 保存 review 时 `review.roles` 被覆盖为精简字段（丢 findings/proposals）→ 修复并落盘。
- 视频列表只带 meta 摘要 → 审片 card 看不到 issues/suggestions；`listVideos` 合并完整 review.json 后正常（可滚动查看全部 7 问题 + 5 建议 + 4 亮点）。
- 视频审片 JSON 第一次被截断降级 → token 1400→2800 + 精简 JSON 重试；复测成功 10.2s。
- 「已更新」在回看历史/回到最新时误报 → 仅最新评审且 createdAt 更大才提示。
- 窄栏工具栏：>400 单行短标签、≤400 两行（构建/录制/视频整行）；舞台速览卡只在 ≤540 出现。
- 视频空态重复 CTA、`toast` 遮 footer、iframe `allowFullScreen` React 警告、路径 chips 绝对路径过长、选区坐标显示改为中心/占比/像素、占位文案截断等细节修复。

**已知局限**：浅色主题为 best-effort（实拍一次，不是默认验收目标）；<400px 极限窄栏未逐屏实拍；视频无音频；AI 审片偶发截断已缓解但仍可能降级（界面明确标注「规则引擎」）；Windows/Linux 未实机；`samples/tower-merge` 的验证改动已恢复并归档到 `evidence/v2.3/`。详见 `docs/UI-GUIDE.md` §8。

---

## 0. v2.2 迭代交付（实时游戏工作台）

> 交付日期：2026-12-15 · 仓库：`/Volumes/张小宝/202612/dsh-game` · 版本：**v2.2.0**（仓库基线已是 v2.1.0；用户口述的「2.1 迭代」在本仓库对应 v2.2.0）
> 环境：macOS arm64 · DSH Desktop（Electron，右侧栏 v2.2 客户端）· Node v24/v26 · Chrome 158 · Cocos Creator 3.8.8 · `deepseek-account/deepseek-flash · max`
> 详细说明：[docs/PREVIEW.md](docs/PREVIEW.md) · 证据：[evidence/v2.2/](evidence/v2.2/)

| 用户要求 | 交付 | 真机验证 |
|---|---|---|
| ① 整体界面里的 HTML 实时预览窗口；能选取范围/点击范围，选中部分放进对话框后直接对此部分修改 | 右侧栏「游戏预览」：实时 iframe（HTML 源码直出 / Cocos 构建产物）+ 自动刷新 + 自动演示 + 状态栏；选区模式悬停高亮、点选 `uiInventory`/旧 `buttons` 或拖拽框选；选区卡片含实时裁剪缩略图/画面/命中/坐标/截图/快捷 chips；出口：放入输入框、发送给 AI（带截图附件的结构化用户消息）、**AI 直接改**（精确编辑→备份→完整 check→失败自动回滚） | ✅ 堵羊啦「开始游戏」/塔防「⏸」悬停高亮与命中；选区裁剪 89×75；放入输入框；真实快改：暂停按钮 62×52→74×62，36.5s，9 项检查全 pass；失败回滚提示与恢复通过；截图 `05/06/07/08/09/10` |
| ② 右侧游戏开发引导窗口；多子智能体协作，给当前游戏下一步明确多个方案/意见；每次开发完成后完整思考并给可选优化建议 | 右侧栏「AI 引导」：5 角色并行（关卡/系统/玩家/美术附截图/QA）+ 制作人综合 → 现状判断、做得好、优先问题（带证据）、角色分歧、3–5 个方案（依据/步骤/风险/文件/可直接执行 prompt/首选）、待拍板问题；方案可「采用并执行」「放入输入框」「复制方案」；工具完成/源码/构建/快改/录视频后自动评审；失败分级降级并明确标注 | ✅ 5/5 角色 + 制作人成功（`source=multi-agent`，40.8s，5 方案，落盘角色/制作人原始 JSON）；自动评审 6 次（首次、验收/构建、源码、视频触发）；规则引擎降级路径也验证（AI 不可用时明确标注） |
| ③ 强化代码构建模型/视频能力，充分使用大模型与视频能力 | **代码构建模型**：`game_ai_edit`/选区「AI 直接改」结构化 JSON 精确编辑 + 校验 + 验收 + 回滚；评审/方案/审片均用当前会话模型。**视频**：无头 Chrome 真实画面录制（VP9）→ MP4/GIF/海报/3×2 分镜；多模态 AI 审片（看海报+分镜+GIF 关键帧+验收数据 → 评分/返工/7 条带证据问题/4 条建议）；`game_video` 工具 + 视频窗口 + 自动评审触发 | ✅ 8 秒塔防视频：webm 329KB→mp4 57KB/gif 174KB/分镜 95KB，12.5s；多模态审片 52 分/返工，12.6s；截图 `02`、`evidence/v2.2/demo-video/` |

**版本说明**：仓库在迭代开始前已是 v2.1.0（含 `docs/AGENT-PLAYBOOK.md`、独立审计/Bot 批量/视觉清单/24 门禁）；本轮为不打乱版本线定为 **v2.2.0**，`package.json`/locale/README/CHANGELOG 已同步。

**本轮验证中修复的问题**（详见 CHANGELOG v2.2.0）：模型 JSON 截断导致评审降级（提预算 + 截断自动重试）、`forge check` stdout 混入日志导致快改误判（改从末个行首 `{` 解析 + 读报告文件）、快改写入路径按宿主 cwd 解析写错位置（改按工程目录 + 清理误写）、**快改把截断上下文写回导致大文件被截断**（改校验/备份/写回读磁盘完整源文件 + 回滚逐字节校验）、刷新后自动打开重复引导 tab、工程切换 localStorage 覆盖 Host 状态、视频接口 `agent` 未定义导致审片 500、主按钮暗色主题近白不可见等。

**已知局限**：视频无音频/实时录制；AI 直接改只改源码文本、不改二进制资源/规格数值，失败必回滚；generic/旧工程（无 `__game`/`uiInventory`）命中降级为区域选择/静态录制；多智能体约 40–45s/次（自动评审去抖 7s、最小间隔 40s，可关闭）；Windows/Linux 未实机验证；视频审片基于关键帧/海报/分镜/GIF 而非逐帧理解。详见 `docs/PREVIEW.md` §10。

**复现**：重载插件 `include:dsh-xiaobao-game-engine` → 顶栏「🎮 游戏」→ 右侧栏预览/引导；或直接调用 `game_preview` / `game_director` / `game_video` / `game_ai_edit`；证据与复现命令见 `docs/PREVIEW.md` §11。

---

> 交付日期：2026-12-02 · 仓库：`/Volumes/张小宝/202612/dsh-game` · 引擎版本：`2.1.0`
> 环境：macOS arm64（Darwin 25.6.0）· Node v26.4.0 · Cocos Creator 3.8.8 · Chrome 158.0.8127.37
> 交付形态：源码 + 可编辑工程 + Web Mobile 产物 + 验收报告（+ 每次运行的证据目录）

## 0. 一页结论

| 里程碑 | 要求 | 状态 | 证据 |
|---|---|---|---|
| M0 | 基线 + 复现既有缺陷 | ✅ | `evidence/m0/`（基线 11/12，4 个缺陷复现） |
| M1 | 验收链可信化（运行 ID/暂存/发布/原子报告/互斥锁/退出码） | ✅ | `evidence/m1/`、`evidence/regress/*`（fixcases 4/4） |
| M2 | 资料导入 → 结构化规格 → 追踪 | ✅ | `samples/*/design/`、`evidence/m2/` |
| M3 | 原生 Cocos 玩法工程 + 编辑器可编辑性 | ✅ | `samples/tower-merge`、`evidence/m3/`（6/6） |
| M4 | 增量更新 + 第二个样例 | ✅ | `evidence/m4/`（14/14）、`samples/hook-salvage` |
| M5 | 验收与性能 | ✅ | `evidence/m5/acceptance.md`（两样例 0 问题） |
| M6 | 文档/插件接入/兼容回归/交付 | ✅ | `evidence/m6/PLUGIN.md`、`evidence/regress/*`（fast 11/11、cocos 6/6、fix 4/4） |
| M7 | 质量与流程（v2.1，吸收《驯服Agent》经验） | ✅ | `docs/AGENT-PLAYBOOK.md`、`evidence/m7/`（审计负向 8/8、回归 24/24、规则 21/21、视觉 16/16） |

**两款样例均通过完整验收**（规格、编辑器等价操作、逐关多种子、运行时逐关、玩家流程、构建、截图、门禁）；平台安装包（Android/iOS/鸿蒙）与真机性能按缺口如实记录。

## 0.5 v2.1 · 把《驯服 Agent》的经验落地

参考用户提供的《驯服Agent后，我觉得冯骥说得太对了》摘要，落地清单见 `docs/AGENT-PLAYBOOK.md`。核心变化：

- **划边界**：每个工程生成 `AGENT-CONTRACT.md`（可改路径 / 生成器管理文件 / update 冲突语义 / 禁止事项 / 验收命令 / 待办）。
- **审查与开发分离**：`audit.mjs` 独立审计 12 项（规格↔内容、manifest specHash、构建哈希、报告/latest-run、追溯与门禁证据、截图新鲜度、摆烂/操作探针）；6 类造假负向测试 **8/8 被抓**。
- **审美清单化**：运行时 UI 采集 + `visual.mjs` 检查越界/文字裁切/压盖/小按钮/对比度 → G21；两样例 fail 0 / warn 0。
- **量化 Bot + 调参台**：`bot-batch.mjs`（多种子 × 多策略）→ G22；`balance-probe.mjs` 扫倍率调数值。
- **真人盲测**：`playtest-pack.mjs` → `playtest/`（G23 人工）；机器只保证能通关/摆烂不通关/退化策略不轻易通关。
- **属性测试**：规则 21 项（随机配置/操作/重量/种子）、视觉 16 项（含 40 组随机布局）——「例子不是规则」。
- **门禁扩到 24 道**（G21 视觉、G22 退化策略、G23 真人盲测、G24 独立审计）。

用这些工具发现并修掉的真实问题：

1. **合成机制不承重**：bot-batch 发现塔防「不合成也能 75% 通关」→ 调关卡表（第 3 关血量 ×1.4、第 4–8 关 ×1.5）并把基础攻击/每级倍率调为 11 / 2.0；现在不合成仅教学 1–2 关可通过，常规关必须合成（bot 100%、摆烂 0、乱点 12.5%）。
2. **钩爪难度虚低**：按机器人实测速率重定目标值（210/240/450/700/720/1300），bot p50 27.4s（限时 45–60s），不加速仅教学关可通过。
3. **HUD 文字裁切**：视觉清单（带节点路径）定位到左对齐 Label 锚点问题并修复。
4. **审计能抓住造假**：改内容不改规格、改构建产物、删截图、门禁塞无证据 pass、伪造 manifest、规则层加「直接胜利」桩——全部判失败；恢复后 12/12 通过。

## 1. 交付物清单

### 1.1 源码

- 插件外壳：`index.js`（7 个工具 + 随包 skill）、`package.json`（v2.0.0）、`skills/xiaobao-game-engine/SKILL.md`。
- 引擎：`engine/`（`forge.mjs` CLI、`lib/*` 运行/生成/规格/更新/门禁、`tools/*` 构建/自检/仿真/证据、`native/` 原生脚本模板、`cocos/tools/*` Cocos 构建与冒烟）。
- 回归入口：`engine/tools/regress.mjs`（`--fast` / `--cocos` / `--fixcases` / `--all`）。

### 1.2 可编辑工程（原生 Cocos Creator 3.8.8）

| 样例 | 目录 | 方向/关卡 | 关键规则 |
|---|---|---|---|
| 合成塔防·山门阵 | `samples/tower-merge/` | 横屏 1280×720 / 8 关 | 合成等级 +1（上限 6）；范围按等级 ×1.12 累乘；上下左右相邻 +8% 最多 3 层；源单位消失时增益回收；经济/存档/音频 |
| 深海钩爪·打捞队 | `samples/hook-salvage/` | 竖屏 720×1280 / 6 关 | 摆动挂钩；重量越重回收越慢；下滑加速耗体力（上限 3、每 5 秒回 1）；限时达标 |

每个工程包含：`assets/`（场景/Prefab/组件/脚本/资源）、`settings/`、`tools/`、`design/`（资料索引/规格/追溯）、`production/`（18 份文档 + 24 道门禁 GATES/ACCEPTANCE/studio.json）、`delivery/`（运行记录/生成清单/候选/归档）、`shots/`（本次截图）。

### 1.3 Web Mobile 产物

- `samples/tower-merge/build/web-mobile/index.html`（sha256 前缀 `d25bdf6a8827`，54 文件 / 7.0 MB）
- `samples/hook-salvage/build/web-mobile/index.html`（sha256 前缀 `1556c4143076`）
- 打开方式：本地静态服务器指向 `build/web-mobile/`（或 `python3 -m http.server`），不要用 `file://` 直接开（WebGL 资源需 HTTP）。

### 1.4 验收报告

- 总报告：`evidence/m5/acceptance.md`（+ `acceptance.json`、多 seed 仿真、性能采样）
- 分阶段：`evidence/m0/BASELINE.md`、`m1/M1-REPORT.md`、`m2/M2-REPORT.md`、`m3/M3-REPORT.md`、`m4/M4-REPORT.md`、`m6/PLUGIN.md`
- 工程内：`samples/*/production/{GATES.md,ACCEPTANCE.md,studio.json}`、`cocos-check.json`、`design/traceability.json`

## 2. 逐项验收记录

### 2.1 规格（资料 → 需求/关卡/规则）

| 项 | tower-merge | hook-salvage |
|---|---|---|
| 资料数 | 8（md×2/csv/png/docx/xlsx/pdf/json） | 8（含扫描件 pdf 标 partial） |
| 需求 / 必须 | 17 / 13 | 15 / 11 |
| 关卡 | 8（CSV 逐行） | 6（CSV 逐行） |
| 类型化规则 | 13（8 来源 + 5 默认） | 9（5 来源 + 4 默认） |
| schema 校验 | 0 error | 0 error |
| 追溯映射 | 17/17 行绑定实现+测试+本次证据 | 15/15 |

### 2.2 编辑器可编辑性

- `evidence/m3/editor-edit/report.json`：6/6 断言通过。
- 改序列化字段 `accentColor` → 构建 → 标题按钮区域 ΔB=+66.8；替换 `unit.png` SpriteFrame → 战斗区像素差 13.25%；改后冒烟正常。
- 手工改动在更新时保留（content 文案、Prefab 80×80、场景 `timeScale=1.25`）。

### 2.3 规则与关卡

| 断言/证据 | tower-merge | hook-salvage |
|---|---|---|
| Node 逐关（3 种子） | 24/24 | 18/18 |
| 摆烂反例 | 0/8 | 0/6 |
| Cocos 运行时逐关 | 8/8 | 6/6 |
| 规则目标断言（`native-rule-test.mjs`） | 15/15（两玩法合计） | — |
| 确定性 | 同种子一致 | 同种子一致 |

### 2.4 资源与界面

- 素材：程序生成占位（几何 PNG + 合成 WAV），清单在 `delivery/generation-manifest.json`；正式素材同名同尺寸替换即可。
- 界面：两方向各自视口正确；最小触控目标 52px（实测 ≥44）；截图 `samples/*/shots/{cocos-title,cocos-play,cocos-pause,cocos-result,cocos-result-flow}.png`。
- 对比度：塔防 pass；钩爪 pass（门禁 G12 推导值）。

### 2.5 玩家流程（真实输入）

- 两样例均 8/8 步：标题 → 开始 → 暂停 → 音频开关 → 继续 → 快进结算 → 下一关 → 刷新后存档恢复。
- 存档键 `dsg_<gameId>_v1` 在更新/重跑后不变。

### 2.6 性能（无头 Chrome + SwiftShader 软件渲染）

| 样例 | 视口 | 平均 FPS | 最低 FPS | 采样 |
|---|---|---|---|---|
| tower-merge | 1280×720 | 40.9 | 33 | 8 × 1s |
| hook-salvage | 390×844 | 60 | 60 | 8 × 1s |

> 软件渲染数值仅用于同环境回归；真机需另测（见缺口）。

### 2.7 构建与增量更新

- 构建：本次运行独立暂存 → 完整性校验 → 成功才发布；Creator 3.8.8 CLI 偶发退出码 36，按「本次产物完整」判定并记录。
- 更新：字段级合并 + 冲突候选 + 归档回滚 + 同规格重跑一致（`evidence/m4/update/report.json` 14/14）。
- 合规：`--no-browser` = `unevaluated/incomplete/exit 2`；旧构建/旧报告无法让本次失败变绿（fixcases 4/4）。

## 3. 回归

| 套件 | 命令 | 结果 |
|---|---|---|
| 快速（规格/规则/6 个 HTML 样例，含无头浏览器） | `node engine/tools/regress.mjs --fast` | 11/11（6 个 HTML 均 delivery pass） |
| 已知缺陷用例 | `node engine/tools/regress.mjs --fixcases` | 4/4 |
| 6 个 Cocos 旧桥接样例（构建+冒烟） | `node engine/tools/regress.mjs --cocos` | 6/6（含基线失败的 06） |
| 全量（v2.1） | `node engine/tools/regress.mjs --all` | **24/24**（run `20261202-163458-71771-f73e71`；含规则/视觉属性测试、6 HTML 浏览器、6 Cocos 构建冒烟、审计负向篡改） |

## 4. 插件接入

- 真实 DSH 0.2.2-rc.5：`remove_bundle` → `install_bundle /Volumes/张小宝/202612/dsh-game`，安装为 `dsh-xiaobao-game-engine@2.0.0`；7 个工具与 skill 注册成功。
- 真实调用：`game_forge`（一句话 HTML）与 `game_forge`（spec → 原生 Cocos，完整自检 `delivery: pass`）均成功，产物在 `evidence/m6/real-call`、`evidence/m6/native-call`。
- 细节与日志路径见 `evidence/m6/PLUGIN.md`。

## 5. 缺口（如实记录，未冒充通过）

| 项 | 状态 | 原因 / 后续 |
|---|---|---|
| Android 构建/安装包 | 未验证 | 未安装 Android SDK/NDK 平台支持与签名证书；需在 Cocos Creator 构建面板导出并真机验收 |
| iOS 构建/IPA | 未验证 | 需 Xcode、开发者证书、真机；本机未配置 |
| HarmonyOS 构建/HAP | 未验证 | 需 DevEco Studio、鸿蒙 SDK、签名；本机未配置 |
| 真机触控/性能/发热 | 未验证 | 仅无头 Chrome 软件渲染采集 |
| 编辑器 GUI 人工点选 | 部分 | 用「编辑器写回文件的等价操作」验证；GUI 人工验收需在有显示环境执行 |
| 正式美术/音频 | 占位 | 程序生成几何 PNG / 合成 WAV，需用户提供授权素材替换 |
| 外部资料授权 | 待确认 | 样例资料由本仓库自建（用户未提供原始资料），license 标注为 generated/user-provided |

## 6. 可复跑命令（全部）

```bash
# 一) 快速回归
node engine/tools/regress.mjs --fast
node engine/tools/regress.mjs --fixcases
node engine/tools/regress.mjs --cocos        # 需要 Cocos Creator 3.8.8

# 二) 资料工程：导入 → 规格 → 校验
node engine/forge.mjs import --dir samples/tower-merge --files 简介.md,规则.md,关卡.csv,参考图.png,美术说明.docx,数值表.xlsx,设计稿说明.pdf,素材清单.json
node engine/forge.mjs spec   --dir samples/tower-merge --engine cocos --runtime cocos-native
node engine/forge.mjs validate-spec --spec samples/tower-merge/design/game-spec.json

# 三) 生成 + 构建 + 完整自检
node engine/forge.mjs forge --spec samples/tower-merge/design/game-spec.json --dir samples/tower-merge --overwrite
node engine/forge.mjs forge --spec samples/hook-salvage/design/game-spec.json --dir samples/hook-salvage --overwrite
node engine/forge.mjs check --dir samples/tower-merge

# 四) 规则断言 / 逐关多种子
node engine/tools/native-rule-test.mjs
node engine/tools/native-sim.mjs --project samples/tower-merge --seeds 3 --json /tmp/seeds.json

# 五) 证据
node engine/tools/editor-edit-evidence.mjs --project samples/tower-merge    # 编辑器可编辑性
node engine/tools/update-evidence.mjs       --project samples/tower-merge    # 增量更新
node engine/tools/acceptance.mjs            --seeds 3 --perf 8              # 验收汇总
node engine/tools/plugin-mock-test.mjs                                       # 插件模拟宿主

# 六) 单工程回滚
node engine/forge.mjs restore --dir samples/tower-merge --run <runId>
```

## 7. 备注

- 本仓库未推送远端；提交记录见 `git log`（按里程碑分批提交）。
- 样例资料为本仓库自建（用户未提供原始资料），已在 `design/sources.json` 与素材清单标注来源/许可状态。
- 所有“通过”都有本次运行 ID 与证据目录；未评估/人工项不计入通过。
