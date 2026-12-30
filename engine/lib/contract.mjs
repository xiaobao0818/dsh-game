/* =========================================================================
 * contract.mjs —— 生成 AGENT-CONTRACT.md（划边界）
 *
 * 来自《驯服Agent》的经验：AI 上下文有限，它不需要理解全部项目，
 * 只需要清楚「哪些能改、哪些不能改、改完怎么验收」。把边界写成工程内的契约文件，
 * 人和 Agent 共用同一份；更新时也按这份契约判断「保留/合并/候选」。
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';

export function writeAgentContract(dir, { content, spec, runtime, engine, runId } = {}) {
  const genre = (content && content.genre) || 'game';
  const isGodot = engine === 'godot' || String(runtime || '').startsWith('godot');
  const isNative = (runtime || '').startsWith('cocos') || engine === 'cocos';
  const engineLabel = isGodot ? 'Godot 4.8（GDScript 原生工程）' : (isNative ? 'Cocos Creator 3.8（原生工程）' : '小宝自研 JS（Canvas2D / WebGL）');
  const contentFile = isGodot ? 'content.json' : (isNative ? 'assets/scripts/game/content.ts' : 'js/content.js');
  const rulesFile = genre==='original' ? 'design/game-spec.json → gameplay.original.source' : isGodot ? `scripts/rules/${genre}_rule.gd` : (isNative ? `assets/scripts/rules/${genre}.ts` : `js/rules/${genre}.js`);
  const levels = content && content.levels ? content.levels.length : (spec && spec.levels && spec.levels.table ? spec.levels.table.length : 0);
  let text = `# Agent 协作边界契约（AGENT-CONTRACT）

> 生成器：dsh-game-studio v3.0 · 运行：\`${runId || '(未记录)'}\` · 运行时：${engineLabel}
> 规格：\`design/game-spec.json\` · 内容：\`${contentFile}\` · 规则：\`${rulesFile}\` · 关卡：${levels}

这份文件是**边界**：人和 Agent 都按它工作。AI 上下文有限，不需要理解全部代码，
但必须知道「哪些能动、哪些不能动、动完怎么验收」。

## 1. 推荐修改路径（改这些是安全的）

| 想改什么 | 改哪里 | 之后做什么 |
|---|---|---|
| 数值 / 关卡 / 目标 / 材料 | \`design/game-spec.json\`（或重新导入资料后 \`game_spec build\`） | \`game_spec update\`（字段级合并，保留手改） |
| 文案 / 内容数据 | \`${contentFile}\` | \`update\` 会把「规格生成字段」合并进你的版本，其余手改保留 |
| 玩法规则 | \`${rulesFile}\` | ${genre==='original'?'game_spec preview / update (source) → game_check':'game_build / game_check'} |
| 场景 / Prefab / 序列化字段 | 用 Cocos Creator 编辑器或等价的序列化编辑 | 重新构建 + 冒烟；update 会保留你的版本并给候选 |
| 美术 / 音频 | 同名同尺寸替换 \`assets/resources/\`（原生）或 \`js/art\`（HTML） | 重新构建 |
| 发布配置 | \`game.json\` / \`settings/\` | 重新构建 |

## 2. 会被生成器管的文件（别手改，或改前先看 §3）

- \`design/game-spec.json\` / \`game-spec.md\` / \`traceability.json\`：由资料与规格生成/刷新。
- \`${contentFile}\` 的**规格生成字段**（关卡表、规则值、章节、帮助文案里来自资料的字段）。
- \`delivery/generation-manifest.json\`：生成清单（哈希、规格版本、用户保留文件）。
- \`production/studio.json\`、\`production/GATES.md\`、\`production/ACCEPTANCE.md\`：验收证据与门禁，由 \`check\` 重写。
- \`build/\`、\`dist/\`、\`shots/\`：产物/截图，由构建与验收重写。
- \`delivery/runs/\`、\`delivery/archive/\`：运行证据与归档。

## 3. 冲突时会发生什么（update 语义）

1. 你没改过的生成文件 → 用新生成覆盖；旧文件进 \`delivery/archive/<runId>/\`，可 \`restore\` 回滚。
2. \`${contentFile}\` 手改 → **字段级合并**：只写「旧生成→新生成」变化的字段，你的手改保留。
3. 场景 / Prefab / 脚本手改 → 保留你的版本，把生成版写进 \`delivery/candidates/\`，并在回执 \`conflicts\` 里列出。
4. 素材被替换 → 保留你的素材（同名同尺寸约定）。
5. \`.meta\` 的 Cocos 导入回写字段与 \`createdAt\` 不算差异，不会制造无意义覆盖。

## 4. 禁止事项（会被审计抓住）

- 不要手改 \`production/GATES.md\`、\`studio.json\`、\`traceability.json\` 去「制造通过」。
- 不要复制旧 \`build/\` / 旧报告冒充本次结果（\`check\` 每次独立暂存；\`audit\` 会核对哈希与运行 ID）。
- 不要伪造 \`shots/\`（\`audit\` 检查时间戳与报告 runId）。
- 不要手改 \`delivery/generation-manifest.json\` 的 \`specHash\`；规格变了就重新 \`update\`。
- 不要把规则层改成「直接返回胜利」的桩（\`audit\` 会做摆烂/操作探针）。
- 不要修改本工程以外的文件；引擎/插件代码的改动需要单独任务。

## 5. 验收命令（改完必须跑）

\`\`\`bash
node engine/forge.mjs check --dir <本工程>     # 结构/仿真/构建/浏览器/流程/门禁
node engine/tools/audit.mjs --dir <本工程>     # 独立审计（规格对账/哈希/证据诚实）
node engine/tools/bot-batch.mjs --project <本工程> --seeds 12   # 难度与退化策略
\`\`\`

## 6. 体验目标（人负责，不由脚本替代）

- 「好玩/难度手感/节奏」由人体验后判断；机器人只保证「能通关、摆烂不通关、退化策略不轻易通关」。
- 发布前必须做真人盲测：\`node engine/tools/playtest-pack.mjs --project <本工程>\` 生成盲测包。
- 发现「AI 味」（文案/美术/排版）时，把问题写进 \`playtest/feedback.csv\` 或本文件 §7 的待办，再改。

## 7. 本工程待办 / 已知取舍

- [ ] 真人盲测（至少 3 人，见 \`playtest/\`）
- [ ] 正式素材替换（当前为程序生成占位）
- [ ] 目标平台构建（Android/iOS/鸿蒙需对应 SDK 与签名）
`;
  if (!isGodot && !isNative) {
    text = text
      .replace(/^\| 场景 \/ Prefab .*$/m,'| 画面与界面 | js/app.js 和 js/rules/ 下的视图 | 复测横竖屏与触控 |')
      .replace(/^\| 美术 \/ 音频 .*$/m,'| 美术与音效 | js/art.js 和 js/platform.js | 重新构建与试听 |')
      .replace(/^5\. .*\.meta.*$/m,'5. 关卡编辑器导出的 JSON 可直接用于 game_spec 的 preview 和 update。')
      .replace(/^node engine\/tools\/bot-batch.*$/m,'node tools/check.mjs --sim-seeds 3   # 从工程目录运行，抽测三个随机种子')
      .replace(/^.*真人盲测：.*$/m,'- 面向玩家发布前，请安排真人试玩并记录问题。');
  }
  if (isGodot) {
    text = text
      .replace('| 场景 / Prefab / 序列化字段 | 用 Cocos Creator 编辑器或等价的序列化编辑 | 重新构建 + 冒烟；update 会保留你的版本并给候选 |', '| 场景 / 画面 / HUD | 用 Godot 编辑器，或直接改 `scripts/views/*_view.gd` / `scripts/app.gd` | `game_check`（headless 校验 + 仿真 + 截图） |')
      .replace('| 美术 / 音频 | 同名同尺寸替换 \`assets/resources/\`（原生）或 \`js/art\`（HTML） | 重新构建 |', '| 美术 / 音频 | `scripts/views/*_view.gd`（程序化绘制）/ `content.json → theme.palette` / `scripts/app.gd` 音效合成 | `game_check` |')
      .replace('| 发布配置 | \`game.json\` / \`settings/\` | 重新构建 |', '| 发布配置 | `project.godot` / Godot 导出预设 | 用 Godot 编辑器导出；`game_check` 复查 |')
      .replace('4. 素材被替换 → 保留你的素材（同名同尺寸约定）。', '4. Godot 原生档的 views / app 手改请自行保存；重新 forge 会覆盖生成文件（建议另存或提交 git）。')
      .replace('5. \`.meta\` 的 Cocos 导入回写字段与 \`createdAt\` 不算差异，不会制造无意义覆盖。', '5. Godot 工程不涉及 .meta：手改脚本/场景不会在 `game_check` 时被覆盖（check 只写报告与截图）。')
      .replace('node engine/forge.mjs check --dir <本工程>     # 结构/仿真/构建/浏览器/流程/门禁\nnode engine/tools/audit.mjs --dir <本工程>     # 独立审计（规格对账/哈希/证据诚实）\nnode engine/tools/bot-batch.mjs --project <本工程> --seeds 12   # 难度与退化策略', 'node engine/forge.mjs check --dir <本工程>     # Godot headless 校验 / 逐关仿真 / 真机截图 / 门禁\ngodot --headless --path . --script tools/godot_sim.gd   # 单独跑 bot 逐关仿真\ngodot --path .   # 用 Godot 4.8 直接运行游戏');
  }
  fs.writeFileSync(path.join(dir, 'AGENT-CONTRACT.md'), text);
  return path.join(dir, 'AGENT-CONTRACT.md');
}
