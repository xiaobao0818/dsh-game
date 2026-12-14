# v2.2 实时工作台 · 验证证据

> 环境：macOS arm64 · DSH Desktop（Electron，右侧栏 v2.2）· Node v24/v26 · Chrome 158 · Cocos Creator 3.8.8 · 模型 `deepseek-account/deepseek-flash · max`。
> 说明：所有界面截图来自真实 DSH 窗口（全屏 3840×2160 截图压成 1920 宽 JPEG）；示例工程 `samples/tower-merge` 在测试后已恢复原状，证据单独留档。

## 截图（`screenshots/`）

| 文件 | 内容 |
|---|---|
| `01-workbench-guide.jpg` | 右侧栏「AI 引导」：多智能体 5 角色完成、现状判断/做得好/优先问题/角色分歧/方案卡（`multi-agent`，已评审 6 次） |
| `02-video-modal-ai-review.jpg` | 视频窗口：8 秒演示视频真实画面、MP4/GIF/分镜链接、AI 审片 52 分/返工 + 摘要 |
| `03-fullscreen-preview-and-guide.jpg` | 右侧栏全屏（`⌥⌘↩`）：大画面预览（塔防第 1 关）+ 右侧多智能体开发引导 |
| `04-split-preview-and-guide.jpg` | 左右分屏：左「游戏预览」实时画面、右「AI 引导」 |
| `05-selection-dialog-pause-button.jpg` | 选区卡片：命中 `按钮「⏸」· Canvas/GameRoot/UIRoot/PlayScreen/Btn_pause`、89×75px 裁剪、快捷 chip、三种出口 |
| `06-hover-highlight-start-button.jpg` | 悬停高亮：堵羊啦标题页「开始游戏」按钮 + 命中信息 |
| `07-hover-highlight-pause-button.jpg` | 全屏预览悬停命中暂停按钮 |
| `08-quick-edit-running.jpg` | 「AI 直接改」进行中：进度条 + 已用秒数 + 说明（生成→应用→构建/仿真/浏览器/视觉/审计，失败自动回滚） |
| `09-quick-edit-failed-rollback.jpg` | 失败回滚提示：「修改后的验收未通过，已回滚源码」 |
| `10-selection-chip-instruction.jpg` | 快捷 chip「放大」自动填入指令 |
| `11-html-example-preview.jpg` | HTML 示例 `01-zombie-defense` 在预览壳页渲染（无头 Chrome 900×900） |

## 数据（`demo-video/`）

`v20261214183423`（塔防第 5 关「三路混战」，8 秒，自动演示）：
- `gameplay.mp4`（H.264，57KB）、`gameplay.gif`（174KB）、`poster.png`（58KB）、`storyboard.png`（3×2 分镜，95KB）；
- `meta.json`：关卡/时长/canvas 1280×720/录制状态/文件大小/耗时 12.5s；
- `review.json`：多模态 AI 审片 `score=52`、`verdict=rework`、7 条带画面证据问题、4 条优先级建议、12.6s、`source=llm`。

## 数据（`review-tower-merge/`）

一次完整多智能体评审（`samples/tower-merge`，`multi-agent`，40.8s，5/5 角色成功，5 个方案）：
- `role-level.json` / `role-systems.json` / `role-player.json` / `role-art.json` / `role-qa.json`：5 个角色原始 JSON；
- `producer-raw.json`：制作人原始返回；`review.json`：归一化后的评审（含 `source`/`roles`/`options`/`headline`/`factsDigest`）；
- `latest.json` / `latest.md`：最新评审摘要与人读版。

## 数据（`quick-edit/`、`selection/`）

- `quick-edit/success-e20261214183141.json`：选区「暂停按钮 + 放大」→ 1 处精确编辑（62×52 → 74×62，x/y/字号微调）→ 完整验收 36.5s → 9 项检查全 pass、`delivery=pass`（runId `20261215-023141-10126-3d224f`）；
- `quick-edit/backup/GameApp.ts`：修改前备份（同时存于工程 `.xiaobao/backups/`）；
- `quick-edit/rollback-real-e20261214190622.json`：**真实失败回滚**（HTML 副本 `01-zombie-defense`）：把 `content.js` 的 `slug` 清空 → 校验通过并应用 → `data` 检查失败（`缺字段 content.slug`，runId `20261215-030622-13839-5940d8`）→ 自动回滚 → 恢复跑 `check` 通过（runId `20261215-030627-13861-868572`，`delivery=pass`）→ 回滚后 `content.js` 与原始文件逐字节一致；
- `quick-edit/dev-bug-parse-failed-e20261214182802.json`：开发期一次误判失败记录（暴露并修复了 CLI stdout 混入构建日志导致 JSON 解析失败、写入路径按宿主 cwd 解析、以及编辑上下文截断被用于写回/备份的问题；修复后分别用成功路径与真实失败回滚路径复测）；
- 附加守卫验证：目标文件不在上下文（`index.html`）→ `NEED_AGENT`；`levels` 清空请求因涉及生成字段/超长被模型识别 → `NEED_SPEC_UPDATE` 提示；`maxLevel` 改动虽通过 HTML 检查但返回 `needSpecUpdate` 规格提示；
- `selection/`：`latest.json`、选区裁剪 `sel-20261214182749-dda6.png`（89×75 暂停按钮）与选区元数据。

## 复现入口

见 [`docs/PREVIEW.md`](../../docs/PREVIEW.md) 第 11 节；工具 `game_preview` / `game_director` / `game_video` / `game_ai_edit`，命令 `/xb-game`。
