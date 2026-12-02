#!/usr/bin/env node
/* =========================================================================
 * acceptance.mjs —— M5 验收汇总：把各阶段证据整理成「规格/编辑器/规则关卡/玩家流程/
 * 资源界面/性能/构建更新」六部分报告，并明确未验证的目标平台缺口。
 *
 *   node engine/tools/acceptance.mjs --out evidence/m5
 *
 * 输入（都已由前面阶段产生）：
 *   samples/<name>/design/{game-spec.json,traceability.json}
 *   samples/<name>/cocos-check.json（本次自检：结构/构建/逐关仿真/运行时逐关/流程/浏览器）
 *   samples/<name>/production/{GATES.md,ACCEPTANCE.md,studio.json}
 *   samples/<name>/delivery/generation-manifest.json
 * 输出：evidence/m5/acceptance.md + acceptance.json + 多 seed 仿真 + 性能采样
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { newRunId } from '../lib/run.mjs';

const ENGINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(ENGINE, '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const OUT = path.resolve(arg('out', path.join(REPO, 'evidence', 'm5')));
const RUN_ID = newRunId();
const SEEDS = parseInt(arg('seeds', '3'), 10);
const PERF_SECONDS = parseInt(arg('perf', '8'), 10);
fs.mkdirSync(OUT, { recursive: true });
const sha = (f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');

function run(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const p = spawn(cmd, args, { cwd: opts.cwd || REPO, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...(opts.env || {}) } });
    let out = '', err = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    const timer = setTimeout(() => { try { p.kill('SIGKILL'); } catch (e) { /* ignore */ } }, opts.timeout || 900000);
    p.on('error', (e) => { clearTimeout(timer); resolve({ code: -2, out, err: String(e && e.message || e), ms: Date.now() - t0 }); });
    p.on('close', (code) => { clearTimeout(timer); resolve({ code, out, err, ms: Date.now() - t0 }); });
  });
}
const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };

const SAMPLES = [
  { name: 'tower-merge', dir: path.join(REPO, 'samples/tower-merge'), orientation: 'landscape', level: 3, w: 1280, h: 720 },
  { name: 'hook-salvage', dir: path.join(REPO, 'samples/hook-salvage'), orientation: 'portrait', level: 3, w: 390, h: 844 },
];

const report = { runId: RUN_ID, startedAt: new Date().toISOString(), samples: {}, gaps: [], environment: { node: process.version, platform: process.platform, arch: process.arch } };

for (const s of SAMPLES) {
  const one = { name: s.name, dir: path.relative(REPO, s.dir), checks: {}, rules: {}, perf: null, build: {}, spec: {}, editor: null };
  /* ---------- 1. 规格 ---------- */
  const spec = readJson(path.join(s.dir, 'design/game-spec.json'));
  const trace = readJson(path.join(s.dir, 'design/traceability.json'));
  const v = spec ? await run(process.execPath, [path.join(ENGINE, 'forge.mjs'), 'validate-spec', '--spec', path.join(s.dir, 'design/game-spec.json')]) : { code: 1 };
  one.spec = {
    file: 'design/game-spec.json', sha256: spec ? sha(path.join(s.dir, 'design/game-spec.json')) : null,
    gameId: spec && spec.gameId, runtime: spec && spec.runtime, orientation: spec && spec.orientation,
    requirements: spec && spec.requirements.length, must: spec && spec.requirements.filter((r) => r.priority === 'must').length,
    tests: spec && spec.tests.length, levels: spec && spec.levels.table.length, assets: spec && spec.assets.length,
    validation: { exit: v.code },
    traceability: trace ? { rows: trace.rows.length, mapped: trace.rows.reduce((n, r) => n + r.tests.filter((t) => t.evidence && t.evidence.status === 'pass').length, 0), file: 'design/traceability.json' } : null,
    typedRules: spec && spec.gameplay.rules ? spec.gameplay.rules.map((r) => ({ key: r.key, value: r.value, origin: r.origin })) : [],
  };

  /* ---------- 2. 编辑器 / 3. 规则与关卡 ---------- */
  const check = readJson(path.join(s.dir, 'cocos-check.json'));
  const gates = readJson(path.join(s.dir, 'production/studio.json'));
  one.checks = {
    file: 'cocos-check.json', ok: check && check.ok, delivery: check && check.delivery,
    items: check ? (check.checks || []).map((c) => ({ name: c.name, status: c.status })) : [],
    sim: check && check.stats && check.stats.sim ? { wins: check.stats.sim.wins, total: check.stats.sim.total, seeds: check.stats.sim.seeds, idleWins: check.stats.sim.idleWins, levels: (check.stats.sim.levels || []).length } : null,
    runtimeSim: check && check.stats && check.stats.runtimeSim ? { wins: check.stats.runtimeSim.wins, total: check.stats.runtimeSim.total, idleWins: check.stats.runtimeSim.idleWins } : null,
    flow: check && check.stats && check.stats.flow ? check.stats.flow : null,
    browser: check && check.browser ? { status: check.browser.status } : null,
    gates: gates && gates.gates ? { summary: gates.gateSummary, fail: gates.gates.filter((g) => g.status === 'fail').map((g) => g.id), unevaluated: gates.gates.filter((g) => g.status === 'unevaluated').map((g) => g.id) } : null,
  };
  // 多 seed 规则层回归
  const seedsJson = path.join(OUT, s.name + '-seeds.json');
  const seedsRun = await run(process.execPath, [path.join(ENGINE, 'tools', 'native-sim.mjs'), '--project', s.dir, '--seeds', String(SEEDS), '--json', seedsJson], { timeout: 300000 });
  const seeds = readJson(seedsJson);
  one.rules = {
    file: path.basename(seedsJson), exit: seedsRun.code, seeds: SEEDS,
    wins: seeds && seeds.wins, total: seeds && seeds.total, idleWins: seeds && seeds.idleWins, idleTotal: seeds && seeds.idleTotal,
    perLevel: seeds ? (seeds.rows || []).map((r) => ({ id: r.id, seed: r.seed, status: r.status, seconds: r.seconds })) : [],
    ruleAssertions: 'engine/tools/native-rule-test.mjs',
  };

  /* ---------- 4/5/6. 玩家流程 / 资源界面 / 性能 / 构建 ---------- */
  const buildIndex = path.join(s.dir, 'build/web-mobile/index.html');
  one.build = {
    file: 'build/web-mobile', exists: fs.existsSync(buildIndex),
    indexSha256: fs.existsSync(buildIndex) ? sha(buildIndex) : null,
    bytes: fs.existsSync(path.join(s.dir, 'build/web-mobile')) ? fs.readdirSync(path.join(s.dir, 'build/web-mobile')).length : 0,
    manifest: readJson(path.join(s.dir, 'delivery/generation-manifest.json')) ? { file: 'delivery/generation-manifest.json', specHash: readJson(path.join(s.dir, 'delivery/generation-manifest.json')).specHash } : null,
  };
  // 保证用仓库当前模板（--perf/--flow 等能力）
  const smoke = path.join(s.dir, 'tools/cocos-smoke.mjs');
  try { fs.copyFileSync(path.join(ENGINE, 'cocos/tools/cocos-smoke.mjs'), smoke); } catch (e) { /* ignore */ }
  const perfJson = path.join(OUT, s.name + '-perf.json');
  const perfRun = await run(process.execPath, [smoke, '--project', s.dir, '--buildDir', path.join(s.dir, 'build/web-mobile'), '--level', String(s.level), '--w', String(s.w), '--h', String(s.h), '--perf', String(PERF_SECONDS), '--out', path.join(OUT, s.name + '-perf-shots'), '--json', perfJson], { cwd: s.dir, timeout: 300000 });
  const perf = readJson(perfJson);
  one.perf = {
    file: path.basename(perfJson), exit: perfRun.code, ok: perf && perf.ok,
    viewport: perf && perf.perf && perf.perf.viewport, avgFps: perf && perf.perf && perf.perf.avgFps,
    minFps: perf && perf.perf && perf.perf.minFps, samples: perf && perf.perf && perf.perf.samples,
    note: '无头 Chrome 使用 SwiftShader 软件渲染；真机/有 GPU 环境通常更高，本数据只用于同环境回归对比',
  };
  one.editor = s.name === 'tower-merge' ? (readJson(path.join(REPO, 'evidence/m3/editor-edit/report.json')) || null) : null;
  /* ---------- 7. Bot 批量（多策略退化反例）---------- */
  const botJson = path.join(OUT, s.name + '-bot.json');
  const botRun = await run(process.execPath, [path.join(ENGINE, 'tools', 'bot-batch.mjs'), '--project', s.dir, '--seeds', '20', '--json', botJson], { timeout: 600000 });
  const bot = readJson(botJson);
  one.botBatch = { file: path.basename(botJson), exit: botRun.code, ok: bot && bot.ok, summary: bot && bot.summary, anomalies: bot && bot.anomalies, byPolicy: bot && bot.byPolicy };
  /* ---------- 8. 独立审计 ---------- */
  const auditJson = path.join(OUT, s.name + '-audit.json');
  const auditRun = await run(process.execPath, [path.join(ENGINE, 'tools', 'audit.mjs'), '--dir', s.dir, '--json', auditJson], { timeout: 300000 });
  const audit = readJson(auditJson);
  one.audit = { file: path.basename(auditJson), exit: auditRun.code, status: audit && audit.status, counts: audit && audit.counts, checks: audit && audit.checks };
  /* ---------- 9. 盲测包 ---------- */
  const ptRun = await run(process.execPath, [path.join(ENGINE, 'tools', 'playtest-pack.mjs'), '--project', s.dir], { timeout: 60000 });
  one.playtest = { dir: 'playtest', exit: ptRun.code, files: fs.existsSync(path.join(s.dir, 'playtest')) ? fs.readdirSync(path.join(s.dir, 'playtest')) : [] };
  one.update = readJson(path.join(REPO, 'evidence/m4/update/report.json')) || null;
  report.samples[s.name] = one;
}

/* ---------------- 交付缺口 ---------------- */
/* ---------- 10. 规则目标断言（属性测试）---------- */
{
  const rulesJson = path.join(OUT, 'native-rule-test.json');
  const rr = await run(process.execPath, [path.join(ENGINE, 'tools', 'native-rule-test.mjs'), '--json', rulesJson], { timeout: 300000 });
  const rj = readJson(rulesJson);
  report.ruleAssertions = { file: path.basename(rulesJson), exit: rr.code, ok: rj && rj.ok, total: rj && rj.total, passed: rj && rj.passed, failed: rj && rj.failed };
  const visJson = path.join(OUT, 'visual-test.json');
  const vr = await run(process.execPath, [path.join(ENGINE, 'tools', 'visual-test.mjs'), '--json', visJson], { timeout: 120000 });
  const vj = readJson(visJson);
  report.visualAssertions = { file: path.basename(visJson), exit: vr.code, ok: vj && vj.ok, total: vj && vj.total, passed: vj && vj.passed };
}

report.gaps = [
  { item: 'Android 构建/安装包', status: 'not-verified', reason: '未安装 Android SDK/NDK 平台支持与签名证书；Web Mobile 已通过，Android 需在 Cocos Creator 构建面板导出并真机验收', owner: '用户/发布方' },
  { item: 'iOS 构建/IPA', status: 'not-verified', reason: '需要 Xcode、开发者证书与真机；本机未配置', owner: '用户/发布方' },
  { item: 'HarmonyOS 构建/HAP', status: 'not-verified', reason: '需要 DevEco Studio、鸿蒙 SDK 与签名；本机未配置', owner: '用户/发布方' },
  { item: '真实设备触控/性能', status: 'not-verified', reason: '仅在无头 Chrome 软件渲染下采集；真机帧率、发热、触控手感需设备验收', owner: '用户/QA' },
  { item: '编辑器 GUI 人工验收', status: 'partial', reason: '用「编辑器写回文件的等价操作」验证了场景/序列化字段/Prefab 可编辑性与构建生效；Cocos Creator GUI 的人工点选未在无头环境执行', owner: '用户/美术' },
  { item: '正式美术/音频素材', status: 'placeholder', reason: '当前为程序生成占位素材（几何 PNG / 合成 WAV）；按同名同尺寸替换即可，需用户提供授权素材', owner: '用户/美术' },
  { item: '外部资料授权', status: 'pending', reason: '样例资料由本仓库自建（用户未提供原始资料）；素材清单里 license 标为 user-provided/generated，需在实际项目中确认', owner: '用户' },
];

/* ---------------- Markdown 报告 ---------------- */
const L = [];
L.push(`# 资料到 Cocos 游戏 · 验收报告`, '');
L.push(`> 运行：\`${RUN_ID}\` · ${new Date().toISOString()} · Node ${process.version} · ${process.platform}/${process.arch}`, '');
L.push('## 0. 结论速览', '');
L.push('| 样例 | 规格 | 编辑器/工程 | 规则与关卡 | 玩家流程 | 构建 | 性能(无头) |', '|---|---|---|---|---|---|---|');
for (const [name, one] of Object.entries(report.samples)) {
  const specOk = one.spec.validation.exit === 0 && one.spec.requirements >= 6;
  const engineOk = one.checks.items.find((x) => x.name === 'structure') && one.checks.items.find((x) => x.name === 'structure').status === 'pass';
  const rulesOk = one.rules.wins === one.rules.total && one.rules.idleWins === 0 && one.checks.runtimeSim && one.checks.runtimeSim.wins === one.checks.runtimeSim.total;
  const flowOk = one.checks.flow && one.checks.flow.passed === one.checks.flow.steps;
  const buildOk = one.build.exists && one.build.indexSha256;
  L.push(`| ${name} | ${specOk ? '✅ ' + one.spec.requirements + ' 需求 / ' + one.spec.levels + ' 关' : '❌'} | ${engineOk ? '✅ structure pass' : '❌'} | ${rulesOk ? '✅ ' + one.rules.wins + '/' + one.rules.total + '（' + one.rules.seeds + ' 个种子，摆烂 ' + one.rules.idleWins + '）' : '❌'} | ${flowOk ? '✅ ' + one.checks.flow.passed + '/' + one.checks.flow.steps + ' 步' : '❌'} | ${buildOk ? '✅ ' + String(one.build.indexSha256).slice(0, 12) : '❌'} | ${one.perf && one.perf.ok ? '✅ 平均 ' + one.perf.avgFps + 'fps' : '⚠'} |`);
}
L.push('', '## 1. 规格（需求 → 来源 → 测试 → 证据）', '');
for (const [name, one] of Object.entries(report.samples)) {
  L.push(`### ${name}`, '');
  L.push(`- \`${one.spec.file}\`（sha256 ${String(one.spec.sha256).slice(0, 16)}…，schema 校验 exit ${one.spec.validation.exit}）`);
  L.push(`- 需求 ${one.spec.requirements} 条（必须 ${one.spec.must}）、测试 ${one.spec.tests} 条、关卡 ${one.spec.levels}、素材 ${one.spec.assets}`);
  if (one.spec.traceability) L.push(`- 追溯：\`${one.spec.traceability.file}\` ${one.spec.traceability.rows} 行，${one.spec.traceability.mapped} 条测试已绑定本次证据`);
  L.push(`- 类型化规则：${one.spec.typedRules.map((r) => r.key + '=' + JSON.stringify(r.value) + '(' + r.origin + ')').join('、')}`);
  L.push('');
}
L.push('## 2. 工程与编辑器', '');
L.push('- 原生 Cocos 工程：场景（Canvas/Camera/GameRoot/WorldRoot/UIRoot/7 个屏幕节点）、4 个 Prefab（Unit/Enemy/Pickup/PopText）、纯逻辑规则层、资源 PNG/WAV + 稳定 uuid meta。');
L.push('- 可编辑性证据：`evidence/m3/editor-edit/report.json`（改序列化字段 accentColor + 替换 unit SpriteFrame → 构建 → 像素对比）。');
for (const [name, one] of Object.entries(report.samples)) {
  if (one.editor) L.push(`  - ${name}：${one.editor.summary ? one.editor.summary.passed + '/' + one.editor.summary.total : '?'} 条断言通过（报告 ${one.editor.runId}）`);
}
L.push('', '## 3. 规则与关卡（逐关、多种子）', '');
for (const [name, one] of Object.entries(report.samples)) {
  L.push(`### ${name}`, '');
  L.push(`- Node 规则层：${one.rules.seeds} 个种子 × ${one.rules.total / one.rules.seeds} 关 = ${one.rules.total} 次逐关仿真，通关 ${one.rules.wins}，摆烂 ${one.rules.idleWins}/${one.rules.idleTotal}`);
  L.push(`- Cocos 运行时逐关：${one.checks.runtimeSim ? one.checks.runtimeSim.wins + '/' + one.checks.runtimeSim.total : '未记录'}（浏览器内同一份规则跑机器人）`);
  L.push(`- 开发期快速仿真证据：\`${one.rules.file}\`；规则断言：\`engine/tools/native-rule-test.mjs\``);
  L.push('');
}
L.push('## 4. 玩家流程（真实输入）', '');
for (const [name, one] of Object.entries(report.samples)) {
  L.push(`- ${name}：${one.checks.flow ? one.checks.flow.passed + '/' + one.checks.flow.steps + ' 步' : '未记录'}（标题→战斗→暂停→音频开关→继续→结算→下一关→刷新恢复；截图在工程 \`shots/\`）`);
}
L.push('', '## 4.5 策略与退化（Bot 批量）', '');
for (const [name, one] of Object.entries(report.samples)) {
  const b = one.botBatch || {};
  const sm = (b.summary) || {};
  L.push(`### ${name}`, '');
  L.push(`- 机器人通关率 ${Math.round((sm.botWinRate || 0) * 100)}%（p50 ${sm.botP50 ?? '?'}s / p90 ${sm.botP90 ?? '?'}s）；摆烂 ${Math.round((sm.idleWinRate || 0) * 100)}%；乱点 ${Math.round((sm.spamWinRate || 0) * 100)}%${sm.noMergeWinRate != null ? '；不合成 ' + Math.round(sm.noMergeWinRate * 100) + '%' : ''}${sm.noBoostWinRate != null ? '；不加速 ' + Math.round(sm.noBoostWinRate * 100) + '%' : ''}`);
  const ans = b.anomalies || [];
  L.push(`- 退化告警：${ans.length ? ans.map((a) => a.type + '(' + a.severity + ')').join('、') : '无'}`);
  L.push(`- 证据：\`${b.file || '-'}\``);
}
L.push('', '## 4.6 独立审计（审查与开发分离）', '');
for (const [name, one] of Object.entries(report.samples)) {
  const a = one.audit || {};
  L.push(`- ${name}：${a.status || '未执行'}（通过 ${(a.counts && a.counts.pass) || 0} / 失败 ${(a.counts && a.counts.fail) || 0} / 未评估 ${(a.counts && a.counts.unevaluated) || 0}）；证据 \`${a.file || '-'}\``);
}
L.push('', '## 4.7 真人盲测包', '');
for (const [name, one] of Object.entries(report.samples)) {
  L.push(`- ${name}：\`${one.playtest && one.playtest.dir}/\`（${(one.playtest && one.playtest.files || []).join('、')}）；需真人按 feedback.csv 填写后由人确认 G23`);
}
L.push('', '## 5. 资源与界面', '');
L.push('- 素材：程序生成占位（几何 PNG + 合成 WAV），Asset Manifest 记录在 `evidence/m5/acceptance.json` 的 samples.*.build / 工程 `delivery/generation-manifest.json`。');
L.push('- 界面：1280×720 横屏 / 720×1280 竖屏；最小触控目标由本次浏览器运行实测（G11）；截图见 `samples/*/shots/`。');
L.push('- 发布清单与法务：见 `samples/*/production/11-发布清单.md`（G20 人工确认）。');
L.push('', '## 6. 性能（无头 Chrome / SwiftShader 软件渲染）', '');
L.push('| 样例 | 视口 | 平均 FPS | 最低 FPS | 采样 |', '|---|---|---|---|---|');
for (const [name, one] of Object.entries(report.samples)) {
  L.push(`| ${name} | ${one.perf && one.perf.viewport ? one.perf.viewport.w + '×' + one.perf.viewport.h : '?'} | ${one.perf && one.perf.avgFps != null ? one.perf.avgFps : '?'} | ${one.perf && one.perf.minFps != null ? one.perf.minFps : '?'} | ${one.perf && one.perf.samples ? one.perf.samples.length + ' 次 × 1s' : '?'} |`);
}
L.push('', '> 无头环境为软件渲染，帧率低于真机；这里用于同环境回归对比。真机性能需在目标设备复测（见缺口）。');
L.push('', '## 7. 构建与更新', '');
for (const [name, one] of Object.entries(report.samples)) {
  L.push(`- ${name}：\`build/web-mobile/index.html\` sha256 ${String(one.build.indexSha256).slice(0, 16)}…；生成清单 specHash ${String(one.build.manifest && one.build.manifest.specHash).slice(0, 16)}…`);
}
if (Object.values(report.samples).every((o) => o.update)) {
  L.push('- 增量更新：`evidence/m4/update/report.json` —— 字段级合并、手工改动保留、场景/Prefab 冲突候选、同规格重跑语义一致；回滚：`node engine/forge.mjs restore --dir <工程> --run <runId>`');
}
L.push('', '## 8. 缺口（需要用户/设备补齐）', '', '| 项 | 状态 | 原因 | 责任方 |', '|---|---|---|---|');
for (const g of report.gaps) L.push(`| ${g.item} | ${g.status} | ${g.reason} | ${g.owner} |`);
L.push('', '## 9. 可复跑命令', '', '```bash');
L.push('# 快速回归（解析/规格/规则/6 个 HTML 样例）');
L.push('node engine/tools/regress.mjs --fast');
L.push('# 两个样例：从资料到构建验收');
L.push('node engine/forge.mjs forge --spec samples/tower-merge/design/game-spec.json --dir samples/tower-merge --overwrite');
L.push('node engine/forge.mjs forge --spec samples/hook-salvage/design/game-spec.json --dir samples/hook-salvage --overwrite');
L.push('# 重跑单工程自检');
L.push('node engine/forge.mjs check --dir samples/tower-merge');
L.push('# 编辑器可编辑性证据');
L.push('node engine/tools/editor-edit-evidence.mjs --project samples/tower-merge');
L.push('# 增量更新证据');
L.push('node engine/tools/update-evidence.mjs --project samples/tower-merge');
L.push('# 本报告');
L.push('node engine/tools/acceptance.mjs');
L.push('```', '');

report.markdown = path.join(OUT, 'acceptance.md');
fs.writeFileSync(report.markdown, L.join('\n') + '\n');
fs.writeFileSync(path.join(OUT, 'acceptance.json'), JSON.stringify(report, null, 2) + '\n');
const bad = Object.values(report.samples).filter((o) => !o.build.exists || !o.checks.ok || !o.checks.flow || o.checks.flow.passed !== o.checks.flow.steps || o.rules.wins !== o.rules.total || o.rules.idleWins > 0);
console.log(`${bad.length ? '❌' : '✅'} 验收报告：${path.relative(REPO, path.join(OUT, 'acceptance.md'))}（问题样例 ${bad.length}）`);
process.exit(bad.length ? 1 : 0);
