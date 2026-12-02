/* =========================================================================
 * cocos-check.mjs —— Cocos 工程交付自检：本次运行的 CLI 构建 + 无头 Chrome 冒烟
 *
 * M1 修正点：
 *  - 构建写到本次 run 的独立暂存目录（DSH_BUILD_OUT），成功后才发布到 build/web-mobile
 *  - 成功判定 = 本次进程的产物存在且完整；绝不因为「目录里已有旧产物」而通过
 *  - Creator 退出码逐次记录进日志；记录行为与 3.8.8 CLI 的已知特殊情况
 *  - 浏览器跳过 / 环境缺失 → unevaluated，交付状态 incomplete（不冒充通过）
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runProcess, sha256File } from './run.mjs';
import { analyzeVisual, summarizeVisual } from './visual.mjs';
import { auditProject } from './audit.mjs';

const ENGINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SMOKE_SRC = path.join(ENGINE, 'cocos', 'tools', 'cocos-smoke.mjs');
const BUILD_SH_SRC = path.join(ENGINE, 'cocos', 'tools', 'build-web.sh');

export const BUILD_FILES = ['index.html', 'index.js', 'application.js', 'src', 'assets', 'cocos-js', 'style.css'];

function readGame(dir) {
  try { return JSON.parse(fs.readFileSync(path.join(dir, 'game.json'), 'utf8')); } catch (e) { return {}; }
}

/** 校验一个构建目录是否完整（本次运行的暂存目录） */
export function inspectBuildDir(buildWebMobile) {
  const missing = BUILD_FILES.filter((f) => !fs.existsSync(path.join(buildWebMobile, f)));
  const files = [];
  const walk = (d, rel = '') => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const r = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) walk(path.join(d, e.name), r);
      else files.push({ path: r, bytes: fs.statSync(path.join(d, e.name)).size });
    }
  };
  let totalBytes = 0;
  if (!missing.length) { walk(buildWebMobile); totalBytes = files.reduce((s, f) => s + f.bytes, 0); }
  const indexHtml = path.join(buildWebMobile, 'index.html');
  return {
    complete: missing.length === 0 && totalBytes > 100 * 1024,
    missing, fileCount: files.length, totalBytes,
    indexSha256: fs.existsSync(indexHtml) ? sha256File(indexHtml) : null,
    files: files.slice(0, 40),
  };
}

/** 把工程内 tools/build-web.sh 与 smoke 更新为引擎模板版本（旧工程也能拿到新判定） */
export function syncCocosTools(dir) {
  const dstSh = path.join(dir, 'tools', 'build-web.sh');
  const dstSmoke = path.join(dir, 'tools', 'cocos-smoke.mjs');
  fs.mkdirSync(path.join(dir, 'tools'), { recursive: true });
  fs.writeFileSync(dstSh, fs.readFileSync(BUILD_SH_SRC, 'utf8'));
  fs.chmodSync(dstSh, 0o755);
  fs.writeFileSync(dstSmoke, fs.readFileSync(SMOKE_SRC, 'utf8'));
}

/**
 * 本次运行构建。run 必传（提供 runId / 暂存目录 / 日志）。
 * 返回 { ok, code, ms, stagingDir, creatorCodes, completeness, logPath, log }
 */
export async function buildCocos(dir, { run, timeout = 600000, build = true } = {}) {
  if (!run) throw new Error('buildCocos 需要本次 run 上下文（runId/暂存目录）');
  const outRoot = path.join(run.staging, 'build');
  const logPath = path.join(run.logDir, 'cocos-build.log');
  if (!fs.existsSync(path.join(dir, 'tools', 'build-web.sh'))) syncCocosTools(dir);
  const t0 = Date.now();
  const r = build === false
    ? { code: 0, stdout: '(build skipped)', stderr: '', ms: 0 }
    : await runProcess('bash', ['tools/build-web.sh'], { cwd: dir, env: { DSH_BUILD_OUT: outRoot }, timeout, logFile: logPath });
  const stagingDir = path.join(outRoot, 'web-mobile');
  const completeness = inspectBuildDir(stagingDir);
  const creatorCodes = [];
  for (const m of (r.stdout + r.stderr).matchAll(/COCOS_EXIT pass(\d+)=(-?\d+)/g)) creatorCodes.push({ pass: Number(m[1]), code: Number(m[2]) });
  const missingTool = /找不到 Cocos Creator/.test(r.stdout + r.stderr);
  const ok = completeness.complete && !r.spawnError && !missingTool;
  const log = ((r.stdout || '') + (r.stderr || '')).slice(-4000);
  return {
    ok, code: r.code, timedOut: !!r.timedOut, ms: Date.now() - t0, creatorCodes,
    stagingDir, completeness, logPath, log,
    envMissing: missingTool ? 'cocos-creator' : null,
    notes: creatorCodes.some((c) => c.code !== 0) ? 'Creator CLI 退出码非零，但本次产物完整（3.8.8 CLI 已知行为），以产物为准' : null,
  };
}

/** 把本次暂存构建发布到 build/web-mobile（旧的归档到 delivery/archive/<runId>/） */
export function publishCocosBuild(run, built) {
  if (!built || !built.ok) return null;
  const done = run.publish([{ from: built.stagingDir, to: path.join(run.dir, 'build', 'web-mobile'), type: 'dir' }]);
  return done[0];
}

/**
 * 完整自检。run 必传。
 * report: { ok, engine:'cocos', runId, checks[{name,status,info,msg}], failures, warnings,
 *           stats:{structure,build,browser}, browser:{status,diag}, delivery:{status,missing,failures} }
 */
export async function checkCocos(dir, { run, build = true, browser = true, level, simSeeds = 1 } = {}) {
  if (!run) throw new Error('checkCocos 需要本次 run 上下文');
  const report = {
    ok: false, engine: 'cocos', runtime: 'cocos', runId: run.id, project: path.resolve(dir),
    startedAt: new Date().toISOString(), endedAt: null,
    checks: [], failures: [], warnings: [], stats: {},
    browser: { status: 'unevaluated', attempted: false, diag: null },
    delivery: { status: 'incomplete', missing: [], failures: [] },
  };
  const record = (name, status, info, msg) => {
    report.checks.push({ name, status, ok: status === 'pass', info: info === undefined ? null : info, msg: msg || null });
    if (status === 'fail') { report.ok = false; report.failures.push({ name, msg: msg || name + ' 未通过' }); }
    if (status === 'unevaluated' && !report.delivery.missing.includes(name)) report.delivery.missing.push(name);
  };
  const warn = (name, msg) => report.warnings.push({ name, msg });
  const game = readGame(dir);

  // 1) 结构
  const native = (game.runtime || 'cocos-bridge') === 'cocos-native';
  const need = ['package.json', 'assets/scenes/Main.scene', 'tools/build-web.sh', 'tools/cocos-smoke.mjs'];
  if (native) {
    need.push('assets/scripts/app/GameApp.ts', 'assets/scripts/app/RuleBridge.ts');
    if (game.scene) need.push(game.scene);
  } else {
    need.push('assets/scripts/GameRoot.ts', 'assets/scripts/CanvasSurface.ts', 'assets/scripts/game/content.ts');
  }
  const missingFiles = need.filter((f) => !fs.existsSync(path.join(dir, f)));
  let pkg = {};
  try { pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')); } catch (e) { missingFiles.push('package.json(无法解析)'); }
  if (pkg.creator && !/^3\.8\./.test(String(pkg.creator.version || ''))) warn('creator-version', 'Cocos Creator 版本不是 3.8.x：' + JSON.stringify(pkg.creator));
  if (missingFiles.length) record('structure', 'fail', { missing: missingFiles }, '缺少文件：' + missingFiles.join(', '));
  else {
    report.stats.structure = { creator: pkg.creator && pkg.creator.version, runtime: native ? 'cocos-native' : 'cocos-bridge', levels: game.levels, scene: game.scene || 'assets/scenes/Main.scene' };
    record('structure', 'pass', report.stats.structure);
  }

  // 2) 原生工程的规则层逐关仿真（Node 直接跑同一份规则源码，G17/G18 的逐关证据）
  if (native) {
    const simReport = path.join(run.root, 'native-sim.json');
    const r = await runProcess(process.execPath, [path.join(ENGINE, 'tools', 'native-sim.mjs'), '--project', dir, '--seeds', String(simSeeds || 1), '--json', simReport], { cwd: dir, timeout: 300000, logFile: path.join(run.logDir, 'native-sim.log') });
    let sim = null;
    try { sim = JSON.parse(fs.readFileSync(simReport, 'utf8')); } catch (e) { sim = null; }
    if (!sim) {
      record('sim', 'fail', { exitCode: r.code, log: run.rel(path.join(run.logDir, 'native-sim.log')) }, '规则层逐关仿真没有产出结果（exit ' + r.code + '）');
    } else {
      report.stats.sim = {
        wins: sim.wins, total: sim.total, seeds: sim.seeds, idleWins: sim.idleWins, idleTotal: sim.idleTotal,
        levels: (sim.rows || []).map((x) => ({ id: x.id, seed: x.seed, status: x.status, seconds: x.seconds, score: x.result && x.result.score ? x.result.score : 0 })),
        idle: sim.idle || [], source: 'rules-node',
      };
      const bad = (sim.rows || []).filter((x) => x.status !== 'won').map((x) => '#' + x.id);
      if (!sim.ok || bad.length) record('sim', 'fail', report.stats.sim, `逐关仿真未全通关（${bad.slice(0, 8).join(',')}）`);
      else record('sim', 'pass', report.stats.sim);
      if (sim.idleWins > 0) warn('sim-idle', `不操作也能通关 ${sim.idleWins}/${sim.idleTotal} 关，难度可能偏低`);
    }
  }

  // 3) 本次运行构建
  const built = await buildCocos(dir, { run, build });
  report.stats.build = { ok: built.ok, ms: built.ms, creatorCodes: built.creatorCodes, files: built.completeness.fileCount, bytes: built.completeness.totalBytes, indexSha256: built.completeness.indexSha256, notes: built.notes, envMissing: built.envMissing };
  report.build = { logPath: run.rel(built.logPath), code: built.code, timedOut: built.timedOut };
  if (!built.ok) {
    const why = built.envMissing ? '缺少 Cocos Creator（' + built.envMissing + '）' : (built.completeness.missing.length ? '本次构建产物不完整，缺少：' + built.completeness.missing.join(', ') : '构建进程失败');
    record('build', built.envMissing ? 'unevaluated' : 'fail', report.stats.build, why + '（本次运行，未采用旧产物）');
    if (built.envMissing) report.browser.status = 'unevaluated';
    else { report.endedAt = new Date().toISOString(); finalize(report); return report; }
  } else record('build', 'pass', report.stats.build);

  // 4) 无头浏览器冒烟（针对本次暂存产物）
  if (!built.ok) {
    record('browser', 'unevaluated', null, '构建未成功，浏览器冒烟未执行');
  } else if (!browser) {
    record('browser', 'unevaluated', null, '本次显式跳过浏览器冒烟（--no-browser），交付状态为未完成');
  } else {
    const lv = level || Math.min(3, Math.max(1, game.levels || 3));
    const portrait = (game.orientation || 'landscape') === 'portrait';
    const vw = portrait ? 390 : 1280, vh = portrait ? 844 : 720;
    const shotsDir = path.join(run.evidenceDir, 'shots');
    const smokeReport = path.join(run.root, 'cocos-smoke.json');
    const pageRel = path.relative(dir, path.join(built.stagingDir, 'index.html')).split(path.sep).join('/');
    if (!fs.existsSync(path.join(dir, 'tools', 'cocos-smoke.mjs'))) syncCocosTools(dir);
    const extra = native ? ['--simall', '--flow', '--visual'] : [];
    const r = await runProcess(process.execPath, [path.join(dir, 'tools/cocos-smoke.mjs'), '--project', dir, '--buildDir', built.stagingDir, '--pageRel', pageRel, '--level', String(lv), '--w', String(vw), '--h', String(vh), '--out', shotsDir, '--json', smokeReport, ...extra], { cwd: dir, timeout: 240000, logFile: path.join(run.logDir, 'cocos-smoke.log') });
    let smoke = null;
    try { smoke = JSON.parse(fs.readFileSync(smokeReport, 'utf8')); } catch (e) { smoke = null; }
    report.browser.attempted = true;
    report.stats.browser = smoke || { exitCode: r.code, log: ((r.stdout || '') + (r.stderr || '')).slice(-1500) };
    if (!smoke) {
      report.browser.status = 'fail';
      record('browser', 'fail', report.stats.browser, '冒烟没有产出报告（exit ' + r.code + '）：' + ((r.stderr || r.stdout) || '').slice(-900));
    } else if (smoke.envMissing) {
      report.browser.status = 'unevaluated';
      record('browser', 'unevaluated', { envMissing: smoke.envMissing }, '浏览器环境缺失（' + smoke.envMissing + '），冒烟未执行');
    } else if (!smoke.ok) {
      report.browser.status = 'fail';
      record('browser', 'fail', { errors: (smoke.errors || []).slice(0, 8), warnings: (smoke.warnings || []).slice(0, 4) }, (smoke.errors || []).slice(0, 4).join('；') || '浏览器冒烟失败');
    } else {
      report.browser.status = 'pass';
      report.browser.diag = { boot: smoke.boot, play: smoke.play, result: smoke.result, viewport: smoke.viewport, shots: smoke.shots };
    if (smoke.simAll && smoke.simAll.rows) {
      report.stats.runtimeSim = smoke.simAll;
      const bad = smoke.simAll.rows.filter((x) => x.status !== 'won');
      if (smoke.simAll.rows.length !== (game.levels || smoke.simAll.rows.length)) warn('runtime-sim', `运行时逐关仿真只覆盖 ${smoke.simAll.rows.length}/${game.levels} 关`);
      if (bad.length) record('runtime-sim', 'fail', smoke.simAll, '运行时逐关仿真未全通关：' + bad.map((x) => '#' + x.id).join(','));
      else record('runtime-sim', 'pass', { wins: smoke.simAll.wins, total: smoke.simAll.total, idleWins: smoke.simAll.idleWins });
    }
      record('browser', 'pass', { boot: smoke.boot && smoke.boot.scene, play: smoke.play && { scene: smoke.play.scene, fps: smoke.play.fps, minButtonH: smoke.play.minButtonH }, result: smoke.result && smoke.result.scene, viewport: smoke.viewport, shots: Object.keys(smoke.shots || {}) });
    }
    for (const w of (smoke.warnings || []).slice(0, 6)) warn('browser', w);
    if (smoke.flow) {
      report.stats.flow = { steps: smoke.flow.length, passed: smoke.flow.filter((x) => x.ok).length };
      const bad = smoke.flow.filter((x) => !x.ok);
      if (bad.length) record('flow', 'fail', report.stats.flow, '玩家流程失败：' + bad.map((x) => x.id + '(' + x.error + ')').join('; '));
      else record('flow', 'pass', { steps: smoke.flow.length, ids: smoke.flow.map((x) => x.id) });
    }
    // 4.1) 视觉清单（可计算：越界/裁切/压盖/小按钮/对比度）
    if (native) {
      if (smoke.uiVisual && smoke.uiVisual.inventory) {
        const vis = analyzeVisual({ inventory: smoke.uiVisual.inventory, layout: smoke.uiVisual.layout, palette: smoke.uiVisual.palette });
        report.stats.visual = { ok: vis.ok, stats: vis.stats, issues: (vis.issues || []).slice(0, 24) };
        if (!vis.ok) record('visual', 'fail', { stats: vis.stats, issues: vis.issues.slice(0, 8) }, summarizeVisual(vis));
        else record('visual', 'pass', { stats: vis.stats, issues: vis.issues.filter((i) => i.severity === 'warn').slice(0, 8) });
        const warns = (vis.issues || []).filter((i) => i.severity === 'warn');
        if (warns.length) warn('visual', '视觉清单有 ' + warns.length + ' 条告警：' + warns.slice(0, 3).map((i) => i.type + (i.path ? '(' + i.path + ')' : '')).join('、'));
      } else {
        record('visual', 'unevaluated', null, '本次冒烟没有采集视觉清单（--visual 未生效或页面缺少 uiInventory）');
      }
    }

    // 4.2) Bot 批量：难度与退化策略（不合成/乱点/不加速等是否也能通关）
    if (native) {
      const batchJson = path.join(run.root, 'bot-batch.json');
      const br = await runProcess(process.execPath, [path.join(ENGINE, 'tools', 'bot-batch.mjs'), '--project', dir, '--seeds', '4', '--policies', 'bot,idle,noMerge,sellAll,spam,noBoost', '--json', batchJson], { cwd: dir, timeout: 300000, logFile: path.join(run.logDir, 'bot-batch.log') });
      let batch = null;
      try { batch = JSON.parse(fs.readFileSync(batchJson, 'utf8')); } catch (e) { batch = null; }
      if (!batch) record('bot-batch', 'unevaluated', { exit: br.code }, 'bot 批量未产出结果（exit ' + br.code + '）');
      else {
        report.stats.botBatch = { ok: batch.ok, summary: batch.summary, byPolicy: batch.byPolicy, anomalies: batch.anomalies };
        const fails = (batch.anomalies || []).filter((a) => a.severity === 'fail');
        const warns = (batch.anomalies || []).filter((a) => a.severity === 'warn');
        if (fails.length) record('bot-batch', 'fail', { summary: batch.summary, anomalies: batch.anomalies }, fails.map((a) => a.type + '：' + a.detail).join('；'));
        else record('bot-batch', 'pass', { summary: batch.summary, warnings: warns.map((a) => a.type) });
        for (const w of warns) warn('bot-batch', w.type + '：' + w.detail);
      }
    }

    // 冒烟截图发布到工程 shots/
    if (built.ok) {
      const pubShots = path.join(run.staging, 'shots');
      fs.mkdirSync(pubShots, { recursive: true });
      for (const f of fs.readdirSync(shotsDir)) fs.copyFileSync(path.join(shotsDir, f), path.join(pubShots, f));
    }
  }

  // 5) 发布本次构建 + 截图（仅当本次构建成功）
  if (built.ok) {
    report.stats.build.published = publishCocosBuild(run, built);
    const pubShots = path.join(run.staging, 'shots');
    if (fs.existsSync(pubShots)) {
      const dest = path.join(dir, 'shots');
      const entries = fs.readdirSync(pubShots).map((f) => ({ from: path.join(pubShots, f), to: path.join(dest, f), type: 'file' }));
      for (const e of entries) {
        fs.mkdirSync(path.dirname(e.to), { recursive: true });
        fs.copyFileSync(e.from, e.to);
      }
    }
  }
  // 6) 独立预审（规格对账/哈希/截图/规则探针）；门禁与追溯由最终审计再做
  if (native) {
    try {
      const audit = await auditProject({ dir, write: true, reportOverride: report, skip: ['A4', 'A6', 'A7', 'A8'] });
      report.stats.audit = { ok: audit.ok, status: audit.status, counts: audit.counts, checks: (audit.checks || []).map((c) => ({ id: c.id, status: c.status })) };
      if (audit.status === 'fail') record('audit', 'fail', report.stats.audit, '独立审计发现问题：' + (audit.checks || []).filter((c) => c.status === 'fail').map((c) => c.id + ' ' + c.detail).slice(0, 3).join('；'));
      else if (audit.status === 'incomplete') record('audit', 'unevaluated', report.stats.audit, '独立审计缺证据（' + (audit.checks || []).filter((c) => c.status === 'unevaluated').map((c) => c.id).slice(0, 4).join(',') + '）');
      else record('audit', 'pass', report.stats.audit);
    } catch (e) {
      record('audit', 'unevaluated', { error: String(e && e.message || e) }, '独立审计执行失败：' + String(e && e.message || e));
    }
  }
  report.endedAt = new Date().toISOString();
  finalize(report);
  return report;
}

function finalize(report) {
  const failed = report.checks.some((c) => c.status === 'fail');
  report.ok = !failed;
  report.delivery.status = failed ? 'fail' : (report.delivery.missing.length ? 'incomplete' : 'pass');
  report.delivery.failures = report.failures.slice(0, 12);
  report.delivery.missing = [...new Set(report.delivery.missing)];
  report.exitCode = failed ? 1 : (report.delivery.status === 'incomplete' ? 2 : 0);
  return report;
}
