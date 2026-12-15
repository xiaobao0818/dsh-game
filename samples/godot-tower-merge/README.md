# 糖果森林合成记 · Godot 4.8 原生工程

> 由 **小宝游戏引擎** 生成 · 运行时 **Godot 4.8 / GDScript** · 引擎 godot / runtime `godot-gdscript`
> 同一个 `content.json` 与设计 token 同时驱动 HTML5（JS 原型，推荐先做）与 Cocos Creator 3.8 工程；本目录是 **Godot 原生版**。

## 一键跑起来

```bash
# 需要 Godot 4.8（PATH 或 /Applications/Godot.app）
godot --path . --resolution 1280x720   # 直接运行
godot -e --path .                                                                                      # 用 Godot 编辑器打开（改场景/脚本/资源）
```

> 没有 `godot` 命令？macOS 可用 `/Applications/Godot.app/Contents/MacOS/Godot`；或者从 https://godotengine.org/download 装一份。
> 第一次打开会导入资源（`.godot/`）。不需要 Node / Cocos / 浏览器。

## 操作与目标

- 目标：在网格上放兵，把同级单位两两合成：合成后攻击范围提升，并给相邻单位叠加增益。守住山门，清光所有来敌即通关。
- 点空格：花费金币放兵
- 依次点两个同级单位：合成（等级 +1，范围 +26）
- 再点已选中的单位：出售（返还 40%，增益回收）
- Esc / P：暂停
- 关卡：8 关 · 方向：landscape · 设计分辨率 1280×720 · 固定步长 1/60
- 存档：`user://dsg_<slug>_v1.json`（本地 JSON，版本化；设置里可清除）

## 工程结构

| 路径 | 说明 |
|---|---|
| `project.godot` / `main.tscn` | Godot 4.8 工程配置 / 入口场景（Control + app.gd） |
| `content.json` | 全部内容：关卡 / 波次 / 数值 / 主题 / 帮助（与 HTML、Cocos 同源） |
| `scripts/app.gd` | 游戏壳：标题 / 选关 / 战斗 HUD / 暂停 / 结算 / 设置 / 结局 / 输入 / 存档 / 音效合成 / 截图 CLI |
| `scripts/rules/` | **纯逻辑规则**（`merge_rule.gd` / `hook_rule.gd`）；headless 可跑 bot 逐关仿真 |
| `scripts/views/` | 2D 即时绘制（调色板 / 粒子 / 网格 / 钩爪 / 飘字 / 打击感） |
| `scripts/rng.gd` / `save_store.gd` / `gd_util.gd` | 确定性 PRNG / 版本化存档 / 绘制与文本小工具 |
| `tools/godot_sim.gd` | headless 逐关仿真（bot 通关 + 摆烂反例） |
| `design/game-spec.json` | 规格（若从资料/规格生成） |
| `production/` | 设计文档包 + 24 门禁 + 验收证据（由 `game_docs` / `game_check` 写） |
| `shots/` | Godot 真机截图（`godot-title.png` / `godot-play.png`） |
| `godot-check.json` | 本次验收报告（runId / 检查 / 仿真 / 截图） |

## 改什么（推荐顺序）

| 想改 | 改哪里 |
|---|---|
| 关卡 / 数值 / 波次 | `content.json`（或 `design/game-spec.json` 后重新生成；`content` 直接手改也行） |
| 规则 / 平衡 | `scripts/rules/*_rule.gd`（纯逻辑，无渲染依赖） |
| 画面 / 动效 | `scripts/views/*_view.gd` |
| 壳层 / 按钮 / HUD | `scripts/app.gd` |
| 主题 / 颜色 | `content.json → theme.palette`（`#rrggbb` / `rgba()` 都支持） |

## 验收 / 仿真 / 截图

```bash
# 1) 无头脚本校验（解析错误/启动错误）
godot --headless --path . --quit-after 5
# 2) 逐关机器人仿真（bot 全通关 + 不操作不通关）
godot --headless --path . --script tools/godot_sim.gd -- --out=shots/godot-sim.json
# 3) 真机截图（需要桌面；会短暂弹窗）
godot --path . --resolution 1280x720 --quit-after 600 -- --shot=shots/godot-title.png --shot-after=0.9
godot --path . --resolution 1280x720 --quit-after 600 -- --shot=shots/godot-play.png --shot-after=1.0 --level=1 --auto --warmup=40
# 或走插件：game_check({dir}) / game_build({dir})
```

`--warmup=秒` 会不渲染地快进机器人到指定时间，`--shot-after=秒` 到点保存截图后自动退出；`--scene=title|levels|settings|ending` 可直接切屏；`--level=N` 直接进关。

## 导出（Godot 编辑器）

- 打开 `godot -e --path .` → 项目 → 导出 → 添加 Web / macOS / Windows / Linux → 导出项目。
- 若无导出模板，点 Project → Export → 安装模板（或从 godotengine.org 下载同版本 export templates）。
- 本生成器只保证 headless 校验 + 真机截图 + 规则仿真；平台包由 Godot 官方导出链完成。
- 可选：`godot --headless --path . --export-release "Web" build/web/index.html`（需已装 Web 导出模板）。

## 与 HTML / Cocos 版本的关系

- **HTML5 / JS（推荐首选原型）**：最快迭代 + 实时预览 + 选区 AI 改 + 视频审片 + 24 门禁，先在这里把玩法做对。
- **Cocos Creator 3.8**：跨端发行（Web / Android / iOS / 鸿蒙），原生工程 + Prefab。
- **Godot 4.8（本工程）**：开源原生管线 · GDScript · 轻量可读；同一份 `content.json` 和数值表；桌面/移动导出走 Godot 官方模板。

## 元信息

- 方向 landscape · 关卡 8 · 种子 2762914318
- 主题 糖果童话（candy） · 引擎 godot / godot-gdscript
- 3D 介绍：本插件介绍页的《星陨之门》是概念演示；实际游戏引擎产出以本工程 / HTML / Cocos 为准。
