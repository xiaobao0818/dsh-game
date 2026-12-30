#!/usr/bin/env node
/* =========================================================================
 * regress.mjs —— 仓库级回归入口（把「快速检查」与「需要 Cocos Creator 的构建检查」分开）
 *
 *   node engine/tools/regress.mjs --fast        # 一键：解析/规格/规则仿真 + 6 个 HTML 样例（不跑浏览器）
 *   node engine/tools/regress.mjs --cocos       # 6 个 Cocos 样例：清理目录 → 构建 → 无头冒烟
 *   node engine/tools/regress.mjs --fixcases    # 已知缺陷用例（旧产物误报/跳过浏览器/方向/60 关放置经营）
 *   node engine/tools/regress.mjs --all [--json out.json]
 *
 * 证据目录：evidence/regress/<runId>/
 *   summary.json       本次每条用例的命令、退出码、耗时、关键产物
 *   <case>/...         该用例的 stdout/stderr 与报告副本
 * 退出码：0 全绿；1 有失败
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { newRunId } from '../lib/run.mjs';

const ENGINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(ENGINE, '..');
const argv = process.argv.slice(2);
const has = (k) => argv.includes('--' + k);
const RUN_ID = newRunId();
const OUT = path.join(REPO, 'evidence', 'regress', RUN_ID);
fs.mkdirSync(OUT, { recursive: true });
const CASES = [];

function runNode(script, args, opts = {}) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const p = spawn(process.execPath, [script, ...args], { cwd: opts.cwd || REPO, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...(opts.env || {}) } });
    let out = '', err = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    const timer = setTimeout(() => { try { p.kill('SIGKILL'); } catch (e) { /* ignore */ } }, opts.timeout || 600000);
    p.on('error', (e) => { clearTimeout(timer); resolve({ code: -2, out, err: String(e && e.message || e), ms: Date.now() - t0 }); });
    p.on('close', (code) => { clearTimeout(timer); resolve({ code, out, err, ms: Date.now() - t0 }); });
  });
}

function record(name, kind, cmd, result, extra = {}) {
  const dir = path.join(OUT, name.replace(/[^\w.-]+/g, '_'));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'stdout.log'), result.out || '');
  fs.writeFileSync(path.join(dir, 'stderr.log'), result.err || '');
  const row = { name, kind, cmd, exit: result.code, ms: result.ms, ok: result.code === 0, ...extra };
  CASES.push(row);
  const icon = row.ok ? '✅' : '❌';
  console.log(`${icon} ${name} (${kind}) exit=${row.exit} ${(row.ms / 1000).toFixed(1)}s ${extra.note || ''}`);
  return row;
}

async function copySample(src, name) {
  const dst = path.join(REPO, 'evidence', 'regress', RUN_ID, 'work', name);
  fs.rmSync(dst, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.cpSync(path.join(REPO, src), dst, { recursive: true });
  return dst;
}

/* ------------------------------ 1. 快速用例（需要 Chrome，无需 Cocos） ------------------------------ */
async function fastCases() {
  // 1.1 一句话解析：方向必须吃进描述里的横/竖屏
  let r = await runNode(path.join(ENGINE, 'forge.mjs'), ['plan', '--brief', '火锅店合成塔防，24关，手机横屏']);
  let plan = null;
  try { plan = JSON.parse(r.out).plan; } catch (e) { plan = null; }
  const orientationOk = !!plan && plan.orientation === 'landscape' && plan.orientationReason === 'brief(横屏)';
  record('plan.orientation', 'fast', 'forge plan --brief ...手机横屏', { ...r, code: orientationOk ? 0 : 1, err: orientationOk ? '' : 'orientation=' + (plan && plan.orientation) + ' reason=' + (plan && plan.orientationReason) }, { note: orientationOk ? '横屏生效' : '方向未生效' });

  // 1.2 规格校验 + 类型化规则
  for (const sample of ['tower-merge', 'hook-salvage']) {
    const spec = path.join(REPO, 'samples', sample, 'design', 'game-spec.json');
    if (!fs.existsSync(spec)) { record('spec.' + sample, 'fast', 'validate-spec', { code: 1, out: '', err: '缺少 ' + spec, ms: 0 }, { note: '先跑 spec' }); continue; }
    const v = await runNode(path.join(ENGINE, 'forge.mjs'), ['validate-spec', '--spec', spec]);
    let j = null; try { j = JSON.parse(v.out); } catch (e) { j = null; }
    const ok = !!j && j.ok && j.summary && j.summary.levels >= 6;
    record('spec.' + sample, 'fast', 'validate-spec --spec ' + spec, { ...v, code: ok ? 0 : 1 }, { note: ok ? '需求 ' + j.summary.requirements + ' / 关卡 ' + j.summary.levels : '规格校验失败' });
  }

  // 1.3 原生规则层逐关仿真（两款游戏，默认关卡表）
  for (const genre of ['merge', 'hook']) {
    const json = path.join(OUT, 'native-sim-' + genre + '.json');
    const v = await runNode(path.join(ENGINE, 'tools', 'native-sim.mjs'), ['--engine', '--genre', genre, '--json', json]);
    let j = null; try { j = JSON.parse(fs.readFileSync(json, 'utf8')); } catch (e) { j = null; }
    const ok = !!j && j.ok && j.idleWins === 0;
    record('native-sim.' + genre, 'fast', 'native-sim --engine --genre ' + genre, { ...v, code: ok ? 0 : 1 }, { note: j ? `通关 ${j.wins}/${j.total}，摆烂 ${j.idleWins}/${j.idleTotal}` : '无结果' });
  }

  // 1.3.1 规则断言 + 属性测试（v2.1）
  {
    const json = path.join(OUT, 'native-rule-test.json');
    const v = await runNode(path.join(ENGINE, 'tools', 'native-rule-test.mjs'), ['--json', json]);
    let j = null; try { j = JSON.parse(fs.readFileSync(json, 'utf8')); } catch (e) { j = null; }
    record('rules.assertions', 'fast', 'native-rule-test', { ...v, code: v.code === 0 ? 0 : 1 }, { note: j ? `${j.passed}/${j.total} 通过（含属性测试）` : '无结果' });
  }
  // 1.3.2 视觉清单纯函数测试（v2.1）
  {
    const json = path.join(OUT, 'visual-test.json');
    const v = await runNode(path.join(ENGINE, 'tools', 'visual-test.mjs'), ['--json', json]);
    let j = null; try { j = JSON.parse(fs.readFileSync(json, 'utf8')); } catch (e) { j = null; }
    record('visual.assertions', 'fast', 'visual-test', { ...v, code: v.code === 0 ? 0 : 1 }, { note: j ? `${j.passed}/${j.total} 通过（含随机布局）` : '无结果' });
  }

  // 1.4 旧版工程的回归，保留原始源码和美术，用最新自检跑触控流程
  const htmlSamples = ['01-zombie-defense', '02-star-survivor', '03-hotpot-merge', '04-parking-sort', '05-deepsea-hook', '06-streamer-idle','07-webgl-runner','08-webgl-ring','09-webgl-stack','10-steam-brick'];
  for (const s of htmlSamples) {
    const dir = await copySample('examples/' + s, 'html-' + s);
    const v = await runNode(path.join(ENGINE, 'forge.mjs'), ['check', '--dir', dir], { timeout: 300000 });
    let j = null; try { j = JSON.parse(v.out); } catch (e) { j = null; }
    const ok = v.code === 0 && j?.report?.delivery?.status === 'pass' && j.report.browser?.flow?.ok;
    record('html.' + s, 'fast', 'forge check --dir <copy>（含无头浏览器）', { ...v, code: ok ? 0 : 1 }, {
      note: j && j.report ? 'checks=' + (j.report.checks || []).map((c) => c.name + ':' + c.status).join(',') + ' delivery=' + (j.report.delivery || {}).status : '无回执',
      workdir: path.relative(REPO, dir),
    });
  }
}

/* ------------------------------ 2. Cocos 样例（需要 Creator） ------------------------------ */
async function cocosCases() {
  const samples = ['01-zombie-defense', '02-star-survivor', '03-hotpot-merge', '04-parking-sort', '05-deepsea-hook', '06-streamer-idle','07-webgl-runner','08-webgl-ring','09-webgl-stack','10-steam-brick'];
  for (const s of samples) {
    const dir = await copySample('examples/cocos/' + s, 'cocos-' + s);
    const v = await runNode(path.join(ENGINE, 'forge.mjs'), ['check', '--dir', dir], { timeout: 600000 });
    let j = null; try { j = JSON.parse(v.out); } catch (e) { j = null; }
    record('cocos.' + s, 'cocos', 'forge check --dir <copy>', { ...v, code: v.code === 0 ? 0 : 1 }, {
      note: j && j.report ? (j.report.checks || []).map((c) => c.name + ':' + c.status).join(',') : '无回执',
      workdir: path.relative(REPO, dir),
    });
  }
}

/* ------------------------------ 3. 已知缺陷用例 ------------------------------ */
async function fixCases() {
  // 3.1 预放旧绿报告 + 本次内容损坏 → 必须报本次失败，不能绿
  {
    const dir = await copySample('examples/01-zombie-defense', 'fix-stale-report');
    const oldReport = path.join(dir, 'check-report.json');
    fs.writeFileSync(oldReport, JSON.stringify({ ok: true, staleMarker: 'old-green-report', checks: [{ name: 'browser', ok: true }] }, null, 2));
    const oldDist = path.join(dir, 'dist');
    fs.mkdirSync(oldDist, { recursive: true });
    fs.writeFileSync(path.join(oldDist, 'OLD.html'), '<!doctype html><title>OLD GREEN</title>');
    // 制造本次失败：内容脚本语法损坏
    const contentFile = path.join(dir, 'js/content.js');
    fs.writeFileSync(contentFile, fs.readFileSync(contentFile, 'utf8') + '\nthis is not valid javascript {{{\n');
    const v = await runNode(path.join(ENGINE, 'forge.mjs'), ['check', '--dir', dir], { timeout: 300000 });
    let j = null; try { j = JSON.parse(v.out); } catch (e) { j = null; }
    const ok = v.code === 1 && !!j && j.ok === false && j.delivery && j.delivery.status === 'fail'
      && j.runId && JSON.parse(fs.readFileSync(oldReport, 'utf8')).staleMarker === 'old-green-report';
    record('fix.stale-report', 'fix', '预放旧绿报告/旧 dist + 本次内容损坏 → forge check', { ...v, code: ok ? 0 : 1 }, {
      note: ok ? '本次失败如实报告（exit 1），旧报告没有被当成结果' : '仍误报：' + JSON.stringify(j && { ok: j.ok, delivery: j.delivery, checks: j.report && j.report.checks }),
      runId: j && j.runId,
    });
  }

  // 3.2 预放旧 Cocos 构建 + 没有 Cocos → 构建必须是「未评估」，旧产物不能变成本次通过
  {
    const dir = await copySample('examples/cocos/01-zombie-defense', 'fix-stale-build');
    const oldIndex = path.join(dir, 'build/web-mobile/index.html');
    fs.mkdirSync(path.dirname(oldIndex), { recursive: true });
    fs.writeFileSync(oldIndex, '<!doctype html><title>OLD BUILD</title>');
    const v = await runNode(path.join(ENGINE, 'forge.mjs'), ['check', '--dir', dir], { timeout: 300000, env: { COCOS_CREATOR: '/nonexistent/CocosCreator' } });
    let j = null; try { j = JSON.parse(v.out); } catch (e) { j = null; }
    const buildCheck = j && j.report && (j.report.checks || []).find((c) => c.name === 'build');
    const stillOld = fs.existsSync(oldIndex) && /OLD BUILD/.test(fs.readFileSync(oldIndex, 'utf8'));
    const ok = v.code === 2 && !!j && j.delivery && j.delivery.status === 'incomplete' && buildCheck && buildCheck.status === 'unevaluated' && stillOld;
    record('fix.stale-build', 'fix', '预放旧 build/web-mobile + 无 Cocos → forge check', { ...v, code: ok ? 0 : 1 }, {
      note: ok ? '构建未评估 / 交付未完成（exit 2），旧构建没有被当成本次产物' : '判定不对：' + JSON.stringify({ exit: v.code, build: buildCheck, stillOld }),
      runId: j && j.runId,
    });
  }

  // 3.3 --no-browser 必须是「未评估 / 未完成」，不是通过
  {
    const dir = await copySample('examples/03-hotpot-merge', 'fix-no-browser');
    const v = await runNode(path.join(ENGINE, 'forge.mjs'), ['check', '--dir', dir, '--no-browser'], { timeout: 300000 });
    let j = null; try { j = JSON.parse(v.out); } catch (e) { j = null; }
    const browser = j && j.report && j.report.browser;
    const ok = v.code === 2 && !!j && j.delivery && j.delivery.status === 'incomplete' && browser && browser.status === 'unevaluated';
    record('fix.no-browser', 'fix', 'forge check --no-browser', { ...v, code: ok ? 0 : 1 }, { note: ok ? 'exit 2 / incomplete / browser unevaluated' : '--no-browser 语义不对：exit ' + v.code });
  }

  // 3.35 独立审计负向：篡改内容/产物/截图/门禁/清单/桩，审计必须抓到
  {
    const original=await runNode(path.join(ENGINE,'tools','original-test.mjs'),[]);
    record('fix.original','fix','原创规则、隔离执行、输入重放与模型修复',original);
    const native = await runNode(path.join(ENGINE,'tools','native-js-test.mjs'),[]);
    record('fix.native-js','fix','native-js-test（生成、调参、事务、独立审计）',native);
    const plugin = await runNode(path.join(ENGINE,'tools','plugin-mock-test.mjs'),[]);
    record('fix.plugin','fix','plugin-mock-test（11 项工具）',plugin);
  }
  // Cocos evidence requires an actual exported build. Retain the original
  // mutation suite on its own path in addition to the clean-clone JS tests.
  if (wants.cocos || fs.existsSync(path.join(REPO,'samples/tower-merge/build/web-mobile/index.html'))) {
    const out = path.join(OUT, 'audit-tamper');
    const v = await runNode(path.join(ENGINE, 'tools', 'evidence-v21.mjs'), ['--project', path.join(REPO, 'samples/tower-merge'), '--out', out], { timeout: 600000 });
    let j = null; try { j = JSON.parse(fs.readFileSync(path.join(out, 'audit-tamper.json'), 'utf8')); } catch (e) { j = null; }
    record('fix.audit-tamper', 'fix', 'evidence-v21（6 种造假 + 恢复）', { ...v, code: v.code === 0 ? 0 : 1 }, { note: j ? `${j.totals.passed}/${j.totals.total} 篡改均被审计抓住` : '无结果' });
  }

  // 3.4 互斥锁语义（单元级）+ 同目录并发（CLI 级）
  {
    const lockMod = await import('../lib/run.mjs');
    const dir = await copySample('examples/04-parking-sort', 'fix-lock');
    let lock = null, busy = null, stale = null, releaseOk = false;
    try {
      lock = lockMod.acquireLock(dir);
      try { lockMod.acquireLock(dir); busy = 'second-acquire-succeeded'; } catch (e) { busy = e && e.code; }
      lock.release(); releaseOk = true;
      // 伪造死进程锁：必须能回收
      const lockFile = path.join(dir, '.dsh-run.lock');
      fs.writeFileSync(lockFile, JSON.stringify({ pid: 999999, runId: 'stale', at: Date.now() - 6 * 3600 * 1000 }));
      const reclaimed = lockMod.acquireLock(dir);
      reclaimed.release();
      stale = 'reclaimed';
    } catch (e) { stale = 'error:' + String(e && e.message || e); }
    // CLI 级并发：允许一个被锁拒绝，但不允许两个都写坏（latest-run 必须指向其中一次）
    const a = runNode(path.join(ENGINE, 'forge.mjs'), ['check', '--dir', dir, '--no-browser'], { timeout: 300000 });
    await new Promise((r) => setTimeout(r, 120));
    const b = await runNode(path.join(ENGINE, 'forge.mjs'), ['check', '--dir', dir, '--no-browser'], { timeout: 300000 });
    const ra = await a;
    let ja = null, jb = null;
    try { ja = JSON.parse(ra.out); } catch (e) { ja = null; }
    try { jb = JSON.parse(b.out); } catch (e) { jb = null; }
    const latest = fs.existsSync(path.join(dir, 'delivery/latest-run.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'delivery/latest-run.json'), 'utf8')) : null;
    const latestOk = !!latest && [ja, jb].some((x) => x && x.runId === latest.runId);
    const cliOk = (ra.code === 0 || ra.code === 2) || (b.code === 0 || b.code === 2);
    const ok = busy === 'E_BUSY' && releaseOk && stale === 'reclaimed' && cliOk && latestOk;
    record('fix.lock', 'fix', '互斥锁单元语义 + 同目录并发 check', { ...b, code: ok ? 0 : 1 }, {
      note: ok ? '第二个持锁者被拒绝（E_BUSY）、死锁可回收、并发后 latest-run 合法' : '锁/并发语义不对：' + JSON.stringify({ busy, releaseOk, stale, cliOk, latestOk, latest: latest && latest.runId }),
      out: b.out + '\n--- first run exit=' + ra.code,
    });
  }
}

/* ------------------------------ 收集 ------------------------------ */
const wants = {
  fast: has('fast') || has('all') || (!has('cocos') && !has('fixcases')),
  cocos: has('cocos') || has('all'),
  fixcases: has('fixcases') || has('all'),
};
if (wants.fast) await fastCases();
if (wants.cocos) await cocosCases();
if (wants.fixcases) await fixCases();

const failed = CASES.filter((c) => !c.ok);
const summary = {
  runId: RUN_ID, startedAt: new Date().toISOString(), repo: REPO,
  node: process.version, cases: CASES,
  totals: { total: CASES.length, passed: CASES.length - failed.length, failed: failed.length },
  modes: Object.entries(wants).filter(([, v]) => v).map(([k]) => k),
};
const summaryFile = path.join(OUT, 'summary.json');
fs.writeFileSync(summaryFile, JSON.stringify(summary, null, 2) + '\n');
const jsonOut = argv.includes('--json') ? argv[argv.indexOf('--json') + 1] : '';
if (jsonOut) fs.writeFileSync(path.resolve(jsonOut), JSON.stringify(summary, null, 2) + '\n');
console.log(`\n回归汇总：${summary.totals.passed}/${summary.totals.total} 通过，证据在 ${path.relative(REPO, OUT)}/summary.json`);
if (failed.length) { console.log('失败用例：'); for (const f of failed) console.log(' ❌', f.name, '→', f.cmd); }
process.exit(failed.length ? 1 : 0);
