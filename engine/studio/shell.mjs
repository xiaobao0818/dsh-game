/* =========================================================================
 * engine/studio/shell.mjs —— 预览壳页 + 注入脚本
 *
 * 结构：DSH 面板(React) → iframe → 壳页(本文件, 同源) → iframe(真实游戏)
 * 壳页与游戏同源，所以可以：读 window.__game / 命中测试 / 从 canvas 精确裁剪选区截图 /
 * 读取实时状态 / 驱动机器人演示 / 录制视频（MediaRecorder）。
 * 父页面(DSH) 通过 postMessage 与壳页通信。
 * ========================================================================= */

/** 注入到被预览的游戏 HTML 里的脚本：让 WebGL 画布可读（选区截图/视频），并转发运行错误。 */
export const PREVIEW_PATCH = `<script>(function(){
  try {
    var o = HTMLCanvasElement.prototype.getContext;
    if (o && !o.__xbPatched) {
      var p = function (t, a) {
        if (/webgl/i.test(String(t))) { try { a = Object.assign({}, a || {}, { preserveDrawingBuffer: true }); } catch (e) {} }
        return o.call(this, t, a);
      };
      p.__xbPatched = true;
      HTMLCanvasElement.prototype.getContext = p;
    }
  } catch (e) {}
  try {
    window.addEventListener('error', function (ev) {
      try { window.parent && window.parent.postMessage({ source: 'xb-game', type: 'game-error', message: String((ev && ev.message) || 'error'), file: ev && ev.filename, line: ev && ev.lineno }, '*'); } catch (e) {}
    });
    window.addEventListener('unhandledrejection', function (ev) {
      try { window.parent && window.parent.postMessage({ source: 'xb-game', type: 'game-error', message: String((ev && ev.reason && (ev.reason.message || ev.reason)) || 'unhandledrejection') }, '*'); } catch (e) {}
    });
  } catch (e) {}
})();</script>`;

/** 把补丁插进 HTML 文档（尽量靠前，在引擎脚本之前）。 */
export function injectPreviewPatch(html) {
  const s = String(html || '');
  if (s.includes('__xbPatched')) return s;
  if (/<head[^>]*>/i.test(s)) return s.replace(/<head[^>]*>/i, (m) => m + PREVIEW_PATCH);
  if (/<html[^>]*>/i.test(s)) return s.replace(/<html[^>]*>/i, (m) => m + PREVIEW_PATCH);
  if (/<!doctype[^>]*>/i.test(s)) return s.replace(/<!doctype[^>]*>/i, (m) => m + PREVIEW_PATCH);
  return PREVIEW_PATCH + s;
}

/** 预览壳页 HTML。参数全部由服务端注入；不信任任何用户输入（JSON 序列化时转义 <）。 */
export function renderShell({ projectId, entry = '/index.html', engine = 'html', title = '' }) {
  const cfg = JSON.stringify({ projectId, entry, engine, title }).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${String(title || '预览').replace(/[<>&]/g, '')}</title>
<style>
  html, body { margin: 0; padding: 0; height: 100%; background: #070910; overflow: hidden; }
  #stage { position: fixed; inset: 0; }
  #game { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; display: block; background: #070910; }
  #veil { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; flex-direction: column; gap: 8px;
          background:
            radial-gradient(72% 62% at 50% 16%, rgba(124,108,255,.24), transparent 62%),
            radial-gradient(52% 48% at 92% 98%, rgba(61,214,255,.10), transparent 60%),
            #070910;
          color: #e8ebf7; font: 500 13px/1.55 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
          transition: opacity .28s ease, visibility .28s ease; z-index: 5; pointer-events: none; text-align: center; padding: 22px; }
  #veil.hidden { opacity: 0; visibility: hidden; }
  #veil.error { pointer-events: auto; }
  #veil .logo { position: relative; width: 58px; height: 58px; border-radius: 18px; display: flex; align-items: center; justify-content: center; margin-bottom: 10px;
          background: linear-gradient(140deg, #8471ff 0%, #5b7bff 52%, #3fa6ff 100%);
          box-shadow: 0 14px 36px rgba(91,123,255,.42), inset 0 1px 0 rgba(255,255,255,.42), inset 0 -12px 18px rgba(28,18,92,.3); }
  #veil .logo:before { content: ""; position: absolute; inset: 0; border-radius: inherit; background: radial-gradient(circle at 26% 14%, rgba(255,255,255,.42), transparent 58%); }
  #veil .logo svg { width: 38px; height: 38px; position: relative; z-index: 1; }
  #veil .ring { position: absolute; inset: -10px; border-radius: 26px; border: 1.5px solid transparent; border-top-color: rgba(156,141,255,.9); animation: xbspin 1.4s linear infinite; }
  #veil .ring.r2 { inset: -19px; border-radius: 34px; border-top-color: transparent; border-right-color: rgba(61,214,255,.55); animation-duration: 2.4s; animation-direction: reverse; }
  #veil.error .ring { display: none; }
  #veil.error .logo { background: linear-gradient(140deg, #ff7b93, #c24d76); box-shadow: 0 14px 36px rgba(255,123,147,.32), inset 0 1px 0 rgba(255,255,255,.34); }
  #veil .msg { max-width: 430px; word-break: break-word; font-size: 14px; font-weight: 650; letter-spacing: .01em; color: #f2f4fb; }
  #veil .sub { color: #96a0bd; font-size: 11.5px; max-width: 430px; line-height: 1.6; }
  #veil code { color: #b3c9ff; font-size: 11.5px; }
  #veil .bar { width: 190px; height: 3px; border-radius: 99px; background: rgba(255,255,255,.1); overflow: hidden; margin-top: 5px; }
  #veil .bar i { display: block; height: 100%; width: 36%; border-radius: 99px; background: linear-gradient(90deg, #8b7bff, #5b8cff, #3dd6ff); animation: xbveil 1.35s ease-in-out infinite; }
  #veil.error .bar { display: none; }
  @keyframes xbspin { to { transform: rotate(360deg); } }
  @keyframes xbveil { 0% { transform: translateX(-110%); } 100% { transform: translateX(330%); } }
</style></head>
<body>
<div id="stage">
  <iframe id="game" title="game preview" allow="autoplay; fullscreen; gamepad" allowfullscreen></iframe>
  <div id="veil">
    <div class="logo">
      <span class="ring"></span><span class="ring r2"></span>
      <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path d="M9.6 12.2h12.8c2.4 0 4.3 1.8 4.7 4.1l.5 3.1c.4 2.4-1.4 4.4-3.7 4.4-1.2 0-2.2-.5-2.9-1.4l-1.1-1.5c-.8-1-2.1-1-2.9 0l-1.1 1.5c-.7.9-1.7 1.4-2.9 1.4-2.3 0-4.1-2-3.7-4.4l.5-3.1c.4-2.3 2.3-4.1 4.7-4.1Z" fill="#fff" fill-opacity=".96"/>
        <path d="M11.5 15v3.6M9.7 16.8h3.6" stroke="#5b58c9" stroke-width="1.9" stroke-linecap="round"/>
        <circle cx="20.2" cy="16" r="1.45" fill="#ffcf5c"/><circle cx="22.4" cy="18.4" r="1.15" fill="#ff8fd8"/>
        <path d="M23.6 5.2l1.1 2.7 2.7 1.1-2.7 1.1-1.1 2.7-1.1-2.7-2.7-1.1 2.7-1.1 1.1-2.7Z" fill="#ffd77a"/>
        <circle cx="9.2" cy="7.2" r="1.1" fill="#9ef0ff"/><circle cx="6.2" cy="10.6" r=".7" fill="#9ef0ff" fill-opacity=".8"/>
      </svg>
    </div>
    <div class="msg" id="veil-msg">正在加载游戏…</div>
    <div class="sub" id="veil-sub">小宝游戏引擎 · 实时工作台</div>
    <div class="bar"><i></i></div>
  </div>
</div>
<script>
(function () {
  var CFG = ${cfg};
  var iframe = document.getElementById('game');
  var veil = document.getElementById('veil');
  var veilMsg = document.getElementById('veil-msg');
  var veilSub = document.getElementById('veil-sub');
  var gameWin = null;
  var ready = false;
  var loadErr = null;
  var loadStarted = Date.now();
  var autoOn = false;
  var autoRaf = 0;
  var lastTick = 0;
  var recordMode = /[?&]record=1/.test(location.search);
  var gameUrl = '/g/' + encodeURIComponent(CFG.projectId) + CFG.entry + (recordMode ? '?xb=' + Date.now() : '');

  function post(msg) {
    try { if (window.parent && window.parent !== window) window.parent.postMessage(Object.assign({ source: 'xb-shell' }, msg), '*'); } catch (e) {}
  }
  function veilShow(text, sub, isErr) {
    veil.classList.remove('hidden');
    veil.classList.toggle('error', !!isErr);
    veilMsg.textContent = text || '';
    veilSub.textContent = sub || '';
  }
  function veilHide() { veil.classList.add('hidden'); }

  function getG() {
    try { return gameWin && gameWin.__game ? gameWin.__game : null; } catch (e) { return null; }
  }
  function getCanvas() {
    try { return gameWin && gameWin.document ? gameWin.document.querySelector('canvas') : null; } catch (e) { return null; }
  }
  function levelName(g) {
    try {
      var lv = g && g.content && g.content.levels && g.content.levels.find(function (l) { return String(l.id) === String(g.levelId); });
      return lv && lv.name ? lv.name : '';
    } catch (e) { return ''; }
  }
  function statusInfo() {
    var g = getG();
    if (!g) {
      var c = getCanvas();
      return { ready: !!c, generic: true, hasGame: !!g, scene: null, levelId: null, status: null, auto: autoOn, sceneLabel: c ? '运行中（通用构建，未暴露调试接口）' : '加载中', levelName: '', fps: null, title: CFG.title || '' };
    }
    var st = null;
    try { st = g.rule && g.rule.status ? g.rule.status : null; } catch (e) {}
    var sceneLabels = { title: '标题', levels: '选关', play: '战斗', result: '结算', settings: '设置', howto: '说明', pause: '暂停' };
    var scene = g.scene || null;
    var label = sceneLabels[scene] || scene || '运行中';
    if (scene === 'play' && g.levelId != null) label = '第 ' + g.levelId + ' 关' + (levelName(g) ? ' · ' + levelName(g) : '');
    return {
      ready: true, generic: false, hasGame: true, engine: CFG.engine,
      scene: scene, sceneLabel: label, levelId: g.levelId != null ? g.levelId : null, levelName: levelName(g),
      paused: !!g.paused, status: st, auto: autoOn, fps: g.fps ? Math.round(g.fps) : null,
      title: (g.content && g.content.title) || CFG.title || '', W: g.W || null, H: g.H || null,
    };
  }

  /* ---------- 命中测试（归一化视口坐标 0..1） ---------- */
  function normRectFromWorld(world, wc) {
    return {
      x: (world.x - wc.x) / wc.w,
      y: (wc.y + wc.h - (world.y + world.h)) / wc.h,
      w: world.w / wc.w,
      h: world.h / wc.h,
    };
  }
  function designRectToNorm(r, g) {
    var c = getCanvas();
    if (!c || !g || !g.W || !g.H) return null;
    var cr = c.getBoundingClientRect();
    var vw = gameWin.innerWidth || 1, vh = gameWin.innerHeight || 1;
    return {
      x: (cr.left + (r.x / g.W) * cr.width) / vw,
      y: (cr.top + (r.y / g.H) * cr.height) / vh,
      w: (r.w / g.W) * cr.width / vw,
      h: (r.h / g.H) * cr.height / vh,
    };
  }
  function hitTest(nx, ny) {
    var g = getG();
    var base = { scene: null, levelId: null, sceneLabel: '', status: null };
    try {
      if (g) { base.scene = g.scene || null; base.levelId = g.levelId != null ? g.levelId : null; base.status = g.rule && g.rule.status ? g.rule.status : null; base.sceneLabel = statusInfo().sceneLabel; }
    } catch (e) {}
    if (!g) {
      var c = getCanvas();
      return Object.assign(base, { kind: 'generic', engine: CFG.engine, note: c ? '该工程未暴露调试接口，按区域修改' : '游戏尚未加载完成' });
    }
    var candidates = [];
    try {
      var inv = typeof g.uiInventory === 'function' ? g.uiInventory() : null;
      if (inv && inv.worldCanvas && Array.isArray(inv.nodes)) {
        // Cocos 原生：世界 AABB → 归一化
        var wc = inv.worldCanvas;
        inv.nodes.forEach(function (n) {
          if (!n || n.active === false || !n.world) return;
          if (n.name === 'Canvas') return;
          var r = normRectFromWorld(n.world, wc);
          if (!(r.w > 0.002 && r.h > 0.002)) return;
          var label = n.label && n.label.text ? String(n.label.text) : '';
          var hasBtn = !!n.button;
          if (!hasBtn && !label) return;
          if (r.w > 0.96 && r.h > 0.96) return;
          candidates.push({ kind: 'element', engine: 'cocos', path: n.path || n.name, name: n.name, label: label.slice(0, 80), button: hasBtn, rect: r, area: r.w * r.h });
        });
      } else if (inv && Array.isArray(inv.buttons)) {
        // 新版 HTML：uiInventory 已给归一化按钮
        inv.buttons.forEach(function (b, i) {
          if (!b || !b.rect) return;
          candidates.push({ kind: 'element', engine: 'html', path: b.path || ('button[' + i + ']'), name: b.id || '', label: String(b.label || '').slice(0, 80), button: true, rect: b.rect, area: b.rect.w * b.rect.h });
        });
      } else if (Array.isArray(g.buttons)) {
        // 旧版 HTML：buttons 为设计坐标
        g.buttons.forEach(function (b, i) {
          if (!b || !b.r) return;
          var r = designRectToNorm(b.r, g);
          if (!r) return;
          candidates.push({ kind: 'element', engine: 'html', path: 'button[' + i + ']', name: b.id || '', label: String(b.label || '').slice(0, 80), button: true, rect: r, area: r.w * r.h });
        });
      }
    } catch (e) {}
    var hits = candidates.filter(function (c) { return nx >= c.rect.x - 0.004 && nx <= c.rect.x + c.rect.w + 0.004 && ny >= c.rect.y - 0.004 && ny <= c.rect.y + c.rect.h + 0.004; });
    hits.sort(function (a, b) { return (Number(b.button) - Number(a.button)) || (a.area - b.area); });
    if (hits.length) {
      var h = hits[0];
      delete h.area;
      // 按钮本身没文字时，找它的子节点文字（如 Btn_pause/Label 的“⏸”“暂停”）
      if (!h.label && h.path) {
        for (var ci = 0; ci < candidates.length; ci++) {
          var cc = candidates[ci];
          if (cc.label && cc.path && cc.path.indexOf(h.path + '/') === 0) { h.label = cc.label; break; }
        }
      }
      return Object.assign(base, h, { hitCount: hits.length });
    }
    // 区域选择：附带当前场景/关卡/规则摘要
    var ruleInfo = null;
    try { if (g.rule && typeof g.rule.debug === 'function') { var d = g.rule.debug(); ruleInfo = {}; Object.keys(d || {}).slice(0, 12).forEach(function (k) { var v = d[k]; if (typeof v !== 'object') ruleInfo[k] = v; }); } } catch (e) {}
    return Object.assign(base, { kind: 'region', engine: CFG.engine, note: '未命中按钮/文字节点，按所选区域处理', rule: ruleInfo });
  }

  /* ---------- 从实时画面裁剪选区截图 ---------- */
  function captureRect(rect) {
    try {
      var c = getCanvas();
      if (!c) return { error: '没有找到游戏画布' };
      var cr = c.getBoundingClientRect();
      var vw = gameWin.innerWidth || 1, vh = gameWin.innerHeight || 1;
      var r = rect || { x: 0, y: 0, w: 1, h: 1 };
      var sx = ((r.x * vw - cr.left) / cr.width) * c.width;
      var sy = ((r.y * vh - cr.top) / cr.height) * c.height;
      var sw = ((r.w * vw) / cr.width) * c.width;
      var sh = ((r.h * vh) / cr.height) * c.height;
      sx = Math.max(0, Math.min(c.width - 1, sx)); sy = Math.max(0, Math.min(c.height - 1, sy));
      sw = Math.max(1, Math.min(c.width - sx, sw)); sh = Math.max(1, Math.min(c.height - sy, sh));
      var scale = Math.min(1, 1200 / Math.max(sw, sh));
      var out = document.createElement('canvas');
      out.width = Math.max(1, Math.round(sw * scale)); out.height = Math.max(1, Math.round(sh * scale));
      var ctx = out.getContext('2d');
      ctx.drawImage(c, sx, sy, sw, sh, 0, 0, out.width, out.height);
      var dataUrl = out.toDataURL('image/png');
      if (!dataUrl || dataUrl.length < 200) return { error: '画布截图为空（可能是不支持读取的画布）' };
      return { dataUrl: dataUrl, width: out.width, height: out.height, source: { canvasW: c.width, canvasH: c.height, sx: Math.round(sx), sy: Math.round(sy), sw: Math.round(sw), sh: Math.round(sh) } };
    } catch (e) { return { error: String((e && e.message) || e) }; }
  }

  /* ---------- 机器人演示（不修改游戏源码：壳页按帧调用规则层 bot） ---------- */
  function setAuto(on, level) {
    autoOn = !!on;
    if (autoRaf) { try { gameWin.cancelAnimationFrame(autoRaf); } catch (e) {} autoRaf = 0; }
    var g = getG();
    if (!g) return;
    // 新版 HTML 运行时自带 setAuto（在游戏 step 内驱动 bot，节奏更稳）
    if (typeof g.setAuto === 'function') {
      try {
        if (on) {
          if (g.begin) g.begin();
          if (level != null && g.startLevel) g.startLevel(level);
          else if (g.scene !== 'play' && g.startLevel) g.startLevel(1);
        }
        g.setAuto(!!on);
        return;
      } catch (e) { /* fallthrough to external driver */ }
    }
    if (!autoOn) return;
    try { if (g.begin) g.begin(); } catch (e) {}
    try {
      if (level != null && g.startLevel) { g.startLevel(level); }
      else if (g.scene !== 'play' && g.startLevel) { g.startLevel(1); }
    } catch (e) {}
    lastTick = 0;
    var tick = function (t) {
      if (!autoOn) return;
      var gg = getG();
      if (!gg) return;
      if (!lastTick) lastTick = t;
      var dt = Math.min(0.05, Math.max(0.001, (t - lastTick) / 1000));
      lastTick = t;
      try {
        if (gg.scene === 'play' && !gg.paused && gg.rule && typeof gg.rule.bot === 'function') gg.rule.bot(dt);
      } catch (e) {}
      try { autoRaf = gameWin.requestAnimationFrame(tick); } catch (e) {}
    };
    try { autoRaf = gameWin.requestAnimationFrame(tick); } catch (e) {}
  }

  /* ---------- 消息处理 ---------- */
  window.addEventListener('message', function (ev) {
    var d = ev.data;
    if (!d || d.source !== 'xb-parent') return;
    var reply = function (payload) { try { ev.source && ev.source.postMessage(Object.assign({ source: 'xb-shell', id: d.id }, payload), '*'); } catch (e) {} };
    try {
      if (d.type === 'ping') { reply({ ok: true, type: 'pong', status: statusInfo() }); return; }
      if (d.type === 'status') { reply({ ok: true, type: 'status-result', status: statusInfo() }); return; }
      if (d.type === 'hit') {
        var hit = hitTest(Number(d.x) || 0, Number(d.y) || 0);
        var crop = d.rect ? captureRect(d.rect) : null;
        reply({ ok: true, type: 'hit-result', hit: hit, crop: crop, status: statusInfo() });
        return;
      }
      if (d.type === 'crop') { reply({ ok: true, type: 'crop-result', crop: captureRect(d.rect || { x: 0, y: 0, w: 1, h: 1 }) }); return; }
      if (d.type === 'auto') { setAuto(!!d.on, d.level); reply({ ok: true, type: 'auto-result', status: statusInfo() }); return; }
      if (d.type === 'startLevel') {
        var g = getG();
        if (g && g.startLevel) { try { g.begin && g.begin(); g.startLevel(Number(d.level) || 1); } catch (e) {} }
        reply({ ok: !!(g && g.startLevel), type: 'startLevel-result', status: statusInfo() });
        return;
      }
      if (d.type === 'reload') {
        try { if (gameWin) gameWin.location.reload(); else iframe.src = gameUrl; } catch (e) { iframe.src = gameUrl + (gameUrl.indexOf('?') < 0 ? '?' : '&') + 'xb=' + Date.now(); }
        reply({ ok: true, type: 'reload-result' });
        return;
      }
      if (d.type === 'reveal') { reply({ ok: true, type: 'reveal-result', status: statusInfo() }); return; }
    } catch (e) { reply({ ok: false, error: String((e && e.message) || e) }); }
  });

  /* ---------- 加载与状态轮询 ---------- */
  function onGameReady() {
    ready = true;
    loadErr = null;
    veilHide();
    post({ type: 'ready', status: statusInfo() });
  }
  iframe.addEventListener('load', function () {
    loadStarted = Date.now();
    try { gameWin = iframe.contentWindow; } catch (e) { gameWin = null; }
    var tries = 0;
    var t = setInterval(function () {
      tries++;
      gameWin = iframe.contentWindow;
      var g = getG();
      var c = getCanvas();
      if (g) { clearInterval(t); onGameReady(); if (recordMode) startRecording(); }
      else if (c && tries > 20) { clearInterval(t); onGameReady(); if (recordMode) startRecording(); }
      else if (tries > 90) {
        clearInterval(t);
        loadErr = '游戏在 18 秒内没有就绪';
        veilShow('游戏没有成功启动', '请确认工程已构建 / 查看下方错误信息', true);
        post({ type: 'error', message: loadErr });
        if (recordMode) window.__xbRecordDone = { ok: false, error: loadErr };
      }
    }, 200);
  });
  iframe.addEventListener('error', function () {
    loadErr = '预览页面加载失败';
    veilShow('预览页面加载失败', '请检查构建产物是否完整', true);
    post({ type: 'error', message: loadErr });
  });
  window.addEventListener('message', function (ev) {
    if (ev.data && ev.data.source === 'xb-game' && ev.data.type === 'game-error') {
      post({ type: 'game-error', message: ev.data.message });
    }
  });
  setInterval(function () {
    if (!ready) return;
    post({ type: 'status', status: statusInfo() });
  }, 600);

  /* ---------- 录制（无头 Chrome 打开本壳页时启用：?record=1&upload=TOKEN&level=..&seconds=..） ---------- */
  function pickMime() {
    var types = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    if (typeof MediaRecorder === 'undefined') return '';
    for (var i = 0; i < types.length; i++) if (MediaRecorder.isTypeSupported(types[i])) return types[i];
    return '';
  }
  function startRecording() {
    var qs = new URLSearchParams(location.search);
    var upload = qs.get('upload') || '';
    var level = parseInt(qs.get('level') || '1', 10) || 1;
    var seconds = Math.max(1, Math.min(60, parseFloat(qs.get('seconds') || '8')) || 8);
    var fps = Math.max(10, Math.min(60, parseInt(qs.get('fps') || '30', 10) || 30));
    var auto = qs.get('auto') !== '0';
    var g = getG();
    var finish = function (res) {
      try { window.__xbRecordDone = res; } catch (e) {}
      post({ type: 'record-done', result: res });
    };
    try {
      var c = getCanvas();
      if (!c) { finish({ ok: false, error: '没有找到游戏画布' }); return; }
      if (g) {
        try { g.begin && g.begin(); } catch (e) {}
        try { if (g.startLevel) g.startLevel(level); } catch (e) {}
      }
      var mime = pickMime();
      if (!mime || typeof c.captureStream !== 'function') { finish({ ok: false, error: '当前 Chrome 不支持 canvas 录制（MediaRecorder/captureStream）' }); return; }
      var stream = c.captureStream(fps);
      var rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 5000000 });
      var chunks = [];
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onerror = function (e) { finish({ ok: false, error: 'MediaRecorder 错误：' + ((e && e.error && e.error.message) || 'unknown') }); };
      var startedAt = Date.now();
      var stopped = new Promise(function (resolve) { rec.onstop = resolve; });
      setTimeout(function () {
        try { rec.start(250); } catch (e) { finish({ ok: false, error: '录制启动失败：' + String(e && e.message || e) }); return; }
        setTimeout(function () { if (auto) setAuto(true, level); }, 350);
        setTimeout(function () {
          try { if (rec.state !== 'inactive') rec.stop(); } catch (e) {}
          if (auto) setAuto(false);
          stopped.then(async function () {
            try {
              var blob = new Blob(chunks, { type: mime });
              var url = '/api/video-blob?token=' + encodeURIComponent(upload);
              var resp = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: blob });
              var j = await resp.json().catch(function () { return null; });
              var st = statusInfo();
              finish({ ok: !!(j && j.ok), bytes: blob.size, mime: mime, ms: Date.now() - startedAt, status: st, canvas: { w: c.width, h: c.height }, server: j });
            } catch (e) { finish({ ok: false, error: '上传录制结果失败：' + String(e && e.message || e) }); }
          });
        }, seconds * 1000);
      }, 650);
    } catch (e) { finish({ ok: false, error: String((e && e.message) || e) }); }
  }

  setInterval(function () {
    if (!ready && !loadErr && Date.now() - loadStarted > 0) {
      var g = getG();
      if (g) { onGameReady(); if (recordMode) startRecording(); }
    }
  }, 500);

  // 调试/自动化测试用（只在本壳页内可见；不改变任何游戏行为）
  try { window.__xbShell = { statusInfo: statusInfo, hitTest: hitTest, captureRect: captureRect, setAuto: setAuto, config: CFG }; } catch (e) {}

  gameWin = null;
  iframe.src = gameUrl;
})();
</script>
</body></html>`;
}
