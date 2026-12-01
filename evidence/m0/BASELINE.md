# M0 · 基线与缺陷复现

> 运行环境：macOS arm64 · Node v26.4.0 · Cocos Creator 3.8.8 · Chrome 158.0.8127.37
> 基线提交：`c5270ceca4485f8bd400be4c975d755ad9be9ce0`（v1.3.0，pristine worktree `/tmp/dsh-baseline-engine`）
> 环境原始记录：`evidence/m0/env.txt`

## 1. 基线方法

为了排除「中途改动污染基线」，基线不是在工作树里直接跑，而是：

```bash
git worktree add /tmp/dsh-baseline-engine c5270ce
# 用 v1 引擎逐个复制示例到 /tmp/dsh-baseline-work/<name>，跑 build/check，记录全部证据
```

本次记录（`evidence/m0/baseline/<name>/`）：`meta.json`（耗时/退出码/命令）、`check.log`、`check-report.json` 或 `cocos-check.json`、`shots/`、`dist.txt`、`build.txt`。

## 2. 基线结果：11/12 通过，1 个已知失败

| 样例 | 类型 | 结果 | 说明 |
|---|---|---|---|
| 01-zombie-defense / 02-star-survivor / 03-hotpot-merge / 04-parking-sort / 05-deepsea-hook / 06-streamer-idle | HTML | ✅ 通过 | 数据/仿真/单文件/浏览器全绿 |
| cocos-01 / 02 / 03 / 04 / 05 | Cocos 桥 | ✅ 通过 | 构建 + 冒烟通过 |
| cocos-06-streamer-idle | Cocos 桥 | ❌ 退出 1 | G17：`fastForward` 后没有截到结算场景（冒烟脚本缺陷，非玩法缺陷） |

> 该失败在后来的 M1 修复：冒烟在快进后显式调用 `finishLevel()` 强制进入结算场景，再截图断言。

## 3. 四个缺陷：复现证据与根因

### 3.1 旧 Cocos 构建让本次失败变绿（严重）

- 复现：`evidence/m0/repro/stale-build.json`
- 现象：预放一个旧 `build/web-mobile/`，把 `COCOS_CREATOR` 指向不存在的路径，`check` 仍返回 `ok:true`，`build.info.ms: 8`。
- 根因：构建成功判定是「目录里存在 `build/web-mobile/index.html`」，不是「本次构建产生」。
- 修复：每次运行独立 `runId` + 暂存目录；Cocos 退出码写日志；以**本次**产物完整性判定；成功才原子发布，旧产物归档。

### 3.2 旧 HTML 自检报告让本次失败变绿

- 复现：`evidence/m0/repro/stale-report.json`
- 现象：把 `tools/check.mjs` 换成 `process.exit(3)` 后，`check` 仍读到上次的 `check-report.json`，全绿。
- 根因：自检报告固定文件名，新报告没写成功时读旧报告。
- 修复：报告写本次 run 目录；子进程退出码/新报告时间戳都参与判定；本次失败如实报 `fail`（退出码 1）。

### 3.3 一句话里的方向不生效

- 复现：`evidence/m0/repro/plan-orientation.json`
- 现象：`"火锅店合成塔防，24关，手机横屏"` → `orientation: portrait`（方向由玩法默认值决定，描述被忽略）。
- 根因：brief 解析只提取题材/基因，没有解析横竖屏；方向只来自基因默认。
- 修复：解析 `横屏/竖屏/portrait/landscape` 并记录 `orientationReason`；方向贯穿内容、Creator 工程配置、验收断言；`--orientation` 可显式覆盖。

### 3.4 放置经营 60 关退化

- 复现：`evidence/m0/repro/idle60-gen.json`、`idle60-check.json`
- 现象：60 关放置经营，机器人 `35/60` 通关（36–60 关全部失败）。
- 根因：目标曲线按关卡指数外推，没有用真实规则层验证可达性。
- 修复：用机器人实测可达值校准每关目标（两遍校准 + 失败回退），60 关 `60/60`、摆烂 `0/60`；证据见修复后回归。

## 4. 结论

基线自身有一处冒烟缺陷；更关键的是「构建/自检会复用旧结果」这一类**验收可信度**缺陷。M1 先修验收链，再做任何内容生成——否则后面所有证据都不可信。
