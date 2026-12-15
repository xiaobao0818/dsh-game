/* =========================================================================
 * rules/brick.js —— 2D 弹球打砖块（竖屏）
 * 挡板接球 / 角度反弹 / 砖块撞击 / 多命 / 连击；纯 2D Canvas 绘制。
 * ========================================================================= */
import * as R from '../render.js';

function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
function hashF(i) { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }
function rgba(hex, a) {
  if (typeof hex !== 'string') return `rgba(255,255,255,${a})`;
  const s = hex.replace('#', '');
  if (s.length === 3) return `rgba(${parseInt(s[0] + s[0], 16)},${parseInt(s[1] + s[1], 16)},${parseInt(s[2] + s[2], 16)},${a})`;
  if (s.length >= 6) return `rgba(${parseInt(s.slice(0, 2), 16)},${parseInt(s.slice(2, 4), 16)},${parseInt(s.slice(4, 6), 16)},${a})`;
  return `rgba(255,255,255,${a})`;
}

export function createRule(svc) {
  const { content, level } = svc;
  const W = svc.W || 720, H = svc.H || 1280;
  const pal = (content.theme && content.theme.palette) || {};
  const colors = [pal.accent || '#ffd76a', pal.accent2 || '#ff7a59', pal.hero || '#8fd3ff', pal.gold || '#ffd76a', pal.ok || '#62d68f', pal.enemy || '#c85a6a', pal.hero2 || '#3f7ea8'].filter(Boolean);
  const SIDE = 26, TOP = 196, GAP = 7, BH = 30, BALL_R = 11;
  const PADDLE_Y = H - 112, PADDLE_H = 20;
  const COLS = level.cols || 7, ROWS = level.rows || 5;
  const BW = (W - SIDE * 2 - GAP * (COLS - 1)) / COLS;
  const PADDLE_W = level.paddleW || 120;
  const SPEED = level.ballSpeed || 430;
  const MAX_ANGLE = 1.02;

  const rule = {
    status: 'playing',
    init() {
      const bricks = [];
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const tough = r < (level.tough || 0);
        bricks.push({ x: SIDE + c * (BW + GAP), y: TOP + r * (BH + GAP), w: BW, h: BH, hp: tough ? 2 : 1, maxHp: tough ? 2 : 1, r, c, flash: 0 });
      }
      rule._st = {
        t: 0, time: 0, px: W / 2, tx: W / 2, bricks, total: bricks.length, cleared: 0,
        ball: null, waitserve: true, serveDir: level.id % 2 ? 1 : -1, serveN: 0, lives: level.lives || 3,
        score: 0, combo: 0, parts: [], trail: [], status: 'playing', shake: 0, flash: 0, finishSent: false, sinceHit: 0, nudgeDir: 1, bounceN: 0,
      };
      rule.status = 'playing';
      return rule;
    },
    launch() {
      const st = rule._st; if (!st || st.status !== 'playing' || !st.waitserve) return;
      st.waitserve = false; st.serveN += 1; st.serveDir *= -1;
      const a = 0.42 + (st.serveN % 3) * 0.05;
      const vx = st.serveDir * SPEED * Math.sin(a), vy = -SPEED * Math.cos(a);
      st.ball = { x: st.px, y: PADDLE_Y - BALL_R - 2, vx, vy };
      try { svc.audio && svc.audio.sfx && svc.audio.sfx('jump'); } catch (e) {}
    },
    update(dt) {
      const st = rule._st; if (!st) return;
      if (st.status !== 'playing') { updateParts(st, dt); return; }
      st.t += dt; st.time += dt; st.sinceHit = (st.sinceHit || 0) + dt;
      if (st.shake > 0) st.shake = Math.max(0, st.shake - dt * 3.4);
      if (st.flash > 0) st.flash = Math.max(0, st.flash - dt * 2.2);
      for (const b of st.bricks) if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 4);
      updateParts(st, dt);
      st.px += (st.tx - st.px) * Math.min(1, dt * 18);
      st.px = clamp(st.px, PADDLE_W / 2, W - PADDLE_W / 2);
      if (st.waitserve || !st.ball) {
        if (st.ball) { st.ball.x = st.px; st.ball.y = PADDLE_Y - BALL_R - 2; }
        st.trail.length = 0;
        return;
      }
      const b = st.ball;
      const prevX = b.x, prevY = b.y;
      b.x += b.vx * dt; b.y += b.vy * dt;
      // 墙
      if (b.x - BALL_R < 0) { b.x = BALL_R; b.vx = Math.abs(b.vx); wallBounce(st, b.x, b.y); }
      if (b.x + BALL_R > W) { b.x = W - BALL_R; b.vx = -Math.abs(b.vx); wallBounce(st, b.x, b.y); }
      if (b.y - BALL_R < 0) { b.y = BALL_R; b.vy = Math.abs(b.vy); wallBounce(st, b.x, b.y); }
      // 防卡死：若 7 秒没碰到砖，轻微改变球路（打破清空列里的来回循环）
      if (st.sinceHit > 7 && st.ball) {
        const sp0 = Math.hypot(b.vx, b.vy) || SPEED;
        let ang = Math.atan2(b.vx, -b.vy);
        ang = clamp(ang + (st.nudgeDir || 1) * 0.38, -1.1, 1.1);
        b.vx = Math.sin(ang) * sp0; b.vy = -Math.cos(ang) * sp0;
        st.nudgeDir = -(st.nudgeDir || 1); st.sinceHit = 0;
      }
      // 挡板
      const half = PADDLE_W / 2;
      if (b.vy > 0 && b.y + BALL_R >= PADDLE_Y && b.y - BALL_R < PADDLE_Y + PADDLE_H + 6 && b.x >= st.px - half - BALL_R * 0.4 && b.x <= st.px + half + BALL_R * 0.4) {
        const hit = clamp((b.x - st.px) / half, -1, 1);
        const ang = hit * MAX_ANGLE;
        const sp = Math.max(SPEED, Math.hypot(b.vx, b.vy)) * 1.0;
        let nvx = Math.sin(ang) * sp;
        // 防止完全垂直的「死球」：每次接球至少留一点横向分量，球路才会横向展开
        if (Math.abs(nvx) < sp * 0.24) {
          st.bounceN = (st.bounceN || 0) + 1;
          nvx = (nvx !== 0 ? Math.sign(nvx) : (st.bounceN % 2 ? 1 : -1)) * sp * 0.24;
        }
        b.vx = nvx; b.vy = -Math.sqrt(Math.max(1, sp * sp - nvx * nvx));
        b.y = PADDLE_Y - BALL_R - 0.5;
        st.combo = 0; st.shake = Math.max(st.shake, 0.25);
        try { svc.audio && svc.audio.sfx && svc.audio.sfx('move'); } catch (e) {}
        addParts(st, b.x, PADDLE_Y, pal.accent || '#ffd76a', 4);
      }
      // 砖块
      let hitBrick = false;
      for (const br of st.bricks) {
        if (br.hp <= 0) continue;
        const cx = clamp(b.x, br.x, br.x + br.w), cy = clamp(b.y, br.y, br.y + br.h);
        const dx = b.x - cx, dy = b.y - cy;
        if (dx * dx + dy * dy > BALL_R * BALL_R) continue;
        // 哪个方向更浅，就从哪个方向反弹
        const ox = (br.w / 2 + BALL_R) - Math.abs(b.x - (br.x + br.w / 2));
        const oy = (br.h / 2 + BALL_R) - Math.abs(b.y - (br.y + br.h / 2));
        if (ox < oy) {
          if (b.x < br.x + br.w / 2) { b.x = br.x - BALL_R - 0.1; b.vx = -Math.abs(b.vx); }
          else { b.x = br.x + br.w + BALL_R + 0.1; b.vx = Math.abs(b.vx); }
        } else {
          if (b.y < br.y + br.h / 2) { b.y = br.y - BALL_R - 0.1; b.vy = -Math.abs(b.vy); }
          else { b.y = br.y + br.h + BALL_R + 0.1; b.vy = Math.abs(b.vy); }
        }
        br.hp -= 1; br.flash = 1; hitBrick = true; st.sinceHit = 0;
        if (br.hp <= 0) {
          st.cleared += 1; st.score += 15; st.combo += 1;
          addParts(st, br.x + br.w / 2, br.y + br.h / 2, br.maxHp > 1 ? (pal.gold || '#ffd76a') : colors[(br.r + br.c) % colors.length], 10);
          st.shake = Math.max(st.shake, 0.35);
          try { svc.audio && svc.audio.sfx && svc.audio.sfx('coin'); } catch (e) {}
        } else {
          st.score += 6; addParts(st, cx, cy, pal.gold || '#ffd76a', 4);
          try { svc.audio && svc.audio.sfx && svc.audio.sfx('hit'); } catch (e) {}
        }
        break;
      }
      // 轨迹
      st.trail.push({ x: b.x, y: b.y });
      if (st.trail.length > 9) st.trail.shift();
      // 掉底
      if (b.y - BALL_R > H + 12) {
        st.lives -= 1; st.shake = 1; st.trail.length = 0;
        try { svc.audio && svc.audio.sfx && svc.audio.sfx('lose'); } catch (e) {}
        if (st.lives <= 0) { st.status = 'lost'; finish(st); return; }
        st.waitserve = true; st.ball = null; st.serveN = 0; st.combo = 0;
        try { svc.toast && svc.toast('掉球了！还剩 ' + st.lives + ' 条命'); } catch (e) {}
        rule.status = st.status;
        return;
      }
      // 清屏
      if (st.cleared >= st.total) { st.status = 'won'; st.flash = 1; finish(st); return; }
      rule.status = st.status;
    },
    pointer(kind, x, y, key) {
      const st = rule._st; if (!st || st.status !== 'playing') return;
      if (kind === 'down' || kind === 'move') {
        if (x == null) return;
        st.tx = clamp(x, PADDLE_W / 2, W - PADDLE_W / 2);
        if (kind === 'down' && st.waitserve) rule.launch();
      } else if (kind === 'key') {
        const k = String(key || '').toLowerCase();
        if (k === 'arrowleft' || k === 'a') st.tx = clamp(st.tx - 78, PADDLE_W / 2, W - PADDLE_W / 2);
        else if (k === 'arrowright' || k === 'd') st.tx = clamp(st.tx + 78, PADDLE_W / 2, W - PADDLE_W / 2);
        else if (k === ' ' || k === 'spacebar' || k === 'enter' || k === 'arrowup' || k === 'w') rule.launch();
      }
    },
    bot(dt) {
      const st = rule._st; if (!st || st.status !== 'playing') return;
      if (st.waitserve || !st.ball) { st.tx = W / 2; rule.launch(); return; }
      const b = st.ball;
      // 下落时用挡板偏侧接球，主动打出斜线，避免一直垂直弹同一列；
      // 上升时回中偏一点，便于接下一板
      const side = ((st.bounceN || 0) % 2 === 0) ? 1 : -1;
      const target = b.vy > 0 ? b.x + b.vx * 0.05 + side * PADDLE_W * 0.23 : W * 0.5 + (b.x - W * 0.5) * 0.55;
      st.tx = clamp(target, PADDLE_W / 2, W - PADDLE_W / 2);
    },
    result() {
      const st = rule._st || {};
      const win = st.status === 'won';
      const stars = !win ? 0 : st.lives >= 3 ? 3 : st.lives === 2 ? 2 : 1;
      const score = (st.score || 0) + (win ? 120 + st.lives * 60 : 0);
      return { win, stars, score, time: st.time || 0, kills: st.cleared || 0, lives: st.lives || 0, left: Math.max(0, (st.total || 0) - (st.cleared || 0)) };
    },
    debug() {
      const st = rule._st || {}; const b = st.ball;
      return { cleared: st.cleared || 0, total: st.total || 0, lives: st.lives || 0, ballX: b ? Math.round(b.x) : null, ballY: b ? Math.round(b.y) : null, ballVX: b ? Math.round(b.vx) : 0, ballVY: b ? Math.round(b.vy) : 0, paddleX: Math.round(st.px || 0), waiting: !!st.waitserve, status: st.status };
    },
    drawWorld(ctx, t) {
      const st = rule._st; if (!st) return;
      // 背景
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, pal.sky && pal.sky[0] || '#0b1024'); g.addColorStop(0.55, pal.sky && pal.sky[1] || '#1a1630'); g.addColorStop(1, pal.groundDark || pal.ink || '#0b1020');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // 星点 / 装饰光晕
      for (let i = 0; i < 34; i++) {
        const x = hashF(i * 1.9 + 0.3) * W, y = hashF(i * 3.7) * H * 0.72;
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(st.t * (0.6 + hashF(i) * 1.4) + i));
        ctx.globalAlpha = 0.12 + hashF(i * 9.1) * 0.22 * tw;
        ctx.fillStyle = i % 4 === 0 ? (pal.accent || '#ffd76a') : '#ffffff';
        ctx.beginPath(); ctx.arc(x, y, 1 + hashF(i * 5.3) * 2.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      const rg = ctx.createRadialGradient(W / 2, 320, 20, W / 2, 320, 480);
      rg.addColorStop(0, rgba(pal.accent || '#ffd76a', 0.16)); rg.addColorStop(1, rgba(pal.accent || '#ffd76a', 0));
      ctx.fillStyle = rg; ctx.fillRect(0, 0, W, 700);
      // 场地边框（细线）
      ctx.strokeStyle = rgba(pal.accent || '#ffd76a', 0.16); ctx.lineWidth = 2;
      ctx.strokeRect(SIDE - 12, TOP - 14, W - (SIDE - 12) * 2, ROWS * (BH + GAP) + 28);
      // 砖块
      for (const br of st.bricks) {
        if (br.hp <= 0) { continue; }
        const color = br.maxHp > 1 && br.hp > 1 ? (pal.gold || '#ffd76a') : (br.maxHp > 1 ? (pal.danger || '#ff5d5d') : colors[(br.r + br.c) % colors.length]);
        const shade = br.hp < br.maxHp ? 0.72 : 1;
        ctx.save();
        ctx.shadowColor = rgba(color, 0.55); ctx.shadowBlur = 14; ctx.shadowOffsetY = 3;
        R.roundRect(ctx, br.x, br.y, br.w, br.h, 8);
        ctx.fillStyle = color; ctx.globalAlpha = shade; ctx.fill(); ctx.globalAlpha = 1;
        ctx.shadowColor = 'transparent';
        // 顶部高光
        R.roundRect(ctx, br.x + 3, br.y + 2.5, br.w - 6, br.h * 0.4, 6); ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fill();
        R.roundRect(ctx, br.x, br.y, br.w, br.h, 8); ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1.6; ctx.stroke();
        if (br.maxHp > 1) {
          R.text(ctx, br.hp > 1 ? '◆' : '◇', br.x + br.w / 2, br.y + br.h / 2 + 1, { size: 15, color: 'rgba(255,255,255,.88)', align: 'center', weight: 800 });
        }
        if (br.flash > 0) { R.roundRect(ctx, br.x, br.y, br.w, br.h, 8); ctx.fillStyle = `rgba(255,255,255,${br.flash * 0.65})`; ctx.fill(); }
        ctx.restore();
      }
      // 底部光晕
      const bg = ctx.createLinearGradient(0, PADDLE_Y - 70, 0, H);
      bg.addColorStop(0, 'rgba(0,0,0,0)'); bg.addColorStop(1, rgba(pal.accent || '#ffd76a', 0.14));
      ctx.fillStyle = bg; ctx.fillRect(0, PADDLE_Y - 70, W, 190);
      // 挡板
      const half = PADDLE_W / 2;
      ctx.save();
      ctx.shadowColor = rgba(pal.accent || '#ffd76a', 0.9); ctx.shadowBlur = 22;
      const pg = ctx.createLinearGradient(0, PADDLE_Y, 0, PADDLE_Y + PADDLE_H);
      pg.addColorStop(0, '#ffffff'); pg.addColorStop(0.35, pal.accent || '#ffd76a'); pg.addColorStop(1, pal.accent2 || '#ff7a59');
      R.roundRect(ctx, st.px - half, PADDLE_Y, PADDLE_W, PADDLE_H, PADDLE_H / 2); ctx.fillStyle = pg; ctx.fill();
      ctx.restore();
      R.roundRect(ctx, st.px - half + 8, PADDLE_Y + 4, PADDLE_W - 16, 4, 2); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fill();
      // 轨迹 & 球
      for (let i = 0; i < st.trail.length; i++) {
        const p = st.trail[i], k = (i + 1) / st.trail.length;
        ctx.globalAlpha = k * 0.3; ctx.fillStyle = pal.accent || '#ffd76a';
        ctx.beginPath(); ctx.arc(p.x, p.y, BALL_R * (0.35 + k * 0.65), 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (st.ball) {
        const b = st.ball;
        ctx.save(); ctx.shadowColor = pal.gold || '#ffd76a'; ctx.shadowBlur = 28;
        ctx.fillStyle = '#fff9e0'; ctx.beginPath(); ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0; ctx.fillStyle = pal.gold || '#ffd76a'; ctx.beginPath(); ctx.arc(b.x, b.y, BALL_R * 0.52, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (st.waitserve) {
        // 待发球：球在挡板上 + 呼吸光环
        const pulse = 0.5 + 0.5 * Math.sin(st.t * 4);
        ctx.globalAlpha = 0.55 + pulse * 0.35; ctx.fillStyle = '#fff9e0';
        ctx.beginPath(); ctx.arc(st.px, PADDLE_Y - BALL_R - 2, BALL_R, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
      }
      // 粒子
      for (const p of st.parts) {
        const a = Math.max(0, p.life / p.max);
        ctx.globalAlpha = a; ctx.fillStyle = p.c;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.4 + a * 0.7), 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // 底部提示
      if (st.time < 6.5) {
        ctx.globalAlpha = Math.max(0, Math.min(1, (6.5 - st.time) / 2));
        R.text(ctx, '滑动 / ← → 移动挡板 · 点击 / 空格 发球', W / 2, H - 34, { size: 19, color: 'rgba(255,255,255,.78)', align: 'center', weight: 600 });
        ctx.globalAlpha = 1;
      }
      if (st.waitserve && st.time > 0.25) {
        const a = 0.55 + 0.45 * Math.sin(st.t * 4.2);
        R.text(ctx, '点击屏幕 / 按空格发球', W / 2, PADDLE_Y - 66, { size: 24, color: rgba(pal.gold || '#ffd76a', a), align: 'center', weight: 800, stroke: 'rgba(0,0,0,.45)' });
      }
    },
    drawHUD(ctx, t) {
      const st = rule._st; if (!st) return;
      const g = ctx.createLinearGradient(0, 0, 0, 150);
      g.addColorStop(0, 'rgba(4,6,14,.82)'); g.addColorStop(1, 'rgba(4,6,14,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, 170);
      R.text(ctx, `第 ${level.id} 关 · ${level.name || ''}`, 26, 34, { size: 22, color: '#fff', stroke: 'rgba(0,0,0,.5)' });
      R.text(ctx, `剩余 ${Math.max(0, st.total - st.cleared)} / ${st.total} 块`, 26, 72, { size: 18, color: 'rgba(255,255,255,.78)', weight: 700 });
      // 进度条
      R.roundRect(ctx, 26, 94, W - 52, 8, 4); ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fill();
      R.roundRect(ctx, 26, 94, Math.max(4, (W - 52) * Math.min(1, st.cleared / Math.max(1, st.total))), 8, 4); ctx.fillStyle = pal.accent || '#ffd76a'; ctx.fill();
      R.text(ctx, `${st.score} 分`, W - 26, 34, { size: 24, color: pal.gold || '#ffe9a8', align: 'right', weight: 800 });
      // 生命
      for (let i = 0; i < 3; i++) {
        R.text(ctx, '♥', W - 30 - i * 30, 72, { size: 24, color: i < st.lives ? (pal.danger || '#ff5d5d') : 'rgba(255,255,255,.16)', align: 'right', weight: 900 });
      }
      if (st.combo >= 3) R.text(ctx, `${st.combo} 连击`, W / 2, 120, { size: 22, color: pal.gold || '#ffd76a', align: 'center', weight: 800, stroke: 'rgba(0,0,0,.5)' });
      if (st.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${st.flash * 0.12})`; ctx.fillRect(0, 0, W, H); }
    },
  };

  function wallBounce(st, x, y) { addParts(st, x, y, pal.accent || '#ffd76a', 3); try { svc.audio && svc.audio.sfx && svc.audio.sfx('click'); } catch (e) {} }
  function addParts(st, x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, rr = Math.random();
      st.parts.push({ x, y, vx: Math.cos(a) * (60 + rr * 280), vy: Math.sin(a) * (60 + rr * 280) - 40, life: 0.3 + Math.random() * 0.35, max: 0.65, c: color, size: 2.5 + Math.random() * 4 });
    }
    if (st.parts.length > 120) st.parts.splice(0, st.parts.length - 120);
  }
  function updateParts(st, dt) {
    for (let i = st.parts.length - 1; i >= 0; i--) {
      const p = st.parts[i]; p.life -= dt; if (p.life <= 0) { st.parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt;
    }
  }
  function finish(st) { st.finishSent = true; try { svc.finish && svc.finish(rule.result()); } catch (e) {} rule.status = st.status; }
  return rule;
}
