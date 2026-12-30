/* =========================================================================
 * engine/studio/hub.mjs —— 小宝游戏引擎「实时工作台」Host 侧枢纽
 *
 * 职责（一个进程内单例，挂在 DSH Host 插件里）：
 *   - 预览服务：独立回环 HTTP 服务（自己的端口，Electron 里也能被 iframe 加载）
 *       /p/<pid>/     预览壳页（同源包住游戏，负责命中测试/截图/机器人演示/录制）
 *       /g/<pid>/*    游戏构建/源码（HTML 直接服务源码 → 真·实时；Cocos 服务 build/web-mobile）
 *       /media/<pid>/* 生成物（选区截图、视频、分镜、截图）
 *       /api/*        面板与工具共用的操作入口（详情见各 handler）
 *   - 工程发现 + 轮询：源码/构建状态戳变化 → 面板自动刷新 + 自动触发 AI 评审
 *   - 多智能体评审（director）、AI 直接修改（quickEdit）、视频录制/审片（video）
 *   - 选区 → 对话框 → 发送给 Agent（followup）/ 放入输入框（客户端）/ AI 快速修改
 * ========================================================================= */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { discoverProjects, projectMeta, projectStamps, collectFacts, pickScreenshots, readContent } from './projects.mjs';
import { renderShell, injectPreviewPatch } from './shell.mjs';
import { runDirector, readLatestReview, readReview, listReviews } from './director.mjs';
import { quickEdit, listEdits, readLatestEdit } from './quick-edit.mjs';
import { recordVideo, reviewVideo, listVideos } from './video.mjs';
import { resolveRoute, llmAvailable, modelCanImage } from './llm.mjs';
import { buildSelectionPrompt, buildOptionPrompt } from './prompts.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_DIR = path.resolve(HERE, '..');
const REPO_DIR = path.resolve(ENGINE_DIR, '..');
const CLI = path.join(ENGINE_DIR, 'forge.mjs');
const VERSION = '3.0.0';
const MIME = {
  '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.map': 'application/json', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.wasm': 'application/wasm', '.pck': 'application/octet-stream', '.bin': 'application/octet-stream', '.cconb': 'application/octet-stream', '.atlas': 'text/plain; charset=utf-8', '.plist': 'application/xml',
};
const GAME_BLOCK_SEGMENTS = new Set(['.git', '.xiaobao', 'node_modules', 'delivery', 'evidence', 'production', 'docs', 'design', 'sources', 'tools', 'playtest', 'videos', 'shots', 'dist', 'library', 'temp', 'profiles', 'native']);
const MEDIA_ROOTS = ['shots/', 'videos/', '.xiaobao/selections/', '.xiaobao/reviews/'];

function makeLog() {
  const file = path.join(os.tmpdir(), 'xiaobao-studio.log');
  try { if (fs.existsSync(file) && fs.statSync(file).size > 2 * 1024 * 1024) fs.renameSync(file, file + '.old'); } catch (e) { /* ignore */ }
  return (msg) => {
    const line = `[${new Date().toISOString()}] ${msg}`;
    try { fs.appendFileSync(file, line + '\n'); } catch (e) { /* ignore */ }
  };
}

function writeJson(res, code, obj, extraHeaders) {
  const body = Buffer.from(JSON.stringify(obj));
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': body.length, ...(extraHeaders || {}) });
  res.end(body);
}
function readBody(req, limit = 30 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0; let done = false;
    req.on('data', (c) => {
      if (done) return;
      size += c.length;
      if (size > limit) { done = true; try { req.destroy(); } catch (e) {} reject(Object.assign(new Error('请求体过大'), { status: 413 })); return; }
      chunks.push(c);
    });
    req.on('end', () => { if (done) return; done = true; resolve(Buffer.concat(chunks)); });
    req.on('error', (e) => { if (done) return; done = true; reject(e); });
  });
}
async function readJsonBody(req, limit) {
  const buf = await readBody(req, limit);
  if (!buf.length) return {};
  try { return JSON.parse(buf.toString('utf8')); } catch (e) { throw Object.assign(new Error('请求体不是合法 JSON'), { status: 400 }); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function httpErr(status, code, message) { return Object.assign(new Error(message || code), { status, code }); }
function originAllowed(origin) {
  if (!origin) return true;
  if (origin === 'null') return true;
  if (/^dsh-app:\/\/app$/.test(origin)) return true;
  if (/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin)) return true;
  return false;
}
function randomId(prefix = '') { return prefix + crypto.randomBytes(6).toString('hex'); }

export function createHub(ctx, { engineDir = ENGINE_DIR } = {}) {
  const log = makeLog();
  const state = {
    port: 0, server: null, baseUrl: '', starting: null, disposed: false,
    sessions: new Map(),       // sessionId -> { workspace, projectId, projectDir }
    known: new Map(),          // projectId -> meta
    scans: new Map(),          // workspace -> { at, projects }
    active: new Map(),         // projectDir -> entry
    uploads: new Map(),        // token -> { resolve, reject, timer }
    autoReviewEnabled: process.env.DSH_XB_AUTO_REVIEW !== '0',
    logs: [],
    startedAt: new Date().toISOString(),
  };
  const ring = (msg) => { const line = `${new Date().toISOString().slice(11, 19)} ${msg}`; state.logs.push(line); if (state.logs.length > 300) state.logs.shift(); log(msg); };

  /* ============================ 工程发现 / 会话 ============================ */
  function scanWorkspace(workspace, { force = false } = {}) {
    const ws = path.resolve(workspace || process.cwd());
    const cached = state.scans.get(ws);
    if (!force && cached && Date.now() - cached.at < 5000) {
      for (const m of cached.projects) state.known.set(m.id, m);
      return cached.projects;
    }
    let list = [];
    try { list = discoverProjects(ws, { maxDepth: 3 }); } catch (e) { ring('discover failed: ' + e.message); list = []; }
    for (const m of list) state.known.set(m.id, m);
    state.scans.set(ws, { at: Date.now(), projects: list });
    return list;
  }
  function projectById(id) {
    if (!id) return null;
    if (state.known.has(id)) { try { const m = projectMeta(state.known.get(id).dir); if (m) { state.known.set(id, m); return m; } } catch (e) {} }
    return null;
  }
  function findProjectParam(workspace, param) {
    if (!param) return null;
    const p = String(param);
    if (path.isAbsolute(p)) { const m = projectMeta(p); if (m) { state.known.set(m.id, m); return m; } return null; }
    const list = scanWorkspace(workspace);
    return list.find((m) => m.id === p || m.name === p || m.title === p || m.slug === p || m.dir === path.resolve(workspace, p)) || null;
  }
  async function workspaceFor(agent, signal) {
    try { const wd = ctx.get('workingDirectory'); if (wd && typeof wd.ensure === 'function') { const d = await wd.ensure(agent, signal); if (d) return d; } } catch (e) { /* ignore */ }
    try { const wd = ctx.get('workingDirectory'); if (wd && agent && agent.session && typeof wd.get === 'function') { const d = wd.get(agent.session); if (d) return d; } } catch (e) { /* ignore */ }
    try { if (agent && agent.session && agent.session.header && agent.session.header.cwd) return agent.session.header.cwd; } catch (e) { /* ignore */ }
    return process.cwd();
  }
  function sessionOf(sessionId) { return state.sessions.get(String(sessionId || '')) || null; }
  function selectForSession(sessionId, workspace, projectMetaObj) {
    const sid = String(sessionId || '');
    const prev = state.sessions.get(sid) || {};
    const rec = { workspace: workspace || prev.workspace || process.cwd(), projectId: projectMetaObj ? projectMetaObj.id : prev.projectId || null, projectDir: projectMetaObj ? projectMetaObj.dir : prev.projectDir || null, at: Date.now() };
    if (sid) state.sessions.set(sid, rec);
    if (projectMetaObj) activate(projectMetaObj, sid);
    return rec;
  }
  function resolveProjectForSession(sessionId, projectParam, { workspace: wsParam } = {}) {
    const sid = String(sessionId || '');
    const s = sessionOf(sid);
    const workspace = s ? s.workspace : (wsParam || null);
    if (projectParam) {
      const m = findProjectParam(workspace || process.cwd(), projectParam);
      if (m) { selectForSession(sid, workspace || path.dirname(m.dir), m); return m; }
    }
    if (s && s.projectDir) {
      if (state.known.has(s.projectId)) { try { const m = projectMeta(s.projectDir); if (m) { state.known.set(m.id, m); activate(m, sid); return m; } } catch (e) {} }
    }
    // 默认：会话工作区里最近修改的工程
    if (workspace) {
      const list = scanWorkspace(workspace);
      if (list.length) { selectForSession(sid, workspace, list[0]); return list[0]; }
    }
    return null;
  }

  /* ============================ 预览服务 ============================ */
  async function ensureServer() {
    if (state.server) return state.baseUrl;
    if (state.starting) return state.starting;
    state.starting = (async () => {
      const handler = (req, res) => { handleRequest(req, res).catch((e) => { try { if (!res.headersSent) writeJson(res, e.status || 500, { ok: false, code: e.code || 'E_INTERNAL', error: String((e && e.message) || e) }, corsHeaders(req)); else res.end(); } catch (err) { /* ignore */ } }); };
      // 优先用固定端口段：Web 端可直接探测到 Host 的预览服务（不必在对话里跑命令）；被占用则顺延，最后回退随机端口。
      const basePort = parseInt(process.env.DSH_XB_PORT || '57321', 10) || 57321;
      const candidates = [];
      for (let p = basePort; p < basePort + 28; p++) candidates.push(p);
      candidates.push(0);
      let lastErr = null;
      for (const p of candidates) {
        try {
          const server = http.createServer(handler);
          await new Promise((resolve, reject) => {
            const onErr = (e) => { try { server.removeListener('listening', onOk); } catch (err) {} reject(e); };
            const onOk = () => { try { server.removeListener('error', onErr); } catch (err) {} resolve(); };
            server.once('error', onErr); server.once('listening', onOk);
            server.listen(p, '127.0.0.1');
          });
          state.server = server;
          state.port = server.address().port;
          state.baseUrl = `http://127.0.0.1:${state.port}`;
          ring(`preview server on ${state.baseUrl}`);
          return state.baseUrl;
        } catch (e) { lastErr = e; if (p === 0) break; }
      }
      throw lastErr || new Error('无法绑定预览端口');
    })();
    try { return await state.starting; } catch (e) { state.starting = null; throw e; }
  }
  function corsHeaders(req) {
    const origin = req.headers.origin;
    if (!origin || !originAllowed(origin)) return { Vary: 'Origin' };
    return { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Private-Network': 'true', Vary: 'Origin' };
  }
  async function handleRequest(req, res) {
    const u = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = decodeURIComponent(u.pathname || '/');
    const method = req.method || 'GET';
    // CORS 预检
    if (method === 'OPTIONS' && pathname.startsWith('/api/')) {
      if (!originAllowed(req.headers.origin)) { res.writeHead(403); res.end(); return; }
      res.writeHead(204, { ...corsHeaders(req), 'Access-Control-Max-Age': '600' }); res.end(); return;
    }
    // 3D 概念演示（DSH 插件详情页内嵌）：静态资源，仅本机回环可达
    if ((pathname === '/intro3d' || pathname.startsWith('/intro3d/')) && (method === 'GET' || method === 'HEAD')) {
      const root = path.join(ENGINE_DIR, 'studio', 'intro3d');
      const rel = pathname === '/intro3d' || pathname === '/intro3d/' ? 'index.html' : pathname.slice('/intro3d/'.length);
      const abs = path.resolve(root, rel);
      if (!abs.startsWith(root + path.sep) || !fs.existsSync(abs) || !fs.statSync(abs).isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('404'); return; }
      const ext = path.extname(abs).toLowerCase();
      const body = fs.readFileSync(abs);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Content-Length': body.length, 'X-Content-Type-Options': 'nosniff' });
      if (method === 'HEAD') res.end(); else res.end(body);
      return;
    }
    // 预览壳页
    let m = /^\/p\/([^/]+)\/?$/.exec(pathname);
    if (m && (method === 'GET' || method === 'HEAD')) {
      const meta = projectById(m[1]);
      if (!meta) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('未知工程（请刷新面板）'); return; }
      const html = renderShell({ projectId: meta.id, entry: meta.entry || '/index.html', engine: meta.engine, title: meta.title });
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(html); return;
    }
    // 游戏资源
    m = /^\/g\/([^/]+)\/(.*)$/.exec(pathname);
    if (m && (method === 'GET' || method === 'HEAD')) {
      const meta = projectById(m[1]);
      if (!meta) { res.writeHead(404); res.end('unknown project'); return; }
      if (!fs.existsSync(meta.previewRoot)) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('尚未构建（请先运行 game_build 或「重新构建并验收」）'); return; }
      const rest = m[2] || 'index.html';
      const segs = rest.split('/').filter(Boolean);
      if (meta.engine !== 'cocos') {
        if (segs.some((s) => s === '..' || GAME_BLOCK_SEGMENTS.has(s))) { res.writeHead(404); res.end('404'); return; }
      } else if (segs.some((s) => s === '..')) { res.writeHead(404); res.end('404'); return; }
      let abs = path.resolve(meta.previewRoot, rest);
      if (abs !== meta.previewRoot && !abs.startsWith(meta.previewRoot + path.sep)) { res.writeHead(404); res.end('404'); return; }
      try { if (fs.statSync(abs).isDirectory()) abs = path.join(abs, 'index.html'); } catch (e) { res.writeHead(404); res.end('404'); return; }
      if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) { res.writeHead(404); res.end('404'); return; }
      const ext = path.extname(abs).toLowerCase();
      let body = fs.readFileSync(abs);
      if (ext === '.html' || ext === '.htm') body = Buffer.from(injectPreviewPatch(body.toString('utf8')));
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Length': body.length });
      if (method === 'HEAD') res.end(); else res.end(body);
      return;
    }
    // 生成物
    m = /^\/media\/([^/]+)\/(.*)$/.exec(pathname);
    if (m && (method === 'GET' || method === 'HEAD')) {
      const meta = projectById(m[1]);
      const rel = m[2] || '';
      if (!meta || !MEDIA_ROOTS.some((r) => rel.startsWith(r)) || rel.includes('..')) { res.writeHead(404); res.end('404'); return; }
      const abs = path.resolve(meta.dir, rel);
      if (!abs.startsWith(meta.dir + path.sep) || !fs.existsSync(abs) || !fs.statSync(abs).isFile()) { res.writeHead(404); res.end('404'); return; }
      const ext = path.extname(abs).toLowerCase();
      const body = fs.readFileSync(abs);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Content-Length': body.length, 'Accept-Ranges': 'bytes' });
      if (method === 'HEAD') res.end(); else res.end(body);
      return;
    }
    // API
    if (pathname.startsWith('/api/')) {
      if (!originAllowed(req.headers.origin)) { writeJson(res, 403, { ok: false, code: 'E_ORIGIN', error: '不允许的来源' }); return; }
      if (method === 'POST' && pathname === '/api/video-blob') {
        const token = u.searchParams.get('token') || '';
        const up = state.uploads.get(token);
        if (!up) { writeJson(res, 404, { ok: false, error: 'unknown upload token' }); return; }
        try {
          const buf = await readBody(req, 120 * 1024 * 1024);
          state.uploads.delete(token); clearTimeout(up.timer);
          up.resolve(buf);
          writeJson(res, 200, { ok: true, bytes: buf.length }, corsHeaders(req));
        } catch (e) { state.uploads.delete(token); up.reject(e); writeJson(res, 400, { ok: false, error: String(e.message || e) }); }
        return;
      }
      const api = await apiHandler(pathname, method, u, req, res);
      if (api !== undefined) writeJson(res, api.status || 200, api.body, corsHeaders(req));
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('404');
  }

  /* ============================ 激活 / 轮询 / 自动评审 ============================ */
  function activate(meta, sessionId) {
    let e = state.active.get(meta.dir);
    if (!e) {
      e = { dir: meta.dir, meta, sessions: new Set(), stamps: projectStamps(meta), pollTimer: null, autoTimer: null, reviewRunning: null, pendingTrigger: null, lastAutoAt: 0, lastChangeAt: 0, initialScheduled: false, busy: { build: null, edit: null, video: null }, lastEdit: readLatestEdit(meta), lastVideo: null };
      state.active.set(meta.dir, e);
      startPoll(e);
    }
    e.meta = meta;
    if (sessionId) e.sessions.add(String(sessionId));
    e.lastSeen = Date.now();
    maybeInitialReview(e);
    return e;
  }
  function startPoll(e) {
    if (e.pollTimer) return;
    e.pollTimer = setInterval(() => { if (state.disposed) return; try { poll(e); } catch (err) { ring('poll err: ' + err.message); } }, 2500);
    try { e.pollTimer.unref && e.pollTimer.unref(); } catch (err) { /* ignore */ }
  }
  function poll(e) {
    const meta = projectMeta(e.dir);
    if (!meta) return;
    const stamps = projectStamps(meta);
    const prev = e.stamps || {};
    const changed = stamps.sourceStamp !== prev.sourceStamp || stamps.buildStamp !== prev.buildStamp;
    const reportChanged = stamps.reportAt !== prev.reportAt || ((stamps.lastRun && stamps.lastRun.runId) || '') !== ((prev.lastRun && prev.lastRun.runId) || '');
    e.meta = meta; e.stamps = stamps;
    if ((changed || reportChanged) && Date.now() - (e.lastChangeAt || 0) > 1200) {
      e.lastChangeAt = Date.now();
      if (state.autoReviewEnabled && !e.busy.edit) scheduleAuto(e, reportChanged ? '验收/构建更新' : '源码变更', 7000);
    }
  }
  function maybeInitialReview(e) {
    if (e.initialScheduled || !state.autoReviewEnabled) return;
    e.initialScheduled = true;
    const latest = readLatestReview(e.meta);
    const fresh = latest && latest.projectId === e.meta.id && (Date.now() - Date.parse(latest.createdAt || 0) < 8 * 60 * 1000);
    if (!fresh) scheduleAuto(e, latest ? '工程有更新' : '首次打开', 1800);
  }
  function scheduleAuto(e, trigger, delay = 7000) {
    if (!state.autoReviewEnabled || state.disposed) return;
    if (e.autoTimer) { try { clearTimeout(e.autoTimer); } catch (err) {} }
    e.autoTimer = setTimeout(async () => {
      e.autoTimer = null;
      if (!state.autoReviewEnabled || state.disposed) return;
      if (e.busy.edit || e.reviewRunning) { e.pendingTrigger = trigger; return; }
      const since = Date.now() - (e.lastAutoAt || 0);
      if (since < 40000) { e.autoTimer = setTimeout(() => { e.autoTimer = null; if (!state.autoReviewEnabled || e.busy.edit || e.reviewRunning) { e.pendingTrigger = trigger; return; } runAuto(e, trigger); }, 40000 - since); try { e.autoTimer.unref && e.autoTimer.unref(); } catch (err) {} return; }
      runAuto(e, trigger);
    }, Math.max(0, delay));
    try { e.autoTimer.unref && e.autoTimer.unref(); } catch (err) { /* ignore */ }
  }
  async function runAuto(e, trigger) {
    e.lastAutoAt = Date.now();
    const sid = [...e.sessions][0] || '';
    ring(`auto review start (${trigger}) ${e.meta.title}`);
    try {
      const r = await runReviewFor(e.meta, { trigger: 'auto:' + trigger, sessionId: sid });
      ring(`auto review done (${trigger}) ${e.meta.title}: ${r.options ? r.options.length : 0} options, ${r.source}`);
    } catch (err) { ring(`auto review failed: ${err.message}`); }
    if (e.pendingTrigger) {
      const t = e.pendingTrigger; e.pendingTrigger = null;
      scheduleAuto(e, t, 5000);
    }
  }
  async function runReviewFor(meta, { trigger = 'manual', focus = '', sessionId = '', agent = null, force = false } = {}) {
    const e = state.active.get(meta.dir) || activate(meta, sessionId);
    if (e.reviewRunning) return e.reviewRunning;
    const run = (async () => {
      let ag = agent;
      if (!ag && sessionId) { try { const agents = ctx.get('agents'); ag = agents && typeof agents.get === 'function' ? agents.get(sessionId) : null; } catch (err) { ag = null; } }
      const review = await runDirector(ctx, { project: meta, agent: ag, focus, trigger });
      e.lastReviewAt = Date.now();
      try { e.busy.edit = e.busy.edit || null; } catch (err) {}
      return review;
    })();
    e.reviewRunning = run;
    try { return await run; } finally { if (e.reviewRunning === run) e.reviewRunning = null; }
  }

  /* ============================ 选区 / 提示词 / 发送 Agent ============================ */
  function selectionDir(meta) { return path.join(meta.dir, '.xiaobao', 'selections'); }
  function saveSelection(meta, { imageDataUrl, selection, sessionId }) {
    if (!imageDataUrl) throw httpErr(400, 'E_NO_IMAGE', '缺少选区截图');
    const id = 'sel-' + new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14) + '-' + randomId().slice(0, 4);
    const dir = selectionDir(meta);
    fs.mkdirSync(dir, { recursive: true });
    const pngPath = path.join(dir, id + '.png');
    const m = /^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/.exec(String(imageDataUrl));
    if (!m) throw httpErr(400, 'E_BAD_IMAGE', '选区截图不是合法 dataURL');
    fs.writeFileSync(pngPath, Buffer.from(m[2], 'base64'));
    const sel = {
      id, projectId: meta.id, at: new Date().toISOString(), sessionId: sessionId || '',
      rect: selection && selection.rect ? selection.rect : null,
      pixel: selection && selection.pixel ? selection.pixel : null,
      hit: selection && selection.hit ? selection.hit : null,
      status: selection && selection.status ? selection.status : null,
      pngPath, pngRel: path.relative(meta.dir, pngPath), image: { width: selection && selection.pixel ? selection.pixel.w : null, height: selection && selection.pixel ? selection.pixel.h : null },
    };
    fs.writeFileSync(path.join(dir, id + '.json'), JSON.stringify(sel, null, 2) + '\n');
    fs.writeFileSync(path.join(dir, 'latest.json'), JSON.stringify(sel, null, 2) + '\n');
    const e = state.active.get(meta.dir) || activate(meta, sessionId);
    e.lastSelection = sel;
    return sel;
  }
  function loadSelection(meta, id) {
    const dir = selectionDir(meta);
    let f;
    if (id && /^[a-zA-Z0-9_-]+$/.test(id)) f = path.join(dir, id + '.json');
    else f = path.join(dir, 'latest.json');
    try { const sel = JSON.parse(fs.readFileSync(f, 'utf8')); if (sel && sel.pngPath && !fs.existsSync(sel.pngPath)) sel.pngPath = path.resolve(meta.dir, sel.pngRel || ''); return sel; } catch (e) { return null; }
  }
  async function sendAgentPrompt(meta, sessionId, prompt, { pngPath = '', attach = false, trigger = 'prompt' } = {}) {
    let agent = null;
    try { const agents = ctx.get('agents'); agent = agents && typeof agents.get === 'function' ? agents.get(sessionId) : null; } catch (e) { agent = null; }
    if (!agent) throw httpErr(404, 'E_NO_AGENT', '当前会话没有运行中的 Agent；请用「放入输入框」或重新打开会话。');
    const route = resolveRoute(ctx, agent);
    let imageAttached = false;
    const content = [{ type: 'text', text: prompt }];
    if (pngPath && attach && route) {
      try {
        const can = await modelCanImage(ctx, route);
        if (can) {
          const att = ctx.get('attachments');
          if (att && typeof att.saveImage === 'function' && fs.existsSync(pngPath)) {
            const buf = fs.readFileSync(pngPath);
            const ref = await att.saveImage({ data: new Uint8Array(buf), mediaType: 'image/png', name: path.basename(pngPath) });
            if (ref) { content.push({ type: 'image', attachment: ref }); imageAttached = true; }
          }
        }
      } catch (e) { ring('attach image failed: ' + e.message); }
    }
    // 没附上图片时，把提示词里的“已附在消息里”改成文件路径指引，避免误导 Agent
    let finalPrompt = prompt;
    if (pngPath && !imageAttached) finalPrompt = finalPrompt.replace('（图片已附在本条消息里；也可以用 read_image 打开该文件）', '（请用 read_image 打开这个文件查看）');
    if (finalPrompt !== prompt) content[0].text = finalPrompt;
    const msg = { id: crypto.randomUUID(), role: 'user', content, source: { kind: 'user' } };
    const wasRunning = agent.status === 'running';
    agent.followup(msg);
    return { ok: true, queued: wasRunning, attached: imageAttached, prompt: finalPrompt, pngPath: pngPath || null, sessionId, agent: sessionId };
  }
  async function promptForSelection(meta, selectionId, instruction, mode) {
    const sel = loadSelection(meta, selectionId);
    if (!sel) throw httpErr(404, 'E_NO_SELECTION', '找不到选区（可能已过期），请重新选择。');
    const prompt = buildSelectionPrompt({ project: meta, selection: sel, instruction: instruction || '' });
    if (mode === 'prompt') return { ok: true, prompt, selectionId: sel.id, pngPath: sel.pngPath };
    return { ok: true, prompt, selectionId: sel.id, pngPath: sel.pngPath, mode: 'send' };
  }

  /* ============================ API 分发 ============================ */
  async function apiHandler(pathname, method, u, req, res) {
    // 全部 GET 状态类
    if (method === 'GET' && pathname === '/api/health') return { body: { ok: true, app: 'xiaobao-studio', version: VERSION, port: state.port, baseUrl: state.baseUrl, startedAt: state.startedAt, autoReview: state.autoReviewEnabled } };
    if (method === 'GET' && pathname === '/api/logs') return { body: { ok: true, logs: state.logs.slice(-Math.min(300, parseInt(u.searchParams.get('limit') || '120', 10))) } };

    if (method === 'GET' && pathname === '/api/state') {
      const sessionId = u.searchParams.get('sessionId') || '';
      const projectParam = u.searchParams.get('project') || '';
      const wsParam = u.searchParams.get('workspace') || '';
      let s = sessionOf(sessionId);
      // Web 端自带登录会话与工作区（SessionSummary.cwd）：首次请求直接建档，不需要在对话里插入命令记录
      if (!s && wsParam && path.isAbsolute(wsParam)) {
        const list = scanWorkspace(wsParam);
        let m = projectParam ? findProjectParam(wsParam, projectParam) : null;
        if (!m && list.length) m = list[0];
        selectForSession(sessionId, wsParam, m);
        s = sessionOf(sessionId);
      }
      const meta = resolveProjectForSession(sessionId, projectParam, { workspace: wsParam || undefined });
      if (!meta) return { body: { ok: true, version: VERSION, port: state.port, baseUrl: state.baseUrl, sessionId, workspace: s ? s.workspace : null, project: null, projects: [], review: null, busy: { review: false, edit: false, video: false, build: false }, autoReview: state.autoReviewEnabled } };
      const e = state.active.get(meta.dir) || activate(meta, sessionId);
      const latest = readLatestReview(meta);
      const videos = listVideos(meta);
      const latestSelection = e.lastSelection || loadSelection(meta, '');
      const editLatest = readLatestEdit(meta);
      const projects = (s ? scanWorkspace(s.workspace) : scanWorkspace(path.dirname(meta.dir))).map((m) => ({ id: m.id, title: m.title, name: m.name, dir: m.dir, engine: m.engine, runtime: m.runtime, genre: m.genre, levels: m.levels, mtime: m.mtime }));
      return {
        body: {
          ok: true, version: VERSION, port: state.port, baseUrl: state.baseUrl, sessionId,
          workspace: s ? s.workspace : null,
          project: {
            id: meta.id, dir: meta.dir, name: meta.name, title: meta.title, engine: meta.engine, runtime: meta.runtime, genre: meta.genre, levels: meta.levels, orientation: meta.orientation, theme: meta.theme, version: meta.version,
            designerUrl: meta.engine==='html' && fs.existsSync(path.join(meta.dir,'designer.html')) ? state.baseUrl+'/g/'+meta.id+'/designer.html' : null,
            entry: meta.entry, hasBuild: fs.existsSync(path.join(meta.previewRoot, 'index.html')), previewUrl: `${state.baseUrl}/p/${meta.id}/`, buildUrl: `${state.baseUrl}/g/${meta.id}${meta.entry || '/index.html'}`,
            stamps: e.stamps, staleBuild: !!e.stamps.sourceNewer,
            lastCheck: e.stamps.lastRun, reportAt: e.stamps.reportAt,
          },
          projects,
          review: latest ? { id: latest.id, createdAt: latest.createdAt, headline: latest.headline, source: latest.source, trigger: latest.trigger, options: (latest.options || []).length, recommended: (latest.options || []).find((o) => o.recommended) || null } : null,
          reviewRunning: !!e.reviewRunning, busy: { review: !!e.reviewRunning, edit: !!e.busy.edit, video: !!e.busy.video, build: !!e.busy.build },
          autoReview: state.autoReviewEnabled,
          video: videos.length ? { id: videos[0].id, level: videos[0].level, seconds: videos[0].durationSec || videos[0].seconds, createdAt: videos[0].createdAt, files: videos[0].files, review: videos[0].review || null, dir: videos[0].relDir } : null,
          videos: videos.slice(0, 6).map((v) => ({ id: v.id, level: v.level, seconds: v.durationSec || v.seconds, createdAt: v.createdAt, files: v.files, review: v.review || null })),
          selection: latestSelection ? { id: latestSelection.id, at: latestSelection.at, pngRel: latestSelection.pngRel, hit: latestSelection.hit, pixel: latestSelection.pixel, rect: latestSelection.rect } : null,
          edit: editLatest ? { id: editLatest.id, at: editLatest.at, summary: editLatest.summary, ok: editLatest.result && editLatest.result.ok, files: editLatest.files, verified: editLatest.result && editLatest.result.verified } : null,
          llm: { available: llmAvailable(ctx) },
        },
      };
    }
    if (method === 'GET' && pathname === '/api/review') {
      const sessionId = u.searchParams.get('sessionId') || '';
      const meta = resolveProjectForSession(sessionId, u.searchParams.get('project') || '');
      if (!meta) return { body: { ok: true, review: null, reviews: [] } };
      const id = u.searchParams.get('id') || '';
      return { body: { ok: true, review: readReview(meta, id), reviews: listReviews(meta, 12) } };
    }
    if (method === 'GET' && pathname === '/api/videos') {
      const meta = resolveProjectForSession(u.searchParams.get('sessionId') || '', u.searchParams.get('project') || '');
      if (!meta) return { body: { ok: true, videos: [] } };
      return { body: { ok: true, videos: listVideos(meta).map((v) => ({ ...v, dir: undefined })) } };
    }

    if (method === 'POST') {
      const body = await readJsonBody(req);
      const sessionId = String(body.sessionId || '');
      const action = pathname.replace(/^\/api\//, '');
      // 设置自动评审
      if (action === 'settings') {
        if (typeof body.autoReview === 'boolean') state.autoReviewEnabled = body.autoReview;
        if (state.autoReviewEnabled) { const meta = resolveProjectForSession(sessionId, body.projectId || ''); if (meta) maybeInitialReview(state.active.get(meta.dir) || activate(meta, sessionId)); }
        return { body: { ok: true, autoReview: state.autoReviewEnabled } };
      }
      if (action === 'select-project') {
        const s = sessionOf(sessionId);
        const meta = findProjectParam(s ? s.workspace : body.workspace || process.cwd(), body.projectId || body.project || '');
        if (!meta) return { status: 404, body: { ok: false, code: 'E_NO_PROJECT', error: '找不到该工程' } };
        selectForSession(sessionId, s ? s.workspace : path.dirname(meta.dir), meta);
        return { body: { ok: true, projectId: meta.id, title: meta.title } };
      }
      const meta = (() => {
        if (['selection', 'prompt', 'quick-edit', 'build', 'video', 'video/review', 'review', 'selection/prompt'].includes(action)) return resolveProjectForSession(sessionId, body.projectId || body.project || '');
        return null;
      })();
      const needMeta = () => { if (!meta) throw httpErr(400, 'E_NO_PROJECT', '当前会话没有可用的游戏工程'); return meta; };

      if (action === 'selection') {
        const m = needMeta();
        const sel = saveSelection(m, { imageDataUrl: body.imageDataUrl, selection: body.selection, sessionId });
        return { body: { ok: true, selection: { id: sel.id, pngPath: sel.pngPath, pngRel: sel.pngRel, mediaUrl: `${state.baseUrl}/media/${m.id}/${sel.pngRel}`, hit: sel.hit, rect: sel.rect, pixel: sel.pixel, status: sel.status, at: sel.at } } };
      }
      if (action === 'prompt') {
        const m = needMeta();
        const kind = body.kind || 'selection';
        let prompt = '';
        let pngPath = '';
        let selectionId = '';
        if (kind === 'selection') {
          const built = await promptForSelection(m, body.selectionId || '', body.instruction || '', body.mode === 'send' ? 'send' : 'prompt');
          prompt = built.prompt; pngPath = built.pngPath || ''; selectionId = built.selectionId;
        } else if (kind === 'option') {
          const rev = readReview(m, body.reviewId || '');
          if (!rev) throw httpErr(404, 'E_NO_REVIEW', '找不到评审，请先重新分析');
          const opt = (rev.options || []).find((o) => o.id === body.optionId) || (rev.options || []).find((o) => o.recommended);
          if (!opt) throw httpErr(404, 'E_NO_OPTION', '找不到该方案');
          prompt = buildOptionPrompt({ project: m, option: opt, review: rev });
        } else {
          prompt = String(body.prompt || '').trim();
          if (!prompt) throw httpErr(400, 'E_NO_PROMPT', '缺少内容');
        }
        if (body.mode === 'send') {
          const attach = kind === 'selection' ? true : !!body.attachImage;
          const sent = await sendAgentPrompt(m, sessionId, prompt, { pngPath, attach, trigger: kind });
          return { body: { ...sent, kind, selectionId: selectionId || null, optionId: body.optionId || null } };
        }
        return { body: { ok: true, prompt, pngPath: pngPath || null, selectionId: selectionId || null, optionId: body.optionId || null } };
      }
      if (action === 'quick-edit') {
        const m = needMeta();
        const e = state.active.get(m.dir) || activate(m, sessionId);
        if (e.busy.edit) return { status: 409, body: { ok: false, code: 'E_BUSY', error: '已有一个 AI 修改在进行中，请稍候。' } };
        if (e.busy.build) return { status: 409, body: { ok: false, code: 'E_BUSY', error: '工程正在构建/验收中，请稍候再试。' } };
        const sel = body.selectionId ? loadSelection(m, body.selectionId) : null;
        let agent = null; try { const agents = ctx.get('agents'); agent = agents && agents.get ? agents.get(sessionId) : null; } catch (err) { agent = null; }
        const job = (async () => {
          try {
            const r = await quickEdit(ctx, { project: m, agent, instruction: body.instruction || '', selection: sel, selectionId: body.selectionId || '', dryRun: !!body.dryRun });
            e.lastEdit = readLatestEdit(m) || e.lastEdit;
            // 记下最近一次快速修改
            if (r && r.editId) state.lastEdits = Object.assign(state.lastEdits || {}, { [m.dir]: r });
            return r;
          } finally { e.busy.edit = null; try { poll(e); } catch (err) {} }
        })();
        e.busy.edit = job;
        const result = await job;
        if (result && result.ok) scheduleAuto(e, 'AI 快速修改完成', 2500);
        return { body: result };
      }
      if (action === 'build') {
        const m = needMeta();
        const e = state.active.get(m.dir) || activate(m, sessionId);
        if (e.busy.build) return { status: 409, body: { ok: false, code: 'E_BUSY', error: '正在构建/验收中，请稍候。' } };
        if (e.busy.edit) return { status: 409, body: { ok: false, code: 'E_BUSY', error: 'AI 正在修改工程，请等它完成后再构建。' } };
        const job = (async () => {
          try { return await runCli(['check', '--dir', m.dir], { timeout: 600000 }); } finally { e.busy.build = null; try { poll(e); } catch (err) {} }
        })();
        e.busy.build = job;
        const r = await job;
        const rep = parseCliJson(r.out) || readReportJson(m.dir);
        const result = { ok: !!rep && rep.ok !== false && (r.code === 0 || r.code === 2), exitCode: r.code, runId: rep && rep.runId, delivery: rep && rep.delivery && rep.delivery.status, checks: rep ? (rep.checks || []).map((c) => c.name + ':' + c.status) : null, failures: (rep && rep.failures) || [], ms: 0, log: r.code === 0 ? '' : String((r.err || '') + (r.out || '')).slice(-1200) };
        if (result.ok) scheduleAuto(e, '重新构建并验收完成', 2500);
        return { body: result };
      }
      if (action === 'review') {
        const m = needMeta();
        const e = state.active.get(m.dir) || activate(m, sessionId);
        const focus = String(body.focus || '').trim();
        let agent = null; try { const agents = ctx.get('agents'); agent = agents && agents.get ? agents.get(sessionId) : null; } catch (err) { agent = null; }
        const review = await runReviewFor(m, { trigger: body.trigger || 'manual', focus, sessionId, agent });
        return { body: { ok: true, review } };
      }
      if (action === 'video') {
        const m = needMeta();
        const e = state.active.get(m.dir) || activate(m, sessionId);
        if (e.busy.video) return { status: 409, body: { ok: false, code: 'E_BUSY', error: '已有录制任务在进行中，请稍候。' } };
        let agent = null; try { const agents = ctx.get('agents'); agent = agents && agents.get ? agents.get(sessionId) : null; } catch (err) { agent = null; }
        const job = (async () => {
          try {
            const token = randomId('up-');
            let resolveUp, rejectUp;
            const promise = new Promise((resolve, reject) => { resolveUp = resolve; rejectUp = reject; });
            const timer = setTimeout(() => { const up = state.uploads.get(token); if (up) { state.uploads.delete(token); up.reject(new Error('上传超时')); } }, 180000);
            try { timer.unref && timer.unref(); } catch (err) {}
            state.uploads.set(token, { resolve: resolveUp, reject: rejectUp, timer });
            const r = await recordVideo({ baseUrl: state.baseUrl, project: m, projectId: m.id, level: body.level, seconds: body.seconds || 8, fps: body.fps || 30, auto: body.auto !== false, uploadToken: token, uploadPromise: promise, signal: req.signal });
            state.uploads.delete(token); clearTimeout(timer);
            if (r.ok && body.review) {
              try {
                const route = resolveRoute(ctx, agent);
                const rv = await reviewVideo(ctx, { project: m, videoId: r.video.id, route });
                if (rv.ok) r.review = rv.review; else r.reviewError = rv.error || 'AI 审片失败';
              } catch (err) { r.reviewError = String((err && err.message) || err); }
            }
            if (r.ok) { e.lastVideo = r.video; scheduleAuto(e, '录制了演示视频', 2500); }
            return r;
          } finally { e.busy.video = null; }
        })();
        e.busy.video = job;
        const result = await job;
        if (result && result.video) result.video = { ...result.video, mediaBase: `${state.baseUrl}/media/${m.id}/videos/${result.video.id}/` };
        return { body: result };
      }
      if (action === 'video/review') {
        const m = needMeta();
        let agent = null; try { const agents = ctx.get('agents'); agent = agents && agents.get ? agents.get(sessionId) : null; } catch (err) { agent = null; }
        const route = resolveRoute(ctx, agent);
        const r = await reviewVideo(ctx, { project: m, videoId: body.videoId || '', route });
        if (r.ok && r.video) r.video = { ...r.video, mediaBase: `${state.baseUrl}/media/${m.id}/videos/${r.video.id}/` };
        return { body: r };
      }
      throw httpErr(404, 'E_UNKNOWN_API', '未知接口：' + pathname);
    }
    return { status: 404, body: { ok: false, code: 'E_UNKNOWN', error: '未知请求' } };
  }

  function runCli(argv, { timeout = 600000 } = {}) {
    return new Promise((resolve) => {
      const child = spawn(process.execPath, [CLI, ...argv], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, cwd: REPO_DIR, stdio: ['ignore', 'pipe', 'pipe'] });
      let out = '', err = '';
      child.stdout.on('data', (d) => (out += d)); child.stderr.on('data', (d) => (err += d));
      const timer = setTimeout(() => { try { child.kill('SIGKILL'); } catch (e) {} resolve({ code: -1, out, err: err + '\n(timeout)' }); }, timeout);
      child.on('error', (e) => { clearTimeout(timer); resolve({ code: -2, out, err: String(e && e.message || e) }); });
      child.on('close', (code) => { clearTimeout(timer); resolve({ code, out, err }); });
    });
  }
  function parseCliJson(out) {
    const s = String(out || '');
    let idx = s.lastIndexOf('\n{');
    while (idx >= 0) {
      try { return JSON.parse(s.slice(idx + 1).trim()); } catch (e) { /* try earlier */ }
      idx = s.lastIndexOf('\n{', idx - 1);
    }
    const i = s.indexOf('{');
    if (i >= 0) { try { return JSON.parse(s.slice(i)); } catch (e) { /* ignore */ } }
    return null;
  }
  function readReportJson(dir) {
    for (const rel of ['cocos-check.json', 'godot-check.json', 'check-report.json']) {
      try { return JSON.parse(fs.readFileSync(path.join(dir, rel), 'utf8')); } catch (e) { /* next */ }
    }
    return null;
  }

  /* ============================ 工具层 API（index.js 调用） ============================ */
  async function toolBootstrap({ agent, sessionId, projectParam = '' }) {
    await ensureServer();
    const sid = String(sessionId || (agent && agent.session && agent.session.id) || (agent && agent.id) || '');
    const workspace = await workspaceFor(agent, undefined);
    const list = scanWorkspace(workspace);
    let meta = projectParam ? findProjectParam(workspace, projectParam) : null;
    if (!meta) {
      const s = sessionOf(sid);
      if (s && s.projectDir) { try { meta = projectMeta(s.projectDir); } catch (e) { meta = null; } }
    }
    if (!meta && list.length) meta = list[0];
    if (meta) selectForSession(sid, workspace, meta);
    else selectForSession(sid, workspace, null);
    const e = meta ? state.active.get(meta.dir) : null;
    return {
      ok: true, version: VERSION, port: state.port, baseUrl: state.baseUrl, sessionId: sid, workspace,
      projectId: meta ? meta.id : null, project: meta ? { id: meta.id, title: meta.title, dir: meta.dir, engine: meta.engine, genre: meta.genre, levels: meta.levels, entry: meta.entry, previewUrl: `${state.baseUrl}/p/${meta.id}/`, hasBuild: fs.existsSync(path.join(meta.previewRoot, 'index.html')) } : null,
      projects: list.map((m) => ({ id: m.id, title: m.title, dir: m.dir, engine: m.engine, genre: m.genre, levels: m.levels, mtime: m.mtime })),
      review: e ? null : null, autoReview: state.autoReviewEnabled,
    };
  }
  function toolStatus({ agent, sessionId }) {
    const sid = String(sessionId || (agent && agent.session && agent.session.id) || '');
    const s = sessionOf(sid);
    const meta = s && s.projectDir ? projectMeta(s.projectDir) : null;
    return { ok: true, sessionId: sid, workspace: s ? s.workspace : null, project: meta ? { id: meta.id, title: meta.title, dir: meta.dir, engine: meta.engine, genre: meta.genre, levels: meta.levels, previewUrl: `${state.baseUrl}/p/${meta.id}/` } : null, autoReview: state.autoReviewEnabled };
  }
  async function toolReview({ agent, sessionId, focus = '', projectParam = '' }) {
    const boot = await toolBootstrap({ agent, sessionId, projectParam });
    const meta = boot.projectId ? projectById(boot.projectId) : null;
    if (!meta) return { ok: false, error: '当前工作区没有找到游戏工程' };
    const review = await runReviewFor(meta, { trigger: 'tool:game_director', focus, sessionId: boot.sessionId, agent });
    return { ok: true, review: reviewSummary(review) };
  }
  async function toolDirector({ agent, sessionId, action = 'review', focus = '', projectParam = '' }) {
    const boot = await toolBootstrap({ agent, sessionId, projectParam });
    const meta = boot.projectId ? projectById(boot.projectId) : null;
    if (!meta) return { ok: false, error: '当前工作区没有找到游戏工程' };
    if (action === 'latest') {
      const r = readLatestReview(meta);
      return r ? { ok: true, review: reviewSummary(r) } : { ok: false, error: '还没有评审记录；先调用 game_director action=review 或打开右侧「开发引导」面板。' };
    }
    return toolReview({ agent, sessionId, focus, projectParam });
  }
  async function toolVideo({ agent, sessionId, action = 'record', level, seconds = 8, fps = 30, review = false, projectParam = '', videoId = '' }) {
    const boot = await toolBootstrap({ agent, sessionId, projectParam });
    const meta = boot.projectId ? projectById(boot.projectId) : null;
    if (!meta) return { ok: false, error: '当前工作区没有找到游戏工程' };
    if (action === 'list') return { ok: true, videos: listVideos(meta).map((v) => ({ id: v.id, level: v.level, durationSec: v.durationSec, createdAt: v.createdAt, files: v.files, review: v.review || null })) };
    if (action === 'review') {
      const route = resolveRoute(ctx, agent);
      const r = await reviewVideo(ctx, { project: meta, videoId: videoId || '', route });
      if (r.ok && r.video) r.video = { ...r.video, mediaBase: `${state.baseUrl}/media/${meta.id}/videos/${r.video.id}/` };
      return r;
    }
    // record
    const token = randomId('up-');
    let resolveUp, rejectUp;
    const promise = new Promise((resolve, reject) => { resolveUp = resolve; rejectUp = reject; });
    const timer = setTimeout(() => { const up = state.uploads.get(token); if (up) { state.uploads.delete(token); up.reject(new Error('上传超时')); } }, 180000);
    try { timer.unref && timer.unref(); } catch (e) {}
    state.uploads.set(token, { resolve: resolveUp, reject: rejectUp, timer });
    const r = await recordVideo({ baseUrl: state.baseUrl, project: meta, projectId: meta.id, level, seconds, fps, auto: true, uploadToken: token, uploadPromise: promise });
    state.uploads.delete(token); clearTimeout(timer);
    if (!r.ok) return r;
    if (review) {
      const route = resolveRoute(ctx, agent);
      const rv = await reviewVideo(ctx, { project: meta, videoId: r.video.id, route });
      if (rv.ok) r.review = rv.review;
    }
    r.video = { ...r.video, mediaBase: `${state.baseUrl}/media/${meta.id}/videos/${r.video.id}/` };
    const e = state.active.get(meta.dir); if (e) scheduleAuto(e, '录制了演示视频', 2500);
    return r;
  }
  async function toolQuickEdit({ agent, sessionId, instruction, selectionId = '', projectParam = '', dryRun = false }) {
    const boot = await toolBootstrap({ agent, sessionId, projectParam });
    const meta = boot.projectId ? projectById(boot.projectId) : null;
    if (!meta) return { ok: false, error: '当前工作区没有找到游戏工程' };
    const sel = selectionId ? loadSelection(meta, selectionId) : loadSelection(meta, '');
    const e = state.active.get(meta.dir) || activate(meta, boot.sessionId);
    const r = await quickEdit(ctx, { project: meta, agent, instruction, selection: sel, selectionId, dryRun });
    if (r && r.ok) scheduleAuto(e, 'AI 直接修改完成', 2500);
    return r;
  }
  async function toolPreview({ agent, sessionId, action = 'status', projectParam = '', level = 1, auto = true, seconds = 2 } = {}) {
    const boot = await toolBootstrap({ agent, sessionId, projectParam });
    const meta = boot.projectId ? projectById(boot.projectId) : null;
    if (!meta) return { ok: false, error: '当前工作区没有找到游戏工程' };
    if (action === 'projects') return { ok: true, projects: boot.projects, workspace: boot.workspace, projectId: meta.id };
    if (action === 'select_project') {
      const m = findProjectParam(boot.workspace, projectParam || '') || meta;
      selectForSession(boot.sessionId, boot.workspace, m);
      return { ok: true, projectId: m.id, title: m.title, dir: m.dir, previewUrl: `${state.baseUrl}/p/${m.id}/` };
    }
    if (action === 'last_selection') {
      const e = state.active.get(meta.dir) || activate(meta, boot.sessionId);
      const sel = e.lastSelection || loadSelection(meta, '');
      return { ok: !!sel, selection: sel ? { id: sel.id, at: sel.at, rect: sel.rect, pixel: sel.pixel, hit: sel.hit, status: sel.status, pngPath: sel.pngPath, mediaUrl: `${state.baseUrl}/media/${meta.id}/${sel.pngRel}` } : null };
    }
    if (action === 'capture') {
      // 用无头 Chrome 打开预览（可先进入指定关卡/自动演示），截整页图到 shots/preview-*.png
      const { HeadlessChrome } = await import('./chrome.mjs');
      const chrome = new HeadlessChrome({ width: meta.orientation === 'portrait' ? 720 : 1280, height: meta.orientation === 'portrait' ? 1280 : 720 });
      try {
        await chrome.launch();
        await chrome.navigate(`${state.baseUrl}/p/${meta.id}/?level=${level}&auto=${auto ? '1' : '0'}`, { waitMs: 500 });
        await chrome.waitFor('!!(window.__game) || document.querySelector("canvas")', { timeoutMs: 12000 });
        await chrome.evalJS(`(function(){var g=window.__game; if(!g) return 'no-debug'; try{g.begin&&g.begin(); if(g.startLevel) g.startLevel(${Number(level) || 1});}catch(e){} return 'ok';})()`);
        await sleep(seconds * 1000);
        const outDir = path.join(meta.dir, 'shots'); fs.mkdirSync(outDir, { recursive: true });
        const file = path.join(outDir, `preview-L${Number(level) || 1}-${Date.now()}.png`);
        await chrome.screenshot(file);
        return { ok: true, file, mediaUrl: `${state.baseUrl}/media/${meta.id}/shots/${path.basename(file)}`, previewUrl: `${state.baseUrl}/p/${meta.id}/` };
      } finally { await chrome.close(); }
    }
    return { ok: true, project: { id: meta.id, title: meta.title, dir: meta.dir, engine: meta.engine, genre: meta.genre, levels: meta.levels, previewUrl: `${state.baseUrl}/p/${meta.id}/`, hasBuild: fs.existsSync(path.join(meta.previewRoot, 'index.html')) }, workspace: boot.workspace, projects: boot.projects, autoReview: state.autoReviewEnabled };
  }
  function reviewSummary(review) {
    if (!review) return null;
    return {
      id: review.id, projectTitle: review.projectTitle, createdAt: review.createdAt, trigger: review.trigger, source: review.source, model: review.model, ms: review.ms,
      headline: review.headline, assessment: review.assessment, strengths: review.strengths, problems: review.problems,
      options: (review.options || []).map((o) => ({ id: o.id, rank: o.rank, category: o.category, title: o.title, oneLiner: o.oneLiner, plain: o.plain, whatYouGet: o.whatYouGet, time: o.time, doneWhen: o.doneWhen, whyNow: o.whyNow, evidence: o.evidence, plan: o.plan, effort: o.effort, impact: o.impact, risk: o.risk, files: o.files, prompt: o.prompt, recommended: o.recommended })),
      disagreements: review.disagreements, nextQuestion: review.nextQuestion, roleSummaries: review.roleSummaries, roles: review.roles, factsDigest: review.factsDigest,
      guide: review.guide || null,
    };
  }
  function noteToolComplete({ agent, dir, tool }) {
    try {
      if (!dir) return;
      const meta = projectMeta(dir);
      if (!meta) return;
      const sid = (agent && agent.session && agent.session.id) || (agent && agent.id) || '';
      // 找或建 active entry（不阻塞；workspace 从会话读）
      let e = state.active.get(meta.dir);
      if (!e) {
        e = { dir: meta.dir, meta, sessions: new Set(sid ? [String(sid)] : []), stamps: projectStamps(meta), pollTimer: null, autoTimer: null, reviewRunning: null, pendingTrigger: null, lastAutoAt: 0, lastChangeAt: Date.now(), initialScheduled: true, busy: { build: null, edit: null, video: null }, lastEdit: readLatestEdit(meta), lastVideo: null };
        state.active.set(meta.dir, e); startPoll(e);
      } else { e.meta = meta; if (sid) e.sessions.add(String(sid)); }
      e.stamps = projectStamps(meta);
      ring(`tool complete: ${tool} → ${meta.title}; schedule review`);
      scheduleAuto(e, 'tool:' + tool, 3500);
    } catch (err) { ring('noteToolComplete err: ' + err.message); }
  }
  function dispose() {
    state.disposed = true;
    for (const e of state.active.values()) { try { if (e.pollTimer) clearInterval(e.pollTimer); if (e.autoTimer) clearTimeout(e.autoTimer); } catch (err) {} }
    for (const up of state.uploads.values()) { try { clearTimeout(up.timer); up.reject(new Error('hub disposed')); } catch (err) {} }
    state.uploads.clear();
    try { if (state.server) state.server.close(); } catch (err) {}
    state.server = null;
  }

  async function bootstrapForCommand({ agent, rawInput = '', signal }) {
    const args = String(rawInput || '').trim().split(/\s+/);
    const sub = args[0] || 'info';
    const sessionId = (agent && agent.session && agent.session.id) || (agent && agent.id) || '';
    if (sub === 'info') {
      const boot = await toolBootstrap({ agent, sessionId });
      const payload = { v: 1, version: boot.version, port: boot.port, baseUrl: boot.baseUrl, sessionId: boot.sessionId, workspace: boot.workspace, projectId: boot.projectId, projectTitle: boot.project ? boot.project.title : null, projects: (boot.projects || []).length, hasProject: !!boot.projectId };
      return { kind: 'success', text: JSON.stringify(payload) };
    }
    if (sub === 'status') {
      const s = toolStatus({ agent, sessionId });
      return { kind: 'success', text: JSON.stringify({ ok: s.ok, project: s.project, workspace: s.workspace }) };
    }
    if (sub === 'review') {
      const focus = args.slice(1).join(' ');
      const r = await toolReview({ agent, sessionId, focus });
      if (!r.ok) return { kind: 'error', text: r.error || '评审失败' };
      const rv = r.review;
      return { kind: 'success', text: `评审完成（${rv.id} · ${rv.source}）：${rv.headline}\n` + rv.options.map((o) => `${o.rank}. ${o.recommended ? '★ ' : ''}${o.title}（${o.category}/${o.effort}）— ${o.oneLiner}`).join('\n') };
    }
    if (sub === 'video') {
      const seconds = Math.max(2, Math.min(30, parseInt(args[1] || '8', 10) || 8));
      const r = await toolVideo({ agent, sessionId, action: 'record', seconds });
      if (!r.ok) return { kind: 'error', text: r.error || '录制失败' };
      return { kind: 'success', text: `视频已录制：${r.video.id}（${r.video.durationSec || seconds}s，关卡 ${r.video.level}）\nMP4: ${r.video.mediaBase}${r.video.files.mp4 || ''}\nGIF: ${r.video.mediaBase}${r.video.files.gif || ''}\n预览面板里可直接播放；需要 AI 审片可运行 /xb-game review 或调用 game_video action=review。` };
    }
    if (sub === 'preview') {
      const boot = await toolBootstrap({ agent, sessionId });
      return { kind: 'success', text: boot.project ? `预览地址：${boot.project.previewUrl}\n工程：${boot.project.title}（${boot.project.dir}）` : '当前工作区没有找到游戏工程' };
    }
    return { kind: 'success', text: '小宝游戏引擎工作台命令：/xb-game info | status | review [关注点] | video [秒数] | preview' };
  }

  return {
    VERSION,
    ensureServer,
    state,
    scanWorkspace,
    toolBootstrap, toolStatus, toolReview, toolDirector, toolVideo, toolQuickEdit, toolPreview,
    noteToolComplete,
    bootstrapForCommand,
    dispose,
    _internal: { runReviewFor, activate, resolveProjectForSession, projectById, runCli, parseCliJson, loadSelection, saveSelection, scheduleAuto },
  };
}
