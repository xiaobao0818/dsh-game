# 深海钩爪·打捞队 · 真人盲测包

> 生成命令：`node engine/tools/playtest-pack.mjs --project ../samples/hook-salvage`
> 这个目录是给**不了解规则的人**做盲测用的。不要提前讲玩法、不要提示解法。

## 1. 启动（本机）

```bash
cd "/Volumes/张小宝/202612/dsh-game/samples/hook-salvage"
bash playtest/start.sh          # 打开 http://127.0.0.1:8801/build/web-mobile/index.html
```

> 不要用 `file://` 直接打开（WebGL 资源需要 HTTP）。
> 这是 Cocos 原生工程构建的 Web Mobile 包；Android/iOS/鸿蒙安装包需在 Cocos Creator 里另建。

## 2. 盲测流程（10 分钟）

1. 找 3 个**没看过本项目**的人，每人 10–15 分钟；
2. 只给一句「试试这个游戏，边玩边说出你在想什么」，**不讲规则、不给攻略**；
3. 观察并记录：第 1 分钟在做什么、在哪里卡住、是否看 HUD、是否发现核心机制；
4. 结束后让玩家填 `feedback.csv`（或你代填）；
5. 记录最关键的 3 个问题到 `session-template.md`，回填到工程 `AGENT-CONTRACT.md` §7 待办。

## 3. 这次盲测要回答的问题

- 玩家能否在 **60 秒内**理解「我该做什么」？
- 第一关是否在 **3 分钟内**结束（太长/太短）？
- 玩家有没有发现**核心机制**（合成/范围成长或重量与加速）？没发现就是引导失败。
- 有没有出现「用非常规手段打破规则」的玩法（机器人测不出的那类）？
- 难度感受（1–5）与卡关位置；是否愿意再玩一次？

## 4. 禁止

- 不要用内部术语/规则讲解去「引导」玩家；
- 不要只找熟人/同事（他们已经知道设计意图）；
- 不要把「玩家不会玩」当成玩家问题——先改引导。

## 5. 产出

- `feedback.csv`：每个玩家一行；
- `session-template.md`：观察记录模板；
- 截图/录屏放到 `playtest/media/`，在 CSV 里写路径。
