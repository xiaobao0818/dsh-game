# 小宝 v4 · 把资料变成新游戏

只需给出介绍、规则或策划资料。Harness 可以为项目单独编写输入、状态更新、界面、关卡、胜负判定和求解机器人。新游戏共用启动、选关、暂停、结算、存档、编辑器和离线打包功能。引擎保留 11 套现成玩法供明确匹配的项目复用。新机制不需要注册到玩法列表。

## 在 Harness 里开始

可以直接发送下面这段需求，也可以附上开发资料。

> 用小宝引擎做一款竖屏游戏《候鸟收发室》。信件只写着下一站的气候，玩家一回合只能移动一支鸟群。温暖会消耗水，寒冷会消耗体力，途中允许两支鸟群交换信件。请独立设计站点、调度规则和通关条件，让玩家有不同的路线选择。验证一次错误交接和一次正确交接。

希望强制创作全新玩法时，指定 `genre: "original"`。在正常对话中无需自行编写 JSON。以下为工具参数示意，目录使用工作区内的新目录。

```json
{
  "brief": "候鸟收发室。两支鸟群可以交换信件，每回合只能移动一支。根据气候决定路线。",
  "genre": "original",
  "levels": 5,
  "dir": "/workspace/games/post"
}
```

| 阶段 | 引擎执行的工作 | 核对位置 |
|---|---|---|
| 读资料 | 提取介绍、文档、关卡表及其定位，识别技术路线 | `design/sources.json`、`game_plan` |
| 做设计 | 根据实际操作决定能否复用现成玩法。原创模式下整理原文引用、行为、取舍、关卡变化、视觉设计与补充假设 | `docs/creative-design.json`、`creation.design` |
| 写程序 | 用 Harness 模型创作独立规则与绘制源码，定义每个项目的自有参数、成功策略、失败路径和行为测试 | `design/game-spec.json` 的 `gameplay.original` |
| 验证并修正 | 用新实例逐关重放输入，无操作对照，走首关失败路线，核对指定输入造成的状态变化。把预验错误交给模型，最多生成三版程序 | `creation.attempts`、`check-report.json` |
| 交付 | 生成可编辑工程，构建单文件，在 Chrome 中触摸并检查状态变化。复核需求、体验与错误日志 | `designer.html`、`dist/`、`delivery/` |

输入优先使用明确的玩法要求。标题、题材或孤立的“海底”“升级”等词不应改变核心玩法。遇到混合机制可以明确要求原创。若需要 Godot 或 Cocos，先看[技术选型](ENGINE-CHOICE.md)。

`game_plan` 不调用模型。`mode=original` 且 `requiresAuthoring=true` 表示需要创作代码。此时 `supported=false` 表示本地尚无可直接构建的程序，下一步是 `game_forge`。自动创作使用当前 Harness 可用的模型，资料文字会进入该模型的上下文。未取得路由时，主对话 Agent 仍可阅读[原创程序接口](../engine/original-api.md)，编写项目自己的 `program.json` 和 `game.js`，再把其目录传入 `game_forge.program`。无需改动引擎本身。

## 独立命令行

用 Node 在仓库或离线包根目录执行。只在显式启用 `--ai` 时，命令行才使用配置的模型接口。该接口接收 `model`、`messages`、`max_tokens`，返回 `choices[0].message.content`。可用 HTTPS 服务或本机 HTTP 服务。通过环境设置 `XIAOBAO_MODEL_URL`（完整推理接口地址）、`XIAOBAO_MODEL`（模型名），需要鉴权时设置 `XIAOBAO_MODEL_KEY`，不要把密钥写进源码或命令参数。

```sh
node engine/forge.mjs forge --ai --genre original --brief "风向每三步反转，控制两艘帆船互相接力运货" --dir games/wind
node engine/forge.mjs forge --ai --genre original --files brief.md,levels.csv --dir games/story
```

没有生成模型时，可直接编译本地资源规则或自带原创程序。下面三组命令均可离线复现。

```sh
node engine/forge.mjs forge --files engine/examples/port/brief.txt,engine/examples/port/levels.csv --seed 412 --dir games/port
node engine/forge.mjs forge --program engine/examples/tide --files engine/examples/tide/brief.md,engine/examples/tide/levels.csv --seed 412 --dir games/tide
node engine/forge.mjs forge --program engine/examples/orbit --files engine/examples/orbit/brief.md --seed 412 --dir games/orbit
node games/tide/tools/serve.mjs 8080
```

打开 [试玩](http://127.0.0.1:8080) 或 [关卡编辑器](http://127.0.0.1:8080/designer.html)。三个项目使用不同的状态和测试。前者从中文数量变化生成资源图与求解逻辑。后两者分别提供带有时间依赖的路线规划和实时双轨移动源码，供研究程序接口。

![原创游戏的专属燃料与旅客参数](original-editor.png)

### 离线文本编译的范围

资源链语法支持 2–6 种资源和 2–5 个工序。每行一句，写清初始数量、各项成本与产出、目标和步数。资源名可以自定。下面这份文本能用 `forge --files 工坊.txt --dir games/mill` 直接生成。也可通过 CSV 对每关的目标和步数作单独调整。

```text
《山谷糖坊》
初始甘蔗2，蔗糖0，点心0
压榨：消耗1甘蔗，获得2蔗糖
烘焙：消耗2蔗糖，获得1点心
补货：获得1甘蔗
目标点心达到2
限5步
```

离线文本编译器只处理这类有明确数量与转换关系的说明。其他自由描述需要创作模型或独立程序。原创游戏可做 1–60 关。资料表中无法映射的字段要逐项处理，待定项见 `delivery.missing` 与 `plan.gaps`。

## 迭代已有工程

- 修改玩法源码时，复制 `docs/original-source.txt` 到工作文件中编辑。不要改动 `js/rules/original.js` 或打包在 `js/vendor` 的执行环境。工作台的“AI 直接改”会把虚拟 `game.js` 映射到当前项目的规则源码。
- 修改难度时，编辑器会读取项目的 `tuning`，示例中分别是燃料与旅客、生产目标与步数、信标数量与速度。关卡补丁按原有方式用 `game_spec preview/update` 合并。
- 规则和目标同时改变时，一并修改 `gameplay.original` 里的行为测试、失败路线和胜负说明。修改了原始需求的项目还需要重新核对追溯记录。

```sh
node engine/forge.mjs update --dir games/tide --source ./new-game.js --preview
node engine/forge.mjs update --dir games/tide --source ./new-game.js
node engine/tools/audit.mjs --dir games/tide
```

预览的退出码为 2，表示尚未完成交付验收。独立审计会比对规则哈希，并对提供的 `probes` 重新执行输入与状态断言。程序测试可以验证给定操作及其效果。玩法是否忠于全部资料、画面质量、平衡、可理解性和真机性能仍需实际试玩。

## 能力边界与维护

- 原创程序在内嵌 QuickJS 环境中执行，只交换 JSON、绘制命令和操作数据。支持自定义二维画面、触控、键盘和时间步进。不能直接操作 DOM、读取文件或联网。单次调用有时间和内存限制。生成后的整个工程仍含普通 JavaScript，第三方工程的其他脚本需按常规代码审查。
- 模型输入最多 48,000 个字符，规则源码上限 64,000 个字符。预验以 60 Hz 推演，单关最多模拟 120 秒，自动策略每 0.2 秒可提供一次点击。长局、大规模三维、专属手势或强实时玩法需要相应的原生开发及专用验收。
- 该版本提供三种已试玩的作品。设计模型调用和失败修复使用模拟响应复测。不同模型的创作品质与兼容性仍需另验。
- 开发者运行 `npm test` 验证纯代码链路。安装 Chrome 后可运行 `node engine/tools/original-matrix.mjs --out results`，输出到新目录。完整项目回归需在包含样例工程的仓库检出目录运行 `npm run test:regression`。
- 引擎运行不需要 npm 安装。维护者重建内嵌运行库时，可进入 `scripts/original-vm` 执行 `npm ci --ignore-scripts` 和 `node build.mjs`。依赖和许可证见 [第三方说明](LICENSE-ATTRIBUTION.md)。
