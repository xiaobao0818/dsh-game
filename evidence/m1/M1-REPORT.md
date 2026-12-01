# M1 · 验收链可信化（运行 ID / 暂存 / 发布 / 原子报告 / 互斥锁）

## 目标

让「构建失败/自检失败/跳过浏览器」都不可能被旧结果掩盖；每次结论都能追到一次真实运行。

## 实现

- `engine/lib/run.mjs`：`runId`、`Run`（logs/staging/evidence）、`publish()`（原子发布 + 旧产物归档 `delivery/archive/<runId>/`）、`finish()`、`writeLatestRun`、`pruneRuns`（保留 12 次运行/6 份归档）、`errorReceipt`。
- `engine/tools/build-single.mjs`：只构建**本次**目标文件，返回 JSON（file/bytes/sha256），原子写入；不再「找目录里最大的 html」。
- `engine/tools/check.mjs`：数据 → 逐关仿真（多种子）→ 摆烂 → 本次构建 → 单文件零外链 → 无头浏览器；状态 `pass/fail/unevaluated`；`delivery.status`；退出码 0/2/1。
- `engine/lib/cocos-check.mjs` + `engine/cocos/tools/build-web.sh`：构建到本次暂存目录、记录 Creator 退出码、以**本次产物完整性**判定，成功才发布。
- 互斥锁 `.dsh-run.lock`：同目录写操作只能有一个；死进程/超 2 小时的锁可回收。
- 快进到结算后显式 `finishLevel()`（修掉基线里 cocos-06 的 G17 假失败）。

## 复跑命令

```bash
node engine/tools/regress.mjs --fixcases          # 4 个已知缺陷用例
node engine/tools/regress.mjs --fast              # 既有样例回归
```

## 本次结果（本次运行证据）

- `fix.stale-report` ✅ 预放旧绿报告 + 破坏本次内容 → `exit 1 / delivery fail`，旧报告原样保留但未被采用。
- `fix.stale-build` ✅ 预放旧 `build/web-mobile` + 无 Cocos → `build: unevaluated / delivery: incomplete / exit 2`，旧产物没被当成本次构建。
- `fix.no-browser` ✅ `--no-browser` → `browser: unevaluated / exit 2`（不是通过）。
- `fix.lock` ✅ 第二个持锁者 `E_BUSY`；伪造 6 小时前死进程锁可回收；并发后 `latest-run.json` 指向真实运行之一。
- `regress --fast`：11/11（6 个 HTML 样例 data/sim/singlefile 全过；browser 因 `--no-browser` 记未评估）。

证据目录：`evidence/regress/<runId>/summary.json` 与各 case 的 `stdout.log`。

## 语义约定（后续所有里程碑沿用）

| 情形 | 结论 | 退出码 |
|---|---|---|
| 全部必验项通过 | `delivery: pass` | 0 |
| 通过，但有必验项未评估（如跳过浏览器、缺 Cocos） | `delivery: incomplete` | 2 |
| 任一项失败 | `delivery: fail` | 1 |

门禁（GATES）里「未评估」与「人工确认」不计入通过；G16 只认本次构建，G17 只认逐关证据，G11 只认本次实测视口/按钮。
