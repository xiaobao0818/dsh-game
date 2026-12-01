#!/usr/bin/env node
/* =========================================================================
 * native-sim.mjs —— 原生 Cocos 规则层的逐关 Node 仿真（不需要 Cocos / 浏览器）
 *
 *   node engine/tools/native-sim.mjs --project <dir> [--json out.json] [--seeds 2]
 *   node engine/tools/native-sim.mjs --engine --genre merge --levels 8 [--json]
 *
 * 用途：
 *  - 生成后快速验证规则可达性（机器人逐关、摆烂反例），比 Cocos 构建快 100 倍
 *  - 作为 Cocos 自检的 G17「逐关证据」来源（同一份规则源码，在 Node 里跑）
 *
 * 规则源码约定：assets/scripts/rules/<genre>.ts 是「无 cc 依赖、无 TS 类型语法」的
 * ESM 模块（可以带 // @ts-nocheck），因此可以用 data: URL 直接 import。
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { hashString, mulberry32 } from '../lib/core-hash.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const has = (k) => argv.includes('--' + k);
const PROJECT = arg('project', '');
const ENGINE_MODE = has('engine');
const SEEDS = Math.max(1, Math.min(5, parseInt(arg('seeds', '1'), 10) || 1));
const JSON_OUT = arg('json', '');
const STEP = 1 / 60;

function readJsonBetweenBraces(file) {
  const text = fs.readFileSync(file, 'utf8');
  const i = text.indexOf('{'), j = text.lastIndexOf('}');
  if (i < 0 || j <= i) throw new Error('无法解析：' + file);
  return JSON.parse(text.slice(i, j + 1));
}
async function importTs(tsFile) {
  const src = fs.readFileSync(tsFile, 'utf8');
  if (/^\s*(interface|enum|type)\s/m.test(src) || /:\s*(string|number|boolean|any|void)\b/.test(src.replace(/\/\/.*$/gm, ''))) {
    throw new Error('规则文件含 TS 类型语法，无法在 Node 里直接执行：' + tsFile);
  }
  const url = 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
  return import(url);
}
class RNG {
  constructor(seed) { this.seed = typeof seed === 'string' ? hashString(seed) : (seed >>> 0); this.f = mulberry32(this.seed); }
  next() { return this.f(); }
  range(a, b) { return a + (b - a) * this.f(); }
  int(a, b) { return Math.floor(a + (b - a + 1) * this.f()); }
  pick(arr) { return arr[Math.min(arr.length - 1, (this.f() * arr.length) | 0)]; }
  shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = (this.f() * (i + 1)) | 0; const t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }
  chance(p) { return this.f() < p; }
}

function runLevel(createRule, content, level, { player = true, seed = 0, maxSeconds = 300 } = {}) {
  let result = null;
  const svc = {
    content, level, levelId: level.id, seed,
    W: content.designResolution.width, H: content.designResolution.height,
    portrait: content.orientation === 'portrait',
    rng: new RNG('native:' + content.slug + ':' + level.id + ':' + seed),
    save: { settings: {}, data: {} },
    sfx() {}, toast() {}, finish: (p) => { if (!result) result = p; },
  };
  const rule = createRule(svc);
  rule.init();
  let frames = 0;
  const cap = Math.round(maxSeconds * 60);
  while (rule.status === 'playing' && frames < cap) {
    if (player && rule.bot) rule.bot(STEP);
    rule.update(STEP);
    frames++;
  }
  const dbg = rule.debug ? rule.debug() : {};
  return { id: level.id, seed, status: rule.status, seconds: +(frames / 60).toFixed(1), debug: dbg, result: result || (rule.result ? rule.result() : null) };
}

async function load() {
  if (PROJECT) {
    const dir = path.resolve(PROJECT);
    const contentFile = path.join(dir, 'assets/scripts/game/content.ts');
    const content = readJsonBetweenBraces(contentFile);
    const ruleFile = path.join(dir, 'assets/scripts/rules', content.genre + '.ts');
    if (!fs.existsSync(ruleFile)) throw new Error('缺少规则文件：' + ruleFile);
    const mod = await importTs(ruleFile);
    return { content, createRule: mod.createRule, dir };
  }
  const genre = arg('genre', 'merge');
  const levels = parseInt(arg('levels', '0'), 10) || 0;
  const nc = await import('../lib/native-content.mjs');
  const themes = await import('../lib/themes.mjs');
  const plan = { genre, title: 'native-sim', subtitle: '', tagline: '', seed: parseInt(arg('seed', '7'), 10), orientation: genre === 'hook' ? 'portrait' : 'landscape', theme: themes.THEMES.jiangshi };
  if (genre === 'hook') plan.theme = themes.THEMES.ocean;
  const content = nc.buildNativeContent({ plan, genre });
  if (levels) {
    const rows = content.levels.slice(0, levels);
    const rebuilt = nc.buildNativeContent({ plan, genre });
    rebuilt.levels = rebuilt.levels.slice(0, levels);
    const mod = await importTs(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'native/scripts/rules', genre + '.ts'));
    return { content: rebuilt, createRule: mod.createRule, dir: null, rows };
  }
  const mod = await importTs(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'native/scripts/rules', genre + '.ts'));
  return { content, createRule: mod.createRule, dir: null };
}

const loaded = await load();
const { content, createRule } = loaded;
const levels = content.levels;
const rows = [];
const failures = [];
for (let seed = 0; seed < SEEDS; seed++) {
  for (const lv of levels) {
    const r = runLevel(createRule, content, lv, { player: true, seed });
    rows.push(r);
    if (r.status !== 'won') failures.push(`种子#${seed} 第 ${r.id} 关未通关（${r.status}，${r.seconds}s）`);
  }
}
const idleRows = [];
let idleWins = 0;
for (const lv of levels) {
  const r = runLevel(createRule, content, lv, { player: false, maxSeconds: 120 });
  idleRows.push({ id: r.id, status: r.status });
  if (r.status === 'won') idleWins++;
}
const wins = rows.filter((r) => r.status === 'won').length;
const report = {
  ok: wins === rows.length, genre: content.genre, town: content.slug, levels: levels.length, seeds: SEEDS,
  wins, total: rows.length, idleWins, idleTotal: levels.length,
  failures, rows: rows.map((r) => ({ id: r.id, seed: r.seed, status: r.status, seconds: r.seconds, debug: r.debug, result: r.result })),
  idle: idleRows,
};
if (JSON_OUT) fs.writeFileSync(path.resolve(JSON_OUT), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ok: report.ok, genre: report.genre, wins: `${wins}/${rows.length}`, idleWins: `${idleWins}/${levels.length}`, failures: failures.slice(0, 8), timings: rows.map((r) => r.id + ':' + r.status + '/' + r.seconds + 's').join(' ') }, null, 2));
process.exit(report.ok ? 0 : 1);
