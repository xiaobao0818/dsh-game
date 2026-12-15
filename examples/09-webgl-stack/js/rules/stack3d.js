/* =========================================================================
 * rules/stack3d.js —— 3D 叠叠高（WebGL 3D 规则 + 3D 场景）
 * 移动方块左右摆动；对齐塔顶时放下。完美不缩边、错开缩边、完全错开则失败。
 * ========================================================================= */
import { MeshBuilder, M4, parseColor, mixColor, shade } from '../gl3d.js';
import * as R from '../render.js';

const BH = 0.56, BD = 2.0;

function palOf(theme) {
  const p = (theme && theme.palette) || {};
  const g = (x, d) => parseColor(x || d);
  return {
    skyTop: mixColor((p.sky && p.sky[0]) || '#101828', '#05060f', 0.44),
    skyBottom: mixColor((p.sky && p.sky[1]) || '#1a2340', '#0d1528', 0.28),
    ground: mixColor(mixColor(p.ground || '#333', '#27324f', 0.55), p.accent || '#ffd76a', 0.06),
    stone: mixColor(p.groundDark || '#222', '#3b4667', 0.6),
    accent: g(p.accent, '#ffd76a'), accent2: g(p.accent2, '#ff7a59'), hero: g(p.hero, '#9fe8ff'), hero2: g(p.hero2, '#3f8fb8'),
    gold: g(p.gold, '#ffd76a'), danger: g(p.danger, '#ff5d5d'), ok: g(p.ok, '#5cffb0'), ink: g(p.ink, '#0d1024'),
    moon: mixColor(g(p.accent2, '#ff7ad9'), (p.sky && p.sky[0]) || '#101828', 0.45),
  };
}
function css(c) { if (typeof c === 'string') return c; const a = parseColor(c); return `rgb(${Math.round(a[0] * 255)},${Math.round(a[1] * 255)},${Math.round(a[2] * 255)})`; }
function skyOf(pal) { return { top: pal.skyTop, bottom: pal.skyBottom, glow: mixColor(pal.accent, pal.skyBottom, 0.5), sunColor: mixColor(pal.gold, '#ffffff', 0.55), sunPos: [0.74, 0.64] }; }
function lightOf() { return { dir: [0.35, 0.86, 0.46], color: [1.28, 1.18, 1.05], ambient: [0.56, 0.6, 0.74] }; }
function fogOf(pal) { return { color: mixColor(pal.skyBottom, pal.ink, 0.32), density: 0.0085 }; }
function hashF(i) { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }
function blockColors(pal) { return [pal.accent, pal.accent2, pal.hero, pal.gold, pal.ok, mixColor(pal.accent, pal.hero, 0.5), mixColor(pal.accent2, pal.gold, 0.5), pal.hero2]; }

function buildScene(gl, pal) {
  const mb = new MeshBuilder();
  // 地面 + 圆形基座
  mb.box(0, -1.9, 0, 70, 1.2, 70, pal.ground);
  mb.cylinder(0, -1.7, 0, 6.2, 5.2, 0.5, 28, pal.stone, { em: 0.04 });
  mb.cylinder(0, -1.25, 0, 4.3, 4.0, 0.75, 28, mixColor(pal.stone, pal.accent, 0.25), { em: 0.08 });
  mb.torus(0, -0.48, 0, 4.05, 0.12, pal.accent, { seg: 40, tube: 8, em: 0.68, rotX: Math.PI / 2 });
  mb.torus(0, -0.48, 0, 4.55, 0.06, pal.gold, { seg: 40, tube: 5, em: 0.75, rotX: Math.PI / 2 });
  // 后方两座大灯柱 + 两侧矮灯（不挡镜头）
  for (const [x, z] of [[-6.8, -4.6], [6.8, -4.6]]) {
    mb.cylinder(x, -1.5, z, 0.42, 0.26, 5.6, 8, mixColor(pal.stone, pal.accent, 0.4), { em: 0.1 });
    mb.octa(x, 4.2, z, 0.5, pal.accent, { sy: 1.6, em: 0.7 });
    mb.torus(x, 4.2, z, 0.9, 0.08, pal.gold, { seg: 22, tube: 5, em: 0.7 });
  }
  for (const [x, z] of [[-5.6, 2.1], [5.6, 2.1]]) {
    mb.cylinder(x, -1.5, z, 0.26, 0.16, 1.6, 8, mixColor(pal.stone, pal.accent, 0.35), { em: 0.1 });
    mb.octa(x, 0.34, z, 0.3, pal.accent2, { sy: 1.5, em: 0.68 });
  }
  // 远山 / 云峰
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + 0.3;
    const r = 25 + hashF(k * 3.1) * 16;
    const h = 6 + hashF(k * 5.3) * 10;
    mb.cone(Math.cos(a) * r, -1.8, Math.sin(a) * r - 8, 3.4 + hashF(k) * 3, h, 6, mixColor(pal.skyBottom, pal.accent, 0.08 + hashF(k) * 0.08), { em: 0.02 });
  }
  // 月亮/星球
  mb.sphere(-16, 16, -42, 7.5, pal.moon, { seg: 20, rings: 12, sy: 1, em: 0.25 });
  mb.torus(-16, 16, -42, 11.2, 0.32, mixColor(pal.gold, pal.accent, 0.4), { seg: 36, tube: 5, em: 0.45, rotX: 1.15 });
  return gl.upload(mb);
}
function unitBox(gl, color) { const mb = new MeshBuilder(); mb.box(0, 0, 0, 1, 1, 1, color, { em: 0.13 }); return gl.upload(mb); }
function scene(gl, pal) {
  const colors = blockColors(pal);
  return { world: buildScene(gl, pal), blocks: colors.map((c) => unitBox(gl, c)) };
}

/* ------------------------------ 标题 3D 场景 ------------------------------ */
export function title3D(gl, app, t) {
  const pal = palOf(app.content.theme);
  if (!app._stack3dTitle) app._stack3dTitle = scene(gl, pal);
  const M = app._stack3dTitle;
  const a = Math.sin(t * 0.22) * 0.62;
  const eye = [Math.sin(a) * 2.2 + 5.2, 4.7 + Math.sin(t * 0.3) * 0.22, 11.4 + Math.cos(a) * 1.1];
  gl.frame({
    cam: { eye, target: [0, 2.55, 0], fov: 46, near: 0.2, far: 180 },
    sky: skyOf(pal), light: lightOf(), fog: fogOf(pal), shadow: { focus: [0, 2.2, 0], range: 12 },
  }, () => {
    gl.draw(M.world);
    const tower = [[0, 2.35, 0.12], [0.18, 1.95, 0.3], [-0.1, 1.7, 0.45], [0.08, 1.45, 0.6], [-0.06, 1.3, 0.68]];
    tower.forEach(([x, w, rot], i) => {
      gl.draw(M.blocks[i % M.blocks.length], M4.mulAll(M4.translate(x, BH / 2 + i * BH + 0.02, 0), M4.rotY(rot), M4.scale(w, BH * 0.93, BD * 0.9)));
    });
    const mx = Math.cos(t * 1.5) * 1.75, my = BH / 2 + tower.length * BH + 0.02;
    gl.draw(M.blocks[5 % M.blocks.length], M4.mulAll(M4.translate(mx, my, 0), M4.rotY(0.2), M4.scale(1.25, BH * 0.93, BD * 0.9)));
    gl.point(mx, my + 0.34, 0, pal.gold, 26, 0.45);
    for (let i = 0; i < 18; i++) { const f = hashF(i * 1.73); gl.point((f - 0.5) * 26, 1.5 + hashF(i * 3.3) * 12, -6 - hashF(i * 5.1) * 18, i % 3 ? pal.accent : pal.gold, 5 + f * 5, 0.35); }
  });
}

/* ------------------------------ 规则 ------------------------------ */
export function createRule(svc) {
  const { content, level } = svc;
  const pal = palOf(content.theme);
  const TARGET = level.target || 8;
  const BASE_W = level.baseWidth || 2.4;
  const AMP = level.amplitude || 2.0;
  const OMEGA = level.speed || 1.4;
  const PERFECT = level.perfect || 0.22;
  const MIN_OVERLAP = level.minOverlap || 0.16;

  const rule = {
    status: 'playing',
    init() {
      rule._st = {
        t: 0, time: 0, blockT: 0, blocks: [{ x: 0, w: BASE_W }], placed: 0,
        perfect: 0, combo: 0, bestCombo: 0, score: 0, dropQueued: false,
        status: 'playing', parts: [], flash: 0, flashMsg: '', shake: 0, fail: 0, failX: 0, failW: 0, finishSent: false,
      };
      rule.status = 'playing'; rule._glReady = false;
      return rule;
    },
    update(dt) {
      const st = rule._st; if (!st) return;
      if (st.status !== 'playing') { st.doneT = (st.doneT || 0) + dt; updateParts(st, dt); return; }
      st.t += dt; st.time += dt;
      if (st.flash > 0) st.flash = Math.max(0, st.flash - dt * 2.4);
      if (st.shake > 0) st.shake = Math.max(0, st.shake - dt * 3);
      if (st.dropQueued) { st.dropQueued = false; dropNow(); if (st.status !== 'playing') return; }
      st.blockT += dt;
      updateParts(st, dt);
      rule.status = st.status;
    },
    pointer(kind, x, y, key) {
      const st = rule._st; if (!st || st.status !== 'playing') return;
      if (kind === 'down') st.dropQueued = true;
      else if (kind === 'key') {
        const k = String(key || '').toLowerCase();
        if (k === ' ' || k === 'spacebar' || k === 'enter' || k === 'arrowdown' || k === 's') st.dropQueued = true;
      }
    },
    bot(dt) {
      const st = rule._st; if (!st || st.status !== 'playing') return;
      if (st.blockT < 0.08) return;
      const top = st.blocks[st.blocks.length - 1];
      const dx = movingX(st) - top.x;
      // 稍微预判：按当前速度在下一帧后是否仍会靠近中心
      if (Math.abs(dx) < 0.135) st.dropQueued = true;
    },
    result() {
      const st = rule._st || {};
      const win = st.status === 'won';
      const stars = !win ? 0 : st.perfect >= TARGET * 0.6 ? 3 : st.perfect >= Math.max(1, TARGET * 0.3) ? 2 : 1;
      const score = (st.score || 0) + stars * 120;
      return { win, stars, score, time: st.time || 0, kills: st.perfect || 0, perfect: st.perfect || 0, placed: st.placed || 0, target: TARGET };
    },
    debug() {
      const st = rule._st || {}; const top = st.blocks ? st.blocks[st.blocks.length - 1] : null;
      return { placed: st.placed || 0, target: TARGET, perfect: st.perfect || 0, combo: st.combo || 0, topWidth: top ? +top.w.toFixed(2) : 0, movingX: +(movingX(st) || 0).toFixed(2), topX: top ? +top.x.toFixed(2) : 0, status: st.status };
    },
    draw3D(gl, app) {
      const st = rule._st; if (!st) return;
      if (!rule._glReady) { rule._gl = scene(gl, pal); rule._glReady = true; }
      const M = rule._gl;
      const n = st.blocks.length;
      const towerH = n * BH;
      const targetY = 0.95 + towerH * 0.5;
      const dist = 6.2 + towerH * 0.32;
      const sh = st.shake ? Math.sin(st.time * 65) * 0.16 * st.shake : 0;
      const eye = [dist * 0.52 + sh, targetY + dist * 0.36, dist * 0.82];
      gl.frame({
        cam: { eye, target: [0, targetY, 0], fov: 48, near: 0.2, far: 190 },
        sky: skyOf(pal), light: lightOf(), fog: fogOf(pal),
        shadow: { focus: [0, Math.min(4.8, towerH * 0.45), 0], range: 13 },
      }, () => {
        gl.draw(M.world);
        // 已叠方块
        for (let i = 0; i < n; i++) {
          const b = st.blocks[i];
          gl.draw(M.blocks[i % M.blocks.length], M4.mulAll(M4.translate(b.x, BH / 2 + i * BH + 0.02, 0), M4.scale(b.w, BH * 0.93, BD)));
        }
        // 正在移动的方块
        if (st.status === 'playing') {
          const mx = movingX(st), my = BH / 2 + n * BH + 0.02;
          gl.draw(M.blocks[n % M.blocks.length], M4.mulAll(M4.translate(mx, my, 0), M4.scale(st.blocks[n - 1].w, BH * 0.93, BD)));
          gl.point(mx, my + 0.38, 0, pal.gold, 24, 0.42);
          // 向下对齐参考线
          const top = st.blocks[n - 1];
          for (let k = 0; k < 4; k++) gl.point(top.x, BH / 2 + n * BH - 0.3 - k * 0.16, 0, pal.accent, 8, 0.22);
        } else if (st.status === 'lost' && st.failW > 0) {
          // 掉落方块
          const ft = Math.min(1, (st.doneT || 0) * 1.4);
          gl.draw(M.blocks[n % M.blocks.length], M4.mulAll(M4.translate(st.failX + ft * 1.8, BH / 2 + n * BH - ft * ft * 5.2, 0), M4.rotZ(ft * 1.6), M4.scale(st.failW, BH * 0.93, BD)));
        }
        // 完美落下的光环
        if (st.flash > 0) {
          const top = st.blocks[n - 1]; const y = BH / 2 + n * BH;
          gl.point(top.x, y, 0, pal.gold, 44 * st.flash + 6, 0.65 * st.flash);
          gl.point(top.x, y, 0, pal.ok, 60 * st.flash + 6, 0.4 * st.flash);
        }
        // 粒子
        for (const p of st.parts) gl.point(p.x, p.y, p.z, p.c, p.size, Math.max(0, p.life / p.max) * 0.9);
        // 空中星点
        for (let i = 0; i < 26; i++) { const f = hashF(i * 1.73 + 0.6); gl.point((f - 0.5) * 32, 3 + hashF(i * 3.3) * 15, -8 - hashF(i * 5.1) * 22, i % 3 ? pal.accent : pal.gold, 5 + f * 5, 0.32); }
      });
    },
    drawHUD(ctx, t) {
      const st = rule._st; if (!st) return;
      const W = svc.W || 1280, H = svc.H || 720;
      const g = ctx.createLinearGradient(0, 0, 0, 100);
      g.addColorStop(0, 'rgba(4,6,14,.78)'); g.addColorStop(1, 'rgba(4,6,14,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, 112);
      R.text(ctx, `第 ${level.id} 关 · ${level.name || ''}`, 22, 24, { size: 19, color: '#fff', stroke: 'rgba(0,0,0,.55)' });
      R.text(ctx, `已叠 ${st.placed} / ${TARGET} 层`, 22, 53, { size: 15, color: 'rgba(255,255,255,.85)', weight: 700 });
      const bx = 22, by = 70, bw = Math.min(300, W * 0.3), bh = 8;
      R.roundRect(ctx, bx, by, bw, bh, 4); ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fill();
      R.roundRect(ctx, bx, by, Math.max(4, bw * Math.min(1, st.placed / TARGET)), bh, 4); ctx.fillStyle = css(pal.gold); ctx.fill();
      R.text(ctx, `完美 ${st.perfect}`, W - 96, 28, { size: 19, color: '#ffe9a8', align: 'right', weight: 800 });
      if (st.combo >= 2) R.text(ctx, `${st.combo} 连击`, W / 2, 58, { size: 22, color: css(pal.gold), align: 'center', weight: 800, stroke: 'rgba(0,0,0,.5)' });
      if (st.time < 7) {
        ctx.globalAlpha = Math.max(0, Math.min(1, (7 - st.time) / 2));
        R.text(ctx, '等方块摆到塔顶正中对齐时，点击屏幕 / 按空格放下', W / 2, H - 30, { size: 15, color: 'rgba(255,255,255,.8)', align: 'center', weight: 600 });
        ctx.globalAlpha = 1;
      }
      // 完美 / 偏差文字
      if (st.flash > 0 && st.flashMsg) {
        ctx.globalAlpha = Math.min(1, st.flash * 1.6);
        R.text(ctx, st.flashMsg, W / 2, H * 0.2, { size: 34, align: 'center', color: '#ffe9a8', stroke: 'rgba(0,0,0,.65)', weight: 900 });
        ctx.globalAlpha = 1;
      }
    },
  };

  function movingX(st) {
    if (!st || !st.blocks) return 0;
    const top = st.blocks[st.blocks.length - 1];
    return top.x + Math.cos(st.blockT * OMEGA) * AMP;
  }
  function sfx(name) { try { svc.audio && svc.audio.sfx && svc.audio.sfx(name); } catch (e) {} }
  function addBurst(st, x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random();
      st.parts.push({ x: x + Math.cos(a) * r * 1.5, y: y + Math.sin(a) * r * 0.7, z: (Math.random() - 0.5) * 1.6, vx: Math.cos(a) * (1 + Math.random() * 3), vy: Math.abs(Math.sin(a)) * (1 + Math.random() * 2.5), vz: (Math.random() - 0.5) * 2, life: 0.4 + Math.random() * 0.35, max: 0.75, c: color, size: 8 + Math.random() * 8 });
    }
  }
  function updateParts(st, dt) {
    for (let i = st.parts.length - 1; i >= 0; i--) {
      const p = st.parts[i]; p.life -= dt; if (p.life <= 0) { st.parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= 6 * dt;
    }
    if (st.parts.length > 90) st.parts.splice(0, st.parts.length - 90);
  }
  function finish(st) { st.finishSent = true; try { svc.finish && svc.finish(rule.result()); } catch (e) {} rule.status = st.status; }

  function dropNow() {
    const st = rule._st; if (!st || st.status !== 'playing') return;
    const n = st.blocks.length, top = st.blocks[n - 1];
    const mx = movingX(st);
    const dx = mx - top.x, adx = Math.abs(dx);
    const my = BH / 2 + n * BH + 0.02;
    if (adx < PERFECT) {
      st.blocks.push({ x: top.x, w: top.w });
      st.placed += 1; st.perfect += 1; st.combo += 1; st.bestCombo = Math.max(st.bestCombo, st.combo);
      st.score += 100 + Math.min(120, st.combo * 15);
      st.flash = 1; st.flashMsg = st.combo >= 3 ? '完美 ×' + st.combo : '完美对齐！';
      sfx('coin'); addBurst(st, top.x, my, pal.gold, 18);
    } else if (top.w - adx >= Math.max(MIN_OVERLAP, 0.02)) {
      const nw = top.w - adx, nx = (top.x + mx) / 2;
      st.blocks.push({ x: nx, w: nw });
      st.placed += 1; st.combo = 0; st.score += 20 + Math.round((1 - adx / top.w) * 35);
      st.flash = 0.55; st.flashMsg = adx < 0.5 ? '不错！' : '有点歪';
      sfx('move'); addBurst(st, nx, my, pal.accent, 6);
    } else {
      // 错开太多：掉落失败
      st.status = 'lost'; st.failX = mx; st.failW = top.w; st.shake = 1; st.doneT = 0;
      sfx('lose'); finish(st); return;
    }
    st.blockT = 0;
    st.t = st.t;
    if (st.placed >= TARGET) {
      st.status = 'won'; st.flash = 1; st.flashMsg = '叠到啦！'; sfx('win'); finish(st); return;
    }
    rule.status = st.status;
  }
  return rule;
}
