# v2.4.0 · Godot 4.8 / GDScript 原生运行时 · 验收证据

> 运行日期：2026-12-15（Asia/Shanghai） · 主机：macOS 26.6 arm64（Apple Silicon） · Godot：**4.8.stable.official.6b1d9928d**
> 两个来自本引擎的 Godot 样例：`samples/godot-tower-merge`、`samples/godot-hook-salvage`（均由 `node engine/forge.mjs forge --engine godot …` 生成，`game_check` 交付 `pass`）。

## 1. 结果一览

| 检查 | 糖果森林合成记（merge · 1280×720 · 8 关） | 珊瑚海打捞记（hook · 720×1280 · 6 关） |
|---|---|---|
| `structure` | pass | pass |
| `environment` | Godot 4.8 | Godot 4.8 |
| `parse`（headless 加载） | pass | pass |
| `web-export` | pass · 12 文件 / 45.9 MiB / ~4.1s | pass · 12 文件 / 45.9 MiB / ~3.7s |
| `sim` 机器人逐关 | **8/8** 通关，摆烂 **0/8** | **6/6** 通关，摆烂 **0/6** |
| `browser` Godot 真机截图 | pass · 81.9 FPS · warmup 39s | pass · 85.2 FPS · warmup 7.2s |
| `build` | pass（37 文件 / 16.6 MB，免编译） | pass（36 文件 / 16.6 MB） |
| `audit` (evidence) | pass（bot/摆烂/截图） | pass |
| `delivery.status` | **pass** | **pass** |
| 24 门禁 | 17 pass · 1 warn · 0 fail · 4 unevaluated · 2 manual | 18 pass · 0 warn · 0 fail · 4 unevaluated · 2 manual |

> 数字取自 `godot-check-merge.json` / `godot-check-hook.json` 的该次 run；完整字段见 JSON。门禁未评估项：G11 输入可达性、G21 视觉清单、G22 策略退化、G24 独立审计（Godot 档暂未实现独立 audit/visual/bot-batch，不造假）；manual：G20 发布/法务、G23 真人盲测。G12 对比度 warn 来自主题调色板（与 HTML 档同源）。

## 2. 截图

| 文件 | 说明 |
|---|---|
| [01-godot-merge-title.png](01-godot-merge-title.png) · [02-godot-merge-play.png](02-godot-merge-play.png) | Godot 4.8 **真机窗口**：标题、第 1 关 bot 进行到 39s（战斗/飘字/弹道） |
| [05-godot-hook-title.png](05-godot-hook-title.png) · [06-godot-hook-play.png](06-godot-hook-play.png) | Godot 4.8 **真机窗口**：标题、第 1 关 bot 7.2s（钩爪/金像/连击/体力） |
| [03-workbench-godot-web-title.jpg](03-workbench-godot-web-title.jpg) | **DSH 星夜工作台**：工程下拉显示 Godot 徽章 + 「珊瑚海打捞记 · Godot · hook · 6关 · 9:16」；右侧 iframe 加载 **Godot Web 导出**，中文正常 |
| [04-workbench-godot-web-play.jpg](04-workbench-godot-web-play.jpg) | 同工作台内**点击「开始游戏」后进入第 1 关实时游玩**（HUD：得分 0/180、时间 01:16、体力 3/3） |
| [07-godot-web-hub-hook-title.png](07-godot-web-hub-hook-title.png) · [08-godot-web-hub-merge-title.png](08-godot-web-hub-merge-title.png) | 通过 hub `/p/<id>/`（shell + Godot Web build）无头 Chrome 截的标题；验证 `thread_support=false`、无 COOP/COEP、`application/wasm` + `.pck` 正常加载 |
| [09-preview-capture-hook-title.png](09-preview-capture-hook-title.png) | `game_preview({action:'capture'})` 对 Godot 工程写出的 720×1280 无头截图（Godot Web shell → 标题） |
| [10-plugin-detail-v2.4.0.jpg](10-plugin-detail-v2.4.0.jpg) | DSH 插件详情页实拍：`v2.4.0` 徽章 + 三引擎新描述（含 Godot 4.8）+ 实时 3D 概念演示《星陨之门》 |

## 3. 数据 / 配置快照

- [verification-summary.json](verification-summary.json)：两个样例的 checks / sim 逐关 / Web 导出 / 浏览器 / 构建摘要。
- [godot-sim-merge.json](godot-sim-merge.json) · [godot-sim-hook.json](godot-sim-hook.json)：`tools/godot_sim.gd` 原始输出（逐关 seconds/score/stars、idle 反例）。
- [godot-check-merge.json](godot-check-merge.json) · [godot-check-hook.json](godot-check-hook.json)：完整 `godot-check.json` 报告（含 runId、startedAt）。
- [godot-plan-options.json](godot-plan-options.json)：`game_plan --engine godot` 输出 —— 含 `engineOptions`（html 推荐 / cocos / godot）、`recommendedEngine: "html"`、`engineGenreSupport: {godot:[merge,hook], cocos-native:[merge,hook]}`。
- [engine-matrix.json](engine-matrix.json)：`game_genres` 输出（engines / runtimes / engineOptions / engineGenreSupport / recommendedEngine）。

## 4. 已额外手工验证（同一轮）

- `node engine/forge.mjs forge --spec <game-spec.json> --dir <godot>`：spec 驱动的 Godot merge（8 关）与 hook（6 关）均 **delivery pass**（`game_spec build --engine godot` → `forge --spec`）。
- `node engine/forge.mjs build --dir samples/godot-hook-salvage`：Godot 加载校验 + 重新 Web 导出 OK，delivery 回到 incomplete 等 check（符合约定）。
- `node engine/forge.mjs forge --engine godot --genre survivor …`：返回 `E_ENGINE_GENRE`（提示用 html/cocos），不悄悄降级。
- `game_preview({action:'status'})`：工作区工程列表出现 2 个 Godot 工程（`godot-hook-salvage-5eb629`、`godot-tower-merge-97a9bb`）；`game_preview({action:'capture', dir: godot-hook-salvage})` 成功写出 `shots/preview-L1-*.png`（720×1280 Godot Web 标题）。
- 无头 Chrome 158 / SwiftShader 跑 `/p/<id>/`：Godot Web 加载约 2–3 s、~60fps、0 异常；字体已内嵌 Noto Sans SC（首次无字体时曾 tofu，已修复）。
- 本机 Godot 真机窗口 FPS：merge 81.9、hook 85.2（这些是带 `--audio-driver Dummy` 的截图 run；另一组更快 run 见过 133–144）。只作参考，非基准。

## 5. 复现命令

```bash
cd /Volumes/张小宝/202612/dsh-game
node engine/forge.mjs check --dir samples/godot-tower-merge
node engine/forge.mjs check --dir samples/godot-hook-salvage
# 或直接读报告 / 重跑仿真：
godot --headless --path samples/godot-tower-merge --script tools/godot_sim.gd -- --out=shots/godot-sim.json
godot --path samples/godot-tower-merge --resolution 1280x720 --audio-driver Dummy --quit-after 1200 -- --shot=shots/godot-title.png --shot-after=0.9
```

> 注意：Godot 真机截图会在桌面短暂开窗；`--headless` 无渲染、无法截图。WorkBuddy 环境需要 4.8 export templates（`~/Library/Application Support/Godot/export_templates/4.8.stable/web_nothreads_release.zip`）才能 Web 导出；未安装时 `web-export` 记 unevaluated，原生校验/截图仍可跑。
