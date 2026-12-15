/* =========================================================================
 * forge.mjs ——「一句话 / 资料 → 完整游戏」编排器
 *
 * 运行时：html（Canvas2D 单文件）| cocos（Cocos Creator 3.8 工程）
 *   · cocos-bridge：旧版 Canvas2D 桥（兼容路径，保留）
 *   · cocos-native：原生 Cocos 工程（场景/Prefab/组件/序列化属性）
 *
 * M1 起所有构建与自检都在「本次 run」的独立暂存目录里完成，成功后原子发布；
 * 失败保留日志、旧产物原位可回退；同一工程写操作互斥。
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseBrief, explainPlan } from './brief.mjs';
import { loadGenreBuilders, GENRE_META } from './genres.mjs';
import { writeProject, renderHtml, renderCss } from './build.mjs';
import { writeCocosProject } from './cocos-build.mjs';
import { writeNativeProject } from './cocos-native.mjs';
import { buildNativeContent } from './native-content.mjs';
import { writeProduction, writeAcceptanceEvidence, loadProjectContent, analyze } from './studio.mjs';
import { checkCocos, buildCocos, publishCocosBuild, syncCocosTools } from './cocos-check.mjs';
import { writeGodotProject, GODOT_SUPPORTED_GENRES } from './godot-build.mjs';
import { checkGodot, buildGodot } from './godot-check.mjs';
import { Run, acquireLock, runProcess, errorReceipt, BusyError, isDir, readLatestRun } from './run.mjs';
import { buildSpecFromBrief, loadSpec, writeSpecArtifacts, validateSpec, specToPlan, buildTraceability } from './spec.mjs';
import { importSources } from './sources.mjs';
import { buildManifest, writeManifest, planUpdate, applyUpdate, renderPlan, readManifest, specHash } from './update.mjs';
import { writeAgentContract } from './contract.mjs';

export const ENGINES = ['html', 'cocos', 'godot'];
export const RUNTIMES = ['cocos-native', 'cocos-bridge', 'godot-gdscript'];
export const ENGINE_OPTIONS = [
  { id: 'html', name: 'HTML5 / JavaScript', label: 'JS 单文件（推荐首选）', recommended: true, bestFor: '首版原型 · 实时预览 · 选区 AI 改 · 视频审片 · 最快迭代', how: '直接写代码 / Canvas 2D + WebAudio，单文件双击即玩' },
  { id: 'cocos', name: 'Cocos Creator 3.8', label: 'Cocos Creator 3.8', recommended: false, bestFor: 'Web / Android / iOS / 鸿蒙 多端发行 · 原生工程 + Prefab', how: 'TS 组件 + 场景/Prefab + Cocos CLI 构建' },
  { id: 'godot', name: 'Godot 4.8', label: 'Godot 4.8 · GDScript', recommended: false, bestFor: '开源原生管线 · 轻量 GDScript · 桌面/移动导出', how: 'project.godot + .tscn + GDScript 规则/视图 + headless 仿真' },
];
export const ENGINE_GENRE_SUPPORT = { godot: GODOT_SUPPORTED_GENRES, 'cocos-native': GODOT_SUPPORTED_GENRES };

/* ------------------------------------------------------------------ 选型 */
export function planGame(brief, opts = {}) {
  const plan = parseBrief(brief, opts);
  plan.reason = explainPlan(plan);
  const mentionedGodot = /godot/i.test(String(brief || ''));
  const mentionedCocos = /cocos|creator\s*3/i.test(String(brief || ''));
  plan.engine = ENGINES.includes(opts.engine) ? opts.engine : (mentionedGodot ? 'godot' : (mentionedCocos ? 'cocos' : 'html'));
  // 默认/首推：HTML5 JS（首版原型与实时预览最快）。Cocos-native 仍是 Cocos 的默认；Godot 固定 GDScript。
  if (plan.engine === 'godot') plan.runtime = opts.runtime === 'godot-gdscript' || !opts.runtime ? 'godot-gdscript' : 'godot-gdscript';
  else if (plan.engine === 'cocos') plan.runtime = (opts.runtime === 'cocos-bridge' ? 'cocos-bridge' : (plan.meta.native === false ? 'cocos-bridge' : 'cocos-native'));
  else plan.runtime = null;
  plan.scope = plan.levelCount <= 10 ? 'minimal' : plan.levelCount <= 30 ? 'standard' : 'full';
  plan.reason.engine = plan.engine;
  plan.reason.engineOptions = ENGINE_OPTIONS.map((e) => ({ id: e.id, name: e.name, recommended: !!e.recommended, bestFor: e.bestFor }));
  plan.reason.recommendedEngine = 'html';
  plan.dimension = plan.meta.dimension || '2d';
  plan.renderer = plan.meta.renderer || 'canvas2d';
  plan.reason.dimension = plan.dimension;
  plan.reason.renderer = plan.renderer;
  if (plan.meta.htmlOnly) plan.reason.htmlOnly = true;
  if (plan.meta.htmlOnly && plan.engine !== 'html') plan.reason.htmlOnlyNote = `「${plan.meta.name}」是 v2.5 的${plan.dimension === '3d' ? ' WebGL 3D ' : '新 2D '}基因，目前只支持 HTML5 直接开发（推荐 · engine=html）；Cocos / Godot 的适配在路线图中。`;
  if (plan.runtime) plan.reason.runtime = plan.runtime;
  plan.reason.scope = plan.scope;
  if (plan.engine === 'godot' && !GODOT_SUPPORTED_GENRES.includes(plan.genre)) {
    plan.reason.godotGenreSupported = false;
    plan.reason.godotGenreNote = 'Godot 原生运行时当前支持 ' + GODOT_SUPPORTED_GENRES.join(' / ') + '；建议先用 html 做 JS 原型（推荐），或改为 cocos。';
  } else if (plan.engine === 'godot') {
    plan.reason.godotGenreSupported = true;
  }
  return plan;
}

/** 由已确认规格得到生成计划（规格优先于一句话） */
export function planFromSpec(spec, opts = {}) {
  const plan = specToPlan(spec, opts);
  plan.reason = { ...(plan.reason || {}), spec: spec.gameId, specVersion: spec.schemaVersion };
  return plan;
}

function buildContent(plan, builder, override = {}) {
  const content = builder.buildContent({
    theme: plan.theme, title: plan.title, subtitle: plan.subtitle, tagline: plan.tagline,
    levelCount: plan.levelCount, seed: plan.seed, brief: plan.brief, ...override,
  });
  content.title = content.title || plan.title;
  content.theme = content.theme || plan.theme;
  content.orientation = plan.orientation;
  content.slug = content.slug || (plan.genre + '-' + plan.seed.toString(36));
  content.config = { ...(content.config || {}), seed: plan.seed, orientation: plan.orientation };
  return content;
}

/* ------------------------------------------------------------------ 回执 */
function deliveryOf(status, failures = [], missing = []) { return { status, failures, missing }; }

function receiptBase(run, kind) {
  return {
    ok: true, engine: run.engine, runId: run.id, runDir: run.rel(run.root), kind,
    startedAt: run.startedAt, delivery: deliveryOf('incomplete'),
  };
}

function summarizeChecks(report) {
  if (!report) return null;
  return {
    ok: report.ok, delivery: report.delivery || null, runId: report.runId || null,
    startedAt: report.startedAt || null, endedAt: report.endedAt || null,
    checks: (report.checks || []).map((c) => ({ name: c.name, status: c.status, msg: c.msg || null })),
    failures: (report.failures || []).slice(0, 10),
    warnings: (report.warnings || []).slice(0, 10),
    stats: report.stats || {},
    browser: report.browser ? { status: report.browser.status, attempted: report.browser.attempted, diag: report.browser.diag || null } : null,
  };
}

function publishHtml(run, built, reportPath) {
  const entries = [{ from: built.file, to: path.join(run.dir, 'dist', path.basename(built.file)), type: 'file' }];
  const done = run.publish(entries);
  // 报告 / 截图：发布到工程根（本次报告；旧值在 delivery/archive 里有归档）
  if (fs.existsSync(reportPath)) {
    const to = path.join(run.dir, 'check-report.json');
    fs.copyFileSync(reportPath, to + '.next');
    fs.renameSync(to + '.next', to);
  }
  const shots = path.join(path.dirname(reportPath), 'shots');
  if (isDir(shots)) {
    const dest = path.join(run.dir, 'shots');
    fs.mkdirSync(dest, { recursive: true });
    for (const f of fs.readdirSync(shots)) fs.copyFileSync(path.join(shots, f), path.join(dest, f));
  }
  return done[0];
}

/* ------------------------------------------------------------------ forge */
export async function forge(opts) {
  const { brief, dir, genre, theme, levels, title, seed, engine, check = true, overwrite = false, browser = true, specPath = '', orientation, runtime } = opts || {};
  if (!dir) return errorReceipt(Object.assign(new Error('缺少 dir（生成目录，建议绝对路径）'), { code: 'E_ARG' }));
  if (!brief && !specPath) return errorReceipt(Object.assign(new Error('缺少 brief（一句话玩法描述）或 spec（规格文件）'), { code: 'E_ARG' }));
  const target = path.resolve(dir);
  if (fs.existsSync(target) && isDir(target) && fs.readdirSync(target).filter((f) => f !== '.DS_Store').length > 0 && !overwrite) {
    return errorReceipt(Object.assign(new Error(`目录已存在且非空：${target}（如确认覆盖请传 overwrite=true）`), { code: 'E_DIR_NOT_EMPTY' }));
  }
  fs.mkdirSync(target, { recursive: true });

  let lock;
  try { lock = acquireLock(target); } catch (e) {
    if (e instanceof BusyError) return errorReceipt(e);
    throw e;
  }
  const runEngine0 = ENGINES.includes(engine) ? engine : (/godot/i.test(brief || '') ? 'godot' : (/cocos|creator\s*3/i.test(brief || '') ? 'cocos' : 'html'));
  const run = new Run({ dir: target, command: 'forge', engine: runEngine0, argv: process.argv.slice(2) });
  const receipt = receiptBase(run, 'forge');
  try {
    let plan, content, spec = null;
    if (specPath) {
      const loaded = loadSpec(path.resolve(specPath));
      const v = validateSpec(loaded);
      if (!v.ok) {
        run.finish('fail', { error: { code: 'E_SPEC_INVALID', message: '规格校验失败', issues: v.errors } });
        fs.writeFileSync(path.join(run.root, 'receipt.json'), JSON.stringify({ ...receipt, ok: false, error: { code: 'E_SPEC_INVALID', message: '规格校验失败', issues: v.errors }, delivery: deliveryOf('fail', v.errors) }, null, 2));
        return { ...receipt, ok: false, error: { code: 'E_SPEC_INVALID', message: '规格校验失败', issues: v.errors }, delivery: deliveryOf('fail', v.errors) };
      }
      spec = loaded;
      plan = planFromSpec(spec, { genre, theme, levels, title, seed, engine, runtime, orientation });
      receipt.spec = { gameId: spec.gameId, schemaVersion: spec.schemaVersion, path: path.relative(target, path.resolve(specPath)) || specPath };
    } else {
      plan = planGame(brief, { genre, theme, levels, title, seed, engine, runtime, orientation });
    }
    run.engine = plan.engine;
    receipt.engine = plan.engine; receipt.runtime = plan.runtime;

    const builders = await loadGenreBuilders();
    const builder = builders[plan.genre];
    if (!builder || typeof builder.buildContent !== 'function') {
      const err = { code: 'E_GENRE', message: `玩法基因「${plan.genre}」的内容生成器尚未安装；可用基因：${Object.keys(builders).filter((k) => builders[k]).join(', ')}` };
      run.finish('fail', { error: err });
      return { ...receipt, ok: false, error: err, delivery: deliveryOf('fail', [err]) };
    }

    const native = (plan.engine === 'cocos' && plan.runtime === 'cocos-native') || plan.engine === 'godot';
    if (plan.meta && plan.meta.htmlOnly && plan.engine !== 'html') {
      const err = { code: 'E_ENGINE_GENRE', message: `「${plan.meta.name}」是 v2.5 的${plan.dimension === '3d' ? ' WebGL 3D ' : '新 2D '}基因，目前只支持 HTML5 直接开发（推荐 · engine=html）。Cocos / Godot 的原生适配还在路线图中：请改用 engine=html；如果你要的是原生工程，请选 merge / hook 基因（Godot 4.8 / Cocos 3.8 支持）。` };
      run.finish('fail', { error: err });
      receipt.ok = false; receipt.error = err; receipt.delivery = deliveryOf('fail', [err]);
      return { ...receipt, ...err, delivery: receipt.delivery };
    }
    if (plan.engine === 'godot' && !GODOT_SUPPORTED_GENRES.includes(plan.genre)) {
      const err = { code: 'E_ENGINE_GENRE', message: `Godot 4.8 原生运行时当前支持 ${GODOT_SUPPORTED_GENRES.join(' / ')}（实际基因：${plan.genre}）。请选择 engine=html 先做 JS 原型（推荐），或 engine=cocos；Godot 支持正在扩展。` };
      run.finish('fail', { error: err });
      receipt.ok = false; receipt.error = err; receipt.delivery = deliveryOf('fail', [err]);
      return { ...receipt, ...err, delivery: receipt.delivery };
    }
    content = native
      ? buildNativeContent({ plan, spec, genre: plan.genre })
      : buildContent(plan, builder, spec ? specToContentOverride(spec, plan) : {});
    Object.assign(receipt, {
      ok: true, dir: target, title: content.title, genre: plan.genre, genreName: plan.meta.name,
      theme: plan.theme.id, themeName: plan.theme.name, levels: content.levels.length,
      orientation: content.orientation, seed: plan.seed, plan: plan.reason,
    });

    if (plan.engine === 'cocos') {
      let written;
      if (native) written = writeNativeProject({ dir: target, content, plan, ruleId: plan.genre, spec });
      else { written = writeCocosProject({ dir: target, content, plan, ruleId: plan.genre }); fs.mkdirSync(path.join(target, 'delivery'), { recursive: true }); }
      syncCocosTools(target);
      receipt.creator = '3.8.8';
      receipt.runtime = native ? 'cocos-native' : 'cocos-bridge';
      receipt.designResolution = { width: written.W, height: written.H };
      receipt.webBuild = 'build/web-mobile/index.html';
      receipt.files = countFiles(target);

      if (spec) { receipt.specArtifacts = writeSpecArtifacts(target, spec); }
      // 边界契约：让人和 Agent 都清楚哪些能改、哪些会被覆盖
      receipt.contract = writeAgentContract(target, { content, spec, runtime: native ? 'cocos-native' : 'cocos-bridge', engine: 'cocos', runId: run.id });

      let cocosReport = null;
      if (check) {
        const report = await checkCocos(target, { run, build: true, browser, level: Math.min(3, content.levels.length) });
        cocosReport = report;
        receipt.checks = summarizeChecks(report);
        receipt.delivery = report.delivery;
        receipt.ok = report.ok;
        if (fs.existsSync(reportPathOf(run))) fs.copyFileSync(reportPathOf(run), path.join(target, 'cocos-check.json'));
        report.stats = { ...(report.stats || {}) };
        fs.writeFileSync(path.join(target, 'cocos-check.json'), JSON.stringify(report, null, 2) + '\n');
      } else {
        const built = await buildCocos(target, { run });
        receipt.build = { ok: built.ok, code: built.code, ms: built.ms, creatorCodes: built.creatorCodes, log: run.rel(built.logPath), completeness: { complete: built.completeness.complete, missing: built.completeness.missing } };
        if (built.ok) receipt.build.published = publishCocosBuild(run, built);
        receipt.delivery = built.ok ? deliveryOf('incomplete', [], ['browser', 'sim']) : deliveryOf('fail', [{ code: 'E_BUILD', message: 'Cocos 构建失败' }]);
        receipt.ok = built.ok;
      }
      if (spec) receipt.traceability = writeTraceabilityEvidence(target, spec, cocosReport, run.id);
      receipt.production = writeStudio(target, content, plan, 'cocos', receipt.checks, run);
      writeManifest(target, buildManifest(target, { spec, runId: run.id }));
      receipt.manifest = { file: 'delivery/generation-manifest.json' };
      return finishForge(run, receipt, receipt.ok, [], receipt.delivery);
    }

    if (plan.engine === 'godot') {
      // ---------- Godot 4.8 原生工程（GDScript） ----------
      const written = writeGodotProject({ dir: target, content, plan, spec, runId: run.id });
      receipt.runtime = 'godot-gdscript';
      receipt.godot = '4.8';
      receipt.designResolution = { width: written.W, height: written.H };
      receipt.files = countFiles(target);
      if (spec) receipt.specArtifacts = writeSpecArtifacts(target, spec);
      receipt.contract = writeAgentContract(target, { content, spec, runtime: 'godot-gdscript', engine: 'godot', runId: run.id });

      let godotReport = null;
      if (check) {
        const report = await checkGodot(target, { run, browser });
        godotReport = report;
        receipt.checks = summarizeChecks(report);
        receipt.delivery = report.delivery;
        receipt.ok = report.ok;
        fs.writeFileSync(path.join(target, 'godot-check.json'), JSON.stringify(report, null, 2) + '\n');
      } else {
        const built = await buildGodot(target, { run });
        receipt.build = { ok: built.ok, code: built.code, ms: built.ms, godot: built.godot || null, log: built.logPath ? run.rel(built.logPath) : null, web: built.web ? { ok: built.web.ok, ms: built.web.ms, files: built.web.files, bytes: built.web.bytes, outDir: 'build/web', envMissing: built.web.envMissing || null } : null };
        receipt.delivery = built.ok ? deliveryOf('incomplete', [], ['check']) : deliveryOf('fail', [{ code: 'E_BUILD', message: built.envMissing ? '未找到 Godot 4.8（' + built.envMissing + '）' : 'Godot 工程加载校验失败' }]);
        receipt.ok = built.ok;
      }
      if (spec) receipt.traceability = writeTraceabilityEvidence(target, spec, godotReport, run.id);
      receipt.production = writeStudio(target, content, plan, 'godot', receipt.checks, run);
      writeManifest(target, buildManifest(target, { spec, runId: run.id }));
      receipt.manifest = { file: 'delivery/generation-manifest.json' };
      return finishForge(run, receipt, receipt.ok, receipt.delivery.failures || [], receipt.delivery);
    }

    /* ---------------- HTML5 ---------------- */
    const written = writeProject({ dir: target, content, plan, ruleId: plan.genre });
    receipt.files = countFiles(target);
    receipt.singleFile = null;
    if (spec) receipt.specArtifacts = writeSpecArtifacts(target, spec);

    if (check) {
      const stagedReport = path.join(run.root, 'check-report.json');
      const stagedDist = path.join(run.staging, 'dist');
      const args = ['--project', target, '--run-id', run.id, '--out', stagedDist, '--json', stagedReport];
      if (!browser) args.push('--no-browser');
      const chk = await runProcess(process.execPath, [path.join(ENGINE_DIR(), 'tools', 'check.mjs'), ...args], { cwd: target, timeout: 600000, logFile: path.join(run.logDir, 'check.log') });
      let report = null;
      try { report = JSON.parse(fs.readFileSync(stagedReport, 'utf8')); } catch (e) { report = null; }
      if (!report) {
        const err = { code: 'E_CHECK_NO_REPORT', message: '本次自检没有产出报告（exit ' + chk.code + '）：' + ((chk.stderr || chk.stdout) || '').slice(-800) };
        receipt.ok = false; receipt.error = err;
        receipt.delivery = deliveryOf('fail', [err]);
        return finishForge(run, receipt, false, [err], receipt.delivery);
      }
      receipt.checks = summarizeChecks(report);
      receipt.delivery = report.delivery;
      receipt.ok = report.ok;
      const built = report.stats && report.stats.singlefile && report.stats.singlefile.file
        ? { file: path.join(stagedDist, path.basename(report.stats.singlefile.file)), bytes: report.stats.singlefile.bytes }
        : null;
      if (report.delivery.status !== 'fail' && built && fs.existsSync(built.file)) {
        receipt.stats = { singlefile: report.stats.singlefile, sim: report.stats.sim && { wins: report.stats.sim.wins, total: report.stats.sim.total }, browser: report.stats.browser };
        receipt.singleFile = publishHtml(run, built, stagedReport).path;
        receipt.singleFileKB = report.stats.singlefile.kb;
      } else if (built) {
        receipt.singleFile = path.relative(target, built.file);
        receipt.singleFileKB = report.stats.singlefile.kb;
      }
      receipt.missingArtifacts = report.delivery.missing;
    } else {
      const stagedDist = path.join(run.staging, 'dist');
      const b = await runProcess(process.execPath, [path.join(ENGINE_DIR(), 'tools', 'build-single.mjs'), '--project', target, '--out', stagedDist, '--json'], { cwd: target, timeout: 180000, logFile: path.join(run.logDir, 'build.log') });
      let parsed = null;
      try { parsed = JSON.parse((b.stdout.match(/\{[\s\S]*\}\s*$/) || [''])[0]); } catch (e) { parsed = null; }
      if (!parsed || !parsed.ok) {
        const err = { code: 'E_BUILD', message: '单文件构建失败：' + ((b.stderr || b.stdout) || '').slice(-900) };
        receipt.ok = false; receipt.error = err; receipt.delivery = deliveryOf('fail', [err]);
        return finishForge(run, receipt, false, [err], receipt.delivery);
      }
      const published = run.publish([{ from: parsed.file, to: path.join(target, 'dist', path.basename(parsed.file)), type: 'file' }]);
      receipt.singleFile = published[0].path;
      receipt.singleFileKB = parsed.kb;
      receipt.build = { ok: true, file: parsed.file, kb: parsed.kb, bytes: parsed.bytes };
      receipt.delivery = deliveryOf('incomplete', [], ['check']);
    }
    receipt.production = writeStudio(target, content, plan, 'html', receipt.checks, run);
    receipt.contract = writeAgentContract(target, { content, spec, runtime: 'html', engine: 'html', runId: run.id });
    writeManifest(target, buildManifest(target, { spec, runId: run.id }));
    receipt.manifest = { file: 'delivery/generation-manifest.json' };
    return finishForge(run, receipt, receipt.ok, receipt.delivery.failures || [], receipt.delivery);
  } catch (e) {
    const rec = errorReceipt(e, { engine: run.engine, runId: run.id, runDir: run.rel(run.root), startedAt: run.startedAt });
    run.finish('fail', rec);
    return { ...receipt, ...rec };
  } finally {
    try { lock && lock.release(); } catch (e) { /* ignore */ }
  }
}

function ENGINE_DIR() { return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); }
function reportPathOf(run) { return path.join(run.root, 'cocos-check.json'); }

function sourcesTextOf(sources) {
  if (!sources || !sources.items) return '';
  return sources.items.map((it) => (it.extraction && it.extraction.blocks ? it.extraction.blocks.map((b) => b.text).join('\n') : '')).join('\n');
}

/** HTML 档从规格生成时的内容覆盖（原生档走 buildNativeContent，不需要这里） */
function specToContentOverride(spec, plan) {
  return {};
}

function finishForge(run, receipt, ok, failures, delivery) {
  receipt.delivery = delivery || deliveryOf('incomplete');
  receipt.runId = run.id;
  receipt.runDir = run.rel(run.root);
  receipt.replaced = run.replaced;
  const status = ok ? (receipt.delivery.status === 'incomplete' ? 'incomplete' : 'pass') : 'fail';
  const record = run.finish(status, {
    receipt: { ok: receipt.ok, engine: receipt.engine, title: receipt.title, delivery: receipt.delivery, singleFile: receipt.singleFile, checks: receipt.checks && receipt.checks.checks },
    failures: failures || [],
  });
  receipt.run = { id: record.runId, dir: record.dir, root: receipt.runDir, status: record.status, startedAt: run.startedAt, endedAt: record.endedAt };
  try { fs.writeFileSync(path.join(run.root, 'receipt.json'), JSON.stringify(receipt, null, 2) + '\n'); } catch (e) { /* ignore */ }
  return receipt;
}

function writeTraceabilityEvidence(target, spec, report, runId) {
  try {
    if (!spec) return null;
    const checkByName = Object.fromEntries(((report && report.checks) || []).map((c) => [c.name, c]));
    const kindToCheck = { sim: 'sim', browser: 'browser', build: 'build', spec: 'data', perf: 'browser', manual: 'manual' };
    const evidence = {};
    for (const t of spec.tests || []) {
      const cn = kindToCheck[t.kind] || 'browser';
      const c = checkByName[cn] || (cn === 'browser' && (checkByName['runtime-sim'] || checkByName['flow']));
      evidence[t.id] = c ? { status: c.status, check: c.name, runId, evidence: c.msg || 'measured' } : { status: 'unevaluated', check: null, runId };
    }
    const doc = buildTraceability(spec, { runId, evidence });
    doc.evidenceSummary = { delivery: report && report.delivery, checks: ((report && report.checks) || []).map((c) => ({ name: c.name, status: c.status })) };
    fs.writeFileSync(path.join(target, 'design', 'traceability.json'), JSON.stringify(doc, null, 2) + '\n');
    return { file: 'design/traceability.json', rows: doc.rows.length, mapped: Object.values(evidence).filter((e) => e.status === 'pass').length };
  } catch (e) { return { error: String(e && e.message || e) }; }
}

function writeStudio(target, content, plan, engine, checks, run) {
  try {
    const r = writeProduction({ dir: target, content, plan, engine, checks, runId: run && run.id });
    return { dir: r.dir, files: r.files.length, gates: r.quality.gates.map((g) => ({ id: g.id, name: g.name, status: g.status })) };
  } catch (e) {
    return { error: String(e && e.message || e) };
  }
}

function countFiles(root) {
  let n = 0;
  const walk = (d) => {
    for (const f of fs.readdirSync(d)) {
      if (['node_modules', 'library', 'temp', 'build', 'local', 'profiles', 'dist', 'shots', 'delivery'].includes(f)) continue;
      const abs = path.join(d, f);
      if (fs.statSync(abs).isDirectory()) walk(abs);
      else n++;
    }
  };
  walk(root);
  return n;
}

export function projectEngine(dir) {
  try {
    const g = JSON.parse(fs.readFileSync(path.join(dir, 'game.json'), 'utf8'));
    return g.engine || 'html';
  } catch (e) { return 'html'; }
}
export function projectRuntime(dir) {
  try {
    const g = JSON.parse(fs.readFileSync(path.join(dir, 'game.json'), 'utf8'));
    return g.runtime || (g.engine === 'cocos' ? 'cocos-bridge' : null);
  } catch (e) { return null; }
}

/* ------------------------------------------------------------------ build */
export async function rebuild(dir) {
  const target = path.resolve(dir);
  if (!isDir(target)) return errorReceipt(Object.assign(new Error('目录不存在：' + target), { code: 'E_NO_DIR' }));
  let lock;
  try { lock = acquireLock(target); } catch (e) { return errorReceipt(e); }
  const engine = projectEngine(target);
  const run = new Run({ dir: target, command: 'build', engine });
  try {
    if (engine === 'cocos') {
      syncCocosTools(target);
      const built = await buildCocos(target, { run });
      const published = built.ok ? publishCocosBuild(run, built) : null;
      const delivery = built.ok ? deliveryOf('incomplete', [], ['check']) : deliveryOf('fail', [{ code: 'E_BUILD', message: 'Cocos 构建失败', log: run.rel(built.logPath) }]);
      const rec = run.finish(built.ok ? 'incomplete' : 'fail', { build: { ok: built.ok, code: built.code, creatorCodes: built.creatorCodes, log: run.rel(built.logPath) } });
      return {
        ok: built.ok, engine: 'cocos', runId: run.id, runDir: run.rel(run.root), delivery,
        build: { ok: built.ok, code: built.code, ms: built.ms, creatorCodes: built.creatorCodes, published, log: run.rel(built.logPath), completeness: { complete: built.completeness.complete, missing: built.completeness.missing } },
        replaced: run.replaced, error: built.ok ? null : { code: 'E_BUILD', message: 'Cocos 构建失败（本次运行失败；旧产物业已归档，可在 delivery/archive 回退）' },
        run: { id: rec.runId, status: rec.status },
      };
    }
    if (engine === 'godot') {
      const built = await buildGodot(target, { run });
      const delivery = built.ok ? deliveryOf('incomplete', [], ['check']) : deliveryOf('fail', [{ code: built.envMissing ? 'E_ENV' : 'E_BUILD', message: built.envMissing ? '未找到 Godot 4.8（' + built.envMissing + '）' : 'Godot headless 加载校验失败' }]);
      const rec = run.finish(built.ok ? 'incomplete' : 'fail', { build: { ok: built.ok, code: built.code, ms: built.ms, godot: built.godot || null } });
      return {
        ok: built.ok, engine: 'godot', runId: run.id, runDir: run.rel(run.root), delivery,
        build: { ok: built.ok, code: built.code, ms: built.ms, godot: built.godot || null, log: built.logPath ? run.rel(built.logPath) : null, web: built.web ? { ok: built.web.ok, ms: built.web.ms, files: built.web.files, bytes: built.web.bytes, outDir: 'build/web', envMissing: built.web.envMissing || null } : null, note: 'Godot 工程免构建；此步骤为 headless 加载校验 + Web 导出（build/web，供工作台预览）' },
        replaced: run.replaced, error: built.ok ? null : { code: 'E_BUILD', message: 'Godot 工程加载校验失败（详见 build.log）' },
        run: { id: rec.runId, status: rec.status },
      };
    }
    const stagedDist = path.join(run.staging, 'dist');
    const b = await runProcess(process.execPath, [path.join(ENGINE_DIR(), 'tools', 'build-single.mjs'), '--project', target, '--out', stagedDist, '--json'], { cwd: target, timeout: 180000, logFile: path.join(run.logDir, 'build.log') });
    let parsed = null;
    try { parsed = JSON.parse((b.stdout.match(/\{[\s\S]*\}\s*$/) || [''])[0]); } catch (e) { parsed = null; }
    if (!parsed || !parsed.ok) {
      const rec = run.finish('fail', { error: { code: 'E_BUILD', message: '单文件构建失败' }, log: run.rel(b.logFile || '') });
      return { ok: false, engine: 'html', runId: run.id, runDir: run.rel(run.root), delivery: deliveryOf('fail', [{ code: 'E_BUILD', message: '单文件构建失败' }]), error: { code: 'E_BUILD', message: '单文件构建失败：' + ((b.stderr || b.stdout) || '').slice(-900) }, log: run.rel(b.logFile || '') };
    }
    const published = run.publish([{ from: parsed.file, to: path.join(target, 'dist', path.basename(parsed.file)), type: 'file' }]);
    const rec = run.finish('incomplete', { build: { ok: true, file: parsed.file, kb: parsed.kb } });
    return {
      ok: true, engine: 'html', runId: run.id, runDir: run.rel(run.root),
      delivery: deliveryOf('incomplete', [], ['check']),
      build: { ok: true, file: published[0].path, kb: parsed.kb, bytes: parsed.bytes, sha256: parsed.sha256 },
      replaced: run.replaced, run: { id: rec.runId, status: rec.status },
    };
  } catch (e) {
    return { ...errorReceipt(e), runId: run.id, runDir: run.rel(run.root) };
  } finally {
    try { lock && lock.release(); } catch (e) { /* ignore */ }
  }
}

/* ------------------------------------------------------------------ check */
export async function checkProject(dir, { browser = true } = {}) {
  const target = path.resolve(dir);
  if (!isDir(target)) return errorReceipt(Object.assign(new Error('目录不存在：' + target), { code: 'E_NO_DIR' }));
  let lock;
  try { lock = acquireLock(target); } catch (e) { return errorReceipt(e); }
  const engine = projectEngine(target);
  const runtime = projectRuntime(target);
  const run = new Run({ dir: target, command: 'check', engine });
  try {
    let report = null;
    if (engine === 'cocos') {
      syncCocosTools(target);
      report = await checkCocos(target, { run, build: true, browser });
      const out = path.join(run.root, 'cocos-check.json');
      fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n');
      // 发布本次报告（旧报告归档）
      run.publish([{ from: out, to: path.join(target, 'cocos-check.json'), type: 'file' }]);
    } else if (engine === 'godot') {
      report = await checkGodot(target, { run, browser });
      const out = path.join(run.root, 'godot-check.json');
      fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n');
      if (report.delivery.status !== 'fail') run.publish([{ from: out, to: path.join(target, 'godot-check.json'), type: 'file' }]);
      else fs.copyFileSync(out, path.join(target, 'godot-check.json'));
    } else {
      const stagedReport = path.join(run.root, 'check-report.json');
      const stagedDist = path.join(run.staging, 'dist');
      const args = ['--project', target, '--run-id', run.id, '--out', stagedDist, '--json', stagedReport];
      if (!browser) args.push('--no-browser');
      const chk = await runProcess(process.execPath, [path.join(ENGINE_DIR(), 'tools', 'check.mjs'), ...args], { cwd: target, timeout: 600000, logFile: path.join(run.logDir, 'check.log') });
      try { report = JSON.parse(fs.readFileSync(stagedReport, 'utf8')); } catch (e) { report = null; }
      if (!report) {
        const rec = run.finish('fail', { error: { code: 'E_CHECK_NO_REPORT', message: '自检没有产出报告（exit ' + chk.code + '）' } });
        return { ...errorReceipt({ code: 'E_CHECK_NO_REPORT', message: '自检没有产出报告（exit ' + chk.code + '）：' + ((chk.stderr || chk.stdout) || '').slice(-800) }), runId: run.id, runDir: run.rel(run.root), run: { id: rec.runId, status: rec.status } };
      }
      if (report.delivery.status !== 'fail') {
        const sf = report.stats && report.stats.singlefile;
        if (sf && sf.file) {
          const staged = path.join(stagedDist, path.basename(sf.file));
          if (fs.existsSync(staged)) run.publish([{ from: staged, to: path.join(target, 'dist', path.basename(sf.file)), type: 'file' }]);
          const shots = path.join(path.dirname(stagedReport), 'shots');
          if (isDir(shots)) {
            for (const f of fs.readdirSync(shots)) { fs.copyFileSync(path.join(shots, f), path.join(target, 'shots', f)); }
          }
        }
        run.publish([{ from: stagedReport, to: path.join(target, 'check-report.json'), type: 'file' }]);
        // 报告里记录本次发布路径
        try {
          const published = JSON.parse(fs.readFileSync(path.join(target, 'check-report.json'), 'utf8'));
          published.evidence = { runId: run.id, runDir: run.rel(run.root), publishedAt: new Date().toISOString() };
          fs.writeFileSync(path.join(target, 'check-report.json'), JSON.stringify(published, null, 2) + '\n');
          report = published;
        } catch (e) { /* ignore */ }
      }
    }
    // 有规格时把本次运行证据写回 traceability（需求 → 来源 → 测试 → 证据）
    let traceability = null;
    try {
      const specFile = path.join(target, 'design', 'game-spec.json');
      if (fs.existsSync(specFile) && report) {
        const spec = JSON.parse(fs.readFileSync(specFile, 'utf8'));
        const checkByName = Object.fromEntries((report.checks || []).map((c) => [c.name, c]));
        const kindToCheck = { sim: 'sim', browser: 'browser', build: 'build', spec: 'data', perf: 'browser', manual: 'manual' };
        const evidence = {};
        for (const t of spec.tests || []) {
          const cn = kindToCheck[t.kind] || 'browser';
          const c = checkByName[cn] || (cn === 'browser' && checkByName['runtime-sim']);
          evidence[t.id] = c ? { status: c.status, check: c.name, runId: run.id, evidence: c.msg || (c.info ? 'measured' : null) } : { status: 'unevaluated', check: null, runId: run.id };
        }
        const doc = buildTraceability(spec, { runId: run.id, evidence });
        doc.evidenceSummary = { delivery: report.delivery, checks: (report.checks || []).map((c) => ({ name: c.name, status: c.status })) };
        fs.writeFileSync(path.join(target, 'design', 'traceability.json'), JSON.stringify(doc, null, 2) + '\n');
        traceability = { file: 'design/traceability.json', rows: doc.rows.length, mapped: Object.values(evidence).filter((e) => e.status === 'pass').length };
      }
    } catch (e) { traceability = { error: String(e && e.message || e) }; }

    // 只更新验收证据与自动门禁文件（不重写 18 份设计文档）
    let quality = null, acceptance = null;
    try {
      const { content } = await loadProjectContent(target);
      acceptance = writeAcceptanceEvidence({ dir: target, content, engine, runtime, checks: report, runId: run.id, runDir: run.rel(run.root) });
      quality = acceptance.quality;
    } catch (e) { acceptance = { error: String(e && e.message || e) }; }
    const status = report && report.delivery ? report.delivery.status : 'fail';
    const rec = run.finish(status === 'pass' ? 'pass' : status === 'incomplete' ? 'incomplete' : 'fail', { report: { ok: report && report.ok, delivery: report && report.delivery }, acceptance: acceptance && acceptance.files });
    return {
      ok: !!(report && report.ok), engine, runtime, runId: run.id, runDir: run.rel(run.root),
      delivery: (report && report.delivery) || deliveryOf('fail', [{ code: 'E_CHECK', message: '自检失败' }]),
      report, quality, acceptance, traceability, production: acceptance && acceptance.production || null,
      replaced: run.replaced, run: { id: rec.runId, status: rec.status },
      latest: readLatestRun(target),
    };
  } catch (e) {
    return { ...errorReceipt(e), runId: run.id, runDir: run.rel(run.root) };
  } finally {
    try { lock && lock.release(); } catch (e) { /* ignore */ }
  }
}

/* ------------------------------------------------------------------ update */
/**
 * 增量更新：用（可能修改过的）规格重新生成，只应用差异；用户手改保留、冲突输出候选。
 * - 默认从 <dir>/design/game-spec.json 读规格；可传 specPath 指向外部新规格
 * - preview=true 只出差异预览，不落盘
 * - check=true 更新后跑本次自检（构建 + 冒烟 + 逐关仿真）
 */
export async function updateProject({ dir, specPath = '', preview = false, check = true, browser = true }) {
  const target = path.resolve(dir);
  if (!isDir(target)) return errorReceipt(Object.assign(new Error('目录不存在：' + target), { code: 'E_NO_DIR' }));
  const runtime = projectRuntime(target);
  const engine = projectEngine(target);
  if (runtime !== 'cocos-native') {
    return errorReceipt(Object.assign(new Error('增量更新当前只支持 cocos-native 工程（实际：' + (runtime || engine) + '）'), { code: 'E_RUNTIME' }));
  }
  const specFile = specPath ? path.resolve(specPath) : path.join(target, 'design', 'game-spec.json');
  if (!fs.existsSync(specFile)) return errorReceipt(Object.assign(new Error('缺少规格文件：' + specFile), { code: 'E_NO_SPEC' }));
  const newSpec = loadSpec(specFile);
  const v = validateSpec(newSpec);
  if (!v.ok) return { ok: false, runId: null, delivery: deliveryOf('fail', v.errors), error: { code: 'E_SPEC_INVALID', message: '规格校验失败', issues: v.errors } };
  const prev = readManifest(target);
  if (!prev) return errorReceipt(Object.assign(new Error('工程没有 generation-manifest.json，无法增量更新；请先用 forge 生成一次'), { code: 'E_NO_MANIFEST' }));

  let lock;
  try { lock = acquireLock(target); } catch (e) { return errorReceipt(e); }
  const run = new Run({ dir: target, command: 'update', engine: 'cocos' });
  const receipt = receiptBase(run, 'update');
  try {
    const plan = planFromSpec(newSpec, {});
    run.engine = 'cocos';
    const content = buildNativeContent({ plan, spec: newSpec, genre: plan.genre });
    const stagedDir = path.join(run.staging, 'project');
    writeNativeProject({ dir: stagedDir, content, plan, ruleId: plan.genre, spec: newSpec });
    syncCocosTools(stagedDir);
    writeSpecArtifacts(stagedDir, newSpec);
    // design/ 是输入来源：整体以新规格为准
    const p = planUpdate({ dir: target, stagedDir, newSpec, runId: run.id });
    for (const e of p.entries) if (e.kind === 'managed-design') e.action = 'overwrite';
    const previewText = renderPlan(p);
    const previewFile = path.join(run.root, 'update-preview.md');
    fs.writeFileSync(previewFile, previewText);
    receipt.runId = run.id; receipt.runDir = run.rel(run.root);
    receipt.diff = { specChanged: p.specChanged, entries: p.entries.reduce((m, e) => ((m[e.action] = (m[e.action] || 0) + 1), m), {}), preview: run.rel(previewFile) };
    receipt.contentFields = p.mergedContent ? p.mergedContent.fields.map((f) => f.path) : [];
    receipt.conflicts = p.conflicts;
    if (preview) {
      const rec = run.finish('pass', { preview: receipt.diff });
      return { ...receipt, ok: true, preview: receipt.diff, previewText, conflicts: p.conflicts, delivery: deliveryOf('incomplete', [], ['check']), run: { id: rec.runId, status: rec.status } };
    }
    const applied = applyUpdate({ dir: target, stagedDir, plan: p, run });
    // 规格与追溯：用新规格直接刷新（追溯证据稍后由 check 回填）
    writeSpecArtifacts(target, newSpec);
    receipt.updated = applied.updated; receipt.added = applied.added; receipt.keptUser = applied.keptUser;
    receipt.candidates = applied.candidates; receipt.conflicts = applied.conflicts;
    receipt.manifest = applied.manifest;
    receipt.specHash = { before: prev.specHash, after: specHash(newSpec) };
    // 设计文档与门禁：整包刷新（含候选保护）
    receipt.production = writeStudio(target, content, plan, 'cocos', null, run);
    // 更新写操作已完成：先释放互斥锁，再做自检（自检自己会加锁）
    try { lock && lock.release(); } catch (e) { /* ignore */ }
    lock = null;
    if (check) {
      const chk = await checkProject(target, { browser });
      receipt.checks = chk.report ? summarizeChecks(chk.report) : null;
      receipt.delivery = chk.delivery;
      receipt.ok = chk.ok;
      receipt.checkRun = { runId: chk.runId, runDir: chk.runDir };
      const rec = run.finish(chk.delivery.status === 'fail' ? 'fail' : chk.delivery.status === 'incomplete' ? 'incomplete' : 'pass', { update: { updated: receipt.updated.length, conflicts: receipt.conflicts.length }, checkRun: chk.runId });
      return { ...receipt, run: { id: rec.runId, status: rec.status } };
    }
    const rec = run.finish('incomplete', { update: { updated: receipt.updated.length, conflicts: receipt.conflicts.length } });
    receipt.delivery = deliveryOf('incomplete', [], ['check']);
    receipt.ok = true;
    return { ...receipt, run: { id: rec.runId, status: rec.status } };
  } catch (e) {
    const rec = errorReceipt(e, { runId: run.id, runDir: run.rel(run.root) });
    run.finish('fail', rec);
    return { ...receipt, ...rec };
  } finally { try { lock && lock.release(); } catch (e) { /* ignore */ } }
}

/* ------------------------------------------------------------------ docs */
export async function docsProject(dir) {
  const target = path.resolve(dir);
  if (!isDir(target)) return errorReceipt(Object.assign(new Error('目录不存在：' + target), { code: 'E_NO_DIR' }));
  let lock;
  try { lock = acquireLock(target); } catch (e) { return errorReceipt(e); }
  const run = new Run({ dir: target, command: 'docs', engine: projectEngine(target) });
  try {
    const { content, engine } = await loadProjectContent(target);
    const runtime = projectRuntime(target);
    let checks = null;
    try { checks = JSON.parse(fs.readFileSync(path.join(target, engine === 'cocos' ? 'cocos-check.json' : engine === 'godot' ? 'godot-check.json' : 'check-report.json'), 'utf8')); } catch (e) { /* 还没跑过自检 */ }
    const r = writeProduction({ dir: target, content, plan: { reason: { engine, runtime } }, engine, checks, runId: run.id, detectManualEdits: true });
    const rec = run.finish('pass', { production: { files: r.files.length, preserved: r.preserved.length, candidates: r.candidates.length } });
    return {
      ok: true, dir: target, engine, runtime, runId: run.id, runDir: run.rel(run.root),
      delivery: deliveryOf('incomplete', [], checks ? [] : ['check']),
      production: { dir: r.dir, files: r.files.length, candidateDir: r.candidateDir, preserved: r.preserved, candidates: r.candidates },
      quality: { fingerprint: r.quality.fingerprint, gates: r.quality.gates, contrast: r.quality.contrast, lowContrast: r.quality.lowContrast },
      run: { id: rec.runId, status: rec.status },
    };
  } catch (e) {
    return { ...errorReceipt(e), runId: run.id, runDir: run.rel(run.root) };
  } finally {
    try { lock && lock.release(); } catch (e) { /* ignore */ }
  }
}

/* ------------------------------------------------------------------ 资料 / 规格 */
export async function importProjectSources({ dir, files = [], brief = '', notes = '' }) {
  const target = path.resolve(dir || '.');
  if (!files.length && !brief && !notes) return errorReceipt(Object.assign(new Error('没有可导入的资料：给 files / brief / notes'), { code: 'E_ARG' }));
  fs.mkdirSync(target, { recursive: true });
  let lock;
  try { lock = acquireLock(target); } catch (e) { return errorReceipt(e); }
  const run = new Run({ dir: target, command: 'import', engine: 'html' });
  try {
    const sources = importSources({ dir: target, files, brief, notes, runId: run.id });
    const rec = run.finish('pass', { sources: { file: 'design/sources.json', count: sources.items.length, files: sources.items.map((i) => ({ id: i.id, status: i.extraction.status })) } });
    return {
      ok: true, runId: run.id, runDir: run.rel(run.root), dir: target,
      sources: { file: 'design/sources.json', count: sources.items.length, items: sources.items.map((i) => ({ id: i.id, kind: i.kind, title: i.title, status: i.extraction.status, bytes: i.bytes, sha256: i.sha256, locators: i.extraction.locators })) },
      warnings: sources.warnings, delivery: deliveryOf('incomplete', [], ['spec']),
      run: { id: rec.runId, status: rec.status },
    };
  } catch (e) { return { ...errorReceipt(e), runId: run.id, runDir: run.rel(run.root) }; }
  finally { try { lock && lock.release(); } catch (e) { /* ignore */ } }
}

export async function buildSpec({ dir, brief = '', files = [], engine, runtime, orientation, levels, genre, theme, seed, title, fromSources = true }) {
  const target = path.resolve(dir || '.');
  fs.mkdirSync(target, { recursive: true });
  let lock;
  try { lock = acquireLock(target); } catch (e) { return errorReceipt(e); }
  const run = new Run({ dir: target, command: 'plan', engine: engine === 'cocos' ? 'cocos' : 'html' });
  try {
    let sources = null;
    if (fromSources) {
      const sf = path.join(target, 'design', 'sources.json');
      if (fs.existsSync(sf)) { try { sources = JSON.parse(fs.readFileSync(sf, 'utf8')); } catch (e) { sources = null; } }
    }
    if (!sources && (files.length || brief)) sources = importSources({ dir: target, files, brief, notes: '', runId: run.id });
    // 从资料正文推断方向/标题/玩法关键词（资料优先于默认值；显式参数仍然最高）
    const sourceText = sourcesTextOf(sources);
    const h1 = (sourceText.match(/^#\s+(.+)$/m) || [])[1];
    const planBrief = [brief || (sources && sources.brief) || '做一个塔防', sourceText.slice(0, 6000)].filter(Boolean).join('\n');
    const plan = planGame(planBrief, { genre, theme, levels, title: title || (h1 ? h1.trim() : undefined), seed, engine, runtime, orientation });
    const spec = buildSpecFromBrief({ plan, sources, brief: brief || (sources && sources.brief) || '' });
    const written = writeSpecArtifacts(target, spec, { alsoSpec: true });
    const validation = validateSpec(spec);
    const rec = run.finish(validation.ok ? 'pass' : 'fail', { spec: { gameId: spec.gameId, errors: validation.errors.length } });
    return {
      ok: validation.ok, runId: run.id, runDir: run.rel(run.root), dir: target, plan: plan.reason,
      spec: { gameId: spec.gameId, schemaVersion: spec.schemaVersion, title: spec.title, runtime: spec.runtime, orientation: spec.orientation, levels: spec.levels.table.length },
      validation, artifacts: written, delivery: deliveryOf(validation.ok ? 'incomplete' : 'fail', validation.errors, ['forge']),
      run: { id: rec.runId, status: rec.status },
    };
  } catch (e) { return { ...errorReceipt(e), runId: run.id, runDir: run.rel(run.root) }; }
  finally { try { lock && lock.release(); } catch (e) { /* ignore */ } }
}

export async function validateSpecFile(file) {
  if (!file) return errorReceipt(Object.assign(new Error('缺少 spec 路径'), { code: 'E_ARG' }));
  try {
    const spec = loadSpec(path.resolve(file));
    const v = validateSpec(spec);
    return { ok: v.ok, file: path.resolve(file), gameId: spec.gameId, schemaVersion: spec.schemaVersion, errors: v.errors, warnings: v.warnings, summary: v.summary, delivery: deliveryOf(v.ok ? 'incomplete' : 'fail', v.errors, v.ok ? ['forge'] : []) };
  } catch (e) { return errorReceipt(e); }
}

/* ------------------------------------------------------------------ 工具 */
export function listGenres() {
  return Object.values(GENRE_META).map((g) => ({
    id: g.id, name: g.name, orientation: g.orientation, defaultLevels: g.defaultLevels,
    summary: g.summary, keywords: g.tags, dimension: g.dimension || '2d', renderer: g.renderer || 'canvas2d',
    htmlOnly: !!g.htmlOnly, native: g.htmlOnly ? false : g.native !== false,
  }));
}

export function previewHtml(content) {
  return { html: renderHtml(content.theme, content.title, content.subtitle), css: renderCss(content.theme) };
}
