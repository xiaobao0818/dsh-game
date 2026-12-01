#!/usr/bin/env node
/* =========================================================================
 * editor-edit-evidence.mjs —— M3 编辑器可编辑性证据（脚本化等价操作）
 *
 * 目的：证明「编辑器里替换一个 SpriteFrame、改一个可编辑字段，构建后看到变化」。
 * 没有 GUI 自动化时，用编辑器写回文件的等价方式（直接改序列化资产）：
 *   1. 基线：在工作副本上跑一次无头冒烟，得到 shots-before
 *   2. 改序列化字段 GameApp.accentColor（编辑器 Inspector 可改的颜色属性）
 *   3. 替换 SpriteFrame：用 enemy.png 覆盖 unit.png（同名同尺寸替换约定）
 *   4. forge build → 构建成功
 *   5. 再跑无头冒烟 → shots-after
 *   6. 用 Pillow 采样标题按钮区域颜色 + 战斗区域像素差异，断言可见变化
 *
 *   node engine/tools/editor-edit-evidence.mjs --project samples/tower-merge --out evidence/m3/editor-edit
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { newRunId } from '../lib/run.mjs';

const ENGINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(ENGINE, '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const PROJECT = path.resolve(arg('project', path.join(REPO, 'samples/tower-merge')));
const OUT = path.resolve(arg('out', path.join(REPO, 'evidence', 'm3', 'editor-edit')));
const RUN_ID = newRunId();
fs.mkdirSync(OUT, { recursive: true });

function run(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const p = spawn(cmd, args, { cwd: opts.cwd || REPO, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...(opts.env || {}) } });
    let out = '', err = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    const timer = setTimeout(() => { try { p.kill('SIGKILL'); } catch (e) { /* ignore */ } }, opts.timeout || 600000);
    p.on('error', (e) => { clearTimeout(timer); resolve({ code: -2, out, err: String(e && e.message || e), ms: Date.now() - t0 }); });
    p.on('close', (code) => { clearTimeout(timer); resolve({ code, out, err, ms: Date.now() - t0 }); });
  });
}
const sha = (f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');

const report = { runId: RUN_ID, project: PROJECT, out: OUT, steps: [], assertions: [], ok: false };
function step(name, data) { report.steps.push({ name, at: new Date().toISOString(), ...data }); console.log('·', name, data && data.note ? '- ' + data.note : ''); }
function assert(name, pass, detail) { report.assertions.push({ name, pass: !!pass, detail }); console.log(pass ? '  ✅' : '  ❌', name, detail == null ? '' : JSON.stringify(detail).slice(0, 200)); }

const work = path.join(OUT, 'work');
fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(path.dirname(work), { recursive: true });
fs.cpSync(PROJECT, work, { recursive: true });
step('复制工程', { from: PROJECT, to: work });

const shotsBefore = path.join(OUT, 'shots-before');
const smokeScript = path.join(work, 'tools/cocos-smoke.mjs');
const buildDir = path.join(work, 'build/web-mobile');
async function smoke(tag, outDir) {
  const json = path.join(OUT, tag + '.json');
  const r = await run(process.execPath, [smokeScript, '--project', work, '--buildDir', buildDir, '--level', '2', '--out', outDir, '--json', json], { cwd: work, timeout: 180000 });
  let j = null; try { j = JSON.parse(fs.readFileSync(json, 'utf8')); } catch (e) { j = null; }
  return { r, j, json };
}

const before = await smoke('smoke-before', shotsBefore);
step('基线冒烟（改前）', { exit: before.r.code, ok: before.j && before.j.ok, shots: before.j && Object.keys(before.j.shots || {}) });
assert('基线冒烟通过', before.j && before.j.ok, before.j && before.j.errors);
if (!before.j || !before.j.ok) { fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2)); process.exit(1); }

/* ---- 编辑 1：序列化字段（等价于在 Inspector 改 GameApp.accentColor） ---- */
const sceneFile = path.join(work, 'assets/scenes/Main.scene');
const sceneBackup = path.join(OUT, 'Main.scene.before');
fs.copyFileSync(sceneFile, sceneBackup);
const scene = JSON.parse(fs.readFileSync(sceneFile, 'utf8'));
const comp = scene.find((o) => o && o.accentColor && o.worldRoot);
if (!comp) { assert('找到 GameApp 序列化组件', false); fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2)); process.exit(1); }
const beforeColor = { ...comp.accentColor };
comp.accentColor = { __type__: 'cc.Color', r: 0, g: 200, b: 180, a: 255 };
comp.timeScale = 1;
fs.writeFileSync(sceneFile, JSON.stringify(scene, null, 2));
step('编辑序列化字段', { file: 'assets/scenes/Main.scene', field: 'GameApp.accentColor', before: beforeColor, after: comp.accentColor, equivalentTo: '编辑器 Inspector 修改颜色属性后保存场景' });

/* ---- 编辑 2：替换 SpriteFrame（同名同尺寸） ---- */
const unitPng = path.join(work, 'assets/resources/sprites/unit.png');
const enemyPng = path.join(work, 'assets/resources/sprites/enemy.png');
const unitBeforeSha = sha(unitPng);
fs.copyFileSync(unitPng, path.join(OUT, 'unit.png.before'));
fs.copyFileSync(enemyPng, unitPng);
step('替换 SpriteFrame', { file: 'assets/resources/sprites/unit.png', beforeSha: unitBeforeSha, afterSha: sha(unitPng), equivalentTo: '编辑器里把 unit 的 SpriteFrame 换成 enemy 的同尺寸图并保存' });

/* ---- 构建 ---- */
const build = await run(process.execPath, [path.join(ENGINE, 'forge.mjs'), 'build', '--dir', work], { timeout: 600000 });
let buildJson = null; try { buildJson = JSON.parse(build.out); } catch (e) { buildJson = null; }
step('本次构建', { exit: build.code, ok: buildJson && buildJson.ok, runId: buildJson && buildJson.runId, ms: buildJson && buildJson.build && buildJson.build.ms });
assert('修改后构建成功（本次构建产物）', (build.code === 0 || build.code === 2) && buildJson && buildJson.ok && buildJson.build && buildJson.build.ok, buildJson && (buildJson.error || buildJson.build));

/* ---- 改后冒烟 ---- */
const after = await smoke('smoke-after', path.join(OUT, 'shots-after'));
step('改后冒烟', { exit: after.r.code, ok: after.j && after.j.ok, shots: after.j && Object.keys(after.j.shots || {}) });
assert('改后浏览器运行正常', after.j && after.j.ok, after.j && after.j.errors);

/* ---- 像素对比（Pillow） ---- */
const py = process.env.PYTHON || '/Users/zhangxiaobao/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/python/bin/python3';
const pyScript = path.join(OUT, 'compare.py');
fs.writeFileSync(pyScript, `
import json, sys
from PIL import Image
before_title = Image.open(sys.argv[1]).convert('RGB')
after_title = Image.open(sys.argv[2]).convert('RGB')
before_play = Image.open(sys.argv[3]).convert('RGB')
after_play = Image.open(sys.argv[4]).convert('RGB')
def mean(img, box):
    im = img.crop(box)
    px = list(im.getdata())
    n = len(px)
    return [round(sum(p[i] for p in px)/n, 1) for i in range(3)]
# 标题主按钮区域（设计 1280x720：按钮中心 y≈0.6H）
W, H = before_title.size
btn = (int(W*0.34), int(H*0.53), int(W*0.66), int(H*0.67))
# 战斗网格区域（单位在第一排）
play_box = (int(W*0.08), int(H*0.38), int(W*0.55), int(H*0.66))
def diff_ratio(a, b, box):
    ia, ib = a.crop(box), b.crop(box)
    pa, pb = list(ia.getdata()), list(ib.getdata())
    changed = sum(1 for x, y in zip(pa, pb) if abs(x[0]-y[0])+abs(x[1]-y[1])+abs(x[2]-y[2]) > 24)
    return changed/max(1, len(pa))
out = {
  'title_button_before': mean(before_title, btn),
  'title_button_after': mean(after_title, btn),
  'title_button_delta': [round(mean(after_title, btn)[i]-mean(before_title, btn)[i],1) for i in range(3)],
  'title_pixel_diff_ratio': round(diff_ratio(before_title, after_title, (0,0,W,H)), 4),
  'play_pixel_diff_ratio': round(diff_ratio(before_play, after_play, play_box), 4),
  'size': [W,H],
}
print(json.dumps(out))
`);
const cmp = await run(py, [pyScript,
  path.join(shotsBefore, 'cocos-title.png'), path.join(OUT, 'shots-after/cocos-title.png'),
  path.join(shotsBefore, 'cocos-play.png'), path.join(OUT, 'shots-after/cocos-play.png'),
], { timeout: 120000 });
let cmpJson = null; try { cmpJson = JSON.parse(cmp.out.trim().split('\n').pop()); } catch (e) { cmpJson = null; }
step('像素对比', { exit: cmp.code, result: cmpJson, stderr: cmp.err ? cmp.err.slice(0, 300) : '' });
if (cmpJson) {
  const delta = cmpJson.title_button_delta;
  assert('序列化颜色字段生效（标题按钮颜色变化）', Math.abs(delta[0]) + Math.abs(delta[1]) + Math.abs(delta[2]) > 30, delta);
  assert('SpriteFrame 替换生效（战斗画面变化）', cmpJson.play_pixel_diff_ratio > 0.002, cmpJson.play_pixel_diff_ratio);
  assert('标题画面也发生变化', cmpJson.title_pixel_diff_ratio > 0.001, cmpJson.title_pixel_diff_ratio);
} else assert('像素对比脚本产出结果', false, cmp.err && cmp.err.slice(0, 300));

report.ok = report.assertions.every((a) => a.pass);
report.summary = { passed: report.assertions.filter((a) => a.pass).length, total: report.assertions.length };
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2) + '\n');
console.log(`\n${report.ok ? '✅' : '❌'} 编辑器可编辑性证据：${report.summary.passed}/${report.summary.total}，报告 ${path.relative(REPO, path.join(OUT, 'report.json'))}`);
process.exit(report.ok ? 0 : 1);
