# 资料到 Cocos 游戏 · 验收报告

> 运行：`20261201-144930-27340-aa27b1` · 2026-12-01T06:50:13.863Z · Node v26.4.0 · darwin/arm64

## 0. 结论速览

| 样例 | 规格 | 编辑器/工程 | 规则与关卡 | 玩家流程 | 构建 | 性能(无头) |
|---|---|---|---|---|---|---|
| tower-merge | ✅ 17 需求 / 8 关 | ✅ structure pass | ✅ 24/24（3 个种子，摆烂 0） | ✅ 8/8 步 | ✅ d25bdf6a8827 | ✅ 平均 40.9fps |
| hook-salvage | ✅ 15 需求 / 6 关 | ✅ structure pass | ✅ 18/18（3 个种子，摆烂 0） | ✅ 8/8 步 | ✅ 1556c4143076 | ✅ 平均 60fps |

## 1. 规格（需求 → 来源 → 测试 → 证据）

### tower-merge

- `design/game-spec.json`（sha256 4c6b4a19f931e6aa…，schema 校验 exit 0）
- 需求 17 条（必须 13）、测试 17 条、关卡 8、素材 1
- 追溯：`design/traceability.json` 17 行，17 条测试已绑定本次证据
- 类型化规则：merge.gridCols=5(source)、merge.gridRows=4(source)、merge.maxTier=6(source)、merge.rangeBonus=0.12(source)、merge.adjacentBuff=0.08(source)、merge.maxBuffStacks=3(source)、economy.placeCost=20(source)、economy.sellRefund=0.5(source)、combat.leakDamage=3(engine-default)、combat.baseRange=230(engine-default)、combat.baseAtk=20(engine-default)、combat.atkPerTier=1.6(engine-default)、combat.attackInterval=0.55(engine-default)

### hook-salvage

- `design/game-spec.json`（sha256 beaeb3c0b81d8bc4…，schema 校验 exit 0）
- 需求 15 条（必须 11）、测试 15 条、关卡 6、素材 1
- 追溯：`design/traceability.json` 15 行，15 条测试已绑定本次证据
- 类型化规则：hook.swingLimit=75(source)、hook.weightFactor=0.35(source)、hook.staminaMax=3(source)、hook.staminaRegen=5(source)、hook.boostCost=1(source)、hook.boostMul=1.9(engine-default)、hook.clawSpeed=760(engine-default)、hook.itemCount=10(engine-default)、hook.staminaPerBoost=1(engine-default)

## 2. 工程与编辑器

- 原生 Cocos 工程：场景（Canvas/Camera/GameRoot/WorldRoot/UIRoot/7 个屏幕节点）、4 个 Prefab（Unit/Enemy/Pickup/PopText）、纯逻辑规则层、资源 PNG/WAV + 稳定 uuid meta。
- 可编辑性证据：`evidence/m3/editor-edit/report.json`（改序列化字段 accentColor + 替换 unit SpriteFrame → 构建 → 像素对比）。
  - tower-merge：6/6 条断言通过（报告 20261201-144815-26773-e6ae7f）

## 3. 规则与关卡（逐关、多种子）

### tower-merge

- Node 规则层：3 个种子 × 8 关 = 24 次逐关仿真，通关 24，摆烂 0/8
- Cocos 运行时逐关：8/8（浏览器内同一份规则跑机器人）
- 开发期快速仿真证据：`tower-merge-seeds.json`；规则断言：`engine/tools/native-rule-test.mjs`

### hook-salvage

- Node 规则层：3 个种子 × 6 关 = 18 次逐关仿真，通关 18，摆烂 0/6
- Cocos 运行时逐关：6/6（浏览器内同一份规则跑机器人）
- 开发期快速仿真证据：`hook-salvage-seeds.json`；规则断言：`engine/tools/native-rule-test.mjs`

## 4. 玩家流程（真实输入）

- tower-merge：8/8 步（标题→战斗→暂停→音频开关→继续→结算→下一关→刷新恢复；截图在工程 `shots/`）
- hook-salvage：8/8 步（标题→战斗→暂停→音频开关→继续→结算→下一关→刷新恢复；截图在工程 `shots/`）

## 5. 资源与界面

- 素材：程序生成占位（几何 PNG + 合成 WAV），Asset Manifest 记录在 `evidence/m5/acceptance.json` 的 samples.*.build / 工程 `delivery/generation-manifest.json`。
- 界面：1280×720 横屏 / 720×1280 竖屏；最小触控目标由本次浏览器运行实测（G11）；截图见 `samples/*/shots/`。
- 发布清单与法务：见 `samples/*/production/11-发布清单.md`（G20 人工确认）。

## 6. 性能（无头 Chrome / SwiftShader 软件渲染）

| 样例 | 视口 | 平均 FPS | 最低 FPS | 采样 |
|---|---|---|---|---|
| tower-merge | 1280×720 | 40.9 | 40 | 8 次 × 1s |
| hook-salvage | 390×844 | 60 | 60 | 8 次 × 1s |

> 无头环境为软件渲染，帧率低于真机；这里用于同环境回归对比。真机性能需在目标设备复测（见缺口）。

## 7. 构建与更新

- tower-merge：`build/web-mobile/index.html` sha256 d25bdf6a88278c46…；生成清单 specHash 7156d6fbcfe4e6e2…
- hook-salvage：`build/web-mobile/index.html` sha256 1556c41430762fc6…；生成清单 specHash 85f30ad58daf9968…
- 增量更新：`evidence/m4/update/report.json` —— 字段级合并、手工改动保留、场景/Prefab 冲突候选、同规格重跑语义一致；回滚：`node engine/forge.mjs restore --dir <工程> --run <runId>`

## 8. 缺口（需要用户/设备补齐）

| 项 | 状态 | 原因 | 责任方 |
|---|---|---|---|
| Android 构建/安装包 | not-verified | 未安装 Android SDK/NDK 平台支持与签名证书；Web Mobile 已通过，Android 需在 Cocos Creator 构建面板导出并真机验收 | 用户/发布方 |
| iOS 构建/IPA | not-verified | 需要 Xcode、开发者证书与真机；本机未配置 | 用户/发布方 |
| HarmonyOS 构建/HAP | not-verified | 需要 DevEco Studio、鸿蒙 SDK 与签名；本机未配置 | 用户/发布方 |
| 真实设备触控/性能 | not-verified | 仅在无头 Chrome 软件渲染下采集；真机帧率、发热、触控手感需设备验收 | 用户/QA |
| 编辑器 GUI 人工验收 | partial | 用「编辑器写回文件的等价操作」验证了场景/序列化字段/Prefab 可编辑性与构建生效；Cocos Creator GUI 的人工点选未在无头环境执行 | 用户/美术 |
| 正式美术/音频素材 | placeholder | 当前为程序生成占位素材（几何 PNG / 合成 WAV）；按同名同尺寸替换即可，需用户提供授权素材 | 用户/美术 |
| 外部资料授权 | pending | 样例资料由本仓库自建（用户未提供原始资料）；素材清单里 license 标为 user-provided/generated，需在实际项目中确认 | 用户 |

## 9. 可复跑命令

```bash
# 快速回归（解析/规格/规则/6 个 HTML 样例）
node engine/tools/regress.mjs --fast
# 两个样例：从资料到构建验收
node engine/forge.mjs forge --spec samples/tower-merge/design/game-spec.json --dir samples/tower-merge --overwrite
node engine/forge.mjs forge --spec samples/hook-salvage/design/game-spec.json --dir samples/hook-salvage --overwrite
# 重跑单工程自检
node engine/forge.mjs check --dir samples/tower-merge
# 编辑器可编辑性证据
node engine/tools/editor-edit-evidence.mjs --project samples/tower-merge
# 增量更新证据
node engine/tools/update-evidence.mjs --project samples/tower-merge
# 本报告
node engine/tools/acceptance.mjs
```

