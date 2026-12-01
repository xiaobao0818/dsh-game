// @ts-nocheck
/* =========================================================================
 * rules/merge.ts —— 合成塔防「山门阵」规则层（纯逻辑：无 cc、无 DOM、无 Math.random）
 *
 * 设计（来自样例资料 game-spec.json）：
 *  - 网格放兵（tap 空格），同级同名两两合成（tap A → tap B）
 *  - 合成后的单位攻击范围随等级提升（RULE-001：每级 +rangePerTier）
 *  - 合成时给八邻域单位叠一层增益（+adjacentBuff，最多 maxBuffStacks 层）
 *  - 被合成掉 / 出售的单位，其发出的增益立即回收（移除 srcId 对应的层）
 *  - 固定步长 update(dt)；机器人 bot(dt) 用于逐关仿真
 * ========================================================================= */

const MAX_BUFF_STACKS_DEFAULT = 3;

function dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }

export function createRule(svc) {
  const content = svc.content;
  const level = svc.level;
  const P = (content.theme && content.theme.palette) || {};
  const grid = level.grid || { x: 140, y: 300, cell: 100, cols: 6, rows: 3 };
  const path = level.path || [{ x: 1340, y: 170 }, { x: -40, y: 170 }];
  const placeCost = level.placeCost || 15;
  const baseRange = level.baseRange || 230;
  // RULE：每合成一级攻击范围提升 rangeBonus（按等级累乘），与资料 R-004 对齐
  const rangeBonus = level.rangeBonus != null ? level.rangeBonus : 0.12;
  const rangePerTier = level.rangePerTier != null ? level.rangePerTier : null;
  const adjacentBuff = level.adjacentBuff != null ? level.adjacentBuff : 0.08;
  const maxBuffStacks = level.maxBuffStacks || MAX_BUFF_STACKS_DEFAULT;
  const maxTier = level.maxTier || 6;
  const attackInterval = level.attackInterval || 0.55;
  const leakDamage = level.leakDamage != null ? level.leakDamage : 3;
  const sellRefund = level.sellRefund != null ? level.sellRefund : 0.5;
  const baseAtk = level.baseAtk || 20;
  const atkPerTier = level.atkPerTier || 1.6;
  const enemyRadius = level.enemyRadius || 16;
  const targetX = -40;

  /* 路径段长与累计长度 */
  const segs = [];
  let totalLen = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    segs.push({ a, b, len, start: totalLen });
    totalLen += len;
  }
  const baseHpMax = level.baseHp || 100;

  const st = {
    status: 'playing', gold: level.startGold || 60, baseHp: baseHpMax,
    time: 0, units: [], enemies: [], nextUnitId: 1, nextEnemyId: 1,
    selectedUnitId: 0, kills: 0, leaks: 0, score: 0, waveIndex: 0, spawned: 0, totalEnemies: 0,
    mergeCount: 0, buffGiven: 0, buffRecycled: 0, combo: 0, comboT: 0,
  };
  const events = [];
  const popups = [];
  let botAcc = 0;

  /* ------------------------------ 关卡波次 ------------------------------ */
  const waves = (level.waves || []).map((w) => ({ at: +w.at || 0, count: Math.max(1, +w.count || 1), hp: +w.hp || 60, speed: +w.speed || 24, reward: +w.reward || 6, boss: !!w.boss }))
    .sort((a, b) => a.at - b.at);
  st.totalEnemies = waves.reduce((n, w) => n + w.count, 0);
  const spawnQueue = [];
  for (const w of waves) for (let i = 0; i < w.count; i++) spawnQueue.push({ at: w.at + i * (w.boss ? 0.9 : 0.45), hp: w.hp, speed: w.speed, reward: w.reward, boss: w.boss });
  spawnQueue.sort((a, b) => a.at - b.at);

  function emit(type, data) { events.push({ type, t: st.time, ...(data || {}) }); }
  function popup(x, y, text, color) { popups.push({ x, y, text: String(text), color: color || P.text || '#fff', t: 0, life: 0.9 }); }

  /* ------------------------------ 单位 ------------------------------ */
  function cellCenter(col, row) { return { x: grid.x + col * grid.cell + grid.cell / 2, y: grid.y + row * grid.cell + grid.cell / 2 }; }
  function unitAt(col, row) { return st.units.find((u) => u.col === col && u.row === row) || null; }
  function unitById(id) { return st.units.find((u) => u.id === id) || null; }
  function tierAtk(tier) { return baseAtk * Math.pow(atkPerTier, tier - 1); }
  function tierRange(tier) {
    return rangePerTier != null ? (baseRange + (tier - 1) * rangePerTier) : baseRange * Math.pow(1 + rangeBonus, tier - 1);
  }
  function buffOf(u) { let s = 0; for (const b of u.buffs) s += b.amount; return s; }
  function unitAtkOf(u) { return tierAtk(u.tier) * (1 + buffOf(u)); }

  function placeUnit(col, row, tier) {
    const id = st.nextUnitId++;
    const u = { id, col, row, tier, cd: 0.2, buffs: [], flash: 0, kills: 0 };
    st.units.push(u);
    popup(cellCenter(col, row).x, cellCenter(col, row).y - 24, tier > 1 ? 'Lv.' + tier : '+1', P.accent || '#ffd76a');
    emit('place', { id, col, row, tier });
    return u;
  }

  function removeUnit(id, reason) {
    const u = unitById(id);
    if (!u) return null;
    st.units = st.units.filter((x) => x.id !== id);
    // 回收：该单位发出的增益从所有接收者身上移除
    let recycled = 0;
    for (const other of st.units) {
      const before = other.buffs.length;
      other.buffs = other.buffs.filter((b) => b.srcId !== id);
      recycled += before - other.buffs.length;
    }
    st.buffRecycled += recycled;
    if (st.selectedUnitId === id) st.selectedUnitId = 0;
    emit(reason || 'remove', { id, tier: u.tier, recycled });
    return u;
  }

  function applyMerge(pa, pb) {
    // 合成体落在 pb 的格子；pa 被消耗
    removeUnit(pa.id, 'merge-consume');
    pb.tier = Math.min(maxTier, pb.tier + 1);
    pb.cd = 0.1; pb.flash = 1;
    st.mergeCount++;
    // 八邻域增益（最多 maxBuffStacks 层；来自同一个源只记一层）
    let given = 0;
    for (const other of st.units) {
      if (other.id === pb.id) continue;
      // 资料 R-005：只有上下左右相邻格获得增益（曼哈顿距离 1）
    const d = Math.abs(other.col - pb.col) + Math.abs(other.row - pb.row);
      if (d !== 1) continue;
      if (other.buffs.some((b) => b.srcId === pb.id)) continue;
      if (other.buffs.length >= maxBuffStacks) continue;
      other.buffs.push({ srcId: pb.id, amount: adjacentBuff });
      other.flash = 1;
      given++;
    }
    st.buffGiven += given;
    const c = cellCenter(pb.col, pb.row);
    popup(c.x, c.y - 30, 'Lv.' + pb.tier + (given ? ' +' + given + ' 邻' : ''), P.accent2 || '#ff7a59');
    emit('merge', { id: pb.id, tier: pb.tier, buffGiven: given, range: tierRange(pb.tier) });
    return pb;
  }

  function tryMerge(a, b) {
    if (!a || !b || a.id === b.id) return false;
    if (a.tier !== b.tier) { popup(cellCenter(b.col, b.row).x, cellCenter(b.col, b.row).y, '同级才能合成', P.danger || '#ff5d5d'); return false; }
    if (a.tier >= maxTier) { popup(cellCenter(b.col, b.row).x, cellCenter(b.col, b.row).y, '已是最高级', P.danger || '#ff5d5d'); return false; }
    applyMerge(a, b);
    st.selectedUnitId = 0;
    return true;
  }

  function sellSelected() {
    const u = unitById(st.selectedUnitId);
    if (!u) return false;
    // 资料 R-012：出售返还放置价格的一定比例（按投入的等级折算，属引擎解释）
    const refund = Math.max(1, Math.round(placeCost * sellRefund * u.tier));
    st.gold += refund;
    const c = cellCenter(u.col, u.row);
    removeUnit(u.id, 'sell');
    popup(c.x, c.y - 20, '+' + refund, P.gold || '#ffd76a');
    return true;
  }

  /* ------------------------------ 敌人 ------------------------------ */
  function spawn(spec) {
    if (spec.spawned) return;
    spec.spawned = true;
    const p0 = path[0];
    st.enemies.push({
      id: st.nextEnemyId++, x: p0.x, y: p0.y, hp: spec.hp, maxHp: spec.hp,
      speed: spec.speed, reward: spec.reward, boss: spec.boss, prog: 0, hitFlash: 0, dead: false,
    });
    st.spawned++;
    st.waveIndex = Math.max(st.waveIndex, st.spawned);
  }
  function posAt(prog) {
    let d = Math.max(0, Math.min(totalLen, prog));
    for (const s of segs) {
      if (d <= s.start + s.len || s === segs[segs.length - 1]) {
        const k = s.len > 0 ? (d - s.start) / s.len : 0;
        return { x: s.a.x + (s.b.x - s.a.x) * k, y: s.a.y + (s.b.y - s.a.y) * k };
      }
    }
    return { x: path[path.length - 1].x, y: path[path.length - 1].y };
  }

  /* ------------------------------ 主循环 ------------------------------ */
  function update(dt) {
    if (!(dt > 0)) return;
    if (st.status !== 'playing') { updatePopups(dt); return; }
    st.time += dt;
    if (st.comboT > 0) { st.comboT -= dt; if (st.comboT <= 0) st.combo = 0; }

    // 敌人出场
    for (const spec of spawnQueue) if (!spec.spawned && st.time >= spec.at) spawn(spec);

    // 敌人前进
    for (const e of st.enemies) {
      if (e.dead) continue;
      e.prog += e.speed * dt;
      const p = posAt(e.prog);
      e.x = p.x; e.y = p.y;
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.prog >= totalLen || e.x <= targetX) {
        e.dead = true; e.leaked = true;
        const dmg = e.boss ? leakDamage * 2 : leakDamage;
        st.baseHp -= dmg;
        st.leaks++;
        st.combo = 0;
        popup(e.x + 20, e.y, '-' + (e.boss ? leakDamage * 2 : leakDamage), P.danger || '#ff5d5d');
        emit('leak', { id: e.id, boss: e.boss, baseHp: st.baseHp });
        if (st.baseHp <= 0) { st.baseHp = 0; st.status = 'lost'; emit('lose', { reason: 'base-destroyed' }); }
      }
    }

    // 单位攻击
    for (const u of st.units) {
      if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 3);
      u.cd -= dt;
      if (u.cd > 0) continue;
      const c = cellCenter(u.col, u.row);
      const range = tierRange(u.tier);
      let best = null, bestProg = -1;
      for (const e of st.enemies) {
        if (e.dead) continue;
        if (dist2(c.x, c.y, e.x, e.y) <= range * range && e.prog > bestProg) { best = e; bestProg = e.prog; }
      }
      if (!best) { u.cd = 0.1; continue; }
      u.cd = attackInterval;
      const dmg = unitAtkOf(u);
      best.hp -= dmg;
      best.hitFlash = 0.12;
      emit('hit', { unitId: u.id, enemyId: best.id, x: c.x, y: c.y, tx: best.x, ty: best.y, dmg });
      if (best.hp <= 0) {
        best.dead = true;
        st.kills++; u.kills++;
        st.gold += best.reward;
        st.combo++; st.comboT = 2.2;
        st.score += 10 + Math.round(best.reward * 0.5);
        popup(best.x, best.y - 8, '+' + best.reward, P.gold || '#ffd76a');
        emit('kill', { id: best.id, x: best.x, y: best.y, reward: best.reward, boss: best.boss });
      }
    }
    st.enemies = st.enemies.filter((e) => !e.dead);

    const allSpawned = spawnQueue.every((s) => s.spawned);
    if (allSpawned && st.enemies.length === 0 && st.status === 'playing') {
      st.status = 'won';
      st.score += 60 + Math.round(st.baseHp * 2) + st.kills * 2;
      emit('win', { score: st.score, baseHp: st.baseHp });
    }
    updatePopups(dt);
  }

  function updatePopups(dt) {
    for (const p of popups) p.t += dt;
    for (let i = popups.length - 1; i >= 0; i--) if (popups[i].t >= popups[i].life) popups.splice(i, 1);
  }

  /* ------------------------------ 输入 ------------------------------ */
  function hitCell(x, y) {
    if (x < grid.x || y < grid.y) return null;
    const col = Math.floor((x - grid.x) / grid.cell);
    const row = Math.floor((y - grid.y) / grid.cell);
    if (col < 0 || row < 0 || col >= grid.cols || row >= grid.rows) return null;
    return { col, row };
  }

  function tap(x, y) {
    if (st.status !== 'playing') return false;
    const cell = hitCell(x, y);
    if (!cell) { st.selectedUnitId = 0; return false; }
    const u = unitAt(cell.col, cell.row);
    if (!u) {
      if (st.selectedUnitId) { st.selectedUnitId = 0; return false; }
      if (st.gold < placeCost) { popup(cellCenter(cell.col, cell.row).x, cellCenter(cell.col, cell.row).y, '金币不足', P.danger || '#ff5d5d'); return false; }
      st.gold -= placeCost;
      placeUnit(cell.col, cell.row, 1);
      return true;
    }
    if (!st.selectedUnitId) { st.selectedUnitId = u.id; emit('select', { id: u.id }); return true; }
    if (st.selectedUnitId === u.id) return sellSelected();
    const a = unitById(st.selectedUnitId);
    return tryMerge(a, u);
  }

  /* ------------------------------ 机器人 ------------------------------ */
  function bestPlaceCell() {
    let best = null, bestD = Infinity;
    for (let row = 0; row < grid.rows; row++) {
      for (let col = 0; col < grid.cols; col++) {
        if (unitAt(col, row)) continue;
        const c = cellCenter(col, row);
        // 与路径最近的格点优先（路径是水平线，取 y 距离 + 段内距离）
        let d = Infinity;
        for (const s of segs) {
          const minX = Math.min(s.a.x, s.b.x), maxX = Math.max(s.a.x, s.b.x);
          const cx = Math.max(minX, Math.min(maxX, c.x));
          const cy = s.a.y + (s.b.y - s.a.y) * (s.len > 0 ? (cx - s.a.x) / (s.b.x - s.a.x || 1) : 0);
          d = Math.min(d, dist2(c.x, c.y, cx, cy));
        }
        if (d < bestD) { bestD = d; best = { col, row }; }
      }
    }
    return best;
  }
  function bot(dt) {
    botAcc += dt;
    if (botAcc < 0.3) return;
    botAcc = 0;
    if (st.status !== 'playing') return;
    const capacity = grid.cols * grid.rows;
    const minArmy = Math.min(8, capacity);
    const place = () => {
      if (st.gold < placeCost) return false;
      const cell = bestPlaceCell();
      if (!cell) return false;
      st.gold -= placeCost;
      placeUnit(cell.col, cell.row, 1);
      return true;
    };
    // 1) 先把阵型铺到 minArmy：没有兵就没有伤害
    if (st.units.length < minArmy) { if (place()) return; }
    // 2) 铺满后合成：优先最高等级的一对，合成后下一拍再补兵
    const byTier = new Map();
    for (const u of st.units) {
      if (u.tier >= maxTier) continue;
      const list = byTier.get(u.tier) || [];
      list.push(u);
      byTier.set(u.tier, list);
    }
    let pair = null, pairTier = 0;
    for (const [tier, list] of byTier) if (list.length >= 2 && tier > pairTier) { pair = list; pairTier = tier; }
    if (pair && st.units.length >= Math.min(7, capacity)) {
      st.selectedUnitId = pair[0].id;
      tryMerge(pair[0], pair[1]);
      return;
    }
    // 3) 还有钱就继续铺
    place();
  }

  /* ------------------------------ 调试/结果 ------------------------------ */
  function debug() {
    return {
      status: st.status, gold: Math.round(st.gold), baseHp: st.baseHp, time: +st.time.toFixed(1),
      units: st.units.length, enemies: st.enemies.length, kills: st.kills, leaks: st.leaks,
      waves: waves.length, spawned: st.spawned, totalEnemies: st.totalEnemies,
      merges: st.mergeCount, buffGiven: st.buffGiven, buffRecycled: st.buffRecycled,
      maxTier: st.units.reduce((m, u) => Math.max(m, u.tier), 0), score: st.score,
    };
  }
  function result() {
    const ratio = baseHpMax > 0 ? st.baseHp / baseHpMax : 0;
    const stars = st.status !== 'won' ? 0 : ratio >= 0.8 ? 3 : ratio >= 0.5 ? 2 : 1;
    return { win: st.status === 'won', stars, score: st.score, kills: st.kills, baseHp: st.baseHp, merges: st.mergeCount, time: st.time };
  }
  function drainEvents() { const out = events.slice(); events.length = 0; return out; }
  function snapshot() {
    return {
      status: st.status, gold: st.gold, baseHp: st.baseHp, baseHpMax, time: st.time, score: st.score,
      units: st.units.map((u) => ({ id: u.id, col: u.col, row: u.row, tier: u.tier, buff: buffOf(u), buffs: u.buffs.length, range: tierRange(u.tier), flash: u.flash })),
      enemies: st.enemies.map((e) => ({ id: e.id, x: e.x, y: e.y, hp: e.hp, maxHp: e.maxHp, boss: e.boss, prog: e.prog })),
      popups: popups.map((p) => ({ ...p })), selectedUnitId: st.selectedUnitId,
      grid, path, baseHpMax, placeCost, kills: st.kills, leaks: st.leaks,
      config: { maxTier, baseRange, rangeBonus, rangePerTier, adjacentBuff, maxBuffStacks, leakDamage, sellRefund },
      totalEnemies: st.totalEnemies, spawned: st.spawned,
    };
  }

  return {
    init() { emit('start', { level: level.id }); },
    update, tap, bot, debug, result, drainEvents, snapshot,
    get status() { return st.status; },
    get time() { return st.time; },
    get state() { return st; },
    // 供视图直接读
    cellCenter, tierRange, tierAtk, buffOf,
  };
}
