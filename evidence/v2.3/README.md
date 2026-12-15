# evidence/v2.3 · 星夜工作台界面升级

> 2026-12-15 · 真机 DSH Desktop（Electron，1920×1080 点 / 3840×2160 截屏）· 仓库 `dsh-game` v2.3.0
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

## 插件介绍页「一图看懂」代码生成主视觉（同日追加）

`plugin-intro/`：DSH 插件详情页（插件 → 小宝游戏引擎 → 介绍）从整本 `docs/PREVIEW.md` 长文，改为 **3 行描述 + 一张代码生成的 640×300 主视觉**（`docs/preview.zh.webp` / `preview.en.webp`，2× = 1280×600）。生成器：[`docs/poster/generate.mjs`](../../docs/poster/generate.mjs)；说明：[`docs/poster/README.md`](../../docs/poster/README.md)。

| 文件 | 内容 |
|---|---|
| `plugin-intro/plugin-detail-before.jpg` | 改造前：插件详情页铺开整本 `docs/PREVIEW.md`（大量文字、需要滚动） |
| `plugin-intro/plugin-detail-dark.jpg` | 改造后（深色主题）：3 行精简描述 + 主视觉整屏展示；旧长文消失、无诊断 |
| `plugin-intro/plugin-detail-light.jpg` | 改造后（浅色主题）：深色主视觉卡片在浅色页面上依然清晰、与页面无冲突 |
| `plugin-intro/plugin-detail-en.jpg` | 改造后（English UI + 英文主视觉）：Description、DETAIL.en.md、preview.en.webp 全链路生效，无中文残留/回退 |
| `../docs/poster/preview.zh.large.webp` / `.en.large.webp` | 1920×900 3× 大图（README / 文档用） |
| `../docs/preview.zh.webp` / `.en.webp` | 插件详情实际加载的 2× 主视觉（~96 KB，预算 ≤1 MiB） |
| `../docs/DETAIL.zh.md` / `.en.md` | 详情文档（严格只有一行图片 + 完整 alt） |

> 设计：渲染图 = 星夜工作台实景（一句话气泡 → 合成棋盘「实时预览」→ 选区准星 → AI 开发引导浮卡 → 演示视频/审片）；示意图 = 底部 6 格功能图例（一句话生成 / 实时预览选区 / AI 直接改 / AI 开发引导 / 视频审片 / 24 道门禁）。全部由 HTML/CSS/内联 SVG 代码生成，无外部素材。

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
└─ plugin-intro/          插件详情页「一图看懂」主视觉：before / dark / light 实拍
```

## 复现

```bash
# 重载插件（Host 回环服务 + 新 client）
plugin_manager { action: "set_plugin", target: "include:dsh-xiaobao-game-engine", enabled: true }
# 刷新 DSH 页面（⌥⌘I → Console → location.reload()）或点面板「⋯ 更多 → 刷新工作台界面」
# 顶栏「游戏」→ 全屏右栏 ⌥⌘↩ → 功能地图 / 选区 / AI 直接改 / 录制 / 视频 / AI 审片
```

> 注：截图里的测试操作真实修改了 `samples/tower-merge` 的 `GameApp.ts`（设置按钮主按钮化）并触发了构建/录制；提交前已 `git restore` 样例并把 `.xiaobao/`、`videos/` 归档到本目录后清理，源码树保持原样。
