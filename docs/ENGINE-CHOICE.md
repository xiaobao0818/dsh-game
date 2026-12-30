# 小宝游戏引擎 v4 · 技术选型

从玩家需要做的事情开始。常规项目默认用小宝自研 JS 从立项开发到交付。沿用 `engine=html` 和 `runtime=html`，工程元数据另有 `architecture=xiaobao-native`。原生在这里指团队自研的运行时，交付载体是浏览器或 WebView。Android、iOS 安装包需要单独处理。

| 项目需要 | 选型建议 | 当前自动生成范围 |
|---|---|---|
| 全新机制、混合操作、用户资料里的独立规则 | 自研 2D 原创程序 | [从资料创作](ORIGINAL-GAMES.md)，项目自定义输入、绘制、状态、胜负和测试 |
| 2D、界面密集、益智、经营、防守、休闲、离线分享 | 自研 Canvas 2D | horde、merge、hook、idle、sort、survivor、brick、prism |
| 轻量 3D 几何场景和小型动作游戏 | 自研 WebGL 2 | runner3d、ring3d、stack3d |
| 模型、蒙皮骨骼、复杂三维物理、地形或寻路 | 评估 Godot | 需要专门开发 3D 场景。内置 GDScript 生成器仅提供二维 merge、hook |
| 明确依赖组件、Prefab、Inspector、多场景和原生发行 | 评估 Cocos Creator | cocos-native 支持 merge、hook。兼容桥接还支持 horde、sort、survivor、idle |

## 选型步骤

1. 保留项目已有运行时和用户指定的技术要求。新项目无需指定引擎。`native`、`js`、`xiaobao` 是自研 JS 的入口别名。
2. 用 `game_plan` 读取 `engine`、`runtime`、`recommendedEngine`、`supported`、`gaps`。建议评估的引擎与实际使用的生成器可以不同。重度需求会列入待开发项。
3. 匹配不到玩法时，先从原始描述提取行动、关键决策、状态变化、胜负、局外进度和体验指标。调用 `game_forge` 并指定 `genre=original`，可由 Harness 自动编写或直接提供原创程序。只有确认内置玩法可以作为开发基底时才显式指定 `genre`。不能把一个同题材的样例当作目标游戏交付。
4. 生成器不支持指定引擎和玩法的组合时返回 `E_ENGINE_GENRE`。保留引擎要求，另行开发缺失部分，记录验收缺口。
5. 对已有项目执行 `game_spec preview` 后再 `update`。更换引擎或玩法需要另开工程并核对每一条规则。三个后端的字段和坐标体系不同。

具体命令、关卡参数和验收方法见 [原生开发手册](NATIVE-V3.md)。
