/* =========================================================================
 * engine/studio/video.mjs —— 游戏视频能力：无头录制演示 → MP4 / GIF / 分镜 + AI 审片
 *
 * 原理：无头 Chrome 打开「预览壳页」的录制模式；壳页用 canvas.captureStream +
 * MediaRecorder 录下真实游戏画面（同时壳页的机器人驱动自动演示），把 WebM 传回
 * Host；Host 用 ffmpeg 转 MP4/GIF/分镜。视频画面来自真实运行的游戏（不是截图拼的）。
 * 录制在无头环境中进行，不依赖 DSH 界面是否打开；也可由预览面板按钮触发。
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { HeadlessChrome, findChrome } from './chrome.mjs';
import { studioChat, studioJson, saveImageAttachment, routeLabel } from './llm.mjs';
import { collectFacts, pickScreenshots, readContent } from './projects.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function which(bin) {
  const dirs = String(process.env.PATH || '').split(path.delimiter);
  for (const d of dirs) { const p = path.join(d, bin); try { if (fs.existsSync(p)) return p; } catch (e) {} }
  for (const p of ['/opt/homebrew/bin/' + bin, '/usr/local/bin/' + bin, '/usr/bin/' + bin]) { try { if (fs.existsSync(p)) return p; } catch (e) {} }
  return null;
}
export function ffmpegPaths() { return { ffmpeg: process.env.FFMPEG || which('ffmpeg'), ffprobe: process.env.FFPROBE || which('ffprobe') }; }

function run(cmd, args, { timeoutMs = 120000 } = {}) {
  return new Promise((resolve) => {
    let out = '', err = '';
    let done = false;
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    const timer = setTimeout(() => { if (!done) { done = true; try { p.kill('SIGKILL'); } catch (e) {} resolve({ code: -1, out, err: err + '\n(timeout)' }); } }, timeoutMs);
    p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (err += d));
    p.on('error', (e) => { if (done) return; done = true; clearTimeout(timer); resolve({ code: -2, out, err: err + '\n' + String(e && e.message || e) }); });
    p.on('close', (code) => { if (done) return; done = true; clearTimeout(timer); resolve({ code, out, err }); });
  });
}

export function videosDir(project) { return path.join(project.dir, 'videos'); }
export function listVideos(project) {
  const dir = videosDir(project);
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    try {
      const meta = JSON.parse(fs.readFileSync(path.join(dir, e.name, 'meta.json'), 'utf8'));
      // 把完整审片（含 score/issues/suggestions/strengths）一并带给前端；meta.json 里只有摘要
      let review = meta.review || null;
      try {
        const full = JSON.parse(fs.readFileSync(path.join(dir, e.name, 'review.json'), 'utf8'));
        if (full && typeof full === 'object') review = full;
      } catch (err2) { /* no full review yet */ }
      out.push({ ...meta, review, dir: path.join(dir, e.name), relDir: 'videos/' + e.name });
    } catch (err) { /* ignore */ }
  }
  out.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  return out;
}

/** 选一个适合录演示的关卡：优先「典型时长」关卡，其次第 3 关/第 1 关。 */
export function pickDemoLevel(project) {
  try {
    let report = null;
    for (const rel of ['cocos-check.json', 'godot-check.json', 'check-report.json']) { try { report = JSON.parse(fs.readFileSync(path.join(project.dir, rel), 'utf8')); break; } catch (e) { /* next */ } }
    if (!report) throw new Error('no report');
    const rows = ((report.stats && report.stats.runtimeSim && report.stats.runtimeSim.rows) || (report.stats && report.stats.sim && report.stats.sim.levels) || []).filter((r) => r.status === 'won' && Number(r.seconds) > 0);
    if (rows.length) {
      const sorted = [...rows].sort((a, b) => a.seconds - b.seconds);
      return sorted[Math.floor(sorted.length * 0.55)].id;
    }
  } catch (e) { /* ignore */ }
  return Math.min(3, project.levels || 3) || 1;
}

/**
 * 录制一段游戏演示视频并转码。
 * @param {object} opts {baseUrl, project, projectId, level?, seconds?, fps?, auto?, uploadToken, uploadPromise, signal}
 * @returns {Promise<object>} {ok, video, error?}
 */
export async function recordVideo({ baseUrl, project, projectId, level, seconds = 8, fps = 30, auto = true, uploadToken, uploadPromise, signal } = {}) {
  const started = Date.now();
  const id = 'v' + new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
  const outDir = path.join(videosDir(project), id);
  fs.mkdirSync(outDir, { recursive: true });
  const chrome = new HeadlessChrome({ width: (project.orientation === 'portrait') ? 720 : 1280, height: (project.orientation === 'portrait') ? 1280 : 720 });
  if (!findChrome()) return { ok: false, error: '未找到 Chrome/Chromium（无法无头录制）', code: 'E_NO_CHROME' };
  const chosenLevel = level != null ? Number(level) : pickDemoLevel(project);
  let recordResult = null;
  try {
    await chrome.launch();
    const url = `${baseUrl}/p/${encodeURIComponent(projectId)}/?record=1&upload=${encodeURIComponent(uploadToken || '')}&level=${chosenLevel}&seconds=${seconds}&fps=${fps}&auto=${auto ? '1' : '0'}`;
    await chrome.navigate(url, { waitMs: 300 });
    // 等壳页给出录制结果
    const t0 = Date.now();
    while (Date.now() - t0 < (seconds + 40) * 1000) {
      if (signal && signal.aborted) throw new Error('录制被取消');
      try {
        const done = await chrome.evalJS('window.__xbRecordDone || null');
        if (done) { recordResult = done; break; }
      } catch (e) { /* page navigating */ }
      await sleep(350);
    }
    if (!recordResult) throw new Error('录制超时：壳页没有返回结果');
    if (!recordResult.ok) throw new Error(recordResult.error || '壳页录制失败');
  } catch (e) {
    try { fs.rmSync(outDir, { recursive: true, force: true }); } catch (err) { /* ignore */ }
    return { ok: false, error: String((e && e.message) || e), ms: Date.now() - started };
  } finally {
    await chrome.close();
  }
  // 取回 WebM
  let webm = null;
  try { webm = await Promise.race([uploadPromise, sleep(15000).then(() => { throw new Error('上传录制结果超时'); })]); } catch (e) { webm = null; }
  if (!webm || !webm.length) { try { fs.rmSync(outDir, { recursive: true, force: true }); } catch (err) {} return { ok: false, error: '没有收到录制数据（上传失败或超时）' }; }
  const webmPath = path.join(outDir, 'gameplay.webm');
  fs.writeFileSync(webmPath, webm);
  const files = { webm: 'gameplay.webm' };
  const tools = ffmpegPaths();
  const meta = {
    id, projectId, title: project.title, dir: project.dir, level: chosenLevel, seconds, fps,
    orientation: project.orientation || 'landscape', engine: project.engine,
    createdAt: new Date().toISOString(), trigger: 'video',
    recorder: { mime: recordResult.mime, bytes: webm.length, canvas: recordResult.canvas || null, status: recordResult.status || null, hasDebug: !!(recordResult.status && !recordResult.status.generic) },
    files, sizes: { webm: webm.length }, ms: Date.now() - started,
  };
  let durationSec = null;
  if (tools.ffmpeg) {
    // 1) MP4（H.264，兼容性最好）
    const mp4 = path.join(outDir, 'gameplay.mp4');
    const r1 = await run(tools.ffmpeg, ['-y', '-v', 'error', '-i', webmPath, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4], { timeoutMs: 120000 });
    if (r1.code === 0 && fs.existsSync(mp4)) { files.mp4 = 'gameplay.mp4'; meta.sizes.mp4 = fs.statSync(mp4).size; }
    // 2) GIF（640 宽，12fps，适合 README/分享）
    const gif = path.join(outDir, 'gameplay.gif');
    const r2 = await run(tools.ffmpeg, ['-y', '-v', 'error', '-i', webmPath, '-vf', 'fps=12,scale=640:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=bayer', gif], { timeoutMs: 120000 });
    if (r2.code === 0 && fs.existsSync(gif)) { files.gif = 'gameplay.gif'; meta.sizes.gif = fs.statSync(gif).size; }
    // 3) 时长 + 海报
    let durOut = null;
    if (tools.ffprobe) { const rp = await run(tools.ffprobe, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', webmPath], { timeoutMs: 20000 }); durOut = parseFloat(String(rp.out || '').trim()); }
    if (!Number.isFinite(durOut) || durOut <= 0) {
      if (tools.ffprobe) { const rp = await run(tools.ffprobe, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', mp4], { timeoutMs: 20000 }); durOut = parseFloat(String(rp.out || '').trim()); }
    }
    durationSec = Number.isFinite(durOut) && durOut > 0 ? Math.round(durOut * 10) / 10 : seconds;
    meta.durationSec = durationSec;
    const poster = path.join(outDir, 'poster.png');
    const r3 = await run(tools.ffmpeg, ['-y', '-v', 'error', '-ss', String(Math.min(1.2, durationSec * 0.35)), '-i', mp4, '-frames:v', '1', '-vf', 'scale=960:-1', poster], { timeoutMs: 30000 });
    if (r3.code === 0 && fs.existsSync(poster)) { files.poster = 'poster.png'; meta.sizes.poster = fs.statSync(poster).size; }
    // 4) 分镜（3×2 网格）
    const storyboard = path.join(outDir, 'storyboard.png');
    const fpsTile = Math.max(0.35, Math.min(2.5, 6 / Math.max(1, durationSec)));
    const r4 = await run(tools.ffmpeg, ['-y', '-v', 'error', '-i', mp4, '-vf', `fps=${fpsTile.toFixed(3)},scale=480:-1,tile=3x2:padding=6:margin=6:color=0x0b0d12`, '-frames:v', '1', storyboard], { timeoutMs: 60000 });
    if (r4.code === 0 && fs.existsSync(storyboard)) { files.storyboard = 'storyboard.png'; meta.sizes.storyboard = fs.statSync(storyboard).size; }
  } else {
    meta.warning = '未找到 ffmpeg，仅保留 WebM 原始录制';
    meta.durationSec = seconds;
  }
  meta.ffmpeg = !!tools.ffmpeg;
  meta.files = files;
  meta.ms = Date.now() - started;
  fs.writeFileSync(path.join(outDir, 'meta.json'), JSON.stringify(meta, null, 2) + '\n');
  return { ok: true, video: meta, dir: outDir };
}

/* ------------------------------ AI 审片（多模态） ------------------------------ */
export async function reviewVideo(ctx, { project, videoId = '', route = null, signal = null } = {}) {
  const list = listVideos(project);
  const video = videoId ? list.find((v) => v.id === videoId || v.relDir.endsWith(videoId)) : list[0];
  if (!video) return { ok: false, error: '还没有视频可审（先录制一段演示视频）' };
  const vdir = video.dir;
  const started = Date.now();
  const model = routeLabel(route);
  const facts = collectFacts(project);
  const frames = [];
  for (const rel of ['poster.png', 'storyboard.png', 'gameplay.gif']) {
    const p = path.join(vdir, rel);
    if (fs.existsSync(p) && fs.statSync(p).size > 2000) frames.push(p);
  }
  // 额外抽 2 帧（开头/结尾）用于多模态审片
  const tools = ffmpegPaths();
  const mp4 = path.join(vdir, 'gameplay.mp4');
  const webm = path.join(vdir, 'gameplay.webm');
  const src = fs.existsSync(mp4) ? mp4 : (fs.existsSync(webm) ? webm : null);
  if (tools.ffmpeg && src) {
    for (const [tag, at] of [['early', 0.8], ['late', Math.max(1, (video.durationSec || 6) * 0.78)]]) {
      const out = path.join(vdir, `frame-${tag}.png`);
      const r = await run(tools.ffmpeg, ['-y', '-v', 'error', '-ss', String(at), '-i', src, '-frames:v', '1', '-vf', 'scale=960:-1', out], { timeoutMs: 30000 });
      if (r.code === 0 && fs.existsSync(out)) frames.push(out);
    }
  }
  const images = [];
  for (const f of frames.slice(0, 4)) { const ref = await saveImageAttachment(ctx, f); if (ref) images.push({ attachment: ref, file: f }); }
  const summary = {
    title: project.title, engine: project.engine, genre: project.genre, orientation: project.orientation, level: video.level,
    durationSec: video.durationSec, fps: video.fps, hasAudio: false, canvas: video.recorder && video.recorder.canvas,
    checks: facts.report ? facts.report.checks : null,
    visual: facts.report ? facts.report.visual : null,
    bot: facts.report && facts.report.botBatch ? facts.report.botBatch.summary : null,
    gates: facts.gates ? facts.gates.counts : null,
  };
  const system = [
    '你是资深游戏美术/体验审片人（Art & UX Director），正在看一段**真实运行的游戏录屏分镜**和项目验收数据。',
    '任务：像玩家一样评价画面与体验，指出具体、可执行的改进点；不要空话，不要编造视频里没有的东西。',
    '重点关注：第一眼吸引力、HUD 可读性/排版、层级与配色、画面留白/拥挤、动效与反馈、竖屏/横屏适配、是否有「AI 味」或廉价占位感、与题材气质是否一致。',
    '只输出 JSON：{"score":0-100,"summary":"两三句总体评价","strengths":["..."],"issues":[{"area":"HUD/画面/动效/布局/引导/美术风格","issue":"具体问题","evidence":"在画面哪里看到","severity":"high|medium|low","suggestion":"怎么改"}],"suggestions":[{"title":"...","detail":"...","priority":"P0|P1|P2"}],"verdict":"keep|polish|rework"}',
  ].join('\n');
  const user = [
    '请审片。视频信息与项目事实：',
    JSON.stringify(summary, null, 2),
    images.length ? `附上 ${images.length} 张画面（海报/分镜/关键帧），请结合画面评价。` : '（当前模型不支持图片输入；请根据数据与文字描述给出保守审片意见。）',
    '如果视频画面有文字/布局明显问题，请指出具体位置。',
  ].join('\n');
  let res;
  if (route) {
    res = await studioJson(ctx, { route, system, userText: user, images, maxTokens: 2800, effortMode: 'fast', signal }, { retry: true });
    if (!res.ok || !res.json) {
      // 审片 JSON 偶发被截断：用更精炼的输出要求再试一次（仍然保留多模态画面证据）
      const concise = user + '\n\n上一次输出没有形成完整 JSON（可能被截断）。请只输出一个合法 JSON 对象，不要 Markdown 代码块、不要注释；务必精炼：summary 不超过 2 句，issues 最多 4 条，suggestions 最多 3 条，strengths 最多 3 条。';
      const res2 = await studioJson(ctx, { route, system, userText: concise, images, maxTokens: 2800, effortMode: 'fast', signal }, { retry: true });
      if (res2.ok && res2.json) res = res2;
    }
  } else res = { ok: false, error: '未配置模型路由' };
  let review;
  let source = 'llm';
  if (res.ok && res.json && typeof res.json === 'object') {
    const j = res.json;
    review = {
      score: Number.isFinite(Number(j.score)) ? Math.max(0, Math.min(100, Math.round(Number(j.score)))) : null,
      summary: String(j.summary || '').slice(0, 600),
      strengths: (Array.isArray(j.strengths) ? j.strengths : []).slice(0, 6).map((x) => String(x).slice(0, 200)),
      issues: (Array.isArray(j.issues) ? j.issues : []).slice(0, 10).map((x) => ({ area: String(x.area || '').slice(0, 40), issue: String(x.issue || '').slice(0, 240), evidence: String(x.evidence || '').slice(0, 200), severity: ['high', 'medium', 'low'].includes(x.severity) ? x.severity : 'medium', suggestion: String(x.suggestion || '').slice(0, 240) })),
      suggestions: (Array.isArray(j.suggestions) ? j.suggestions : []).slice(0, 6).map((x) => ({ title: String(x.title || '').slice(0, 100), detail: String(x.detail || '').slice(0, 300), priority: ['P0', 'P1', 'P2'].includes(x.priority) ? x.priority : 'P1' })),
      verdict: ['keep', 'polish', 'rework'].includes(j.verdict) ? j.verdict : 'polish',
    };
  } else {
    source = 'heuristic';
    const issues = [];
    if (facts.report && facts.report.visual && facts.report.visual.issues) for (const it of facts.report.visual.issues.slice(0, 5)) issues.push({ area: 'HUD/画面', issue: it.detail || it.type, evidence: it.path || '视觉清单', severity: it.severity === 'fail' ? 'high' : 'medium', suggestion: '按视觉清单修复该节点' });
    if (facts.report && facts.report.botBatch && facts.report.botBatch.summary) {
      const s = facts.report.botBatch.summary;
      if (s.difficulty === '偏短') issues.push({ area: '节奏', issue: `机器人 p50 仅 ${s.botP50}s，演示视频里节奏偏快/关卡偏短`, evidence: 'bot-batch', severity: 'medium', suggestion: '提高目标或增加波次，让一局更有起伏' });
    }
    review = { score: null, summary: `AI 审片不可用（${res.error || '未配置模型'}），以下为根据验收数据生成的保守意见；画面主观判断需人确认。`, strengths: ['可运行且可通过机器人通关（以验收报告为准）'], issues, suggestions: issues.slice(0, 4).map((x, i) => ({ title: x.suggestion, detail: x.issue, priority: i === 0 ? 'P0' : 'P1' })), verdict: 'polish' };
  }
  review.source = source;
  review.model = source === 'llm' ? model : null;
  review.reviewedAt = new Date().toISOString();
  review.video = video.id;
  review.frames = images.map((i) => path.basename(i.file));
  review.ms = Date.now() - started;
  fs.writeFileSync(path.join(vdir, 'review.json'), JSON.stringify(review, null, 2) + '\n');
  // 同步回写 meta.json 的 review 摘要
  try { const meta = JSON.parse(fs.readFileSync(path.join(vdir, 'meta.json'), 'utf8')); meta.review = { score: review.score, summary: review.summary, verdict: review.verdict, source: review.source }; fs.writeFileSync(path.join(vdir, 'meta.json'), JSON.stringify(meta, null, 2) + '\n'); } catch (e) { /* ignore */ }
  return { ok: true, review, video: listVideos(project).find((v) => v.id === video.id) || video };
}
