#!/usr/bin/env node
/* =========================================================================
 * 交付自检（HTML5 工程 / 单文件）
 *
 *   node tools/check.mjs                     # 工程内：产物写 dist/，报告写 check-report.json
 *   node engine/tools/check.mjs --project <dir> --run-id <id> \
 *        --out <staging>/dist --json <run>/check-report.json [--no-browser]
 *
 * 检查项：数据 → 逐关仿真（可多种子）→ 摆烂反例 → 单文件构建 → 零外链
 *         → 无头浏览器（真实输入 / 视口 / 触控目标 / 截图）
 *
 * 结果状态：
 *   checks[].status: pass | fail | unevaluated
 *   delivery.status: pass | incomplete | fail
 *     - pass       所有必验项都实际执行并通过
 *     - incomplete 有必验项未执行（如 --no-browser / 环境缺 Chrome），不能当作通过
 *     - fail       本次运行有失败项
 *
 * 退出码（CLI 约定）：0 = 全通过；1 = 本次失败；2 = 未完成（有未评估的必验项）
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const has = (k) => argv.includes('--' + k);
const ROOT = path.resolve(arg('project', path.resolve(HERE, '..')));
const OUT = path.resolve(arg('out', path.join(ROOT, 'dist')));
const JSON_OUT = path.resolve(arg('json', path.join(ROOT, 'check-report.json')));
const RUN_ID = arg('run-id', '');
const STEP = 1 / 60;
const MAX_SECONDS = parseFloat(arg('max-seconds', '600'));
const SEEDS = Math.max(1, Math.min(5, parseInt(arg('sim-seeds', '1'), 10) || 1));

const startedAt = new Date().toISOString();
const report = {
  ok: false, engine: 'html', runId: RUN_ID || null, project: ROOT,
  startedAt, endedAt: null, checks: [], failures: [], warnings: [], stats: {},
  browser: { status: 'unevaluated', attempted: false, diag: null },
  delivery: { status: 'incomplete', missing: [], failures: [] },
};
const record = (name, status, info, msg) => {
  report.checks.push({ name, status, ok: status === 'pass', info: info === undefined ? null : info, msg: msg || null });
  if (status === 'fail') { report.ok = false; report.failures.push({ name, msg: msg || name + ' 未通过' }); }
  if (status === 'unevaluated') {
    if (!report.delivery.missing.includes(name)) report.delivery.missing.push(name);
  }
};
const warn = (name, msg) => report.warnings.push({ name, msg });

/* ------------------------------ 载入工程 ------------------------------ */
const loaded = { content: null, rule: null, error: null };
try {
  const contentMod = await import(pathToFileURL(path.join(ROOT, 'js/content.js')).href);
  loaded.content = contentMod.CONTENT;
  if (!loaded.content) throw new Error('js/content.js 没有导出 CONTENT');
  const genre = loaded.content.genre;
  if (!genre) throw new Error('content.genre 缺失，无法定位规则模块');
  const ruleMod = await import(pathToFileURL(path.join(ROOT, 'js/rules', genre + '.js')).href);
  loaded.rule = ruleMod.createRule;
  if (genre==='original')loaded.prove=ruleMod.proveOriginal;
  if (typeof loaded.rule !== 'function') throw new Error(`js/rules/${genre}.js 没有导出 createRule`);
} catch (e) {
  loaded.error = String(e && e.message || e);
}
const CONTENT = loaded.content;

/* ------------------------------ 1. 数据 ------------------------------ */
function nonFinite(v) {
  return typeof v === 'number' ? !Number.isFinite(v) : !!v && typeof v === 'object' && Object.values(v).some(nonFinite);
}
function checkData() {
  if (loaded.error) { record('data', 'fail', null, '工程模块载入失败：' + loaded.error); return false; }
  const L = CONTENT.levels || [];
  const required = ['slug', 'genre', 'title', 'orientation', 'theme', 'levels'];
  const bad = [];
  for (const k of required) if (!CONTENT[k]) bad.push(`缺字段 content.${k}`);
  if (!L.length) bad.push('没有关卡');
  if (!['portrait', 'landscape'].includes(CONTENT.orientation)) bad.push('orientation 必须是 portrait/landscape，实际 ' + CONTENT.orientation);
  const W = CONTENT.orientation === 'portrait' ? 720 : 1280;
  const H = CONTENT.orientation === 'portrait' ? 1280 : 720;
  if (CONTENT.config && CONTENT.config.designResolution) {
    const d = CONTENT.config.designResolution;
    if (d.width !== W || d.height !== H) bad.push(`设计分辨率 ${d.width}x${d.height} 与方向 ${CONTENT.orientation} 不一致（应为 ${W}x${H}）`);
  }
  const ids = new Set();
  for (const lv of L) {
    if (!lv || !Number.isInteger(lv.id)) { bad.push('关卡缺少整数 id'); continue; }
    if (ids.has(lv.id)) bad.push(`关卡 id 重复：${lv.id}`);
    ids.add(lv.id);
  }
  const sorted = [...ids].sort((a, b) => a - b);
  if (sorted.length && sorted[0] !== 1) bad.push('关卡 id 必须从 1 开始');
  for (let i = 1; i < sorted.length; i++) if (sorted[i] !== sorted[i - 1] + 1) { bad.push(`关卡 id 不连续：${sorted[i - 1]} → ${sorted[i]}`); break; }
  if (CONTENT.genre!=='original' && sorted.length < 6) bad.push(`关卡太少：${sorted.length}`);
  if (CONTENT.chapters && CONTENT.chapters.length) {
    const covered = new Set(CONTENT.chapters.flatMap((c) => c.levels || []));
    for (const id of ids) if (!covered.has(id)) bad.push(`关卡 ${id} 未归入任何章节`);
  }
  if (L.some((lv,i) => lv?.id !== i+1)) bad.push('关卡顺序必须与 id 一致');
  if (nonFinite(L)) bad.push('关卡数据里出现 NaN/Infinity');
  if (bad.length) { record('data', 'fail', { levels: L.length }, bad.slice(0, 8).join('；')); return false; }
  record('data', 'pass', { levels: L.length, chapters: (CONTENT.chapters || []).length, defs: Object.keys(CONTENT.defs || {}).length, orientation: CONTENT.orientation, design: [W, H] });
  return true;
}

/* ------------------------------ 2. 无头仿真 ------------------------------ */
function makeStep() {
  const { RNG, silentAudio, silentFx } = makeStep.core;
  return { RNG, silentAudio, silentFx };
}
async function loadCore() {
  const core = await import(pathToFileURL(path.join(ROOT, 'js/core.js')).href);
  makeStep.core = core;
}
function runLevel(level, { player = true, maxSeconds = MAX_SECONDS, seed = 0 } = {}) {
  const M = makeStep();
  const portrait = ['merge','idle','hook','sort'].includes(CONTENT.genre) ? true
    : ['horde','survivor'].includes(CONTENT.genre) ? false : CONTENT.orientation === 'portrait';
  let result = null;
  const svc = {
    content: CONTENT, level, levelId: level.id,
    W:portrait ? 720 : 1280, H:portrait ? 1280 : 720, portrait,
    rng: new M.RNG(CONTENT.slug + ':' + level.id + ':' + (CONTENT.config?.seed || 0) + (seed ? ':'+seed : '')),
    save: { settings: {}, data: {} }, audio: M.silentAudio, fx: M.silentFx, art: null,
    finish: (p) => { if (!result) result = p; }, toast: () => {},
  };
  const rule = loaded.rule(svc);
  rule.init();
  let frames = 0;
  const cap = Math.round(maxSeconds * 60);
  while (rule.status === 'playing' && frames < cap) {
    if (player && rule.bot) rule.bot(STEP);
    rule.update(STEP);
    frames++;
    if (!Number.isFinite(frames)) break;
  }
  const dbg = rule.debug ? rule.debug() : {};
  rule.dispose?.();
  if (nonFinite(dbg)) record('sim-nan','fail',null, `第 ${level.id} 关状态出现 NaN`);
  return { id: level.id, status: rule.status, seconds: +(frames / 60).toFixed(1), result: result || (rule.result && rule.result()) || null, debug: dbg };
}
async function checkSim() {
  if (!CONTENT) return;
  await loadCore();
  const levels = CONTENT.levels;
  const rows = [];
  const failMsgs = [];
  let wins = 0, maxSec = 0, minSec = 1e9;
  for (const seed of Array.from({ length: SEEDS }, (_, i) => i)) {
    for (const lv of levels) {
      const r = runLevel(lv, { player: true, seed });
      r.seed = seed;
      rows.push(r);
      if (r.status === 'won') wins++;
      else failMsgs.push(`种子#${seed} 第 ${r.id} 关机器人未通关（${r.status}，${r.seconds}s）`);
      maxSec = Math.max(maxSec, r.seconds); minSec = Math.min(minSec, r.seconds);
    }
  }
  // 摆烂反例：不操作时应明显失败（允许个别教学关）
  const idleRows = [];
  let idleWins = 0;
  for (const lv of levels) {
    const r = runLevel(lv, { player: false, maxSeconds: 120 });
    idleRows.push({ id: r.id, status: r.status });
    if (r.status === 'won') idleWins++;
  }
  const total = levels.length * SEEDS;
  const idleRatio = idleWins / Math.max(1, levels.length);
  if (idleRatio > 0.25) warn('sim-idle', `不操作也能通关 ${idleWins}/${levels.length} 关，难度可能偏低`);
  if (maxSec > 420) warn('sim-time', `最长单关 ${maxSec}s，节奏偏慢`);
  report.stats.sim = {
    wins, total, seeds: SEEDS, minSec, maxSec, idleWins, idleTotal: levels.length,
    levels: rows.map((r) => ({ id: r.id, seed: r.seed, status: r.status, seconds: r.seconds, score: r.result && r.result.score ? r.result.score : 0 })),
    idle: idleRows,
  };
  if (wins !== total) record('sim', 'fail', { wins, total, levels: rows.filter((r) => r.status !== 'won').map((r) => r.id) }, `机器人通关 ${wins}/${total}（失败关卡：${[...new Set(failMsgs)].slice(0, 6).join('；')}）`);
  else record('sim', 'pass', report.stats.sim);
}

/* ------------------------------ 3. 构建 + 单文件 ------------------------------ */
function runNode(script, args = [], timeout = 240000) {
  return new Promise((resolve) => {
    const p = spawn(process.execPath, [path.join(HERE, script), ...args], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    const t = setTimeout(() => { try { p.kill('SIGKILL'); } catch (e) { /* ignore */ } resolve({ code: -1, out, err: err + '\n(timeout)' }); }, timeout);
    p.on('error', (e) => { clearTimeout(t); resolve({ code: -2, out, err: String(e && e.message || e) }); });
    p.on('close', (code) => { clearTimeout(t); resolve({ code, out, err }); });
  });
}
async function checkBuild() {
  const r = await runNode('build-single.mjs', ['--project', ROOT, '--out', OUT, '--json']);
  let parsed = null;
  try { parsed = JSON.parse((r.out.match(/\{[\s\S]*\}\s*$/) || [''])[0]); } catch (e) { parsed = null; }
  if (r.code !== 0 || !parsed || !parsed.ok) {
    record('build', 'fail', { code: r.code, log: (r.err || r.out).slice(-1200) }, '单文件构建失败（本次运行）');
    return null;
  }
  // 单文件断言（针对本次构建产物，而不是目录里最大的旧文件）
  const html = fs.readFileSync(parsed.file, 'utf8');
  const external = [];
  for (const m of html.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/g)) {
    if (!/^(data:|#|javascript:)/.test(m[1])) external.push(m[1]);
  }
  const kb = +(parsed.bytes / 1024).toFixed(1);
  const problems = [];
  if (external.length) problems.push('外部引用：' + external.slice(0, 5).join(', '));
  if (!/<script>/.test(html)) problems.push('没有内联脚本');
  if (parsed.bytes > 900 * 1024) warn('singlefile-size', `单文件 ${kb}KB，偏大`);
  report.stats.singlefile = { file: parsed.relFile || parsed.file, bytes: parsed.bytes, kb, external: external.length, modules: parsed.modules, sha256: parsed.sha256 };
  if (problems.length) record('singlefile', 'fail', report.stats.singlefile, problems.join('；'));
  else record('singlefile', 'pass', report.stats.singlefile);
  return parsed;
}

/* ------------------------------ 4. 浏览器冒烟 ------------------------------ */
async function checkBrowser(built) {
  if (!built) { record('browser', 'unevaluated', null, '构建未成功，浏览器冒烟未执行'); return; }
  if (has('no-browser')) { record('browser', 'unevaluated', null, '本次显式跳过浏览器冒烟（--no-browser），交付状态为未完成'); return; }
  const portrait = CONTENT.orientation === 'portrait';
  const vw = portrait ? 390 : 844, vh = portrait ? 844 : 390;
  const shotDir = path.join(path.dirname(JSON_OUT), 'shots');
  const headlessReport = path.join(path.dirname(JSON_OUT), 'headless.json');
  const pageRel = path.relative(ROOT, built.file).split(path.sep).join('/');
  const r = await runNode('headless.mjs', ['--project', ROOT, '--page', pageRel, '--w', String(vw), '--h', String(vh),
    '--flow','--shotdir',shotDir,'--afterwait','1800',
    '--shot', path.join(shotDir, 'play.png'), '--json', headlessReport], 180000);
  let hr = null;
  try { hr = JSON.parse(fs.readFileSync(headlessReport, 'utf8')); } catch (e) { hr = null; }
  report.browser.attempted = true;
  if (!hr) {
    report.browser.status = 'fail';
    record('browser', 'fail', { code: r.code }, '浏览器冒烟没有产出报告（exit ' + r.code + '）：' + ((r.err || r.out) || '').slice(-900));
    return;
  }
  report.browser.flow = hr.flow ? {...hr.flow,events:hr.steps} : null;
  report.browser.diag = hr.diag || null;
  report.browser.shots = hr.shots || null;
  report.stats.browser = hr.diag || null;
  if (hr.diag && hr.diag.envMissing) {
    report.browser.status = 'unevaluated';
    record('browser', 'unevaluated', hr.diag, '浏览器环境缺失（' + hr.diag.envMissing + '），浏览器冒烟未执行');
    return;
  }
  if (!hr.ok || r.code !== 0) {
    report.browser.status = 'fail';
    record('browser', 'fail', { errors: (hr.errors || []).slice(0, 8), diag: hr.diag }, (hr.errors || []).slice(0, 4).join('；') || '浏览器冒烟失败');
    return;
  }
  const d = hr.diag || {};
  const problems = [];
  if (!hr.flow?.ok) problems.push('触控流程未完成');
  if (CONTENT.genre==='original' && !hr.flow?.original) problems.push('原创玩法未验证有效输入');
  if (!d.ok) problems.push('window.__game 缺失');
  if (!(d.scene === 'play' || d.scene === 'result')) problems.push('未进入战斗（scene=' + d.scene + '）');
  if (d.portrait !== portrait) problems.push(`方向不一致：game=${d.portrait ? 'portrait' : 'landscape'}，期望 ${CONTENT.orientation}`);
  if (d.viewport && d.viewport.w !== vw) warn('browser-viewport', `视口宽 ${d.viewport.w} ≠ 请求 ${vw}`);
  if (d.fps && d.fps < 30) problems.push('FPS 过低：' + d.fps);
  report.stats.browser = { ok:!problems.length, flow:hr.flow, scene: d.scene, level: d.level, status: d.status, fps: d.fps, viewport: d.viewport, minButtonH: d.minButtonH, portrait: d.portrait, save: d.save };
  if (problems.length) { report.browser.status = 'fail'; record('browser', 'fail', report.stats.browser, problems.join('；')); }
  else { report.browser.status = 'pass'; record('browser', 'pass', report.stats.browser); }
}

/* ------------------------------ 主流程 ------------------------------ */
const dataOk = checkData();
// A playable base can still be missing source requirements.
if (dataOk && fs.existsSync(path.join(ROOT,'game.json'))) {
  const meta = JSON.parse(fs.readFileSync(path.join(ROOT,'game.json'),'utf8'));
  const gaps = [...(meta.plan?.gaps || []),...(meta.plan?.pendingSources || []),...(meta.plan?.unmapped || [])];
  if (gaps.length) record('source-coverage','unevaluated',{gaps},'需定制或核对的资料项 '+gaps.join('、'));
}
if(dataOk && CONTENT.genre==='original'){
  try{
    const program=JSON.parse(fs.readFileSync(path.join(ROOT,'design/game-spec.json'),'utf8')).gameplay.original;
    const proof=loaded.prove(CONTENT,{probes:program.probes});
    const {createHash}=await import('node:crypto');
    proof.sha256=createHash('sha256').update(JSON.stringify(CONTENT.original)).digest('hex');
    report.stats.original=proof;
    record('original','pass',proof);
  }catch(e){record('original','fail',null,e.message);}
}
if(dataOk && (CONTENT.genre!=='original'||report.stats.original)) await checkSim();
else record('sim','unevaluated',null,'先修复内容数据');
const built = await checkBuild();
await checkBrowser(built);

report.endedAt = new Date().toISOString();
const failed = report.checks.some((c) => c.status === 'fail');
report.ok = !failed;
report.delivery.status = failed ? 'fail' : (report.delivery.missing.length ? 'incomplete' : 'pass');
report.delivery.failures = report.failures.slice(0, 12);
report.delivery.missing = [...new Set(report.delivery.missing)];
report.reportPath = JSON_OUT;
report.exitCode = failed ? 1 : (report.delivery.status === 'incomplete' ? 2 : 0);

fs.mkdirSync(path.dirname(JSON_OUT), { recursive: true });
fs.writeFileSync(JSON_OUT, JSON.stringify(report, null, 2) + '\n');
const summary = {
  ok: report.ok, delivery: report.delivery.status, checks: report.checks.map((c) => `${c.name}:${c.status}`),
  failures: report.failures.slice(0, 6), warnings: report.warnings.slice(0, 6),
  stats: { sim: report.stats.sim && { wins: report.stats.sim.wins, total: report.stats.sim.total }, singlefile: report.stats.singlefile, browser: report.stats.browser },
};
console.log(JSON.stringify(summary, null, 2));
process.exit(report.exitCode);
