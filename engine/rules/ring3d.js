/* =========================================================================
 * rules/ring3d.js —— 3D 星环飞行（WebGL 3D 规则 + 3D 场景）
 * 自动向前飞行；拖动/方向键操控星梭，穿过悬浮光环；时限内达成目标环数。
 * ========================================================================= */
import { RNG } from '../core.js';
import { MeshBuilder, M4, parseColor, mixColor, shade } from '../gl3d.js';
import * as R from '../render.js';

const BOUND_X = 3.15, BOUND_Y0 = 0.72, BOUND_Y1 = 4.6;

function palOf(theme) {
  const p = (theme && theme.palette) || {};
  const g = (x, d) => parseColor(x || d);
  const sky0 = (p.sky && p.sky[0]) || '#05081a', sky1 = (p.sky && p.sky[1]) || '#152448';
  return {
    skyTop: mixColor(sky0, '#04050d', 0.45), skyBottom: mixColor(sky1, '#0c142a', 0.25),
    accent: g(p.accent, '#5ce1ff'), accent2: g(p.accent2, '#ff7ad9'), gold: g(p.gold, '#ffe066'),
    hero: g(p.hero, '#9fe8ff'), hero2: g(p.hero2, '#3f8fb8'), danger: g(p.danger, '#ff5d5d'), ok: g(p.ok, '#5cffb0'),
    ink: g(p.ink, '#050a1a'), ground: g(p.ground, '#12283a'),
    planet: mixColor(g(p.accent2, '#ff7ad9'), sky0, 0.52), rock: mixColor(g(p.ground, '#12283a'), '#41518a', 0.35),
  };
}
function skyOf(pal) { return { top: pal.skyTop, bottom: pal.skyBottom, glow: mixColor(pal.accent, pal.skyBottom, 0.5), sunColor: mixColor(pal.gold, '#ffffff', 0.65), sunPos: [0.76, 0.68] }; }
function lightOf() { return { dir: [0.32, 0.86, 0.4], color: [1.3, 1.2, 1.08], ambient: [0.58, 0.62, 0.78] }; }
function fogOf(pal) { return { color: mixColor(pal.skyBottom, pal.ink, 0.3), density: 0.0075 }; }
function hashF(i) { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }
function css(c) { if (typeof c === 'string') return c; const a = parseColor(c); return `rgb(${Math.round(a[0] * 255)},${Math.round(a[1] * 255)},${Math.round(a[2] * 255)})`; }

/* ---------- 场景几何 ---------- */
function skyScene(gl, pal) {
  const mb = new MeshBuilder();
  // 远处大行星 + 行星环
  mb.sphere(-17, 11, -78, 11, pal.planet, { seg: 22, rings: 14, sy: 1, em: 0.12 });
  mb.torus(-17, 11, -78, 15.5, 0.55, mixColor(pal.gold, pal.accent, 0.35), { seg: 40, tube: 6, em: 0.45, rotX: 1.12 });
  mb.torus(-17, 11, -78, 18.6, 0.22, mixColor(pal.accent, pal.ink, 0.2), { seg: 40, tube: 4, em: 0.35, rotX: 1.12 });
  // 低位云海 / 星原
  mb.box(0, -8, -120, 260, 2, 360, mixColor(pal.skyBottom, pal.ink, 0.35), { em: 0.02 });
  for (let i = 0; i < 34; i++) {
    const f = hashF(i * 2.37 + 5.1), g = hashF(i * 7.13 + 1.7);
    const x = (i % 2 ? 1 : -1) * (7 + f * 22), y = -2 + g * 9, z = -(8 + hashF(i * 3.7) * 150);
    const h = 2 + f * 6;
    mb.octa(x, y, z, 0.7 + g * 1.5, mixColor(pal.rock, pal.accent, 0.14), { sy: 1.6, em: 0.16 });
    mb.cone(x + 1.2, y - 1.2, z + 1, 1 + f * 1.3, h, 6, mixColor(pal.rock, '#1b2544', 0.5), { em: 0.04 });
  }
  // 起点的引路柱
  for (const x of [-4.8, 4.8]) {
    mb.cylinder(x, -2, 6, 0.5, 0.2, 7.2, 8, mixColor(pal.rock, pal.accent, 0.45), { em: 0.15 });
    mb.octa(x, 5.5, 6, 0.55, pal.accent, { sy: 1.7, em: 0.72 });
    mb.torus(x, 5.5, 6, 0.95, 0.07, pal.gold, { seg: 22, tube: 5, em: 0.72 });
  }
  return gl.upload(mb);
}
function ringMesh(gl, core, rim, em) {
  const mb = new MeshBuilder();
  mb.torus(0, 0, 0, 1, 0.075, core, { seg: 32, tube: 8, em });
  mb.torus(0, 0, 0, 1.14, 0.032, rim, { seg: 32, tube: 5, em: Math.min(0.95, em + 0.15) });
  // 环上的四个方向标（菱形），帮助辨认环心
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; mb.octa(Math.cos(a) * 1.0, Math.sin(a) * 1.0, 0, 0.12, rim, { sy: 1.7, em: 0.8 }); }
  return gl.upload(mb);
}
function shipMesh(gl, pal) {
  const mb = new MeshBuilder();
  const b = mixColor(pal.hero, '#cfe9ff', 0.25), d = shade(pal.hero2, 0.95);
  mb.octa(0, 0, 0, 0.36, b, { sy: 2.1, em: 0.22 });
  mb.box(0.5, 0, 0, 0.66, 0.06, 0.46, d, { em: 0.12, ry: 0.15 });
  mb.box(-0.5, 0, 0, 0.66, 0.06, 0.46, d, { em: 0.12, ry: -0.15 });
  mb.box(0.92, 0, 0.16, 0.2, 0.16, 0.32, pal.accent, { em: 0.6 });
  mb.box(-0.92, 0, 0.16, 0.2, 0.16, 0.32, pal.accent, { em: 0.6 });
  mb.sphere(0, 0.2, -0.1, 0.15, pal.accent2, { seg: 8, rings: 5, em: 0.8 });
  mb.cylinder(0, -0.86, 0, 0.15, 0.2, 0.3, 8, pal.accent2, { em: 0.85 });
  return gl.upload(mb);
}
function sceneMeshes(gl, pal) {
  return {
    skyScene: skyScene(gl, pal),
    ring: ringMesh(gl, pal.accent, mixColor(pal.accent, '#ffffff', 0.25), 0.62),
    ringPass: ringMesh(gl, pal.ok, '#ffffff', 0.8),
    ringMiss: ringMesh(gl, pal.danger, pal.accent2, 0.4),
    ship: shipMesh(gl, pal),
  };
}

/* ------------------------------ 标题 3D 场景 ------------------------------ */
export function title3D(gl, app, t) {
  const pal = palOf(app.content.theme);
  if (!app._ring3dTitle) app._ring3dTitle = sceneMeshes(gl, pal);
  const M = app._ring3dTitle;
  const a = Math.sin(t * 0.16) * 0.5;
  const eye = [Math.sin(a) * 3.6, 4.25 + Math.sin(t * 0.3) * 0.25, 6.4 + Math.cos(a) * 1.8];
  gl.frame({
    cam: { eye, target: [0, 2.55, -16], fov: 58, near: 0.2, far: 260 },
    sky: skyOf(pal), light: lightOf(), fog: fogOf(pal), shadow: false,
  }, () => {
    gl.draw(M.skyScene);
    const ringPos = [[0.0, 2.66, -12.5, 2.72], [5.6, 4.2, -27, 2.1], [-6.2, 1.3, -41, 1.9]];
    ringPos.forEach((p, i) => {
      const [x, y, z, sc] = p;
      gl.draw(M.ring, M4.mulAll(M4.translate(x, y, z), M4.rotY(Math.sin(t * 0.7 + i) * 0.12), M4.rotX(-0.05), M4.scale(sc, sc, sc)));
      for (let k = 0; k < 8; k++) { const ang = t * 0.8 + k * Math.PI / 4; gl.point(x + Math.cos(ang) * sc * 1.14, y + Math.sin(ang) * sc * 1.14, z, i % 2 ? pal.gold : pal.accent, 14, 0.42); }
    });
    const sx = Math.sin(t * 0.7) * 0.8, sy = 2.38 + Math.sin(t * 1.3) * 0.18;
    gl.draw(M.ship, M4.mulAll(M4.translate(sx, sy, -6.9), M4.rotZ(Math.cos(t * 0.7) * 0.25), M4.rotX(-Math.PI / 2), M4.scale(0.86, 0.86, 0.86)));
    for (let i = 0; i < 30; i++) {
      const f = hashF(i * 1.77 + 0.4), g = hashF(i * 3.93);
      gl.point((f - 0.5) * 34, 1 + g * 15, -4 - hashF(i * 5.1) * 70, i % 3 ? pal.accent : pal.gold, 5 + f * 5, 0.4);
    }
  });
}

/* ------------------------------ 规则 ------------------------------ */
export function createRule(svc) {
  const { content, level } = svc;
  const pal = palOf(content.theme);
  const NEED = level.need || 6, COUNT = level.ringCount || NEED + 2, SPEED = level.speed || 15;
  const RADIUS = level.radius || 1.8;
  const TIME_LIMIT = level.timeLimit || 30;

  function makeRings() {
    const rng = new RNG('ring3d:' + (content.slug || 'r') + ':' + (level.id || 1) + ':' + (level.seed || 0));
    const rings = [];
    let z = 15, x = 0, y = 2.4;
    const amp = level.wobble || 2.2;
    for (let i = 0; i < COUNT; i++) {
      const side = i % 2 ? 1 : -1;
      // 左右交替 + 上下交替，且必须明显偏离屏幕中央：不操作只停在 (0,2.4) 是穿不过去的
      let tx = side * (1.9 + rng.next() * 1.0), ty = (i % 2 ? 3.45 : 1.45) + (rng.next() - 0.5) * 0.5;
      x = Math.max(-2.85, Math.min(2.85, x * 0.18 + tx * 0.82));
      y = Math.max(1.2, Math.min(4.05, y * 0.18 + ty * 0.82));
      rings.push({ i, x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), radius: RADIUS * (0.94 + rng.next() * 0.1), state: 'idle', pulse: 0 });
      z += (level.spacing || 16) * (0.9 + rng.next() * 0.2);
    }
    return rings;
  }

  let glc = null;
  const rule = {
    status: 'playing',
    init() {
      rule._st = {
        t: 0, time: 0, s: 0, x: 0, y: 2.4, tx: 0, ty: 2.4, roll: 0,
        rings: makeRings(), passed: 0, missed: 0, combo: 0, bestCombo: 0, score: 0,
        status: 'playing', parts: [], trail: [], trailT: 0, flash: 0, finishSent: false, botT: 0,
        lastX: 0,
      };
      rule.status = 'playing'; rule._glReady = false;
      return rule;
    },
    update(dt) {
      const st = rule._st; if (!st) return;
      if (st.status !== 'playing') { st.doneT = (st.doneT || 0) + dt; updateParts(st, dt); return; }
      st.t += dt; st.time += dt;
      const prevS = st.s;
      st.s += SPEED * dt;
      const k = Math.min(1, dt * 5.4);
      const ox = st.x, oy = st.y;
      st.x += (st.tx - st.x) * k; st.y += (st.ty - st.y) * k;
      st.roll = Math.max(-0.55, Math.min(0.55, (st.x - ox) * 2.2));
      // 尾迹
      st.trailT += dt;
      if (st.trailT > 0.028) {
        st.trailT = 0; st.trail.push({ x: st.x, y: st.y, z: st.s, t: st.time });
        if (st.trail.length > 28) st.trail.shift();
      }
      // 穿越判定
      for (const r of st.rings) {
        if (r.state !== 'idle') continue;
        if (prevS <= r.z && st.s >= r.z) {
          const d = Math.hypot(st.x - r.x, st.y - r.y);
          const pass = d <= r.radius * 0.84;
          r.state = pass ? 'passed' : 'missed'; r.pulse = 1;
          if (pass) {
            st.passed += 1; st.combo += 1; st.bestCombo = Math.max(st.bestCombo, st.combo);
            st.score += 100 + Math.min(100, st.combo * 10); sfx(st, 'coin'); st.flash = 1;
            addBurst(st, r.x, r.y, r.z, pal.gold, 16);
            if (st.combo === 4 || st.combo === 8) { try { svc.toast && svc.toast(st.combo + ' 连击！'); } catch (e) {} }
          } else {
            st.missed += 1; st.combo = 0; sfx(st, 'hit');
            addBurst(st, st.x, st.y, r.z, pal.danger, 10);
          }
        }
      }
      if (st.flash > 0) st.flash = Math.max(0, st.flash - dt * 2.2);
      for (const r of st.rings) if (r.pulse > 0) r.pulse = Math.max(0, r.pulse - dt * 1.6);
      updateParts(st, dt);
      // 结束判定
      const lastZ = st.rings.length ? st.rings[st.rings.length - 1].z : 10;
      const allDone = st.rings.every((r) => r.state !== 'idle');
      if (allDone && st.s > lastZ + 3) { st.status = st.passed >= NEED ? 'won' : 'lost'; finish(st); return; }
      if (st.time >= TIME_LIMIT) { st.status = st.passed >= NEED ? 'won' : 'lost'; finish(st); return; }
      if (st.passed >= NEED) {
        // 已达成目标：仍可继续飞完剩余环拿更高分；飞到末尾自动结束
        if (st.s > lastZ + 3) { st.status = 'won'; finish(st); return; }
      }
      rule.status = st.status;
    },
    pointer(kind, x, y, key) {
      const st = rule._st; if (!st || st.status !== 'playing') return;
      if (kind === 'down' || kind === 'move') {
        if (x == null) return;
        const W = svc.W || 1280, H = svc.H || 720;
        st.tx = Math.max(-BOUND_X, Math.min(BOUND_X, ((x / W) - 0.5) * 6.4));
        st.ty = Math.max(BOUND_Y0, Math.min(BOUND_Y1, 1.0 + (1 - y / H) * 3.8));
      } else if (kind === 'key') {
        const k = String(key || '').toLowerCase();
        if (k === 'arrowleft' || k === 'a') st.tx = Math.max(-BOUND_X, st.tx - 0.5);
        else if (k === 'arrowright' || k === 'd') st.tx = Math.min(BOUND_X, st.tx + 0.5);
        else if (k === 'arrowup' || k === 'w') st.ty = Math.min(BOUND_Y1, st.ty + 0.45);
        else if (k === 'arrowdown' || k === 's') st.ty = Math.max(BOUND_Y0, st.ty - 0.45);
      }
    },
    bot(dt) {
      const st = rule._st; if (!st || st.status !== 'playing') return;
      st.botT += dt; if (st.botT < 0.035) return; st.botT = 0;
      let next = null;
      for (const r of st.rings) if (r.state === 'idle') { next = r; break; }
      if (!next) { st.tx = 0; st.ty = 2.4; return; }
      st.tx = next.x; st.ty = next.y;
    },
    result() {
      const st = rule._st || {};
      const win = st.status === 'won';
      const stars = !win ? 0 : st.missed === 0 ? 3 : st.missed === 1 ? 2 : 1;
      const timeLeft = Math.max(0, TIME_LIMIT - (st.time || 0));
      const score = (st.score || 0) + Math.round(timeLeft * 6) + stars * 120;
      return { win, stars, score, time: st.time || 0, kills: st.passed || 0, passed: st.passed || 0, missed: st.missed || 0, bestCombo: st.bestCombo || 0 };
    },
    debug() {
      const st = rule._st || {};
      const next = (st.rings || []).find((r) => r.state === 'idle');
      return { s: Math.round(st.s || 0), passed: st.passed || 0, need: NEED, total: COUNT, missed: st.missed || 0, combo: st.combo || 0, timeLeft: +(Math.max(0, TIME_LIMIT - (st.time || 0))).toFixed(1), x: +(st.x || 0).toFixed(2), y: +(st.y || 0).toFixed(2), next: next ? next.i : -1, status: st.status };
    },
    draw3D(gl, app) {
      const st = rule._st; if (!st) return;
      if (!rule._glReady) { rule._gl = sceneMeshes(gl, pal); rule._glReady = true; }
      const M = rule._gl;
      const eye = [st.x * 0.36, 2.9 + st.y * 0.2, -st.s + 6.4];
      const target = [st.x * 0.46, 1.95 + st.y * 0.3, -st.s - 11.5];
      gl.frame({
        cam: { eye, target, fov: 66, near: 0.2, far: 260 },
        sky: skyOf(pal), light: lightOf(), fog: fogOf(pal), shadow: false,
      }, () => {
        gl.draw(M.skyScene);
        // 星环
        for (const r of st.rings) {
          if (r.z < st.s - (r.state === 'idle' ? 0.2 : 0.6) || r.z > st.s + 100) continue;
          const mesh = r.state === 'passed' ? M.ringPass : r.state === 'missed' ? M.ringMiss : M.ring;
          const pulse = r.pulse ? 1 + r.pulse * 0.08 : 1;
          const spin = r.state === 'idle' ? Math.sin(st.t * 0.8 + r.i) * 0.1 : 0;
          gl.draw(mesh, M4.mulAll(M4.translate(r.x, r.y, -r.z), M4.rotY(spin), M4.scale(r.radius * pulse, r.radius * pulse, r.radius * pulse)));
          if (r.state === 'idle') {
            const col = r.i === (st.rings.find((x) => x.state === 'idle') || {}).i ? pal.gold : pal.accent;
            for (let k = 0; k < 8; k++) {
              const a = st.t * 0.7 + k * Math.PI / 4;
              gl.point(r.x + Math.cos(a) * r.radius * 1.14, r.y + Math.sin(a) * r.radius * 1.14, -r.z, col, 13, 0.42);
            }
            gl.point(r.x, r.y, -r.z, col, 26, 0.2);
          }
        }
        // 星梭
        gl.draw(M.ship, M4.mulAll(M4.translate(st.x, st.y, -st.s), M4.rotZ(st.roll), M4.rotX(-Math.PI / 2), M4.scale(0.82, 0.82, 0.82)));
        // 引擎光
        gl.point(st.x - 0.14, st.y, -st.s + 0.92, pal.accent, 20, 0.8);
        gl.point(st.x + 0.14, st.y, -st.s + 0.92, pal.accent2, 20, 0.7);
        // 尾迹
        for (let i = 0; i < st.trail.length; i++) {
          const p = st.trail[i], f = i / st.trail.length;
          gl.point(p.x, p.y, -p.z + 0.9, i % 2 ? pal.accent : pal.accent2, 12 * f + 3, 0.3 * f);
        }
        // 星空
        for (let i = 0; i < 64; i++) {
          const fx = (hashF(i * 1.71 + 2.1) - 0.5) * 70, fy = 0.5 + hashF(i * 4.3) * 20, fz = -((hashF(i * 6.1) * 120 + 10) % 150);
          const zz = -st.s + 12 + fz;
          if (zz < -st.s - 100) continue;
          gl.point(fx, fy, zz, i % 4 === 0 ? pal.gold : i % 3 === 0 ? pal.accent2 : pal.accent, 4 + hashF(i * 2.9) * 9, 0.38 + hashF(i * 9.1) * 0.4);
        }
        // 粒子
        for (const p of st.parts) gl.point(p.x, p.y, -p.z, p.c, p.size, Math.max(0, p.life / p.max) * 0.9);
        // 穿环瞬间的屏幕中央闪点
        if (st.flash > 0) gl.point(st.x, st.y, -st.s - 1.2, pal.gold, 46 * st.flash + 8, 0.5 * st.flash);
      });
    },
    drawHUD(ctx, t) {
      const st = rule._st; if (!st) return;
      const W = svc.W || 1280, H = svc.H || 720;
      const g = ctx.createLinearGradient(0, 0, 0, 100);
      g.addColorStop(0, 'rgba(4,6,14,.78)'); g.addColorStop(1, 'rgba(4,6,14,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, 112);
      R.text(ctx, `第 ${level.id} 关 · ${level.name || ''}`, 22, 24, { size: 19, color: '#fff', stroke: 'rgba(0,0,0,.55)' });
      R.text(ctx, `穿过 ${st.passed} / ${NEED} 个星环`, 22, 53, { size: 15, color: 'rgba(255,255,255,.82)', weight: 700 });
      const bx = 22, by = 70, bw = Math.min(300, W * 0.3), bh = 8;
      R.roundRect(ctx, bx, by, bw, bh, 4); ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fill();
      R.roundRect(ctx, bx, by, Math.max(4, bw * Math.min(1, st.passed / NEED)), bh, 4); ctx.fillStyle = css(pal.ok); ctx.fill();
      // 时间
      const left = Math.max(0, TIME_LIMIT - st.time);
      R.text(ctx, `${left.toFixed(1)}s`, W - 96, 28, { size: 22, color: left < 6 ? '#ff8a8a' : '#ffe9a8', align: 'right', weight: 800 });
      R.text(ctx, '剩余时间', W - 96, 58, { size: 12, color: 'rgba(255,255,255,.55)', align: 'right', weight: 600 });
      if (st.combo >= 2) R.text(ctx, `${st.combo} 连击`, W / 2, 56, { size: 22, color: css(pal.gold), align: 'center', weight: 800, stroke: 'rgba(0,0,0,.5)' });
      if (st.time < 8) {
        ctx.globalAlpha = Math.max(0, Math.min(1, (8 - st.time) / 2));
        R.text(ctx, '拖动 / 方向键操控星梭，穿过发光星环的中心', W / 2, H - 30, { size: 15, color: 'rgba(255,255,255,.78)', align: 'center', weight: 600 });
        ctx.globalAlpha = 1;
      }
    },
  };

  function sfx(st, name) { try { svc.audio && svc.audio.sfx && svc.audio.sfx(name); } catch (e) {} }
  function addBurst(st, x, y, z, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random();
      st.parts.push({ x: x + Math.cos(a) * r * 1.2, y: y + Math.sin(a) * r * 1.2, z: z + (Math.random() - 0.5) * 0.6, vx: Math.cos(a) * (1 + Math.random() * 2.6), vy: Math.sin(a) * (1 + Math.random() * 2.6), vz: 0, life: 0.4 + Math.random() * 0.3, max: 0.7, c: color, size: 8 + Math.random() * 7 });
    }
  }
  function updateParts(st, dt) {
    for (let i = st.parts.length - 1; i >= 0; i--) {
      const p = st.parts[i]; p.life -= dt; if (p.life <= 0) { st.parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 0.97; p.vy *= 0.97;
    }
    if (st.parts.length > 90) st.parts.splice(0, st.parts.length - 90);
  }
  function finish(st) { st.finishSent = true; try { svc.finish && svc.finish(rule.result()); } catch (e) {} rule.status = st.status; }
  return rule;
}
