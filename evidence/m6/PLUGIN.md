# M6 · 插件接入验收（真实 DSH 安装 + 真实工具调用）

## 1. 安装记录

| 项 | 值 |
|---|---|
| DSH 版本 | 0.2.2-rc.5（desktop profile） |
| Profile | `/Users/zhangxiaobao/.dsh/profiles/desktop` |
| 安装前 | `dsh-xiaobao-game-engine@1.3.0`，来源 `link:/Volumes/张小宝/202611/game-studio` |
| 操作 | `plugin_manager remove_bundle dsh-xiaobao-game-engine` → `plugin_manager install_bundle /Volumes/张小宝/202612/dsh-game` |
| 安装后 | `dsh-xiaobao-game-engine@2.0.0`（v2.1 交付时已重装为 `2.1.0`，仍指向 `/Volumes/张小宝/202612/dsh-game`） |
| 操作日志 | v2.0：`operation-dK5NSx/pnpm.log`（移除）、`operation-JgghT3/pnpm.log`（安装）；v2.1：`operation-GpeBdi/pnpm.log`（移除）、`operation-lteZ7P/pnpm.log`（安装 2.1.0） |

> 注意：安装后 profile 里的插件指向本次工作副本（v2.0.0）。若要回到旧副本，重新 remove → install `/Volumes/张小宝/202611/game-studio` 即可。

## 2. 工具面（7 个，均已在本会话真实注册）

`game_genres` / `game_plan` / `game_forge` / `game_build` / `game_spec` / `game_check` / `game_docs`

- 定义完整性由模拟宿主测试覆盖：`engine/tools/plugin-mock-test.mjs` → 16/16（参数 schema、timeout、并发标记、render、skill 注册、回执结构）。
- 真实调用验证：
  - `game_genres`：返回 6 个基因 + 运行时 `cocos-native` / `cocos-bridge`。
  - `game_spec { action: "validate" }`：tower-merge 规格 → 需求 17 / 关卡 8 / 0 errors。
  - `game_check`（HTML 工程）：data/sim/singlefile pass，browser 按参数记未评估。
  - `game_forge`（HTML 一句话，`check:false`）：工程 + 单文件 + 文档包，回执含 `runId/runDir/delivery`。
  - `game_forge`（**spec → 原生 Cocos，完整自检**）：`delivery: pass`，逐关 8/8、摆烂 0/8，浏览器进战斗/结算并写存档，门禁仅 G20 人工。
- 随包 skill `xiaobao-game-engine` 重新注册（本会话 skill 目录可见），内容包含 v2 资料工程流程。

## 3. 真实调用产物

| 调用 | 目录 | 结果 |
|---|---|---|
| `game_forge` 一句话（HTML，check=false） | `evidence/m6/real-call` | ok；单文件 `dist/大排档进化录.html` 118.9 KB；run `20261201-143722-22776-b5e480` |
| `game_forge` spec → 原生 Cocos（完整自检） | `evidence/m6/native-call` | ok / `delivery pass`；run `20261201-143733-22852-e661dc`；构建 20.4s / 54 文件；逐关 8/8、运行时 8/8、玩家流程 8/8；截图 `shots/`；门禁 19 通过 + G20 人工 |

关键回执副本：`native-call-cocos-check.json`、`native-call-latest-run.json`、`real-call-latest-run.json`。

## 4. 结论

- 插件可在真实 DSH 中安装、启停、注册工具与 skill，并从会话里真实调用。
- `game_forge` 现在同时支持「一句话」与「已确认规格」两条入口；原生 Cocos 全链路（规格 → 工程 → 构建 → 浏览器验收 → 门禁）在真实调用中通过。
- 安装/卸载会改写用户 profile 的依赖链接，该行为已在上面记录；工具调用不修改用户其它文件。
