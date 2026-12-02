#!/usr/bin/env node
/* =========================================================================
 * balance-probe.mjs —— 数值调参台（把「对话调数值」换成「扫参数+看表」）
 *
 * 来自《驯服Agent》的实践：跟模型对话调数值很低效，直接把数值表拉出来填表、
 * 用机器人跑批看通关率，几轮就能知道难度。
 *
 *   # 扫「波次血量倍率」对塔防的影响
 *   node engine/tools/balance-probe.mjs --project samples/tower-merge --sweep waveHpMul=1,2,3,4 --seeds 4
 *   # 扫「目标价值倍率」对钩爪的影响
 *   node engine/tools/balance-probe.mjs --project samples/hook-salvage --sweep quotaMul=1.5,2,2.5 --seeds 4
 *   # 只看机器人逐关表现
 *   node engine/tools/balance-probe.mjs --project samples/tower-merge --policies bot --seeds 8 --per-level
 *
 * 只读：不修改工程；把选中的倍率写回关卡表由人（或 tune 工具）决定。
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashString, mulberry32 } from '../lib/core-hash.mjs';

const ENGINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const has = (k) => argv.includes('--' + k);
const PROJECT = path.resolve(arg('project', 'samples/tower-merge'));
const DEPTH = Math.max(1, parseInt(arg('seeds', '4'), 10));
const POLICIES = String(arg('policies', 'bot,noMerge,spam,idle')).split(',').filter(Boolean);
const SWEEP = String(arg('sweep', ''));
const SET = String(arg('set', ''));
const PER_LEVEL = has('per-level');
const STEP = 1 / 60;
const target = { waveHpMul: 1, quotaMul: 1, countMul: 1, speedMul: 1, rewardMul: 1, placeCostMul: 1, atkMul: 1, atkPerTierMul: 1 };
// --set atkMul=0.6,atkPerTier=1.9：固定倍率（先试玩/扫其它维度时不必重复写）
for (const kv of String(arg('set', '')).split(',').filter(Boolean)) {
  const [k, v] = kv.split('=');
  const num = parseFloat(v);
  if (!Number.isFinite(num)) continue;
  if (k === 'atkPerTier') target.atkPerTierMul = num / 1.6;
  else if (k in target) target[k] = num;
}

class RNG {
  constructor(s) { this.f = mulberry32(hashString(String(s))); }
  next() { return this.f(); }
  range(a, b) { return a + (b - a) * this.f(); }
  int(a, b) { return Math.floor(a + (b - a + 1) * this.f()); }
  pick(a) { return a[Math.min(a.length - 1, (this.f() * a.length) | 0)]; }
}

const contentPath = path.join(PROJECT, 'assets/scripts/game/content.ts');
const rawContent = (() => { const t = fs.readFileSync(contentPath, 'utf8'); const i = t.indexOf('{'), j = t.lastIndexOf('}'); return JSON.parse(t.slice(i, j + 1)); })();
const genre = rawContent.genre;

async function loadRule() {
  const src = fs.readFileSync(path.join(PROJECT, 'assets/scripts/rules', genre + '.ts'), 'utf8');
  return import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
}

function applyFactors(content, factors) {
  const c = JSON.parse(JSON.stringify(content));
  for (const lv of c.levels) {
    if (Array.isArray(lv.waves)) {
      lv.waves = lv.waves.map((w) => ({
        ...w,
        hp: Math.max(1, Math.round(w.hp * (factors.waveHpMul || 1))),
        count: Math.max(1, Math.round(w.count * (factors.countMul || 1))),
        speed: Math.round(w.speed * (factors.speedMul || 1)),
        reward: Math.round(w.reward * (factors.rewardMul || 1)),
      }));
    }
    if (lv.quota) lv.quota = Math.max(1, Math.round(lv.quota * (factors.quotaMul || 1)));
    if (lv.placeCost) lv.placeCost = Math.max(1, Math.round(lv.placeCost * (factors.placeCostMul || 1)));
    if (lv.baseAtk) lv.baseAtk = Math.max(1, Math.round(lv.baseAtk * (factors.atkMul || 1) * 10) / 10);
    if (lv.atkPerTier) lv.atkPerTier = Math.round(lv.atkPerTier * (factors.atkPerTierMul || 1) * 100) / 100;
  }
  return c;
}

function driveMerge(rule, policy, rnd, st) {
  const s = rule.snapshot();
  if (policy === 'bot') { rule.bot(STEP); return; }
  if (policy === 'idle') return;
  if (policy === 'spam') {
    if (st.frame % 8 === 0) {
      const col = rnd.int(0, s.grid.cols - 1), row = rnd.int(0, s.grid.rows - 1);
      const p = rule.cellCenter(col, row);
      rule.tap(p.x + rnd.range(-20, 20), p.y + rnd.range(-20, 20));
    }
    return;
  }
  if (policy === 'noMerge') {
    const occupied = new Set(s.units.map((u) => u.col + ',' + u.row));
    if (s.gold >= (st.placeCost || 20) && st.frame % 10 === 0) {
      for (let row = 0; row < s.grid.rows; row++) for (let col = 0; col < s.grid.cols; col++) {
        if (occupied.has(col + ',' + row)) continue;
        const p = rule.cellCenter(col, row); rule.tap(p.x, p.y); return;
      }
    }
  }
}
function driveHook(rule, policy, rnd, st) {
  const s = rule.snapshot();
  if (policy === 'bot') { rule.bot(STEP); return; }
  if (policy === 'idle') return;
  const aim = () => {
    if (s.phase === 'swing' && s.items && s.items.length) {
      const it = s.items[0];
      const ang = Math.atan2(it.x - s.anchor.x, it.y - s.anchor.y);
      if (Math.abs(s.angle - ang) < 0.06) rule.tap(it.x, it.y);
    }
  };
  if (policy === 'noBoost' || policy === 'spam') { aim(); return; }
  aim();
}

async function run(factors, policy, level, seed) {
  const content = applyFactors(rawContent, factors);
  const lv = content.levels.find((l) => l.id === level.id);
  const ruleMod = await loadRule();
  const rule = ruleMod.createRule({ content, level: lv, levelId: lv.id, W: content.designResolution.width, H: content.designResolution.height, rng: new RNG('probe-rule:' + lv.id + ':' + seed), save: { settings: {}, data: {} }, sfx() {}, toast() {} });
  rule.init();
  const st = { frame: 0, placeCost: lv.placeCost || 20 };
  const rnd = new RNG('probe:' + policy + ':' + lv.id + ':' + seed);
  while (rule.status === 'playing' && st.frame < 600 * 60) {
    if (genre === 'merge') driveMerge(rule, policy, rnd, st); else driveHook(rule, policy, rnd, st);
    rule.update(STEP); st.frame++;
  }
  const dbg = rule.debug ? rule.debug() : {};
  return { status: rule.status, seconds: Math.round((st.frame / 60) * 10) / 10, score: dbg.score, hp: dbg.baseHp };
}

const pct = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)]; };

async function measure(factors) {
  const out = { factors, policies: {} };
  for (const policy of POLICIES) {
    const rows = [];
    for (const level of rawContent.levels) for (let seed = 0; seed < DEPTH; seed++) rows.push({ level: level.id, ...(await run(factors, policy, level, seed)) });
    const wins = rows.filter((r) => r.status === 'won');
    out.policies[policy] = {
      wins: wins.length, total: rows.length, winRate: Math.round((wins.length / Math.max(1, rows.length)) * 1000) / 1000,
      p50: pct(wins.map((r) => r.seconds), 50), p90: pct(wins.map((r) => r.seconds), 90),
      perLevel: rawContent.levels.map((lv) => {
        const rs = rows.filter((r) => r.level === lv.id && r.status === 'won');
        return { id: lv.id, wins: rs.length, total: DEPTH, p50: pct(rs.map((r) => r.seconds), 50), score: rs.length ? Math.round(rs.reduce((s, r) => s + (r.score || 0), 0) / rs.length) : null, hp: rs.length ? Math.round(rs.reduce((s, r) => s + (r.hp || 0), 0) / rs.length) : null };
      }),
    };
  }
  return out;
}

// 语法：waveHpMul=1,2,3  或 quotaMul=1.5,2（同一 key 的数值列表）
const sweeps = (() => {
  if (!SWEEP) return [{ key: 'waveHpMul', values: [1] }];
  const first = SWEEP.split(',')[0];
  const key = (first.split('=')[0] || 'waveHpMul').trim();
  const values = SWEEP.split(',').map((x) => parseFloat(String(x).split('=').pop())).filter((x) => Number.isFinite(x));
  return [{ key, values }];
})();
for (const sweep of sweeps) {
  console.log(`\n=== 扫描 ${sweep.key} = ${sweep.values.join(' / ')}（每档 ${DEPTH} 种子 × ${rawContent.levels.length} 关）===`);
  const rows = [];
  for (const v of sweep.values) {
    const factors = { ...target };
    if (sweep.key === 'atkPerTier') factors.atkPerTierMul = v / 1.6; else factors[sweep.key] = v;
    const m = await measure(factors);
    rows.push({ value: v, m });
    const cells = POLICIES.map((p) => `${p}=${Math.round((m.policies[p] || {}).winRate * 100)}%`).join(' ');
    const bot = m.policies.bot || {};
    console.log(`  ${sweep.key}=${String(v).padEnd(5)} ${cells}   bot p50=${bot.p50 ?? '-'}s p90=${bot.p90 ?? '-'}s`);
    if (PER_LEVEL && m.policies.bot) {
      console.log('    bot 逐关：' + m.policies.bot.perLevel.map((r) => `#${r.id}:${r.wins}/${r.total}${r.p50 ? '(' + r.p50 + 's)' : ''}`).join(' '));
      if (m.policies.noMerge) console.log('    noMerge 逐关：' + m.policies.noMerge.perLevel.map((r) => `#${r.id}:${r.wins}/${r.total}`).join(' '));
    }
  }
  const jsonOut = arg('json', '');
  if (jsonOut) fs.writeFileSync(path.resolve(jsonOut), JSON.stringify({ project: PROJECT, genre, sweep: sweep.key, seeds: DEPTH, policies: POLICIES, rows }, null, 2) + '\n');
}
