# Agent 协作边界契约（AGENT-CONTRACT）

> 生成器：dsh-game-studio v2.1 · 运行：`20261215-183406-37048-74c78d` · 运行时：Godot 4.8（GDScript 原生工程）
> 规格：`design/game-spec.json` · 内容：`content.json` · 规则：`scripts/rules/merge_rule.gd` · 关卡：8

这份文件是**边界**：人和 Agent 都按它工作。AI 上下文有限，不需要理解全部代码，
但必须知道「哪些能动、哪些不能动、动完怎么验收」。

## 1. 推荐修改路径（改这些是安全的）

| 想改什么 | 改哪里 | 之后做什么 |
|---|---|---|
| 数值 / 关卡 / 目标 / 材料 | `design/game-spec.json`（或重新导入资料后 `game_spec build`） | `game_spec update`（字段级合并，保留手改） |
| 文案 / 内容数据 | `content.json` | `update` 会把「规格生成字段」合并进你的版本，其余手改保留 |
| 玩法规则 | `scripts/rules/merge_rule.gd` | `game_build` / `game_check` |
| 场景 / 画面 / HUD | 用 Godot 编辑器，或直接改 `scripts/views/*_view.gd` / `scripts/app.gd` | `game_check`（headless 校验 + 仿真 + 截图） |
| 美术 / 音频 | `scripts/views/*_view.gd`（程序化绘制）/ `content.json → theme.palette` / `scripts/app.gd` 音效合成 | `game_check` |
| 发布配置 | `project.godot` / Godot 导出预设 | 用 Godot 编辑器导出；`game_check` 复查 |

## 2. 会被生成器管的文件（别手改，或改前先看 §3）

- `design/game-spec.json` / `game-spec.md` / `traceability.json`：由资料与规格生成/刷新。
- `content.json` 的**规格生成字段**（关卡表、规则值、章节、帮助文案里来自资料的字段）。
- `delivery/generation-manifest.json`：生成清单（哈希、规格版本、用户保留文件）。
- `production/studio.json`、`production/GATES.md`、`production/ACCEPTANCE.md`：验收证据与门禁，由 `check` 重写。
- `build/`、`dist/`、`shots/`：产物/截图，由构建与验收重写。
- `delivery/runs/`、`delivery/archive/`：运行证据与归档。

## 3. 冲突时会发生什么（update 语义）

1. 你没改过的生成文件 → 用新生成覆盖；旧文件进 `delivery/archive/<runId>/`，可 `restore` 回滚。
2. `content.json` 手改 → **字段级合并**：只写「旧生成→新生成」变化的字段，你的手改保留。
3. 场景 / Prefab / 脚本手改 → 保留你的版本，把生成版写进 `delivery/candidates/`，并在回执 `conflicts` 里列出。
4. Godot 原生档的 views / app 手改请自行保存；重新 forge 会覆盖生成文件（建议另存或提交 git）。
5. Godot 工程不涉及 .meta：手改脚本/场景不会在 `game_check` 时被覆盖（check 只写报告与截图）。

## 4. 禁止事项（会被审计抓住）

- 不要手改 `production/GATES.md`、`studio.json`、`traceability.json` 去「制造通过」。
- 不要复制旧 `build/` / 旧报告冒充本次结果（`check` 每次独立暂存；`audit` 会核对哈希与运行 ID）。
- 不要伪造 `shots/`（`audit` 检查时间戳与报告 runId）。
- 不要手改 `delivery/generation-manifest.json` 的 `specHash`；规格变了就重新 `update`。
- 不要把规则层改成「直接返回胜利」的桩（`audit` 会做摆烂/操作探针）。
- 不要修改本工程以外的文件；引擎/插件代码的改动需要单独任务。

## 5. 验收命令（改完必须跑）

```bash
node engine/forge.mjs check --dir <本工程>     # Godot headless 校验 / 逐关仿真 / 真机截图 / 门禁
godot --headless --path . --script tools/godot_sim.gd   # 单独跑 bot 逐关仿真
godot --path .   # 用 Godot 4.8 直接运行游戏
```

## 6. 体验目标（人负责，不由脚本替代）

- 「好玩/难度手感/节奏」由人体验后判断；机器人只保证「能通关、摆烂不通关、退化策略不轻易通关」。
- 发布前必须做真人盲测：`node engine/tools/playtest-pack.mjs --project <本工程>` 生成盲测包。
- 发现「AI 味」（文案/美术/排版）时，把问题写进 `playtest/feedback.csv` 或本文件 §7 的待办，再改。

## 7. 本工程待办 / 已知取舍

- [ ] 真人盲测（至少 3 人，见 `playtest/`）
- [ ] 正式素材替换（当前为程序生成占位）
- [ ] 目标平台构建（Android/iOS/鸿蒙需对应 SDK 与签名）
