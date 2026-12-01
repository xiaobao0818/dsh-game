# M3 · 原生 Cocos 玩法工程 + 可编辑性证据

## 1. 合成塔防样例（`samples/tower-merge`）

- 资料 → 规格：8 关横屏，需求 17 条（必须 13），类型化规则 13 条（8 条来自资料、5 条引擎默认）。
- 原生工程：场景 `Main.scene`（Canvas/Camera/GameRoot/WorldRoot/UIRoot + Title/Levels/Play/Result/Pause/Settings/Ending 七个屏幕节点）、Prefab `Unit/Enemy/Pickup/PopText`、`GameApp`/`RuleBridge`/`MergeView` 组件、序列化可调字段（`timeScale`/`spawnSeed`/`showDebugHints`/`accentColor` + Node/Prefab 引用）、规则层 `rules/merge.ts`。
- 新增规则（资料 R-003/004/005/006）：两个同级合成等级 +1（上限 6）；**每级攻击范围 ×1.12 累乘**；**上下左右相邻 +8%，最多 3 层，源单位被合成/出售时增益回收**。
- 验收：Node 逐关 8/8、摆烂 0/8；Cocos 运行时逐关 8/8；玩家流程 8/8；构建通过；门禁仅 G20 人工。

## 2. 编辑器可编辑性（脚本化等价操作）

没有 GUI 自动化时，用「编辑器写回文件的等价操作」验证「改资产 → 构建 → 生效」：

| 步骤 | 操作 | 等价编辑器动作 |
|---|---|---|
| 1 | 基线：无头冒烟截图 | 打开工程预览 |
| 2 | `Main.scene` 里 `GameApp.accentColor` 255,207,92 → 0,200,180 | Inspector 改颜色属性并保存场景 |
| 3 | 用 `enemy.png` 覆盖 `unit.png`（同名同尺寸） | 在 SpriteFrame 上替换贴图 |
| 4 | `node engine/forge.mjs build --dir <副本>` | 构建 Web Mobile |
| 5 | 再冒烟截图 + Pillow 像素对比 | 预览看效果 |

本次结果（`evidence/m3/editor-edit/report.json`，6/6 断言通过）：

- 修改后构建成功（本次 run `20261201-142205-18656-a8dbbe`，Creator 退出码 36 但产物完整，按约定以产物为准）。
- 标题按钮区域平均色 `[215.3,176.6,94] → [215.3,171.3,160.8]`（ΔB=+66.8）→ 序列化颜色字段生效。
- 战斗网格区域像素差 `13.25%` → 替换 SpriteFrame 生效；标题整体像素差 `3.92%`。
- 改后冒烟正常（标题/战斗/结算截图齐全）。
- 对边：`evidence/m3/editor-edit/shots-before|cocos-*.png` 与 `shots-after/`。

> 人工 GUI 点选未执行（无头环境），已列入缺口；Serialized 字段与 SpriteFrame 替换是最常改的两类，机制已验证。

## 3. 音频与存档

- 音频：`AudioManager` 从 `resources/audio` 加载 bgm/hit/click/win/lose（合成 WAV 占位），设置页可切换音乐/音效，`save.settings` 持久化。
- 存档：`SaveStore` 版本化键 `dsg_<gameId>_v1`（v1 迁移、损坏/未来版本备份），玩家流程第 8 步「刷新后进度与音频设置一致」通过。
- 复跑：`node engine/tools/editor-edit-evidence.mjs --project samples/tower-merge`、`node engine/forge.mjs check --dir samples/tower-merge`。
