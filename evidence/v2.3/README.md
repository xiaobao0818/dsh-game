# evidence/v2.3 · 星夜工作台界面升级

> 2026-12-15 · 真机 DSH Desktop（Electron，1920×1080 点 / 3840×2160 截屏）· 仓库 `dsh-game` v2.3.0 → v2.3.1
> 设计规范与验收清单见 [`docs/UI-GUIDE.md`](../../docs/UI-GUIDE.md)；操作手册见 [`docs/PREVIEW.md`](../../docs/PREVIEW.md)。

本目录是 v2.3 界面重做的真机证据。所有截图来自实际运行的 DSH 右侧栏（不是设计稿/模拟图），由 `screencapture -x` 截取 3840×2160 后压成 1920 宽 JPEG（质量 88），保留完整界面与上下文。截图中的测试工程是 `samples/tower-merge`（合成塔防·山门阵），测试后已恢复原状；18 是还原后宿主自动重评的干净状态，随后再次清理 `.xiaobao` 验证空态（17）。`.xiaobao`/`videos` 为运行时 gitignore 数据，不在提交中。

## 截图

| # | 文件 | 内容 |
|---|---|---|
| 01 | `screenshots/01-preview-and-director-wide.jpg` | **主视觉**：`⌥⌘↩` 全屏右栏，左「游戏预览」+ 右「AI 开发引导」并排；新 appbar、工程条、工具栏、Hero、亮点/问题、状态栏 |
| 02 | `screenshots/02-preview-and-director-split.jpg` | 普通分屏（约 448px/栏）：窄屏工具栏 + 舞台 3 张功能速览卡（选区 / AI 引导 / 演示视频）+ 引导单栏 Hero |
| 03 | `screenshots/03-feature-map.jpg` | **功能地图**弹窗：6 大功能卡 + 5 组快捷键 + 刷新界面入口（用户一眼看懂全部功能） |
| 04 | `screenshots/04-selection-hover.jpg` | 选区模式：顶部玻璃提示条 + 悬停高亮「设置」+ 标签「按钮「设置」」（实时命中） |
| 05 | `screenshots/05-selection-sheet.jpg` | 选区卡片：缩略图/画面/命中 + 节点路径/中心+占比+像素/快捷 chips/3 种出口说明/主次按钮 |
| 06 | `screenshots/06-quick-edit-progress.jpg` | AI 直接改进度：5 步流程、25s 计时、当前步骤「完整验收」、预计流程提示 |
| 07 | `screenshots/07-quick-edit-result.jpg` | 快改成功：绿色结果浮卡（37s / `assets/scripts/app/GameApp.ts` / 验收 9/9 / runId）+ 预览自动刷新（设置按钮已改为主按钮）+ 自动评审进行中 |
| 08 | `screenshots/08-video-review-summary.jpg` | 视频窗口：录制的真实 8s 演示视频 + 元信息/打开 MP4/GIF/分镜/海报 + 评分环 38/100、建议返工、摘要 + 问题列表开头 |
| 09 | `screenshots/09-video-review-details.jpg` | 视频窗口滚动：完整 7 个问题（布局/画面/动效，含画面证据与箭头建议）、5 条 P0/P1 建议、4 个亮点 |
| 10 | `screenshots/10-video-recording.jpg` | 录制盖层：REC·8s 呼吸点 + 进度条 + 说明 |
| 11 | `screenshots/11-role-opinions.jpg` | 5 位角色意见（展开）：美术与 UI / QA 与风险等角色卡，含 verdict、带严重度点的 findings（证据）与「提案」 |
| 12 | `screenshots/12-guide-options.jpg` | 方案卡（3–5）+「需要你拍板」+ 角色意见折叠条 + 页脚：标签/工作量/影响/文件数/首选、展开依据与步骤 |
| 13 | `screenshots/13-light-theme.jpg` | 浅色主题（DevTools 移除 `body[data-ds-dark-theme]` 后实拍）：面板/文字/严重度/角色图标对比度 |
| 14 | `screenshots/14-project-switcher.jpg` | 工程切换菜单：搜索 + 10 个工程（Cocos/HTML 图标、meta）+ 当前勾 + 工作区路径 |
| 15 | `screenshots/15-record-menu.jpg` | 录制菜单：5s / 8s 推荐 / 12s 三张时长卡 + 「录完顺便做 AI 审片」+ 金色开始按钮 |
| 16 | `screenshots/16-plugin-icon.jpg` | 新 `icon.svg` 在 256 / 64 / 32 / 20px 的预览（深色底） |
| 17 | `screenshots/17-empty-guide-state.jpg` | 无评审空态：轨道星芒插画 + 5 角色胶囊 + 说明 + 「让导师团开始分析」CTA（清理 `.xiaobao` 后实拍） |
| 18 | `screenshots/18-restored-sample-final-state.jpg` | 样例 `git restore` 后、宿主自动重评（新 1 条）的干净状态：原始标题页 + 新评审 1，历史评审 1 条 |

## 3D 概念演示《星陨之门》（v2.3.1 升级）

`plugin-intro-3d/`：插件详情页「介绍」从 v2.3.0 的「一图看懂」2D 主视觉，升级为 **实时 WebGL 3D 概念演示 + 六道 3D 制作工序**（v2.3.1；DSH 详情缓存按 `(name, version, language)`，所以随版本一起 bump）。源码：[`engine/studio/intro3d/`](../../engine/studio/intro3d/)；说明：[`docs/3D-SHOWCASE.md`](../../docs/3D-SHOWCASE.md)。3D 为介绍用概念视觉（页面已标注）；引擎当前产出 HTML5 / Cocos Creator 3.8 游戏。

| 文件 | 内容 |
|---|---|
| `plugin-intro-3d/01-cover-desc-badge.jpg` | 深色：v2.3.1 标题、3 行新描述、标题旁「▶ 3D 实机演示」徽标、1280×720 封面（`docs/preview3d.zh.webp`） |
| `plugin-intro-3d/02-live-3d-demo.jpg` | `INTERACTIVE · 3D SHOWCASE` 标题 + 16:9 实时 iframe：星陨之门 HUD、FPS≈131、WebGL 2、制作阶段面板 |
| `plugin-intro-3d/03-making-of-six-steps.jpg` | 六道工序卡片（概念 · 白模 · 线框 · 灯光 · 成片 · 24 道门禁交付表盘） |
| `plugin-intro-3d/04-blockout-stage.jpg` | 在 iframe 内点「01 白模」后实时切换：素模 + 网格、HUD 自动隐藏、阶段描述同步 |
| `plugin-intro-3d/05-light-theme.jpg` | 浅色主题 · 3D 区块：host token 标题/文案/卡片/脚注在浅色下仍清晰，3D 深色框对比明确 |
| `plugin-intro-3d/05b-light-theme-cover.jpg` | 浅色主题 · 封面 + 描述 + 徽标 |
| `plugin-intro-3d/06-english-cover.jpg` | English UI：English description + English cover（STARFALL GATE）+「▶ 3D showcase」徽标 |
| `plugin-intro-3d/07-english-live.jpg` | English UI：英文区块标题 + 英文 HUD（Live preview / Starwalker / Awaken the sleeping gate / Stages）+ English cards |

> 验证后已恢复：中文界面、外观「跟随系统」、DSH 停在插件详情页顶部。
> 卡片图 `engine/studio/intro3d/stills/*.webp`：01 概念=clean-final、02 白模=clean-blockout、03 线框=clean-wireframe、04 灯光=clean-lighting、05 成片=HUD（中/英两版）；06 为 CSS/SVG 表盘。均为 1280×720（step-05 由 900×506 @2x 缩放）。
> 旧 v2.3.0 的 2D「一图看懂」主视觉（`plugin-intro/`、`docs/poster/`、`docs/preview.*.webp`）已被本轮取代并移除。

## 真机验证记录（v2.3）

- **AI 直接改（真实执行）**：选中标题页「设置」按钮（309×76，节点 `Canvas/GameRoot/UIRoot/TitleScreen/Btn_设置`）→ 快捷 chip「更醒目」→「AI 直接改」→ 37s 通过：
  - `delivery=pass`，检查 9/9：`structure / sim / build / runtime-sim / browser / flow / visual / bot-batch / audit`
  - 改动文件：`assets/scripts/app/GameApp.ts`（1 处 edit），runId `20261215-143913-26757-0cbfe8`
  - 原始记录：`quick-edit/quick-edit-result.json`
- **自动评审联动**：快改完成 → 自动评审（约 45s）→ 第 5 次评审到达，预览横幅「导师已更新建议」+ AI 引导按钮绿点；随后录制视频又触发第 5 次评审（记录 5 次）。
- **视频录制 + AI 审片**：8 秒自动演示（第 5 关·三路激战）→ `gameplay.mp4` / `.gif` / `poster.png` / `storyboard.png`；审片 10.2s：
  - 第一次审片因输出 JSON 截断降级为规则引擎（真实暴露的 bug）；修复为 `maxTokens 2800` + 截断后用「精炼 JSON」再试一次；
  - 复测成功：`source=llm`、`score=38`、`verdict=rework`、7 issues、5 suggestions、4 strengths（`video-demo/review.json`）。
  - 顺手修复：视频列表仅带 meta 摘要导致 UI 看不到问题/建议 → `listVideos` 现在合并 `review.json` 完整审片；弹层可以滚轮查看全部内容（见 09）。
- **历史评审**：5 条历史可点选回看；历史视图出现琥珀提示条 +「回到最新评审」；回看旧评审不触发「已更新」（初测发现并修复）。
- **其它**：工程菜单搜索/切换、录制菜单、功能地图、Esc 关闭、选区卡片（点选）、`⌘↵`（代码路径）、窄分屏、浅色主题切换均已实拍/走查。

## 目录

```
evidence/v2.3/
├─ README.md
├─ screenshots/            16 张 1920 宽 JPEG
├─ video-demo/
│  ├─ gameplay.mp4         8s H.264 演示视频（第 5 关）
│  ├─ gameplay.gif         8s GIF（审片关键帧来源）
│  ├─ poster.png / storyboard.png
│  ├─ review.json          多模态 AI 审片完整结果（38 分 / 建议返工）
│  └─ meta.json
├─ quick-edit/
│  ├─ quick-edit-result.json        快改记录（edits / backupDir / check）
│  └─ director-review-after-quick-edit.json  快改后自动触发的第 5 次评审
└─ plugin-intro-3d/       插件详情页 3D 概念演示：cover / 实机 / 六工序 / 白模阶段 / 浅色 / 英文 实拍
```

## 复现

```bash
# 重载插件（Host 回环服务 + 新 client）
plugin_manager { action: "set_plugin", target: "include:dsh-xiaobao-game-engine", enabled: true }
# 刷新 DSH 页面（⌥⌘I → Console → location.reload()）或点面板「⋯ 更多 → 刷新工作台界面」
# 顶栏「游戏」→ 全屏右栏 ⌥⌘↩ → 功能地图 / 选区 / AI 直接改 / 录制 / 视频 / AI 审片
```

> 注：截图里的测试操作真实修改了 `samples/tower-merge` 的 `GameApp.ts`（设置按钮主按钮化）并触发了构建/录制；提交前已 `git restore` 样例并把 `.xiaobao/`、`videos/` 归档到本目录后清理，源码树保持原样。
