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
  `--window-size=${W},${H}`, '--hide-scrollbars', '--no-first-run', '--enable-unsafe-swiftshader',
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

  if (has('designer-test')) {
    const state = await evalJS('(()=>{const f=document.querySelector("iframe"),g=f.contentWindow.__game,b=document.querySelectorAll("#levels button"); if(!g||!b.length) throw Error("编辑器载入失败");b[1].click();const key=document.querySelector("input[type=number]"),value=Number(key.value)+1;key.value=value;key.dispatchEvent(new Event("input",{bubbles:true}));document.getElementById("play").click();return {level:g.levelId,key:key.name,expected:value,actual:g.content.levels[1][key.name],selected:b[1].getAttribute("aria-current"),exportable:!document.getElementById("export").disabled};})()');
    if (state.level!==2 || state.actual!==state.expected || !state.exportable || state.selected!=='true') fail('编辑器改动没有进入试玩关卡');
    await sleep(1900);
    if (SHOT) await shot(SHOT);
    report.editor = state;
    report.editor.bot = await evalJS('(()=>{document.getElementById("bot").click();return document.getElementById("status").textContent;})()');
    if (!/通关|失败/.test(report.editor.bot)) fail('编辑器试跑结果缺失');
    if (!await evalJS('(()=>{document.getElementById("reset").click();return document.getElementById("export").disabled;})()')) fail('撤销未清空改动');
    cleanup(); finish(report.ok ? 0 : 1);
  }
  // 调试 API 就绪（等待最多 3s）
  let ready = false;
  for (let i = 0; i < 15; i++) {
    ready = await evalJS('!!(window.__game && window.__game.startLevel)');
    if (ready) break;
    await sleep(200);
  }
  if (!ready) fail('window.__game 未就绪');
  // Hit the displayed canvas through Chrome's input pipeline. No game callbacks
  // are invoked here, so overlay, CSS sizing and input regressions are observable.
  async function tap(x,y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('无效点击坐标');
    const rect = await evalJS('(()=>{const g=window.__game,r=g.canvas.getBoundingClientRect();return [r.left,r.top,r.width/g.W,r.height/g.H]})()');
    const point = {x:rect[0]+x*rect[2],y:rect[1]+y*rect[3]};
    await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
    await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
  async function waitFor(expr,label) {
    for (let t=0;t<60;t++) {
      if (await evalJS('(()=>{const g=window.__game;return !!(g && ('+expr+'))})()')) return;
      await sleep(70);
    }
    throw new Error('交互未达到预期 ' + label);
  }
  async function press(label,expect) {
    // v1 boards expose only rectangles in drawing order. Resolve their actual
    // controls and perform the same touch and state assertions as on v3.
    const legacy = {'设置':3,'toggle-音乐':1,'关卡':1,'level-1':1,pause:0,'继续':1,'返回选关':3,'←':0,'开始游戏':0};
    const key = JSON.stringify(label);
    const find = '(g.buttons.some(b=>b.id||b.label) ? g.buttons.find(b=>!b.disabled && (b.label==='+key+' || b.id==='+key+')) : g.buttons['+legacy[label]+'])';
    await waitFor(find,label);
    const r = await evalJS('(()=>{const g=window.__game;return (' + find + ').r})()');
    await tap(r.x+r.w/2,r.y+r.h/2);
    await waitFor(expect,label);
    report.steps.push({action:'tap',label,scene:await evalJS('window.__game.scene')});
  }
  if (has('flow') && ready) {
    const boot = async () => {
      await tap(360,360);
      await waitFor("g.started && !document.getElementById('boot')",'启动');
    };
    await boot();
    await shot('title');
    await press('设置',"g.scene==='settings'");
    await press('toggle-音乐','g.save.settings.music===false');
    await goto();
    await waitFor('g.save.settings.music===false','刷新后保留静音设置');
    report.steps.push({action:'reload',music:false});
    await boot();
    await press('关卡',"g.scene==='levels'");
    await shot('levels');
    await press('level-1',"g.scene==='play' && g.levelId===1");
    await press('pause','g.paused');
    await press('继续','!g.paused');
    await press('pause','g.paused');
    await press('返回选关',"g.scene==='levels'");
    await press('←',"g.scene==='title'");
    await press('开始游戏',"g.scene==='play' && g.levelId===1");
    report.flow = {ok:true,input:'touch',steps:report.steps.length};
    if(await evalJS("window.__game.content.genre==='original'")){
      const hint=await evalJS('window.__game.rule.hint()');
      if(!hint)throw Error('首关没有可用于触控验收的输入');
      const before=await evalJS('JSON.stringify(window.__game.rule.state())');
      await tap(...hint);
      await waitFor('g.rule.debug().taps===1 && JSON.stringify(g.rule.state())!=='+JSON.stringify(before),'实际点击引发玩法状态变化');
      report.flow.original={taps:1,changed:true};
      report.steps.push({action:'tap',label:'original',point:hint});
    }
  }
  if(has('original-test')) {
    // Exercise the bundled game rather than injecting outcomes or writing a save.
    await press('pause','g.paused');
    await press('重开本关',"!g.paused && g.rule.debug().taps===0");
    const attempt=async lose=>{
      const path=lose?await evalJS('window.__game.content.original.loss'):[];
      const started=Date.now();
      let taps=0;
      while(Date.now()-started<45000){
        const s=await evalJS("(()=>{const g=window.__game;return {scene:g.scene,status:g.rule.status,win:g.result?.win,clears:g.save.data.totalClears}})()");
        if(s.scene==='result'){
          if(s.win===lose||s.clears!==(lose?0:1)||!taps)throw Error('结算或进度不符合预期 '+JSON.stringify(s));
          return taps;
        }
        if(s.scene==='play'&&s.status==='playing'){
          const p=lose?path[taps]:await evalJS('window.__game.rule.hint()');
          if(p){await tap(...p);taps++;}
        }
        await sleep(190);
      }
      throw Error('原创玩法首关超时');
    };
    const loss=await attempt(true);
    await press('再来一次',"g.scene==='play' && g.rule.debug().taps===0");
    const win=await attempt(false);
    const more=await evalJS('window.__game.content.levels.length>1');
    if(more)await press('下一关',"g.scene==='play' && g.levelId===2");
    else await press('查看总成绩',"g.scene==='ending'");
    await goto();
    await waitFor('g.save.data.unlocked===2 && g.save.data.totalClears===1','原创游戏进度持久化');
    report.progression={lossTaps:loss,wonTaps:win,retry:true,advance:more?'next':'ending',reload:true};
  }
  if (has('prism-test')) {
    const p=await evalJS('(()=>{const g=window.__game,l=g.content.levels[0];return {n:l.n,mirrors:l.mirrors}})()');
    const turn = async i=>{
      const [x,y]=p.mirrors[i];
      await tap(77+(x+.5)*566/p.n,318+(y+.5)*566/p.n);
      await sleep(130);
    };
    const getHint=async()=>{
      await tap(500,1084);
      await waitFor('g.rule.debug().hint>=0','高亮提示');
      return evalJS('window.__game.rule.debug().hint');
    };
    const correct=await getHint();
    await turn(1-correct);
    await tap(200,1084);
    await waitFor('g.rule.debug().steps===0','撤销错误操作');
    await turn(correct);
    await waitFor("g.scene==='result' && g.result.win && g.save.data.unlocked===2",'首关结算');
    await sleep(400);
    await press('下一关',"g.scene==='play' && g.levelId===2");
    await goto();
    await waitFor('g.save.data.unlocked===2 && g.save.data.totalClears===1','进度持久化');
    report.progression={win:true,undo:true,reload:true};
  }
  // 进入关卡（可选）
  if (LEVEL && ready) {
    const boot = `(()=>{const g=window.__game; if(!g) return 'no game'; g.begin&&g.begin(); const b=document.getElementById('boot'); if(b) b.remove();`;
    await evalJS(boot + `g.startLevel(${parseInt(LEVEL, 10)}); return 'ok'; })()`);
    await sleep(650);
  }
  if (CLICKS) {
    const pts = CLICKS.split(';').map((s) => s.split(',').map((n) => parseFloat(n)));
    for (const [x, y] of pts) {
      await tap(x,y);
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
          await tap(st.x,st.y);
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
  if (report.diag?.ok && has('flow')) {
    // Sample actual frame timestamps over a full interval, not the App's last
    // half-second (its simulation step is clamped after a slow frame).
    const perf = await evalJS('new Promise(resolve=>{let start=0,frames=0;function tick(t){if(!start)start=t;else frames++;const ms=t-start;if(ms>=1550)resolve({ms,frames,fps:Math.round(frames*1000/ms)});else requestAnimationFrame(tick)}requestAnimationFrame(tick)})');
    report.diag.measurement=perf;
    report.diag.fps=perf.fps;
    report.diag.minButtonCssH=await evalJS('(()=>{const g=window.__game;if(!g.buttons.length)return null;return Math.round(Math.min(...g.buttons.map(b=>b.r.h))*g.canvas.getBoundingClientRect().height/g.H)})()');
  }
  if (await evalJS('!!(window.__game?.gl3d && (!window.__game.gl3d.ok || window.__game.gl3d.error))')) fail('WebGL 渲染不可用');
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
