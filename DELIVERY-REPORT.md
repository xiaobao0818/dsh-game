# 资料 → Cocos 游戏 · 最终交付报告

> 交付日期：2026-12-01 · 仓库：`/Volumes/张小宝/202612/dsh-game` · 引擎版本：`2.0.0`
> 环境：macOS arm64（Darwin 25.6.0）· Node v26.4.0 · Cocos Creator 3.8.8 · Chrome 158.0.8127.37
> 交付形态：源码 + 可编辑工程 + Web Mobile 产物 + 验收报告（+ 每次运行的证据目录）

## 0. 一页结论

| 里程碑 | 要求 | 状态 | 证据 |
|---|---|---|---|
| M0 | 基线 + 复现既有缺陷 | ✅ | `evidence/m0/`（基线 11/12，4 个缺陷复现） |
| M1 | 验收链可信化（运行 ID/暂存/发布/原子报告/互斥锁/退出码） | ✅ | `evidence/m1/`、`evidence/regress/*`（fixcases 4/4） |
| M2 | 资料导入 → 结构化规格 → 追踪 | ✅ | `samples/*/design/`、`evidence/m2/` |
| M3 | 原生 Cocos 玩法工程 + 编辑器可编辑性 | ✅ | `samples/tower-merge`、`evidence/m3/`（6/6） |
| M4 | 增量更新 + 第二个样例 | ✅ | `evidence/m4/`（14/14）、`samples/hook-salvage` |
| M5 | 验收与性能 | ✅ | `evidence/m5/acceptance.md`（两样例 0 问题） |
| M6 | 文档/插件接入/兼容回归/交付 | ✅ | `evidence/m6/PLUGIN.md`、`evidence/regress/*`（fast 11/11、cocos 6/6、fix 4/4） |

**两款样例均通过完整验收**（规格、编辑器等价操作、逐关多种子、运行时逐关、玩家流程、构建、截图、门禁）；平台安装包（Android/iOS/鸿蒙）与真机性能按缺口如实记录。

## 1. 交付物清单

### 1.1 源码

- 插件外壳：`index.js`（7 个工具 + 随包 skill）、`package.json`（v2.0.0）、`skills/xiaobao-game-engine/SKILL.md`。
- 引擎：`engine/`（`forge.mjs` CLI、`lib/*` 运行/生成/规格/更新/门禁、`tools/*` 构建/自检/仿真/证据、`native/` 原生脚本模板、`cocos/tools/*` Cocos 构建与冒烟）。
- 回归入口：`engine/tools/regress.mjs`（`--fast` / `--cocos` / `--fixcases` / `--all`）。

### 1.2 可编辑工程（原生 Cocos Creator 3.8.8）

| 样例 | 目录 | 方向/关卡 | 关键规则 |
|---|---|---|---|
| 合成塔防·山门阵 | `samples/tower-merge/` | 横屏 1280×720 / 8 关 | 合成等级 +1（上限 6）；范围按等级 ×1.12 累乘；上下左右相邻 +8% 最多 3 层；源单位消失时增益回收；经济/存档/音频 |
| 深海钩爪·打捞队 | `samples/hook-salvage/` | 竖屏 720×1280 / 6 关 | 摆动挂钩；重量越重回收越慢；下滑加速耗体力（上限 3、每 5 秒回 1）；限时达标 |

每个工程包含：`assets/`（场景/Prefab/组件/脚本/资源）、`settings/`、`tools/`、`design/`（资料索引/规格/追溯）、`production/`（18 份文档 + GATES/ACCEPTANCE/studio.json）、`delivery/`（运行记录/生成清单/候选/归档）、`shots/`（本次截图）。

### 1.3 Web Mobile 产物

- `samples/tower-merge/build/web-mobile/index.html`（sha256 前缀 `d25bdf6a8827`，54 文件 / 7.0 MB）
- `samples/hook-salvage/build/web-mobile/index.html`（sha256 前缀 `1556c4143076`）
- 打开方式：本地静态服务器指向 `build/web-mobile/`（或 `python3 -m http.server`），不要用 `file://` 直接开（WebGL 资源需 HTTP）。

### 1.4 验收报告

- 总报告：`evidence/m5/acceptance.md`（+ `acceptance.json`、多 seed 仿真、性能采样）
- 分阶段：`evidence/m0/BASELINE.md`、`m1/M1-REPORT.md`、`m2/M2-REPORT.md`、`m3/M3-REPORT.md`、`m4/M4-REPORT.md`、`m6/PLUGIN.md`
- 工程内：`samples/*/production/{GATES.md,ACCEPTANCE.md,studio.json}`、`cocos-check.json`、`design/traceability.json`

## 2. 逐项验收记录

### 2.1 规格（资料 → 需求/关卡/规则）

| 项 | tower-merge | hook-salvage |
|---|---|---|
| 资料数 | 8（md×2/csv/png/docx/xlsx/pdf/json） | 8（含扫描件 pdf 标 partial） |
| 需求 / 必须 | 17 / 13 | 15 / 11 |
| 关卡 | 8（CSV 逐行） | 6（CSV 逐行） |
| 类型化规则 | 13（8 来源 + 5 默认） | 9（5 来源 + 4 默认） |
| schema 校验 | 0 error | 0 error |
| 追溯映射 | 17/17 行绑定实现+测试+本次证据 | 15/15 |

### 2.2 编辑器可编辑性

- `evidence/m3/editor-edit/report.json`：6/6 断言通过。
- 改序列化字段 `accentColor` → 构建 → 标题按钮区域 ΔB=+66.8；替换 `unit.png` SpriteFrame → 战斗区像素差 13.25%；改后冒烟正常。
- 手工改动在更新时保留（content 文案、Prefab 80×80、场景 `timeScale=1.25`）。

### 2.3 规则与关卡

| 断言/证据 | tower-merge | hook-salvage |
|---|---|---|
| Node 逐关（3 种子） | 24/24 | 18/18 |
| 摆烂反例 | 0/8 | 0/6 |
| Cocos 运行时逐关 | 8/8 | 6/6 |
| 规则目标断言（`native-rule-test.mjs`） | 15/15（两玩法合计） | — |
| 确定性 | 同种子一致 | 同种子一致 |

### 2.4 资源与界面

- 素材：程序生成占位（几何 PNG + 合成 WAV），清单在 `delivery/generation-manifest.json`；正式素材同名同尺寸替换即可。
- 界面：两方向各自视口正确；最小触控目标 52px（实测 ≥44）；截图 `samples/*/shots/{cocos-title,cocos-play,cocos-pause,cocos-result,cocos-result-flow}.png`。
- 对比度：塔防 pass；钩爪 pass（门禁 G12 推导值）。

### 2.5 玩家流程（真实输入）

- 两样例均 8/8 步：标题 → 开始 → 暂停 → 音频开关 → 继续 → 快进结算 → 下一关 → 刷新后存档恢复。
- 存档键 `dsg_<gameId>_v1` 在更新/重跑后不变。

### 2.6 性能（无头 Chrome + SwiftShader 软件渲染）

| 样例 | 视口 | 平均 FPS | 最低 FPS | 采样 |
|---|---|---|---|---|
| tower-merge | 1280×720 | 40.9 | 33 | 8 × 1s |
| hook-salvage | 390×844 | 60 | 60 | 8 × 1s |

> 软件渲染数值仅用于同环境回归；真机需另测（见缺口）。

### 2.7 构建与增量更新

- 构建：本次运行独立暂存 → 完整性校验 → 成功才发布；Creator 3.8.8 CLI 偶发退出码 36，按「本次产物完整」判定并记录。
- 更新：字段级合并 + 冲突候选 + 归档回滚 + 同规格重跑一致（`evidence/m4/update/report.json` 14/14）。
- 合规：`--no-browser` = `unevaluated/incomplete/exit 2`；旧构建/旧报告无法让本次失败变绿（fixcases 4/4）。

## 3. 回归

| 套件 | 命令 | 结果 |
|---|---|---|
| 快速（规格/规则/6 个 HTML 样例，含无头浏览器） | `node engine/tools/regress.mjs --fast` | 11/11（6 个 HTML 均 delivery pass） |
| 已知缺陷用例 | `node engine/tools/regress.mjs --fixcases` | 4/4 |
| 6 个 Cocos 旧桥接样例（构建+冒烟） | `node engine/tools/regress.mjs --cocos` | 6/6（含基线失败的 06） |
| 全量 | `node engine/tools/regress.mjs --all` | **21/21**（run `20261201-145030-27661-954156`，含 6 个 HTML 样例浏览器检查与 6 个 Cocos 构建冒烟；`evidence/regress/20261201-145030-27661-954156/summary.json`） |

## 4. 插件接入

- 真实 DSH 0.2.2-rc.5：`remove_bundle` → `install_bundle /Volumes/张小宝/202612/dsh-game`，安装为 `dsh-xiaobao-game-engine@2.0.0`；7 个工具与 skill 注册成功。
- 真实调用：`game_forge`（一句话 HTML）与 `game_forge`（spec → 原生 Cocos，完整自检 `delivery: pass`）均成功，产物在 `evidence/m6/real-call`、`evidence/m6/native-call`。
- 细节与日志路径见 `evidence/m6/PLUGIN.md`。

## 5. 缺口（如实记录，未冒充通过）

| 项 | 状态 | 原因 / 后续 |
|---|---|---|
| Android 构建/安装包 | 未验证 | 未安装 Android SDK/NDK 平台支持与签名证书；需在 Cocos Creator 构建面板导出并真机验收 |
| iOS 构建/IPA | 未验证 | 需 Xcode、开发者证书、真机；本机未配置 |
| HarmonyOS 构建/HAP | 未验证 | 需 DevEco Studio、鸿蒙 SDK、签名；本机未配置 |
| 真机触控/性能/发热 | 未验证 | 仅无头 Chrome 软件渲染采集 |
| 编辑器 GUI 人工点选 | 部分 | 用「编辑器写回文件的等价操作」验证；GUI 人工验收需在有显示环境执行 |
| 正式美术/音频 | 占位 | 程序生成几何 PNG / 合成 WAV，需用户提供授权素材替换 |
| 外部资料授权 | 待确认 | 样例资料由本仓库自建（用户未提供原始资料），license 标注为 generated/user-provided |

## 6. 可复跑命令（全部）

```bash
# 一) 快速回归
node engine/tools/regress.mjs --fast
node engine/tools/regress.mjs --fixcases
node engine/tools/regress.mjs --cocos        # 需要 Cocos Creator 3.8.8

# 二) 资料工程：导入 → 规格 → 校验
node engine/forge.mjs import --dir samples/tower-merge --files 简介.md,规则.md,关卡.csv,参考图.png,美术说明.docx,数值表.xlsx,设计稿说明.pdf,素材清单.json
node engine/forge.mjs spec   --dir samples/tower-merge --engine cocos --runtime cocos-native
node engine/forge.mjs validate-spec --spec samples/tower-merge/design/game-spec.json

# 三) 生成 + 构建 + 完整自检
node engine/forge.mjs forge --spec samples/tower-merge/design/game-spec.json --dir samples/tower-merge --overwrite
node engine/forge.mjs forge --spec samples/hook-salvage/design/game-spec.json --dir samples/hook-salvage --overwrite
node engine/forge.mjs check --dir samples/tower-merge

# 四) 规则断言 / 逐关多种子
node engine/tools/native-rule-test.mjs
node engine/tools/native-sim.mjs --project samples/tower-merge --seeds 3 --json /tmp/seeds.json

# 五) 证据
node engine/tools/editor-edit-evidence.mjs --project samples/tower-merge    # 编辑器可编辑性
node engine/tools/update-evidence.mjs       --project samples/tower-merge    # 增量更新
node engine/tools/acceptance.mjs            --seeds 3 --perf 8              # 验收汇总
node engine/tools/plugin-mock-test.mjs                                       # 插件模拟宿主

# 六) 单工程回滚
node engine/forge.mjs restore --dir samples/tower-merge --run <runId>
```

## 7. 备注

- 本仓库未推送远端；提交记录见 `git log`（按里程碑分批提交）。
- 样例资料为本仓库自建（用户未提供原始资料），已在 `design/sources.json` 与素材清单标注来源/许可状态。
- 所有“通过”都有本次运行 ID 与证据目录；未评估/人工项不计入通过。
