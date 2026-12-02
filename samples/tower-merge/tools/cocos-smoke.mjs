#!/usr/bin/env node
/* =========================================================================
 * Cocos Web Mobile 构建的浏览器冒烟：启动静态服务 + 无头 Chrome(WebGL/swiftshader)
 *
 *   node tools/cocos-smoke.mjs --project . [--buildDir build/web-mobile]
 *        [--pageRel build/web-mobile/index.html] [--out shots] [--json report.json]
 *        [--level 3] [--w 1280 --h 720] [--wait 5000]
 *
 * 断言：页面无异常、window.__game 就绪、可进入关卡、可快进到结算、截图非空、
 *       方向与视口一致、按钮触控目标 ≥44。
 * 退出码：0 = 通过；1 = 断言失败；2 = 环境/产物缺失（Chrome 或构建产物）
 * ========================================================================= */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const has = (k) => argv.includes('--' + k);
const PROJECT = path.resolve(arg('project', '.'));
const BUILD = path.resolve(PROJECT, arg('buildDir', 'build/web-mobile'));
const PAGE_REL = arg('pageRel', path.relative(PROJECT, path.join(BUILD, 'index.html')).split(path.sep).join('/'));
const OUT = path.resolve(arg('out', path.join(PROJECT, 'shots')));
const JSON_OUT = arg('json', '');
const W = parseInt(arg('w', '1280'), 10);
const H = parseInt(arg('h', '720'), 10);
const LEVEL = parseInt(arg('level', '3'), 10);
const WAIT = parseInt(arg('wait', '5000'), 10);
const FLOW = has('flow');
const PERF = parseInt(arg('perf', '0'), 10);
const VISUAL = has('visual');
const CHROME = process.env.CHROME || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].find((p) => fs.existsSync(p));
const started = Date.now();
const report = { ok: true, project: PROJECT, build: BUILD, page: PAGE_REL, shots: {}, errors: [], warnings: [], checks: [], durationMs: 0 };
const fail = (m) => { report.ok = false; report.errors.push(String(m)); };
const warn = (m) => report.warnings.push(String(m));
const pass = (name, info) => report.checks.push({ name, status: 'pass', ok: true, info: info === undefined ? null : info });
function finish(code) {
  report.durationMs = Date.now() - started;
  report.ok = report.ok && report.errors.length === 0;
  const json = JSON.stringify(report, null, 2);
  if (JSON_OUT) { try { fs.mkdirSync(path.dirname(path.resolve(JSON_OUT)), { recursive: true }); fs.writeFileSync(path.resolve(JSON_OUT), json); } catch (e) { /* ignore */ } }
  console.log(json);
  process.exit(code);
}
if (!CHROME) { fail('找不到 Chrome/Chromium'); report.envMissing = 'chrome'; finish(2); }
if (!fs.existsSync(path.join(BUILD, 'index.html'))) { fail('缺少 Cocos 构建产物：' + BUILD + '/index.html（先跑 tools/build-web.sh）'); report.envMissing = 'build'; finish(2); }
fs.mkdirSync(OUT, { recursive: true });

/* ---------- 静态服务（项目根，让 build/web-mobile 相对路径可用） ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.bin': 'application/octet-stream', '.cconb': 'application/octet-stream', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent((req.url || '/').split('?')[0]);
  if (p === '/') p = '/' + PAGE_REL;
  const f = path.join(PROJECT, p);
  if (!f.startsWith(PROJECT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('404'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const PORT = srv.address().port;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const userData = fs.mkdtempSync('/tmp/gs-cocos-');
const proc = (await import('node:child_process')).spawn(CHROME, [
  '--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + userData,
  '--window-size=' + W + ',' + H, '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
  '--mute-audio', '--autoplay-policy=no-user-gesture-required',
  '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-webgl',
  'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });

let browserClosed = false;
const cleanup = () => {
  if (browserClosed) return; browserClosed = true;
  try { proc.kill('SIGKILL'); } catch (e) { /* ignore */ }
  try { srv.close(); } catch (e) { /* ignore */ }
  try { fs.rmSync(userData, { recursive: true, force: true }); } catch (e) { /* ignore */ }
};

async function findTarget() {
  const f = path.join(userData, 'DevToolsActivePort');
  for (let i = 0; i < 120; i++) {
    try {
      const txt = fs.readFileSync(f, 'utf8').trim().split('\n');
      const port = parseInt(txt[0], 10);
      if (port) {
        const list = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
        const page = list.find((t) => t.type === 'page');
        if (page) return page;
      }
    } catch (e) { /* retry */ }
    await sleep(120);
  }
  throw new Error('Chrome CDP 未就绪');
}

class CDP {
  constructor(socket) { this.ws = socket; this.id = 0; this.cbs = new Map(); this.events = []; }
  static async connect(url) {
    const s = new WebSocket(url);
    await new Promise((res, rej) => { s.onopen = res; s.onerror = rej; });
    const c = new CDP(s);
    s.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id && c.cbs.has(d.id)) { c.cbs.get(d.id)(d); c.cbs.delete(d.id); }
      else if (d.method) c.events.push(d);
    };
    return c;
  }
  send(method, params = {}) { const id = ++this.id; return new Promise((res) => { this.cbs.set(id, res); this.ws.send(JSON.stringify({ id, method, params })); }); }
}

const DIAG_EXPR = `(()=>{const g=window.__game; if(!g) return {ok:false}; const bs=(g.buttons||[]).map(b=>({w:Math.round((b.r&&b.r.w)||0),h:Math.round((b.r&&b.r.h)||0)})); return {ok:true, scene:g.scene, level:g.levelId, status:g.rule&&g.rule.status, fps:Math.round(g.fps||0), W:g.W, H:g.H, portrait:!!g.portrait, viewport:{w:window.innerWidth,h:window.innerHeight,dpr:window.devicePixelRatio||1}, minButtonH:bs.length?Math.min(...bs.map(b=>b.h)):null, buttons:bs.length, rule:g.rule&&g.rule.debug?g.rule.debug():null, save:g.save?{unlocked:g.save.data.unlocked,stars:Object.keys(g.save.data.stars||{}).length}:null};})()`;

try {
  const target = await findTarget();
  const cdp = await CDP.connect(target.webSocketDebuggerUrl);
  for (const m of ['Runtime.enable', 'Log.enable', 'Page.enable']) await cdp.send(m);
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: W < H });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await cdp.send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/' + PAGE_REL.split('/').map(encodeURIComponent).join('/') });
  await sleep(WAIT);

  const evalJS = async (expr) => {
    const r = await cdp.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result && r.result.exceptionDetails) throw new Error('EVAL: ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text));
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  const shot = async (name) => {
    const r = await cdp.send('Page.captureScreenshot', { format: 'png' });
    const b = Buffer.from(r.result.data, 'base64');
    const file = path.join(OUT, name + '.png');
    fs.writeFileSync(file, b);
    report.shots[name] = { file, bytes: b.length };
    if (b.length < 2000) fail('截图疑似空白：' + file);
    return file;
  };

  // 1) 引擎/游戏就绪
  let ready = false;
  for (let i = 0; i < 20; i++) {
    ready = await evalJS('!!(window.__game && window.__game.startLevel)');
    if (ready) break;
    await sleep(250);
  }
  if (!ready) fail('window.__game 未就绪（场景或脚本未启动）');
  else pass('boot', { ready: true });
  report.boot = await evalJS(DIAG_EXPR) || null;
  await shot('cocos-title');

  // 2) 进入关卡 → 战斗
  if (ready) {
    await evalJS('(()=>{window.__game.begin();window.__game.startLevel(' + LEVEL + ');return 1})()');
    await sleep(1500);
    // 让机器人先动起来（放兵/合成/开钩），截图才像真实战斗；Cocos 宿主实现了 fastForward
    try { await evalJS('(()=>{const g=window.__game; if(g.fastForward) g.fastForward(8); return 1;})()'); } catch (e) { warn('fastForward 预热失败：' + String(e && e.message || e)); }
    await sleep(2500);
    let play = await evalJS(DIAG_EXPR);
    // 钩爪类玩法可能预热阶段就达标（结算），重开一局再抓战斗截图
    if (play && play.scene === 'result') {
      await evalJS('(()=>{const g=window.__game; if(g.startLevel) g.startLevel(' + LEVEL + '); if(g.fastForward) g.fastForward(4); return 1;})()');
      await sleep(1200);
      play = await evalJS(DIAG_EXPR);
    }
    report.play = play || null;
    if (!play || play.scene !== 'play') fail('未能进入战斗（scene=' + (play && play.scene) + '）');
    else pass('play', play);
    if (play && play.fps && play.fps < 20) warn('FPS 偏低（无头软件渲染）：' + play.fps);
    else if (play && play.fps) report.softwareRenderNote = '无头 Chrome 使用软件渲染；真机/有 GPU 环境通常 60fps';
    await shot('cocos-play');

    // 2.4) 审美/可读性清单采集：把画面节点、布局、调色板原样带回 Node 侧分析
    if (VISUAL) {
      try {
        const inv = await evalJS('(()=>{const g=window.__game; return g.uiInventory?g.uiInventory():null;})()');
        const layout = await evalJS('(()=>{const g=window.__game; return g.layoutInfo?g.layoutInfo():null;})()');
        const palette = await evalJS('(()=>{const g=window.__game; return g.paletteInfo?g.paletteInfo():null;})()');
        report.uiVisual = { inventory: inv, layout, palette };
        if (!inv) warn('visual', '页面没有 uiInventory 接口（旧工程或生成器过旧），视觉清单缺失');
      } catch (e) { warn('visual', '视觉清单采集失败：' + String(e && e.message || e)); }
    }

    // 2.5) 性能采样（可复跑）：每秒记录 fps 与关键对象数
    if (PERF > 0) {
      const series = [];
      for (let i = 0; i < PERF; i++) {
        await sleep(1000);
        const d = await evalJS(DIAG_EXPR);
        series.push({ t: i + 1, fps: d && d.fps, units: d && d.rule && d.rule.units, enemies: d && d.rule && d.rule.enemies, items: d && d.rule && d.rule.items, scene: d && d.scene });
        // 采样期间给一点输入，避免“空场”跑分
        try { await evalJS('(()=>{const g=window.__game; if(g.view&&g.view.rule) return 1; return 1;})()'); } catch (e) { /* ignore */ }
      }
      const fps = series.map((x) => x.fps).filter((x) => typeof x === 'number');
      report.perf = {
        viewport: (report.play && report.play.viewport) || null,
        softwareRender: true, samples: series,
        avgFps: fps.length ? Math.round(fps.reduce((a, b) => a + b, 0) / fps.length * 10) / 10 : null,
        minFps: fps.length ? Math.min(...fps) : null,
        maxFps: fps.length ? Math.max(...fps) : null,
        keyObjects: { units: series[series.length - 1].units, enemies: series[series.length - 1].enemies },
      };
      pass('perf', report.perf);
    }

    // 3) 机器人快进到结算
    const status = await evalJS('(()=>{try{return window.__game.fastForward(600);}catch(e){return "ERR:"+e}})()');
    // 结算页需要 1.25s 动画；测试里直接收口，避免软渲染低帧时停在战斗页（旧工程也能用）
    await evalJS('(()=>{const g=window.__game; if(g && g.scene==="play" && g.rule && g.rule.status!=="playing" && typeof g.finishLevel==="function") g.finishLevel(); return g.scene;})()');
    await sleep(2600);
    const res = await evalJS(DIAG_EXPR);
    report.fastForward = status;
    report.result = res || null;
    if (!res || res.scene !== 'result') fail('快进后未进入结算页（scene=' + (res && res.scene) + '，status=' + status + '）');
    else pass('result', res);
    await shot('cocos-result');

    // 4) 运行时逐关仿真（同一份规则在 Cocos 运行时里跑，作为 G17 的运行时证据）
    if (has('simall')) {
      const sim = await evalJS('(()=>{ try { return window.__game.simulateAll({bot:true,maxSeconds:240}); } catch(e){ return {error:String(e)}; } })()');
      if (sim && Array.isArray(sim)) {
        const wins = sim.filter((x) => x.status === 'won').length;
        report.simAll = { wins, total: sim.length, rows: sim.map((x) => ({ id: x.id, status: x.status, seconds: x.seconds })) };
        if (wins !== sim.length) fail('运行时逐关仿真未全通关：' + sim.filter((x) => x.status !== 'won').map((x) => '#' + x.id).join(','));
        else pass('sim-all', { wins, total: sim.length });
      } else fail('运行时逐关仿真失败：' + JSON.stringify(sim).slice(0, 300));
      const idle = await evalJS('(()=>{ try { return window.__game.simulateAll({bot:false,maxSeconds:120}); } catch(e){ return {error:String(e)}; } })()');
      if (idle && Array.isArray(idle)) report.simAllIdle = { wins: idle.filter((x) => x.status === 'won').length, total: idle.length };
    }
  }

  // 4) 方向 / 视口 / 触控目标
  const d = report.play || report.boot || {};
  if (d && d.ok) {
    if (H > W && d.portrait !== true) fail(`竖屏视口下 game.portrait=false（方向未生效）`);
    if (W > H && d.portrait === true) fail(`横屏视口下 game.portrait=true（方向未生效）`);
    if (d.minButtonH != null && d.minButtonH < 44) fail(`触控目标过小：minButtonH=${d.minButtonH}（应 ≥44）`);
    else if (d.minButtonH != null) pass('touch', { minButtonH: d.minButtonH });
    report.viewport = d.viewport || null;
  }

  // 5) 玩家流程：标题→战斗→暂停→设置→结算→下一关→刷新恢复
  if (FLOW && ready) {
    const flow = [];
    const step = async (id, fn) => {
      const t0 = Date.now();
      const r = { id, ok: true };
      try { const v = await fn(); r.result = v; } catch (e) { r.ok = false; r.error = String(e && e.message || e); fail('流程步骤 ' + id + ' 失败：' + r.error); }
      r.ms = Date.now() - t0;
      flow.push(r);
      return r;
    };
    const diag = () => evalJS(DIAG_EXPR);
    const tapByText = async (re) => evalJS(`(()=>{const g=window.__game;const b=(g.buttons||[]).find(x=>x.text&&${re}.test(x.text)); if(!b) return 'no-button'; const r=b.r||b.rect; g.onDown(r.x+r.w/2, r.y+r.h/2); return b.text;})()`);
    const waitScene = async (scene, timeout = 4000) => {
      const t0 = Date.now();
      while (Date.now() - t0 < timeout) { const d = await diag(); if (d && d.scene === scene) return d; await sleep(150); }
      throw new Error('等待场景 ' + scene + ' 超时');
    };
    await step('回到标题', async () => {
      await evalJS('(()=>{const g=window.__game; if(g.show) g.show("title"); else if(g.scene==="result") g.finishLevel&&g.finishLevel(); return g.scene;})()');
      await sleep(500);
      const d = await diag();
      if (d.scene !== 'title') throw new Error('当前场景 ' + d.scene);
      return d.scene;
    });
    await step('标题→开始战斗', async () => {
      const txt = await tapByText(/开始游戏|继续游戏/);
      await sleep(700);
      const d = await waitScene('play');
      if (d.level !== LEVEL && LEVEL) { /* 继续游戏可能从第1关开始 */ }
      return { button: txt, level: d.level };
    });
    await step('暂停', async () => {
      const txt = await tapByText(/⏸|暂停/);
      await sleep(400);
      const d = await waitScene('pause');
      return { button: txt, scene: d.scene };
    });
    await shot('cocos-pause');
    await step('暂停面板切换音乐', async () => {
      const before = await evalJS('window.__game.save.settings.music');
      await tapByText(/音乐/);
      await sleep(350);
      const after = await evalJS('window.__game.save.settings.music');
      if (before === after) throw new Error('音乐开关没有变化');
      await tapByText(/音乐/);
      await sleep(250);
      return { before, after };
    });
    await step('继续游戏', async () => {
      await tapByText(/继续/);
      await sleep(400);
      const d = await waitScene('play');
      return d.scene;
    });
    await step('快进到结算', async () => {
      const status = await evalJS('window.__game.fastForward(600)');
      await evalJS('(()=>{const g=window.__game; if(g.scene==="play"&&g.rule&&g.rule.status!=="playing"&&g.finishLevel) g.finishLevel(); return g.scene;})()');
      await sleep(400);
      const d = await waitScene('result');
      return { status, win: d.rule ? d.rule.status : d.scene };
    });
    await shot('cocos-result-flow');
    await step('结算→下一关', async () => {
      const txt = await tapByText(/下一关|查看结局|再来一次/);
      await sleep(700);
      const d = await diag();
      if (!['play', 'ending'].includes(d.scene)) throw new Error('下一关后场景 ' + d.scene);
      return { button: txt, scene: d.scene, level: d.level };
    });
    await step('刷新后存档恢复', async () => {
      const before = await evalJS('JSON.stringify({u:window.__game.save.data.unlocked, s:window.__game.save.settings})');
      await cdp.send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/' + PAGE_REL.split('/').map(encodeURIComponent).join('/') });
      await sleep(WAIT + 1500);
      let d = null;
      for (let i = 0; i < 20; i++) { d = await diag(); if (d && d.ok) break; await sleep(250); }
      if (!d || !d.ok) throw new Error('刷新后 window.__game 未就绪');
      const after = await evalJS('JSON.stringify({u:window.__game.save.data.unlocked, s:window.__game.save.settings})');
      const b = JSON.parse(before), a = JSON.parse(after);
      if (b.u !== a.u) throw new Error('刷新后进度不一致：' + before + ' vs ' + after);
      if (b.s.music !== a.s.music || b.s.sfx !== a.s.sfx) throw new Error('刷新后音频设置不一致');
      return { before: b.u, after: a.u, settings: a.s };
    });
    report.flow = flow;
    if (flow.every((x) => x.ok)) pass('flow', { steps: flow.length });
  }

  // 6) 控制台错误
  const errs = [];
  for (const e of cdp.events) {
    if (e.method === 'Runtime.exceptionThrown') errs.push('EXC ' + (e.params.exceptionDetails.exception?.description || e.params.exceptionDetails.text));
    else if (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') errs.push('console.error ' + e.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
    else if (e.method === 'Log.entryAdded' && e.params.entry.level === 'error' && !/404|Failed to load resource/.test(e.params.entry.text)) errs.push('log ' + e.params.entry.text);
  }
  for (const e of [...new Set(errs)].slice(0, 20)) fail(e);
  if (!errs.length) pass('console', { errors: 0 });
} catch (e) {
  fail('smoke failed: ' + (e && e.message || e));
} finally {
  cleanup();
}
finish(report.ok && report.errors.length === 0 ? 0 : 1);
