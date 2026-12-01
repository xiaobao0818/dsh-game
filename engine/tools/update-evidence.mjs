#!/usr/bin/env node
/* =========================================================================
 * update-evidence.mjs —— M4 增量更新证据（可复跑）
 *
 * 场景：
 *   A. 先做「用户手工改动」：改一处 Prefab 字段、改一段 content 文案、改场景里的可调字段
 *   B. 再改资料侧：规格里改一条规则值（范围 +12% → +16%）、改一关的初始金币
 *   C. forge update：字段级合并新内容、保留手工改动、场景/Prefab 冲突输出候选
 *   D. 断言：新规则生效 / 关卡生效 / 手工改动保留 / 冲突已记录 / 构建+自检通过 / 存档键不变
 *   E. 同一规格再跑一次：语义一致（无新增变更）
 *
 *   node engine/tools/update-evidence.mjs --project samples/tower-merge --out evidence/m4/update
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
const PROJECT = path.resolve(arg('project', path.join(REPO, 'samples/tower-merge')));
const OUT = path.resolve(arg('out', path.join(REPO, 'evidence', 'm4', 'update')));
const RUN_ID = newRunId();
fs.mkdirSync(OUT, { recursive: true });

function run(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const p = spawn(cmd, args, { cwd: opts.cwd || REPO, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...(opts.env || {}) } });
    let out = '', err = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    const timer = setTimeout(() => { try { p.kill('SIGKILL'); } catch (e) { /* ignore */ } }, opts.timeout || 600000);
    p.on('error', (e) => { clearTimeout(timer); resolve({ code: -2, out, err: String(e && e.message || e), ms: Date.now() - t0 }); });
    p.on('close', (code) => { clearTimeout(timer); resolve({ code, out, err, ms: Date.now() - t0 }); });
  });
}
const sha = (f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const report = { runId: RUN_ID, project: PROJECT, out: OUT, steps: [], assertions: [], ok: false };
const step = (name, data) => { report.steps.push({ name, at: new Date().toISOString(), ...data }); console.log('·', name, data && data.note ? '- ' + data.note : ''); };
const assert = (name, pass, detail) => { report.assertions.push({ name, pass: !!pass, detail }); console.log(pass ? '  ✅' : '  ❌', name, detail == null ? '' : JSON.stringify(detail).slice(0, 240)); };
function readContent(dir) {
  const t = fs.readFileSync(path.join(dir, 'assets/scripts/game/content.ts'), 'utf8');
  const i = t.indexOf('{'), j = t.lastIndexOf('}');
  return JSON.parse(t.slice(i, j + 1));
}

const work = path.join(OUT, 'work');
fs.rmSync(work, { recursive: true, force: true });
fs.cpSync(PROJECT, work, { recursive: true });
step('复制工程', { from: PROJECT, to: work });

/* ---------------- A. 用户手工改动 ---------------- */
const contentBefore = readContent(work);
const gameJsonBefore = JSON.parse(fs.readFileSync(path.join(work, 'game.json'), 'utf8'));

// A1. 改 Prefab 的可编辑字段（等价于编辑器里改 Unit prefab 的尺寸）
const prefabFile = path.join(work, 'assets/prefabs/Unit.prefab');
const prefab = JSON.parse(fs.readFileSync(prefabFile, 'utf8'));
const tf = prefab.find((o) => o.__type__ === 'cc.UITransform');
const prefabSizeBefore = tf ? { ...tf._contentSize } : null;
if (tf) tf._contentSize = { __type__: 'cc.Size', width: 80, height: 80 };
fs.writeFileSync(prefabFile, JSON.stringify(prefab, null, 2));

// A2. 改 content 文案（生成文件里的人工微调）
const contentFile = path.join(work, 'assets/scripts/game/content.ts');
let contentText = fs.readFileSync(contentFile, 'utf8');
contentText = contentText.replace(/"goal": "([^"]*)"/, '"goal": "（玩家手改）$1"');
fs.writeFileSync(contentFile, contentText);

// A3. 改场景里的可调字段（等价于编辑器 Inspector 改 GameApp.timeScale）
const sceneFile = path.join(work, 'assets/scenes/Main.scene');
const scene = JSON.parse(fs.readFileSync(sceneFile, 'utf8'));
const comp = scene.find((o) => o && o.worldRoot && o.timeScale != null);
const timeScaleBefore = comp ? comp.timeScale : null;
if (comp) comp.timeScale = 1.25;
fs.writeFileSync(sceneFile, JSON.stringify(scene, null, 2));
step('用户手工改动', {
  prefab: { file: 'assets/prefabs/Unit.prefab', field: 'UITransform._contentSize', before: prefabSizeBefore, after: tf && tf._contentSize },
  content: { file: 'assets/scripts/game/content.ts', field: 'help.goal', note: '前缀（玩家手改）' },
  scene: { file: 'assets/scenes/Main.scene', field: 'GameApp.timeScale', before: timeScaleBefore, after: comp && comp.timeScale },
});

/* ---------------- B. 资料侧改动：规格 ---------------- */
const specFile = path.join(work, 'design/game-spec.json');
const spec = JSON.parse(fs.readFileSync(specFile, 'utf8'));
const rule = spec.gameplay.rules.find((r) => r.key === 'merge.rangeBonus');
const ruleBefore = rule ? rule.value : null;
if (rule) { rule.value = 0.16; rule.origin = 'user-confirmed'; }
const lv3 = spec.levels.table.find((l) => l.id === 3);
const goldBefore = lv3 ? lv3.startGold : null;
if (lv3) lv3.startGold = 999;
spec.history = (spec.history || []).concat([{ at: new Date().toISOString(), by: 'evidence-script', change: 'RULE merge.rangeBonus 0.12→0.16；第 3 关初始金币→999' }]);
fs.writeFileSync(specFile, JSON.stringify(spec, null, 2));
step('资料侧改动（规格）', { rule: { key: 'merge.rangeBonus', before: ruleBefore, after: 0.16 }, level3StartGold: { before: goldBefore, after: 999 } });

/* ---------------- C. 预览 ---------------- */
const preview = await run(process.execPath, [path.join(ENGINE, 'forge.mjs'), 'update', '--dir', work, '--preview'], { timeout: 300000 });
let pj = null; try { pj = JSON.parse(preview.out); } catch (e) { pj = null; }
step('差异预览', { exit: preview.code, diff: pj && pj.diff, contentFields: pj && pj.contentFields, conflicts: pj && (pj.conflicts || []).map((c) => c.file) });
assert('差异预览能列出字段级更新', !!(pj && pj.diff && pj.diff.entries), pj && pj.diff);
assert('预览识别出场景/Prefab 冲突', !!(pj && pj.conflicts && pj.conflicts.length >= 2), pj && pj.conflicts);

/* ---------------- D. 应用更新 + 自检 ---------------- */
const upd = await run(process.execPath, [path.join(ENGINE, 'forge.mjs'), 'update', '--dir', work], { timeout: 600000 });
let uj = null; try { uj = JSON.parse(upd.out); } catch (e) { uj = null; }
step('应用更新 + 自检', {
  exit: upd.code, ok: uj && uj.ok, delivery: uj && uj.delivery,
  updated: uj && (uj.updated || []).length, keptUser: uj && (uj.keptUser || []).length,
  candidates: uj && (uj.candidates || []).length, conflicts: uj && (uj.conflicts || []).length,
  contentFields: uj && (uj.contentFields || []).slice(0, 30), manifest: uj && uj.manifest, specHash: uj && uj.specHash,
});
assert('本次更新与自检通过', !!uj && uj.ok && uj.delivery && uj.delivery.status === 'pass', uj && uj.delivery);
assert('更新写入了生成清单', !!uj && !!uj.manifest, uj && uj.manifest);

const contentAfter = readContent(work);
const ruleAfter = (contentAfter.rules || {})['merge.rangeBonus'];
const lv3After = (contentAfter.levels || []).find((l) => l.id === 3);
assert('新规则值生效（0.16）', typeof ruleAfter === 'number' && Math.abs(ruleAfter - 0.16) < 1e-9, ruleAfter);
assert('关卡新数值生效（第 3 关 startGold=999）', !!lv3After && lv3After.startGold === 999, lv3After && lv3After.startGold);
assert('人工改的 content 文案保留', /（玩家手改）/.test(contentAfter.help && contentAfter.help.goal || ''), (contentAfter.help || {}).goal);

const prefabAfter = JSON.parse(fs.readFileSync(prefabFile, 'utf8'));
const tfAfter = prefabAfter.find((o) => o.__type__ === 'cc.UITransform');
assert('手工改的 Prefab 字段保留（80×80）', !!tfAfter && tfAfter._contentSize.width === 80, tfAfter && tfAfter._contentSize);

const sceneAfter = JSON.parse(fs.readFileSync(sceneFile, 'utf8'));
const compAfter = sceneAfter.find((o) => o && o.worldRoot && o.timeScale != null);
assert('手工改的场景字段保留（timeScale=1.25）', !!compAfter && compAfter.timeScale === 1.25, compAfter && compAfter.timeScale);

const gameJsonAfter = JSON.parse(fs.readFileSync(path.join(work, 'game.json'), 'utf8'));
assert('工程 ID/存档键不变', gameJsonAfter.gameId === gameJsonBefore.gameId && gameJsonAfter.slug === gameJsonBefore.slug, { before: gameJsonBefore.gameId, after: gameJsonAfter.gameId });

const manifest = JSON.parse(fs.readFileSync(path.join(work, 'delivery/generation-manifest.json'), 'utf8'));
assert('清单记录用户保留文件', Object.values(manifest.files || {}).some((f) => f.userOwned), Object.values(manifest.files || {}).filter((f) => f.userOwned).length);
assert('清单规格哈希已更新', !!manifest.specHash && manifest.specHash !== (uj && uj.specHash && uj.specHash.before), { before: uj && uj.specHash && uj.specHash.before, after: manifest.specHash });

/* ---------------- E. 同规格再跑：语义一致 ---------------- */
const again = await run(process.execPath, [path.join(ENGINE, 'forge.mjs'), 'update', '--dir', work, '--no-check'], { timeout: 300000 });
let aj = null; try { aj = JSON.parse(again.out); } catch (e) { aj = null; }
const contentAgain = readContent(work);
step('同规格再跑', { exit: again.code, updated: aj && (aj.updated || []).length, diff: aj && aj.diff });
assert('同规格重跑语义一致（内容未变）', JSON.stringify(contentAgain.levels) === JSON.stringify(contentAfter.levels) && JSON.stringify(contentAgain.rules) === JSON.stringify(contentAfter.rules), { levels: contentAgain.levels.length, rules: Object.keys(contentAgain.rules || {}).length });
assert('同规格重跑仍有冲突候选（用户文件仍被保留）', !!aj && (aj.conflicts || []).length >= 2, aj && aj.conflicts && aj.conflicts.length);

report.ok = report.assertions.every((a) => a.pass);
report.summary = { passed: report.assertions.filter((a) => a.pass).length, total: report.assertions.length };
report.final = { contentRules: Object.keys(contentAgain.rules || {}).length, levels: (contentAgain.levels || []).length, manifestFiles: Object.keys(manifest.files || {}).length };
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2) + '\n');
console.log(`\n${report.ok ? '✅' : '❌'} 增量更新证据：${report.summary.passed}/${report.summary.total}，报告 ${path.relative(REPO, path.join(OUT, 'report.json'))}`);
process.exit(report.ok ? 0 : 1);
