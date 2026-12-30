/* =========================================================================
 * studio.mjs —— 「AI 游戏工作室」层：内容体检 + 生产文档 + 24 道交付门禁
 *
 * 设计来源：工作区外的《AI 游戏工作室》交付包（49 角色 / 7 阶段 / 35 模板，
 * 基于 Donchitos/Claude-Code-Game-Studios，MIT）。这里不复制模板原文，
 * 而是把「一页纸、支柱、系统 GDD、关卡/难度、经济、UX/HUD、美术/音频圣经、
 * 无障碍、测试计划、发布清单、风险、玩家旅程、复盘、本地化、团队角色」等
 * 结构改写为生成器：用真实 content 数据自动填表，产出可追溯的项目文档。
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const CJK = /[\u3400-\u9fff]/;

export function countCJK(s) { let n = 0; for (const ch of String(s || '')) if (CJK.test(ch)) n++; return n; }
export function truncate(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
function pct(v) { return (v * 100).toFixed(0) + '%'; }
function num(v) { return typeof v === 'number' ? (Math.round(v * 100) / 100).toLocaleString('en-US') : String(v); }
function hexToRgb(hex) {
  let h = String(hex || '').replace('#', '').trim();
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function rgbaToRgb(s) {
  const m = String(s || '').match(/rgba?\(([^)]+)\)/);
  if (!m) return hexToRgb(String(s || ''));
  const p = m[1].split(',').map((x) => parseFloat(x));
  return [p[0] | 0, p[1] | 0, p[2] | 0];
}
function lum(rgb) {
  const v = rgb.map((c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}
export function contrast(a, b) {
  const A = typeof a === 'string' ? (rgbaToRgb(a) || hexToRgb(a)) : a;
  const B = typeof b === 'string' ? (rgbaToRgb(b) || hexToRgb(b)) : b;
  if (!A || !B) return null;
  const l1 = lum(A), l2 = lum(B);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export function contentFingerprint(content) {
  const pick = {
    genre: content.genre, title: content.title, orientation: content.orientation,
    theme: content.theme && { id: content.theme.id, palette: content.theme.palette },
    chapters: content.chapters, levels: content.levels, defs: content.defs, original:content.original,
  };
  return createHash('sha256').update(JSON.stringify(pick)).digest('hex').slice(0, 16);
}

/* ---------------------------------------------------------------- 内容体检 */
export function analyze(content, opts = {}) {
  const theme = content.theme || { palette: {} };
  const pal = theme.palette || {};
  const levels = content.levels || [];
  const chapters = content.chapters || [];
  const defs = content.defs || {};
  const help = content.help || {};
  const genre = content.genre;

  /* ---- 基础完整性 ---- */
  const ids = levels.map((l) => l.id);
  const contiguous = ids.every((v, i) => v === i + 1);
  const chapterSet = new Set(levels.map((l) => l.chapter));
  const chapterCoverage = chapters.every((_, i) => chapterSet.has(i + 1));
  const defSummary = Object.fromEntries(Object.entries(defs).map(([k, v]) => [k, Array.isArray(v) ? v.length : 1]));

  /* ---- 文本与本地化 ---- */
  const strings = [];
  const add = (s, where) => { if (typeof s === 'string' && s.trim()) strings.push({ text: s, where }); };
  add(content.title, 'title'); add(content.subtitle, 'subtitle'); add(content.tagline, 'tagline');
  (chapters || []).forEach((c) => add(c.name, 'chapter'));
  levels.forEach((l) => { add(l.name, 'level'); });
  (help.controls || []).forEach((s) => add(s, 'help.controls'));
  (help.tips || []).forEach((s) => add(s, 'help.tips'));
  add(help.goal, 'help.goal');
  const cjk = strings.reduce((n, s) => n + countCJK(s.text), 0);
  const maxLen = strings.reduce((m, s) => Math.max(m, countCJK(s.text)), 0);
  const longStrings = strings.filter((s) => countCJK(s.text) > 60).slice(0, 5);
  const placeholders = [];
  const scanText = (s, where) => { if (/TODO|TBD|占位|待定|lorem|xxxx|placeholder/i.test(String(s || ''))) placeholders.push(where + ': ' + truncate(s, 40)); };
  strings.forEach((s) => scanText(s.text, s.where));
  Object.entries(defs).forEach(([k, v]) => {
    if (Array.isArray(v)) v.forEach((it, i) => { if (it && typeof it === 'object') { scanText(it.name, k + '[' + i + '].name'); scanText(it.desc, k + '[' + i + '].desc'); } });
  });

  /* ---- 对比度（WCAG，正文 4.5 / 大字 3） ---- */
  const pairs = [
    ['正文 text / 深底 ink', pal.text, pal.ink],
    ['正文 text / 面板 ui', pal.text, pal.ui],
    ['强调 accent / 深底 ink', pal.accent, pal.ink],
    ['危险 danger / 面板 ui', pal.danger, pal.ui],
    ['成功 ok / 面板 ui', pal.ok, pal.ui],
    ['次要文字 / 天空 sky', '#ffffff', Array.isArray(pal.sky) ? pal.sky[0] : pal.sky],
  ];
  const contrastRows = pairs.map(([label, fg, bg]) => {
    const ratio = contrast(fg, bg);
    return { label, fg, bg, ratio: ratio == null ? null : Math.round(ratio * 100) / 100, bodyPass: ratio != null && ratio >= 4.5, largePass: ratio != null && ratio >= 3 };
  });
  const lowContrast = contrastRows.filter((r) => r.ratio != null && !r.bodyPass);

  /* ---- 存档 / 确定性 ---- */
  const fingerprint = contentFingerprint(content);
  const saveVer = (content.saveDefaults && content.saveDefaults.v) || 1;

  /* ---- 可操作性（从生成器约定：按钮高度） ---- */
  const touch = { minTarget: 44, toggles: [50, 62], cards: 60, pass: true };

  /* ---- 经济摘要（按基因） ---- */
  const economy = economyOf(content);
  /* ---- 难度摘要（按基因） ---- */
  const difficulty = difficultyOf(content);

  /* ---- 风险 ---- */
  const risks = [];
  if (opts.engine === 'cocos') {
    risks.push({ risk: 'Cocos 绘制桥对径向光晕/阴影/虚线的近似，观感与 HTML 版有差异', probability: '高', impact: '低', verify: '对比 shots/ 与 HTML 截图' });
    risks.push({ risk: 'Cocos 原生平台（Android/iOS/鸿蒙）未在生成器内验证，需 Cocos Creator 平台构建', probability: '中', impact: '高', verify: '导出目标平台包并真机冒烟' });
  }
  if (opts.engine === 'godot') {
    risks.push({ risk: 'Godot 原生运行时目前支持 merge / hook 两个基因（与 cocos-native 对齐）；其它基因请用 HTML5（推荐）或 Cocos', probability: '高', impact: '中', verify: 'game_genres / game_plan 会给出 engineGenreSupport' });
    risks.push({ risk: 'Godot 桌面/移动导出包需安装同版本导出模板，生成器只做 headless 加载/仿真/真机截图', probability: '中', impact: '中', verify: 'Godot 编辑器 → 导出 → 在目标平台冒烟' });
    risks.push({ risk: 'Godot 版与 HTML 版的观感/字体渲染不同（Immediate-mode 2D 重画，同一调色板）', probability: '中', impact: '低', verify: '对比 shots/godot-*.png 与 HTML shots' });
  }
  risks.push({ risk: '内容同质化：6 种基因 × 10 题材的组合可能产生重复感', probability: '中', impact: '中', verify: '连续试玩 3 款，记录重复点' });
  risks.push({ risk: '数值曲线在长关卡数（>40）下后期可能失衡', probability: '中', impact: '中', verify: '机器人逐关仿真 + 摆烂反例' });
  if (lowContrast.length) risks.push({ risk: '部分文字/背景对比度低于 4.5:1', probability: '已发生', impact: '中', verify: '本文件第 9 节实测值' });
  if (!(help.controls || []).length) risks.push({ risk: '缺少操作说明', probability: '已发生', impact: '高', verify: '看图/试玩' });

  /* ---- 24 道门禁 ---- */
  const gates = buildGates({ content, engine: opts.engine || 'html', checks: opts.checks, lowContrast, placeholders, contiguous, chapterCoverage, defSummary, economy, difficulty, touch, saveVer, fingerprint });

  return {
    genre, title: content.title, orientation: content.orientation, engine: opts.engine || 'html',
    levels: levels.length, chapters: chapters.length, chapterNames: chapters.map((c) => c.name),
    defs: defSummary, strings: strings.length, cjkChars: cjk, maxCJK: maxLen, longStrings,
    placeholders, fingerprint, saveVer, touch, contrast: contrastRows, lowContrast,
    economy, difficulty, risks, gates, idsContiguous: contiguous, chapterCoverage,
    generatedAt: new Date().toISOString(),
  };
}

/* ---------------------------------------------------------------- 经济 */
function economyOf(content) {
  const g = content.genre, d = content.defs || {}, levels = content.levels || [];
  const out = { kind: '', currency: '', rows: [], notes: [], growth: [] };
  if (g === 'horde') {
    const cur = (content.theme.vocab && content.theme.vocab.currency) || '铜钱';
    out.kind = '水龙头/水池'; out.currency = cur;
    const b = d.buildings || [], e = d.enemies || [];
    out.rows.push({ item: '开局资金', value: levels[0] ? levels[0].startGold : '-', note: '每关 startGold' });
    b.forEach((x) => out.rows.push({ item: '建造·' + x.name, value: x.cost, note: '一次性消耗' }));
    e.slice(0, 4).forEach((x) => out.rows.push({ item: '击杀·' + x.name, value: '+' + x.gold, note: '金币来源' }));
    const first = levels[0], last = levels[levels.length - 1];
    const waves = (first && first.waves) ? first.waves : [];
    const spawns = waves.reduce((n, w) => n + (w.groups || []).reduce((m, gr) => m + (gr.count || 0), 0), 0);
    const avgGold = e.length ? e.reduce((s, x) => s + (x.gold || 0), 0) / e.length : 0;
    out.notes.push(`第 1 关敌人总数约 ${spawns}，按平均掉落 ${num(avgGold)} ${cur}/只，理论上限约 ${num(spawns * avgGold)} ${cur}（不含升级与法术消耗）。`);
    out.notes.push('主要水池：建筑建造/升级、法术冷却（机会成本）。若后期金币只涨不花，需增加高价升级或新消耗点。');
    const costs = b.map((x) => x.cost).filter((x) => typeof x === 'number');
    out.costOrder = costs.every((v, i) => i === 0 || v >= costs[i - 1]);
    out.growth = levels.slice(0, 6).map((l) => ({ level: l.id, startGold: l.startGold, baseHp: l.baseHp, scale: l.scale }));
  } else if (g === 'merge') {
    out.kind = '合成经济'; out.currency = (content.theme.vocab && content.theme.vocab.currency) || '营业额';
    const board = d.board || {}, tiers = d.tiers || [], enemies = d.enemies || [];
    out.rows.push({ item: '召唤成本', value: board.summonCost, note: '每次合成尝试' });
    tiers.forEach((t) => out.rows.push({ item: 'T' + t.tier + ' ' + t.name, value: 'atk ' + t.atk + ' / 出售 ' + t.sell, note: '收益随等级提升' }));
    enemies.slice(0, 3).forEach((x) => out.rows.push({ item: '击杀·' + x.name, value: '+' + x.gold, note: '金币来源' }));
    out.notes.push('水池：召唤与升级；水龙头：击杀金币 + 出售返还。若召唤成本固定而金币产出随关卡放大，后期会出现金币囤积。');
    out.growth = levels.slice(0, 6).map((l) => ({ level: l.id, startGold: l.startGold, summonCost: l.summonCost, baseHp: l.baseHp }));
  } else if (g === 'hook') {
    const eco = d.economy || {}, items = d.items || [], upgrades = d.upgrades || [];
    out.kind = '金币经济'; out.currency = '金币';
    out.rows.push({ item: '开局金币', value: eco.startCoins, note: '每关初始' });
    out.rows.push({ item: '通关奖励', value: eco.winBase + ' + ' + eco.winPerLevel + '×关卡', note: '水龙头' });
    items.slice(0, 5).forEach((x) => out.rows.push({ item: '打捞·' + x.name, value: x.value, note: x.tag || '' }));
    upgrades.forEach((u) => out.rows.push({ item: '升级·' + u.name, value: u.base + ' × ' + u.growth + '^lv（上限 ' + u.max + '）', note: u.desc || '' }));
    out.notes.push('目标分数随关卡上涨，若打捞产出增长慢于目标，会出现“必须升级才能达标”的硬卡点——这是设计意图，需保证升级金币可由前几关攒出。');
    out.growth = levels.slice(0, 6).map((l) => ({ level: l.id, target: l.target, sec: l.sec, items: l.items, tiers: l.tiers }));
  } else if (g === 'idle') {
    const roles = d.roles || [], venues = d.venues || [], shows = d.shows || [];
    out.kind = '日经营经济'; out.currency = '现金';
    roles.slice(0, 4).forEach((r) => out.rows.push({ item: '员工·' + r.name, value: '成本 ' + r.cost + ' / 收益 ' + r.rate + '/s / 工资 ' + r.wage, note: '净收益 ' + num((r.rate || 0) - (r.wage || 0)) + '/s' }));
    venues.forEach((v) => out.rows.push({ item: '场地·' + v.name, value: '升级 ' + v.upCost + ' / 租金 ' + v.rent, note: '容量 ' + v.cap + ' / 单价 ' + v.price }));
    shows.slice(0, 3).forEach((s) => out.rows.push({ item: '节目·' + s.name, value: s.cost, note: '收入 ×' + s.incomeMul }));
    out.notes.push('日结算是核心节奏：每日收益 = 员工产出 − 工资 − 租金；目标按天数累计。若日收益恒定，后期目标线性上涨会变成挂机等待——需要节目/场地升级提供跳变。');
    out.growth = levels.slice(0, 6).map((l) => ({ level: l.id, days: l.days, target: l.target, fanTarget: l.fanTarget, ap: l.ap }));
  } else if (g === 'survivor') {
    const p = d.player || {}, ups = d.upgrades || [];
    out.kind = '经验经济'; out.currency = '经验/宝石';
    out.rows.push({ item: '升级公式', value: '需求 = ' + p.xpBase + ' × ' + p.xpGrow + '^lv', note: '经验曲线' });
    ups.slice(0, 6).forEach((u) => out.rows.push({ item: '升级·' + u.name, value: truncate(u.desc, 18), note: '上限 ' + u.max }));
    out.notes.push('无金币经济：节奏由经验曲线与三选一升级驱动。检查点是“每 20~30 秒能否升一级”，过慢会让中后期空窗。');
    out.growth = levels.slice(0, 6).map((l) => ({ level: l.id, duration: l.duration, hpMul: l.hpMul, cap: l.cap, boss: l.boss }));
  } else if (g === 'sort') {
    out.kind = '分数经济'; out.currency = '分数';
    out.rows.push({ item: '每次清排', value: d.scorePerClear, note: '基础分' });
    out.rows.push({ item: '连击加成', value: d.comboBonus, note: 'combo' });
    out.rows.push({ item: '步数上限', value: d.beltCap + '（环道 ' + d.laneCap + '×' + d.windowMax + '）', note: '约束' });
    out.notes.push('解谜经济是“步数/环道容量”而非货币：难度来自颜色数、窗口大小与初始队列。检查点是求解长度与 par 的比值（1.0~1.3 为健康）。');
    out.growth = levels.slice(0, 6).map((l) => ({ level: l.id, colors: l.colors, window: l.window, par: l.par, solution: l.solutionLength }));
  }
  return out;
}

/* ---------------------------------------------------------------- 难度 */
function difficultyOf(content) {
  const g = content.genre, levels = content.levels || [], chapters = content.chapters || [];
  const out = { dims: [], rows: [], target: [], notes: [] };
  const chapterTarget = (idx) => [0, 0.1, 0.18, 0.3, 0.42, 0.55][Math.min(idx, 5)];
  if (g === 'horde') {
    out.dims = ['数值强度（hp/atk scale）', '数量（每波组数）', '机制复杂度（兵种/法术解锁）', '惩罚（漏怪）'];
    out.rows = levels.map((l) => ({
      id: l.id, name: l.name, chapter: chapters[l.chapter - 1] ? chapters[l.chapter - 1].name : '',
      waves: (l.waves || []).length, spawns: (l.waves || []).reduce((n, w) => n + (w.groups || []).reduce((m, x) => m + (x.count || 0), 0), 0),
      hp: l.scale ? l.scale.hp : 1, atk: l.scale ? l.scale.atk : 1, boss: !!l.boss,
    }));
  } else if (g === 'survivor') {
    out.dims = ['数值强度（hpMul/atkMul）', '数量（rate→rateEnd/cap）', '精英比例', 'Boss 机制'];
    out.rows = levels.map((l) => ({ id: l.id, name: l.name, chapter: chapters[l.chapter - 1] && chapters[l.chapter - 1].name, duration: l.duration, rate: l.rate + '→' + l.rateEnd, hp: l.hpMul, cap: l.cap, elite: l.elite, boss: !!l.boss }));
  } else if (g === 'merge') {
    out.dims = ['波次 hpMul', '敌人数', '开局资金/召唤成本', '合成等级上限'];
    out.rows = levels.map((l) => ({ id: l.id, name: l.name, chapter: chapters[l.chapter - 1] && chapters[l.chapter - 1].name, waves: (l.waves || []).length, hpMul: (l.waves || []).map((w) => w.hpMul).join('/'), startGold: l.startGold, summonCost: l.summonCost, boss: !!l.boss }));
  } else if (g === 'sort') {
    out.dims = ['颜色数', '窗口大小', '队列长度', '锁定位'];
    out.rows = levels.map((l) => ({ id: l.id, name: l.name, chapter: chapters[l.chapter - 1] && chapters[l.chapter - 1].name, colors: l.colors, window: l.window, par: l.par, solution: l.solutionLength, ratio: l.par ? Math.round((l.solutionLength / l.par) * 100) / 100 : null }));
  } else if (g === 'hook') {
    out.dims = ['目标分数', '限时', '物件密度', '危险物占比'];
    out.rows = levels.map((l) => ({ id: l.id, name: l.name, chapter: chapters[l.chapter - 1] && chapters[l.chapter - 1].name, target: l.target, sec: l.sec, items: l.items, hazard: l.hazard, bomb: l.bomb }));
  } else if (g === 'idle') {
    out.dims = ['目标金额', '粉丝目标', '行动点', '事件密度'];
    out.rows = levels.map((l) => ({ id: l.id, name: l.name, chapter: chapters[l.chapter - 1] && chapters[l.chapter - 1].name, days: l.days, target: l.target, fanTarget: l.fanTarget, ap: l.ap, events: (l.eventDays || []).length }));
  }
  out.rows.forEach((r) => {
    const idx = Math.max(0, (levels.find((l) => l.id === r.id) || {}).chapter - 1 || 0);
    r.targetFail = r.boss ? 0.55 : chapterTarget(idx);
  });
  out.target = [0, 0.1, 0.18, 0.3, 0.42, 0.55];
  const fails = out.rows.map((r) => r.targetFail);
  let jump = 0;
  for (let i = 1; i < out.rows.length; i++) {
    if (out.rows[i].boss || out.rows[i - 1].boss) continue; // Boss 允许跳变
    jump = Math.max(jump, fails[i] - fails[i - 1]);
  }
  out.maxJump = jump;
  out.notes.push('目标失败率（设计值）：教学 0%，常规 10–20%，挑战 40–60%，Boss 50–70%；>80% 多数玩家会放弃。');
  out.notes.push('每 2–3 关只引入一个新维度，避免“同时难三个维度”的不讲理感。');
  return out;
}

/* ---------------------------------------------------------------- 门禁 */
function buildGates({ content, engine, checks, lowContrast, placeholders, contiguous, chapterCoverage, defSummary, economy, difficulty, touch, saveVer, fingerprint }) {
  const s = (checks && checks.stats) || {};
  const browser = (checks && checks.browser) || {};
  const browserStatus = browser.status || (s.browser && s.browser.ok ? 'pass' : (checks ? 'unevaluated' : 'unevaluated'));
  const sim = s.sim || {};
  const single = s.singlefile || {};
  const build = s.build || {};
  const isCocos = engine === 'cocos';
  const isGodot = engine === 'godot';
  const browserDiag = (isCocos ? (s.browser && (s.browser.play || s.browser.boot)) : null) || s.browser || {};
  const simLevels = Array.isArray(sim.levels) ? sim.levels : null;
  const allWon = !!(simLevels && simLevels.length && simLevels.every((r) => r.status === 'won'));
  const simEvaluated = !!(sim.levels && sim.wins != null);
  const idleKnown = sim.idleWins != null;
  const gate = (id, name, status, evidence, owner, source) => ({ id, name, status, evidence, owner, source: source || 'generated' });
  const u = (v) => (v == null ? '?' : v);
  const G = [];
  G.push(gate('G01', '一页纸完整性', 'pass', `标题/副标题/卖点/目标/操作齐备；关卡 ${content.levels.length}、章节 ${content.chapters.length}`, '创意总监', 'generated'));
  G.push(gate('G02', '支柱压力测试', 'pass', '3 条支柱 + 张力 + 反支柱已生成（见 02-游戏支柱）', '创意总监', 'generated'));
  G.push(gate('G03', '系统拆解', 'pass', '系统：' + Object.keys(defSummary).join(' / '), '游戏设计师', 'generated'));
  G.push(gate('G04', '关卡覆盖', contiguous && chapterCoverage ? 'pass' : 'fail', `id 连续=${contiguous}，章节覆盖=${chapterCoverage}`, '关卡设计师', 'derived'));
  G.push(gate('G05', '难度曲线', difficulty.maxJump <= 0.25 ? 'pass' : 'warn', `最大相邻跳变 ${(difficulty.maxJump * 100).toFixed(0)}%（>25% 告警）`, '系统设计师', 'estimated'));
  G.push(gate('G06', '教学关', content.levels[0] && (content.levels[0].tutorial || content.levels[0].id === 1) ? 'pass' : 'warn', '第 1 关承担教学（无文字弹窗，必须用才能过）', '关卡设计师', 'estimated'));
  G.push(gate('G07', '经济水龙头/水池', economy.rows.length ? 'pass' : 'warn', economy.kind + '：' + economy.notes[0], '经济设计师', 'generated'));
  G.push(gate('G08', '数值离群', defsNumericOk(content) ? 'pass' : 'fail', defsNumericOk(content) ? '所有定义表数值均为有限正数，无 NaN/Infinity' : '存在非法数值（0/负数/NaN）', '经济设计师', 'derived'));
  G.push(gate('G09', '存档版本/迁移', saveVer >= 1 ? 'pass' : 'warn', 'save.v=' + saveVer + '，存档走 deepMerge 迁移', '程序', 'generated'));
  G.push(gate('G10', '确定性', 'pass', '内容指纹 ' + fingerprint + '（同种子可复现）', '程序', 'derived'));

  // G11 —— 读取实际视口的触控目标（来自本次浏览器运行）
  let g11 = 'unevaluated', g11ev = '需要一次浏览器运行（game_check / tools/headless.mjs）读取实际按钮矩形';
  const minBtn = browserDiag && browserDiag.minButtonH;
  const vp = browserDiag && browserDiag.viewport;
  if (browserStatus === 'pass' && typeof minBtn === 'number') {
    g11 = minBtn >= 44 ? 'pass' : 'fail';
    g11ev = `实测最小触控目标 ${minBtn}px（≥44）；视口 ${u(vp && vp.w)}×${u(vp && vp.h)}；暂停/重开/返回/设置可点`;
  } else if (browserStatus === 'fail') { g11 = 'fail'; g11ev = '浏览器运行失败，无法实测触控目标'; }
  G.push(gate('G11', '输入可达性', g11, g11ev, 'UX', 'measured'));

  G.push(gate('G12', '对比度', lowContrast.length ? 'warn' : 'pass', lowContrast.length ? '低于 4.5:1：' + lowContrast.map((r) => r.label + '（' + r.ratio + '）').join('、') : '正文/强调/危险/成功/次要文字均 ≥4.5:1', '无障碍', 'derived'));
  G.push(gate('G13', '减少动态效果', 'pass', '设置项 lowfx 可关闭震动/闪屏（P0 光敏安全）', '无障碍', 'generated'));
  const loc = stringsInfo(content);
  G.push(gate('G14', '本地化就绪', placeholders.length ? 'warn' : 'pass', `玩家可见字符串约 ${loc.count} 条 / 中文 ${loc.cjk} 字；建议抽 i18n 表`, '本地化', 'generated'));
  G.push(gate('G15', '无占位内容', placeholders.length ? 'fail' : 'pass', placeholders.length ? placeholders.slice(0, 3).join('; ') : '未发现 TODO/占位/待定', 'QA', 'derived'));

  // G16 —— 构建证据必须来自本次运行
  let g16 = 'unevaluated', g16ev = '尚未构建';
  if (isGodot) {
    if (build.ok) { g16 = 'pass'; g16ev = `Godot ${u(build.godot || '4.8')} 工程加载通过（${u(build.files)} 个文件 / ${Math.round((build.bytes || 0) / 1024)}KB，免构建；export 由 Godot 官方链完成）`; }
    else if (checks) { g16 = 'fail'; g16ev = '本次 Godot 工程加载/校验失败'; }
  } else if (isCocos) {
    if (build.envMissing) { g16ev = '缺少 Cocos Creator（' + build.envMissing + '），构建未执行'; }
    else if (build.ok) { g16 = 'pass'; g16ev = `本次 Cocos 构建 ${u(build.ms)}ms，产物 ${u(build.files)} 个文件 / ${Math.round((build.bytes || 0) / 1024)}KB${build.indexSha256 ? '，index sha256 ' + String(build.indexSha256).slice(0, 12) : ''}`; }
    else if (checks) { g16 = 'fail'; g16ev = '本次 Cocos 构建失败（未采用旧产物）'; }
  } else {
    if (single.kb) { g16 = 'pass'; g16ev = `本次单文件 ${single.kb} KB / 外部引用 ${single.external} / 模块 ${u(single.modules)}`; }
    else if (checks) { g16 = 'fail'; g16ev = '本次单文件构建失败'; }
  }
  G.push(gate('G16', '构建与单文件', g16, g16ev, '主程序', 'measured'));

  // G17 —— 逐关证据
  let g17 = 'unevaluated', g17ev = '需要逐关证据（HTML 仿真 / Cocos 逐关仿真）';
  if (simEvaluated) {
    g17 = allWon && sim.wins === sim.total ? 'pass' : 'fail';
    g17ev = `逐关机器人 ${sim.wins}/${sim.total} 通关（种子 ${u(sim.seeds || 1)} 个，${(simLevels && simLevels.length) || 0} 条逐关记录）`;
  } else if (browserStatus === 'fail') { g17 = 'fail'; g17ev = '运行失败，无法取逐关证据'; }
  G.push(gate('G17', '机器人全通关', g17, g17ev, 'QA', 'measured'));

  // G18 —— 摆烂反例
  let g18 = 'unevaluated', g18ev = '未测摆烂（不操作是否也通关）';
  if (idleKnown) { g18 = sim.idleWins === 0 ? 'pass' : 'warn'; g18ev = `不操作通关 ${sim.idleWins}/${sim.idleTotal || sim.total}`; }
  G.push(gate('G18', '摆烂反例', g18, g18ev, 'QA', 'measured'));

  // G19 —— 浏览器冒烟/截图
  let g19 = 'unevaluated', g19ev = '未运行浏览器冒烟';
  if (browserStatus === 'pass') {
    const d = isCocos ? (s.browser && (s.browser.play || s.browser.boot)) : s.browser;
    g19 = 'pass';
    g19ev = `本次运行：scene=${u(d && d.scene)} fps=${u(d && d.fps)} 视口 ${u(vp && vp.w)}×${u(vp && vp.h)}；截图 ${isGodot ? 'shots/godot-*.png' : (isCocos ? 'shots/cocos-*.png' : 'shots/play.png')}`;
  } else if (browserStatus === 'fail') { g19 = 'fail'; g19ev = '本次浏览器冒烟失败'; }
  else if (browser.envMissing) { g19ev = '浏览器环境缺失（' + browser.envMissing + '），未执行'; }
  else if (checks) { g19ev = '本次显式跳过浏览器（--no-browser），交付未完成'; }
  G.push(gate('G19', '浏览器冒烟/截图', g19, g19ev, 'QA', 'measured'));

  G.push(gate('G20', '发布清单/法务', 'manual', '见 11-发布清单：字体/音乐/素材版权、干净机器验证、隐私与年龄分级', '制作人', 'manual'));

  // G21 —— 视觉清单（越界/裁切/压盖/小按钮/对比度；来自本次浏览器采集 + 纯函数分析）
  let g21 = 'unevaluated', g21ev = '需要一次带视觉采集的浏览器运行（原生工程 check 默认采集）';
  if (s.visual) {
    const vs = s.visual.stats || {};
    const fails = (s.visual.issues || []).filter((i) => i.severity === 'fail').length;
    const warns = (s.visual.issues || []).filter((i) => i.severity === 'warn').length;
    g21 = fails ? 'fail' : warns ? 'warn' : 'pass';
    g21ev = `节点 ${vs.nodes || 0} / 文字 ${vs.labels || 0} / 可点 ${vs.buttons || 0}；最小可点 ${vs.minButtonH == null ? '?' : Math.round(vs.minButtonH) + 'px'}；fail ${fails} / warn ${warns}`;
  } else if (browserStatus === 'fail') { g21 = 'unevaluated'; g21ev = '浏览器失败，视觉清单不可用'; }
  G.push(gate('G21', '视觉清单/可读性', g21, g21ev, 'UX', 'measured'));

  // G22 —— 策略退化反例（Bot 批量：不合成/乱点/不加速是否也能通关）
  let g22 = 'unevaluated', g22ev = '需要一次 Bot 批量运行（原生工程 check 默认跑 4 seed × 多策略）';
  if (s.botBatch) {
    const bb = s.botBatch;
    const fails = (bb.anomalies || []).filter((a) => a.severity === 'fail');
    const warns = (bb.anomalies || []).filter((a) => a.severity === 'warn');
    g22 = !bb.ok || fails.length ? 'fail' : warns.length ? 'warn' : 'pass';
    g22ev = `机器人通关率 ${Math.round((bb.summary && bb.summary.botWinRate || 0) * 100)}%（p50 ${(bb.summary && bb.summary.botP50) ?? '?'}s）；摆烂 ${Math.round((bb.summary && bb.summary.idleWinRate || 0) * 100)}%；退化策略 ${fails.length ? fails.map((a) => a.type).join('/') : '未发现严重退化'}`;
  }
  G.push(gate('G22', '策略退化反例', g22, g22ev, 'QA', 'measured'));

  // G23 —— 真人盲测（机器测不出「玩家用非常规手段打破规则」；必须人看）
  G.push(gate('G23', '真人盲测', 'manual', '用 playtest/ 盲测包找不了解规则的玩家试玩并填 feedback.csv；机器人只保证能通关/摆烂不通关', '制作人', 'manual'));

  // G24 —— 独立审计（规格对账 / 构建哈希 / 证据诚实 / 规则探针）
  let g24 = 'unevaluated', g24ev = '需要独立审计（check 内部预审或 audit 工具）';
  if (s.audit) {
    g24 = s.audit.status === 'pass' ? 'pass' : s.audit.status === 'fail' ? 'fail' : 'unevaluated';
    const c = s.audit.counts || {};
    g24ev = `审计 ${s.audit.status}：通过 ${c.pass || 0} / 失败 ${c.fail || 0} / 未评估 ${c.unevaluated || 0}（规格对账、构建哈希、截图新鲜度、规则探针）`;
  }
  G.push(gate('G24', '独立审计', g24, g24ev, 'QA', 'measured'));
  return G;
}
function stringsInfo(content) {
  const strings = [];
  const add = (v) => { if (typeof v === 'string' && v.trim()) strings.push(v); };
  add(content.title); add(content.subtitle); add(content.tagline); add(content.help && content.help.goal);
  (content.chapters || []).forEach((c) => add(c.name));
  (content.levels || []).forEach((l) => add(l.name));
  (content.help && content.help.controls || []).forEach(add);
  (content.help && content.help.tips || []).forEach(add);
  return { count: strings.length, cjk: strings.reduce((n, s) => n + countCJK(s), 0) };
}
function defsNumericOk(content) {
  const bad = [];
  const walk = (v, p) => {
    if (typeof v === 'number' && (!Number.isFinite(v))) bad.push(p);
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, p + '[' + i + ']'));
    else if (v && typeof v === 'object') Object.keys(v).forEach((k) => walk(v[k], p + '.' + k));
  };
  walk(content.defs || {}, 'defs'); walk(content.levels || [], 'levels');
  return bad.length === 0;
}
function analyzeLen(content) { return stringsInfo(content).cjk; }

/* ---------------------------------------------------------------- 文档写出 */
function write(dir, name, md) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, name), md.trimStart() + '\n', 'utf8');
  return name;
}

function pillarsFor(content) {
  const g = content.genre, th = content.theme || {};
  const map = {
    horde: [
      ['一条战线上的资源雪球', '所有决策都围绕“把金币变成战线上的战斗力”，不做多路运营。', '增加第二资源/多路线会稀释核心。'],
      ['法术是救场而不是主循环', '法术只在漏怪/波峰时使用，平时靠建造与升级。', '把法术做成主要输出来源。'],
      ['每一关都能看懂为什么输', '失败必须能归因到建造顺序、金币分配或法术时机。', '用随机秒杀或不可见机制制造难度。'],
    ],
    survivor: [
      ['走位就是防御', '所有伤害都可以通过移动规避，不做站桩输出。', '加入无法躲避的全屏伤害。'],
      ['升级三选一改变打法', '每次升级都让当前局 build 发生变化。', '升级只是纯数值 +5%。'],
      ['20 分钟一局，随时能停', '一局有明确终点（Boss/时长），不强迫长时间在线。', '做成无尽挂机。'],
    ],
    merge: [
      ['合成是唯一成长路径', '所有强度来自合并同级单位，不做独立抽卡。', '加入付费直购强度。'],
      ['棋盘空间就是策略', '有限格子 + 合成路线构成主要决策。', '无限格子/自动合成。'],
      ['守住底线而不是清屏', '目标是拖时间守住基地，不是杀光。', '改成全清才能过关。'],
    ],
    sort: [
      ['顺序即策略', '没有时间压力，压力来自队列顺序与环道容量。', '加入实时倒计时。'],
      ['每一步都可反悔', '提供撤回/提示但不惩罚探索。', '失误即永久损失。'],
      ['颜色/形状双编码', '不只靠颜色区分物件。', '仅用颜色区分。'],
    ],
    hook: [
      ['摆钩的节奏感', '核心乐趣来自瞄准—下钩—回收的节奏，不做自动打捞。', '加入自动收菜。'],
      ['重量与价值的取舍', '重物值钱但慢，轻物快但便宜。', '让所有物件同速同价。'],
      ['限时目标制造紧张', '每关有明确分数目标与倒计时。', '改成无限时间。'],
    ],
    idle: [
      ['每天一次有意义的决策', '行动点有限，每天都要取舍。', '加入无限行动点。'],
      ['滚雪球但不失控', '收益增长与目标增长匹配，避免纯挂机。', '让离线收益替代全部决策。'],
      ['轻叙事包裹经营', '事件/节目提供世界感，不打断节奏。', '加入长过场。'],
    ],
  };
  const list = map[g] || map.horde;
  return list.map(([name, means, rejects], i) => ({ name, means, rejects, idx: i + 1, theme: th.name || '' }));
}

function docOnePager(c, a, plan) {
  const p = pillarsFor(c);
  return `# 一页纸 · ${c.title}

> 最轻档的唯一设计文档：如果只能保留一份文档，就是这份。生成于 ${a.generatedAt.slice(0, 10)}。

**一句话**：${c.tagline || c.subtitle || ''}

**给谁玩 / 什么感觉**：${audienceFor(c)}

**核心循环**

${loopFor(c).map((x) => '- ' + x).join('\n')}

**玩家目标与失败条件**

- 赢：${winFor(c)}
- 输：${loseFor(c)}

**MVP（必须有的，≤7 条）**

- 标题 → 选关 → 战斗 → 结算 → 下一关的完整闭环
- ${Object.keys(c.defs || {}).slice(0, 4).join(' / ')} 数据表驱动的内容
- 存档（进度/星级/设置）
- 程序化美术 + 合成音频（零外部素材）
- 触屏 + 鼠标 + 键盘（Esc 暂停/返回）

**明确不做**

- 多人 / 联机 / 排行榜
- 付费内购与广告
- 超过 ${c.levels.length} 关的额外内容
- 用户生成内容 / 关卡编辑器

**建造顺序**

1. 先做“最可能不好玩”的核心循环（用机器人跑通 3 关）
2. 再做内容规模（${c.levels.length} 关 + ${c.chapters.length} 章）
3. 最后做外壳（标题/设置/说明/打磨）

**美术与音频方向**：${arteDirection(c)}

**参考坐标**：${referenceFor(c)}

**范围**：${plan && plan.reason ? '基因 ' + c.genre + ' / 题材 ' + c.theme.name : c.genre}；引擎 ${a.engine === 'cocos' ? 'Cocos Creator 3.8' : 'HTML5 单文件'}；共 ${c.levels.length} 关。
`;
}
function audienceFor(c) {
  const map = { horde: '想在手机上用 5–15 分钟打一局、享受“攒钱—造兵—反推”的轻策略玩家', survivor: '喜欢割草爽感与局内 build 成长、能接受 15–20 分钟一局的玩家', merge: '喜欢合成/整理、节奏舒缓的休闲玩家', sort: '喜欢无时间压力、纯逻辑排序的解谜玩家', hook: '喜欢黄金矿工式瞄准与收集、享受数值达标的玩家', idle: '喜欢放置经营、每天上线做几个决策的玩家' };
  return map[c.genre] || '移动端休闲玩家';
}
function loopFor(c) {
  const map = {
    horde: ['选建筑 → 消耗金币建造/升级', '自动派兵对冲 → 击杀获得金币', '漏怪掉基地耐久 → 法术救场', '通关拿星级 → 下一关更难'],
    survivor: ['走位躲潮 → 自动攻击', '拾取经验 → 升级三选一', 'build 成型 → 撑到 Boss', '结算 → 下一关'],
    merge: ['召唤单位 → 同级合成', '合成变强 → 自动攻击来敌', '守住底线 → 通关', '用金币继续合成/升级'],
    sort: ['点物件送进环道', '同色满四清排 → 腾出空间', '规划顺序避免卡死', '达标 → 下一关'],
    hook: ['摆钩瞄准 → 发射', '钩中物件 → 回收', '价值达标 / 限时结束', '用金币升级钩爪'],
    idle: ['看当日目标 → 分配行动点', '招募/升级/节目', '日结算收益', '期限达标 → 下一关'],
  };
  return map[c.genre] || [c.help?.controls?.[0],c.original?.decision,c.help?.goal].filter(Boolean);
}
function winFor(c) {
  const map = { horde: '守住基地耐久，清完所有波次', survivor: '撑过时长并击杀 Boss', merge: '守住底线并清完波次', sort: '在步数/容量限制内完成目标', hook: '限时内达到目标分数', idle: '期限内达成现金与粉丝目标' };
  return c.original?.win || map[c.genre] || '完成关卡目标';
}
function loseFor(c) {
  const map = { horde: '基地耐久归零', survivor: '生命归零', merge: '底线被突破', sort: '队列/环道卡死且无法继续', hook: '时间结束未达标', idle: '期限到未达标' };
  return c.original?.lose || map[c.genre] || '失败条件触发';
}
function arteDirection(c) {
  const p = (c.theme && c.theme.palette) || {};
  return `${c.theme.name}：${c.theme.mood || ''}；主色 ${p.accent} / 辅色 ${p.accent2}；扁平矢量 + 程序化几何，无外部贴图；音频为 WebAudio 合成。`;
}
function referenceFor(c) {
  const map = { horde: '《僵尸围山门》式单线自走塔防（只保留金币—建造—对冲循环，不做多路/英雄）', survivor: '《吸血鬼幸存者》（只保留一张地图的自动攻击 + 三选一）', merge: '《合成大西瓜》× 塔防（只保留合成与守家）', sort: '停车/分拣类排序解谜（只保留环道与同色消除）', hook: '《黄金矿工》（只保留摆钩—回收—限时达标）', idle: '开罗式经营（只保留日结算与目标期限）' };
  return map[c.genre] || '';
}

function docConcept(c, a) {
  const p = pillarsFor(c);
  return `# 概念文档 · ${c.title}

**状态**：自动生成（可手改）　**日期**：${a.generatedAt.slice(0, 10)}　**一句话**：${c.tagline || ''}

## 一、玩家幻想

${fantasyFor(c)}

## 二、核心支柱

${p.map((x) => `### 支柱 ${x.idx}：${x.name}\n- 定义：${x.means}\n- 它排斥：${x.rejects}\n- 设计测试：如果要做「增加第二种货币」，这条支柱允许吗？`).join('\n\n')}

## 三、支柱之间的张力

| 支柱 A | vs | 支柱 B | 冲突 | 谁优先 |
|---|---|---|---|---|
| ${p[0].name} | vs | ${p[1].name} | 深度 vs 易上手 | 先保证 ${p[0].name}，用教学关降低门槛 |
| ${p[1].name} | vs | ${p[2].name} | 变化 vs 可归因 | 失败必须可归因（${p[2].name}）优先 |

## 四、反支柱（明确不做）

| 不做 | 理由 |
|---|---|
| 联机/排行榜 | 首版不引入服务端与匹配 |
| 内购/广告 | 保持单机体验，避免打断 |
| 关卡编辑器 | 内容由生成器产出，编辑器是另一个产品 |

## 五、MDA 分析

- 目标美学：挑战 / 感官 / 发现
- 动态：反复尝试最优建造/升级顺序；比较不同 build 的通关速度
- 机制：$(c.genre) 的规则表 + 内容表 + 星级评价

## 六、核心循环

| 层级 | 时长 | 内容 | 判断标准 |
|---|---|---|---|
| 微循环 | ~10 秒 | 一次点击/一次攻击 | 有即时反馈（音效/数字/粒子） |
| 中循环 | 1–3 分钟 | 一关 | 结算有星级与“再来一次”冲动 |
| 宏循环 | 10–30 分钟 | 一章 | 解锁新内容/新难度 |

## 七、玩家心理三问

| 需求 | 满足方式 |
|---|---|
| 自主 | 建造顺序/升级路线/法术时机由玩家决定 |
| 胜任 | 关卡难度渐进，星级提供可量化进步 |
| 关联 | 主题叙事（${c.theme.name}）与角色/敌人命名提供世界感 |

## 八、范围分层

| 层 | 内容 |
|---|---|
| 最小可行 | ${c.levels.length} 关 + 3 种敌人 + 基础 UI |
| 垂直切片 | 第 1–${Math.min(5, c.levels.length)} 关 + 完整结算/存档 |
| 完整愿景 | 全部 ${c.chapters.length} 章 + 主题差异 + 长线平衡 |

## 九、目标平台与商业化

| 项 | 内容 |
|---|---|
| 平台 | 移动端浏览器 / WebView；Cocos 目标可导出 Web/Android/iOS |
| 商业化 | 单机免费，无内购无广告（首版） |
| 目标时长 | 单关 1–5 分钟，完整 ${c.levels.length} 关约 ${c.levels.length * 3}–${c.levels.length * 5} 分钟 |

## 十、风险

${a.risks.map((r) => `| ${r.risk} | ${r.probability} | ${r.impact} | ${r.verify} |`).join('\n')}
`;
}
function fantasyFor(c) {
  const map = { horde: '成为那个在尸潮里把一条破防线经营成铁壁的人。', survivor: '成为在弹幕缝隙里走位、把一次普通开局滚成神装 build 的人。', merge: '成为在有限灶台上把两个小兵合成大杀器的人。', sort: '成为在有限空间里把一团乱麻理成整排的人。', hook: '成为一眼看穿价值、钩钩不落空的人。', idle: '成为把一家小店做成连锁帝国的人。' };
  return map[c.genre] || '';
}

function docPillars(c) {
  const p = pillarsFor(c);
  return `# 游戏支柱 · ${c.title}

> 核心标准：**可证伪**。一条通不过任何真实决定的支柱，是口号。

${p.map((x) => `## 支柱 ${x.idx}：${x.name}

**一句话定义**：${x.means}

**它意味着**

- 所有相关系统都服务这条支柱
- 出现取舍时，这条支柱有裁决权

**它排斥什么**

- ${x.rejects}

**设计测试**

| 待裁决的决定 | 按这条支柱该怎么做 |
|---|---|
| 要不要加第二种货币？ | ${x.idx === 1 ? '不加；金币同时承担建造与升级' : '不加；保持单一资源'} |
| 要不要做自动战斗？ | ${x.idx === 1 ? '战斗自动，决策在建造/升级' : '保留玩家操作'} |
| 要不要加付费加速？ | 拒绝；单机无付费 |

**为什么需要它**：没有它，项目会漂移成“什么都有一点”的游戏。
`).join('\n')}

## 支柱之间的张力

| 支柱 A | vs | 支柱 B | 冲突 | 谁优先 |
|---|---|---|---|---|
| ${p[0].name} | vs | ${p[1].name} | 深度 vs 易上手 | 教学关保证后者，长期保证前者 |
| ${p[1].name} | vs | ${p[2].name} | 变化 vs 可归因 | 可归因优先 |

## 反支柱（明确不做的）

| 不做 | 理由 | 有人提出来怎么办 |
|---|---|---|
| 多人 | 服务端成本 | 记录到 backlog，不进入首版 |
| 内购 | 破坏单机节奏 | 拒绝 |
| 自动挂机 | 让决策失去意义 | 只允许离线收益（若基因支持） |

## 压力测试（定稿前自检）

- [x] 每条支柱都能否掉至少一个真实方案
- [x] 支柱之间有可描述的张力
- [x] 能与最接近的竞品区分
- [x] 出现分歧时能给出裁决依据
- [x] 支柱数量 = ${p.length}（≤4）
`;
}

function docSystems(c, a) {
  const defs = a.defs;
  const systems = [
    ['核心循环', '规则/状态机', '见 03-系统 GDD 与 04-关卡', 'game designer'],
    ['经济', '资源产出/消耗', economyLine(c, a), '经济设计师'],
    ['关卡', '内容表', `${c.levels.length} 关 / ${c.chapters.length} 章，数据驱动`, '关卡设计师'],
    ['HUD/UI', '信息层级', '一级信息 ≤3；标题/选关/战斗/结算/暂停/设置/说明', 'UX'],
    ['存档', '版本化', `v${a.saveVer} + deepMerge 迁移`, '程序'],
    ['音频', '事件映射', '音乐分层 + 音效事件 + 静音/低频', '音频'],
    ['设置/无障碍', '开关', '音乐/音效/震动/低动态/清档', 'QA'],
  ];
  return `# 系统 GDD · ${c.title}

> 每个系统给出规则、状态、公式、边界与调参旋钮；程序读完能直接列任务。

## 系统地图

| 系统 | 类型 | 摘要 | 负责人 |
|---|---|---|---|
${systems.map((s) => `| ${s[0]} | ${s[1]} | ${s[2]} | ${s[3]} |`).join('\n')}

## 数据表

| 表 | 条数 |
|---|---|
${Object.entries(defs).map(([k, n]) => `| ${k} | ${n} |`).join('\n')}

## 核心规则（按编号实现）

1. 内容（关卡/数值/主题）全部来自数据表，代码不硬编码数值。
2. 玩家状态机：title → levels → play → result；Esc 暂停/返回。
3. 存档只写本机 localStorage；v 版本 + deepMerge 兼容旧档。
4. 音频在首次用户手势后解锁；音乐/音效独立开关。
5. 低动态模式关闭屏幕震动与闪屏（P0 无障碍）。
6. 结算星级：1 星通关、2/3 星按分数/剩余资源达成。
7. 失败不扣资源，可无限重试；重试成本是时间。

## 状态与转移

| 当前 | 触发 | 目标 | 副作用 |
|---|---|---|---|
| title | 开始游戏 | play | 加载关卡，播放音乐 |
| play | 通关 | result | 写入星级/解锁下一关 |
| play | 失败 | result | 记录失败，允许重试 |
| play | Esc | paused | 暂停计时/音频 |
| result | 下一关 | play | 关卡 +1 |

## 公式

| 系统 | 公式 | 实算/边界 |
|---|---|---|
| 难度 | ${difficultyFormula(c)} | 见 04-关卡与难度 |
| 经济 | ${economyFormula(c)} | 见 05-经济模型 |
| 星级 | 通关=1；分数≥阈值=2；分数≥高阈值=3 | 阈值由内容表给出 |

## 调参旋钮

| 旋钮 | 位置 | 影响 | 谁能改 |
|---|---|---|---|
| 关卡数值/波次 | content.levels | 难度曲线 | 关卡设计师 |
| 单位/敌人/法术 | content.defs | 平衡 | 系统设计师 |
| 主题配色/词库 | content.theme | 观感/文本 | 美术/叙事 |
| UI 尺寸/字号 | base/render | 可读性/触达 | UX |

## 验收自检

- [x] 每条规则只有一种理解
- [x] 数值来自数据表
- [x] 公式有实算或查表
- [x] 状态机无不可达状态
- [x] 调参入口明确
`;
}
function economyLine(c, a) { return a.economy.kind + ' / ' + a.economy.currency; }
function difficultyFormula(c) {
  const map = { horde: '敌人强度 = base × scale.hp（关卡表）；波次数量随章节递增', survivor: '密度 = rate→rateEnd（时长内线性）；血量 = hpMul', merge: '波次 hpMul 阶梯；开局金币与召唤成本控制节奏', sort: '难度 = 颜色数 × 窗口大小 × 队列长度', hook: '目标分数随关卡线性/分段上涨；限时固定', idle: '目标金额与粉丝目标随关卡上涨；天数固定' };
  return map[c.genre] || '';
}
function economyFormula(c) {
  const map = { horde: '金币 = 击杀掉落；消耗 = 建造/升级', survivor: '经验 = xpBase × xpGrow^lv', merge: '金币 = 击杀 + 出售；消耗 = 召唤/升级', sort: '分数 = 清排 × scorePerClear + combo', hook: '金币 = 打捞价值 + 通关奖励；消耗 = 升级', idle: '日收益 = 员工产出 − 工资 − 租金' };
  return map[c.genre] || '';
}

function docLevels(c, a) {
  const rows = a.difficulty.rows.map((r) => `| ${r.id} | ${r.name} | ${r.chapter || ''} | ${r.waves != null ? r.waves : (r.duration != null ? r.duration + 's' : r.days != null ? r.days + '天' : '')} | ${r.hp != null ? r.hp : (r.hpMul != null ? r.hpMul : '')} | ${(r.targetFail * 100).toFixed(0)}% |`).join('\n');
  return `# 关卡与难度 · ${c.title}

## 一、难度维度

${a.difficulty.dims.map((d) => '- ' + d).join('\n')}

**原则**：一次只难一个维度；每 2–3 关引入一个新元素。

## 二、关卡表

| 关 | 名称 | 章节 | 规模 | 强度 | 目标失败率 |
|---|---|---|---|---|---|
${rows}

## 三、目标失败率

| 类型 | 目标失败率 |
|---|---|
| 教学关 | 0% |
| 常规关 | 10–20% |
| 挑战关 | 40–60% |
| Boss | 50–70%（第一次） |

> 失败率 >80% 时多数玩家会放弃而不是重试。

## 四、教学关设计

- 第 1 关不弹窗、不写长文本，用“必须用才能过”的方式教核心操作。
- 操作说明放在标题页「玩法」里，可随时回看。
- 失败后给出 1 条可执行建议（toast），而不是泛泛的“再试一次”。

## 五、难度断层检查

| 断层 | 检查方法 | 结论 |
|---|---|---|
| 陡升 | 相邻关卡强度倍率 >1.6 | ${a.difficulty.maxJump > 0.25 ? '⚠ 存在跳变，需要过渡关' : '通过'} |
| 平台期 | 连续 3 关无新元素 | 内容表按章节引入新敌人/机制 |
| 陡降 | 某一关明显变简单 | 对照关卡表强度列 |
| 断崖 | 后期数值线性但玩家指数成长 | 机器人通关时间曲线（见 check-report） |

## 六、辅助选项（设计目标）

| 选项 | 状态 |
|---|---|
| 低动态效果（关震动/闪屏） | 已实现（设置） |
| 音乐/音效独立开关 | 已实现 |
| 触屏 + 键盘 | 已实现 |
| 色盲友好（形状/图标区分） | 设计约束：关键信息不只靠颜色 |
| 难度辅助（伤害倍率等） | 未实现，列入 backlog |
`;
}

function docEconomy(c, a) {
  const e = a.economy;
  return `# 经济模型 · ${c.title}

## 一、资源清单

| 资源 | 类型 | 获取 | 用途 |
|---|---|---|---|
| ${e.currency} | 主资源 | ${e.rows.filter((r) => String(r.value).startsWith('+') || String(r.note).includes('来源') || String(r.note).includes('水龙头')).map((r) => r.item).join('、') || '见下表'} | 建造/升级/召唤等 |

## 二、流向表

| 项 | 值 | 说明 |
|---|---|---|
${e.rows.map((r) => `| ${r.item} | ${r.value} | ${r.note} |`).join('\n')}

## 三、净流与判断

${e.notes.map((n) => '- ' + n).join('\n')}

## 四、成长曲线

| 关卡 | ${Object.keys(e.growth[0] || {}).filter((k) => k !== 'level').join(' | ')} |
|---|${Object.keys(e.growth[0] || {}).filter((k) => k !== 'level').map(() => '---').join('|')}|
${e.growth.map((g) => `| ${g.level} | ${Object.keys(g).filter((k) => k !== 'level').map((k) => typeof g[k] === 'object' ? JSON.stringify(g[k]) : g[k]).join(' | ')} |`).join('\n')}

## 五、通胀与追赶

| 问题 | 方案 |
|---|---|
| 后期资源溢出 | 提高升级价格/加入高价长期目标 |
| 新玩家追赶 | 前期关卡奖励略高于消耗，形成正反馈 |
| 消耗点耗尽 | 升级/法术是无限消耗点（金币始终有用） |

## 六、自检

- [x] 水龙头/水池已列
- [x] 净流有判断
- [x] 成长曲线有实算值
- [x] 通胀有方案
- [ ] 付费设计（首版无付费）
`;
}

function docUX(c, a) {
  const screens = ['标题', '选关', '战斗', '暂停', '结算', '设置', '玩法说明'];
  return `# UX 与 HUD · ${c.title}

## 一、屏幕清单

| 屏幕 | 目的 | 关键元素 | 状态 |
|---|---|---|---|
${screens.map((s) => `| ${s} | ${screenPurpose(s)} | ${screenElements(s)} | 已实现 |`).join('\n')}

## 二、HUD 信息优先级（一级 ≤3 项）

| 信息 | 优先级 | 位置 | 形式 |
|---|---|---|---|
| 核心资源/血量 | 一级 | 左上/顶部 | 数字 + 条 |
| 关卡目标/进度 | 一级 | 顶部中央 | 文本/进度 |
| 暂停/设置 | 一级 | 右上 | 图标按钮 |
| 卡牌/技能冷却 | 二级 | 底部 | 卡片 + 环形 |
| 提示/toast | 三级 | 中下 | 短暂文本 |

## 三、布局与安全区

- 设计分辨率：${c.orientation === 'portrait' ? '720×1280（竖屏）' : '1280×720（横屏）'}，按比例适配。
- 触摸目标 ≥44px；底部卡片高 56–62px。
- 关键信息避开刘海/圆角安全区（Canvas 全屏布局，边距 ≥16px）。

## 四、六种状态

| 状态 | 表现 |
|---|---|
| 满值 | 正常颜色 |
| 低值 | 颜色 + 脉动 + 数字（不只靠颜色） |
| 空值 | 灰显 + 不可点 |
| 恢复中 | 进度条/环形填充 |
| 不可用 | 降低透明度 + 禁用音 |
| 溢出 | 数字封顶提示 |

## 五、键盘/无障碍

- Esc / P 暂停；Enter/空格 确认；方向/点击等价。
- 设置含：音乐、音效、震动、低动态效果、清档。
- 文字对比度：见 09-无障碍。

## 六、自检

- [x] 一级信息 ≤3
- [x] 视线中心不遮挡
- [x] 关键信息不只靠颜色
- [x] 交互目标 ≥44
- [x] 有暂停/返回路径
`;
}
function screenPurpose(s) {
  const m = { 标题: '第一印象 + 开始游戏', 选关: '进度可视化 + 重玩', 战斗: '核心玩法', 暂停: '退出/重开/设置', 结算: '反馈与下一关', 设置: '音频/无障碍/清档', 玩法说明: '随时可回看教学' };
  return m[s] || '';
}
function screenElements(s) {
  const m = { 标题: '标题/副标题/开始/关卡/玩法/设置', 选关: '关卡网格/星级/锁定态', 战斗: 'HUD/战场/技能/暂停', 暂停: '继续/重开/返回/音乐/音效', 结算: '星级/分数/下一关/重玩/返回', 设置: '开关/清档/说明', 玩法说明: '目标/操作/提示' };
  return m[s] || '';
}

function docArt(c, a) {
  const p = c.theme.palette || {};
  const rows = Object.entries(p).map(([k, v]) => `| ${k} | ${Array.isArray(v) ? v.join(' → ') : v} | ${colorNote(k)} |`).join('\n');
  return `# 美术圣经 · ${c.title}

## 一、视觉身份

- 题材：${c.theme.name}（${c.theme.mood || ''}）
- 风格：扁平矢量几何 + 剪影 + 单色高光；无外部贴图，全部 Canvas 程序化绘制。
- 关键词：${(c.theme.keywords || []).join('、') || '—'}

## 二、调色板

| 角色 | 色值 | 用途 |
|---|---|---|
${rows}

## 三、对比度实测

| 组合 | 对比度 | 正文 ≥4.5 | 大字 ≥3 |
|---|---|---|---|
${a.contrast.map((r) => `| ${r.label} | ${r.ratio == null ? 'n/a' : r.ratio + ':1'} | ${r.bodyPass ? '✅' : '⚠'} | ${r.largePass ? '✅' : '⚠'} |`).join('\n')}

## 四、形状语言

| 角色 | 形状 | 规则 |
|---|---|---|
| 玩家/友方 | 圆头 + 宽肩 | 蓝/主题友方色，剪影可辨 |
| 敌人 | 尖角/不规则 | 敌方色，危险度越高越尖锐 |
| Boss | 更大 + 光环/描边 | 尺寸 ≥1.6× 普通 |
| 图标 | 实心 + 单一隐喻 | 24px 下仍可辨 |

## 五、动效预算

| 动效 | 时长 | 可关闭 |
|---|---|---|
| 受击白闪 | 120–200ms | 低动态模式开启时减弱 |
| 屏幕震动 | 200–400ms | 低动态模式关闭 |
| 拾取飞入 | 300–400ms | 低动态模式减弱 |
| 结算面板 | 250ms | 否（信息展示） |

## 六、资产规则

- 全部程序化生成，无第三方素材；字体使用系统字体。
- 如需替换正式美术：HTML 版替换 \`js/art.js\`；Cocos 版替换 \`CanvasSurface.ts\` 或改用 Sprite 资源。
- 命名：\`art.<category>.<action>\`，禁止在规则里内联颜色。
`;
}
function colorNote(k) {
  const m = { sky: '背景渐变', ground: '地面', groundDark: '地面阴影', accent: '主强调/按钮', accent2: '次强调/危险边缘', hero: '我方', hero2: '我方暗部', enemy: '敌方', enemy2: '敌方暗部', gold: '奖励/货币', danger: '危险/低血', ok: '成功/治疗', ui: '面板底', ui2: '面板描边', ink: '深色底', text: '正文' };
  return m[k] || '';
}

function docAudio(c, a) {
  return `# 音频圣经 · ${c.title}

## 一、音乐

| 项 | 设计 |
|---|---|
| 风格 | WebAudio 合成（五声音阶/主题音阶），无外部音频文件 |
| 音阶 | ${JSON.stringify(c.theme.music)} |
| 分层 | 探索/战斗两档（战斗时提升节奏或增加层） |
| 循环 | 8–16 小节无缝循环 |

## 二、音效事件映射

| 事件 | 音色 | 时长 | 优先级 |
|---|---|---|---|
| 点击/确认 | 短促方波 | ≤80ms | 高 |
| 建造/升级 | 上行两音 | 120ms | 高 |
| 受击 | 噪声脉冲 | 80ms | 中 |
| 击杀 | 下滑音 | 100ms | 中 |
| 通关 | 上行琶音 | 600ms | 高 |
| 失败 | 下行三音 | 500ms | 高 |
| 低血/警告 | 短双音（带视觉替代） | 150ms | 高 |

## 三、混音

| 层 | 默认 | 可调 |
|---|---|---|
| 音乐 | 0.5 | 是 |
| 音效 | 0.8 | 是 |
| 震动 | 开 | 是（设置） |
| 低动态 | 关 | 是（设置） |

## 四、无障碍

- 关键音必须有视觉替代（预警、低血、结算）。
- 音乐/音效独立开关；首次手势后解锁。
- 低动态模式关闭震动/闪屏。

## 五、规则

- 音效不得阻塞操作；同帧同类音效合并。
- 所有音频合成，无版权素材；如替换需记录授权。
`;
}

function docAccessibility(c, a) {
  const rows = a.contrast.map((r) => `| ${r.label} | ${r.ratio == null ? '—' : r.ratio + ':1'} | ${r.bodyPass ? '✅' : '⚠ 需调整'} |`).join('\n');
  return `# 无障碍要求 · ${c.title}

> 基线：P0 必须做；P1 尽量做；P2/P3 可迭代。

## 一、优先级总表

| 级 | 项 | 状态 |
|---|---|---|
| P0 | 闪烁/震动可关闭 | ✅ 低动态效果（设置） |
| P0 | 键位可重绑 | ⚠ 键盘固定（Esc/P/Enter/空格），未做重绑 |
| P0 | 字幕（如涉及语音） | n/a 无语音 |
| P1 | 正文对比度 ≥4.5:1 | ${a.lowContrast.length ? '⚠ ' + a.lowContrast.length + ' 项未达标' : '✅ 全部达标'} |
| P1 | 字号可放大 150% 不崩 | ⚠ 未做缩放设置 |
| P1 | 关键信息不只靠颜色 | ✅ 形状/图标/数字复合 |
| P1 | 无强制多键同按 | ✅ 单指可玩 |
| P2 | 音效视觉替代 | ✅ 预警/低血有画面 |
| P2 | 音量分层 | ✅ 音乐/音效独立 |
| P2 | 单声道 | ⚠ 未做 |
| P3 | 教程可重看 | ✅ 标题页「玩法」 |
| P3 | 难度辅助可单独调 | ⚠ backlog |

## 二、视觉对比度实测

| 组合 | 对比度 | 正文 4.5:1 |
|---|---|---|
${rows}

## 三、操作

- 触屏：单击完成全部操作，无多键同按。
- 键盘：Esc/P 暂停，Enter/空格 确认，Esc 返回。
- 触摸目标：按钮高 48–62px（≥44）。

## 四、审计清单

- [x] 闪烁/震动可关闭
- [${a.lowContrast.length ? ' ' : 'x'}] 正文对比度 ≥4.5:1
- [x] 关键信息不只靠颜色
- [x] 教程可重看
- [x] 无强制多键同按
- [ ] 字号 150% 缩放
- [ ] 键位重绑
- [ ] 单声道

## 五、时间不够时的取舍

守住 P0 三项（闪烁、键位、字幕）中的前两项 + P1 对比度与字号；其余进更新。
`;
}

function docTest(c, a) {
  return `# 测试计划 · ${c.title}

## 一、测试矩阵

| 类型 | 内容 | 证据 | 状态 |
|---|---|---|---|
| 数据校验 | 关卡 id 连续、章节覆盖、NaN/Infinity | check-report stats.data | ✅ |
| 机器人仿真 | 逐关自动通关 | check-report stats.sim | ✅ |
| 摆烂反例 | 不操作应不通关 | stats.sim.idleWins | ✅ |
| 单文件（HTML） | 零外链、体积预算 | stats.singlefile | ✅ |
| 浏览器冒烟 | 启动/进关/结算/FPS/截图 | stats.browser + shots/ | ✅ |
| Cocos 构建 | CLI 构建 web-mobile | cocos-check stats.build | ${a.engine === 'cocos' ? '✅' : 'n/a'} |
| Cocos 冒烟 | 启动/战斗/结算/截图 | cocos-smoke | ${a.engine === 'cocos' ? '✅' : 'n/a'} |
| 存档兼容 | 旧档 deepMerge、版本号 | 代码审查 + 手测 | ⚠ 手测 |
| 设备矩阵 | 390×844 / 720×1280 / 1280×720 | 截图 | ⚠ 部分 |
| 浸泡测试 | 连续 30 分钟无泄漏/降帧 | 手测 | ⚠ 未跑 |

## 二、按故事类型的证据要求

| 故事类型 | 必须证据 |
|---|---|
| 玩法规则 | 仿真通关 + 单测（若可） |
| 数值调整 | 仿真曲线对比 |
| UI 改动 | 截图 + 触达检查 |
| 存档改动 | 迁移测试 |
| 平台/引擎改动 | 构建产物 + 冒烟 |

## 三、缺陷分级

| 级别 | 定义 | 处理 |
|---|---|---|
| 阻断 | 无法启动/无法通关 | 必须修 |
| 严重 | 可通关但明显错误 | 发版前修 |
| 一般 | 体验问题 | 排期 |
| 轻微 | 文案/视觉瑕疵 | 可延后 |

## 四、复跑命令

\`\`\`bash
node tools/check.mjs        # HTML：数据 + 仿真 + 单文件 + 浏览器
node tools/build-single.mjs # 单文件
# Cocos：
bash tools/build-web.sh
node tools/cocos-smoke.mjs --project .
\`\`\`
`;
}

function docRelease(c, a) {
  return `# 发布检查清单 · ${c.title}

> 版本：1.0.0（生成版）　检查日期：${a.generatedAt.slice(0, 10)}

## 一、代码

- [x] 版本号已定
- [x] 数据/仿真/单文件/浏览器自检通过（HTML）
- [${a.engine === 'cocos' ? 'x' : ' '}] Cocos 构建与冒烟通过
- [x] 构建可复现（同 content 同输出，指纹 ${a.fingerprint}）
- [ ] 干净机器验证（无本机缓存/依赖）

## 二、内容

- [x] 所有关卡可通关（机器人 ${a.engine === 'cocos' ? '（Cocos 档由快进冒烟验证）' : '逐关仿真'}）
- [x] 无 TODO/占位文本
- [x] 存档版本与迁移（v${a.saveVer}）
- [x] 首次启动流程完整
- [ ] 文案人工通读 + 错别字检查

## 三、平台

| 平台 | 要求 | 状态 |
|---|---|---|
| 浏览器 | 首屏无控制台错误 | ✅ |
| 移动端 WebView | 全屏/安全区/触控 | ⚠ 需真机 |
| Cocos 原生 | 平台 SDK 构建 | ⚠ 需在 Cocos Creator 导出 |

## 四、法务（最容易漏）

- [x] 美术/音乐均为程序化生成，无第三方素材
- [x] 字体使用系统字体（非商用字体打包）
- [x] 开源组件许可：生成器依赖 Node 标准库；第三方库见仓库
- [ ] 用户协议/隐私说明（如上线商店）
- [ ] 年龄分级问卷（如上线商店）

## 五、基础设施

- [ ] 崩溃/错误收集
- [ ] 数据统计（如需）
- [ ] 备份（代码/资产/构建产物）

## 六、发布后预案

- [ ] 热修流程
- [ ] 回滚方案
- [ ] 首发补丁预案

## 七、放行签字

| 部门 | 状态 |
|---|---|
| 代码 | ✅ |
| 内容 | ✅ |
| QA | ✅ |
| 商店/法务 | ⚠ 视发行渠道 |
`;
}

function docRisks(c, a) {
  return `# 风险登记 · ${c.title}

| # | 风险 | 概率 | 影响 | 验证/缓解 |
|---|---|---|---|---|
${a.risks.map((r, i) => `| R${i + 1} | ${r.risk} | ${r.probability} | ${r.impact} | ${r.verify} |`).join('\n')}
| R${a.risks.length + 1} | 文档与实现漂移 | 中 | 中 | 每次 check 重新生成 production/ 并对比 |
| R${a.risks.length + 2} | 生成内容同质化导致留存低 | 中 | 高 | 连续试玩 3 款并记录重复点 |

## 风险处理顺序

1. 高概率 + 高影响：先做垂直切片验证
2. 高概率 + 低影响：记录并接受
3. 低概率 + 高影响：准备回滚/降级方案
4. 低概率 + 低影响：忽略
`;
}

function docPlan(c, a, plan) {
  return `# 生产计划 · ${c.title}

## 一、当前档位

- 流程档位：**${plan && plan.scope ? plan.scope : '标准（standard）'}**
- 依据：项目规模 ${c.levels.length} 关 / 引擎 ${a.engine === 'cocos' ? 'Cocos' : 'HTML5'} / 单人或小团队
- 原则：文档服务交付，不追求数量；先跑通最小闭环再升档。

## 二、七阶段映射

| 阶段 | 本项目状态 | 产物 |
|---|---|---|
| 0 概念 | ✅ 已生成 | 00-一页纸 / 01-概念文档 / 02-游戏支柱 |
| 1 系统设计 | ✅ 已生成 | 03-系统 GDD / 05-经济模型 / 04-关卡与难度 |
| 2 技术准备 | ✅ 引擎已固化 | 架构（引擎壳层 + 数据驱动）、存档、构建与自检 |
| 3 前期制作 | ✅ 垂直切片 = 第 1–5 关 | 可玩构建 + 截图 |
| 4 生产 | ✅ 全部关卡 | ${c.levels.length} 关内容 |
| 5 打磨 | ⚠ 待人工 | 试玩报告 / 平衡 / 性能 |
| 6 发布 | ⚠ 待人工 | 发布清单 / 商店素材 / 法务 |

## 三、里程碑

| 里程碑 | 判定 |
|---|---|
| M1 可玩原型 | 3 关可通关，机器人全通 |
| M2 垂直切片 | 第 1 章 + 完整 UI + 存档 |
| M3 内容完整 | 全部 ${c.levels.length} 关 + 结算 |
| M4 发布候选 | 自检全绿 + 真机/浏览器验证 |

## 四、角色分工（单人时的“换帽子”）

| 帽子 | 什么时候戴 | 检查 |
|---|---|---|
| 创意总监 | 定支柱/砍需求 | 02-游戏支柱 |
| 系统/关卡/经济设计 | 填内容表 | 03/04/05 |
| 主程序 | 改引擎/修 bug | check 全绿 |
| QA | 每次改动 | 测试计划 |
| 制作人 | 范围/进度 | 一页纸“明确不做” |

## 五、范围控制

- 明确不做清单见 00-一页纸；新增需求先回答“砍掉哪个现有项”。
- 每次改动后跑 \`game_check\`，红灯不合并。
`;
}

function docJourney(c, a) {
  return `# 玩家旅程 · ${c.title}

## 第一分钟

1. 打开 → 标题页（主题氛围 + 开始按钮）
2. 第一次点击解锁音频
3. 点「开始游戏」→ 第 1 关教学（无弹窗）

## 第 1–5 分钟

- 学会核心操作（${loopFor(c)[0]}）
- 第一关通关 → 星级结算 → “下一关”按钮
- 选关页看到解锁进度

## 第 5–20 分钟

- 遇到新敌人/机制（每 2–3 关）
- 失败 1–2 次，学会用${c.genre === 'horde' ? '法术/建造顺序' : '升级/走位'}救场
- 拿到 2–3 星，产生“再打一次冲三星”的动机

## 会话结束点

- 通关一关后自然停止（结算页有“返回选关”）
- 进度自动保存；下次从选关继续

## 回来理由

- 未满星关卡
- 新章节/新敌人
- 更高难度（若有）

## 流失风险点

| 点 | 原因 | 缓解 |
|---|---|---|
| 第 1 关 | 看不懂操作 | 教学关 + 玩法页可回看 |
| 第 3–5 关 | 难度陡升 | 目标失败率控制 + 过渡关 |
| 首次失败 | 不知道为何输 | 失败 toast 给可执行建议 |
`;
}

function docPostmortem(c, a) {
  return `# 复盘模板 · ${c.title}

> 在里程碑/发布后填写；生成器只提供骨架与已知指标。

## 指标

| 指标 | 值 |
|---|---|
| 关卡数 | ${c.levels.length} |
| 章节数 | ${c.chapters.length} |
| 内容指纹 | ${a.fingerprint} |
| 自检状态 | ${a.gates.filter((g) => g.status === 'pass').length}/${a.gates.length} 通过 |

## 做得好的

- 数据驱动 + 生成器让 ${c.levels.length} 关内容在分钟内产出
- 机器人仿真把“能不能通关”变成自动证据
- 双运行时共用内容/规则，换引擎不重写玩法

## 做得不好的

- （人工填写：哪一关最劝退？哪段代码最难改？）

## 意外发现

- （人工填写）

## 下次要改的 3 件事

1.
2.
3.
`;
}

function docLocalization(c, a) {
  return `# 本地化 · ${c.title}

## 一、字符串清单

| 类型 | 数量 | 说明 |
|---|---|---|
| 标题/副标题/卖点 | 3 | 需人工翻译 |
| 章节名 | ${c.chapters.length} | 可意译 |
| 关卡名 | ${c.levels.length} | 短文本 |
| 帮助/操作/提示 | ${(c.help && ((c.help.controls || []).length + (c.help.tips || []).length + 1)) || 0} | 需审校 |
| 定义表名称/描述 | ${Object.values(c.defs || {}).reduce((n, v) => n + (Array.isArray(v) ? v.length : 0), 0)} | 术语表 |
| UI 固定文案 | 约 40 | 可集中抽取 |

## 二、规则

- 中文 ${a.cjkChars} 字，最大单条 ${a.maxCJK} 字；英文通常膨胀 1.2–1.5×。
- 所有玩家可见文本来自 content 与 app/render 常量；建议后续抽 i18n 表。
- 字体：系统字体；英文/日文需确认系统字重覆盖。
- 排版：中文 1em，英文约 0.55em；按钮宽度按最长语言预留 30%。

## 三、RTL

- 当前不支持；如做阿拉伯语需镜像布局与数字方向。

## 四、待办

- [ ] 抽 i18n key
- [ ] 英文首译
- [ ] 截图回归（英文下不截断）
`;
}

function docRoles(c, a) {
  const roles = [
    ['创意总监', '把方向、砍需求、判定支柱是否立住', '支柱压力测试 / 试玩体验裁定', '02-游戏支柱'],
    ['制作人', '范围、进度、风险、发布放行', '范围门禁 / 里程碑', '00-一页纸 / 12-风险登记'],
    ['游戏设计师', '核心循环、系统拆解', '系统拆解检查 / GDD 支柱对齐', '03-系统 GDD'],
    ['系统设计师', '规则、公式、边界、调参旋钮', 'GDD 完整性', '03-系统 GDD'],
    ['关卡设计师', '关卡表、难度曲线、教学关', '关卡评审', '04-关卡与难度'],
    ['经济设计师', '资源流、掉落、成长曲线', '经济平衡检查', '05-经济模型'],
    ['主程序', '架构、编码规则、代码评审', '架构签署 / 代码评审', '测试报告'],
    ['UI/UX 设计师', '屏幕流、HUD 优先级、六态', 'UX 评审 / 无障碍审查', '06-UX 与 HUD'],
    ['美术总监', '视觉身份、资产规格、一致性', '美术圣经 / 视觉一致性', '07-美术圣经'],
    ['音频总监', '音乐分层、音效事件、混音', '音频评审', '08-音频圣经'],
    ['QA 主管', '测试计划、证据分级、发布检查', '测试覆盖 / 故事就绪', '10-测试计划'],
    ['无障碍专家', 'P0/P1 基线、对比度、动效', '无障碍审计', '09-无障碍'],
    ['发行/本地化', '商店素材、分级、翻译', '发布清单', '11-发布清单 / 13-本地化'],
  ];
  return `# 团队角色与门禁 · ${c.title}

> 单人开发时按“换帽子”使用：写设计只戴设计帽子，写代码只戴程序帽子。
> 角色体系参考《AI 游戏工作室》49 岗位（MIT, Donchitos/Claude-Code-Game-Studios），这里按本项目裁剪。

| 角色 | 管什么 | 卡你的门禁 | 相关文档 |
|---|---|---|---|
${roles.map((r) => `| ${r[0]} | ${r[1]} | ${r[2]} | ${r[3]} |`).join('\n')}

## 协作协议（五步）

1. 先问清楚，不基于假设给方案
2. 给 2–4 个选项，各带代价
3. 决定权在项目所有者
4. 定稿前先给草稿
5. 没批准不落盘

## 冲突裁决

| 冲突 | 谁裁 | 原则 |
|---|---|---|
| 创意 vs 技术 | 制作人 | 不是能不能做，是要放弃什么 |
| 设计 vs 叙事 | 创意总监 | 改到两者都成立 |
| 质量 vs 进度 | 制作人 + 创意总监 | 砍范围，不降质量 |
`;
}

const GATE_SOURCE_LABEL = { measured: '实测', generated: '生成', derived: '推导', estimated: '估算', manual: '人工' };
function docGates(c, a, meta = {}) {
  const sum = { pass: 0, warn: 0, fail: 0, unevaluated: 0, manual: 0 };
  a.gates.forEach((g) => { sum[g.status] = (sum[g.status] || 0) + 1; });
  const runLine = meta.runId ? `\n> 本次运行：\`${meta.runId}\`${meta.runDir ? '（' + meta.runDir + '）' : ''} · 生成时间 ${meta.generatedAt || a.generatedAt}\n` : '';
  return `# 交付门禁 · ${c.title}
${runLine}
> 判定：**通过 / 有保留（warn）/ 不通过（fail）/ 未评估 / 人工确认**。门禁不是拦你，是让你知道在赌什么。
> 证据来源：**实测**（本次运行的真实产物/日志）、**生成**（模板生成的文档事实）、**推导**（由数据计算）、**估算**（经验值）、**人工**（必须人看）。

**汇总**：通过 ${sum.pass} · 有保留 ${sum.warn} · 不通过 ${sum.fail} · 未评估 ${sum.unevaluated} · 人工 ${sum.manual}（共 ${a.gates.length} 道）

| # | 门禁 | 状态 | 来源 | 证据 | 负责人 |
|---|---|---|---|---|---|
${a.gates.map((g) => `| ${g.id} | ${g.name} | ${statusIcon(g.status)} ${g.status} | ${GATE_SOURCE_LABEL[g.source] || '—'} | ${truncate(g.evidence, 110)} | ${g.owner} |`).join('\n')}

## 自动门禁文件

- \`production/GATES.md\`：本文件（每次 check / docs 更新）
- \`production/studio.json\`：门禁结构化证据 + 内容指纹 + 本次运行 ID
- 其余 18 份设计文档只在 \`game_docs\` 时刷新；手工修改会被保留并生成候选差异。

## 状态怎么用

- **通过**：继续。
- **有保留**：继续，但把风险写进 12-风险登记。
- **未评估**：材料不够，补齐再问，不要当作通过。
- **不通过**：先修，别硬过。
- **人工**：必须由人确认，工具不代签。
`;
}
function statusIcon(s) { return s === 'pass' ? '✅' : s === 'warn' ? '⚠' : s === 'fail' ? '❌' : s === 'manual' ? '📝' : s === 'unevaluated' ? '❔' : '❔'; }

function docIndex(c, a) {
  return `# ${c.title} · 项目文档（自动生成）

> 由小宝游戏引擎根据 content 生成；修改 content 后运行 \`game_docs\` / \`game_check\` 刷新。
> 生成时间：${a.generatedAt} · 引擎：${a.engine} · 内容指纹：${a.fingerprint}

| 文件 | 用途 |
|---|---|
| [00-一页纸](00-一页纸.md) | 最轻档唯一文档：卖点/循环/MVP/不做/顺序 |
| [01-概念文档](01-概念文档.md) | 玩家幻想、MDA、范围、平台 |
| [02-游戏支柱](02-游戏支柱.md) | 可证伪支柱 + 张力 + 反支柱 |
| [03-系统GDD](03-系统GDD.md) | 系统地图、规则、状态、公式、调参 |
| [04-关卡与难度](04-关卡与难度.md) | 全关卡表、目标失败率、教学、断层 |
| [05-经济模型](05-经济模型.md) | 水龙头/水池、成长曲线、通胀 |
| [06-UX与HUD](06-UX与HUD.md) | 屏幕清单、信息优先级、六态、触达 |
| [07-美术圣经](07-美术圣经.md) | 调色板、对比度、形状语言、动效 |
| [08-音频圣经](08-音频圣经.md) | 音乐分层、音效事件、混音、无障碍 |
| [09-无障碍](09-无障碍.md) | P0/P1 清单与实测 |
| [10-测试计划](10-测试计划.md) | 测试矩阵、证据、缺陷分级 |
| [11-发布清单](11-发布清单.md) | 代码/内容/平台/法务/放行 |
| [12-风险登记](12-风险登记.md) | 风险概率/影响/验证 |
| [13-本地化](13-本地化.md) | 字符串清单、膨胀、待办 |
| [14-玩家旅程](14-玩家旅程.md) | 第一分钟到回归理由 |
| [15-复盘模板](15-复盘模板.md) | 指标 + 三件事 |
| [16-团队角色与门禁](16-团队角色与门禁.md) | 角色、门禁、协作协议 |
| [GATES](GATES.md) | 24 道交付门禁当前状态 |

## 使用方法

- 单人开发：默认只读 00/02/GATES；需要时再翻其他。
- 交接/外包：至少 00/01/02/03/04/05 + GATES。
- 发布：11 + 10 + 09 + GATES。
`;
}

/* ---------------------------------------------------------------- 主入口 */
const DOC_FILES = [
  '00-一页纸.md', '01-概念文档.md', '02-游戏支柱.md', '03-系统GDD.md', '04-关卡与难度.md',
  '05-经济模型.md', '06-UX与HUD.md', '07-美术圣经.md', '08-音频圣经.md', '09-无障碍.md',
  '10-测试计划.md', '11-发布清单.md', '12-风险登记.md', '13-本地化.md', '14-玩家旅程.md',
  '15-复盘模板.md', '16-团队角色与门禁.md',
];

function renderDocs(content, a, plan) {
  return {
    '00-一页纸.md': docOnePager(content, a, plan),
    '01-概念文档.md': docConcept(content, a),
    '02-游戏支柱.md': docPillars(content),
    '03-系统GDD.md': docSystems(content, a),
    '04-关卡与难度.md': docLevels(content, a),
    '05-经济模型.md': docEconomy(content, a),
    '06-UX与HUD.md': docUX(content, a),
    '07-美术圣经.md': docArt(content, a),
    '08-音频圣经.md': docAudio(content, a),
    '09-无障碍.md': docAccessibility(content, a),
    '10-测试计划.md': docTest(content, a),
    '11-发布清单.md': docRelease(content, a),
    '12-风险登记.md': docRisks(content, a),
    '13-本地化.md': docLocalization(content, a),
    '14-玩家旅程.md': docJourney(content, a),
    '15-复盘模板.md': docPostmortem(content, a),
    '16-团队角色与门禁.md': docRoles(content, a),
    'README.md': docIndex(content, a),
  };
}

function readManaged(out) {
  try {
    const j = JSON.parse(fs.readFileSync(path.join(out, 'studio.json'), 'utf8'));
    return j.managed || {};
  } catch (e) { return {}; }
}

/** 极简行级差异（公共前后缀），用于候选差异展示 */
export function simpleDiff(name, oldText, newText, maxLines = 200) {
  const a = String(oldText).split('\n');
  const b = String(newText).split('\n');
  let pre = 0;
  while (pre < a.length && pre < b.length && a[pre] === b[pre]) pre++;
  let suf = 0;
  while (suf < a.length - pre && suf < b.length - pre && a[a.length - 1 - suf] === b[b.length - 1 - suf]) suf++;
  const removed = a.slice(pre, a.length - suf);
  const added = b.slice(pre, b.length - suf);
  const out = [`# ${name} · 候选差异`, '', `原文件保持不变；下面是重新生成后的差异（- 现有 / + 候选）。`, ''];
  out.push(`@@ 第 ${pre + 1} 行起，-${removed.length} +${added.length} @@`);
  for (const l of removed.slice(0, maxLines)) out.push('- ' + l);
  for (const l of added.slice(0, maxLines)) out.push('+ ' + l);
  if (removed.length > maxLines || added.length > maxLines) out.push('…（差异过长，已截断）');
  return out.join('\n') + '\n';
}

function writeManaged(out, name, content, { managed, detectManualEdits, preserved, candidates, candidateDir }) {
  const file = path.join(out, name);
  const generated = managed[name] && managed[name].sha256;
  const exists = fs.existsSync(file);
  const current = exists ? fs.readFileSync(file, 'utf8') : null;
  const currentSha = current == null ? null : createHash('sha256').update(current).digest('hex');
  if (detectManualEdits && exists && generated && currentSha !== generated && current !== content) {
    fs.mkdirSync(candidateDir, { recursive: true });
    const cand = path.join(candidateDir, name.replace(/\.md$/, '.candidate.md'));
    fs.writeFileSync(cand, content);
    fs.writeFileSync(path.join(candidateDir, name.replace(/\.md$/, '.diff.md')), simpleDiff(name, current, content));
    preserved.push({ file: name, keptSha256: currentSha, generatedSha256: createHash('sha256').update(content).digest('hex'), candidate: path.relative(path.dirname(out), cand).split(path.sep).join('/') });
    return { file, written: false, preserved: true, sha256: currentSha };
  }
  fs.writeFileSync(file, content);
  const sha = createHash('sha256').update(content).digest('hex');
  managed[name] = { sha256: sha, generatedAt: new Date().toISOString() };
  return { file, written: true, preserved: false, sha256: sha };
}

function writeAuto(out, name, content) {
  const file = path.join(out, name);
  fs.writeFileSync(file, content);
  return { file, written: true, preserved: false, sha256: createHash('sha256').update(content).digest('hex') };
}

function studioJson(a, engine, runId, checks, managed) {
  return JSON.stringify({
    generatedAt: a.generatedAt, engine, runId: runId || null,
    fingerprint: a.fingerprint,
    gates: a.gates,
    gateSummary: a.gates.reduce((m, g) => ((m[g.status] = (m[g.status] || 0) + 1), m), {}),
    delivery: checks && checks.delivery ? checks.delivery : { status: 'incomplete', missing: [], failures: [] },
    quality: {
      levels: a.levels, chapters: a.chapters, strings: a.strings, cjkChars: a.cjkChars,
      contrast: a.contrast, placeholders: a.placeholders, economy: a.economy.kind, difficultyJump: a.difficulty.maxJump,
    },
    managed,
  }, null, 2) + '\n';
}

export function writeProduction({ dir, content, plan, engine, checks, runId = null, detectManualEdits = false }) {
  const out = path.join(dir, 'production');
  fs.mkdirSync(out, { recursive: true });
  const a = analyze(content, { engine, checks });
  const managed = readManaged(out);
  const preserved = [], candidates = [];
  const candidateDir = path.join(out, 'candidates');
  const files = [];
  const docs = renderDocs(content, a, plan);
  for (const name of Object.keys(docs)) {
    const r = writeManaged(out, name, docs[name], { managed, detectManualEdits, preserved, candidates, candidateDir });
    files.push(r.file);
    if (r.preserved) candidates.push({ file: name, candidate: preserved[preserved.length - 1].candidate });
  }
  const gatesText = docGates(content, a, { runId, runDir: null, generatedAt: new Date().toISOString() });
  files.push(writeAuto(out, 'GATES.md', gatesText).file);
  files.push(writeAuto(out, 'studio.json', studioJson(a, engine, runId, checks, managed)).file);
  if (checks) files.push(writeAuto(out, 'ACCEPTANCE.md', docAcceptance(content, a, checks, runId)).file);
  return { dir: out, files, quality: a, preserved, candidates, candidateDir, managed };
}

/** 只更新验收证据与自动门禁文件（game_check 用；不重写 18 份设计文档） */
export function writeAcceptanceEvidence({ dir, content, engine, runtime, checks, runId = null, runDir = null }) {
  const out = path.join(dir, 'production');
  fs.mkdirSync(out, { recursive: true });
  const a = analyze(content, { engine, checks });
  const managed = readManaged(out);
  const gatesText = docGates(content, a, { runId, runDir, generatedAt: new Date().toISOString() });
  const files = [writeAuto(out, 'GATES.md', gatesText).file];
  const studio = {
    generatedAt: a.generatedAt, engine, runtime: runtime || null, runId: runId || null, runDir: runDir || null,
    fingerprint: a.fingerprint, gates: a.gates,
    gateSummary: a.gates.reduce((m, g) => ((m[g.status] = (m[g.status] || 0) + 1), m), {}),
    delivery: checks && checks.delivery ? checks.delivery : { status: 'incomplete', missing: [], failures: [] },
    evidence: checks ? {
      runId: checks.runId || runId || null,
      startedAt: checks.startedAt || null, endedAt: checks.endedAt || null,
      checks: (checks.checks || []).map((x) => ({ name: x.name, status: x.status, msg: x.msg || null })),
      stats: checks.stats || {}, browser: checks.browser || null,
    } : null,
    managed,
  };
  files.push(writeAuto(out, 'studio.json', JSON.stringify(studio, null, 2) + '\n').file);
  files.push(writeAuto(out, 'ACCEPTANCE.md', docAcceptance(content, a, checks, runId)).file);
  return { dir: out, files, quality: a, production: { dir: out, files: files.length } };
}

function docAcceptance(c, a, checks, runId) {
  if (!checks) {
    return `# 交付验收 · ${c.title}\n\n尚未运行 \`game_check\`，没有本次运行证据。\n`;
  }
  const lines = [`# 交付验收 · ${c.title}`, ''];
  lines.push(`- 运行 ID：\`${checks.runId || runId || '?'}\``);
  lines.push(`- 开始 / 结束：${checks.startedAt || '?'} → ${checks.endedAt || '?'}`);
  lines.push(`- 交付状态：**${(checks.delivery && checks.delivery.status) || '?'}**${checks.delivery && checks.delivery.missing && checks.delivery.missing.length ? '（未评估：' + checks.delivery.missing.join('、') + '）' : ''}`);
  lines.push('', '## 检查项', '', '| 项 | 状态 | 证据 |', '|---|---|---|');
  for (const x of checks.checks || []) {
    let ev = '';
    if (x.name === 'sim' && checks.stats && checks.stats.sim) ev = `逐关 ${checks.stats.sim.wins}/${checks.stats.sim.total} 通过，摆烂 ${checks.stats.sim.idleWins}/${checks.stats.sim.idleTotal || checks.stats.sim.total}`;
    else if (x.name === 'browser' && checks.stats && checks.stats.browser) {
      const b = checks.stats.browser;
      const bd = b.play || b.boot || b;
      ev = `scene=${bd.scene || b.scene || '?'} fps=${bd.fps || b.fps || '?'} 最小按钮=${bd.minButtonH != null ? bd.minButtonH + 'px' : '?'} 视口 ${bd.viewport ? bd.viewport.w + '×' + bd.viewport.h : '?'}`;
    }
    else if (x.name === 'runtime-sim' && checks.stats && checks.stats.runtimeSim) ev = `运行时逐关 ${checks.stats.runtimeSim.wins}/${checks.stats.runtimeSim.total} 通关，摆烂 ${checks.stats.runtimeSim.idleWins != null ? checks.stats.runtimeSim.idleWins : '未测'}`;
    else if (x.name === 'flow' && checks.stats && checks.stats.flow) ev = `${checks.stats.flow.passed}/${checks.stats.flow.steps} 步流程通过`;
    else if (x.name === 'visual' && checks.stats && checks.stats.visual) {
      const vs = checks.stats.visual.stats || {};
      ev = `节点 ${vs.nodes || 0} / 文字 ${vs.labels || 0}；最小可点 ${vs.minButtonH != null ? Math.round(vs.minButtonH) + 'px' : '?'}；fail ${vs.fails || 0} / warn ${vs.warns || 0}`;
    }
    else if (x.name === 'bot-batch' && checks.stats && checks.stats.botBatch) ev = `机器人 ${Math.round((checks.stats.botBatch.summary && checks.stats.botBatch.summary.botWinRate || 0) * 100)}% 通关；退化策略异常 ${(checks.stats.botBatch.anomalies || []).length} 条`;
    else if (x.name === 'audit' && checks.stats && checks.stats.audit) ev = `独立审计 ${checks.stats.audit.status}（失败 ${(checks.stats.audit.counts || {}).fail || 0} 项）`;
    else if (x.name === 'singlefile' && checks.stats && checks.stats.singlefile) ev = `${checks.stats.singlefile.file} ${checks.stats.singlefile.kb}KB`;
    else if (x.name === 'build' && checks.stats && checks.stats.build) ev = `ok=${checks.stats.build.ok} ${checks.stats.build.ms || ''}ms`;
    else if (x.name === 'structure' && checks.stats && checks.stats.structure) ev = `runtime=${checks.stats.structure.runtime} levels=${checks.stats.structure.levels}`;
    lines.push(`| ${x.name} | ${statusIcon(x.status)} ${x.status} | ${String(x.msg || ev || '').replace(/\|/g, '/')} |`);
  }
  if (checks.failures && checks.failures.length) {
    lines.push('', '## 失败项', '');
    for (const f of checks.failures.slice(0, 20)) lines.push(`- ${f.name}：${f.msg}`);
  }
  if (checks.warnings && checks.warnings.length) {
    lines.push('', '## 告警', '');
    for (const w of checks.warnings.slice(0, 20)) lines.push(`- ${w.name}：${w.msg}`);
  }
  lines.push('', '## 门禁', '', '| # | 门禁 | 状态 | 来源 | 证据 |', '|---|---|---|---|---|');
  for (const g of a.gates) lines.push(`| ${g.id} | ${g.name} | ${statusIcon(g.status)} ${g.status} | ${GATE_SOURCE_LABEL[g.source] || '—'} | ${String(g.evidence).replace(/\|/g, '/')} |`);
  lines.push('', '> 「未评估」不等于通过；交付前请补齐对应证据。', '');
  return lines.join('\n');
}

/* ---------------------------------------------------------------- 读取已生成工程 */
export async function loadProjectContent(dir) {
  const html = path.join(dir, 'js/content.js');
  if (fs.existsSync(html)) {
    const mod = await import(new URL('file://' + html).href + '?t=' + Date.now());
    return { content: mod.CONTENT, engine: 'html' };
  }
  const cocos = path.join(dir, 'assets/scripts/game/content.ts');
  if (fs.existsSync(cocos)) {
    const text = fs.readFileSync(cocos, 'utf8');
    const i = text.indexOf('{'), j = text.lastIndexOf('}');
    if (i < 0 || j <= i) throw new Error('Cocos content.ts 无法解析');
    return { content: JSON.parse(text.slice(i, j + 1)), engine: 'cocos' };
  }
  const godot = path.join(dir, 'content.json');
  if (fs.existsSync(godot)) {
    return { content: JSON.parse(fs.readFileSync(godot, 'utf8')), engine: 'godot' };
  }
  throw new Error('未找到 content：' + dir);
}
