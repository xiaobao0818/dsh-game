# 回归汇总（截至交付）

| 套件 | 命令 | 结果 | 证据 |
|---|---|---|---|
| 全量（交付前最终） | `node engine/tools/regress.mjs --all` | **21/21** | `evidence/regress/20261201-145030-27661-954156/summary.json` |
| 快速（规格/规则/6 HTML，含无头浏览器） | `--fast` | 11/11（6 个 HTML 均 delivery pass） | 同上（第一批） |
| Cocos 兼容（6 个旧桥接工程构建+冒烟） | `--cocos` | 6/6 | 同上（第二批） |
| 已知缺陷用例 | `--fixcases` | 4/4 | 同上（第三批） |
| 规则目标断言 | `node engine/tools/native-rule-test.mjs` | 15/15 | 终端输出（含范围/增益/回收/重量/体力/胜负/确定性） |
| 插件模拟宿主 | `node engine/tools/plugin-mock-test.mjs` | 16/16 | 终端输出（7 个工具定义 + skill + 回执结构） |

> 说明：`--fast` 现在包含无头浏览器检查（6 个 HTML 均 `browser: pass`、`delivery: pass`）；Cocos 套件包含真实构建与无头 WebGL 冒烟。
