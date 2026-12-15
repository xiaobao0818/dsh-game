/* =========================================================================
 * rules/runner3d.js —— 3D 星轨跑酷（WebGL 3D 规则 + 3D 场景）
 * 规则纯逻辑：距离推进 / 三轨变道 / 跳跃 / 碰撞 / 金币 / bot；不依赖 DOM。
 * 3D 绘制由 GLApp 调用 rule.draw3D(gl, app)，title3D 模块导出供标题页使用。
 * ========================================================================= */
import { RNG } from '../core.js';
import { MeshBuilder, M4, parseColor, mixColor, shade } from '../gl3d.js';
import * as R from '../render.js';

const LANES = 3;
const LANE_X = [-2.15, 0, 2.15];
const GRAVITY = 17.5;
const JUMP_VY = 7.15;
const BARRIER_CLEAR = 0.82;

function palOf(theme) {
  const p = (theme && theme.palette) || {};
  const g = (x, d) => parseColor(x || d);
  return {
    skyTop: mixColor((p.sky && p.sky[0]) || '#101828', '#05060f', 0.42),
    skyBottom: mixColor((p.sky && p.sky[1]) || '#1a2340', '#0b1020', 0.30),
    road: mixColor(mixColor(p.groundDark || '#222', '#33446b', 0.58), p.accent || '#ffd76a', 0.11),
    ground: mixColor(mixColor(p.ground || '#333', '#232e47', 0.52), p.accent || '#ffd76a', 0.05),
    lane: g(p.accent, '#ffd76a'), accent: g(p.accent, '#ffd76a'), accent2: g(p.accent2, '#ff7a59'),
    hero: g(p.hero, '#9fe8ff'), hero2: g(p.hero2, '#3f8fb8'), enemy: g(p.enemy, '#c85a6a'), enemy2: g(p.enemy2, '#6f2436'),
    gold: g(p.gold, '#ffd76a'), danger: g(p.danger, '#ff5d5d'), ok: g(p.ok, '#5cffb0'), ink: g(p.ink, '#0d1024'),
  };
}
function skyOf(pal) { return { top: pal.skyTop, bottom: pal.skyBottom, glow: mixColor(pal.accent, pal.skyBottom, 0.45), sunColor: mixColor(pal.gold, '#ffffff', 0.6), sunPos: [0.72, 0.64] }; }
function lightOf() { return { dir: [0.35, 0.86, 0.46], color: [1.26, 1.17, 1.05], ambient: [0.56, 0.6, 0.74] }; }
function fogOf(pal) { return { color: mixColor(pal.skyBottom, pal.ink, 0.32), density: 0.0105 }; }

function hashF(i) { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }
function css(c) { if (typeof c === 'string') return c; const a = parseColor(c); return `rgb(${Math.round(a[0] * 255)},${Math.round(a[1] * 255)},${Math.round(a[2] * 255)})`; }

/* ---------- 静态世界：地面/道路/车道线/拱门/路灯/远山 ---------- */
function roadMesh(gl, pal, length, opt = {}) {
  const mb = new MeshBuilder();
  const L = length + 40;
  mb.box(0, -0.8, -L / 2 + 10, 170, 1.4, L + 40, pal.ground);
  mb.box(0, -0.1, -L / 2 + 10, 8.0, 0.2, L, mixColor(pal.road, pal.accent, 0.07));
  // 路肩发光条
  for (const x of [-4.05, 4.05]) mb.box(x, 0.02, -L / 2 + 10, 0.16, 0.07, L - 6, mixColor(pal.lane, '#ffffff', 0.25), { em: 0.75 });
  // 路缘小灯（每 7 米一对，增加速度感）
  for (let z = 9; z < length; z += 7) for (const x of [-4.35, 4.35]) mb.box(x, 0.16, -z, 0.16, 0.32, 0.16, z % 2 ? pal.accent : pal.gold, { em: 0.75 });
  // 路面横向色带（远处也能看清道路透视）
  for (let z = 18; z < length; z += 24) mb.box(0, 0.008, -z, 7.1, 0.012, 0.5, mixColor(pal.road, pal.accent, 0.22), { em: 0.2 });
  // 车道虚线
  for (let z = 6; z < length; z += 7) for (const x of [-1.075, 1.075]) {
    mb.box(x, 0.015, -z, 0.09, 0.05, 2.8, mixColor(pal.lane, pal.road, 0.25), { em: 0.5 });
  }
  // 两侧灯柱
  let i = 0;
  for (let z = 10; z < length; z += 18, i++) {
    for (const side of [-1, 1]) {
      const x = side * (6.3 + (i % 2) * 0.6);
      const h = 2.2 + hashF(i * 3 + (side + 2)) * 2.2;
      mb.cylinder(x, -0.15, -z, 0.3, 0.2, h, 7, mixColor(pal.ground, pal.accent, 0.42), { em: 0.12 });
      mb.octa(x, h + 0.28, -z, 0.36, side > 0 ? pal.accent : pal.accent2, { sy: 1.45, em: 0.62 });
      mb.torus(x, h + 0.28, -z, 0.62, 0.05, pal.accent, { seg: 16, tube: 4, em: 0.65 });
    }
  }
  // 拱门
  for (let z = 26; z < length; z += 40) {
    for (const x of [-4.7, 4.7]) mb.box(x, 3.0, -z, 0.42, 6.0, 0.42, mixColor(pal.road, pal.accent, 0.58), { em: 0.12 });
    mb.box(0, 6.15, -z, 10.1, 0.32, 0.46, mixColor(pal.road, pal.accent, 0.68), { em: 0.14 });
    mb.box(0, 5.95, -z, 9.0, 0.09, 0.12, pal.accent, { em: 0.85 });
    for (const x of [-4.7, 4.7]) mb.octa(x, 6.55, -z, 0.3, pal.accent2, { sy: 1.5, em: 0.6 });
  }
  // 远山 / 巨型水晶
  for (let k = 0; k < 14; k++) {
    const side = k % 2 ? 1 : -1;
    const x = side * (16 + hashF(k * 7.1) * 22);
    const z = -(6 + hashF(k * 3.3) * Math.max(1, length - 10));
    const h = 7 + hashF(k * 5.7) * 14;
    const c = mixColor(mixColor(pal.skyBottom, '#38456b', 0.5), pal.accent, 0.16 + hashF(k) * 0.1);
    mb.cone(x, -0.8, z, 4.2 + hashF(k * 1.7) * 3.4, h, 6, c, { em: 0.02 });
    if (k % 3 === 0) { mb.octa(x * 0.72, 5.2 + hashF(k) * 3.5, z + 2, 0.5, pal.accent2, { sy: 1.6, em: 0.55 }); }
  }
  // 终点门
  if (opt.goal) {
    const gz = -length;
    mb.torus(0, 3.0, gz, 3.9, 0.22, pal.accent, { seg: 30, tube: 8, em: 0.85 });
    mb.torus(0, 3.0, gz, 3.9, 0.08, pal.gold, { seg: 30, tube: 5, em: 0.9 });
    for (const x of [-4.9, 4.9]) {
      mb.box(x, 3.1, gz, 0.45, 6.2, 0.45, mixColor(pal.road, pal.accent, 0.35), { em: 0.1 });
      mb.octa(x, 6.5, gz, 0.42, pal.gold, { sy: 1.5, em: 0.7 });
    }
    mb.box(0, 6.6, gz, 10.4, 0.36, 0.5, mixColor(pal.road, pal.accent, 0.45), { em: 0.12 });
  }
  return gl.upload(mb);
}

function obstacleMeshes(gl, pal) {
  const mbB = new MeshBuilder();
  mbB.box(0, 0.12, 0, 2.0, 0.24, 0.62, shade(pal.accent2, 0.8));
  mbB.box(0, 0.52, 0, 1.86, 0.56, 0.36, pal.accent, { em: 0.22 });
  for (let i = 0; i < 4; i++) mbB.box(-0.7 + i * 0.47, 0.52, 0.19, 0.2, 0.55, 0.04, i % 2 ? pal.ink : pal.accent2, { em: i % 2 ? 0 : 0.3 });
  mbB.box(0, 0.84, 0, 2.02, 0.08, 0.5, pal.gold, { em: 0.55 });
  const mbK = new MeshBuilder();
  mbK.box(0, 0.1, 0, 1.1, 0.2, 1.1, shade(pal.danger, 0.55));
  mbK.octa(0, 1.25, 0, 0.64, pal.danger, { sy: 1.8, em: 0.42 });
  mbK.octa(0.36, 0.85, 0.18, 0.3, pal.accent2, { sy: 1.4, em: 0.45 });
  mbK.octa(-0.34, 0.7, -0.12, 0.26, pal.accent2, { sy: 1.3, em: 0.4 });
  mbK.torus(0, 0.55, 0, 0.72, 0.055, pal.gold, { seg: 18, tube: 5, em: 0.75 });
  return { barrier: gl.upload(mbB), block: gl.upload(mbK) };
}
function coinMesh(gl, pal) {
  const mb = new MeshBuilder();
  mb.octa(0, 0, 0, 0.32, pal.gold, { sy: 1, em: 0.85 });
  mb.torus(0, 0, 0, 0.52, 0.055, mixColor(pal.gold, '#ffffff', 0.35), { seg: 18, tube: 5, em: 0.9 });
  return gl.upload(mb);
}
function playerMesh(gl, pal) {
  const mb = new MeshBuilder();
  const b = mixColor(pal.hero, '#ffffff', 0.18), d = shade(pal.hero2, 0.9);
  mb.box(0, 0, 0, 0.66, 0.2, 1.3, b, { em: 0.14 });
  mb.box(0, 0.1, 0.28, 0.42, 0.14, 0.72, shade(b, 1.05), { em: 0.16 });
  mb.box(0, 0.02, -0.62, 0.5, 0.16, 0.68, pal.accent2, { em: 0.24 });
  mb.box(0.62, 0.01, -0.18, 0.5, 0.07, 0.62, d, { em: 0.1 });
  mb.box(-0.62, 0.01, -0.18, 0.5, 0.07, 0.62, d, { em: 0.1 });
  mb.box(0.9, -0.01, -0.3, 0.18, 0.2, 0.38, pal.accent, { em: 0.55 });
  mb.box(-0.9, -0.01, -0.3, 0.18, 0.2, 0.38, pal.accent, { em: 0.55 });
  mb.sphere(0, 0.2, 0.24, 0.23, shade(b, 1.12), { seg: 10, rings: 6, sy: 0.72, em: 0.22 });
  mb.cylinder(0, 0.03, -0.95, 0.16, 0.2, 0.34, 8, pal.accent, { em: 0.8 });
  return gl.upload(mb);
}
function titleWorld(gl, pal) {
  return { world: roadMesh(gl, pal, 110, { goal: false }), ...obstacleMeshes(gl, pal), coin: coinMesh(gl, pal), player: playerMesh(gl, pal) };
}

/* ------------------------------ 标题 3D 场景 ------------------------------ */
export function title3D(gl, app, t) {
  const pal = palOf(app.content.theme);
  if (!app._runner3dTitle) app._runner3dTitle = titleWorld(gl, pal);
  const M = app._runner3dTitle;
  const a = t * 0.22;
  const eye = [Math.sin(a) * 6.2, 4.1 + Math.sin(t * 0.35) * 0.45, 4.6 + Math.cos(a) * 2.4];
  gl.frame({
    cam: { eye, target: [0, 1.2, -15], fov: 56, near: 0.2, far: 280 },
    sky: skyOf(pal), light: lightOf(), fog: fogOf(pal), shadow: { focus: [0, 0, -12], range: 26 },
  }, () => {
    gl.draw(M.world);
    const px = Math.sin(t * 0.7) * 1.6, py = 0.68 + Math.sin(t * 2.1) * 0.08;
    gl.draw(M.player, M4.mulAll(M4.translate(px, py, -10), M4.rotZ(-Math.cos(t * 0.7) * 0.22), M4.rotY(0.12)));
    for (let i = 0; i < 7; i++) {
      const cxx = (i % 2 ? 1 : -1) * 1.05 + Math.sin(t * 0.8 + i) * 0.18;
      const cz = -14 - i * 2.6;
      gl.draw(M.coin, M4.mulAll(M4.translate(cxx, 0.92 + Math.sin(t * 2.2 + i) * 0.08, cz), M4.rotY(t * 2.2 + i * 0.6)));
      gl.point(cxx, 0.92, cz, pal.gold, 14, 0.5);
    }
    gl.draw(M.block, M4.translate(-2.15, 0, -26));
    gl.draw(M.block, M4.translate(2.15, 0, -34));
    gl.draw(M.barrier, M4.translate(0, 0, -40));
    for (let i = 0; i < 16; i++) {
      const z = -4 - i * 5;
      gl.point(Math.sin(i * 9.1) * 5.5, 2.2 + (i % 4) * 0.9, z, i % 2 ? pal.accent : pal.gold, 10, 0.42);
    }
  });
}

/* ------------------------------ 规则 ------------------------------ */
export function createRule(svc) {
  const { content, level } = svc;
  const pal = palOf(content.theme);
  const defs = content.defs || {};
  const GOAL = level.goalDistance || 300;
  const laneX = (l) => LANE_X[Math.max(0, Math.min(2, l))];

  let glc = null;
  const rule = {
    status: 'playing',
    init() {
      const rng = new RNG('runner3d:' + (content.slug || 'r') + ':' + (level.id || 1));
      const obstacles = [], coins = [];
      const gap = level.spawnGap || 16;
      const maxGap = gap;
      let d = 20;
      let guard = 0;
      while (d < GOAL - 12 && guard++ < 160) {
        const diff = Math.min(1, Math.max(0, (d - 20) / Math.max(1, GOAL - 20)));
        const roll = rng.next();
        const perm = rng.shuffle([0, 1, 2]);
        const double = roll < (0.22 + diff * 0.3);
        if (double) {
          const l1 = perm[0], l2 = perm[1], free = perm[2];
          const t1 = rng.next() < (0.22 + diff * 0.32) ? 'block' : 'barrier';
          const t2 = rng.next() < (0.3 + diff * 0.32) ? 'block' : 'barrier';
          obstacles.push({ d, lane: l1, type: t1, done: false }, { d: d + 0.1, lane: l2, type: t2, done: false });
          for (let k = 0; k < 4; k++) { const cd = d - 5.6 + k * 1.5; if (cd > d - 7 && safeCoinAt(coins, cd, free)) coins.push({ d: cd, lane: free, got: false }); }
        } else {
          const lane = perm[0];
          const type = rng.next() < (0.22 + diff * 0.35) ? 'block' : 'barrier';
          obstacles.push({ d, lane, type, done: false });
          const free = perm[1];
          for (let k = 0; k < 4; k++) { const cd = d - 5.2 + k * 1.5; if (safeCoinAt(coins, cd, free)) coins.push({ d: cd, lane: free, got: false }); }
        }
        d += maxGap * (0.86 + rng.next() * 0.36);
      }
      // 起跑金币 + 零散金币
      for (let k = 0; k < 5; k++) coins.push({ d: 6 + k * 1.5, lane: 1, got: false });
      for (let cd = 12; cd < GOAL - 8; cd += 6.5) {
        const lane = Math.floor(rng.next() * 3);
        if (!coins.some((c) => Math.abs(c.d - cd) < 1.4 && c.lane === lane) && !obstacles.some((o) => o.lane === lane && Math.abs(o.d - cd) < 2.2)) coins.push({ d: cd, lane, got: false });
      }
      rule._st = {
        t: 0, time: 0, distance: 0, speed: level.baseSpeed || 14, lane: 1, x: 0, y: 0, vy: 0, jumping: false,
        hp: level.hp || 3, maxHp: level.hp || 3, coins: 0, hits: 0, invuln: 0, shake: 0, slow: 0,
        obstacles, coinList: coins, parts: [], wind: 0, status: 'playing', doneT: 0, trailT: 0,
        botT: 0, botLaneT: 0, jumps: 0, finishSent: false, planUntil: 0,
      };
      rule.status = 'playing';
      rule._glReady = false;
      return rule;
    },
    update(dt) {
      const st = rule._st; if (!st) return;
      if (st.status !== 'playing') { st.doneT += dt; updateParticles(st, dt); return; }
      st.t += dt; st.time += dt;
      if (st.invuln > 0) st.invuln = Math.max(0, st.invuln - dt);
      if (st.shake > 0) st.shake = Math.max(0, st.shake - dt * 3.2);
      if (st.slow > 0) st.slow = Math.max(0, st.slow - dt);
      const sp = (level.baseSpeed || 14) * (st.slow > 0 ? 0.62 : 1);
      st.speed = sp;
      const prevD = st.distance;
      st.distance += sp * dt;
      // 变道
      st.x += (laneX(st.lane) - st.x) * Math.min(1, dt * 13);
      // 跳跃
      if (st.jumping) {
        st.vy -= GRAVITY * dt; st.y += st.vy * dt;
        if (st.y <= 0) { st.y = 0; st.vy = 0; st.jumping = false; }
      }
      // 碰撞：只在「这一帧穿过障碍所在距离」时判定（避免跳起前就被提前判撞）
      for (const ob of st.obstacles) {
        if (ob.done || ob.d > st.distance + 1.2 || ob.d < prevD - 0.01) continue;
        if (ob.lane !== st.lane) continue;
        const crossed = (ob.d > prevD - 0.01 && ob.d <= st.distance + 0.01);
        if (!crossed) continue;
        if (ob.type === 'barrier' && st.y >= BARRIER_CLEAR) continue;
        ob.done = true;
        if (st.invuln > 0) continue;
        st.hp -= 1; st.hits += 1; st.invuln = 1.05; st.shake = 1; st.slow = 0.55;
        sfx(st, 'hit'); addBurst(st, laneX(st.lane), 1.0 + st.y, -ob.d, pal.danger, 18);
        try { svc.toast && svc.toast(st.hp > 0 ? '撞到障碍！能量 -1' : '能量耗尽…'); } catch (e) { /* ignore */ }
        if (st.hp <= 0) { st.status = 'lost'; finish(st); return; }
      }
      // 金币（同样按穿越判定）
      for (const c of st.coinList) {
        if (c.got || c.lane !== st.lane) continue;
        if (!(c.d > prevD - 0.01 && c.d <= st.distance + 0.01)) continue;
        c.got = true; st.coins += 1; sfx(st, 'coin'); addBurst(st, laneX(c.lane), 1.05, -c.d, pal.gold, 8);
      }
      // 速度线粒子 / 环保
      st.wind += dt;
      if (st.distance >= GOAL) { st.status = 'won'; finish(st); return; }
      updateParticles(st, dt);
      rule.status = st.status;
    },
    pointer(kind, x, y, key) {
      const st = rule._st; if (!st || st.status !== 'playing') return;
      if (kind === 'down') {
        const W = svc.W || 1280;
        if (x < W * 0.36) setLane(st.lane - 1);
        else if (x > W * 0.64) setLane(st.lane + 1);
        else jump();
      } else if (kind === 'key') {
        const k = String(key || '').toLowerCase();
        if (k === 'arrowleft' || k === 'a') setLane(st.lane - 1);
        else if (k === 'arrowright' || k === 'd') setLane(st.lane + 1);
        else if (k === 'arrowup' || k === 'w' || k === ' ' || k === 'spacebar') jump();
      }
    },
    bot(dt) {
      const st = rule._st; if (!st || st.status !== 'playing') return;
      st.botT += dt; if (st.botT < 0.04) return; st.botT = 0;
      const d = st.distance, sp = st.speed || 14;
      const look = sp * 0.9 + 4.5;
      let threat = null, tdist = 1e9;
      for (const o of st.obstacles) {
        if (o.done || o.d < d - 0.2) continue;
        if (o.lane !== st.lane) continue;
        const dd = o.d - d;
        if (dd < 0 || dd > look) continue;
        if (dd < tdist) { tdist = dd; threat = o; }
      }
      const jumpNow = () => { if (tdist >= sp * 0.06 && tdist < sp * 0.24 && st.y <= 0.03 && !st.jumping) jump(); };
      if (threat && threat.type === 'barrier') jumpNow();
      // 计划锁：变道后先保持在安全车道，别来回抖；但如果计划中的车道突然出现近处 block，立刻解除计划
      const hasPlan = st.planUntil && d < st.planUntil;
      if (hasPlan) {
        if (threat && threat.type === 'block' && tdist < sp * 0.6) st.planUntil = 0;
        else return;
      }
      if (st.planUntil && d >= st.planUntil) st.planUntil = 0;
      if (threat) {
        let best = -1, bestScore = -1e9;
        for (let L = 0; L < LANES; L++) {
          if (L === st.lane) continue;
          // 立刻会撞上的 block 绝不能选（含「换过去之后马上遇到」的 block）
          if (blockedByBlock(st, L, d - 1.8, threat.d + 2.4)) continue;
          let score = -Math.abs(L - st.lane) * 0.25;
          if (hasCoin(st, L, d, d + look + 10)) score += 0.45;
          // 车道上有可跳过的 barrier 可以接受，但优先选完全干净的
          if (blockedByBarrier(st, L, d - 1.0, threat.d + 2.6)) score -= 1.0;
          // 威胁之后 8 米内还有 block 的，少选（避免刚换过去又要换）
          if (blockedByBlock(st, L, threat.d + 2.4, threat.d + 8.0)) score -= 0.6;
          if (score > bestScore) { bestScore = score; best = L; }
        }
        if (best >= 0) {
          setLane(best); st.botLaneT = st.time;
          st.planUntil = threat.d + 0.7;
          return;
        }
        // 所有其它车道都会立刻撞 block：留在当前车道，争取在下一拍找到空隙（极少见）
        st.planUntil = threat.d + 0.25;
        return;
      }
      // 无威胁：顺路吃金币（限频，避免频繁横跳）
      if (st.time - st.botLaneT > 0.9) {
        let best = -1, bestD = 1e9;
        for (let L = 0; L < LANES; L++) {
          if (L === st.lane) continue;
          const c = nearestCoin(st, L, d + 1, d + 14);
          if (!c || c.d >= bestD) continue;
          if (blockedByBlock(st, L, d - 2, d + 16)) continue;
          if (blockedByBarrier(st, L, d - 1, d + 16)) continue;
          best = L; bestD = c.d;
        }
        if (best >= 0) { setLane(best); st.botLaneT = st.time; }
      }
    },
    result() {
      const st = rule._st || {};
      const hp = st.hp || 0, maxHp = st.maxHp || 3;
      const win = st.status === 'won';
      const stars = !win ? 0 : (hp >= maxHp ? 3 : hp >= Math.ceil(maxHp * 0.5) ? 2 : 1);
      const dist = Math.round(Math.min(st.distance || 0, GOAL));
      const score = Math.round(dist) + (st.coins || 0) * (level.coinValue || 10) + hp * 90 + (win ? 300 : 0);
      return { win, stars, score, time: st.time || 0, kills: st.coins || 0, coins: st.coins || 0, hits: st.hits || 0, distance: dist };
    },
    debug() {
      const st = rule._st || {};
      return { distance: Math.round(st.distance || 0), goal: GOAL, speed: +(st.speed || 0).toFixed(1), lane: st.lane, hp: st.hp, coins: st.coins, hits: st.hits, obstacles: (st.obstacles || []).length, t: +(st.time || 0).toFixed(1), status: st.status };
    },
    /* ------------ 3D 场景绘制 ------------ */
    draw3D(gl, app) {
      const st = rule._st; if (!st) return;
      if (!rule._glReady) {
        rule._gl = { ...obstacleMeshes(gl, pal), coin: coinMesh(gl, pal), player: playerMesh(gl, pal), world: roadMesh(gl, pal, GOAL, { goal: true }) };
        rule._glReady = true;
      }
      const M = rule._gl;
      const sh = st.shake ? Math.sin(st.time * 70) * 0.22 * st.shake : 0;
      const eye = [st.x * 0.42 + sh, 3.35 + st.y * 0.16, -st.distance + 7.2];
      const target = [st.x * 0.32, 1.0 + st.y * 0.12, -st.distance - 11.5];
      gl.frame({
        cam: { eye, target, fov: 62, near: 0.2, far: 230 },
        sky: skyOf(pal), light: lightOf(), fog: fogOf(pal),
        shadow: { focus: [st.x * 0.3, 0, -st.distance - 9], range: 20 },
      }, () => {
        gl.draw(M.world);
        // 障碍
        for (const o of st.obstacles) {
          if (o.done && o.d < st.distance - 2.5) continue;
          if (o.d < st.distance - 8 || o.d > st.distance + 78) continue;
          const mesh = o.type === 'block' ? M.block : M.barrier;
          const bob = o.type === 'block' ? 0 : 0;
          const rot = o.type === 'block' ? Math.sin(st.t * 1.7 + o.d) * 0.16 : 0;
          gl.draw(mesh, M4.mulAll(M4.translate(laneX(o.lane), bob, -o.d), M4.rotY(rot)));
        }
        // 金币
        for (const c of st.coinList) {
          if (c.got || c.d < st.distance - 3 || c.d > st.distance + 78) continue;
          const cy = 0.92 + Math.sin(st.t * 2.6 + c.d * 0.5) * 0.09;
          gl.draw(M.coin, M4.mulAll(M4.translate(laneX(c.lane), cy, -c.d), M4.rotY(st.t * 2.4 + c.d * 0.4)));
          gl.point(laneX(c.lane), cy, -c.d, pal.gold, 16, 0.5);
        }
        // 玩家
        const lean = Math.max(-0.3, Math.min(0.3, (laneX(st.lane) - st.x) * 0.32));
        const bob = Math.sin(st.t * 5.2) * 0.045;
        const inv = st.invuln > 0 ? (0.55 + 0.45 * Math.sin(st.t * 40)) : 1;
        if (inv > 0.2) {
          gl.draw(M.player, M4.mulAll(M4.translate(st.x, 0.66 + st.y + bob, -st.distance), M4.rotZ(lean), M4.rotY(0)));
        }
        // 引擎光 + 拖尾
        gl.point(st.x - 0.22, 0.62 + st.y, -st.distance + 0.9, pal.accent, 18, 0.75 * inv);
        gl.point(st.x + 0.22, 0.62 + st.y, -st.distance + 0.9, pal.accent2, 18, 0.65 * inv);
        for (let i = 0; i < 5; i++) {
          const k = (st.trailT + i * 0.13) % 1;
          gl.point(st.x, 0.55 + st.y, -st.distance + 1.0 + k * 4.5, pal.accent2, 12 * (1 - k) + 3, 0.45 * (1 - k));
        }
        // 速度线 / 星尘
        for (let i = 0; i < 22; i++) {
          const f = hashF(i * 3.7 + 1.1);
          const z = -st.distance + 7 - ((st.wind * (22 + f * 28) + f * 90) % 90);
          const x = (f - 0.5) * 26;
          const y = 0.5 + hashF(i * 1.3) * 5.8;
          const c = i % 3 === 0 ? pal.gold : (i % 3 === 1 ? pal.accent : pal.accent2);
          gl.point(x, y, z, c, 5 + f * 6, 0.32);
        }
        // 粒子
        for (const p of st.parts) {
          const a = Math.max(0, p.life / p.max);
          gl.point(p.x, p.y, p.z, p.c, p.size * (0.4 + a * 0.8), a * 0.9);
        }
      });
    },
    drawHUD(ctx, t) {
      const st = rule._st; if (!st) return;
      const W = svc.W || 1280, H = svc.H || 720;
      const g = ctx.createLinearGradient(0, 0, 0, 96);
      g.addColorStop(0, 'rgba(4,6,14,.78)'); g.addColorStop(1, 'rgba(4,6,14,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, 110);
      R.text(ctx, `第 ${level.id} 关 · ${level.name || ''}`, 22, 24, { size: 19, color: '#fff', stroke: 'rgba(0,0,0,.55)' });
      R.text(ctx, `距离 ${Math.min(GOAL, Math.round(st.distance))} / ${GOAL} 米`, 22, 53, { size: 15, color: 'rgba(255,255,255,.78)', weight: 600 });
      // 进度条
      const bx = 22, by = 70, bw = Math.min(360, W * 0.38), bh = 8;
      R.roundRect(ctx, bx, by, bw, bh, 4); ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fill();
      R.roundRect(ctx, bx, by, Math.max(4, bw * Math.min(1, st.distance / GOAL)), bh, 4); ctx.fillStyle = css(pal.accent); ctx.fill();
      // 能量点
      const hp = Math.max(0, st.hp), mx = st.maxHp || 3;
      for (let i = 0; i < mx; i++) {
        const x = W - 96 - (mx - 1 - i) * 24 - 2, y = 60;
        ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.fillStyle = i < hp ? css(pal.ok) : 'rgba(255,255,255,.16)'; ctx.fill();
        if (i < hp) { ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1.5; ctx.stroke(); }
      }
      R.text(ctx, `金币 ${st.coins}`, W - 96, 28, { size: 18, color: '#ffe9a8', align: 'right', weight: 800 });
      // 操作提示（前 8 秒）
      if (st.time < 8) {
        ctx.globalAlpha = Math.max(0, Math.min(1, (8 - st.time) / 2));
        R.text(ctx, '← → 变道 · ↑ / 空格 跳跃 · 也可点屏幕左右 / 中间', W / 2, H - 30, { size: 15, color: 'rgba(255,255,255,.78)', align: 'center', weight: 600 });
        ctx.globalAlpha = 1;
      }
    },
  };

  /* ---------- 内部工具 ---------- */
  function setLane(l) {
    const st = rule._st; if (!st) return;
    const n = Math.max(0, Math.min(2, l));
    if (n !== st.lane) { st.lane = n; sfx(st, 'move'); }
  }
  function jump() {
    const st = rule._st; if (!st || st.jumping || st.y > 0.02) return;
    st.jumping = true; st.vy = JUMP_VY; st.jumps += 1; sfx(st, 'jump');
  }
  function sfx(st, name) { try { svc.audio && svc.audio.sfx && svc.audio.sfx(name); } catch (e) { /* ignore */ } }
  function addBurst(st, x, y, z, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random();
      st.parts.push({ x, y, z, vx: Math.cos(a) * r * 3.4, vy: 1 + Math.random() * 4, vz: Math.sin(a) * r * 2.2, life: 0.45 + Math.random() * 0.35, max: 0.8, c: color, size: 7 + Math.random() * 7 });
    }
  }
  function updateParticles(st, dt) {
    for (let i = st.parts.length - 1; i >= 0; i--) {
      const p = st.parts[i]; p.life -= dt;
      if (p.life <= 0) { st.parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= 8 * dt;
    }
    st.trailT += dt * 1.4;
    if (st.parts.length > 100) st.parts.splice(0, st.parts.length - 100);
  }
  function safeCoinAt(coins, d, lane) { return !coins.some((c) => c.lane === lane && Math.abs(c.d - d) < 0.8); }
  function blockedByBlock(st, lane, from, to) { for (const o of st.obstacles) if (!o.done && o.type === 'block' && o.lane === lane && o.d >= from && o.d <= to) return true; return false; }
  function blockedByBarrier(st, lane, from, to) { for (const o of st.obstacles) if (!o.done && o.type === 'barrier' && o.lane === lane && o.d >= from && o.d <= to) return true; return false; }
  function hasCoin(st, lane, from, to) { return st.coinList.some((c) => !c.got && c.lane === lane && c.d >= from && c.d <= to); }
  function nearestCoin(st, lane, from, to) { let best = null; for (const c of st.coinList) if (!c.got && c.lane === lane && c.d >= from && c.d <= to && (!best || c.d < best.d)) best = c; return best; }
  function finish(st) {
    st.finishSent = true;
    try { svc.finish && svc.finish(rule.result()); } catch (e) { /* ignore */ }
    rule.status = st.status;
  }
  return rule;
}
