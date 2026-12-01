# M4 · 增量更新与第二个样例

## 1. 增量更新机制

`delivery/generation-manifest.json` 记录：生成器/模板版本、规格哈希、每文件哈希与类型、素材清单、生成器管理字段、上次生成内容快照。

`node engine/forge.mjs update --dir <工程>`（或 `game_spec { action:"update" }`）：

| 情况 | 动作 |
|---|---|
| 用户没改 | 用新生成覆盖（旧文件归档 `delivery/archive/<runId>/`） |
| `content.ts` 被手改 | 字段级合并：只写「旧生成→新生成」真正变化的字段，其余手改保留 |
| 场景/Prefab/脚本被手改 | 保留用户版本 + 写 `delivery/candidates/` 候选 + 记录冲突 |
| 素材被替换 | 保留用户素材 |
| `.meta` / `game.json` | 语义等价判定（忽略 Cocos 导入回写字段与 createdAt），避免无意义覆盖 |
| 规格删关/加关 | 按规格增删关卡 |

## 2. 本次证据（`evidence/m4/update/report.json`，14/14 通过）

1. **预览**：改规格（`merge.rangeBonus 0.12→0.16`、第 3 关 startGold→999）+ 三处手工改动（Prefab 尺寸 80×80、content 文案、场景 `timeScale=1.25`）→ 预览统计 `unchanged 72 / merge 1 / candidate 2 / overwrite 1`，正确标出场景与 Prefab 冲突候选。
2. **应用更新 + 自检**：`delivery: pass`；生成清单写入 79 个文件、`userOwned 2`、规格哈希更新。
3. **新内容生效**：`content.rules['merge.rangeBonus'] = 0.16`；第 3 关 `startGold = 999`。
4. **手工改动全保留**：content 文案带「（玩家手改）」；Prefab 仍 80×80；场景 `timeScale` 仍 1.25；`game.json` 的 gameId/slug 不变（存档键不变）。
5. **同规格重跑**：关卡与规则内容字节级一致；用户文件仍被识别为冲突并保留（不覆盖）。
6. 回滚：`node engine/forge.mjs restore --dir <工程> --run <runId>`（旧产物在 `delivery/archive/<runId>/`）。

## 3. 第二个样例：深海钩爪（`samples/hook-salvage`）

- 资料（含扫描件 PDF，标 `partial`）→ 规格：6 关竖屏 720×1280，需求 15 条（必须 11），类型化规则 9 条（5 条来自资料）。
- 原生工程：`HookView` 摆动/发射/回收、重量减速、下滑加速消耗体力（上限 3、每 5 秒回收 1）、限时达标；Prefab 复用；存档/音频同塔防。
- 验收：Node 逐关 6/6（3 种子 18/18）、摆烂 0/6、Cocos 运行时 6/6、玩家流程 8/8、构建通过、门禁仅 G20 人工。
- 规则断言：`node engine/tools/native-rule-test.mjs` → 15/15（含重物更慢、加速消耗体力且更快、体力 5 秒恢复、达标胜、超时负、确定性）。
