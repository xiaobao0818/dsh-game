#!/usr/bin/env node
/* =========================================================================
 * playtest-pack.mjs —— 真人盲测包（机器测不出的体验问题，交给人）
 *
 * 来自《驯服Agent》的教训：机器人测不出「玩家用非常规手段打破规则」的体验失真，
 * 必须尽快拿出可体验版本、找不了解规则的人盲测。这个工具把「怎么测、记什么」标准化，
 * 输出的 playtest/ 不包含玩法剧透，只给启动方式、填写项和记录模板。
 *
 *   node engine/tools/playtest-pack.mjs --project samples/tower-merge [--port 8801]
 *
 * 产物：<工程>/playtest/{README.md,feedback.csv,protocol.md,start.sh,session-template.md}
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ENGINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const PROJECT = path.resolve(arg('project', ''));
const PORT = parseInt(arg('port', '8801'), 10);
if (!PROJECT || !fs.existsSync(PROJECT)) { console.error('用法：node engine/tools/playtest-pack.mjs --project <工程目录> [--port 8801]'); process.exit(2); }

const game = (() => { try { return JSON.parse(fs.readFileSync(path.join(PROJECT, 'game.json'), 'utf8')); } catch (e) { return {}; } })();
const isNative = String(game.runtime || '').startsWith('cocos') || fs.existsSync(path.join(PROJECT, 'assets/scripts/game/content.ts'));
const buildDir = isNative ? 'build/web-mobile' : 'dist';
const out = path.join(PROJECT, 'playtest');
fs.mkdirSync(out, { recursive: true });
const title = game.title || '本游戏';
const levels = game.levels || null;

const feedbackHeader = 'session_id,时间,玩家代号,是否玩过同类游戏,第几关卡住/失败,单局时长(分),难度1-5,操作是否困惑(1-5),是否有AI味(1-5),最想改的一点,是否愿意再玩(是/否/看情况),截图/录屏路径,备注';
const feedbackRows = [
  'S001,2026-01-01T20:00,玩家A,否,,,,,,,,,',
  'S002,2026-01-01T20:20,玩家B,是,,,,,,,,,',
  'S003,2026-01-01T20:40,玩家C,否,,,,,,,,,',
];

const readme = `# ${title} · 真人盲测包

> 生成命令：\`node engine/tools/playtest-pack.mjs --project ${path.relative(ENGINE, PROJECT) || PROJECT}\`
> 这个目录是给**不了解规则的人**做盲测用的。不要提前讲玩法、不要提示解法。

## 1. 启动（本机）

\`\`\`bash
cd ${JSON.stringify(PROJECT)}
bash playtest/start.sh          # 打开 http://127.0.0.1:${PORT}/${buildDir}/index.html
\`\`\`

> 不要用 \`file://\` 直接打开（WebGL 资源需要 HTTP）。
${isNative ? '> 这是 Cocos 原生工程构建的 Web Mobile 包；Android/iOS/鸿蒙安装包需在 Cocos Creator 里另建。' : '> 这是 HTML5 单文件/目录包，双击也能玩，但盲测建议统一用本地服务器，避免浏览器差异。'}

## 2. 盲测流程（10 分钟）

1. 找 3 个**没看过本项目**的人，每人 10–15 分钟；
2. 只给一句「试试这个游戏，边玩边说出你在想什么」，**不讲规则、不给攻略**；
3. 观察并记录：第 1 分钟在做什么、在哪里卡住、是否看 HUD、是否发现核心机制；
4. 结束后让玩家填 \`feedback.csv\`（或你代填）；
5. 记录最关键的 3 个问题到 \`session-template.md\`，回填到工程 \`AGENT-CONTRACT.md\` §7 待办。

## 3. 这次盲测要回答的问题

- 玩家能否在 **60 秒内**理解「我该做什么」？
- 第一关是否在 **3 分钟内**结束（太长/太短）？
- 玩家有没有发现**核心机制**（${isNative ? '合成/范围成长或重量与加速' : '玩法核心'}）？没发现就是引导失败。
- 有没有出现「用非常规手段打破规则」的玩法（机器人测不出的那类）？
- 难度感受（1–5）与卡关位置；是否愿意再玩一次？

## 4. 禁止

- 不要用内部术语/规则讲解去「引导」玩家；
- 不要只找熟人/同事（他们已经知道设计意图）；
- 不要把「玩家不会玩」当成玩家问题——先改引导。

## 5. 产出

- \`feedback.csv\`：每个玩家一行；
- \`session-template.md\`：观察记录模板；
- 截图/录屏放到 \`playtest/media/\`，在 CSV 里写路径。
`;

const protocol = `# 盲测观察记录模板

## 会话信息
- 日期/地点：
- 玩家代号：
- 是否玩过同类游戏：
- 设备/浏览器：

## 观察（不打断）
| 时间 | 玩家在做什么 | 是否卡住 | 你的判断 |
|---|---|---|---|
| 0:00 | | | |
| 1:00 | | | |
| 3:00 | | | |
| 5:00 | | | |

## 访谈（玩完后 3 分钟）
1. 你觉得这个游戏在玩什么？
2. 哪一刻最困惑？哪一刻最爽？
3. 如果只能改一件事，改什么？
4. 会不会再玩？为什么？

## 结论（只写 3 条）
1.
2.
3.
`;

const startSh = `#!/usr/bin/env bash
# 启动本地静态服务器（盲测用）
set -euo pipefail
cd "$(dirname "$0")/.."
PORT="\${1:-${PORT}}"
echo "打开 http://127.0.0.1:\${PORT}/${buildDir}/index.html"
if command -v python3 >/dev/null 2>&1; then
  exec python3 -m http.server "\${PORT}" --bind 127.0.0.1
else
  exec npx --yes serve -l "\${PORT}" .
fi
`;

fs.writeFileSync(path.join(out, 'README.md'), readme);
fs.writeFileSync(path.join(out, 'protocol.md'), protocol);
fs.writeFileSync(path.join(out, 'feedback.csv'), feedbackHeader + '\n' + feedbackRows.join('\n') + '\n');
fs.writeFileSync(path.join(out, 'session-template.md'), protocol);
fs.writeFileSync(path.join(out, 'start.sh'), startSh);
try { fs.chmodSync(path.join(out, 'start.sh'), 0o755); } catch (e) { /* ignore */ }
fs.mkdirSync(path.join(out, 'media'), { recursive: true });
fs.writeFileSync(path.join(out, 'media/.gitkeep'), '');
console.log(`✅ 盲测包已生成：${path.relative(process.cwd(), out) || out}`);
console.log(`   启动：bash ${path.relative(process.cwd(), path.join(out, 'start.sh'))}`);
console.log(`   填写：playtest/feedback.csv · 记录：playtest/session-template.md`);
