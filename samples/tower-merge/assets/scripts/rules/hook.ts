// @ts-nocheck
/* =========================================================================
 * rules/hook.ts —— 钩爪打捞「深海捞金」规则层（纯逻辑：无 cc、无 DOM、无 Math.random）
 *
 * 设计（来自样例资料 game-spec.json）：
 *  - 钩爪绕顶部支点左右摆动（连续运动），点击发射，触底/命中后回收
 *  - 重物回收更慢：回收速度 ∝ 1/(1+weight*weightFactor)
 *  - 下滑手势加速回收，消耗 1 点体力；体力上限 3，每 5 秒恢复 1 点
 *  - 限时达标：score ≥ quota 即通关；时间耗尽未达标失败
 * ========================================================================= */

export function createRule(svc) {
  const content = svc.content;
  const level = svc.level;
  const P = (content.theme && content.theme.palette) || {};
  const W = 720, H = 1280;
  const anchor = level.anchor || { x: W / 2, y: 228 };
  const maxLen = level.maxLen || 880;
  const minLen = 74;
  const swingSpeed = (level.swingSpeed || 1.35) * (Math.PI / 180); // 度/秒 → 弧度
  const swingLimit = ((level.swingLimit || 68) * Math.PI) / 180;
  const clawSpeed = level.clawSpeed || 760;
  const weightFactor = level.weightFactor != null ? level.weightFactor : 0.85;
  const quota = level.quota || 120;
  const timeLimit = level.timeLimit || 60;
  const boostMul = level.boostMul || 1.9;
  const boostCost = level.boostCost != null ? level.boostCost : 1;
  const staminaMax = level.staminaMax || 3;
  const staminaRegen = level.staminaRegen || 5;
  const field = level.field || { x: 40, y: 360, w: W - 80, h: H - 470 };
  const refreshInterval = level.refreshInterval != null ? level.refreshInterval : 1.2;
  const itemDefs = level.itemDefs || level.items || [
    { name: '铜箱', weight: 1, value: 12, color: P.gold || '#ffd76a' },
    { name: '铁箱', weight: 3, value: 30, color: P.hero || '#8fd3ff' },
    { name: '金像', weight: 6, value: 80, color: P.accent || '#ffcf5c' },
    { name: '贝壳', weight: 0.5, value: 6, color: P.ok || '#62d68f' },
  ];

  const st = {
    status: 'playing', phase: 'swing', angle: 0, dir: 1, len: minLen,
    item: null, hauled: [], score: 0, time: timeLimit, elapsed: 0,
    stamina: staminaMax, staminaT: 0, boostT: 0, boostUsed: 0, combo: 0, comboT: 0,
    fired: 0, hits: 0, misses: 0, bestHaul: 0, lastValue: 0, pending: 0, spawnT: 0,
  };
  const items = [];
  const events = [];
  const popups = [];
  let botAcc = 0;
  let nextItemId = 1;

  function emit(type, data) { events.push({ type, t: st.elapsed, ...(data || {}) }); }
  function popup(x, y, text, color) { popups.push({ x, y, text: String(text), color: color || P.text || '#fff', t: 0, life: 1.0 }); }

  /* ------------------------------ 物品 ------------------------------ */
  const mix = level.itemMix && level.itemMix.length ? level.itemMix : itemDefs;
  function pickDef() { return mix[Math.floor(svc.rng.next() * mix.length)]; }
  function addItem(def, x, y) {
    items.push({ id: nextItemId++, def, x, y, r: 14 + Math.min(10, def.weight * 2), rot: svc.rng.range(0, 6.28), carried: false });
  }
  function seedItems() {
    const count = level.itemCount || 10;
    for (let i = 0; i < count; i++) {
      const def = pickDef();
      const x = field.x + 30 + svc.rng.next() * (field.w - 60);
      const y = field.y + 40 + svc.rng.next() * (field.h - 80);
      addItem(def, x, y);
    }
  }
  seedItems();

  function tipPos() {
    return { x: anchor.x + Math.sin(st.angle) * st.len, y: anchor.y + Math.cos(st.angle) * st.len };
  }

  /* ------------------------------ 主循环 ------------------------------ */
  function update(dt) {
    if (!(dt > 0)) return;
    if (st.status !== 'playing') { updatePopups(dt); return; }
    st.elapsed += dt;
    st.time = Math.max(0, timeLimit - st.elapsed);
    if (st.comboT > 0) { st.comboT -= dt; if (st.comboT <= 0) st.combo = 0; }
    if (st.boostT > 0) st.boostT = Math.max(0, st.boostT - dt);
    // 体力恢复
    if (st.stamina < staminaMax) {
      st.staminaT += dt;
      if (st.staminaT >= staminaRegen) { st.staminaT = 0; st.stamina = Math.min(staminaMax, st.stamina + 1); emit('stamina', { stamina: st.stamina }); }
    }

    if (st.phase === 'swing') {
      st.angle += st.dir * swingSpeed * dt;
      if (st.angle > swingLimit) { st.angle = swingLimit; st.dir = -1; }
      if (st.angle < -swingLimit) { st.angle = -swingLimit; st.dir = 1; }
      st.len = minLen;
    } else if (st.phase === 'extend') {
      st.len += clawSpeed * dt;
      // 命中检测
      const tip = tipPos();
      for (const it of items) {
        if (it.carried) continue;
        const dx = it.x - tip.x, dy = it.y - tip.y;
        if (dx * dx + dy * dy <= (it.r + 18) * (it.r + 18)) {
          it.carried = true;
          st.item = it;
          st.hits++;
          popup(tip.x, tip.y - 10, it.def.name + ' ×' + it.def.value, P.accent || '#ffcf5c');
          emit('grab', { id: it.id, name: it.def.name, weight: it.def.weight, value: it.def.value });
          st.phase = 'retract';
          break;
        }
      }
      if (st.phase === 'extend' && st.len >= maxLen) {
        st.len = maxLen;
        st.phase = 'retract';
        st.misses++;
        emit('reach', { len: st.len });
      }
    } else if (st.phase === 'retract') {
      const weight = st.item ? st.item.def.weight : 0;
      const boost = st.boostT > 0 ? boostMul : 1;
      const speed = (clawSpeed * 1.55 * boost) / (1 + weight * weightFactor);
      st.len -= speed * dt;
      if (st.item) { const tip = tipPos(); st.item.x = tip.x; st.item.y = tip.y; }
      if (st.len <= minLen) {
        st.len = minLen;
        if (st.item) collect(st.item);
        st.item = null;
        st.phase = 'swing';
      }
    }

    for (const it of items) it.rot += dt * 0.6;
    // 收集后按「刷新间隔」补货
    if (st.pending > 0) {
      st.spawnT += dt;
      if (st.spawnT >= refreshInterval) {
        st.spawnT = 0; st.pending--;
        const def = pickDef();
        addItem(def, field.x + 30 + svc.rng.next() * (field.w - 60), field.y + 40 + svc.rng.next() * (field.h - 80));
      }
    }

    if (st.score >= quota) {
      st.status = 'won';
      st.score += 10 + Math.round(st.time * 2);
      emit('win', { score: st.score, time: st.time });
    } else if (st.time <= 0) {
      st.status = 'lost';
      emit('lose', { reason: 'time-up', score: st.score });
    }
    updatePopups(dt);
  }

  function collect(it) {
    it.carried = false;
    const idx = items.indexOf(it);
    if (idx >= 0) items.splice(idx, 1);
    const comboMul = 1 + Math.min(0.5, st.combo * 0.1);
    const gain = Math.max(1, Math.round(it.def.value * comboMul));
    st.score += gain;
    st.lastValue = gain;
    st.bestHaul = Math.max(st.bestHaul, gain);
    st.hauled.push({ name: it.def.name, value: gain, weight: it.def.weight });
    if (st.hauled.length > 12) st.hauled.shift();
    if (it.def.weight >= 3) { st.combo++; st.comboT = 3; }
    popup(anchor.x, anchor.y - 40, '+' + gain, P.gold || '#ffd76a');
    emit('collect', { name: it.def.name, value: gain, score: st.score, weight: it.def.weight, combo: st.combo });
    // 按刷新间隔补货，保证池子数量稳定（不超过初始数量）
    if (items.length + st.pending < (level.itemCount || 10)) st.pending++;
  }
  function updatePopups(dt) {
    for (const p of popups) p.t += dt;
    for (let i = popups.length - 1; i >= 0; i--) if (popups[i].t >= popups[i].life) popups.splice(i, 1);
  }

  /* ------------------------------ 输入 ------------------------------ */
  function tap(x, y) {
    if (st.status !== 'playing') return false;
    if (st.phase === 'swing') { st.phase = 'extend'; st.fired++; emit('fire', { angle: st.angle }); return true; }
    if (st.phase === 'extend') { st.phase = 'retract'; emit('recall', {}); return true; }
    return false;
  }
  function boost() {
    if (st.status !== 'playing' || st.phase !== 'retract') return false;
    if (st.stamina < boostCost) { popup(anchor.x, anchor.y + 40, '体力不足', P.danger || '#ff5d5d'); return false; }
    st.stamina -= boostCost;
    st.boostT = 1.4;
    st.boostUsed++;
    emit('boost', { stamina: st.stamina });
    return true;
  }
  /** 手势：下滑（视图把 drag 距离换算成是否触发） */
  function swipe(dx, dy) {
    if (st.status !== 'playing') return false;
    if (dy > 40 && Math.abs(dy) > Math.abs(dx) * 1.2) return boost();
    return false;
  }

  /* ------------------------------ 机器人 ------------------------------ */
  function bestTarget() {
    let best = null, bestScore = -1;
    for (const it of items) {
      if (it.carried) continue;
      const dx = it.x - anchor.x, dy = it.y - anchor.y;
      const dist = Math.hypot(dx, dy);
      if (dist > maxLen) continue;
      const ang = Math.atan2(dx, dy);
      if (Math.abs(ang) > swingLimit + 0.05) continue;
      const ratio = it.def.value / (1 + it.def.weight * weightFactor);
      const score = ratio;
      if (score > bestScore) { bestScore = score; best = { item: it, angle: ang, dist }; }
    }
    return best;
  }
  function bot(dt) {
    botAcc += dt;
    if (botAcc < 0.06) return;
    botAcc = 0;
    if (st.status !== 'playing') return;
    if (st.phase === 'swing') {
      const target = bestTarget();
      if (!target) return;
      if (Math.abs(st.angle - target.angle) < 0.07) { st.phase = 'extend'; st.fired++; emit('fire', { angle: st.angle }); }
    } else if (st.phase === 'retract' && st.stamina > 0) {
      // 重物回收时用加速，控制体力
      const w = st.item ? st.item.def.weight : 0;
      if (w >= 3 && st.stamina >= 1) boost();
    }
  }

  /* ------------------------------ 调试/结果 ------------------------------ */
  function debug() {
    return {
      status: st.status, phase: st.phase, score: Math.round(st.score), quota, time: +st.time.toFixed(1),
      angle: +(st.angle * 180 / Math.PI).toFixed(1), len: Math.round(st.len),
      stamina: st.stamina, carried: st.item ? st.item.def.name : null,
      fired: st.fired, hits: st.hits, misses: st.misses, boosts: st.boostUsed, items: items.length,
    };
  }
  function result() {
    const ratio = quota > 0 ? st.score / quota : 0;
    const stars = st.status !== 'won' ? 0 : ratio >= 1.25 ? 3 : ratio >= 1.05 ? 2 : 1;
    return { win: st.status === 'won', stars, score: Math.round(st.score), quota, hauled: st.hauled.length, bestHaul: st.bestHaul, time: +(timeLimit - st.time).toFixed(1), staminaUsed: st.boostUsed };
  }
  function drainEvents() { const out = events.slice(); events.length = 0; return out; }
  function snapshot() {
    const tip = tipPos();
    return {
      status: st.status, phase: st.phase, angle: st.angle, len: st.len, tip, anchor, maxLen,
      score: st.score, quota, time: st.time, timeLimit, stamina: st.stamina, staminaMax,
      boostT: st.boostT, item: st.item ? { id: st.item.id, name: st.item.def.name, value: st.item.def.value, weight: st.item.def.weight } : null,
      items: items.map((it) => ({ id: it.id, x: it.x, y: it.y, r: it.r, rot: it.rot, name: it.def.name, weight: it.def.weight, value: it.def.value, color: it.def.color || P.accent, carried: it.carried })),
      field, popups: popups.map((p) => ({ ...p })), hauled: st.hauled.slice(), combo: st.combo,
      fired: st.fired, hits: st.hits,
    };
  }

  return {
    init() { emit('start', { level: level.id }); },
    update, tap, boost, swipe, bot, debug, result, drainEvents, snapshot,
    get status() { return st.status; },
    get time() { return st.time; },
    get state() { return st; },
  };
}
