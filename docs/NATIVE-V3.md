# 从资料到可玩的自研游戏

内置 11 种玩法提供可运行的规则、绘制、输入、关卡与机器人。可按项目调整规则、做新玩法、接正式素材。默认项目保留源码、资料索引、可编辑规格和验收记录，玩家只需要 `dist/` 里的 HTML。编辑器、原始资料和测试脚本不会随单文件打包。

![自研关卡编辑器与折光解谜试玩](native-editor.png)

## 先做一局

仓库根目录运行以下命令。Node 运行生成器与仿真，完整触控检查还需要 Chrome 或 Chromium。

```sh
node engine/forge.mjs plan --brief "《夜航折光》转动镜片，反射光束，18关竖屏"
node engine/forge.mjs forge --brief "《夜航折光》转动镜片，反射光束，18关竖屏" --seed 703 --dir games/night
node games/night/tools/serve.mjs 8080
```

打开 [本地关卡编辑器](http://127.0.0.1:8080/designer.html)，在左侧选关，右侧调整数值，点“重新试玩”或“机器人试跑”。在 DSH 的游戏预览里也可从“更多”进入。试玩和演示使用临时存档。改动保存在当前页面内，请在关闭前点“导出改动”。

在另一个终端将导出的 JSON 应用到工程。把例子中的文件名换成实际下载路径。

```sh
node engine/forge.mjs update --dir games/night --spec ~/Downloads/levels-prism-jj.json --preview
node engine/forge.mjs update --dir games/night --spec ~/Downloads/levels-prism-jj.json
node engine/tools/audit.mjs --dir games/night
```

通过 DSH 使用 `game_spec({action:"preview",dir,spec})` 和 `game_spec({action:"update",dir,spec})`。预览只写系统临时目录，返回差异文本。预览未执行验收，CLI 退出码为 2。变更文件按游戏、关卡和原值核对。导出后若同一数值在工程里已变化，请刷新后重新比较。

## 用资料决定关卡

下面的两类资料可以同时传入。描述可写在 `--brief` 或 Markdown/TXT 里，明确参数使用“每关限时 80 秒”一类短句。独立关卡表支持 CSV、Markdown 表格、JSON 对象数组或 `{"levels":[...]}`。同一工程使用一张关卡表，id 从 1 连续到 6–60，空白项采用全局值或生成值。参考图会登记到素材清单，接入游戏并验证显示是单独的工作。DOCX、PDF、XLSX 使用提取旁车，保留段落、页码、单元格等定位。

```csv
关卡,名称,目标,时限秒,物品数
1,浅湾,600,90,30
2,暗礁,700,,32
3,群岛,800,,34
4,岬角,900,,36
5,海峡,950,,38
6,灯塔,1000,85,40
```

```sh
node engine/forge.mjs forge --brief "《海岸巡游》钩爪打捞，每关限时 80 秒" --files levels.csv --dir games/coast
```

Harness 也可用 `game_forge({brief,files,dir})`，其中 files 是逗号分隔的路径。分步流程可使用 `import` → `spec` → `validate-spec` → `forge --spec`。已有规格时保留原始资料定位，直接调整 `levels.table` 下的标准字段。`raw` 只保留导入时的记录。资料有冲突或提取不足时先看回执，再决定实现方案。

| 玩法 | 可调关卡字段 |
|---|---|
| horde / merge | startGold、baseHp、waveCount，merge 另有 summonCost |
| hook | sec、target、items、valueScale |
| idle | days、ap、startCoins、target、fanTarget、econMul |
| sort | window、par |
| survivor | duration、bossAt、bossHp |
| brick | lives、ballSpeed、paddleW |
| prism | slack |
| runner3d | hp、goalDistance、baseSpeed、spawnGap |
| ring3d | need、ringCount、timeLimit、speed、radius |
| stack3d | target、speed、perfect |

通用字段为 id、name 和挑战关标记 boss。标记控制关卡展示，特殊首领行为由玩法规则与波次决定。中文表头、单位和上下限以 `game_plan` 的 `design.tuning` 和 `engine/lib/design.mjs` 为准。全局值在 `gameplay.rules` 中以 `level.字段名` 存储，单关显式值优先。无法直接映射的列进入 `mapping.unmapped`，自检将提示待实现。任意自然语言需求仍需逐条核对，流程会保留原文和人工验收项。

## 开发原创玩法

先确定玩家每一步做什么决定，怎样从反馈中判断对错，失败后怎样改进。第一关检验基本操作，中段检验策略选择，末段检验组合能力。`docs/campaign.json` 记录生成时的关卡参数与建议试玩指标。手写规则可能改变实际值，交付请以运行结果为准。

| 改动 | 位置 | 验证 |
|---|---|---|
| 单个项目的操作、判定、资源流 | `js/rules/<genre>.js` | 调整 `createRule(svc)`，保持 `init/update/pointer/status/bot/debug`，通过 `svc.finish` 只结算一次 |
| 2D 画面、HUD、专属标题画 | `drawWorld`、`drawHUD`、模块导出 `titleArt(ctx,w,h,t,content)` | 手机比例与横屏各检查一次，验证实际点击区域 |
| 轻量 3D | `draw3D`、`title3D` 和 `js/gl3d.js` | 检查 WebGL 可用性、实际帧率和渲染异常 |
| 可复用的新玩法 | `engine/lib/genres.mjs`、`genre-<id>.mjs`、`engine/rules/<id>.js`、`engine/lib/design.mjs` | 增加关键词、内容生成、规则和调参范围，执行新玩法与全部玩法回归 |

项目中手改 `js/content.js` 时保留 `export const CONTENT = {...};` 纯 JSON 结构。更新会比较上次生成内容、新规格生成内容和当前文件。按 id 合并关卡，对象逐字段合并，其他数组按整体比较。两边同时改了同一项会返回 `E_UPDATE_CONFLICT`，原工程与上次生成基线不动，候选在 `delivery/candidates/`。应用时归档被替换的文件，写入中途失败会回滚。后续验收失败应读取本次回执，修复后再次 check。

旧项目可直接运行 `check`，已有 v3 自研 JS 和具备规格及清单的 cocos-native 可执行 `update`。没有基线的旧工程请在新目录按原种子、玩法、关卡生成，逐项移植改动。不要用覆盖生成替代增量合并。

## 如何判断完成

- `game_check` 检查数据、逐关机器人、无操作对照、单文件和 Chrome 触控。无操作对照有时会因原有玩法的自动攻击而通关，需结合报告调参。
- `check-report.json` 记录渲染帧率、触控、设置刷新和产物哈希。`delivery/latest-run.json` 指向最新运行，更新后的 `checkRun` 指向它调用的自检。
- `design/traceability.json` 保留来源、需求、测试、证据。人工验收和特定设计要求需要独立证据。自动流程通过不代表游戏好玩、美术达标、真机通过或已发布。
- CLI 退出码 0 表示本次命令通过，2 表示有未评估项，1 表示失败。没有浏览器、缺外部引擎或资料未覆盖时，请检查 `delivery.missing`。
- `node engine/tools/native-js-test.mjs` 检查生成、编辑、关卡、冲突、事务、真实触控与篡改识别。`node engine/tools/native-matrix.mjs --browser --json matrix.json` 运行 11 种玩法三组种子，各 60 关，种子 703 额外执行 Chrome 触控与独立审计。
