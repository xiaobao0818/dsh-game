# Changelog

## 1.3.0

- 新增「AI 游戏工作室层」：`production/` 自动生成 18 份项目文档（一页纸、概念、支柱、系统 GDD、关卡与难度、经济、UX/HUD、美术/声音圣经、无障碍、测试计划、发布清单、风险、本地化、玩家旅程、复盘、团队角色）+ GATES。
- 新增 `game_docs` 工具与 CLI `docs` 命令；`game_forge` 生成即带文档，`game_check` 重算 20 道交付门禁（通过/有保留/不通过/未评估）。
- 新增三档流程（minimal ≤10 关 / standard 11–30 / full >30），默认 minimal，按需升档。
- 新增 P0 无障碍设置「低动态效果」（关闭屏幕震动/闪屏，降低粒子量）。
- 质量门禁：WCAG 对比度实测、关卡覆盖、难度跳变、经济流向、确定性指纹、占位扫描、本地化清单等。
- 文档：`docs/AI-STUDIO.md`、`docs/LICENSE-ATTRIBUTION.md`（MIT 上游归属）。

## 1.2.0

- 插件英文标识改为 **dsh-xiaobao-game-engine**（包名 / bundle 入口 / skill id 统一为 `xiaobao-game-engine`）；工具名 `game_*` 保持不变，已安装用户按 README 迁移即可。
- 生成物 `generator` 字段、文档路径与示例工程同步更新。
- 中文名仍为「小宝游戏引擎」，英文名 **Xiaobao Game Engine**。

## 1.1.1

- 插件中文名正式定为 **小宝游戏引擎**（英文名 Xiaobao Game Engine）；更新 locale、README、文档与生成物中的品牌名。
- 无功能与产物变化。

## 1.1.0

- 新增 Cocos Creator 3.8 运行时：生成可打开的 Cocos 工程（场景 / TS 脚本 / 项目配置 / 构建与冒烟脚本）。
- 新增 `CanvasSurface`：把同一套 Canvas2D 游戏代码桥接到 Cocos `Graphics` + `Label`，HTML 与 Cocos 共用 `content` / `rules`。
- `game_forge` 支持 `engine: "html" | "cocos"`（描述含 Cocos 时自动选择）；`game_build` / `game_check` 自动识别工程类型。
- 新增 Cocos 交付自检：Cocos CLI 构建 + 无头 Chrome(WebGL, swiftshader) 启动/战斗/结算冒烟 + 截图。
- 性能优化：离屏背景缓存一次性转为静态 Graphics 节点；补齐 bezier / clip / drawImage / 渐变 / 字体适配与回退。
- 新增 6 款 Cocos 演示工程（`examples/cocos/`），HTML 演示全部用新引擎重新生成并验收。
- 文档：PLAYBOOK 新增双运行时章节；skill / README / locale 更新；新增交付说明 `docs/DELIVERY.md`。

## 1.0.0

- 首个版本：DSH 插件 + 生成引擎，支持一句话生成 HTML5 完整游戏（6 种玩法基因 × 10 套题材）。
- 交付物：多文件工程 + 单文件离线版（Canvas 程序化美术 / WebAudio 合成 / localStorage 存档）。
- 自检：数据校验、机器人逐关仿真、单文件零外链、无头 Chrome 截图与 FPS。
- 6 款演示游戏与《游戏开发方法论》。
