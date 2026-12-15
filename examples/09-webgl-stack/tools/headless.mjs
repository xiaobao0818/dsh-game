#!/usr/bin/env node
/* =========================================================================
 * 浏览器冒烟测试：静态服务 + 无头 Chrome/CDP（HTML5 工程或单文件）
 *
 *   node tools/headless.mjs [--project <dir>] [--page dist/x.html]
 *                           [--shot out.png] [--level 3] [--w 1280 --h 720]
 *                           [--eval "表达式"] [--click "x,y;x,y"] [--wait 900]
 *                           [--script steps.json] [--json report.json]
 *
 * 断言：无 Runtime.exceptionThrown / console.error / Log error；把诊断输出成 JSON：
 *   { ok, errors, warnings, diag:{scene,level,status,fps,viewport,buttons,save}, shots, durationMs }
 * 退出码：0 = 通过；1 = 断言失败；2 = 环境缺失（Chrome 不存在 / CDP 未就绪）
 * ========================================================================= */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const has = (k) => argv.includes('--' + k);
const ROOT = path.resolve(arg('project', path.resolve(HERE, '..')));
const PORT = parseInt(arg('port', '0'), 10);
const DEBUG = parseInt(arg('debug', '0'), 10);
const W = parseInt(arg('w', '1280'), 10);
const H = parseInt(arg('h', '720'), 10);
const WAIT = parseInt(arg('wait', '900'), 10);
const SHOT = arg('shot', '');
const SHOT_DIR = arg('shotdir', '');
const EVAL = arg('eval', '');
const AFTER = parseInt(arg('afterwait', '400'), 10);
const LEVEL = arg('level', '');
const CLICKS = arg('click', '');
const PAGE = arg('page', 'index.html');
const JSON_OUT = arg('json', '');
const SCRIPT = arg('script', '');
const RELOAD = has('reload');
const report = { ok: true, project: ROOT, page: PAGE, errors: [], warnings: [], diag: null, steps: [], shots: {}, durationMs: 0 };
const fail = (m) => { report.ok = false; report.errors.push(String(m)); };
const warn = (m) => report.warnings.push(String(m));
const CHROME = process.env.CHROME || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].find((p) => fs.existsSync(p));
function finish(code) {
  report.ok = report.ok && report.errors.length === 0;
  report.durationMs = Date.now() - started;
  const json = JSON.stringify(report, null, 2);
  if (JSON_OUT) { try { fs.mkdirSync(path.dirname(path.resolve(JSON_OUT)), { recursive: true }); fs.writeFileSync(path.resolve(JSON_OUT), json); } catch (e) { /* ignore */ } }
  console.log(json.length > 6000 && !JSON_OUT ? json.slice(0, 6000) + '\n…' : json);
  process.exit(code);
}
const started = Date.now();
if (!CHROME) { fail('未找到 Chrome/Chromium；可设置 CHROME 环境变量'); report.diag = { envMissing: 'chrome' }; finish(2); }

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent((req.url || '/').split('?')[0]);
  if (p === '/') p = '/index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('404'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => srv.listen(PORT, '127.0.0.1', r));
const ACTUAL_PORT = srv.address().port;

const userData = fs.mkdtempSync('/tmp/gs-chrome-');
const proc = spawn(CHROME, [
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${userData}`,
  `--window-size=${W},${H}`, '--hide-scrollbars', '--disable-gpu', '--no-first-run', '--enable-unsafe-swiftshader',
  '--no-default-browser-check', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
  'about:blank',
], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let cleanupDone = false;
function cleanup() {
  if (cleanupDone) return; cleanupDone = true;
  try { proc.kill('SIGKILL'); } catch (e) { /* ignore */ }
  try { srv.close(); } catch (e) { /* ignore */ }
  try { fs.rmSync(userData, { recursive: true, force: true }); } catch (e) { /* ignore */ }
}

const DIAG_EXPR = `(()=>{const g=window.__game; if(!g) return {ok:false}; const bs=(g.buttons||[]).map(b=>({w:Math.round((b.r&&b.r.w)||0),h:Math.round((b.r&&b.r.h)||0),disabled:!!b.disabled})); return {ok:true, scene:g.scene, level:g.levelId, status:g.rule&&g.rule.status, fps:Math.round(g.fps||0), W:g.W, H:g.H, portrait:!!g.portrait, viewport:{w:window.innerWidth,h:window.innerHeight,dpr:window.devicePixelRatio||1}, buttons:bs, minButtonH:bs.length?Math.min(...bs.map(b=>b.h)):null, rule:g.rule&&g.rule.debug?g.rule.debug():null, save:g.save?{unlocked:g.save.data.unlocked,stars:Object.keys(g.save.data.stars||{}).length,totalClears:g.save.data.totalClears,settings:g.save.settings}:null};})()`;

let websocket = null;
try {
  let target = null;
  let devPort = 0;
  const portFile = path.join(userData, 'DevToolsActivePort');
  for (let i = 0; i < 150; i++) {
    try {
      if (!devPort) {
        const lines = fs.readFileSync(portFile, 'utf8').trim().split('\n');
        devPort = parseInt(lines[0], 10) || 0;
      }
      if (devPort) {
        const list = await (await fetch(`http://127.0.0.1:${devPort}/json/list`)).json();
        target = list.find((t) => t.type === 'page');
        if (target) break;
      }
    } catch (e) { /* retry */ }
    await sleep(120);
  }
  if (!target) throw Object.assign(new Error('CDP target 未就绪'), { env: true });
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  websocket = ws;
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const cbs = new Map();
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && cbs.has(d.id)) { cbs.get(d.id)(d); cbs.delete(d.id); return; }
    if (d.method === 'Runtime.exceptionThrown') {
      const ex = d.params.exceptionDetails;
      fail('EXC ' + (ex.exception?.description || ex.text) + (ex.url ? ' @' + ex.url + ':' + ex.lineNumber : ''));
    } else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') {
      fail('console.error ' + d.params.args.map((a) => a.value ?? a.description ?? a.type).join(' '));
    } else if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') {
      const t = d.params.entry.text;
      if (!/404|Failed to load resource/.test(t)) fail('log ' + t);
    }
  };
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; cbs.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  const evalJS = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    const ex = r.result && r.result.exceptionDetails;
    if (ex) throw new Error('EVAL ' + (ex.exception?.description || ex.text));
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  const shot = async (name) => {
    const file = path.isAbsolute(name) ? name : path.join(SHOT_DIR || path.join(ROOT, 'shots'), name.endsWith('.png') ? name : name + '.png');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const r = await send('Page.captureScreenshot', { format: 'png' });
    const buf = Buffer.from(r.result.data, 'base64');
    fs.writeFileSync(file, buf);
    report.shots[path.basename(file)] = { file, bytes: buf.length };
    if (buf.length < 2000) warn('截图疑似空白：' + file);
    return file;
  };
  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 2, mobile: W < H });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const goto = async () => {
    await send('Page.navigate', { url: `http://127.0.0.1:${ACTUAL_PORT}/${PAGE.split('/').map(encodeURIComponent).join('/')}` });
    await sleep(WAIT);
  };
  await goto();

  // 调试 API 就绪（等待最多 3s）
  let ready = false;
  for (let i = 0; i < 15; i++) {
    ready = await evalJS('!!(window.__game && window.__game.startLevel)');
    if (ready) break;
    await sleep(200);
  }
  if (!ready) fail('window.__game 未就绪');
  // 进入关卡（可选）
  if (LEVEL && ready) {
    const boot = `(()=>{const g=window.__game; if(!g) return 'no game'; g.begin&&g.begin(); const b=document.getElementById('boot'); if(b) b.remove();`;
    await evalJS(boot + `g.startLevel(${parseInt(LEVEL, 10)}); return 'ok'; })()`);
    await sleep(650);
  }
  if (CLICKS) {
    const pts = CLICKS.split(';').map((s) => s.split(',').map((n) => parseFloat(n)));
    for (const [x, y] of pts) {
      await evalJS(`window.__game.onDown(${x}, ${y}); window.__game.onUp(${x}, ${y});`);
      await sleep(180);
    }
  }
  if (EVAL) {
    const r = await evalJS(EVAL);
    if (r !== undefined) report.eval = r;
  }
  // 脚本化流程：[{action:'eval'|'click'|'wait'|'shot'|'reload'|'reloadAndRestore'|'expectScene', ...}]
  if (SCRIPT) {
    let steps;
    try { steps = JSON.parse(fs.readFileSync(SCRIPT, 'utf8')); } catch (e) { throw new Error('--script 读取失败：' + e.message); }
    for (const st of steps) {
      const t0 = Date.now();
      const entry = { action: st.action, label: st.label || '', ok: true };
      try {
        if (st.action === 'eval') {
          entry.result = await evalJS(st.expression);
          if (st.expect != null && entry.result !== st.expect) throw new Error(`expect ${JSON.stringify(st.expect)} got ${JSON.stringify(entry.result)}`);
        } else if (st.action === 'click') {
          await evalJS(`window.__game.onDown(${st.x},${st.y}); window.__game.onUp(${st.x},${st.y}); return 1;`);
        } else if (st.action === 'wait') {
          await sleep(st.ms || 300);
        } else if (st.action === 'shot') {
          entry.shot = await shot(st.name || ('step-' + report.steps.length));
        } else if (st.action === 'reload') {
          await goto();
        } else if (st.action === 'expectScene') {
          const d = await evalJS(DIAG_EXPR);
          entry.scene = d && d.scene;
          if (!d || d.scene !== st.scene) throw new Error(`scene 期望 ${st.scene}，实际 ${d && d.scene}`);
        } else if (st.action === 'fastForward') {
          entry.result = await evalJS(`window.__game.fastForward(${st.seconds || 600})`);
        } else {
          throw new Error('未知动作：' + st.action);
        }
      } catch (e) {
        entry.ok = false; entry.error = String(e && e.message || e); fail(`流程步骤「${entry.label || st.action}」失败：${entry.error}`);
      }
      entry.ms = Date.now() - t0;
      report.steps.push(entry);
    }
  }
  await sleep(AFTER);
  report.diag = await evalJS(DIAG_EXPR);
  if (SHOT) await shot(SHOT);
  if (!report.diag || report.diag.ok === false) fail('运行时诊断不可用（window.__game 缺失）');
  else {
    if (!report.diag.fps) warn('fps 未就绪');
    else if (report.diag.fps < 30) fail('FPS 过低：' + report.diag.fps);
    if (report.diag.viewport && (report.diag.viewport.w === 0 || report.diag.viewport.h === 0)) fail('视口尺寸为 0');
    if (report.diag.portrait !== (H > W)) warn(`方向与视口不一致：game.portrait=${report.diag.portrait}, 视口=${W}x${H}`);
  }
  cleanup();
  finish(report.ok && report.errors.length === 0 ? 0 : 1);
} catch (e) {
  cleanup();
  if (e && e.env) { fail('CDP 未就绪：' + e.message); report.diag = { envMissing: 'cdp' }; finish(2); }
  else { fail('HEADLESS FAILED: ' + String(e && e.message || e)); finish(1); }
}
