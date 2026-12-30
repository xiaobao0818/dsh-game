#!/usr/bin/env node
/* =========================================================================
 * 单文件构建：把 js/ 下所有 ESM 模块 + CSS 内联进 <out>/<TITLE>.html
 *
 * 两种用法都支持（同一份代码）：
 *   node tools/build-single.mjs                       # 工程内：产物写 dist/
 *   node engine/tools/build-single.mjs --project <dir> --out <staging>/dist --json
 *                                                     # 引擎侧：只写本次 run 的暂存目录
 *
 * 参数：
 *   --project <dir>  工程目录（默认：本文件上一级）
 *   --out <dir>      产物目录（默认：<project>/dist）
 *   --name <file>    指定文件名（默认读 game.json / content.js 的标题）
 *   --json           打印机器可读结果（含 file/bytes/sha256/modules）
 * 退出码：0 成功；1 失败（不留下半成品：先写 .tmp 再改名）
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const has = (k) => argv.includes('--' + k);
const argv = process.argv.slice(2);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(arg('project', path.resolve(HERE, '..')));
const OUT = path.resolve(arg('out', path.join(ROOT, 'dist')));
const ENTRY = 'js/main.js';
if (!fs.existsSync(path.join(ROOT, ENTRY))) {
  console.error(JSON.stringify({ ok: false, error: '工程缺少 js/main.js：' + ROOT }));
  process.exit(1);
}

/* ---------- 标题：game.json > content.js 导出 > 目录名 ---------- */
function readTitle() {
  try {
    const g = JSON.parse(fs.readFileSync(path.join(ROOT, 'game.json'), 'utf8'));
    if (g && g.title) return String(g.title);
  } catch (e) { /* 继续 */ }
  try {
    const src = fs.readFileSync(path.join(ROOT, 'js/content.js'), 'utf8');
    const m = /"title"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(src);
    if (m) return JSON.parse('"' + m[1] + '"');
  } catch (e) { /* 继续 */ }
  return path.basename(ROOT);
}
const NAME = arg('name', readTitle()).replace(/[\\/:*?"<>|]/g, '_').slice(0, 60) || 'game';

const modules = new Map();
const order = [];
const visiting = new Set();

function resolveSpec(spec, fromRel) {
  if (!spec.startsWith('.')) throw new Error(`不支持裸模块 import：${spec}（来自 ${fromRel}）`);
  let p = path.resolve(path.dirname(path.join(ROOT, fromRel)), spec);
  if (!p.endsWith('.js')) p += '.js';
  return path.relative(ROOT, p);
}

function parseNamed(text) {
  const inner = text.replace(/^\s*\{/, '').replace(/\}\s*$/, '');
  const list = [];
  for (const part of inner.split(',')) {
    const t = part.trim(); if (!t) continue;
    const seg = t.split(/\s+as\s+/);
    list.push({ from: seg[0].trim(), to: (seg[1] || seg[0]).trim() });
  }
  return list;
}

function analyze(rel) {
  if (visiting.has(rel)) throw new Error(`检测到循环依赖：${rel}`);
  if (modules.has(rel)) return;
  visiting.add(rel);
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) throw new Error(`缺少模块：${rel}`);
  let src = fs.readFileSync(abs, 'utf8');
  const imports = [];
  src = src.replace(/^import\s+([\s\S]*?)\s+from\s*['"]([^'"]+)['"]\s*;?/gm, (m, clause, spec) => {
    imports.push({ clause: clause.trim(), spec }); return '\u0000IMPORT\u0000';
  });
  src = src.replace(/^import\s*['"]([^'"]+)['"]\s*;?/gm, (m, spec) => {
    imports.push({ clause: '', spec }); return '\u0000IMPORT\u0000';
  });
  if (/^\s*import\s/m.test(src)) throw new Error(`${rel} 仍有未处理的 import`);
  const exportsList = [];
  src = src.replace(/^export\s*\{([^}]*)\}\s*;?/gm, (m, inner) => {
    for (const part of inner.split(',')) {
      const t = part.trim(); if (!t) continue;
      const seg = t.split(/\s+as\s+/);
      exportsList.push({ local: seg[0].trim(), name: (seg[1] || seg[0]).trim() });
    }
    return '';
  });
  src = src.replace(/^export\s+default\s+([A-Za-z_$][\w$]*)\s*;?/gm, (m, name) => {
    exportsList.push({ local: name, name: 'default' }); return '';
  });
  src = src.replace(/^export\s+(async\s+)?(function|class|const|let|var)\s+([A-Za-z_$][\w$]*)/gm, (m, asy, kind, name) => {
    exportsList.push({ local: name, name }); return m.replace(/^export\s+/, '');
  });
  if (/^\s*export\s/m.test(src)) throw new Error(`${rel} 仍有未处理的 export`);
  const resolved = imports.map((im) => ({ ...im, rel: resolveSpec(im.spec, rel) }));
  modules.set(rel, { src, imports: resolved, exports: exportsList });
  for (const im of resolved) analyze(im.rel);
  visiting.delete(rel);
  order.push(rel);
}

function transform(rel) {
  const m = modules.get(rel);
  const chunks = m.src.split('\u0000IMPORT\u0000');
  const out = [chunks[0]];
  for (let i = 0; i < m.imports.length; i++) {
    const im = m.imports[i];
    let decl = '';
    if (im.clause) {
      const clause = im.clause;
      const comma = clause.indexOf(',');
      if (clause.startsWith('{')) {
        const named = parseNamed(clause);
        decl = `const { ${named.map((n) => (n.from === n.to ? n.from : `${n.from}: ${n.to}`)).join(', ')} } = __m[${JSON.stringify(im.rel)}];\n`;
      } else if (clause.startsWith('*')) {
        const ns = clause.match(/^\*\s+as\s+([A-Za-z_$][\w$]*)$/);
        if (!ns) throw new Error('无法解析 namespace import：' + clause);
        decl = `const ${ns[1]} = __m[${JSON.stringify(im.rel)}];\n`;
      } else {
        const first = (comma >= 0 ? clause.slice(0, comma) : clause).trim();
        decl = `const ${first} = __m[${JSON.stringify(im.rel)}].default;\n`;
        if (comma >= 0) {
          const named = parseNamed(clause.slice(comma + 1));
          decl += `const { ${named.map((n) => (n.from === n.to ? n.from : `${n.from}: ${n.to}`)).join(', ')} } = __m[${JSON.stringify(im.rel)}];\n`;
        }
      }
    }
    out.push(decl + (chunks[i + 1] || ''));
  }
  const body = out.join('');
  const exp = m.exports.map((e) => (e.local === e.name ? e.local : `${e.name}: ${e.local}`)).join(', ');
  const vm=rel==='js/vendor/quickjs.js';
  return `__m[${JSON.stringify(rel)}] = ${vm?"await (async ":"("}function(){\n${body}\nreturn { ${exp} };\n})();\n`;
}

const result = { ok: false, project: ROOT, out: OUT, file: null, bytes: 0, kb: 0, modules: 0, sha256: null, external: 0, warnings: [] };
try {
  analyze(ENTRY);
  let bundle = `/* ${NAME} · 单文件构建（离线可玩） */\n(${modules.has("js/vendor/quickjs.js")?"async ":""}function(){\n"use strict";\nconst __m = Object.create(null);\n`;
  for (const rel of order) bundle += transform(rel);
  bundle += '})();\n';
  // 语法自检（只编译不执行）
  bundle = bundle.replace(/<\/script/gi, m => '<\\/' + m.slice(2));
  new Function(bundle);
  if (/^\s*import\s/m.test(bundle) || /^\s*export\s/m.test(bundle)) throw new Error('打包结果仍残留 import/export');

  let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
  html = html.replace(/<link\s+rel="stylesheet"\s+href="css\/style\.css"\s*\/?>/, () => `<style>\n${css}\n</style>`);
  html = html.replace(/<script\s+type="module"\s+src="js\/main\.js"\s*><\/script>/, () => `<script>\n${bundle}\n</script>`);
  if (/<script[^>]+src=/.test(html) || /<link[^>]+stylesheet/.test(html)) throw new Error('HTML 注入失败：仍有外部引用');
  // 零外链断言（与自检口径一致）
  const external = [];
  for (const m of html.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/g)) {
    if (!/^(data:|#|javascript:)/.test(m[1])) external.push(m[1]);
  }
  if (external.length) throw new Error('单文件仍有外部引用：' + external.slice(0, 5).join(', '));

  fs.mkdirSync(OUT, { recursive: true });
  const outFile = path.join(OUT, NAME + '.html');
  const tmp = outFile + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, html, 'utf8');
  fs.renameSync(tmp, outFile);
  const bytes = fs.statSync(outFile).size;
  Object.assign(result, {
    ok: true, file: outFile, relFile: path.relative(ROOT, outFile), bytes, kb: +(bytes / 1024).toFixed(1),
    modules: order.length, external: 0,
    sha256: (await import('node:crypto')).createHash('sha256').update(html).digest('hex'),
  });
  if (has('json')) console.log(JSON.stringify(result, null, 2));
  else console.log(`✅ 单文件：${path.relative(ROOT, outFile) || outFile}（${result.kb} KB，模块 ${order.length} 个）`);
  process.exit(0);
} catch (e) {
  result.error = String((e && e.message) || e);
  if (has('json')) console.log(JSON.stringify(result, null, 2));
  else console.error('❌ 单文件构建失败：' + result.error);
  process.exit(1);
}
