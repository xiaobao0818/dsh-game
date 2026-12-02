# 深海钩爪·打捞队 · 游戏规格

- gameId：`深海钩爪-打捞队` · schema v1
- 运行时：cocos-native · 方向：portrait（720×1280）· 种子：1189332471
- 玩法：钩爪打捞 / 题材 ocean
- 平台：web-mobile · 关卡：6 · 素材：1

校验：✅ 通过；1 条告警

## 需求与追溯

| ID | 优先级 | 类型 | 要求 | 来源 | 测试 | 状态 |
|---|---|---|---|---|---|---|
| R-101 | must | ux | 手机竖屏锁定，设计分辨率 720×1280，钩爪支点固定在中轴线上 | SRC-002:L4 | T-001 | confirmed |
| R-102 | must | rule | 钩爪在 -75° 至 75° 之间以关卡钩速往返摆动，点击屏幕任意位置即发射 | SRC-002:L4 | T-002 | confirmed |
| R-103 | must | rule | 抓取判定为沿当前摆角射线命中最近的打捞物，命中即勾住并回收 | SRC-002:L4 | T-003 | confirmed |
| R-104 | must | rule | 回收速度 = 基础钩速 ÷ (1 + 重量 × 0.35)，重量与价值成正比 | SRC-002:L4 | T-004 | confirmed |
| R-105 | must | ux | 下滑手势加速回收，加速时消耗 1 点体力；体力上限 3 点，每 5 秒恢复 1 点 | SRC-002:L4 | T-005 | confirmed |
| R-106 | must | rule | 单局时限取自关卡表，时限归零立即结算，累计价值达到目标即通关 | SRC-002:L4 | T-006 | confirmed |
| R-107 | should | content | 共 6 关，教学 1–2 关、常规 3–4 关、挑战 5–6 关，目标价值与物品价值逐关递增 | SRC-002:L4 | T-007 | confirmed |
| R-108 | should | save | 版本化本地存档：关卡进度、最高分、音频开关，存档版本号 1 | SRC-002:L4 | T-008 | confirmed |
| R-109 | should | platform | Web Mobile 为必验构建目标，Android/iOS 后续按平台构建 | SRC-002:L4 | T-009 | confirmed |
| R-110 | could | ux | HUD 显示剩余体力与单次加速的可用状态 | SRC-002:L4 | T-010 | confirmed |
| REQ-011 | must | rule | 核心玩法：摆钩抓宝，越重越慢；限时达标，升级钩爪。 | SRC-001:L2 | T-011 | confirmed |
| REQ-012 | must | content | 共 6 关，关卡 id 从 1 连续 | SRC-003 | T-012 | confirmed |
| REQ-013 | must | ux | 界面方向 竖屏（设计分辨率 720×1280） | SRC-001:L4 | T-013 | confirmed |
| REQ-014 | must | save | 版本化本地存档：通关进度、最高分、星级、音频设置，刷新后保持 | SRC-001 | T-014 | pending |
| REQ-015 | must | platform | Web Mobile 构建可运行；Android/iOS/鸿蒙按需在 Cocos Creator 构建 | SRC-001 | T-015 | pending |

## 关卡表

| 关 | 名称 | Boss | 关键参数 | 来源 |
|---|---|---|---|---|
| 1 | 浅滩试钩 |  | timeLimit=60 quota=210 | SRC-003 |
| 2 | 港口练习 |  | timeLimit=60 quota=240 | SRC-003 |
| 3 | 残骸初见 |  | timeLimit=60 quota=450 | SRC-003 |
| 4 | 旧船腹地 |  | timeLimit=55 quota=700 | SRC-003 |
| 5 | 暗流深处 |  | timeLimit=50 quota=720 | SRC-003 |
| 6 | 沉船之底 |  | timeLimit=45 quota=1300 | SRC-003 |

## 素材

| ID | 路径 | 用途 | 状态 | 授权 |
|---|---|---|---|---|
| AST-001 | design/sources/raw/参考图.png | 参考图 / 素材候选 | reference | unknown（用户提供，需确认授权） |

## 资料索引

| 来源 | 类型 | 文件 | 提取状态 | 哈希 |
|---|---|---|---|---|
| SRC-001 | markdown | design/sources/raw/简介.md | ok | a51dc0eed4d1 |
| SRC-002 | markdown | design/sources/raw/规则.md | ok | 3d36f017bd01 |
| SRC-003 | csv | design/sources/raw/关卡-3.csv | ok | 96dbc51da33f |
| SRC-004 | image | design/sources/raw/参考图.png | partial | 3c52361aeeda |
| SRC-005 | docx | design/sources/raw/美术说明.docx | ok | 1692dd3bad89 |
| SRC-006 | xlsx | design/sources/raw/数值表.xlsx | ok | ae4a3a7ea57e |
| SRC-007 | pdf | design/sources/raw/扫描草图.pdf | partial | 6bafaaec61ab |
| SRC-008 | text | design/sources/raw/操作说明.txt | ok | 90b4c159ab54 |

## 待确认

- REQ-014：版本化本地存档：通关进度、最高分、星级、音频设置，刷新后保持
- REQ-015：Web Mobile 构建可运行；Android/iOS/鸿蒙按需在 Cocos Creator 构建
