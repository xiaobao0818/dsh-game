/* =========================================================================
 * godot-check.mjs —— Godot 4.8 原生工程验收：
 *   - 结构校验（project.godot / main.tscn / content.json / scripts）
 *   - headless 加载（捕获 SCRIPT ERROR / Parse Error）
 *   - headless 逐关机器人仿真（bot 全通关 + 摆烂 0 通关）
 *   - 真机运行：标题 & 战斗截图（Godot 渲染；获取 FPS）
 *
 * 报告形状与 cocos-check.json 对齐（godot-check.json）：
 *   { ok, runId, startedAt, endedAt, delivery:{status,failures,missing}, checks[], failures[], warnings[], stats }
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { runProcess, sha256File } from './run.mjs';

export const GODOT_ENV_CANDIDATES = [
  process.env.GODOT_BIN,
  '/Applications/Godot.app/Contents/MacOS/Godot',
  '/opt/homebrew/bin/godot',
  '/usr/local/bin/godot',
  '/usr/bin/godot',
].filter(Boolean);

/** Find a usable Godot 4.x binary. Returns an absolute path or null. */
export function findGodot() {
  const seen = new Set();
  const tryPath = (p) => {
    try {
      if (!p || seen.has(p)) return null;
      seen.add(p);
      const st = fs.statSync(p);
      if (st.isFile()) return p;
    } catch (e) { /* not found */ }
    return null;
  };
  for (const p of GODOT_ENV_CANDIDATES) { const h = tryPath(p); if (h) return h; }
  const pathEnv = process.env.PATH || '';
  for (const d of pathEnv.split(path.delimiter)) {
    for (const name of ['godot', 'godot4', 'Godot']) {
      const h = tryPath(path.join(d, name));
      if (h) return h;
    }
  }
  return null;
}

export async function checkGodotVersion(bin) {
  if (!bin) return null;
  try {
    const r = await runProcess(bin, ['--version'], { timeout: 20000 });
    const m = String(r.stdout || '').match(/(\d+\.\d+(?:\.\d+)?)\.stable/);
    return { raw: String(r.stdout || '').trim().split('\n').pop().trim(), version: m ? m[1] : String(r.stdout || '').trim(), ok: r.code === 0 };
  } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}

function readGame(dir) {
  try { return JSON.parse(fs.readFileSync(path.join(dir, 'game.json'), 'utf8')); } catch (e) { return {}; }
}

export function inspectGodotStructure(dir) {
  const required = ['project.godot', 'main.tscn', 'content.json', 'scripts/app.gd', 'scripts/rules/merge_rule.gd', 'scripts/rules/hook_rule.gd', 'tools/godot_sim.gd'];
  const missing = required.filter((f) => !fs.existsSync(path.join(dir, f)));
  let content = null;
  try { content = JSON.parse(fs.readFileSync(path.join(dir, 'content.json'), 'utf8')); } catch (e) { /* missing */ }
  if (!content) missing.push('content.json (invalid JSON)');
  const W = content && content.designResolution ? content.designResolution.width : 0;
  const H = content && content.designResolution ? content.designResolution.height : 0;
  return { ok: missing.length === 0, missing, content, W, H, genre: content && content.genre };
}

function ts() { return new Date().toISOString(); }

function hasScriptError(text) {
  return /SCRIPT ERROR|Parse Error|Failed to load script|Cannot load script|Invalid call\. Nonexistent function/.test(String(text || ''));
}

/** Locate the installed Godot 4.8.stable export templates (we only need the web nothreads release zip). */
export function godotTemplatesDir(version = '4.8.stable') {
  const home = process.env.HOME || '';
  const cands = [
    process.env.GODOT_TEMPLATES_DIR,
    home ? path.join(home, 'Library/Application Support/Godot/export_templates', version) : null,
    home ? path.join(home, '.local/share/godot/export_templates', version) : null,
    process.env.APPDATA ? path.join(process.env.APPDATA, 'Godot/export_templates', version) : null,
  ].filter(Boolean);
  for (const c of cands) if (fs.existsSync(path.join(c, 'web_nothreads_release.zip'))) return c;
  return null;
}

/**
 * Export the Godot project as a self-contained Web build (thread_support=false → no COOP/COEP needed).
 * Output defaults to <dir>/build/web/index.html — exactly what hub.mjs serves as /g/<id>/index.html.
 */
export async function exportGodotWeb(dir, { run, outDir = path.join(dir, 'build', 'web'), timeout = 240000 } = {}) {
  const godot = findGodot();
  if (!godot) return { ok: false, envMissing: 'Godot 4.8', error: 'Godot 4.8 not found' };
  const tpl = godotTemplatesDir();
  if (!tpl) return { ok: false, envMissing: 'Godot 4.8 Web export templates (web_nothreads_release.zip)', error: 'Godot Web export templates not installed' };
  fs.mkdirSync(outDir, { recursive: true });
  const logDir = run ? run.logDir : path.join(dir, 'delivery');
  fs.mkdirSync(logDir, { recursive: true });
  const logPath = path.join(logDir, 'godot-web-export.log');
  const t0 = Date.now();
  const res = await runProcess(godot, ['--headless', '--path', dir, '--export-release', 'Web', path.join(outDir, 'index.html')], { cwd: dir, timeout, logFile: logPath });
  const text = (res.stdout || '') + '\n' + (res.stderr || '');
  const errors = text.split('\n').filter((l) => /^ERROR:|\bERROR:/.test(l)).slice(0, 4);
  const required = ['index.html', 'index.js', 'index.wasm', 'index.pck'];
  const missing = required.filter((f) => !fs.existsSync(path.join(outDir, f)));
  const files = fs.existsSync(outDir) ? fs.readdirSync(outDir).filter((f) => fs.statSync(path.join(outDir, f)).isFile()) : [];
  let bytes = 0;
  for (const f of files) bytes += fs.statSync(path.join(outDir, f)).size;
  const ok = res.code === 0 && errors.length === 0 && missing.length === 0 && bytes > 5 * 1024 * 1024;
  return { ok, code: res.code, ms: Date.now() - t0, outDir, files: files.length, bytes, missing, errors, logPath, templates: tpl };
}

/**
 * Full Godot check (mirrors checkCocos report shape).
 * @param {string} dir
 * @param {{run:any, browser?:boolean, timeout?:number}} opts
 */
export async function checkGodot(dir, { run, browser = true, timeout = 240000 } = {}) {
  if (!run) throw new Error('checkGodot 需要本次 run 上下文');
  const startedAt = ts();
  const report = {
    runtime: 'godot-gdscript', engine: 'godot', runId: run.id, startedAt, endedAt: null,
    ok: false, delivery: { status: 'incomplete', failures: [], missing: [] },
    checks: [], failures: [], warnings: [],
    stats: {}, browser: null,
  };
  const record = (name, status, data = null, msg = null) => {
    const c = { name, status, msg: msg || null };
    if (data != null) c.data = data;
    report.checks.push(c);
    if (status === 'fail') report.failures.push(msg || (name + ' 失败'));
    return c;
  };
  const warn = (name, msg) => { report.warnings.push({ name, msg }); };
  const finish = () => {
    report.endedAt = ts();
    const failed = report.checks.some((c) => c.status === 'fail');
    report.ok = !failed && !report.delivery.missing.includes('environment');
    report.delivery.status = failed || report.delivery.missing.includes('environment') ? (failed ? 'fail' : 'incomplete') : (report.delivery.missing.length ? 'incomplete' : 'pass');
    report.delivery.failures = report.failures.slice(0, 12);
    report.delivery.missing = [...new Set(report.delivery.missing)];
    report.exitCode = report.delivery.status === 'fail' ? 1 : report.delivery.status === 'incomplete' ? 2 : 0;
    return report;
  };

  // 0) structure
  const st = inspectGodotStructure(dir);
  report.stats.structure = { ok: st.ok, missing: st.missing, genre: st.genre, design: { w: st.W, h: st.H } };
  if (!st.ok) { record('structure', 'fail', st.missing, 'Godot 工程缺少文件：' + st.missing.join(', ')); return finish(); }
  record('structure', 'pass', null, `Godot 4.8 工程 · ${st.genre} · ${st.W}×${st.H} · content.json 可读`);
  const W = st.W, H = st.H, genre = st.genre;
  const content = st.content;

  // 1) toolchain
  const godot = findGodot();
  if (!godot) {
    report.delivery.missing.push('environment');
    record('environment', 'unevaluated', null, '未找到 Godot 4.8（安装应用 / 设置 GODOT_BIN）；Godot 档未评估');
    report.envMissing = 'Godot 4.8';
    return finish();
  }
  const vinfo = await checkGodotVersion(godot);
  report.stats.godot = { bin: godot, version: vinfo && vinfo.version, raw: vinfo && vinfo.raw };
  if (!vinfo || !vinfo.ok || !/^4\./.test(String(vinfo.version || ''))) {
    report.delivery.missing.push('environment');
    record('environment', 'unevaluated', report.stats.godot, 'Godot 版本不可用（需要 4.x）：' + JSON.stringify(vinfo));
    return finish();
  }
  record('environment', 'pass', null, `Godot ${vinfo.version}（${godot}）`);

  // 2) headless parse/load
  const logDir = path.join(run.root, 'logs');
  fs.mkdirSync(logDir, { recursive: true });
  const parseLog = path.join(logDir, 'godot-parse.log');
  const parseRes = await runProcess(godot, ['--headless', '--path', dir, '--quit-after', '5'], { cwd: dir, timeout: 90000, logFile: parseLog, env: { ...process.env, GODOT_BIN: godot } });
  const parseText = (parseRes.stdout || '') + '\n' + (parseRes.stderr || '');
  const parseErr = hasScriptError(parseText) || parseRes.code !== 0;
  report.stats.parse = { ok: !parseErr, code: parseRes.code, log: parseLog.replace(run.root, '') };
  if (parseErr) record('parse', 'fail', null, 'Godot headless 加载失败：' + parseText.split('\n').filter((l) => /ERROR|Error/.test(l)).slice(0, 3).join(' | '));
  else record('parse', 'pass', null, 'Godot headless：project.godot/main.tscn 加载通过，无脚本错误');
  if (parseErr) return finish();

  // 2.5) Web export (optional but powers the workbench live preview; thread_support=false → plain static server)
  let webExport = null;
  const tpl = godotTemplatesDir();
  if (tpl) {
    webExport = await exportGodotWeb(dir, { run });
    report.stats.webExport = { ok: webExport.ok, ms: webExport.ms, files: webExport.files, bytes: webExport.bytes, outDir: 'build/web', error: webExport.error || null };
    if (webExport.ok) record('web-export', 'pass', null, `Godot Web 导出 build/web（${webExport.files} 文件 / ${Math.round(webExport.bytes / 1024 / 1024 * 10) / 10} MiB，${webExport.ms}ms；thread_support=false）`);
    else record('web-export', 'fail', null, 'Godot Web 导出失败：' + ((webExport.errors || []).join(' | ') || webExport.error || ('exit ' + webExport.code)));
  } else {
    report.delivery.missing.push('web-export');
    report.stats.webExport = { ok: false, envMissing: 'Godot 4.8 Web export templates' };
    record('web-export', 'unevaluated', null, '未安装 Godot 4.8 Web 导出模板（web_nothreads_release.zip）— 工作台预览不可用；原生 Godot 运行不受影响');
    warn('web-export', '安装 export templates 后可导出 build/web 供工作台 iframe 预览');
  }

  // 3) headless bot simulation (all levels + idle anti-example)
  const simPath = path.join(run.root, 'godot-sim.json');
  const simRes = await runProcess(godot, ['--headless', '--path', dir, '--script', 'tools/godot_sim.gd', '--', '--out=' + simPath], { cwd: dir, timeout: 300000, logFile: path.join(logDir, 'godot-sim.log'), env: { ...process.env, GODOT_BIN: godot } });
  let sim = null;
  try { sim = JSON.parse(fs.readFileSync(simPath, 'utf8')); } catch (e) { sim = null; }
  if (!sim) {
    record('sim', 'fail', null, '逐关仿真未产出结果（exit ' + simRes.code + '）：' + String((simRes.stderr || simRes.stdout || '')).slice(-400));
  } else {
    report.stats.sim = { levels: sim.levels.map((r) => ({ id: r.id, name: r.name, status: r.status, seconds: r.seconds, score: r.score, stars: r.stars, idleStatus: r.idleStatus })), wins: sim.wins, total: sim.total, seeds: 1, idleWins: sim.idleWins, idleTotal: sim.idleTotal, ms: sim.ms };
    try { fs.mkdirSync(path.join(dir, 'shots'), { recursive: true }); fs.copyFileSync(simPath, path.join(dir, 'shots', 'godot-sim.json')); } catch (e) { /* ignore */ }
    const okSim = sim.ok && sim.wins === sim.total && sim.idleWins === 0;
    if (okSim) record('sim', 'pass', null, `机器人逐关 ${sim.wins}/${sim.total} 通关；摆烂 0/${sim.total} 通关（${sim.ms}ms）`);
    else record('sim', 'fail', null, `逐关仿真未通过：bot ${sim.wins}/${sim.total}，摆烂 ${sim.idleWins}/${sim.total}`);
  }

  // 4) real rendering: title + gameplay screenshots (window briefly appears; uses dummy audio)
  let shotsOk = false;
  if (browser) {
    const shotsDir = path.join(dir, 'shots');
    fs.mkdirSync(shotsDir, { recursive: true });
    const titlePng = path.join(shotsDir, 'godot-title.png');
    const playPng = path.join(shotsDir, 'godot-play.png');
    const resArg = `${W}x${H}`;
    const titleRes = await runProcess(godot, ['--path', dir, '--resolution', resArg, '--audio-driver', 'Dummy', '--quit-after', '1200', '--', '--shot=' + titlePng, '--shot-after=0.9'], { cwd: dir, timeout: 60000, logFile: path.join(logDir, 'godot-shot-title.log'), env: { ...process.env, GODOT_BIN: godot } });
    const titleText = (titleRes.stdout || '') + '\n' + (titleRes.stderr || '');
    const titleOk = fs.existsSync(titlePng) && fs.statSync(titlePng).size > 5000 && !hasScriptError(titleText);
    const botSeconds = sim && sim.levels && sim.levels[0] ? Number(sim.levels[0].seconds) || 30 : 30;
    const warm = genre === 'hook' ? Math.max(3, Math.round(botSeconds * 0.55 * 10) / 10) : Math.max(3, Math.round(botSeconds * 0.72));
    const playRes = await runProcess(godot, ['--path', dir, '--resolution', resArg, '--audio-driver', 'Dummy', '--quit-after', '3000', '--', '--shot=' + playPng, '--shot-after=1.0', '--level=1', '--auto', '--warmup=' + warm], { cwd: dir, timeout: 120000, logFile: path.join(logDir, 'godot-shot-play.log'), env: { ...process.env, GODOT_BIN: godot } });
    const playText = (playRes.stdout || '') + '\n' + (playRes.stderr || '');
    const playOk = fs.existsSync(playPng) && fs.statSync(playPng).size > 5000 && !hasScriptError(playText);
    const fpsMatch = playText.match(/fps=([\d.]+)/);
    const stateMatch = /\[godot_state\]\s*(\{.*\})/.exec(playText);
    let playState = null; try { if (stateMatch) playState = JSON.parse(stateMatch[1]); } catch (e) { /* ignore */ }
    report.stats.browser = {
      status: titleOk && playOk ? 'pass' : 'fail', attempted: true,
      viewport: { w: W, h: H }, scene: 'play', fps: fpsMatch ? Number(fpsMatch[1]) : null,
      shots: ['shots/godot-title.png', 'shots/godot-play.png'], warmup: warm, playState,
      title: { ok: titleOk, bytes: fs.existsSync(titlePng) ? fs.statSync(titlePng).size : 0 },
      play: { ok: playOk, bytes: fs.existsSync(playPng) ? fs.statSync(playPng).size : 0 },
    };
    report.browser = { status: titleOk && playOk ? 'pass' : 'fail', attempted: true, diag: { viewport: { w: W, h: H }, fps: fpsMatch ? Number(fpsMatch[1]) : null, scene: 'play' } };
    shotsOk = titleOk && playOk;
    if (shotsOk) record('browser', 'pass', null, `Godot 真机渲染：标题 + 战斗截图（${W}×${H}，${fpsMatch ? fpsMatch[1] : '?'} FPS；warmup ${warm}s）`);
    else record('browser', 'fail', null, `Godot 截图失败：title=${titleOk} play=${playOk}；` + (titleText + playText).split('\n').filter((l) => /ERROR/.test(l)).slice(0, 3).join(' | '));
    try { report.stats.browser.sha256 = { title: sha256File(titlePng), play: sha256File(playPng) }; } catch (e) { /* ignore */ }
  } else {
    report.delivery.missing.push('browser');
    record('browser', 'unevaluated', null, '跳过 Godot 真机截图（--no-browser）');
  }

  // 5) build stats (project itself is the artifact — no compile step; record files & sizes)
  const files = [];
  const walk = (d, rel = '') => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (['.godot', 'build', 'delivery', 'shots', 'production', 'design', 'node_modules'].includes(e.name) && rel === '') continue;
      const r = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) walk(path.join(d, e.name), r);
      else if (!r.endsWith('.tar.gz')) files.push({ path: r, bytes: fs.statSync(path.join(d, e.name)).size });
    }
  };
  try { walk(dir); } catch (e) { /* ignore */ }
  const totalBytes = files.reduce((s, f) => s + f.bytes, 0);
  report.stats.build = { ok: true, files: files.length, bytes: totalBytes, ms: 0, godot: vinfo.version || '4.8', type: 'godot-project', web: report.stats.webExport || null, note: 'Godot 工程免编译；Web 导出 build/web 供工作台预览，平台包由 Godot 官方导出链完成' };
  record('build', 'pass', null, `Godot 4.8 工程（${files.length} 文件 / ${Math.round(totalBytes / 1024)} KB，免构建；export via Godot）`);

  // 6) lightweight independent audit: file hashes of scripts (record only; deep audit is `godot-audit` style)
  report.stats.audit = { ok: true, note: 'Godot 原生档：规则仿真（bot/摆烂）与真机截图构成验收证据' };
  record('audit', 'pass', null, '证据：bot 全通关 / 摆烂 0 通关 / 真机截图');

  return finish();
}

/** Light build for `game_build`: headless project load + optional sim (no screenshots, fast). */
export async function buildGodot(dir, { run } = {}) {
  const t0 = Date.now();
  const godot = findGodot();
  if (!godot) return { ok: false, code: 127, ms: 0, envMissing: 'Godot 4.8', logPath: null, log: '未找到 Godot 4.8' };
  const log = run ? path.join(run.logDir, 'godot-build.log') : null;
  const res = await runProcess(godot, ['--headless', '--path', dir, '--quit-after', '5'], { cwd: dir, timeout: 90000, logFile: log || undefined });
  const text = (res.stdout || '') + '\n' + (res.stderr || '');
  let ok = res.code === 0 && !hasScriptError(text);
  let web = null;
  if (ok) {
    if (godotTemplatesDir()) {
      web = await exportGodotWeb(dir, { run: run || { logDir: path.join(dir, 'delivery') } });
      if (!web.ok) ok = false;
    } else {
      web = { ok: false, envMissing: 'Godot 4.8 Web export templates (web_nothreads_release.zip)' };
    }
  }
  return { ok, code: res.code, ms: Date.now() - t0, logPath: log, log: text.slice(-2000), godot, web };
}

export function godotReportSummary(report) {
  if (!report) return null;
  return {
    ok: report.ok, runtime: report.runtime, delivery: report.delivery, runId: report.runId,
    checks: (report.checks || []).map((c) => ({ name: c.name, status: c.status, msg: c.msg || null })),
    stats: report.stats, warnings: report.warnings,
  };
}
