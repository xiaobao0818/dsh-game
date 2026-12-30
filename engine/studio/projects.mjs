/* =========================================================================
 * engine/studio/projects.mjs —— 游戏工程发现、状态戳、评审事实采集
 *
 * 对外只做三件事：
 *   1) discoverProjects(workspace)  在工作区里找游戏工程（当前会话工作区）
 *   2) projectStamps(project)       实时预览用的源码/构建戳（变了就自动刷新）
 *   3) collectFacts(project)        给多智能体评审/快速修改/审片的事实底稿
 * 只读工程文件，不修改任何用户内容。
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const SKIP_DIRS = new Set(['node_modules', '.git', '.svn', '.hg', 'library', 'temp', 'local', 'profiles', 'native', 'build', 'build-android', 'build-android-release', 'delivery', 'evidence', 'coverage', '.xiaobao', '.cache', 'dist', 'shots', 'production', 'docs']);
const TEXT_EXT = /\.(ts|tsx|js|mjs|cjs|json|css|html|md|txt|csv|yml|yaml)$/i;

export function exists(p) { try { fs.statSync(p); return true; } catch (e) { return false; } }
export function isDir(p) { try { return fs.statSync(p).isDirectory(); } catch (e) { return false; } }
function mtime(p) { try { return fs.statSync(p).mtimeMs; } catch (e) { return 0; } }
function size(p) { try { return fs.statSync(p).size; } catch (e) { return 0; } }
function readJson(f) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } }
function readText(f) { try { return fs.readFileSync(f, 'utf8'); } catch (e) { return ''; } }
function slugify(s) { return String(s || '').replace(/[^a-zA-Z0-9\u4e00-\u9fa5_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'project'; }

/** 从 content.ts / content.js 里抠出 JSON 内容对象（生成器写出的格式是裸对象字面量）。 */
export function readContent(project) {
  for (const rel of ['assets/scripts/game/content.ts', 'js/content.js']) {
    const f = path.join(project.dir, rel);
    if (!exists(f)) continue;
    const t = readText(f);
    try {
      const i = t.indexOf('{'); const j = t.lastIndexOf('}');
      if (i >= 0 && j > i) return { content: JSON.parse(t.slice(i, j + 1)), file: rel };
    } catch (e) { /* ignore */ }
  }
  return { content: null, file: null };
}

/** 探测一个目录是否是游戏工程；不是则返回 null。 */
export function projectMeta(dir) {
  const abs = path.resolve(dir);
  const game = readJson(path.join(abs, 'game.json'));
  const hasBuild = exists(path.join(abs, 'build/web-mobile/index.html'));
  const hasHtmlIndex = exists(path.join(abs, 'index.html')) && (exists(path.join(abs, 'js/content.js')) || exists(path.join(abs, 'js/main.js')));
  const hasNativeContent = exists(path.join(abs, 'assets/scripts/game/content.ts'));
  const hasGodot = exists(path.join(abs, 'project.godot')) && exists(path.join(abs, 'content.json'));
  const genericCocos = !game && hasBuild && (exists(path.join(abs, 'assets/scripts')) || exists(path.join(abs, 'assets/scenes')));
  if (!game && !hasHtmlIndex && !genericCocos && !hasGodot) return null;
  // 引擎模板目录（engine/base 是生成器模板，不是可预览工程）
  if (!game && /[\\/]engine[\\/]base$/.test(abs)) return null;
  let engine = 'html', runtime = 'html', title = path.basename(abs), genre = 'unknown', levels = null, orientation = null, theme = null, version = null, slug = null;
  if (game) {
    engine = game.engine || (String(game.runtime || '').startsWith('cocos') ? 'cocos' : 'html');
    runtime = game.runtime || (engine === 'cocos' ? (exists(path.join(abs, 'assets/scenes/Main.scene')) ? 'cocos-native' : 'cocos-bridge') : 'html');
    title = game.title || title; genre = game.genre || genre; levels = game.levels ?? null; orientation = game.orientation || null; theme = game.theme || null; version = game.version ?? null; slug = game.gameId || game.slug || null;
  } else if (hasHtmlIndex) {
    engine = 'html'; runtime = 'html';
    const t = readText(path.join(abs, 'index.html'));
    const m = /<title>([^<]+)<\/title>/i.exec(t);
    if (m) title = m[1].trim();
    if (/__TITLE__|^__/.test(title)) return null;
  } else if (hasGodot) {
    engine = 'godot'; runtime = 'godot-gdscript';
    try {
      const c = readJson(path.join(abs, 'content.json'));
      title = c.title || title; genre = c.genre || genre; levels = c.levels ? c.levels.length : levels;
      orientation = c.orientation || null; theme = c.theme && c.theme.id ? c.theme.id : null; slug = c.gameId || c.slug || null;
    } catch (e) { /* ignore */ }
  } else {
    engine = 'cocos'; runtime = 'generic-cocos';
    const readme = readText(path.join(abs, 'README.md'));
    const m = /^#\s+(.+)$/m.exec(readme);
    if (m) title = m[1].trim().replace(/\s*[·|—].*$/, '');
  }
  // 预览入口：Godot 用 Web 导出（build/web/index.html，thread_support=false，无需 COOP/COEP）
  const previewRoot = engine === 'html' ? abs : engine === 'godot' ? path.join(abs, 'build', 'web') : path.join(abs, 'build', 'web-mobile');
  let entry = '/index.html';
  if (engine === 'html') {
    if (!exists(path.join(abs, 'index.html'))) {
      // 只有单文件 dist 的工程：在 dist 里找 html
      const dist = path.join(abs, 'dist');
      const htmls = isDir(dist) ? fs.readdirSync(dist).filter((f) => f.endsWith('.html')) : [];
      if (htmls.length) { entry = '/' + encodeURIComponent(htmls[0]); }
    }
  }
  const id = slugify(path.basename(abs)) + '-' + crypto.createHash('sha1').update(abs).digest('hex').slice(0, 6);
  const markers = [
    path.join(abs, 'game.json'), path.join(abs, 'build/web-mobile/index.html'), path.join(abs, 'build/web/index.html'), path.join(abs, 'index.html'),
    path.join(abs, 'assets/scripts/game/content.ts'), path.join(abs, 'js/content.js'), path.join(abs, 'project.godot'), path.join(abs, 'content.json'),
  ];
  return {
    id, dir: abs, name: path.basename(abs), title, engine, runtime, genre, levels, orientation, theme, version, slug,
    previewRoot, entry,
    hasBuild: exists(path.join(previewRoot, 'index.html')) || exists(path.join(abs, 'index.html')),
    hasDebugApi: engine === 'cocos' && runtime === 'cocos-native' ? true : engine === 'html',
    mtime: Math.max(...markers.map(mtime), mtime(path.join(abs, 'build/web-mobile')), mtime(path.join(abs, 'build/web')), mtime(path.join(abs, 'dist'))),
  };
}

/** 在工作区里递归发现游戏工程（最多 depth 层；发现工程后不再深入）。 */
export function discoverProjects(workspace, { maxDepth = 3, limit = 24 } = {}) {
  const root = path.resolve(workspace || process.cwd());
  const found = [];
  const seen = new Set();
  const walk = (dir, depth) => {
    if (found.length >= limit || depth < 0) return;
    let meta;
    try { meta = projectMeta(dir); } catch (e) { meta = null; }
    if (meta && !seen.has(meta.dir)) { seen.add(meta.dir); found.push(meta); return; }
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
    for (const e of entries) {
      if (!e.isDirectory()) continue;
      if (e.name.startsWith('.') || SKIP_DIRS.has(e.name)) continue;
      walk(path.join(dir, e.name), depth - 1);
    }
  };
  walk(root, maxDepth);
  found.sort((a, b) => b.mtime - a.mtime);
  return found;
}

/** 列出工程源文件（给快速修改/预览上下文用，跳过生成物/依赖）。 */
export function listSourceFiles(project, { limit = 220 } = {}) {
  const out = [];
  const skip = new Set(['node_modules', '.git', 'library', 'temp', 'local', 'profiles', 'native', 'build', 'build-android', 'build-android-release', 'dist', 'delivery', 'evidence', 'shots', 'production', 'docs', 'videos', '.xiaobao', 'sources', 'design']);
  const walk = (dir, rel, depth) => {
    if (out.length >= limit || depth < 0) return;
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
    for (const e of entries) {
      if (e.name.startsWith('.') || skip.has(e.name)) continue;
      const r = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) walk(path.join(dir, e.name), r, depth - 1);
      else {
        const abs = path.join(dir, e.name);
        const ext = path.extname(e.name).toLowerCase();
        const st = (() => { try { return fs.statSync(abs); } catch (err) { return null; } })();
        if (!st || st.size > 400 * 1024) continue;
        out.push({ rel: r, abs, bytes: st.size, mtime: st.mtimeMs, ext });
      }
    }
  };
  walk(project.dir, '', 6);
  return out;
}

/** 源码/构建状态戳：用于实时预览刷新与「源码改过但还没重新构建」提示。 */
function currentCheck(project,latest) {
  const file = project.engine==='html' ? 'check-report.json' : project.engine==='godot' ? 'godot-check.json' : 'cocos-check.json';
  const report = readJson(path.join(project.dir,file));
  if (!report || !latest) return report;
  if (['forge','update','check','build','restore'].includes(latest.command) && report.runId!==(latest.checkRun || latest.runId)) return null;
  return report;
}

export function projectStamps(project) {
  const dir = project.dir;
  const srcFiles = [];
  const collect = (relDir, depth = 4) => {
    const d = path.join(dir, relDir);
    if (!isDir(d) || depth < 0) return;
    let entries; try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
    for (const e of entries) {
      if (e.name.startsWith('.') || e.name === 'node_modules') continue;
      const r = relDir + '/' + e.name;
      if (e.isDirectory()) collect(r, depth - 1);
      else { const st = (() => { try { return fs.statSync(path.join(dir, r)); } catch (err) { return null; } })(); if (st) srcFiles.push(r + '|' + st.size + '|' + Math.round(st.mtimeMs)); }
    }
  };
  if (project.engine === 'html') { collect('js', 4); collect('css', 2); if (exists(path.join(dir, 'index.html'))) srcFiles.push('index.html|' + size(path.join(dir, 'index.html')) + '|' + Math.round(mtime(path.join(dir, 'index.html')))); }
  else if (project.engine === 'godot') {
    collect('scripts', 5);
    for (const extra of ['content.json', 'project.godot', 'main.tscn']) { if (exists(path.join(dir, extra))) srcFiles.push(extra + '|' + size(path.join(dir, extra)) + '|' + Math.round(mtime(path.join(dir, extra)))); }
  }
  else { collect('assets/scripts', 5); collect('assets/scenes', 2); collect('assets/prefabs', 2); }
  for (const extra of ['design/game-spec.json', 'game.json']) { if (exists(path.join(dir, extra))) srcFiles.push(extra + '|' + size(path.join(dir, extra)) + '|' + Math.round(mtime(path.join(dir, extra)))); }
  const sourceStamp = crypto.createHash('sha1').update(srcFiles.sort().join('\n')).digest('hex').slice(0, 12);
  let buildStamp = 'none', buildMtime = 0;
  if (project.engine === 'html') {
    // 源码直出预览：HTML 的 buildStamp 等价于源码戳（内置 dist 仅用于导出）
    buildStamp = 'src-' + sourceStamp;
    buildMtime = Date.now();
  } else if (project.engine === 'godot') {
    const bdir = path.join(dir, 'build', 'web');
    if (isDir(bdir)) {
      const parts = [];
      for (const rel of ['index.html', 'index.js', 'index.wasm', 'index.pck', 'index.png']) {
        const p = path.join(bdir, rel);
        if (!exists(p)) continue;
        const st = (() => { try { return fs.statSync(p); } catch (e) { return null; } })();
        if (st) { parts.push(`${rel}|${st.size}|${Math.round(st.mtimeMs)}`); buildMtime = Math.max(buildMtime, st.mtimeMs); }
      }
      buildStamp = crypto.createHash('sha1').update(parts.join('\n')).digest('hex').slice(0, 12);
    }
  } else {
    const bdir = path.join(dir, 'build', 'web-mobile');
    if (isDir(bdir)) {
      const parts = [];
      for (const rel of ['index.html', 'index.js', 'application.js', 'src/settings.json', 'assets', 'cocos-js', 'src']) {
        const p = path.join(bdir, rel);
        if (!exists(p)) continue;
        const st = (() => { try { return fs.statSync(p); } catch (e) { return null; } })();
        if (st) { parts.push(`${rel}|${st.size}|${Math.round(st.mtimeMs)}`); buildMtime = Math.max(buildMtime, st.mtimeMs); }
      }
      buildStamp = crypto.createHash('sha1').update(parts.join('\n')).digest('hex').slice(0, 12);
    }
  }
  const lastRun = readJson(path.join(dir, 'delivery/latest-run.json'));
  const check = currentCheck(project,lastRun);
  const reportAt = check?.startedAt || null;
  const sourceNewer = project.engine === 'godot' && buildMtime > 0 ? (() => {
    const candidates = [path.join(dir, 'content.json'), path.join(dir, 'project.godot'), path.join(dir, 'main.tscn')];
    for (const rootRel of ['scripts']) {
      const d = path.join(dir, rootRel);
      if (isDir(d)) {
        const walk = (dd) => { for (const f of fs.readdirSync(dd, { withFileTypes: true })) { const q = path.join(dd, f.name); if (f.isDirectory()) walk(q); else if (/\.(gd|tscn|json)$/.test(f.name)) candidates.push(q); } };
        walk(d);
      }
    }
    return candidates.some((p) => mtime(p) > buildMtime + 1500);
  })() : (project.engine === 'cocos' && buildMtime > 0 ? (() => {
    // 粗略判断：任一关键源码 mtime 晚于构建时间
    const candidates = [];
    for (const rel of ['assets/scripts/game/content.ts', 'assets/scripts/app/GameApp.ts', 'assets/scripts/app/UI.ts', 'assets/scripts/app/RuleBridge.ts', 'design/game-spec.json']) candidates.push(path.join(dir, rel));
    for (const rootRel of ['assets/scripts/rules', 'assets/scripts/app/views']) {
      const d = path.join(dir, rootRel);
      if (isDir(d)) for (const f of fs.readdirSync(d)) if (/\.(ts|js)$/.test(f)) candidates.push(path.join(d, f));
    }
    return candidates.some((p) => mtime(p) > buildMtime + 1500);
  })() : false);
  return { sourceStamp, buildStamp, buildMtime, sourceNewer, lastRun: lastRun && { runId: lastRun.runId, at: lastRun.at || lastRun.startedAt }, reportAt, sourceFileCount: srcFiles.length };
}

/* ------------------------------ 事实采集（评审/修改/审片共用） ------------------------------ */
function compactLevelRows(rows, content, limit = 80) {
  if (!Array.isArray(rows) || !rows.length) return null;
  const out = [];
  for (const r of rows.slice(0, limit)) {
    const lv = content && Array.isArray(content.levels) ? content.levels.find((x) => String(x.id) === String(r.id)) : null;
    const row = { id: r.id, ...(lv && lv.name ? { name: lv.name } : {}), status: r.status, seconds: r.seconds };
    if (r.score != null) row.score = r.score;
    out.push(row);
  }
  return out;
}

function levelStats(facts) {
  const rep = facts.report || {};
  const rows = (rep.runtimeSim && rep.runtimeSim.rows) || (rep.sim && rep.sim.levels) || null;
  if (!Array.isArray(rows) || !rows.length) {
    // HTML 报告只有 min/max 汇总
    if (rep.sim && (rep.sim.minSec != null || rep.sim.maxSec != null)) {
      return { count: rep.sim.total || null, avgSeconds: null, minSeconds: rep.sim.minSec ?? null, maxSeconds: rep.sim.maxSec ?? null, slowest: [], fastest: [], failed: [], summaryOnly: true };
    }
    return null;
  }
  const times = rows.map((r) => Number(r.seconds) || 0).filter((x) => x > 0);
  const sorted = [...rows].filter((r) => Number(r.seconds) > 0).sort((a, b) => (Number(b.seconds) || 0) - (Number(a.seconds) || 0));
  const avg = times.length ? Math.round((times.reduce((a, b) => a + b, 0) / times.length) * 10) / 10 : null;
  return {
    count: rows.length,
    avgSeconds: avg,
    minSeconds: times.length ? Math.min(...times) : null,
    maxSeconds: times.length ? Math.max(...times) : null,
    slowest: sorted.slice(0, 6).map((r) => ({ id: r.id, seconds: r.seconds, status: r.status })),
    fastest: sorted.slice(-4).map((r) => ({ id: r.id, seconds: r.seconds, status: r.status })),
    failed: rows.filter((r) => r.status !== 'won').slice(0, 6).map((r) => ({ id: r.id, status: r.status })),
  };
}

/** 采集一份尽量完整、但有界的项目事实（评审/引导用）。 */
export function collectFacts(project, { reviewLimit = true } = {}) {
  const dir = project.dir;
  const game = readJson(path.join(dir, 'game.json')) || {};
  const { content } = readContent(project);
  const facts = {
    project: { dir, name: project.name, title: project.title, engine: project.engine, runtime: project.runtime, genre: project.genre, levels: project.levels, orientation: project.orientation, theme: project.theme, version: project.version },
    brief: { subtitle: game.subtitle || '', tagline: game.tagline || '', brief: game.brief || '' },
    factsVersion: 2, design:game.plan?.design || null,
    gaps:[...(game.plan?.gaps || []),...(game.plan?.unmapped || []),...(game.plan?.pendingSources || [])],
  };
  // 规格
  const spec = readJson(path.join(dir, 'design/game-spec.json'));
  if (spec) {
    const reqs = Array.isArray(spec.requirements) ? spec.requirements : [];
    facts.spec = {
      gameId: spec.gameId, sourceCount: (spec.sources && spec.sources.length) || 0,
      requirements: reqs.slice(0, 40).map((r) => ({ id: r.id, title: r.title || r.text, priority: r.priority, status: r.status })),
      pending: (spec.pending || []).slice(0, 10).map((p) => (typeof p === 'string' ? p : p.title || p.question || JSON.stringify(p).slice(0, 160))),
      rules: (spec.gameplay && Array.isArray(spec.gameplay.rules) ? spec.gameplay.rules : []).slice(0, 44).map((r) => ({ key: r.key, value: r.value, origin: r.origin, title: r.title })),
      rulesCount: (spec.gameplay && spec.gameplay.rules ? spec.gameplay.rules.length : 0),
    };
  }
  // 内容概要
  if (content) {
    facts.content = {
      title: content.title, genre: content.genre, orientation: content.orientation,
      ...(content.original ? {original:{decision:content.original.decision,win:content.original.win,lose:content.original.lose,
        tuning:content.original.tuning,edit:'game_spec preview/update source'}} : {}),
      chapters: (content.chapters || []).map((c) => c.name || c.id).slice(0, 12),
      help: content.help ? { goal: content.help.goal || '', controls: (content.help.controls || []).slice(0, 8), tips: (content.help.tips || []).slice(0, 8) } : null,
      levelCount: (content.levels || []).length,
      levelNames: (content.levels || []).slice(0, 12).map((l) => `#${l.id} ${l.name || ''}`),
      theme: content.theme && content.theme.palette ? Object.keys(content.theme.palette) : null,
    };
  }
  // 验收报告
  const report = currentCheck(project,readJson(path.join(dir,'delivery/latest-run.json')));
  if (report) {
    const s = report.stats || {};
    const normChecks = (report.checks || []).map((c) => ({ name: c.name, status: c.status || (c.ok === true ? 'pass' : c.ok === false ? 'fail' : 'unevaluated'), msg: c.msg || (c.error && String(c.error).slice(0, 160)) || null }));
    facts.report = {
      runId: report.runId || null, startedAt: report.startedAt || null,
      checks: normChecks,
      ...(s.original?{original:{replayed:s.original.replayed,loss:s.original.loss,assertions:s.original.assertions}}:{}),
      failures: (report.failures || []).slice(0, 8).map((f) => ({ name: f.name || f.check || f.code || 'fail', msg: String(f.msg || f.message || f.detail || '').slice(0, 240) })), warnings: (report.warnings || []).slice(0, 8).map((w) => ({ name: w.name || w.code || 'warn', msg: String(w.msg || w.message || w.detail || '').slice(0, 200) })),
      delivery: report.delivery ? { status: report.delivery.status, missing: report.delivery.missing || [], failures: (report.delivery.failures || []).slice(0, 6) } : null,
      sim: s.sim ? { wins: s.sim.wins, total: s.sim.total, seeds: s.sim.seeds, idleWins: s.sim.idleWins, idleTotal: s.sim.idleTotal, minSec: s.sim.minSec ?? null, maxSec: s.sim.maxSec ?? null, levels: compactLevelRows(s.sim.levels, content) } : null,
      runtimeSim: s.runtimeSim ? { wins: s.runtimeSim.wins, total: s.runtimeSim.total, idleWins: s.runtimeSim.idleWins, rows: compactLevelRows(s.runtimeSim.rows, content) } : null,
      visual: s.visual ? { ok: s.visual.ok, stats: { nodes: s.visual.stats && s.visual.stats.nodes, labels: s.visual.stats && s.visual.stats.labels, buttons: s.visual.stats && s.visual.stats.buttons, minButtonH: s.visual.stats && s.visual.stats.minButtonH, fails: s.visual.stats && s.visual.stats.fails, warns: s.visual.stats && s.visual.stats.warns }, issues: (s.visual.issues || []).slice(0, 10) } : null,
      botBatch: s.botBatch ? { ok: s.botBatch.ok, summary: s.botBatch.summary, anomalies: s.botBatch.anomalies, byPolicy: s.botBatch.byPolicy ? Object.fromEntries(Object.entries(s.botBatch.byPolicy).map(([k, v]) => [k, { winRate: v.winRate, p50Seconds: v.p50Seconds, p90Seconds: v.p90Seconds }])) : null } : null,
      audit: s.audit ? { status: s.audit.status, counts: s.audit.counts, checks: (s.audit.checks || []).filter((c) => c.status !== 'pass').slice(0, 8) } : null,
      build: s.build ? { ok: s.build.ok, ms: s.build.ms, files: s.build.files } : null,
      browser: s.browser ? { scene:s.browser.play?.scene || s.browser.scene, fps:s.browser.play?.fps ?? s.browser.fps, minButtonH:s.browser.play?.minButtonH ?? s.browser.minButtonH } : null,
      flow: s.flow || s.browser?.flow || null,
    };
    facts.levelStats = levelStats(facts);
  }
  // 门禁
  const studio = readJson(path.join(dir, 'production/studio.json'));
  if (studio && Array.isArray(studio.gates)) {
    const failed = studio.gates.filter((g) => g.status === 'fail' || g.status === 'warn' || g.status === 'unevaluated');
    facts.gates = {
      counts: studio.gates.reduce((m, g) => ((m[g.status] = (m[g.status] || 0) + 1), m), {}),
      nonPass: failed.slice(0, 12).map((g) => ({ id: g.id, name: g.name, status: g.status, evidence: String(g.evidence || '').slice(0, 140) })),
    };
  }
  // 最近运行 / 新鲜度
  const lastRun = readJson(path.join(dir, 'delivery/latest-run.json'));
  facts.lastRun = lastRun ? { runId: lastRun.runId, kind: lastRun.kind || lastRun.command, at: lastRun.at || lastRun.startedAt || null, ok: lastRun.ok ?? (lastRun.status==='pass'), delivery: lastRun.delivery?.status || lastRun.status } : null;
  // 截图 / 视频
  const shotsDir = path.join(dir, 'shots');
  let shots = [];
  try { shots = fs.readdirSync(shotsDir).filter((f) => /\.(png|jpe?g)$/i.test(f)).map((f) => ({ file: 'shots/' + f, bytes: size(path.join(shotsDir, f)), mtime: mtime(path.join(shotsDir, f)) })).sort((a, b) => b.mtime - a.mtime); } catch (e) { shots = []; }
  facts.shots = shots.slice(0, 8).map((s) => ({ file: s.file, bytes: s.bytes, mtime: new Date(s.mtime).toISOString() }));
  const videosDir = path.join(dir, 'videos');
  let videos = [];
  try {
    for (const d of fs.readdirSync(videosDir, { withFileTypes: true })) {
      if (!d.isDirectory()) continue;
      const meta = readJson(path.join(videosDir, d.name, 'meta.json'));
      if (meta) videos.push({ id: d.name, seconds: meta.seconds, level: meta.level, mp4: meta.files && meta.files.mp4, gif: meta.files && meta.files.gif, createdAt: meta.createdAt, review: meta.review ? { score: meta.review.score, summary: meta.review.summary } : null });
    }
    videos.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  } catch (e) { videos = []; }
  facts.videos = videos.slice(0, 4);
  facts.stamps = projectStamps(project);
  facts.generatedAt = new Date().toISOString();
  return facts;
}

/** 找最新的、适合给多模态模型看的截图（优先 play/result，避免空白/过小）。 */
export function pickScreenshots(project, max = 2) {
  const dir = project.dir;
  const candidates = [];
  const addDir = (d, prefix) => {
    try {
      for (const f of fs.readdirSync(d)) {
        if (!/\.(png|jpe?g)$/i.test(f)) continue;
        const p = path.join(d, f);
        const st = (() => { try { return fs.statSync(p); } catch (e) { return null; } })();
        if (!st || st.size < 8000 || st.size > 6 * 1024 * 1024) continue;
        candidates.push({ path: p, rel: prefix + f, mtime: st.mtimeMs, bytes: st.size, score: /play|result|战斗|结算/i.test(f) ? 10 : /title|关卡|level/i.test(f) ? 5 : 0 });
      }
    } catch (e) { /* ignore */ }
  };
  addDir(path.join(dir, 'shots'), 'shots/');
  // 最近一次运行目录里的截图（可能是最新的）
  try {
    const runsDir = path.join(dir, 'delivery/runs');
    const runs = fs.readdirSync(runsDir).map((f) => ({ f, t: mtime(path.join(runsDir, f)) })).sort((a, b) => b.t - a.t).slice(0, 2);
    for (const r of runs) addDir(path.join(runsDir, r.f, 'evidence/shots'), 'delivery/runs/' + r.f + '/evidence/shots/');
  } catch (e) { /* ignore */ }
  candidates.sort((a, b) => (b.score - a.score) || (b.mtime - a.mtime));
  const seen = new Set();
  const out = [];
  for (const c of candidates) {
    if (seen.has(c.rel)) continue;
    seen.add(c.rel); out.push(c);
    if (out.length >= max) break;
  }
  return out;
}

/** 给快速修改挑候选源文件（按指令/选区关键词排序，带预算截断）。 */
export function pickSourceContext(project, { instruction = '', selection = null, maxFiles = 10, maxBytes = 62000 } = {}) {
  const files = listSourceFiles(project).filter((f) => TEXT_EXT.test(f.rel) || /\.(css|html)$/.test(f.rel));
  const weights = new Map();
  const add = (f, w) => weights.set(f.rel, (weights.get(f.rel) || 0) + w);
  const text = String(instruction || '');
  const hit = selection && selection.hit ? selection.hit : null;
  const hitText = hit ? (hit.path || '') + ' ' + (hit.label || '') + ' ' + (hit.name || '') + ' ' + (hit.tag || '') : '';
  for (const f of files) {
    let w = 0;
    const rel = f.rel;
    if (/\.(css)$/.test(rel)) w += 2;
    if (/^js\/content\.js$|^assets\/scripts\/game\/content\.ts$/.test(rel)) w += 6;
    if (/rules\//.test(rel)) w += 4;
    if (/views\//.test(rel)) w += 6;
    if (/(GameApp|UI)\.(ts|js)$/.test(rel)) w += 5;
    if (/(app|render|art|platform)\.js$/.test(rel)) w += 3;
    if (/index\.html$/.test(rel)) w += 1;
    if (/(sort-core|sort|hook|merge)/.test(rel)) w += 2;
    // 关键词命中
    for (const kw of ['按钮', '颜色', '背景', '字体', '字号', '文字', '文案', '提示', '标题', 'HUD', '金币', '得分', '血', '生命', '关卡', '金币', '动画', '图标', '音效', '音乐', '道具', '敌人', '单位', '合成', '钩爪', '羊', '车', '圈']) {
      if (text.includes(kw)) {
        if ((kw === '按钮' || kw === 'HUD' || kw === '标题' || kw === '提示' || kw === '文字' || kw === '文案' || kw === '金币' || kw === '得分') && /(GameApp|UI|app|render|views|content|Game)/.test(rel)) w += 3;
        if ((kw === '颜色' || kw === '背景' || kw === '图标' || kw === '动画') && /(art|render|views|app|content|theme|GameApp)/.test(rel)) w += 2;
        if ((kw === '关卡' || kw === '敌人' || kw === '合成' || kw === '钩爪') && /(rules|content|spec)/.test(rel)) w += 2;
      }
    }
    if (hitText) {
      if (hitText.includes('PlayScreen') || hitText.includes('HUD') || hitText.includes('Hud')) { if (/GameApp|app\.js|render\.js/.test(rel)) w += 5; }
      if (hitText.includes('Btn_') || hitText.toLowerCase().includes('button')) { if (/GameApp|UI|app\.js|render\.js/.test(rel)) w += 4; }
      if (hitText.includes('TitleScreen') || hitText.includes('title')) { if (/GameApp|app\.js|render\.js/.test(rel)) w += 3; }
      if (/Unit|Enemy|Merge|Hook|Sort/.test(hitText) && /views\//.test(rel)) w += 4;
    }
    add(f, w);
  }
  const ranked = files.map((f) => ({ ...f, weight: weights.get(f.rel) || 0 })).filter((f) => f.weight > 0 || /\.(js|ts|css|html)$/.test(f.rel)).sort((a, b) => b.weight - a.weight || a.bytes - b.bytes);
  const out = [];
  let total = 0;
  for (const f of ranked) {
    if (out.length >= maxFiles) break;
    const remaining = maxBytes - total;
    if (remaining < 900) break;
    let textContent = readText(f.abs);
    if (!textContent) continue;
    let truncated = false;
    if (textContent.length > remaining) {
      // 优先保留头尾（content 的关卡表在中间/末尾，尽量多保留尾部）
      const head = Math.max(1200, Math.floor(remaining * 0.55));
      const tail = Math.max(600, remaining - head);
      textContent = textContent.slice(0, head) + `\n/* …中间省略 ${textContent.length - head - tail} 字符… */\n` + textContent.slice(-tail);
      truncated = true;
    }
    total += textContent.length;
    out.push({ rel: f.rel, text: textContent, truncated, bytes: f.bytes, weight: f.weight });
  }
  return out;
}
