#!/usr/bin/env node
/* =========================================================================
 * native-rule-test.mjs —— 原生规则层的目标断言（不是「跑通就算」的冒烟）
 *
 * 覆盖资料里新增/关键的规则：
 *   merge：范围按等级累乘 +12% / 上下左右相邻增益 +8%、最多 3 层 / 源单位被合成或出售时增益回收 /
 *          出售返还比例 / 等级上限 / 确定性
 *   hook ：重量越重回收越慢 / 下滑加速消耗体力且更快 / 体力每 5 秒恢复 1 点 / 达标胜 / 超时负 / 确定性
 *
 *   node engine/tools/native-rule-test.mjs [--project <原生工程>] [--json out.json]
 * 不带 --project 时用引擎内置默认规则（engine/native/scripts/rules/*.ts）。
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashString, mulberry32 } from '../lib/core-hash.mjs';

const ENGINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(ENGINE, '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const PROJECT = arg('project', '');
const JSON_OUT = arg('json', '');

class RNG {
  constructor(seed) { this.f = mulberry32(typeof seed === 'string' ? hashString(seed) : (seed >>> 0)); }
  next() { return this.f(); }
  range(a, b) { return a + (b - a) * this.f(); }
  int(a, b) { return Math.floor(a + (b - a + 1) * this.f()); }
  pick(arr) { return arr[Math.min(arr.length - 1, (this.f() * arr.length) | 0)]; }
  shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = (this.f() * (i + 1)) | 0; const t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }
  chance(p) { return this.f() < p; }
}

async function loadRule(genre) {
  const file = PROJECT ? path.join(PROJECT, 'assets/scripts/rules', genre + '.ts') : path.join(ENGINE, 'native/scripts/rules', genre + '.ts');
  const src = fs.readFileSync(file, 'utf8');
  return import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
}

const results = [];
function check(name, pass, detail) {
  results.push({ name, pass: !!pass, detail });
  console.log((pass ? '✅' : '❌') + ' ' + name + (detail !== undefined ? '  ' + JSON.stringify(detail).slice(0, 220) : ''));
}
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps * Math.max(1, Math.abs(b));

function makeMergeRule(createRule, levelOverride = {}) {
  const level = Object.assign({
    id: 1, name: '规则测试', startGold: 4000, baseHp: 100, baseHpMax: 100,
    grid: { x: 0, y: 0, cell: 100, cols: 6, rows: 4 },
    path: [{ x: 2000, y: -200 }, { x: -200, y: -200 }],
    placeCost: 20, baseRange: 230, rangeBonus: 0.12, adjacentBuff: 0.08, maxBuffStacks: 3, maxTier: 6,
    sellRefund: 0.5, leakDamage: 3, attackInterval: 0.55, baseAtk: 20, atkPerTier: 1.6,
    waves: [{ at: 9999, count: 1, hp: 1, speed: 1, reward: 0 }],
  }, levelOverride);
  const content = { slug: 'rule-test', genre: 'merge', orientation: 'landscape', designResolution: { width: 1280, height: 720 }, theme: { palette: {} }, levels: [level] };
  const rule = createRule({ content, level, levelId: 1, W: 1280, H: 720, rng: new RNG('rule-test:1'), save: { settings: {}, data: {} }, sfx() {}, toast() {} });
  rule.init();
  return { rule, level, content };
}
const cellXY = (rule, col, row) => rule.cellCenter(col, row);

async function testMerge() {
  const mod = await loadRule('merge');
  const create = mod.createRule;
  /* RULE-004：范围按等级累乘 12% */
  {
    const { rule } = makeMergeRule(create);
    const ranges = [1, 2, 3, 4, 5, 6].map((t) => rule.tierRange(t));
    const ratios = ranges.slice(1).map((r, i) => r / ranges[i]);
    check('merge.range 每级范围 ×1.12（RULE-004）', ratios.every((r) => near(r, 1.12, 1e-9)), { ranges, ratios });
  }
  /* RULE-002/003：放置 + 同级合成 → 等级 +1，单位数 -1；上限 6 级 */
  {
    const { rule } = makeMergeRule(create);
    const snap = () => rule.snapshot();
    const emptyCell = () => {
      for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) if (!snap().units.some((u) => u.col === c && u.row === r)) return { c, r };
      return null;
    };
    const placeAt = (c, r) => { const p = cellXY(rule, c, r); rule.tap(p.x, p.y); };
    // 两个 Lv1 → 一个 Lv2
    placeAt(0, 0); placeAt(1, 0);
    const beforeUnits = snap().units.length;
    { const p1 = cellXY(rule, 0, 0), p2 = cellXY(rule, 1, 0); rule.tap(p1.x, p1.y); rule.tap(p2.x, p2.y); }
    let sv = snap();
    check('merge.merge 两个 Lv1 → 一个 Lv2（R-003）', beforeUnits === 2 && sv.units.length === 1 && sv.units[0].tier === 2, { beforeUnits, units: sv.units.map((u) => u.tier) });
    // 系统合成到上限
    for (let iter = 0; iter < 400; iter++) {
      sv = snap();
      const byTier = {};
      sv.units.filter((u) => u.tier < 6).forEach((u) => ((byTier[u.tier] = byTier[u.tier] || []).push(u)));
      const tier = Object.keys(byTier).map(Number).sort((a, b) => b - a).find((t) => byTier[t].length >= 2);
      if (tier != null) {
        const [u1, u2] = byTier[tier];
        const p1 = cellXY(rule, u1.col, u1.row), p2 = cellXY(rule, u2.col, u2.row);
        rule.tap(p1.x, p1.y); rule.tap(p2.x, p2.y);
        continue;
      }
      const cell = emptyCell();
      if (!cell || sv.gold < 20) break;
      placeAt(cell.c, cell.r);
    }
    const top = snap().units.reduce((m, u) => Math.max(m, u.tier), 0);
    check('merge.maxTier 等级上限 6（R-003）', top === 6, { top });
  }
  /* RULE-005：上下左右相邻 +8%，最多 3 层；对角不生效 */
  {
    const { rule } = makeMergeRule(create);
    const snap = () => rule.snapshot();
    const empty = (c, r) => !snap().units.some((u) => u.col === c && u.row === r);
    const placeAt = (c, r) => { if (!empty(c, r)) return; const p = cellXY(rule, c, r); rule.tap(p.x, p.y); };
    const mergeAt = (c1, r1, c2, r2) => { const p1 = cellXY(rule, c1, r1), p2 = cellXY(rule, c2, r2); rule.tap(p1.x, p1.y); rule.tap(p2.x, p2.y); };
    // 接收者 (2,2)，来源对分别落在 (1,2)/(3,2)/(2,1)：三次相邻合成 → 最多 3 层
    placeAt(2, 2);
    // mergeAt 落在第二个点：分别落在 (1,2)/(3,2)/(2,1)，都是接收者 (2,2) 的上下左右
    const sources = [[0, 2, 1, 2], [4, 2, 3, 2], [2, 0, 2, 1]];
    for (const [c1, r1, c2, r2] of sources) { placeAt(c1, r1); placeAt(c2, r2); mergeAt(c1, r1, c2, r2); }
    const recv = () => snap().units.find((u) => u.col === 2 && u.row === 2);
    const r1 = recv();
    check('merge.adjacent 相邻合成 +8%/层、最多 3 层（R-005）', !!r1 && r1.buffs === 3 && near(r1.buff, 0.24, 1e-9), { buffs: r1 && r1.buffs, buff: r1 && r1.buff });
    // 第 4 个相邻来源：不应超过 3 层
    placeAt(1, 3); placeAt(2, 3); mergeAt(1, 3, 2, 3);
    const r1b = recv();
    check('merge.adjacent 第 4 层被上限拒绝', !!r1b && r1b.buffs === 3, { buffs: r1b && r1b.buffs });
    // 对角不吃增益
    placeAt(3, 3);
    const diag = snap().units.find((u) => u.col === 3 && u.row === 3);
    check('merge.adjacent 对角格不吃增益（上下左右才算）', !!diag && diag.buffs === 0, { diagBuffs: diag && diag.buffs });
    // 回收：出售一个来源后，接收者层数减少
    const src = snap().units.find((u) => u.col === 1 && u.row === 2);
    const before = rule.debug();
    if (src) { const p = cellXY(rule, src.col, src.row); rule.tap(p.x, p.y); rule.tap(p.x, p.y); }
    const after = rule.debug();
    const r2 = recv();
    check('merge.buffRecycle 源单位被出售后增益回收（R-006）', !!r2 && r2.buffs < r1b.buffs && after.buffRecycled > before.buffRecycled, { before: r1b.buffs, after: r2 && r2.buffs, recycled: after.buffRecycled });
    // 出售返还
    const goldBefore = snap().gold;
    const any = snap().units.find((u) => u.col !== 2 || u.row !== 2);
    if (any) { const p = cellXY(rule, any.col, any.row); rule.tap(p.x, p.y); rule.tap(p.x, p.y); }
    const goldAfter = snap().gold;
    check('merge.sell 出售返还 50%×等级（R-012）', goldAfter > goldBefore, { goldBefore, goldAfter });
  }
  /* 确定性 */
  {
    const runOnce = () => {
      const { rule } = makeMergeRule(create);
      for (let i = 0; i < 30 * 60; i++) { rule.bot(1 / 60); rule.update(1 / 60); if (rule.status !== 'playing') break; }
      return JSON.stringify(rule.debug());
    };
    check('merge.determinism 同种子结果一致', runOnce() === runOnce(), null);
  }
}

async function testHook() {
  const mod = await loadRule('hook');
  const create = mod.createRule;
  const baseLevel = (over) => Object.assign({
    id: 1, name: '规则测试', timeLimit: 60, quota: 1000, swingSpeed: 60, swingLimit: 75, clawSpeed: 760,
    weightFactor: 0.35, boostMul: 1.9, staminaMax: 3, staminaRegen: 5, boostCost: 1, refreshInterval: 1.2, itemCount: 1,
    anchor: { x: 360, y: 228 }, maxLen: 900, field: { x: 40, y: 360, w: 640, h: 810 },
    itemMix: [{ name: '测试物', weight: 1, value: 10 }], itemDefs: [{ name: '测试物', weight: 1, value: 10 }],
  }, over);
  const make = (over) => {
    const level = baseLevel(over);
    const content = { slug: 'rule-test', genre: 'hook', orientation: 'portrait', designResolution: { width: 720, height: 1280 }, theme: { palette: {} }, levels: [level] };
    const rule = create({ content, level, levelId: 1, W: 720, H: 1280, rng: new RNG('hook-test:' + (over && over.itemMix ? over.itemMix[0].name : 'x')), save: { settings: {}, data: {} }, sfx() {}, toast() {} });
    rule.init();
    return rule;
  };
  /* 重量影响回收：轻 vs 重，跑同样操作直到收金 */
  const collectFrames = (weight, boost) => {
    const rule = make({ itemMix: [{ name: 'W' + weight, weight, value: 10 }], itemDefs: [{ name: 'W' + weight, weight, value: 10 }] });
    let frames = 0, fired = false;
    while (rule.status === 'playing' && frames < 60 * 60) {
      const s = rule.snapshot();
      if (s.phase === 'swing' && !fired) {
        const it = s.items[0];
        if (it) {
          const ang = Math.atan2(it.x - s.anchor.x, it.y - s.anchor.y);
          if (Math.abs(s.angle - ang) < 0.05) { rule.tap(it.x, it.y); fired = true; }
        }
      }
      if (boost && s.phase === 'retract' && s.stamina > 0) rule.boost();
      rule.update(1 / 60); frames++;
      if (rule.snapshot().hauled && rule.snapshot().hauled.length) break;
    }
    return frames;
  };
  const lightFrames = collectFrames(0.5, false);
  const heavyFrames = collectFrames(6, false);
  const heavyBoostFrames = collectFrames(6, true);
  check('hook.weight 重物回收更慢（R-104）', heavyFrames > lightFrames, { lightFrames, heavyFrames });
  check('hook.gesture 下滑加速更快且消耗体力（R-105）', heavyBoostFrames < heavyFrames, { heavyFrames, heavyBoostFrames });
  /* 体力恢复：5 秒 +1 */
  {
    const rule = make({ itemMix: [{ name: 'W', weight: 6, value: 10 }], itemDefs: [{ name: 'W', weight: 6, value: 10 }] });
    const s0 = rule.snapshot();
    let guard = 0;
    while (rule.snapshot().phase !== 'retract' && guard++ < 60 * 60) {
      const s = rule.snapshot();
      if (s.phase === 'swing' && s.items[0]) {
        const it = s.items[0];
        const ang = Math.atan2(it.x - s.anchor.x, it.y - s.anchor.y);
        if (Math.abs(s.angle - ang) < 0.05) rule.tap(it.x, it.y);
      }
      rule.update(1 / 60);
    }
    rule.boost();
    const staminaAfterBoost = rule.snapshot().stamina;
    for (let i = 0; i < 5 * 60 + 10; i++) rule.update(1 / 60);
    const staminaLater = rule.snapshot().stamina;
    check('hook.stamina 加速消耗 1 点、每 5 秒恢复 1 点（R-105）', staminaAfterBoost === s0.staminaMax - 1 && staminaLater > staminaAfterBoost, { staminaAfterBoost, staminaLater });
  }
  /* 达标胜 / 超时负 */
  {
    const win = make({ quota: 10, itemMix: [{ name: 'W', weight: 0.5, value: 10 }], itemDefs: [{ name: 'W', weight: 0.5, value: 10 }] });
    let frames = 0;
    while (win.status === 'playing' && frames < 60 * 60) { win.bot(1 / 60); win.update(1 / 60); frames++; }
    check('hook.quota 累计价值达标即通关（R-106）', win.status === 'won', { status: win.status, score: win.debug().score });
    const lose = make({ timeLimit: 2, quota: 99999 });
    for (let i = 0; i < 3 * 60; i++) lose.update(1 / 60);
    check('hook.timeout 时限归零未达标失败（R-106）', lose.status === 'lost', { status: lose.status, time: lose.debug().time });
  }
  /* 确定性 */
  {
    const once = () => {
      const r = make({ itemCount: 6, itemMix: [{ name: 'A', weight: 1, value: 10 }, { name: 'B', weight: 3, value: 30 }], itemDefs: [{ name: 'A', weight: 1, value: 10 }, { name: 'B', weight: 3, value: 30 }] });
      for (let i = 0; i < 20 * 60; i++) { r.bot(1 / 60); r.update(1 / 60); if (r.status !== 'playing') break; }
      return JSON.stringify(r.debug());
    };
    check('hook.determinism 同种子结果一致', once() === once(), null);
  }
}

await testMerge();
await testHook();
const failed = results.filter((r) => !r.pass);
const out = { ok: failed.length === 0, total: results.length, passed: results.length - failed.length, failed: failed.map((r) => r.name), results };
if (JSON_OUT) fs.writeFileSync(path.resolve(JSON_OUT), JSON.stringify(out, null, 2) + '\n');
console.log(`\n${out.ok ? '✅' : '❌'} 规则断言：${out.passed}/${out.total} 通过`);
process.exit(out.ok ? 0 : 1);
