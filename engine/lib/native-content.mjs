/* =========================================================================
 * native-content.mjs —— 原生 Cocos 玩法内容（规格驱动）
 *
 * 输入：plan（或 spec）+ genre
 * 输出：content 对象（写入工程 assets/scripts/game/content.ts）
 *
 * 关卡表优先来自规格（CSV → spec.levels.table[].raw），没有规格时用内置默认表；
 * 两种来源都产出同一结构，规则层只认 content.levels。
 * ========================================================================= */
import { THEMES } from './themes.mjs';
import { GENRE_META } from './genres.mjs';

const LANDSCAPE = { width: 1280, height: 720 };
const PORTRAIT = { width: 720, height: 1280 };

function themeOf(plan) { return plan.theme || THEMES[GENRE_META[plan.genre].defaultTheme] || THEMES.jiangshi; }

function ruleMap(spec) {
  const m = {};
  for (const r of (spec && spec.gameplay && spec.gameplay.rules) || []) m[r.key] = r.value;
  return m;
}

function num(v, d) { const n = Number(v); return Number.isFinite(n) ? n : d; }

/* ------------------------------ 合成塔防（merge） ------------------------------ */
export function mergeLayout(R) {
  const cols = (R && R['merge.gridCols']) || 5;
  const rows = (R && R['merge.gridRows']) || 4;
  const cell = cols >= 6 ? 92 : 100;
  return {
    grid: { x: 120, y: 250, cell, cols, rows },
    path: [{ x: 1360, y: 150 }, { x: -40, y: 150 }],
  };
}

export function parseWaveTable(text) {
  if (!text) return [];
  return String(text).split('|').map((seg) => {
    const p = seg.split(':').map((x) => Number(String(x).trim()));
    if (p.length < 3 || !Number.isFinite(p[0])) return null;
    return { at: p[0], count: Math.max(1, Math.round(p[1] || 1)), hp: Math.max(1, p[2] || 40), speed: p[3] || 24, reward: p[4] || 6, boss: false };
  }).filter(Boolean).sort((a, b) => a.at - b.at);
}

export function mergeLevelFromRow(row, index, total, R) {
  const rules = R || {};
  const raw = row.raw || {};
  const waves = parseWaveTable(raw['波次表']);
  const boss = !!row.boss;
  const layout = mergeLayout(rules);
  if (!waves.length) {
    const hp = 46 + index * 26;
    waves.push({ at: 6, count: 4 + index, hp, speed: 22 + index, reward: 6 }, { at: 20, count: 5 + index, hp: hp * 1.3, speed: 24 + index, reward: 7 });
    if (boss) waves.push({ at: 40, count: 1, hp: hp * 6, speed: 18, reward: 30, boss: true });
  } else if (boss && !waves.some((w) => w.boss)) {
    waves[waves.length - 1].boss = true;
    waves[waves.length - 1].hp = Math.round(waves[waves.length - 1].hp * 1.6);
  }
  const cols = LANDSCAPE.width;
  return {
    id: row.id,
    name: row.name || '第 ' + row.id + ' 关',
    boss,
    grid: layout.grid,
    path: layout.path,
    startGold: Math.round(num(row.startGold, 120 + index * 10)),
    baseHp: Math.round(num(row.baseHp, 20)),
    baseHpMax: Math.round(num(row.baseHp, 20)),
    placeCost: Math.round(num(raw['放置价格'], rules['economy.placeCost'] != null ? rules['economy.placeCost'] : 20)),
    summonCost: Math.round(num(raw['放置价格'], rules['economy.placeCost'] != null ? rules['economy.placeCost'] : 20)),
    baseRange: rules['combat.baseRange'] != null ? rules['combat.baseRange'] : 230,
    rangeBonus: rules['merge.rangeBonus'] != null ? rules['merge.rangeBonus'] : 0.12,
    rangePerTier: rules['merge.rangePerTier'] != null ? rules['merge.rangePerTier'] : null,
    adjacentBuff: rules['merge.adjacentBuff'] != null ? rules['merge.adjacentBuff'] : 0.08,
    maxBuffStacks: rules['merge.maxBuffStacks'] != null ? rules['merge.maxBuffStacks'] : 3,
    maxTier: rules['merge.maxTier'] != null ? rules['merge.maxTier'] : 6,
    sellRefund: rules['economy.sellRefund'] != null ? rules['economy.sellRefund'] : 0.5,
    leakDamage: rules['combat.leakDamage'] != null ? rules['combat.leakDamage'] : 3,
    attackInterval: rules['combat.attackInterval'] != null ? rules['combat.attackInterval'] : 0.55,
    baseAtk: rules['combat.baseAtk'] != null ? rules['combat.baseAtk'] : 11,
    atkPerTier: rules['combat.atkPerTier'] != null ? rules['combat.atkPerTier'] : 2.0,
    enemyRadius: 16,
    designWidth: cols,
    waves,
    waveCount: waves.length,
    source: row.source || null,
    note: raw['说明'] || '',
  };
}

/* ------------------------------ 钩爪打捞（hook） ------------------------------ */
export const HOOK_LAYOUT = { anchor: { x: 360, y: 228 }, maxLen: 900, field: { x: 40, y: 360, w: 640, h: 810 } };

export function parseItemMix(text) {
  if (!text) return [];
  return String(text).split(',').map((seg) => {
    const p = String(seg).split(':');
    if (p.length < 3) return null;
    return { name: p[0].trim(), weight: num(p[1], 1), value: Math.max(1, Math.round(num(p[2], 10))) };
  }).filter(Boolean);
}

export function hookLevelFromRow(row, index, total, R) {
  const rules = R || {};
  const raw = row.raw || {};
  const mix = parseItemMix(raw['物品种类']);
  const defs = mix.length ? mix : [
    { name: '铜箱', weight: 1, value: 10 + index * 2 },
    { name: '铁箱', weight: 3, value: 24 + index * 4 },
    { name: '金像', weight: 6, value: 60 + index * 10 },
    { name: '贝壳', weight: 0.5, value: 5 + index },
  ];
  const quota = Math.round(num(row.quota, 180 + index * 65));
  return {
    id: row.id,
    name: row.name || '第 ' + row.id + ' 关',
    boss: false,
    timeLimit: Math.round(num(row.timeLimit, index < 2 ? 75 : index < 4 ? 65 : 55)),
    quota,
    swingSpeed: Math.round(num(raw['钩速'], 55 + index * 3)),
    swingLimit: rules['hook.swingLimit'] != null ? rules['hook.swingLimit'] : 75,
    clawSpeed: rules['hook.clawSpeed'] != null ? rules['hook.clawSpeed'] : 760,
    weightFactor: rules['hook.weightFactor'] != null ? rules['hook.weightFactor'] : 0.35,
    boostMul: rules['hook.boostMul'] != null ? rules['hook.boostMul'] : 1.9,
    staminaMax: rules['hook.staminaMax'] != null ? rules['hook.staminaMax'] : 3,
    staminaRegen: rules['hook.staminaRegen'] != null ? rules['hook.staminaRegen'] : 5,
    boostCost: rules['hook.boostCost'] != null ? rules['hook.boostCost'] : 1,
    refreshInterval: num(raw['刷新间隔'], 1.2),
    itemCount: rules['hook.itemCount'] != null ? rules['hook.itemCount'] : 10,
    itemMix: defs,
    itemDefs: defs,
    anchor: HOOK_LAYOUT.anchor,
    maxLen: HOOK_LAYOUT.maxLen,
    field: HOOK_LAYOUT.field,
    source: row.source || null,
    note: raw['说明'] || '',
  };
}

/* ------------------------------ 默认关卡（无规格时） ------------------------------ */
export function defaultMergeLevels(count = 8, R) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const id = i + 1;
    const hp = Math.round(40 * Math.pow(1.31, i));
    const waves = [];
    const chunks = id <= 2 ? 2 : (id <= 6 ? 3 : (id === 7 ? 3 : 4));
    for (let w = 0; w < chunks; w++) {
      waves.push({ at: 6 + w * (9 + id * 0.6), count: 3 + Math.floor(i * 0.6) + w, hp: Math.round(hp * (1 + w * 0.3)), speed: 22 + i, reward: 7 + Math.floor(i / 2) });
    }
    if (id === count) waves.push({ at: 12 + chunks * (9 + id * 0.6), count: 1, hp: Math.round(hp * 4.2), speed: 18, reward: 60, boss: true });
    out.push(mergeLevelFromRow({ id, name: '第 ' + id + ' 关', raw: { 说明: '默认关卡表' }, boss: id === count, startGold: 120 + i * 10, baseHp: 20 }, i, count, R));
  }
  return out;
}
export function defaultHookLevels(count = 6, R) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const id = i + 1;
    out.push(hookLevelFromRow({ id, name: '第 ' + id + ' 关', raw: { 说明: '默认关卡表' } }, i, count, R));
  }
  return out;
}

/* ------------------------------ 主入口 ------------------------------ */
function mergeDefs(levels) {
  const first = levels[0] || {};
  const atk = first.baseAtk || 20, per = first.atkPerTier || 1.6, base = first.baseRange || 230, rb = first.rangeBonus || 0.12;
  const tiers = [];
  for (let t = 1; t <= (first.maxTier || 6); t++) {
    tiers.push({ tier: t, name: '守军 Lv.' + t, atk: Math.round(atk * Math.pow(per, t - 1) * 10) / 10, range: Math.round(base * Math.pow(1 + rb, t - 1)), sell: Math.round((first.placeCost || 20) * (first.sellRefund || 0.5) * t) });
  }
  const enemyGold = {};
  for (const l of levels) for (const w of l.waves || []) enemyGold[w.reward] = (enemyGold[w.reward] || 0) + 1;
  const enemies = Object.keys(enemyGold).map((g, i) => ({ name: '来敌·档 ' + (i + 1), gold: Number(g), hp: Math.round((levels[i] && levels[i].waves && levels[i].waves[0] && levels[i].waves[0].hp) || 50) }));
  return {
    board: { summonCost: first.placeCost || 20, sellRefund: first.sellRefund || 0.5, leakDamage: first.leakDamage || 3 },
    tiers, enemies,
    modifiers: [
      { name: '合成范围成长', perTier: rb * 100 + '%', formula: 'range = base × (1 + 0.12)^(tier-1)' },
      { name: '相邻增益', perStack: (first.adjacentBuff || 0.08) * 100 + '%', maxStacks: first.maxBuffStacks || 3, scope: '上下左右相邻格' },
    ],
  };
}

function hookDefs(levels) {
  const items = new Map();
  for (const l of levels) for (const d of l.itemMix || l.itemDefs || []) {
    const key = d.name;
    if (!items.has(key)) items.set(key, { name: d.name, weight: d.weight, value: d.value, tag: d.weight >= 3 ? '重物' : d.weight <= 1 ? '轻物' : '中物' });
  }
  const first = levels[0] || {};
  return {
    economy: { startCoins: 0, winBase: 0, winPerLevel: 0 },
    items: [...items.values()],
    upgrades: [{ name: '钩爪', base: first.clawSpeed || 760, growth: 1.0, max: 1, desc: '钩速由关卡表指定，回收速度随重量下降' }],
    gestures: [{ name: '下滑加速', cost: first.boostCost != null ? first.boostCost : 1, max: first.staminaMax || 3, regenSec: first.staminaRegen || 5, mul: first.boostMul || 1.9 }],
  };
}

function withChapters(levels) {
  const per = Math.max(1, Math.ceil(levels.length / 4));
  return levels.map((l) => Object.assign({}, l, { chapter: Math.min(4, Math.ceil(l.id / per)) }));
}

export function buildNativeContent({ plan, spec = null, genre }) {
  const g = genre || plan.genre;
  const theme = themeOf(plan);
  const orientation = (spec ? spec.orientation : plan.orientation) || GENRE_META[g].orientation;
  const design = orientation === 'portrait' ? PORTRAIT : LANDSCAPE;
  const title = (spec && spec.title) || plan.title;
  const rows = spec && spec.levels && spec.levels.table ? spec.levels.table : null;
  const R = ruleMap(spec);
  let levels;
  if (rows && rows.length) {
    levels = g === 'hook'
      ? rows.map((r, i) => hookLevelFromRow(r, i, rows.length, R))
      : rows.map((r, i) => mergeLevelFromRow(r, i, rows.length, R));
  } else {
    levels = g === 'hook' ? defaultHookLevels(6, R) : defaultMergeLevels(8, R);
  }
  levels = withChapters(levels);
  const help = helpFor(g, theme, design);
  const defs = g === 'hook' ? hookDefs(levels) : mergeDefs(levels);
  const palette = theme.palette;
  const gid = (spec && spec.gameId) || plan.genre + '-' + (plan.seed >>> 0).toString(36);
  const asciiSlug = /^[a-z0-9][a-z0-9-]{1,63}$/i.test(gid) ? gid.toLowerCase() : (g + '-' + (plan.seed >>> 0).toString(36));
  return {
    slug: asciiSlug,
    gameId: gid,
    genre: g,
    engine: 'cocos',
    runtime: 'cocos-native',
    title,
    subtitle: (spec && spec.subtitle) || plan.subtitle,
    tagline: (spec && spec.tagline) || plan.tagline,
    orientation,
    designResolution: design,
    config: { seed: (spec && spec.seed) || plan.seed, maxLevel: levels.length, fixedStep: 1 / 60 },
    rules: R,
    theme: { id: theme.id, name: theme.name, mood: theme.mood, palette, music: theme.music, vocab: theme.vocab },
    levels,
    chapters: chaptersOf(levels),
    defs,
    help,
    saveDefaults: { v: 1, seenIntro: false },
    assets: {
      sprites: ['unit', 'enemy', 'boss', 'pickup', 'popup'],
      audio: ['bgm', 'hit', 'win', 'lose', 'click'],
      fonts: [],
    },
    controls: controlsFor(g),
  };
}

function chaptersOf(levels) {
  const n = Math.max(1, Math.ceil(levels.length / 4));
  const out = [];
  for (let i = 0; i < n; i++) {
    const ids = levels.slice(i * 4, (i + 1) * 4).map((l) => l.id);
    if (ids.length) out.push({ name: ['起势', '交锋', '逆转', '决战'][i % 4], levels: ids });
  }
  return out;
}

function controlsFor(g) {
  if (g === 'hook') return [
    { action: 'tap', text: '点击画面发射钩爪（再点提前收回）' },
    { action: 'swipe-down', text: '回收时下滑加速（消耗 1 点体力）' },
    { action: 'key-esc', text: 'Esc / P 暂停' },
  ];
  return [
    { action: 'tap', text: '点空格放兵；点两个同级单位合成' },
    { action: 'tap-selected', text: '再点已选中的单位出售（返还 40%）' },
    { action: 'key-esc', text: 'Esc / P 暂停' },
  ];
}

function helpFor(g, theme, design) {
  if (g === 'hook') {
    return {
      goal: '在限时内打捞到足够的价值：点击发射钩爪，重物回收更慢，达标即通关。',
      controls: ['点击：发射 / 提前收回钩爪', '下滑：加速回收（消耗体力，最多 3 点，每 5 秒回 1 点）', 'Esc / P：暂停'],
      tips: ['先抓轻而值钱的贝壳与铜箱滚分', '重物先攒体力再用加速', '时间过半还没达标就优先金像'],
    };
  }
  return {
    goal: '在网格上放兵，把同级单位两两合成：合成后攻击范围提升，并给相邻单位叠加增益。守住山门，清光所有来敌即通关。',
    controls: ['点空格：花费金币放兵', '依次点两个同级单位：合成（等级 +1，范围 +26）', '再点已选中的单位：出售（返还 40%，增益回收）', 'Esc / P：暂停'],
    tips: ['把兵放在靠路径的一排，范围才够得到', '合成会消耗一个单位，但换来范围与邻域增益', '相邻增益最多叠 3 层，卖掉源单位会立刻回收', '第 8 关有 Boss，提前攒高等级单位'],
  };
}
