#!/usr/bin/env node
/* =========================================================================
 * plugin-mock-test.mjs —— 用模拟宿主验证插件工具面与回执（M6）
 *
 * 不依赖 DSH 运行时：伪造 ctx（effect/tools.register/inject/skills），加载
 * index.js 的 apply()，检查所有工具定义字段、skill 注册、以及若干低成本调用
 * （genres / plan / spec validate / spec preview / html forge）的回执结构。
 *
 *   node engine/tools/plugin-mock-test.mjs [--json out.json]
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const ENGINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(ENGINE, '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const JSON_OUT = arg('json', '');
const { apply } = await import(path.join(REPO, 'index.js'));

const results = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log((pass ? '✅' : '❌') + ' ' + name + (detail !== undefined ? '  ' + JSON.stringify(detail).slice(0, 260) : '')); };

/* ---------------- 模拟宿主 ---------------- */
const tools = new Map();
const ctx = {
  effect(fn) { const dispose = fn(); return typeof dispose === 'function' ? dispose : () => {}; },
  tools: { register(def) { tools.set(def.name, def); return () => tools.delete(def.name); } },
  inject(names, cb) { mock.skillsNames = names; cb(ctx); },
  skills: { registerProvider(fn) { mock.provider = fn; } },
  logger: { warn() {}, info() {} },
};
const mock = { skillsNames: null, provider: null };
apply(ctx);

/* ---------------- 1. 工具定义 ---------------- */
const EXPECTED = ['game_genres', 'game_plan', 'game_forge', 'game_build', 'game_spec', 'game_check', 'game_docs','game_preview','game_director','game_video','game_ai_edit'];
check('工具数量与名称覆盖', EXPECTED.every((n) => tools.has(n)) && tools.size === EXPECTED.length, [...tools.keys()]);
for (const [name, def] of tools) {
  const ok = !!def.description && def.description.length > 8
    && def.parameters && def.parameters.type === 'object' && def.parameters.properties
    && typeof def.execute === 'function' && typeof def.timeoutMs === 'number'
    && typeof def.isConcurrencySafe === 'function' && def.output && typeof def.output.render === 'function';
  check('定义完整：' + name, ok, { params: Object.keys(def.parameters.properties), timeoutMs: def.timeoutMs });
}
check('game_spec 覆盖 import/build/validate/update/preview', /import/.test(tools.get('game_spec').description) && /update/.test(tools.get('game_spec').description) && tools.get('game_spec').parameters.properties.action);
check('game_forge 支持 spec/runtime/orientation 参数', ['spec','files','runtime','orientation'].every((k) => tools.get('game_forge').parameters.properties[k]));

/* ---------------- 2. skill 注册 ---------------- */
const provider = mock.provider && mock.provider();
const list = provider ? await provider.list() : [];
const got = list.length ? await provider.get() : null;
check('随包 skill 注册且可读取', !!got && !!got.content && got.name === 'xiaobao-game-engine' && /frontmatter|玩法|资料|规格/.test(got.content), { name: got && got.name, bytes: got && got.content && got.content.length });

/* ---------------- 3. 低成本调用 + 回执结构 ---------------- */
const genres = await tools.get('game_genres').execute({});
check('game_genres 回执', genres && genres.ok === true && genres.genres.length >= 6 && genres.runtimes.includes('cocos-native'), { genres: genres && genres.genres && genres.genres.length });

const plan = await tools.get('game_plan').execute({ brief: '火锅店合成塔防，24关，手机横屏' });
check('game_plan 回执（方向生效）', plan && plan.ok && plan.plan.orientation === 'landscape' && plan.plan.orientationReason === 'brief(横屏)', plan && plan.plan && { orientation: plan.plan.orientation, reason: plan.plan.orientationReason });

const specFile = path.join(REPO, 'samples/tower-merge/design/game-spec.json');
const val = await tools.get('game_spec').execute({ action: 'validate', dir: path.join(REPO, 'samples/tower-merge') });
check('game_spec validate 回执', val && val.ok === true && val.summary && val.summary.levels === 8 && val.summary.requirements >= 10, val && val.summary);

const tmpDir = path.join('/tmp', 'plugin-mock-' + createHash('sha256').update(String(Date.now())).digest('hex').slice(0, 8));
const forge = await tools.get('game_forge').execute({ brief: '做一个塔防，8关横屏', dir: tmpDir, check: false });
check('game_forge(html, no-check) 回执结构', forge && forge.ok && forge.runtime==='html' && forge.plan?.architecture==='xiaobao-native' && forge.nextSteps?.[0].includes(forge.singleFile) && forge.dir === tmpDir && forge.runId && forge.runDir && forge.delivery && Array.isArray(forge.nextSteps), forge && { ok: forge.ok, runId: forge.runId, delivery: forge.delivery, singleFile: forge.singleFile, files: forge.checks });
const preview = await tools.get('game_spec').execute({ action: 'preview', dir: tmpDir });
check('game_spec preview 回执（差异预览）', preview && preview.ok === true && preview.preview && preview.preview.entries && Array.isArray(preview.conflicts), preview && { diff: preview.preview, conflicts: preview.conflicts && preview.conflicts.length, runId: preview.runId });

if (forge && forge.dir) fs.rmSync(forge.dir, { recursive: true, force: true });
fs.rmSync(tmpDir, { recursive: true, force: true });

const failed = results.filter((r) => !r.pass);
const out = { ok: failed.length === 0, total: results.length, passed: results.length - failed.length, failed: failed.map((r) => r.name), results, tools: [...tools.keys()] };
if (JSON_OUT) fs.writeFileSync(path.resolve(JSON_OUT), JSON.stringify(out, null, 2) + '\n');
console.log(`\n${out.ok ? '✅' : '❌'} 插件模拟宿主检查：${out.passed}/${out.total}`);
process.exit(out.ok ? 0 : 1);
