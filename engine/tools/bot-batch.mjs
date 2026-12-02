#!/usr/bin/env node
/* =========================================================================
 * bot-batch.mjs —— 量化难度 + 自动化 Bot 批量跑（来自《驯服Agent》的测试管线）
 *
 * 目的：把「这游戏难不难、策略是否真有作用」变成可复现的数字：
 *   多种子 × 多策略（机器人/摆烂/不合成/不加速/乱点）跑逐关，
 *   输出通关率、耗时分布，并对「退化策略也能赢」的体验失真报警。
 *
 *   node engine/tools/bot-batch.mjs --project samples/tower-merge --seeds 20 \
 *        --policies bot,idle,noMerge,sellAll,spam --json out.json
 *   也可 --engine --genre merge 跑引擎默认内容。
 *
 * 退出码：0 有结论且机器人稳定通关、无严重异常；1 机器人不稳定或严重退化；2 数据不足
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashString, mulberry32 } from '../lib/core-hash.mjs';

const ENGINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(ENGINE, '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const has = (k) => argv.includes('--' + k);
const PROJECT = arg('project', '');
const GENRE = arg('genre', '');
const SEEDS = Math.max(1, parseInt(arg('seeds', '12'), 10));
const POLICIES = String(arg('policies', 'bot,idle,noMerge,sellAll,spam,noBoost')).split(',').map((x) => x.trim()).filter(Boolean);
const JSON_OUT = arg('json', '');
const STEP = 1 / 60;

class RNG {
  constructor(seed) { this.f = mulberry32(hashString(String(seed))); }
  next() { return this.f(); }
  range(a, b) { return a + (b - a) * this.f(); }
  int(a, b) { return Math.floor(a + (b - a + 1) * this.f()); }
  pick(a) { return a[Math.min(a.length - 1, (this.f() * a.length) | 0)]; }
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = (this.f() * (i + 1)) | 0; const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  chance(p) { return this.f() < p; }
}

async function loadContent() {
  if (PROJECT) {
    const dir = path.resolve(PROJECT);
    const t = fs.readFileSync(path.join(dir, 'assets/scripts/game/content.ts'), 'utf8');
    const i = t.indexOf('{'), j = t.lastIndexOf('}');
    return { content: JSON.parse(t.slice(i, j + 1)), genre: JSON.parse(t.slice(i, j + 1)).genre, dir };
  }
  const { buildNativeContent } = await import('../lib/native-content.mjs');
  const themes = await import('../lib/themes.mjs');
  const genre = GENRE || 'merge';
  const plan = { genre, title: 'batch', subtitle: '', tagline: '', seed: 1, orientation: genre === 'hook' ? 'portrait' : 'landscape', theme: themes.THEMES.jiangshi };
  const content = buildNativeContent({ plan, genre });
  return { content, genre };
}

async function loadRule(genre, dir) {
  const file = dir ? path.join(dir, 'assets/scripts/rules', genre + '.ts') : path.join(ENGINE, 'native/scripts/rules', genre + '.ts');
  const src = fs.readFileSync(file, 'utf8');
  return import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
}

const center = (rule, col, row) => rule.cellCenter(col, row);

/* 各策略驱动：返回本帧动作，然后统一 update */
function driveMerge(rule, policy, rnd, st) {
  const s = rule.snapshot();
  if (policy === 'bot') { rule.bot(STEP); return; }
  if (policy === 'idle') return;
  if (policy === 'spam') {
    // 每 8 帧在随机格/随机位置点一下（模拟乱点）
    if (st.frame % 8 === 0) {
      const gr = s.grid;
      const col = rnd.int(0, gr.cols - 1), row = rnd.int(0, gr.rows - 1);
      const p = center(rule, col, row);
      rule.tap(p.x + rnd.range(-20, 20), p.y + rnd.range(-20, 20));
    }
    return;
  }
  if (policy === 'noMerge') {
    // 只往空格放兵，从不点已有单位（不做任何合成/出售）
    const occupied = new Set(s.units.map((u) => u.col + ',' + u.row));
    if (s.gold >= (st.placeCost || 20) && st.frame % 10 === 0) {
      for (let row = 0; row < s.grid.rows; row++) {
        for (let col = 0; col < s.grid.cols; col++) {
          if (occupied.has(col + ',' + row)) continue;
          const p = center(rule, col, row);
          rule.tap(p.x, p.y);
          return;
        }
      }
    }
    return;
  }
  if (policy === 'sellAll') {
    // 每 30 帧卖掉最新单位（制造「资源立刻变现」的退化打法），其余同 bot 的放兵
    if (s.units.length && st.frame % 30 === 0) {
      const u = s.units[s.units.length - 1];
      const p = center(rule, u.col, u.row);
      rule.tap(p.x, p.y); rule.tap(p.x, p.y);
      return;
    }
    if (s.units.length === 0 && s.gold >= (st.placeCost || 20)) {
      const p = center(rule, 0, 0);
      rule.tap(p.x, p.y);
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
      if (Math.abs(s.angle - ang) < 0.06) { rule.tap(it.x, it.y); st.fired++; return true; }
    }
    return false;
  };
  if (policy === 'noBoost') { aim(); return; }
  if (policy === 'spam') {
    if (st.frame % 5 === 0) {
      const it = s.items && s.items[0];
      if (it && s.phase === 'swing') rule.tap(it.x + rnd.range(-40, 40), it.y + rnd.range(-40, 40));
      else if (s.phase === 'swing') rule.tap(st.W / 2, st.H / 2);
    }
    return;
  }
  aim();
}

function pct(arr, p) {
  if (!arr.length) return null;
  const a = [...arr].sort((x, y) => x - y);
  const idx = Math.min(a.length - 1, Math.max(0, Math.ceil((p / 100) * a.length) - 1));
  return Math.round(a[idx] * 10) / 10;
}

async function main() {
  const { content, genre, dir } = await loadContent();
  const ruleMod = await loadRule(genre, dir);
  const levels = content.levels;
  const rows = [];
  for (const policy of POLICIES) {
    for (const level of levels) {
      for (let seed = 0; seed < SEEDS; seed++) {
        const st = { frame: 0, fired: 0, placeCost: level.placeCost || 20, W: content.designResolution.width, H: content.designResolution.height };
        const rnd = new RNG('batch:' + genre + ':' + level.id + ':' + seed + ':' + policy);
        const rule = ruleMod.createRule({
          content, level, levelId: level.id, W: st.W, H: st.H,
          rng: new RNG('batch-rule:' + level.id + ':' + seed), save: { settings: {}, data: {} }, sfx() {}, toast() {},
        });
        rule.init();
        const cap = Math.round(600 * 60);
        while (rule.status === 'playing' && st.frame < cap) {
          if (genre === 'merge') driveMerge(rule, policy, rnd, st); else driveHook(rule, policy, rnd, st);
          rule.update(STEP);
          st.frame++;
        }
        const dbg = rule.debug ? rule.debug() : (rule.snapshot ? rule.snapshot() : {});
        rows.push({ policy, level: level.id, seed, status: rule.status, seconds: Math.round((st.frame / 60) * 10) / 10, score: dbg.score, gold: dbg.gold, baseHp: dbg.baseHp, leaks: dbg.leaks, merges: dbg.merges, boosts: dbg.boosts, fired: st.fired });
      }
    }
  }
  const byPolicy = {};
  for (const policy of POLICIES) {
    const rs = rows.filter((r) => r.policy === policy);
    const wins = rs.filter((r) => r.status === 'won');
    const times = wins.map((r) => r.seconds);
    byPolicy[policy] = {
      total: rs.length, wins: wins.length, winRate: Math.round((wins.length / Math.max(1, rs.length)) * 1000) / 1000,
      p50Seconds: pct(times, 50), p90Seconds: pct(times, 90), maxSeconds: times.length ? Math.max(...times) : null,
      avgScore: rs.length ? Math.round(rs.reduce((s, r) => s + (r.score || 0), 0) / rs.length) : 0,
      avgLeaks: Math.round((rs.reduce((s, r) => s + (r.leaks || 0), 0) / Math.max(1, rs.length)) * 10) / 10,
    };
  }
  const bot = byPolicy.bot || { winRate: 0, total: 0 };
  const anomalies = [];
  const win = (p) => (byPolicy[p] ? byPolicy[p].winRate : null);
  const TUTORIAL_LEVELS = 2;   // 教学关允许放宽，之后核心机制必须承重
  const perLevelWin = (policy) => (byPolicy[policy] ? byPolicy[policy].levels || [] : []);
  // byPolicy[p].levels 在下面补
  const levelWins = (policy) => {
    const m = {};
    for (const r of rows) if (r.policy === policy) { m[r.level] = m[r.level] || { wins: 0, total: 0 }; m[r.level].total++; if (r.status === 'won') m[r.level].wins++; }
    return m;
  };
  if (win('idle') > 0) anomalies.push({ type: 'idle-win', severity: 'fail', detail: `不操作也能通关 ${(byPolicy.idle.wins)}/${byPolicy.idle.total}` });
  if (genre === 'merge') {
    const nm = levelWins('noMerge');
    const badLevels = Object.entries(nm).filter(([id, v]) => Number(id) > TUTORIAL_LEVELS && v.wins > 0).map(([id]) => '#' + id);
    if (badLevels.length) anomalies.push({ type: 'merge-irrelevant', severity: 'fail', detail: `第 ${badLevels.join(',')} 关不合成也能通关（教学关之后合成必须承重）` });
    else if (win('noMerge') > 0) anomalies.push({ type: 'merge-tutorial-only', severity: 'info', detail: `仅教学关可不合成通关（${byPolicy.noMerge.wins}/${byPolicy.noMerge.total}）` });
    if (win('sellAll') != null && win('sellAll') > 0.3) anomalies.push({ type: 'sell-degenerate', severity: 'warn', detail: `卖兵打法通关率 ${Math.round(win('sellAll') * 100)}%，经济可能失衡` });
    if (win('spam') != null && win('spam') >= 0.5) anomalies.push({ type: 'skill-ceiling', severity: 'fail', detail: `乱点通关率 ${Math.round(win('spam') * 100)}%（≥50%：技巧空间不足）` });
    else if (win('spam') != null && win('spam') > 0.25) anomalies.push({ type: 'skill-ceiling', severity: 'warn', detail: `乱点通关率 ${Math.round(win('spam') * 100)}%（>25%：技巧空间偏小）` });
  }
  if (genre === 'hook') {
    const nb = levelWins('noBoost');
    const bad = Object.entries(nb).filter(([id, v]) => Number(id) > TUTORIAL_LEVELS && v.wins / Math.max(1, v.total) > 0.5).map(([id]) => '#' + id);
    if (bad.length) anomalies.push({ type: 'boost-irrelevant', severity: 'fail', detail: `第 ${bad.join(',')} 关不加速也能过半通关，体力/加速不承重` });
    else if (win('noBoost') != null && win('noBoost') > 0.25) anomalies.push({ type: 'boost-weak', severity: 'warn', detail: `不加速通关率 ${Math.round(win('noBoost') * 100)}%` });
    if (win('spam') != null && win('spam') >= 0.5) anomalies.push({ type: 'skill-ceiling', severity: 'fail', detail: `乱点通关率 ${Math.round(win('spam') * 100)}%（≥50%：技巧空间不足）` });
  }
  if (bot.winRate < 0.95) anomalies.push({ type: 'bot-unstable', severity: 'fail', detail: `机器人通关率 ${Math.round(bot.winRate * 100)}%（应 ≥95%）` });
  if (bot.p90Seconds > 420) anomalies.push({ type: 'pacing-slow', severity: 'warn', detail: `机器人 p90 单关 ${bot.p90Seconds}s（>420s 偏慢）` });
  const fails = anomalies.filter((a) => a.severity === 'fail');
  const report = {
    ok: fails.length === 0 && bot.winRate >= 0.95,
    genre, project: dir || null, seeds: SEEDS, levels: levels.length, policies: POLICIES,
    byPolicy, anomalies, rows,
    summary: {
      botWinRate: bot.winRate, botP50: bot.p50Seconds, botP90: bot.p90Seconds,
      idleWinRate: win('idle'), spamWinRate: win('spam'), noMergeWinRate: win('noMerge'), noBoostWinRate: win('noBoost'),
      difficulty: bot.winRate >= 0.95 ? (bot.p50Seconds > 240 ? '偏长' : bot.p50Seconds < 45 ? '偏短' : '适中') : '不稳定',
    },
  };
  if (JSON_OUT) fs.writeFileSync(path.resolve(JSON_OUT), JSON.stringify(report, null, 2) + '\n');
  console.log(`Bot 批量：${levels.length} 关 × ${SEEDS} 种子 × ${POLICIES.length} 策略`);
  for (const [p, v] of Object.entries(byPolicy)) console.log(`  ${p.padEnd(9)} 通关 ${String(v.wins).padStart(3)}/${v.total}  p50=${v.p50Seconds ?? '-'}s p90=${v.p90Seconds ?? '-'}s`);
  for (const a of anomalies) console.log((a.severity === 'fail' ? '  ❌ ' : '  ⚠️ ') + a.type + '：' + a.detail);
  console.log(`\n${report.ok ? '✅' : '❌'} 结论：${report.summary.difficulty}（机器人通关率 ${Math.round(bot.winRate * 100)}%，p90 ${bot.p90Seconds ?? '-'}s）`);
  process.exit(report.ok ? 0 : 1);
}

main().catch((e) => { console.error('bot-batch 失败：', e && e.stack || e); process.exit(2); });
