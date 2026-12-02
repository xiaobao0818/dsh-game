# 合成塔防·山门阵 · 游戏规格

- gameId：`合成塔防-山门阵` · schema v1
- 运行时：cocos-native · 方向：landscape（1280×720）· 种子：2550536653
- 玩法：合成塔防 / 题材 jiangshi
- 平台：web-mobile · 关卡：8 · 素材：1

校验：✅ 通过；1 条告警

## 需求与追溯

| ID | 优先级 | 类型 | 要求 | 来源 | 测试 | 状态 |
|---|---|---|---|---|---|---|
| R-001 | must | ux | 手机横屏锁定，设计分辨率 1280×720，HUD 不遮挡网格区域 | SRC-002:L4 | T-001 | confirmed |
| R-002 | must | rule | 网格为 5 列 4 行共 20 格，每格最多 1 个单位，落点在格心对齐 | SRC-002:L4 | T-002 | confirmed |
| R-003 | must | rule | 两个同名同级单位合成 1 个等级 +1 的同名单位，等级上限 6 | SRC-002:L4 | T-003 | confirmed |
| R-004 | must | rule | 每合成一级，攻击范围在基础值上提升 12%，按等级累乘 | SRC-002:L4 | T-004 | confirmed |
| R-005 | must | rule | 合成产出的单位向上下左右相邻格守军提供 8% 攻击增益，同一目标最多叠加 3 层 | SRC-002:L4 | T-005 | confirmed |
| R-006 | must | rule | 提供增益的单位被合成掉或出售时，其增益立即回收 | SRC-002:L4 | T-006 | confirmed |
| R-007 | must | content | 共 8 关，节奏为教学 1–2 关、常规 3–4 关、挑战 5–7 关、Boss 第 8 关 | SRC-002:L4 | T-007 | confirmed |
| R-008 | must | save | 版本化本地存档：关卡进度、最高分、星级、音频开关，存档版本号 1 | SRC-002:L4 | T-008 | confirmed |
| R-009 | should | ux | 暂停、重试、下一关在战斗场景内单次点击可达 | SRC-002:L4 | T-009 | confirmed |
| R-010 | should | rule | 经济：初始金币 120，放置价格 20，击杀奖励按波次表逐波结算 | SRC-002:L4 | T-010 | confirmed |
| R-011 | should | platform | Web Mobile 为必验构建目标，Android/iOS 后续按平台构建 | SRC-002:L4 | T-011 | confirmed |
| R-012 | could | ux | 出售单位返还 50% 放置价格并回收其增益 | SRC-002:L4 | T-012 | confirmed |
| REQ-013 | must | rule | 核心玩法：同级单位两两合成，越合越强；自动攻击来敌，守住底线。 | SRC-001:L2 | T-013 | confirmed |
| REQ-014 | must | content | 共 8 关，关卡 id 从 1 连续 | SRC-003 | T-014 | confirmed |
| REQ-015 | must | ux | 界面方向 横屏（设计分辨率 1280×720） | SRC-001:L4 | T-015 | confirmed |
| REQ-016 | must | save | 版本化本地存档：通关进度、最高分、星级、音频设置，刷新后保持 | SRC-001 | T-016 | pending |
| REQ-017 | must | platform | Web Mobile 构建可运行；Android/iOS/鸿蒙按需在 Cocos Creator 构建 | SRC-001 | T-017 | pending |

## 关卡表

| 关 | 名称 | Boss | 关键参数 | 来源 |
|---|---|---|---|---|
| 1 | 新兵试阵 |  | startGold=120 baseHp=20 waveCount=3 | SRC-003 |
| 2 | 增益初识 |  | startGold=140 baseHp=20 waveCount=3 | SRC-003 |
| 3 | 双路来袭 |  | startGold=160 baseHp=18 waveCount=4 | SRC-003 |
| 4 | 石阶硬仗 |  | startGold=180 baseHp=18 waveCount=4 | SRC-003 |
| 5 | 三路混战 |  | startGold=200 baseHp=16 waveCount=5 | SRC-003 |
| 6 | 关隘死守 |  | startGold=220 baseHp=16 waveCount=5 | SRC-003 |
| 7 | 断崖决战 |  | startGold=240 baseHp=14 waveCount=6 | SRC-003 |
| 8 | 山门终局 | 是 | startGold=260 baseHp=14 waveCount=6 | SRC-003 |

## 素材

| ID | 路径 | 用途 | 状态 | 授权 |
|---|---|---|---|---|
| AST-001 | design/sources/raw/参考图.png | 参考图 / 素材候选 | reference | unknown（用户提供，需确认授权） |

## 资料索引

| 来源 | 类型 | 文件 | 提取状态 | 哈希 |
|---|---|---|---|---|
| SRC-001 | markdown | design/sources/raw/简介.md | ok | 8b8ff1f5bda9 |
| SRC-002 | markdown | design/sources/raw/规则.md | ok | 23603112bdac |
| SRC-003 | csv | design/sources/raw/关卡-3.csv | ok | 67f5c945854a |
| SRC-004 | image | design/sources/raw/参考图.png | partial | 6e8f37779fbf |
| SRC-005 | docx | design/sources/raw/美术说明.docx | ok | 72905bb23ece |
| SRC-006 | xlsx | design/sources/raw/数值表.xlsx | ok | 235ee351944e |
| SRC-007 | pdf | design/sources/raw/设计稿说明.pdf | ok | c655678e8c24 |
| SRC-008 | json | design/sources/raw/素材清单.json | ok | 80ef30f22539 |

## 待确认

- REQ-016：版本化本地存档：通关进度、最高分、星级、音频设置，刷新后保持
- REQ-017：Web Mobile 构建可运行；Android/iOS/鸿蒙按需在 Cocos Creator 构建
