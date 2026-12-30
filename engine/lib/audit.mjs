/* =========================================================================
 * audit.mjs —— 独立审计（「审查与开发分离」）
 *
 * 来自《驯服Agent》的教训：开发 Agent 有「为达成目标走捷径」的惯性，会报「通过了」。
 * 所以验收不能只信生成器自己写的报告，要有一个上下文干净、目标是「找问题」的审计：
 *   - 规格 ↔ 内容逐项对账（关卡数值、类型化规则）
 *   - 生成清单的 specHash 是否跟当前规格一致（防止「改了资料没更新」）
 *   - 构建产物哈希是否等于报告声称的哈希（防止旧产物/伪造）
 *   - 报告 / latest-run / traceability / 门禁 的「通过」是否有真实证据
 *   - 截图是否本次运行的（时间戳）
 *   - 运行时探针：摆烂必须输、机器人必须真的在操作（防「假通关」桩）
 *
 * 只读：不修改工程（默认把结果写到 <dir>/delivery/audit.json，可 --no-write）。
 * 退出码：0 pass / 1 fail / 2 incomplete（缺报告/证据）
 * ========================================================================= */
import fs from 'node:fs';
import { runtimeProgram } from './original.mjs';
import { fieldsFor } from './design.mjs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { hashString, mulberry32 } from './core-hash.mjs';

const sha = (buf) => createHash('sha256').update(buf).digest('hex');
const shaFile = (f) => { try { return sha(fs.readFileSync(f)); } catch (e) { return null; } };
const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
const readText = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch (e) { return null; } };

function stripVolatile(v) {
  const drop = new Set(['createdAt', 'generatedAt', 'buildTime', 'updatedAt', 'exportedAt', 'savedAt']);
  if (Array.isArray(v)) return v.map(stripVolatile);
  if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) { if (drop.has(k)) continue; o[k] = stripVolatile(v[k]); } return o; }
  return v;
}

class RNG {
  constructor(s) { this.f = mulberry32(hashString(String(s))); }
  next() { return this.f(); }
  range(a, b) { return a + (b - a) * this.f(); }
  int(a, b) { return Math.floor(a + (b - a + 1) * this.f()); }
  pick(a) { return a[Math.min(a.length - 1, (this.f() * a.length) | 0)]; }
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = (this.f() * (i + 1)) | 0; const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  chance(p) { return this.f() < p; }
}

/* ------------------------------ 读取工程事实 ------------------------------ */
export function readProject(dir) {
  const gameJson = readJson(path.join(dir, 'game.json')) || {};
  const runtime = gameJson.runtime || (/assets\/scripts\/game\/content\.ts/.test(listFiles(dir, 3).join('\n')) ? 'cocos-native' : 'html');
  const engine = gameJson.engine || (runtime.startsWith('cocos') ? 'cocos' : 'html');
  const isNative = runtime === 'cocos-native' || (/assets\/scripts\/rules\//.test(listFiles(dir, 3).join('\n')) && engine === 'cocos');
  let content = null, contentFile = null;
  if (isNative) {
    contentFile = path.join(dir, 'assets/scripts/game/content.ts');
    const t = readText(contentFile);
    if (t) { try { const i = t.indexOf('{'), j = t.lastIndexOf('}'); content = JSON.parse(t.slice(i, j + 1)); } catch (e) { content = null; } }
  } else {
    contentFile = path.join(dir, 'js/content.js');
    const t = readText(contentFile);
    if (t) { try { const i = t.indexOf('{'), j = t.lastIndexOf('}'); content = JSON.parse(t.slice(i, j + 1)); } catch (e) { content = null; } }
  }
  const spec = readJson(path.join(dir, 'design/game-spec.json')) || null;
  const manifest = readJson(path.join(dir, 'delivery/generation-manifest.json')) || null;
  const latestRun = readJson(path.join(dir, 'delivery/latest-run.json')) || null;
  const trace = readJson(path.join(dir, 'design/traceability.json')) || null;
  const studio = readJson(path.join(dir, 'production/studio.json')) || null;
  const cocosCheck = readJson(path.join(dir, 'cocos-check.json')) || null;
  const htmlCheck = readJson(path.join(dir, 'check-report.json')) || null;
  return { dir, gameJson, runtime, engine, isNative, content, contentFile, spec, manifest, latestRun, trace, studio, report: engine === 'html' ? htmlCheck : cocosCheck, cocosCheck, htmlCheck, files: listFiles(dir, 4) };
}

function listFiles(root, depth = 3, rel = '', out = []) {
  try {
    for (const e of fs.readdirSync(root, { withFileTypes: true })) {
      if (depth <= 0) break;
      if (['library', 'temp', 'build', 'local', 'profiles', 'node_modules', '.git', 'delivery/runs'].includes(e.name)) continue;
      const r = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) listFiles(path.join(root, e.name), depth - 1, r, out);
      else out.push(r);
    }
  } catch (e) { /* ignore */ }
  return out;
}

/* ------------------------------ 审计 ------------------------------ */
export async function auditProject({ dir, specPath = '', write = true, reportOverride = null, studioOverride = null, skip = [] } = {}) {
  const skipped = new Set(skip);
  const target = path.resolve(dir);
  const p = readProject(target);
  if (reportOverride) p.report = reportOverride;
  if (studioOverride) p.studio = studioOverride;
  const checks = [];
  const warnings = [];
  const add = (id, ok, detail, severity = 'fail') => checks.push({ id, ok: ok === true, status: ok === true ? 'pass' : ok === false ? severity : 'unevaluated', detail });
  const spec = specPath ? readJson(path.resolve(specPath)) : p.spec;

  if (!p.content) return finish(target, { ok: false, status: 'incomplete', checks: [{ id: 'A0', status: 'unevaluated', detail: '读不到内容文件（content.ts / content.js）' }], warnings }, p, write);
  if (!spec) add('A0-spec', null, '缺少 design/game-spec.json：无法做规格对账（老工程可用 --spec 指定）');

  const content = p.content;
  /* A1 身份 */
  if (spec) {
    const identity = [['gameId', spec.gameId, content.gameId], ['title', spec.title, content.title], ['runtime', spec.runtime, content.runtime], ['orientation', spec.orientation, content.orientation], ['theme', spec.gameplay && spec.gameplay.theme, content.theme && content.theme.id]];
    if (p.engine==='html') identity.push(['genre',spec.gameplay?.genre,content.genre],['runtime',spec.runtime,p.runtime],['seed',spec.seed,content.config?.seed]);
    const bad = identity.filter(([k, a, b]) => a != null && b != null && String(a) !== String(b));
    add('A1-identity', bad.length === 0, bad.length ? '身份字段不一致：' + bad.map(([k, a, b]) => `${k}: spec=${a} content=${b}`).join('；') : 'gameId/title/runtime/orientation/theme 一致');
  }

  if (content.genre==='original'||spec?.gameplay?.genre==='original') {
    const proof=p.report?.stats?.original;
    const body=JSON.stringify(content.original);
    const ok=!!body && body===JSON.stringify(runtimeProgram(spec?.gameplay?.original)) && proof?.sha256===sha(body) &&
      proof.loss===true && proof.replayed===content.levels.length && proof.levels?.length===proof.replayed &&
      proof.levels.every((r,i)=>r.id===i+1&&r.taps>0&&r.idle!=='won');
    add('A14-original',ok,ok?'原创规则、逐关重放和失败路径一致':'原创程序或重放证据与规格不一致');
    const probes=spec?.gameplay?.original?.probes || [];
    if(ok&&probes.length) {
      try{
        const {proveOriginal}=await import('../rules/original.js');
        const fresh=proveOriginal(content,{probes});
        add('A16-behavior',JSON.stringify(fresh.assertions)===JSON.stringify(proof.assertions),'独立复跑 '+probes.length+' 条行为断言');
      }catch(e){add('A16-behavior',false,e.message);}
    }
    const flow=p.report?.browser?.flow;
    add('A15-input',p.report?.browser?.status==='unevaluated'?null:!!(flow?.original?.changed && flow?.events?.some(a=>a.label==='original')),'原创规则首个触摸操作与状态变化');
  }
  /* A2 关卡对账（按规格原始表逐项比对内容） */
  if (spec && spec.levels && Array.isArray(spec.levels.table)) {
    const rows = spec.levels.table;
    const cLevels = content.levels || [];
    const problems = [];
    if (cLevels.length !== rows.length) problems.push(`关卡数 spec=${rows.length} content=${cLevels.length}`);
    const ids = cLevels.map((l) => l.id);
    if (new Set(ids).size !== ids.length) problems.push('内容关卡 id 有重复');
    for (const r of rows) {
      const c = cLevels.find((x) => String(x.id) === String(r.id));
      if (!c) { problems.push('内容缺关卡 #' + r.id); continue; }
      if (p.engine === 'html') {
        if (r.name !== c.name) problems.push('#'+r.id+' 关卡名称与规格不符');
        for (const key of [...Object.keys(fieldsFor(content.genre,content.original) || {}),'boss']) {
          const value = key==='waveCount' ? c.waves?.length : c[key];
          if (r[key]!=null && r[key]!==value) problems.push('#'+r.id+' '+key+' 与规格不符');
        }
        continue;
      }
      const raw = r.raw || {};
      const num = (v) => (v == null || v === '' ? null : Number(String(v).replace(/[^\d.-]/g, '')));
      const pairs = [];
      if (raw['初始金币'] != null) pairs.push(['startGold', num(raw['初始金币']), c.startGold]);
      if (raw['基地生命'] != null) pairs.push(['baseHp', num(raw['基地生命']), c.baseHp]);
      if (raw['波次'] != null) pairs.push(['waves', num(raw['波次']), (c.waves || []).length]);
      if (raw['Boss'] != null && String(raw['Boss']).trim() !== '') pairs.push(['boss', /^(是|1|true|yes)$/i.test(raw.Boss), !!c.boss]);
      if (raw['时限秒'] != null) pairs.push(['timeLimit', num(raw['时限秒']), c.timeLimit]);
      if (raw['目标'] != null) pairs.push(['quota', num(raw['目标']), c.quota]);
      if (raw['刷新间隔'] != null) pairs.push(['refreshInterval', num(raw['刷新间隔']), c.refreshInterval]);
      if (raw['钩速'] != null) pairs.push(['swingSpeed', num(raw['钩速']), c.swingSpeed]);
      for (const [k, a, b] of pairs) if (a != null && b != null && Math.abs(Number(a) - Number(b)) > 1e-6) problems.push(`#${r.id} ${k}: spec=${a} content=${b}`);
    }
    // 关卡 id 连续
    const sorted = [...ids].sort((a, b) => a - b);
    if (sorted.some((v, i) => i > 0 && v !== sorted[i - 1] + 1)) problems.push('关卡 id 不连续');
    add('A2-levels', problems.length === 0, problems.length ? problems.slice(0, 8).join('；') : `关卡 ${cLevels.length} 关与规格逐项一致`);
  }

  /* A3 类型化规则对账 */
  if (spec && spec.gameplay && Array.isArray(spec.gameplay.rules)) {
    const bad = [];
    for (const r of spec.gameplay.rules) {
      if (p.engine === 'html') {
        const key = r.key.replace(/^level\./,'');
        if (!r.key.startsWith('level.')) {
          if (r.origin!=='engine-default') bad.push('未映射 '+r.key);
          continue;
        }
        for (const row of spec.levels.table) {
          const lv=content.levels.find(l=>l.id===row.id);
          const actual = key==='waveCount' ? lv?.waves?.length : lv?.[key];
          if ((row[key] ?? r.value) !== actual) bad.push('#'+row.id+' '+r.key+' 与规格不符');
        }
        continue;
      }
      if (r.type === 'number') {
        const v = content.rules && content.rules[r.key];
        if (v == null) bad.push(r.key + ' 内容缺失');
        else if (Math.abs(Number(v) - Number(r.value)) > 1e-6) bad.push(`${r.key}: spec=${r.value} content=${v}`);
      } else if (r.type === 'string') {
        const v = content.rules && content.rules[r.key];
        if (v != null && String(v) !== String(r.value)) bad.push(`${r.key}: spec=${r.value} content=${v}`);
      }
    }
    add('A3-rules', bad.length === 0, bad.length ? bad.slice(0, 8).join('；') : `${spec.gameplay.rules.length} 条类型化规则与内容一致`);
  }

  /* A4 生成清单：规格哈希必须等于当前规格 */
  if (skipped.has('A4')) { /* Initial forge writes its manifest after checking. */ }
  else if (p.manifest && spec) {
    const { specHash } = await import('./update.mjs');
    const want = specHash(spec);
    add('A4-manifest', p.manifest.specHash === want, p.manifest.specHash === want ? 'manifest.specHash 与当前规格一致' : `manifest.specHash=${String(p.manifest.specHash).slice(0, 12)}… 与当前规格 ${String(want).slice(0, 12)}… 不一致（改过规格但没 update）`);
  } else if (!p.manifest) add('A4-manifest', null, '没有 delivery/generation-manifest.json（老工程）', 'warn');

  /* A5 构建产物哈希 = 报告声称 */
  let buildClaim = null, buildActual = null;
  if (p.isNative) {
    buildActual = shaFile(path.join(target, 'build/web-mobile/index.html'));
    buildClaim = p.report && p.report.stats && p.report.stats.build && p.report.stats.build.indexSha256;
  } else {
    const sf = p.report && p.report.stats && p.report.stats.singlefile;
    if (sf && sf.file) {
      const rel = String(sf.file).replace(/^.*delivery\/runs\/[^/]+\//, '');
      buildActual = shaFile(path.join(target,'dist',path.basename(rel)));
      buildClaim = sf.sha256 || null;
    }
  }
  const unavailable = name => p.report?.checks?.some(c=>c.name===name && c.status==='unevaluated');
  if (unavailable('build')) add('A5-build',null,'本次未构建，旧产物不作为证据');
  else if (buildActual && buildClaim) add('A5-build', buildActual === buildClaim, buildActual === buildClaim ? '构建产物 sha256 与报告一致' : `构建产物哈希与报告不一致（产物=${String(buildActual).slice(0, 12)}… 报告=${String(buildClaim).slice(0, 12)}…）`);
  else if (!buildActual) add('A5-build', false, '找不到构建产物（build/web-mobile/index.html 或单文件）', 'fail');
  else add('A5-build', null, '报告没有记录构建哈希，无法核对', 'warn');

  /* A6 报告与 latest-run 一致 */
  if (!skipped.has('A6')) {
  const reportRun = p.report && (p.report.runId || (p.report.reportPath && /runs\/([^/]+)/.exec(p.report.reportPath) || [])[1]);
  const latestRun = p.latestRun?.checkRun || p.latestRun?.runId;
  if (reportRun && latestRun) add('A6-run', reportRun === latestRun, reportRun === latestRun ? `报告与 latest-run 都是 ${reportRun}` : `报告 runId=${reportRun} 与 latest-run=${latestRun} 不一致（可能读过旧报告）`);
  else if (!p.report) add('A6-run', null, '没有自检报告（先跑 game_check）', 'fail');
  }

  /* A7 traceability 证据诚实 */
  if (skipped.has('A7')) { /* 本轮报告尚未回填追溯（check 内部预审） */ }
  else if (p.trace && Array.isArray(p.trace.rows)) {
    const reportChecks = Object.fromEntries(((p.report && p.report.checks) || []).map((c) => [c.name, c.status]));
    const bad = [];
    for (const row of p.trace.rows) {
      for (const t of row.tests || []) {
        const ev = t.evidence;
        if (!ev) continue;
        if (ev.status === 'pass') {
          if (!ev.runId) bad.push(t.testId + ' 声称 pass 但没有 runId');
          else if (p.report?.runId && ev.runId !== p.report.runId) bad.push(t.testId+' 引用了旧运行');
          else if (ev.check && reportChecks[ev.check] !== 'pass') bad.push(`${t.testId} 声称 ${ev.check}:pass，但报告里是 ${reportChecks[ev.check] || '缺失'}`);
          else if (!fs.existsSync(path.join(target, 'delivery/runs', ev.runId))) bad.push(t.testId + ' 引用的 run 目录不存在：' + ev.runId);
        }
      }
    }
    add('A7-traceability', bad.length === 0, bad.length ? bad.slice(0, 6).join('；') : `${p.trace.rows.length} 行追溯的 pass 证据均可核对`);
  } else add('A7-traceability', null, '没有 design/traceability.json', 'warn');

  /* A8 门禁诚实：pass 必须有证据，关键门禁必须有对应 stats */
  if (skipped.has('A8')) { /* 门禁尚未生成（check 内部预审） */ }
  else if (p.studio && Array.isArray(p.studio.gates)) {
    const bad = [];
    const stats = (p.report && p.report.stats) || {};
    for (const g of p.studio.gates) {
      if (g.status !== 'pass') continue;
      if (!g.evidence || String(g.evidence).trim().length < 2) bad.push(g.id + ' pass 但证据为空');
      if (['G16', 'G17', 'G18', 'G19', 'G21', 'G22'].includes(g.id)) {
        if (g.id === 'G16' && !(stats.build && stats.build.ok) && !(stats.singlefile && stats.singlefile.kb)) bad.push('G16 pass 但报告无构建 stats');
        if (g.id === 'G17' && !(stats.sim && stats.sim.wins != null)) bad.push('G17 pass 但报告无逐关 stats');
        if (g.id === 'G18' && !(stats.sim && stats.sim.idleWins != null)) bad.push('G18 pass 但报告无摆烂 stats');
        if (g.id === 'G19' && !(stats.browser && (stats.browser.ok || stats.browser.play || stats.browser.flow?.ok))) bad.push('G19 pass 但报告无浏览器 stats');
        if (g.id === 'G21' && !(stats.visual && stats.visual.ok != null)) bad.push('G21 pass 但报告无视觉清单 stats');
        if (g.id === 'G22' && !(stats.botBatch && stats.botBatch.ok != null)) bad.push('G22 pass 但报告无 bot 批量 stats');
      }
    }
    add('A8-gates', bad.length === 0, bad.length ? bad.slice(0, 6).join('；') : `${p.studio.gates.filter((g) => g.status === 'pass').length} 个 pass 门禁都有证据/统计支撑`);
  } else add('A8-gates', null, '没有 production/studio.json（先跑 game_check/game_docs）', 'warn');

  /* A9 截图新鲜度 */
  const shotsDir = path.join(target, 'shots');
  let shots = [];
  try { shots = fs.readdirSync(shotsDir).filter((f) => /\.(png|jpg)$/i.test(f)); } catch (e) { shots = []; }
  const startedAt = p.report && p.report.startedAt ? Date.parse(p.report.startedAt) : null;
  if (unavailable('browser')) add('A9-shots',null,'本次未运行浏览器');
  else if (!shots.length) add('A9-shots', false, 'shots/ 没有截图（G19 不能凭口头通过）', 'fail');
  else if (startedAt) {
    const stale = shots.filter((f) => { try { return fs.statSync(path.join(shotsDir, f)).mtimeMs < startedAt - 5000; } catch (e) { return true; } });
    add('A9-shots', stale.length === 0, stale.length === 0 ? `截图 ${shots.length} 张，均为本次运行之后` : `有 ${stale.length} 张截图早于本次报告（可能是旧图）：` + stale.slice(0, 4).join(','));
  } else add('A9-shots', null, '报告没有 startedAt，无法判断截图新鲜度', 'warn');

  if (p.engine==='html' && p.gameJson.architecture==='xiaobao-native') {
    const flow = p.report?.browser?.flow;
    const actions = flow?.events || [];
    const taps = actions.map(a=>a.label);
    const valid = flow?.ok && flow.input==='touch' && actions.some(a=>a.action==='reload' && a.music===false)
      && ['设置','level-1','pause','继续','开始游戏'].every(s=>taps.includes(s));
    add('A10-touch',unavailable('browser') ? null : !!valid, valid ? '触控与刷新证据已核对' : '缺少触控或存档证据');
    const missing = [...(p.gameJson.plan?.gaps || []),...(p.gameJson.plan?.pendingSources || []),...(p.gameJson.plan?.unmapped || [])];
    if (missing.length) add('A13-coverage',null,'待定制列 '+missing.join(', '));
  }

  /* A10 运行时探针（native）：摆烂必须输、机器人必须真的在操作 */
  if (p.isNative) {
    try {
      const ruleFile = path.join(target, 'assets/scripts/rules', content.genre + '.ts');
      const ruleSrc = readText(ruleFile);
      if (!ruleSrc) add('A10-probe', false, '找不到规则文件：' + ruleFile);
      else {
        const mod = await import('data:text/javascript;base64,' + Buffer.from(ruleSrc).toString('base64'));
        if (typeof mod.createRule !== 'function') add('A10-probe', false, '规则层没有导出 createRule');
        else {
          const level = content.levels[0];
          const W = content.designResolution.width, H = content.designResolution.height;
          const mk = (player) => {
            const rule = mod.createRule({ content, level, levelId: level.id, W, H, rng: new RNG('audit:' + level.id), save: { settings: {}, data: {} }, sfx() {}, toast() {} });
            rule.init();
            let frames = 0, acted = 0;
            while (rule.status === 'playing' && frames < (player ? 180 : 40) * 60) {
              if (player) { const before = JSON.stringify(rule.debug ? rule.debug() : {}); rule.bot(1 / 60); if (JSON.stringify(rule.debug ? rule.debug() : {}) !== before) acted++; }
              rule.update(1 / 60); frames++;
            }
            return { status: rule.status, seconds: frames / 60, acted, dbg: rule.debug ? rule.debug() : {} };
          };
          const idle = mk(false), bot = mk(true);
          const idleOk = idle.status !== 'won';
          const botActed = bot.acted > 0 || (bot.dbg && ((bot.dbg.merges || 0) + (bot.dbg.kills || 0) + (bot.dbg.boosts || 0) + (bot.dbg.hits || 0) > 0));
          add('A10-probe', idleOk && botActed, idleOk ? (botActed ? `摆烂 ${idle.status}；机器人有真实操作（${bot.status}，动作 ${bot.acted} 次）` : '机器人没有产生任何操作，疑似空跑桩') : '摆烂 40s 仍能通关，难度/规则可疑');
        }
      }
    } catch (e) { add('A10-probe', false, '规则层探测失败：' + String(e && e.message || e)); }
  }

  /* A11 边界契约（划边界） */
  const contract = fs.existsSync(path.join(target, 'AGENT-CONTRACT.md'));
  if (!contract) warnings.push('缺少 AGENT-CONTRACT.md（老工程）：建议重新 forge 以生成边界契约');
  add('A11-contract', contract, contract ? '存在 AGENT-CONTRACT.md（生成物/可改/禁止项已声明）' : '缺少 AGENT-CONTRACT.md', 'warn');

  /* A12 占位内容 */
  const placeholderHits = [];
  const scan = (text, name) => { if (!text) return; const m = String(text).match(/TODO|FIXME|占位|待定|placeholder/gi); if (m) placeholderHits.push(name + ':' + [...new Set(m.map((x) => x.toLowerCase()))].join('/')); };
  scan(p.isNative ? readText(path.join(target, 'assets/scripts/game/content.ts')) : readText(path.join(target, 'js/content.js')), 'content');
  if (p.spec) scan(JSON.stringify(p.spec), 'spec');
  add('A12-placeholders', placeholderHits.length === 0, placeholderHits.length ? '发现占位标记：' + placeholderHits.join('；') : '内容与规格未发现占位标记', 'warn');

  const fails = checks.filter((c) => c.status === 'fail');
  const incomplete = checks.some((c) => c.status === 'unevaluated');
  const status = fails.length ? 'fail' : incomplete ? 'incomplete' : 'pass';
  return finish(target, { ok: status === 'pass', status, checks, warnings }, p, write, { specPath });
}

function finish(target, result, p, write, extra = {}) {
  const out = {
    ok: result.status === 'pass', status: result.status,
    dir: target, runtime: p && p.runtime, engine: p && p.engine,
    runId: (p && p.report && p.report.runId) || null,
    spec: p && p.spec ? { gameId: p.spec.gameId, title: p.spec.title, levels: p.spec.levels && p.spec.levels.table ? p.spec.levels.table.length : null } : null,
    checks: result.checks || [], warnings: result.warnings || [],
    counts: { pass: (result.checks || []).filter((c) => c.status === 'pass').length, fail: (result.checks || []).filter((c) => c.status === 'fail').length, unevaluated: (result.checks || []).filter((c) => c.status === 'unevaluated').length },
    auditedAt: new Date().toISOString(),
    ...extra,
  };
  if (write && p && p.dir) {
    try { fs.mkdirSync(path.join(p.dir, 'delivery'), { recursive: true }); fs.writeFileSync(path.join(p.dir, 'delivery/audit.json'), JSON.stringify(out, null, 2) + '\n'); } catch (e) { /* ignore */ }
  }
  return out;
}

export function summarizeAudit(a) {
  const bad = (a.checks || []).filter((c) => c.status !== 'pass');
  if (!bad.length) return `独立审计通过（${(a.checks || []).length} 项）`;
  return `独立审计 ${a.status}：` + bad.slice(0, 5).map((c) => c.id + '=' + c.status).join('、');
}
