# engine/studio —— 实时游戏工作台 Host 侧

「实时预览 + 选区 AI 修改 + 多智能体开发引导 + 视频/AI 审片」Host 模块（v2.2 功能；v2.3 升级为「星夜工作台」界面）。用户文档见 [`docs/PREVIEW.md`](../../docs/PREVIEW.md)，界面设计规范见 [`docs/UI-GUIDE.md`](../../docs/UI-GUIDE.md)，客户端在仓库根 [`client.js`](../../client.js)。v2.3 接口补充：`/api/state` 的 `videos[].review` 现为完整 `review.json`（含 score/issues/suggestions/strengths），`reviews`/`roles[]` 含 findings/proposals、`disagreements[].takeaway`。

| 模块 | 职责 |
|---|---|
| `hub.mjs` | `createHub(ctx)`：本机回环 HTTP 服务（`/p` `/g` `/media` `/api/*`）、会话↔工程状态、自动评审调度（工具完成/轮询/快改/视频）、`toolPreview/toolDirector/toolVideo/toolQuickEdit/toolBootstrap/toolStatus`、`/xb-game` 命令的 `bootstrapForCommand` |
| `projects.mjs` | 工作区工程发现（`discoverProjects`）、元信息、源码/构建 stamp、事实采集（验收报告、门禁、关卡/Bot 统计、截图、视频）与源码上下文挑选（`pickSourceContext`） |
| `shell.mjs` | 预览壳页：内嵌游戏 iframe、postMessage 控制（`ping/status/hit/crop/auto/startLevel/reload/reveal`）、`uiInventory`/旧 `buttons` 命中测试、canvas 裁剪、`preserveDrawingBuffer` 注入、录制模式（`captureStream` + `MediaRecorder` → 上传） |
| `chrome.mjs` | 无头 Chrome/CDP 小工具（`HeadlessChrome`、`findChrome`），用于预览捕获、视频录制与测试 |
| `director.mjs` | 5 角色并行评审（关卡/系统/玩家/美术/QA，美术附截图）+ 制作人综合；严格 JSON、归一化、启发式降级、落盘 `.xiaobao/reviews/` 与历史 |
| `quick-edit.mjs` | 「AI 直接改」：选上下文 → LLM JSON 精确编辑（唯一匹配/不重叠校验+纠错重试）→ 备份 → 应用 → `forge check` → 通过保留/失败回滚；记录 `.xiaobao/edits/` |
| `video.mjs` | 录屏（壳页录制 → webm → ffmpeg MP4/GIF/海报/3×2 分镜 → `videos/<id>/`）、多模态 AI 审片（`review.json` 回写 meta）、视频列表与典型关卡挑选 |
| `llm.mjs` | 路由解析（`agent.model.current` → 默认模型 → 在线 agents）、`studioChat` / `studioJson`（流式收集、低推理档、图片能力判断、截断/非 JSON 自动加预算重试）、`parseJsonLoose`、图片附件保存 |
| `prompts.mjs` | 选区修改结构化消息、方案「采用并执行」prompt、快速修改边界提示 |

## 约定

- **不污染用户工程**：运行时数据写进 `<工程>/.xiaobao/` 与 `<工程>/videos/`；预览/评审只读；只有「AI 直接改」「构建验收」「录制」「采用并执行」或对应工具会产生写入。
- **路径安全**：所有工程文件读写先 `resolve` 再校验位于工程目录内；`/media` 仅白名单子目录；`/g` 禁止穿越/点文件/`node_modules`；服务只监听 `127.0.0.1` 并校验 Origin。
- **模型调用**使用当前会话的 DSH LLM 路由与凭据，不额外保存密钥；`studioJson` 在输出被截断时会自动扩大预算并重试一次，仍失败则走启发式降级并在界面标注来源。
- **AI 直接改**只改源码文本，不改二进制资源/规格数值；`NEED_SPEC_UPDATE` 提示走规格流程；修改前备份在 `.xiaobao/backups/<editId>/`。
- **自动评审**：工具完成后 3.5s、快改成功 2.5s、视频后 2.5s、轮询 stamp 变化去抖 7s（最小间隔 40s）；自动开关见 `/api/settings`。

## 冒烟（DSH 会话内）

```js
game_preview  { action: "status" }
game_director { action: "latest" }
game_video    { action: "list", dir: "<abs project>" }
```

独立验证（需要本机 hub 已启动；从 DSH 加载插件即启动）：

```bash
curl -s http://127.0.0.1:57321/api/health
node -e "import('./engine/studio/projects.mjs').then(async m=>{const p=await m.discoverProjects(process.cwd());console.log(p.length,'projects')})"
```
