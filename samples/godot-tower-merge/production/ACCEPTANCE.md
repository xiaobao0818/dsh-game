# 交付验收 · 糖果森林合成记

- 运行 ID：`20261215-183406-37048-74c78d`
- 开始 / 结束：2026-12-15T10:34:06.890Z → 2026-12-15T10:34:15.375Z
- 交付状态：**pass**

## 检查项

| 项 | 状态 | 证据 |
|---|---|---|
| structure | ✅ pass | Godot 4.8 工程 · merge · 1280×720 · content.json 可读 |
| environment | ✅ pass | Godot 4.8（/Applications/Godot.app/Contents/MacOS/Godot） |
| parse | ✅ pass | Godot headless：project.godot/main.tscn 加载通过，无脚本错误 |
| web-export | ✅ pass | Godot Web 导出 build/web（12 文件 / 45.9 MiB，3746ms；thread_support=false） |
| sim | ✅ pass | 机器人逐关 8/8 通关；摆烂 0/8 通关（1015ms） |
| browser | ✅ pass | Godot 真机渲染：标题 + 战斗截图（1280×720，209.9 FPS；warmup 39s） |
| build | ✅ pass | Godot 4.8 工程（37 文件 / 16626 KB，免构建；export via Godot） |
| audit | ✅ pass | 证据：bot 全通关 / 摆烂 0 通关 / 真机截图 |

## 门禁

| # | 门禁 | 状态 | 来源 | 证据 |
|---|---|---|---|---|
| G01 | 一页纸完整性 | ✅ pass | 生成 | 标题/副标题/卖点/目标/操作齐备；关卡 8、章节 2 |
| G02 | 支柱压力测试 | ✅ pass | 生成 | 3 条支柱 + 张力 + 反支柱已生成（见 02-游戏支柱） |
| G03 | 系统拆解 | ✅ pass | 生成 | 系统：board / tiers / enemies / modifiers |
| G04 | 关卡覆盖 | ✅ pass | 推导 | id 连续=true，章节覆盖=true |
| G05 | 难度曲线 | ✅ pass | 估算 | 最大相邻跳变 12%（>25% 告警） |
| G06 | 教学关 | ✅ pass | 估算 | 第 1 关承担教学（无文字弹窗，必须用才能过） |
| G07 | 经济水龙头/水池 | ✅ pass | 生成 | 合成经济：水池：召唤与升级；水龙头：击杀金币 + 出售返还。若召唤成本固定而金币产出随关卡放大，后期会出现金币囤积。 |
| G08 | 数值离群 | ✅ pass | 推导 | 所有定义表数值均为有限正数，无 NaN/Infinity |
| G09 | 存档版本/迁移 | ✅ pass | 生成 | save.v=1，存档走 deepMerge 迁移 |
| G10 | 确定性 | ✅ pass | 推导 | 内容指纹 2b0ad4e7447c4e22（同种子可复现） |
| G11 | 输入可达性 | ❔ unevaluated | 实测 | 需要一次浏览器运行（game_check / tools/headless.mjs）读取实际按钮矩形 |
| G12 | 对比度 | ⚠ warn | 推导 | 低于 4.5:1：危险 danger / 面板 ui（4.22）、次要文字 / 天空 sky（1.3） |
| G13 | 减少动态效果 | ✅ pass | 生成 | 设置项 lowfx 可关闭震动/闪屏（P0 光敏安全） |
| G14 | 本地化就绪 | ✅ pass | 生成 | 玩家可见字符串约 22 条 / 中文 211 字；建议抽 i18n 表 |
| G15 | 无占位内容 | ✅ pass | 推导 | 未发现 TODO/占位/待定 |
| G16 | 构建与单文件 | ✅ pass | 实测 | Godot 4.8 工程加载通过（37 个文件 / 16626KB，免构建；export 由 Godot 官方链完成） |
| G17 | 机器人全通关 | ✅ pass | 实测 | 逐关机器人 8/8 通关（种子 1 个，8 条逐关记录） |
| G18 | 摆烂反例 | ✅ pass | 实测 | 不操作通关 0/8 |
| G19 | 浏览器冒烟/截图 | ✅ pass | 实测 | 本次运行：scene=play fps=209.9 视口 1280×720；截图 shots/godot-*.png |
| G20 | 发布清单/法务 | 📝 manual | 人工 | 见 11-发布清单：字体/音乐/素材版权、干净机器验证、隐私与年龄分级 |
| G21 | 视觉清单/可读性 | ❔ unevaluated | 实测 | 需要一次带视觉采集的浏览器运行（原生工程 check 默认采集） |
| G22 | 策略退化反例 | ❔ unevaluated | 实测 | 需要一次 Bot 批量运行（原生工程 check 默认跑 4 seed × 多策略） |
| G23 | 真人盲测 | 📝 manual | 人工 | 用 playtest/ 盲测包找不了解规则的玩家试玩并填 feedback.csv；机器人只保证能通关/摆烂不通关 |
| G24 | 独立审计 | ❔ unevaluated | 实测 | 审计 undefined：通过 0 / 失败 0 / 未评估 0（规格对账、构建哈希、截图新鲜度、规则探针） |

> 「未评估」不等于通过；交付前请补齐对应证据。
