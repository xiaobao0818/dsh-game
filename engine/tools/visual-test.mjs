#!/usr/bin/env node
/* =========================================================================
 * visual-test.mjs —— 视觉清单的「例子不是规则」测试
 *
 * 教训来源：只针对一个已知 bug 写特例不够，换一个没见过的布局仍要成立。
 * 这里：
 *   1) 用手工例子覆盖每一条规则（越界/裁切/压盖/小按钮/对比度）
 *   2) 用随机生成的「第二个、第三个…没见过的例子」验证不变量（不崩、结论自洽、可复现）
 *   3) 对照 WCAG 已知值（黑白 21:1 等）
 *
 *   node engine/tools/visual-test.mjs [--json out.json]
 * ========================================================================= */
import fs from 'node:fs';
import { analyzeVisual, summarizeVisual, worldToDesign, contrastRatio, estimateTextWidth, parseColor, rectsIntersect } from '../lib/visual.mjs';

const argv = process.argv.slice(2);
const JSON_OUT = (() => { const i = argv.indexOf('--json'); return i >= 0 ? argv[i + 1] : ''; })();
const results = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log((pass ? '✅' : '❌') + ' ' + name + (detail !== undefined ? '  ' + JSON.stringify(detail).slice(0, 220) : '')); };
const near = (a, b, eps = 0.01) => Math.abs(a - b) <= eps;

/* ---------- 1. 色彩与对比度基准 ---------- */
check('contrast 黑白=21:1', near(contrastRatio('#000000', '#ffffff'), 21), contrastRatio('#000000', '#ffffff'));
check('contrast 同色=1:1', near(contrastRatio('#3a3a3a', '#3a3a3a'), 1), contrastRatio('#3a3a3a', '#3a3a3a'));
check('contrast 半透明前景先叠底', contrastRatio('#ffffff88', '#000000') > contrastRatio('#ffffff44', '#000000'), {
  half: contrastRatio('#ffffff88', '#000000'), quarter: contrastRatio('#ffffff44', '#000000'),
});
check('parseColor 支持 3/6/8 位与 rgba', parseColor('#fff').r === 255 && parseColor('#112233').b === 51 && near(parseColor('#11223380').a, 0.5, 0.01) && parseColor('rgba(1,2,3,0.4)').a === 0.4, null);
check('estimateTextWidth CJK 全宽 > ASCII', estimateTextWidth('中文', 20) > estimateTextWidth('ab', 20), { cjk: estimateTextWidth('中文', 20), ascii: estimateTextWidth('ab', 20) });

/* ---------- 2. 坐标换算 ---------- */
{
  const world = { x: 100, y: 200, w: 64, h: 32 };
  const worldCanvas = { x: 0, y: 0, w: 1280, h: 720 };
  const design = { W: 1280, H: 720 };
  const r = worldToDesign(world, worldCanvas, design);
  check('worldToDesign 恒等（1:1）', near(r.x, -540) && near(r.y, -160) && near(r.w, 64) && near(r.h, 32), r);
  const scaled = worldToDesign({ x: 0, y: 0, w: 640, h: 360 }, { x: 0, y: 0, w: 640, h: 360 }, design);
  check('worldToDesign 缩放归一（半屏）', near(scaled.x, -640) && near(scaled.y, -360) && near(scaled.w, 1280) && near(scaled.h, 720), scaled);
}

/* ---------- 3. 手工例子：每条规则一个「已知答案」 ---------- */
const design = { W: 1280, H: 720 };
const worldCanvas = { x: 0, y: 0, w: 1280, h: 720 };
const baseLayout = { W: design.W, H: design.H, hud: { x: -640, y: 278, w: 1280, h: 82 }, playAreas: [{ name: 'grid', rect: { x: -520, y: -110, w: 500, h: 400 } }] };
const basePalette = { pairs: [{ label: '正文/深底', fg: '#ffffff', bg: '#0b0f1c' }] };
const node = (name, world, extra) => ({ name, path: name, active: true, world, ...(extra || {}) });
const clean = {
  inventory: {
    worldCanvas, design,
    nodes: [
      node('Canvas', { x: 0, y: 0, w: 1280, h: 720 }),
      node('BtnStart', { x: 410, y: 200, w: 460, h: 92 }, { button: true, label: { text: '开始游戏', fontSize: 32, overflow: 0 } }),
      node('Hint', { x: 40, y: 40, w: 300, h: 24 }, { label: { text: '点空格放兵', fontSize: 16, overflow: 0 } }),
    ],
  },
  layout: baseLayout,
  palette: basePalette,
};
const cleanRes = analyzeVisual(clean);
check('干净布局通过', cleanRes.ok && cleanRes.issues.length === 0, cleanRes.stats);
check('summarizeVisual 可读', /节点 2/.test(summarizeVisual(cleanRes)), summarizeVisual(cleanRes));

{
  const bad = JSON.parse(JSON.stringify(clean));
  bad.inventory.nodes.push(node('ClipText', { x: 20, y: 300, w: 30, h: 30 }, { label: { text: '这是一个很长的标题文字会被裁掉', fontSize: 24, overflow: 1 } }));
  const r = analyzeVisual(bad);
  check('文字裁切被抓住', !r.ok && r.issues.some((i) => i.type === 'text-clip'), r.issues.filter((i) => i.type === 'text-clip'));
}
{
  const bad = JSON.parse(JSON.stringify(clean));
  bad.inventory.nodes.push(node('Off', { x: 1200, y: 500, w: 200, h: 80 }, { label: { text: '出界', fontSize: 20, overflow: 0 } }));
  const r = analyzeVisual(bad);
  check('越界被抓住', !r.ok && r.issues.some((i) => i.type === 'offscreen'), r.issues.filter((i) => i.type === 'offscreen'));
}
{
  const bad = JSON.parse(JSON.stringify(clean));
  bad.inventory.nodes.push(node('Tiny', { x: 600, y: 600, w: 30, h: 30 }, { button: true }));
  const r = analyzeVisual(bad);
  check('小按钮被抓住', !r.ok && r.issues.some((i) => i.type === 'touch-small'), r.issues.filter((i) => i.type === 'touch-small'));
}
{
  const bad = JSON.parse(JSON.stringify(clean));
  // 按钮放在 HUD 栏内且压到网格
  // 世界坐标 (300,660) → 设计坐标 (-340,300)，落在 HUD 栏（y∈[278,360]）内
  bad.inventory.nodes.push(node('HudBtn', { x: 300, y: 660, w: 80, h: 60 }, { button: true }));
  bad.layout = { ...baseLayout, playAreas: [{ name: 'grid', rect: { x: -380, y: 280, w: 400, h: 80 } }] };
  const r = analyzeVisual(bad);
  check('HUD 压战斗区被抓住', r.issues.some((i) => i.type === 'hud-overlap'), r.issues.filter((i) => i.type === 'hud-overlap'));
}
{
  const bad = JSON.parse(JSON.stringify(clean));
  bad.palette = { pairs: [{ label: '浅底白字', fg: '#ffffff', bg: '#fff1d6' }] };
  const r = analyzeVisual(bad);
  check('低对比被抓住', !r.ok && r.issues.some((i) => i.type === 'contrast'), r.issues.filter((i) => i.type === 'contrast'));
}

/* ---------- 4. 随机「没见过的例子」属性测试 ---------- */
function mulberry(seed) { let a = seed >>> 0; return () => { a += 0x6D2B79F5; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function randomCase(rnd) {
  const W = [720, 1280][Math.floor(rnd() * 2)];
  const H = W === 720 ? 1280 : 720;
  const nodes = [{ name: 'Canvas', path: 'Canvas', active: true, world: { x: 0, y: 0, w: W, h: H } }];
  const n = 4 + Math.floor(rnd() * 10);
  for (let i = 0; i < n; i++) {
    const kind = rnd();
    const w = 40 + rnd() * 300, h = 24 + rnd() * 120;
    const x = rnd() * W, y = rnd() * H;
    const item = { name: 'N' + i, path: 'N' + i, active: rnd() > 0.1, world: { x, y, w, h } };
    if (kind > 0.6) item.button = true;
    if (kind < 0.7) item.label = { text: '字'.repeat(1 + Math.floor(rnd() * 20)), fontSize: 12 + Math.floor(rnd() * 24), overflow: 0 };
    nodes.push(item);
  }
  return { inventory: { worldCanvas: { x: 0, y: 0, w: W, h: H }, design: { W, H }, nodes }, layout: { W, H, hud: null, playAreas: [] }, palette: { pairs: [] } };
}
let propertyOk = true, reproducible = true, firstHash = null;
for (let seed = 1; seed <= 40; seed++) {
  const c1 = randomCase(mulberry(seed)), c2 = randomCase(mulberry(seed));
  const r1 = analyzeVisual(c1), r2 = analyzeVisual(c2);
  const h1 = JSON.stringify(r1.issues.map((i) => i.type + '|' + i.path)), h2 = JSON.stringify(r2.issues.map((i) => i.type + '|' + i.path));
  if (h1 !== h2) reproducible = false;
  if (firstHash == null) firstHash = h1;
  const fails = r1.issues.filter((i) => i.severity === 'fail').length;
  if (r1.ok !== (fails === 0)) propertyOk = false;
  if (!Number.isFinite(r1.stats.nodes) || r1.stats.nodes < 0) propertyOk = false;
}
check('随机布局：结论自洽（ok ⇔ 无 fail）且不崩溃', propertyOk, { seeds: 40 });
check('随机布局：同种子可复现', reproducible, null);

/* ---------- 5. 汇总 ---------- */
const failed = results.filter((r) => !r.pass);
const out = { ok: failed.length === 0, total: results.length, passed: results.length - failed.length, failed: failed.map((r) => r.name), results };
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(out, null, 2) + '\n');
console.log(`\n${out.ok ? '✅' : '❌'} 视觉清单测试：${out.passed}/${out.total}`);
process.exit(out.ok ? 0 : 1);
